"""One admin-controlled edge sampler process per Flask backend instance."""
import os
import subprocess
import sys
import threading
from pathlib import Path


class CameraController:
    def __init__(self):
        self._lock = threading.RLock()
        self._process = None
        self._log_handle = None
        self._source_label = None
        self._log_path = Path(__file__).resolve().parents[1] / "storage" / "camera-worker.log"

    def status(self):
        with self._lock:
            running = self._process is not None and self._process.poll() is None
            return {"status": "running" if running else "stopped", "source": self._source_label if running else None,
                    "pid": self._process.pid if running else None}

    def start(self, source, coach_id="C1", interval=5):
        with self._lock:
            if self._process is not None and self._process.poll() is None:
                return False, self.status()
            root = Path(__file__).resolve().parents[2]
            runner = root / "run_vision.py"
            self._log_path.parent.mkdir(parents=True, exist_ok=True)
            self._log_handle = open(self._log_path, "a", encoding="utf-8")
            args = [sys.executable, str(runner), "--source", str(source), "--coach-id", coach_id,
                    "--interval", str(interval)]
            if not str(source).isdigit() and source != "camera" and not str(source).startswith(("rtsp://", "http://", "https://")):
                args.append("--loop")
            try:
                self._process = subprocess.Popen(args, cwd=root, stdout=self._log_handle,
                    stderr=subprocess.STDOUT, env=os.environ.copy(), close_fds=True)
            except OSError:
                self._log_handle.close()
                self._log_handle = None
                raise
            self._source_label = "webcam" if str(source).isdigit() or source == "camera" else (
                "RTSP" if str(source).startswith("rtsp://") else "video")
            return True, self.status()

    def stop(self):
        with self._lock:
            process = self._process
            if process is not None and process.poll() is None:
                process.terminate()
                try:
                    process.wait(timeout=5)
                except subprocess.TimeoutExpired:
                    process.kill()
                    process.wait(timeout=2)
            if self._log_handle:
                self._log_handle.close()
                self._log_handle = None
            self._process = None
            self._source_label = None
            return self.status()
