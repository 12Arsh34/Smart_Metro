"""Persistent, bounded storage for received vision frames and Groq health metrics."""
import hashlib
import json
import os
import sqlite3
import threading
import uuid
from contextlib import contextmanager
from datetime import datetime, timedelta, timezone
from pathlib import Path

import cv2
import numpy as np
import config

_ROOT = Path(__file__).resolve().parents[1]


def utc_now():
    return datetime.now(timezone.utc).isoformat(timespec="milliseconds")


class FrameStore:
    def __init__(self, db_path=None, storage_dir=None, retention_days=30):
        self.storage_dir = Path(storage_dir or config.VISION_STORAGE_DIR).resolve()
        self.db_path = Path(db_path or config.VISION_FRAME_DB).resolve()
        self.retention_days = max(1, int(os.getenv("VISION_FRAME_RETENTION_DAYS", config.VISION_FRAME_RETENTION_DAYS if retention_days == 30 else retention_days)))
        self._lock = threading.RLock()
        self.storage_dir.mkdir(parents=True, exist_ok=True)
        self.db_path.parent.mkdir(parents=True, exist_ok=True)
        with self._connect() as db:
            db.executescript("""
                CREATE TABLE IF NOT EXISTS frames (
                    frame_id TEXT PRIMARY KEY, coach_id TEXT NOT NULL, source TEXT NOT NULL,
                    captured_at TEXT, received_at TEXT NOT NULL, filename TEXT NOT NULL,
                    mime_type TEXT NOT NULL, file_path TEXT NOT NULL, width INTEGER NOT NULL,
                    height INTEGER NOT NULL, size_bytes INTEGER NOT NULL, sha256 TEXT NOT NULL,
                    status TEXT NOT NULL, model TEXT, processing_ms REAL,
                    analysis_json TEXT, error TEXT, is_test INTEGER NOT NULL DEFAULT 0
                );
                CREATE INDEX IF NOT EXISTS frames_received_idx ON frames(received_at DESC);
                CREATE INDEX IF NOT EXISTS frames_coach_idx ON frames(coach_id, received_at DESC);
                CREATE TABLE IF NOT EXISTS groq_health (
                    id INTEGER PRIMARY KEY CHECK (id=1), status TEXT NOT NULL,
                    model_available INTEGER, last_success_at TEXT, last_failure_at TEXT,
                    success_count INTEGER NOT NULL DEFAULT 0, failure_count INTEGER NOT NULL DEFAULT 0,
                    last_response_ms REAL, latest_error TEXT, updated_at TEXT NOT NULL
                );
            """)
        self.cleanup_expired()

    @contextmanager
    def _connect(self):
        db = sqlite3.connect(str(self.db_path), timeout=10)
        db.row_factory = sqlite3.Row
        try:
            yield db
            db.commit()
        except Exception:
            db.rollback()
            raise
        finally:
            db.close()

    @staticmethod
    def inspect_image(data):
        if not data:
            raise ValueError("Image is empty")
        decoded = cv2.imdecode(np.frombuffer(data, dtype=np.uint8), cv2.IMREAD_COLOR)
        if decoded is None:
            raise ValueError("Uploaded file is not a supported image")
        height, width = decoded.shape[:2]
        if width < 32 or height < 32 or width > 8192 or height > 8192:
            raise ValueError("Image dimensions must be between 32 and 8192 pixels")
        if data.startswith(b"\xff\xd8\xff"):
            mime, ext = "image/jpeg", ".jpg"
        elif data.startswith(b"\x89PNG\r\n\x1a\n"):
            mime, ext = "image/png", ".png"
        elif data.startswith(b"RIFF") and data[8:12] == b"WEBP":
            mime, ext = "image/webp", ".webp"
        else:
            raise ValueError("Only JPEG, PNG, and WebP images are accepted")
        ok, encoded = cv2.imencode(".jpg", decoded, [cv2.IMWRITE_JPEG_QUALITY, 88])
        if not ok:
            raise ValueError("Could not prepare image for vision analysis")
        return {"width": width, "height": height, "mime_type": mime, "extension": ext,
                "analysis_jpeg": encoded.tobytes()}

    def receive(self, data, coach_id, source, captured_at=None, filename="frame.jpg", is_test=False):
        image = self.inspect_image(data)
        digest = hashlib.sha256(data).hexdigest()
        cutoff = (datetime.now(timezone.utc) - timedelta(minutes=2)).isoformat()
        with self._lock, self._connect() as db:
            duplicate = db.execute("SELECT * FROM frames WHERE coach_id=? AND sha256=? AND is_test=? AND received_at>=? ORDER BY received_at DESC LIMIT 1",
                                   (coach_id, digest, int(bool(is_test)), cutoff)).fetchone()
        if duplicate:
            item = self._row(duplicate)
            item["duplicate"] = True
            item["analysis_jpeg"] = image["analysis_jpeg"]
            return item
        frame_id = "FRM-" + uuid.uuid4().hex[:16].upper()
        received_at = utc_now()
        coach_dir = self.storage_dir / coach_id
        coach_dir.mkdir(parents=True, exist_ok=True)
        destination = coach_dir / f"{frame_id}{image['extension']}"
        temp = destination.with_suffix(destination.suffix + ".tmp")
        temp.write_bytes(data)
        os.replace(temp, destination)
        original_name = Path(filename or "frame.jpg").name[:160]
        record = {
            "frame_id": frame_id, "coach_id": coach_id, "source": source[:40],
            "captured_at": captured_at, "received_at": received_at, "filename": original_name,
            "mime_type": image["mime_type"], "file_path": str(destination),
            "width": image["width"], "height": image["height"], "size_bytes": len(data),
            "sha256": digest, "status": "RECEIVED", "model": None,
            "processing_ms": None, "analysis": None, "error": None, "is_test": bool(is_test),
            "analysis_jpeg": image["analysis_jpeg"],
        }
        try:
            with self._lock, self._connect() as db:
                db.execute("""INSERT INTO frames(frame_id,coach_id,source,captured_at,received_at,filename,
                    mime_type,file_path,width,height,size_bytes,sha256,status,is_test)
                    VALUES(:frame_id,:coach_id,:source,:captured_at,:received_at,:filename,:mime_type,
                    :file_path,:width,:height,:size_bytes,:sha256,:status,:is_test)""", record)
        except Exception:
            destination.unlink(missing_ok=True)
            raise
        self.cleanup_expired()
        return record

    def update(self, frame_id, status, model=None, processing_ms=None, analysis=None, error=None):
        clean_error = (str(error)[:500] if error else None)
        with self._lock, self._connect() as db:
            db.execute("""UPDATE frames SET status=?,model=COALESCE(?,model),processing_ms=?,
                analysis_json=?,error=? WHERE frame_id=?""",
                (status, model, processing_ms, json.dumps(analysis, separators=(",", ":")) if analysis is not None else None,
                 clean_error, frame_id))
        return self.get(frame_id)

    def get(self, frame_id):
        with self._connect() as db:
            row = db.execute("SELECT * FROM frames WHERE frame_id=?", (frame_id,)).fetchone()
        return self._row(row) if row else None

    def find_cached_analysis(self, sha256):
        with self._connect() as db:
            row = db.execute(
                "SELECT * FROM frames WHERE sha256=? AND status='COMPLETED' AND analysis_json IS NOT NULL ORDER BY received_at DESC LIMIT 1",
                (sha256,),
            ).fetchone()
        return self._row(row) if row else None

    def cache_summary(self):
        with self._connect() as db:
            row = db.execute(
                "SELECT COUNT(*) AS total_frames, COUNT(DISTINCT CASE WHEN status='COMPLETED' THEN sha256 END) AS cached_unique_images, SUM(CASE WHEN status='COMPLETED' THEN 1 ELSE 0 END) AS completed_count, SUM(CASE WHEN status='FAILED' THEN 1 ELSE 0 END) AS failed_count FROM frames"
            ).fetchone()
        return {
            "total_frames": row["total_frames"] or 0,
            "cached_unique_images": row["cached_unique_images"] or 0,
            "completed_count": row["completed_count"] or 0,
            "failed_count": row["failed_count"] or 0,
        }

    def get_image_path(self, frame_id):
        with self._connect() as db:
            row = db.execute("SELECT file_path FROM frames WHERE frame_id=?", (frame_id,)).fetchone()
        if not row:
            return None
        path = Path(row["file_path"]).resolve()
        return path if path.is_relative_to(self.storage_dir) and path.is_file() else None

    def list(self, coach_id=None, source=None, status=None, is_test=None, limit=50, offset=0):
        clauses, values = [], []
        for col, val in (("coach_id", coach_id), ("source", source), ("status", status)):
            if val:
                clauses.append(f"{col}=?")
                values.append(val)
        if is_test is not None:
            clauses.append("is_test=?")
            values.append(int(is_test))
        where = " WHERE " + " AND ".join(clauses) if clauses else ""
        with self._connect() as db:
            total = db.execute("SELECT COUNT(*) FROM frames" + where, values).fetchone()[0]
            rows = db.execute("SELECT * FROM frames" + where + " ORDER BY received_at DESC LIMIT ? OFFSET ?",
                              values + [min(max(int(limit), 1), 100), max(int(offset), 0)]).fetchall()
        return {"items": [self._row(row) for row in rows], "total": total,
                "limit": min(max(int(limit), 1), 100), "offset": max(int(offset), 0)}

    @staticmethod
    def _row(row):
        result = dict(row)
        result["analysis"] = json.loads(result.pop("analysis_json")) if result.get("analysis_json") else None
        result["is_test"] = bool(result["is_test"])
        result.pop("file_path", None)
        return result

    def record_groq(self, status, response_ms=None, error=None, model_available=None):
        now = utc_now()
        success = status == "connected"
        with self._lock, self._connect() as db:
            db.execute("""INSERT INTO groq_health(id,status,model_available,last_success_at,last_failure_at,
                success_count,failure_count,last_response_ms,latest_error,updated_at)
                VALUES(1,?,?,?,?,?,?,?,?,?) ON CONFLICT(id) DO UPDATE SET
                status=excluded.status, model_available=COALESCE(excluded.model_available,groq_health.model_available),
                last_success_at=COALESCE(excluded.last_success_at,groq_health.last_success_at),
                last_failure_at=COALESCE(excluded.last_failure_at,groq_health.last_failure_at),
                success_count=groq_health.success_count+excluded.success_count,
                failure_count=groq_health.failure_count+excluded.failure_count,
                last_response_ms=excluded.last_response_ms,
                latest_error=COALESCE(excluded.latest_error,groq_health.latest_error), updated_at=excluded.updated_at""",
                (status, None if model_available is None else int(model_available), now if success else None,
                 None if success else now, int(success), int(not success), response_ms,
                 None if success else (str(error or status)[:500]), now))

    def groq_status(self, configured, model):
        with self._connect() as db:
            row = db.execute("SELECT * FROM groq_health WHERE id=1").fetchone()
        data = dict(row) if row else {}
        status = data.get("status", "not_tested") if configured else "not_configured"
        return {"configured": bool(configured), "status": status, "model": model,
                "model_available": bool(data["model_available"]) if data.get("model_available") is not None else None,
                "last_success_at": data.get("last_success_at"), "last_failure_at": data.get("last_failure_at"),
                "success_count": data.get("success_count", 0), "failure_count": data.get("failure_count", 0),
                "last_response_ms": data.get("last_response_ms"), "latest_error": data.get("latest_error"),
                "updated_at": data.get("updated_at")}

    def cleanup_expired(self):
        cutoff = (datetime.now(timezone.utc) - timedelta(days=self.retention_days)).isoformat()
        with self._lock, self._connect() as db:
            rows = db.execute("SELECT frame_id,file_path FROM frames WHERE received_at < ?", (cutoff,)).fetchall()
            for row in rows:
                path = Path(row["file_path"]).resolve()
                if path.is_relative_to(self.storage_dir):
                    path.unlink(missing_ok=True)
            db.execute("DELETE FROM frames WHERE received_at < ?", (cutoff,))
