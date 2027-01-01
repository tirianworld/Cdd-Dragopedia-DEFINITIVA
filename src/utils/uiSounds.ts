/**
 * AAA Procedural Web Audio UI Sound Engine for Dracopedia.
 * Zero external audio assets, zero latency, organic micro-pitch variation,
 * and automatic browser autoplay-policy handling.
 */

const STORAGE_KEY = "dracopedia_ui_sounds_enabled";

let audioCtx: AudioContext | null = null;
let lastHoverTime = 0;
let lastStepTime = 0;
let lastClickTime = 0;

function getAudioContext(): AudioContext | null {
  if (typeof window === "undefined") return null;
  if (!audioCtx) {
    const Ctx = window.AudioContext || (window as any).webkitAudioContext;
    if (!Ctx) return null;
    try {
      audioCtx = new Ctx();
    } catch {
      return null;
    }
  }
  if (audioCtx.state === "suspended") {
    audioCtx.resume().catch(() => {});
  }
  return audioCtx;
}

export function isUiSoundsEnabled(): boolean {
  try {
    const saved = localStorage.getItem(STORAGE_KEY);
    return saved === null ? true : saved === "true";
  } catch {
    return true;
  }
}

export function setUiSoundsEnabled(enabled: boolean): void {
  try {
    localStorage.setItem(STORAGE_KEY, String(enabled));
    window.dispatchEvent(new CustomEvent("dracopedia-ui-sounds-changed", { detail: { enabled } }));
  } catch {}
}

/**
 * Unlock Web Audio cleanly on first user gesture.
 */
export function unlockUiAudio(): void {
  const ctx = getAudioContext();
  if (ctx && ctx.state === "suspended") {
    ctx.resume().catch(() => {});
  }
}

/**
 * Subtle crystalline tick on hover (soft, airy, never fatiguing).
 */
export function playUiHover(): void {
  if (!isUiSoundsEnabled()) return;
  const nowMs = performance.now();
  if (nowMs - lastHoverTime < 55) return;
  lastHoverTime = nowMs;

  const ctx = getAudioContext();
  if (!ctx || ctx.state !== "running") return;

  const now = ctx.currentTime;
  const jitter = 0.96 + Math.random() * 0.08;

  const osc = ctx.createOscillator();
  const gain = ctx.createGain();
  const filter = ctx.createBiquadFilter();

  osc.type = "sine";
  osc.frequency.setValueAtTime(760 * jitter, now);
  osc.frequency.exponentialRampToValueAtTime(1040 * jitter, now + 0.026);

  filter.type = "bandpass";
  filter.frequency.setValueAtTime(1100, now);
  filter.Q.setValueAtTime(1.4, now);

  gain.gain.setValueAtTime(0.0001, now);
  gain.gain.linearRampToValueAtTime(0.028, now + 0.005);
  gain.gain.exponentialRampToValueAtTime(0.0001, now + 0.032);

  osc.connect(filter);
  filter.connect(gain);
  gain.connect(ctx.destination);

  osc.start(now);
  osc.stop(now + 0.036);
}

/**
 * Juicy directional wheel/carousel 1-by-1 step sound (like a precision astral dial).
 * dir = 1 (next / down / right), dir = -1 (prev / up / left).
 */
export function playUiStep(dir: 1 | -1 = 1): void {
  if (!isUiSoundsEnabled()) return;
  const nowMs = performance.now();
  if (nowMs - lastStepTime < 70) return;
  lastStepTime = nowMs;

  const ctx = getAudioContext();
  if (!ctx || ctx.state !== "running") return;

  const now = ctx.currentTime;
  const jitter = 0.98 + Math.random() * 0.04;

  // 1. Tactile percussive body (triangle)
  const osc1 = ctx.createOscillator();
  const gain1 = ctx.createGain();
  osc1.type = "triangle";
  const baseStart = (dir > 0 ? 440 : 410) * jitter;
  const baseEnd = (dir > 0 ? 640 : 320) * jitter;
  osc1.frequency.setValueAtTime(baseStart, now);
  osc1.frequency.exponentialRampToValueAtTime(baseEnd, now + 0.042);

  gain1.gain.setValueAtTime(0.0001, now);
  gain1.gain.linearRampToValueAtTime(0.062, now + 0.004);
  gain1.gain.exponentialRampToValueAtTime(0.0001, now + 0.052);

  osc1.connect(gain1);
  gain1.connect(ctx.destination);
  osc1.start(now);
  osc1.stop(now + 0.056);

  // 2. Subtle ice-crystal overtone shimmer (sine)
  const osc2 = ctx.createOscillator();
  const gain2 = ctx.createGain();
  osc2.type = "sine";
  osc2.frequency.setValueAtTime((dir > 0 ? 1180 : 940) * jitter, now);
  osc2.frequency.exponentialRampToValueAtTime((dir > 0 ? 1480 : 780) * jitter, now + 0.045);

  gain2.gain.setValueAtTime(0.0001, now);
  gain2.gain.linearRampToValueAtTime(0.022, now + 0.004);
  gain2.gain.exponentialRampToValueAtTime(0.0001, now + 0.05);

  osc2.connect(gain2);
  gain2.connect(ctx.destination);
  osc2.start(now);
  osc2.stop(now + 0.055);
}

/**
 * Clean tactile confirmation click for links and buttons.
 */
export function playUiClick(): void {
  if (!isUiSoundsEnabled()) return;
  const nowMs = performance.now();
  if (nowMs - lastClickTime < 45) return;
  lastClickTime = nowMs;

  const ctx = getAudioContext();
  if (!ctx || ctx.state !== "running") return;

  const now = ctx.currentTime;

  const osc = ctx.createOscillator();
  const gain = ctx.createGain();
  osc.type = "triangle";
  osc.frequency.setValueAtTime(520, now);
  osc.frequency.exponentialRampToValueAtTime(290, now + 0.045);

  gain.gain.setValueAtTime(0.0001, now);
  gain.gain.linearRampToValueAtTime(0.055, now + 0.003);
  gain.gain.exponentialRampToValueAtTime(0.0001, now + 0.052);

  osc.connect(gain);
  gain.connect(ctx.destination);
  osc.start(now);
  osc.stop(now + 0.056);
}

/**
 * Smooth harmonic shimmer for tab switches.
 */
export function playUiTab(): void {
  if (!isUiSoundsEnabled()) return;
  const ctx = getAudioContext();
  if (!ctx || ctx.state !== "running") return;

  const now = ctx.currentTime;
  const osc = ctx.createOscillator();
  const gain = ctx.createGain();

  osc.type = "sine";
  osc.frequency.setValueAtTime(580, now);
  osc.frequency.exponentialRampToValueAtTime(870, now + 0.065);

  gain.gain.setValueAtTime(0.0001, now);
  gain.gain.linearRampToValueAtTime(0.048, now + 0.008);
  gain.gain.exponentialRampToValueAtTime(0.0001, now + 0.075);

  osc.connect(gain);
  gain.connect(ctx.destination);
  osc.start(now);
  osc.stop(now + 0.08);
}
