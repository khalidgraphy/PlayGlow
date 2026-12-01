// speechSynthesis cross-browser landmines:
// - iOS Safari: needs synth.speak() called inside a user-gesture call stack
//   to unlock the engine. Audio.arm() handles this.
// - macOS Safari/Chrome: speak() can fire without a gesture, BUT
//   `cancel(); speak();` in the same tick silently drops the speak (WebKit race).
//   AND wrapping speak() in setTimeout breaks user-gesture context, which some
//   builds of macOS Chrome treat as if no gesture happened.
// - Strategy: if nothing is currently speaking, fire SYNCHRONOUSLY (preserves
//   gesture). Only use setTimeout(60) when we actually need to cancel something.
// - Don't wait on a voices-loaded promise: getVoices() returns the system's
//   sync list on macOS; iOS works with no voice (browser picks default per lang).

import { toDevanagari } from './urduVoice.js';

const LANG_CODE = { en: 'en-US', ar: 'ar-SA', ur: 'ur-PK' };
const synth = typeof window !== 'undefined' ? window.speechSynthesis : null;

function hasLangVoice(prefix) {
  const voices = synth?.getVoices?.() || [];
  return voices.some(v => String(v.lang).toLowerCase().replace('_', '-').startsWith(prefix));
}

// Urdu: real Urdu voice if the phone has one. Otherwise speak the same word
// in Devanagari with the Hindi voice (on nearly every phone; spoken Urdu and
// Hindi sound the same for everyday words). The Arabic voice is the last
// resort only, because it misreads Urdu letters and vowels.
function route(text, lang) {
  if (lang !== 'ur') return { text, code: LANG_CODE[lang] || 'en-US' };
  if (hasLangVoice('ur')) return { text, code: 'ur-PK' };
  const voices = synth?.getVoices?.() || [];
  if (hasLangVoice('hi') || !voices.length) return { text: toDevanagari(text), code: 'hi-IN' };
  return { text, code: 'ur-PK' };
}

function pickVoice(langCode) {
  const voices = synth?.getVoices?.() || [];
  if (!voices.length) return null;

  // 1. Exact match (e.g. ur-PK)
  let v = voices.find(v => v.lang === langCode);
  if (v) return v;

  // 2. Same primary language (e.g. ur-IN if asked for ur-PK)
  const prefix = langCode.split('-')[0].toLowerCase();
  v = voices.find(v => v.lang.toLowerCase().startsWith(prefix));
  if (v) return v;

  // 3. Urdu special-case: many iPhones don't ship a Urdu voice. Fall back to
  // an Arabic voice — same right-to-left script and most consonants overlap,
  // so the kid hears something instead of silence. Pronunciation is imperfect
  // but better than no audio.
  if (prefix === 'ur') {
    v = voices.find(v => v.lang === 'ar-SA')
     || voices.find(v => v.lang.toLowerCase().startsWith('ar'));
    if (v) return v;
  }

  return null;
}

function buildUtterance(text, langCode) {
  const u = new SpeechSynthesisUtterance(text);
  u.rate = 0.85;
  u.pitch = 1.05;
  u.volume = 1;
  const v = pickVoice(langCode);
  if (v) {
    u.voice = v;
    // Use the picked voice's actual lang so iOS doesn't second-guess and refuse
    u.lang = v.lang;
  } else {
    u.lang = langCode;
  }
  return u;
}

function speakNow(text, langCode) {
  if (!synth || !text) return;

  // Currently speaking: must cancel + wait one tick (WebKit race).
  // This path is rare in practice; user usually taps with gaps.
  if (synth.speaking || synth.pending) {
    synth.cancel();
    setTimeout(() => synth.speak(buildUtterance(text, langCode)), 60);
    return;
  }

  // Common path: speak synchronously inside the user gesture's call stack.
  // This is what makes macOS Chrome / Safari actually produce sound.
  synth.speak(buildUtterance(text, langCode));
}

// One shared Web Audio context. (Was `beep._ctx`, which threw a hidden
// ReferenceError inside the try, so every beep was silent.)
let _ctx = null;
let _tracked = null;
function toneCtx() {
  if (!_ctx) _ctx = new (window.AudioContext || window.webkitAudioContext)();
  if (_ctx.state === 'suspended') _ctx.resume();
  return _ctx;
}

export const Audio = {
  // MUST be called synchronously inside a user gesture handler.
  // Unlocks iOS speech engine. Harmless on macOS (volume 0, brief silent utterance).
  arm() {
    if (!synth) return;
    try {
      const u = new SpeechSynthesisUtterance(' ');
      u.volume = 0;
      synth.cancel();
      synth.speak(u);
    } catch {}
  },

  speak(text, lang) {
    if (!synth) return;
    const r = route(text, lang);
    speakNow(r.text, r.code);
  },

  // True when this language can be spoken well: for Urdu, an Urdu voice or the
  // Hindi voice route counts.
  canSpeak(lang) {
    if (lang === 'ur') return hasLangVoice('ur') || hasLangVoice('hi');
    return this.hasVoice(lang);
  },

  // True when the device has a voice for this language (no Arabic fallback for Urdu).
  hasVoice(lang) {
    const voices = synth?.getVoices?.() || [];
    const prefix = String(LANG_CODE[lang] || lang).split('-')[0].toLowerCase();
    return voices.some(v => String(v.lang).toLowerCase().replace('_', '-').startsWith(prefix));
  },

  // Speak with progress callbacks, for read-along word highlighting.
  // opts: { alt (hand-spelled Devanagari for Urdu), rate, onStart, onBoundary(charIndex, name), onEnd }
  // Returns { spoken } = the exact text handed to the engine (charIndex refers to it), or null.
  speakTracked(text, lang, opts) {
    const o = opts || {};
    if (!synth || !text) return null;
    let r;
    const voices = synth.getVoices ? synth.getVoices() || [] : [];
    if (lang === 'ur' && o.alt && !hasLangVoice('ur') && (hasLangVoice('hi') || !voices.length)) r = { text: o.alt, code: 'hi-IN' };
    else r = route(text, lang);
    const u = buildUtterance(r.text, r.code);
    if (o.rate) u.rate = o.rate;
    u.onstart = () => { if (o.onStart) o.onStart(); };
    u.onboundary = e => { if (o.onBoundary) o.onBoundary(e.charIndex, e.name); };
    u.onend = () => { if (o.onEnd) o.onEnd(); };
    u.onerror = () => { if (o.onEnd) o.onEnd(); };
    _tracked = u;   // hold a reference: Chrome can garbage-collect it and lose onend
    if (synth.speaking || synth.pending) {
      synth.cancel();
      setTimeout(() => { if (_tracked === u) synth.speak(u); }, 60);
    } else {
      synth.speak(u);
    }
    return { spoken: r.text };
  },

  stop() {
    _tracked = null;
    try { if (synth) synth.cancel(); } catch {}
  },

  speakSequence(items, gapMs = 250) {
    if (!synth || !items?.length) return;
    if (synth.speaking || synth.pending) synth.cancel();
    let delay = 60;
    items.forEach(({ text, lang }) => {
      const r = route(text, lang);
      setTimeout(() => synth.speak(buildUtterance(r.text, r.code)), delay);
      delay += Math.max(800, text.length * 80) + gapMs;
    });
  },

  beep({ freq, duration = 0.15, type = 'sine', gain = 0.25 }) {
    try {
      const ctx = toneCtx();
      if (ctx.state === 'suspended') ctx.resume();
      const osc = ctx.createOscillator();
      const g = ctx.createGain();
      osc.connect(g); g.connect(ctx.destination);
      osc.type = type;
      osc.frequency.value = freq;
      g.gain.setValueAtTime(gain, ctx.currentTime);
      g.gain.exponentialRampToValueAtTime(0.001, ctx.currentTime + duration);
      osc.start();
      osc.stop(ctx.currentTime + duration);
    } catch {}
  },

  // A tone that glides from one pitch to another (happy rise / sad fall).
  slide({ from, to, duration = 0.4, type = 'sine', gain = 0.2, delay = 0 }) {
    try {
      const ctx = toneCtx();
      const t0 = ctx.currentTime + delay;
      const osc = ctx.createOscillator();
      const g = ctx.createGain();
      osc.connect(g); g.connect(ctx.destination);
      osc.type = type;
      osc.frequency.setValueAtTime(from, t0);
      osc.frequency.exponentialRampToValueAtTime(to, t0 + duration);
      g.gain.setValueAtTime(0.0001, t0);
      g.gain.exponentialRampToValueAtTime(gain, t0 + 0.03);
      g.gain.exponentialRampToValueAtTime(0.001, t0 + duration);
      osc.start(t0);
      osc.stop(t0 + duration + 0.02);
    } catch {}
  },

  // Real-ish dice roll: short filtered-noise "clacks" that spread out and
  // fade, like a die tumbling on a wooden table.
  diceRoll(totalMs = 900) {
    try {
      const ctx = toneCtx();
      const len = Math.floor(ctx.sampleRate * 0.03);
      const buf = ctx.createBuffer(1, len, ctx.sampleRate);
      const data = buf.getChannelData(0);
      for (let i = 0; i < len; i++) data[i] = (Math.random() * 2 - 1) * Math.pow(1 - i / len, 3);
      let t = ctx.currentTime + 0.01, gap = 0.045, vol = 0.55;
      const end = ctx.currentTime + totalMs / 1000;
      while (t < end && vol > 0.04) {
        const src = ctx.createBufferSource();
        src.buffer = buf;
        const bp = ctx.createBiquadFilter();
        bp.type = 'bandpass';
        bp.frequency.value = 1800 + Math.random() * 1600;
        bp.Q.value = 3 + Math.random() * 3;
        const g = ctx.createGain();
        g.gain.value = vol * (0.7 + Math.random() * 0.3);
        src.connect(bp); bp.connect(g); g.connect(ctx.destination);
        src.start(t);
        t += gap * (0.75 + Math.random() * 0.6);
        gap *= 1.22; vol *= 0.84;
      }
    } catch {}
  },

  correct() {
    this.beep({ freq: 660, duration: 0.12 });
    setTimeout(() => this.beep({ freq: 880, duration: 0.18 }), 110);
  },
  wrong() {
    this.beep({ freq: 240, duration: 0.25, type: 'square', gain: 0.18 });
  },
  win() {
    [523, 659, 784, 1047].forEach((f, i) =>
      setTimeout(() => this.beep({ freq: f, duration: 0.16 }), i * 130));
  }
};

// Some browsers populate voices async — touching getVoices() early helps,
// but we never block on it.
if (synth) {
  synth.getVoices();
  synth.addEventListener?.('voiceschanged', () => synth.getVoices());
}
