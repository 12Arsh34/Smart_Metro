# Integration notes

- The destination repository remains the Flask simulation and service architecture.
- The source repository had the same tracked code; existing dashboard charts, surveillance APIs, alerts, ground-truth evaluation, and seat tools were retained in place.
- Added password-hashed development accounts, session authentication, and backend role checks.
- Added atomic station transitions, admin station selection, and a second CSV demo route beginning Ghatkopar → Jagruti Nagar.
- Added a Groq Vision image analysis service behind the Flask API. The OpenCV edge process samples images; Groq remains server-side.
- Removed YOLO weights and the Ultralytics/Lapx packages. Model responses never include fabricated boxes, tracks, FPS, or confidence.
- Users and admins poll the same Flask simulation service; only admins can mutate station state.
