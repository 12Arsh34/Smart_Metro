"""Session authentication and server-side role checks."""
from functools import wraps
import json
import os

from flask import Blueprint, current_app, jsonify, request, session
from werkzeug.security import check_password_hash, generate_password_hash
import config

auth_bp = Blueprint("auth", __name__, url_prefix="/api/auth")


def _accounts():
    users = {}
    try:
        with open(config.USER_STORE_PATH, "r", encoding="utf-8") as fh:
            saved = json.load(fh)
        if isinstance(saved, dict):
            users.update({str(email).lower(): user for email, user in saved.items()
                          if isinstance(user, dict) and user.get("role") in ("ADMIN", "USER")
                          and isinstance(user.get("password_hash"), str)})
    except (OSError, ValueError):
        pass
    if current_app.config["TESTING"] or os.getenv("APP_ENV", "development") == "development":
        for role in ("ADMIN", "USER"):
            email = os.getenv(f"{role}_EMAIL", "").strip().lower()
            password = os.getenv(f"{role}_PASSWORD", "")
            if email and password:
                users[email] = {"email": email, "role": role,
                                "password_hash": generate_password_hash(password)}
    return users


def require_login(fn):
    @wraps(fn)
    def wrapped(*args, **kwargs):
        if not session.get("email"):
            return jsonify({"error": "Authentication required"}), 401
        return fn(*args, **kwargs)
    return wrapped


def require_admin(fn):
    @wraps(fn)
    def wrapped(*args, **kwargs):
        if not session.get("email"):
            return jsonify({"error": "Authentication required"}), 401
        if session.get("role") != "ADMIN":
            return jsonify({"error": "Administrator role required"}), 403
        return fn(*args, **kwargs)
    return wrapped


def require_edge(fn):
    @wraps(fn)
    def wrapped(*args, **kwargs):
        token = os.getenv("EDGE_API_TOKEN", "")
        if session.get("role") == "ADMIN":
            return fn(*args, **kwargs)
        if not token or request.headers.get("X-Edge-Token") != token:
            return jsonify({"error": "Invalid edge token"}), 401
        return fn(*args, **kwargs)
    return wrapped


@auth_bp.post("/login")
def login():
    body = request.get_json(silent=True) or {}
    email = str(body.get("email", "")).strip().lower()
    password = body.get("password", "")
    account = _accounts().get(email)
    if not account or not isinstance(password, str) or not check_password_hash(account["password_hash"], password):
        return jsonify({"error": "Invalid email or password"}), 401
    session.clear()
    session.update(email=email, role=account["role"])
    return jsonify({"email": email, "role": account["role"]})


@auth_bp.post("/logout")
def logout():
    session.clear()
    return jsonify({"status": "ok"})


@auth_bp.get("/me")
def me():
    if not session.get("email"):
        return jsonify({"error": "Authentication required"}), 401
    return jsonify({"email": session["email"], "role": session["role"]})
