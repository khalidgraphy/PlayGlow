// Road Rider race engine (Three.js). Loaded on demand by roadrider.js, so the
// 3D library never slows down the rest of PlayGlow.
//
// Everything is drawn from code (no model files): an original Dubai style city
// loop with glass towers, palms, a metro line, a school zone, traffic lights
// with cross traffic, zebra crossings with people, and speed limit signs.
//
// Driving uses "track space": each racer has u (distance along the loop,
// unwrapped) and d (sideways offset, + is right). That keeps lanes, AI,
// lights and crossings simple and reliable on phones.
//
// Kid safe: nobody is ever hit. A car that rushes a busy zebra or crossing is
// stopped by the game and gets a penalty instead.

import * as THREE from 'three';
import { mergeGeometries } from 'three/examples/jsm/utils/BufferGeometryUtils.js';
import { Audio } from '../audio.js';

// ---------------- Track layout ----------------
const A = 210, B = 110, RC = 40;     // loop half sizes and corner radius (m)
const HALF = 5.25;                   // road half width (3 lanes of 3.5 m)
const STEP = 0.5;
const LANES = [-3.5, 0, 3.5];
const START_S = 40;                  // start / finish line
const LIGHTS = [{ s: 235 }, { s: 1080 }];
const ZEBRAS = [{ s: 130, school: false }, { s: 472, school: true }];
const ZONES = [
  { a: 398, b: 548, name: 'school' },
  { a: 612, b: 940, name: 'highway' },
];
// Speed limits in each city's own unit (UAE km/h, New York mph).
export const CITIES = {
  dubai: { key: 'dubai', unit: 'km/h', toMs: 1 / 3.6, grace: 4, sayUnit: '', limits: { school: 40, city: 60, highway: 100 },
           ladder: [20, 25, 35, 50, 60, 70, 80, 90, 100, 120, 140, 160, 180, 200] },
  ny:    { key: 'ny', unit: 'mph', toMs: 0.44704, grace: 3, sayUnit: ' miles per hour', limits: { school: 20, city: 25, highway: 45 },
           ladder: [20, 25, 30, 35, 40, 45, 50, 60, 70, 80, 90, 100, 110, 124] },
};
let CITY = CITIES.dubai;
const TOP_MS = 200 / 3.6;      // top speed 200 km/h (124 mph)
const CYCLE = { g: 8, y: 2.5, r: 6.5 };   // traffic light seconds
const CYCLE_T = CYCLE.g + CYCLE.y + CYCLE.r;

export const RIDE_COLORS = {
  red:    '#E53935', blue: '#1E63D6', white: '#F4F6F8',
  yellow: '#FFC21A', green: '#1FA45B', purple: '#7E57C2',
};

const RIVALS = [
  { name: 'Omar',   skill: 0.97, react: 0.25 },
  { name: 'Ayesha', skill: 0.94, react: 0.45 },
  { name: 'Maryam', skill: 0.91, react: 0.6 },
  { name: 'Zayd',   skill: 0.87, react: 0.8 },
];

function buildTrack() {
  const xs = [], zs = [], hxs = [], hzs = [], ks = [];
  let x = -(A - RC), z = B, th = 0;
  function push(k) { xs.push(x); zs.push(z); hxs.push(Math.cos(th)); hzs.push(Math.sin(th)); ks.push(k); }
  function straight(len) {
    const n = Math.round(len / STEP);
    for (let i = 0; i < n; i++) { push(0); x += Math.cos(th) * STEP; z += Math.sin(th) * STEP; }
  }
  function arcLeft(r) {
    const n = Math.round((r * Math.PI / 2) / STEP);
    const dth = (Math.PI / 2) / n;
    const chord = 2 * r * Math.sin(dth / 2);
    for (let i = 0; i < n; i++) {
      push(1 / r);
      const mid = th - dth / 2;
      x += Math.cos(mid) * chord; z += Math.sin(mid) * chord;
      th -= dth;
    }
  }
  const sx = 2 * (A - RC), sz = 2 * (B - RC);
  straight(sx); arcLeft(RC); straight(sz); arcLeft(RC);
  straight(sx); arcLeft(RC); straight(sz); arcLeft(RC);
  const N = xs.length;
  return {
    N, L: N * STEP,
    X: Float32Array.from(xs), Z: Float32Array.from(zs),
    HX: Float32Array.from(hxs), HZ: Float32Array.from(hzs), K: Float32Array.from(ks),
  };
}
const T = buildTrack();
const L = T.L;
function wrap(s) { s = s % L; return s < 0 ? s + L : s; }
function ahead(fromU, s) { return wrap(s - fromU); }          // forward distance to a track point
function signedGap(a, b) { let g = wrap(a - b); if (g > L / 2) g -= L; return g; }
function sample(s, o) {
  const f = wrap(s) / STEP;
  const i = Math.floor(f) % T.N, j = (i + 1) % T.N, t = f - Math.floor(f);
  o.x = T.X[i] + (T.X[j] - T.X[i]) * t;
  o.z = T.Z[i] + (T.Z[j] - T.Z[i]) * t;
  let hx = T.HX[i] + (T.HX[j] - T.HX[i]) * t, hz = T.HZ[i] + (T.HZ[j] - T.HZ[i]) * t;
  const m = Math.hypot(hx, hz) || 1;
  o.hx = hx / m; o.hz = hz / m; o.k = T.K[i];
  return o;
}
// world point at track s, sideways d (right is +)
function at(s, d, o) { sample(s, o); o.x += -o.hz * d; o.z += o.hx * d; return o; }
function headingOf(o) { return Math.atan2(o.hx, o.hz); }   // three rotation.y
export function limitAt(s) { return CITY.limits[zoneAt(s)]; }     // in the city's unit
function limitMs(s) { return limitAt(s) * CITY.toMs; }
function zoneAt(s) {
  s = wrap(s);
  for (const z of ZONES) if (s >= z.a && s < z.b) return z.name;
  return 'city';
}

// ---------------- Small canvas textures ----------------
function canvasTex(w, h, draw) {
  const c = document.createElement('canvas'); c.width = w; c.height = h;
  draw(c.getContext('2d'), w, h);
  const t = new THREE.CanvasTexture(c);
  t.colorSpace = THREE.SRGBColorSpace;
  t.anisotropy = 2;
  return t;
}
function facadeTex(frame, glassTop, glassBot, litColor, cols, rows) {
  return canvasTex(128, 256, (g, w, h) => {
    g.fillStyle = frame; g.fillRect(0, 0, w, h);
    const cw = w / cols, rh = h / rows;
    for (let r = 0; r < rows; r++) for (let c = 0; c < cols; c++) {
      const x = c * cw + 3, y = r * rh + 3, ww = cw - 6, hh = rh - 7;
      const gr = g.createLinearGradient(0, y, 0, y + hh);
      const lit = Math.random() < 0.12;
      gr.addColorStop(0, lit ? litColor : glassTop);
      gr.addColorStop(1, lit ? litColor : glassBot);
      g.fillStyle = gr; g.fillRect(x, y, ww, hh);
    }
  });
}
function signTexUS(limit) {
  return canvasTex(128, 160, (g) => {
    g.fillStyle = '#ffffff'; g.fillRect(0, 0, 128, 160);
    g.strokeStyle = '#111'; g.lineWidth = 6; g.strokeRect(7, 7, 114, 146);
    g.fillStyle = '#111'; g.textAlign = 'center'; g.textBaseline = 'middle';
    g.font = 'bold 24px Arial, sans-serif'; g.fillText('SPEED', 64, 34); g.fillText('LIMIT', 64, 60);
    g.font = 'bold 62px Arial, sans-serif'; g.fillText(String(limit), 64, 112);
  });
}
function signTex(limit) {
  return canvasTex(128, 128, (g) => {
    g.fillStyle = '#ffffff'; g.beginPath(); g.arc(64, 64, 62, 0, Math.PI * 2); g.fill();
    g.strokeStyle = '#D32F2F'; g.lineWidth = 14; g.beginPath(); g.arc(64, 64, 54, 0, Math.PI * 2); g.stroke();
    g.fillStyle = '#111'; g.font = 'bold 50px Arial, sans-serif'; g.textAlign = 'center'; g.textBaseline = 'middle';
    g.fillText(String(limit), 64, 68);
  });
}
function textTex(text, bg, fg, w, h, font) {
  return canvasTex(w, h, (g) => {
    g.fillStyle = bg; g.fillRect(0, 0, w, h);
    g.fillStyle = fg; g.font = font || 'bold 40px Arial, sans-serif';
    g.textAlign = 'center'; g.textBaseline = 'middle';
    g.fillText(text, w / 2, h / 2 + 2);
  });
}
function pillTex(text) {
  return canvasTex(256, 64, (g) => {
    g.fillStyle = 'rgba(20,20,40,0.72)';
    const r = 30; g.beginPath();
    g.moveTo(r, 2); g.lineTo(256 - r, 2); g.arc(256 - r, 32, 30, -Math.PI / 2, Math.PI / 2);
    g.lineTo(r, 62); g.arc(r, 32, 30, Math.PI / 2, Math.PI * 1.5); g.fill();
    g.fillStyle = '#fff'; g.font = 'bold 34px Arial, sans-serif'; g.textAlign = 'center'; g.textBaseline = 'middle';
    g.fillText(text, 128, 34);
  });
}
function emojiTex(emoji, ring) {
  return canvasTex(128, 128, (g) => {
    const gr = g.createRadialGradient(64, 64, 10, 64, 64, 62);
    gr.addColorStop(0, '#ffffff'); gr.addColorStop(0.7, ring); gr.addColorStop(1, 'rgba(255,255,255,0)');
    g.fillStyle = gr; g.beginPath(); g.arc(64, 64, 62, 0, Math.PI * 2); g.fill();
    g.font = '64px "Apple Color Emoji","Segoe UI Emoji","Noto Color Emoji",sans-serif';
    g.textAlign = 'center'; g.textBaseline = 'middle'; g.fillText(emoji, 64, 70);
  });
}
function blobTex() {
  return canvasTex(64, 64, (g) => {
    const gr = g.createRadialGradient(32, 32, 4, 32, 32, 31);
    gr.addColorStop(0, 'rgba(0,0,0,0.55)'); gr.addColorStop(1, 'rgba(0,0,0,0)');
    g.fillStyle = gr; g.fillRect(0, 0, 64, 64);
  });
}

// ---------------- Vehicle models ----------------
function shapeFrom(pts) {
  const s = new THREE.Shape();
  s.moveTo(pts[0][0], pts[0][1]);
  for (let i = 1; i < pts.length; i++) s.lineTo(pts[i][0], pts[i][1]);
  s.closePath();
  return s;
}
// Side profile (x forward, y up) extruded across the width, centred.
function profileGeo(pts, width, bevel) {
  const g = new THREE.ExtrudeGeometry(shapeFrom(pts), {
    depth: width - bevel * 2, bevelEnabled: true, bevelThickness: bevel, bevelSize: bevel, bevelSegments: 2, curveSegments: 4,
  });
  g.rotateY(-Math.PI / 2);
  g.translate((width - bevel * 2) / 2, 0, 0);
  g.computeVertexNormals();
  return g;
}

function makeShared() {
  const S = {};
  S.carBody = profileGeo([[-2.15, 0.34], [2.1, 0.34], [2.2, 0.62], [2.02, 0.86], [1.25, 0.98], [-1.55, 1.0], [-2.1, 0.92], [-2.2, 0.6]], 1.84, 0.08);
  S.carCabin = profileGeo([[-1.5, 0.96], [-1.02, 1.42], [0.5, 1.42], [1.2, 0.96]], 1.6, 0.06);
  S.carRoof = new THREE.BoxGeometry(1.5, 0.07, 1.45);
  S.wheel = new THREE.CylinderGeometry(0.36, 0.36, 0.28, 14); S.wheel.rotateZ(Math.PI / 2);
  S.rim = new THREE.CylinderGeometry(0.2, 0.2, 0.3, 8); S.rim.rotateZ(Math.PI / 2);
  S.lamp = new THREE.BoxGeometry(0.42, 0.13, 0.06);
  S.blob = new THREE.PlaneGeometry(1, 1); S.blob.rotateX(-Math.PI / 2);
  S.bikeWheel = new THREE.TorusGeometry(0.33, 0.09, 8, 16); S.bikeWheel.rotateY(Math.PI / 2);
  S.bikeBody = profileGeo([[-0.75, 0.45], [0.55, 0.5], [0.95, 0.85], [0.6, 1.05], [-0.2, 0.95], [-0.85, 0.85]], 0.42, 0.06);
  S.torso = new THREE.CylinderGeometry(0.2, 0.24, 0.7, 8);
  S.helmet = new THREE.SphereGeometry(0.21, 12, 10);
  S.visor = new THREE.SphereGeometry(0.215, 10, 6, -0.9, 1.8, 1.0, 0.7);
  S.limb = new THREE.BoxGeometry(0.13, 0.13, 0.6);
  S.mat = {
    tyre: new THREE.MeshLambertMaterial({ color: 0x1b1b1f }),
    rim: new THREE.MeshPhongMaterial({ color: 0xc9ced6, shininess: 80 }),
    glass: new THREE.MeshPhongMaterial({ color: 0x1d2b3a, shininess: 120, specular: 0x8899aa }),
    head: new THREE.MeshBasicMaterial({ color: 0xfff6d8 }),
    dark: new THREE.MeshLambertMaterial({ color: 0x2a2d33 }),
    blob: new THREE.MeshBasicMaterial({ map: blobTex(), transparent: true, depthWrite: false }),
  };
  return S;
}

function makeCar(S, color, roofSign) {
  const g = new THREE.Group();
  const paint = new THREE.MeshPhongMaterial({ color, shininess: 90, specular: 0x666666 });
  const tail = new THREE.MeshBasicMaterial({ color: 0x7a0d0d });
  const body = new THREE.Mesh(S.carBody, paint);
  const cabin = new THREE.Mesh(S.carCabin, S.mat.glass);
  const roof = new THREE.Mesh(S.carRoof, paint); roof.position.set(0, 1.44, -0.27);
  g.add(body, cabin, roof);
  [[0.86, 1.38], [-0.86, 1.38], [0.86, -1.42], [-0.86, -1.42]].forEach(([x, z]) => {
    const w = new THREE.Mesh(S.wheel, S.mat.tyre); w.position.set(x, 0.36, z);
    const r = new THREE.Mesh(S.rim, S.mat.rim); r.position.set(x, 0.36, z);
    g.add(w, r);
  });
  [-0.58, 0.58].forEach(x => {
    const h = new THREE.Mesh(S.lamp, S.mat.head); h.position.set(x, 0.74, 2.2); g.add(h);
    const t = new THREE.Mesh(S.lamp, tail); t.position.set(x, 0.78, -2.2); g.add(t);
  });
  if (roofSign) {
    const sgn = new THREE.Mesh(new THREE.BoxGeometry(0.7, 0.22, 0.25), new THREE.MeshLambertMaterial({ color: roofSign }));
    sgn.position.set(0, 1.58, -0.3); g.add(sgn);
  }
  const blob = new THREE.Mesh(S.blob, S.mat.blob); blob.scale.set(2.6, 1, 5.2); blob.position.y = 0.03;
  g.add(blob);
  g.userData.tail = tail;
  return g;
}

function makeBike(S, color) {
  const g = new THREE.Group();
  const lean = new THREE.Group(); g.add(lean);
  const paint = new THREE.MeshPhongMaterial({ color, shininess: 90, specular: 0x666666 });
  const tail = new THREE.MeshBasicMaterial({ color: 0x7a0d0d });
  const suit = new THREE.MeshLambertMaterial({ color: 0x263445 });
  const fw = new THREE.Mesh(S.bikeWheel, S.mat.tyre); fw.position.set(0, 0.42, 0.78);
  const rw = new THREE.Mesh(S.bikeWheel, S.mat.tyre); rw.position.set(0, 0.42, -0.72);
  const body = new THREE.Mesh(S.bikeBody, paint);
  const torso = new THREE.Mesh(S.torso, suit); torso.position.set(0, 1.35, -0.18); torso.rotation.x = 0.55;
  const helmet = new THREE.Mesh(S.helmet, paint); helmet.position.set(0, 1.78, 0.06);
  const visor = new THREE.Mesh(S.visor, S.mat.glass); visor.position.copy(helmet.position); visor.rotation.y = 0;
  const armL = new THREE.Mesh(S.limb, suit); armL.position.set(0.22, 1.32, 0.3); armL.rotation.x = 0.5;
  const armR = armL.clone(); armR.position.x = -0.22;
  const legL = new THREE.Mesh(S.limb, suit); legL.position.set(0.2, 0.85, -0.2); legL.rotation.x = -0.9;
  const legR = legL.clone(); legR.position.x = -0.2;
  const head = new THREE.Mesh(S.lamp, S.mat.head); head.scale.set(0.5, 1, 1); head.position.set(0, 0.86, 0.98);
  const tl = new THREE.Mesh(S.lamp, tail); tl.scale.set(0.5, 1, 1); tl.position.set(0, 0.88, -0.86);
  lean.add(fw, rw, body, torso, helmet, visor, armL, armR, legL, legR, head, tl);
  const blob = new THREE.Mesh(S.blob, S.mat.blob); blob.scale.set(1.1, 1, 2.6); blob.position.y = 0.03;
  g.add(blob);
  g.userData.tail = tail;
  g.userData.lean = lean;
  return g;
}

function makePerson(kind) {
  const P = {
    kandura: { body: 0xf7f7f2, head: 0xffffff, legs: 0xf7f7f2 },
    abaya:   { body: 0x1c1c22, head: 0x1c1c22, legs: 0x1c1c22 },
    kid:     { body: 0x2f80ed, head: 0x4a2e1f, legs: 0x223355 },
    casual:  { body: 0xe8833a, head: 0x2b1d14, legs: 0x3b4a66 },
    kurta:   { body: 0x88c9a1, head: 0x2b1d14, legs: 0xf1efe6 },
    suit:    { body: 0x2b3344, head: 0x6b4a2f, legs: 0x22262f },
    hoodie:  { body: 0xc0392b, head: 0x1a1a1a, legs: 0x2f4d7a },
  }[kind];
  const g = new THREE.Group();
  const sc = kind === 'kid' ? 0.72 : 1;
  const bodyM = new THREE.MeshLambertMaterial({ color: P.body });
  const legM = new THREE.MeshLambertMaterial({ color: P.legs });
  const skin = new THREE.MeshLambertMaterial({ color: 0xc68e61 });
  const body = new THREE.Mesh(new THREE.CylinderGeometry(0.2, 0.3, 0.9, 8), bodyM); body.position.y = 1.1;
  const face = new THREE.Mesh(new THREE.SphereGeometry(0.17, 10, 8), skin); face.position.y = 1.72;
  const hair = new THREE.Mesh(new THREE.SphereGeometry(0.19, 10, 8, 0, Math.PI * 2, 0, Math.PI / 1.7), new THREE.MeshLambertMaterial({ color: P.head }));
  hair.position.y = 1.74;
  const legGeo = new THREE.BoxGeometry(0.13, 0.7, 0.13); legGeo.translate(0, -0.35, 0);
  const l1 = new THREE.Mesh(legGeo, legM); l1.position.set(0.1, 0.68, 0);
  const l2 = new THREE.Mesh(legGeo, legM); l2.position.set(-0.1, 0.68, 0);
  g.add(body, face, hair, l1, l2);
  if (kind === 'kid') {
    const bag = new THREE.Mesh(new THREE.BoxGeometry(0.36, 0.42, 0.18), new THREE.MeshLambertMaterial({ color: 0xffc21a }));
    bag.position.set(0, 1.15, -0.26); g.add(bag);
  }
  g.scale.setScalar(sc);
  g.userData.legs = [l1, l2];
  return g;
}

// ---------------- The race ----------------
// opts: { ride: 'car'|'bike', color, laps, auto, voice, name }
// cb: { onFinish(result), onQuit(toHome) }
export function runRace(host, opts, cb) {
  CITY = CITIES[opts.city] || CITIES.dubai;
  const NY = CITY.key === 'ny';
  // Speed steps for GAS (in the city's unit). Easy mode never drops below the first one.
  const LAD = CITY.ladder.map(x => x * CITY.toMs);
  function stepAtOrBelow(v) { let i = -1; LAD.forEach((x, k) => { if (x <= v + 0.3) i = k; }); return opts.auto ? Math.max(0, i) : i; }
  function stepAbove(v) { for (let k = 0; k < LAD.length; k++) if (LAD[k] > v + 0.3) return k; return LAD.length - 1; }
  const ride = opts.ride === 'bike' ? 'bike' : 'car';
  const laps = opts.laps || 2;
  const finishU = laps * L + START_S;
  const tmp = { x: 0, z: 0, hx: 0, hz: 0, k: 0 };
  const tmp2 = { x: 0, z: 0, hx: 0, hz: 0, k: 0 };
  let destroyed = false;

  // ---- DOM ----
  host.innerHTML = `
    <div class="rr-canvas"></div>
    <div class="rr-hud">
      <div class="rr-top">
        <button class="rr-pause" type="button" aria-label="Pause">❚❚</button>
        <div class="rr-pos"><b>1</b><small>/5</small></div>
        <div class="rr-lap"><span class="rr-lapn">Lap 1/${laps}</span><span class="rr-time">0:00.0</span></div>
        <div class="rr-coins">🪙 <b>0</b></div>
      </div>
      <div class="rr-side">
        <canvas class="rr-map" width="132" height="76"></canvas>
        <div class="rr-board"></div>
        <div class="rr-perk"></div>
      </div>
      <div class="rr-msg"></div>
      ${opts.auto ? '<div class="rr-guide" hidden></div>' : ''}
      <div class="rr-count"></div>
      <div class="rr-bottom">
        <div class="rr-ctl rr-ctl-l">
          <button type="button" data-k="left" aria-label="Steer left">◀</button>
          <button type="button" data-k="right" aria-label="Steer right">▶</button>
        </div>
        <div class="rr-speedo"><div class="rr-limit${NY ? ' us' : ''}">${NY ? '<em>LIMIT</em>' : ''}<span>${CITY.limits.city}</span></div><div class="rr-kmh"><b>0</b><small>${CITY.unit}</small></div></div>
        <div class="rr-ctl rr-ctl-r">
          <button type="button" data-k="brake" class="rr-brake" aria-label="Brake">BRAKE</button>
          <button type="button" data-k="gas" class="rr-gas" aria-label="Gas">GAS</button>
        </div>
      </div>
      <div class="rr-pausemenu" hidden>
        <div class="rr-pm-card">
          <div class="rr-pm-t">Paused</div>
          <button type="button" class="rr-btn rr-go" data-pm="resume">▶ Keep driving</button>
          <button type="button" class="rr-btn" data-pm="restart">↻ Start again</button>
          <button type="button" class="rr-btn" data-pm="quit">🚗 Change ride</button>
          <button type="button" class="rr-btn" data-pm="home">🏠 Home</button>
        </div>
      </div>
    </div>`;
  const $ = sel => host.querySelector(sel);
  const ui = {
    pos: $('.rr-pos b'), lapn: $('.rr-lapn'), time: $('.rr-time'), coins: $('.rr-coins b'),
    board: $('.rr-board'), perk: $('.rr-perk'), msg: $('.rr-msg'), count: $('.rr-count'),
    limit: $('.rr-limit span'), limitBox: $('.rr-limit'), kmh: $('.rr-kmh b'), speedo: $('.rr-speedo'),
    map: $('.rr-map'), pm: $('.rr-pausemenu'),
    guide: $('.rr-guide'), brakeBtn: $('.rr-brake'),
  };

  // ---- Renderer ----
  let renderer;
  try {
    renderer = new THREE.WebGLRenderer({ antialias: true, powerPreference: 'high-performance' });
  } catch (e) {
    host.innerHTML = '';
    throw e;
  }
  let pr = Math.min(window.devicePixelRatio || 1, 1.5);
  renderer.setPixelRatio(pr);
  renderer.outputColorSpace = THREE.SRGBColorSpace;
  renderer.toneMapping = THREE.ACESFilmicToneMapping;
  renderer.toneMappingExposure = 1.05;
  $('.rr-canvas').appendChild(renderer.domElement);

  const scene = new THREE.Scene();
  const HORIZON = NY ? 0xc9d6e3 : 0xf3d9b1;
  scene.background = canvasTex(4, 256, (g, w, h) => {
    const gr = g.createLinearGradient(0, 0, 0, h);
    if (NY) { gr.addColorStop(0, '#4f86c6'); gr.addColorStop(0.55, '#9fc0e2'); gr.addColorStop(0.8, '#c9d6e3'); gr.addColorStop(1, '#c9d6e3'); }
    else { gr.addColorStop(0, '#5c9fe0'); gr.addColorStop(0.55, '#a9cdee'); gr.addColorStop(0.8, '#f3d9b1'); gr.addColorStop(1, '#f3d9b1'); }
    g.fillStyle = gr; g.fillRect(0, 0, w, h);
  });
  scene.fog = new THREE.Fog(HORIZON, 140, 560);
  const camera = new THREE.PerspectiveCamera(62, 1, 0.5, 900);

  scene.add(new THREE.HemisphereLight(0xcfe6ff, 0xd9b98a, 1.25));
  const sun = new THREE.DirectionalLight(0xfff0d6, 1.9);
  sun.position.set(-160, 220, 120);
  scene.add(sun);

  const S = makeShared();
  const disposables = [];

  // ---- Ground ----
  const ground = new THREE.Mesh(new THREE.PlaneGeometry(2600, 2600), new THREE.MeshLambertMaterial({ color: NY ? 0x9a9c9e : 0xe2c494 }));
  ground.rotation.x = -Math.PI / 2; ground.position.y = -0.4;   // well below everything (phones with low depth precision)
  scene.add(ground);
  const park = new THREE.Mesh(new THREE.PlaneGeometry(2 * A - 24, 2 * B - 24), new THREE.MeshLambertMaterial({ color: 0x6fbf5c }));
  park.rotation.x = -Math.PI / 2; park.position.y = 0;
  scene.add(park);
  const lake = new THREE.Mesh(new THREE.CircleGeometry(34, 32), new THREE.MeshPhongMaterial({ color: 0x2f9bd6, shininess: 120, specular: 0xffffff }));
  lake.rotation.x = -Math.PI / 2; lake.position.set(-30, 0.03, 0); lake.scale.set(1.8, 1, 1);
  scene.add(lake);
  const fountain = new THREE.Mesh(new THREE.CylinderGeometry(0.4, 2.2, 9, 10, 1, true), new THREE.MeshBasicMaterial({ color: 0xe8f6ff, transparent: true, opacity: 0.7 }));
  fountain.position.set(-30, 4.5, 0); scene.add(fountain);

  // ---- Road ribbons ----
  function ribbon(d0, d1, y, color, extra) {
    const pos = [], idx = [];
    for (let i = 0; i <= T.N; i++) {
      const s = i * STEP;
      at(s, d0, tmp); pos.push(tmp.x, y, tmp.z);
      at(s, d1, tmp); pos.push(tmp.x, y, tmp.z);
      if (i < T.N) { const a = i * 2; idx.push(a, a + 1, a + 2, a + 1, a + 3, a + 2); }
    }
    const g = new THREE.BufferGeometry();
    g.setAttribute('position', new THREE.Float32BufferAttribute(pos, 3));
    g.setIndex(idx); g.computeVertexNormals();
    const m = new THREE.Mesh(g, new THREE.MeshLambertMaterial(Object.assign({ color, side: THREE.DoubleSide }, extra || {})));
    scene.add(m);
    return m;
  }
  ribbon(-HALF, HALF, 0.02, 0x3c4047);
  ribbon(HALF, HALF + 3.8, 0.16, NY ? 0xbfc0bd : 0xd8d0c2);     // outer pavement
  ribbon(-HALF - 3.8, -HALF, 0.16, NY ? 0xbfc0bd : 0xd8d0c2);   // inner pavement
  ribbon(HALF, HALF + 0.35, 0.18, 0x30323a);    // curb
  ribbon(-HALF - 0.35, -HALF, 0.18, 0x30323a);

  // Markings: dashed lane lines, solid edges, zebras, stop lines, start line.
  const markGeos = [];
  const markMat = new THREE.MeshLambertMaterial({ color: 0xf5f5f0, polygonOffset: true, polygonOffsetFactor: -2, polygonOffsetUnits: -2 });
  function quad(s, d, len, wid, list) {
    const g = new THREE.PlaneGeometry(wid, len); g.rotateX(-Math.PI / 2);
    at(s, d, tmp); g.rotateY(headingOf(tmp)); g.translate(tmp.x, 0.04, tmp.z);
    (list || markGeos).push(g);
  }
  const nearEvent = s => LIGHTS.some(l => Math.abs(signedGap(s, l.s)) < 12) || ZEBRAS.some(z => Math.abs(signedGap(s, z.s)) < 5);
  for (let s = 0; s < L; s += 9) {
    if (nearEvent(s)) continue;
    quad(s, -1.75, 4, 0.16); quad(s, 1.75, 4, 0.16);
  }
  for (let s = 0; s < L; s += 2) { if (!LIGHTS.some(l => Math.abs(signedGap(s, l.s)) < 5.5)) { quad(s, -4.95, 2.05, 0.14); quad(s, 4.95, 2.05, 0.14); } }
  ZEBRAS.forEach(z => { for (let d = -4.5; d <= 4.6; d += 1.25) quad(z.s, d, 4, 0.62); quad(z.s - 4.5, 0, 0.35, HALF * 2); });
  LIGHTS.forEach(l => quad(l.s - 8, 0, 0.5, HALF * 2));
  scene.add(new THREE.Mesh(mergeGeometries(markGeos), markMat));
  // checkered start line
  const chk = canvasTex(128, 16, (g) => { for (let i = 0; i < 16; i++) for (let j = 0; j < 2; j++) { g.fillStyle = (i + j) % 2 ? '#111' : '#fff'; g.fillRect(i * 8, j * 8, 8, 8); } });
  const slGeo = [];
  quad(START_S, 0, 1.4, HALF * 2, slGeo);
  scene.add(new THREE.Mesh(slGeo[0], new THREE.MeshLambertMaterial({ map: chk, polygonOffset: true, polygonOffsetFactor: -3, polygonOffsetUnits: -3 })));

  // Side roads at the light junctions.
  LIGHTS.forEach(l => {
    at(l.s, 0, tmp);
    const g = new THREE.PlaneGeometry(10, 240); g.rotateX(-Math.PI / 2);
    const m = new THREE.Mesh(g, new THREE.MeshLambertMaterial({ color: 0x3c4047, polygonOffset: true, polygonOffsetFactor: -1 }));
    m.rotation.y = headingOf(tmp) + Math.PI / 2; m.position.set(tmp.x, 0.015, tmp.z); scene.add(m);
    l.cx = tmp.x; l.cz = tmp.z; l.rx = -tmp.hz; l.rz = tmp.hx;   // side road direction (= track right)
  });

  // Start gantry
  (function gantry() {
    at(START_S, 0, tmp);
    const h = headingOf(tmp);
    const grp = new THREE.Group();
    const postM = new THREE.MeshPhongMaterial({ color: 0xdfe3ea, shininess: 60 });
    [-HALF - 1.2, HALF + 1.2].forEach(d => { const p = new THREE.Mesh(new THREE.BoxGeometry(0.5, 7, 0.5), postM); p.position.set(-d, 3.5, 0); grp.add(p); });
    const ban = new THREE.Mesh(new THREE.BoxGeometry(HALF * 2 + 3, 1.6, 0.3), new THREE.MeshBasicMaterial({ map: textTex('PLAYGLOW CITY RACE', '#6C5CE7', '#fff', 512, 64, 'bold 40px Arial, sans-serif') }));
    ban.position.y = 7.2; grp.add(ban);
    grp.rotation.y = h; grp.position.set(tmp.x, 0, tmp.z); scene.add(grp);
  })();

  // ---- City: towers ----
  const PALETTES = NY ? [
    { tex: facadeTex('#8e4a36', '#3a4552', '#1f2731', '#ffe1a0', 4, 9), tint: 0xffffff },   // red brick
    { tex: facadeTex('#6e4c39', '#3d4a57', '#222a33', '#ffe8b0', 3, 6), tint: 0xffffff },   // brownstone
    { tex: facadeTex('#d8cdb8', '#4d5d70', '#2b3644', '#fff0c0', 4, 10), tint: 0xffffff },  // limestone art deco
    { tex: facadeTex('#8fa3b6', '#3d6b94', '#1f3c5c', '#ffe08a', 5, 10), tint: 0xffffff },  // glass
    { tex: facadeTex('#b5654a', '#4a5563', '#2b333d', '#fff1c4', 3, 5), tint: 0xffffff },   // low brick school
  ] : [
    { tex: facadeTex('#c9d6e2', '#5f8fb8', '#2f5b85', '#ffe9a8', 4, 8), tint: 0xffffff },
    { tex: facadeTex('#d9cfc0', '#77a9b8', '#3e6f7e', '#fff1c4', 4, 8), tint: 0xffffff },
    { tex: facadeTex('#e8e2d6', '#8aa4c4', '#4d6a8e', '#fff2c2', 3, 7), tint: 0xffffff },
    { tex: facadeTex('#a9b8c6', '#3f6f9c', '#203f60', '#ffe08a', 5, 10), tint: 0xffffff },
    { tex: facadeTex('#efe3cc', '#c7b08a', '#9b8462', '#fff1c4', 3, 5), tint: 0xffffff },   // stone, low rise
  ];
  PALETTES.forEach(p => { p.tex.wrapS = p.tex.wrapT = THREE.RepeatWrapping; p.geos = []; });
  // w = length along the road, dep = depth away from it; gap = space from the road edge
  function building(s, side, gap, w, dep, h, pal) {
    const d = side * (HALF + gap + dep / 2);
    const g = new THREE.BoxGeometry(dep, h, w);     // local x is across the road, z along it
    const uv = g.attributes.uv;
    for (let f = 0; f < 6; f++) {
      const faceW = f < 2 ? w : dep;
      for (let v = 0; v < 4; v++) {
        const k = f * 4 + v;
        if (f === 2 || f === 3) uv.setXY(k, 0.005, 0.005);
        else uv.setXY(k, uv.getX(k) * faceW / 16, uv.getY(k) * h / 28);
      }
    }
    at(s, d, tmp);
    g.rotateY(headingOf(tmp)); g.translate(tmp.x, h / 2, tmp.z);
    PALETTES[pal].geos.push(g);
  }
  const rnd = (a, b) => a + Math.random() * (b - a);
  function blocked(s, pad) {
    return LIGHTS.some(l => Math.abs(signedGap(s, l.s)) < (pad || 16));
  }
  // outer side (right)
  for (let s = 0; s < L;) {
    const zone = zoneAt(s);
    const w = rnd(13, 22);
    if (!blocked(s) && Math.abs(signedGap(s, START_S)) > 8) {
      if (zone === 'school') {
        if (Math.abs(signedGap(s, 472)) > 42) building(s, 1, 8, w, 16, rnd(7, 10), 4);
      } else if (zone === 'highway') {
        if (!NY) building(s, 1, 20 + rnd(0, 6), w, rnd(14, 20), rnd(70, 190), Math.floor(rnd(0, 4)));
      } else if (NY) {
        const r0 = Math.random();
        if (r0 < 0.45) building(s, 1, 4.5, w * 0.8, 14, rnd(13, 20), 1);                    // brownstone row
        else if (r0 < 0.75) building(s, 1, 5 + rnd(0, 4), w, rnd(16, 22), rnd(30, 70), 0);   // brick block
        else building(s, 1, 6 + rnd(0, 6), w, rnd(16, 22), rnd(90, 170), 2 + Math.floor(rnd(0, 2)));
      } else {
        const tall = Math.random() < 0.3;
        building(s, 1, 6 + rnd(0, 6), w, rnd(14, 22), tall ? rnd(70, 140) : rnd(18, 60), Math.floor(rnd(0, 4)));
      }
    }
    s += w + rnd(4, 10);
  }
  // inner side (left), straights only
  for (let s = 0; s < L;) {
    const w = rnd(12, 18);
    const onStraight = sample(s, tmp).k === 0 && sample(s + w, tmp2).k === 0 && sample(s - w, tmp2).k === 0;
    const zone = zoneAt(s);
    if (onStraight && !blocked(s) && zone !== 'highway' && Math.abs(signedGap(s, START_S)) > 10) {
      if (zone === 'school') building(s, -1, 6, w, 12, rnd(6, 8), 4);
      else if (NY) building(s, -1, 4.5, w * 0.8, 14, rnd(12, 22), Math.random() < 0.5 ? 0 : 1);
      else building(s, -1, 6 + rnd(0, 5), w, rnd(12, 18), rnd(14, 48), Math.floor(rnd(0, 4)));
    }
    s += w + rnd(6, 14);
  }
  // far skyline ring
  for (let i = 0; i < 46; i++) {
    const ang = (i / 46) * Math.PI * 2 + rnd(-0.04, 0.04);
    const rr = rnd(330, 420);
    const h = rnd(60, 210), w = rnd(18, 30);
    const g = new THREE.BoxGeometry(w, h, w);
    const uv = g.attributes.uv;
    for (let k = 0; k < uv.count; k++) uv.setXY(k, uv.getX(k) * w / 16, uv.getY(k) * h / 28);
    let fz = Math.sin(ang) * rr * 0.8;
    if (NY && fz < -B - 16) fz = -B - 470 - rnd(0, 60);   // far shore across the river
    g.rotateY(ang); g.translate(Math.cos(ang) * rr * 1.3, h / 2, fz);
    PALETTES[i % 4].geos.push(g);
  }
  PALETTES.forEach(p => {
    if (!p.geos.length) return;
    scene.add(new THREE.Mesh(mergeGeometries(p.geos), new THREE.MeshLambertMaterial({ map: p.tex })));
  });

  // School: sign on the building side + fence
  (function school() {
    at(472, HALF + 9.5, tmp);
    const sg = new THREE.Mesh(new THREE.PlaneGeometry(9, 2.2), new THREE.MeshBasicMaterial({ map: textTex(NY ? 'P.S. 24 SCHOOL' : 'SCHOOL', NY ? '#C6E21A' : '#FFC21A', '#222', 256, 64, NY ? 'bold 34px Arial, sans-serif' : undefined), side: THREE.DoubleSide }));
    sg.position.set(tmp.x, 3.2, tmp.z); sg.rotation.y = headingOf(tmp) + Math.PI / 2; scene.add(sg);
    [[-6, 0], [6, 0]].forEach(([o]) => {
      at(472 + o, HALF + 9.5, tmp);
      const p = new THREE.Mesh(new THREE.BoxGeometry(0.25, 3.2, 0.25), S.mat.dark); p.position.set(tmp.x, 1.6, tmp.z); scene.add(p);
    });
    const big = new THREE.Mesh(new THREE.BoxGeometry(22, 9, 60), new THREE.MeshLambertMaterial({ color: NY ? 0xb5654a : 0xf1e4c8 }));
    at(472, HALF + 22, tmp); big.rotation.y = headingOf(tmp); big.position.set(tmp.x, 4.5, tmp.z); scene.add(big);
    const roofB = new THREE.Mesh(new THREE.BoxGeometry(24, 0.8, 62), new THREE.MeshLambertMaterial({ color: NY ? 0x3d4450 : 0x2f80ed }));
    roofB.rotation.y = big.rotation.y; roofB.position.set(tmp.x, 9.2, tmp.z); scene.add(roofB);
  })();

  // Landmark supertall tower (original stepped spire) behind the highway.
  (function tower() {
    if (NY) {
      // Original Art Deco style tower: stepped setbacks, crown and needle.
      const m = new THREE.MeshPhongMaterial({ color: 0xd9d2c2, shininess: 40, specular: 0x555555 });
      const crown = new THREE.MeshPhongMaterial({ color: 0xc9ced6, shininess: 120, specular: 0xffffff });
      const g = new THREE.Group();
      let y = 0;
      [[44, 90], [34, 70], [26, 50], [18, 36], [12, 22]].forEach(([w, h]) => {
        const b = new THREE.Mesh(new THREE.BoxGeometry(w, h, w), m); b.position.y = y + h / 2; g.add(b); y += h;
      });
      const c = new THREE.Mesh(new THREE.CylinderGeometry(3, 7, 16, 8), crown); c.position.y = y + 8; g.add(c);
      const nd = new THREE.Mesh(new THREE.ConeGeometry(1.2, 46, 6), crown); nd.position.y = y + 39; g.add(nd);
      g.position.set(-A - 110, 0, 30); scene.add(g);
      return;
    }
    const m = new THREE.MeshPhongMaterial({ color: 0xc8d3df, shininess: 90, specular: 0x99aabb });
    const g = new THREE.Group();
    let y = 0, r = 22;
    const tiers = [70, 55, 45, 36, 28, 22, 16];
    tiers.forEach((h, i) => {
      const c = new THREE.Mesh(new THREE.CylinderGeometry(r * 0.82, r, h, 6), m);
      c.position.y = y + h / 2; c.rotation.y = i * 0.35; g.add(c);
      y += h; r *= 0.74;
    });
    const sp = new THREE.Mesh(new THREE.ConeGeometry(r * 0.9, 70, 6), m); sp.position.y = y + 35; g.add(sp);
    g.position.set(40, 0, -B - 150); scene.add(g);
  })();

  // ---- Palms + lamps (instanced) ----
  const palmSpots = [];
  for (let s = 6; s < L; s += 16) {
    if (blocked(s, 14) || ZEBRAS.some(z => Math.abs(signedGap(s, z.s)) < 7)) continue;
    const zone = zoneAt(s);
    if (zone === 'highway') { palmSpots.push([s, -HALF - 2]); if (NY && Math.random() < 0.5) palmSpots.push([s + 8, -HALF - 6]); }
    else if (Math.random() < 0.55) palmSpots.push([s, Math.random() < 0.5 ? HALF + 2.6 : -HALF - 2.6]);
  }
  const parkPalms = [];
  for (let i = 0; i < 40; i++) parkPalms.push([rnd(-A + 40, A - 40), rnd(-B + 40, B - 40)]);
  const totalPalms = palmSpots.length + parkPalms.length;
  const trunkGeo = NY ? new THREE.CylinderGeometry(0.18, 0.28, 4, 6) : new THREE.CylinderGeometry(0.16, 0.3, 7, 6);
  trunkGeo.translate(0, NY ? 2 : 3.5, 0);
  const frondParts = [];
  if (NY) {
    [[0, 5.2, 0, 2.3], [0.9, 4.6, 0.5, 1.6], [-0.8, 4.7, -0.4, 1.7]].forEach(([x, y, z, r]) => {
      const c = new THREE.IcosahedronGeometry(r, 1); c.translate(x, y, z); frondParts.push(c);
    });
  } else for (let i = 0; i < 7; i++) {
    const f = new THREE.ConeGeometry(0.5, 3.6, 4); f.scale(1, 1, 0.25); f.translate(0, 1.8, 0);
    f.rotateX(1.95); f.rotateY((i / 7) * Math.PI * 2); f.translate(0, 7, 0);
    frondParts.push(f);
  }
  const frondGeo = mergeGeometries(frondParts);
  const trunks = new THREE.InstancedMesh(trunkGeo, new THREE.MeshLambertMaterial({ color: 0x8b6a45 }), totalPalms);
  const fronds = new THREE.InstancedMesh(frondGeo, new THREE.MeshLambertMaterial({ color: NY ? 0x3f8f3a : 0x2e9b46 }), totalPalms);
  const mtx = new THREE.Matrix4(), q = new THREE.Quaternion(), v3 = new THREE.Vector3(), sc3 = new THREE.Vector3();
  let pi = 0;
  function putPalm(x, z) {
    const s = rnd(0.85, 1.15);
    q.setFromAxisAngle(v3.set(0, 1, 0), rnd(0, 6.28)); sc3.set(s, s, s);
    mtx.compose(v3.set(x, 0, z), q, sc3);
    trunks.setMatrixAt(pi, mtx); fronds.setMatrixAt(pi, mtx); pi++;
  }
  palmSpots.forEach(([s, d]) => { at(s, d, tmp); putPalm(tmp.x, tmp.z); });
  parkPalms.forEach(([x, z]) => putPalm(x, z));
  scene.add(trunks, fronds);

  const lampSpots = [];
  for (let s = 10; s < L; s += 34) if (!blocked(s, 10)) lampSpots.push(s);
  const poleGeo = new THREE.CylinderGeometry(0.09, 0.12, 7.5, 6); poleGeo.translate(0, 3.75, 0);
  const armGeo = new THREE.BoxGeometry(0.12, 0.12, 2.2); armGeo.translate(0, 7.4, 1);
  const lampHead = new THREE.BoxGeometry(0.5, 0.15, 0.8); lampHead.translate(0, 7.3, 2);
  const poleAll = mergeGeometries([poleGeo, armGeo, lampHead]);
  const lamps = new THREE.InstancedMesh(poleAll, new THREE.MeshLambertMaterial({ color: 0x9aa3ad }), lampSpots.length);
  lampSpots.forEach((s, i) => {
    at(s, HALF + 1.2, tmp);
    q.setFromAxisAngle(v3.set(0, 1, 0), headingOf(tmp) - Math.PI / 2); sc3.set(1, 1, 1);
    mtx.compose(v3.set(tmp.x, 0, tmp.z), q, sc3); lamps.setMatrixAt(i, mtx);
  });
  scene.add(lamps);

  // ---- Dubai: metro line along the highway. New York: river, bridge, boat ----
  const metroD = HALF + 15;
  const metroGeos = [];
  const mS0 = 560, mS1 = 990;
  let boat = null, boatX = -300;
  if (NY) {
    const water = new THREE.Mesh(new THREE.PlaneGeometry(1400, 420), new THREE.MeshLambertMaterial({ color: 0x2f6688 }));
    water.rotation.x = -Math.PI / 2; water.position.set(0, 0.08, -B - 16 - 210); scene.add(water);
    // riverside railing
    const rail = new THREE.Mesh(new THREE.BoxGeometry(2 * A, 1, 0.3), S.mat.dark); rail.position.set(0, 0.6, -B - HALF - 4); scene.add(rail);
    // original suspension bridge crossing the river
    const bm = new THREE.MeshLambertMaterial({ color: 0x7d8a96 });
    const bridge = new THREE.Group();
    const deck = new THREE.Mesh(new THREE.BoxGeometry(14, 2.4, 420), bm); deck.position.set(0, 24, 0); bridge.add(deck);
    [-110, 110].forEach(z => {
      [-6, 6].forEach(x => { const t = new THREE.Mesh(new THREE.BoxGeometry(3, 80, 4), bm); t.position.set(x, 40, z); bridge.add(t); });
      const beam = new THREE.Mesh(new THREE.BoxGeometry(15, 4, 4), bm); beam.position.set(0, 74, z); bridge.add(beam);
    });
    [-6, 6].forEach(x => {
      for (let i = 0; i < 40; i++) {
        const z0 = -210 + i * 10.5, z1 = z0 + 10.5;
        const yf = z => { const zz = Math.abs(z); return zz <= 110 ? 30 + 44 * Math.pow(zz / 110, 2) : 74 - (zz - 110) * 0.45; };
        const y0 = yf(z0), y1 = yf(z1), len = Math.hypot(10.5, y1 - y0);
        const cbl = new THREE.Mesh(new THREE.BoxGeometry(0.5, 0.5, len), bm);
        cbl.position.set(x, (y0 + y1) / 2, (z0 + z1) / 2); cbl.rotation.x = -Math.atan2(y1 - y0, 10.5); bridge.add(cbl);
      }
    });
    bridge.position.set(260, 0, -B - 230); scene.add(bridge);
    // a ferry boat on the river
    boat = new THREE.Group();
    const hull = new THREE.Mesh(new THREE.BoxGeometry(26, 3, 8), new THREE.MeshLambertMaterial({ color: 0xf28c28 }));
    const cab = new THREE.Mesh(new THREE.BoxGeometry(14, 4, 6), new THREE.MeshLambertMaterial({ color: 0xf4f6f8 }));
    hull.position.y = 1.2; cab.position.y = 4.6; boat.add(hull, cab);
    boat.position.set(boatX, 0, -B - 90); scene.add(boat);
  }
  if (!NY) for (let s = mS0; s < mS1; s += 4) {
    const g = new THREE.BoxGeometry(3.4, 1.1, 4.1);
    at(s, metroD, tmp); g.rotateY(headingOf(tmp)); g.translate(tmp.x, 9, tmp.z); metroGeos.push(g);
    if (Math.round(s) % 28 === 0) {
      const p = new THREE.BoxGeometry(1.4, 8.5, 1.4); p.translate(tmp.x, 4.25, tmp.z); metroGeos.push(p);
    }
  }
  if (metroGeos.length) scene.add(new THREE.Mesh(mergeGeometries(metroGeos), new THREE.MeshLambertMaterial({ color: 0xcfd3d8 })));
  const train = new THREE.Group();
  const trainTex = canvasTex(256, 32, (g) => {
    g.fillStyle = '#f4f6f8'; g.fillRect(0, 0, 256, 32);
    g.fillStyle = '#e53935'; g.fillRect(0, 24, 256, 5);
    g.fillStyle = '#20354d'; for (let i = 0; i < 10; i++) g.fillRect(8 + i * 25, 6, 16, 13);
  });
  for (let i = 0; i < 4; i++) {
    const car = new THREE.Mesh(new THREE.BoxGeometry(2.8, 2.6, 15), new THREE.MeshLambertMaterial({ map: trainTex }));
    car.userData.off = i * 15.6; train.add(car);
  }
  if (!NY) scene.add(train);
  let trainS = mS0 + 20, trainDir = 1;

  // ---- Speed signs ----
  const signDefs = [{ s: START_S + 16, limit: CITY.limits.city }];
  ZONES.forEach(z => { signDefs.push({ s: z.a + 2, limit: CITY.limits[z.name] }); signDefs.push({ s: z.b + 2, limit: CITY.limits.city }); });
  const signPost = new THREE.CylinderGeometry(0.07, 0.07, 2.6, 6); signPost.translate(0, 1.3, 0);
  const texCache = {};
  signDefs.forEach(sd => {
    at(sd.s, HALF + 1.6, tmp);
    const p = new THREE.Mesh(signPost, S.mat.dark); p.position.set(tmp.x, 0, tmp.z); scene.add(p);
    const t = texCache[sd.limit] || (texCache[sd.limit] = NY ? signTexUS(sd.limit) : signTex(sd.limit));
    const disc = new THREE.Mesh(NY ? new THREE.PlaneGeometry(1.2, 1.5) : new THREE.CircleGeometry(0.75, 24), new THREE.MeshBasicMaterial({ map: t, side: THREE.DoubleSide }));
    disc.position.set(tmp.x, 3.1, tmp.z); disc.rotation.y = headingOf(tmp) + Math.PI; scene.add(disc);
  });
  // School warning signs and zebra signs
  ZEBRAS.forEach(z => {
    at(z.s - 22, HALF + 1.6, tmp);
    const p = new THREE.Mesh(signPost, S.mat.dark); p.position.set(tmp.x, 0, tmp.z); scene.add(p);
    const tx = emojiTex(z.school ? '🚸' : '🚶', z.school ? (NY ? '#C6E21A' : '#FFC21A') : '#2F80ED');
    const sg = new THREE.Mesh(new THREE.PlaneGeometry(1.4, 1.4), new THREE.MeshBasicMaterial({ map: tx, transparent: true, side: THREE.DoubleSide }));
    sg.position.set(tmp.x, 3.1, tmp.z); sg.rotation.y = headingOf(tmp) + Math.PI; scene.add(sg);
  });

  // ---- Traffic lights ----
  const lampGeo = new THREE.SphereGeometry(0.24, 12, 10);
  LIGHTS.forEach((l, i) => {
    l.off = i * 7.3 + Math.random() * 6;
    l.state = 'g';
    const grp = new THREE.Group();
    const pole = new THREE.Mesh(new THREE.CylinderGeometry(0.14, 0.16, 6.4, 8), S.mat.dark); pole.position.set(0, 3.2, 0);
    const arm = new THREE.Mesh(new THREE.BoxGeometry(HALF * 2 + 0.6, 0.2, 0.2), S.mat.dark); arm.position.set(HALF + 0.3, 6.2, 0);
    const box = new THREE.Mesh(new THREE.BoxGeometry(0.75, 2.1, 0.5), new THREE.MeshLambertMaterial({ color: 0x15171b }));
    box.position.set(HALF + 1.2, 5.2, 0);
    const box2 = box.clone(); box2.position.set(0.05, 4, 0.0); box2.scale.set(0.8, 0.8, 0.8);
    grp.add(pole, arm, box, box2);
    l.mats = {
      r: new THREE.MeshBasicMaterial({ color: 0x3a0f0f }),
      y: new THREE.MeshBasicMaterial({ color: 0x3a300f }),
      g: new THREE.MeshBasicMaterial({ color: 0x0f3a1a }),
    };
    [['r', 0.62], ['y', 0], ['g', -0.62]].forEach(([k, y]) => {
      const b1 = new THREE.Mesh(lampGeo, l.mats[k]); b1.position.set(HALF + 1.2, 5.2 + y, -0.26); grp.add(b1);
      const b2 = new THREE.Mesh(lampGeo, l.mats[k]); b2.scale.setScalar(0.8); b2.position.set(0.05, 4 + y * 0.8, -0.22); grp.add(b2);
    });
    at(l.s - 8, HALF + 1.2, tmp);
    // with rotation = heading, local +x points across the road (left)
    grp.rotation.y = headingOf(tmp);
    grp.position.set(tmp.x, 0.15, tmp.z);
    scene.add(grp);
    l.cross = [];
    l.spawnT = 0;
  });
  function lightPhase(l, t) { return (t + l.off) % CYCLE_T; }
  function setLightLook(l) {
    const on = { r: 0xff2a2a, y: 0xffc21a, g: 0x22e06b }, off = { r: 0x3a0f0f, y: 0x3a300f, g: 0x0f3a1a };
    ['r', 'y', 'g'].forEach(k => l.mats[k].color.setHex(l.state === k ? on[k] : off[k]));
  }

  // ---- Zebra people ----
  const PEOPLE = NY ? ['casual', 'suit', 'hoodie', 'kid', 'abaya', 'kurta'] : ['kandura', 'abaya', 'kid', 'casual', 'kurta'];
  ZEBRAS.forEach(z => { z.peds = []; z.cool = 4; z.busy = false; });
  function spawnPeds(z) {
    const n = 1 + Math.floor(Math.random() * 3);
    const dir = Math.random() < 0.5 ? 1 : -1;
    for (let i = 0; i < n; i++) {
      const kind = z.school ? (i === 0 ? (NY ? 'casual' : 'abaya') : 'kid') : PEOPLE[Math.floor(Math.random() * PEOPLE.length)];
      const m = makePerson(kind);
      scene.add(m);
      z.peds.push({ m, d: -dir * (HALF + 3.2 + i * 0.9), dir, along: (i - 1) * 1.1, wait: 1.2 + i * 0.25, ph: Math.random() * 6 });
    }
  }

  // ---- Racers ----
  const playerColor = RIDE_COLORS[opts.color] || RIDE_COLORS.red;
  const otherColors = Object.keys(RIDE_COLORS).filter(k => RIDE_COLORS[k] !== playerColor).slice(0, 4);
  const grid = [[32, -3.5], [32, 3.5], [24, 0], [16, -3.5], [16, 3.5]];
  const racers = [];
  const playerSlot = 2;
  let ri = 0;
  for (let i = 0; i < 5; i++) {
    const isP = i === playerSlot;
    const info = isP ? { name: opts.name || 'You', skill: 1, react: 0 } : RIVALS[ri];
    const color = isP ? playerColor : RIDE_COLORS[otherColors[ri]];
    const mesh = ride === 'bike' ? makeBike(S, color) : makeCar(S, color);
    if (!isP) {
      const tag = new THREE.Sprite(new THREE.SpriteMaterial({ map: pillTex(info.name), depthTest: false }));
      tag.scale.set(2.6, 0.65, 1); tag.position.y = ride === 'bike' ? 2.6 : 2.4; tag.renderOrder = 5;
      mesh.add(tag);
      ri++;
    }
    scene.add(mesh);
    racers.push({
      tag: isP ? null : mesh.children[mesh.children.length - 1],
      isP, name: info.name, skill: info.skill, react: info.react, color,
      u: grid[i][0], u0: grid[i][0], d: grid[i][1], dT: grid[i][1], v: 0, mesh,
      finished: false, finishT: 0, brake: false, wob: 0, laneCool: 0, steer: 0,
    });
  }
  const P = racers[playerSlot];

  // ---- Perks ----
  const coinGeo = new THREE.CylinderGeometry(0.42, 0.42, 0.1, 16); coinGeo.rotateZ(Math.PI / 2);
  const coinMat = new THREE.MeshPhongMaterial({ color: 0xffc21a, emissive: 0x6a4a00, shininess: 100, specular: 0xffffff });
  const coins = [];
  const coinRows = [70, 180, 300, 410, 540, 680, 760, 860, 1000, 1140];
  coinRows.forEach(s0 => {
    const lane = LANES[Math.floor(Math.random() * 3)];
    for (let i = 0; i < 5; i++) coins.push({ s: s0 + i * 3, d: lane, lap: -1 });
  });
  const coinMesh = new THREE.InstancedMesh(coinGeo, coinMat, coins.length);
  coinMesh.frustumCulled = false;
  scene.add(coinMesh);
  const PERK_DEFS = {
    shield: { e: '🛡️', ring: '#4FC3F7' },
    clock:  { e: '⏱️', ring: '#2BB673' },
    boost:  { e: '⚡', ring: '#FF7A59' },
  };
  const perks = [
    { s: 330, kind: 'shield' }, { s: 1000, kind: 'shield' },
    { s: 720, kind: 'clock' }, { s: 1160, kind: 'clock' },
    { s: 640, kind: 'boost' }, { s: 830, kind: 'boost' },
  ];
  perks.forEach(p => {
    p.d = LANES[Math.floor(Math.random() * 3)]; p.lap = -1;
    p.m = new THREE.Sprite(new THREE.SpriteMaterial({ map: emojiTex(PERK_DEFS[p.kind].e, PERK_DEFS[p.kind].ring) }));
    p.m.scale.set(1.6, 1.6, 1);
    at(p.s, p.d, tmp); p.m.position.set(tmp.x, 1.3, tmp.z);
    scene.add(p.m);
  });

  // ---- Game state ----
  const G = {
    t: 0, raceT: 0, clock: 0, phase: 'count', countT: 3.6, paused: false,
    coins: 0, shield: 0, boostT: 0, clockBonus: 0,
    penalties: [], safe: 100, overT: 0, underT: 0, speedFlag: false,
    step: opts.auto ? 0 : -1, stepT: 0, gasHeld: false, braked: false, waiting: false,
    msgT: 0, lastSay: -99, finishT: 0, edgeT: 0, warnBeepT: 0,
    input: { left: false, right: false, gas: false, brake: false },
  };

  function say(text, force) {
    if (!opts.voice) return;
    if (!force && G.t - G.lastSay < 3.2) return;
    G.lastSay = G.t;
    try { Audio.speak(text, 'en'); } catch (e) {}
  }
  function flash(text, kind, ms) {
    ui.msg.textContent = text;
    ui.msg.className = 'rr-msg show' + (kind ? ' ' + kind : '');
    G.msgT = (ms || 2200) / 1000;
  }
  function penalty(type, secs, points, text, voice) {
    if (G.shield > 0) {
      G.shield--;
      flash('🛡️ Shield saved you! ' + text, 'warn');
      say('Your shield saved you. ' + voice, true);
      updatePerkUI();
      return;
    }
    G.penalties.push({ type, secs, points, lap: lapOf(P) });
    G.safe = Math.max(0, G.safe - points);
    flash(text + '  +' + secs + ' s', 'bad', 2600);
    say(voice, true);
    beep(220, 0.25, 'square', 0.16);
  }
  function updatePerkUI() {
    ui.perk.innerHTML = (G.shield ? '<span>🛡️ x' + G.shield + '</span>' : '') + (G.boostT > 0 ? '<span>⚡</span>' : '');
  }
  function lapOf(r) { return Math.min(laps, Math.max(1, Math.floor((r.u - START_S) / L) + 1)); }

  // ---- Sound: engine hum (own context, started from the Start tap) ----
  let actx = null, eng = null;
  try {
    const AC = window.AudioContext || window.webkitAudioContext;
    if (AC && opts.sound !== false) {
      actx = new AC();
      if (actx.state === 'suspended') actx.resume();
      const o1 = actx.createOscillator(), o2 = actx.createOscillator();
      const lp = actx.createBiquadFilter(), gn = actx.createGain();
      o1.type = 'sawtooth'; o2.type = ride === 'bike' ? 'square' : 'triangle';
      lp.type = 'lowpass'; lp.frequency.value = 700;
      gn.gain.value = 0.0001;
      o1.connect(lp); o2.connect(lp); lp.connect(gn); gn.connect(actx.destination);
      o1.start(); o2.start();
      eng = { o1, o2, gn, lp };
    }
  } catch (e) { actx = null; eng = null; }
  function beep(freq, dur, type, gain) {
    if (!actx) { try { Audio.beep({ freq, duration: dur, type, gain }); } catch (e) {} return; }
    try {
      const o = actx.createOscillator(), g = actx.createGain();
      o.type = type || 'sine'; o.frequency.value = freq;
      g.gain.setValueAtTime(gain || 0.2, actx.currentTime);
      g.gain.exponentialRampToValueAtTime(0.001, actx.currentTime + dur);
      o.connect(g); g.connect(actx.destination); o.start(); o.stop(actx.currentTime + dur + 0.02);
    } catch (e) {}
  }

  // ---- Input ----
  const keyMap = { ArrowLeft: 'left', a: 'left', A: 'left', ArrowRight: 'right', d: 'right', D: 'right', ArrowUp: 'gas', w: 'gas', W: 'gas', ArrowDown: 'brake', s: 'brake', S: 'brake', ' ': 'brake' };
  function onKey(e) {
    const k = keyMap[e.key];
    if (e.key === 'Escape' && e.type === 'keydown') { togglePause(); return; }
    if (!k) return;
    e.preventDefault();
    G.input[k] = e.type === 'keydown';
  }
  window.addEventListener('keydown', onKey);
  window.addEventListener('keyup', onKey);
  host.querySelectorAll('.rr-ctl button').forEach(btn => {
    const k = btn.getAttribute('data-k');
    const down = e => { e.preventDefault(); G.input[k] = true; btn.classList.add('on'); if (actx && actx.state === 'suspended') actx.resume(); };
    const up = e => { e.preventDefault(); G.input[k] = false; btn.classList.remove('on'); };
    btn.addEventListener('pointerdown', down);
    btn.addEventListener('pointerup', up);
    btn.addEventListener('pointercancel', up);
    btn.addEventListener('pointerleave', up);
    btn.addEventListener('contextmenu', e => e.preventDefault());
  });
  function togglePause(force) {
    if (G.phase === 'done') return;
    G.paused = typeof force === 'boolean' ? force : !G.paused;
    ui.pm.hidden = !G.paused;
    if (eng) eng.gn.gain.value = 0.0001;
    if (G.paused) try { Audio.stop(); } catch (e) {}
  }
  $('.rr-pause').addEventListener('click', () => togglePause());
  ui.pm.addEventListener('click', e => {
    const b = e.target.closest('[data-pm]');
    if (!b) return;
    const a = b.getAttribute('data-pm');
    if (a === 'resume') togglePause(false);
    else { destroy(); cb.onQuit(a); }
  });
  function onVis() { if (document.hidden && G.phase !== 'done') togglePause(true); }
  document.addEventListener('visibilitychange', onVis);

  // ---- Mini map ----
  const mapCtx = ui.map.getContext('2d');
  const mapBg = document.createElement('canvas'); mapBg.width = 132; mapBg.height = 76;
  const mx = x => 66 + x / (A + 14) * 60, mz = z => 38 + z / (B + 14) * 33;
  (function drawMapBg() {
    const g = mapBg.getContext('2d');
    g.strokeStyle = 'rgba(255,255,255,0.9)'; g.lineWidth = 4; g.lineJoin = 'round';
    g.beginPath();
    for (let i = 0; i <= T.N; i += 8) { const k = i % T.N; const x = mx(T.X[k]), z = mz(T.Z[k]); if (i === 0) g.moveTo(x, z); else g.lineTo(x, z); }
    g.closePath(); g.stroke();
    LIGHTS.forEach(l => { sample(l.s, tmp); g.fillStyle = '#FFC21A'; g.fillRect(mx(tmp.x) - 2, mz(tmp.z) - 2, 4, 4); });
  })();
  function drawMap() {
    mapCtx.clearRect(0, 0, 132, 76);
    mapCtx.drawImage(mapBg, 0, 0);
    racers.forEach(r => {
      if (r.isP) return;
      sample(r.u, tmp); mapCtx.fillStyle = r.color; mapCtx.beginPath(); mapCtx.arc(mx(tmp.x), mz(tmp.z), 3, 0, 7); mapCtx.fill();
    });
    sample(P.u, tmp);
    mapCtx.fillStyle = '#fff'; mapCtx.beginPath(); mapCtx.arc(mx(tmp.x), mz(tmp.z), 5, 0, 7); mapCtx.fill();
    mapCtx.fillStyle = P.color; mapCtx.beginPath(); mapCtx.arc(mx(tmp.x), mz(tmp.z), 3.4, 0, 7); mapCtx.fill();
  }

  // ---- Helpers for driving ----
  // Stop points ahead of a racer: red/amber lights, busy zebras, blocked junctions.
  function stopAhead(r, look) {
    let best = Infinity;
    const nose = r.u + NOSE;
    LIGHTS.forEach(l => {
      const dist = ahead(nose, l.s - 8.4);
      if (dist > look) return;
      if (l.state === 'r') best = Math.min(best, dist);
      else if (l.state === 'y' && !r.isP && dist > (r.v * r.v) / 9 + 2) best = Math.min(best, dist);
      if (junctionBusy(l)) best = Math.min(best, ahead(nose, l.s - 6.8));
    });
    ZEBRAS.forEach(z => {
      if (z.busy || (z.pending && !r.isP)) {
        const dist = ahead(nose, z.s - 4.6);
        if (dist <= look) best = Math.min(best, dist);
      }
    });
    return best;
  }
  // A red/amber light, people at a zebra or a busy junction just ahead of the player.
  function ruleAhead() {
    const nose = P.u + NOSE;
    return LIGHTS.some(l => (l.state !== 'g' && ahead(nose, l.s - 8) < 25) || (junctionBusy(l) && ahead(nose, l.s - 6.4) < 25)) ||
      ZEBRAS.some(z => (z.busy || z.peds.length > 0) && ahead(nose, z.s - 4.4) < 25);
  }
  function junctionBusy(l) { return l.cross.some(c => Math.abs(c.t) < HALF + 2.8); }
  function boxOccupied(l) { return racers.some(r => Math.abs(signedGap(r.u, l.s)) < 7.5); }

  // Order for HUD: by distance; finished racers first by time.
  function standings() {
    return racers.slice().sort((a, b) => {
      if (a.finished && b.finished) return a.finishT - b.finishT;
      if (a.finished) return -1;
      if (b.finished) return 1;
      return b.u - a.u;
    });
  }

  // ---- Update ----
  const VEH = ride === 'bike'
    ? { acc: 5.6, top: TOP_MS, brake: 12, cornerOK: 15.5, len: 2.4 }
    : { acc: 5.0, top: TOP_MS, brake: 11, cornerOK: 17, len: 4.6 };
  const NOSE = ride === 'bike' ? 1.1 : 2.2;   // centre to front bumper
  let lastZone = zoneAt(P.u);

  function updateRacerAI(r, dt) {
    if (r.finished && r.u > finishU + 60) { r.v = Math.max(0, r.v - 6 * dt); r.u += r.v * dt; return; }
    const s = r.u;
    let target = limitMs(s) * r.skill;
    if (G.clock < r.react) target = 0;
    // corners and slow corners ahead
    sample(s + 14, tmp);
    if (tmp.k > 0 || sample(s, tmp2).k > 0) target = Math.min(target, 15.2 * r.skill);
    const stop = stopAhead(r, 70);
    if (stop < Infinity) target = Math.min(target, Math.sqrt(Math.max(0, 2 * 5.5 * (stop - 1.2))));
    // car ahead in my lane
    let front = null, fGap = 99;
    racers.forEach(o => {
      if (o === r) return;
      const gap = o.u - r.u;
      if (gap > 0 && gap < 16 && Math.abs(o.d - r.d) < 2.2 && gap < fGap) { fGap = gap; front = o; }
    });
    r.laneCool -= dt;
    if (front) {
      if (r.laneCool <= 0 && stop > 40) {
        const options = LANES.filter(ln => Math.abs(ln - r.dT) > 1 && Math.abs(ln - r.dT) < 4);
        for (const ln of options) {
          const free = racers.every(o => o === r || Math.abs(o.d - ln) > 2.2 || o.u - r.u < -8 || o.u - r.u > 18);
          if (free) { r.dT = ln; r.laneCool = 3; break; }
        }
      }
      if (fGap < 12) target = Math.min(target, front.v * (fGap < 6.5 ? 0.6 : 0.97));
    }
    const dv = target - r.v;
    r.v += dv > 0 ? Math.min(dv, 3.4 * dt) : Math.max(dv, -9 * dt);
    if (r.v < 0) r.v = 0;
    r.brake = dv < -0.5;
    const dd = r.dT - r.d;
    r.steer = Math.max(-1, Math.min(1, dd));
    r.d += Math.max(-2.2 * dt, Math.min(2.2 * dt, dd));
    r.u += r.v * dt;
  }

  function updatePlayer(dt) {
    const r = P;
    const s = r.u;
    const lim = limitMs(s);
    const inp = G.input;
    const done = G.phase !== 'race';
    if (done) {
      r.v = Math.max(0, r.v - 5 * dt); r.brake = true;
    } else if (inp.brake) {
      // BRAKE: slow down hard; when let go, Easy drops to the lowest speed (20),
      // or waits at 0 if a red light or zebra is just ahead.
      r.v = Math.max(0, r.v - VEH.brake * dt); r.brake = true;
      G.braked = true; G.gasHeld = false; G.step = -1;
    } else {
      r.brake = false;
      if (inp.gas) {
        // GAS: climb the speed steps (20, 25, 35, 50, 60 ... 200), one step at a time.
        if (!G.gasHeld) { G.gasHeld = true; G.stepT = 0; G.step = stepAbove(r.v); G.waiting = false; G.braked = false; }
        G.stepT += dt;
        if (G.stepT >= 0.6) { G.stepT = 0; G.step = Math.min(LAD.length - 1, G.step + 1); }
      } else {
        if (G.gasHeld) { G.gasHeld = false; G.stepT = 0; G.step = stepAtOrBelow(r.v); }
        if (G.braked) {
          G.braked = false; G.stepT = 0;
          if (opts.auto) { if (r.v < 1.5 && ruleAhead()) G.waiting = true; else G.step = 0; }
          else G.step = stepAtOrBelow(r.v);
        }
        if (G.waiting) {
          G.step = -1;
          if (!ruleAhead()) { G.waiting = false; G.step = 0; }
        } else {
          // GAS let go: step back down (200, 180, 160 ...), Easy never below 20.
          G.stepT += dt;
          const floor = opts.auto ? 0 : -1;
          if (G.stepT >= 0.9) { G.stepT = 0; if (G.step > floor) G.step--; }
        }
      }
      const target = G.step < 0 ? 0 : LAD[G.step];
      // quick moves so the speed settles on each step (25, 35, 50 ...) and holds there
      if (r.v < target) r.v = Math.min(target, r.v + 11 * dt * (G.boostT > 0 ? 2 : 1));
      else r.v = Math.max(target, r.v - 7 * dt);
    }
    if (G.boostT > 0 && !inp.brake && !done && r.v < lim) { r.v = Math.min(lim, r.v + 10 * dt); G.step = Math.max(G.step, stepAtOrBelow(r.v)); }
    // steering
    const steer = done ? 0 : (inp.left ? -1 : 0) + (inp.right ? 1 : 0);
    r.steer += (steer - r.steer) * Math.min(1, dt * 8);
    if (r.v > 0.4) r.d += r.steer * Math.min(5.2, 1.6 + r.v * 0.22) * dt;
    // corners push wide when too fast (all corners turn left, so wide is right)
    sample(s, tmp);
    if (tmp.k > 0 && r.v > VEH.cornerOK) {
      r.d += (r.v - VEH.cornerOK) * 0.55 * dt;
      if (r.d > 3.9 && G.t - G.lastSay > 5) { flash('Slow down for the turn', 'warn'); say('Slow down before a turn.'); }
    }
    if (r.d > 4.4 || r.d < -4.4) {
      r.d = Math.max(-4.4, Math.min(4.4, r.d));
      if (r.v > 7) { r.v -= 7 * dt; r.wob = 0.3; }
    }
    // blockers: never drive into people or crossing cars
    let stopAt = Infinity;
    ZEBRAS.forEach(z => {
      if (!z.busy) return;
      const dist = ahead(s + NOSE, z.s - 4.4);
      if (dist < 9 && dist < stopAt) stopAt = dist;
      if (dist < 9 && !z.flagged && r.v > 4.5) {
        z.flagged = true;
        r.v = Math.min(r.v, 2);
        // Only a penalty when the people were already on the road for a while.
        if (z.busyT > 1.0) penalty('zebra', 5, 25, '🚶 Stop! People are crossing.', 'Stop! People are crossing. Always wait at the zebra crossing.');
        else { flash('🚶 People crossing. Wait for them.', 'warn'); say('People are crossing. Wait for them.'); }
      }
    });
    LIGHTS.forEach(l => {
      if (!junctionBusy(l)) return;
      const dist = ahead(s + NOSE, l.s - 6.4);
      if (dist < 6 && dist < stopAt) stopAt = dist;
    });
    let adv = r.v * dt;
    if (stopAt < Infinity && adv >= stopAt - 0.3) { adv = Math.max(0, stopAt - 0.3); r.v = 0; }
    const prevU = r.u;
    r.u += adv;
    // red light crossing
    if (G.phase === 'race') LIGHTS.forEach(l => {
      const stopS = l.s - 8 - NOSE;
      const a = ahead(prevU, stopS);
      if (a > 0 && a <= r.u - prevU) {
        if (l.state === 'r') penalty('red', 5, 25, '🔴 That light was red!', 'That light was red. Red means stop. Wait for green.');
        else if (l.state === 'y') { flash('🟡 Amber means get ready to stop', 'warn'); say('Amber means get ready to stop.'); }
      }
    });
    // bumping (soft, kid safe)
    racers.forEach(o => {
      if (o === r) return;
      const gap = o.u - r.u;
      if (Math.abs(gap) < VEH.len && Math.abs(o.d - r.d) < (ride === 'bike' ? 1.2 : 1.9)) {
        if (gap > 0) { r.u = o.u - VEH.len; r.v = Math.min(r.v, o.v * 0.9); }
        else { o.u = r.u - VEH.len; o.v = Math.min(o.v, r.v * 0.9); }
        r.d += (r.d >= o.d ? 1 : -1) * 0.6 * dt * 10;
        r.wob = 0.35;
        if (G.t - G.lastSay > 6) beep(160, 0.12, 'square', 0.12);
      }
    });
    // speeding
    if (G.phase === 'race') {
      const spd = r.v / CITY.toMs, limK = limitAt(r.u), overKmh = (r.v - limitMs(r.u)) * 3.6;
      if (spd > limK + CITY.grace) {
        G.overT += dt; G.underT = 0;
        // First penalty after 1.8 s, then again every 2.5 s you keep speeding.
        // The further over the limit, the bigger it is (3 s + 1 s per 12 km/h over),
        // so going too fast never wins the race.
        if (G.overT > 1.8) {
          G.overT = -0.7;
          penalty('speed', 3 + Math.round(overKmh / 12), 10, '🚨 Too fast! Limit ' + limK, G.speedFlag ? 'Slow down! The limit is ' + limK + CITY.sayUnit + '.' : 'Too fast! The speed limit here is ' + limK + CITY.sayUnit + '.');
          G.speedFlag = true;
        }
      } else {
        G.overT = 0;
        if (spd <= limK) { G.underT += dt; if (G.underT > 4) G.speedFlag = false; }
      }
      const z = zoneAt(r.u);
      if (z !== lastZone) {
        const lz = CITY.limits[z], u = ' ' + CITY.unit;
        if (z === 'school') { flash('🚸 School zone: ' + lz + u, 'warn'); say('School zone. Slow down to ' + lz + CITY.sayUnit + '.'); }
        else if (z === 'highway') { flash('🛣️ Highway: ' + lz + u, 'info'); say('Highway. You can go up to ' + lz + CITY.sayUnit + '.'); }
        else { flash('🏙️ City: ' + lz + u, 'info'); say('City road. The limit is ' + lz + CITY.sayUnit + '.'); }
        lastZone = z;
      }
    }
    // coins and perks
    const lap = lapOf(r);
    coins.forEach(c => {
      if (c.lap === lap) return;
      if (Math.abs(signedGap(r.u, c.s)) < 1.6 && Math.abs(r.d - c.d) < 1.5) {
        c.lap = lap; G.coins++; ui.coins.textContent = G.coins;
        beep(980 + (G.coins % 5) * 90, 0.09, 'sine', 0.14);
      }
    });
    perks.forEach(p => {
      if (p.lap === lap) return;
      if (Math.abs(signedGap(r.u, p.s)) < 1.8 && Math.abs(r.d - p.d) < 1.7) {
        p.lap = lap;
        if (p.kind === 'shield') { G.shield++; flash('🛡️ Shield! It blocks one penalty', 'good'); }
        else if (p.kind === 'clock') { G.clockBonus += 2; flash('⏱️ Minus 2 seconds!', 'good'); }
        else { G.boostT = 3; flash('⚡ Boost!', 'good'); }
        beep(660, 0.1, 'sine', 0.18); setTimeout(() => beep(990, 0.14, 'sine', 0.18), 90);
        updatePerkUI();
      }
    });
  }

  function updateWorld(dt) {
    // lights
    LIGHTS.forEach(l => {
      const m = lightPhase(l, G.t);
      const st = m < CYCLE.g ? 'g' : m < CYCLE.g + CYCLE.y ? 'y' : 'r';
      if (st !== l.state) { l.state = st; setLightLook(l); }
      const sideGo = m > CYCLE.g + CYCLE.y + 1 && m < CYCLE_T - 0.8;
      // cross traffic
      l.spawnT -= dt;
      if (sideGo && l.spawnT <= 0 && l.cross.length < 6) {
        l.spawnT = 1.6 + Math.random() * 1.4;
        const dir = Math.random() < 0.5 ? 1 : -1;
        const cols = [0xf2efe6, 0xc7ccd3, 0xf5f5f5, 0x2b2f36];
        const taxi = Math.random() < (NY ? 0.6 : 0.35);
        const taxiBody = NY ? 0xf7c600 : 0xf1e3c4, taxiSign = NY ? 0xf4f6f8 : 0xd32f2f;
        const m3 = makeCar(S, taxi ? taxiBody : cols[Math.floor(Math.random() * cols.length)], taxi ? taxiSign : null);
        scene.add(m3);
        l.cross.push({ m: m3, dir, t: -120, v: 11 });
      }
      for (let i = l.cross.length - 1; i >= 0; i--) {
        const c = l.cross[i];
        let target = 11;
        if (c.t < -(HALF + 3) && (!sideGo || boxOccupied(l))) {
          const dist = -(HALF + 3.5) - c.t;
          target = Math.min(target, Math.sqrt(Math.max(0, 2 * 6 * (dist - 0.5))));
        }
        // keep distance to the car in front
        l.cross.forEach(o => { if (o !== c && o.dir === c.dir && o.t > c.t && o.t - c.t < 9) target = Math.min(target, o.v * 0.8); });
        c.v += Math.max(-10 * dt, Math.min(4 * dt, target - c.v));
        c.t += c.v * dt;
        const fx = l.rx * c.dir, fz = l.rz * c.dir;
        // own right side of the side road
        const rx = -fz, rz = fx;
        c.m.position.set(l.cx + fx * c.t + rx * 2.6, 0, l.cz + fz * c.t + rz * 2.6);
        c.m.rotation.y = Math.atan2(fx, fz);
        c.m.userData.tail.color.setHex(target < c.v - 0.3 ? 0xff2020 : 0x7a0d0d);
        if (c.t > 125) { scene.remove(c.m); disposeObj(c.m); l.cross.splice(i, 1); }
      }
    });
    // zebras
    ZEBRAS.forEach(z => {
      z.cool -= dt;
      if (!z.peds.length && z.cool <= 0 && G.phase === 'race') {
        const dist = ahead(P.u, z.s);
        if (dist > 32 && dist < 70 && Math.random() < 0.8) spawnPeds(z);
        else if (dist > 32 && dist < 70) z.cool = 6;
      }
      z.pending = z.peds.some(p => p.wait > 0);
      let busy = false;
      for (let i = z.peds.length - 1; i >= 0; i--) {
        const p = z.peds[i];
        if (p.wait > 0) p.wait -= dt;
        else {
          const nd = p.d + p.dir * 2.1 * dt;
          // never step in front of a vehicle that is already on the crossing
          const inWay = Math.abs(nd) < HALF + 0.6 && racers.some(r => Math.abs(signedGap(r.u, z.s + p.along)) < 4 && Math.abs(r.d - nd) < 2.2);
          if (!inWay) p.d = nd;
        }
        p.ph += dt * (p.wait > 0 ? 0 : 9);
        if (p.wait <= 0 && p.lastD === p.d) p.ph = 0;
        p.lastD = p.d;
        at(z.s + p.along, p.d, tmp);
        p.m.position.set(tmp.x, 0.16, tmp.z);
        p.m.rotation.y = headingOf(tmp) + (p.dir > 0 ? -Math.PI / 2 : Math.PI / 2);
        const sw = Math.sin(p.ph) * 0.5;
        p.m.userData.legs[0].rotation.x = sw; p.m.userData.legs[1].rotation.x = -sw;
        if (Math.abs(p.d) < HALF + 0.9) busy = true;
        if (Math.abs(p.d) > HALF + 4.5 && p.wait <= 0 && p.d * p.dir > 0) { scene.remove(p.m); disposeObj(p.m); z.peds.splice(i, 1); }
      }
      if (!z.peds.length && z.busy) z.cool = 9;
      if (!z.peds.length) z.flagged = false;
      z.busyT = busy ? (z.busyT || 0) + dt : 0;
      z.busy = busy;
    });
    if (boat) { boatX += 6 * dt; if (boatX > 600) boatX = -600; boat.position.x = boatX; }
    // metro train
    trainS += trainDir * 16 * dt;
    if (trainS > mS1 - 70) trainDir = -1; else if (trainS < mS0 + 10) trainDir = 1;
    train.children.forEach(c => {
      at(trainS + c.userData.off, metroD, tmp);
      c.position.set(tmp.x, 11, tmp.z); c.rotation.y = headingOf(tmp);
    });
    // coins spin
    const lap = lapOf(P);
    const spin = G.t * 3;
    coins.forEach((c, i) => {
      at(c.s, c.d, tmp);
      const hide = c.lap === lap || Math.abs(signedGap(P.u, c.s)) > 220;
      q.setFromAxisAngle(v3.set(0, 1, 0), spin + i * 0.3); sc3.setScalar(hide ? 0.0001 : 1);
      mtx.compose(v3.set(tmp.x, 1 + Math.sin(G.t * 3 + i) * 0.12, tmp.z), q, sc3);
      coinMesh.setMatrixAt(i, mtx);
    });
    coinMesh.instanceMatrix.needsUpdate = true;
    perks.forEach(p => { p.m.visible = p.lap !== lap; p.m.position.y = 1.4 + Math.sin(G.t * 2.5 + p.s) * 0.15; });
    fountain.scale.y = 0.9 + Math.sin(G.t * 4) * 0.08;
  }

  function placeRacer(r, dt) {
    at(r.u, r.d, tmp);
    const yaw = headingOf(tmp) + Math.atan2(r.steer * Math.min(1, r.v / 6) * 1.4, Math.max(4, r.v)) * 1.6;
    r.mesh.position.set(tmp.x, 0.16, tmp.z);
    r.wob = Math.max(0, r.wob - dt);
    r.mesh.rotation.y = yaw + (r.wob > 0 ? Math.sin(G.t * 40) * 0.05 : 0);
    if (r.mesh.userData.lean) r.mesh.userData.lean.rotation.z = -r.steer * Math.min(1, r.v / 10) * 0.32;
    r.mesh.userData.tail.color.setHex(r.brake ? 0xff2020 : 0x7a0d0d);
    if (r.tag) r.tag.visible = r.u - P.u > 3;
  }

  // camera
  const camPos = new THREE.Vector3(), camLook = new THREE.Vector3();
  let camInit = false;
  function updateCamera(dt) {
    const back = ride === 'bike' ? 7 : 8.6, up = ride === 'bike' ? 3.4 : 3.9;
    at(P.u - back, P.d * 0.85, tmp);
    const tx = tmp.x, tz = tmp.z;
    at(P.u + 14, P.d * 0.6, tmp2);
    if (!camInit) { camPos.set(tx, up, tz); camLook.set(tmp2.x, 1.2, tmp2.z); camInit = true; }
    const k = Math.min(1, dt * 6);
    camPos.x += (tx - camPos.x) * k; camPos.y += (up - camPos.y) * k; camPos.z += (tz - camPos.z) * k;
    camLook.x += (tmp2.x - camLook.x) * k; camLook.y = 1.2; camLook.z += (tmp2.z - camLook.z) * k;
    camera.position.copy(camPos);
    camera.lookAt(camLook);
    const portrait = host.clientHeight > host.clientWidth;
    const fov = (portrait ? 74 : 60) + Math.min(16, P.v * 0.3);
    if (Math.abs(camera.fov - fov) > 0.2) { camera.fov += (fov - camera.fov) * k; camera.updateProjectionMatrix(); }
  }

  // HUD
  let hudT = 0;
  function fmt(t) { const m = Math.floor(t / 60), s = t - m * 60; return m + ':' + (s < 10 ? '0' : '') + s.toFixed(1); }
  function updateHUD(dt) {
    hudT -= dt;
    const kmh = Math.round(P.v / CITY.toMs), limK = limitAt(P.u);
    ui.kmh.textContent = kmh;
    ui.speedo.classList.toggle('over', kmh > limK + CITY.grace);
    if (hudT > 0) return;
    hudT = 0.2;
    ui.limit.textContent = limK;
    ui.limitBox.classList.toggle('school', limK === CITY.limits.school);
    ui.time.textContent = fmt(G.raceT);
    ui.lapn.textContent = 'Lap ' + lapOf(P) + '/' + laps;
    const st = standings();
    ui.pos.textContent = st.indexOf(P) + 1;
    ui.board.innerHTML = st.map((r, i) =>
      '<div class="rr-row' + (r.isP ? ' me' : '') + '"><i style="background:' + r.color + '"></i>' + (i + 1) + '. ' + escapeHtml(r.isP ? 'You' : r.name) + '</div>').join('');
    if (G.msgT <= 0) ui.msg.className = 'rr-msg';
    if (ui.guide) updateGuide();
    drawMap();
  }
  // Easy mode only: a small guide line about what is coming up, so kids know
  // when to slow down or press BRAKE. Pro mode shows no guide.
  let lastGuide = '';
  function guideText() {
    if (G.phase !== 'race') return ['', ''];
    const nose = P.u + NOSE;
    const spd = P.v / CITY.toMs, limK = limitAt(P.u), u = ' ' + CITY.unit;
    const look = Math.max(55, P.v * 4.5);
    let zebra = null, zd = 1e9, light = null, ld = 1e9;
    ZEBRAS.forEach(z => { const d = ahead(nose, z.s - 4.4); if (d < zd && d < L - 30) { zd = d; zebra = z; } });
    LIGHTS.forEach(l => { const d = ahead(nose, l.s - 8); if (d < ld && d < L - 30) { ld = d; light = l; } });
    const people = zebra && (zebra.busy || zebra.peds.length > 0) && zd < look;
    if (G.waiting) return ['⏳ Waiting. The car goes again when it is safe.', 'wait'];
    if (people) return ['🚶 People crossing ahead! Press BRAKE and wait.', 'stop'];
    if (light && ld < look && light.state === 'r') return ['🔴 Red light ahead! Press BRAKE, stop at the white line.', 'stop'];
    if (light && ld < look && light.state === 'y') return ['🟡 Light is changing. Slow down, get ready to stop.', 'slow'];
    if (spd > limK + CITY.grace) return ['🐢 Too fast! Let go of GAS or press BRAKE. Limit ' + limK + u + '.', 'stop'];
    const schoolAhead = zoneAt(P.u) !== 'school' && zoneAt(P.u + 70) === 'school';
    if (zoneAt(P.u) === 'school') return ['🚸 School zone. Keep ' + limK + u + ' or slower.', 'info'];
    if (schoolAhead) return ['🚸 School zone ahead. Slow down to ' + CITY.limits.school + u + '.', 'slow'];
    if (zebra && zd < look) return ['🦓 Zebra crossing ahead. Slow down and look for people.', 'slow'];
    if (light && ld < look) return ['🚦 Traffic light ahead. Watch the colour.', 'info'];
    const z2 = zoneAt(P.u + 60);
    if (z2 !== zoneAt(P.u)) return [(z2 === 'highway' ? '🛣️ Highway ahead: up to ' : '🏙️ City road ahead: slow to ') + CITY.limits[z2] + u + '.', 'info'];
    return ['', ''];
  }
  function updateGuide() {
    const [t, kind] = guideText();
    const key = t + kind;
    if (key !== lastGuide) {
      lastGuide = key;
      ui.guide.hidden = !t;
      ui.guide.textContent = t;
      ui.guide.className = 'rr-guide' + (kind ? ' ' + kind : '');
    }
    if (ui.brakeBtn) ui.brakeBtn.classList.toggle('hint', kind === 'stop' && !G.input.brake);
  }
  function escapeHtml(s) { return String(s).replace(/[&<>"']/g, c => ({ '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;', "'": '&#39;' }[c])); }

  function finishRace() {
    const roadPlace = standings().indexOf(P) + 1;
    setTimeout(() => {
      if (destroyed) return;
      // Let the rivals finish their race off screen, so their times are real.
      let guard = 0;
      while (racers.some(r => !r.isP && !r.finished) && guard++ < 8000) {
        const dt = 0.05;
        G.t += dt; G.clock += dt;
        updateWorld(dt);
        racers.forEach(r => {
          if (r.isP) return;
          updateRacerAI(r, dt);
          if (!r.finished && r.u >= finishU) { r.finished = true; r.finishT = G.clock; }
        });
      }
      const playerTime = P.finishT;
      const pen = G.penalties.reduce((a, p) => a + p.secs, 0);
      const total = Math.max(0, playerTime + pen - G.clockBonus);
      const rows = racers.map(r => {
        if (r.isP) return { name: 'You', isP: true, color: r.color, time: total };
        let t = r.finishT;
        if (!r.finished) t = G.clock + (finishU - r.u) / 15;
        return { name: r.name, isP: false, color: r.color, time: t };
      }).sort((a, b) => a.time - b.time);
      const place = rows.findIndex(r => r.isP) + 1;
      const res = {
        place, roadPlace, rows, time: playerTime, total, penalties: G.penalties.slice(), penTotal: pen,
        clockBonus: G.clockBonus, coins: G.coins, safe: G.safe,
        safeStars: G.safe >= 90 ? 3 : G.safe >= 60 ? 2 : G.safe >= 30 ? 1 : 0,
      };
      G.phase = 'done'; destroy(); cb.onFinish(res);
    }, 2600);
  }

  // ---- Main loop ----
  let last = performance.now(), raf = 0, slowFrames = 0, frames = 0;
  function resize() {
    const w = host.clientWidth || window.innerWidth, h = host.clientHeight || window.innerHeight;
    if (renderer.domElement.width !== Math.floor(w * pr) || renderer.domElement.height !== Math.floor(h * pr)) {
      renderer.setSize(w, h, false);
      camera.aspect = w / h; camera.updateProjectionMatrix();
    }
  }
  function frame(now) {
    if (destroyed) return;
    raf = requestAnimationFrame(frame);
    if (!document.body.contains(host)) { destroy(); return; }
    let dt = (now - last) / 1000; last = now;
    if (dt > 0.05) dt = 0.05;
    frames++;
    if (dt > 0.034) slowFrames++;
    if (frames === 150) {
      if (slowFrames > 90 && pr > 0.8) { pr = pr > 1 ? 1 : 0.75; renderer.setPixelRatio(pr); }
      frames = 0; slowFrames = 0;
    }
    resize();
    if (!G.paused) {
      G.t += dt;
      if (G.msgT > 0) G.msgT -= dt;
      if (G.phase === 'count') {
        const before = Math.ceil(G.countT - 0.6);
        G.countT -= dt;
        const n = Math.ceil(G.countT - 0.6);
        if (n !== before && n >= 1 && n <= 3) { ui.count.textContent = n; ui.count.className = 'rr-count show'; beep(520, 0.18, 'sine', 0.22); }
        if (G.countT <= 0.6 && before >= 1) {
          ui.count.textContent = 'GO!'; ui.count.className = 'rr-count show go'; beep(880, 0.4, 'sine', 0.25);
        }
        if (G.countT <= 0) {
          G.phase = 'race'; ui.count.className = 'rr-count';
        }
        updateWorld(dt);
      } else {
        if (G.phase === 'race') G.raceT += dt;
        G.clock += dt;   // keeps running after you finish, for the rivals' times
        if (G.boostT > 0) { G.boostT -= dt; if (G.boostT <= 0) updatePerkUI(); }
        updateWorld(dt);
        racers.forEach(r => { if (!r.isP) updateRacerAI(r, dt); });
        updatePlayer(dt);
        racers.forEach(r => {
          if (!r.finished && r.u >= finishU) {
            r.finished = true; r.finishT = G.clock;
            if (r.isP && G.phase === 'race') {
              G.phase = 'finish';
              ui.count.textContent = '🏁 FINISH!'; ui.count.className = 'rr-count show go';
              beep(784, 0.2, 'sine', 0.22); setTimeout(() => beep(1046, 0.35, 'sine', 0.22), 180);
              say('Finish! Well driven.', true);
              finishRace();
            }
          }
        });
      }
      racers.forEach(r => placeRacer(r, dt));
      updateCamera(dt);
      updateHUD(dt);
      if (eng && actx) {
        const sp = P.v / VEH.top;
        eng.o1.frequency.value = (ride === 'bike' ? 70 : 48) + sp * (ride === 'bike' ? 190 : 130);
        eng.o2.frequency.value = (ride === 'bike' ? 140 : 96) + sp * 210;
        eng.lp.frequency.value = 500 + sp * 900;
        eng.gn.gain.value = G.phase === 'done' ? 0.0001 : 0.035 + sp * 0.04;
      }
    }
    renderer.render(scene, camera);
  }

  function disposeObj(o) {
    o.traverse(n => {
      if (n.geometry && !Object.values(S).includes(n.geometry)) n.geometry.dispose();
    });
  }
  function destroy() {
    if (destroyed) return;
    destroyed = true;
    cancelAnimationFrame(raf);
    window.removeEventListener('keydown', onKey);
    window.removeEventListener('keyup', onKey);
    document.removeEventListener('visibilitychange', onVis);
    try { Audio.stop(); } catch (e) {}
    try { if (actx) actx.close(); } catch (e) {}
    scene.traverse(n => {
      if (n.geometry) n.geometry.dispose();
      const ms = n.material ? (Array.isArray(n.material) ? n.material : [n.material]) : [];
      ms.forEach(m => { if (m.map) m.map.dispose(); m.dispose(); });
    });
    if (scene.background && scene.background.dispose) scene.background.dispose();
    renderer.dispose();
    try { renderer.forceContextLoss(); } catch (e) {}
    host.innerHTML = '';
  }

  setLightLook(LIGHTS[0]); setLightLook(LIGHTS[1]);
  updateWorld(0);
  racers.forEach(r => placeRacer(r, 0));
  resize();
  updateCamera(1);
  updateHUD(1);
  say(opts.auto
    ? 'Get ready! You start slowly. Hold gas to go faster and brake to slow down. Watch the speed limit, stop at red lights, and wait at zebra crossings.'
    : 'Get ready! Press gas to go and brake to stop. Watch the speed limit, stop at red lights, and wait at zebra crossings.', true);
  raf = requestAnimationFrame(frame);

  return { destroy };
}

export function webglOK() {
  try {
    const c = document.createElement('canvas');
    return !!(window.WebGL2RenderingContext && c.getContext('webgl2'));
  } catch (e) { return false; }
}
