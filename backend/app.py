# app.py — Flask application entry point.
# Registers blueprints, configures CORS, holds the shared simulator instance.

import sys
import os
from dotenv import load_dotenv

_BACKEND_DIR = os.path.dirname(os.path.abspath(__file__))
_ROOT_DIR = os.path.dirname(_BACKEND_DIR)
if "pytest" not in sys.modules and os.environ.get("APP_ENV") != "test":
    load_dotenv(os.path.join(_BACKEND_DIR, ".env"), override=False)
    load_dotenv(os.path.join(_ROOT_DIR, ".env"), override=False)

# Ensure backend/ is on the path when run directly
sys.path.insert(0, os.path.dirname(os.path.abspath(__file__)))
# The repo root holds the shared `vision` package (density + ground-truth logic).
sys.path.insert(0, os.path.dirname(os.path.dirname(os.path.abspath(__file__))))

from flask import Flask, jsonify, g
from flask_cors import CORS

import config
from simulation import StationSimulator
from routes.simulation_routes import simulation_bp
from routes.vision_routes import vision_bp, groq_bp
from services.vision_service import VisionStateService
from services.frame_store import FrameStore
from services.camera_controller import CameraController
from auth import auth_bp


def create_app(vision_service: VisionStateService = None, frame_store: FrameStore = None) -> Flask:
    app = Flask(__name__)
    if os.getenv("APP_ENV") == "production" and not os.environ.get("SECRET_KEY"):
        raise RuntimeError("SECRET_KEY must be set in production")
    app.secret_key = os.environ.get("SECRET_KEY") or ("test-only-smartmetro-secret" if os.getenv("APP_ENV") == "test" else "development-only-change-me")
    app.config.update(SESSION_COOKIE_HTTPONLY=True, SESSION_COOKIE_SAMESITE="Lax",
                      SESSION_COOKIE_SECURE=os.getenv("APP_ENV") == "production", MAX_CONTENT_LENGTH=config.MAX_REQUEST_BYTES)

    # Allow all origins in development so Vite (localhost:5173) can reach us.
    # Restrict to specific origins in production.
    origins = [v.strip() for v in os.getenv("CORS_ORIGINS", "http://localhost:5173,http://127.0.0.1:5173").split(",") if v.strip()]
    CORS(app, resources={r"/api/*": {"origins": origins}}, supports_credentials=True)

    # One shared simulator instance for the lifetime of the process.
    # FUTURE: Replace with a session store if multi-user support is needed.
    simulator = StationSimulator()

    # Live telemetry from the Raspberry Pi / vision process (in-memory state).
    vision = vision_service or VisionStateService()
    frame_store = frame_store or FrameStore()
    camera_controller = CameraController()

    # Attach the data sources to the request context before every request.
    # Routes read them from flask.g — no global variable, cleanly testable.
    @app.before_request
    def attach_sources():
        g.simulator = simulator
        g.vision = vision
        g.frame_store = frame_store
        g.camera_controller = camera_controller

    app.register_blueprint(simulation_bp)
    app.register_blueprint(vision_bp)
    app.register_blueprint(groq_bp)
    app.register_blueprint(auth_bp)

    # ------------------------------------------------------------------
    # Health check — confirms the server is alive
    # ------------------------------------------------------------------
    @app.route("/api/health", methods=["GET"])
    def health():
        if hasattr(config, "refresh_groq_settings"):
            config.refresh_groq_settings()
        return jsonify({
            "status": "ok",
            "system": "SmartMetro",
            "data_source": {"mode": "groq" if config.DATA_SOURCE == "vision" else config.DATA_SOURCE,
                            "status": "configured" if config.GROQ_API_KEY else "key_missing"},
            "vision_live": vision.state()["any_live"],
            "vision_provider": "groq",
            "line": simulator.line["name"],
        })

    # ------------------------------------------------------------------
    # Generic error handlers
    # ------------------------------------------------------------------
    @app.errorhandler(404)
    def not_found(e):
        return jsonify({"error": "Endpoint not found"}), 404

    @app.errorhandler(500)
    def server_error(e):
        return jsonify({"error": "Internal server error", "detail": str(e)}), 500

    return app


if __name__ == "__main__":
    app = create_app()
    port = int(os.environ.get("PORT", 5000))
    print(f"SmartMetro backend running on http://localhost:{port} (DATA_SOURCE={config.DATA_SOURCE})")
    # use_reloader=False: the reloader would restart the in-memory vision state on file changes
    app.run(host="0.0.0.0", port=port, debug=os.getenv("APP_ENV", "development") == "development", use_reloader=False)
