# routes/simulation_routes.py — REST endpoints for the simulation.
# Routes delegate ALL business logic to metro_service; no calculations here.

from flask import Blueprint, jsonify, g, request
from auth import require_admin, require_login
from services.metro_service import build_state_response

simulation_bp = Blueprint("simulation", __name__, url_prefix="/api/simulation")


def _state():
    with g.simulator.lock:
        return build_state_response(g.simulator, g.vision)


@simulation_bp.route("/state", methods=["GET"])
@require_login
def get_state():
    """
    GET /api/simulation/state
    Returns the complete current state without advancing. Coach values come from the
    simulation CSV and/or live vision telemetry depending on DATA_SOURCE.
    """
    return jsonify(_state())


@simulation_bp.route("/next", methods=["POST"])
@require_admin
def next_station():
    """
    POST /api/simulation/next
    Advances to the next station and returns the updated state.
    At the final station (with LOOP_AT_FINAL_STATION=False), stays put and
    includes a message field in the response.
    """
    advanced = g.simulator.advance()
    state = _state()

    if not advanced:
        state["message"] = (
            f"Route endpoint reached at {state['station']['current']}. Change direction to continue."
        )

    return jsonify(state)


@simulation_bp.route("/reset", methods=["POST"])
@require_admin
def reset_simulation():
    """
    POST /api/simulation/reset
    Resets simulation to Station 1 and returns the initial state.
    """
    g.simulator.reset()
    state = _state()
    state["message"] = "Monitoring position reset to the route origin for the selected direction."
    return jsonify(state)


@simulation_bp.route("/previous", methods=["POST"])
@require_admin
def previous_station():
    moved = g.simulator.retreat()
    state = _state()
    if not moved:
        state["message"] = f"Route endpoint reached at {state['station']['current']}."
    return jsonify(state)


@simulation_bp.route("/direction", methods=["POST"])
@require_admin
def set_direction():
    body = request.get_json(silent=True) or {}
    direction = body.get("direction")
    if not g.simulator.set_direction(direction):
        return jsonify({"error": "Direction must be one of the configured Line 1 directions"}), 400
    return jsonify(_state())


@simulation_bp.route("/station", methods=["POST"])
@require_admin
def select_station():
    body = request.get_json(silent=True) or {}
    name = body.get("station")
    if not isinstance(name, str) or not g.simulator.select_station(name):
        return jsonify({"error": "Station is not part of the configured route"}), 400
    return jsonify(_state())
