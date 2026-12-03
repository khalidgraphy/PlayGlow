// Activity 23: Math Steps (Learning).
//   Four operations (add, subtract, multiply, divide), each a ladder of small
//   steps: 1 digit first, then 2 digits. Step N+1 opens when step N is done.
//   • Lesson: a teacher walks through one example, one small step at a time,
//     spoken in simple English, with pictures (apples, balloons, biscuits,
//     sweets), ten frames, columns (tens and ones) or a split.
//   • Practice: 10 questions, typed on a big number pad. 💡 "Show me how"
//     opens the same teacher walkthrough for THIS question. Two wrong tries
//     open it by itself. First try without help = a star point.
// Progress per profile in `playglow:math:<profileId>` {done: {stepId: stars}}.
// Copy rule: no em or en dashes. The minus sign is U+2212, spoken as "minus".

// Teacher Sana (math_teacher.js): talking cartoon face, 🎤 Ask the teacher
// (browser speech recognition, a grown-up turns it on once), rule-based replies.

import { Audio } from '../audio.js';
import { Storage } from '../storage.js';
import { TEACHER_NAME, face, canListen, micOn, setMic, listen, bestOf } from './math_teacher.js';

const QN = 10;
const MINUS = '−';

const rnd = (lo, hi) => lo + Math.floor(Math.random() * (hi - lo + 1));
const pickOne = arr => arr[Math.floor(Math.random() * arr.length)];
const pl = (n, w) => (n === 1 ? w : w + 's');
const seq = (from, to, by) => { const out = []; for (let i = from; i <= to; i += (by || 1)) out.push(i); return out.join(', '); };
function esc(str) {
  return String(str).replace(/[&<>"']/g, c => ({ '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;', "'": '&#39;' }[c]));
}
// Spoken form of a line: math signs become words.
function sayable(t) {
  return String(t)
    .replace(/\s*\+\s*/g, ' plus ')
    .replace(new RegExp('\\s*' + MINUS + '\\s*', 'g'), ' minus ')
    .replace(/\s*×\s*/g, ' times ')
    .replace(/\s*÷\s*/g, ' divided by ')
    .replace(/\s*=\s*/g, ' equals ')
    .replace(/<[^>]+>/g, '');
}
// Speak, and move the teacher's mouth while the voice talks.
let talkTok = 0, talkTimer = null;
function setTalking(on) { document.querySelectorAll('.mt-root').forEach(r => r.classList.toggle('talking', !!on)); }
// iPhone Safari silently drops a speak() that comes right after cancel(), so
// after a cancel we wait a moment first. quiet() only cancels real speech.
let quietAt = 0;
function speak(t, rate) {
  const wait = 160 - (Date.now() - quietAt);
  if (wait > 0) {
    const tok = ++talkTok;
    setTimeout(() => { if (tok === talkTok) speakNow(t, rate); }, wait);
    return;
  }
  speakNow(t, rate);
}
function speakNow(t, rate) {
  const text = sayable(t);
  const tok = ++talkTok;
  clearTimeout(talkTimer);
  const end = () => { if (tok === talkTok) { clearTimeout(talkTimer); setTalking(false); } };
  setTalking(true);
  const r = Audio.speakTracked(text, 'en', { rate, onStart: () => { if (tok === talkTok) setTalking(true); }, onEnd: end });
  if (!r) { setTalking(false); return; }
  // Some phones never send "end": stop the mouth after a generous guess.
  talkTimer = setTimeout(end, 1500 + text.length * (rate && rate < 0.8 ? 140 : 105));
}
function quiet() {
  talkTok += 1;
  clearTimeout(talkTimer);
  setTalking(false);
  const s = typeof window !== 'undefined' ? window.speechSynthesis : null;
  if (s && (s.speaking || s.pending)) { Audio.stop(); quietAt = Date.now(); }
}

// ---------- Steps ----------
const OPS = [
  { k: 'add', name: 'Add', sign: '+', word: 'plus', icon: '➕', cls: 'add',
    intro: 'Adding means putting things together, to find how many there are in all. The sign for adding is plus.',
    steps: [
      { id: 'add1', title: 'Add small numbers', sub: '1 digit, up to 10', ex: [3, 4],
        gen: () => { const a = rnd(1, 8); return [a, rnd(1, 10 - a)]; } },
      { id: 'add2', title: 'Make 10 to add', sub: '1 digit, up to 18', ex: [8, 5],
        gen: () => { const a = rnd(2, 9); return [a, rnd(11 - a, 9)]; } },
      { id: 'add3', title: 'Tens and ones', sub: '2 digits + 1 digit', ex: [23, 4],
        gen: () => { const o = rnd(0, 8); return [rnd(1, 8) * 10 + o, rnd(1, 9 - o)]; } },
      { id: 'add4', title: 'Add two big numbers', sub: '2 digits + 2 digits', ex: [32, 15],
        gen: () => { const ta = rnd(1, 8), oa = rnd(0, 9); return [ta * 10 + oa, rnd(1, 9 - ta) * 10 + rnd(0, 9 - oa)]; } },
      { id: 'add5', title: 'Carry the ten', sub: '2 digits, with carrying', ex: [27, 15],
        gen: () => { const ta = rnd(1, 7), oa = rnd(1, 9); return [ta * 10 + oa, rnd(1, 8 - ta) * 10 + rnd(10 - oa, 9)]; } },
    ] },
  { k: 'sub', name: 'Subtract', sign: MINUS, word: 'minus', icon: '➖', cls: 'sub',
    intro: 'Subtracting means taking away. We find how many are left. The sign for subtracting is minus.',
    steps: [
      { id: 'sub1', title: 'Take away small', sub: '1 digit, up to 10', ex: [7, 3],
        gen: () => { const a = rnd(2, 10); return [a, rnd(1, a - 1)]; } },
      { id: 'sub2', title: 'Jump back to 10', sub: 'from 11 to 18', ex: [13, 5],
        gen: () => { const a = rnd(11, 18); return [a, rnd(a - 9, 9)]; } },
      { id: 'sub3', title: 'Tens and ones', sub: '2 digits ' + MINUS + ' 1 digit', ex: [48, 5],
        gen: () => { const oa = rnd(1, 9); return [rnd(1, 9) * 10 + oa, rnd(1, oa)]; } },
      { id: 'sub4', title: 'Take away big numbers', sub: '2 digits ' + MINUS + ' 2 digits', ex: [57, 23],
        gen: () => { const ta = rnd(2, 9), oa = rnd(0, 9); return [ta * 10 + oa, rnd(1, ta - 1) * 10 + rnd(0, oa)]; } },
      { id: 'sub5', title: 'Borrow a ten', sub: '2 digits, with borrowing', ex: [52, 17],
        gen: () => { const ta = rnd(3, 9), oa = rnd(0, 8); return [ta * 10 + oa, rnd(1, ta - 2) * 10 + rnd(oa + 1, 9)]; } },
    ] },
  { k: 'mul', name: 'Multiply', sign: '×', word: 'times', icon: '✖️', cls: 'mul',
    intro: 'Multiplying is a quick way to add equal groups. The sign for multiplying is times.',
    steps: [
      { id: 'mul1', title: 'Tables of 2, 5 and 10', sub: 'equal groups', ex: [3, 5],
        gen: () => [rnd(2, 10), pickOne([2, 5, 10])] },
      { id: 'mul2', title: 'Tables of 3 and 4', sub: 'skip counting', ex: [4, 3],
        gen: () => [rnd(2, 10), pickOne([3, 4])] },
      { id: 'mul3', title: 'Tables of 6 to 9', sub: 'skip counting', ex: [3, 7],
        gen: () => [rnd(2, 10), pickOne([6, 7, 8, 9])] },
      { id: 'mul4', title: 'Break it up', sub: '2 digits × 1 digit', ex: [14, 3],
        gen: () => { for (;;) { const a = rnd(11, 24), b = rnd(2, 5); if (a % 10 && a * b < 100) return [a, b]; } } },
    ] },
  { k: 'div', name: 'Divide', sign: '÷', word: 'divided by', icon: '➗', cls: 'div',
    intro: 'Dividing means sharing equally, so everyone gets the same. The sign for dividing is divided by.',
    steps: [
      { id: 'div1', title: 'Share by 2, 5 and 10', sub: 'fair sharing', ex: [10, 2],
        gen: () => { const n = pickOne([2, 5, 10]); return [n * rnd(2, 10), n]; } },
      { id: 'div2', title: 'Share by 3 and 4', sub: 'use your tables', ex: [12, 3],
        gen: () => { const n = pickOne([3, 4]); return [n * rnd(2, 10), n]; } },
      { id: 'div3', title: 'Share by 6 to 9', sub: 'use your tables', ex: [42, 7],
        gen: () => { const n = pickOne([6, 7, 8, 9]); return [n * rnd(2, 10), n]; } },
      { id: 'div4', title: 'Break it up', sub: '2 digits ÷ 1 digit', ex: [52, 4],
        gen: () => { for (;;) { const n = rnd(2, 5), q = rnd(11, 19); if (n * q < 100) return [n * q, n]; } } },
    ] },
];
const ALL_STEPS = OPS.reduce((acc, o) => acc.concat(o.steps.map(s => ({ op: o, step: s }))), []);

function answerOf(op, a, b) {
  if (op.k === 'add') return a + b;
  if (op.k === 'sub') return a - b;
  if (op.k === 'mul') return a * b;
  return a / b;
}
function makeProblem(op, step, ab) {
  const [a, b] = ab || step.gen();
  return { op, step, a, b, ans: answerOf(op, a, b) };
}
const eqText = p => `${p.a} ${p.op.sign} ${p.b}`;

// ---------- Pictures ----------
function objs(n, emoji, o) {
  const opt = o || {};
  let h = '';
  for (let i = 0; i < n; i++) {
    const crossed = opt.cross && i >= n - opt.cross;
    const num = opt.num && !crossed ? `<small>${(opt.from || 1) + i}</small>` : '';
    const delay = opt.num ? ` style="animation-delay:${((i + (opt.from || 1) - 1) * 0.32).toFixed(2)}s"` : '';
    h += `<span class="mt-obj${crossed ? ' x' : ''}${opt.num && !crossed ? ' pop' : ''}"${delay}>${emoji}${num}</span>`;
  }
  return `<span class="mt-objs">${h}</span>`;
}
// Ten frame: 10 cells, each 'a' (purple), 'b' (orange), 'e' (empty), 'x' (crossed), 'n' (empty, needed).
function frame(cells, extra) {
  const c = cells.map(k => `<span class="mt-cell ${k}"></span>`).join('');
  const ex = (extra || []).map(k => `<span class="mt-cell ${k}"></span>`).join('');
  return `<div class="mt-frame-row"><span class="mt-frame">${c}</span>${ex ? `<span class="mt-extra">${ex}</span>` : ''}</div>`;
}
const fill = (n, k) => { const r = []; for (let i = 0; i < n; i++) r.push(k); return r; };

function groups(g, per, emoji, o) {
  const opt = o || {};
  const big = g * per > 40;
  let h = '';
  for (let i = 0; i < g; i++) {
    const inner = big ? `<b class="mt-gnum">${per}</b>` : objs(per, emoji);
    const tot = opt.totals ? `<span class="mt-gtot pop" style="animation-delay:${(i * 0.45).toFixed(2)}s">${per * (i + 1)}</span>` : '';
    const lab = opt.label ? `<span class="mt-glab">${esc(opt.label)} ${i + 1}</span>` : '';
    h += `<span class="mt-group">${lab}${inner}${tot}</span>`;
  }
  return `<div class="mt-groups">${h}</div>`;
}

// Columns: tens and ones, one number under the other.
// st: { hl: 'o'|'t', carry, borrow, o, t } (o, t = answer digits shown)
function columns(p, st) {
  const s = st || {};
  const ta = Math.floor(p.a / 10), oa = p.a % 10, tb = Math.floor(p.b / 10), ob = p.b % 10;
  const cell = (col, txt, extra) => `<span class="mt-c${s.hl === col ? ' hl' : ''}${extra ? ' ' + extra : ''}">${txt}</span>`;
  const topT = s.carry ? '1' : s.borrow ? String(ta - 1) : '';
  const topO = s.borrow ? String(oa + 10) : '';
  return `<div class="mt-cols">
    <span class="mt-c lab"></span>${cell('t', 'tens', 'lab')}${cell('o', 'ones', 'lab')}
    <span class="mt-c"></span>${cell('t', topT, 'top')}${cell('o', topO, 'top')}
    <span class="mt-c"></span>${cell('t', ta, s.borrow ? 'cross' : '')}${cell('o', oa, s.borrow ? 'cross' : '')}
    <span class="mt-c sign">${p.op.sign}</span>${cell('t', tb || '')}${cell('o', ob)}
    <span class="mt-line"></span>
    <span class="mt-c"></span>${cell('t', s.t == null ? '' : s.t, 'ans')}${cell('o', s.o == null ? '' : s.o, 'ans')}
  </div>`;
}

// Split tree for "break it up" (x × y and x ÷ y).
function split(top, left, right, o) {
  const s = o || {};
  const box = (v, r) => `<span class="mt-sbox">${v}${r != null ? `<em>${r}</em>` : ''}</span>`;
  return `<div class="mt-split"><span class="mt-stop">${top}</span><span class="mt-sarms"></span>
    <span class="mt-srow">${box(left, s.l)}${box(right, s.r)}</span>${s.sum ? `<span class="mt-ssum">${s.sum}</span>` : ''}</div>`;
}
function eq(p, show) {
  return `<div class="mt-eq">${p.a} ${p.op.sign} ${p.b} = <b>${show ? p.ans : '?'}</b></div>`;
}

// ---------- The teacher: step-by-step explanations ----------
function teach(p) {
  const { a, b, ans } = p;
  const E = eqText(p);
  const done = pickOne(['Well done!', 'Great work!', 'Super!', 'Brilliant!', 'You are doing great!']);
  switch (p.step.id) {
    case 'add1': {
      const big = Math.max(a, b), small = Math.min(a, b);
      return [
        { t: `Let's solve ${E} together!`, v: eq(p) },
        { t: `Here ${a === 1 ? 'is' : 'are'} ${a} red ${pl(a, 'apple')}.`, v: objs(a, '🍎') },
        { t: `Now we add ${b} green ${pl(b, 'apple')}.`, v: `${objs(a, '🍎')}<span class="mt-op">+</span>${objs(b, '🍏')}` },
        { t: `Let's count them all together: ${seq(1, ans)}.`, v: objs(a, '🍎', { num: true }) + objs(b, '🍏', { num: true, from: a + 1 }) },
        { t: `Teacher's tip: start with the bigger number, ${big}, and count on ${small} more: ${seq(big + 1, ans)}.`, v: `<div class="mt-count">${big} → ${seq(big + 1, ans)}</div>` },
        { t: `So ${E} = ${ans}. ${done}`, v: eq(p, true) },
      ];
    }
    case 'add2': {
      const big = Math.max(a, b), small = Math.min(a, b), need = 10 - big, left = small - need;
      return [
        { t: `Let's solve ${E}. Here is a smart trick: make 10 first!`, v: eq(p) },
        { t: `This box holds 10. ${big} needs ${need} more to make 10.`, v: frame(fill(big, 'a').concat(fill(need, 'n'))) },
        { t: `We take ${need} from the ${small}. That leaves ${left}.`, v: frame(fill(big, 'a').concat(fill(need, 'b')), fill(left, 'b')) },
        { t: `Now we have 10 and ${left}. 10 + ${left} = ${ans}.`, v: frame(fill(big, 'a').concat(fill(need, 'b')), fill(left, 'b')) + `<div class="mt-count">10 + ${left} = ${ans}</div>` },
        { t: `So ${E} = ${ans}. ${done}`, v: eq(p, true) },
      ];
    }
    case 'add3': case 'add4': case 'add5': {
      const ta = Math.floor(a / 10), oa = a % 10, tb = Math.floor(b / 10), ob = b % 10;
      const o = oa + ob, carry = o >= 10, od = carry ? o - 10 : o;
      const steps = [
        { t: `Let's solve ${E}. We write the numbers in columns: tens under tens, and ones under ones.`, v: columns(p) },
        { t: `Always start with the ones. ${oa} + ${ob} = ${o}.`, v: columns(p, { hl: 'o' }) },
        carry
          ? { t: `${o} is 1 ten and ${od} ${pl(od, 'one')}. Write ${od} under the ones, and carry the 1 ten to the top of the tens.`, v: columns(p, { hl: 'o', carry: true, o: od }) }
          : { t: `Write ${o} under the ones.`, v: columns(p, { hl: 'o', o }) },
      ];
      const tt = ta + tb + (carry ? 1 : 0);
      if (!tb && carry) steps.push({ t: `Now the tens. There are no other tens, only the 1 we carried. ${ta} + 1 = ${tt}.`, v: columns(p, { hl: 't', carry: true, o: od, t: tt }) });
      else if (!tb) steps.push({ t: `Now the tens. There are no tens to add, so the ${ta} comes straight down.`, v: columns(p, { hl: 't', o: od, t: tt }) });
      else if (carry) steps.push({ t: `Now the tens. ${ta} + ${tb} = ${ta + tb}, and the 1 we carried makes ${tt}.`, v: columns(p, { hl: 't', carry: true, o: od, t: tt }) });
      else steps.push({ t: `Now the tens. ${ta} + ${tb} = ${tt}.`, v: columns(p, { hl: 't', o: od, t: tt }) });
      steps.push({ t: `So ${E} = ${ans}. ${done}`, v: columns(p, { carry, o: od, t: tt }) });
      return steps;
    }
    case 'sub1':
      return [
        { t: `Let's solve ${E} together!`, v: eq(p) },
        { t: `Here ${a === 1 ? 'is' : 'are'} ${a} ${pl(a, 'balloon')}.`, v: objs(a, '🎈') },
        { t: `${b} ${pl(b, 'balloon')} ${b === 1 ? 'flies' : 'fly'} away. Let's cross ${b === 1 ? 'it' : 'them'} out.`, v: objs(a, '🎈', { cross: b }) },
        { t: `Now count what is left: ${seq(1, ans)}.`, v: objs(a, '🎈', { cross: b, num: true }) },
        { t: `So ${E} = ${ans}. ${done}`, v: eq(p, true) },
      ];
    case 'sub2': {
      const oa = a - 10, rest = b - oa;
      return [
        { t: `Let's solve ${E}. Here is a smart trick: jump back to 10 first!`, v: eq(p) },
        { t: `${a} is 10 and ${oa} more.`, v: frame(fill(10, 'a'), fill(oa, 'b')) },
        { t: `Take away the ${oa} to get to 10. ${a} ${MINUS} ${oa} = 10.`, v: frame(fill(10, 'a'), fill(oa, 'x')) },
        { t: `We had to take away ${b}. We took ${oa}, so ${rest} more to go.`, v: frame(fill(10, 'a'), fill(oa, 'x')) + `<div class="mt-count">${b} = ${oa} + ${rest}</div>` },
        { t: `10 ${MINUS} ${rest} = ${ans}.`, v: frame(fill(10 - rest, 'a').concat(fill(rest, 'x')), fill(oa, 'x')) },
        { t: `So ${E} = ${ans}. ${done}`, v: eq(p, true) },
      ];
    }
    case 'sub3': case 'sub4': case 'sub5': {
      const ta = Math.floor(a / 10), oa = a % 10, tb = Math.floor(b / 10), ob = b % 10;
      const borrow = oa < ob, top = borrow ? ta - 1 : ta, od = (borrow ? oa + 10 : oa) - ob, tt = top - tb;
      const tShow = tt || (od ? '' : 0);
      const steps = [{ t: `Let's solve ${E}. We write the numbers in columns: tens under tens, and ones under ones.`, v: columns(p) }];
      if (borrow) {
        steps.push({ t: `Start with the ones. ${oa} ${MINUS} ${ob}? We can't, because ${oa} is smaller than ${ob}.`, v: columns(p, { hl: 'o' }) });
        steps.push({ t: `So we borrow 1 ten from the tens. The ${ta} tens become ${ta - 1}, and the ${oa} ${pl(oa, 'one')} become ${oa + 10}.`, v: columns(p, { hl: 'o', borrow: true }) });
        steps.push({ t: `Now ${oa + 10} ${MINUS} ${ob} = ${od}. Write ${od} under the ones.`, v: columns(p, { hl: 'o', borrow: true, o: od }) });
      } else {
        steps.push({ t: `Start with the ones. ${oa} ${MINUS} ${ob} = ${od}. Write ${od} under the ones.`, v: columns(p, { hl: 'o', o: od }) });
      }
      if (!tb) steps.push({ t: `Now the tens. There is nothing to take away, so the ${top} comes straight down.`, v: columns(p, { hl: 't', borrow, o: od, t: tShow }) });
      else if (!tt) steps.push({ t: `Now the tens. ${top} ${MINUS} ${tb} = 0. We don't write a 0 at the front.`, v: columns(p, { hl: 't', borrow, o: od, t: tShow }) });
      else steps.push({ t: `Now the tens. ${top} ${MINUS} ${tb} = ${tt}.`, v: columns(p, { hl: 't', borrow, o: od, t: tShow }) });
      steps.push({ t: `So ${E} = ${ans}. Let's check: ${ans} + ${b} = ${a}. Yes! ${done}`, v: columns(p, { borrow, o: od, t: tShow }) });
      return steps;
    }
    case 'mul1': case 'mul2': case 'mul3': {
      const steps = [
        { t: `Let's solve ${E}. It means ${a} groups of ${b}.`, v: eq(p) },
        { t: `Here are ${a} groups, with ${b} ${pl(b, 'biscuit')} in each group.`, v: groups(a, b, '🍪') },
        { t: `Let's skip count by ${b}: ${seq(b, ans, b)}.`, v: groups(a, b, '🍪', { totals: true }) },
      ];
      if (a !== b) steps.push({ t: `Teacher's tip: ${a} × ${b} is the same as ${b} × ${a}. Both make ${ans}.`, v: `<div class="mt-count">${a} × ${b} = ${b} × ${a} = ${ans}</div>` });
      steps.push({ t: `So ${E} = ${ans}. ${done}`, v: eq(p, true) });
      return steps;
    }
    case 'mul4': {
      const T = Math.floor(a / 10) * 10, o = a % 10, t1 = T * b, t2 = o * b;
      return [
        { t: `Let's solve ${E}. A big number? No problem! We break ${a} into ${T} and ${o}.`, v: split(a, T, o) },
        { t: T === 10
            ? `10 × ${b} = ${t1}. Easy: just put a 0 after the ${b}.`
            : `${T} × ${b} = ${t1}, because ${T / 10} × ${b} = ${t1 / 10}, then we put a 0 after it.`,
          v: split(a, T, o, { l: `× ${b} = ${t1}` }) },
        { t: `${o} × ${b} = ${t2}.`, v: split(a, T, o, { l: `× ${b} = ${t1}`, r: `× ${b} = ${t2}` }) },
        { t: `Now add the two answers: ${t1} + ${t2} = ${ans}.`, v: split(a, T, o, { l: `× ${b} = ${t1}`, r: `× ${b} = ${t2}`, sum: `${t1} + ${t2} = ${ans}` }) },
        { t: `So ${E} = ${ans}. ${done}`, v: eq(p, true) },
      ];
    }
    case 'div1': case 'div2': case 'div3': {
      const share = b === 2 ? 'between' : 'among';
      return [
        { t: `Let's solve ${E}. It means: share ${a} sweets equally ${share} ${b} friends.`, v: a <= 40 ? objs(a, '🍬') : eq(p) },
        { t: `Give 1 sweet to each friend, again and again, until no sweets are left.`, v: groups(b, ans, '🍬', { label: 'Friend' }) },
        { t: `Each friend gets ${ans} ${pl(ans, 'sweet')}.`, v: groups(b, ans, '🍬', { label: 'Friend' }) + `<div class="mt-count">Each gets ${ans}</div>` },
        { t: `Teacher's tip: use your times table. ${b} × what makes ${a}? ${b} × ${ans} = ${a}!`, v: `<div class="mt-count">${b} × ${ans} = ${a}</div>` },
        { t: `So ${E} = ${ans}. ${done}`, v: eq(p, true) },
      ];
    }
    case 'div4': {
      const L = b * 10, R = a - L, q2 = R / b;
      return [
        { t: `Let's solve ${E}. A big number? Let's break ${a} into two easy parts: ${L} and ${R}.`, v: split(a, L, R) },
        { t: `${L} ÷ ${b} = 10.`, v: split(a, L, R, { l: `÷ ${b} = 10` }) },
        { t: `${R} ÷ ${b} = ${q2}.`, v: split(a, L, R, { l: `÷ ${b} = 10`, r: `÷ ${b} = ${q2}` }) },
        { t: `Now add the two answers: 10 + ${q2} = ${ans}.`, v: split(a, L, R, { l: `÷ ${b} = 10`, r: `÷ ${b} = ${q2}`, sum: `10 + ${q2} = ${ans}` }) },
        { t: `So ${E} = ${ans}. Let's check: ${ans} × ${b} = ${a}. Yes! ${done}`, v: eq(p, true) },
      ];
    }
  }
  return [{ t: `${E} = ${ans}`, v: eq(p, true) }];
}

// A small hint: the first move only, never the answer.
function hint(p) {
  const { a, b } = p;
  const ta = Math.floor(a / 10), oa = a % 10, ob = b % 10;
  const big = Math.max(a, b), small = Math.min(a, b);
  const H = 'Here is a hint. ';
  switch (p.step.id) {
    case 'add1': return `${H}Start with ${big}, and count on ${small} more.`;
    case 'add2': return `${H}${big} needs ${10 - big} more to make 10. Take ${10 - big} from the ${small}.`;
    case 'add3': case 'add4': case 'add5':
      return `${H}Start with the ones: ${oa} + ${ob}. Then add the tens.${oa + ob >= 10 ? ' Remember to carry the ten!' : ''}`;
    case 'sub1': return `${H}Count the balloons that are not crossed out.`;
    case 'sub2': return `${H}Jump back to 10 first: ${a} ${MINUS} ${a - 10} = 10. Then take away the rest.`;
    case 'sub3': case 'sub4': case 'sub5':
      return oa < ob
        ? `${H}Start with the ones. ${oa} is smaller than ${ob}, so borrow 1 ten first.`
        : `${H}Start with the ones: ${oa} ${MINUS} ${ob}. Then do the tens.`;
    case 'mul1': case 'mul2': case 'mul3': return `${H}Skip count by ${b}, ${a} times.`;
    case 'mul4': { const T = ta * 10; return `${H}Break ${a} into ${T} and ${oa}. Do ${T} × ${b}, then ${oa} × ${b}, then add them.`; }
    case 'div1': case 'div2': case 'div3': return `${H}Use your ${b} times table. ${b} × what makes ${a}?`;
    case 'div4': { const L = b * 10; return `${H}Break ${a} into ${L} and ${a - L}. Share each part by ${b}, then add.`; }
  }
  return `${H}Take it one small step at a time.`;
}

// A sum the child asked out loud: pick the teacher method that fits it.
// Returns { p, pre } for a walkthrough, or { say } for a short spoken answer.
function freeProblem(k, a, b) {
  const op = OPS.find(o => o.k === k);
  const E = `${a} ${op.sign} ${b}`;
  const mk = (id, x, y, pre) => {
    const s = ALL_STEPS.find(z => z.step.id === id);
    return { p: makeProblem(s.op, s.step, [x, y]), pre };
  };
  const swap = (x, y) => ({ t: `Teacher's tip: ${E} is the same as ${x} ${op.sign} ${y}. Let's do ${x} ${op.sign} ${y}, it is easier!`, v: `<div class="mt-count">${E} = ${x} ${op.sign} ${y}</div>` });
  const big = ans => `${E} = ${ans}. Wow, that is a big one! Here we practise numbers up to 100.`;
  if (k === 'add') {
    const ans = a + b;
    if (!a || !b) return { say: `Adding 0 keeps the number the same. ${E} = ${ans}.` };
    if (ans >= 100) return { say: big(ans) };
    const x = Math.max(a, b), y = Math.min(a, b);
    if (x <= 9) return mk(ans <= 10 ? 'add1' : 'add2', a, b);
    return mk('add5', x, y, x !== a ? swap(x, y) : null);
  }
  if (k === 'sub') {
    const ans = a - b;
    if (b > a) return { say: `We can't take ${b} away from ${a}, because ${b} is bigger than ${a}. Try ${b} ${MINUS} ${a} instead!` };
    if (!b) return { say: `Taking away 0 leaves the same number. ${E} = ${a}.` };
    if (a === b) return { say: `When we take away everything, nothing is left. ${E} = 0.` };
    if (a >= 100) return { say: big(ans) };
    if (a <= 10) return mk('sub1', a, b);
    if (a <= 18 && b <= 9 && ans < 10) return mk('sub2', a, b);
    return mk('sub5', a, b);
  }
  if (k === 'mul') {
    const ans = a * b;
    if (!a || !b) return { say: `Anything times 0 is 0. ${E} = 0.` };
    if (a === 1 || b === 1) return { say: `Anything times 1 stays the same. ${E} = ${ans}.` };
    if (a <= 10 && b <= 10) return mk('mul1', a, b);
    const x = Math.max(a, b), y = Math.min(a, b);
    if (y <= 9 && ans < 100) {
      if (x % 10 === 0) return { say: `${E}. First do ${x / 10} × ${y} = ${(x / 10) * y}, then put a 0 after it. So ${E} = ${ans}.` };
      return mk('mul4', x, y, x !== a ? swap(x, y) : null);
    }
    return { say: big(ans) };
  }
  // divide
  if (!b) return { say: 'We can\'t share among 0 friends! Dividing by 0 does not work.' };
  if (!a) return { say: `0 shared by anyone is still 0. ${E} = 0.` };
  const q = Math.floor(a / b), r = a % b;
  if (r) return { say: `${a} can't be shared equally ${b === 2 ? 'between' : 'among'} ${b} friends. Each friend gets ${q}, and ${r} ${r === 1 ? 'is' : 'are'} left over.` };
  if (b === 1) return { say: `Sharing with just 1 friend: they get all ${a}. ${E} = ${a}.` };
  if (b <= 10 && q <= 10) return mk('div1', a, b);
  if (b <= 9 && q >= 11 && q <= 19 && a < 100) return mk('div4', a, b);
  return { say: `${E} = ${q}, because ${b} × ${q} = ${a}.` };
}

const CONCEPTS = {
  carry: 'When the ones add up to 10 or more, we make a new ten. We write the ones, and carry the 1 ten over to the tens. Like 7 + 5 = 12: write 2, and carry 1.',
  borrow: 'When the top ones are too small to take away from, we borrow 1 ten from the tens. That ten becomes 10 more ones. Then we can take away.',
  tens: 'A number like 34 has 3 tens and 4 ones. Tens are bundles of ten. Ones are the single ones left over.',
  skip: 'Skip counting means counting in jumps. Skip count by 2: 2, 4, 6, 8, 10. Skip count by 5: 5, 10, 15, 20.',
};

// Picture shown with a practice question (small numbers only).
function questionPicture(p) {
  const id = p.step.id;
  if (id === 'add1' || id === 'add2') return `${objs(p.a, '🍎')}<span class="mt-op">+</span>${objs(p.b, '🍏')}`;
  if (id === 'sub1' || id === 'sub2') return objs(p.a, '🎈', { cross: p.b });
  if (/^(add|sub)[345]$/.test(id)) return columns(p);
  if (/^mul[123]$/.test(id) && p.a * p.b <= 40) return groups(p.a, p.b, '🍪');
  if (/^div[123]$/.test(id) && p.a <= 40) return objs(p.a, '🍬');
  return '';
}

export const mathSteps = {
  id: 23,
  name: 'Math Steps',
  emoji: '🧮',
  desc: 'Add, subtract, multiply and divide, step by step',
  ageHint: 'Age 4+',
  custom: true,
  guide: 'Pick add, subtract, multiply or divide. Each one has small steps: 1 digit first, then 2 digits. Every step starts with a teacher showing how, then 10 questions. Stuck? Tap 💡 Show me how and the teacher explains that question, one small step at a time.',

  start(stage) {
    const key = () => `playglow:math:${Storage.getActiveProfile()?.id || 'anon'}`;
    function load() {
      let s;
      try { s = JSON.parse(localStorage.getItem(key()) || '{}') || {}; } catch (e) { s = {}; }
      if (!s.done || typeof s.done !== 'object') s.done = {};
      return s;
    }
    function save() { try { localStorage.setItem(key(), JSON.stringify(s)); } catch (e) {} }
    const s = load();
    const kid = () => { const n = (Storage.getActiveProfile()?.name || '').trim().split(/\s+/)[0]; return n && n.length <= 14 ? n : ''; };

    stage.innerHTML = `
      <div class="mt-root">
        <div class="ab-progress-row">
          <span class="ab-progress-text" id="mt-ptext"></span>
          <span class="ab-streak" id="mt-stars"></span>
        </div>
        <div class="ab-bar"><div class="ab-bar-fill" id="mt-bar"></div></div>
        <div class="ab-body" id="mt-body"></div>
      </div>`;
    const root = stage.querySelector('.mt-root');
    const body = stage.querySelector('#mt-body');
    const alive = () => document.body.contains(root);
    let keyHandler = null;
    function onKey(e) {
      if (!alive()) { document.removeEventListener('keydown', onKey); return; }
      if (keyHandler) keyHandler(e);
    }
    document.addEventListener('keydown', onKey);

    // ----- Teacher Sana: face, speech bubble, 🎤 -----
    function teacherRow(text) {
      return `<div class="mt-tw">
        <div class="mt-teach">
          ${face()}
          <span class="mt-bubble">${esc(text)}</span>
          ${canListen() ? '<button class="mt-mic" aria-label="Talk to the teacher">🎤</button>' : ''}
        </div>
        <div class="mt-heard" hidden></div>
      </div>`;
    }
    let activeRec = null;
    function failLine(code) {
      if (code === 'not-allowed' || code === 'service-not-allowed') return 'I can\'t hear you yet. A grown-up can allow the microphone for PlayGlow in the browser settings.';
      if (code === 'network') return 'I need the internet to listen. You can use the buttons too.';
      if (code === 'audio-capture') return 'I can\'t find a microphone on this phone. You can use the buttons too.';
      if (code === 'no-speech' || code === 'aborted') return 'I didn\'t hear anything. Tap the microphone and talk to me!';
      return 'Sorry, I didn\'t catch that. Tap the microphone and try again.';
    }
    // tw: a .mt-tw element. h: what this screen does with each kind of request.
    // Returns say(text, rate): show text in this bubble and speak it.
    function bindTalk(tw, h) {
      const bubble = tw.querySelector('.mt-bubble');
      const heard = tw.querySelector('.mt-heard');
      const mic = tw.querySelector('.mt-mic');
      const say = (t, rate) => { bubble.textContent = t; speak(t, rate); };
      if (!mic) return say;
      mic.onclick = () => {
        if (activeRec) { activeRec.stop(); return; }
        if (!micOn()) { gate(() => mic.click()); return; }
        quiet();
        root.classList.add('listening');
        mic.classList.add('on');
        heard.hidden = false;
        heard.textContent = '👂 I am listening...';
        activeRec = listen({
          onInterim: t => { heard.textContent = `🧒 ${t}`; },
          onHeard: alts => {
            if (!alive() || !document.body.contains(tw)) return;
            const r = bestOf(alts);
            heard.textContent = `🧒 "${r.text}"`;
            // Give iPhone a moment to switch from listening back to speaking.
            setTimeout(() => { if (alive() && document.body.contains(tw)) respond(r.intent, h, say, bubble); }, 300);
          },
          onFail: code => {
            if (!alive() || !document.body.contains(tw)) return;
            heard.hidden = true;
            setTimeout(() => { if (alive() && document.body.contains(tw)) say(failLine(code)); }, 300);
          },
          onDone: () => { activeRec = null; root.classList.remove('listening'); mic.classList.remove('on'); },
        });
      };
      return say;
    }
    function respond(it, h, say, bubble) {
      const name = kid();
      if (it.kind === 'math') {
        if (h.math && h.math(it)) return;
        const r = freeProblem(it.k, it.a, it.b);
        if (r.say) return say(r.say);
        if (h.showFree) return h.showFree(r);
        return askScreen(r, h.ret || home);
      }
      if (h[it.kind]) return h[it.kind](it);
      switch (it.kind) {
        case 'repeat': return say(bubble.textContent);
        case 'meaning': return say(OPS.find(o => o.k === it.k).intro);
        case 'pick': return say(OPS.find(o => o.k === it.k).intro);
        case 'concept': return say(CONCEPTS[it.c]);
        case 'greet': return say(`${it.salam ? 'Wa alaikum assalam' : 'Hello'}${name ? ', ' + name : ''}! I am so happy to see you. Let's learn some maths!`);
        case 'thanks': return say(`You are welcome${name ? ', ' + name : ''}! You are working so hard.`);
        case 'feel': return say('That is okay. Everyone finds things hard sometimes. We will go one small step at a time. I know you can do it!');
        case 'who': return say(`I am ${TEACHER_NAME}, your maths teacher. I help you add, subtract, multiply and divide. Ask me a sum, like what is 5 plus 3!`);
        case 'number': return say(`${it.n}! Ask me a sum with it, like what is ${it.n} plus 2!`);
        case 'explain': case 'hint': case 'answer':
          return say('Pick a step, and I will show you how. Or ask me a sum, like what is 5 plus 3!');
      }
      return say('Sorry, I didn\'t understand. You can say: say it again, help me, or ask a sum like what is 7 plus 5.');
    }
    // A grown-up turns the microphone on, once per device.
    function gate(then) {
      const g = document.createElement('div');
      g.className = 'mt-gate';
      g.innerHTML = `<div class="mt-gate-card">
        <div class="mt-gate-t">👪 For grown-ups</div>
        <p>${TEACHER_NAME} can listen when your child taps 🎤, and answer like a teacher.</p>
        <p>Your phone's own speech service (Google or Apple) turns the voice into words. PlayGlow does not record or keep any voice.</p>
        <div class="mt-gate-b">
          <button class="ww-ctrl ab-next" id="mt-gate-yes">🎤 Turn on</button>
          <button class="ww-ctrl" id="mt-gate-no">Not now</button>
        </div>
      </div>`;
      root.appendChild(g);
      g.querySelector('#mt-gate-yes').onclick = () => { setMic(true); g.remove(); then(); };
      g.querySelector('#mt-gate-no').onclick = () => g.remove();
    }

    // ----- A sum the child asked: the teacher shows it -----
    function askScreen(r, ret) {
      keyHandler = null;
      const op = r.p.op;
      body.innerHTML = `
        <div class="mt-ophead ${op.cls}">
          <button class="ww-ctrl" id="mt-back">◀ Back</button>
          <span class="mt-ophead-t">🎤 Your question</span>
          <span></span>
        </div>
        <div class="ab-card mt-lesson" id="mt-wt"></div>`;
      body.querySelector('#mt-back').onclick = ret;
      const steps = (r.pre ? [r.pre] : []).concat(teach(r.p));
      walkthrough(body.querySelector('#mt-wt'), steps, { lastLabel: '✓ Thank you', onLast: ret, talk: { ret } });
    }

    const isDone = id => Object.prototype.hasOwnProperty.call(s.done, id);
    const unlocked = (op, i) => i === 0 || isDone(op.steps[i - 1].id);

    function renderTop() {
      const n = ALL_STEPS.filter(x => isDone(x.step.id)).length;
      const st = ALL_STEPS.reduce((t, x) => t + (s.done[x.step.id] || 0), 0);
      stage.querySelector('#mt-ptext').textContent = `🧮 ${n} / ${ALL_STEPS.length} steps done`;
      stage.querySelector('#mt-stars').textContent = st ? `⭐ ${st}` : '';
      stage.querySelector('#mt-bar').style.width = `${Math.round(100 * n / ALL_STEPS.length)}%`;
    }
    const starText = n => (n ? '⭐'.repeat(n) : '✓');

    // ----- Home: pick an operation -----
    function home(talk) {
      keyHandler = null;
      quiet();
      renderTop();
      const hello = `${kid() ? `Salam, ${kid()}! ` : 'Salam! '}I am ${TEACHER_NAME}. What shall we learn today?`;
      body.innerHTML = `
        <div class="mt-hello">${teacherRow(hello)}</div>
        ${canListen() ? `<div class="mt-micline">${micOn()
          ? '🎤 Tap the microphone and ask me, like: what is 5 plus 3? <button class="mt-link" id="mt-micoff">Turn mic off</button>'
          : '🎤 Tap the microphone to talk to me!'}</div>` : ''}
        <div class="mt-ops">${OPS.map(op => {
          const d = op.steps.filter(x => isDone(x.id)).length;
          return `<button class="mt-opcard ${op.cls}" data-k="${op.k}">
            <span class="mt-opsign">${op.sign}</span>
            <span class="mt-opname">${op.name}</span>
            <span class="mt-opprog">${d} / ${op.steps.length} steps</span>
          </button>`;
        }).join('')}</div>
        <div class="ab-hint">Start with 1 digit, then go to 2 digits. One step at a time!</div>`;
      body.querySelectorAll('.mt-opcard').forEach(b => {
        b.onclick = () => opScreen(OPS.find(o => o.k === b.dataset.k), true);
      });
      const off = body.querySelector('#mt-micoff');
      if (off) off.onclick = () => { setMic(false); home(); };
      const say = bindTalk(body.querySelector('.mt-tw'), {
        ret: home,
        repeat: () => say(hello),
        pick: it => opScreen(OPS.find(o => o.k === it.k), true),
        next: () => opScreen(OPS.find(o => o.steps.some(x => !isDone(x.id))) || OPS[0], true),
        explain: () => say('Pick add, subtract, multiply or divide, and I will teach you step by step. Or ask me a sum, like what is 5 plus 3!'),
      });
      // Greet out loud when Math Steps opens (not on every Back).
      if (talk === true) speak(hello);
    }

    // ----- One operation: its steps -----
    function opScreen(op, talk) {
      keyHandler = null;
      quiet();
      renderTop();
      const nextI = op.steps.findIndex(x => !isDone(x.id));
      body.innerHTML = `
        <div class="mt-ophead ${op.cls}">
          <button class="ww-ctrl" id="mt-back">◀ All</button>
          <span class="mt-ophead-t">${op.icon} ${op.name}</span>
          <button class="ww-ctrl" id="mt-say">🔊</button>
        </div>
        <div class="mt-intro">${teacherRow(op.intro)}</div>
        <div class="mt-steps">${op.steps.map((st, i) => {
          const open = unlocked(op, i), d = isDone(st.id);
          return `<button class="mt-step${d ? ' done' : ''}${i === nextI ? ' next' : ''}" data-i="${i}" ${open ? '' : 'disabled'}>
            <span class="mt-stepn">${open ? i + 1 : '🔒'}</span>
            <span class="mt-stept"><b>${esc(st.title)}</b><small>${esc(st.sub)}</small></span>
            <span class="mt-steps-r">${d ? starText(s.done[st.id]) : i === nextI ? 'Start ▶' : ''}</span>
          </button>`;
        }).join('')}</div>
        <div class="ab-hint">Finish a step to open the next one.</div>`;
      body.querySelector('#mt-back').onclick = home;
      body.querySelectorAll('.mt-step').forEach(b => {
        b.onclick = () => { if (!b.disabled) lesson(op, parseInt(b.dataset.i, 10)); };
      });
      const say = bindTalk(body.querySelector('.mt-tw'), {
        ret: () => opScreen(op),
        repeat: () => say(op.intro),
        pick: it => (it.k === op.k ? say(op.intro) : opScreen(OPS.find(o => o.k === it.k), true)),
        next: () => lesson(op, nextI >= 0 ? nextI : 0),
        back: home,
        explain: () => say(`Tap the step that says Start, and I will show you how, one small step at a time.`),
      });
      body.querySelector('#mt-say').onclick = () => say(op.intro);
      if (talk) speak(op.intro);
    }

    // ----- Teacher walkthrough (used by the lesson and by "Show me how") -----
    // host: element to draw into. steps: from teach(). opts: { lastLabel, onLast, talk (extra 🎤 handlers) }
    function walkthrough(host, steps, opts) {
      let i = 0;
      function draw(talk) {
        const st = steps[i];
        const last = i === steps.length - 1;
        host.innerHTML = `
          ${teacherRow(st.t)}
          <div class="mt-vis">${st.v || ''}</div>
          <div class="mt-dots">${steps.map((x, j) => `<span class="${j === i ? 'on' : j < i ? 'past' : ''}"></span>`).join('')}</div>
          <div class="mt-wbtns">
            <button class="ww-ctrl" id="mt-wprev" ${i === 0 ? 'disabled' : ''}>◀</button>
            <button class="ww-ctrl" id="mt-wsay">🔊 Again</button>
            <button class="ww-ctrl ab-next" id="mt-wnext">${last ? esc(opts.lastLabel) : 'Next step ▶'}</button>
          </div>`;
        host.querySelector('#mt-wprev').onclick = () => { if (i > 0) { i -= 1; draw(true); } };
        host.querySelector('#mt-wsay').onclick = () => speak(st.t);
        host.querySelector('#mt-wnext').onclick = () => { if (last) opts.onLast(); else { i += 1; draw(true); } };
        const say = bindTalk(host.querySelector('.mt-tw'), Object.assign({
          repeat: () => say(st.t),
          explain: () => say(`Let's go slowly. ${st.t}`, 0.7),
          hint: () => say(`Let's go slowly. ${st.t}`, 0.7),
          answer: () => say(last ? st.t : 'Let\'s keep going, one small step at a time. You will see it soon!'),
          next: () => host.querySelector('#mt-wnext').click(),
          back: () => { if (i > 0) { i -= 1; draw(true); } else say(st.t); },
          number: () => say('Good thinking! Watch the steps with me, then you try.'),
        }, opts.talk || {}));
        if (talk) speak(st.t);
      }
      draw(true);
    }

    // ----- Lesson: teacher shows one example -----
    function lesson(op, si) {
      keyHandler = null;
      const step = op.steps[si];
      const p = makeProblem(op, step, step.ex);
      const steps = [{ t: `Step ${si + 1}: ${step.title}. Watch me first, then you try!`, v: `<div class="mt-bigsign ${op.cls}">${op.sign}</div>` }].concat(teach(p));
      body.innerHTML = `
        <div class="mt-ophead ${op.cls}">
          <button class="ww-ctrl" id="mt-back">◀ Steps</button>
          <span class="mt-ophead-t">${op.icon} Step ${si + 1}</span>
          <button class="ww-ctrl" id="mt-skip">Practise ▶</button>
        </div>
        <div class="ab-card mt-lesson" id="mt-wt"></div>`;
      body.querySelector('#mt-back').onclick = () => opScreen(op);
      body.querySelector('#mt-skip').onclick = () => practise(op, si);
      walkthrough(body.querySelector('#mt-wt'), steps, { lastLabel: '✏️ Let\'s practise', onLast: () => practise(op, si), talk: { ret: () => lesson(op, si) } });
    }

    // ----- Practice: 10 questions -----
    function practise(op, si) {
      const step = op.steps[si];
      const used = {};
      let qi = 0, score = 0;
      ask();

      function fresh() {
        for (let t = 0; t < 30; t++) {
          const p = makeProblem(op, step);
          const k = p.a + '|' + p.b;
          if (!used[k]) { used[k] = 1; return p; }
        }
        return makeProblem(op, step);
      }

      function ask() {
        if (!alive()) return;
        if (qi >= QN) return finish();
        const p = fresh();
        let typed = '', wrong = 0, helped = false, solved = false;
        const pic = questionPicture(p);
        body.innerHTML = `
          <div class="mt-ophead ${op.cls}">
            <button class="ww-ctrl" id="mt-back">◀ Steps</button>
            <span class="mt-ophead-t">${op.icon} Step ${si + 1} · ${qi + 1} / ${QN}</span>
            <span class="mt-score">⭐ ${score}</span>
          </div>
          <div class="ab-card mt-qcard">
            ${teacherRow(`What is ${p.a} ${op.sign} ${p.b}?`)}
            <div class="mt-prob">${p.a} ${op.sign} ${p.b} = <span class="mt-ans" id="mt-ans">?</span></div>
            ${pic ? `<div class="mt-vis">${pic}</div>` : ''}
            <div class="mt-tools">
              <button class="ab-listen" id="mt-read">🔊 Read</button>
              <button class="ab-listen" id="mt-hint">🔑 Hint</button>
              <button class="ab-listen mt-helpbtn" id="mt-help">💡 Show me how</button>
            </div>
          </div>
          <div class="ab-card mt-lesson mt-helpbox" id="mt-hbox" hidden></div>
          <div class="fv-msg" id="mt-msg"></div>
          <div class="mt-pad" id="mt-pad">
            ${[1, 2, 3, 4, 5, 6, 7, 8, 9].map(n => `<button data-n="${n}">${n}</button>`).join('')}
            <button data-n="del" class="mt-del" aria-label="Delete">⌫</button>
            <button data-n="0">0</button>
            <button data-n="ok" class="mt-ok">✓</button>
          </div>`;
        const ansEl = body.querySelector('#mt-ans');
        const msg = body.querySelector('#mt-msg');
        const hbox = body.querySelector('#mt-hbox');
        const question = `What is ${p.a} ${op.sign} ${p.b}?`;
        // 🎤 requests that work the same in the question card and in its help box.
        const sameQ = it => it.k === op.k && ((it.a === p.a && it.b === p.b) || ((op.k === 'add' || op.k === 'mul') && it.a === p.b && it.b === p.a));
        const shared = {
          ret: () => opScreen(op),
          back: () => opScreen(op),
          number: it => {
            if (solved) { say(`Yes! ${p.a} ${op.sign} ${p.b} = ${p.ans}. Tap Next!`); return; }
            typed = String(it.n).slice(0, 3);
            showTyped();
            check();
          },
          // Asking for THIS sum opens the help (it never just says the answer).
          math: it => { if (!sameQ(it)) return false; if (solved) say(`${p.a} ${op.sign} ${p.b} = ${p.ans}. You got it!`); else openHelp(false); return true; },
          showFree: r => {
            hbox.hidden = false;
            const steps = (r.pre ? [r.pre] : []).concat(teach(r.p));
            walkthrough(hbox, steps, { lastLabel: '✏️ Back to my question', onLast: closeHelp, talk: shared });
            try { hbox.scrollIntoView({ behavior: 'smooth', block: 'start' }); } catch (e) {}
          },
        };
        const say = bindTalk(body.querySelector('.mt-qcard .mt-tw'), Object.assign({
          repeat: () => say(question),
          explain: () => openHelp(false),
          answer: () => openHelp(false),
          hint: () => giveHint(),
          next: () => { const nx = body.querySelector('#mt-next'); if (nx) nx.click(); else say(question); },
        }, shared));
        body.querySelector('#mt-back').onclick = () => opScreen(op);
        body.querySelector('#mt-read').onclick = () => say(question);
        body.querySelector('#mt-hint').onclick = () => giveHint();
        body.querySelector('#mt-help').onclick = () => openHelp(false);
        speak(question);

        function giveHint() {
          if (solved) return;
          helped = true;
          say(hint(p));
        }
        function closeHelp() {
          hbox.hidden = true;
          try { body.querySelector('#mt-pad').scrollIntoView({ behavior: 'smooth', block: 'nearest' }); } catch (e) {}
        }
        function showTyped() { ansEl.textContent = typed || '?'; ansEl.classList.toggle('typed', !!typed); }
        function openHelp(auto) {
          if (solved) return;
          helped = true;
          hbox.hidden = false;
          msg.className = 'fv-msg'; msg.innerHTML = '';
          const steps = teach(p);
          if (auto) steps.unshift({ t: 'Let me show you how. Watch!', v: eq(p) });
          // The last step shows the answer: end one step early and let the child type it.
          const last = steps.pop();
          steps.push({ t: `Now you try! Type the answer, ${p.a} ${op.sign} ${p.b}.`, v: last.v.indexOf('mt-eq') >= 0 ? (steps.length ? steps[steps.length - 1].v : eq(p)) : last.v });
          walkthrough(hbox, steps, { lastLabel: '✏️ I will try', onLast: closeHelp, talk: shared });
          try { hbox.scrollIntoView({ behavior: 'smooth', block: 'start' }); } catch (e) {}
        }
        function press(n) {
          if (solved) return;
          if (n === 'del') { typed = typed.slice(0, -1); showTyped(); return; }
          if (n === 'ok') return check();
          if (typed.length >= 3) return;
          typed = (typed === '0' ? '' : typed) + n;
          showTyped();
        }
        function check() {
          if (!typed) { msg.className = 'fv-msg bad'; msg.innerHTML = '✏️ Type your answer first, then tap ✓'; return; }
          const v = parseInt(typed, 10);
          if (v === p.ans) {
            solved = true;
            if (!wrong && !helped) score += 1;
            hbox.hidden = true;
            ansEl.classList.add('right');
            body.querySelectorAll('#mt-pad button').forEach(b => { b.disabled = true; });
            Audio.correct();
            const name = kid();
            const praise = pickOne(['Well done', 'Great job', 'Super', 'Excellent', 'Brilliant', 'You got it']) + (name && Math.random() < 0.5 ? `, ${name}` : '') + '!';
            msg.className = 'fv-msg good';
            msg.innerHTML = `<div>🎉 ${esc(praise)} ${p.a} ${op.sign} ${p.b} = <b>${p.ans}</b></div>
              <button class="ww-ctrl ab-next" id="mt-next">${qi + 1 < QN ? 'Next ▶' : 'Finish ✓'}</button>`;
            msg.querySelector('#mt-next').onclick = () => { qi += 1; ask(); };
            setTimeout(() => { if (alive() && document.body.contains(ansEl)) say(`${praise} ${p.a} ${op.sign} ${p.b} = ${p.ans}.`); }, 350);
          } else {
            wrong += 1;
            Audio.wrong();
            ansEl.classList.add('shake');
            setTimeout(() => ansEl.classList.remove('shake'), 400);
            typed = ''; showTyped();
            if (wrong >= 2 && hbox.hidden && !helped) {
              msg.className = 'fv-msg bad'; msg.innerHTML = '💪 Good try! Let me show you how.';
              setTimeout(() => { if (alive() && !solved) openHelp(true); }, 900);
            } else {
              const t = pickOne(['Not quite. Try again!', 'Oops! Have another go.', 'Nearly! Try once more.']);
              msg.className = 'fv-msg bad';
              msg.innerHTML = `💪 ${t}${hbox.hidden ? ' <small>Need help? Tap 💡</small>' : ''}`;
              say(t);
            }
          }
          try { msg.scrollIntoView({ behavior: 'smooth', block: 'nearest' }); } catch (e) {}
        }
        body.querySelectorAll('#mt-pad button').forEach(b => { b.onclick = () => press(b.dataset.n); });
        keyHandler = e => {
          if (/^[0-9]$/.test(e.key)) press(e.key);
          else if (e.key === 'Backspace') press('del');
          else if (e.key === 'Enter') { if (solved) { const nx = body.querySelector('#mt-next'); if (nx) nx.click(); } else press('ok'); }
        };
      }

      function finish() {
        keyHandler = null;
        const stars = score >= QN - 1 ? 3 : score >= QN - 3 ? 2 : score >= QN / 2 ? 1 : 0;
        const before = isDone(step.id) ? s.done[step.id] : -1;
        if (stars > before) s.done[step.id] = stars;
        save();
        if (stars) { Audio.win(); Storage.addStars(stars); }
        renderTop();
        const nextStep = op.steps[si + 1];
        const name = kid();
        const line = stars >= 2 ? `Fantastic${name ? ', ' + name : ''}! You finished step ${si + 1}.` : `Well done${name ? ', ' + name : ''}! You finished step ${si + 1}. Practise again to get more stars.`;
        body.innerHTML = `
          <div class="ab-card ab-done">
            <div class="ab-done-emoji">${'⭐'.repeat(stars) || '💪'}</div>
            <div class="ab-roman">${score} / ${QN} first try</div>
            <div class="ab-hint">${esc(line)}</div>
            ${nextStep ? `<div class="mt-unlock">🔓 Next: <b>${esc(nextStep.title)}</b></div>` : `<div class="mt-unlock">🏆 You finished all ${op.name} steps!</div>`}
            <div class="ab-nav">
              ${nextStep ? '<button class="ww-ctrl ab-next" id="mt-nextstep">Next step ▶</button>' : ''}
              <button class="ww-ctrl" id="mt-again">✏️ Again</button>
              <button class="ww-ctrl" id="mt-steps">📋 Steps</button>
            </div>
          </div>`;
        if (nextStep) body.querySelector('#mt-nextstep').onclick = () => lesson(op, si + 1);
        body.querySelector('#mt-again').onclick = () => practise(op, si);
        body.querySelector('#mt-steps').onclick = () => opScreen(op);
        setTimeout(() => { if (alive()) speak(`You got ${score} out of ${QN} on the first try. ${line}`); }, 600);
      }
    }

    // The app unlocks the voice (cancel + silent speak) just before opening an
    // activity, so the greeting waits a moment like any speech after a cancel.
    quietAt = Date.now();
    home(true);
  }
};

// For tests and future reuse.
export const MATH_PARTS = { OPS, teach, makeProblem, sayable, hint, freeProblem };
