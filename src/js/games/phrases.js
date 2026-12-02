// Activity 22: Talk Time (Learning). Everyday phrases in English and Urdu,
// with Arabic where kids in the UAE and Pakistan use it.
//   • Learn: one phrase at a time. The voice reads it and the word being read
//     lights up (yellow glow), like karaoke. Tap any word to hear just that
//     word. English, then Urdu (with Roman Urdu), then Arabic when there is one.
//     🐢 Slow voice, 🔁 Auto (plays every phrase in a row), category chips.
//   • List: every phrase in the chosen category, tap one to learn it.
//   • Play: 🎯 Match (hear a phrase, pick its meaning) and 🧩 Build it (tap the
//     English words in the right order).
// Highlight timing: uses the speech engine's word "boundary" events when the
// phone sends them; otherwise an estimate from word length and voice speed.
// Progress per profile in `playglow:phr:<pid>` {seen[], match, build, me};
// settings (slow) in `playglow:phr:settings`.
// About me starts with a "my name and age" card. Once filled in, the group
// opens with the kid's own phrases ("Hello! My name is Ali.", their real age)
// and praise uses their name. `me` = {name, nameUr (optional), age}.

import { Audio } from '../audio.js';
import { Storage } from '../storage.js';
import { PHRASE_CATS } from './phrases_data.js';
import { toDevanagari } from '../urduVoice.js';

const ALL = [];
PHRASE_CATS.forEach(c => c.items.forEach((r, i) => {
  ALL.push({ id: c.key + i, cat: c.key, en: r[0], ur: r[1], ro: r[2], hi: r[3], ar: r[4] || '' });
}));
const CAT = {};
PHRASE_CATS.forEach(c => { CAT[c.key] = c; });
const IDS = {};
ALL.forEach(p => { IDS[p.id] = true; });

// Age words: [English, Urdu, Roman, Devanagari, Arabic with the right noun form]
const AGES = [3, 4, 5, 6, 7, 8, 9, 10, 11, 12];
const AGE_W = {
  3: ['three', 'تین', 'teen', 'तीन', 'ثلاث سنوات'],
  4: ['four', 'چار', 'chaar', 'चार', 'أربع سنوات'],
  5: ['five', 'پانچ', 'paanch', 'पाँच', 'خمس سنوات'],
  6: ['six', 'چھ', 'chhe', 'छह', 'ست سنوات'],
  7: ['seven', 'سات', 'saat', 'सात', 'سبع سنوات'],
  8: ['eight', 'آٹھ', 'aath', 'आठ', 'ثماني سنوات'],
  9: ['nine', 'نو', 'nau', 'नौ', 'تسع سنوات'],
  10: ['ten', 'دس', 'das', 'दस', 'عشر سنوات'],
  11: ['eleven', 'گیارہ', 'gyarah', 'ग्यारह', 'إحدى عشرة سنة'],
  12: ['twelve', 'بارہ', 'barah', 'बारह', 'اثنتا عشرة سنة'],
};
const URDU_CH = /[\u0600-\u06FF\u0750-\u077F\uFB50-\uFDFF\uFE70-\uFEFF]/;

// The kid's own phrases. Urdu and Arabic lines use the Urdu spelling of the
// name when given, else the typed name. 'my_age' stands in for the sample
// "I am five years old." (me0) and counts as it for progress.
function personal(me) {
  const n = me.name, u = me.nameUr || me.name, h = me.nameUr ? toDevanagari(me.nameUr) : me.name;
  const a = AGE_W[me.age];
  const out = [{ id: 'my_name', cat: 'me', mine: true, en: `Hello! My name is ${n}.`, ur: `ہیلو! میرا نام ${u} ہے۔`,
    ro: `Hello! Mera naam ${n} hai.`, hi: `हैलो! मेरा नाम ${h} है.`, ar: `مرحبا! اسمي ${u}.` }];
  if (a) out.push({ id: 'my_age', base: 'me0', cat: 'me', mine: true, en: `I am ${a[0]} years old.`, ur: `میری عمر ${a[1]} سال ہے۔`,
    ro: `Meri umar ${a[2]} saal hai.`, hi: `मेरी उम्र ${a[3]} साल है.`, ar: `عمري ${a[4]}.` });
  out.push({ id: 'my_meet', cat: 'me', mine: true, en: `I am ${n}. Nice to meet you!`, ur: `میں ${u} ہوں۔ آپ سے مل کر خوشی ہوئی!`,
    ro: `Main ${n} hoon. Aap se mil kar khushi hui!`, hi: `मैं ${h} हूँ. आप से मिल कर ख़ुशी हुई!`, ar: `أنا ${u}. تشرفت بمعرفتك!` });
  return out;
}
function cleanName(v) {
  const t = String(v || '').replace(/[<>"&{}\[\]0-9@#$%^*_=+|\\/~`;:!?.,()]/g, ' ').replace(/\s+/g, ' ').trim().slice(0, 24);
  return t.split(' ').map(w => (URDU_CH.test(w) ? w : w.charAt(0).toUpperCase() + w.slice(1))).join(' ');
}
function cleanUrdu(v) {
  return String(v || '').replace(/[^\u0600-\u06FF\u0750-\u077F\uFB50-\uFDFF\uFE70-\uFEFF\s]/g, ' ').replace(/[\u060C\u061B\u061F\u06D4]/g, ' ')
    .replace(/\s+/g, ' ').trim().slice(0, 24);
}

const MATCH_LEN = 10;
const BUILD_LEN = 8;
const PRAISE = ['Well done!', 'Great job!', 'Super!', 'You got it!', 'Excellent!', 'Shabash!'];
const TRY = ['Try again!', 'Not this one. Try again!', 'Look again, you can do it!'];

function esc(str) {
  return String(str).replace(/[&<>"']/g, c => ({ '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;', "'": '&#39;' }[c]));
}
function shuffle(arr) {
  const a = arr.slice();
  for (let i = a.length - 1; i > 0; i--) { const j = Math.floor(Math.random() * (i + 1)); [a[i], a[j]] = [a[j], a[i]]; }
  return a;
}
const pick = arr => arr[Math.floor(Math.random() * arr.length)];
const words = t => String(t).split(/\s+/).filter(Boolean);
const bare = w => String(w).replace(/[.,!?؟۔،;:"()]/g, '');
const norm = w => bare(w).toLowerCase();
const spans = t => words(t).map((w, i) => `<span class="ph-w" data-i="${i}">${esc(w)}</span>`).join(' ');

export const talkTime = {
  id: 22,
  name: 'Talk Time',
  emoji: '💬',
  desc: `${ALL.length} everyday phrases in English and Urdu`,
  ageHint: 'Age 3+',
  custom: true,
  guide: 'Learn: hear everyday phrases in English and Urdu (and Arabic for some). Watch the yellow glow move as each word is read. Tap any word to hear it alone. Play: match the meaning, or build the sentence word by word.',

  start(stage) {
    const pid = () => (Storage.getActiveProfile() && Storage.getActiveProfile().id) || 'anon';
    const key = () => `playglow:phr:${pid()}`;
    function load() {
      let s;
      try { s = JSON.parse(localStorage.getItem(key()) || '{}') || {}; } catch (e) { s = {}; }
      if (!Array.isArray(s.seen)) s.seen = [];
      s.seen = s.seen.filter(id => ALL.some(p => p.id === id));
      s.match = s.match || 0;
      s.build = s.build || 0;
      if (!s.me || typeof s.me !== 'object' || !s.me.name) delete s.me;
      return s;
    }
    function save() { try { localStorage.setItem(key(), JSON.stringify(s)); } catch (e) {} }
    let cfg;
    try { cfg = JSON.parse(localStorage.getItem('playglow:phr:settings') || '{}') || {}; } catch (e) { cfg = {}; }
    function saveCfg() { try { localStorage.setItem('playglow:phr:settings', JSON.stringify(cfg)); } catch (e) {} }

    const s = load();
    let cat = 'all';
    let pos = 0;
    let view = 'learn';
    let auto = false;
    let tok = 0;            // bumps on every new read or stop; old callbacks check it
    const timers = [];
    let watchdog = null;
    let meLater = false;    // tapped "Later" on the name and age card this visit

    stage.innerHTML = `
      <div class="an-root ph-root">
        <div class="ph-hello" id="ph-hello"></div>
        <div class="ab-progress-row">
          <span class="ab-progress-text" id="ph-ptext"></span>
          <span class="ab-streak" id="ph-best"></span>
        </div>
        <div class="ab-bar"><div class="ab-bar-fill" id="ph-bar"></div></div>
        <div class="ab-tabs">
          <button class="ab-tab" data-view="learn">📖 Learn</button>
          <button class="ab-tab" data-view="list">📜 List</button>
          <button class="ab-tab" data-view="play">🎯 Play</button>
        </div>
        <div class="ph-cats" id="ph-cats">
          <button class="fv-chip" data-c="all">🌈 All</button>
          ${PHRASE_CATS.map(c => `<button class="fv-chip" data-c="${c.key}">${c.emoji} ${esc(c.label)}</button>`).join('')}
        </div>
        <div class="ab-body" id="ph-body"></div>
      </div>`;
    const root = stage.querySelector('.ph-root');
    const body = stage.querySelector('#ph-body');
    const chips = stage.querySelector('#ph-cats');
    const alive = () => document.body.contains(root);
    function list() {
      const base = ALL.filter(p => cat === 'all' || p.cat === cat);
      if (!s.me || (cat !== 'all' && cat !== 'me')) return base;
      const mine = personal(s.me);
      const out = base.filter(p => !mine.some(m => m.base === p.id));
      let at = -1;
      for (let k = 0; k < out.length; k++) if (out[k].cat === 'me') { at = k; break; }
      out.splice(at < 0 ? 0 : at, 0, ...mine);
      return out;
    }
    const seen = p => s.seen.indexOf(p.base || p.id) >= 0;
    const meet = p => {
      const id = p.base || p.id;
      if (IDS[id] && s.seen.indexOf(id) < 0) { s.seen.push(id); save(); renderTop(); }
    };
    function kidName() {
      if (s.me && s.me.name) return s.me.name;
      const pr = Storage.getActiveProfile();
      return (pr && pr.name) || '';
    }
    function cheer() {
      const pr = pick(PRAISE), n = kidName();
      return n && Math.random() < 0.6 ? pr.replace(/!$/, `, ${n}!`) : pr;
    }
    const rate = () => (cfg.slow ? 0.6 : 0.85);

    stage.querySelectorAll('.ab-tab').forEach(b => { b.onclick = () => { halt(); show(b.dataset.view); }; });
    chips.querySelectorAll('.fv-chip').forEach(b => {
      b.onclick = () => { halt(); cat = b.dataset.c; pos = 0; show(view); };
    });

    show('learn');   // after every const above (TDZ)

    function renderTop() {
      const n = kidName();
      stage.querySelector('#ph-hello').textContent = n ? `👋 Salam, ${n}!` : '';
      stage.querySelector('#ph-ptext').textContent = `💬 ${s.seen.length} / ${ALL.length} phrases`;
      const best = [];
      if (s.match) best.push(`🎯 ${s.match}/${MATCH_LEN}`);
      if (s.build) best.push(`🧩 ${s.build}/${BUILD_LEN}`);
      stage.querySelector('#ph-best').textContent = best.length ? `🏆 ${best.join(' ')}` : '';
      stage.querySelector('#ph-bar').style.width = `${Math.round(100 * s.seen.length / ALL.length)}%`;
    }
    function show(v) {
      view = v;
      stage.querySelectorAll('.ab-tab').forEach(b => b.classList.toggle('active', b.dataset.view === v));
      chips.querySelectorAll('.fv-chip').forEach(b => b.classList.toggle('active', b.dataset.c === cat));
      const act = chips.querySelector('.fv-chip.active');
      if (act) { try { chips.scrollLeft = act.offsetLeft - chips.clientWidth / 2 + act.clientWidth / 2; } catch (e) {} }
      renderTop();
      if (v === 'learn') renderCard(false);
      else if (v === 'list') renderList();
      else renderPlayMenu();
    }

    // ---------- read along ----------
    function clearTimers() {
      while (timers.length) clearTimeout(timers.pop());
      if (watchdog) { clearTimeout(watchdog); watchdog = null; }
    }
    function halt() {
      tok += 1;
      clearTimers();
      setAuto(false);
      Audio.stop();
      body.querySelectorAll('.ph-w').forEach(e => { e.classList.remove('hl'); e.classList.remove('said'); });
      body.querySelectorAll('.ph-line').forEach(e => e.classList.remove('playing'));
    }
    function setAuto(on) {
      auto = on;
      const b = body.querySelector('#ph-auto');
      if (b) { b.classList.toggle('on', on); b.textContent = on ? '⏹ Stop' : '🔁 Auto'; }
    }

    // Read `text` in `lang` and glow each word of lineEl as it is spoken.
    // `then` runs after the end. Works without speech too (glow only).
    function sing(lineEl, text, lang, alt, then) {
      clearTimers();
      tok += 1;
      const my = tok;
      const els = lineEl ? Array.prototype.slice.call(lineEl.querySelectorAll('.ph-w')) : [];
      body.querySelectorAll('.ph-w').forEach(e => { e.classList.remove('hl'); e.classList.remove('said'); });
      if (lineEl) lineEl.classList.add('playing');
      let started = false, ended = false, viaBoundary = false;
      const res = Audio.speakTracked(text, lang, { alt, rate: rate(), onStart: begin, onBoundary: boundary, onEnd: finish });
      const spoken = (res && res.spoken) || text;
      const sw = [], starts = [];
      const re = /\S+/g;
      let m;
      while ((m = re.exec(spoken))) { sw.push(m[0]); starts.push(m.index); }
      // Spoken word i -> range of shown words. Same count: one to one. Else spread
      // evenly, so "मिलेंगे" (one Hindi word) lights both "ملیں گے".
      const map = i => {
        const S = Math.max(1, sw.length), E = els.length;
        if (S === E) return [i, i];
        const a = Math.floor(i * E / S);
        return [a, Math.max(a, Math.floor((i + 1) * E / S) - 1)];
      };
      const f = 0.85 / rate();
      const durs = sw.map(w => (210 + 72 * bare(w).length + (/[.,!?؟۔،]$/.test(w) ? 260 : 0)) * f);
      const est = durs.reduce((a, b) => a + b, 0);

      function mark(r) {
        els.forEach((e, k) => { e.classList.toggle('hl', k >= r[0] && k <= r[1]); e.classList.toggle('said', k < r[0]); });
      }
      function begin() {
        if (my !== tok || started) return;
        started = true;
        if (viaBoundary) return;
        let t = 0;
        durs.forEach((d, i) => {
          timers.push(setTimeout(() => { if (my === tok && !viaBoundary && !ended) mark(map(i)); }, t));
          t += d;
        });
        if (!res) timers.push(setTimeout(finish, t + 200));   // no speech engine: glow only
      }
      function boundary(ci, name) {
        if (my !== tok || ended || name === 'sentence') return;
        if (!viaBoundary) { viaBoundary = true; while (timers.length) clearTimeout(timers.pop()); }
        let idx = 0;
        for (let k = 0; k < starts.length; k++) if (starts[k] <= ci) idx = k;
        mark(map(idx));
      }
      function finish() {
        if (my !== tok || ended) return;
        ended = true;
        while (timers.length) clearTimeout(timers.pop());
        if (watchdog) { clearTimeout(watchdog); watchdog = null; }
        mark([els.length, els.length]);
        if (lineEl) lineEl.classList.remove('playing');
        if (then) timers.push(setTimeout(() => { if (my === tok && alive()) then(); }, 450));
      }
      if (!res) begin();
      else timers.push(setTimeout(() => { if (!started) begin(); }, 1200));
      watchdog = setTimeout(finish, est * 1.8 + 4500);
    }

    function sayWord(lineEl, idx, lang, p) {
      halt();
      const w = words(lang === 'en' ? p.en : lang === 'ur' ? p.ur : p.ar);
      const el = lineEl.querySelectorAll('.ph-w')[idx];
      if (!el) return;
      let alt = '';
      if (lang === 'ur') {
        const hw = words(p.hi);
        alt = hw.length === w.length ? bare(hw[idx]) : '';
      }
      el.classList.add('hl');
      const my = tok;
      Audio.speakTracked(bare(w[idx]), lang, { alt: alt || undefined, rate: rate(), onEnd: () => { if (my === tok) el.classList.remove('hl'); } });
      timers.push(setTimeout(() => { if (my === tok) el.classList.remove('hl'); }, 1800));
    }

    // ---------- Learn ----------
    function renderCard(speak, autoGo) {
      if (cat === 'me' && !s.me && !meLater) { renderMeForm(); return; }
      const L = list();
      if (pos >= L.length) pos = 0;
      const p = L[pos];
      const c = CAT[p.cat];
      const strip = (cat === 'me' || p.mine) ? `<div class="ph-me-strip">${s.me
        ? `<span>🪪 <b>${esc(s.me.name)}</b>${s.me.age ? ` · ${s.me.age} years` : ''}</span><button class="fv-chip" id="ph-me-edit">✏️ Change</button>`
        : '<button class="fv-chip" id="ph-me-edit">🪪 Add my name and age</button>'}</div>` : '';
      body.innerHTML = `${strip}
        <div class="ab-card ph-card${seen(p) ? ' learned' : ''}${p.mine ? ' mine' : ''}">
          <div class="ab-count">${c.emoji} ${esc(c.label)} · ${pos + 1} / ${L.length}${p.mine ? ' · 🌟 About you' : ''}${seen(p) ? ' · ✓' : ''}</div>
          <div class="ph-block ph-en-b">
            <div class="ph-lbl">English</div>
            <div class="ph-line ph-en" id="ph-en" lang="en">${spans(p.en)}</div>
          </div>
          <div class="ph-block ph-ur-b">
            <div class="ph-lbl">اردو</div>
            <div class="ph-line ph-ur" id="ph-ur" lang="ur" dir="rtl">${spans(p.ur)}</div>
            <div class="ph-ro">${esc(p.ro)}</div>
          </div>
          ${p.ar ? `<div class="ph-block ph-ar-b">
            <div class="ph-lbl">عربي</div>
            <div class="ph-line ph-ar" id="ph-ar" lang="ar" dir="rtl">${spans(p.ar)}</div>
          </div>` : ''}
          <div class="an-btns ph-btns">
            <button class="ab-listen an-sound" id="ph-b-en">🔊 English</button>
            <button class="ab-listen an-voice" id="ph-b-ur">🗣 اردو</button>
            ${p.ar ? '<button class="ab-listen ph-b-ar" id="ph-b-ar">🔊 عربي</button>' : ''}
            <button class="ab-listen ph-b-all" id="ph-b-all">▶ All</button>
          </div>
        </div>
        <div class="ph-opts">
          <button class="fv-chip${cfg.slow ? ' active' : ''}" id="ph-slow">🐢 Slow</button>
          <button class="fv-chip ph-auto${auto ? ' on' : ''}" id="ph-auto">${auto ? '⏹ Stop' : '🔁 Auto'}</button>
        </div>
        <div class="ab-nav">
          <button class="ww-ctrl" id="ph-prev" ${pos === 0 ? 'disabled' : ''}>◀ Back</button>
          <button class="ww-ctrl ab-next" id="ph-next">${pos === L.length - 1 ? 'Play 🎯' : 'Next ▶'}</button>
        </div>`;
      const meEdit = body.querySelector('#ph-me-edit');
      if (meEdit) meEdit.onclick = () => { halt(); renderMeForm(); };
      const enL = body.querySelector('#ph-en');
      const urL = body.querySelector('#ph-ur');
      const arL = body.querySelector('#ph-ar');
      const readEn = then => { meet(p); sing(enL, p.en, 'en', '', then); };
      const readUr = then => { meet(p); sing(urL, p.ur, 'ur', p.hi, then); };
      const readAr = then => { sing(arL, p.ar, 'ar', '', then); };
      function readAll(then) {
        readEn(() => readUr(() => { if (p.ar) readAr(then); else if (then) then(); }));
      }
      body.querySelector('#ph-b-en').onclick = () => { setAuto(false); readEn(); };
      body.querySelector('#ph-b-ur').onclick = () => { setAuto(false); readUr(); };
      if (p.ar) body.querySelector('#ph-b-ar').onclick = () => { setAuto(false); readAr(); };
      body.querySelector('#ph-b-all').onclick = () => { setAuto(false); readAll(); };
      [[enL, 'en'], [urL, 'ur'], [arL, 'ar']].forEach(([line, lang]) => {
        if (!line) return;
        line.querySelectorAll('.ph-w').forEach(w => {
          w.onclick = () => { if (lang !== 'ar') meet(p); sayWord(line, parseInt(w.dataset.i, 10), lang, p); };
        });
      });
      body.querySelector('#ph-slow').onclick = e => {
        cfg.slow = !cfg.slow; saveCfg();
        e.currentTarget.classList.toggle('active', !!cfg.slow);
      };
      body.querySelector('#ph-auto').onclick = () => {
        if (auto) { halt(); return; }
        setAuto(true);
        playAuto();
      };
      body.querySelector('#ph-prev').onclick = () => { if (pos > 0) { const a = auto; halt(); pos -= 1; renderCard(!a, a); } };
      body.querySelector('#ph-next').onclick = () => {
        const a = auto;
        halt();
        meet(p);
        if (pos < L.length - 1) { pos += 1; renderCard(!a, a); } else show('play');
      };
      // Auto: English, Urdu, Arabic, then the next phrase, until Stop or the end.
      function playAuto() {
        readAll(() => {
          if (!auto || !alive()) return;
          if (pos < L.length - 1) {
            timers.push(setTimeout(() => {
              if (!auto || !alive() || view !== 'learn') return;
              pos += 1;
              renderCard(false, true);
            }, 700));
          } else setAuto(false);
        });
      }
      if (autoGo) { setAuto(true); playAuto(); }
      else if (speak) readEn();
    }

    // ---------- My name and age (start of About me) ----------
    function renderMeForm() {
      const prof = Storage.getActiveProfile() || {};
      const cur = s.me || {};
      let age = cur.age || parseInt(prof.age, 10) || 0;
      if (AGES.indexOf(age) < 0) age = 0;
      body.innerHTML = `
        <div class="ab-card ph-me">
          <div class="ph-me-emoji">🪪</div>
          <div class="ph-me-t">All about me!</div>
          <div class="ab-hint">Add your name and age, and your phrases will talk about you.</div>
          <label class="ph-me-lbl" for="ph-me-name">My name</label>
          <input id="ph-me-name" class="ph-me-in" type="text" maxlength="24" autocomplete="off" autocapitalize="words" placeholder="Type your name" value="${esc(cur.name || prof.name || '')}">
          <label class="ph-me-lbl" for="ph-me-ur">My name in Urdu <span>(optional, a grown up can help)</span></label>
          <input id="ph-me-ur" class="ph-me-in ph-me-ur" type="text" dir="rtl" lang="ur" maxlength="24" autocomplete="off" placeholder="مثلاً: علی" value="${esc(cur.nameUr || '')}">
          <div class="ph-me-lbl">My age</div>
          <div class="ph-me-ages">${AGES.map(a => `<button class="ph-me-age${a === age ? ' on' : ''}" data-a="${a}">${a}</button>`).join('')}</div>
          <div class="fv-msg" id="ph-me-msg"></div>
          <div class="ab-nav">
            <button class="ww-ctrl ab-next" id="ph-me-save">✨ Make my phrases</button>
            <button class="ww-ctrl" id="ph-me-skip">${s.me ? 'Cancel' : 'Later'}</button>
          </div>
        </div>`;
      const msg = body.querySelector('#ph-me-msg');
      body.querySelectorAll('.ph-me-age').forEach(b => {
        b.onclick = () => {
          age = parseInt(b.dataset.a, 10);
          body.querySelectorAll('.ph-me-age').forEach(x => x.classList.toggle('on', x === b));
          Audio.stop();
          Audio.speak(String(age), 'en');
        };
      });
      body.querySelector('#ph-me-skip').onclick = () => { meLater = true; renderCard(false); };
      body.querySelector('#ph-me-save').onclick = () => {
        const name = cleanName(body.querySelector('#ph-me-name').value);
        let nameUr = cleanUrdu(body.querySelector('#ph-me-ur').value);
        if (!name) { msgBad(msg); msg.textContent = '✏️ Type your name first'; return; }
        if (!age) { msgBad(msg); msg.textContent = '👆 Tap your age'; return; }
        if (!nameUr && URDU_CH.test(name)) nameUr = name;
        s.me = { name, nameUr, age };
        save();
        meLater = false;
        renderTop();
        pos = Math.max(0, list().findIndex(q => q.id === 'my_name'));
        renderCard(true);
      };
    }

    // ---------- List ----------
    function renderList() {
      const L = list();
      body.innerHTML = `<div class="ph-list">${L.map((p, i) => `
        <button class="ph-row${seen(p) ? ' learned' : ''}" data-i="${i}">
          <span class="ph-row-en">${esc(p.en)}</span>
          <span class="ph-row-ur" lang="ur" dir="rtl">${esc(p.ur)}</span>
          <span class="ph-row-ro">${esc(p.ro)}</span>
        </button>`).join('')}</div>`;
      body.querySelectorAll('.ph-row').forEach(b => {
        b.onclick = () => {
          pos = parseInt(b.dataset.i, 10);
          view = 'learn';
          stage.querySelectorAll('.ab-tab').forEach(t => t.classList.toggle('active', t.dataset.view === 'learn'));
          renderCard(true);
        };
      });
    }

    // ---------- Play ----------
    function renderPlayMenu() {
      const L = list();
      const canBuild = L.filter(p => { const n = words(p.en).length; return n >= 2 && n <= 7; }).length >= 4;
      body.innerHTML = `
        <div class="ph-games">
          <button class="ph-game" id="ph-g-match">
            <span class="ph-game-ico">🎯</span>
            <span class="ph-game-t">Match it</span>
            <span class="ph-game-d">Hear a phrase, pick what it means. ${MATCH_LEN} questions.</span>
          </button>
          <button class="ph-game" id="ph-g-build" ${canBuild ? '' : 'disabled'}>
            <span class="ph-game-ico">🧩</span>
            <span class="ph-game-t">Build it</span>
            <span class="ph-game-d">Tap the English words in the right order. ${BUILD_LEN} sentences.</span>
          </button>
        </div>
        <div class="ab-hint ph-scope">Phrases from: ${cat === 'all' ? '🌈 All' : `${CAT[cat].emoji} ${esc(CAT[cat].label)}`}</div>`;
      body.querySelector('#ph-g-match').onclick = runMatch;
      if (canBuild) body.querySelector('#ph-g-build').onclick = runBuild;
    }

    function finishCard(score, n, field, again) {
      const stars = score >= n ? 3 : score >= n - 2 ? 2 : score >= n / 2 ? 1 : 0;
      if (stars) { Audio.win(); Storage.addStars(stars); }
      if (score > s[field]) { s[field] = score; save(); }
      renderTop();
      body.innerHTML = `
        <div class="ab-card ab-done">
          <div class="ab-done-emoji">${'⭐'.repeat(stars) || '💪'}</div>
          <div class="ab-roman">${score} / ${n} first try</div>
          <div class="ab-hint">${stars >= 2 ? `Amazing${kidName() ? `, ${esc(kidName())}` : ''}! You talk like a star.` : 'Good try! Learn a few more and play again.'}</div>
          <div class="ab-nav">
            <button class="ww-ctrl ab-next" id="ph-again">🔁 Again</button>
            <button class="ww-ctrl" id="ph-menu">🎯 Games</button>
          </div>
        </div>`;
      body.querySelector('#ph-again').onclick = again;
      body.querySelector('#ph-menu').onclick = renderPlayMenu;
      setTimeout(() => { if (alive() && stars >= 2) Audio.speak(kidName() ? `Amazing, ${kidName()}! Well done!` : 'Amazing! Well done!', 'en'); }, 600);
    }

    function msgOk(msg) { msg.className = 'fv-msg good'; setTimeout(() => { try { msg.scrollIntoView({ behavior: 'smooth', block: 'nearest' }); } catch (e) {} }, 50); }
    function msgBad(msg) { msg.className = 'fv-msg bad'; setTimeout(() => { try { msg.scrollIntoView({ behavior: 'smooth', block: 'nearest' }); } catch (e) {} }, 50); }

    function runMatch() {
      halt();
      const L = list();
      const order = shuffle(L).slice(0, MATCH_LEN);
      let qi = 0, score = 0;
      ask();
      function ask() {
        if (!alive()) return;
        if (qi >= order.length) return finishCard(score, order.length, 'match', runMatch);
        const ans = order[qi];
        const toUr = qi % 2 === 0;   // even: English prompt, Urdu choices; odd: the other way
        const pool = shuffle(ALL.filter(p => p !== ans && p.en !== ans.en && p.ur !== ans.ur));
        const same = pool.filter(p => p.cat === ans.cat);
        const others = same.slice(0, 2).concat(pool.filter(p => p.cat !== ans.cat)).slice(0, 2);
        const opts = shuffle([ans].concat(others));
        const promptText = toUr ? ans.en : ans.ur;
        body.innerHTML = `
          <div class="ab-quiz">
            <div class="ab-count">Question ${qi + 1} / ${order.length} · ⭐ ${score}</div>
            <div class="ab-q">${toUr ? 'What does it mean in Urdu?' : 'What does it mean in English?'}</div>
            <div class="ph-prompt">
              <div class="ph-line ${toUr ? 'ph-en' : 'ph-ur'}" id="ph-q" ${toUr ? 'lang="en"' : 'lang="ur" dir="rtl"'}>${spans(promptText)}</div>
              ${toUr ? '' : `<div class="ph-ro">${esc(ans.ro)}</div>`}
              <button class="ab-listen an-sound" id="ph-q-say">🔊 Hear it</button>
            </div>
            <div class="ph-mopts">${opts.map(p => `
              <button class="ph-mopt" data-id="${p.id}">
                ${toUr ? `<span class="ph-mopt-ur" lang="ur" dir="rtl">${esc(p.ur)}</span><span class="ph-mopt-ro">${esc(p.ro)}</span>`
                       : `<span class="ph-mopt-en">${esc(p.en)}</span>`}
              </button>`).join('')}</div>
            <div class="fv-msg" id="ph-msg"></div>
          </div>`;
        const qLine = body.querySelector('#ph-q');
        const say = () => (toUr ? sing(qLine, ans.en, 'en', '') : sing(qLine, ans.ur, 'ur', ans.hi));
        body.querySelector('#ph-q-say').onclick = say;
        say();
        let missed = false, done = false;
        const msg = body.querySelector('#ph-msg');
        body.querySelectorAll('.ph-mopt').forEach(b => {
          b.onclick = () => {
            if (done || b.disabled) return;
            if (b.dataset.id === ans.id) {
              done = true;
              if (!missed) score += 1;
              meet(ans);
              b.classList.add('right');
              body.querySelectorAll('.ph-mopt').forEach(o => { o.disabled = true; });
              Audio.correct();
              const pr = cheer();
              msgOk(msg);
              msg.innerHTML = `<div>🎉 ${esc(pr)}</div>
                <div class="ph-line ph-en ph-sm" id="ph-r-en">${spans(ans.en)}</div>
                <div class="ph-line ph-ur ph-sm" id="ph-r-ur" lang="ur" dir="rtl">${spans(ans.ur)}</div>
                <button class="ww-ctrl ab-next" id="ph-next-q">${qi + 1 < order.length ? 'Next ▶' : 'Finish ✓'}</button>`;
              msg.querySelector('#ph-next-q').onclick = () => { halt(); qi += 1; ask(); };
              const rEn = msg.querySelector('#ph-r-en'), rUr = msg.querySelector('#ph-r-ur');
              setTimeout(() => { if (alive() && document.body.contains(msg)) sing(toUr ? rUr : rEn, toUr ? ans.ur : ans.en, toUr ? 'ur' : 'en', toUr ? ans.hi : ''); }, 500);
            } else {
              missed = true;
              b.classList.add('wrong'); b.disabled = true;
              Audio.wrong();
              const t = pick(TRY);
              msgBad(msg);
              msg.innerHTML = `💪 ${esc(t)}`;
            }
          };
        });
      }
    }

    function runBuild() {
      halt();
      const L = list().filter(p => { const n = words(p.en).length; return n >= 2 && n <= 7; });
      const order = shuffle(L).slice(0, BUILD_LEN);
      let qi = 0, score = 0;
      ask();
      function ask() {
        if (!alive()) return;
        if (qi >= order.length) return finishCard(score, order.length, 'build', runBuild);
        const ans = order[qi];
        const target = words(ans.en);
        let tiles = shuffle(target.map((w, i) => ({ w, i })));
        for (let tries = 0; tries < 6 && tiles.every((t, k) => t.i === k); tries++) tiles = shuffle(tiles);
        let next = 0, missed = false;
        body.innerHTML = `
          <div class="ab-quiz">
            <div class="ab-count">Sentence ${qi + 1} / ${order.length} · ⭐ ${score}</div>
            <div class="ab-q">Build it in English</div>
            <div class="ph-prompt">
              <div class="ph-line ph-ur" id="ph-b-ur" lang="ur" dir="rtl">${spans(ans.ur)}</div>
              <div class="ph-ro">${esc(ans.ro)}</div>
              <button class="ab-listen an-sound" id="ph-b-say">🔊 Hear English</button>
            </div>
            <div class="ph-answer" id="ph-ans">${target.map(() => '<span class="ph-slot"></span>').join('')}</div>
            <div class="ph-tiles">${tiles.map(t => `<button class="ph-tile" data-w="${esc(t.w)}">${esc(t.w)}</button>`).join('')}</div>
            <div class="fv-msg" id="ph-msg"></div>
          </div>`;
        const ansEl = body.querySelector('#ph-ans');
        const msg = body.querySelector('#ph-msg');
        const urLine = body.querySelector('#ph-b-ur');
        body.querySelector('#ph-b-say').onclick = () => { missed = true; sing(null, ans.en, 'en', ''); };
        sing(urLine, ans.ur, 'ur', ans.hi);
        body.querySelectorAll('.ph-tile').forEach(b => {
          b.onclick = () => {
            if (next >= target.length || b.classList.contains('used')) return;
            if (norm(b.dataset.w) === norm(target[next])) {
              b.classList.add('used');
              b.disabled = true;
              const slot = ansEl.children[next];
              slot.textContent = target[next];
              slot.classList.add('filled');
              Audio.stop();
              Audio.speak(bare(target[next]), 'en');
              next += 1;
              if (next === target.length) done();
            } else {
              missed = true;
              b.classList.remove('shake'); void b.offsetWidth; b.classList.add('shake');
              Audio.wrong();
            }
          };
        });
        function done() {
          if (!missed) score += 1;
          meet(ans);
          Audio.correct();
          ansEl.classList.add('done');
          ansEl.innerHTML = spans(ans.en);
          ansEl.classList.add('ph-line', 'ph-en');
          const pr = cheer();
          msgOk(msg);
          msg.innerHTML = `<div>🎉 ${esc(pr)}${missed ? '' : ' First try!'}</div>
            <button class="ww-ctrl ab-next" id="ph-next-q">${qi + 1 < order.length ? 'Next ▶' : 'Finish ✓'}</button>`;
          msg.querySelector('#ph-next-q').onclick = () => { halt(); qi += 1; ask(); };
          setTimeout(() => { if (alive() && document.body.contains(ansEl)) sing(ansEl, ans.en, 'en', ''); }, 600);
        }
      }
    }
  }
};

export const TALK_PHRASES = ALL;
