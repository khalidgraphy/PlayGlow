// Speak & Check: the child taps 🎤, says a word, and the app tells them if it
// heard the right word. Used by My Body (activity 28) and Say It! (activity 29).
//   • Listening uses the browser's own speech recognition (free, no server of
//     ours). Chrome sends the audio to Google, Safari to Apple. Meeranlogy
//     keeps no voice. A grown-up turns the mic on once per device behind a
//     small sum (parent gate); the switch is the same one Teacher Sana uses.
//   • "Right" means the recognizer wrote the word we asked for (or a word that
//     sounds the same, like "nose" / "knows"). It is a word check, not an
//     accent score. "Almost" means it was close.
// Copy rule: no em or en dashes.

import { Audio } from '../audio.js';
import { canListen, micOn, setMic } from './math_teacher.js';
import { toDevanagari } from '../urduVoice.js';

export { canListen, micOn };

const SR = typeof window !== 'undefined' ? (window.SpeechRecognition || window.webkitSpeechRecognition) : null;
const LANGS = { en: ['en-IN', 'en-US'], ur: ['ur-PK', 'ur-IN', 'hi-IN'], ar: ['ar-AE', 'ar-SA'] };
const LANG_LABEL = { en: 'English', ur: 'اردو', ar: 'عربي' };

function esc(str) {
  return String(str).replace(/[&<>"']/g, c => ({ '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;', "'": '&#39;' }[c]));
}

// ---------- Text normalising ----------
// Urdu and Arabic share letters with different code points; fold them together
// so ی/ي, ک/ك, ہ/ه and the alef forms all match.
const FOLD = {
  'أ': 'ا', 'إ': 'ا', 'آ': 'ا', 'ٱ': 'ا', 'ة': 'ه', 'ى': 'ي', 'ؤ': 'و', 'ئ': 'ي',
  'ی': 'ي', 'ے': 'ي', 'ې': 'ي', 'ک': 'ك', 'ہ': 'ه', 'ھ': 'ه', 'ۃ': 'ه', 'ں': 'ن', 'ۓ': 'ي',
};
export function norm(text, lang) {
  let t = String(text || '').toLowerCase();
  if (lang === 'en') return t.replace(/[^a-z0-9' ]+/g, ' ').replace(/'/g, '').replace(/\s+/g, ' ').trim();
  t = t.replace(/[ً-ٰٟۖ-ۭـ]/g, '');      // harakat, tatweel
  t = t.replace(/[़ँ]/g, m => (m === 'ँ' ? 'ं' : '')); // Devanagari nukta, chandrabindu
  t = t.split('').map(c => FOLD[c] || c).join('');
  t = t.replace(/[.,!?؟،۔:;"'()\-]+/g, ' ').replace(/\s+/g, ' ').trim();
  if (lang === 'ar') t = t.split(' ').map(w => (w.length > 3 && w.indexOf('ال') === 0 ? w.slice(2) : w)).join(' ');
  return t;
}

function lev(a, b) {
  if (a === b) return 0;
  const m = a.length, n = b.length;
  if (!m) return n; if (!n) return m;
  let prev = [];
  for (let j = 0; j <= n; j++) prev[j] = j;
  for (let i = 1; i <= m; i++) {
    const cur = [i];
    for (let j = 1; j <= n; j++) cur[j] = Math.min(prev[j] + 1, cur[j - 1] + 1, prev[j - 1] + (a[i - 1] === b[j - 1] ? 0 : 1));
    prev = cur;
  }
  return prev[n];
}
const sim = (a, b) => (a && b ? 1 - lev(a, b) / Math.max(a.length, b.length) : 0);

// target: { lang, text, accept?: [] }. Returns { result: 'right'|'close'|'wrong', heard }.
export function judge(alternatives, target) {
  const lang = target.lang;
  const forms = [target.text].concat(target.accept || []);
  if (lang === 'ur') forms.slice().forEach(f => forms.push(toDevanagari(f)));   // a Hindi recognizer writes Devanagari
  const goals = forms.map(f => norm(f, lang)).filter(Boolean);
  const alts = (alternatives || []).filter(Boolean);
  let best = 0;
  for (const raw of alts) {
    const h = norm(raw, lang);
    if (!h) continue;
    const padded = ` ${h} `;
    for (const g of goals) {
      if (h === g || padded.indexOf(` ${g} `) >= 0) return { result: 'right', heard: raw };
      best = Math.max(best, sim(h, g));
      h.split(' ').forEach(w => { best = Math.max(best, sim(w, g)); });
    }
  }
  return { result: best >= 0.6 ? 'close' : 'wrong', heard: alts[0] || '' };
}

// ---------- Listening ----------
function listenOnce(lang, o) {
  let rec = null, finished = false, heard = null, err = '';
  let langs = (LANGS[lang] || LANGS.en).slice();
  const done = () => {
    if (finished) return;
    finished = true;
    if (heard && heard.length) o.onHeard(heard); else o.onFail(err || 'no-speech');
    o.onDone();
  };
  function start() {
    try {
      rec = new SR();
      rec.lang = langs[0];
      rec.interimResults = true;
      rec.maxAlternatives = 5;
      rec.continuous = false;
    } catch (e) { err = 'start'; done(); return; }
    rec.onresult = e => {
      let interim = '';
      for (let i = e.resultIndex; i < e.results.length; i++) {
        const r = e.results[i];
        if (r.isFinal) { heard = []; for (let j = 0; j < r.length; j++) if (r[j] && r[j].transcript) heard.push(r[j].transcript); }
        else if (r[0]) interim += r[0].transcript;
      }
      if (interim && o.onInterim) o.onInterim(interim);
    };
    rec.onerror = e => { err = (e && e.error) || 'error'; };
    rec.onend = () => {
      if (!heard && err === 'language-not-supported' && langs.length > 1) { langs = langs.slice(1); err = ''; start(); return; }
      done();
    };
    try { rec.start(); } catch (e) { err = 'start'; done(); }
  }
  start();
  return { stop() { try { if (rec) rec.stop(); } catch (e) {} } };
}

function failLine(code) {
  if (code === 'not-allowed' || code === 'service-not-allowed') return 'I can\'t hear you yet. A grown-up can allow the microphone in the phone settings.';
  if (code === 'network') return 'I need the internet to listen. Please check the connection.';
  if (code === 'audio-capture') return 'I can\'t find a microphone on this device.';
  if (code === 'language-not-supported') return 'This phone can\'t listen in this language yet. Try English.';
  return 'I didn\'t hear anything. Tap the microphone and say it loudly!';
}

const PRAISE = ['Well done!', 'Super!', 'Perfect!', 'Great speaking!', 'Brilliant!', 'You said it!', 'Shabash!'];
const CLOSE = ['Almost! Listen once more and say it again.', 'So close! Try one more time.', 'Nearly there! Say it slowly.'];
const TRY = ['Good try! Listen and say it again.', 'Let\'s listen together and try again.', 'Nice try! Say it one more time.'];
const pick = a => a[Math.floor(Math.random() * a.length)];

// ---------- Parent gate (once per device) ----------
export function parentGate(host, then) {
  const a = 3 + Math.floor(Math.random() * 6), b = 4 + Math.floor(Math.random() * 6);
  const g = document.createElement('div');
  g.className = 'mt-gate';
  g.innerHTML = `<div class="mt-gate-card">
    <div class="mt-gate-t">👪 For grown-ups</div>
    <p>Meeranlogy can listen when your child taps 🎤 and tell them if they said the word right.</p>
    <p>Your phone's own speech service (Google or Apple) turns the voice into words. Meeranlogy does not record or keep any voice.</p>
    <p class="sc-gate-q">To turn it on, answer: <b>${a} + ${b} = ?</b></p>
    <input class="sc-gate-in" inputmode="numeric" pattern="[0-9]*" maxlength="3" aria-label="Answer">
    <div class="sc-gate-err" hidden>Not quite. Please ask a grown-up.</div>
    <div class="mt-gate-b">
      <button class="ww-ctrl ab-next sc-gate-yes">🎤 Turn on</button>
      <button class="ww-ctrl sc-gate-no">Not now</button>
    </div>
  </div>`;
  (host || document.body).appendChild(g);
  const inp = g.querySelector('.sc-gate-in');
  const ok = () => {
    if (parseInt(inp.value, 10) === a + b) { setMic(true); g.remove(); then(); }
    else { g.querySelector('.sc-gate-err').hidden = false; inp.value = ''; }
  };
  g.querySelector('.sc-gate-yes').onclick = ok;
  inp.onkeydown = e => { if (e.key === 'Enter') ok(); };
  g.querySelector('.sc-gate-no').onclick = () => g.remove();
}

// ---------- The 🎤 box ----------
// mountSayBox(el, { host, onResult(res, target) }) -> { set(target), stop() }
// target: { lang, text, accept?, speak?: text for the voice, label? }
export function mountSayBox(el, opts) {
  const o = opts || {};
  let target = null, rec = null;
  el.innerHTML = `<div class="sc-box">
    <div class="sc-row">
      <button class="sc-hear ab-listen" type="button">🔊 Listen</button>
      <button class="sc-mic" type="button" aria-label="Tap and say it">🎤<span>Tap and say</span></button>
    </div>
    <div class="sc-heard" hidden></div>
    <div class="sc-msg" hidden></div>
  </div>`;
  const mic = el.querySelector('.sc-mic');
  const heard = el.querySelector('.sc-heard');
  const msg = el.querySelector('.sc-msg');
  const alive = () => document.body.contains(el);
  const hear = () => { if (target) Audio.speak(target.speak || target.text, target.lang); };
  el.querySelector('.sc-hear').onclick = hear;

  if (!SR) {
    mic.disabled = true;
    mic.classList.add('off');
    msg.hidden = false;
    msg.className = 'sc-msg info';
    msg.textContent = 'This device can\'t listen here. You can still tap 🔊 Listen and say it out loud. On Android, the Chrome browser can listen.';
  }

  mic.onclick = () => {
    if (!SR || !target) return;
    if (rec) { rec.stop(); return; }
    if (!micOn()) { parentGate(o.host, () => mic.click()); return; }
    Audio.stop();
    const t = target;
    mic.classList.add('on');
    heard.hidden = false;
    heard.textContent = '👂 Listening...';
    msg.hidden = true;
    rec = listenOnce(t.lang, {
      onInterim: x => { if (alive()) heard.textContent = `🧒 ${x}`; },
      onHeard: alts => {
        if (!alive() || t !== target) return;
        const res = judge(alts, t);
        heard.innerHTML = `🧒 I heard: <b>${esc(res.heard)}</b>`;
        msg.hidden = false;
        let line;
        if (res.result === 'right') { line = pick(PRAISE); msg.className = 'sc-msg good'; msg.innerHTML = `✅ ${esc(line)} <b>${esc(t.label || t.text)}</b>`; Audio.correct(); }
        else if (res.result === 'close') { line = pick(CLOSE); msg.className = 'sc-msg close'; msg.textContent = `🟡 ${line}`; }
        else { line = pick(TRY); msg.className = 'sc-msg bad'; msg.textContent = `💪 ${line}`; }
        // Give iPhone a moment to switch from listening back to speaking.
        setTimeout(() => {
          if (!alive() || t !== target) return;
          if (res.result === 'right') Audio.speak(line, 'en');
          else { Audio.speak(line, 'en'); setTimeout(() => { if (alive() && t === target) hear(); }, 2300); }
        }, 350);
        if (o.onResult) o.onResult(res, t);
      },
      onFail: code => {
        if (!alive()) return;
        heard.hidden = true;
        msg.hidden = false;
        msg.className = 'sc-msg info';
        msg.textContent = failLine(code);
      },
      onDone: () => { rec = null; mic.classList.remove('on'); },
    });
  };

  return {
    set(t) {
      if (rec) rec.stop();
      target = t;
      heard.hidden = true;
      if (SR) msg.hidden = true;
      mic.setAttribute('aria-label', `Tap and say ${t.label || t.text}`);
    },
    stop() { if (rec) rec.stop(); },
    hear,
  };
}

export const SAY_LANG_LABEL = LANG_LABEL;
