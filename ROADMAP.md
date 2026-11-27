# Future Features — Roadmap

Planned features to implement later. These are designed and documented but not yet coded.

---

## 1. Configurable Event Stream (`events.js`)

**Status:** Implemented (`static/js/events.js`, `CONFIG.events`)

**What it does:** Fires timed actions during palming — e.g., "1 second after palming starts, play a posture narration", "at 5 minutes cumulative, show a congratulations banner."

**Design summary:**
- New module: `static/js/events.js`
- New config section: `CONFIG.events` with a `triggers` array
- Two time modes: `stretch` (resets each time palming breaks) and `cumulative` (total session time)
- Three action types: `narration` (audio file), `chime` (synthesized tone), `notification` (text banner)
- Audio ducking: lower background soundscape volume while narration plays
- Hooks into detection.js state transitions and session.js lifecycle

**Example config:**
```js
CONFIG.events = {
    enabled: true,
    NARRATION_VOLUME: 0.7,
    NOTIFICATION_DURATION_MS: 4000,
    triggers: [
        { at_sec: 1,   timeBase: 'stretch',    action: 'narration',    src: '/static/audio/narrations/posture_check.mp3' },
        { at_sec: 30,  timeBase: 'stretch',    action: 'notification', message: '🧘 Relax your shoulders...' },
        { at_sec: 60,  timeBase: 'cumulative', action: 'chime' },
        { at_sec: 300, timeBase: 'cumulative', action: 'notification', message: '🎯 5 minutes — amazing focus!' },
    ],
};
```

---

## 2. Palming Posture Overlap Detection

**Status:** Implemented (`computeOverlapQuality` in `static/js/detection.js`, `CONFIG.overlap`)

**What it does:** Validates that the user is performing proper Bates Method palming — specifically that the fingers of both hands are crossed/overlapping on the forehead, not just placed side-by-side.

**Challenge:** When the user palms correctly, the finger overlap happens on the forehead side (away from camera). MediaPipe accuracy also degrades significantly when hands overlap due to occlusion confusion.

**Proposed approach: Posture Quality Hint**
Instead of requiring overlap for core palming detection, add an optional quality check during the "hands approaching face" phase:
- **Finger region proximity:** Check if fingertip landmarks of both hands cluster together in a small band above the eyes (indicating crossing)
- **Pinky-edge proximity:** Check that pinky MCPs of both hands are close together at the nose bridge
- **Hand centroid convergence:** If both hands' centroids are very close, it implies overlap
- Show a gentle hint like "Try overlapping your fingers on your forehead" if overlap isn't detected

**Key references:**
- Bates Method: fingers should be crossed/interlaced on the forehead
- MediaPipe Holistic: accuracy degrades with overlapping hands, may hallucinate landmarks
- Best implemented as a "quality score" rather than a hard requirement
