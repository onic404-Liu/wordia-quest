// Web Speech API (en-US / zh-TW pronunciation) + 16-bit cozy RPG Web Audio SFX & BGM

let audioCtx = null;
let sfxMuted = false;
let cachedVoices = [];
let cachedEnVoice = null;
let cachedZhVoice = null;
let voicesListenerBound = false;
let audioUnlocked = false;
let speechUnlocked = false;

export function setSfxMuted(muted) {
  sfxMuted = Boolean(muted);
}

export function scoreVoice(voice, langPrefix) {
  if (!voice?.lang) return -Infinity;
  const lang = voice.lang.toLowerCase();
  const name = voice.name || '';
  const prefix = langPrefix.toLowerCase();
  if (!lang.startsWith(prefix)) return -Infinity;

  let score = 0;
  if (prefix === 'en') {
    if (lang === 'en-us') score += 30;
    else if (lang.startsWith('en-us')) score += 20;
    else if (lang.startsWith('en-gb') || lang.startsWith('en-au') || lang.startsWith('en-ca')) score += 10;

    if (/natural|online/i.test(name)) score += 60;
    if (/google us english|aria|jenny|ana|guy|samantha|ava|allison|alex/i.test(name)) score += 40;
    if (/zira|david|mark|hazel|george|susan/i.test(name)) score -= 50;
  } else if (prefix === 'zh') {
    if (lang === 'zh-tw') score += 50;
    else if (lang.startsWith('zh-tw')) score += 40;
    else if (lang.startsWith('zh-cn')) score -= 25;

    if (/natural|online/i.test(name)) score += 60;
    if (/hsiaochen|hsiaoyu|yunjhe|google 國語|mei-jia/i.test(name)) score += 40;
  }

  return score;
}

export function pickBestVoice(voices, langPrefix) {
  if (!Array.isArray(voices) || voices.length === 0) return null;
  let best = null;
  let bestScore = -Infinity;
  for (const voice of voices) {
    const s = scoreVoice(voice, langPrefix);
    if (s > bestScore) {
      bestScore = s;
      best = voice;
    }
  }
  return bestScore > -Infinity ? best : null;
}

function refreshVoices() {
  if (typeof window === 'undefined' || !('speechSynthesis' in window)) return [];
  try {
    const list = window.speechSynthesis.getVoices() || [];
    if (list.length > 0) {
      cachedVoices = list;
      cachedEnVoice = pickBestVoice(list, 'en');
      cachedZhVoice = pickBestVoice(list, 'zh');
    }
    return cachedVoices;
  } catch {
    return [];
  }
}

export function getVoiceDiagnostics() {
  ensureVoicesReady();
  return {
    totalVoices: cachedVoices.length,
    enVoiceName: cachedEnVoice?.name || null,
    enVoiceLang: cachedEnVoice?.lang || null,
    zhVoiceName: cachedZhVoice?.name || null,
    zhVoiceLang: cachedZhVoice?.lang || null,
  };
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
        const silentUtter = new SpeechSynthesisUtterance('');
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

export function stopSpeech() {
  if (typeof window === 'undefined' || !('speechSynthesis' in window)) return;
  try {
    window.speechSynthesis.cancel();
  } catch {
    // Gracefully ignore speech errors
  }
}

export function speakEnglish(text, { slow = false } = {}) {
  if (typeof window === 'undefined' || !('speechSynthesis' in window) || !text) return;
  try {
    ensureVoicesReady();
    window.speechSynthesis.cancel();
    const utter = new SpeechSynthesisUtterance(text);
    if (cachedEnVoice) utter.voice = cachedEnVoice;
    utter.lang = 'en-US';
    utter.rate = slow ? 0.68 : 0.94;
    utter.pitch = 1.0;
    window.speechSynthesis.speak(utter);
  } catch {
    // Gracefully ignore speech errors in headless browsers
  }
}

export function speakChinese(text, { slow = false } = {}) {
  if (typeof window === 'undefined' || !('speechSynthesis' in window) || !text) return;
  try {
    ensureVoicesReady();
    window.speechSynthesis.cancel();
    const utter = new SpeechSynthesisUtterance(text);
    if (cachedZhVoice) utter.voice = cachedZhVoice;
    utter.lang = 'zh-TW';
    utter.rate = slow ? 0.84 : 1.0;
    utter.pitch = 1.0;
    window.speechSynthesis.speak(utter);
  } catch {
    // Gracefully ignore speech errors in headless browsers
  }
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

const CHAPTER_BGM = {
  orchard: {
    tempoMs: 420,
    notes: [523, 659, 784, 659, 880, 784, 659, 587, 523, 587, 659, 784, 659, 587, 523, 392],
  },
  forest: {
    tempoMs: 460,
    notes: [440, 523, 659, 523, 587, 659, 784, 659, 440, 523, 587, 659, 523, 440, 392, 440],
  },
  academy: {
    tempoMs: 390,
    notes: [587, 740, 880, 740, 988, 880, 740, 659, 587, 659, 740, 880, 740, 659, 587, 440],
  },
  town: {
    tempoMs: 400,
    notes: [523, 659, 784, 880, 784, 659, 587, 523, 659, 784, 880, 1046, 880, 784, 659, 587],
  },
  castle: {
    tempoMs: 450,
    notes: [392, 494, 587, 659, 740, 659, 587, 494, 392, 440, 494, 587, 659, 587, 494, 392],
  },
};

class CozyBgmPlayer {
  constructor() {
    this.timer = null;
    this.playing = false;
    this.pausedByVisibility = false;
    this.step = 0;
    this.chapterId = 'orchard';
    this.tempoMs = CHAPTER_BGM.orchard.tempoMs;
    this.notes = CHAPTER_BGM.orchard.notes;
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
      const freq = this.notes[this.step % this.notes.length];
      const bass = this.step % 4 === 0 ? freq / 2 : null;
      const now = ctx.currentTime;
      const osc = ctx.createOscillator();
      const gain = ctx.createGain();
      osc.type = 'triangle';
      osc.frequency.setValueAtTime(freq, now);
      gain.gain.setValueAtTime(0.0001, now);
      gain.gain.linearRampToValueAtTime(0.025, now + 0.03);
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
        bGain.gain.linearRampToValueAtTime(0.022, now + 0.04);
        bGain.gain.exponentialRampToValueAtTime(0.0001, now + 0.55);
        bOsc.connect(bGain);
        bGain.connect(ctx.destination);
        bOsc.start(now);
        bOsc.stop(now + 0.58);
      }
      this.step += 1;
    }, this.tempoMs);
  }

  setChapter(chapterId) {
    const next = CHAPTER_BGM[chapterId] || CHAPTER_BGM.orchard;
    if (this.chapterId === chapterId && this.notes === next.notes) return;
    this.chapterId = chapterId;
    this.notes = next.notes;
    this.tempoMs = next.tempoMs;
    this.step = 0;
    if (this.playing && !this.pausedByVisibility) {
      this._clearTimer();
      this._startInterval();
    }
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
