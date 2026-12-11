# Local image and video inventory

The backend's stored-image Groq demo discovers only the three original files in `backend/demo_img`. Their filenames do not identify a coach or station. The UI therefore labels them **UNASSIGNED** and only allows analysis as a separate test record. It does not use these images as live telemetry.

| Filename | Repository path | Dimensions | Size | Metadata / treatment |
|---|---|---:|---:|---|
| `image 1.jpeg` | `backend/demo_img/image 1.jpeg` | 479 × 640 | 56,310 B | Coach interior; coach/station unknown |
| `image 2.jpeg` | `backend/demo_img/image 2.jpeg` | 630 × 420 | 47,636 B | Coach interior; coach/station unknown; illustrative UI fallback |
| `image 3.jpeg` | `backend/demo_img/image 3.jpeg` | 600 × 450 | 48,153 B | Coach interior; coach/station unknown |
| `image1_result.png` | `backend/demo_output/image1_result.png` | 1198 × 1600 | 2,791,916 B | Existing derived detector preview; not input to Groq stored-image demo |
| `image2_result.png` | `backend/demo_output/image2_result.png` | 1575 × 1050 | 2,118,717 B | Existing derived detector preview; not input to Groq stored-image demo |
| `image3_result.png` | `backend/demo_output/image3_result.png` | 1500 × 1125 | 2,239,431 B | Existing derived detector preview; not input to Groq stored-image demo |
| `seat_map_check_D1.png` | `backend/demo_output/seat_map_check_D1.png` | 479 × 640 | 625,087 B | Existing seat-map preview; coach/source context not verified |
| `seat_map_check_D2.png` | `backend/demo_output/seat_map_check_D2.png` | 630 × 420 | 490,916 B | Existing seat-map preview; coach/source context not verified |
| `seat_map_check_D3.png` | `backend/demo_output/seat_map_check_D3.png` | 600 × 450 | 523,378 B | Existing seat-map preview; coach/source context not verified |
| `bus.jpg` | `videos/bus.jpg` | 810 × 1080 | 137,419 B | Unrelated bus photo; not used |
| `demo.mp4` | `videos/demo.mp4` | Video | 4,922,004 B | Existing generic video sample; its metro Line 1 attribution is unverified |
| `coach-interior-reference.jpeg` | `frontend/src/assets/metro/coach-interior-reference.jpeg` | 630 × 420 | 47,636 B | Local copy of `image 2.jpeg`; illustrative only, not a live frame |

No verified Line 1 route-map artwork, station photographs, or train exterior image is bundled. Derived detector previews are retained in place for provenance but are not represented as current Groq output. New backend-received frames and their metadata are stored in ignored `backend/storage/` and served only through admin-authenticated endpoints.
