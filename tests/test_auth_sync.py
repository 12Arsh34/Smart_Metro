import config
from app import create_app
from services.vision_service import VisionStateService


def make_client(tmp_path, monkeypatch, role):
    monkeypatch.setenv("APP_ENV", "development")
    monkeypatch.setenv("ADMIN_EMAIL", "admin@smartmetro.test")
    monkeypatch.setenv("ADMIN_PASSWORD", "correct horse battery")
    monkeypatch.setenv("USER_EMAIL", "user@smartmetro.test")
    monkeypatch.setenv("USER_PASSWORD", "read only password")
    service = VisionStateService(seat_config_path=str(tmp_path / f"{role}-seats.json"),
                                 eval_log_path=str(tmp_path / f"{role}-eval.json"))
    client = create_app(service).test_client()
    email, password = (("admin@smartmetro.test", "correct horse battery") if role == "ADMIN"
                       else ("user@smartmetro.test", "read only password"))
    assert client.post("/api/auth/login", json={"email": email, "password": password}).status_code == 200
    return client


def test_admin_and_user_sessions_share_station_state_and_user_is_read_only(tmp_path, monkeypatch):
    monkeypatch.setattr(config, "DATA_SOURCE", "simulation")
    monkeypatch.setenv("APP_ENV", "development")
    monkeypatch.setenv("ADMIN_EMAIL", "admin@smartmetro.test")
    monkeypatch.setenv("ADMIN_PASSWORD", "correct horse battery")
    monkeypatch.setenv("USER_EMAIL", "user@smartmetro.test")
    monkeypatch.setenv("USER_PASSWORD", "read only password")
    app = create_app(VisionStateService(seat_config_path=str(tmp_path / "seats.json"),
                                        eval_log_path=str(tmp_path / "eval.json")))
    admin, user = app.test_client(), app.test_client()
    admin.post("/api/auth/login", json={"email": "admin@smartmetro.test", "password": "correct horse battery"})
    user.post("/api/auth/login", json={"email": "user@smartmetro.test", "password": "read only password"})
    before_user = user.get("/api/simulation/state").json
    before_admin = admin.get("/api/simulation/state").json
    assert before_user["station"] == before_admin["station"]
    assert before_user["station"]["current"] == "Ghatkopar"

    advanced = admin.post("/api/simulation/next")
    assert advanced.status_code == 200
    state_user = user.get("/api/simulation/state").json
    state_admin = admin.get("/api/simulation/state").json
    assert state_user["station"]["previous"] == "Ghatkopar"
    assert state_user["station"]["current"] == "Jagruti Nagar"
    assert state_user["station"] == state_admin["station"]
    assert state_user["coaches"] == state_admin["coaches"]
    assert user.post("/api/simulation/next").status_code == 403
    assert user.post("/api/simulation/previous").status_code == 403
    assert user.post("/api/simulation/direction", json={"direction": "VERSOVA_TO_GHATKOPAR"}).status_code == 403
    assert user.post("/api/simulation/station", json={"station": "Versova"}).status_code == 403
    assert user.post("/api/simulation/reset").status_code == 403

    assert admin.post("/api/simulation/reset").status_code == 200
    assert user.get("/api/simulation/state").json["station"] == admin.get("/api/simulation/state").json["station"]


def test_login_rejects_invalid_password_and_admin_api_requires_session(tmp_path, monkeypatch):
    monkeypatch.setenv("APP_ENV", "development")
    monkeypatch.setenv("ADMIN_EMAIL", "admin@smartmetro.test")
    monkeypatch.setenv("ADMIN_PASSWORD", "correct horse battery")
    anonymous = create_app(VisionStateService(eval_log_path=str(tmp_path / "eval.json"))).test_client()
    assert anonymous.post("/api/auth/login", json={"email": "admin@smartmetro.test", "password": "wrong"}).status_code == 401
    assert anonymous.post("/api/simulation/next").status_code == 401
    assert anonymous.get("/api/simulation/state").status_code == 401
