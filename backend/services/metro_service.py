# services/metro_service.py — Single source of truth for state assembly.
#
# Both GET /state and POST /next call build_state_response().
# No calculation logic lives in the routes.
#
# CSV values are development/test fixtures only. Production mode displays validated Groq
# estimates or an explicit unavailable/stale state; it never falls back to fixture counts.

import config
from metro import VisionCoach, build_coaches_from_row
from logic import recommend_coach


def build_state_response(simulator, vision_service=None) -> dict:
    """
    Assembles the complete current state into a JSON-ready dict.
    Called after any state change (advance, reset) and on plain state reads.
    """
    station_info = {
        "current": simulator.stations[simulator.current_index],
        "previous": simulator.previous_station_name,
        "next": simulator.next_station_name,
        "index": simulator.current_index,
        "total": simulator.total_stations,
        "coach_count": config.NUM_COACHES,
        "at_final_station": simulator.at_final_station,
        "available_stations": list(simulator.stations),
        "direction": simulator.direction,
        "direction_label": simulator.direction.replace("_", " ").title(),
        "available_directions": list(simulator.line["directions"]),
        "stations": list(simulator.stations),
    }

    mode = config.DATA_SOURCE
    if mode == "simulation":
        row, previous = simulator.get_current_row(), simulator.get_previous_row()
        coaches = build_coaches_from_row(row, previous)
        status = "development_fixture"
        data_mode = "simulation"
        vision_live = False
    else:
        rows = vision_service.coach_rows(only_live=False) if vision_service is not None else []
        coaches = [VisionCoach(row) for row in rows]
        live_coaches = [coach for coach in coaches if coach.vision.get("live")]
        vision_live = bool(live_coaches)
        status = "live" if vision_live else ("stale" if coaches else "waiting_for_telemetry")
        data_mode = "groq" if mode in ("groq", "vision") else mode

    coaches_data = [coach.to_dict() for coach in coaches]
    recommendation = recommend_coach(live_coaches if mode != "simulation" else coaches)

    state = {
        "line": {
            "id": simulator.line["id"],
            "name": simulator.line["name"],
            "color": simulator.line["color"],
            "display_name": simulator.line["display_name"],
            "direction": simulator.direction,
        },
        "station": station_info,
        "coaches": coaches_data,
        "coach_ids": list(range(1, config.NUM_COACHES + 1)),
        "recommendation": recommendation,
        "data_source": {"mode": data_mode, "status": status},
        "vision_live": vision_live,
    }
    if not coaches and mode != "simulation":
        state["message"] = "NO LIVE FEED — waiting for the first validated Groq Vision analysis."
    return state
