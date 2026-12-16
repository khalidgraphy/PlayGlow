// Activity 29: Say It! (Learning). A speaking game.
//   • Pick a language (English, اردو, عربي) and a set: Animals, Colours,
//     Numbers 1 to 10 or Body parts.
//   • Practise: the word and picture are shown, 🔊 Listen says it, the child
//     taps 🎤 and says it. The app checks the word (speakcheck.js).
//   • Picture quiz: 8 pictures, no word shown. The child says the name.
//     Right first time = 1 point; "Show the word" helps but gives no point.
//     1 to 3 stars.
// Progress per profile in `playglow:sayit:<profileId>` {lang, set, said{lang:[keys]}, best{lang_set:n}}.
// Copy rule: no em or en dashes.

import { Audio } from '../audio.js';
import { Storage } from '../storage.js';
import { mountSayBox } from './speakcheck.js';
import { ANIMAL_SOUND_LIST } from './animals.js';
import { BODY_PARTS } from './body.js';

const QUIZ_LEN = 8;

const ANIMAL_AR = {
  cat: ['قطة', ['قطه', 'بسة', 'قط']], dog: ['كلب'], cow: ['بقرة'], horse: ['حصان'], sheep: ['خروف', ['غنم']],
  goat: ['ماعز', ['عنز', 'معزة']], lion: ['أسد'], tiger: ['نمر'], elephant: ['فيل'], monkey: ['قرد'],
  parrot: ['ببغاء', ['ببغا']], owl: ['بومة'], bee: ['نحلة'], snake: ['ثعبان', ['حية', 'افعى']], peacock: ['طاووس', ['طاوس']],
  camel: ['جمل', ['ناقة']], frog: ['ضفدع'], duck: ['بطة', ['بط']], bird: ['طائر', ['عصفور', 'طير']],
};
const ANIMAL_EN_ACC = { cat: ['cats', 'kat'], dog: ['dogs'], cow: ['cows'], horse: ['horses'], sheep: ['ship'], goat: ['goats'],
  lion: ['lions'], tiger: ['tigers'], elephant: ['elephants'], monkey: ['monkeys'], parrot: ['parrots'], owl: ['owls'],
  bee: ['bees', 'b', 'be'], snake: ['snakes'], peacock: ['peacocks'], camel: ['camels'], frog: ['frogs'], duck: ['ducks'], bird: ['birds'] };

const SETS = {
  animals: {
    label: '🦁 Animals',
    items: ANIMAL_SOUND_LIST.map(a => ({
      k: a.k, pic: `<img src="/words/${a.k}.jpg" alt="" onerror="this.outerHTML='<span class=&quot;si-emoji&quot;>${a.emoji}</span>'">`,
      en: a.en, ur: a.ur, ar: (ANIMAL_AR[a.k] || [''])[0],
      acc: { en: ANIMAL_EN_ACC[a.k] || [], ar: (ANIMAL_AR[a.k] || [])[1] || [] },
    })).filter(x => x.ar),
  },
  colours: {
    label: '🎨 Colours',
    items: [
      ['red', 'Red', 'سرخ', 'أحمر', '#E53935', { en: ['read', 'rid'], ur: ['لال'] }],
      ['blue', 'Blue', 'نیلا', 'أزرق', '#1E88E5', { en: ['blew'] }],
      ['green', 'Green', 'ہرا', 'أخضر', '#43A047', {}],
      ['yellow', 'Yellow', 'پیلا', 'أصفر', '#FDD835', {}],
      ['orange', 'Orange', 'نارنجی', 'برتقالي', '#FB8C00', { ur: ['اورنج'] }],
      ['pink', 'Pink', 'گلابی', 'وردي', '#EC6FA8', { ar: ['زهري'] }],
      ['purple', 'Purple', 'جامنی', 'بنفسجي', '#8E44AD', { ur: ['بینگنی'] }],
      ['black', 'Black', 'کالا', 'أسود', '#222222', {}],
      ['white', 'White', 'سفید', 'أبيض', '#FFFFFF', { en: ['wite'] }],
      ['brown', 'Brown', 'بھورا', 'بني', '#7B4A2A', {}],
    ].map(([k, en, ur, ar, c, acc]) => ({ k, en, ur, ar, acc, pic: `<span class="si-swatch" style="background:${c}"></span>` })),
  },
  numbers: {
    label: '🔢 Numbers',
    items: [
      ['One', 'ایک', 'واحد', ['won'], [], ['وحده']], ['Two', 'دو', 'اثنان', ['to', 'too'], [], ['اثنين', 'ثنين']],
      ['Three', 'تین', 'ثلاثة', ['tree'], [], ['ثلاثه', 'تلاتة']], ['Four', 'چار', 'أربعة', ['for', 'fore'], [], ['اربعه']],
      ['Five', 'پانچ', 'خمسة', [], [], ['خمسه']], ['Six', 'چھ', 'ستة', ['sicks'], ['چھے'], ['سته']],
      ['Seven', 'سات', 'سبعة', [], [], ['سبعه']], ['Eight', 'آٹھ', 'ثمانية', ['ate'], [], ['ثمانيه', 'تمانية']],
      ['Nine', 'نو', 'تسعة', ['nein'], [], ['تسعه']], ['Ten', 'دس', 'عشرة', ['tin'], [], ['عشره']],
    ].map(([en, ur, ar, ae, au, aa], i) => {
      const n = String(i + 1), ad = '٠١٢٣٤٥٦٧٨٩', ud = '۰۱۲۳۴۵۶۷۸۹';
      const loc = s => n.split('').map(d => s[+d]).join('');
      return { k: 'n' + n, en, ur, ar, pic: `<span class="si-num">${n}</span>`,
        acc: { en: [n].concat(ae), ur: [n, loc(ud), loc(ad)].concat(au), ar: [n, loc(ad), loc(ud)].concat(aa) } };
    }),
  },
  body: {
    label: '🧍 Body',
    items: BODY_PARTS.map(p => ({ k: p.k, en: p.en, ur: p.ur, ar: p.ar, acc: p.acc || {}, pic: `<span class="si-emoji">${p.emoji}</span>` })),
  },
};
const LANG_NAME = { en: 'English', ur: 'اردو', ar: 'عربي' };

function esc(str) {
  return String(str).replace(/[&<>"']/g, c => ({ '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;', "'": '&#39;' }[c]));
}
function shuffle(arr) {
  const a = arr.slice();
  for (let i = a.length - 1; i > 0; i--) { const j = Math.floor(Math.random() * (i + 1)); [a[i], a[j]] = [a[j], a[i]]; }
  return a;
}
const word = (it, l) => (l === 'en' ? it.en : l === 'ur' ? it.ur : it.ar);
const target = (it, l) => ({ lang: l, text: word(it, l), accept: (it.acc && it.acc[l]) || [], label: word(it, l) });

export const sayIt = {
  id: 29,
  name: 'Say It!',
  emoji: '🎤',
  desc: 'Speak English, Urdu and Arabic words, the app listens',
  ageHint: 'Age 4+',
  custom: true,
  guide: 'Pick a language and a set. Tap 🔊 to hear the word, then tap 🎤 and say it. The app tells you if it heard the right word. Picture quiz: say the name of each picture. A grown-up turns the microphone on once.',

  start(stage) {
    const key = () => `playglow:sayit:${Storage.getActiveProfile()?.id || 'anon'}`;
    function load() {
      let s;
      try { s = JSON.parse(localStorage.getItem(key()) || '{}') || {}; } catch (e) { s = {}; }
      s.lang = LANG_NAME[s.lang] ? s.lang : 'en';
      s.set = SETS[s.set] ? s.set : 'animals';
      if (!s.said || typeof s.said !== 'object') s.said = {};
      if (!s.best || typeof s.best !== 'object') s.best = {};
      return s;
    }
    function save() { try { localStorage.setItem(key(), JSON.stringify(s)); } catch (e) {} }
    const s = load();
    const saidList = () => (s.said[s.lang] = s.said[s.lang] || []);
    const total = () => Object.keys(SETS).reduce((n, k) => n + SETS[k].items.length, 0);

    stage.innerHTML = `
      <div class="si-root">
        <div class="ab-progress-row">
          <span class="ab-progress-text" id="si-ptext"></span>
          <span class="ab-streak" id="si-best"></span>
        </div>
        <div class="ab-bar"><div class="ab-bar-fill" id="si-bar"></div></div>
        <div class="sc-langs">${Object.keys(LANG_NAME).map(l => `<button class="sc-lang" data-l="${l}" lang="${l}">${LANG_NAME[l]}</button>`).join('')}</div>
        <div class="si-sets">${Object.keys(SETS).map(k => `<button class="si-set" data-k="${k}">${SETS[k].label}</button>`).join('')}</div>
        <div class="ab-tabs si-tabs2">
          <button class="ab-tab" data-view="practice">🗣 Practise</button>
          <button class="ab-tab" data-view="quiz">🖼 Picture quiz</button>
        </div>
        <div class="ab-body" id="si-body"></div>
      </div>`;
    const root = stage.querySelector('.si-root');
    const body = stage.querySelector('#si-body');
    const alive = () => document.body.contains(root);
    let view = 'practice', box = null, pos = 0;

    stage.querySelectorAll('.sc-lang').forEach(b => { b.onclick = () => { s.lang = b.dataset.l; save(); show(view); }; });
    stage.querySelectorAll('.si-set').forEach(b => { b.onclick = () => { s.set = b.dataset.k; pos = 0; save(); show(view); }; });
    stage.querySelectorAll('.ab-tab').forEach(b => { b.onclick = () => show(b.dataset.view); });

    function renderTop() {
      const n = saidList().length;
      stage.querySelector('#si-ptext').textContent = `🎤 ${n} / ${total()} words said in ${LANG_NAME[s.lang]}`;
      const b = s.best[`${s.lang}_${s.set}`];
      stage.querySelector('#si-best').textContent = b ? `🏆 ${b}/${QUIZ_LEN}` : '';
      stage.querySelector('#si-bar').style.width = `${Math.round(100 * n / total())}%`;
      stage.querySelectorAll('.sc-lang').forEach(x => x.classList.toggle('active', x.dataset.l === s.lang));
      stage.querySelectorAll('.si-set').forEach(x => x.classList.toggle('active', x.dataset.k === s.set));
    }
    function credit(it) {
      const list = saidList(), id = `${s.set}:${it.k}`;
      if (list.indexOf(id) < 0) { list.push(id); Storage.addStars(1); save(); }
      renderTop();
    }

    function show(v) {
      view = v;
      if (box) { box.stop(); box = null; }
      Audio.stop();
      stage.querySelectorAll('.ab-tab').forEach(b => b.classList.toggle('active', b.dataset.view === v));
      renderTop();
      if (v === 'quiz') renderQuiz(); else renderPractice();
    }

    function card(inner) {
      return `<div class="ab-card si-card">${inner}<div id="si-box"></div></div>`;
    }

    function renderPractice() {
      const items = SETS[s.set].items;
      if (pos >= items.length) pos = 0;
      body.innerHTML = card(`
        <div class="ab-count" id="si-count"></div>
        <div class="si-pic" id="si-pic"></div>
        <div class="si-word" id="si-word"></div>
        <div class="si-sub" id="si-sub"></div>`) + `
        <div class="ab-nav">
          <button class="ww-ctrl" id="si-prev">◀ Back</button>
          <button class="ww-ctrl ab-next" id="si-next">Next ▶</button>
        </div>`;
      box = mountSayBox(body.querySelector('#si-box'), {
        host: root,
        onResult(res) { if (res.result === 'right') { credit(items[pos]); paint(); } },
      });
      body.querySelector('#si-prev').onclick = () => { pos = (pos + items.length - 1) % items.length; paint(); };
      body.querySelector('#si-next').onclick = () => { pos = (pos + 1) % items.length; paint(); };
      paint();
      function paint() {
        const it = items[pos], l = s.lang;
        const done = saidList().indexOf(`${s.set}:${it.k}`) >= 0;
        body.querySelector('#si-count').textContent = `${pos + 1} / ${items.length}${done ? ' · ✓ said right' : ''}`;
        body.querySelector('#si-pic').innerHTML = it.pic;
        const w = body.querySelector('#si-word');
        w.textContent = word(it, l);
        w.setAttribute('dir', l === 'en' ? 'ltr' : 'rtl');
        w.setAttribute('lang', l);
        body.querySelector('#si-sub').textContent = l === 'en' ? '' : it.en;
        box.set(target(it, l));
      }
    }

    function renderQuiz() {
      body.innerHTML = `
        <div class="ab-card an-start">
          <div class="ab-done-emoji">🖼</div>
          <div class="ab-roman">Say the picture</div>
          <div class="ab-hint">${QUIZ_LEN} pictures. Tap 🎤 and say the name in ${esc(LANG_NAME[s.lang])}. Stuck? Tap "Show the word".</div>
          <div class="ab-nav"><button class="ww-ctrl ab-next" id="si-go">▶ Start</button></div>
        </div>`;
      body.querySelector('#si-go').onclick = run;

      function run() {
        const l = s.lang, setKey = s.set;
        const order = shuffle(SETS[setKey].items).slice(0, QUIZ_LEN);
        let qi = 0, score = 0;
        ask();
        function ask() {
          if (!alive()) return;
          if (box) { box.stop(); box = null; }
          if (qi >= order.length) return finish();
          const it = order[qi];
          let helped = false, missed = false, solved = false;
          body.innerHTML = card(`
            <div class="ab-count">Picture ${qi + 1} / ${order.length} · ⭐ ${score}</div>
            <div class="si-pic">${it.pic}</div>
            <div class="si-q">What is this? Say it in ${esc(LANG_NAME[l])}!</div>
            <div class="si-word" id="si-word" hidden></div>
            <button class="ww-ctrl si-show" id="si-show">👀 Show the word</button>`) + `
            <div class="ab-nav">
              <button class="ww-ctrl" id="si-skip">Skip ▶</button>
            </div>`;
          box = mountSayBox(body.querySelector('#si-box'), {
            host: root,
            onResult(res) {
              if (solved) return;
              if (res.result !== 'right') { missed = true; return; }
              solved = true;
              if (!helped && !missed) score += 1;
              credit(it);
              showWord();
              const sk = body.querySelector('#si-skip');
              sk.textContent = qi + 1 < order.length ? 'Next ▶' : 'Finish ✓';
              sk.classList.add('ab-next');
            },
          });
          const t = target(it, l);
          box.set(t);
          // The 🔊 Listen button gives the word away, so it counts as help.
          const hear = body.querySelector('.sc-hear');
          if (hear) hear.addEventListener('click', () => { helped = true; showWord(); });
          function showWord() {
            const w = body.querySelector('#si-word');
            w.hidden = false;
            w.textContent = word(it, l);
            w.setAttribute('dir', l === 'en' ? 'ltr' : 'rtl');
            const sb = body.querySelector('#si-show');
            if (sb) sb.remove();
          }
          body.querySelector('#si-show').onclick = () => { helped = true; showWord(); box.hear(); };
          body.querySelector('#si-skip').onclick = () => { qi += 1; ask(); };
        }
        function finish() {
          const stars = score >= QUIZ_LEN ? 3 : score >= QUIZ_LEN - 2 ? 2 : score >= QUIZ_LEN / 2 ? 1 : 0;
          if (stars) { Audio.win(); Storage.addStars(stars); }
          const bk = `${l}_${setKey}`;
          if (score > (s.best[bk] || 0)) { s.best[bk] = score; save(); }
          renderTop();
          body.innerHTML = `
            <div class="ab-card ab-done">
              <div class="ab-done-emoji">${'⭐'.repeat(stars) || '💪'}</div>
              <div class="ab-roman">${score} / ${QUIZ_LEN} said by yourself</div>
              <div class="ab-hint">${stars >= 2 ? 'Wonderful speaking!' : 'Good practice! Try Practise mode, then play again.'}</div>
              <div class="ab-nav">
                <button class="ww-ctrl ab-next" id="si-again">🖼 Again</button>
                <button class="ww-ctrl" id="si-prac">🗣 Practise</button>
              </div>
            </div>`;
          body.querySelector('#si-again').onclick = run;
          body.querySelector('#si-prac').onclick = () => show('practice');
          setTimeout(() => { if (alive()) Audio.speak(`You said ${score} out of ${QUIZ_LEN} by yourself. ${stars >= 2 ? 'Wonderful!' : 'Good practice!'}`, 'en'); }, 600);
        }
      }
    }

    show('practice');
  }
};
