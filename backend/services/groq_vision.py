"""Groq image analysis. No detector boxes, IDs, or confidence values are inferred."""
import base64
import json
import re
import time
from datetime import datetime, timezone

import requests
import config
from services.vision_service import ValidationError

PROMPT = """Analyze this single metro coach camera snapshot. Return JSON only with integer keys total_people, seated_people, standing_people, unknown_people and nullable integer occupied_seats, empty_seats, uncertain_seats, plus string visibility_notes. Estimate only visible people; distinguish seated/standing only when visually clear and assign unclear people to unknown_people. Do not count reflections, posters or duplicate appearances. Estimate seat usage only when seats are sufficiently visible; otherwise use null for all seat counts. Never invent counts. Mention poor visibility or occlusion. Do not return boxes, tracking IDs, confidence, accuracy, FPS, or a crowd density classification."""


class GroqVisionError(Exception):
    def __init__(self, message: str, retry_after_seconds=None):
        super().__init__(message)
        self.retry_after_seconds = retry_after_seconds


def _parse_retry_after(response) -> int | None:
    if response is None or not hasattr(response, "headers"):
        return None
    raw = response.headers.get("Retry-After")
    if raw is None:
        return None
    try:
        return max(1, int(float(str(raw).strip())))
    except (TypeError, ValueError):
        return None


def _parse_json(text):
    text = re.sub(r"^```(?:json)?\s*|\s*```$", "", text.strip(), flags=re.I)
    try:
        data = json.loads(text)
    except (TypeError, json.JSONDecodeError) as exc:
        raise GroqVisionError("Groq returned malformed JSON") from exc
    if not isinstance(data, dict):
        raise GroqVisionError("Groq response must be a JSON object")
    required = ("total_people", "seated_people", "standing_people", "unknown_people")
    if any(not isinstance(data.get(k), int) or isinstance(data[k], bool) or data[k] < 0 for k in required):
        raise GroqVisionError("Groq response has invalid passenger counts")
    if data["total_people"] != sum(data[k] for k in required[1:]):
        raise GroqVisionError("Groq passenger counts do not add up")
    seat_keys = ("occupied_seats", "empty_seats", "uncertain_seats")
    seats = [data.get(k) for k in seat_keys]
    if any(v is not None and (not isinstance(v, int) or isinstance(v, bool) or v < 0) for v in seats):
        raise GroqVisionError("Groq response has invalid seat counts")
    if any(v is None for v in seats):
        seats = [None, None, None]
    return {**dict(zip(seat_keys, seats)), **{k: data[k] for k in required},
            "visibility_notes": str(data.get("visibility_notes", ""))[:500]}


def analyze_jpeg(jpeg: bytes, coach_id: str) -> dict:
    if hasattr(config, "refresh_groq_settings"):
        config.refresh_groq_settings()
    if not jpeg or not jpeg.startswith(b"\xff\xd8"):
        raise ValidationError(["image must be a non-empty JPEG"])
    try:
        import cv2
        import numpy as np
    except ImportError as exc:
        raise GroqVisionError("OpenCV camera dependencies are not installed") from exc
    if cv2.imdecode(np.frombuffer(jpeg, dtype=np.uint8), cv2.IMREAD_COLOR) is None:
        raise ValidationError(["image is not a decodable JPEG"])
    if not config.GROQ_API_KEY:
        raise GroqVisionError("Groq API key is not configured")
    encoded = base64.b64encode(jpeg).decode("ascii")
    body = {"model": config.GROQ_VISION_MODEL,
            "messages": [{"role": "user", "content": [
                {"type": "text", "text": PROMPT},
                {"type": "image_url", "image_url": {"url": f"data:image/jpeg;base64,{encoded}"}}]}],
            "temperature": 0, "response_format": {"type": "json_object"}}
    try:
        response = requests.post("https://api.groq.com/openai/v1/chat/completions",
                                 headers={"Authorization": f"Bearer {config.GROQ_API_KEY}"},
                                 json=body, timeout=config.GROQ_TIMEOUT_SECONDS)
        response.raise_for_status()
        content = response.json()["choices"][0]["message"]["content"]
        counts = _parse_json(content)
    except requests.Timeout as exc:
        raise GroqVisionError("Groq request timed out") from exc
    except requests.HTTPError as exc:
        status = exc.response.status_code if exc.response is not None else 502
        if status == 429:
            retry_after = _parse_retry_after(exc.response)
            raise GroqVisionError("Groq rate limit exceeded", retry_after_seconds=retry_after) from exc
        raise GroqVisionError(f"Groq request failed ({status})") from exc
    except (requests.RequestException, ValueError, KeyError, IndexError, TypeError) as exc:
        raise GroqVisionError("Groq service or response unavailable") from exc
    return {"coach_id": coach_id, "timestamp": datetime.now(timezone.utc).isoformat(), **counts}


def test_connection() -> dict:
    """Verify key authentication, model availability, and a real small completion."""
    if hasattr(config, "refresh_groq_settings"):
        config.refresh_groq_settings()
    checked_at = datetime.now(timezone.utc).isoformat(timespec="seconds")
    if not config.GROQ_API_KEY:
        return {"status": "not_configured", "model": config.GROQ_VISION_MODEL,
                "checked_at": checked_at, "error": "Groq API key is not configured"}
    started = time.perf_counter()
    headers = {"Authorization": f"Bearer {config.GROQ_API_KEY}"}
    try:
        models_response = requests.get("https://api.groq.com/openai/v1/models", headers=headers,
                                       timeout=config.GROQ_TIMEOUT_SECONDS)
        if models_response.status_code == 401:
            return {"status": "authentication_failed", "model": config.GROQ_VISION_MODEL,
                    "checked_at": checked_at, "response_time_ms": round((time.perf_counter()-started)*1000),
                    "error": "Groq rejected the configured API key"}
        if models_response.status_code == 429:
            return {"status": "rate_limited", "model": config.GROQ_VISION_MODEL,
                    "checked_at": checked_at, "response_time_ms": round((time.perf_counter()-started)*1000),
                    "retry_after_seconds": _parse_retry_after(models_response),
                    "error": "Groq rate limit exceeded"}
        models_response.raise_for_status()
        model_ids = {item.get("id") for item in models_response.json().get("data", []) if isinstance(item, dict)}
        if config.GROQ_VISION_MODEL not in model_ids:
            return {"status": "model_unavailable", "model": config.GROQ_VISION_MODEL,
                    "checked_at": checked_at, "response_time_ms": round((time.perf_counter()-started)*1000),
                    "model_available": False, "error": "Configured model is not available to this Groq account"}
        response = requests.post("https://api.groq.com/openai/v1/chat/completions", headers=headers,
            json={"model": config.GROQ_VISION_MODEL,
                  "messages": [{"role": "user", "content": "Reply with exactly OK."}],
                  "max_tokens": 8, "temperature": 0}, timeout=config.GROQ_TIMEOUT_SECONDS)
        if response.status_code == 401:
            status, error = "authentication_failed", "Groq rejected the configured API key"
        elif response.status_code == 429:
            return {"status": "rate_limited", "model": config.GROQ_VISION_MODEL, "model_available": True,
                    "checked_at": checked_at, "response_time_ms": round((time.perf_counter()-started)*1000),
                    "retry_after_seconds": _parse_retry_after(response),
                    "error": "Groq rate limit exceeded"}
        elif response.status_code in (400, 404):
            status, error = "model_unavailable", "Configured model cannot complete the test request"
        else:
            response.raise_for_status()
            content = response.json()["choices"][0]["message"]["content"]
            if not isinstance(content, str) or not content.strip():
                raise ValueError("Empty completion")
            status, error = "connected", None
        return {"status": status, "model": config.GROQ_VISION_MODEL, "model_available": True,
                "checked_at": checked_at, "response_time_ms": round((time.perf_counter()-started)*1000),
                "error": error}
    except requests.Timeout:
        status, error = "api_error", "Groq connection test timed out"
    except requests.RequestException:
        status, error = "api_error", "Groq connection test failed due to a network or API error"
    except (ValueError, KeyError, TypeError):
        status, error = "api_error", "Groq returned an invalid connection-test response"
    return {"status": status, "model": config.GROQ_VISION_MODEL, "checked_at": checked_at,
            "response_time_ms": round((time.perf_counter()-started)*1000), "error": error}
