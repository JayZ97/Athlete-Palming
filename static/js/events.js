// ============================================
// CONFIGURABLE EVENT STREAM
// Depends on: config.js (CONFIG.events, CONFIG.chime)
//             audio.js (playChime, duckBackgroundAudio, restoreBackgroundAudio)
// ============================================

let firedStretchTriggers = new Set();
let firedCumulativeTriggers = new Set();
let activeNarration = null;
let eventBannerTimeout = null;

/** Reset all trigger states at the start or end of a session. */
function resetEventStream() {
    firedStretchTriggers.clear();
    firedCumulativeTriggers.clear();
    stopActiveNarration();
    hideEventNotification();
}

/** Reset per-stretch triggers when a palming stretch ends. */
function onPalmingStretchEnd() {
    firedStretchTriggers.clear();
}

/** Stop any currently playing narration and restore background audio. */
function stopActiveNarration() {
    if (activeNarration) {
        activeNarration.pause();
        activeNarration.currentTime = 0;
        activeNarration = null;
    }
    restoreBackgroundAudio();
}

/**
 * Evaluate configured triggers against current stretch and cumulative times.
 * @param {number} stretchSec - Seconds in the current continuous palming stretch.
 * @param {number} cumulativeSec - Total palming seconds in the current session.
 */
function processEventStream(stretchSec, cumulativeSec) {
    if (!CONFIG.events.enabled) return;

    CONFIG.events.triggers.forEach((trigger, index) => {
        const isCumulative = trigger.timeBase === 'cumulative';
        const elapsed = isCumulative ? cumulativeSec : stretchSec;
        const firedSet = isCumulative ? firedCumulativeTriggers : firedStretchTriggers;

        if (elapsed >= trigger.at_sec && !firedSet.has(index)) {
            firedSet.add(index);
            executeEventTrigger(trigger);
        }
    });
}

/** Dispatch a single trigger action ('narration', 'chime', or 'notification'). */
function executeEventTrigger(trigger) {
    if (trigger.action === 'narration') {
        playNarration(trigger.src, trigger.fallbackMessage);
    } else if (trigger.action === 'chime') {
        playChime();
        if (trigger.message) {
            showEventNotification(trigger.message);
        }
    } else if (trigger.action === 'notification' && trigger.message) {
        showEventNotification(trigger.message);
    }
}

/** Play a narration audio file while ducking the background soundscape. */
function playNarration(src, fallbackMessage) {
    if (!src) {
        if (fallbackMessage) showEventNotification(fallbackMessage);
        return;
    }

    stopActiveNarration();
    const audio = new Audio(src);
    audio.volume = CONFIG.events.NARRATION_VOLUME;
    activeNarration = audio;

    duckBackgroundAudio(CONFIG.events.DUCK_FACTOR);

    const cleanup = () => {
        if (activeNarration === audio) {
            activeNarration = null;
        }
        restoreBackgroundAudio();
    };

    audio.addEventListener('ended', cleanup, { once: true });
    audio.addEventListener('error', () => {
        cleanup();
        if (fallbackMessage) showEventNotification(fallbackMessage);
    }, { once: true });

    audio.play().catch(() => {
        cleanup();
        if (fallbackMessage) showEventNotification(fallbackMessage);
    });
}

/** Show a temporary event/posture notification banner. */
function showEventNotification(message) {
    const banner = document.getElementById('eventNotification');
    const textEl = document.getElementById('eventNotifText');
    if (!banner || !textEl) return;

    textEl.textContent = message;
    banner.classList.add('show');

    if (eventBannerTimeout) clearTimeout(eventBannerTimeout);
    eventBannerTimeout = setTimeout(() => {
        banner.classList.remove('show');
        eventBannerTimeout = null;
    }, CONFIG.events.NOTIFICATION_DURATION_MS);
}

/** Hide the event notification banner immediately. */
function hideEventNotification() {
    const banner = document.getElementById('eventNotification');
    if (banner) banner.classList.remove('show');
    if (eventBannerTimeout) {
        clearTimeout(eventBannerTimeout);
        eventBannerTimeout = null;
    }
}
