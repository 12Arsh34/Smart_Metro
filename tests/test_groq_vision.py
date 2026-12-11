import json
from unittest.mock import Mock

import cv2
import numpy as np
import requests
import pytest

import config
from services.groq_vision import GroqVisionError, _parse_json, analyze_jpeg, test_connection as groq_connection_test
from services.vision_service import ValidationError


def counts():
    return {"total_people": 3, "seated_people": 1, "standing_people": 1, "unknown_people": 1,
            "occupied_seats": None, "empty_seats": None, "uncertain_seats": None,
            "visibility_notes": "Seats occluded"}


def jpeg():
    return cv2.imencode(".jpg", np.zeros((48, 64, 3), dtype=np.uint8))[1].tobytes()


def test_groq_json_counts_and_nullable_seats():
    result = _parse_json(json.dumps(counts()))
    assert result["total_people"] == 3
    assert result["occupied_seats"] is None


@pytest.mark.parametrize("body", ["not json", json.dumps({"total_people": 3, "seated_people": 2,
                                                              "standing_people": 0, "unknown_people": 0})])
def test_malformed_or_inconsistent_groq_response_rejected(body):
    with pytest.raises(GroqVisionError):
        _parse_json(body)


def test_missing_key_and_invalid_image_are_reported(monkeypatch):
    monkeypatch.setattr(config, "GROQ_API_KEY", "")
    with pytest.raises(ValidationError, match="JPEG"):
        analyze_jpeg(b"", "C1")
    with pytest.raises(GroqVisionError, match="not configured"):
        analyze_jpeg(jpeg(), "C1")


def test_groq_request_normalizes_returned_values(monkeypatch):
    monkeypatch.setattr(config, "GROQ_API_KEY", "test-only")
    response = Mock()
    response.json.return_value = {"choices": [{"message": {"content": json.dumps(counts())}}]}
    response.raise_for_status.return_value = None
    mocked = Mock(return_value=response)
    monkeypatch.setattr("services.groq_vision.requests.post", mocked)
    result = analyze_jpeg(jpeg(), "C2")
    assert result["coach_id"] == "C2" and result["total_people"] == 3
    assert "Authorization" in mocked.call_args.kwargs["headers"]


def test_groq_connection_checks_model_and_text_completion(monkeypatch):
    monkeypatch.setattr(config, "GROQ_API_KEY", "test-only")
    models = Mock()
    models.status_code = 200
    models.json.return_value = {"data": [{"id": config.GROQ_VISION_MODEL}]}
    models.raise_for_status.return_value = None
    completion = Mock()
    completion.status_code = 200
    completion.json.return_value = {"choices": [{"message": {"content": "OK"}}]}
    completion.raise_for_status.return_value = None
    monkeypatch.setattr("services.groq_vision.requests.get", Mock(return_value=models))
    monkeypatch.setattr("services.groq_vision.requests.post", Mock(return_value=completion))
    result = groq_connection_test()
    assert result["status"] == "connected" and result["model_available"] is True
    assert result["model"] == config.GROQ_VISION_MODEL and result["response_time_ms"] >= 0


def test_groq_connection_reports_authentication_failure(monkeypatch):
    monkeypatch.setattr(config, "GROQ_API_KEY", "invalid")
    response = Mock(status_code=401)
    monkeypatch.setattr("services.groq_vision.requests.get", Mock(return_value=response))
    result = groq_connection_test()
    assert result["status"] == "authentication_failed"


def test_analyze_frame_edge_endpoint_updates_shared_state_and_snapshot(tmp_path, monkeypatch):
    from app import create_app
    from services.frame_store import FrameStore
    from services.vision_service import VisionStateService
    monkeypatch.setenv("EDGE_API_TOKEN", "edge-token")
    monkeypatch.setattr(config, "GROQ_API_KEY", "server-secret")
    service = VisionStateService(seat_config_path=str(tmp_path / "seats.json"),
                                 eval_log_path=str(tmp_path / "eval.json"))
    client = create_app(service, FrameStore(db_path=tmp_path / "frames.sqlite3",
                                           storage_dir=tmp_path / "frames")).test_client()
    frame = jpeg()
    assert client.post("/api/vision/analyze-frame?coach_id=C1", data=frame,
                       content_type="image/jpeg").status_code == 401

    response = Mock()
    response.json.return_value = {"choices": [{"message": {"content": json.dumps(counts())}}]}
    response.raise_for_status.return_value = None
    monkeypatch.setattr("services.groq_vision.requests.post", Mock(return_value=response))
    result = client.post("/api/vision/analyze-frame?coach_id=C1", data=frame,
                         content_type="image/jpeg", headers={"X-Edge-Token": "edge-token"})
    assert result.status_code == 200
    assert result.json["total_people"] == 3
    assert result.json["occupancy_percentage"] == 7.5
    assert result.json["density_status"] == "LOW"
    assert result.json["source"] == "groq_vision"
    assert service.get_frame("C1")[0] == frame


@pytest.mark.parametrize("failure, message", [
    (requests.Timeout("slow"), "timed out"),
    (requests.HTTPError(response=Mock(status_code=429)), "rate limit"),
])
def test_groq_timeout_and_rate_limit_are_normalized(monkeypatch, failure, message):
    monkeypatch.setattr(config, "GROQ_API_KEY", "test-only")
    response = Mock()
    response.raise_for_status.side_effect = failure
    monkeypatch.setattr("services.groq_vision.requests.post", Mock(return_value=response))
    with pytest.raises(GroqVisionError, match=message):
        analyze_jpeg(jpeg(), "C1")
