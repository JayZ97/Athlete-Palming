// ============================================
// CENTRALIZED CONFIGURATION — All Tunable Constants
// ============================================
// Every numeric literal that controls behavior lives here.
// To tune any parameter, edit this file — never scatter
// magic numbers in logic code.
//
// Future modules (e.g. CONFIG.events for the event stream)
// slot into this object naturally.
// ============================================

const CONFIG = {

    // --- Audio System ---
    audio: {
        DEFAULT_VOLUME:         0.5,    // initial master volume (0–1)

        // Palming confirmation beep
        BEEP_FREQUENCY_HZ:     880,    // A5 — clear but not harsh
        BEEP_INITIAL_GAIN:     0.15,   // attack volume
        BEEP_FADE_TARGET:      0.001,  // exponential fade-out floor
        BEEP_DURATION_SEC:     0.12,   // how long one beep lasts
        BEEP_INTERVAL_MS:      1000,   // repeat interval while palming

        // Binaural beats
        BINAURAL_BASE_FREQ:    200,    // carrier frequency (Hz)
        BINAURAL_GAIN_SCALE:   0.3,    // binaural volume = master × this

        // Pink noise (Voss-McCartney)
        PINK_NOISE_BUFFER:     4096,   // ScriptProcessor buffer size
        PINK_NOISE_OUTPUT_SCALE: 0.11, // final output amplitude scaler
    },

    // --- Detection Engine ---
    detection: {
        // IPD-Scaled thresholds (depth-adaptive)
        BASE_RATIO:            1.8,    // palm must be within 1.8× IPD from eye
        MIN_RATIO:             0.08,   // absolute floor to prevent jitter
        HYSTERESIS:            1.5,    // exit multiplier (1.5× entry distance)
        FRAME_MARGIN:          0.05,   // boundary margin for "CENTER HANDS" warning

        // MediaPipe model settings
        MODEL_COMPLEXITY:      0,      // 0 = Lite (fast), 1 = Full, 2 = Heavy
        MIN_DETECTION_CONF:    0.5,    // minimum face/hand detection confidence
        MIN_TRACKING_CONF:     0.5,    // minimum tracking confidence between frames
    },

    // --- Posture Overlap Quality Check (Bates Method) ---
    overlap: {
        enabled:                   true,
        APPROACH_RATIO:            2.8,   // check while hands approach face (within 2.8× IPD)
        FINGERTIP_CLUSTER_RATIO:   1.2,   // max fingertip centroid distance (× IPD)
        PINKY_PROXIMITY_RATIO:     1.6,   // max pinky-MCP distance (× IPD)
        CENTROID_CONVERGENCE_RATIO: 2.0,  // max palm-center convergence (× IPD)
        MIN_QUALITY_SCORE:         0.5,   // minimum fraction of checks passing (0–1)
        HINT_COOLDOWN_MS:          15000, // minimum gap between repeated posture hints
    },

    // --- Configurable Event Stream ---
    events: {
        enabled:                  true,
        NARRATION_VOLUME:         0.7,    // narration playback volume (0–1)
        DUCK_FACTOR:              0.25,   // background soundscape volume multiplier during narration
        NOTIFICATION_DURATION_MS: 4000,   // how long event notification banners stay visible
        triggers: [
            {
                at_sec: 1,
                timeBase: 'stretch',
                action: 'narration',
                src: '/static/audio/narrations/posture_check.mp3',
                fallbackMessage: '👐 Keep palms cupped gently over closed eyes',
            },
            { at_sec: 30,  timeBase: 'stretch',    action: 'notification', message: '🧘 Relax your shoulders...' },
            { at_sec: 60,  timeBase: 'cumulative', action: 'chime' },
            { at_sec: 300, timeBase: 'cumulative', action: 'notification', message: '🎯 5 minutes — amazing focus!' },
        ],
    },

    // --- Session & Goal Timer ---
    session: {
        DEFAULT_GOAL_SEC:      300,    // 5 minutes
        CAMERA_WIDTH:          640,
        CAMERA_HEIGHT:         480,
        GOAL_NOTIF_DURATION_MS: 5000,  // how long the "Goal complete!" banner shows
        GOAL_PROGRESS_CAP:     100,    // progress bar max percentage
    },

    // --- Goal Chime (three-note ascending) ---
    chime: {
        FREQUENCIES:           [523.25, 659.25, 783.99], // C5, E5, G5
        NOTE_DELAY_SEC:        0.2,    // gap between successive notes
        NOTE_DURATION_SEC:     0.8,    // how long each note rings
        INITIAL_GAIN:          0.3,    // attack volume per note
        FADE_TARGET:           0.001,  // exponential fade-out floor
    },

    // --- History Display ---
    history: {
        MAX_DISPLAY_SESSIONS:  10,     // how many recent sessions to show
        SECONDS_PER_MINUTE:    60,
        SECONDS_PER_HOUR:      3600,
    },

    // --- MediaPipe Landmark Indices (domain constants, not tunable) ---
    landmarks: {
        // Face — eye corner indices used to compute eye centers
        RIGHT_EYE_OUTER: 33,   RIGHT_EYE_INNER: 133,
        LEFT_EYE_OUTER:  263,  LEFT_EYE_INNER:  362,

        // Hand — key structural points
        PALM_CENTER: 9,        // middle of the palm
        WRIST:       0,
        INDEX_MCP:   5,        // index finger knuckle
        PINKY_MCP:   17,       // pinky knuckle
        INDEX_TIP:   8,        // index fingertip
        MIDDLE_TIP:  12,       // middle fingertip
        RING_TIP:    16,       // ring fingertip
        PINKY_TIP:   20,       // pinky fingertip
    },

    // --- Persistence (localStorage keys) ---
    storage: {
        KEY_AUDIO_TYPE:   'palming_audio_type',   // 'file', 'pink', 'binaural', or null
        KEY_AUDIO_SRC:    'palming_audio_src',     // file path for file-type sounds
        KEY_AUDIO_FREQ:   'palming_audio_freq',    // beat frequency for binaural
        KEY_VOLUME:       'palming_volume',         // master volume (0–1)
    },
};
