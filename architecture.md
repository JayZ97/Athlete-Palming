# Athlete-Palming — Architecture & Module Design

## Overview

This document explains **why** the codebase is structured the way it is, **how** each module relates to the others, and **where** future features (like the event stream) will plug in.

---

## The Core Idea: Separation by Concern

The application has a clear data flow:

```
Camera Input → Detection Engine → State Change → Feedback (Audio/Visual) → Data Storage
```

Each stage of this pipeline maps to a dedicated module. This means you can modify **how detection works** without touching the audio code, or change **what sounds play** without touching the camera logic.

---

## Module Map

### 1. `config.js` — The Control Panel

**What it is:** A single `CONFIG` object containing every tunable parameter in the system.

**Why it exists:**
- **No magic numbers.** Instead of `880` scattered in audio code, you see `CONFIG.audio.BEEP_FREQUENCY_HZ` — instantly clear what it is and what it controls.
- **One file to tune everything.** A researcher testing different detection thresholds or an athlete who wants a different beep frequency edits one file.
- **Future-proof.** When the event stream feature is added, its timing and trigger rules will live in `CONFIG.events` alongside everything else.
- **Serializable.** The CONFIG object can later be loaded from a JSON file or a database, enabling per-user settings.

**Categories:**
| Key | Controls |
|---|---|
| `CONFIG.audio` | Beep frequency, duration, volume, binaural settings |
| `CONFIG.detection` | IPD thresholds, hysteresis, model confidence |
| `CONFIG.session` | Default goal, camera resolution, notification timing |
| `CONFIG.chime` | Goal-complete chime frequencies and envelope |
| `CONFIG.history` | Display limits, time conversion constants |
| `CONFIG.landmarks` | MediaPipe face/hand landmark indices |

---

### 2. `audio.js` — The Sound System

**What it is:** Everything that makes noise — beeps, soundscapes, binaural beats, pink noise, volume/mute.

**Why it's separate:**
- Audio is an **output/feedback** layer. It reacts to state changes from detection but never drives them.
- The Web Audio API code (oscillators, gain nodes, ScriptProcessor) is a distinct technical domain from computer vision.
- When the event stream is added, it will call functions from this module (e.g., "play narration X") without the audio code needing to know *why* it was triggered.

**Key functions exposed to other modules:**
- `getAudioContext()` — shared audio context (used by session.js for the goal chime)
- `startPalmingBeep()` / `stopPalmingBeep()` — called by detection.js on state transitions

---

### 3. `history.js` — The Data Display Layer

**What it is:** Fetches session data from the backend API and renders it in the UI (stats cards + session list).

**Why it's separate:**
- It's purely a **read-only data display** module — it fetches JSON and renders HTML, with no connection to live detection or audio.
- The formatting helpers (`formatDuration`, `formatTotalTime`) are reusable utilities.
- It can be extended independently (charts, weekly trends, export) without touching any other module.

**Key functions exposed to other modules:**
- `loadSessions()` / `loadStats()` — called by session.js after a session ends to refresh the display

---

### 4. `detection.js` — The Computer Vision Engine

**What it is:** The MediaPipe Holistic model setup and the frame-by-frame palming detection algorithm.

**Why it's separate:**
- This is the **core algorithm** — the most complex and performance-critical code. Isolating it makes the detection logic readable and testable on its own.
- The detection engine is the **only module that processes webcam frames**. All other modules react to its output.
- Algorithm constants (IPD ratio, hysteresis, frame margin) are now in `CONFIG.detection`, making it easy to tune detection sensitivity without wading through UI or audio code.

**How it communicates:**
- On palming start → calls `startPalmingBeep()` (from audio.js)
- On palming stop → calls `stopPalmingBeep()` (from audio.js)
- On every frame → calls `checkGoalCompletion()` and `updateOverlay()` (from session.js / self)
- Exposes state variables (`isCurrentlyPalming`, `sessionDuration`, `completedStretches`) read by session.js

---

### 5. `session.js` — The Session Controller

**What it is:** Camera start/stop lifecycle, goal timer logic, and session data submission to the backend.

**Why it's separate:**
- It's the **orchestrator** that ties everything together — it starts the camera, manages the goal timer, and sends data to the server when a session ends.
- It depends on all other modules but no other module depends on it (except for the functions detection.js calls).
- Session lifecycle (start → detect → stop → save) is a distinct workflow from the per-frame detection algorithm.

---

## Dependency Graph

```
config.js (no deps)
    ↓
audio.js (← config.js)
    ↓
history.js (← config.js)
    ↓
detection.js (← config.js, audio.js)
    ↓
session.js (← config.js, audio.js, history.js, detection.js)
```

All scripts share the global scope. Load order in `index.html` ensures each module's dependencies are available when it runs.

---

## Where the Event Stream Will Plug In

The future **event stream** (configurable timed events during a session) will be a new module: `events.js`.

### What it will do
- Define a list of timed triggers: "at 1s of palming, play posture narration", "at 5m, play a congratulations clip", etc.
- These events will be configurable in `CONFIG.events`.

### Where it fits

```
config.js
    ↓
audio.js
    ↓
history.js
    ↓
events.js ← NEW (depends on config.js, audio.js)
    ↓
detection.js (will call events.js on state transitions)
    ↓
session.js
```

### Why the current architecture supports this cleanly
1. **Detection already emits state transitions** (palming start/stop) — the event stream just needs to listen to these.
2. **Audio is already modular** — the event stream can call `playNarration()` or similar functions without coupling.
3. **CONFIG is centralized** — event timing/rules go in `CONFIG.events` alongside all other parameters.
4. **No code in detection.js needs to know about events** — detection calls a hook, events.js decides what to do.

### Example future CONFIG.events

```js
CONFIG.events = {
    triggers: [
        { at_sec: 1,   action: 'narration', file: '/static/audio/posture_check.mp3' },
        { at_sec: 30,  action: 'narration', file: '/static/audio/relax_shoulders.mp3' },
        { at_sec: 300, action: 'chime',     message: 'Great 5 minutes!' },
    ],
    enabled: true,
};
```

---

## Magic Numbers — The Rule

Every numeric literal that controls behavior is a **named constant** in `config.js`. This means:

| ❌ Before | ✅ After |
|---|---|
| `osc.frequency.value = 880` | `osc.frequency.value = CONFIG.audio.BEEP_FREQUENCY_HZ` |
| `gain.gain.setValueAtTime(0.3, ...)` | `gain.gain.setValueAtTime(CONFIG.chime.INITIAL_GAIN, ...)` |
| `results.faceLandmarks[33]` | `results.faceLandmarks[CONFIG.landmarks.RIGHT_EYE_OUTER]` |
| `setTimeout(..., 5000)` | `setTimeout(..., CONFIG.session.GOAL_NOTIF_DURATION_MS)` |

**Exception:** Published algorithm coefficients (like the Voss-McCartney pink noise filter) stay inline with a comment citing the source, because they are not tunable parameters — they are mathematically derived.
