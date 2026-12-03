// 纯离线 Web Audio 程序化音效合成器（无任何外部音频文件）

let audioCtx = null;
let mutedFlag = false;

export function initAudio() {
  if (audioCtx || typeof window === 'undefined') return;
  const Ctor = window.AudioContext || window.webkitAudioContext;
  if (!Ctor) return;
  try {
    audioCtx = new Ctor();
  } catch {
    audioCtx = null;
  }
}

export function setMuted(flag) {
  mutedFlag = Boolean(flag);
}

export function isMuted() {
  return mutedFlag;
}

function playTone(freq, duration, type = 'sine', gainPeak = 0.08, delay = 0, slideTo = null) {
  if (mutedFlag || !audioCtx) return;
  if (audioCtx.state === 'suspended') {
    audioCtx.resume().catch(() => {});
  }
  const now = audioCtx.currentTime + delay;
  const osc = audioCtx.createOscillator();
  const gain = audioCtx.createGain();
  osc.type = type;
  osc.frequency.setValueAtTime(freq, now);
  if (slideTo) osc.frequency.exponentialRampToValueAtTime(slideTo, now + duration);

  gain.gain.setValueAtTime(0.0001, now);
  gain.gain.linearRampToValueAtTime(gainPeak, now + 0.015);
  gain.gain.exponentialRampToValueAtTime(0.0001, now + duration);

  osc.connect(gain);
  gain.connect(audioCtx.destination);
  osc.start(now);
  osc.stop(now + duration + 0.02);
}

export function playCoinChime(amount = 14) {
  const base = amount >= 30 ? 880 : 740;
  playTone(base, 0.11, 'triangle', 0.06, 0);
  playTone(base * 1.33, 0.16, 'sine', 0.055, 0.055);
}

export function playBuildThud() {
  playTone(170, 0.14, 'triangle', 0.11, 0, 72);
  playTone(440, 0.14, 'sine', 0.06, 0.05, 580);
}

export function playUpgradeFanfare() {
  playTone(523.25, 0.12, 'triangle', 0.07, 0);
  playTone(659.25, 0.12, 'triangle', 0.07, 0.07);
  playTone(783.99, 0.22, 'sine', 0.08, 0.14);
}

export function playStockCrate() {
  playTone(260, 0.08, 'square', 0.04, 0, 340);
  playTone(520, 0.1, 'triangle', 0.05, 0.06);
}

export function playFerryHorn() {
  playTone(146.8, 0.48, 'sawtooth', 0.035, 0, 138);
  playTone(220, 0.44, 'triangle', 0.03, 0.04, 208);
}

export function playAlertPing() {
  playTone(340, 0.13, 'sawtooth', 0.04, 0, 240);
}

export function playReportChime(positive = true) {
  if (positive) {
    playTone(440, 0.14, 'triangle', 0.07, 0);
    playTone(554.37, 0.14, 'triangle', 0.07, 0.08);
    playTone(659.25, 0.26, 'sine', 0.08, 0.16);
  } else {
    playTone(392, 0.16, 'triangle', 0.06, 0);
    playTone(311.13, 0.28, 'sine', 0.06, 0.12);
  }
}
