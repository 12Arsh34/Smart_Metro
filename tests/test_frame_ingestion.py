import io

import cv2
import numpy as np
import pytest

import config
import routes.vision_routes as vision_routes
from app import create_app
from services.frame_store import FrameStore
from services.vision_service import VisionStateService


def jpeg_bytes():
    ok, encoded = cv2.imencode(".jpg", np.full((48, 64, 3), 120, dtype=np.uint8))
    assert ok
    return encoded.tobytes()


@pytest.fixture
def app_clients(tmp_path, monkeypatch):
    monkeypatch.setenv("APP_ENV", "development")
    monkeypatch.setenv("ADMIN_EMAIL", "admin@frames.test")
    monkeypatch.setenv("ADMIN_PASSWORD", "secure-admin-password")
    monkeypatch.setenv("USER_EMAIL", "user@frames.test")
    monkeypatch.setenv("USER_PASSWORD", "secure-user-password")
    monkeypatch.setenv("EDGE_API_TOKEN", "frame-test-token")
    store = FrameStore(db_path=tmp_path / "frames.sqlite3", storage_dir=tmp_path / "frames")
    app = create_app(VisionStateService(eval_log_path=str(tmp_path / "eval.json")), store)
    admin, user = app.test_client(), app.test_client()
    for client, email, password in ((admin, "admin@frames.test", "secure-admin-password"),
                                    (user, "user@frames.test", "secure-user-password")):
        assert client.post("/api/auth/login", json={"email": email, "password": password}).status_code == 200
    return app, admin, user


def test_received_frame_persisted_and_private(app_clients, monkeypatch):
    attempts = []
    def fail_analysis(*_):
        attempts.append(1)
        raise vision_routes.GroqVisionError("Groq rate limit exceeded")
    monkeypatch.setattr(vision_routes, "analyze_jpeg", fail_analysis)
    _, admin, user = app_clients
    image = jpeg_bytes()
    response = admin.post("/api/vision/frames?coach_id=C2&source=test-camera", data=image,
                          headers={"X-Edge-Token": "frame-test-token", "Content-Type": "image/jpeg"})
    assert response.status_code == 502  # no Groq mock on this receive-only failure path
    frames = admin.get("/api/vision/frames").json
    assert frames["total"] == 1
    frame = frames["items"][0]
    assert frame["coach_id"] == "C2" and frame["source"] == "test-camera"
    assert frame["width"] == 64 and frame["height"] == 48 and len(frame["sha256"]) == 64
    assert frame["status"] == "FAILED" and frame["error"]
    duplicate = admin.post("/api/vision/frames?coach_id=C2&source=test-camera", data=image,
                           headers={"X-Edge-Token": "frame-test-token", "Content-Type": "image/jpeg"})
    assert duplicate.status_code == 200 and duplicate.json["duplicate"] is True
    assert len(attempts) == 1 and admin.get("/api/vision/frames").json["total"] == 1
    assert user.get("/api/vision/frames").status_code == 403
    assert user.get(f"/api/vision/frames/{frame['frame_id']}/image").status_code == 403
    assert user.get("/api/vision/evaluation").status_code == 403
    assert user.get("/api/vision/coach/C2").status_code == 403
    passenger_state = user.get("/api/vision/state").json
    assert "forecasts" not in passenger_state and "model" not in passenger_state
    assert admin.get(f"/api/vision/frames/{frame['frame_id']}/image").data == image
    thumb = admin.get(f"/api/vision/frames/{frame['frame_id']}/thumbnail")
    assert thumb.status_code == 200 and thumb.mimetype == "image/jpeg"
    assert user.get(f"/api/vision/frames/{frame['frame_id']}/thumbnail").status_code == 403


def test_test_analysis_is_persisted_but_does_not_change_live_coach(app_clients, monkeypatch):
    _, admin, _ = app_clients
    monkeypatch.setattr(config, "GROQ_API_KEY", "test-secret")
    monkeypatch.setattr(vision_routes, "analyze_jpeg", lambda data, coach: {
        "coach_id": coach, "timestamp": "2026-12-11T12:00:00Z", "total_people": 3,
        "seated_people": 1, "standing_people": 1, "unknown_people": 1,
        "occupied_seats": None, "empty_seats": None, "uncertain_seats": None,
        "visibility_notes": "Partial occlusion"})
    result = admin.post("/api/admin/groq/test-vision", data={
        "image": (io.BytesIO(jpeg_bytes()), "test.png"), "coach_id": "C2"}, content_type="multipart/form-data")
    assert result.status_code == 200
    body = result.json
    assert body["test_analysis"] is True
    assert body["frame"]["status"] == "COMPLETED" and body["frame"]["is_test"] is True
    assert body["analysis"]["total_people"] == 3
    assert body["analysis"]["occupancy_percentage"] == round(3 / config.MAX_PASSENGERS_PER_COACH * 100, 1)
    assert admin.get("/api/vision/coach/C2").status_code == 404
    assert admin.get("/api/admin/groq/status").json["success_count"] == 1


def test_bad_image_rejected_without_storing(app_clients):
    _, admin, _ = app_clients
    response = admin.post("/api/admin/groq/test-vision", data={
        "image": (io.BytesIO(b"not-image"), "bad.jpg")}, content_type="multipart/form-data")
    assert response.status_code == 400
    assert admin.get("/api/vision/frames").json["total"] == 0


def test_edge_token_and_user_image_access_rules(app_clients):
    app, admin, user = app_clients
    anonymous = app.test_client()
    image = jpeg_bytes()
    assert anonymous.post("/api/vision/frames?coach_id=C1", data=image,
        headers={"Content-Type": "image/jpeg"}).status_code == 401
    assert user.post("/api/vision/frames?coach_id=C1", data=image,
        headers={"Content-Type": "image/jpeg", "X-Edge-Token": "wrong"}).status_code == 401
    assert user.get("/api/admin/groq/status").status_code == 403
