// Activity 26: Meeran's Aquarium (Edutainment). English only. Made by Meeran.
// Port of the "Biggest and longitude aquarium you can draw whatever you want"
// artifact, kept as it is, with these changes for PlayGlow:
// - Everything lives inside .aq-root (scoped CSS, aq- ids). The tank fills a
//   box under the app header instead of the whole browser window.
// - Font is the app's Fredoka (already loaded) instead of Baloo 2.
// - Old browser care (build targets chrome61 / safari12): ctx.roundRect has a
//   fallback, ResizeObserver and Pointer Events have fallbacks, no CSS
//   light-dark(), inset or aspect-ratio.
// - Save: key playglow:aquarium. Pictures are stored once each (the starter
//   plants all share one picture), and a save that would be too big is
//   skipped so the tank can never fill up the app's own storage.
// - Lifecycle: the loop pauses while the game screen is hidden (Home button),
//   and everything is torn down when another activity takes the stage.

let abortPrev = null;
const KEY = 'playglow:aquarium';
const MAX_SAVE = 1500000; // characters; well under the ~5 MB localStorage budget

export const aquarium = {
  id: 26,
  name: "Meeran's Aquarium",
  emoji: '🐠',
  desc: 'Draw sea creatures and watch them come alive. Made by Meeran',
  ageHint: 'Age 3+',
  custom: true,
  guide: 'Tap Draw a creature and draw any animal facing right. Stop drawing and it comes alive by itself, or tap Put it in the tank. Draw a decoration for plants and rocks, then drag them to move them. Swipe to explore the giant tank, use + and − (or pinch) to zoom, and tap the map at the top to jump anywhere. Tap Feed, then tap the water to drop food. Well fed grown ups show a heart, and two of them make a baby that is half of each! Tap a creature to say hi. Delete removes drawings, and Undo delete brings them back.',

  start(stage) {
    if (abortPrev) abortPrev();
    let dead = false, raf = 0, ro = null;
    const offs = [];
    function on(t, n, f, o) { t.addEventListener(n, f, o); offs.push(() => t.removeEventListener(n, f, o)); }

    stage.innerHTML = '';
    const root = document.createElement('div');
    root.className = 'aq-root';
    root.innerHTML = `
<div class="aq-stage"><canvas id="aq-tank"></canvas><div class="aq-tip" id="aq-tip">Draw any creature (facing right). Swipe to explore the giant tank, and zoom out to see more. Feed them, and well-fed pairs with hearts have babies!</div><div class="aq-count" id="aq-count"></div>
<div class="aq-bar" id="aq-bar">
<button type="button" class="aq-big" id="aq-bDraw">Draw a creature</button>
<button type="button" class="aq-big aq-green" id="aq-bDeco">Draw a decoration</button>
<button type="button" id="aq-bFeed">Feed</button>
<button type="button" id="aq-bRemove">Delete</button><button type="button" id="aq-bUndo" hidden>Undo delete</button><button type="button" id="aq-bAll" class="aq-red" hidden>Delete everything</button>
<button type="button" id="aq-bOut" class="aq-zm" aria-label="Zoom out">−</button><button type="button" id="aq-bIn" class="aq-zm" aria-label="Zoom in">+</button><button type="button" id="aq-bFull" class="aq-fs">Full screen</button>
</div></div>
<div class="aq-modal" id="aq-modal"><div class="aq-sheet">
<h2 id="aq-padTitle">Draw a creature</h2>
<canvas id="aq-pad" width="320" height="320"></canvas>
<div class="aq-row" id="aq-colors"></div>
<div class="aq-row"><button type="button" class="aq-sz" data-s="4">Thin</button><button type="button" class="aq-sz on" data-s="10">Medium</button><button type="button" class="aq-sz" data-s="22">Thick</button><button type="button" class="aq-sz" id="aq-erase">Eraser</button></div>
<div class="aq-row"><button type="button" class="aq-sz" id="aq-undo">Undo</button><button type="button" class="aq-sz" id="aq-clear">Clear</button></div>
<div class="aq-row"><button type="button" id="aq-cancel">Cancel</button><button type="button" class="aq-go" id="aq-put">Put it in the tank</button></div>
</div></div>`;
    stage.appendChild(root);

    const $=id=>root.querySelector('#aq-'+id);
    const FONT='"Fredoka",system-ui,sans-serif';
    const tank=$('tank'),ctx=tank.getContext('2d'),tip=$('tip');

    function attached(){return root.isConnected!==undefined?root.isConnected:document.body.contains(root)}
    function showing(){const gs=document.getElementById('game-screen');return attached()&&!(gs&&gs.classList.contains('hidden'))&&!document.hidden}
    function teardown(){if(dead)return;save();dead=true;cancelAnimationFrame(raf);offs.forEach(f=>f());offs.length=0;try{if(ro)ro.disconnect()}catch(e){}clearTimeout(aliveT);clearTimeout(allT);
      try{const fe=document.fullscreenElement||document.webkitFullscreenElement;if(fe===root)(document.exitFullscreen||document.webkitExitFullscreen).call(document)}catch(e){}}
    abortPrev=teardown;

    // Pointer Events with a touch + mouse fallback (Safari 12 has no Pointer Events).
    // Handlers get {pointerId, clientX, clientY}.
    const HAS_PE=!!window.PointerEvent;
    function bindPtr(el,h){
      if(HAS_PE){on(el,'pointerdown',e=>{try{el.setPointerCapture(e.pointerId)}catch(_){}h.down(e)});on(el,'pointermove',e=>h.move(e));on(el,'pointerup',e=>h.up(e));on(el,'pointercancel',e=>h.up(e));return}
      const each=(e,f)=>{e.preventDefault();for(let i=0;i<e.changedTouches.length;i++){const t=e.changedTouches[i];f({pointerId:'t'+t.identifier,clientX:t.clientX,clientY:t.clientY})}};
      on(el,'touchstart',e=>each(e,h.down),{passive:false});on(el,'touchmove',e=>each(e,h.move),{passive:false});on(el,'touchend',e=>each(e,h.up),{passive:false});on(el,'touchcancel',e=>each(e,h.up),{passive:false});
      let md=false;const m=e=>({pointerId:'m',clientX:e.clientX,clientY:e.clientY});
      on(el,'mousedown',e=>{md=true;h.down(m(e))});on(window,'mousemove',e=>{if(md)h.move(m(e))});on(window,'mouseup',e=>{if(md){md=false;h.up(m(e))}})}
    function rrect(g,x,y,w,h,r){g.beginPath();if(g.roundRect){g.roundRect(x,y,w,h,r);return}r=Math.min(r,w/2,h/2);g.moveTo(x+r,y);g.arcTo(x+w,y,x+w,y+h,r);g.arcTo(x+w,y+h,x,y+h,r);g.arcTo(x,y+h,x,y,r);g.arcTo(x,y,x+w,y,r);g.closePath()}

    /* the world: 21.62 computer screens long and 3 screens deep */
    const SCR_W=1280,SCR_H=800,WW=Math.round(SCR_W*21.62),WH=SCR_H*3;
    let BAR=70,W=600,H=400,DPR=1,z=1,cx=0,cy=0,cvx=0,cvy=0,pan=null,mini=false,pinch=null,MM={x:12,y:10,w:100,h:30};
    const VW=()=>W/z,VH=()=>H/z,zMin=()=>Math.max(W/WW,(H-BAR)/WH),zMax=()=>2.2;
    function clampCam(){z=Math.max(zMin(),Math.min(zMax(),z));cx=Math.max(0,Math.min(WW-VW(),cx));cy=Math.max(0,Math.min(WH-VH()+BAR/z,cy))}
    function size(){const w=tank.clientWidth,h=tank.clientHeight;if(w<2||h<2)return;DPR=Math.min(3,window.devicePixelRatio||1);W=w;H=h;tank.width=W*DPR;tank.height=H*DPR;
      MM.w=W-24;MM.h=Math.max(26,Math.min(40,MM.w*WH/WW*2.2));BAR=($('bar').offsetHeight||60)+14;const top=MM.y+MM.h+10+'px';tip.style.top=top;$('count').style.top=W>520?top:'';clampCam()}
    if(window.ResizeObserver){ro=new ResizeObserver(size);ro.observe(tank)}else on(window,'resize',size);
    size();
    const sandY=x=>WH-90+Math.sin(x/70)*7+Math.sin(x/530)*14;
    let critters=[],decos=[],food=[],fx=[],bubbles=[],mode='play',drag=null,tipT=8;
    const ease=p=>{const c=1.70158;return 1+(c+1)*Math.pow(p-1,3)+c*Math.pow(p-1,2)};
    const rnd=(a,b)=>a+Math.random()*(b-a),clamp=(v,a,b)=>Math.max(a,Math.min(b,v));
    const has=(o,k)=>o[k]!==undefined&&o[k]!==null;
    /* draws a picture as slices that ripple, so the body swims like it's alive (tail is on the left) */
    function wavy(im,w,h,ph,amp){const N=16,iw=im.naturalWidth,ih=im.naturalHeight,sw=iw/N,dw=w/N;
      for(let i=0;i<N;i++){const k=1-i/(N-1),off=Math.sin(ph-i*.5)*amp*(.15+k*k*1.2);ctx.drawImage(im,i*sw,0,sw,ih,-w/2+i*dw,-h/2+off,dw+.8,h)}}
    /* decorations sway gently from the top, like plants in the current */
    function sway(d){const im=d.img,N=12,ih=im.naturalHeight,sh=ih/N,dh=d.h/N;
      for(let j=0;j<N;j++){const k=1-j/(N-1),off=Math.sin(T*1.4+d.x/60-j*.3)*d.h*.05*k*k;ctx.drawImage(im,0,j*sh,im.naturalWidth,sh,d.x-d.w/2+off,d.y-d.h+j*dh,d.w,dh+.8)}}

    function say(t){tip.textContent=t;tip.style.opacity=1;tipT=2.5}
    function img(src){const i=new Image();i.src=src;return i}
    function addCritter(o){const c={src:o.src,img:img(o.src),base:o.base||150,ratio:o.ratio||1,x:has(o,'x')?o.x:cx+VW()*rnd(.2,.8),y:has(o,'y')?o.y:cy+VH()*rnd(.2,.65),vx:rnd(-30,30),vy:0,dir:1,age:has(o,'age')?o.age:1,full:has(o,'full')?o.full:2,cool:has(o,'cool')?o.cool:8,t:rnd(0,9),ph:rnd(0,9),tx:0,ty:0,wt:0,show:0,pop:o.pop?0:1,spin:0,chomp:0};
      c.x=clamp(c.x,40,WW-40);c.y=clamp(c.y,40,sandY(c.x)-40);critters.push(c);return c}
    function addDeco(o){const x=clamp(has(o,'x')?o.x:cx+VW()*rnd(.2,.8),20,WW-20);const d={src:o.src,img:img(o.src),w:o.w,h:o.h,x,y:has(o,'y')?o.y:sandY(x)+8};decos.push(d);return d}
    const sizeOf=c=>{const s=.45+.55*Math.min(c.age,1),w=c.base*s;return[w,w*c.ratio]};
    const ready=c=>c.age>=1&&c.full>=3&&c.cool<=0;

    /* ---------- save / load (each picture stored once) ---------- */
    let warnedFull=false;
    function save(){if(dead)return;try{const pics=[],idx={};const pic=s=>{if(!(s in idx)){idx[s]=pics.length;pics.push(s)}return idx[s]};
      const c=critters.map(c=>({p:pic(c.src),base:c.base,ratio:c.ratio,x:c.x,y:c.y,age:c.age,full:c.full,cool:c.cool}));
      const d=decos.map(d=>({p:pic(d.src),w:d.w,h:d.h,x:d.x,y:d.y}));
      const s=JSON.stringify({v:4,cx,cy,z,pics,c,d});
      if(s.length>MAX_SAVE){if(!warnedFull){warnedFull=true;say('The tank is very full! Delete some drawings so it can be saved.')}return}
      warnedFull=false;localStorage.setItem(KEY,s)}catch(e){}}
    function load(){try{const s=JSON.parse(localStorage.getItem(KEY));if(!s||s.v!==4)return false;
      cx=s.cx;cy=s.cy;z=s.z;s.c.forEach(c=>addCritter(Object.assign({},c,{src:s.pics[c.p]})));s.d.forEach(d=>addDeco(Object.assign({},d,{src:s.pics[d.p]})));
      clampCam();return true}catch(e){return false}}

    /* ---------- starter drawings (made in code) ---------- */
    function sketch(fn){const c=document.createElement('canvas');c.width=c.height=320;const g=c.getContext('2d');g.lineCap=g.lineJoin='round';fn(g);return trim(c)}
    function seed(){
      z=clamp(H/SCR_H,.35,1.6);clampCam();cx=0;cy=WH;clampCam();
      const a=sketch(g=>{g.fillStyle='#ff9f1c';g.beginPath();g.ellipse(170,160,90,60,0,0,7);g.fill();g.beginPath();g.moveTo(90,160);g.lineTo(30,110);g.lineTo(30,210);g.fill();g.fillStyle='#fff';g.beginPath();g.arc(215,145,16,0,7);g.fill();g.fillStyle='#222';g.beginPath();g.arc(220,145,8,0,7);g.fill();g.strokeStyle='#d9480f';g.lineWidth=8;g.beginPath();g.arc(170,160,40,-1,1);g.stroke()});
      const b=sketch(g=>{g.fillStyle='#9b5de5';g.beginPath();g.arc(160,120,75,Math.PI,0);g.lineTo(235,150);g.lineTo(85,150);g.fill();g.strokeStyle='#9b5de5';g.lineWidth=14;for(let i=0;i<5;i++){g.beginPath();g.moveTo(100+i*30,150);g.bezierCurveTo(90+i*30,200,125+i*30,220,105+i*30,270);g.stroke()}g.fillStyle='#fff';g.beginPath();g.arc(140,110,13,0,7);g.arc(185,110,13,0,7);g.fill();g.fillStyle='#222';g.beginPath();g.arc(143,112,6,0,7);g.arc(188,112,6,0,7);g.fill()});
      const s=sketch(g=>{g.strokeStyle='#2fa36b';g.lineWidth=14;for(const x of[120,160,200]){g.beginPath();g.moveTo(x,310);for(let y=310;y>40+Math.abs(x-160);y-=10)g.lineTo(x+Math.sin(y/22)*16,y);g.stroke()}});
      const r=sketch(g=>{g.fillStyle='#8d99ae';g.beginPath();g.ellipse(160,250,120,60,0,Math.PI,0);g.fill();g.fillStyle='#ff70a6';g.beginPath();g.arc(120,235,14,0,7);g.fill()});
      addCritter({src:a.url,ratio:a.h/a.w,base:170,full:3,cool:4});addCritter({src:b.url,ratio:b.h/b.w,base:145,full:3,cool:6});
      for(let x=220,i=0;x<WW-80;x+=rnd(450,900),i++){const q=rnd(.8,1.6);i%3===1?addDeco({src:r.url,w:r.w*.6*q,h:r.h*.6*q,x}):addDeco({src:s.url,w:s.w*.7*q,h:s.h*.7*q,x})}
    }
    function trim(c){const g=c.getContext('2d'),d=g.getImageData(0,0,c.width,c.height).data;let x0=c.width,y0=c.height,x1=-1,y1=-1;
      for(let y=0;y<c.height;y++)for(let x=0;x<c.width;x++)if(d[(y*c.width+x)*4+3]>10){if(x<x0)x0=x;if(x>x1)x1=x;if(y<y0)y0=y;if(y>y1)y1=y}
      if(x1<0)return null;const p=4,w=x1-x0+1+p*2,h=y1-y0+1+p*2,o=document.createElement('canvas');o.width=w;o.height=h;o.getContext('2d').drawImage(c,x0-p,y0-p,w,h,0,0,w,h);return{url:o.toDataURL(),w,h}}

    /* ---------- babies: left half from one parent, right half from the other ---------- */
    function makeBaby(a,b){const w=200,h=Math.round(200*a.ratio),o=document.createElement('canvas');o.width=w;o.height=h;const g=o.getContext('2d');
      g.save();g.beginPath();g.rect(0,0,w/2,h);g.clip();g.drawImage(a.img,0,0,w,h);g.restore();
      g.save();g.beginPath();g.rect(w/2,0,w/2,h);g.clip();g.drawImage(b.img,0,0,w,h);g.restore();
      const k=addCritter({src:o.toDataURL(),ratio:a.ratio,base:(a.base+b.base)/2,x:(a.x+b.x)/2,y:(a.y+b.y)/2,age:0,full:2,cool:30,pop:1});
      for(let i=0;i<8;i++)fx.push({x:k.x,y:k.y,vx:rnd(-40,40),vy:rnd(-70,-20),life:1.6,heart:1});
      say('A baby was born!');save()}

    /* ---------- creatures decide what to do all by themselves ---------- */
    const MOODS=[['wander',40],['play',22],['rest',12],['zoom',13],['bubble',13]];
    function pickMood(c){let r=Math.random()*100;for(const[m,p]of MOODS){if((r-=p)<0)return m}return'wander'}
    function think(c,w,h,dt){
      c.moodT=(has(c,'moodT')?c.moodT:rnd(2,6))-dt;
      if(c.moodT<=0||!c.mood){c.mood=pickMood(c);c.moodT={wander:rnd(5,10),play:rnd(6,11),rest:rnd(8,14),zoom:rnd(1.5,2.5),bubble:rnd(2.5,4)}[c.mood];c.wt=0;c.buddy=null;
        if(c.mood==='play'){let best=1100;for(const o of critters){const d=Math.hypot(o.x-c.x,o.y-c.y);if(o!==c&&d<best){best=d;c.buddy=o}}if(!c.buddy)c.mood='wander';else if(Math.random()<.6&&!c.buddy.buddy){c.buddy.mood='play';c.buddy.buddy=c;c.buddy.moodT=c.moodT;c.buddy.flee=true;c.flee=false}}
        if(c.mood==='zoom'){c.tx=clamp(c.x+rnd(350,700)*(Math.random()<.5?-1:1),w/2,WW-w/2);c.ty=clamp(c.y+rnd(-200,200),h/2+10,sandY(c.tx)-h/2-10)}
        if(c.mood==='rest'){c.tx=clamp(c.x+rnd(-250,250),w/2,WW-w/2)}}
      if(c.mood==='play'&&c.buddy&&critters.indexOf(c.buddy)>=0){const b=c.buddy,d=Math.hypot(b.x-c.x,b.y-c.y);
        if(c.flee){if(d<w*2){c.tx=clamp(c.x+(c.x-b.x)*3,w/2,WW-w/2);c.ty=clamp(c.y+(c.y-b.y)*3+rnd(-60,60),h/2+10,sandY(c.x)-h/2-10)}return[{x:c.tx||c.x,y:c.ty||c.y},115]}
        if(d<(w+sizeOf(b)[0])*.45){if(c.spin<=0&&Math.random()<.5)c.spin=1;if(b.spin<=0)b.spin=1;b.flee=false;c.flee=true;c.tx=clamp(c.x+rnd(-300,300),w/2,WW-w/2);c.ty=clamp(c.y+rnd(-150,150),h/2+10,sandY(c.x)-h/2-10)}
        return[{x:b.x,y:b.y},120]}
      if(c.mood==='zoom')return[{x:c.tx,y:c.ty},260];
      if(c.mood==='rest'){const gy=sandY(c.tx)-h/2+4;if(Math.hypot(c.tx-c.x,gy-c.y)<14)c.sleep=true;return[{x:c.tx,y:gy},40]}
      if(c.mood==='bubble'){if(Math.random()<dt*7)bubbles.push({x:c.x+c.dir*w*.45,y:c.y-h*.1,r:rnd(3,9),vx:c.dir*40});return[{x:c.x+c.dir*4,y:c.y},10]}
      c.wt-=dt;if(c.wt<=0){c.tx=clamp(c.x+rnd(-700,700),w/2,WW-w/2);c.ty=clamp(c.y+rnd(-350,350),h/2+10,sandY(c.tx)-h/2-10);c.wt=rnd(4,9)}
      return[{x:c.tx,y:c.ty},c.age<1?65:50]}
    /* food drifts down from the surface on its own now and then */
    let driftT=12;
    function drift(dt){if((driftT-=dt)>0||!critters.length)return;driftT=rnd(18,30);const c=critters.slice().sort((a,b)=>a.full-b.full)[0];
      for(let i=0;i<6;i++)food.push({x:c.x+rnd(-160,160),y:Math.max(0,c.y-rnd(250,400)),rest:0,plk:1})}

    /* ---------- simulation ---------- */
    const PIPES=[];for(let x=300;x<WW;x+=1700)PIPES.push(x);
    function step(dt){
      for(const f of food){if(f.y<sandY(f.x)-4)f.y+=45*dt,f.x+=Math.sin(f.y/18)*.4;else f.rest+=dt}
      drift(dt);food=food.filter(f=>f.rest<25&&!f.eaten);
      for(const c of critters){
        c.t+=dt;c.pop=Math.min(1,c.pop+dt*1.3);c.spin=Math.max(0,c.spin-dt*1.2);c.chomp=Math.max(0,c.chomp-dt);
        c.ph+=dt*(c.sleep?.8:3+Math.hypot(c.vx,c.vy)/9);c.cool-=dt;c.show-=dt;c.full=Math.max(0,c.full-dt/45);if(c.full>.5&&c.age<1)c.age+=dt/50;
        const sz=sizeOf(c),w=sz[0],h=sz[1];let goal=null,sp=c.age<1?65:50;
        if(c.full<5&&food.length){let best=1e9;for(const f of food){const d=Math.hypot(f.x-c.x,f.y-c.y);if(d<best){best=d;goal=f}}
          if(goal&&best<w*.45+8){goal.eaten=true;c.full=Math.min(5,c.full+1);c.show=1.5;c.chomp=.3;goal=null}
          else if(goal&&best<1400){goal={x:goal.x,y:goal.y};sp=95}else goal=null}
        if(!goal&&ready(c)){let best=1e9,m=null;for(const o of critters)if(o!==c&&ready(o)){const d=Math.hypot(o.x-c.x,o.y-c.y);if(d<best){best=d;m=o}}
          if(m){if(best<(w+sizeOf(m)[0])*.4&&critters.length<60){c.cool=m.cool=35;c.full-=2;m.full-=2;makeBaby(c,m)}else goal={x:m.x,y:m.y},sp=80}}
        c.sleep=false;
        if(goal)c.mood=c.mood==='rest'?'wander':c.mood;
        else{const r=think(c,w,h,dt);goal=r[0];sp=r[1]}
        const dx=goal.x-c.x,dy=goal.y-c.y,d=Math.hypot(dx,dy)||1,s=d<20?sp*d/20:sp;
        c.vx+=(dx/d*s-c.vx)*Math.min(1,dt*1.8);c.vy+=(dy/d*s-c.vy)*Math.min(1,dt*1.8);
        c.x+=c.vx*dt;c.y+=c.vy*dt;if(Math.abs(c.vx)>6)c.dir=Math.sign(c.vx);
        c.x=clamp(c.x,w/2,WW-w/2);c.y=clamp(c.y,h/2+4,sandY(c.x)-h/2);
      }
      for(const p of fx){p.x+=p.vx*dt;p.y+=p.vy*dt;p.life-=dt}fx=fx.filter(p=>p.life>0);
      for(const px of PIPES)if(px>cx-80&&px<cx+VW()+80&&Math.random()<dt*4)bubbles.push({x:px+rnd(-6,6),y:sandY(px)-8,r:rnd(3,8)});
      for(const b of bubbles){b.y-=70*dt*(1+b.r/8);b.x+=Math.sin(b.y/14)*.5+(b.vx||0)*dt;if(b.vx)b.vx*=.97}bubbles=bubbles.filter(b=>b.y>-10&&b.y>cy-50);
      if(!pan&&!pinch){cx+=cvx*dt;cy+=cvy*dt;const f=Math.pow(.04,dt);cvx*=f;cvy*=f}clampCam();
      if((tipT-=dt)<0)tip.style.opacity=0;
    }
    function heart(x,y,s,col){ctx.fillStyle=col;ctx.beginPath();ctx.moveTo(x,y+s*.3);ctx.bezierCurveTo(x,y,x-s*.5,y,x-s*.5,y+s*.3);ctx.bezierCurveTo(x-s*.5,y+s*.6,x,y+s*.75,x,y+s);ctx.bezierCurveTo(x,y+s*.75,x+s*.5,y+s*.6,x+s*.5,y+s*.3);ctx.bezierCurveTo(x+s*.5,y,x,y,x,y+s*.3);ctx.fill()}
    let T=0,water=null,lastCount='';
    function draw(){
      const vw=VW(),vh=VH();
      ctx.setTransform(DPR*z,0,0,DPR*z,-cx*DPR*z,-cy*DPR*z);
      if(!water){water=ctx.createLinearGradient(0,0,0,WH);water.addColorStop(0,'#55d3e4');water.addColorStop(.3,'#1497b5');water.addColorStop(.7,'#0b6189');water.addColorStop(1,'#073b5c')}
      ctx.fillStyle=water;ctx.fillRect(cx-2,cy-2,vw+4,vh+4);
      if(cy<WH*.6){const rg=ctx.createLinearGradient(0,0,0,WH*.6);rg.addColorStop(0,'rgba(255,255,255,.11)');rg.addColorStop(1,'rgba(255,255,255,0)');ctx.fillStyle=rg;for(let x0=Math.floor(cx/320)*320-640;x0<cx+vw;x0+=320){const x=x0+Math.sin(T/3+x0)*40;ctx.beginPath();ctx.moveTo(x,0);ctx.lineTo(x+80,0);ctx.lineTo(x+330,WH*.6);ctx.lineTo(x+150,WH*.6);ctx.fill()}}
      ctx.fillStyle='rgba(255,255,255,.094)';for(let i=Math.floor(cx/90)*90;i<cx+vw;i+=90)for(let j=Math.floor(cy/110)*110;j<cy+vh;j+=110){const s=Math.sin(i*12.9+j*78.2)*43758%1;ctx.fillRect(i+Math.abs(s)*80,j+((T*8+Math.abs(s)*110)%110),2.5,2.5)}
      ctx.fillStyle='#e7c98f';ctx.beginPath();ctx.moveTo(cx-10,WH);for(let x=Math.floor(cx/10)*10-10;x<=cx+vw+10;x+=10)ctx.lineTo(x,sandY(x));ctx.lineTo(cx+vw+10,WH);ctx.fill();
      ctx.fillStyle='#cfae6f';for(let i=Math.floor(cx/37)*37;i<cx+vw;i+=37)ctx.fillRect(i+(i*7)%13,sandY(i)+12+(i%3)*9,5,4);
      ctx.fillStyle='#55707c';for(const px of PIPES)ctx.fillRect(px-10,sandY(px)-12,20,16);
      const vis=(x,y,r)=>x>cx-r&&x<cx+vw+r&&y>cy-r&&y<cy+vh+r;
      for(const d of decos)if(d.img.complete&&d.img.naturalWidth&&vis(d.x,d.y-d.h/2,d.w+d.h)){if(drag&&drag.d===d)ctx.drawImage(d.img,d.x-d.w/2,d.y-d.h,d.w,d.h);else sway(d)}
      for(const f of food){ctx.fillStyle=f.plk?'#9be564':'#b5651d';ctx.beginPath();ctx.arc(f.x,f.y,4.5,0,7);ctx.fill()}
      for(const c of critters){const sz=sizeOf(c),w=sz[0],h=sz[1];if(!c.img.complete||!c.img.naturalWidth||!vis(c.x,c.y,w+h))continue;
        const sp=1-c.spin,hop=c.spin>0?Math.sin(sp*Math.PI)*h*.5:0,pop=ease(c.pop),br=Math.sin(c.ph*.5)*.04,ch=c.chomp>0?Math.sin(c.chomp/.3*Math.PI)*.18:0;
        ctx.save();ctx.translate(c.x,c.y+Math.sin(c.t*2.5)*3-hop);ctx.rotate(Math.max(-.35,Math.min(.35,c.vy/110))*c.dir+(c.spin>0?sp*Math.PI*2:0));
        ctx.scale(c.dir*pop*(1+br+ch),pop*(1-br-ch*.6));
        if(mode==='remove'){ctx.shadowColor='#ff4b4b';ctx.shadowBlur=14}wavy(c.img,w,h,c.ph,h*.07+Math.min(12,Math.hypot(c.vx,c.vy)/12));ctx.restore();
        if(c.pop<1&&Math.random()<.5)fx.push({x:c.x+rnd(-w/2,w/2),y:c.y+rnd(-h/2,h/2),vx:rnd(-50,50),vy:rnd(-50,50),life:.7,star:1});
        if(c.sleep){ctx.fillStyle='rgba(255,255,255,.8)';ctx.font='700 22px '+FONT;ctx.textAlign='center';for(let i=0;i<3;i++){const p=(T*.5+i/3)%1;ctx.globalAlpha=1-p;ctx.fillText('z',c.x+c.dir*w*.3+p*30,c.y-h/2-p*60);}ctx.globalAlpha=1}
        else if(ready(c))heart(c.x,c.y-h/2-22,18,'#ff4f81');
        if(c.show>0){const n=Math.round(c.full);ctx.font='600 16px '+FONT;ctx.textAlign='center';ctx.fillStyle='rgba(255,255,255,.93)';ctx.fillRect(c.x-48,c.y-h/2-48,96,24);ctx.fillStyle='#0b3448';ctx.fillText((c.age<1?'Baby · ':'')+'full '+n+'/5',c.x,c.y-h/2-30)}}
      ctx.strokeStyle='rgba(255,255,255,.67)';ctx.lineWidth=1.8;for(const b of bubbles){ctx.beginPath();ctx.arc(b.x,b.y,b.r,0,7);ctx.stroke()}
      for(const p of fx){ctx.globalAlpha=Math.min(1,p.life);if(p.heart)heart(p.x,p.y,14,'#ff4f81');else if(p.star){ctx.fillStyle='#fff6a8';ctx.beginPath();for(let i=0;i<8;i++){const r=i%2?2:7,a=i*Math.PI/4;ctx.lineTo(p.x+Math.cos(a)*r,p.y+Math.sin(a)*r)}ctx.fill()}else{ctx.strokeStyle='#fff';ctx.beginPath();ctx.arc(p.x,p.y,5,0,7);ctx.stroke()}ctx.globalAlpha=1}
      ctx.setTransform(DPR,0,0,DPR,0,0);drawMini();
      if(!critters.length){ctx.fillStyle='rgba(255,255,255,.8)';ctx.font='600 20px '+FONT;ctx.textAlign='center';ctx.fillText('Your tank is empty. Draw a creature!',W/2,H/2)}
      const babies=critters.filter(c=>c.age<1).length,txt=critters.length+' creatures'+(babies?' · '+babies+' babies':'');if(txt!==lastCount){lastCount=txt;$('count').textContent=txt}
    }

    /* ---------- map of the whole tank ---------- */
    function drawMini(){const x=MM.x,y=MM.y,w=MM.w,h=MM.h,sx=w/WW,sy=h/WH;ctx.fillStyle='rgba(0,0,0,.4)';rrect(ctx,x,y,w,h,9);ctx.fill();
      ctx.fillStyle='rgba(231,201,143,.6)';ctx.fillRect(x+3,y+h-4,w-6,3);
      ctx.fillStyle='#7ddc9f';for(const d of decos)ctx.fillRect(x+d.x*sx-1,y+(d.y-d.h)*sy,2,Math.max(2,d.h*sy));
      for(const c of critters){ctx.fillStyle=ready(c)?'#ff4f81':'#ffb347';ctx.beginPath();ctx.arc(x+c.x*sx,y+c.y*sy,c.age<1?2:3,0,7);ctx.fill()}
      ctx.strokeStyle='#fff';ctx.lineWidth=2;rrect(ctx,x+cx*sx,y+cy*sy,Math.max(6,VW()*sx),Math.max(6,VH()*sy),4);ctx.stroke()}
    function miniJump(p){cx=(p.x-MM.x)/MM.w*WW-VW()/2;cy=(p.y-MM.y)/MM.h*WH-VH()/2;cvx=cvy=0;clampCam()}

    /* ---------- tank input: tap, drag, swipe to explore, pinch or buttons to zoom ---------- */
    function spos(e){const r=tank.getBoundingClientRect();return{x:e.clientX-r.left,y:e.clientY-r.top}}
    const toWorld=p=>({x:p.x/z+cx,y:p.y/z+cy});
    function zoomAt(nz,p){const w=toWorld(p);z=clamp(nz,zMin(),zMax());cx=w.x-p.x/z;cy=w.y-p.y/z;clampCam()}
    function hitCritter(p){for(let i=critters.length-1;i>=0;i--){const c=critters[i],sz=sizeOf(c);if(Math.abs(p.x-c.x)<sz[0]/2&&Math.abs(p.y-c.y)<sz[1]/2)return i}return-1}
    function hitDeco(p){for(let i=decos.length-1;i>=0;i--){const d=decos[i];if(Math.abs(p.x-d.x)<d.w/2&&p.y<d.y&&p.y>d.y-d.h)return i}return-1}
    const ptrs=new Map();
    const two=()=>{const v=[];ptrs.forEach(p=>v.push(p));return v};
    function startPinch(){const v=two(),a=v[0],b=v[1];pinch={d:Math.hypot(a.x-b.x,a.y-b.y)||1,z0:z,m:{x:(a.x+b.x)/2,y:(a.y+b.y)/2}};pinch.w=toWorld(pinch.m);pan=null;drag=null;mini=false}
    const ptrUp=e=>{if(!ptrs.has(e.pointerId))return;ptrs.delete(e.pointerId);if(pinch){if(ptrs.size<2)pinch=null;return}mini=false;if(pan){if(performance.now()-pan.lt<80){cvx=pan.vx;cvy=pan.vy}pan=null}if(drag){drag=null;save()}};
    bindPtr(tank,{
      down(e){const sp=spos(e);ptrs.set(e.pointerId,sp);
        if(ptrs.size===2){startPinch();return}if(ptrs.size>2)return;
        if(sp.x>MM.x&&sp.x<MM.x+MM.w&&sp.y>MM.y&&sp.y<MM.y+MM.h+6){mini=true;miniJump(sp);return}
        const p=toWorld(sp);
        if(mode==='feed'){for(let i=0;i<3;i++)food.push({x:p.x+rnd(-14,14),y:Math.min(p.y,sandY(p.x)-8)+rnd(-6,6),rest:0});return}
        const ci=hitCritter(p),di=ci<0?hitDeco(p):-1;
        if(mode==='remove'){if(ci>=0)del('c',ci);else if(di>=0)del('d',di);return}
        if(ci>=0){const c=critters[ci];c.show=2.5;if(c.spin<=0)c.spin=1;for(let i=0;i<5;i++)fx.push({x:c.x,y:c.y,vx:rnd(-30,30),vy:rnd(-60,-30),life:1.2});const was=c.sleep;if(was){c.mood='wander';c.moodT=4}say(was?'You woke it up!':c.full<2?'This one is hungry!':ready(c)?'Ready to find a friend':{play:'It\'s playing tag!',zoom:'Zoom zoom!',bubble:'Blowing bubbles!'}[c.mood]||'Hello!');return}
        if(di>=0){drag={d:decos[di],ox:p.x-decos[di].x,oy:p.y-decos[di].y};decos.push(decos.splice(di,1)[0]);return}
        pan={sx:sp.x,sy:sp.y,cx,cy,lx:sp.x,ly:sp.y,lt:performance.now(),vx:0,vy:0};cvx=cvy=0},
      move(e){if(!ptrs.has(e.pointerId))return;const sp=spos(e);ptrs.set(e.pointerId,sp);
        if(pinch&&ptrs.size>=2){const v=two(),a=v[0],b=v[1],d=Math.hypot(a.x-b.x,a.y-b.y),m={x:(a.x+b.x)/2,y:(a.y+b.y)/2};z=clamp(pinch.z0*d/pinch.d,zMin(),zMax());cx=pinch.w.x-m.x/z;cy=pinch.w.y-m.y/z;clampCam();return}
        if(mini){miniJump(sp);return}
        if(pan){const now=performance.now(),dt=Math.max(1,now-pan.lt);pan.vx=-(sp.x-pan.lx)/z/dt*1000;pan.vy=-(sp.y-pan.ly)/z/dt*1000;pan.lx=sp.x;pan.ly=sp.y;pan.lt=now;cx=pan.cx-(sp.x-pan.sx)/z;cy=pan.cy-(sp.y-pan.sy)/z;clampCam();return}
        if(drag){const p=toWorld(sp);drag.d.x=clamp(p.x-drag.ox,0,WW);drag.d.y=clamp(p.y-drag.oy,drag.d.h*.3,WH)}},
      up:ptrUp});
    on(tank,'wheel',e=>{e.preventDefault();if(e.ctrlKey)zoomAt(z*Math.exp(-e.deltaY/200),spos(e));else{cx+=(e.shiftKey?e.deltaY:e.deltaX)/z;cy+=(e.shiftKey?0:e.deltaY)/z;clampCam()}cvx=cvy=0},{passive:false});
    on(window,'keydown',e=>{if(!showing()||$('modal').classList.contains('open'))return;const k=e.key,v=900/z;
      if(k.indexOf('Arrow')===0)e.preventDefault();
      if(k==='ArrowRight')cvx=v;if(k==='ArrowLeft')cvx=-v;if(k==='ArrowDown')cvy=v;if(k==='ArrowUp')cvy=-v;if(k==='+'||k==='=')zoomAt(z*1.25,{x:W/2,y:H/2});if(k==='-')zoomAt(z/1.25,{x:W/2,y:H/2})});
    $('bIn').onclick=()=>zoomAt(z*1.35,{x:W/2,y:H/2});$('bOut').onclick=()=>zoomAt(z/1.35,{x:W/2,y:H/2});

    /* ---------- deleting, with undo ---------- */
    let trash=[];
    function poof(x,y,n){n=n||14;for(let i=0;i<n;i++){const a=Math.random()*7,v=rnd(60,180);fx.push({x,y,vx:Math.cos(a)*v,vy:Math.sin(a)*v,life:.8,star:1})}}
    function del(kind,i){const list=kind==='c'?critters:decos,it=list.splice(i,1)[0];poof(it.x,kind==='c'?it.y:it.y-it.h/2);trash.push([[kind,it]]);
      $('bUndo').hidden=false;say(kind==='c'?'Poof! Creature deleted':'Poof! Decoration deleted');save()}
    $('bUndo').onclick=()=>{const g=trash.pop();if(!g)return;for(const pair of g){const k=pair[0],it=pair[1];(k==='c'?critters:decos).push(it);poof(it.x,k==='c'?it.y:it.y-it.h/2,8)}
      if(g.length>1){const c=g.find(x=>x[0]==='c');if(c){cx=c[1].x-VW()/2;cy=c[1].y-VH()/2;clampCam()}}
      $('bUndo').hidden=!trash.length;say('It\'s back!');save()};
    let allT=null;
    $('bAll').onclick=()=>{if(!allT){$('bAll').textContent='Tap again to delete ALL';allT=setTimeout(()=>{allT=null;$('bAll').textContent='Delete everything'},3000);return}
      clearTimeout(allT);allT=null;$('bAll').textContent='Delete everything';
      const g=critters.map(c=>['c',c]).concat(decos.map(d=>['d',d]));if(!g.length)return;
      for(const c of critters)if(Math.abs(c.x-cx-VW()/2)<VW())poof(c.x,c.y,6);
      critters=[];decos=[];food=[];trash.push(g);$('bUndo').hidden=false;say('Everything is gone. Tap Undo delete to bring it back.');save()};
    function setMode(m){mode=mode===m?'play':m;$('bFeed').classList.toggle('on',mode==='feed');$('bRemove').classList.toggle('on',mode==='remove');$('bAll').hidden=mode!=='remove';
      say(mode==='feed'?'Tap the water to drop food':mode==='remove'?'Tap a drawing to delete it':'Tap a creature to say hi')}
    // Full screen shows just the tank (not the whole app). iPhone Safari has no
    // element full screen, so it says so instead.
    $('bFull').onclick=()=>{try{const fe=document.fullscreenElement||document.webkitFullscreenElement;
      const r=fe?(document.exitFullscreen||document.webkitExitFullscreen).call(document):(root.requestFullscreen||root.webkitRequestFullscreen).call(root);
      if(r&&r.catch)r.catch(()=>say('Full screen isn\'t allowed here'))}catch(e){say('Full screen isn\'t allowed here')}};
    $('bFeed').onclick=()=>setMode('feed');$('bRemove').onclick=()=>setMode('remove');

    /* ---------- drawing pad ---------- */
    const pad=$('pad'),pg=pad.getContext('2d'),COLS=['#222222','#ff4b4b','#ff9f1c','#ffd23f','#2fa36b','#1fb5d6','#3a5bff','#9b5de5','#ff70a6','#8d5a3b','#ffffff'];
    let strokes=[],cur=null,col='#ff9f1c',bs=10,erasing=false,kind='critter';
    $('colors').innerHTML=COLS.map(c=>`<button type="button" class="aq-sw${c===col?' on':''}" data-c="${c}" style="background:${c}" aria-label="colour ${c}"></button>`).join('');
    $('colors').onclick=e=>{const b=e.target.closest('.aq-sw');if(!b)return;col=b.dataset.c;erasing=false;$('erase').classList.remove('on');root.querySelectorAll('.aq-sw').forEach(x=>x.classList.toggle('on',x===b))};
    root.querySelectorAll('[data-s]').forEach(b=>b.onclick=()=>{bs=+b.dataset.s;root.querySelectorAll('[data-s]').forEach(x=>x.classList.toggle('on',x===b))});
    $('erase').onclick=()=>{erasing=!erasing;$('erase').classList.toggle('on',erasing)};
    function redraw(){pg.clearRect(0,0,320,320);pg.lineCap=pg.lineJoin='round';for(const s of strokes){pg.globalCompositeOperation=s.e?'destination-out':'source-over';pg.strokeStyle=pg.fillStyle=s.c;pg.lineWidth=s.s;pg.beginPath();pg.moveTo(s.p[0][0],s.p[0][1]);if(s.p.length===1){pg.arc(s.p[0][0],s.p[0][1],s.s/2,0,7);pg.fill()}else{for(const q of s.p)pg.lineTo(q[0],q[1]);pg.stroke()}}pg.globalCompositeOperation='source-over'}
    function ppos(e){const r=pad.getBoundingClientRect();return[(e.clientX-r.left)*320/r.width,(e.clientY-r.top)*320/r.height]}
    let aliveT=null,baseTitle='';
    function disarm(){clearTimeout(aliveT);aliveT=null;pad.classList.remove('aq-wig');if(baseTitle)$('padTitle').textContent=baseTitle}
    function arm(){disarm();if(!strokes.length)return;let n=3;const tick=()=>{if(dead)return;if(n>0){$('padTitle').textContent='Coming alive in '+n+'…';n--;aliveT=setTimeout(tick,1000)}else{$('padTitle').textContent='It\'s waking up!';pad.classList.add('aq-wig');aliveT=setTimeout(()=>{disarm();$('put').onclick()},900)}};aliveT=setTimeout(tick,1200)}
    const padEnd=()=>{if(!cur)return;cur=null;arm()};
    bindPtr(pad,{
      down(e){disarm();cur={c:col,s:bs*(erasing?1.6:1),e:erasing,p:[ppos(e)]};strokes.push(cur);redraw()},
      move(e){if(!cur)return;cur.p.push(ppos(e));redraw()},
      up:padEnd});
    $('undo').onclick=()=>{strokes.pop();redraw();arm()};$('clear').onclick=()=>{strokes=[];redraw();disarm()};
    function openPad(k){kind=k;strokes=[];redraw();baseTitle=k==='critter'?'Draw a creature (facing right)':'Draw a decoration';disarm();$('padTitle').textContent=baseTitle;$('modal').classList.add('open')}
    $('bDraw').onclick=()=>openPad('critter');$('bDeco').onclick=()=>openPad('deco');
    $('cancel').onclick=()=>{disarm();$('modal').classList.remove('open')};
    $('put').onclick=()=>{disarm();const t=trim(pad);if(!t){$('padTitle').textContent='Draw something first!';return}
      const sc=.85;
      if(kind==='critter'){const c=addCritter({src:t.url,ratio:t.h/t.w,base:clamp(t.w*.7,80,260),x:cx+VW()/2,y:cy+VH()*.4,full:3,cool:6,pop:1});c.show=2;say('It\'s alive! Welcome to the tank!')}
      else{addDeco({src:t.url,w:t.w*sc,h:t.h*sc,x:cx+VW()*rnd(.2,.8)});say('Drag it to move it')}
      $('modal').classList.remove('open');save()};

    /* ---------- loop ---------- */
    let last=performance.now(),saveT=0,wasShowing=true;
    function loop(now){
      if(dead)return;
      if(!attached()){teardown();return}
      const dt=Math.min(.05,(now-last)/1000);last=now;
      if(!showing()){if(wasShowing){wasShowing=false;save()}raf=requestAnimationFrame(loop);return}
      if(!wasShowing){wasShowing=true;size()}
      T+=dt;step(dt);draw();if((saveT+=dt)>4){saveT=0;save()}raf=requestAnimationFrame(loop)}

    if(!load())seed();
    raf=requestAnimationFrame(loop);
  },
};
