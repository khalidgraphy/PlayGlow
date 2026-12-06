// Activity 25: New Dinosaur Jump (Games). English only.
// Port of the "Flamagolila's Glacier Jump" artifact, kept as it is, with these
// changes for PlayGlow:
// - Level 1 stays the hand-made learning lesson. Levels 2 to 10 are all play
//   levels made by the level generator (the hand-made Ladders and Watch out
//   lessons are gone).
// - Everything lives inside .dj-root (scoped CSS, dj- ids) so it can't clash
//   with the app. Font is the app's Fredoka (already loaded) instead of Baloo 2.
// - Old browser care (build targets chrome61 / safari12): no Array.flat, no
//   light-dark(), ResizeObserver and Pointer Events have fallbacks, no chained
//   AudioNode.connect().
// - Lifecycle: the loop pauses while the game screen is hidden (Home button),
//   and everything is torn down when another activity takes the stage.
// Key: flama-set (name + colour), same as the original.

let abortPrev = null;

export const dinoJump = {
  id: 25,
  name: 'New Dinosaur Jump',
  emoji: '🦖',
  desc: 'Jump, climb and run from the gorilla',
  ageHint: 'Age 4+',
  custom: true,
  guide: 'Help the dinosaur cross the melting glacier. Tap Right or Left to walk (it keeps walking until you tap Stop), Jump over holes, cactus and spikes, hold Up or Down on ladders, and bounce on clouds to go super high. Dodge snowballs, birds and falling icicles. A grumpy gorilla follows your path a few seconds behind, so keep moving (the Gorilla button turns it off). Collect stars and touch the flag to win. Level 1 teaches you, levels 2 to 10 are for play. Tap the game screen to roar!',

  start(stage) {
    if (abortPrev) abortPrev();
    let dead = false, raf = 0;
    const offs = [];
    function on(t, n, f, o) { t.addEventListener(n, f, o); offs.push(() => t.removeEventListener(n, f, o)); }

    stage.innerHTML = '';
    const root = document.createElement('div');
    root.className = 'dj-root';
    root.innerHTML = `
<div class="dj-wrap">
<header class="dj-head"><h1><b id="dj-ttl">Flamagolila's</b> Glacier Jump</h1>
<div class="dj-lv" id="dj-lv" role="group" aria-label="Pick a level"></div></header>
<div class="dj-set">
 <label class="dj-nm">Name <input id="dj-nm" maxlength="12" value="Flamagolila" autocomplete="off"></label>
 <div class="dj-sw" id="dj-sw" role="group" aria-label="Dinosaur colour"></div>
 <button type="button" id="dj-gToggle" class="dj-tog on" aria-pressed="true">Gorilla on</button>
</div>
<div class="dj-shell">
 <div class="dj-stage" id="dj-stage"><canvas id="dj-cv"></canvas>
  <div class="dj-ov" id="dj-ov"><h2 id="dj-ovH">Help Flamagolila!</h2><p id="dj-ovP">Flamagolila the dinosaur needs to cross the melting glacier. Walk, jump, climb ladders and dodge things that fall and roll. Hurry, a grumpy gorilla is chasing you!</p><button type="button" class="dj-big" id="dj-ovB">Play</button></div>
 </div>
 <div class="dj-hint"><button type="button" class="dj-say" id="dj-say" aria-label="Read hints out loud">
  <svg width="22" height="22" viewBox="0 0 24 24" aria-hidden="true"><path d="M3 9h4l5-4v14l-5-4H3z" fill="currentColor"/><path d="M16 8.5a5 5 0 0 1 0 7M18.5 6a8.5 8.5 0 0 1 0 12" stroke="currentColor" stroke-width="2" fill="none" stroke-linecap="round"/></svg></button>
  <p id="dj-hint">Tap Play to start.</p></div>
</div>
<div class="dj-pad">
 <div class="dj-grp">
  <button type="button" id="dj-bL" aria-label="Left"><svg viewBox="0 0 24 24"><path d="M15 4 6 12l9 8z" fill="currentColor"/></svg>Left</button>
  <button type="button" id="dj-bS" aria-label="Stop"><svg viewBox="0 0 24 24"><rect x="5" y="5" width="14" height="14" rx="3" fill="currentColor"/></svg>Stop</button>
  <button type="button" id="dj-bR" aria-label="Right"><svg viewBox="0 0 24 24"><path d="M9 4l9 8-9 8z" fill="currentColor"/></svg>Right</button>
 </div>
 <div class="dj-grp">
  <button type="button" id="dj-bU" aria-label="Climb up"><svg viewBox="0 0 24 24"><path d="M4 16l8-9 8 9z" fill="currentColor"/></svg>Up</button>
  <button type="button" id="dj-bD" aria-label="Climb down"><svg viewBox="0 0 24 24"><path d="M4 8l8 9 8-9z" fill="currentColor"/></svg>Down</button>
  <button type="button" id="dj-bJ" aria-label="Jump"><svg viewBox="0 0 24 24"><path d="M12 3l7 8h-4v4H9v-4H5z" fill="currentColor"/><rect x="6" y="18" width="12" height="3" rx="1.5" fill="currentColor"/></svg>Jump</button>
 </div>
</div>
<p class="dj-keys">On a keyboard: arrow keys to walk and climb, Space to jump, S to stop. Left and Right keep walking until you tap Stop, a wall, or the other way. Tap the game screen (or press R) to make the dinosaur roar. The gorilla follows your path a few seconds behind, so don't stop for too long! The Gorilla button turns it off.</p>
</div>`;
    stage.appendChild(root);

    const T=32,H=12,G=1500,JUMP=-560,SPEED=170,CLIMB=115;
    const $=id=>root.querySelector('#dj-'+id);
    const cv=$('cv'),ctx=cv.getContext('2d');
    const fl=Math.floor;
    const FONT='"Fredoka",system-ui,sans-serif';
    const countStars=L=>L.g.reduce((n,row)=>n+row.filter(c=>c==='*').length,0);

    // Active = still on the stage AND the game screen is showing.
    function attached(){return root.isConnected!==undefined?root.isConnected:document.body.contains(root)}
    function showing(){const gs=document.getElementById('game-screen');return attached()&&!(gs&&gs.classList.contains('hidden'))&&!document.hidden}

    function teardown(){if(dead)return;dead=true;cancelAnimationFrame(raf);offs.forEach(f=>f());offs.length=0;try{if(ro)ro.disconnect()}catch(e){}try{speechSynthesis.cancel()}catch(e){}try{if(ac&&ac.close)ac.close()}catch(e){}}
    abortPrev=teardown;

    /* ---------- levels ---------- */
    function mk(w,name,intro){const g=[];for(let y=0;y<H;y++)g.push(Array(w).fill('.'));return{w,g,name,intro,signs:[],ents:[],start:[2,9],stars:0}}
    const set=(L,x,y,c)=>{if(x>=0&&x<L.w&&y>=0&&y<H)L.g[y][x]=c};
    const fill=(L,x0,x1,y0,y1,c)=>{for(let y=y0;y<=y1;y++)for(let x=x0;x<=x1;x++)set(L,x,y,c)};
    const sign=(L,x,y,t)=>L.signs.push({x,y,t});
    const stars=(L,a)=>a.forEach(([x,y])=>set(L,x,y,'*'));
    function rng(a){return()=>{a|=0;a=a+0x6D2B79F5|0;let q=Math.imul(a^a>>>15,1|a);q=q+Math.imul(q^q>>>7,61|q)^q;return((q^q>>>14)>>>0)/4294967296}}
    const SEGS={
     hole:(L,x,d,r)=>{const n=d>=7&&r()<.5?3:2;fill(L,x,x+n-1,10,11,'.');set(L,x+1,7,'*');return x+n},
     cactus:(L,x,d,r)=>{set(L,x,9,'K');set(L,x,7,'*');if(d>=6&&r()<.6){set(L,x+3,9,'K');return x+4}return x+1},
     wall:(L,x,d,r)=>{if(d>=5&&r()<.5){set(L,x,9,'W');fill(L,x+1,x+2,7,9,'W');set(L,x+2,5,'*');return x+3}fill(L,x,x,8,9,'W');set(L,x,6,'*');return x+1},
     ladder:(L,x,d,r)=>{fill(L,x,x,5,9,'H');fill(L,x+1,x+1,5,9,'W');fill(L,x+2,x+6,5,5,'P');set(L,x+4,4,'*');if(d>=5)fill(L,x+3,x+5,9,9,'^');return x+7},
     clouds:(L,x,d,r)=>{if(d>=6)fill(L,x,x+6,10,11,'.');fill(L,x,x+2,8,8,'O');fill(L,x+4,x+6,6,6,'O');set(L,x+5,4,'*');set(L,x+1,3,'*');return x+7},
     snowball:(L,x,d,r)=>{set(L,x,9,'W');set(L,x+10,9,'W');L.ents.push({k:'s',x:(x+5)*T,y:9*T+10,vx:(r()<.5?-1:1)*(55+d*6)});set(L,x+5,6,'*');return x+11},
     birds:(L,x,d,r)=>{L.ents.push({k:'r',x:(x+3)*T,y:7.6*T,rx:30,ry:58+d*1.6,ph:r()*6});if(d>=7){L.ents.push({k:'r',x:(x+7)*T,y:7.6*T,rx:30,ry:64,ph:r()*6});set(L,x+5,9,'*');return x+10}set(L,x+3,9,'*');return x+6},
     icicles:(L,x,d,r)=>{fill(L,x,x+8,4,5,'C');[1,4,7].forEach(k=>L.ents.push({k:'i',x:(x+k)*T+9,y:6*T}));set(L,x+4,9,'*');return x+9},
     spikes:(L,x,d,r)=>{const n=d>=8?3:2;fill(L,x,x+n-1,9,9,'^');set(L,x+1,7,'*');return x+n}};
    const SIGN_T={hole:'Jump over the hole!',cactus:'Prickly cactus! Jump!',wall:'A wall! Jump up!',ladder:'Climb the ladder! Hold Up.',clouds:'Bounce up the clouds!',snowball:'Snowball! Jump over it.',birds:'Birds! Wait till they fly up.',icicles:'Icicles! Run fast!',spikes:'Spikes! Jump over them.'};
    // Levels 2 to 10 are generated play levels (i = 1..9).
    const GEN_NAMES=['Snowy Start','Frosty Steps','Cactus Canyon','Bird Valley','Cloud Hop','Icicle Cave','Snowball Hill','Sunset Run','Night Chase'];
    function gen(i){const d=i+1,r=rng(d*7919+13),w=48+d*7,nm=GEN_NAMES[i-1],L=mk(w+40,nm,`Level ${d}. ${nm}!`);L.delay=Math.max(2.8,4-.17*(i-2));
     fill(L,0,L.w-1,10,11,'#');sign(L,3,9,`Level ${d}: ${nm}. Go, go, go!`);
     const pool=Object.keys(SEGS).filter(k=>d>=5||k!=='icicles');let x=9,lastSign=3,prev='';
     while(x<w){let k;do{k=pool[fl(r()*pool.length)]}while(k===prev);prev=k;
      if(x-lastSign>=12){sign(L,x-2,9,SIGN_T[k]);lastSign=x-2}
      x=SEGS[k](L,x,d,r)+3+fl(r()*2)}
     sign(L,x,9,'Almost there! Touch the flag!');set(L,x+4,9,'F');L.w=x+9;L.g=L.g.map(row=>row.slice(0,L.w));return L}
    const THEMES=[
     {s:['#5ec2f5','#d7f2ff'],m:['#8fb9d8','#6aa3c9'],g:['#3b8fc4','#4a9ed1'],top:'#f4fbff',sun:'#fff3b0'},
     {s:['#ff9ec7','#ffe3f0'],m:['#c9a3d9','#a57fc0'],g:['#7d5ba6','#8b69b5'],top:'#fff0f7',sun:'#fff3b0'},
     {s:['#5fd3c0','#dcfff6'],m:['#7cc1b5','#4e9f92'],g:['#2f8c7a','#3a9b88'],top:'#f2fffb',sun:'#fff6c4'},
     {s:['#ffb347','#ffe8b8'],m:['#e39a5c','#c87a3e'],g:['#c9853f','#d6914a'],top:'#ffe0a3',sun:'#fffbe0'},
     {s:['#9b8cff','#e6e1ff'],m:['#b3a6ef','#8a7bd6'],g:['#5b4fb0','#6759bf'],top:'#f4f1ff',sun:'#fff3b0'},
     {s:['#8fd14f','#efffd6'],m:['#6fae54','#4f8f3e'],g:['#6a4a2f','#7a5638'],top:'#b6e36b',sun:'#fff3b0'},
     {s:['#38b6ff','#c7f5ff'],m:['#3c7fb0','#295f8c'],g:['#1f5f8a','#26709f'],top:'#e6fbff',sun:'#fff3b0'},
     {s:['#ff7ad9','#b8f3ff'],m:['#ffa3e0','#b48cff'],g:['#8a5cf5','#9a6cff'],top:'#ffffff',sun:'#fff3b0'},
     {s:['#ff6a5c','#ffd27a'],m:['#b0577a','#7d3f66'],g:['#5a3c6e','#67467c'],top:'#ffd9e6',sun:'#fff1a8'},
     {s:['#0b1440','#3a2d7a'],m:['#2b2f6b','#1d2155'],g:['#2a3f7a','#324a8c'],top:'#dfe8ff',sun:'#f2f4ff',night:1}];
    let TH=THEMES[0];
    const COLORS={Green:['#4cc86b','#2f9a4f','#d9f7b5','#1f6e38','#ff9a1f'],Blue:['#4aa8ff','#2b78c9','#d4ecff','#1d4f86','#ffd23f'],Purple:['#a77bff','#7a4fd6','#eadcff','#4f2f99','#ffd23f'],Pink:['#ff7eb6','#d94f8c','#ffe0ee','#9a2c5c','#7ad7ff'],Orange:['#ff9a3c','#d96f14','#ffe6c9','#8f4508','#4cc86b'],Red:['#ff5a5a','#c93636','#ffd9d9','#8a1f1f','#ffd23f']};
    let DC=COLORS.Green,NAME='Flamagolila',dcName='Green';
    try{const sv=JSON.parse(localStorage.getItem('flama-set')||'{}');if(sv.n)NAME=sv.n;if(COLORS[sv.c]){dcName=sv.c;DC=COLORS[sv.c]}}catch(e){}
    const BUILD=[
    ()=>{const L=mk(70,'Walk and jump','Level 1. Walk and jump!');L.delay=5;
     fill(L,0,69,10,11,'#');fill(L,19,20,10,11,'.');fill(L,44,45,10,11,'.');
     sign(L,4,9,'Tap Right to walk!');sign(L,10,9,'Tap Stop to stand still. Then go again before the gorilla comes!');
     sign(L,16,9,'A hole! Tap Jump to hop over it.');sign(L,25,9,'A wall! Jump up on top of it.');
     sign(L,30,9,"A cactus! It's prickly. Jump over it.");set(L,33,9,'K');
     sign(L,35,9,'Big wall! Jump on the little step first.');
     fill(L,28,28,8,9,'W');fill(L,38,38,9,9,'W');fill(L,39,40,7,9,'W');
     sign(L,48,9,'Clouds! Jump on them. Jump from a cloud to go super high!');
     fill(L,51,53,8,8,'O');fill(L,56,58,6,6,'O');fill(L,60,62,4,4,'O');
     sign(L,64,9,'Touch the flag to win!');
     stars(L,[[13,8],[19,7],[28,6],[33,7],[40,5],[44,7],[52,6],[57,4],[61,2]]);set(L,67,9,'F');return L}];
    for(let i=1;i<10;i++)BUILD.push(()=>gen(i));

    /* ---------- state ---------- */
    let L,li=0,P,ents,state='menu',hearts=3,got=0,dir=0,up=false,down=false,jumpBuf=0,cam=0,t=0,curSign=null,check,scale=1,viewW=600,dpr=1,parts=[],flash=0,trail=[],gt=0,gclock=0,gor=null,gpause=0,gWarned=false,gorOn=true;
    const keyDir={};
    let ac,ro=null;

    function load(i){li=i;TH=THEMES[i];L=BUILD[i]();L.stars=countStars(L);
     ents=L.ents.map(e=>Object.assign({},e,{ox:e.x,oy:e.y,ovx:e.vx,vy:0,w:e.k==='s'?22:e.k==='r'?24:14,h:e.k==='s'?22:e.k==='r'?16:24,dir:1,st:'hang',tm:0,rot:0,y:e.y||0}));
     hearts=3;got=0;check=L.start.slice();spawn();curSign=null;dir=0;parts=[];
     trail=[];gt=0;gclock=0;gor=null;gpause=0;gWarned=false;
     hint(L.intro);paintLv()}
    function spawn(){P={x:check[0]*T+5,y:(check[1]+1)*T-28,w:22,h:28,vx:0,vy:0,face:1,ground:false,coyote:0,climb:false,inv:1,knock:0,walk:0}}

    /* ---------- ui ---------- */
    let talk=true;
    function say(s){if(!talk||dead)return;try{speechSynthesis.cancel();const u=new SpeechSynthesisUtterance(s);u.rate=.9;u.pitch=1.2;speechSynthesis.speak(u)}catch(e){}}
    function voice(s,pitch,rate,mode){if(!talk||dead)return;try{if(mode==='skip'&&speechSynthesis.speaking)return;const u=new SpeechSynthesisUtterance(s);u.pitch=pitch;u.rate=rate;speechSynthesis.speak(u)}catch(e){}}
    const dino=(s,m='skip')=>voice(s,2,1.15,m),gorillaSays=s=>voice(s,.1,.8,'queue');
    let roarT=0;
    function actx(){ac=ac||new(window.AudioContext||window.webkitAudioContext)();if(ac.state==='suspended')ac.resume();return ac}
    function roar(){roarT=.8;try{actx();const n=ac.currentTime,f=ac.createBiquadFilter(),g=ac.createGain();f.type='lowpass';f.frequency.value=900;
     g.gain.setValueAtTime(.001,n);g.gain.exponentialRampToValueAtTime(.14,n+.08);g.gain.exponentialRampToValueAtTime(.001,n+.75);f.connect(g);g.connect(ac.destination);
     [['sawtooth',220],['square',233]].forEach(([ty,fq])=>{const o=ac.createOscillator();o.type=ty;o.frequency.setValueAtTime(fq,n);o.frequency.exponentialRampToValueAtTime(fq/3,n+.7);o.connect(f);o.start(n);o.stop(n+.8)})}catch(e){}}
    function hint(s){$('hint').textContent=s;say(s)}
    $('say').onclick=()=>{talk=!talk;$('say').classList.toggle('off',!talk);if(talk)say($('hint').textContent);else try{speechSynthesis.cancel()}catch(e){}};
    function paintLv(){$('lv').innerHTML='<b>Level</b>'+BUILD.map((b,i)=>`<button type="button" data-i="${i}" aria-label="Level ${i+1}" class="${i===li?'on':''}">${i+1}</button>`).join('')}
    function saveSet(){try{localStorage.setItem('flama-set',JSON.stringify({n:NAME,c:dcName}))}catch(e){}}
    function paintSw(){$('sw').innerHTML=Object.keys(COLORS).map(k=>`<button type="button" data-c="${k}" aria-label="${k}" class="${k===dcName?'on':''}" style="background:${COLORS[k][0]}"></button>`).join('');$('ttl').textContent=NAME+"'s"}
    $('sw').onclick=e=>{const b=e.target.closest('button');if(!b)return;dcName=b.dataset.c;DC=COLORS[dcName];paintSw();saveSet();if(state==='play')dino('I am '+dcName.toLowerCase()+' now!')};
    $('nm').value=NAME;$('nm').oninput=()=>{NAME=$('nm').value.trim().slice(0,12)||'Flamagolila';$('ttl').textContent=NAME+"'s";saveSet()};
    paintSw();
    $('gToggle').onclick=()=>{gorOn=!gorOn;const b=$('gToggle');b.textContent=gorOn?'Gorilla on':'Gorilla off';b.classList.toggle('on',gorOn);b.setAttribute('aria-pressed',gorOn);if(gorOn){trail=[];gclock=gt;gor=null}};
    $('lv').onclick=e=>{const b=e.target.closest('button');if(!b)return;load(+b.dataset.i);play()};
    function overlay(h,p,b,fn){$('ovH').textContent=h;$('ovP').textContent=p;$('ovB').textContent=b;$('ov').hidden=false;$('ovB').onclick=fn}
    // On phones the settings push the buttons off screen, so bring the game screen
    // and the buttons into view together when play starts.
    function toPlayView(){const sh=root.querySelector('.dj-shell');if(!sh||!sh.scrollIntoView)return;const r=sh.getBoundingClientRect(),pad=root.querySelector('.dj-pad').getBoundingClientRect();if(r.top<0||pad.bottom>window.innerHeight-8)try{sh.scrollIntoView({block:'start',behavior:'smooth'})}catch(e){sh.scrollIntoView(true)}}
    function play(){$('ov').hidden=true;state='play';beep(660,.08);toPlayView()}
    $('ovB').onclick=()=>{load(0);play()};

    function beep(f,d,type='square',v=.05){try{actx();const o=ac.createOscillator(),g=ac.createGain();o.type=type;o.frequency.setValueAtTime(f,ac.currentTime);o.frequency.exponentialRampToValueAtTime(f*1.5,ac.currentTime+d);g.gain.setValueAtTime(v,ac.currentTime);g.gain.exponentialRampToValueAtTime(.001,ac.currentTime+d);o.connect(g);g.connect(ac.destination);o.start();o.stop(ac.currentTime+d)}catch(e){}}

    // Pointer Events with a touch + mouse fallback (Safari 12 has no Pointer Events).
    const HAS_PE=!!window.PointerEvent;
    function tapStart(el,fn){if(HAS_PE)on(el,'pointerdown',fn);else{on(el,'touchstart',fn,{passive:false});on(el,'mousedown',fn)}}
    tapStart(cv,()=>{if(state==='play'){roar();dino('Roar!')}});

    function setDir(d){dir=d;$('bL').classList.toggle('on',d<0);$('bR').classList.toggle('on',d>0)}
    function press(id,down_,up_){const b=$(id);
     tapStart(b,e=>{e.preventDefault();if(HAS_PE)try{b.setPointerCapture(e.pointerId)}catch(_){}down_()});
     if(up_)(HAS_PE?['pointerup','pointercancel','lostpointercapture']:['touchend','touchcancel','mouseup','mouseleave']).forEach(n=>on(b,n,up_));
     on(b,'contextmenu',e=>e.preventDefault())}
    press('bL',()=>setDir(-1));press('bR',()=>setDir(1));press('bS',()=>{setDir(0);P&&(P.vx=0)});
    press('bJ',()=>jumpBuf=.15);
    press('bU',()=>{up=true;$('bU').classList.add('on')},()=>{up=false;$('bU').classList.remove('on')});
    press('bD',()=>{down=true;$('bD').classList.add('on')},()=>{down=false;$('bD').classList.remove('on')});
    on(window,'keydown',e=>{if(!showing())return;if(e.target.tagName==='INPUT')return;const k=e.key;if(k==='r'||k==='R'){if(state==='play'){roar();dino('Roar!')}return}if(['ArrowLeft','ArrowRight','ArrowUp','ArrowDown',' '].includes(k))e.preventDefault();if(e.repeat)return;
     if(k==='ArrowLeft'){keyDir.l=1;setDir(-1)}if(k==='ArrowRight'){keyDir.r=1;setDir(1)}if(k==='ArrowUp')up=true;if(k==='ArrowDown')down=true;
     if(k===' '||k==='w'||k==='W')jumpBuf=.15;if(k==='s'||k==='S')setDir(0);
     if(k==='Enter'&&!$('ov').hidden)$('ovB').click()});
    on(window,'keyup',e=>{if(!showing())return;const k=e.key;if(k==='ArrowLeft'){keyDir.l=0;setDir(keyDir.r?1:0)}if(k==='ArrowRight'){keyDir.r=0;setDir(keyDir.l?-1:0)}if(k==='ArrowUp')up=false;if(k==='ArrowDown')down=false});

    /* ---------- physics ---------- */
    const tile=(tx,ty)=>ty<0||ty>=H?'.':tx<0||tx>=L.w?'X':L.g[ty][tx];
    const solid=c=>c==='#'||c==='W'||c==='P'||c==='C'||c==='X';
    function moveX(o,dx){o.x+=dx;const a=fl(o.y/T),b=fl((o.y+o.h-1)/T);
     if(dx>0){const tx=fl((o.x+o.w-1)/T);for(let ty=a;ty<=b;ty++)if(solid(tile(tx,ty))){o.x=tx*T-o.w;return true}}
     else if(dx<0){const tx=fl(o.x/T);for(let ty=a;ty<=b;ty++)if(solid(tile(tx,ty))){o.x=(tx+1)*T;return true}}return false}
    function moveY(o,dy,oneWay){o.y+=dy;const l=fl(o.x/T),r=fl((o.x+o.w-1)/T);
     if(dy>0){const ty=fl((o.y+o.h-1)/T);for(let tx=l;tx<=r;tx++){const c=tile(tx,ty);
      if(solid(c)||(oneWay&&(c==='O'||(c==='H'&&tile(tx,ty-1)!=='H'))&&o.y+o.h-dy<=ty*T+1)){o.y=ty*T-o.h;o.lc=c;return 1}}}
     else if(dy<0){const ty=fl(o.y/T);for(let tx=l;tx<=r;tx++)if(solid(tile(tx,ty))){o.y=(ty+1)*T;return -1}}return 0}
    const hit=(a,b,s=3)=>a.x+s<b.x+b.w&&a.x+a.w-s>b.x&&a.y+s<b.y+b.h&&a.y+a.h-s>b.y;

    function hurt(fromX){if(P.inv>0||state!=='play')return;hearts--;beep(160,.3,'sawtooth',.06);flash=.25;
     if(hearts<=0)return lose();P.inv=1.6;P.climb=false;P.vy=-330;P.vx=(P.x+P.w/2<fromX?-1:1)*170;P.knock=.3;puff(P.x+11,P.y+14,'#ff8fc0');dino('Ouch!')}
    function fell(){if(state!=='play')return;hearts--;beep(120,.4,'sawtooth',.06);if(hearts<=0)return lose();spawn();P.inv=1.6;trail=[];gclock=gt;gor=null;hint('Oops, you fell! Try again.')}
    function lose(){state='over';setDir(0);overlay('Oh no!',NAME+' ran out of hearts. Every try makes you better. Let\'s go again!','Try again',()=>{load(li);play()});say('Oh no! Let\'s try again.')}
    function win(){state='win';setDir(0);beep(523,.15);setTimeout(()=>beep(659,.15),150);setTimeout(()=>beep(784,.3),300);
     const last=li===BUILD.length-1,msg=`You found ${got} of ${L.stars} stars!`;
     if(last){overlay('You did it!',msg+' '+NAME+' finished all 10 levels. You are a champion!','Play again',()=>{load(0);play()});say('You did it! All 10 levels! You are a champion!');roar();dino('Roar! I did it!','queue')}
     else{overlay('Great job!',msg,'Next level',()=>{load(li+1);play()});say('Great job! '+msg);roar();dino('Roar! Hooray!','queue')}}
    function puff(x,y,c){for(let i=0;i<10;i++)parts.push({x,y,vx:(Math.random()-.5)*220,vy:-Math.random()*220,l:.6,c})}

    function update(dt){
     t+=dt;roarT=Math.max(0,roarT-dt);jumpBuf=Math.max(0,jumpBuf-dt);P.inv=Math.max(0,P.inv-dt);flash=Math.max(0,flash-dt);
     const cx=P.x+P.w/2,col=fl(cx/T);
     const ladC=tile(col,fl((P.y+P.h/2)/T))==='H',ladF=tile(col,fl((P.y+P.h-2)/T))==='H',ladB=tile(col,fl((P.y+P.h+3)/T))==='H';
     if(!P.climb&&P.knock<=0){
      if(up&&(ladC||ladF)){P.climb=true}
      else if(down&&(ladB||ladC)){P.climb=true;if(!ladC&&!ladF)P.y+=4}
      if(P.climb){P.vx=0;P.vy=0;P.x=col*T+T/2-P.w/2;setDir(0)}}
     if(P.climb){
      if(jumpBuf>0){P.climb=false;P.vy=JUMP*.8;jumpBuf=0;beep(520,.12)}
      else if(dir!==0&&!up&&!down){P.climb=false}
      else{if(up){let ty=fl((P.y+P.h-1)/T);if(tile(col,ty)!=='H')ty=fl((P.y+P.h/2)/T);while(tile(col,ty-1)==='H')ty--;const top=ty*T;
        if(P.y+P.h-CLIMB*dt<=top){P.y=top-P.h;P.climb=false;P.vy=0;P.ground=true;P.coyote=.1}else{moveY(P,-CLIMB*dt,false)}P.walk+=dt*10}
       else if(down){if(moveY(P,CLIMB*dt,false)===1){P.climb=false;P.ground=true}P.walk+=dt*10;
        if(tile(col,fl((P.y+P.h/2)/T))!=='H'&&tile(col,fl((P.y+P.h-2)/T))!=='H')P.climb=false}
       if(tile(col,fl((P.y+P.h/2)/T))!=='H'&&tile(col,fl((P.y+P.h-2)/T))!=='H'&&!up)P.climb=false}}
     if(!P.climb){
      if(P.knock>0)P.knock-=dt;else P.vx=dir*SPEED;
      if(dir)P.face=dir;
      P.vy=Math.min(P.vy+G*dt,720);
      if(jumpBuf>0&&P.coyote>0){const sup=P.lc==='O';P.vy=sup?JUMP*1.3:JUMP;P.coyote=0;jumpBuf=0;beep(sup?620:440,sup?.25:.14);if(sup)puff(P.x+11,P.y+28,'#ffffff')}
      moveX(P,P.vx*dt);
      const r=moveY(P,P.vy*dt,!down);
      if(r===1){P.vy=0;P.ground=true;P.coyote=.1}else{P.ground=false;P.coyote-=dt;if(r===-1)P.vy=0}
      if(P.ground&&P.vx)P.walk+=dt*12}
     if(P.y>H*T+40)return fell();
     // gorilla follows the dinosaur's path, a few seconds behind
     gt+=dt;trail.push({t:gt,x:P.x,y:P.y,f:P.face,c:P.climb,w:P.walk,m:!!((P.ground&&P.vx)||P.climb)});
     if(gorOn){if(gpause>0)gpause-=dt;else gclock=Math.min(gt,gclock+dt*1.2);
      const tt=gclock-L.delay;while(trail.length>1&&trail[1].t<=tt)trail.shift();
      gor=trail.length&&trail[0].t<=tt?trail[0]:null;
      if(gor&&!gWarned){gWarned=true;hint('Uh oh! A grumpy gorilla is chasing the dinosaur. Keep going!')}
      if(gor&&gpause<=0&&P.inv<=0&&hit(P,{x:gor.x-2,y:gor.y-6,w:26,h:34},5)){hurt(gor.x+11);gpause=2.5;beep(200,.3,'square',.06);if(state==='play'){hint('The gorilla caught you! Run, '+NAME+'!');gorillaSays('Ooh ooh! Ah ah!')}}}
     else{gor=null;gclock=gt}
     // tiles touched
     for(let ty=fl(P.y/T);ty<=fl((P.y+P.h-1)/T);ty++)for(let tx=fl(P.x/T);tx<=fl((P.x+P.w-1)/T);tx++){const c=tile(tx,ty);
      if(c==='*'){L.g[ty][tx]='.';got++;beep(880,.12,'triangle',.07);dino(['Yay!','A star!','Yummy!','Got it!'][got%4]);puff(tx*T+16,ty*T+16,'#ffd23f')}
      if(c==='^'&&P.y+P.h>ty*T+14)hurt(tx*T+16);
      if(c==='K'&&P.x+P.w-4>tx*T+8&&P.x+4<tx*T+24&&P.y+P.h>ty*T+6)hurt(tx*T+16);
      if(c==='F'){win();return}}
     // signs and checkpoints
     for(const s of L.signs){if(Math.abs(cx-(s.x*T+16))<44&&Math.abs(P.y+P.h-(s.y+1)*T)<40){if(curSign!==s){curSign=s;hint(s.t);if(s.x>check[0])check=[s.x,s.y]}}}
     // enemies
     for(const e of ents){
      if(e.k==='s'){e.vy=Math.min(e.vy+G*dt,700);if(moveX(e,e.vx*dt))e.vx*=-1;if(moveY(e,e.vy*dt,false))e.vy=0;e.rot+=e.vx*dt/11;
       if(e.y>H*T+30){e.x=e.ox;e.y=e.oy-80;e.vx=e.ovx;e.vy=0}}
      else if(e.k==='r'){const nx=e.ox+Math.sin(t*.8+e.ph)*e.rx;e.dir=nx>=e.x?1:-1;e.x=nx;e.y=e.oy+Math.sin(t*1.8+e.ph)*e.ry}
      else if(e.k==='i'){
       if(e.st==='hang'){if(Math.abs(cx-(e.x+7))<46&&P.y>e.y){e.st='shake';e.tm=.45}}
       else if(e.st==='shake'){e.tm-=dt;if(e.tm<=0){e.st='fall';e.vy=0}}
       else if(e.st==='fall'){e.vy+=G*dt;e.y+=e.vy*dt;if(solid(tile(fl((e.x+7)/T),fl((e.y+e.h)/T)))){e.st='gone';e.tm=2.5;puff(e.x+7,e.y+e.h,'#dff6ff');beep(900,.08,'triangle',.04)}}
       else{e.tm-=dt;if(e.tm<=0){e.st='hang';e.y=e.oy}}}
      if((e.k!=='i'||e.st==='fall')&&hit(P,e))hurt(e.x+e.w/2)}
     for(const p of parts){p.vy+=900*dt;p.x+=p.vx*dt;p.y+=p.vy*dt;p.l-=dt}parts=parts.filter(p=>p.l>0);
     const target=Math.max(0,Math.min(L.w*T-viewW,P.x-viewW*.4));cam+=(target-cam)*Math.min(1,dt*8);if(L.w*T<viewW)cam=0}

    /* ---------- drawing ---------- */
    function resize(){const r=cv.getBoundingClientRect();if(r.width<2||r.height<2)return;dpr=Math.min(2,window.devicePixelRatio||1);cv.width=r.width*dpr;cv.height=r.height*dpr;scale=r.height/(H*T);viewW=r.width/scale}
    if(window.ResizeObserver){ro=new ResizeObserver(resize);ro.observe(cv)}else on(window,'resize',resize);
    function hills(par,col,snow,base,amp,sp){const off=cam*par;ctx.fillStyle=col;ctx.beginPath();ctx.moveTo(0,H*T);
     const s0=fl(off/sp)-1;for(let i=s0;i<s0+viewW/sp+3;i++){const x=i*sp-off,h=amp*(.6+.4*Math.abs(Math.sin(i*2.3)));ctx.lineTo(x,base);ctx.lineTo(x+sp/2,base-h);ctx.lineTo(x+sp,base)}
     ctx.lineTo(viewW,H*T);ctx.fill();ctx.fillStyle=snow;
     for(let i=s0;i<s0+viewW/sp+3;i++){const x=i*sp-off,h=amp*(.6+.4*Math.abs(Math.sin(i*2.3))),k=.32;ctx.beginPath();ctx.moveTo(x+sp/2,base-h);ctx.lineTo(x+sp/2-sp/2*k,base-h+h*k);ctx.lineTo(x+sp/2,base-h+h*k*.75);ctx.lineTo(x+sp/2+sp/2*k,base-h+h*k);ctx.fill()}}
    function star(x,y,r,c){ctx.fillStyle=c;ctx.beginPath();for(let i=0;i<10;i++){const a=-Math.PI/2+i*Math.PI/5,rr=i%2?r*.45:r;ctx.lineTo(x+Math.cos(a)*rr,y+Math.sin(a)*rr)}ctx.fill()}
    function heart(x,y,on_){ctx.fillStyle=on_?'#ff4f9a':'rgba(255,255,255,.35)';ctx.beginPath();ctx.moveTo(x,y+5);ctx.bezierCurveTo(x,y-3,x-11,y-3,x-11,y+4);ctx.bezierCurveTo(x-11,y+11,x,y+15,x,y+19);ctx.bezierCurveTo(x,y+15,x+11,y+11,x+11,y+4);ctx.bezierCurveTo(x+11,y-3,x,y-3,x,y+5);ctx.fill()}
    function drawTile(c,x,y,tx,ty){
     if(c==='#'){const top=!solid(tile(tx,ty-1));ctx.fillStyle=ty%2?TH.g[0]:TH.g[1];ctx.fillRect(x,y,T,T);ctx.fillStyle='rgba(255,255,255,.18)';ctx.fillRect(x+4,y+10,10,3);ctx.fillRect(x+18,y+22,8,3);
      if(top){ctx.fillStyle=TH.top;ctx.fillRect(x,y,T,9);ctx.beginPath();ctx.arc(x+8,y+9,5,0,Math.PI);ctx.arc(x+24,y+9,4,0,Math.PI);ctx.fill()}}
     else if(c==='W'){ctx.fillStyle='#6d7f99';ctx.fillRect(x,y,T,T);ctx.fillStyle='#8396b0';ctx.fillRect(x+2,y+2,13,12);ctx.fillRect(x+17,y+2,13,12);ctx.fillRect(x+2,y+17,28,13);ctx.fillStyle='#55667e';ctx.fillRect(x,y+15,T,2)}
     else if(c==='P'||c==='C'){ctx.fillStyle=c==='P'?'#a8e4ff':'#7fcdf3';ctx.fillRect(x,y,T,T);ctx.fillStyle='rgba(255,255,255,.6)';ctx.fillRect(x+3,y+3,T-6,4);ctx.fillStyle='rgba(30,100,150,.25)';ctx.fillRect(x,y+T-4,T,4)}
     else if(c==='H'){ctx.fillStyle='#9b5d2e';ctx.fillRect(x+6,y,4,T);ctx.fillRect(x+22,y,4,T);ctx.fillStyle='#c98445';for(let i=4;i<T;i+=10)ctx.fillRect(x+6,y+i,20,4)}
     else if(c==='^'){ctx.fillStyle='#d9e3ee';ctx.strokeStyle='#5d6f86';ctx.lineWidth=1.5;for(let i=0;i<4;i++){ctx.beginPath();ctx.moveTo(x+i*8,y+T);ctx.lineTo(x+i*8+4,y+14);ctx.lineTo(x+i*8+8,y+T);ctx.fill();ctx.stroke()}}
     else if(c==='K'){ctx.fillStyle='#3fa34d';ctx.beginPath();ctx.roundRect?ctx.roundRect(x+11,y+3,10,29,5):ctx.rect(x+11,y+3,10,29);ctx.fill();
      ctx.fillRect(x+4,y+14,8,5);ctx.fillRect(x+4,y+8,5,10);ctx.fillRect(x+20,y+18,8,5);ctx.fillRect(x+23,y+11,5,11);
      ctx.fillStyle='#2b7a37';ctx.fillRect(x+15,y+6,2,24);ctx.fillStyle='#fff6c4';for(let i=0;i<5;i++){ctx.fillRect(x+10,y+7+i*5,2,1);ctx.fillRect(x+20,y+9+i*5,2,1)}
      ctx.fillStyle='#ff6fae';ctx.beginPath();ctx.arc(x+16,y+3,3,0,7);ctx.fill()}
     else if(c==='O'){const l=tile(tx-1,ty)==='O',r=tile(tx+1,ty)==='O',bob=Math.sin(t*2+tx)*1.5;ctx.fillStyle='#d6ecfa';ctx.fillRect(x+(l?0:6),y+8+bob,T-(l?0:6)-(r?0:6),12);
      ctx.fillStyle='#ffffff';ctx.beginPath();ctx.arc(x+10,y+9+bob,8,0,7);ctx.arc(x+22,y+7+bob,9,0,7);if(!l)ctx.arc(x+6,y+12+bob,6,0,7);if(!r)ctx.arc(x+27,y+12+bob,6,0,7);ctx.fill()}
     else if(c==='*'){star(x+16,y+16+Math.sin(t*3+tx)*3,11,'#ffd23f');star(x+14,y+14+Math.sin(t*3+tx)*3,4,'#fff6c4')}
     else if(c==='F'){ctx.fillStyle='#e8eef5';ctx.fillRect(x+6,y-60,4,T+60);ctx.fillStyle='#ff4f9a';ctx.beginPath();ctx.moveTo(x+10,y-58);for(let i=0;i<=26;i+=2)ctx.lineTo(x+10+i,y-58+Math.sin(t*6+i*.3)*3+i*0);ctx.lineTo(x+36,y-38);ctx.lineTo(x+10,y-38);ctx.fill();star(x+22,y-48,6,'#ffd23f')}}
    function drawSign(s){const x=s.x*T,y=s.y*T;ctx.fillStyle='#8a5a2b';ctx.fillRect(x+14,y+8,5,24);ctx.fillStyle='#c98a4b';ctx.fillRect(x+2,y-6,28,20);ctx.strokeStyle='#7a4c22';ctx.lineWidth=2;ctx.strokeRect(x+2,y-6,28,20);
     ctx.fillStyle=curSign===s?'#ff4f9a':'#4a2a10';ctx.font='700 16px '+FONT;ctx.textAlign='center';ctx.fillText('!',x+16,y+10)}
    function drawEnemy(e){
     if(e.k==='s'){const cx=e.x+11,cy=e.y+11;ctx.save();ctx.translate(cx,cy);ctx.rotate(e.rot);ctx.fillStyle='#ffffff';ctx.beginPath();ctx.arc(0,0,12,0,7);ctx.fill();ctx.fillStyle='#cfe6f5';ctx.beginPath();ctx.arc(3,3,7,0,7);ctx.fill();ctx.fillStyle='#9fc6e0';ctx.fillRect(-6,-2,3,3);ctx.fillRect(2,-7,3,3);ctx.restore();
      ctx.fillStyle='#0b2a44';ctx.beginPath();ctx.arc(cx+(e.vx<0?-4:4),cy-3,2,0,7);ctx.arc(cx+(e.vx<0?-9:9),cy-3,2,0,7);ctx.fill()}
     else if(e.k==='r'){const x=e.x+12,y=e.y+8,w=Math.sin(t*18)*7;ctx.save();ctx.translate(x,y);ctx.scale(e.dir,1);
      ctx.fillStyle='#2f6fd0';ctx.beginPath();ctx.moveTo(-10,-1);ctx.lineTo(-17,-5);ctx.lineTo(-16,3);ctx.fill();
      ctx.beginPath();ctx.ellipse(0,0,11,7,0,0,7);ctx.fill();ctx.beginPath();ctx.arc(9,-4,6,0,7);ctx.fill();
      ctx.fillStyle='#ffe2c4';ctx.beginPath();ctx.ellipse(2,3,6,3.5,0,0,7);ctx.fill();
      ctx.fillStyle='#ff9a1f';ctx.beginPath();ctx.moveTo(14,-5);ctx.lineTo(20,-3);ctx.lineTo(14,-1);ctx.fill();
      ctx.fillStyle='#fff';ctx.beginPath();ctx.arc(10.5,-5.5,2.2,0,7);ctx.fill();ctx.fillStyle='#111';ctx.beginPath();ctx.arc(11.2,-5.5,1.1,0,7);ctx.fill();
      ctx.fillStyle='#5b97f0';ctx.beginPath();ctx.moveTo(-5,-2);ctx.lineTo(5,-2);ctx.lineTo(-1,-12-w);ctx.fill();ctx.restore()}
     else if(e.k==='i'&&e.st!=='gone'){const sh=e.st==='shake'?Math.sin(t*60)*2:0;ctx.fillStyle='#e6f8ff';ctx.strokeStyle='#7fc3e6';ctx.lineWidth=1.5;ctx.beginPath();ctx.moveTo(e.x+sh,e.y);ctx.lineTo(e.x+14+sh,e.y);ctx.lineTo(e.x+7+sh,e.y+24);ctx.closePath();ctx.fill();ctx.stroke()}}
    function drawHero(){const p=P;if(p.inv>0&&fl(t*12)%2)return;
     const x=p.x+11,y=p.y+28,ph=p.walk,moving=(p.ground&&p.vx)||p.climb,air=!p.ground&&!p.climb,bob=moving?Math.abs(Math.sin(ph))*1.5:0;
     ctx.save();ctx.translate(x,y);ctx.scale(p.face,1);
     const a=moving?Math.sin(ph)*4:0;ctx.fillStyle=DC[1];
     ctx.fillRect(-7+a,air?-9:-8,6,air?6:8);ctx.fillRect(1-a,air?-9:-8,6,air?6:8);
     ctx.fillStyle=DC[0];ctx.beginPath();ctx.moveTo(-7,-17-bob);ctx.quadraticCurveTo(-17,-14,-21,-6+Math.sin(t*5)*1.5);ctx.quadraticCurveTo(-12,-8,-6,-8);ctx.fill();
     ctx.fillStyle=DC[4];for(let i=0;i<4;i++){const sx=-9+i*5,sy=-22-bob+(i===0?3:0);ctx.beginPath();ctx.moveTo(sx-3,sy+2);ctx.lineTo(sx,sy-4);ctx.lineTo(sx+3,sy+2);ctx.fill()}
     ctx.fillStyle=DC[0];ctx.beginPath();ctx.ellipse(0,-14-bob,10,9,0,0,7);ctx.fill();
     ctx.fillStyle=DC[2];ctx.beginPath();ctx.ellipse(4,-12-bob,5,6,0,0,7);ctx.fill();
     ctx.fillStyle=DC[0];ctx.beginPath();ctx.ellipse(6,-22-bob,5,6,.3,0,7);ctx.fill();
     ctx.beginPath();ctx.ellipse(9,-29-bob,9,6.5,0,0,7);ctx.fill();
     ctx.fillStyle=DC[4];ctx.beginPath();ctx.moveTo(4,-35-bob);ctx.lineTo(6,-39-bob);ctx.lineTo(9,-35.5-bob);ctx.fill();
     ctx.strokeStyle=DC[1];ctx.lineWidth=2.5;ctx.lineCap='round';ctx.beginPath();ctx.moveTo(8,-16-bob);ctx.lineTo(12,p.climb?-22-bob:-13-bob);ctx.stroke();
     ctx.fillStyle='#fff';ctx.beginPath();ctx.arc(10,-31-bob,2.8,0,7);ctx.fill();ctx.fillStyle='#0b2a44';ctx.beginPath();ctx.arc(11,-31-bob,1.5,0,7);ctx.fill();
     ctx.fillStyle=DC[3];ctx.beginPath();ctx.arc(16,-30-bob,.9,0,7);ctx.fill();
     if(roarT>0){ctx.fillStyle='#7a1f3d';ctx.beginPath();ctx.moveTo(9,-27-bob);ctx.lineTo(18,-28-bob);ctx.lineTo(16,-22-bob);ctx.fill();ctx.fillStyle='#fff';ctx.fillRect(12,-27.5-bob,1.5,2);ctx.fillRect(15,-27.5-bob,1.5,2)}
     else{ctx.strokeStyle=DC[3];ctx.lineWidth=1.4;ctx.beginPath();ctx.moveTo(10,-26.5-bob);ctx.quadraticCurveTo(14,-24-bob,17,-27-bob);ctx.stroke()}
     ctx.restore()}
    function drawTag(){const p=P,cx=p.x+11+p.face*4,ty=p.y-30;ctx.font='600 11px '+FONT;const w=ctx.measureText(NAME).width+14;
     ctx.fillStyle='#ffffff';ctx.strokeStyle=DC[1];ctx.lineWidth=2;ctx.beginPath();ctx.roundRect?ctx.roundRect(cx-w/2,ty,w,16,8):ctx.rect(cx-w/2,ty,w,16);ctx.fill();ctx.stroke();
     ctx.beginPath();ctx.moveTo(cx-4,ty+16);ctx.lineTo(cx,ty+21);ctx.lineTo(cx+4,ty+16);ctx.fill();
     ctx.fillStyle='#0b2a44';ctx.textAlign='center';ctx.fillText(NAME,cx,ty+12);
     if(roarT>0){ctx.font='700 16px '+FONT;ctx.fillStyle=DC[4];ctx.strokeStyle='#0b2a44';ctx.lineWidth=3;const rx=p.x+11+p.face*36,ry=p.y-2-Math.sin(roarT*12)*2;ctx.strokeText('ROAR!',rx,ry);ctx.fillText('ROAR!',rx,ry)}}
    function drawGor(){if(!gor)return;const g=gor,x=g.x+11,y=g.y+28,ph=g.w*.8,moving=g.m,dz=gpause>0;
     ctx.save();ctx.translate(x,y);ctx.scale(g.f,1);ctx.lineCap='round';
     const a=moving?Math.sin(ph)*4:0;ctx.fillStyle='#2f282c';ctx.fillRect(-9+a,-9,7,9);ctx.fillRect(2-a,-9,7,9);
     ctx.fillStyle='#4a4045';ctx.beginPath();ctx.ellipse(0,-18,14,12,0,0,7);ctx.fill();
     ctx.fillStyle='#7a6c6e';ctx.beginPath();ctx.ellipse(4,-16,7,8,0,0,7);ctx.fill();
     ctx.strokeStyle='#3b3337';ctx.lineWidth=6;ctx.beginPath();
     if(g.c){ctx.moveTo(-6,-24);ctx.lineTo(-8,-38+a);ctx.moveTo(8,-24);ctx.lineTo(9,-38-a)}
     else{ctx.moveTo(-7,-24);ctx.quadraticCurveTo(-16,-14,-13-a,-1);ctx.moveTo(9,-24);ctx.quadraticCurveTo(18,-14,15+a,-1)}ctx.stroke();
     ctx.fillStyle='#4a4045';ctx.beginPath();ctx.arc(7,-31,9,0,7);ctx.fill();ctx.beginPath();ctx.ellipse(5,-39,5,3,0,0,7);ctx.fill();
     ctx.fillStyle='#a8968f';ctx.beginPath();ctx.ellipse(10,-29,6.5,5.5,0,0,7);ctx.fill();
     ctx.fillStyle='#fff';ctx.beginPath();ctx.arc(8,-33,2.2,0,7);ctx.arc(13,-33,2.2,0,7);ctx.fill();
     ctx.fillStyle='#1d1d1d';if(dz){ctx.font='800 6px sans-serif';ctx.textAlign='center';ctx.fillText('x',8,-31);ctx.fillText('x',13,-31)}else{ctx.beginPath();ctx.arc(8.8,-33,1.2,0,7);ctx.arc(13.8,-33,1.2,0,7);ctx.fill()}
     ctx.strokeStyle='#1d1d1d';ctx.lineWidth=1.6;ctx.beginPath();ctx.moveTo(5.5,-37);ctx.lineTo(10,-35.5);ctx.moveTo(15.5,-37);ctx.lineTo(11.5,-35.5);ctx.stroke();
     ctx.beginPath();ctx.arc(11,-27,.9,0,7);ctx.arc(13,-27,.9,0,7);ctx.fill();ctx.beginPath();ctx.moveTo(8,-24.5);ctx.quadraticCurveTo(11,dz?-23:-26,14,-24.5);ctx.stroke();
     ctx.restore();
     if(dz)for(let i=0;i<3;i++){const an=t*4+i*2.1;star(x+6+Math.cos(an)*12,y-44+Math.sin(an)*4,4,'#ffd23f')}}
    function puffCloud(x,y,s){ctx.beginPath();ctx.arc(x,y,14*s,0,7);ctx.arc(x+16*s,y-8*s,17*s,0,7);ctx.arc(x+34*s,y,14*s,0,7);ctx.rect(x,y,34*s,14*s);ctx.fill()}
    function skyClouds(){ctx.fillStyle=TH.night?'rgba(200,210,255,.25)':'rgba(255,255,255,.85)';const span=viewW+260;
     for(let i=0;i<7;i++){const sp=8+(i%3)*6,s=.7+(i%4)*.18;let x=(i*190+t*sp-cam*.25)%span;if(x<0)x+=span;puffCloud(x-130,40+(i*61)%230,s)}}
    function draw(){
     ctx.setTransform(dpr*scale,0,0,dpr*scale,0,0);
     const g=ctx.createLinearGradient(0,0,0,H*T);g.addColorStop(0,TH.s[0]);g.addColorStop(1,TH.s[1]);ctx.fillStyle=g;ctx.fillRect(0,0,viewW,H*T);
     if(TH.night){ctx.fillStyle='#fff';for(let i=0;i<40;i++){const sx=(i*97.3-cam*.05)%viewW,sy=(i*53.7)%220;ctx.globalAlpha=.4+.6*Math.abs(Math.sin(t*1.5+i));ctx.fillRect((sx+viewW)%viewW,sy,2,2)}ctx.globalAlpha=1}
     ctx.fillStyle=TH.sun;ctx.beginPath();ctx.arc(viewW-70,60,26,0,7);ctx.fill();
     if(TH.night){ctx.fillStyle=TH.s[0];ctx.beginPath();ctx.arc(viewW-58,52,22,0,7);ctx.fill()}
     hills(.15,TH.m[0],'#ffffff',H*T,190,260);skyClouds();hills(.35,TH.m[1],TH.top,H*T,130,180);
     if(!L)return;
     ctx.save();ctx.translate(-Math.round(cam),0);
     const x0=Math.max(0,fl(cam/T)-1),x1=Math.min(L.w-1,fl((cam+viewW)/T)+1);
     for(let ty=0;ty<H;ty++)for(let tx=x0;tx<=x1;tx++){const c=L.g[ty][tx];if(c!=='.')drawTile(c,tx*T,ty*T,tx,ty)}
     for(const s of L.signs)drawSign(s);
     for(const e of ents)drawEnemy(e);
     if(gorOn&&state!=='menu')drawGor();
     if(P){drawHero();drawTag()}
     for(const p of parts){ctx.globalAlpha=Math.max(0,p.l/.6);ctx.fillStyle=p.c;ctx.fillRect(p.x-3,p.y-3,6,6)}ctx.globalAlpha=1;
     ctx.restore();
     if(flash>0){ctx.fillStyle=`rgba(255,80,140,${flash})`;ctx.fillRect(0,0,viewW,H*T)}
     ctx.fillStyle='rgba(7,29,51,.45)';ctx.beginPath();ctx.roundRect?ctx.roundRect(8,8,200,38,12):ctx.rect(8,8,200,38);ctx.fill();
     for(let i=0;i<3;i++)heart(28+i*28,16,i<hearts);
     star(120,27,11,'#ffd23f');ctx.fillStyle='#fff';ctx.font='700 20px '+FONT;ctx.textAlign='left';ctx.fillText(`${got} / ${L.stars}`,136,34)}

    let last=performance.now(),wasShowing=true;
    function loop(now){
     if(dead)return;
     if(!attached()){teardown();return}
     const dt=Math.min(1/30,(now-last)/1000);last=now;
     if(!showing()){
      // Paused behind Home (or tab hidden): stop walking and talking, keep the level.
      if(wasShowing){wasShowing=false;setDir(0);up=down=false;try{speechSynthesis.cancel()}catch(e){}}
      raf=requestAnimationFrame(loop);return}
     if(!wasShowing){wasShowing=true;resize()}
     if(state==='play'&&L)update(dt);else t+=dt;draw();raf=requestAnimationFrame(loop)}
    resize();L=BUILD[0]();L.stars=countStars(L);ents=[];P=null;cam=0;paintLv();raf=requestAnimationFrame(loop);
  },
};
