"""Capture and sample camera/video frames for server-side Groq Vision analysis."""
import argparse
import logging
import os
import time

import cv2
import requests
from dotenv import load_dotenv

from vision.camera import open_source

# The Flask app loads the repository-root .env itself. The separately launched edge
# process must do the same or it cannot see EDGE_API_TOKEN / CAMERA_SOURCE.
ROOT_DIR = os.path.dirname(os.path.abspath(__file__))
load_dotenv(os.path.join(ROOT_DIR, "backend", ".env"), override=False)
load_dotenv(os.path.join(ROOT_DIR, ".env"), override=False)


def main(argv=None):
    parser = argparse.ArgumentParser(description=__doc__)
    parser.add_argument("--source", default=os.getenv("CAMERA_SOURCE", "0"), help="webcam index, video path, or RTSP URL")
    parser.add_argument("--backend-url", default=os.getenv("BACKEND_URL", "http://localhost:5000"))
    parser.add_argument("--coach-id", default=os.getenv("COACH_ID", "C1"))
    parser.add_argument("--interval", type=float, default=float(os.getenv("GROQ_ANALYSIS_INTERVAL_SECONDS", "5")))
    parser.add_argument("--width", type=int, default=1280)
    parser.add_argument("--quality", type=int, default=82)
    parser.add_argument("--show", action="store_true")
    parser.add_argument("--loop", action="store_true")
    args = parser.parse_args(argv)
    logging.basicConfig(level=logging.INFO, format="%(asctime)s %(levelname)s %(message)s")
    token = os.getenv("EDGE_API_TOKEN", "")
    if not token:
        parser.error("EDGE_API_TOKEN must be set for camera ingestion")
    try:
        source = open_source(args.source, loop=args.loop)
    except (OSError, ValueError) as exc:
        source_kind = "RTSP" if args.source.lower().startswith("rtsp://") else "network stream" if "://" in args.source else "local video or camera"
        logging.error("Cannot open configured %s source (%s)", source_kind, type(exc).__name__)
        return 1

    last_analysis = 0.0
    retry_interval = max(1.0, args.interval)
    rate_limited = False
    video_source = not getattr(source, "is_live", False)
    source_fps = source.fps if video_source else 0
    frame_interval = 1 / max(1.0, min(source_fps or 25.0, 60.0))
    last_video_frame = 0.0
    try:
        while True:
            if video_source:
                delay = frame_interval - (time.monotonic() - last_video_frame)
                if delay > 0:
                    time.sleep(delay)
            ok, frame = source.read()
            last_video_frame = time.monotonic()
            if not ok or frame is None:
                if getattr(source, "is_live", False):
                    continue
                break
            if args.show:
                cv2.imshow("SmartMetro sampled camera frame", frame)
                if cv2.waitKey(1) & 0xFF == ord("q"):
                    break
            now = time.monotonic()
            if now - last_analysis < retry_interval:
                continue
            last_analysis = now
            height, width = frame.shape[:2]
            if width > args.width:
                frame = cv2.resize(frame, (args.width, int(height * args.width / width)))
            encoded, jpg = cv2.imencode(".jpg", frame, [cv2.IMWRITE_JPEG_QUALITY, args.quality])
            if not encoded:
                logging.warning("Could not encode sampled frame; keeping last valid telemetry")
                continue
            try:
                response = requests.post(
                    f"{args.backend_url.rstrip('/')}/api/vision/analyze-frame",
                    params={"coach_id": args.coach_id,
                            "source": "rtsp" if args.source.lower().startswith("rtsp://") else "webcam" if args.source.isdigit() or args.source.lower() in ("camera", "picamera", "pi") else "video",
                            "captured_at": time.strftime("%Y-%m-%dT%H:%M:%S%z"),
                            "filename": os.path.basename(args.source) or "camera-frame.jpg"}, data=jpg.tobytes(),
                    headers={"Content-Type": "image/jpeg", "X-Edge-Token": token}, timeout=40)
                if response.ok:
                    logging.info("Groq estimate received for %s", args.coach_id)
                    # Once the provider has returned 429, keep the safer cadence
                    # after a successful retry instead of immediately triggering it again.
                    if not rate_limited:
                        retry_interval = max(1.0, args.interval)
                else:
                    detail = response.json().get("error", f"HTTP {response.status_code}")
                    logging.warning("Frame analysis failed: %s", detail)
                    # Flask translates Groq's upstream 429 into a 502 while retaining
                    # the safe, human-readable reason in its JSON error field.
                    if response.status_code == 429 or "rate limit" in detail.lower():
                        rate_limited = True
                        retry_interval = min(max(retry_interval * 2, 30.0), 300.0)
                        logging.warning("Backing off Groq requests to one every %.0f seconds", retry_interval)
            except requests.RequestException as exc:
                logging.warning("Backend unavailable; last telemetry is retained (%s)", exc)
    except KeyboardInterrupt:
        pass
    finally:
        source.release()
        if args.show:
            cv2.destroyAllWindows()
    return 0


if __name__ == "__main__":
    raise SystemExit(main())
