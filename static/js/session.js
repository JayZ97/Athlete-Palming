// ============================================
// SESSION CONTROLS & GOAL TIMER
// Depends on: config.js (CONFIG.session, CONFIG.chime)
//             audio.js (getAudioContext, stopPalmingBeep)
//             history.js (loadSessions, loadStats)
//             detection.js (completedStretches, sessionDuration, etc.)
// ============================================

// --- Goal Timer State ---
let goalSeconds = CONFIG.session.DEFAULT_GOAL_SEC;
let cumulativePalmingTime = 0;
let goalReached = false;

function setGoal(seconds, btn) {
    goalSeconds = seconds;
    goalReached = false;
    document.querySelectorAll('.goal-btn').forEach(b => b.classList.remove('active'));
    if (btn) btn.classList.add('active');
    document.getElementById('customGoalInput').value = '';
}

function setCustomGoal(minutes) {
    const mins = parseInt(minutes);
    if (mins > 0) {
        goalSeconds = mins * CONFIG.history.SECONDS_PER_MINUTE;
        goalReached = false;
        document.querySelectorAll('.goal-btn').forEach(b => b.classList.remove('active'));
    }
}

function getTotalPalmedSeconds() {
    return completedStretches.reduce((sum, s) => sum + s.duration, 0);
}

function checkGoalCompletion() {
    // Update progress bar
    if (goalSeconds > 0) {
        const pct = Math.min((cumulativePalmingTime / goalSeconds) * CONFIG.session.GOAL_PROGRESS_CAP, CONFIG.session.GOAL_PROGRESS_CAP);
        document.getElementById('goalProgressFill').style.width = pct + '%';
    }
    // Trigger notification when goal is hit
    if (!goalReached && goalSeconds > 0 && cumulativePalmingTime >= goalSeconds) {
        goalReached = true;
        playGoalChime();
        showGoalNotification();
    }
}

function playGoalChime() {
    const ctx = getAudioContext();
    // Play a pleasant ascending chime (C5 → E5 → G5)
    CONFIG.chime.FREQUENCIES.forEach((freq, i) => {
        const osc = ctx.createOscillator();
        const gain = ctx.createGain();
        osc.type = 'sine';
        osc.frequency.value = freq;
        gain.gain.setValueAtTime(CONFIG.chime.INITIAL_GAIN, ctx.currentTime + i * CONFIG.chime.NOTE_DELAY_SEC);
        gain.gain.exponentialRampToValueAtTime(CONFIG.chime.FADE_TARGET, ctx.currentTime + i * CONFIG.chime.NOTE_DELAY_SEC + CONFIG.chime.NOTE_DURATION_SEC);
        osc.connect(gain); gain.connect(ctx.destination);
        osc.start(ctx.currentTime + i * CONFIG.chime.NOTE_DELAY_SEC);
        osc.stop(ctx.currentTime + i * CONFIG.chime.NOTE_DELAY_SEC + CONFIG.chime.NOTE_DURATION_SEC);
    });
}

function showGoalNotification() {
    const mins = Math.floor(goalSeconds / CONFIG.history.SECONDS_PER_MINUTE);
    const notif = document.getElementById('goalNotification');
    document.getElementById('goalNotifText').textContent =
        `🎯 ${mins}-minute goal complete! Great session.`;
    notif.classList.add('show');
    setTimeout(() => notif.classList.remove('show'), CONFIG.session.GOAL_NOTIF_DURATION_MS);
}

function startCamera() {
    // Reset arrays and UI
    completedStretches = [];
    currentStretchStart = null;
    sessionDuration = 0;
    cumulativePalmingTime = 0;
    goalReached = false;

    document.getElementById('videoPlaceholder').style.opacity = '0';
    document.getElementById('videoElement').style.display = 'block';
    document.getElementById('statusOverlay').style.display = 'flex';
    document.getElementById('videoCard').classList.add('active');

    document.getElementById('startBtn').style.display = 'none';
    document.getElementById('stopBtn').style.display = 'inline-block';
    document.getElementById('goalProgress').style.display = 'block';
    document.getElementById('goalProgressFill').style.width = '0%';
    document.getElementById('goalPicker').style.opacity = '0.5';
    document.getElementById('goalPicker').style.pointerEvents = 'none';

    // Start Local Webcam — use front camera on mobile
    camera = new Camera(videoElement, {
        onFrame: async () => { await holistic.send({image: videoElement}); },
        facingMode: 'user',
        width: CONFIG.session.CAMERA_WIDTH,
        height: CONFIG.session.CAMERA_HEIGHT
    });
    camera.start();
}

function stopCamera() {
    if (camera) { camera.stop(); }
    stopPalmingBeep();
    
    // Catch any active stretch
    if (isCurrentlyPalming && sessionDuration > 0 && currentStretchStart) {
        completedStretches.push({
            duration: sessionDuration,
            start_time: currentStretchStart,
            end_time: Date.now() / 1000
        });
    }

    // Reset UI
    document.getElementById('videoElement').style.display = 'none';
    document.getElementById('videoPlaceholder').style.opacity = '1';
    document.getElementById('statusOverlay').style.display = 'none';
    document.getElementById('videoCard').classList.remove('active');

    document.getElementById('startBtn').style.display = 'inline-block';
    document.getElementById('stopBtn').style.display = 'none';
    document.getElementById('goalProgress').style.display = 'none';
    document.getElementById('goalPicker').style.opacity = '1';
    document.getElementById('goalPicker').style.pointerEvents = 'auto';

    // Send strictly JSON to Backend
    if (completedStretches.length > 0) {
        fetch('/save_session', {
            method: 'POST',
            headers: { 'Content-Type': 'application/json' },
            body: JSON.stringify({ stretches: completedStretches, audio_track: currentAudioTrack })
        })
        .then(() => {
            loadSessions();
            loadStats();
        });
    }
}
