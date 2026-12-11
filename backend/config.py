# config.py — All tunable constants live here.
# Change values here; nothing else needs to change.

# Legacy development fixture capacity, never used by Groq production mode.
COACH_CAPACITY_KG = 100

# Number of coaches per train
NUM_COACHES = 4

# -------------------------------------------------------
# Density thresholds (occupancy %)
# These drive density_status classifications.
# -------------------------------------------------------
THRESHOLD_MODERATE = 40   # >40% → MODERATE
THRESHOLD_HIGH = 65       # >65% → HIGH
THRESHOLD_CRITICAL = 85   # >85% → CRITICAL

# Density labels (kept central so logic.py never hardcodes strings)
DENSITY_LOW = "LOW"
DENSITY_MODERATE = "MODERATE"
DENSITY_HIGH = "HIGH"
DENSITY_CRITICAL = "CRITICAL"

# -------------------------------------------------------
# Real computer-vision data source (Raspberry Pi edge node)
# Every value can be overridden with an environment variable.
# -------------------------------------------------------
import os as _os
import sys as _sys
from dotenv import load_dotenv as _load_dotenv

_BACKEND_DIR = _os.path.dirname(_os.path.abspath(__file__))
_ROOT_DIR = _os.path.dirname(_BACKEND_DIR)

if "pytest" not in _sys.modules and _os.environ.get("APP_ENV") != "test":
    _load_dotenv(_os.path.join(_BACKEND_DIR, ".env"), override=False)
    _load_dotenv(_os.path.join(_ROOT_DIR, ".env"), override=False)

# "groq" is the production default. CSV fixture values are emitted only in explicit simulation mode.
DATA_SOURCE = _os.environ.get("DATA_SOURCE", "groq").strip().lower()
if DATA_SOURCE not in ("simulation", "vision", "groq", "auto"):
    DATA_SOURCE = "groq"

# Crowd capacity used for vision coaches: occupancy % = people / MAX_PASSENGERS_PER_COACH
MAX_PASSENGERS_PER_COACH = int(_os.environ.get("MAX_PASSENGERS_PER_COACH", 40))

# Telemetry older than this is considered "not live" (edge node stopped / network lost)
VISION_STALE_SECONDS = float(_os.environ.get("VISION_STALE_SECONDS", 10))

# Alerting: a HIGH/CRITICAL alert for a coach is not repeated within this window
ALERT_COOLDOWN_SECONDS = float(_os.environ.get("ALERT_COOLDOWN_SECONDS", 60))
MAX_ALERTS = 100

# "Movement" of a vision coach = change in people vs. this many seconds ago
MOVEMENT_WINDOW_SECONDS = float(_os.environ.get("MOVEMENT_WINDOW_SECONDS", 10))

_STATION_DIR_UNUSED = _BACKEND_DIR
USER_STORE_PATH = _os.environ.get("USER_STORE_PATH", _os.path.join(_BACKEND_DIR, "data", "users.json"))
SEAT_CONFIG_PATH = _os.environ.get("SEAT_CONFIG_PATH", _os.path.join(_BACKEND_DIR, "data", "seat_config.json"))
EVAL_LOG_PATH = _os.environ.get("EVAL_LOG_PATH", _os.path.join(_BACKEND_DIR, "data", "evaluation_log.json"))
MAX_FRAME_BYTES = 2 * 1024 * 1024
MAX_REQUEST_BYTES = int(_os.environ.get("MAX_REQUEST_BYTES", 100 * 1024 * 1024))
VISION_STORAGE_DIR = _os.environ.get("VISION_STORAGE_DIR", _os.path.join(_BACKEND_DIR, "storage", "frames"))
VISION_FRAME_DB = _os.environ.get("VISION_FRAME_DB", _os.path.join(_BACKEND_DIR, "storage", "frames.sqlite3"))
VISION_FRAME_RETENTION_DAYS = int(_os.environ.get("VISION_FRAME_RETENTION_DAYS", 30))

# If True, POST /next at the final station cycles back to Station 1.
# If False, it stays at the final station and returns at_final_station=True.
LOOP_AT_FINAL_STATION = False

STATION_CONFIG_PATH = _os.environ.get("STATION_CONFIG_PATH", _os.path.join(_BACKEND_DIR, "data", "line1_stations.json"))
GROQ_VISION_MODEL = _os.environ.get("GROQ_VISION_MODEL", "qwen/qwen3.8-27b")
GROQ_API_KEY = _os.environ.get("GROQ_API_KEY", "")
GROQ_TIMEOUT_SECONDS = float(_os.environ.get("GROQ_TIMEOUT_SECONDS", 30))
GROQ_ANALYSIS_INTERVAL_SECONDS = float(_os.environ.get("GROQ_ANALYSIS_INTERVAL_SECONDS", 5))
FORECAST_HORIZON_SECONDS = float(_os.environ.get("FORECAST_HORIZON_SECONDS", 60))


def refresh_groq_settings():
    """Reload Groq settings from backend/.env if updated on disk (skipped in pytest)."""
    global GROQ_API_KEY, GROQ_VISION_MODEL, GROQ_TIMEOUT_SECONDS, GROQ_ANALYSIS_INTERVAL_SECONDS
    if "pytest" in _sys.modules or _os.environ.get("APP_ENV") == "test":
        return
    _load_dotenv(_os.path.join(_BACKEND_DIR, ".env"), override=True)
    _load_dotenv(_os.path.join(_ROOT_DIR, ".env"), override=True)
    GROQ_API_KEY = _os.environ.get("GROQ_API_KEY", GROQ_API_KEY)
    GROQ_VISION_MODEL = _os.environ.get("GROQ_VISION_MODEL", GROQ_VISION_MODEL)
    GROQ_TIMEOUT_SECONDS = float(_os.environ.get("GROQ_TIMEOUT_SECONDS", GROQ_TIMEOUT_SECONDS))
    GROQ_ANALYSIS_INTERVAL_SECONDS = float(_os.environ.get("GROQ_ANALYSIS_INTERVAL_SECONDS", GROQ_ANALYSIS_INTERVAL_SECONDS))
