# Project Instructions & Context

This file contains persistent guidelines and instructions for AI agents working in this repository.

## Project Overview
- **Project Name:** Athlete-Palming
- **Stack:** Python (Flask), HTML/CSS/JS, SQLite/Database

## General Guidelines

### Modular File Structure
- **Never create monolithic files.** Each file should serve a single logical purpose and stay within ~100–200 lines.
- **CSS** lives in `static/styles.css` (and additional CSS files as needed under `static/`).
- **JavaScript** is split by module under `static/js/`:
  - `config.js` — centralized CONFIG object with all tunable constants
  - `audio.js` — Web Audio API, soundscapes, volume, beeps
  - `history.js` — session history display, stats rendering, formatting helpers
  - `events.js` — configurable timed event stream (narrations, chimes, notifications)
  - `detection.js` — MediaPipe computer vision, palming & overlap detection engine
  - `session.js` — camera lifecycle, goal timer, session data submission
- **HTML templates** in `templates/` should contain only markup — no inline `<style>` or `<script>` blocks.
- When adding a new feature, create a new JS/CSS file if it doesn't fit logically into an existing one.

### Script Load Order
Scripts share the global scope (no ES modules). Load order matters:
1. `config.js` (no dependencies — loaded first, provides CONFIG to all)
2. `audio.js` (depends on config.js)
3. `history.js` (depends on config.js)
4. `events.js` (depends on config.js, audio.js)
5. `detection.js` (depends on config.js, audio.js, events.js)
6. `session.js` (depends on all above)

### No Magic Numbers
- **Never use unexplained numeric literals in logic code.** Every tunable value must be a named constant.
- **Tunable parameters** (frequencies, durations, thresholds, volumes, sizes) go in `static/js/config.js` under the `CONFIG` object, organized by domain (e.g., `CONFIG.audio.BEEP_FREQUENCY_HZ`).
- **Domain constants** (e.g., MediaPipe landmark indices) also live in `CONFIG.landmarks` with descriptive names.
- **Algorithm coefficients** from published literature (e.g., Voss-McCartney pink noise filter) may stay inline with a comment citing the source.
- When adding a new feature, add its constants to `CONFIG` first, then reference them in code.

## Instructions & Preferences
<!-- Add any specific instructions, conventions, or constraints you want the assistant to follow -->

