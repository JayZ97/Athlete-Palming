# 👁️ Automated Verification of Athlete Palming Exercises

> A privacy-first, client-side Computer Vision web application to verify ocular recovery exercises using **MediaPipe Holistic (JS)**, a **Spatial-Memory State Machine**, **IPD-adaptive scaling**, and **Web Audio soundscapes**.

![Python](https://img.shields.io/badge/Python-3.9%2B-blue) ![Flask](https://img.shields.io/badge/Framework-Flask-green) ![MediaPipe](https://img.shields.io/badge/CV-MediaPipe%20Holistic%20JS-orange) ![MongoDB](https://img.shields.io/badge/Database-MongoDB-brightgreen)

---

## 📌 Overview

**Palming** is a therapeutic eye-recovery technique (Bates Method) where athletes close their eyes and gently cup both palms over them to block light and stimulate the Parasympathetic Nervous System (PNS). Because athletes typically perform palming unsupervised at home, coaches lack a reliable way to verify posture and duration.

This application runs **entirely in the user's browser** using a standard webcam:
1. **Zero Video Transmission:** All MediaPipe landmark inference runs locally via JavaScript; no video frames or images ever leave the device or get saved to disk.
2. **Occlusion-Resilient Tracking:** Handles self-occlusion when hands cover the face using a Spatial-Memory State Machine.
3. **Depth & Orientation Aware:** Scales thresholds dynamically using live Interpupillary Distance (IPD) and verifies palm orientation using a 3D cross-product normal check.
4. **Audio Feedback & Soundscapes:** Provides a periodic palming confirmation beep, configurable timed events/narrations with audio ducking, nature sounds, pink noise, and binaural beats.
5. **Session Persistence:** Logs stretch durations and session statistics to MongoDB via a thin Flask REST API.

---

## ⚙️ System Architecture & Features

- **Client-Side Edge Computing:** MediaPipe Holistic JS (loaded via CDN) extracts face and hand landmarks at webcam frame rate in the browser.
- **IPD-Scaled Dynamic Thresholds (`CONFIG.detection`):** Uses live Interpupillary Distance (`BASE_RATIO = 1.8`, `MIN_RATIO = 0.08`, `HYSTERESIS = 1.5`) so detection adapts automatically to how far the user sits from the camera.
- **Palm Orientation Check (`isPalmFacingEyes`):** Computes the z-component of the cross product between `WRIST → INDEX_MCP` and `WRIST → PINKY_MCP` on entry to reject back-of-hand false positives.
- **Posture Overlap Quality Hint (`CONFIG.overlap`):** Evaluates fingertip clustering, pinky-MCP proximity, and palm convergence as hands approach the face, surfacing a non-blocking hint if fingers are not overlapped on the forehead.
- **Periodic Palming Beep (`CONFIG.audio`):** Emits a subtle `880 Hz` (`120 ms`) tone every `1000 ms` while palming is active so users with closed eyes know tracking is active.
- **Configurable Event Stream (`static/js/events.js`):** Fires timed `narration` (with automatic background audio ducking), `chime`, and `notification` triggers in `stretch` or `cumulative` time modes.
- **Goal Timer & Soundscapes:** Preset/custom session goals with progress bar and ascending chime (`C5 → E5 → G5`), plus Rain/Ocean/Forest loops, Voss-McCartney Pink Noise, and Alpha/Theta Binaural Beats.

---

## 📁 Project Structure

```text
Athlete-Palming/
├── app.py                     # Thin Flask server & JSON REST endpoints
├── database.py                # MongoDB persistence (with graceful offline fallback)
├── requirements.txt           # Python dependencies (flask, pymongo)
├── architecture.md            # Module dependency graph & design notes
├── ROADMAP.md                 # Feature roadmap & implementation status
├── templates/
│   └── index.html             # Markup only (no inline JS/CSS)
└── static/
    ├── styles.css             # Glassmorphic UI & responsive layout
    ├── audio/                 # Nature soundscape WAV files
    └── js/
        ├── config.js          # Centralized CONFIG (no magic numbers)
        ├── audio.js           # Web Audio API, soundscapes, ducking, beeps
        ├── history.js         # Session history & stats rendering
        ├── events.js          # Configurable timed event stream
        ├── detection.js       # MediaPipe Holistic CV & overlap quality engine
        └── session.js         # Camera lifecycle, goal timer & API submission
```

---

## 🚀 Installation & Setup

### Prerequisites
- **Python 3.9+**
- **MongoDB** *(optional — if `mongod` is not running on `localhost:27017`, the app still runs normally and skips database writes)*
- A modern desktop or mobile browser with **webcam access** (Chrome/Edge/Safari/Firefox) and internet access to load the MediaPipe Holistic JS CDN

### Steps

```bash
# 1. Clone the repository
git clone https://gitlab.com/btp_palming/athlete-palming.git
cd athlete-palming

# 2. Create and activate a virtual environment
python3 -m venv venv
source venv/bin/activate        # macOS / Linux
# .\venv\Scripts\activate       # Windows

# 3. Install Python dependencies
pip install -r requirements.txt

# 4. (Optional) Start MongoDB for session persistence
# mongod --dbpath /path/to/data

# 5. Run the Flask server
python app.py
```

Open your browser and navigate to:
- **Local:** `http://localhost:8080`

---

## 🔌 API Endpoints

| Method | Endpoint | Description |
|---|---|---|
| `GET` | `/` | Serves the main palming session web app |
| `POST` | `/save_session` | Saves completed palming stretches (`stretches`, `audio_track`) to MongoDB |
| `GET` | `/api/sessions` | Returns recent recorded sessions (JSON) |
| `GET` | `/api/sessions/stats` | Returns aggregate stats (`total_sessions`, `avg_duration`, `today_count`, `total_time_seconds`) |

---

## 🔧 Configuration

All tunable parameters (detection ratios, overlap thresholds, audio frequencies, goal defaults, and event triggers) live in `static/js/config.js` under `CONFIG`. Edit `CONFIG.events.triggers` to customize timed narrations, chimes, or notifications.
