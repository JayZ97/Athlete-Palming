# Athlete Palming Exercise Verification

## BTP Final Semester Evaluation Report

**Edge Computing · IPD-Adaptive Detection · Palm Orientation · Modular Architecture · Event Stream & Posture Quality**

| | |
|---|---|
| **Student** | Jayanth (`S20230010057`) |
| **Guide** | Dr. Manipriya S. |
| **Department** | Computer Science & Engineering |
| **Reporting Period** | August 1, 2026 – November 27, 2026 |
| **Evaluation** | Final Semester Evaluation |

---

## 1. Project Overview

Palming is an ocular recovery exercise from the Bates Method where athletes close their eyes and gently cup both palms over them to block external light and stimulate the Parasympathetic Nervous System (PNS). Because athletes perform this at home, coaches have no automated way to verify posture or duration.

This project delivers a privacy-first web application that uses a standard webcam to detect and time palming automatically—requiring no wearable sensors and transmitting no video frames over the network.

---

## 2. Work Carried Out During the Semester (Aug 1 – Nov 27, 2026)

### 2.1 IPD-Based Dynamic Threshold & Periodic Palming Beep *(Aug 15, 2026 — `2e20c50`)*
- **Dynamic Threshold:** Replaced the fixed normalized distance threshold (`0.20`) with a depth-adaptive threshold scaled by the user's live Interpupillary Distance (`IPD`):
  - `BASE_RATIO = 1.8` (palm center within `1.8 × IPD` of eye center)
  - `MIN_RATIO = 0.08` (floor to prevent close-range jitter)
  - `HYSTERESIS = 1.5` (looser exit threshold to prevent state flicker)
- **Periodic Palming Beep:** Added a repeating `880 Hz` (`120 ms`) sine-wave beep every `1000 ms` during active palming so athletes with closed eyes receive continuous non-intrusive confirmation that detection is active.

### 2.2 Cross-Product Palm Orientation Check *(Aug 15, 2026 — `189b17a`)*
- Added `isPalmFacingEyes()` using three hand landmarks (`WRIST`, `INDEX_MCP`, `PINKY_MCP`) to compute the z-component of the 2D cross product `(v1 × v2)_z`.
- Rejects false positives when the back of the hand is facing the eyes (palm facing the camera).
- Evaluated on entry into palming so occlusion during active palming does not cause state flicker.

### 2.3 Modular Architecture Refactor *(Sep 2, 2026 — `9fdf4ed`)*
- Decomposed the monolithic `templates/index.html` (~713 lines removed) into clean, single-purpose modules:
  - `static/js/config.js` — centralized `CONFIG` object (eliminating magic numbers)
  - `static/js/audio.js` — Web Audio API, nature loops, Voss-McCartney pink noise, binaural beats, volume/mute, and beeps
  - `static/js/history.js` — session history and aggregate stats rendering
  - `static/js/detection.js` — MediaPipe Holistic JS computer vision engine
  - `static/js/session.js` — camera lifecycle, goal timer, and JSON submission to Flask
  - `static/styles.css` — externalized responsive glassmorphic stylesheet
- Added `architecture.md`, `AGENTS.md`, and `ROADMAP.md` to document module boundaries, dependency order, and future work.

### 2.4 Configurable Event Stream *(Nov 27, 2026)*
- Implemented `static/js/events.js` and `CONFIG.events` to fire timed triggers during palming in both `stretch` (resets each stretch) and `cumulative` (session total) modes.
- Supports three action types:
  - `narration`: plays audio clips while automatically ducking background soundscapes (`DUCK_FACTOR = 0.25`) and restoring volume on completion or error.
  - `chime`: plays the synthesized ascending triad (`C5 → E5 → G5`) via a shared `playChime()` helper in `audio.js`.
  - `notification`: displays a glassmorphic toast banner (`#eventNotification`).
- Hooked into `detection.js` state transitions and `session.js` lifecycle (`resetEventStream()`).

### 2.5 Bates Method Posture Overlap Quality Check *(Nov 27, 2026)*
- Implemented `computeOverlapQuality()` in `static/js/detection.js` with tunable thresholds in `CONFIG.overlap`.
- Evaluates three geometric cues during the hands-approaching-face phase (`d < APPROACH_RATIO × IPD`):
  1. **Fingertip clustering:** proximity of left/right fingertip centroids (`INDEX_TIP`, `MIDDLE_TIP`, `RING_TIP`, `PINKY_TIP`).
  2. **Pinky-edge proximity:** distance between left and right `PINKY_MCP` landmarks.
  3. **Palm convergence:** distance between left and right `PALM_CENTER` landmarks.
- Surfaces a non-blocking, cooldown-throttled hint (`HINT_COOLDOWN_MS = 15000`) when fingers are not overlapped on the forehead, avoiding hard-gating core palming detection where occlusion degrades MediaPipe hand landmarks.

### 2.6 Documentation & Repository Readiness *(Nov 27, 2026)*
- Updated `README.md` with accurate client-side architecture details, project structure, API endpoints, MongoDB notes, and GitLab installation instructions.

---

## 3. Verification & Current Status

- All 6 JavaScript modules (`config.js`, `audio.js`, `history.js`, `events.js`, `detection.js`, `session.js`) pass `node --check` syntax validation.
- All planned items in `ROADMAP.md` are implemented.
- Complete source code, documentation, and reports are ready in the GitLab repository (`https://gitlab.com/btp_palming/athlete-palming`).

---

## 4. References

1. Balashzade, S. (2023). *A Real-time Human Face Distance Estimation Using Intercanthal Distance*. DOI: `10.13140/RG.2.2.10469.10726`.
2. *Distance Measurement Between a Camera and a Human Subject Using Statistically Determined Interpupillary Distance*. *Signals*, 5(3), 118. MDPI (2024).
