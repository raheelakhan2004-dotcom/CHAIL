/* ==========================================================================
   CHAIL — The Living Chail
   Fast, dense floating textile + persistent active/preserved connections
   + Interactive Memory Constellation
   + Interactive CHAIL title & cultural description panel
   + THE MEMORY OF FABRIC — 3-layer Web Audio API cinematic soundscape
   (Balanced audibility update — zero clipping, preserves silence contrast)
   ========================================================================== */

let allFragments = [];

// Saved Memories (deliberately added via "Add to Thread")
let savedMemories = [];
let discoveredNodes = [];
let constellationConnections = [];

let selectedConstellationId = null;
let constellationOpen = false;
let constellationRafId = null;

// Session-level non-linear discovery tracking
let visitedFragmentIds = [];
let recentFragmentIds = [];
let recentVoices = [];
let resonantMotifs = [];
const MAX_RECENT_FRAGMENTS = 6;
const MAX_RECENT_VOICES = 2;

// Floating-field Active & Preserved thread state
let threadHead = null;
let preservedNodes = [];
let preservedConnections = [];
let threadNextNodes = [];
let revealTimers = [];
let overlayTimer = null;

const MAX_PRESERVED_CONNECTIONS = 14;

const voiceLabels = {
    mother: "The Mother",
    sister: "The Sister",
    daughter: "The Daughter",
    shawl: "The Shawl",
    village: "The Village",
    unremembered: "The Unremembered"
};

const motifLabels = {
    "red-marks": "Red Marks",
    "white-fabric": "White Fabric",
    folds: "Folds",
    silence: "Silence",
    names: "Names",
    memory: "Memory",
    remembrance: "Remembrance"
};

const siteHeader = document.getElementById("site-header");
const chailTitleButton = document.getElementById("btn-chail-title");
const chailAboutPanel = document.getElementById("chail-about-panel");
const closeAboutButton = document.getElementById("btn-close-about");

const constellationLayer = document.getElementById("constellation-layer");
const constellationCanvas = document.getElementById("constellation-canvas");
const cCtx = constellationCanvas ? constellationCanvas.getContext("2d") : null;
const constellationNodesEl = document.getElementById("constellation-nodes");
const constellationHint = document.getElementById("constellation-hint");
const exitConstellationBtn = document.getElementById("btn-exit-constellation");

const threadCanvas = document.getElementById("thread-canvas");
const ctx = threadCanvas ? threadCanvas.getContext("2d") : null;
const memoryField = document.getElementById("memory-field");
const fragmentStage = document.getElementById("fragment-stage");
const activeContext = document.getElementById("active-context");
const fragmentsContainer = document.getElementById("fragments-container");
const closeStageButton = document.getElementById("btn-close-stage");
const myThreadButton = document.getElementById("btn-my-thread");
const pauseButton = document.getElementById("btn-pause");
const soundButton = document.getElementById("btn-sound");
const soundVolumeInput = document.getElementById("sound-volume");

const prefersReducedMotion = window.matchMedia("(prefers-reduced-motion: reduce)").matches;

// ==========================================================================
// 0. INTERACTIVE CHAIL TITLE & DESCRIPTION PANEL
// ==========================================================================
let aboutLockedOpen = false;
let aboutCloseTimer = null;

function clearAboutCloseTimer() {
    if (aboutCloseTimer !== null) {
        clearTimeout(aboutCloseTimer);
        aboutCloseTimer = null;
    }
}

function openAboutPanel(lockOpen) {
    if (!chailAboutPanel || !chailTitleButton) return;
    clearAboutCloseTimer();
    if (lockOpen) aboutLockedOpen = true;
    chailAboutPanel.classList.add("is-open");
    chailAboutPanel.setAttribute("aria-hidden", "false");
    chailTitleButton.setAttribute("aria-expanded", "true");
}

function closeAboutPanel(force) {
    if (!chailAboutPanel || !chailTitleButton) return;
    clearAboutCloseTimer();
    if (aboutLockedOpen && !force) return;
    aboutLockedOpen = false;
    chailAboutPanel.classList.remove("is-open");
    chailAboutPanel.setAttribute("aria-hidden", "true");
    chailTitleButton.setAttribute("aria-expanded", "false");
}

function scheduleAboutClose() {
    clearAboutCloseTimer();
    if (aboutLockedOpen) return;
    aboutCloseTimer = setTimeout(() => {
        closeAboutPanel(false);
    }, 260);
}

if (chailTitleButton && chailAboutPanel) {
    chailTitleButton.addEventListener("click", event => {
        event.stopPropagation();
        if (aboutLockedOpen) closeAboutPanel(true);
        else openAboutPanel(true);
    });
    chailTitleButton.addEventListener("pointerenter", event => {
        if (event.pointerType === "mouse") openAboutPanel(false);
    });
    chailTitleButton.addEventListener("pointerleave", event => {
        if (event.pointerType === "mouse") scheduleAboutClose();
    });
    chailAboutPanel.addEventListener("pointerenter", event => {
        if (event.pointerType === "mouse") clearAboutCloseTimer();
    });
    chailAboutPanel.addEventListener("pointerleave", event => {
        if (event.pointerType === "mouse") scheduleAboutClose();
    });
    chailAboutPanel.addEventListener("click", event => event.stopPropagation());
}

if (closeAboutButton) {
    closeAboutButton.addEventListener("click", event => {
        event.stopPropagation();
        closeAboutPanel(true);
    });
}

document.addEventListener("click", event => {
    if (
        chailAboutPanel &&
        chailAboutPanel.classList.contains("is-open") &&
        siteHeader &&
        !siteHeader.contains(event.target)
    ) {
        closeAboutPanel(true);
    }
});

// ==========================================================================
// 1. CANVAS SIZING (Main + Constellation)
// ==========================================================================
let viewportWidth = window.innerWidth;
let viewportHeight = window.innerHeight;

function resizeCanvases() {
    viewportWidth = window.innerWidth;
    viewportHeight = window.innerHeight;
    const dpr = Math.min(window.devicePixelRatio || 1, 2);

    if (threadCanvas && ctx) {
        threadCanvas.width = viewportWidth * dpr;
        threadCanvas.height = viewportHeight * dpr;
        threadCanvas.style.width = viewportWidth + "px";
        threadCanvas.style.height = viewportHeight + "px";
        ctx.setTransform(dpr, 0, 0, dpr, 0, 0);
    }

    if (constellationCanvas && cCtx) {
        constellationCanvas.width = viewportWidth * dpr;
        constellationCanvas.height = viewportHeight * dpr;
        constellationCanvas.style.width = viewportWidth + "px";
        constellationCanvas.style.height = viewportHeight + "px";
        cCtx.setTransform(dpr, 0, 0, dpr, 0, 0);
    }
}

window.addEventListener("resize", resizeCanvases);
resizeCanvases();

// ==========================================================================
// 2. THE MEMORY OF FABRIC — 3-LAYER WEB AUDIO SOUNDSCAPE
//    Layer A: Breath of the Shawl (ambient drone + filtered air/fabric rustle)
//    Layer B: Threads Connecting Memories (delicate plucks, resonances)
//    Layer C: Echo of Remembrance (soft shimmers & fading dissolve echoes)
// ==========================================================================
let audioCtx = null;
let masterGain = null;
let compressor = null;
let ambientGain = null;
let windFilter = null;
let droneFilter = null;
let droneOscA = null;
let droneOscB = null;
let noiseSource = null;
let ambientStarted = false;

let soundEnabled = false;
let soundVolume = 0.55; // Balanced default — clearly audible, never overpowering

// Cooldowns prevent overlapping audio chaos on rapid clicking / spawning
let lastPluckTime = 0;
let lastShimmerTime = 0;
let lastEchoTime = 0;

// Soft modal pitch palette (Hz) — restrained, reflective, never harsh
const PLUCK_NOTES = [220, 246.94, 261.63, 293.66, 329.63, 392.00];
const CONSTELLATION_NOTES = [261.63, 293.66, 329.63, 392.00, 440.00];

// Restore session preferences (never auto-plays without user gesture)
try {
    const savedVol = sessionStorage.getItem("chail_sound_volume");
    if (savedVol !== null) {
        const parsed = parseFloat(savedVol);
        if (!Number.isNaN(parsed)) {
            soundVolume = Math.max(0, Math.min(1, parsed));
            if (soundVolumeInput) soundVolumeInput.value = String(Math.round(soundVolume * 100));
        }
    }
} catch (_) {
    // Ignore sessionStorage restrictions
}

function ensureAudioContext() {
    if (!audioCtx) {
        const AudioContextClass = window.AudioContext || window.webkitAudioContext;
        if (!AudioContextClass) return false;
        audioCtx = new AudioContextClass();

        compressor = audioCtx.createDynamicsCompressor();
        compressor.threshold.setValueAtTime(-14, audioCtx.currentTime);
        compressor.knee.setValueAtTime(20, audioCtx.currentTime);
        compressor.ratio.setValueAtTime(4, audioCtx.currentTime);
        compressor.attack.setValueAtTime(0.015, audioCtx.currentTime);
        compressor.release.setValueAtTime(0.22, audioCtx.currentTime);

        masterGain = audioCtx.createGain();
        masterGain.gain.setValueAtTime(0.0001, audioCtx.currentTime);

        compressor.connect(masterGain);
        masterGain.connect(audioCtx.destination);
    }

    if (audioCtx.state === "suspended") {
        audioCtx.resume();
    }
    return true;
}

// Layer A — Continuous Breath of the Shawl (runs once, never restarts on click)
function startAmbientLayer() {
    if (ambientStarted || !ensureAudioContext()) return;
    ambientStarted = true;

    const now = audioCtx.currentTime;
    ambientGain = audioCtx.createGain();
    ambientGain.gain.setValueAtTime(0.0001, now);
    ambientGain.connect(compressor);

    // 1. Warm, low-frequency drone pair
    droneFilter = audioCtx.createBiquadFilter();
    droneFilter.type = "lowpass";
    droneFilter.frequency.setValueAtTime(215, now);
    droneFilter.Q.setValueAtTime(0.85, now);
    droneFilter.connect(ambientGain);

    const droneGain = audioCtx.createGain();
    droneGain.gain.setValueAtTime(0.22, now);
    droneGain.connect(droneFilter);

    droneOscA = audioCtx.createOscillator();
    droneOscA.type = "sine";
    droneOscA.frequency.setValueAtTime(55.0, now); // Warm A1
    droneOscA.connect(droneGain);

    droneOscB = audioCtx.createOscillator();
    droneOscB.type = "sine";
    droneOscB.frequency.setValueAtTime(82.41, now); // Soft fifth E2
    droneOscB.connect(droneGain);

    // Slow LFO breathing on drone filter
    const droneLfo = audioCtx.createOscillator();
    const droneLfoGain = audioCtx.createGain();
    droneLfo.type = "sine";
    droneLfo.frequency.setValueAtTime(0.07, now);
    droneLfoGain.gain.setValueAtTime(50, now);
    droneLfo.connect(droneLfoGain);
    droneLfoGain.connect(droneFilter.frequency);

    droneOscA.start(now);
    droneOscB.start(now);
    droneLfo.start(now);

    // 2. Soft airy wind / fabric rustle (pink-ish filtered noise)
    const bufferSize = audioCtx.sampleRate * 4;
    const noiseBuffer = audioCtx.createBuffer(1, bufferSize, audioCtx.sampleRate);
    const data = noiseBuffer.getChannelData(0);
    let b0 = 0, b1 = 0, b2 = 0;
    for (let i = 0; i < bufferSize; i++) {
        const white = Math.random() * 2 - 1;
        b0 = 0.997 * b0 + white * 0.029;
        b1 = 0.985 * b1 + white * 0.032;
        b2 = 0.950 * b2 + white * 0.048;
        data[i] = (b0 + b1 + b2 + white * 0.01) * 0.48;
    }

    noiseSource = audioCtx.createBufferSource();
    noiseSource.buffer = noiseBuffer;
    noiseSource.loop = true;

    windFilter = audioCtx.createBiquadFilter();
    windFilter.type = "bandpass";
    windFilter.frequency.setValueAtTime(440, now);
    windFilter.Q.setValueAtTime(1.0, now);

    const windGain = audioCtx.createGain();
    windGain.gain.setValueAtTime(0.145, now);

    // Gentle slow breathing on the shawl air texture
    const windLfo = audioCtx.createOscillator();
    const windLfoGain = audioCtx.createGain();
    windLfo.type = "sine";
    windLfo.frequency.setValueAtTime(0.09, now);
    windLfoGain.gain.setValueAtTime(170, now);
    windLfo.connect(windLfoGain);
    windLfoGain.connect(windFilter.frequency);

    noiseSource.connect(windFilter);
    windFilter.connect(windGain);
    windGain.connect(ambientGain);

    noiseSource.start(now);
    windLfo.start(now);
}

function updateMasterGain(fadeSeconds) {
    if (!audioCtx || !masterGain) return;
    const now = audioCtx.currentTime;
    const target = soundEnabled ? (soundVolume * 0.92) : 0.0001;
    masterGain.gain.cancelScheduledValues(now);
    masterGain.gain.setTargetAtTime(target, now, fadeSeconds || 0.4);
}

function setSoundscapeMode(isConstellation) {
    if (!audioCtx || !ambientStarted || !droneFilter || !windFilter || !ambientGain) return;
    const now = audioCtx.currentTime;
    // Slightly wider, airier, more spacious atmosphere in the Memory Constellation
    droneFilter.frequency.setTargetAtTime(isConstellation ? 310 : 215, now, 1.1);
    windFilter.frequency.setTargetAtTime(isConstellation ? 640 : 440, now, 1.2);
    ambientGain.gain.setTargetAtTime(isConstellation ? 0.95 : 0.80, now, 0.9);
}

// Layer B — Delicate string-like pluck (with cooldown & subtle variation)
function playStringPluck(isConstellation) {
    if (!soundEnabled || !audioCtx || !compressor) return;
    const nowMs = performance.now();
    if (nowMs - lastPluckTime < 140) return;
    lastPluckTime = nowMs;

    const now = audioCtx.currentTime;
    const palette = isConstellation ? CONSTELLATION_NOTES : PLUCK_NOTES;
    const baseFreq = palette[Math.floor(Math.random() * palette.length)];
    const freq = baseFreq * (0.992 + Math.random() * 0.016); // Organic micro-variation

    const osc = audioCtx.createOscillator();
    const filter = audioCtx.createBiquadFilter();
    const gain = audioCtx.createGain();

    osc.type = isConstellation ? "sine" : "triangle";
    osc.frequency.setValueAtTime(freq, now);

    filter.type = "lowpass";
    filter.frequency.setValueAtTime(isConstellation ? 1350 : 1050, now);
    filter.frequency.exponentialRampToValueAtTime(240, now + 1.0);

    gain.gain.setValueAtTime(0.0001, now);
    gain.gain.linearRampToValueAtTime(isConstellation ? 0.17 : 0.15, now + 0.018);
    gain.gain.exponentialRampToValueAtTime(0.0001, now + 1.15);

    osc.connect(filter);
    filter.connect(gain);
    gain.connect(compressor);
    osc.start(now);
    osc.stop(now + 1.2);
}

// Layer B — Warm resonant tone for "Add to Thread"
function playThreadResonance() {
    if (!soundEnabled || !audioCtx || !compressor) return;
    const now = audioCtx.currentTime;

    [220, 329.63].forEach((freq, idx) => {
        const osc = audioCtx.createOscillator();
        const gain = audioCtx.createGain();
        osc.type = "sine";
        osc.frequency.setValueAtTime(freq, now + idx * 0.06);

        gain.gain.setValueAtTime(0.0001, now + idx * 0.06);
        gain.gain.linearRampToValueAtTime(0.115, now + idx * 0.06 + 0.08);
        gain.gain.exponentialRampToValueAtTime(0.0001, now + idx * 0.06 + 1.7);

        osc.connect(gain);
        gain.connect(compressor);
        osc.start(now + idx * 0.06);
        osc.stop(now + idx * 0.06 + 1.75);
    });
}

// Layer B — Soft connecting tone for "Explore Connected Words"
function playExploreTone() {
    if (!soundEnabled || !audioCtx || !compressor) return;
    const now = audioCtx.currentTime;

    const osc = audioCtx.createOscillator();
    const gain = audioCtx.createGain();
    osc.type = "sine";
    osc.frequency.setValueAtTime(293.66, now);
    osc.frequency.exponentialRampToValueAtTime(392.0, now + 0.65);

    gain.gain.setValueAtTime(0.0001, now);
    gain.gain.linearRampToValueAtTime(0.105, now + 0.1);
    gain.gain.exponentialRampToValueAtTime(0.0001, now + 1.4);

    osc.connect(gain);
    gain.connect(compressor);
    osc.start(now);
    osc.stop(now + 1.45);
}

// Layer C — Occasional quiet shimmer when a new word appears
function playAppearShimmer() {
    if (!soundEnabled || isPaused || constellationOpen || !audioCtx || !compressor) return;
    const nowMs = performance.now();
    if (nowMs - lastShimmerTime < 3400) return; // Keep silence spacious
    lastShimmerTime = nowMs;

    const now = audioCtx.currentTime;
    const osc = audioCtx.createOscillator();
    const gain = audioCtx.createGain();
    osc.type = "sine";
    osc.frequency.setValueAtTime(523.25 + (Math.random() - 0.5) * 40, now);

    gain.gain.setValueAtTime(0.0001, now);
    gain.gain.linearRampToValueAtTime(0.036, now + 0.18);
    gain.gain.exponentialRampToValueAtTime(0.0001, now + 1.45);

    osc.connect(gain);
    gain.connect(compressor);
    osc.start(now);
    osc.stop(now + 1.5);
}

// Layer C — Soft fading echo when a floating word dissolves
function playDissolveEcho() {
    if (!soundEnabled || isPaused || constellationOpen || !audioCtx || !compressor) return;
    const nowMs = performance.now();
    if (nowMs - lastEchoTime < 2200) return;
    lastEchoTime = nowMs;

    const now = audioCtx.currentTime;
    const osc = audioCtx.createOscillator();
    const gain = audioCtx.createGain();
    osc.type = "sine";
    osc.frequency.setValueAtTime(246.94, now);
    osc.frequency.exponentialRampToValueAtTime(164.81, now + 1.2);

    gain.gain.setValueAtTime(0.0001, now);
    gain.gain.linearRampToValueAtTime(0.048, now + 0.12);
    gain.gain.exponentialRampToValueAtTime(0.0001, now + 1.4);

    osc.connect(gain);
    gain.connect(compressor);
    osc.start(now);
    osc.stop(now + 1.45);
}

// Sound On/Off button
if (soundButton) {
    soundButton.addEventListener("click", () => {
        soundEnabled = !soundEnabled;
        if (soundEnabled) {
            if (ensureAudioContext()) {
                startAmbientLayer();
                setSoundscapeMode(constellationOpen);
                updateMasterGain(0.5);
                playThreadResonance();
            }
        } else {
            updateMasterGain(0.35);
            if (audioCtx && audioCtx.state === "running") {
                setTimeout(() => {
                    if (!soundEnabled && audioCtx) audioCtx.suspend();
                }, 420);
            }
        }
        soundButton.setAttribute("aria-pressed", String(soundEnabled));
        soundButton.textContent = soundEnabled ? "Sound: On" : "Sound: Off";
        try {
            sessionStorage.setItem("chail_sound_enabled", String(soundEnabled));
        } catch (_) {}
    });
}

// Volume slider
if (soundVolumeInput) {
    soundVolumeInput.addEventListener("input", () => {
        soundVolume = Math.max(0, Math.min(1, parseFloat(soundVolumeInput.value) / 100));
        updateMasterGain(0.08);
        try {
            sessionStorage.setItem("chail_sound_volume", String(soundVolume));
        } catch (_) {}
    });
}

// Suspend/fade gently when tab becomes inactive
document.addEventListener("visibilitychange", () => {
    if (!audioCtx) return;
    if (document.hidden) {
        if (audioCtx.state === "running") audioCtx.suspend();
    } else if (soundEnabled && audioCtx.state === "suspended") {
        audioCtx.resume();
    }
});

// ==========================================================================
// 3. HELPERS & OVERLAY LIFECYCLE
// ==========================================================================
function shuffleArray(array) {
    const copy = [...array];
    for (let i = copy.length - 1; i > 0; i--) {
        const randomIndex = Math.floor(Math.random() * (i + 1));
        const temp = copy[i];
        copy[i] = copy[randomIndex];
        copy[randomIndex] = temp;
    }
    return copy;
}

function clearOverlayTimer() {
    if (overlayTimer !== null) {
        clearTimeout(overlayTimer);
        overlayTimer = null;
    }
}

function clearRevealTimers() {
    revealTimers.forEach(id => clearTimeout(id));
    revealTimers = [];
}

function hideFragmentStage() {
    clearOverlayTimer();
    if (!fragmentStage) return;
    fragmentStage.classList.remove("is-visible");
    activeContext.textContent = "";
    fragmentsContainer.innerHTML = "";
}

if (closeStageButton) {
    closeStageButton.addEventListener("click", hideFragmentStage);
}

document.addEventListener("keydown", event => {
    if (event.key === "Escape") {
        if (chailAboutPanel && chailAboutPanel.classList.contains("is-open")) {
            closeAboutPanel(true);
            return;
        }
        if (fragmentStage && fragmentStage.classList.contains("is-visible")) {
            hideFragmentStage();
            return;
        }
        if (constellationOpen) {
            closeConstellation();
        }
    }
});

// ==========================================================================
// 4. SAVED MEMORIES, LABELS & FRAGMENT ARTICLES
// ==========================================================================
function getDisplayLabel(fragment, preferredPhrase) {
    if (preferredPhrase && preferredPhrase.trim().length >= 3) {
        return preferredPhrase.trim();
    }
    if (fragment.motifs && fragment.motifs.length > 0) {
        const key = fragment.motifs[0];
        return motifLabels[key] || key;
    }
    return voiceLabels[fragment.voice] || "Memory";
}

function updateThreadButtonLabel() {
    if (!myThreadButton) return;
    const count = savedMemories.length;
    myThreadButton.textContent = count > 0 ? "Follow a Thread (" + count + ")" : "Follow a Thread";
}

function isFragmentSaved(fragmentId) {
    return savedMemories.some(m => m.fragment.id === fragmentId);
}

function createOrganicPosition(existingNodes) {
    for (let attempt = 0; attempt < 40; attempt++) {
        const xNorm = 0.14 + Math.random() * 0.72;
        const yNorm = 0.20 + Math.random() * 0.60;
        const tooClose = existingNodes.some(n =>
            Math.hypot(n.xNorm - xNorm, n.yNorm - yNorm) < 0.15
        );
        if (!tooClose) return { xNorm, yNorm };
    }
    return {
        xNorm: 0.16 + Math.random() * 0.68,
        yNorm: 0.22 + Math.random() * 0.56
    };
}

function recordConstellationConnection(idA, idB, isActive) {
    if (!idA || !idB || idA === idB) return;
    const existing = constellationConnections.find(
        c => (c.fromId === idA && c.toId === idB) || (c.fromId === idB && c.toId === idA)
    );
    if (existing) {
        if (isActive) existing.activeGlow = 1;
        return;
    }
    constellationConnections.push({
        fromId: idA,
        toId: idB,
        activeGlow: isActive ? 1 : 0
    });
}

function addMemory(fragment, preferredPhrase) {
    if (isFragmentSaved(fragment.id)) return false;

    const allCurrent = [...savedMemories, ...discoveredNodes];
    const pos = createOrganicPosition(allCurrent);
    const label = getDisplayLabel(fragment, preferredPhrase);

    const newNode = {
        fragment,
        label,
        xNorm: pos.xNorm,
        yNorm: pos.yNorm,
        phase: Math.random() * Math.PI * 2,
        waveAmp: 8 + Math.random() * 10,
        isSaved: true
    };

    const discIdx = discoveredNodes.findIndex(d => d.fragment.id === fragment.id);
    if (discIdx !== -1) {
        newNode.xNorm = discoveredNodes[discIdx].xNorm;
        newNode.yNorm = discoveredNodes[discIdx].yNorm;
        discoveredNodes.splice(discIdx, 1);
    }

    savedMemories.forEach(existing => {
        if (areRelated(existing.fragment, fragment)) {
            recordConstellationConnection(existing.fragment.id, fragment.id, false);
        }
    });

    savedMemories.push(newNode);
    updateThreadButtonLabel();
    playThreadResonance();

    if (constellationOpen) {
        renderConstellationNodes();
    }
    return true;
}

function removeMemory(fragmentId) {
    savedMemories = savedMemories.filter(m => m.fragment.id !== fragmentId);
    constellationConnections = constellationConnections.filter(
        c => c.fromId !== fragmentId && c.toId !== fragmentId
    );
    if (selectedConstellationId === fragmentId) selectedConstellationId = null;
    updateThreadButtonLabel();
    if (constellationOpen) renderConstellationNodes();
}

function createFragmentArticle(fragment) {
    const article = document.createElement("article");
    article.className = "fragment voice-" + fragment.voice;

    const textEl = document.createElement("p");
    textEl.className = "fragment-text";
    textEl.textContent = fragment.text;

    const metaEl = document.createElement("p");
    metaEl.className = "fragment-meta";
    const motifText = fragment.motifs.map(m => motifLabels[m] || m).join(" · ");
    metaEl.textContent = (voiceLabels[fragment.voice] || fragment.voice) + " — " + motifText;

    article.appendChild(textEl);
    article.appendChild(metaEl);
    return article;
}

// ==========================================================================
// 5. MEMORY CONSTELLATION
// ==========================================================================
function getAllConstellationNodes() {
    return [...savedMemories, ...discoveredNodes];
}

function renderConstellationNodes() {
    if (!constellationNodesEl) return;
    constellationNodesEl.innerHTML = "";

    const allNodes = getAllConstellationNodes();

    if (constellationHint) {
        constellationHint.textContent = allNodes.length === 0
            ? "Your constellation is empty. Return to Drift, click floating words, and select \"Add to Thread\" to gather memories here."
            : "";
    }

    allNodes.forEach(node => {
        const btn = document.createElement("button");
        btn.type = "button";
        btn.className = "constellation-node";
        if (node.isSaved) btn.classList.add("is-saved");
        else btn.classList.add("is-discovered");
        if (node.fragment.id === selectedConstellationId) btn.classList.add("is-selected");

        btn.textContent = node.label;
        btn.dataset.fragmentId = node.fragment.id;
        btn.setAttribute("aria-label", (node.isSaved ? "Saved memory: " : "Discovered connection: ") + node.label);

        btn.style.left = (node.xNorm * viewportWidth) + "px";
        btn.style.top = (node.yNorm * viewportHeight) + "px";

        btn.addEventListener("click", event => {
            event.stopPropagation();
            selectConstellationNode(node);
        });
        btn.addEventListener("keydown", event => {
            if (event.key === "Enter" || event.key === " ") {
                event.preventDefault();
                selectConstellationNode(node);
            }
        });

        node.el = btn;
        constellationNodesEl.appendChild(btn);
    });
}

function exploreConnectedWords(sourceNode) {
    const sourceFrag = sourceNode.fragment;
    const existingIds = new Set(getAllConstellationNodes().map(n => n.fragment.id));

    const relatedCandidates = allFragments.filter(f =>
        f.id !== sourceFrag.id && !existingIds.has(f.id) && areRelated(f, sourceFrag)
    );

    const picks = shuffleArray(relatedCandidates).slice(0, 3);
    const currentPool = getAllConstellationNodes();

    picks.forEach(frag => {
        const shared = getSharedMotifs(sourceFrag, frag);
        const label = shared.length > 0 ? (motifLabels[shared[0]] || shared[0]) : getDisplayLabel(frag, null);
        const pos = createOrganicPosition(currentPool);
        const discNode = {
            fragment: frag,
            label,
            xNorm: pos.xNorm,
            yNorm: pos.yNorm,
            phase: Math.random() * Math.PI * 2,
            waveAmp: 7 + Math.random() * 9,
            isSaved: false
        };
        discoveredNodes.push(discNode);
        currentPool.push(discNode);
        recordConstellationConnection(sourceFrag.id, frag.id, true);
    });

    getAllConstellationNodes().forEach(n => {
        if (n.fragment.id !== sourceFrag.id && areRelated(n.fragment, sourceFrag)) {
            recordConstellationConnection(sourceFrag.id, n.fragment.id, true);
        }
    });

    playExploreTone();
    renderConstellationNodes();
}

function selectConstellationNode(node) {
    const previousId = selectedConstellationId;
    selectedConstellationId = node.fragment.id;

    if (previousId && previousId !== node.fragment.id) {
        recordConstellationConnection(previousId, node.fragment.id, true);
    }
    constellationConnections.forEach(c => {
        if (c.fromId === node.fragment.id || c.toId === node.fragment.id) c.activeGlow = 0.9;
    });

    playStringPluck(true);
    renderConstellationNodes();
    showConstellationFragment(node);
}

function showConstellationFragment(node) {
    clearOverlayTimer();
    recordFragmentDiscovery(node.fragment);

    fragmentsContainer.innerHTML = "";
    activeContext.textContent = node.isSaved
        ? "Saved Memory — " + node.label
        : "Discovered Connection — " + node.label;

    fragmentsContainer.appendChild(createFragmentArticle(node.fragment));

    const actionRow = document.createElement("div");
    actionRow.className = "thread-save-row";

    const exploreBtn = document.createElement("button");
    exploreBtn.type = "button";
    exploreBtn.className = "btn-explore-connected";
    exploreBtn.textContent = "Explore Connected Words";
    exploreBtn.addEventListener("click", () => exploreConnectedWords(node));
    actionRow.appendChild(exploreBtn);

    if (node.isSaved) {
        const removeBtn = document.createElement("button");
        removeBtn.type = "button";
        removeBtn.className = "btn-remove-saved";
        removeBtn.textContent = "Remove";
        removeBtn.addEventListener("click", () => {
            removeMemory(node.fragment.id);
            hideFragmentStage();
        });
        actionRow.appendChild(removeBtn);
    } else {
        const addBtn = document.createElement("button");
        addBtn.type = "button";
        addBtn.className = "btn-add-thread";
        addBtn.textContent = "Add to Thread";
        addBtn.addEventListener("click", () => {
            addMemory(node.fragment, node.label);
            node.isSaved = true;
            addBtn.textContent = "Saved in Constellation";
            addBtn.disabled = true;
            activeContext.textContent = "Saved Memory — " + node.label;
        });
        actionRow.appendChild(addBtn);
    }

    fragmentsContainer.appendChild(actionRow);
    fragmentStage.classList.add("is-visible");
}

function drawConstellationLoop(now) {
    if (!constellationOpen) return;
    constellationRafId = requestAnimationFrame(drawConstellationLoop);

    const allNodes = getAllConstellationNodes();
    const posMap = new Map();

    allNodes.forEach(node => {
        let x = node.xNorm * viewportWidth;
        let y = node.yNorm * viewportHeight;
        if (!prefersReducedMotion) {
            x += Math.sin(now * 0.00055 + node.phase) * node.waveAmp;
            y += Math.cos(now * 0.00048 + node.phase * 1.2) * (node.waveAmp * 0.75);
        }
        posMap.set(node.fragment.id, { x, y, phase: node.phase });
        if (node.el) {
            node.el.style.left = x.toFixed(1) + "px";
            node.el.style.top = y.toFixed(1) + "px";
        }
    });

    if (!cCtx) return;
    cCtx.clearRect(0, 0, viewportWidth, viewportHeight);

    constellationConnections.forEach(conn => {
        const a = posMap.get(conn.fromId);
        const b = posMap.get(conn.toId);
        if (!a || !b) return;

        const isActive = (conn.fromId === selectedConstellationId || conn.toId === selectedConstellationId);
        conn.activeGlow += ((isActive ? 0.92 : 0) - conn.activeGlow) * 0.04;
        const pulse = isActive && !prefersReducedMotion ? (Math.sin(now * 0.004) * 0.1 + 0.1) : 0;
        const alpha = 0.20 + conn.activeGlow * 0.45 + pulse;
        const midX = (a.x + b.x) * 0.5;
        const midY = (a.y + b.y) * 0.5;
        const dx = b.x - a.x;
        const dy = b.y - a.y;
        const dist = Math.hypot(dx, dy) || 1;
        const wave = Math.sin((a.phase + b.phase) * 0.5 + now * 0.0006) * 26;

        cCtx.save();
        if (conn.activeGlow > 0.1) {
            cCtx.shadowColor = "rgba(184, 74, 82, 0.72)";
            cCtx.shadowBlur = 12 * conn.activeGlow;
        }
        cCtx.beginPath();
        cCtx.moveTo(a.x, a.y);
        cCtx.quadraticCurveTo(midX - (dy / dist) * wave, midY + (dx / dist) * wave, b.x, b.y);
        cCtx.strokeStyle = isActive
            ? `rgba(184, 74, 82, ${alpha})`
            : `rgba(217, 167, 170, ${Math.min(alpha, 0.30)})`;
        cCtx.lineWidth = 0.8 + conn.activeGlow * 0.85;
        cCtx.stroke();
        cCtx.restore();
    });
}

function openConstellation() {
    if (!constellationLayer) return;
    hideFragmentStage();
    constellationOpen = true;
    document.body.classList.add("constellation-active");
    constellationLayer.classList.add("is-open");
    constellationLayer.setAttribute("aria-hidden", "false");
    setSoundscapeMode(true);

    renderConstellationNodes();
    if (!constellationRafId) {
        constellationRafId = requestAnimationFrame(drawConstellationLoop);
    }
}

function closeConstellation() {
    if (!constellationLayer) return;
    hideFragmentStage();
    constellationOpen = false;
    document.body.classList.remove("constellation-active");
    constellationLayer.classList.remove("is-open");
    constellationLayer.setAttribute("aria-hidden", "true");
    setSoundscapeMode(false);

    if (constellationRafId) {
        cancelAnimationFrame(constellationRafId);
        constellationRafId = null;
    }
}

if (myThreadButton) myThreadButton.addEventListener("click", openConstellation);
if (exitConstellationBtn) exitConstellationBtn.addEventListener("click", closeConstellation);

// ==========================================================================
// 6. NON-LINEAR DISCOVERY & FLOATING-FIELD INTERACTION
// ==========================================================================
function hasSharedMotif(a, b) { return a.motifs.some(m => b.motifs.includes(m)); }
function getSharedMotifs(a, b) { return a.motifs.filter(m => b.motifs.includes(m)); }
function areRelated(a, b) { return a.voice === b.voice || hasSharedMotif(a, b); }

function recordFragmentDiscovery(fragment) {
    if (!visitedFragmentIds.includes(fragment.id)) visitedFragmentIds.push(fragment.id);
    recentFragmentIds = recentFragmentIds.filter(id => id !== fragment.id);
    recentFragmentIds.push(fragment.id);
    if (recentFragmentIds.length > MAX_RECENT_FRAGMENTS) recentFragmentIds.shift();

    recentVoices = recentVoices.filter(v => v !== fragment.voice);
    recentVoices.push(fragment.voice);
    if (recentVoices.length > MAX_RECENT_VOICES) recentVoices.shift();

    fragment.motifs.forEach(m => {
        resonantMotifs = resonantMotifs.filter(item => item !== m);
        resonantMotifs.push(m);
    });
    if (resonantMotifs.length > 3) resonantMotifs = resonantMotifs.slice(-3);
}

function pickContextualFragment(sourceFragment) {
    const notRecent = allFragments.filter(f => !recentFragmentIds.includes(f.id));
    const basePool = notRecent.length > 0 ? notRecent : allFragments;
    const connected = basePool.filter(f => f.id !== sourceFragment.id && hasSharedMotif(f, sourceFragment));
    const differentVoiceConnected = connected.filter(f => !recentVoices.includes(f.voice));

    let chosenPool = [];
    if (differentVoiceConnected.length > 0 && Math.random() < 0.72) chosenPool = differentVoiceConnected;
    else if (connected.length > 0 && Math.random() < 0.85) chosenPool = connected;
    else if (basePool.some(f => f.id === sourceFragment.id) && preservedNodes.length <= 1) return sourceFragment;
    else chosenPool = basePool;

    const unvisited = chosenPool.filter(f => !visitedFragmentIds.includes(f.id));
    const finalPool = unvisited.length > 0 ? unvisited : chosenPool;
    return finalPool[Math.floor(Math.random() * finalPool.length)] || sourceFragment;
}

function buildThreadLabel(previousNode, currentFragment, phrase) {
    if (!previousNode) return "Thread Begins — \"" + phrase + "\"";
    const shared = getSharedMotifs(previousNode.fragment, currentFragment);
    if (shared.length > 0) return "Following " + (motifLabels[shared[0]] || shared[0]) + " — \"" + phrase + "\"";
    if (previousNode.fragment.voice !== currentFragment.voice) return "Across Voices — \"" + phrase + "\"";
    return "Thread Continues — \"" + phrase + "\"";
}

function showTemporaryFragment(fragment, contextLabel, preferredPhrase) {
    clearOverlayTimer();
    recordFragmentDiscovery(fragment);

    fragmentsContainer.innerHTML = "";
    activeContext.textContent = contextLabel;
    fragmentsContainer.appendChild(createFragmentArticle(fragment));

    const saveRow = document.createElement("div");
    saveRow.className = "thread-save-row";

    const addBtn = document.createElement("button");
    addBtn.type = "button";
    addBtn.className = "btn-add-thread";
    if (isFragmentSaved(fragment.id)) {
        addBtn.textContent = "Saved in Constellation";
        addBtn.disabled = true;
    } else {
        addBtn.textContent = "Add to Thread";
        addBtn.addEventListener("click", () => {
            addMemory(fragment, preferredPhrase);
            addBtn.textContent = "Saved in Constellation";
            addBtn.disabled = true;
        });
    }
    saveRow.appendChild(addBtn);
    fragmentsContainer.appendChild(saveRow);

    fragmentStage.classList.add("is-visible");

    overlayTimer = setTimeout(() => {
        if (!constellationOpen) hideFragmentStage();
    }, 9000);
}

function isNodePreserved(node) {
    return node === threadHead || preservedNodes.includes(node);
}

function followWord(wordNode) {
    clearRevealTimers();
    playStringPluck(false);

    const previousHead = threadHead;
    if (threadHead && threadHead.el) {
        threadHead.el.classList.remove("is-thread-head");
        threadHead.el.classList.add("is-thread-past");
    }

    threadNextNodes.forEach(n => {
        if (n.el) n.el.classList.remove("is-thread-next");
        n.isNextCandidate = false;
    });
    threadNextNodes = [];

    threadHead = wordNode;
    wordNode.el.classList.remove("is-thread-next", "is-thread-past");
    wordNode.el.classList.add("is-thread-head");

    if (!preservedNodes.includes(wordNode)) preservedNodes.push(wordNode);

    if (previousHead && previousHead !== wordNode) {
        const alreadyExists = preservedConnections.some(
            c => (c.from === previousHead && c.to === wordNode) ||
                 (c.from === wordNode && c.to === previousHead)
        );
        if (!alreadyExists) {
            preservedConnections.push({
                from: previousHead,
                to: wordNode,
                createdAt: performance.now(),
                activeGlow: 1
            });
            if (preservedConnections.length > MAX_PRESERVED_CONNECTIONS) preservedConnections.shift();
        }
    }

    const fragment = pickContextualFragment(wordNode.fragment);
    const label = buildThreadLabel(previousHead, fragment, wordNode.phrase);
    showTemporaryFragment(fragment, label, wordNode.phrase);

    const candidates = activeWords.filter(w =>
        w !== wordNode && !w.dissolving && areRelated(w.fragment, fragment)
    );
    const pickedNext = shuffleArray(candidates).slice(0, viewportWidth <= 640 ? 4 : 6);
    pickedNext.forEach((candidate, index) => {
        const delay = prefersReducedMotion ? 0 : 180 + index * 200;
        const timerId = setTimeout(() => {
            if (candidate.dissolving || !candidate.el.isConnected || threadHead !== wordNode) return;
            candidate.isNextCandidate = true;
            candidate.el.classList.add("is-thread-next");
            threadNextNodes.push(candidate);
        }, delay);
        revealTimers.push(timerId);
    });
}

// ==========================================================================
// 7. FAST, DENSE FLOATING-WORD ENGINE & OUTER-EDGE TEXTILE
// ==========================================================================
let memoryPool = [];
let activeWords = [];
let edgeThreads = [];
let edgeWisps = [];
let isPaused = false;
let spawnTimer = null;
let rafId = null;
let activeParticleCount = 0;

const MAX_PARTICLES = 150;

function getMaxFloatingWords() { return viewportWidth <= 640 ? 20 : 42; }

function buildMemoryPool(fragments) {
    const pool = [];
    fragments.forEach(fragment => {
        const cleanText = fragment.text.replace(/[—;:,."?!()]/g, " ").replace(/\s+/g, " ").trim();
        const words = cleanText.split(" ");
        for (let i = 0; i < words.length - 1; i += 4) {
            const sliceLength = Math.random() > 0.5 ? 2 : 3;
            const phrase = words.slice(i, i + sliceLength).join(" ");
            if (phrase.length >= 4) pool.push({ phrase, fragment });
        }
    });
    return shuffleArray(pool);
}

function initEdgeTextile() {
    edgeThreads = [
        { x1: -60, y1: 0.14, x2: 0.24, y2: -30, cx: 0.10, cy: 0.20, phase: 0.4, speed: 0.00038, isRed: true },
        { x1: 0.78, y1: -30, x2: 1.08, y2: 0.28, cx: 0.88, cy: 0.18, phase: 1.7, speed: 0.00032, isRed: false },
        { x1: -50, y1: 0.78, x2: 0.28, y2: 1.06, cx: 0.12, cy: 0.84, phase: 2.9, speed: 0.00030, isRed: false },
        { x1: 0.72, y1: 1.06, x2: 1.08, y2: 0.72, cx: 0.90, cy: 0.88, phase: 4.1, speed: 0.00035, isRed: true },
        { x1: -40, y1: 0.06, x2: 1.04, y2: 0.09, cx: 0.50, cy: 0.02, phase: 5.2, speed: 0.00024, isRed: false }
    ];

    if (prefersReducedMotion || !memoryField || memoryPool.length === 0) return;

    const cornerZones = [
        { x: 0.03, y: 0.18 }, { x: 0.84, y: 0.14 },
        { x: 0.04, y: 0.86 }, { x: 0.82, y: 0.84 }
    ];

    cornerZones.forEach((zone, idx) => {
        const sample = memoryPool[idx % memoryPool.length];
        if (!sample) return;
        const el = document.createElement("span");
        el.className = "edge-wisp";
        el.textContent = sample.phrase;
        el.setAttribute("aria-hidden", "true");
        memoryField.appendChild(el);
        edgeWisps.push({ el, baseX: zone.x, baseY: zone.y, phase: Math.random() * Math.PI * 2, speed: 0.00032 + Math.random() * 0.00018 });
    });
}

function pickNextMemoryItem() {
    if (resonantMotifs.length > 0 && Math.random() < 0.48) {
        const resonantPool = memoryPool.filter(item => item.fragment.motifs.some(m => resonantMotifs.includes(m)));
        if (resonantPool.length > 0) return resonantPool[Math.floor(Math.random() * resonantPool.length)];
    }
    return memoryPool[Math.floor(Math.random() * memoryPool.length)];
}

function spawnParticlesAt(x, y, isPreserved) {
    if (prefersReducedMotion || !memoryField) return;
    const available = MAX_PARTICLES - activeParticleCount;
    if (available <= 0) return;

    const count = Math.min(isPreserved ? 9 : 5, available);
    for (let i = 0; i < count; i++) {
        const particle = document.createElement("span");
        particle.className = "memory-particle";
        if (isPreserved || Math.random() < 0.45) particle.classList.add("particle-red");
        particle.style.left = x + (Math.random() - 0.5) * 40 + "px";
        particle.style.top = y + (Math.random() - 0.5) * 16 + "px";
        particle.style.setProperty("--dx", (Math.random() - 0.5) * 75 + "px");
        particle.style.setProperty("--dy", (-16 - Math.random() * 52) + "px");

        memoryField.appendChild(particle);
        activeParticleCount++;
        requestAnimationFrame(() => particle.classList.add("scatter"));
        setTimeout(() => {
            particle.remove();
            activeParticleCount = Math.max(0, activeParticleCount - 1);
        }, 1500);
    }
}

function spawnFloatingWord() {
    if (!memoryField || memoryPool.length === 0) return;
    if (activeWords.length >= getMaxFloatingWords()) return;

    const item = pickNextMemoryItem();
    const el = document.createElement("span");
    el.className = "floating-word";
    el.textContent = item.phrase;
    el.setAttribute("role", "button");
    el.setAttribute("tabindex", "0");
    el.setAttribute("aria-label", "Follow thread through: " + item.phrase);

    const toneRoll = Math.random();
    if (toneRoll > 0.78) el.classList.add("tone-red");
    else if (toneRoll > 0.52) el.classList.add("tone-rose");

    const isPreserved = Math.random() < 0.24;
    if (isPreserved) el.classList.add("preserved");
    if (visitedFragmentIds.includes(item.fragment.id)) el.classList.add("visited");

    const marginX = viewportWidth * 0.06;
    const marginY = viewportHeight * 0.10;
    const x = marginX + Math.random() * Math.max(120, viewportWidth - marginX * 2.2);
    const y = marginY + Math.random() * Math.max(120, viewportHeight - marginY * 2.0);
    const angle = Math.random() * Math.PI * 2;
    const speed = 0.38 + Math.random() * 0.40;

    const wordNode = {
        el, phrase: item.phrase, fragment: item.fragment, x, y,
        vx: Math.cos(angle) * speed, vy: Math.sin(angle) * speed,
        phase: Math.random() * Math.PI * 2,
        waveFreq: 0.00075 + Math.random() * 0.00055,
        waveAmp: 0.18 + Math.random() * 0.24,
        isPreserved, isNextCandidate: false, dissolving: false,
        independent: Math.random() < 0.16,
        bornAt: performance.now(),
        lifetime: isPreserved ? 15000 + Math.random() * 5000 : 9500 + Math.random() * 4500
    };

    const handleSelect = () => followWord(wordNode);
    el.addEventListener("click", handleSelect);
    el.addEventListener("keydown", event => {
        if (event.key === "Enter" || event.key === " ") {
            event.preventDefault();
            handleSelect();
        }
    });

    el.style.transform = `translate3d(${wordNode.x}px, ${wordNode.y}px, 0)`;
    memoryField.appendChild(el);
    activeWords.push(wordNode);

    requestAnimationFrame(() => el.classList.add("visible"));

    // Occasional very quiet shimmer for new word appearance (throttled)
    if (Math.random() < 0.16) playAppearShimmer();
}

function drawCurvedThread(a, b, alpha, isRed, lineWidth, waveAmount, glowBlur) {
    if (!ctx) return;
    const midX = (a.x + b.x) * 0.5;
    const midY = (a.y + b.y) * 0.5;
    const dx = b.x - a.x;
    const dy = b.y - a.y;
    const dist = Math.hypot(dx, dy) || 1;
    const wave = Math.sin((a.phase + b.phase) * 0.5 + performance.now() * 0.0009) * (waveAmount || 24);

    ctx.save();
    if (glowBlur > 0) {
        ctx.shadowColor = isRed ? "rgba(184, 74, 82, 0.72)" : "rgba(243, 236, 226, 0.45)";
        ctx.shadowBlur = glowBlur;
    }
    ctx.beginPath();
    ctx.moveTo(a.x, a.y);
    ctx.quadraticCurveTo(midX - (dy / dist) * wave, midY + (dx / dist) * wave, b.x, b.y);
    ctx.strokeStyle = isRed ? `rgba(184, 74, 82, ${alpha})` : `rgba(243, 236, 226, ${alpha})`;
    ctx.lineWidth = lineWidth;
    ctx.stroke();
    ctx.restore();
}

function drawEdgeThreads(now) {
    if (!ctx) return;
    edgeThreads.forEach(t => {
        const swayX = Math.sin(now * t.speed + t.phase) * 28;
        const swayY = Math.cos(now * t.speed * 0.85 + t.phase) * 20;
        const x1 = t.x1 < -1 ? t.x1 : (t.x1 > 1 ? t.x1 : t.x1 * viewportWidth);
        const y1 = t.y1 < -1 ? t.y1 : (t.y1 > 1 ? t.y1 : t.y1 * viewportHeight);
        const x2 = t.x2 < -1 ? t.x2 : (t.x2 > 1 ? t.x2 : t.x2 * viewportWidth);
        const y2 = t.y2 < -1 ? t.y2 : (t.y2 > 1 ? t.y2 : t.y2 * viewportHeight);

        ctx.beginPath();
        ctx.moveTo(x1, y1);
        ctx.quadraticCurveTo(t.cx * viewportWidth + swayX, t.cy * viewportHeight + swayY, x2, y2);
        ctx.strokeStyle = t.isRed ? "rgba(184, 74, 82, 0.14)" : "rgba(243, 236, 226, 0.08)";
        ctx.lineWidth = 0.7;
        ctx.stroke();
    });
}

function updateLivingTextile(now) {
    rafId = requestAnimationFrame(updateLivingTextile);
    if (isPaused || constellationOpen) return;

    const padX = 42;
    const padY = 52;
    const bottomSafe = viewportHeight - 82;

    if (!prefersReducedMotion) {
        edgeWisps.forEach(w => {
            const x = w.baseX * viewportWidth + Math.sin(now * w.speed + w.phase) * 32;
            const y = w.baseY * viewportHeight + Math.cos(now * w.speed * 0.8 + w.phase) * 20;
            w.el.style.transform = `translate3d(${x.toFixed(1)}px, ${y.toFixed(1)}px, 0)`;
            w.el.style.opacity = (0.08 + Math.sin(now * w.speed * 1.4 + w.phase) * 0.05).toFixed(2);
        });
    }

    for (let i = activeWords.length - 1; i >= 0; i--) {
        const w = activeWords[i];
        const protectedNode = isNodePreserved(w);

        if (!w.dissolving && !protectedNode && now - w.bornAt > w.lifetime) {
            w.dissolving = true;
            w.el.classList.remove("visible", "is-thread-next");
            w.el.classList.add("dissolving");
            spawnParticlesAt(w.x, w.y, w.isPreserved);
            playDissolveEcho();

            const nodeRef = w;
            setTimeout(() => {
                if (nodeRef.el.isConnected) nodeRef.el.remove();
                activeWords = activeWords.filter(item => item !== nodeRef);
                threadNextNodes = threadNextNodes.filter(item => item !== nodeRef);
            }, 1300);
        }

        if (!prefersReducedMotion) {
            w.vx += Math.cos(now * w.waveFreq + w.phase) * w.waveAmp * 0.038;
            w.vy += Math.sin(now * w.waveFreq * 1.15 + w.phase) * w.waveAmp * 0.038;

            if (threadHead && w.isNextCandidate) {
                const dx = threadHead.x - w.x;
                const dy = threadHead.y - w.y;
                const dist = Math.hypot(dx, dy) || 1;
                if (dist > 130) {
                    w.vx += (dx / dist) * 0.022;
                    w.vy += (dy / dist) * 0.022;
                }
            }

            w.vx *= 0.985;
            w.vy *= 0.985;
            const moveFactor = w === threadHead ? 0.16 : 1;
            w.x += w.vx * moveFactor;
            w.y += w.vy * moveFactor;

            if (w.x < padX) w.vx += 0.045;
            if (w.x > viewportWidth - padX - 110) w.vx -= 0.045;
            if (w.y < padY) w.vy += 0.045;
            if (w.y > bottomSafe) w.vy -= 0.045;

            w.el.style.transform = `translate3d(${w.x.toFixed(1)}px, ${w.y.toFixed(1)}px, 0)`;
        }
    }

    if (!ctx) return;
    ctx.clearRect(0, 0, viewportWidth, viewportHeight);
    drawEdgeThreads(now);

    const maxDist = viewportWidth <= 640 ? 175 : 250;
    const counts = new Map();

    for (let i = 0; i < activeWords.length; i++) {
        const a = activeWords[i];
        if (a.dissolving || a.independent) continue;
        for (let j = i + 1; j < activeWords.length; j++) {
            const b = activeWords[j];
            if (b.dissolving || b.independent) continue;
            if ((counts.get(a) || 0) >= 2 || (counts.get(b) || 0) >= 2) continue;

            const dist = Math.hypot(b.x - a.x, b.y - a.y);
            if (dist < maxDist) {
                const related = areRelated(a.fragment, b.fragment);
                if (!related && dist > maxDist * 0.55) continue;
                const proximity = 1 - dist / maxDist;
                const useRed = a.fragment.motifs.includes("red-marks") || b.fragment.motifs.includes("red-marks");
                drawCurvedThread(a, b, related ? proximity * 0.22 : proximity * 0.10, useRed, related ? 0.78 : 0.52, 22, 0);
                counts.set(a, (counts.get(a) || 0) + 1);
                counts.set(b, (counts.get(b) || 0) + 1);
            }
        }
    }

    preservedConnections.forEach((conn, index) => {
        if (!conn.from.el.isConnected || !conn.to.el.isConnected) return;
        const isLatestActive = (conn.to === threadHead || conn.from === threadHead);
        conn.activeGlow += ((isLatestActive ? 0.85 : 0) - conn.activeGlow) * 0.015;
        const ageFactor = 0.45 + (index / Math.max(1, preservedConnections.length)) * 0.55;
        const pulse = isLatestActive ? (Math.sin(now * 0.004) * 0.08 + 0.08) : 0;
        drawCurvedThread(
            conn.from,
            conn.to,
            0.24 * ageFactor + conn.activeGlow * 0.42 + pulse,
            true,
            0.85 + conn.activeGlow * 0.75,
            28,
            conn.activeGlow > 0.12 ? 12 * conn.activeGlow : 0
        );
    });

    if (threadHead && threadHead.el.isConnected) {
        threadNextNodes.forEach(nextNode => {
            if (!nextNode.el.isConnected || nextNode.dissolving) return;
            drawCurvedThread(threadHead, nextNode, 0.34, false, 0.88, 26, 4);
        });
    }
}

function startMemoryField() {
    if (spawnTimer !== null) return;
    initEdgeTextile();

    const initialCount = Math.min(20, getMaxFloatingWords());
    for (let i = 0; i < initialCount; i++) spawnFloatingWord();
    if (!rafId) rafId = requestAnimationFrame(updateLivingTextile);
    if (prefersReducedMotion) return;

    spawnTimer = setInterval(() => {
        if (!isPaused && !constellationOpen) spawnFloatingWord();
    }, 260);
}

if (pauseButton) {
    pauseButton.addEventListener("click", () => {
        isPaused = !isPaused;
        pauseButton.setAttribute("aria-pressed", String(isPaused));
        pauseButton.textContent = isPaused ? "Resume Drift" : "Pause Drift";
    });
}

// ==========================================================================
// 8. LOAD FRAGMENTS FROM fragments.json
// ==========================================================================
function loadFragments() {
    fetch("fragments.json")
        .then(response => {
            if (!response.ok) throw new Error("Could not load fragments.json (Status: " + response.status + ")");
            return response.json();
        })
        .then(data => {
            allFragments = data.fragments || [];
            if (allFragments.length === 0) throw new Error("No fragments found inside fragments.json.");
            memoryPool = buildMemoryPool(allFragments);
            startMemoryField();
        })
        .catch(error => {
            console.error("CHAIL loading error:", error);
            activeContext.textContent = "Unable to Load Fragments";
            fragmentsContainer.innerHTML =
                '<p class="placeholder">CHAIL could not load <strong>fragments.json</strong>. Make sure you are opening this page using VS Code Live Server or GitHub Pages (browsers block <code>fetch()</code> from plain <code>file://</code> paths).</p>';
            fragmentStage.classList.add("is-visible");
        });
}

loadFragments();