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
// About me starts with an "All about me" card: name and age, plus optional
// birthday (month, day, year), birthplace, father's and mother's names, brothers, sisters, favourite
// colour (12) and fruit (12). Once filled in, the group opens with the kid's
// own phrases and praise uses their name. `me` = {name, nameUr, age, bmonth,
// bday, byear, place, placeUr, dad, dadUr, mom, momUr, bro, sis, colour, fruit}.
// Before that, About me shows an example kid (EXAMPLE_ME: Meeran, born
// October 2020 in Quetta, father Khalid, mother Noor Bano) in place of the sample age and birthday lines.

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

// Small numbers for brothers and sisters: [English, Urdu, Roman, Devanagari]
const NUM_W = {
  1: ['one', 'ایک', 'aik', 'एक'], 2: ['two', 'دو', 'do', 'दो'], 3: ['three', 'تین', 'teen', 'तीन'],
  4: ['four', 'چار', 'chaar', 'चार'], 5: ['five', 'پانچ', 'paanch', 'पाँच'],
};
const SIBS = [0, 1, 2, 3, 4, 5];
const BRO_AR = { 0: 'ليس لي إخوة.', 1: 'لي أخ واحد.', 2: 'لي أخوان.', 3: 'لي ثلاثة إخوة.', 4: 'لي أربعة إخوة.', 5: 'لي خمسة إخوة.' };
const SIS_AR = { 0: 'ليس لي أخوات.', 1: 'لي أخت واحدة.', 2: 'لي أختان.', 3: 'لي ثلاث أخوات.', 4: 'لي أربع أخوات.', 5: 'لي خمس أخوات.' };
// Colours: [key, English, Urdu, Roman, Devanagari, Arabic, swatch]
const COLOURS = [
  ['red', 'red', 'لال', 'laal', 'लाल', 'الأحمر', '#E53935'],
  ['blue', 'blue', 'نیلا', 'neela', 'नीला', 'الأزرق', '#1E88E5'],
  ['green', 'green', 'ہرا', 'hara', 'हरा', 'الأخضر', '#43A047'],
  ['yellow', 'yellow', 'پیلا', 'peela', 'पीला', 'الأصفر', '#FDD835'],
  ['orange', 'orange', 'نارنجی', 'naranji', 'नारंजी', 'البرتقالي', '#FB8C00'],
  ['pink', 'pink', 'گلابی', 'gulabi', 'गुलाबी', 'الوردي', '#EC407A'],
  ['purple', 'purple', 'جامنی', 'jamni', 'जामनी', 'البنفسجي', '#8E24AA'],
  ['brown', 'brown', 'بھورا', 'bhoora', 'भूरा', 'البني', '#795548'],
  ['black', 'black', 'کالا', 'kaala', 'काला', 'الأسود', '#212121'],
  ['white', 'white', 'سفید', 'safaid', 'सफ़ेद', 'الأبيض', '#FFFFFF'],
  ['grey', 'grey', 'سلیٹی', 'saleti', 'सलेटी', 'الرمادي', '#9E9E9E'],
  ['gold', 'gold', 'سنہرا', 'sunehra', 'सुनहरा', 'الذهبي', '#D4A017'],
];
// Fruits (photos from Fruits & Vegetables, /fv/<key>.jpg): [key, English, Urdu, Roman, Devanagari, Arabic]
const FRUITS = [
  ['mango', 'mango', 'آم', 'aam', 'आम', 'المانجو'],
  ['apple', 'apple', 'سیب', 'saib', 'सेब', 'التفاح'],
  ['banana', 'banana', 'کیلا', 'kela', 'केला', 'الموز'],
  ['orange', 'orange', 'مالٹا', 'malta', 'माल्टा', 'البرتقال'],
  ['grapes', 'grapes', 'انگور', 'angoor', 'अंगूर', 'العنب'],
  ['watermelon', 'watermelon', 'تربوز', 'tarbooz', 'तरबूज़', 'البطيخ'],
  ['dates', 'dates', 'کھجور', 'khajoor', 'खजूर', 'التمر'],
  ['strawberry', 'strawberry', 'اسٹرابیری', 'strawberry', 'स्ट्रॉबेरी', 'الفراولة'],
  ['pomegranate', 'pomegranate', 'انار', 'anaar', 'अनार', 'الرمان'],
  ['guava', 'guava', 'امرود', 'amrood', 'अमरूद', 'الجوافة'],
  ['pineapple', 'pineapple', 'انناس', 'ananas', 'अनन्नास', 'الأناناس'],
  ['cherry', 'cherries', 'چیری', 'cherry', 'चेरी', 'الكرز'],
];
// Months: [English, Urdu, Devanagari, Arabic (UAE use)]
const MONTHS = [
  ['January', 'جنوری', 'जनवरी', 'يناير'], ['February', 'فروری', 'फ़रवरी', 'فبراير'], ['March', 'مارچ', 'मार्च', 'مارس'],
  ['April', 'اپریل', 'अप्रैल', 'أبريل'], ['May', 'مئی', 'मई', 'مايو'], ['June', 'جون', 'जून', 'يونيو'],
  ['July', 'جولائی', 'जुलाई', 'يوليو'], ['August', 'اگست', 'अगस्त', 'أغسطس'], ['September', 'ستمبر', 'सितंबर', 'سبتمبر'],
  ['October', 'اکتوبر', 'अक्तूबर', 'أكتوبر'], ['November', 'نومبر', 'नवंबर', 'نوفمبر'], ['December', 'دسمبر', 'दिसंबर', 'ديسمبر'],
];
// Common birthplaces with ready spellings: [English, Urdu, Devanagari, Arabic]
const CITIES = [
  ['Quetta', 'کوئٹہ', 'क्वेटा', 'كويتا'], ['Karachi', 'کراچی', 'कराची', 'كراتشي'], ['Lahore', 'لاہور', 'लाहौर', 'لاهور'],
  ['Islamabad', 'اسلام آباد', 'इस्लामाबाद', 'إسلام آباد'], ['Rawalpindi', 'راولپنڈی', 'रावलपिंडी', 'راولبندي'],
  ['Peshawar', 'پشاور', 'पेशावर', 'بيشاور'], ['Multan', 'ملتان', 'मुलतान', 'ملتان'], ['Faisalabad', 'فیصل آباد', 'फ़ैसलाबाद', 'فيصل آباد'],
  ['Hyderabad', 'حیدرآباد', 'हैदराबाद', 'حيدر آباد'], ['Sialkot', 'سیالکوٹ', 'सियालकोट', 'سيالكوت'],
  ['Dubai', 'دبئی', 'दुबई', 'دبي'], ['Abu Dhabi', 'ابوظہبی', 'अबू धाबी', 'أبوظبي'], ['Sharjah', 'شارجہ', 'शारजाह', 'الشارقة'],
  ['Ajman', 'عجمان', 'अजमान', 'عجمان'], ['Al Ain', 'العین', 'अल ऐन', 'العين'], ['Ras Al Khaimah', 'راس الخیمہ', 'रास अल ख़ैमा', 'رأس الخيمة'],
  ['Fujairah', 'فجیرہ', 'फ़ुजैरा', 'الفجيرة'], ['Umm Al Quwain', 'ام القیوین', 'उम्म अल क़ुवैन', 'أم القيوين'],
];
// Example shown in About me until the kid fills in their own card.
const EXAMPLE_ME = { name: 'Meeran', nameUr: 'میران', bmonth: 10, byear: 2020, place: 'Quetta',
  dad: 'Khalid', dadUr: 'خالد', mom: 'Noor Bano', momUr: 'نور بانو',
  nameHi: 'मीरान', dadHi: 'ख़ालिद', momHi: 'नूर बानो' };   // *Hi = hand spelling for the Hindi voice
function ageFrom(y, m) {
  const now = new Date();
  return now.getFullYear() - y - (now.getMonth() + 1 < m ? 1 : 0);
}
const findKey = (arr, k) => arr.find(x => x[0] === k);
// Urdu-only letters to their Arabic forms, for names on the Arabic line (میران -> ميران).
const arName = t => String(t).replace(/[\u06CC\u06D2]/g, '\u064A').replace(/[\u06C1\u06C2\u06BE]/g, '\u0647').replace(/\u06A9/g, '\u0643');
const isNum = v => typeof v === 'number' && !isNaN(v);

// The kid's own phrases. Urdu and Arabic lines use the Urdu spelling of a
// name when given, else the typed name. `base` = the sample phrase this one
// stands in for (hidden from the list, and it counts as that one for progress).
function personal(me, example) {
  const L = (en, ur, ro, hi, ar, id, base) => ({ id, base, cat: 'me', mine: !example, ex: !!example, en, ur, ro, hi, ar });
  const n = me.name, u = me.nameUr || me.name, h = me.nameHi || (me.nameUr ? toDevanagari(me.nameUr) : me.name), ua = arName(u);
  const out = [L(`Hello! My name is ${n}.`, `ہیلو! میرا نام ${u} ہے۔`, `Hello! Mera naam ${n} hai.`, `हैलो! मेरा नाम ${h} है.`, `مرحبا! اسمي ${ua}.`, 'my_name')];
  const a = AGE_W[me.age];
  if (a) out.push(L(`I am ${a[0]} years old.`, `میری عمر ${a[1]} سال ہے۔`, `Meri umar ${a[2]} saal hai.`, `मेरी उम्र ${a[3]} साल है.`, `عمري ${a[4]}.`, 'my_age', 'me0'));
  out.push(L(`I am ${n}. Nice to meet you!`, `میں ${u} ہوں۔ آپ سے مل کر خوشی ہوئی!`, `Main ${n} hoon. Aap se mil kar khushi hui!`, `मैं ${h} हूँ. आप से मिल कर ख़ुशी हुई!`, `أنا ${ua}. تشرفت بمعرفتك!`, 'my_meet'));
  const mo = MONTHS[me.bmonth - 1];
  if (mo) {
    if (me.bday) out.push(L(`My birthday is on ${me.bday} ${mo[0]}.`, `میری سالگرہ ${me.bday} ${mo[1]} کو ہے۔`, `Meri saalgirah ${me.bday} ${mo[0]} ko hai.`, `मेरी सालगिरह ${me.bday} ${mo[2]} को है.`, `عيد ميلادي في ${me.bday} ${mo[3]}.`, 'my_bday', 'me14'));
    else out.push(L(`My birthday is in ${mo[0]}.`, `میری سالگرہ ${mo[1]} میں ہے۔`, `Meri saalgirah ${mo[0]} mein hai.`, `मेरी सालगिरह ${mo[2]} में है.`, `عيد ميلادي في شهر ${mo[3]}.`, 'my_bday', 'me14'));
  }
  if (me.byear) out.push(L(`I was born in ${me.byear}.`, `میری پیدائش ${me.byear} میں ہوئی۔`, `Meri paidaish ${me.byear} mein hui.`, `मेरी पैदाइश ${me.byear} में हुई.`, `ولدت عام ${me.byear}.`, 'my_year'));
  if (me.place) {
    const c = CITIES.find(x => x[0].toLowerCase() === me.place.toLowerCase());
    const pu = c ? c[1] : (me.placeUr || me.place), ph = c ? c[2] : (me.placeUr ? toDevanagari(me.placeUr) : me.place), pa = c ? c[3] : arName(pu);
    out.push(L(`I was born in ${me.place}.`, `میری پیدائش ${pu} میں ہوئی۔`, `Meri paidaish ${me.place} mein hui.`, `मेरी पैदाइश ${ph} में हुई.`, `ولدت في ${pa}.`, 'my_place'));
  }
  if (me.dad) {
    const du = me.dadUr || me.dad, dh = me.dadHi || (me.dadUr ? toDevanagari(me.dadUr) : me.dad);
    out.push(L(`My father's name is ${me.dad}.`, `میرے ابو کا نام ${du} ہے۔`, `Mere Abbu ka naam ${me.dad} hai.`, `मेरे अब्बू का नाम ${dh} है.`, `اسم أبي ${arName(du)}.`, 'my_dad'));
  }
  if (me.mom) {
    const mu = me.momUr || me.mom, mh = me.momHi || (me.momUr ? toDevanagari(me.momUr) : me.mom);
    out.push(L(`My mother's name is ${me.mom}.`, `میری امی کا نام ${mu} ہے۔`, `Meri Ammi ka naam ${me.mom} hai.`, `मेरी अम्मी का नाम ${mh} है.`, `اسم أمي ${arName(mu)}.`, 'my_mom'));
  }
  if (isNum(me.bro)) {
    const b = me.bro, w = NUM_W[b];
    if (b === 0) out.push(L('I have no brothers.', 'میرا کوئی بھائی نہیں ہے۔', 'Mera koi bhai nahin hai.', 'मेरा कोई भाई नहीं है.', BRO_AR[0], 'my_bro', 'me4'));
    else if (b === 1) out.push(L('I have one brother.', 'میرا ایک بھائی ہے۔', 'Mera aik bhai hai.', 'मेरा एक भाई है.', BRO_AR[1], 'my_bro', 'me4'));
    else out.push(L(`I have ${w[0]} brothers.`, `میرے ${w[1]} بھائی ہیں۔`, `Mere ${w[2]} bhai hain.`, `मेरे ${w[3]} भाई हैं.`, BRO_AR[b], 'my_bro', 'me4'));
  }
  if (isNum(me.sis)) {
    const c = me.sis, w = NUM_W[c];
    if (c === 0) out.push(L('I have no sisters.', 'میری کوئی بہن نہیں ہے۔', 'Meri koi behan nahin hai.', 'मेरी कोई बहन नहीं है.', SIS_AR[0], 'my_sis', 'me5'));
    else if (c === 1) out.push(L('I have one sister.', 'میری ایک بہن ہے۔', 'Meri aik behan hai.', 'मेरी एक बहन है.', SIS_AR[1], 'my_sis', 'me5'));
    else out.push(L(`I have ${w[0]} sisters.`, `میری ${w[1]} بہنیں ہیں۔`, `Meri ${w[2]} behnein hain.`, `मेरी ${w[3]} बहनें हैं.`, SIS_AR[c], 'my_sis', 'me5'));
  }
  const col = findKey(COLOURS, me.colour);
  if (col) out.push(L(`My favourite colour is ${col[1]}.`, `میرا پسندیدہ رنگ ${col[2]} ہے۔`, `Mera pasandeeda rang ${col[3]} hai.`, `मेरा पसंदीदा रंग ${col[4]} है.`, `لوني المفضل هو ${col[5]}.`, 'my_colour', 'me6'));
  const fr = findKey(FRUITS, me.fruit);
  if (fr) out.push(L(`My favourite fruit is ${fr[1]}.`, `میرا پسندیدہ پھل ${fr[2]} ہے۔`, `Mera pasandeeda phal ${fr[3]} hai.`, `मेरा पसंदीदा फल ${fr[4]} है.`, `فاكهتي المفضلة هي ${fr[5]}.`, 'my_fruit', 'me7'));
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
      if (cat !== 'all' && cat !== 'me') return base;
      const mine = s.me ? personal(s.me) : personal(Object.assign({ age: ageFrom(EXAMPLE_ME.byear, EXAMPLE_ME.bmonth) }, EXAMPLE_ME), true);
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
      const strip = (cat === 'me' || p.mine || p.ex) ? `<div class="ph-me-strip">${s.me
        ? `<span>🪪 <b>${esc(s.me.name)}</b>${s.me.age ? ` · ${s.me.age} years` : ''}</span><button class="fv-chip" id="ph-me-edit">✏️ Change</button>`
        : `<span>🌟 Example: <b>${EXAMPLE_ME.name}</b></span><button class="fv-chip" id="ph-me-edit">🪪 Make it about me</button>`}</div>` : '';
      body.innerHTML = `${strip}
        <div class="ab-card ph-card${seen(p) ? ' learned' : ''}${p.mine ? ' mine' : ''}">
          <div class="ab-count">${c.emoji} ${esc(c.label)} · ${pos + 1} / ${L.length}${p.mine ? ' · 🌟 About you' : p.ex ? ` · 🌟 ${EXAMPLE_ME.name}` : ''}${seen(p) ? ' · ✓' : ''}</div>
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

    // ---------- All about me (start of About me) ----------
    // Name and age are needed; everything else is optional (tap again to clear).
    function renderMeForm() {
      halt();
      const prof = Storage.getActiveProfile() || {};
      const cur = s.me || {};
      const f = {
        age: cur.age || parseInt(prof.age, 10) || 0,
        bro: isNum(cur.bro) ? cur.bro : null, sis: isNum(cur.sis) ? cur.sis : null,
        colour: cur.colour || '', fruit: cur.fruit || '', bmonth: cur.bmonth || 0,
      };
      if (AGES.indexOf(f.age) < 0) f.age = 0;
      const yNow = new Date().getFullYear();
      const years = [];
      for (let y = yNow - 2; y >= yNow - 14; y--) years.push(y);
      const days = [];
      for (let d = 1; d <= 31; d++) days.push(d);
      const chipRow = (cls, field, vals, label) => vals.map(v => `<button class="${cls}${f[field] === v ? ' on' : ''}" data-f="${field}" data-v="${v}">${label ? label(v) : v}</button>`).join('');
      body.innerHTML = `
        <div class="ab-card ph-me">
          <div class="ph-me-emoji">🪪</div>
          <div class="ph-me-t">All about me!</div>
          <div class="ab-hint">Tell us about you, and your phrases will talk about you.</div>

          <div class="ph-me-sec">🙂 Me</div>
          <label class="ph-me-lbl" for="ph-me-name">My name</label>
          <input id="ph-me-name" class="ph-me-in" type="text" maxlength="24" autocomplete="off" autocapitalize="words" placeholder="Type your name" value="${esc(cur.name || prof.name || '')}">
          <label class="ph-me-lbl" for="ph-me-ur">My name in Urdu <span>(optional, a grown up can help)</span></label>
          <input id="ph-me-ur" class="ph-me-in ph-me-ur" type="text" dir="rtl" lang="ur" maxlength="24" autocomplete="off" placeholder="مثلاً: علی" value="${esc(cur.nameUr || '')}">
          <div class="ph-me-lbl">My age</div>
          <div class="ph-me-grid g5">${chipRow('ph-me-age', 'age', AGES)}</div>

          <div class="ph-me-sec">🎂 My birthday <span>(optional)</span></div>
          <div class="ph-me-lbl">Month</div>
          <div class="ph-me-grid g4">${MONTHS.map((m, i) => `<button class="ph-me-age ph-me-mon${f.bmonth === i + 1 ? ' on' : ''}" data-f="bmonth" data-v="${i + 1}">${m[0].slice(0, 3)}</button>`).join('')}</div>
          <div class="ph-me-pair">
            <label class="ph-me-lbl">Day
              <select id="ph-me-day" class="ph-me-in ph-me-sel"><option value="">-</option>${days.map(d => `<option value="${d}"${cur.bday === d ? ' selected' : ''}>${d}</option>`).join('')}</select>
            </label>
            <label class="ph-me-lbl">Year
              <select id="ph-me-year" class="ph-me-in ph-me-sel"><option value="">-</option>${years.map(y => `<option value="${y}"${cur.byear === y ? ' selected' : ''}>${y}</option>`).join('')}</select>
            </label>
          </div>

          <label class="ph-me-lbl" for="ph-me-place">Where I was born</label>
          <input id="ph-me-place" class="ph-me-in" type="text" maxlength="24" autocomplete="off" autocapitalize="words" placeholder="City, like Karachi or Dubai" value="${esc(cur.place || '')}">
          <label class="ph-me-lbl" for="ph-me-placeur">City in Urdu <span>(optional, Pakistan and UAE cities are spelled for you)</span></label>
          <input id="ph-me-placeur" class="ph-me-in ph-me-ur" type="text" dir="rtl" lang="ur" maxlength="24" autocomplete="off" placeholder="مثلاً: کوئٹہ" value="${esc(cur.placeUr || '')}">

          <div class="ph-me-sec">👨‍👩‍👧 My family <span>(optional)</span></div>
          <label class="ph-me-lbl" for="ph-me-dad">My father's name</label>
          <input id="ph-me-dad" class="ph-me-in" type="text" maxlength="24" autocomplete="off" autocapitalize="words" placeholder="Abbu's name" value="${esc(cur.dad || '')}">
          <label class="ph-me-lbl" for="ph-me-dadur">Father's name in Urdu <span>(optional)</span></label>
          <input id="ph-me-dadur" class="ph-me-in ph-me-ur" type="text" dir="rtl" lang="ur" maxlength="24" autocomplete="off" placeholder="مثلاً: عمران" value="${esc(cur.dadUr || '')}">
          <label class="ph-me-lbl" for="ph-me-mom">My mother's name</label>
          <input id="ph-me-mom" class="ph-me-in" type="text" maxlength="24" autocomplete="off" autocapitalize="words" placeholder="Ammi's name" value="${esc(cur.mom || '')}">
          <label class="ph-me-lbl" for="ph-me-momur">Mother's name in Urdu <span>(optional)</span></label>
          <input id="ph-me-momur" class="ph-me-in ph-me-ur" type="text" dir="rtl" lang="ur" maxlength="24" autocomplete="off" placeholder="مثلاً: نور بانو" value="${esc(cur.momUr || '')}">
          <div class="ph-me-lbl">Brothers</div>
          <div class="ph-me-grid g6">${chipRow('ph-me-age', 'bro', SIBS)}</div>
          <div class="ph-me-lbl">Sisters</div>
          <div class="ph-me-grid g6">${chipRow('ph-me-age', 'sis', SIBS)}</div>

          <div class="ph-me-sec">⭐ My favourites <span>(optional)</span></div>
          <div class="ph-me-lbl">Favourite colour</div>
          <div class="ph-me-grid g4">${COLOURS.map(c => `<button class="ph-me-col${f.colour === c[0] ? ' on' : ''}" data-f="colour" data-v="${c[0]}" data-say="${c[1]}"><span class="ph-me-sw" style="background:${c[6]}"></span>${c[1]}</button>`).join('')}</div>
          <div class="ph-me-lbl">Favourite fruit</div>
          <div class="ph-me-grid g3">${FRUITS.map(x => `<button class="ph-me-fr${f.fruit === x[0] ? ' on' : ''}" data-f="fruit" data-v="${x[0]}" data-say="${x[1]}"><img src="/fv/${x[0]}.jpg" alt="" loading="lazy">${x[1]}</button>`).join('')}</div>

          <div class="fv-msg" id="ph-me-msg"></div>
          <div class="ab-nav">
            <button class="ww-ctrl ab-next" id="ph-me-save">✨ Make my phrases</button>
            <button class="ww-ctrl" id="ph-me-skip">${s.me ? 'Cancel' : 'Later'}</button>
          </div>
        </div>`;
      const msg = body.querySelector('#ph-me-msg');
      body.querySelectorAll('[data-f]').forEach(b => {
        b.onclick = () => {
          const k = b.dataset.f;
          const v = (k === 'colour' || k === 'fruit') ? b.dataset.v : parseInt(b.dataset.v, 10);
          const off = k !== 'age' && f[k] === v;     // optional ones clear on a second tap
          f[k] = off ? (k === 'bro' || k === 'sis' ? null : (k === 'bmonth' ? 0 : '')) : v;
          body.querySelectorAll(`[data-f="${k}"]`).forEach(x => x.classList.toggle('on', !off && x === b));
          if (!off) {
            Audio.stop();
            Audio.speak(b.dataset.say || (k === 'bmonth' ? MONTHS[v - 1][0] : String(v)), 'en');
          }
        };
      });
      body.querySelector('#ph-me-skip').onclick = () => { meLater = true; renderCard(false); };
      body.querySelector('#ph-me-save').onclick = () => {
        const val = id => body.querySelector(id).value;
        const name = cleanName(val('#ph-me-name'));
        let nameUr = cleanUrdu(val('#ph-me-ur'));
        const dad = cleanName(val('#ph-me-dad'));
        const place = cleanName(val('#ph-me-place'));
        let placeUr = cleanUrdu(val('#ph-me-placeur'));
        if (!placeUr && URDU_CH.test(place)) placeUr = place;
        let dadUr = cleanUrdu(val('#ph-me-dadur'));
        const mom = cleanName(val('#ph-me-mom'));
        let momUr = cleanUrdu(val('#ph-me-momur'));
        if (!momUr && URDU_CH.test(mom)) momUr = mom;
        if (!name) { msgBad(msg); msg.textContent = '✏️ Type your name first'; return; }
        if (!f.age) { msgBad(msg); msg.textContent = '👆 Tap your age'; return; }
        if (!nameUr && URDU_CH.test(name)) nameUr = name;
        if (!dadUr && URDU_CH.test(dad)) dadUr = dad;
        const byear = parseInt(val('#ph-me-year'), 10) || 0;
        let bday = parseInt(val('#ph-me-day'), 10) || 0;
        if (bday && f.bmonth) {
          const max = new Date(byear || 2024, f.bmonth, 0).getDate();   // 2024 = leap year, so 29 Feb is fine
          if (bday > max) { msgBad(msg); msg.textContent = `📅 ${MONTHS[f.bmonth - 1][0]} has only ${max} days`; return; }
        }
        if (bday && !f.bmonth) { msgBad(msg); msg.textContent = '📅 Tap your birthday month too'; return; }
        s.me = { name, nameUr, age: f.age, bmonth: f.bmonth || 0, bday, byear, place, placeUr: place ? placeUr : '', dad, dadUr: dad ? dadUr : '', mom, momUr: mom ? momUr : '',
          bro: f.bro, sis: f.sis, colour: f.colour, fruit: f.fruit };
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
