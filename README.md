# SmartMetro — Mumbai Metro Line 1 crowd dashboard

SmartMetro is a single Flask and React application for monitoring Mumbai Metro Line 1. It combines one shared station-position state, role-based dashboards, validated Groq Vision estimates, alerts, recommendations, analytics, and ground-truth evaluation. Station controls change the monitoring position shown by the application; they do not control real train operations.

## Line and dashboard data

The configured route is the 12-station Mumbai Metro Line 1 Blue Line, from Ghatkopar to Versova. The route list and both directions are maintained in `backend/data/line1_stations.json` and supplied to the frontend by the backend. The [MMRDA Line 1 overview](https://mmrda.maharashtra.gov.in/en/projects/transport/metro-line-1/overview?page=1) describes the line and its 12 stations.

`/user/dashboard` is read-only. `/admin/dashboard` exposes previous/next, direction, station selection, and reset controls. Both poll the same backend state every 1.5 seconds. State-changing endpoints check the authenticated Flask session role; hiding controls in React is not the authorization boundary.

## Architecture

```text
backend/data/line1_stations.json -> simulation.py -> metro_service.py
                                                 -> simulation REST API -> both dashboards
Camera/video -> OpenCV sampling -> Groq Vision -> telemetry validation -> VisionStateService
                                                                    -> metro_service.py
```

- `backend/simulation.py`: locked, process-wide Line 1 monitoring position and development fixture.
- `backend/metro.py` and root `logic.py`: coach domain models and recommendations.
- `backend/services/metro_service.py`: shared station, coach, source-status, and recommendation response.
- `backend/services/groq_vision.py`, `backend/services/frame_store.py`, and `backend/services/vision_service.py`: Groq integration, persistent image records, normalized telemetry, stale state, alerts, forecasting, and evaluation history.
- `backend/services/camera_controller.py`: one admin-controlled OpenCV sampler process shared by browser sessions.
- `backend/routes/`: authentication, station controls, and vision APIs.
- `frontend/src/`: one Vite React application, login page, shared dashboard components, and role-based controls.

## Setup

Python 3.11+ and Node.js 18+ are required. Copy `.env.example` to `.env`, then set a unique `SECRET_KEY`, admin and user credentials, and `EDGE_API_TOKEN`. Set `GROQ_API_KEY` to use live analysis. Keep `.env` private; it is ignored by Git. `GROQ_API_KEY` belongs only in the backend `.env`, never in a `VITE_` variable.

Install backend dependencies from the repository root:

```powershell
python -m venv .venv
.venv\Scripts\Activate.ps1
pip install -r backend/requirements.txt
```

Install frontend dependencies:

```powershell
cd frontend
npm install
cd ..
```

The configured `ADMIN_EMAIL`/`ADMIN_PASSWORD` and `USER_EMAIL`/`USER_PASSWORD` seed development accounts. Use unique local values; production deployments should use a persistent user store and secure secret management.

## Run

In one terminal, from the repository root:

```powershell
python backend/app.py
```

In another terminal:

```powershell
cd frontend
npm run dev
```

Open the Vite URL printed by the frontend (normally `http://localhost:5173`). Sign in as the configured user to reach `/user/dashboard`, or as admin to reach `/admin/dashboard`. The backend normally listens on `http://localhost:5000`.

## Data modes

`DATA_SOURCE=groq` is the default: the dashboard displays validated Groq telemetry only, and explicitly reports when data is waiting, stale, or unavailable. `DATA_SOURCE=vision` remains a compatibility alias. `DATA_SOURCE=auto` accepts fresh vision telemetry and does not fill unreported coaches with invented counts. `DATA_SOURCE=simulation` enables the clearly labeled development CSV fixture; it is a development/demo mode, not observed passenger data.

The admin control centre includes one-off Groq connection and image tests, an actual-received image gallery, and controls for a single backend webcam/RTSP/video sampler. It also provides a Groq demonstration over the existing files in `backend/demo_img`; these files have no coach labels, so they remain `UNASSIGNED` unless selected for an isolated test analysis. Test analyses are stored separately and do not modify shared coach telemetry.

The camera/video edge process samples and compresses frames according to `GROQ_ANALYSIS_INTERVAL_SECONDS` (default 5) and sends them to the backend. Start it directly with `python run_vision.py --source 0 --coach-id C1 --interval 5`, or use the admin camera controls. The edge client loads the repository `.env` and uses `EDGE_API_TOKEN`; the backend makes Groq requests. Uploaded frames and metadata are stored under `backend/storage/` in a SQLite registry with configurable `VISION_FRAME_RETENTION_DAYS` (default 30). Groq API/model/timeouts are configured by `GROQ_API_KEY`, `GROQ_VISION_MODEL`, and `GROQ_TIMEOUT_SECONDS`.

A vision snapshot is an estimate at its analysis timestamp. It does not provide persistent tracking IDs, measured FPS, seat-by-seat counts, or continuous tracking. The bundled coach interior image is illustrative and is labeled as such; it is not a live camera frame or a verified Line 1 vehicle image. No station photographs or verified route-map artwork are bundled. See [`docs/ASSET_INVENTORY.md`](docs/ASSET_INVENTORY.md) for the local image/video inventory and dimensions.

## API overview

All dashboard and administrative endpoints require a session unless stated otherwise. Admin writes enforce the `ADMIN` role.

| Method | Endpoint | Access | Purpose |
|---|---|---|---|
| POST | `/api/auth/login` | Public | Authenticate and establish session |
| POST | `/api/auth/logout` | Session | End session |
| GET | `/api/auth/me` | Session | Return authenticated role |
| GET | `/api/health` | Public | Service, line, and Groq configuration status |
| GET | `/api/simulation/state` | Session | Shared station and coach state |
| POST | `/api/simulation/next` | Admin | Advance in selected direction |
| POST | `/api/simulation/previous` | Admin | Move back in selected direction |
| POST | `/api/simulation/direction` | Admin | Choose configured direction |
| POST | `/api/simulation/station` | Admin | Select a configured station |
| POST | `/api/simulation/reset` | Admin | Reset to route origin for direction |
| GET | `/api/vision/state`, `/alerts` | Session | Passenger-safe crowd summary and advisories (admin also receives diagnostics) |
| GET | `/api/vision/coach/<id>`, `/api/vision/evaluation` | Admin | Detailed coach telemetry and evaluation history |
| GET | `/api/admin/groq/status` | Admin | Persisted Groq connection status and request statistics |
| POST | `/api/admin/groq/test-connection` | Admin | Check API authentication, model listing, and completion |
| POST | `/api/admin/groq/test-vision` | Admin | Persist and analyze an isolated uploaded test image |
| GET | `/api/vision/frames` and `/frames/<id>[/image|/analysis]` | Admin | Browse protected persisted ingestion records |
| GET | `/api/admin/groq/stored-images` | Admin | Discover existing demo images (unassigned) |
| POST | `/api/admin/groq/stored-images/<id>/test` | Admin | Analyze a stored image as an isolated test |
| GET/POST | `/api/admin/groq/camera/status`, `/camera/start`, `/camera/stop` | Admin | Inspect and control the single sampler process |
| POST | `/api/admin/groq/video` | Admin | Upload a local video source for frame sampling |
| POST | `/api/vision/telemetry`, `/analyze-frame` | Edge token | Submit validated telemetry or analyze image |
| POST | `/api/vision/ground-truth` | Admin | Record ground truth |
| GET | `/api/vision/evaluation` | Admin | Read evaluation history |
| DELETE | `/api/vision/evaluation` | Admin | Clear evaluation history |
| GET/POST | `/api/vision/seat-config/<id>` | Admin | Read or configure seat metadata |
| GET | `/api/vision/frame` | Admin | Read latest coach snapshot |
| POST | `/api/vision/frame` | Edge token | Upload compatibility snapshot |

Ground-truth accuracy is shown only after actual samples exist. Zone heatmaps and seat-level detections are unavailable unless supported by configured and validated spatial input.

## Verification

Run backend tests from the repository root:

```powershell
python -m pytest
```

Build the frontend:

```powershell
cd frontend
npm run build
```

The suite covers authentication, role authorization, shared station progression, telemetry validation, alerts, forecasts, ground-truth evaluation, and Groq request parsing using mocks. It does not require a live Groq key.

## Troubleshooting

- `key_missing` in `/api/health`: set backend `GROQ_API_KEY` and restart Flask.
- `waiting_for_telemetry`: no valid edge analysis has arrived yet; verify camera input, edge URL, token, and network.
- `stale`: the last accepted telemetry is older than the configured freshness window.
- Login failure: verify the backend's seeded account variables and restart after editing `.env`.
- Browser API errors: check the Flask URL, `CORS_ORIGINS`, and that Vite is using `VITE_API_BASE_URL`.
- Dashboard state resets after backend restart: station position and current telemetry are in memory; use one backend process for shared state.
