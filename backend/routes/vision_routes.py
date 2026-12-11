# routes/vision_routes.py — REST endpoints for real computer-vision telemetry.
# Routes only parse/serialise; all logic lives in VisionStateService.

import hashlib
import os
import uuid
import threading
import time
from datetime import datetime
from pathlib import Path

from flask import Blueprint, Response, g, jsonify, request, send_file, session
from werkzeug.utils import secure_filename

import config
from services.vision_service import ValidationError, normalize_coach_id
from services.groq_vision import analyze_jpeg, GroqVisionError, test_connection
from auth import require_admin, require_edge, require_login
import logging
from vision.density import compute_stats

log = logging.getLogger(__name__)
_TEST_ANALYSIS_LOCK = threading.Lock()
_EXTERNAL_ANALYSIS_LOCK = threading.Lock()

vision_bp = Blueprint("vision", __name__, url_prefix="/api/vision")
groq_bp = Blueprint("groq_admin", __name__, url_prefix="/api/admin/groq")


def _record_groq_result(status, response_ms, error=None, model_available=None):
    g.frame_store.record_groq(status, response_ms, error, model_available)


def _public_frame(item):
    if not item:
        return None
    return {**item, "image_url": f"/api/vision/frames/{item['frame_id']}/image",
            "analysis_url": f"/api/vision/frames/{item['frame_id']}/analysis"}


def _analyze_received_frame(data, coach_id, source, captured_at=None, filename="frame.jpg", is_test=False, force=False):
    if is_test and not _TEST_ANALYSIS_LOCK.acquire(blocking=False):
        return {"error": "A vision test analysis is already running. Try again shortly."}, 409
    try:
        frame = g.frame_store.receive(data, coach_id, source, captured_at, filename, is_test)
    except Exception:
        if is_test:
            _TEST_ANALYSIS_LOCK.release()
        raise
    if frame.get("duplicate"):
        if is_test:
            _TEST_ANALYSIS_LOCK.release()
        return {"frame": _public_frame(g.frame_store.get(frame["frame_id"])), "duplicate": True,
                "analysis": frame.get("analysis"), "test_analysis": bool(is_test)}, 200
    cached = None if force else g.frame_store.find_cached_analysis(frame["sha256"])
    if cached and cached.get("analysis"):
        try:
            reused = dict(cached["analysis"])
            reused["coach_id"] = coach_id
            reused["cached"] = True
            if not is_test:
                reused_ingest = {**reused, "source": "groq_vision"}
                normalized = g.vision.ingest(reused_ingest)
                normalized.update(source="groq_vision", model=cached.get("model"), processing_ms=0.0, cached=True)
                g.vision.set_frame(coach_id, data)
                g.vision.set_analysis_status("ok")
            else:
                normalized = reused
            saved = g.frame_store.update(frame["frame_id"], "COMPLETED", cached.get("model"), 0.0, normalized)
            return {"frame": _public_frame(saved), "analysis": normalized, "cached": True, "test_analysis": bool(is_test)}, 200
        finally:
            if is_test:
                _TEST_ANALYSIS_LOCK.release()
    if not _EXTERNAL_ANALYSIS_LOCK.acquire(blocking=False):
        g.frame_store.update(frame["frame_id"], "FAILED", error="Another vision analysis job is currently active")
        if is_test:
            _TEST_ANALYSIS_LOCK.release()
        return {"frame": _public_frame(g.frame_store.get(frame["frame_id"])),
                "error": "Another vision analysis job is currently active. Try again shortly."}, 409
    started = time.perf_counter()
    try:
        g.frame_store.update(frame["frame_id"], "ANALYZING")
        analysis_coach = "C1" if coach_id == "UNASSIGNED" else coach_id
        result = analyze_jpeg(frame["analysis_jpeg"], analysis_coach)
        processing_ms = round((time.perf_counter() - started) * 1000, 1)
        result.update(source="groq_vision", model=config.GROQ_VISION_MODEL, processing_ms=processing_ms)
        if is_test:
            clean = g.vision.validate(result)
            values = clean["values"]
            normalized = {"coach_id": coach_id, "timestamp": clean["timestamp"],
                "source": "groq_vision_test", "visibility_notes": result.get("visibility_notes", ""),
                **compute_stats(values["seated_people"], values["standing_people"], values["unknown_people"],
                    values["occupied_seats"], values["empty_seats"], values["uncertain_seats"],
                    config.MAX_PASSENGERS_PER_COACH,
                    (config.THRESHOLD_MODERATE, config.THRESHOLD_HIGH, config.THRESHOLD_CRITICAL)),
                "model": config.GROQ_VISION_MODEL, "processing_ms": processing_ms}
        else:
            normalized = g.vision.ingest(result)
            normalized.update(source="groq_vision", model=config.GROQ_VISION_MODEL, processing_ms=processing_ms)
            g.vision.set_frame(coach_id, data)
            g.vision.set_analysis_status("ok")
        _record_groq_result("connected", processing_ms, model_available=True)
        saved = g.frame_store.update(frame["frame_id"], "COMPLETED", config.GROQ_VISION_MODEL,
                                     processing_ms, normalized)
        return {"frame": _public_frame(saved), "analysis": normalized, "test_analysis": bool(is_test)}, 200
    except ValidationError as exc:
        processing_ms = round((time.perf_counter() - started) * 1000, 1)
        g.frame_store.update(frame["frame_id"], "FAILED", config.GROQ_VISION_MODEL,
                             processing_ms, error="Groq response failed backend validation")
        _record_groq_result("api_error", processing_ms, "Groq response failed backend validation")
        return {"frame": _public_frame(g.frame_store.get(frame["frame_id"])),
                "error": "Groq response failed backend validation", "details": exc.errors}, 502
    except GroqVisionError as exc:
        message = str(exc)
        retry_after = getattr(exc, "retry_after_seconds", None)
        processing_ms = round((time.perf_counter() - started) * 1000, 1)
        status = "rate_limited" if "rate limit" in message.lower() else (
            "authentication_failed" if "(401)" in message else "api_error")
        g.frame_store.update(frame["frame_id"], "FAILED", config.GROQ_VISION_MODEL,
                             processing_ms, error=message)
        _record_groq_result(status, processing_ms, message)
        if not is_test:
            g.vision.set_analysis_status("error", message)
        log.warning("Groq frame analysis failed for %s: %s", coach_id, message)
        payload = {"frame": _public_frame(g.frame_store.get(frame["frame_id"])), "error": message,
                   "status": status,
                   "last_valid_telemetry_retained": (not is_test and g.vision.coach(coach_id) is not None)}
        if retry_after is not None:
            payload["retry_after_seconds"] = retry_after
        return payload, 502
    finally:
        _EXTERNAL_ANALYSIS_LOCK.release()
        if is_test:
            _TEST_ANALYSIS_LOCK.release()


def _stored_images():
    root = Path(__file__).resolve().parents[1] / "demo_img"
    images = {}
    for path in sorted(root.glob("*")):
        if not path.is_file() or path.suffix.lower() not in (".jpg", ".jpeg", ".png", ".webp"):
            continue
        rel = path.name
        image_id = hashlib.sha256(rel.encode("utf-8")).hexdigest()[:20]
        images[image_id] = path.resolve()
    return images


def _bad_request(exc: ValidationError):
    return jsonify({"error": "Validation failed", "details": exc.errors}), 400


def _json_body():
    return request.get_json(silent=True)


@vision_bp.route("/state", methods=["GET"])
@require_login
def get_state():
    """GET /api/vision/state — latest telemetry of every coach + recent alerts."""
    if session.get("role") != "ADMIN":
        return jsonify(g.vision.passenger_state())
    return jsonify(g.vision.state())


@vision_bp.route("/telemetry", methods=["POST"])
@require_edge
def post_telemetry():
    """POST /api/vision/telemetry — edge node pushes one JSON telemetry message."""
    try:
        return jsonify(g.vision.ingest(_json_body())), 200
    except ValidationError as exc:
        return _bad_request(exc)


@vision_bp.route("/coach/<coach_id>", methods=["GET"])
@require_admin
def get_coach(coach_id):
    if normalize_coach_id(coach_id) is None:
        return jsonify({"error": f"Invalid coach id '{coach_id}'"}), 400
    state = g.vision.coach(coach_id)
    if state is None:
        return jsonify({"error": f"No telemetry received for coach {coach_id}"}), 404
    return jsonify(state)


@vision_bp.route("/alerts", methods=["GET"])
@require_login
def get_alerts():
    return jsonify({"alerts": g.vision.alerts()})


@vision_bp.route("/evaluation", methods=["GET"])
@require_admin
def get_evaluation():
    """GET /api/vision/evaluation[?coach_id=C1] — metrics from real ground truth only."""
    return jsonify(g.vision.evaluation(request.args.get("coach_id")))


@vision_bp.route("/evaluation", methods=["DELETE"])
@require_admin
def clear_evaluation():
    g.vision.clear_evaluation()
    return jsonify({"status": "cleared"})


@vision_bp.route("/ground-truth", methods=["POST"])
@require_admin
def post_ground_truth():
    """POST /api/vision/ground-truth — evaluator enters the actual number of people."""
    try:
        return jsonify(g.vision.add_ground_truth(_json_body())), 201
    except ValidationError as exc:
        return _bad_request(exc)


@vision_bp.route("/seat-config/<coach_id>", methods=["GET"])
@require_admin
def get_seat_config(coach_id):
    cfg = g.vision.get_seat_config(coach_id)
    if cfg is None:
        return jsonify({"error": f"No seat configuration for coach {coach_id}"}), 404
    return jsonify(cfg)


@vision_bp.route("/seat-config/<coach_id>", methods=["POST"])
@require_admin
def post_seat_config(coach_id):
    try:
        return jsonify(g.vision.set_seat_config(coach_id, _json_body())), 200
    except ValidationError as exc:
        return _bad_request(exc)


@vision_bp.route("/frame", methods=["POST"])
@require_edge
def post_frame():
    """POST /api/vision/frame?coach_id=C1 — latest ANNOTATED snapshot (JPEG body), not raw video."""
    data = request.get_data(cache=False)
    if len(data) > config.MAX_FRAME_BYTES:
        return jsonify({"error": "Frame too large"}), 413
    if not g.vision.set_frame(request.args.get("coach_id", "C1"), data):
        return jsonify({"error": "Body must be a JPEG image and coach_id valid"}), 400
    return jsonify({"status": "ok"})


@vision_bp.route("/frame", methods=["GET"])
@require_admin
def get_frame():
    """GET /api/vision/frame?coach_id=C1 — latest annotated snapshot as image/jpeg."""
    item = g.vision.get_frame(request.args.get("coach_id", "C1"))
    if item is None:
        return jsonify({"error": "No frame available"}), 404
    return Response(item[0], mimetype="image/jpeg", headers={"Cache-Control": "no-store"})


@vision_bp.route("/analyze-frame", methods=["POST"])
@require_edge
def analyze_frame():
    """Backward-compatible edge upload; persists the image before Groq analysis."""
    return _receive_edge_frame()


@vision_bp.route("/frames", methods=["POST"])
@require_edge
def receive_edge_frame():
    """Persist and analyze a JPEG/PNG/WebP submitted by an authenticated edge node."""
    return _receive_edge_frame()


def _receive_edge_frame():
    data = request.get_data(cache=False)
    coach_id = normalize_coach_id(request.args.get("coach_id", "C1"))
    if len(data) > config.MAX_FRAME_BYTES:
        return jsonify({"error": "Frame too large"}), 413
    if coach_id is None:
        return jsonify({"error": "coach_id must be C1 through C4"}), 400
    try:
        image = g.frame_store.inspect_image(data)
    except ValueError as exc:
        return jsonify({"error": str(exc)}), 400
    source = request.args.get("source") or request.headers.get("X-Image-Source", "edge_node")
    captured_at = request.args.get("captured_at")
    if captured_at:
        try:
            datetime.fromisoformat(captured_at.replace("Z", "+00:00"))
        except ValueError:
            return jsonify({"error": "captured_at must be an ISO-8601 timestamp"}), 400
    payload, status = _analyze_received_frame(data, coach_id, source,
        captured_at, request.args.get("filename", "frame"), False)
    if payload.get("duplicate"):
        item = payload["frame"]
        telemetry = item.get("analysis") or {}
        return jsonify({**telemetry, "frame": item, "duplicate": True}), status
    if status != 200:
        return jsonify(payload), status
    return jsonify({**payload["analysis"], "frame": payload["frame"]}), status


@vision_bp.route("/frames", methods=["GET"])
@require_admin
def list_frames():
    page = g.frame_store.list(coach_id=request.args.get("coach_id"), source=request.args.get("source"),
        status=request.args.get("status"), is_test=(request.args.get("is_test") == "true") if request.args.get("is_test") else None,
        limit=request.args.get("limit", 50), offset=request.args.get("offset", 0))
    page["items"] = [_public_frame(item) for item in page["items"]]
    return jsonify(page)


@vision_bp.route("/frames/<frame_id>", methods=["GET"])
@require_admin
def get_frame_record(frame_id):
    item = g.frame_store.get(frame_id)
    return (jsonify(_public_frame(item)), 200) if item else (jsonify({"error": "Frame not found"}), 404)


@vision_bp.route("/frames/<frame_id>/image", methods=["GET"])
@require_admin
def get_stored_frame_image(frame_id):
    item = g.frame_store.get(frame_id)
    path = g.frame_store.get_image_path(frame_id)
    if not item or not path:
        return jsonify({"error": "Frame image not found"}), 404
    return send_file(path, mimetype=item["mime_type"], conditional=True, max_age=0)


@vision_bp.route("/frames/<frame_id>/thumbnail", methods=["GET"])
@require_admin
def get_stored_frame_thumbnail(frame_id):
    item = g.frame_store.get(frame_id)
    path = g.frame_store.get_image_path(frame_id)
    if not item or not path:
        return jsonify({"error": "Frame image not found"}), 404
    import cv2
    import numpy as np
    frame = cv2.imdecode(np.frombuffer(path.read_bytes(), dtype=np.uint8), cv2.IMREAD_COLOR)
    if frame is None:
        return jsonify({"error": "Stored frame is not decodable"}), 500
    height, width = frame.shape[:2]
    if width > 480:
        frame = cv2.resize(frame, (480, max(1, round(height * 480 / width))), interpolation=cv2.INTER_AREA)
    ok, encoded = cv2.imencode(".jpg", frame, [cv2.IMWRITE_JPEG_QUALITY, 72])
    if not ok:
        return jsonify({"error": "Could not create frame preview"}), 500
    return Response(encoded.tobytes(), mimetype="image/jpeg", headers={"Cache-Control": "private, max-age=60"})


@vision_bp.route("/frames/<frame_id>/analysis", methods=["GET"])
@require_admin
def get_frame_analysis(frame_id):
    item = g.frame_store.get(frame_id)
    if not item:
        return jsonify({"error": "Frame not found"}), 404
    return jsonify({"frame_id": frame_id, "status": item["status"], "model": item["model"],
        "processing_ms": item["processing_ms"], "analysis": item["analysis"], "error": item["error"]})


def _annotated_image_for(path: Path):
    stem = path.stem.lower().replace(" ", "")
    output_dir = Path(__file__).resolve().parents[1] / "demo_output"
    candidate = output_dir / f"{stem}_result.png"
    return candidate.resolve() if candidate.is_file() else None


@groq_bp.route("/status", methods=["GET"])
@require_admin
def groq_status():
    if hasattr(config, "refresh_groq_settings"):
        config.refresh_groq_settings()
    status = g.frame_store.groq_status(bool(config.GROQ_API_KEY), config.GROQ_VISION_MODEL)
    status["cache"] = g.frame_store.cache_summary()
    return jsonify(status)


@groq_bp.route("/test-connection", methods=["POST"])
@require_admin
def groq_test_connection():
    result = test_connection()
    _record_groq_result(result["status"], result.get("response_time_ms"), result.get("error"),
                        result.get("model_available"))
    return jsonify(result), 200 if result["status"] == "connected" else 502


@groq_bp.route("/test-vision", methods=["POST"])
@require_admin
def groq_test_vision():
    uploaded = request.files.get("image")
    if not uploaded:
        return jsonify({"error": "Select an image file"}), 400
    data = uploaded.read(config.MAX_FRAME_BYTES + 1)
    if len(data) > config.MAX_FRAME_BYTES:
        return jsonify({"error": "Image exceeds the configured 2 MB upload limit"}), 413
    coach_id = normalize_coach_id(request.form.get("coach_id")) or "UNASSIGNED"
    filename = secure_filename(uploaded.filename or "test-image")
    try:
        g.frame_store.inspect_image(data)
    except ValueError as exc:
        return jsonify({"error": str(exc)}), 400
    result, status = _analyze_received_frame(data, coach_id, "manual_test", is_test=True, filename=filename)
    return jsonify(result), status


@groq_bp.route("/stored-images", methods=["GET"])
@require_admin
def list_stored_images():
    images = []
    for image_id, path in _stored_images().items():
        stat = path.stat()
        raw = path.read_bytes()
        digest = hashlib.sha256(raw).hexdigest()
        info = g.frame_store.inspect_image(raw)
        annotated = _annotated_image_for(path)
        cached = g.frame_store.find_cached_analysis(digest)
        images.append({
            "image_id": image_id,
            "filename": path.name,
            "coach_id": "UNASSIGNED",
            "width": info["width"],
            "height": info["height"],
            "size_bytes": stat.st_size,
            "sha256": digest,
            "image_url": f"/api/admin/groq/stored-images/{image_id}/image",
            "annotated_available": bool(annotated),
            "annotated_url": f"/api/admin/groq/stored-images/{image_id}/annotated" if annotated else None,
            "cached_analysis": cached["analysis"] if cached else None,
            "cached_at": cached["received_at"] if cached else None,
            "processing_ms": cached["processing_ms"] if cached else None,
        })
    return jsonify({"items": images, "total": len(images)})


@groq_bp.route("/stored-images/<image_id>/image", methods=["GET"])
@require_admin
def get_stored_demo_image(image_id):
    path = _stored_images().get(image_id)
    if not path:
        return jsonify({"error": "Stored image not found"}), 404
    return send_file(path, conditional=True, max_age=0)


@groq_bp.route("/stored-images/<image_id>/annotated", methods=["GET"])
@require_admin
def get_stored_demo_annotated(image_id):
    path = _stored_images().get(image_id)
    annotated = _annotated_image_for(path) if path else None
    if not annotated:
        return jsonify({"error": "Annotated image not found"}), 404
    return send_file(annotated, conditional=True, max_age=0)


@groq_bp.route("/stored-images/<image_id>/test", methods=["POST"])
@require_admin
def analyze_stored_demo_image(image_id):
    path = _stored_images().get(image_id)
    if not path:
        return jsonify({"error": "Stored image not found"}), 404
    body = request.get_json(silent=True) or {}
    coach_id = normalize_coach_id(body.get("coach_id")) or "UNASSIGNED"
    force = bool(body.get("force", False))
    data = path.read_bytes()
    try:
        g.frame_store.inspect_image(data)
    except ValueError as exc:
        return jsonify({"error": str(exc)}), 400
    payload, status = _analyze_received_frame(data, coach_id, "stored_demo", filename=path.name, is_test=True, force=force)
    return jsonify(payload), status


@groq_bp.route("/camera/status", methods=["GET"])
@require_admin
def camera_status():
    latest = g.frame_store.list(limit=1, is_test=False)["items"]
    groq = g.frame_store.groq_status(bool(config.GROQ_API_KEY), config.GROQ_VISION_MODEL)
    return jsonify({"camera": g.camera_controller.status(),
        "backend_ingestion": "received" if latest else "waiting",
        "last_frame": _public_frame(latest[0]) if latest else None,
        "groq_analysis": groq["status"], "model": config.GROQ_VISION_MODEL})


@groq_bp.route("/camera/start", methods=["POST"])
@require_admin
def start_camera():
    body = request.get_json(silent=True) or {}
    coach_id = normalize_coach_id(body.get("coach_id", "C1"))
    if not coach_id:
        return jsonify({"error": "coach_id must be C1 through C4"}), 400
    try:
        interval = float(body.get("interval", config.GROQ_ANALYSIS_INTERVAL_SECONDS))
    except (TypeError, ValueError):
        return jsonify({"error": "interval must be between 1 and 300 seconds"}), 400
    if not 1 <= interval <= 300:
        return jsonify({"error": "interval must be between 1 and 300 seconds"}), 400
    source = str(body.get("source", "0")).strip()
    if len(source) > 512 or any(char in source for char in ("\n", "\r", "\x00")):
        return jsonify({"error": "Invalid camera source"}), 400
    if not (source in ("0", "camera") or source.startswith("rtsp://") or source.startswith("https://") or source.startswith("http://")):
        video_root = (Path(__file__).resolve().parents[1] / "storage" / "videos").resolve()
        candidate = Path(source).resolve()
        if not candidate.is_relative_to(video_root) or not candidate.is_file():
            return jsonify({"error": "Source must be webcam, RTSP URL, or a video uploaded through this dashboard"}), 400
    started, status = g.camera_controller.start(source, coach_id, interval)
    return jsonify({"started": started, "camera": status,
                    "message": "Camera sampler started" if started else "A camera sampler is already running"}), 200 if started else 409


@groq_bp.route("/camera/stop", methods=["POST"])
@require_admin
def stop_camera():
    return jsonify({"camera": g.camera_controller.stop()})


@groq_bp.route("/video", methods=["POST"])
@require_admin
def upload_video():
    upload = request.files.get("video")
    if not upload:
        return jsonify({"error": "Select a video file"}), 400
    data = upload.read(100 * 1024 * 1024 + 1)
    if len(data) > 100 * 1024 * 1024:
        return jsonify({"error": "Video exceeds the 100 MB upload limit"}), 413
    filename = secure_filename(upload.filename or "")
    if Path(filename).suffix.lower() not in (".mp4", ".mov", ".avi", ".mkv", ".webm"):
        return jsonify({"error": "Supported video formats: MP4, MOV, AVI, MKV, WEBM"}), 400
    video_root = Path(__file__).resolve().parents[1] / "storage" / "videos"
    video_root.mkdir(parents=True, exist_ok=True)
    target = video_root / f"VID-{uuid.uuid4().hex[:16].upper()}-{filename}"
    target.write_bytes(data)
    import cv2
    cap = cv2.VideoCapture(str(target))
    valid, frame = cap.read()
    cap.release()
    if not valid or frame is None:
        target.unlink(missing_ok=True)
        return jsonify({"error": "Uploaded video could not be decoded"}), 400
    return jsonify({"status": "uploaded", "source_id": str(target.resolve()),
                    "filename": filename, "size_bytes": len(data)}), 201
