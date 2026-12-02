// Web Speech API (en-US / zh-TW pronunciation with priority queue & BGM ducking) + 16-bit Web Audio SFX & BGM

let audioCtx = null;
let sfxMuted = false;
let cachedVoices = [];
let cachedEnVoice = null;
let cachedZhVoice = null;
let voicesListenerBound = false;
let audioUnlocked = false;
let speechUnlocked = false;

// Retain active utterance globally so Safari/Chromium GC never collects long speech mid-utterance
let activeUtterance = null;
let activePriority = 'normal'; // 'high' | 'normal' | 'low'
let isSpeechActive = false;
let speechDuckTimer = null;
let pendingSpeakTimer = null;

export function setSfxMuted(muted) {
  sfxMuted = Boolean(muted);
}

function isCantoneseVoice(v) {
  const lang = String(v?.lang || '').toLowerCase();
  const name = String(v?.name || '').toLowerCase();
  return lang.includes('hk') || lang.includes('mo') || lang.startsWith('yue') || name.includes('cantonese') || name.includes('sin-ji');
}

function refreshVoices() {
  if (typeof window === 'undefined' || !('speechSynthesis' in window)) return [];
  try {
    const list = window.speechSynthesis.getVoices() || [];
    if (list.length > 0) {
      cachedVoices = list;
      cachedEnVoice =
        list.find((v) => v.lang === 'en-US' && /natural|google|microsoft|aria|jenny|zira|samantha/i.test(v.name)) ||
        list.find((v) => v.lang?.startsWith('en-US')) ||
        list.find((v) => v.lang?.startsWith('en')) ||
        null;
      // Explicitly prefer Taiwan Mandarin and exclude Cantonese (zh-HK / yue)
      const mandarinList = list.filter((v) => !isCantoneseVoice(v));
      cachedZhVoice =
        mandarinList.find((v) => v.lang === 'zh-TW' && /natural|google|microsoft|hsiao|yun|mei-jia/i.test(v.name)) ||
        mandarinList.find((v) => v.lang?.startsWith('zh-TW') || v.lang?.toLowerCase().includes('hant-tw')) ||
        mandarinList.find((v) => v.lang?.startsWith('zh') || v.lang?.startsWith('cmn')) ||
        null;
    }
    return cachedVoices;
  } catch {
    return [];
  }
}

function ensureVoicesReady() {
  if (typeof window === 'undefined' || !('speechSynthesis' in window)) return;
  if (!voicesListenerBound) {
    voicesListenerBound = true;
    try {
      if (typeof window.speechSynthesis.addEventListener === 'function') {
        window.speechSynthesis.addEventListener('voiceschanged', refreshVoices);
      } else {
        window.speechSynthesis.onvoiceschanged = refreshVoices;
      }
    } catch {
      // Ignore listener errors in restricted environments
    }
  }
  if (cachedVoices.length === 0) {
    refreshVoices();
  }
}

ensureVoicesReady();

function getCtx() {
  if (typeof window === 'undefined') return null;
  if (!audioCtx) {
    const AC = window.AudioContext || window.webkitAudioContext;
    if (!AC) return null;
    audioCtx = new AC();
  }
  if (audioCtx.state === 'suspended' || audioCtx.state === 'interrupted') {
    audioCtx.resume().catch(() => {});
  }
  return audioCtx;
}

export function unlockAudio() {
  const ctx = getCtx();
  if (ctx && !audioUnlocked) {
    try {
      const buffer = ctx.createBuffer(1, 1, 22050);
      const source = ctx.createBufferSource();
      source.buffer = buffer;
      source.connect(ctx.destination);
      source.start(0);
      audioUnlocked = true;
    } catch {
      // Ignore Web Audio unlock failure
    }
  }

  ensureVoicesReady();
  if (typeof window !== 'undefined' && 'speechSynthesis' in window && !speechUnlocked) {
    try {
      if (!window.speechSynthesis.speaking && !window.speechSynthesis.pending) {
        // Single space instead of empty string ensures iOS Safari registers speech activation
        const silentUtter = new SpeechSynthesisUtterance(' ');
        silentUtter.volume = 0;
        silentUtter.lang = 'en-US';
        window.speechSynthesis.speak(silentUtter);
      }
      speechUnlocked = true;
    } catch {
      // Ignore SpeechSynthesis unlock failure
    }
  }
}

function markSpeechStart(estimatedMs = 3500) {
  isSpeechActive = true;
  if (speechDuckTimer) clearTimeout(speechDuckTimer);
  speechDuckTimer = setTimeout(() => {
    isSpeechActive = false;
  }, estimatedMs);
}

function markSpeechEnd() {
  isSpeechActive = false;
  activePriority = 'normal';
  if (speechDuckTimer) {
    clearTimeout(speechDuckTimer);
    speechDuckTimer = null;
  }
}

export function stopSpeech() {
  if (pendingSpeakTimer) {
    clearTimeout(pendingSpeakTimer);
    pendingSpeakTimer = null;
  }
  markSpeechEnd();
  activeUtterance = null;
  if (typeof window === 'undefined' || !('speechSynthesis' in window)) return;
  try {
    window.speechSynthesis.cancel();
  } catch {
    // Gracefully ignore speech errors
  }
}

function dispatchUtterance(text, { lang, voice, rate, pitch = 1.05, priority = 'normal' }) {
  if (typeof window === 'undefined' || !('speechSynthesis' in window) || !text) return;
  try {
    ensureVoicesReady();
    const synth = window.speechSynthesis;

    const buildAndSpeak = () => {
      const utter = new SpeechSynthesisUtterance(text);
      if (voice) utter.voice = voice;
      utter.lang = lang;
      utter.rate = rate;
      utter.pitch = pitch;
      const estMs = Math.min(9000, Math.max(1600, text.length * 240));
      utter.onstart = () => markSpeechStart(estMs);
      utter.onend = () => {
        if (activeUtterance === utter) activeUtterance = null;
        markSpeechEnd();
      };
      utter.onerror = () => {
        if (activeUtterance === utter) activeUtterance = null;
        markSpeechEnd();
      };
      activeUtterance = utter;
      activePriority = priority;
      markSpeechStart(estMs);
      synth.speak(utter);
    };

    if (pendingSpeakTimer) {
      clearTimeout(pendingSpeakTimer);
      pendingSpeakTimer = null;
    }

    // Low-priority announcements (e.g., achievement unlocked) NEVER cancel an active English word!
    if (priority === 'low' && (synth.speaking || synth.pending) && activePriority === 'high') {
      buildAndSpeak(); // Appends naturally to browser speech queue after the English word finishes
      return;
    }

    if (synth.speaking || synth.pending) {
      synth.cancel();
      // Small 35ms delay avoids Chromium's synchronous cancel()+speak() race where the new utterance gets dropped
      pendingSpeakTimer = setTimeout(() => {
        pendingSpeakTimer = null;
        buildAndSpeak();
      }, 35);
    } else {
      buildAndSpeak();
    }
  } catch {
    // Gracefully ignore speech errors in headless browsers
  }
}

export function speakEnglish(text, { slow = false, priority = 'high' } = {}) {
  dispatchUtterance(text, {
    lang: 'en-US',
    voice: cachedEnVoice,
    rate: slow ? 0.62 : 0.92,
    pitch: 1.05,
    priority,
  });
}

export function speakChinese(text, { slow = false, priority = 'normal' } = {}) {
  dispatchUtterance(text, {
    lang: 'zh-TW',
    voice: cachedZhVoice,
    rate: slow ? 0.82 : 1.02,
    pitch: 1.05,
    priority,
  });
}

function playTone(freq, duration, { type = 'triangle', gain = 0.08, delay = 0, slideTo = null } = {}) {
  if (sfxMuted) return;
  const ctx = getCtx();
  if (!ctx) return;
  const now = ctx.currentTime + delay;
  const osc = ctx.createOscillator();
  const amp = ctx.createGain();
  osc.type = type;
  osc.frequency.setValueAtTime(freq, now);
  if (slideTo) {
    osc.frequency.exponentialRampToValueAtTime(Math.max(40, slideTo), now + duration);
  }
  amp.gain.setValueAtTime(0.0001, now);
  amp.gain.linearRampToValueAtTime(gain, now + 0.012);
  amp.gain.exponentialRampToValueAtTime(0.0001, now + duration);
  osc.connect(amp);
  amp.connect(ctx.destination);
  osc.start(now);
  osc.stop(now + duration + 0.02);
}

export function playSfx(kind) {
  if (sfxMuted) return;
  switch (kind) {
    case 'tap':
      playTone(620, 0.06, { type: 'triangle', gain: 0.05, slideTo: 780 });
      break;
    case 'step':
      playTone(170, 0.04, { type: 'sine', gain: 0.03, slideTo: 120 });
      break;
    case 'hit':
      playTone(320, 0.08, { type: 'square', gain: 0.06, slideTo: 520 });
      playTone(660, 0.12, { type: 'triangle', gain: 0.08, delay: 0.05 });
      break;
    case 'shield':
      playTone(440, 0.09, { type: 'sine', gain: 0.07, slideTo: 660 });
      playTone(880, 0.16, { type: 'triangle', gain: 0.07, delay: 0.07 });
      break;
    case 'crit':
      playTone(523, 0.09, { type: 'triangle', gain: 0.09 });
      playTone(659, 0.09, { type: 'triangle', gain: 0.09, delay: 0.07 });
      playTone(784, 0.14, { type: 'square', gain: 0.07, delay: 0.14 });
      playTone(1046, 0.22, { type: 'triangle', gain: 0.1, delay: 0.21 });
      break;
    case 'wrong':
      playTone(280, 0.14, { type: 'triangle', gain: 0.07, slideTo: 180 });
      playTone(190, 0.18, { type: 'sine', gain: 0.06, delay: 0.1 });
      break;
    case 'heal':
    case 'rest':
      playTone(523, 0.11, { type: 'sine', gain: 0.08 });
      playTone(659, 0.11, { type: 'sine', gain: 0.08, delay: 0.09 });
      playTone(784, 0.18, { type: 'triangle', gain: 0.08, delay: 0.18 });
      break;
    case 'coin':
    case 'chest':
      playTone(988, 0.07, { type: 'square', gain: 0.05 });
      playTone(1319, 0.18, { type: 'triangle', gain: 0.08, delay: 0.07 });
      break;
    case 'pet':
      playTone(660, 0.08, { type: 'sine', gain: 0.07, slideTo: 880 });
      playTone(990, 0.12, { type: 'triangle', gain: 0.07, delay: 0.08 });
      break;
    case 'evolve':
    case 'victory':
      [523, 659, 784, 1046, 1319].forEach((n, idx) => {
        playTone(n, idx === 4 ? 0.32 : 0.11, { type: 'triangle', gain: 0.08, delay: idx * 0.09 });
      });
      break;
    case 'ultimate':
      [440, 554, 659, 880, 1108, 1319].forEach((n, idx) => {
        playTone(n, 0.14, { type: 'square', gain: 0.05, delay: idx * 0.055 });
      });
      break;
    default:
      playTone(520, 0.06, { type: 'triangle', gain: 0.05 });
  }
}

class CozyBgmPlayer {
  constructor() {
    this.timer = null;
    this.playing = false;
    this.pausedByVisibility = false;
    this.step = 0;
    this.notes = [523, 659, 784, 659, 880, 784, 659, 587, 523, 587, 659, 784, 659, 587, 523, 392];
    this.visibilityBound = false;
    this.onVisibilityChange = () => {
      if (typeof document === 'undefined') return;
      if (document.hidden) {
        if (this.playing && !this.pausedByVisibility) {
          this.pausedByVisibility = true;
          this._clearTimer();
        }
      } else if (this.playing && this.pausedByVisibility) {
        this.pausedByVisibility = false;
        getCtx();
        this._startInterval();
      }
    };
  }

  _clearTimer() {
    if (this.timer) {
      clearInterval(this.timer);
      this.timer = null;
    }
  }

  _startInterval() {
    if (this.timer) return;
    this.timer = setInterval(() => {
      if (!this.playing || this.pausedByVisibility) return;
      const ctx = getCtx();
      if (!ctx || ctx.state !== 'running') return;
      // Audio Ducking: automatically lower BGM volume to 22% while TTS speech is active!
      const duckFactor = isSpeechActive ? 0.22 : 1;
      const freq = this.notes[this.step % this.notes.length];
      const bass = this.step % 4 === 0 ? freq / 2 : null;
      const now = ctx.currentTime;
      const osc = ctx.createOscillator();
      const gain = ctx.createGain();
      osc.type = 'triangle';
      osc.frequency.setValueAtTime(freq, now);
      gain.gain.setValueAtTime(0.0001, now);
      gain.gain.linearRampToValueAtTime(0.024 * duckFactor, now + 0.03);
      gain.gain.exponentialRampToValueAtTime(0.0001, now + 0.34);
      osc.connect(gain);
      gain.connect(ctx.destination);
      osc.start(now);
      osc.stop(now + 0.36);

      if (bass) {
        const bOsc = ctx.createOscillator();
        const bGain = ctx.createGain();
        bOsc.type = 'sine';
        bOsc.frequency.setValueAtTime(bass, now);
        bGain.gain.setValueAtTime(0.0001, now);
        bGain.gain.linearRampToValueAtTime(0.02 * duckFactor, now + 0.04);
        bGain.gain.exponentialRampToValueAtTime(0.0001, now + 0.55);
        bOsc.connect(bGain);
        bGain.connect(ctx.destination);
        bOsc.start(now);
        bOsc.stop(now + 0.58);
      }
      this.step += 1;
    }, 420);
  }

  start() {
    if (this.playing) return;
    const ctx = getCtx();
    if (!ctx) return;
    this.playing = true;
    this.pausedByVisibility = typeof document !== 'undefined' && document.hidden;
    this.step = 0;

    if (typeof document !== 'undefined' && !this.visibilityBound) {
      document.addEventListener('visibilitychange', this.onVisibilityChange);
      this.visibilityBound = true;
    }

    if (!this.pausedByVisibility) {
      this._startInterval();
    }
  }

  stop() {
    this.playing = false;
    this.pausedByVisibility = false;
    this._clearTimer();
    if (typeof document !== 'undefined' && this.visibilityBound) {
      document.removeEventListener('visibilitychange', this.onVisibilityChange);
      this.visibilityBound = false;
    }
  }
}

export const bgmPlayer = new CozyBgmPlayer();
