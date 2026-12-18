/**
 * Procedural Web Audio Footsteps & Student Voice System (Zero external audio asset dependencies)
 */

let _audioCtx = null;
let _noiseBuffer = null;
let _unlocked = false;
let _stepParity = 0;

function ensureAudioContext() {
  if (typeof window === 'undefined') return null;
  if (!_audioCtx) {
    const AC = window.AudioContext || window.webkitAudioContext;
    if (!AC) return null;
    try {
      _audioCtx = new AC();
      const sampleRate = _audioCtx.sampleRate;
      const len = Math.floor(sampleRate * 0.14);
      _noiseBuffer = _audioCtx.createBuffer(1, len, sampleRate);
      const data = _noiseBuffer.getChannelData(0);
      for (let i = 0; i < len; i++) {
        data[i] = (Math.random() * 2 - 1) * Math.exp(-i / (sampleRate * 0.028));
      }
    } catch {
      return null;
    }
  }
  if (_audioCtx && _audioCtx.state === 'suspended') {
    _audioCtx.resume().catch(() => {});
  }
  return _audioCtx;
}

if (typeof window !== 'undefined') {
  const unlock = () => {
    if (_unlocked) return;
    _unlocked = true;
    ensureAudioContext();
  };
  window.addEventListener('pointerdown', unlock, { passive: true });
  window.addEventListener('keydown', unlock, { passive: true });
}

/**
 * Play realistic synthesized leather shoe footstep on hostel stone/tile floors or concrete stairs
 */
export function playFootstepSound({ isRunning = false, isStair = false, isWashroom = false } = {}) {
  const ctx = ensureAudioContext();
  if (!ctx || ctx.state !== 'running' || !_noiseBuffer) return;

  const now = ctx.currentTime;
  _stepParity = 1 - _stepParity;
  const jitter = (_stepParity === 0 ? 1.04 : 0.96) * (0.96 + Math.random() * 0.08);
  const gainScale = isRunning ? 0.22 : 0.13;

  // 1. Shoe heel low impact thump
  const osc = ctx.createOscillator();
  const oscGain = ctx.createGain();
  osc.type = 'triangle';
  const startFreq = (isStair ? 155 : 128) * jitter;
  osc.frequency.setValueAtTime(startFreq, now);
  osc.frequency.exponentialRampToValueAtTime(42, now + 0.055);
  oscGain.gain.setValueAtTime(gainScale * 0.9, now);
  oscGain.gain.exponentialRampToValueAtTime(0.001, now + 0.068);
  osc.connect(oscGain);
  oscGain.connect(ctx.destination);
  osc.start(now);
  osc.stop(now + 0.075);

  // 2. Tile / concrete surface grit transient
  const noise = ctx.createBufferSource();
  noise.buffer = _noiseBuffer;
  const filter = ctx.createBiquadFilter();
  filter.type = 'bandpass';
  filter.frequency.setValueAtTime((isWashroom ? 1480 : isStair ? 1150 : 980) * jitter, now);
  filter.Q.setValueAtTime(isWashroom ? 2.6 : 1.9, now);

  const nGain = ctx.createGain();
  nGain.gain.setValueAtTime(gainScale * (isWashroom ? 0.85 : 0.65), now);
  nGain.gain.exponentialRampToValueAtTime(0.001, now + 0.065);

  noise.connect(filter);
  filter.connect(nGain);
  nGain.connect(ctx.destination);
  noise.start(now);
}

/**
 * Play crisp dual-heel landing tap after jumping
 */
export function playLandSound() {
  const ctx = ensureAudioContext();
  if (!ctx || ctx.state !== 'running' || !_noiseBuffer) return;

  const now = ctx.currentTime;
  const osc = ctx.createOscillator();
  const gain = ctx.createGain();
  osc.type = 'sine';
  osc.frequency.setValueAtTime(110, now);
  osc.frequency.exponentialRampToValueAtTime(36, now + 0.09);
  gain.gain.setValueAtTime(0.24, now);
  gain.gain.exponentialRampToValueAtTime(0.001, now + 0.11);
  osc.connect(gain);
  gain.connect(ctx.destination);
  osc.start(now);
  osc.stop(now + 0.12);
}

/**
 * Speak short student NPC line using Web Speech API (with gentle fallback voice chime)
 */
let _lastSpeechMs = 0;
export function speakStudentLine(text, npcIndex = 0) {
  const nowMs = Date.now();
  if (nowMs - _lastSpeechMs < 1400) return;
  _lastSpeechMs = nowMs;

  if (typeof window !== 'undefined' && 'speechSynthesis' in window) {
    try {
      window.speechSynthesis.cancel();
      const utter = new SpeechSynthesisUtterance(text);
      utter.rate = 1.04;
      utter.pitch = 0.88 + (npcIndex % 5) * 0.07;
      utter.volume = 0.78;
      window.speechSynthesis.speak(utter);
      return;
    } catch {
      // Fall through to subtle chime
    }
  }

  const ctx = ensureAudioContext();
  if (!ctx || ctx.state !== 'running') return;
  const now = ctx.currentTime;
  const osc = ctx.createOscillator();
  const g = ctx.createGain();
  osc.type = 'sine';
  osc.frequency.setValueAtTime(340 + (npcIndex % 5) * 35, now);
  osc.frequency.exponentialRampToValueAtTime(440 + (npcIndex % 5) * 35, now + 0.09);
  g.gain.setValueAtTime(0.06, now);
  g.gain.exponentialRampToValueAtTime(0.001, now + 0.12);
  osc.connect(g);
  g.connect(ctx.destination);
  osc.start(now);
  osc.stop(now + 0.13);
}

/**
 * Play crisp dual-tone elevator arrival chime / button press click
 */
export function playElevatorBell(type = 'arrive') {
  const ctx = ensureAudioContext();
  if (!ctx || ctx.state !== 'running') return;
  const now = ctx.currentTime;

  if (type === 'press') {
    const osc = ctx.createOscillator();
    const g = ctx.createGain();
    osc.type = 'sine';
    osc.frequency.setValueAtTime(780, now);
    g.gain.setValueAtTime(0.06, now);
    g.gain.exponentialRampToValueAtTime(0.001, now + 0.06);
    osc.connect(g);
    g.connect(ctx.destination);
    osc.start(now);
    osc.stop(now + 0.07);
    return;
  }

  // Pleasant two-note elevator arrival ding (B5 -> E6)
  [[987.77, 0], [1318.51, 0.13]].forEach(([freq, offset]) => {
    const osc = ctx.createOscillator();
    const g = ctx.createGain();
    osc.type = 'sine';
    osc.frequency.setValueAtTime(freq, now + offset);
    g.gain.setValueAtTime(0.09, now + offset);
    g.gain.exponentialRampToValueAtTime(0.001, now + offset + 0.42);
    osc.connect(g);
    g.connect(ctx.destination);
    osc.start(now + offset);
    osc.stop(now + offset + 0.45);
  });
}

/**
 * Play crisp vending machine motor drop + dispense chime
 */
export function playVendingDispenseSound() {
  const ctx = ensureAudioContext();
  if (!ctx || ctx.state !== 'running') return;
  const now = ctx.currentTime;

  // Gentle motor spin hum
  const motor = ctx.createOscillator();
  const mGain = ctx.createGain();
  motor.type = 'triangle';
  motor.frequency.setValueAtTime(140, now);
  motor.frequency.linearRampToValueAtTime(185, now + 0.25);
  mGain.gain.setValueAtTime(0.04, now);
  mGain.gain.exponentialRampToValueAtTime(0.001, now + 0.30);
  motor.connect(mGain);
  mGain.connect(ctx.destination);
  motor.start(now);
  motor.stop(now + 0.32);

  // Drop thud + confirmation chime
  [[880, 0.32], [1174.66, 0.44]].forEach(([freq, offset]) => {
    const osc = ctx.createOscillator();
    const g = ctx.createGain();
    osc.type = 'sine';
    osc.frequency.setValueAtTime(freq, now + offset);
    g.gain.setValueAtTime(0.08, now + offset);
    g.gain.exponentialRampToValueAtTime(0.001, now + offset + 0.28);
    osc.connect(g);
    g.connect(ctx.destination);
    osc.start(now + offset);
    osc.stop(now + offset + 0.30);
  });
}
