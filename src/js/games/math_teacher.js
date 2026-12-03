// Teacher Sana: the talking cartoon teacher for Math Steps (activity 23).
//   • face(): an original SVG teacher (hijab, round glasses). Her mouth moves
//     while `.mt-root` has the class `talking`, her eyes blink, and she looks
//     up while `.mt-root` has the class `listening`.
//   • listen(): the browser's own speech recognition (free, no server of ours).
//     Chrome sends the audio to Google, Safari to Apple. PlayGlow keeps nothing.
//   • understand(): turns what the child said into an intent. No AI, only rules,
//     so it works the same every time and never says anything unexpected.
// Copy rule: no em or en dashes.

export const TEACHER_NAME = 'Teacher Sana';
const MIC_KEY = 'playglow:teacher-mic';

export function face(cls) {
  return `<span class="mt-face${cls ? ' ' + cls : ''}" aria-hidden="true"><svg viewBox="0 0 100 100" width="100%" height="100%">
    <path d="M12 100 Q14 72 50 70 Q86 72 88 100 Z" fill="#5B3FB8"/>
    <ellipse cx="50" cy="48" rx="33" ry="37" fill="#7C5CD6"/>
    <ellipse cx="50" cy="52" rx="22" ry="25" fill="#F2C9A5"/>
    <path d="M27 47 Q28 24 50 24 Q72 24 73 47 Q64 33 50 33 Q36 33 27 47 Z" fill="#7C5CD6"/>
    <path d="M30 43 Q50 27 70 43" fill="none" stroke="#9B80E6" stroke-width="2.5" stroke-linecap="round"/>
    <path d="M37 44 Q42 41 47 44" fill="none" stroke="#5A3E2B" stroke-width="1.8" stroke-linecap="round"/>
    <path d="M53 44 Q58 41 63 44" fill="none" stroke="#5A3E2B" stroke-width="1.8" stroke-linecap="round"/>
    <g class="mt-eyes"><ellipse cx="42" cy="51" rx="2.6" ry="3.2" fill="#3B2A20"/><ellipse cx="58" cy="51" rx="2.6" ry="3.2" fill="#3B2A20"/></g>
    <g fill="none" stroke="#5A3E2B" stroke-width="1.5"><circle cx="42" cy="51" r="6.5"/><circle cx="58" cy="51" r="6.5"/><path d="M48.5 51 Q50 49.5 51.5 51"/></g>
    <circle cx="36" cy="61" r="3.6" fill="#F59BA8" opacity=".55"/><circle cx="64" cy="61" r="3.6" fill="#F59BA8" opacity=".55"/>
    <path class="mt-mouth-c" d="M44 64 Q50 69.5 56 64" fill="none" stroke="#8A2F3A" stroke-width="2.2" stroke-linecap="round"/>
    <g class="mt-mouth-o"><ellipse cx="50" cy="66" rx="5.2" ry="3.8" fill="#8A2F3A"/><ellipse cx="50" cy="68.2" rx="3" ry="1.5" fill="#E4717F"/></g>
    <circle cx="66" cy="80" r="3" fill="#FFC94D" stroke="#E0A21B" stroke-width="1"/>
  </svg></span>`;
}

// ---------- Microphone (a grown-up turns it on once per device) ----------
const SR = typeof window !== 'undefined' ? (window.SpeechRecognition || window.webkitSpeechRecognition) : null;
export const canListen = () => !!SR;
export function micOn() { try { return localStorage.getItem(MIC_KEY) === 'on'; } catch (e) { return false; } }
export function setMic(on) { try { if (on) localStorage.setItem(MIC_KEY, 'on'); else localStorage.removeItem(MIC_KEY); } catch (e) {} }

// opts: { onHeard(alternatives[]), onInterim(text), onFail(code), onDone() }
// Returns { stop() }.
export function listen(opts) {
  const o = opts || {};
  let rec = null, finished = false, heard = null, err = '', langs = ['en-IN', 'en-US'];
  const done = () => {
    if (finished) return;
    finished = true;
    if (heard && heard.length) { if (o.onHeard) o.onHeard(heard); }
    else if (o.onFail) o.onFail(err || 'no-speech');
    if (o.onDone) o.onDone();
  };
  function start() {
    try {
      rec = new SR();
      rec.lang = langs[0];
      rec.interimResults = true;
      rec.maxAlternatives = 3;
      rec.continuous = false;
    } catch (e) { err = 'start'; done(); return; }
    rec.onresult = e => {
      let interim = '';
      for (let i = e.resultIndex; i < e.results.length; i++) {
        const r = e.results[i];
        if (r.isFinal) {
          heard = [];
          for (let j = 0; j < r.length; j++) if (r[j] && r[j].transcript) heard.push(r[j].transcript);
        } else if (r[0]) interim += r[0].transcript;
      }
      if (interim && o.onInterim) o.onInterim(interim);
    };
    rec.onerror = e => { err = (e && e.error) || 'error'; };
    rec.onend = () => {
      // An unknown language code: try plain US English once.
      if (!heard && err === 'language-not-supported' && langs.length > 1) { langs = langs.slice(1); err = ''; start(); return; }
      done();
    };
    try { rec.start(); } catch (e) { err = 'start'; done(); }
  }
  start();
  return { stop() { try { if (rec) rec.stop(); } catch (e) {} } };
}

// ---------- Understanding what the child said ----------
const UNITS = ['zero', 'one', 'two', 'three', 'four', 'five', 'six', 'seven', 'eight', 'nine', 'ten', 'eleven', 'twelve',
  'thirteen', 'fourteen', 'fifteen', 'sixteen', 'seventeen', 'eighteen', 'nineteen'];
const TENS = { twenty: 20, thirty: 30, forty: 40, fourty: 40, fifty: 50, sixty: 60, seventy: 70, eighty: 80, ninety: 90 };

// "twenty one plus seven" -> "21 plus 7"
export function wordsToDigits(text) {
  const toks = String(text).toLowerCase().replace(/(\d),(\d{3})/g, '$1$2').replace(/-/g, ' - ').split(/\s+/).filter(Boolean);
  const out = [];
  for (let i = 0; i < toks.length; i++) {
    const w = toks[i];
    if (TENS[w] != null) {
      let n = TENS[w];
      let j = i + 1;
      if (toks[j] === '-') j += 1;
      const u = UNITS.indexOf(toks[j]);
      if (u > 0 && u < 10) { n += u; i = j; }
      out.push(String(n));
    } else if (UNITS.indexOf(w) >= 0) {
      const n = UNITS.indexOf(w);
      if (toks[i + 1] === 'hundred') { out.push(String(n * 100)); i += 1; } else out.push(String(n));
    } else if (w === 'hundred') out.push('100');
    else out.push(w);
  }
  // put the hyphens back between words, keep them as minus between numbers
  return out.join(' ').replace(/([a-z]) - ([a-z])/g, '$1 $2');
}

const OP_RULES = [
  [/(\d+)\s*(?:\+|plus|add)\s*(\d+)/, 'add'],
  [/\badd\s+(\d+)\s+(?:and|to|plus|with)\s+(\d+)/, 'add'],
  [/\b(?:what'?s|what is|whats|how much is)\s+(\d+)\s+and\s+(\d+)/, 'add'],
  [/(\d+)\s*(?:-|−|minus|take away|takeaway|subtract)\s*(\d+)/, 'sub'],
  [/\b(?:subtract|take away|take)\s+(\d+)\s+from\s+(\d+)/, 'sub', true],
  [/(\d+)\s*(?:x|×|\*|times|multiplied by|multiply by|into)\s*(\d+)/, 'mul'],
  [/\bmultiply\s+(\d+)\s+(?:and|by|with)\s+(\d+)/, 'mul'],
  [/(\d+)\s*(?:÷|\/|divided by|divide by|divided|over|shared by|share by)\s*(\d+)/, 'div'],
  [/\b(?:divide|share)\s+(\d+)\s+(?:by|between|among|with|into)\s+(\d+)/, 'div'],
];
export function parseMath(text) {
  const t = wordsToDigits(text);
  for (const [re, k, flip] of OP_RULES) {
    const m = t.match(re);
    if (m) {
      let a = parseInt(m[1], 10), b = parseInt(m[2], 10);
      if (flip) { const x = a; a = b; b = x; }
      if (a <= 999 && b <= 999) return { k, a, b };
    }
  }
  return null;
}

const OP_WORDS = [
  [/\b(plus|add|adding|addition|sum|together)\b/, 'add'],
  [/\b(minus|subtract|subtracting|subtraction|take away|taking away|takeaway)\b/, 'sub'],
  [/\b(times|multiply|multiplying|multiplication|table|tables)\b/, 'mul'],
  [/\b(divide|dividing|division|divided|share|sharing)\b/, 'div'],
];
function opWord(t) { for (const [re, k] of OP_WORDS) if (re.test(t)) return k; return null; }

// Returns { kind, ... }. kinds: math, meaning, concept, answer, explain, hint,
// repeat, greet, thanks, feel, who, number, next, back, pick, unknown.
export function understand(raw) {
  const said = String(raw || '').trim();
  const t = wordsToDigits(said).replace(/[.,!?؟]/g, ' ').replace(/’/g, "'").replace(/\s+/g, ' ').trim();
  if (!t) return { kind: 'unknown' };
  const m = parseMath(t);
  if (m) return { kind: 'math', k: m.k, a: m.a, b: m.b };
  const ask = /\b(what|whats|what's|what does|tell me|meaning|mean)\b/.test(t);
  if (ask && /\b(carry|carrying|carried)\b/.test(t)) return { kind: 'concept', c: 'carry' };
  if (ask && /\b(borrow|borrowing|borrowed)\b/.test(t)) return { kind: 'concept', c: 'borrow' };
  if (ask && /\b(tens|ones|ten and ones|place value)\b/.test(t)) return { kind: 'concept', c: 'tens' };
  if (ask && /\b(skip count|skip counting)\b/.test(t)) return { kind: 'concept', c: 'skip' };
  if (/\b(what|whats|what's)\b.*\b(is|are|does)?\b/.test(t) && opWord(t) && !/\banswer\b/.test(t) && t.split(' ').length <= 7) return { kind: 'meaning', k: opWord(t) };
  if (/\b(tell|give|say|show)\b.*\banswer\b|\banswer please\b|\bjust tell\b|\bwhat'?s the answer\b|\bwhat is the answer\b/.test(t)) return { kind: 'answer' };
  if (/\b(don'?t|do not|didn'?t|did not|can'?t|cannot)\s+(understand|get|know)\b|confus|\bhelp\b|\bhow (do|to|can|does|did)\b|\bexplain\b|\bshow me\b|\bteach\b|\bstuck\b|\bhard\b|\bdifficult\b|\bwhy\b/.test(t)) return { kind: 'explain' };
  if (/\b(hint|clue|tip)\b|\blittle help\b|\bsmall help\b/.test(t)) return { kind: 'hint' };
  if (/\bagain\b|\brepeat\b|\bdidn'?t hear\b|\bsay (it|that)\b|\bwhat did you say\b|\bpardon\b|\bone more time\b|\blouder\b/.test(t)) return { kind: 'repeat' };
  if (/^(hi|hello|hey|hiya|good (morning|afternoon|evening))\b|salam|salaam|alaikum|alaykum|aleikum/.test(t)) return { kind: 'greet', salam: /salam|salaam|alaikum|alaykum|aleikum/.test(t) };
  if (/\b(thank|thanks|shukriya|shukria|jazak)/.test(t)) return { kind: 'thanks' };
  if (/\b(tired|bored|sad|give up|don'?t like|hate)\b|\bcan'?t do\b|\bcannot do\b/.test(t)) return { kind: 'feel' };
  if (/\bwho are you\b|\byour name\b|\bwho is (this|that)\b/.test(t)) return { kind: 'who' };
  const nums = t.match(/\d+/g);
  if (nums && nums.length === 1 && t.split(' ').length <= 6) return { kind: 'number', n: parseInt(nums[0], 10) };
  if (/^(next|okay|ok|go on|continue|yes|yeah|yep|done|ready|got it|i understand|understood|i get it|i got it)\b/.test(t)) return { kind: 'next' };
  if (/\b(go back|back|previous|before)\b/.test(t)) return { kind: 'back' };
  const k = opWord(t);
  if (k) return { kind: 'pick', k };
  return { kind: 'unknown' };
}

// Of several things the recognizer heard, use the first one we understand.
export function bestOf(alternatives) {
  const alts = (alternatives || []).filter(Boolean);
  for (const a of alts) { const r = understand(a); if (r.kind !== 'unknown') return { text: a, intent: r }; }
  return { text: alts[0] || '', intent: { kind: 'unknown' } };
}
