// Activity 24: Road Rider (Games). A modern 3D city race that teaches road
// rules: stop at red, wait at zebra crossings, keep to the speed limit.
// You plus 4 rivals, car or bike, coins and perks, Safe Driver stars.
// The 3D part (Three.js) lives in roadrider_race.js and is only downloaded
// when this activity opens.
// Keys: playglow:road:settings (global), playglow:road:<profileId> (stats).

import { Audio } from '../audio.js';
import { Storage } from '../storage.js';
import { escape } from '../engine.js';

const SET_KEY = 'playglow:road:settings';
const COLORS = {
  red: '#E53935', blue: '#1E63D6', white: '#F4F6F8',
  yellow: '#FFC21A', green: '#1FA45B', purple: '#7E57C2',
};
const ORD = ['', '1st', '2nd', '3rd', '4th', '5th'];

let abortPrev = null;
let racePromise = null;
function loadRace() {
  if (!racePromise) racePromise = import('./roadrider_race.js').catch(e => { racePromise = null; throw e; });
  return racePromise;
}

const CAR_SVG = (c) => `<svg viewBox="0 0 120 60" class="rr-ride-svg" aria-hidden="true">
  <path d="M8 40 L12 28 Q16 24 26 23 L40 22 L52 12 Q56 9 64 9 L84 9 Q90 9 94 14 L102 23 Q112 25 114 30 L114 40 Z" fill="${c}" stroke="#222" stroke-width="2.5" stroke-linejoin="round"/>
  <path d="M46 22 L56 13 L70 13 L70 22 Z M74 22 L74 13 L86 13 Q90 13 92 16 L97 22 Z" fill="#9fd3ff" stroke="#222" stroke-width="2"/>
  <circle cx="32" cy="42" r="10" fill="#222"/><circle cx="32" cy="42" r="4.5" fill="#ccd"/>
  <circle cx="92" cy="42" r="10" fill="#222"/><circle cx="92" cy="42" r="4.5" fill="#ccd"/>
  <rect x="108" y="29" width="6" height="4" rx="1" fill="#fff6c8"/></svg>`;
const BIKE_SVG = (c) => `<svg viewBox="0 0 120 60" class="rr-ride-svg" aria-hidden="true">
  <circle cx="26" cy="42" r="13" fill="none" stroke="#222" stroke-width="6"/><circle cx="94" cy="42" r="13" fill="none" stroke="#222" stroke-width="6"/>
  <path d="M26 42 L48 28 L74 28 L94 42 M62 28 L56 42 L26 42" fill="none" stroke="#555" stroke-width="3"/>
  <path d="M40 30 Q46 18 66 20 L84 22 Q92 24 90 30 L60 34 Z" fill="${c}" stroke="#222" stroke-width="2.5" stroke-linejoin="round"/>
  <circle cx="62" cy="8" r="7" fill="${c}" stroke="#222" stroke-width="2"/><path d="M58 16 L52 28 M60 16 L74 24" stroke="#263445" stroke-width="6" stroke-linecap="round"/></svg>`;

export const roadRider = {
  id: 24,
  name: 'Road Rider',
  emoji: '🏎️',
  desc: '3D Dubai and New York race with road rules',
  ageHint: 'Age 5+',
  custom: true,
  guide: 'Race 4 friends around a 3D Dubai or New York style city in a car or on a bike. Steer with ◀ ▶. Hold GAS to go faster step by step (20, 25, 35, 50, 60 ... up to 200 km/h); let go and it slows down step by step. BRAKE slows right down or stops. In Easy mode the car rolls at 20 by itself. Stop at red lights, wait for people at zebra crossings and keep to the speed limit: Dubai 40 school, 60 city, 100 highway (km/h); New York 20 school, 25 city, 45 highway (mph). Breaking a rule adds seconds to your time. Grab coins, 🛡️ shields (block one penalty), ⏱️ clocks (2 seconds off) and ⚡ boosts. Win the race and earn Safe Driver stars.',

  start(stage, { onExit }) {
    if (abortPrev) abortPrev();
    let race = null, raceHost = null, cancelled = false;
    abortPrev = () => { cancelled = true; endRace(); };

    const profile = Storage.getActiveProfile();
    const pid = (profile && profile.id) || 'guest';
    const STATS_KEY = 'playglow:road:' + pid;
    const age = profile && profile.age === '10+' ? 10 : (parseInt(profile && profile.age, 10) || 6);
    let cfg = loadSettings();
    let st = loadStats();
    let root = null;

    function loadSettings() {
      let s;
      try { s = JSON.parse(localStorage.getItem(SET_KEY) || '{}') || {}; } catch (e) { s = {}; }
      return {
        ride: s.ride === 'bike' ? 'bike' : 'car',
        color: COLORS[s.color] ? s.color : 'red',
        auto: typeof s.auto === 'boolean' ? s.auto : age <= 6,
        laps: s.laps === 1 ? 1 : 2,
        city: s.city === 'ny' ? 'ny' : 'dubai',
        voice: s.voice !== false,
      };
    }
    function saveSettings() { try { localStorage.setItem(SET_KEY, JSON.stringify(cfg)); } catch (e) {} }
    function loadStats() {
      let s;
      try { s = JSON.parse(localStorage.getItem(STATS_KEY) || '{}') || {}; } catch (e) { s = {}; }
      return { races: s.races || 0, wins: s.wins || 0, podiums: s.podiums || 0, bestSafe: s.bestSafe || 0, coins: s.coins || 0, best: s.best || {} };
    }
    function saveStats() { try { localStorage.setItem(STATS_KEY, JSON.stringify(st)); } catch (e) {} }

    function endRace() {
      if (race) { try { race.destroy(); } catch (e) {} race = null; }
      if (raceHost && raceHost.parentNode) raceHost.parentNode.removeChild(raceHost);
      raceHost = null;
      document.documentElement.classList.remove('rr-lock');
    }

    function setup() {
      stage.innerHTML = '';
      root = document.createElement('div');
      root.className = 'rr-root';
      const sw = Object.keys(COLORS).map(k =>
        `<button type="button" class="rr-sw${cfg.color === k ? ' on' : ''}" data-color="${k}" style="background:${COLORS[k]}" aria-label="${k}"></button>`).join('');
      root.innerHTML = `
        <div class="rr-hero">
          <div class="rr-hero-t">🏎️ Road Rider</div>
          <div class="rr-hero-s">${cfg.city === 'ny' ? 'New York' : 'Dubai'} City Race · you + 4 rivals</div>
        </div>
        <div class="rr-sec">Choose your ride</div>
        <div class="rr-rides">
          <button type="button" class="rr-ride${cfg.ride === 'car' ? ' on' : ''}" data-ride="car">${CAR_SVG(COLORS[cfg.color])}<span>Car</span></button>
          <button type="button" class="rr-ride${cfg.ride === 'bike' ? ' on' : ''}" data-ride="bike">${BIKE_SVG(COLORS[cfg.color])}<span>Bike</span></button>
        </div>
        <div class="rr-sws">${sw}</div>
        <div class="rr-sec">City</div>
        <div class="rr-chips">
          <button type="button" class="rr-chip${cfg.city === 'dubai' ? ' on' : ''}" data-city="dubai">🏙️ Dubai<small>km/h</small></button>
          <button type="button" class="rr-chip${cfg.city === 'ny' ? ' on' : ''}" data-city="ny">🗽 New York<small>mph</small></button>
        </div>
        <div class="rr-sec">How do you drive?</div>
        <div class="rr-chips">
          <button type="button" class="rr-chip${cfg.auto ? ' on' : ''}" data-auto="1">🙂 Easy<small>rolls at 20 by itself, GAS speeds up step by step</small></button>
          <button type="button" class="rr-chip${!cfg.auto ? ' on' : ''}" data-auto="0">😎 Pro<small>hold GAS to go, let go and it slows to a stop</small></button>
        </div>
        <div class="rr-sec">Laps</div>
        <div class="rr-chips">
          <button type="button" class="rr-chip${cfg.laps === 1 ? ' on' : ''}" data-laps="1">1 lap</button>
          <button type="button" class="rr-chip${cfg.laps === 2 ? ' on' : ''}" data-laps="2">2 laps</button>
          <button type="button" class="rr-chip${cfg.voice ? ' on' : ''}" data-voice="1">🔊 Teacher tips ${cfg.voice ? 'on' : 'off'}</button>
        </div>
        <div class="rr-rules">
          <div class="rr-rules-t">Road rules</div>
          <div class="rr-rule"><span class="rr-tl"><i class="r"></i><i></i><i></i></span>Red light: stop at the white line</div>
          <div class="rr-rule"><span class="rr-tl"><i></i><i class="y"></i><i></i></span>Amber: get ready to stop</div>
          <div class="rr-rule"><span class="rr-tl"><i></i><i></i><i class="g"></i></span>Green: go when the road is clear</div>
          <div class="rr-rule"><span class="rr-ico">🚶</span>Zebra crossing: wait for people</div>
          <div class="rr-rule">${(cfg.city === 'ny' ? [20, 25, 45] : [40, 60, 100]).map(n => `<span class="rr-lim${cfg.city === 'ny' ? ' us' : ''}">${n}</span>`).join('')}School, city, highway (${cfg.city === 'ny' ? 'mph' : 'km/h'})</div>
          <div class="rr-rule rr-perks">🪙 coins · 🛡️ blocks 1 penalty · ⏱️ 2 s off · ⚡ boost</div>
        </div>
        ${st.races ? `<div class="rr-stats">🏁 ${st.races} races · 🏆 ${st.wins} wins · Safe Driver best ${'⭐'.repeat(st.bestSafe) || '0'}</div>` : ''}
        <button type="button" class="rr-start">Start race ▶</button>
        <div class="rr-note" hidden></div>`;
      stage.appendChild(root);

      root.addEventListener('click', e => {
        const b = e.target.closest('button');
        if (!b || b.disabled) return;
        if (b.dataset.ride) { cfg.ride = b.dataset.ride; saveSettings(); setup(); }
        else if (b.dataset.color) { cfg.color = b.dataset.color; saveSettings(); setup(); }
        else if (b.dataset.auto) { cfg.auto = b.dataset.auto === '1'; saveSettings(); setup(); }
        else if (b.dataset.city) { cfg.city = b.dataset.city; saveSettings(); setup(); }
        else if (b.dataset.laps) { cfg.laps = +b.dataset.laps; saveSettings(); setup(); }
        else if (b.dataset.voice) { cfg.voice = !cfg.voice; saveSettings(); setup(); }
        else if (b.classList.contains('rr-start')) go(b);
      });
      loadRace().catch(() => {});   // start downloading the 3D part now
    }

    function note(text) {
      const n = root && root.querySelector('.rr-note');
      if (n) { n.hidden = false; n.textContent = text; }
    }

    function go(btn) {
      try { Audio.arm(); } catch (e) {}
      btn.disabled = true; btn.textContent = 'Loading the city...';
      loadRace().then(mod => {
        if (cancelled) return;
        if (!mod.webglOK()) {
          btn.disabled = false; btn.textContent = 'Start race ▶';
          note('Sorry, this phone or browser cannot show 3D games. Try a newer browser.');
          return;
        }
        launch(mod);
      }).catch(() => {
        btn.disabled = false; btn.textContent = 'Start race ▶';
        note('Could not load the race. Check the internet and try again.');
      });
    }

    function launch(mod) {
      endRace();
      raceHost = document.createElement('div');
      raceHost.className = 'rr-race';
      document.body.appendChild(raceHost);
      document.documentElement.classList.add('rr-lock');
      try {
        race = mod.runRace(raceHost, {
          ride: cfg.ride, color: cfg.color, laps: cfg.laps, auto: cfg.auto, voice: cfg.voice, city: cfg.city,
          name: (profile && profile.name) || 'You',
        }, {
          onFinish(res) { race = null; endRace(); results(res); },
          onQuit(a) {
            race = null; endRace();
            if (a === 'home') onExit({ home: true });
            else if (a === 'restart') launch(mod);
            else setup();
          },
        });
      } catch (e) {
        endRace(); setup();
        note('Sorry, the 3D race could not start on this device.');
      }
    }

    function results(res) {
      const podium = res.place === 1 ? 2 : res.place <= 3 ? 1 : 0;
      const stars = res.safeStars + podium;
      if (stars > 0) Storage.addStars(stars);
      st.races++;
      if (res.place === 1) st.wins++;
      if (res.place <= 3) st.podiums++;
      st.bestSafe = Math.max(st.bestSafe, res.safeStars);
      st.coins += res.coins;
      const bk = cfg.city + cfg.ride + cfg.laps;
      const isBest = !st.best[bk] || res.total < st.best[bk];
      if (isBest) st.best[bk] = Math.round(res.total * 10) / 10;
      saveStats();

      const fmt = t => { const m = Math.floor(t / 60), s = t - m * 60; return m + ':' + (s < 10 ? '0' : '') + s.toFixed(1); };
      const count = { red: 0, zebra: 0, speed: 0 };
      res.penalties.forEach(p => { count[p.type]++; });
      const tips = [];
      if (count.red) tips.push(`🔴 Ran a red light ${count.red}x. Red means stop.`);
      if (count.zebra) tips.push(`🚶 Did not wait at a zebra ${count.zebra}x. People first!`);
      if (count.speed) tips.push(`🚨 Too fast ${count.speed}x. Watch the speed limit signs.`);
      if (!tips.length) tips.push('✅ No rules broken. A perfect safe driver!');
      const title = res.place === 1 ? '🏆 You won!' : res.place <= 3 ? `${res.place === 2 ? '🥈' : '🥉'} ${ORD[res.place]} place!` : `${ORD[res.place]} place`;
      const moved = res.roadPlace !== res.place
        ? `<div class="rr-moved">You crossed the line ${ORD[res.roadPlace]}, ${res.place > res.roadPlace ? 'but penalties moved you to' : 'and bonuses moved you to'} ${ORD[res.place]}.</div>` : '';

      stage.innerHTML = '';
      root = document.createElement('div');
      root.className = 'rr-root rr-res';
      root.innerHTML = `
        <div class="rr-res-t">${title}</div>
        ${moved}
        <div class="rr-safe">Safe Driver <b>${'⭐'.repeat(res.safeStars)}${'☆'.repeat(3 - res.safeStars)}</b></div>
        <div class="rr-res-grid">
          <div><small>Drive time</small><b>${fmt(res.time)}</b></div>
          <div><small>Penalties</small><b>+${res.penTotal} s</b></div>
          <div><small>Clock bonus</small><b>−${res.clockBonus} s</b></div>
          <div><small>Final time</small><b>${fmt(res.total)}${isBest ? ' 🎉' : ''}</b></div>
        </div>
        <div class="rr-tips">${tips.map(t => `<div>${escape(t)}</div>`).join('')}</div>
        <div class="rr-table">${res.rows.map((r, i) =>
          `<div class="rr-tr${r.isP ? ' me' : ''}"><span>${ORD[i + 1]}</span><i style="background:${r.color}"></i><span class="n">${escape(r.isP ? 'You' : r.name)}</span><span>${fmt(r.time)}</span></div>`).join('')}</div>
        <div class="rr-earn">🪙 ${res.coins} coins · +${stars} ⭐</div>
        <div class="rr-res-btns">
          <button type="button" class="rr-btn rr-go" data-a="again">↻ Race again</button>
          <button type="button" class="rr-btn" data-a="setup">🚗 Change ride</button>
          <button type="button" class="rr-btn" data-a="home">🏠 Home</button>
        </div>`;
      stage.appendChild(root);
      root.addEventListener('click', e => {
        const b = e.target.closest('[data-a]');
        if (!b) return;
        const a = b.dataset.a;
        if (a === 'again') { try { Audio.arm(); } catch (er) {} loadRace().then(mod => { if (!cancelled) launch(mod); }); }
        else if (a === 'setup') setup();
        else onExit({ home: true });
      });
      if (cfg.voice) {
        const line = res.place === 1 ? 'You won the race!' : 'You finished ' + ORD[res.place] + '.';
        setTimeout(() => { try { Audio.speak(line + (res.safeStars === 3 ? ' And you drove safely. Well done!' : ' Remember the road rules next time.'), 'en'); } catch (e) {} }, 300);
      }
    }

    setup();
  },
};
