// ============================================
// AUDIO SYSTEM (Web Audio API + File-based)
// Depends on: config.js (CONFIG.audio, CONFIG.storage)
// ============================================

let audioCtx = null;
let currentFileAudio = null;
let currentGainNode = null;
let currentOscNodes = [];
let activeBtn = null;
let masterVolume = CONFIG.audio.DEFAULT_VOLUME;
let isMuted = false;
let volumeBeforeMute = CONFIG.audio.DEFAULT_VOLUME;
let currentAudioTrack = null;
let duckMultiplier = 1;

// === Periodic Palming Beep ===
let palmingBeepInterval = null;

function startPalmingBeep() {
    if (palmingBeepInterval) return; // already running
    playBeepTone(); // play immediately on start
    palmingBeepInterval = setInterval(playBeepTone, CONFIG.audio.BEEP_INTERVAL_MS);
}

function stopPalmingBeep() {
    if (palmingBeepInterval) {
        clearInterval(palmingBeepInterval);
        palmingBeepInterval = null;
    }
}

function playBeepTone() {
    const ctx = getAudioContext();
    const osc = ctx.createOscillator();
    const gain = ctx.createGain();
    osc.type = 'sine';
    osc.frequency.value = CONFIG.audio.BEEP_FREQUENCY_HZ;
    gain.gain.setValueAtTime(CONFIG.audio.BEEP_INITIAL_GAIN, ctx.currentTime);
    gain.gain.exponentialRampToValueAtTime(CONFIG.audio.BEEP_FADE_TARGET, ctx.currentTime + CONFIG.audio.BEEP_DURATION_SEC);
    osc.connect(gain);
    gain.connect(ctx.destination);
    osc.start(ctx.currentTime);
    osc.stop(ctx.currentTime + CONFIG.audio.BEEP_DURATION_SEC);
}

function playChime() {
    const ctx = getAudioContext();
    CONFIG.chime.FREQUENCIES.forEach((freq, i) => {
        const osc = ctx.createOscillator();
        const gain = ctx.createGain();
        osc.type = 'sine';
        osc.frequency.value = freq;
        const start = ctx.currentTime + i * CONFIG.chime.NOTE_DELAY_SEC;
        gain.gain.setValueAtTime(CONFIG.chime.INITIAL_GAIN, start);
        gain.gain.exponentialRampToValueAtTime(CONFIG.chime.FADE_TARGET, start + CONFIG.chime.NOTE_DURATION_SEC);
        osc.connect(gain);
        gain.connect(ctx.destination);
        osc.start(start);
        osc.stop(start + CONFIG.chime.NOTE_DURATION_SEC);
    });
}

function getAudioContext() {
    if (!audioCtx) audioCtx = new (window.AudioContext || window.webkitAudioContext)();
    if (audioCtx.state === 'suspended') audioCtx.resume();
    return audioCtx;
}

function stopAllAudio() {
    if (currentFileAudio) { currentFileAudio.pause(); currentFileAudio.currentTime = 0; currentFileAudio = null; }
    currentOscNodes.forEach(o => { try { o.stop(); } catch(e) {} });
    currentOscNodes = [];
    if (currentGainNode) { currentGainNode.disconnect(); currentGainNode = null; }
}

function toggleAudio(btn) {
    const wasActive = btn.classList.contains('active');
    document.querySelectorAll('.audio-btn').forEach(b => b.classList.remove('active'));
    document.getElementById('headphoneNotice').style.display = 'none';
    stopAllAudio();

    if (wasActive) {
        currentAudioTrack = null;
        saveAudioPreference(null);
        return;
    }

    btn.classList.add('active');
    activeBtn = btn;
    const type = btn.dataset.type;

    if (type === 'file') {
        currentFileAudio = new Audio(btn.dataset.src);
        currentFileAudio.loop = true;
        currentFileAudio.volume = masterVolume * duckMultiplier;
        currentFileAudio.play();
        currentAudioTrack = btn.textContent.trim();
    } else if (type === 'pink') {
        playPinkNoise();
        currentAudioTrack = 'Pink Noise';
    } else if (type === 'binaural') {
        document.getElementById('headphoneNotice').style.display = 'block';
        playBinauralBeat(parseInt(btn.dataset.freq));
        currentAudioTrack = btn.textContent.trim();
    }

    // Persist the selection so it auto-plays on next visit
    saveAudioPreference(btn);
}

function playPinkNoise() {
    const ctx = getAudioContext();
    const bufferSize = CONFIG.audio.PINK_NOISE_BUFFER;
    const node = ctx.createScriptProcessor(bufferSize, 1, 1);
    let b0=0, b1=0, b2=0, b3=0, b4=0, b5=0, b6=0;
    node.onaudioprocess = (e) => {
        const output = e.outputBuffer.getChannelData(0);
        for (let i = 0; i < bufferSize; i++) {
            const white = Math.random() * 2 - 1;
            // Voss-McCartney pink noise filter coefficients (standard DSP literature)
            b0 = 0.99886*b0 + white*0.0555179; b1 = 0.99332*b1 + white*0.0750759;
            b2 = 0.96900*b2 + white*0.1538520; b3 = 0.86650*b3 + white*0.3104856;
            b4 = 0.55000*b4 + white*0.5329522; b5 = -0.7616*b5 - white*0.0168980;
            output[i] = (b0 + b1 + b2 + b3 + b4 + b5 + b6 + white*0.5362) * CONFIG.audio.PINK_NOISE_OUTPUT_SCALE;
            b6 = white * 0.115926;
        }
    };
    currentGainNode = ctx.createGain();
    currentGainNode.gain.value = masterVolume;
    node.connect(currentGainNode);
    currentGainNode.connect(ctx.destination);
    currentOscNodes.push(node);
}

function playBinauralBeat(freqDiff) {
    const ctx = getAudioContext();
    const baseFreq = CONFIG.audio.BINAURAL_BASE_FREQ;
    const leftOsc = ctx.createOscillator(); leftOsc.type = 'sine'; leftOsc.frequency.value = baseFreq;
    const rightOsc = ctx.createOscillator(); rightOsc.type = 'sine'; rightOsc.frequency.value = baseFreq + freqDiff;
    const leftPan = ctx.createStereoPanner(); leftPan.pan.value = -1;
    const rightPan = ctx.createStereoPanner(); rightPan.pan.value = 1;
    currentGainNode = ctx.createGain();
    currentGainNode.gain.value = masterVolume * CONFIG.audio.BINAURAL_GAIN_SCALE;
    leftOsc.connect(leftPan); rightOsc.connect(rightPan);
    leftPan.connect(currentGainNode); rightPan.connect(currentGainNode);
    currentGainNode.connect(ctx.destination);
    leftOsc.start(); rightOsc.start();
    currentOscNodes.push(leftOsc, rightOsc);
}

function applyBackgroundVolume() {
    const effective = masterVolume * duckMultiplier;
    if (currentFileAudio) currentFileAudio.volume = effective;
    if (currentGainNode) {
        const isBinaural = activeBtn && activeBtn.dataset.type === 'binaural';
        currentGainNode.gain.value = isBinaural ? effective * CONFIG.audio.BINAURAL_GAIN_SCALE : effective;
    }
}

function duckBackgroundAudio(factor) {
    duckMultiplier = factor;
    applyBackgroundVolume();
}

function restoreBackgroundAudio() {
    duckMultiplier = 1;
    applyBackgroundVolume();
}

function setVolume(val) {
    masterVolume = parseFloat(val);
    applyBackgroundVolume();
    if (masterVolume > 0) { isMuted = false; document.getElementById('muteBtn').textContent = '🔊'; }
    // Persist volume preference
    localStorage.setItem(CONFIG.storage.KEY_VOLUME, masterVolume);
}

function toggleMute() {
    const slider = document.getElementById('volumeSlider');
    const muteBtn = document.getElementById('muteBtn');
    if (isMuted) {
        isMuted = false; masterVolume = volumeBeforeMute; slider.value = masterVolume; muteBtn.textContent = '🔊';
    } else {
        isMuted = true; volumeBeforeMute = masterVolume; masterVolume = 0; slider.value = 0; muteBtn.textContent = '🔇';
    }
    applyBackgroundVolume();
}

// ============================================
// PERSISTENCE — Save & Restore Audio Preference
// ============================================

function saveAudioPreference(btn) {
    if (!btn) {
        // User deselected — clear saved preference
        localStorage.removeItem(CONFIG.storage.KEY_AUDIO_TYPE);
        localStorage.removeItem(CONFIG.storage.KEY_AUDIO_SRC);
        localStorage.removeItem(CONFIG.storage.KEY_AUDIO_FREQ);
        return;
    }
    localStorage.setItem(CONFIG.storage.KEY_AUDIO_TYPE, btn.dataset.type);
    if (btn.dataset.src)  localStorage.setItem(CONFIG.storage.KEY_AUDIO_SRC, btn.dataset.src);
    if (btn.dataset.freq) localStorage.setItem(CONFIG.storage.KEY_AUDIO_FREQ, btn.dataset.freq);
}

function restoreAudioPreference() {
    // Restore saved volume first
    const savedVolume = localStorage.getItem(CONFIG.storage.KEY_VOLUME);
    if (savedVolume !== null) {
        masterVolume = parseFloat(savedVolume);
        volumeBeforeMute = masterVolume;
        const slider = document.getElementById('volumeSlider');
        if (slider) slider.value = masterVolume;
    }

    // Find which sound was previously selected
    const savedType = localStorage.getItem(CONFIG.storage.KEY_AUDIO_TYPE);
    if (!savedType) return; // no saved preference

    let selector;
    if (savedType === 'file') {
        const savedSrc = localStorage.getItem(CONFIG.storage.KEY_AUDIO_SRC);
        if (!savedSrc) return;
        selector = `.audio-btn[data-type="file"][data-src="${savedSrc}"]`;
    } else if (savedType === 'pink') {
        selector = '.audio-btn[data-type="pink"]';
    } else if (savedType === 'binaural') {
        const savedFreq = localStorage.getItem(CONFIG.storage.KEY_AUDIO_FREQ);
        if (!savedFreq) return;
        selector = `.audio-btn[data-type="binaural"][data-freq="${savedFreq}"]`;
    }

    const targetBtn = document.querySelector(selector);
    if (!targetBtn) return;

    // Attempt auto-play. Browsers block audio until user interacts,
    // so we try immediately and fall back to playing on first click.
    tryAutoPlay(targetBtn);
}

function tryAutoPlay(targetBtn) {
    // Try to play directly — works if user has interacted before (e.g. returning tab)
    try {
        toggleAudio(targetBtn);
    } catch (e) {
        // Autoplay blocked — queue for first interaction
        waitForInteraction(targetBtn);
        return;
    }

    // For file-based audio, check if the play() promise was rejected
    if (currentFileAudio && currentFileAudio.play) {
        // play() was already called inside toggleAudio, but the Audio element's
        // play promise might reject. We re-check by listening for the error.
        currentFileAudio.addEventListener('error', () => {
            // File failed to load or play — highlight button but don't block
            targetBtn.classList.add('active');
        }, { once: true });
    }

    // For Web Audio API sounds (pink/binaural), if the AudioContext got
    // created in 'suspended' state, we need user interaction to resume it.
    if (audioCtx && audioCtx.state === 'suspended') {
        // Undo what toggleAudio did (it won't actually produce sound)
        stopAllAudio();
        document.querySelectorAll('.audio-btn').forEach(b => b.classList.remove('active'));
        waitForInteraction(targetBtn);
    }
}

function waitForInteraction(targetBtn) {
    // Visually mark the button so user sees their preference is remembered
    targetBtn.classList.add('active');

    // On first click/tap anywhere, start the audio for real
    const handler = () => {
        document.removeEventListener('click', handler, true);
        document.removeEventListener('touchstart', handler, true);
        // Clear the visual-only active state and do a real toggleAudio
        targetBtn.classList.remove('active');
        toggleAudio(targetBtn);
    };
    document.addEventListener('click', handler, { capture: true, once: false });
    document.addEventListener('touchstart', handler, { capture: true, once: false });
}

// Restore on page load
restoreAudioPreference();
