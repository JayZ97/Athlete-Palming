// ============================================
// CLIENT-SIDE COMPUTER VISION (MediaPipe JS)
// Depends on: config.js (CONFIG.detection, CONFIG.overlap, CONFIG.landmarks)
//             audio.js (startPalmingBeep, stopPalmingBeep)
//             events.js (processEventStream, onPalmingStretchEnd, showEventNotification)
// ============================================

const videoElement = document.getElementById('videoElement');
let camera = null;

// State Variables
let isCurrentlyPalming = false;
let lastFacePos = null;
let lastIPD = null;        // stores last valid IPD for spatial memory phase
let currentStretchStart = null;
let sessionDuration = 0;
let completedStretches = [];
let lastOverlapHintTime = 0;

// Setup MediaPipe Holistic Model via CDN
const holistic = new Holistic({locateFile: (file) => {
    return `https://cdn.jsdelivr.net/npm/@mediapipe/holistic/${file}`;
}});

holistic.setOptions({
    modelComplexity: CONFIG.detection.MODEL_COMPLEXITY,
    smoothLandmarks: true,
    minDetectionConfidence: CONFIG.detection.MIN_DETECTION_CONF,
    minTrackingConfidence: CONFIG.detection.MIN_TRACKING_CONF
});

// Helper: Euclidean Distance
function getDistance(p1, p2) {
    return Math.sqrt(Math.pow(p1.x - p2.x, 2) + Math.pow(p1.y - p2.y, 2));
}

// Helper: Palm Orientation via Cross-Product Normal
// Uses wrist, index_mcp, pinky_mcp to compute the palm's facing direction.
// The z-component of the cross product of two vectors on the palm plane
// reveals whether the palm faces toward or away from the camera —
// the winding order of landmarks flips with orientation.
function isPalmFacingEyes(handLandmarks, isRightHand) {
    const wrist    = handLandmarks[CONFIG.landmarks.WRIST];
    const indexMCP = handLandmarks[CONFIG.landmarks.INDEX_MCP];
    const pinkyMCP = handLandmarks[CONFIG.landmarks.PINKY_MCP];

    // 2D vectors from wrist to index and pinky knuckles
    const v1x = indexMCP.x - wrist.x;
    const v1y = indexMCP.y - wrist.y;
    const v2x = pinkyMCP.x - wrist.x;
    const v2y = pinkyMCP.y - wrist.y;

    // Z-component of cross product (v1 × v2)
    const crossZ = v1x * v2y - v1y * v2x;

    // When the back of hand faces camera (palm toward eyes):
    //   Right hand → crossZ > 0
    //   Left hand  → crossZ < 0
    return isRightHand ? crossZ > 0 : crossZ < 0;
}

// Helper: Mean position of the four finger tips for overlap estimation
function getFingertipCentroid(handLandmarks) {
    const tipIndices = [
        CONFIG.landmarks.INDEX_TIP,
        CONFIG.landmarks.MIDDLE_TIP,
        CONFIG.landmarks.RING_TIP,
        CONFIG.landmarks.PINKY_TIP,
    ];
    const sum = tipIndices.reduce((acc, idx) => {
        const pt = handLandmarks[idx];
        return { x: acc.x + pt.x, y: acc.y + pt.y };
    }, { x: 0, y: 0 });
    return { x: sum.x / tipIndices.length, y: sum.y / tipIndices.length };
}

// Helper: Bates Method Posture Overlap Quality Score (0–1)
// Evaluates fingertip clustering, pinky-edge proximity, and palm convergence.
function computeOverlapQuality(leftHand, rightHand, ipd) {
    const leftTips  = getFingertipCentroid(leftHand);
    const rightTips = getFingertipCentroid(rightHand);

    const tipDist     = getDistance(leftTips, rightTips);
    const pinkyDist   = getDistance(leftHand[CONFIG.landmarks.PINKY_MCP], rightHand[CONFIG.landmarks.PINKY_MCP]);
    const centerDist  = getDistance(leftHand[CONFIG.landmarks.PALM_CENTER], rightHand[CONFIG.landmarks.PALM_CENTER]);

    let passed = 0;
    if (tipDist    <= ipd * CONFIG.overlap.FINGERTIP_CLUSTER_RATIO)    passed++;
    if (pinkyDist  <= ipd * CONFIG.overlap.PINKY_PROXIMITY_RATIO)      passed++;
    if (centerDist <= ipd * CONFIG.overlap.CENTROID_CONVERGENCE_RATIO) passed++;

    const score = passed / 3;
    return { score, hasOverlap: score >= CONFIG.overlap.MIN_QUALITY_SCORE };
}

// The Engine: Runs automatically every time the webcam generates a new frame
holistic.onResults((results) => {
    let warningMsg = "";
    let dL = 0, dR = 0;
    let wasPalming = isCurrentlyPalming;
    let eL = null, eR = null;
    let ipd = lastIPD;  // default to stored IPD for spatial memory

    // 1. Face Tracking & Memory
    if (results.faceLandmarks) {
        // Calculate true center of the eyes by averaging inner and outer corners
        let rOuter = results.faceLandmarks[CONFIG.landmarks.RIGHT_EYE_OUTER];
        let rInner = results.faceLandmarks[CONFIG.landmarks.RIGHT_EYE_INNER];
        eL = { x: (rOuter.x + rInner.x) / 2, y: (rOuter.y + rInner.y) / 2 };

        let lOuter = results.faceLandmarks[CONFIG.landmarks.LEFT_EYE_OUTER];
        let lInner = results.faceLandmarks[CONFIG.landmarks.LEFT_EYE_INNER];
        eR = { x: (lOuter.x + lInner.x) / 2, y: (lOuter.y + lInner.y) / 2 };
        
        // Compute live IPD as the depth-adaptive geometric anchor
        ipd = getDistance(eL, eR);
        lastIPD = ipd;

        lastFacePos = { eL, eR };
        if (isCurrentlyPalming) isCurrentlyPalming = false;
    } else if (lastFacePos) {
        eL = lastFacePos.eL;
        eR = lastFacePos.eR;
        // ipd already set to lastIPD above
    }

    // 2. Hand Tracking (Palm Center landmark)
    if (results.leftHandLandmarks && results.rightHandLandmarks && eL && eR && ipd) {
        // MediaPipe JS flips Left/Right relative to Python due to mirroring, 
        // but the geometric distance logic remains exactly the same.
        let pL = results.leftHandLandmarks[CONFIG.landmarks.PALM_CENTER]; 
        let pR = results.rightHandLandmarks[CONFIG.landmarks.PALM_CENTER]; 

        // Boundary Check
        if (!(pL.x > CONFIG.detection.FRAME_MARGIN && pL.x < 1 - CONFIG.detection.FRAME_MARGIN && pL.y > CONFIG.detection.FRAME_MARGIN && pL.y < 1 - CONFIG.detection.FRAME_MARGIN)) {
            warningMsg = "CENTER HANDS";
        }

        dL = getDistance(pL, eL);
        dR = getDistance(pR, eR);

        // Palm Orientation Check (cross-product normal)
        const leftPalmOk  = isPalmFacingEyes(results.leftHandLandmarks, false);
        const rightPalmOk = isPalmFacingEyes(results.rightHandLandmarks, true);

        // Dynamic IPD-Scaled Threshold + Orientation Check
        const dynamicMax  = Math.max(ipd * CONFIG.detection.BASE_RATIO, CONFIG.detection.MIN_RATIO);
        const dynamicExit = Math.max(ipd * CONFIG.detection.BASE_RATIO * CONFIG.detection.HYSTERESIS, CONFIG.detection.MIN_RATIO);
        const approachMax = Math.max(ipd * CONFIG.overlap.APPROACH_RATIO, CONFIG.detection.MIN_RATIO);

        // Optional posture overlap quality hint while hands approach the face
        if (CONFIG.overlap.enabled && !isCurrentlyPalming && dL < approachMax && dR < approachMax && leftPalmOk && rightPalmOk) {
            const overlap = computeOverlapQuality(results.leftHandLandmarks, results.rightHandLandmarks, ipd);
            const now = Date.now();
            if (!overlap.hasOverlap && (now - lastOverlapHintTime >= CONFIG.overlap.HINT_COOLDOWN_MS)) {
                lastOverlapHintTime = now;
                showEventNotification('👐 Try overlapping your fingers on your forehead');
            }
        }

        if (dL < dynamicMax && dR < dynamicMax && leftPalmOk && rightPalmOk) {
            isCurrentlyPalming = true;
        } else if (dL > dynamicExit || dR > dynamicExit) {
            isCurrentlyPalming = false;
        }
    }
    // NOTE: No else branch here — when hands aren't detected during palming,
    // state is preserved (spatial memory). The face reappearing resets it.

    // 3. Stretch Logging Logic + Beep & Event Stream Control
    if (wasPalming && !isCurrentlyPalming) {
        stopPalmingBeep();
        onPalmingStretchEnd();
        if (sessionDuration > 0 && currentStretchStart) {
            completedStretches.push({
                duration: sessionDuration,
                start_time: currentStretchStart,
                end_time: Date.now() / 1000
            });
        }
    }
    if (!wasPalming && isCurrentlyPalming) {
        startPalmingBeep();
    }

    // 4. Timer Update
    if (isCurrentlyPalming) {
        if (!currentStretchStart) {
            currentStretchStart = Date.now() / 1000;
        }
        sessionDuration = Math.floor((Date.now() / 1000) - currentStretchStart);
        // Track cumulative palming time for goal
        cumulativePalmingTime = getTotalPalmedSeconds() + sessionDuration;
        processEventStream(sessionDuration, cumulativePalmingTime);
    } else {
        currentStretchStart = null;
        sessionDuration = 0;
    }

    // 5. Check goal completion
    checkGoalCompletion();

    // 6. Update UI Overlay safely
    updateOverlay(isCurrentlyPalming, sessionDuration, warningMsg);
});

function updateOverlay(active, duration, warning) {
    const dot = document.getElementById('statusDot');
    const txt = document.getElementById('statusText');
    
    if (active) {
        dot.classList.add('active');
        txt.textContent = `Active ${duration}s`;
    } else {
        dot.classList.remove('active');
        txt.textContent = warning ? warning : "Waiting...";
    }
}
