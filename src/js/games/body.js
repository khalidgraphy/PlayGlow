// Activity 28: My Body (Learning).
//   • Learn: an original drawn child. Tap a body part (or a chip below) to see
//     and hear its name in English, Urdu and Arabic, with one simple line about
//     what it does.
//   • Find: 10 rounds. The voice says "Tap the nose!" and the child taps it on
//     the picture. Wrong tap = "You tapped the chin. Find the nose!" and try
//     again. First-try score gives 1 to 3 stars.
//   • Say it: pick English, اردو or عربي. The part glows, the child taps 🎤 and
//     says its name; the app checks the word (speakcheck.js). First right
//     answer per word per language gives 1 star.
// Progress per profile in `playglow:body:<profileId>` {seen[], best, said{en,ur,ar}}.
// New Urdu words need a Devanagari entry in urduVoice.js (Hindi voice fallback).
// Copy rule: no em or en dashes.

import { Audio } from '../audio.js';
import { Storage } from '../storage.js';
import { mountSayBox } from './speakcheck.js';

const FIND_LEN = 10;

// a: anchors [x, y, r] in the 200 x 392 picture. Pairs have one per side.
// acc: extra words the recognizer may write for the same thing.
const PARTS = [
  { k: 'head',     en: 'Head',      ur: 'سر',      ar: 'رأس',    emoji: '🙂', a: [[100, 51, 7]],
    line: 'My head holds my brain. I think with my brain.', acc: { en: ['heads'], ar: ['راس'] } },
  { k: 'hair',     en: 'Hair',      ur: 'بال',     ar: 'شعر',    emoji: '💇', a: [[100, 31, 10], [68, 50, 7], [132, 50, 7]],
    line: 'Hair grows on my head. I comb it every day.', acc: { en: ['hairs', 'hare'] } },
  { k: 'eye',      en: 'Eyes',      ur: 'آنکھیں',  ar: 'عين',    emoji: '👀', a: [[86, 70, 7], [114, 70, 7]],
    line: 'I see with my eyes. I have two eyes.', acc: { en: ['eye', 'i', 'aye'], ur: ['آنکھ'], ar: ['عيون', 'عينين', 'عينان'] } },
  { k: 'ear',      en: 'Ears',      ur: 'کان',     ar: 'أذن',    emoji: '👂', a: [[61, 76, 8], [139, 76, 8]],
    line: 'I hear with my ears.', acc: { en: ['ear', 'year', 'years'], ar: ['اذن', 'اذنين', 'اذنان', 'آذان'] } },
  { k: 'nose',     en: 'Nose',      ur: 'ناک',     ar: 'أنف',    emoji: '👃', a: [[100, 83, 6]],
    line: 'I smell with my nose. I breathe with it too.', acc: { en: ['noses', 'knows', 'nos'] } },
  { k: 'mouth',    en: 'Mouth',     ur: 'منہ',     ar: 'فم',     emoji: '👄', a: [[100, 103, 6]],
    line: 'I eat, talk and smile with my mouth.', acc: { en: ['mouths', 'mouse'], ur: ['منھ', 'منہہ'] } },
  { k: 'teeth',    en: 'Teeth',     ur: 'دانت',    ar: 'أسنان',  emoji: '🦷', a: [[100, 97.5, 4.5]],
    line: 'I chew food with my teeth. I brush them two times a day.', acc: { en: ['tooth', 'teef'], ar: ['سن', 'اسنان'] } },
  { k: 'cheek',    en: 'Cheeks',    ur: 'گال',     ar: 'خد',     emoji: '😊', a: [[78, 90, 7], [122, 90, 7]],
    line: 'My cheeks go up when I smile.', acc: { en: ['cheek'], ar: ['خدود', 'خدين'] } },
  { k: 'chin',     en: 'Chin',      ur: 'ٹھوڑی',   ar: 'ذقن',    emoji: '🧒', a: [[100, 111, 5]],
    line: 'My chin is at the bottom of my face.', acc: { en: ['chins'], ur: ['ٹھوڑي', 'تھوڑی'] } },
  { k: 'neck',     en: 'Neck',      ur: 'گردن',    ar: 'رقبة',   emoji: '🦒', a: [[100, 120, 7]],
    line: 'My neck holds up my head and helps it turn.', acc: { en: ['necks'] } },
  { k: 'shoulder', en: 'Shoulders', ur: 'کندھے',   ar: 'كتف',    emoji: '🤷', a: [[64, 134, 9], [136, 134, 9]],
    line: 'My shoulders help my arms move. I can shrug them.', acc: { en: ['shoulder'], ur: ['کندھا'], ar: ['اكتاف', 'كتفين'] } },
  { k: 'arm',      en: 'Arms',      ur: 'بازو',    ar: 'ذراع',   emoji: '💪', a: [[49, 175, 8], [151, 175, 8], [43, 222, 7], [157, 222, 7]],
    line: 'I lift and hug with my arms.', acc: { en: ['arm', 'arms'], ar: ['ذراعين', 'ذراعان'] } },
  { k: 'elbow',    en: 'Elbows',    ur: 'کہنیاں',  ar: 'مرفق',   emoji: '💪', a: [[46, 197, 6], [154, 197, 6]],
    line: 'My elbow helps my arm bend.', acc: { en: ['elbow'], ur: ['کہنی', 'کوہنی'], ar: ['كوع', 'مرفقين'] } },
  { k: 'hand',     en: 'Hands',     ur: 'ہاتھ',    ar: 'يد',     emoji: '✋', a: [[40, 249, 9], [160, 249, 9]],
    line: 'I hold, write and wave with my hands. I eat with my right hand.', acc: { en: ['hand'], ar: ['يدين', 'يدان', 'ايدي', 'ايد'] } },
  { k: 'finger',   en: 'Fingers',   ur: 'انگلیاں', ar: 'إصبع',   emoji: '🖐️', a: [[40, 266, 6], [160, 266, 6]],
    line: 'I have five fingers on each hand. I can count with them.', acc: { en: ['finger'], ur: ['انگلی'], ar: ['اصبع', 'اصابع'] } },
  { k: 'tummy',    en: 'Tummy',     ur: 'پیٹ',     ar: 'بطن',    emoji: '🍽️', a: [[100, 192, 20]],
    line: 'Food goes to my tummy. It helps my body grow.', acc: { en: ['tummies', 'tommy', 'stomach', 'belly'] } },
  { k: 'leg',      en: 'Legs',      ur: 'ٹانگیں',  ar: 'رجل',    emoji: '🦵', a: [[82, 298, 9], [118, 298, 9], [82, 343, 8], [118, 343, 8]],
    line: 'I walk, run and jump with my legs.', acc: { en: ['leg'], ur: ['ٹانگ'], ar: ['ساق', 'رجلين', 'رجلان', 'ارجل'] } },
  { k: 'knee',     en: 'Knees',     ur: 'گھٹنے',   ar: 'ركبة',   emoji: '🦵', a: [[82, 322, 7], [118, 322, 7]],
    line: 'My knee helps my leg bend when I sit.', acc: { en: ['knee', 'nee', 'nees'], ur: ['گھٹنا'], ar: ['ركبتين', 'ركبتان', 'ركب'] } },
  { k: 'foot',     en: 'Feet',      ur: 'پاؤں',    ar: 'قدم',    emoji: '🦶', a: [[82, 368, 8], [118, 368, 8]],
    line: 'I stand on my feet.', acc: { en: ['foot', 'feat'], ur: ['پیر', 'پاوں'], ar: ['قدمين', 'قدمان', 'اقدام'] } },
  { k: 'toe',      en: 'Toes',      ur: 'پاؤں کی انگلیاں', ar: 'أصابع القدم', emoji: '🦶', a: [[82, 382, 5], [118, 382, 5]],
    line: 'I have five toes on each foot. They help me balance.', acc: { en: ['toe', 'tow', 'tows'], ar: ['اصابع القدم', 'اصابع قدم'] } },
];

const SKIN = '#C98E62', SKIN_D = '#A86F48', HAIR = '#2B1B12', SHIRT = '#4FA3E8', SHIRT_D = '#3D86C6', SHORTS = '#2F4B8A';

function esc(str) {
  return String(str).replace(/[&<>"']/g, c => ({ '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;', "'": '&#39;' }[c]));
}
function shuffle(arr) {
  const a = arr.slice();
  for (let i = a.length - 1; i > 0; i--) { const j = Math.floor(Math.random() * (i + 1)); [a[i], a[j]] = [a[j], a[i]]; }
  return a;
}
function side(fn) { return fn(1) + fn(-1); }

// The drawn child. Original art, all shapes in code.
function figure() {
  const arm = s => {
    const x = v => 100 + s * (v - 100);
    return `<path d="M${x(48)} 158 L${x(46)} 196 L${x(40)} 242" fill="none" stroke="${SKIN}" stroke-width="15" stroke-linecap="round" stroke-linejoin="round"/>
      <path d="M${x(44)} 193 Q${x(46)} 199 ${x(49)} 196" fill="none" stroke="${SKIN_D}" stroke-width="1.4" stroke-linecap="round"/>
      <g stroke="${SKIN}" stroke-width="3.8" stroke-linecap="round">
        <path d="M${x(34.5)} 256 L${x(34)} 266"/><path d="M${x(38.5)} 258 L${x(38.5)} 270"/>
        <path d="M${x(42.5)} 258 L${x(43)} 270"/><path d="M${x(46)} 255 L${x(47)} 264"/>
        <path d="M${x(48)} 247 L${x(53)} 253"/>
      </g>
      <circle cx="${x(40)}" cy="250" r="9.5" fill="${SKIN}"/>`;
  };
  const leg = s => {
    const x = v => 100 + s * (v - 100);
    return `<path d="M${x(82)} 280 L${x(82)} 360" stroke="${SKIN}" stroke-width="18" stroke-linecap="round"/>
      <path d="M${x(77)} 320 Q${x(82)} 326 ${x(87)} 320" fill="none" stroke="${SKIN_D}" stroke-width="1.5" stroke-linecap="round"/>
      <path d="M${x(71)} 357 L${x(93)} 357 Q${x(96)} 379 ${x(90)} 381 L${x(74)} 381 Q${x(68)} 379 ${x(71)} 357 Z" fill="${SKIN}"/>
      <g fill="${SKIN}" stroke="${SKIN_D}" stroke-width=".8">${[73, 77, 81, 85, 89].map(v => `<circle cx="${x(v)}" cy="382" r="2.4"/>`).join('')}</g>`;
  };
  return `<svg class="bp-svg" viewBox="0 0 200 392" role="img" aria-label="A child. Tap a body part.">
    <ellipse cx="100" cy="388" rx="52" ry="4" fill="#000" opacity=".07"/>
    ${side(leg)}
    <path d="M66 226 L134 226 L137 284 L104 284 L100 254 L96 284 L63 284 Z" fill="${SHORTS}"/>
    ${side(arm)}
    <rect x="91" y="106" width="18" height="24" rx="6" fill="${SKIN}"/>
    <path d="M91 118 Q100 124 109 118" fill="none" stroke="${SKIN_D}" stroke-width="1.2"/>
    <path d="M72 124 Q100 134 128 124 L150 133 L159 160 L142 166 L135 150 L134 232 L66 232 L65 150 L58 166 L41 160 L50 133 Z" fill="${SHIRT}"/>
    <path d="M86 126 Q100 136 114 126" fill="none" stroke="${SHIRT_D}" stroke-width="2.5"/>
    <circle cx="112" cy="176" r="9" fill="#FFD25C"/><path d="M112 170 L114 174.5 L119 175 L115.3 178 L116.5 183 L112 180.3 L107.5 183 L108.7 178 L105 175 L110 174.5 Z" fill="#fff"/>
    <ellipse cx="61" cy="76" rx="7" ry="10" fill="${SKIN}"/><ellipse cx="139" cy="76" rx="7" ry="10" fill="${SKIN}"/>
    <path d="M60 72 Q57 77 61 81" fill="none" stroke="${SKIN_D}" stroke-width="1.3"/><path d="M140 72 Q143 77 139 81" fill="none" stroke="${SKIN_D}" stroke-width="1.3"/>
    <ellipse cx="100" cy="72" rx="38" ry="42" fill="${SKIN}"/>
    <path d="M60 70 Q57 25 100 23 Q143 25 140 70 Q135 47 118 43 Q100 52 82 43 Q65 48 60 70 Z" fill="${HAIR}"/>
    <path d="M79 59 Q86 55 93 59" fill="none" stroke="${HAIR}" stroke-width="2.4" stroke-linecap="round"/>
    <path d="M107 59 Q114 55 121 59" fill="none" stroke="${HAIR}" stroke-width="2.4" stroke-linecap="round"/>
    <ellipse cx="86" cy="70" rx="6.5" ry="6" fill="#fff"/><ellipse cx="114" cy="70" rx="6.5" ry="6" fill="#fff"/>
    <circle cx="87" cy="70.5" r="3.6" fill="#3B2412"/><circle cx="115" cy="70.5" r="3.6" fill="#3B2412"/>
    <circle cx="88.2" cy="69.2" r="1.1" fill="#fff"/><circle cx="116.2" cy="69.2" r="1.1" fill="#fff"/>
    <path d="M98 77 Q94.5 87 100 88.5 Q105.5 87 102 77" fill="none" stroke="${SKIN_D}" stroke-width="1.6" stroke-linecap="round"/>
    <circle cx="78" cy="90" r="6" fill="#F08A8A" opacity=".45"/><circle cx="122" cy="90" r="6" fill="#F08A8A" opacity=".45"/>
    <path d="M87 96 Q100 111 113 96 Z" fill="#8A2F3A"/>
    <path d="M89 96.6 L111 96.6 Q110 100.6 100 100.9 Q90 100.6 89 96.6 Z" fill="#fff"/>
    <ellipse cx="100" cy="105.4" rx="5" ry="2.2" fill="#E4717F"/>
    <path d="M95 112 Q100 114.5 105 112" fill="none" stroke="${SKIN_D}" stroke-width="1.1" stroke-linecap="round"/>
    <g class="bp-glows"></g>
  </svg>`;
}

// Tap point in picture units.
function svgPoint(svg, ev) {
  const r = svg.getBoundingClientRect();
  const t = ev.changedTouches ? ev.changedTouches[0] : ev;
  const sx = 200 / r.width, sy = 392 / r.height;
  return { x: (t.clientX - r.left) * sx, y: (t.clientY - r.top) * sy };
}
function nearest(pt) {
  let best = null, bestScore = 1e9;
  PARTS.forEach(p => p.a.forEach(([x, y, r]) => {
    const d = Math.hypot(pt.x - x, pt.y - y);
    if (d > r + 10) return;
    const sc = d / r;
    if (sc < bestScore) { bestScore = sc; best = p; }
  }));
  return best;
}
function near(pt, p, extra) {
  return p.a.some(([x, y, r]) => Math.hypot(pt.x - x, pt.y - y) <= r + extra);
}
function glow(svg, p, cls) {
  const g = svg.querySelector('.bp-glows');
  if (!g) return;
  g.innerHTML = p ? p.a.map(([x, y, r]) => `<circle class="bp-glow ${cls || ''}" cx="${x}" cy="${y}" r="${r + 3}"/>`).join('') : '';
}

function sayEn(p) { Audio.speak(`${p.en}. ${p.line}`, 'en'); }
function sayUr(p) { Audio.speak(p.ur, 'ur'); }
function sayAr(p) { Audio.speak(p.ar, 'ar'); }

export const myBody = {
  id: 28,
  name: 'My Body',
  emoji: '🧍',
  desc: 'Tap, learn and say 20 body parts',
  ageHint: 'Age 3+',
  custom: true,
  guide: 'Learn: tap a part of the child to hear its name in English, Urdu and Arabic. Find: listen and tap the part on the picture. Say it: tap the microphone and say the name; the app tells you if it heard it right. A grown-up turns the microphone on once.',

  start(stage) {
    const key = () => `playglow:body:${Storage.getActiveProfile()?.id || 'anon'}`;
    function load() {
      let s;
      try { s = JSON.parse(localStorage.getItem(key()) || '{}') || {}; } catch (e) { s = {}; }
      if (!Array.isArray(s.seen)) s.seen = [];
      s.seen = s.seen.filter(k => PARTS.some(p => p.k === k));
      s.best = s.best || 0;
      if (!s.said || typeof s.said !== 'object') s.said = {};
      ['en', 'ur', 'ar'].forEach(l => { if (!Array.isArray(s.said[l])) s.said[l] = []; });
      s.lang = ['en', 'ur', 'ar'].indexOf(s.lang) >= 0 ? s.lang : 'en';
      return s;
    }
    function save() { try { localStorage.setItem(key(), JSON.stringify(s)); } catch (e) {} }
    let s = load();
    let pos = 0;

    stage.innerHTML = `
      <div class="bp-root">
        <div class="ab-progress-row">
          <span class="ab-progress-text" id="bp-ptext"></span>
          <span class="ab-streak" id="bp-best"></span>
        </div>
        <div class="ab-bar"><div class="ab-bar-fill" id="bp-bar"></div></div>
        <div class="ab-tabs">
          <button class="ab-tab" data-view="learn">📖 Learn</button>
          <button class="ab-tab" data-view="find">👆 Find</button>
          <button class="ab-tab" data-view="say">🎤 Say it</button>
        </div>
        <div class="ab-body" id="bp-body"></div>
      </div>`;
    const root = stage.querySelector('.bp-root');
    const body = stage.querySelector('#bp-body');
    const alive = () => document.body.contains(root);
    stage.querySelectorAll('.ab-tab').forEach(b => { b.onclick = () => show(b.dataset.view); });

    function renderTop() {
      stage.querySelector('#bp-ptext').textContent = `🧍 ${s.seen.length} / ${PARTS.length} parts learned`;
      const said = s.said.en.length + s.said.ur.length + s.said.ar.length;
      stage.querySelector('#bp-best').textContent = [s.best ? `🏆 ${s.best}/${FIND_LEN}` : '', said ? `🎤 ${said}` : ''].filter(Boolean).join(' · ');
      stage.querySelector('#bp-bar').style.width = `${Math.round(100 * s.seen.length / PARTS.length)}%`;
    }
    function meet(p) { if (s.seen.indexOf(p.k) < 0) { s.seen.push(p.k); save(); renderTop(); } }

    let sayBox = null;
    function show(v) {
      if (sayBox) { sayBox.stop(); sayBox = null; }
      Audio.stop();
      stage.querySelectorAll('.ab-tab').forEach(b => b.classList.toggle('active', b.dataset.view === v));
      renderTop();
      if (v === 'find') renderFind();
      else if (v === 'say') renderSay();
      else renderLearn(false);
    }

    function chips(active) {
      return `<div class="bp-chips">${PARTS.map((p, i) => `<button class="bp-chip${i === active ? ' active' : ''}${s.seen.indexOf(p.k) >= 0 ? ' learned' : ''}" data-i="${i}">${p.emoji} ${esc(p.en)}</button>`).join('')}</div>`;
    }

    // ----- Learn -----
    function renderLearn(speak) {
      const p = PARTS[pos];
      body.innerHTML = `
        <div class="bp-stage">
          <div class="bp-fig">${figure()}</div>
          <div class="ab-card bp-card${s.seen.indexOf(p.k) >= 0 ? ' learned' : ''}">
            <div class="ab-count">${pos + 1} / ${PARTS.length}</div>
            <div class="bp-en">${p.emoji} ${esc(p.en)}</div>
            <div class="bp-other"><span class="bp-l"><small>Urdu</small><span lang="ur" dir="rtl">${p.ur}</span></span><span class="bp-l"><small>Arabic</small><span lang="ar" dir="rtl">${p.ar}</span></span></div>
            <div class="an-line">${esc(p.line)}</div>
            <div class="an-btns">
              <button class="ab-listen an-sound" id="bp-en">🔊 English</button>
              <button class="ab-listen an-voice" id="bp-ur">🗣 اردو</button>
              <button class="ab-listen an-voice" id="bp-ar">🗣 عربي</button>
            </div>
            <div class="ab-nav">
              <button class="ww-ctrl" id="bp-prev" ${pos === 0 ? 'disabled' : ''}>◀ Back</button>
              <button class="ww-ctrl ab-next" id="bp-next">${pos === PARTS.length - 1 ? 'Find 👆' : 'Next ▶'}</button>
            </div>
          </div>
        </div>
        <div class="bp-tip">👆 Tap the picture or a name below</div>
        ${chips(pos)}`;
      const svg = body.querySelector('.bp-svg');
      glow(svg, p);
      const go = i => { pos = i; renderLearn(true); };
      svg.addEventListener('click', ev => { const q = nearest(svgPoint(svg, ev)); if (q) go(PARTS.indexOf(q)); });
      body.querySelectorAll('.bp-chip').forEach(b => { b.onclick = () => go(parseInt(b.dataset.i, 10)); });
      body.querySelector('#bp-en').onclick = () => { meet(p); sayEn(p); };
      body.querySelector('#bp-ur').onclick = () => { meet(p); sayUr(p); };
      body.querySelector('#bp-ar').onclick = () => { meet(p); sayAr(p); };
      body.querySelector('#bp-prev').onclick = () => { if (pos > 0) go(pos - 1); };
      body.querySelector('#bp-next').onclick = () => { meet(p); if (pos < PARTS.length - 1) go(pos + 1); else show('find'); };
      if (speak) { meet(p); sayEn(p); }
      const chip = body.querySelector('.bp-chip.active');
      if (chip && chip.scrollIntoView) { try { chip.parentNode.scrollLeft = chip.offsetLeft - 40; } catch (e) {} }
    }

    // ----- Find -----
    function renderFind() {
      body.innerHTML = `
        <div class="ab-card an-start">
          <div class="ab-done-emoji">👆</div>
          <div class="ab-roman">Find it on the picture</div>
          <div class="ab-hint">Listen to the name, then tap that part of the child. ${FIND_LEN} turns. Wrong? Try again!</div>
          <div class="ab-nav"><button class="ww-ctrl ab-next" id="bp-go">▶ Start</button></div>
        </div>`;
      body.querySelector('#bp-go').onclick = () => run();

      function run() {
        const order = shuffle(PARTS).slice(0, FIND_LEN);
        let qi = 0, score = 0;
        ask();
        function ask() {
          if (!alive()) return;
          if (qi >= order.length) return finish();
          const ans = order[qi];
          let missed = false, done = false;
          body.innerHTML = `
            <div class="ab-count">Turn ${qi + 1} / ${order.length} · ⭐ ${score}</div>
            <div class="bp-q">Tap the <b>${esc(ans.en.toLowerCase())}</b> <button class="bp-q-hear" aria-label="Hear it again">🔊</button></div>
            <div class="bp-fig bp-fig-find">${figure()}</div>
            <div class="fv-msg" id="bp-msg"></div>`;
          const svg = body.querySelector('.bp-svg');
          const msg = body.querySelector('#bp-msg');
          const say = () => Audio.speak(`Tap the ${ans.en.toLowerCase()}!`, 'en');
          body.querySelector('.bp-q-hear').onclick = say;
          say();
          svg.addEventListener('click', ev => {
            if (done) return;
            const pt = svgPoint(svg, ev);
            const hit = nearest(pt);
            if (near(pt, ans, 8) || hit === ans) {
              done = true;
              if (!missed) score += 1;
              glow(svg, ans, 'good');
              meet(ans);
              Audio.correct();
              msg.className = 'fv-msg good';
              msg.innerHTML = `<div>🎉 Yes! The <b>${esc(ans.en.toLowerCase())}</b></div>
                <div class="bp-other"><span class="bp-l"><small>Urdu</small><span lang="ur" dir="rtl">${ans.ur}</span></span><span class="bp-l"><small>Arabic</small><span lang="ar" dir="rtl">${ans.ar}</span></span></div>
                <button class="ww-ctrl ab-next" id="bp-next">${qi + 1 < order.length ? 'Next ▶' : 'Finish ✓'}</button>`;
              msg.querySelector('#bp-next').onclick = () => { qi += 1; ask(); };
              setTimeout(() => { if (alive()) Audio.speak(`Yes! ${ans.line}`, 'en'); }, 350);
            } else {
              missed = true;
              Audio.wrong();
              msg.className = 'fv-msg bad';
              const t = hit ? `You tapped the ${hit.en.toLowerCase()}. Find the ${ans.en.toLowerCase()}!` : `Try again. Find the ${ans.en.toLowerCase()}!`;
              if (hit) glow(svg, hit, 'bad');
              msg.textContent = `💪 ${t}`;
              setTimeout(() => { if (alive() && !done) Audio.speak(t, 'en'); }, 250);
            }
            setTimeout(() => { try { msg.scrollIntoView({ behavior: 'smooth', block: 'nearest' }); } catch (e) {} }, 50);
          });
        }
        function finish() {
          const stars = score >= FIND_LEN ? 3 : score >= FIND_LEN - 2 ? 2 : score >= FIND_LEN / 2 ? 1 : 0;
          if (stars) { Audio.win(); Storage.addStars(stars); }
          if (score > s.best) { s.best = score; save(); }
          renderTop();
          body.innerHTML = `
            <div class="ab-card ab-done">
              <div class="ab-done-emoji">${'⭐'.repeat(stars) || '💪'}</div>
              <div class="ab-roman">${score} / ${FIND_LEN} first try</div>
              <div class="ab-hint">${stars >= 2 ? 'Amazing! You know your body.' : 'Good try! Learn the parts and play again.'}</div>
              <div class="ab-nav">
                <button class="ww-ctrl ab-next" id="bp-again">👆 Again</button>
                <button class="ww-ctrl" id="bp-learn">📖 Learn</button>
              </div>
            </div>`;
          body.querySelector('#bp-again').onclick = () => run();
          body.querySelector('#bp-learn').onclick = () => show('learn');
          setTimeout(() => { if (alive()) Audio.speak(`You got ${score} out of ${FIND_LEN}. ${stars >= 2 ? 'Amazing!' : 'Good try!'}`, 'en'); }, 600);
        }
      }
    }

    // ----- Say it -----
    function renderSay() {
      let i = 0;
      body.innerHTML = `
        <div class="sc-langs">
          <button class="sc-lang" data-l="en">English</button>
          <button class="sc-lang" data-l="ur" lang="ur">اردو</button>
          <button class="sc-lang" data-l="ar" lang="ar">عربي</button>
        </div>
        <div class="bp-stage">
          <div class="bp-fig">${figure()}</div>
          <div class="ab-card bp-card">
            <div class="ab-count" id="bp-s-count"></div>
            <div class="bp-q">What is this? Say it!</div>
            <div class="bp-say-word" id="bp-s-word"></div>
            <div class="bp-say-sub" id="bp-s-sub"></div>
            <div id="bp-s-box"></div>
            <div class="ab-nav">
              <button class="ww-ctrl" id="bp-s-prev">◀ Back</button>
              <button class="ww-ctrl ab-next" id="bp-s-next">Next ▶</button>
            </div>
          </div>
        </div>`;
      const svg = body.querySelector('.bp-svg');
      sayBox = mountSayBox(body.querySelector('#bp-s-box'), {
        host: root,
        onResult(res, t) {
          if (res.result !== 'right') return;
          const p = PARTS[i];
          const list = s.said[t.lang];
          if (list.indexOf(p.k) < 0) { list.push(p.k); Storage.addStars(1); save(); }
          meet(p);
          renderTop();
          paint();
        },
      });
      const langBtns = body.querySelectorAll('.sc-lang');
      langBtns.forEach(b => { b.onclick = () => { s.lang = b.dataset.l; save(); paint(); }; });
      svg.addEventListener('click', ev => { const q = nearest(svgPoint(svg, ev)); if (q) { i = PARTS.indexOf(q); paint(); } });
      body.querySelector('#bp-s-prev').onclick = () => { i = (i + PARTS.length - 1) % PARTS.length; paint(); };
      body.querySelector('#bp-s-next').onclick = () => { i = (i + 1) % PARTS.length; paint(); };
      paint();

      function paint() {
        const p = PARTS[i], l = s.lang;
        langBtns.forEach(b => b.classList.toggle('active', b.dataset.l === l));
        glow(svg, p);
        const word = l === 'en' ? p.en : l === 'ur' ? p.ur : p.ar;
        const done = s.said[l].indexOf(p.k) >= 0;
        body.querySelector('#bp-s-count').textContent = `${i + 1} / ${PARTS.length} · 🎤 ${s.said[l].length} said right${done ? ' · ✓' : ''}`;
        const w = body.querySelector('#bp-s-word');
        w.textContent = `${p.emoji} ${word}`;
        w.setAttribute('dir', l === 'en' ? 'ltr' : 'rtl');
        w.setAttribute('lang', l);
        body.querySelector('#bp-s-sub').textContent = l === 'en' ? '' : p.en;
        const acc = (p.acc && p.acc[l]) || [];
        sayBox.set({ lang: l, text: word, accept: acc, label: word, speak: word });
      }
    }

    show('learn');
  }
};

export const BODY_PARTS = PARTS;
