# Groq Vision prompt

The server-side prompt is maintained in `backend/services/groq_vision.py`. It asks the configured vision model to return JSON passenger counts and nullable seat counts for one sampled image. The backend checks the count relationship, validates field types, derives occupancy and density, and owns alerts and recommendations.

The model must not return bounding boxes, tracking IDs, confidence, accuracy, FPS, or density classifications. A snapshot is an estimate from one image and does not imply continuous tracking. When the seat region is obscured, seat totals are null and the dashboard marks them unavailable.
