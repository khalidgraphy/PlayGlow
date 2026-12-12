// Activity 27: Twinkle Music Box (Edutainment). English only. Made by Meeran.
// Port of Meeran's shared "Twinkle Music Box" artifact, kept as it is, with
// these changes for PlayGlow:
// - Everything lives inside .mb-root (scoped CSS, mb- ids). The night sky
//   fills the game box instead of the whole browser window.
// - Old browser care (build targets chrome61 / safari12): no CSS color-mix()
//   (shades are worked out in JS and passed as CSS variables), no 8-digit hex
//   colours, no inset / aspect-ratio, and a touch + mouse fallback where
//   Pointer Events are missing.
// - One shared AudioContext for the whole app session (iOS allows only a few).
// - Saves: playglow:musicbox (my songs, last song, sound). Per device.
// - Lifecycle: keyboard, timers and sounds stop when the game screen is left
//   or another activity takes the stage.

let abortPrev = null;
let AC = null; // shared AudioContext
const KEY = 'playglow:musicbox';

// Songs: each line is [words, notes]. A note is a letter, optional # or b, ' for the higher octave, then beats (default 1).
const SONGS=[
 {t:'Twinkle Twinkle',l:[
  ['Twin- kle twin- kle lit- tle star,','C C G G A A G2'],
  ['How I won- der what you are!','F F E E D D C2'],
  ['Up a- bove the world so high,','G G F F E E D2'],
  ['Like a dia- mond in the sky.','G G F F E E D2'],
  ['Twin- kle twin- kle lit- tle star,','C C G G A A G2'],
  ['How I won- der what you are!','F F E E D D C2']]},
 {t:'ABC Song',l:[
  ['A B C D E F G,','C C G G A A G2'],
  ['H I J K L M N O P,','F F E E D.5 D.5 D.5 D.5 C2'],
  ['Q R S, T U V,','G G F2 E E D2'],
  ['W, X, Y and Z.','G2 F2 E E D2'],
  ['Now I know my A B Cs,','C C G G A A G2'],
  ["Next time won't you sing with me?",'F F E E D D C2']]},
 {t:'Little Ducks',l:[
  ['Lit- tle duck- ies swim a- way,','C E G G A A G2'],
  ['Quack! Quack! Quack! They love to play.',"C' A G E D E C2"],
  ['Splash- y, splash- y in the sun,','F F A A G F E2'],
  ['home to Mum- my, one by one!','D D E F E D C2']]},
 {t:'Mary Had a Little Lamb',l:[
  ['Ma- ry had a lit- tle lamb,','E D C D E E E2'],
  ['lit- tle lamb, lit- tle lamb,','D D D2 E G G2'],
  ['Ma- ry had a lit- tle lamb, its','E D C D E E E E'],
  ['fleece was white as snow.','D D E D C4']]},
 {t:'Row Your Boat',l:[
  ['Row, row, row your boat','C1.5 C1.5 C D.5 E1.5'],
  ['gent- ly down the stream.','E D.5 E F.5 G3'],
  ['Mer- ri- ly, mer- ri- ly, mer- ri- ly, mer- ri- ly,',"C'.5 C'.5 C'.5 G.5 G.5 G.5 E.5 E.5 E.5 C.5 C.5 C.5"],
  ['life is but a dream.','G F.5 E D.5 C3']]},
 {t:'Old MacDonald',l:[
  ['Old Mac- Don- ald had a farm,',"G G G D' E' E' D'2"],
  ['E- I- E- I- O!','B B A A G3'],
  ['And on that farm he had a cow,',"D G G G D' E' E' D'2"],
  ['E- I- E- I- O!','B B A A G3'],
  ['With a moo moo here and a moo moo there,','D.5 D.5 G G G2 D.5 D.5 G G G2'],
  ['here a moo, there a moo, ev- ery- where a moo moo,','G.5 G.5 G G.5 G.5 G G.5 G.5 G.5 G.5 G G'],
  ['Old Mac- Don- ald had a farm,',"G G G D' E' E' D'2"],
  ['E- I- E- I- O!','B B A A G3']]},
 {t:'Hot Cross Buns',l:[
  ['Hot cross buns!','E D C2'],
  ['Hot cross buns!','E D C2'],
  ['One a pen- ny, two a pen- ny,','C.5 C.5 C.5 C.5 D.5 D.5 D.5 D.5'],
  ['hot cross buns!','E D C2']]},
 {t:'London Bridge',l:[
  ['Lon- don Bridge is fall- ing down,','G1.5 A.5 G F E F G2'],
  ['fall- ing down, fall- ing down.','D E F2 E F G2'],
  ['Lon- don Bridge is fall- ing down,','G1.5 A.5 G F E F G2'],
  ['my fair la- dy!','D2 G2 E C3']]},
 {t:'Are You Sleeping',l:[
  ['Are you sleep- ing, are you sleep- ing,','F G A F F G A F'],
  ['Bro- ther John, Bro- ther John?',"A Bb C'2 A Bb C'2"],
  ['Morn- ing bells are ring- ing, morn- ing bells are ring- ing,',"C'.5 D'.5 C'.5 Bb.5 A F C'.5 D'.5 C'.5 Bb.5 A F"],
  ['Ding, dang, dong! Ding, dang, dong!','F C F2 F C F2']]},
 {t:'This Old Man',l:[
  ['This old man, he played one,','G E G2 G E G2'],
  ['he played knick- knack on my thumb;','A G F E D E F2'],
  ['with a knick- knack pad- dy- whack,','E.5 F.5 G C C.5 C.5 C'],
  ['give a dog a bone,','C.5 D.5 E.5 F.5 G2'],
  ['this old man came roll- ing home.','G D D F E D C2']]},
 {t:'Happy Birthday',l:[
  ['Hap- py birth- day to you,','C.75 C.25 D C F E2'],
  ['Hap- py birth- day to you,','C.75 C.25 D C G F2'],
  ['Hap- py birth- day dear bud- dy,',"C.75 C.25 C' A F E D2"],
  ['Hap- py birth- day to you!','Bb.75 Bb.25 A F G F2']]},
 {t:'Jingle Bells',l:[
  ['Jin- gle bells, jin- gle bells,','E E E2 E E E2'],
  ['jin- gle all the way!','E G C1.5 D.5 E4'],
  ['Oh what fun it is to ride in a','F F F1.5 F.5 F E E E.5 E.5'],
  ['one- horse o- pen sleigh, hey!','E D D E D2 G2'],
  ['Jin- gle bells, jin- gle bells,','E E E2 E E E2'],
  ['jin- gle all the way!','E G C1.5 D.5 E4'],
  ['Oh what fun it is to ride in a','F F F1.5 F.5 F E E E.5 E.5'],
  ['one- horse o- pen sleigh!','G G F D C4']]},
 {t:'Ode to Joy',l:[
  ['E E F G G F E D','E E F G G F E D'],
  ['C C D E E D D','C C D E E1.5 D.5 D2'],
  ['E E F G G F E D','E E F G G F E D'],
  ['C C D E D C C','C C D E D1.5 C.5 C2']]},
 {t:'Baa Baa Black Sheep',l:[
  ['Baa, baa, black sheep, have you an- y wool?','C C G G A.5 A.5 A.5 A.5 G2'],
  ['Yes sir, yes sir, three bags full!','F F E E D D C2'],
  ['One for the mas- ter, and one for the dame,','G G.5 G.5 F F E.5 E.5 E.5 E.5 D2'],
  ['and one for the lit- tle boy who lives down the lane.','G.5 G.5 G.5 G.5 F.5 F.5 F E.5 E.5 E.5 E.5 D2'],
  ['Baa, baa, black sheep, have you an- y wool?','C C G G A.5 A.5 A.5 A.5 G2'],
  ['Yes sir, yes sir, three bags full!','F F E E D D C2']]},
 {t:'Rain Rain Go Away',l:[
  ['Rain, rain, go a- way,','G2 E2 G G E2'],
  ['come a- gain an- oth- er day.','G G E A G G E2'],
  ['Lit- tle chil- dren want to play,','G G E A G G E2'],
  ['rain, rain, go a- way!','G2 E2 G G E2']]},
 {t:'Lightly Row',l:[
  ['Light- ly row, light- ly row,','G E E2 F D D2'],
  ["o'er the glass- y waves we go.",'C D E F G G G2'],
  ['Smooth- ly glide, smooth- ly glide','G E E2 F D D2'],
  ['on the si- lent tide.','C E G G C4']]},
 {t:'Au Clair de la Lune',l:[
  ['Au clair de la lu- ne,','C C C D E2 D2'],
  ['mon a- mi Pier- rot,','C E D D C4'],
  ['Prê- te- moi ta plu- me','C C C D E2 D2'],
  ['pour é- crire un mot.','C E D D C4'],
  ['Ma chan- delle est mor- te,','D D D D A2 A2'],
  ["je n'ai plus de feu.",'D C B A G4'],
  ['Au clair de la lu- ne,','C C C D E2 D2'],
  ['mon a- mi Pier- rot.','C E D D C4']]},
 {t:'We Wish You a Merry Christmas',l:[
  ['We wish you a mer- ry Christ- mas,','C F F.5 G.5 F.5 E.5 D D'],
  ['we wish you a mer- ry Christ- mas,','D G G.5 A.5 G.5 F.5 E C'],
  ['we wish you a mer- ry Christ- mas,','C A A.5 Bb.5 A.5 G.5 F D'],
  ['and a hap- py new year!','C.5 C.5 D G E F2']]},
 {t:'Lullaby',l:[
  ['E E G E E G','E.5 E.5 G3 E.5 E.5 G3'],
  ['E G C B A A G',"E.5 G.5 C'2 B1.5 A.5 A2 G2"],
  ['D E F D D E F','D.5 E.5 F2 D D.5 E.5 F3'],
  ['D F B A G B C',"D.5 F.5 B.5 A.5 G2 B2 C'3"]]},
 {t:'Für Elise',l:[
  ['E D♯ E D♯ E B D C A',"E'.5 D#'.5 E'.5 D#'.5 E'.5 B.5 D'.5 C'.5 A1.5"],
  ['C E A B','C.5 E.5 A.5 B1.5'],
  ['E G♯ B C',"E.5 G#.5 B.5 C'1.5"],
  ['E D♯ E D♯ E B D C A',"E'.5 D#'.5 E'.5 D#'.5 E'.5 B.5 D'.5 C'.5 A1.5"],
  ['C E A B','C.5 E.5 A.5 B1.5'],
  ['E C B A',"E.5 C'.5 B.5 A2"]]}
];
const PC={C:0,D:2,E:4,F:5,G:7,A:9,B:11};
function parseNote(s){const r=/^([A-G])([#b]?)('?)([\d.]*)$/.exec(s);if(!r)throw new Error('bad note '+s);return{m:60+PC[r[1]]+(r[2]==='#'?1:r[2]==='b'?-1:0)+(r[3]?12:0),b:r[4]?parseFloat(r[4]):1}}

// colour helpers (stand in for CSS color-mix on old browsers)
function hx(c){c=c.replace('#','');return[parseInt(c.slice(0,2),16),parseInt(c.slice(2,4),16),parseInt(c.slice(4,6),16)]}
function mix(a,b,p){const A=hx(a),B=hx(b);return 'rgb('+A.map((v,i)=>Math.round(v*p+B[i]*(1-p))).join(',')+')'}
function alpha(a,p){return 'rgba('+hx(a).join(',')+','+p+')'}
function shades(c){return `--c:${c};--cw35:${mix(c,'#ffffff',.35)};--cw60:${mix(c,'#ffffff',.6)};--cw70:${mix(c,'#ffffff',.7)};--cd50:${mix(c,'#000000',.5)};--cd55:${mix(c,'#000000',.55)};--cd70:${mix(c,'#000000',.7)};--cd75:${mix(c,'#000000',.75)};--cb70:${mix(c,'#1b1540',.7)};--ca60:${alpha(c,.6)}`}

export const musicBox = {
  id: 27,
  name: 'Twinkle Music Box',
  emoji: '🎹',
  desc: 'Play songs on a starry piano and xylophone. Made by Meeran',
  ageHint: 'Age 3+',
  custom: true,
  guide: 'Pick a song, then press the key with the star. The words light up as you play. Tap Play it for me to hear the song first. Switch between Piano, Xylophone or Both. Free play lets you play anything. Tap + Make a song to make your own: tap the keys to add notes, give it a name, and save it.',

  start(stage) {
    if (abortPrev) abortPrev();
    let dead = false;
    const offs = [], timers = new Set();
    function on(t, n, f, o) { t.addEventListener(n, f, o); offs.push(() => t.removeEventListener(n, f, o)); }
    const later = (f, ms) => { const id = setTimeout(() => { timers.delete(id); if (!dead) f(); }, ms); timers.add(id); return id; };
    const cancel = id => { if (id) { clearTimeout(id); timers.delete(id); } };

    stage.innerHTML = '';
    const root = document.createElement('div');
    root.className = 'mb-root';
    root.innerHTML = `
<div class="mb-sky" id="mb-sky"></div>
<div class="mb-wrap">
<div class="mb-moon"></div>
<h2 class="mb-h">Twinkle Music Box</h2>
<div class="mb-songs" id="mb-songs" role="group" aria-label="Choose a song"></div>
<div class="mb-lyrics" id="mb-lyrics" aria-live="polite"></div>
<div class="mb-maker" id="mb-maker" hidden>
  <input id="mb-mkName" maxlength="30" placeholder="Name your song" aria-label="Song name">
  <p class="mb-help">Tap the keys below to add notes. Longer bubbles are longer notes.</p>
  <div class="mb-notes" id="mb-mkNotes"></div>
  <textarea id="mb-mkWords" placeholder="Words (you can skip this). One word or syllable per note. Start a new line for each line of the song." aria-label="Song words"></textarea>
  <div class="mb-btns mb-btns0">
    <button type="button" class="mb-main" id="mb-mkSave">★ Save song</button>
    <button type="button" id="mb-mkPlay">▶ Hear it</button>
    <button type="button" id="mb-mkUndo">↶ Undo</button>
    <button type="button" id="mb-mkClear">Clear</button>
    <button type="button" id="mb-mkTime" aria-pressed="false">Use my timing</button>
    <button type="button" id="mb-mkCancel">Cancel</button>
  </div>
</div>
<div class="mb-btns" id="mb-mainBtns">
  <button type="button" class="mb-main" id="mb-demo">▶ Play it for me</button>
  <button type="button" id="mb-restart">Start again</button>
  <button type="button" id="mb-free" aria-pressed="false">Free play</button>
  <button type="button" id="mb-edit" hidden>Edit song</button>
  <button type="button" id="mb-del" class="mb-delb" hidden>Delete</button>
  <div class="mb-seg" id="mb-sound" role="group" aria-label="Sound">
    <button type="button" data-s="piano">Piano</button><button type="button" data-s="both">Both</button><button type="button" data-s="xylo">Xylophone</button>
  </div>
</div>
<div class="mb-board" id="mb-board"><div class="mb-keys" id="mb-keys"></div></div>
<p class="mb-hint">Pick a song, then press the key with the star. <span class="mb-desk">On a computer, keys <kbd>A</kbd> to <kbd>;</kbd> play C to E, and <kbd>W E T Y U O P</kbd> play the dark keys.</span></p>
</div>`;
    stage.appendChild(root);
    const $ = id => root.querySelector('#mb-' + id);

    function attached(){return root.isConnected!==undefined?root.isConnected:document.body.contains(root)}
    function showing(){const gs=document.getElementById('game-screen');return attached()&&!(gs&&gs.classList.contains('hidden'))}

    // saved state
    let st={mine:[],song:0,sound:'both'};
    try{const v=JSON.parse(localStorage.getItem(KEY)||'null');if(v&&typeof v==='object'){if(Array.isArray(v.mine))st.mine=v.mine.filter(s=>s&&Array.isArray(s.n));if(typeof v.song==='number')st.song=v.song;if(typeof v.sound==='string')st.sound=v.sound}}catch(e){}
    const persist=()=>{try{localStorage.setItem(KEY,JSON.stringify(st))}catch(e){}};

    const sky=$('sky');
    sky.innerHTML=Array.from({length:70},()=>`<i style="left:${Math.random()*100}%;top:${Math.random()*100}%;animation-delay:${(Math.random()*3).toFixed(2)}s;opacity:${(.3+Math.random()*.7).toFixed(2)}${Math.random()<.15?';width:5px;height:5px;box-shadow:0 0 6px #fff':''}"></i>`).join('');

    // keys C4..E5
    const WC=['#ff6b81','#ffa94d','#ffd43b','#69db7c','#4dabf7','#9775fa','#f783ac'];
    const WN=['C','D','E','F','G','A','B'],WM=[0,2,4,5,7,9,11];
    const WHITE=Array.from({length:10},(_,i)=>({m:60+WM[i%7]+(i>=7?12:0),n:WN[i%7],c:WC[i%7],i}));
    const BC={1:'#ff8f6b',3:'#ffbf47',6:'#3bc9db',8:'#748ffc',10:'#e599f7'};
    const BLACK=[[61,0],[63,1],[66,3],[68,4],[70,5],[73,7],[75,8]].map(([m,a])=>({m,a,c:BC[m%12]}));
    const COL={};WHITE.forEach(w=>COL[w.m]=w.c);BLACK.forEach(b=>COL[b.m]=b.c);
    const STAR='<svg class="mb-st" viewBox="0 0 24 24"><path fill="#ffd451" stroke="#fff6c9" stroke-width="1" d="M12 1.8l3 6.4 7 .8-5.2 4.8 1.4 7-6.2-3.6-6.2 3.6 1.4-7L2 9l7-.8z"/></svg>';
    const keysEl=$('keys'),board=$('board');
    keysEl.innerHTML=WHITE.map(w=>`<div class="mb-w" data-m="${w.m}" style="${shades(w.c)};--i:${w.i}" role="button" aria-label="${w.n}">${STAR}<span class="mb-nm">${w.n}</span></div>`).join('')+
      BLACK.map(b=>`<div class="mb-b" data-m="${b.m}" style="${shades(b.c)};left:calc((100% + 5px)/10*${b.a+1} - (100% - 45px)/10*.3 - 2.5px)" aria-hidden="true">${STAR}</div>`).join('');
    // xylophone bar heights: calc(100% - i*5%)
    const els={};keysEl.querySelectorAll('[data-m]').forEach(e=>els[e.getAttribute('data-m')]=e);

    // audio
    let master,verb,pwave;
    function initAudio(){
      if(!AC){try{AC=new (window.AudioContext||window.webkitAudioContext)()}catch(e){return false}}
      const ac=AC;
      if(!master){
        master=ac.createGain();master.gain.value=.5;
        const comp=ac.createDynamicsCompressor();comp.threshold.value=-14;comp.ratio.value=4;
        master.connect(comp);comp.connect(ac.destination);
        verb=ac.createConvolver();const len=ac.sampleRate*2.2,ir=ac.createBuffer(2,len,ac.sampleRate);
        for(let c=0;c<2;c++){const d=ir.getChannelData(c);for(let i=0;i<len;i++)d[i]=(Math.random()*2-1)*Math.pow(1-i/len,3)}
        verb.buffer=ir;const vg=ac.createGain();vg.gain.value=.28;verb.connect(vg);vg.connect(comp);
        const n=12,re=new Float32Array(n),im=new Float32Array(n),amp=[0,1,.5,.3,.18,.1,.07,.04,.03,.02,.01,.008];
        for(let i=1;i<n;i++)im[i]=amp[i];pwave=ac.createPeriodicWave(re,im);
      }
      if(ac.state==='suspended')ac.resume();
      return true;
    }
    let sound='both';
    const voices={};
    function osc(f,type,wave){const o=AC.createOscillator();if(wave)o.setPeriodicWave(wave);else o.type=type;o.frequency.value=f;return o}
    function pianoVoice(f,t,out,lvl){
      const ac=AC,g=ac.createGain(),lp=ac.createBiquadFilter();lp.type='lowpass';
      lp.frequency.setValueAtTime(f*8,t);lp.frequency.exponentialRampToValueAtTime(f*3,t+1);
      const o1=osc(f,0,pwave),o2=osc(f*2,0,pwave),g2=ac.createGain();g2.gain.value=.12;
      g.gain.setValueAtTime(0,t);g.gain.linearRampToValueAtTime(.3*lvl,t+.006);g.gain.exponentialRampToValueAtTime(.1*lvl,t+.4);g.gain.exponentialRampToValueAtTime(.0008,t+3);
      o1.connect(lp);o2.connect(g2);g2.connect(lp);lp.connect(g);g.connect(out);
      o1.start(t);o2.start(t);o1.stop(t+3.1);o2.stop(t+3.1);return [o1,o2];
    }
    function xyloVoice(f,t,out,lvl){
      const F=f*2,os=[],parts=[[1,1,1.4],[3.93,.28,.25],[9.2,.08,.08]];
      parts.forEach(([r,a,d])=>{const o=osc(F*r,'sine'),g=AC.createGain();
        g.gain.setValueAtTime(0,t);g.gain.linearRampToValueAtTime(.32*a*lvl,t+.002);g.gain.exponentialRampToValueAtTime(.0005,t+d*(1.6-(F-520)/2000));
        o.connect(g);g.connect(out);o.start(t);o.stop(t+2);os.push(o)});
      return os;
    }
    function play(m){
      if(dead||!initAudio())return;
      stop(m,true);
      const ac=AC,t=ac.currentTime,f=440*Math.pow(2,(m-69)/12),out=ac.createGain();out.connect(master);out.connect(verb);
      let os=[];
      if(sound!=='xylo')os=os.concat(pianoVoice(f,t,out,sound==='both'?.7:1));
      if(sound!=='piano')os=os.concat(xyloVoice(f,t,out,sound==='both'?.8:1));
      voices[m]={g:out,o:os,x:sound==='xylo'};if(els[m])els[m].classList.add('on');
    }
    function stop(m,quick){
      if(els[m])els[m].classList.remove('on');const v=voices[m];if(!v)return;delete voices[m];
      if(v.x&&!quick)return; // xylophone bars ring out
      const t=AC.currentTime;v.g.gain.setTargetAtTime(0,t,quick?.02:.25);
      v.o.forEach(o=>{try{o.stop(t+1.2)}catch(e){}});
    }
    const stopAll=()=>Object.keys(voices).forEach(m=>stop(+m,true));

    // songs
    let song=0,FLAT=[],idx=0,free=false,demoTimer=null,making=false;
    const songsEl=$('songs'),ly=$('lyrics');
    const esc=s=>String(s).replace(/[&<>"']/g,c=>({'&':'&amp;','<':'&lt;','>':'&gt;','"':'&quot;',"'":'&#39;'}[c]));
    const NN=['C','C♯','D','D♯','E','F','F♯','G','G♯','A','A♯','B'];
    const mine=st.mine;
    const saveMine=()=>{st.mine=mine;persist()};
    // turn a saved song into lines of {syl,notes}
    function mineLines(c){
      const wl=String(c.w||'').split('\n').map(l=>l.trim().split(/\s+/).filter(Boolean)).filter(l=>l.length);
      const lines=[];let cur=null,li=0,wi=0;
      c.n.forEach(([m,b])=>{
        let syl;
        if(li<wl.length){if(!cur||wi===0){cur={syl:[],notes:[]};lines.push(cur)}syl=wl[li][wi++];if(wi>=wl[li].length){li++;wi=0;cur.syl.push(syl);cur.notes.push({m,b});cur=null;return}}
        else{if(!cur||cur.notes.length>=8){cur={syl:[],notes:[]};lines.push(cur)}syl=NN[m%12]}
        cur.syl.push(syl);cur.notes.push({m,b});
      });
      return lines;
    }
    const allCount=()=>SONGS.length+mine.length;
    const isMine=i=>i>=SONGS.length;
    function linesOf(i){return isMine(i)?mineLines(mine[i-SONGS.length]):SONGS[i].l.map(([w,n])=>({syl:w.split(' '),notes:n.split(' ').map(parseNote)}))}
    function drawShelf(){
      songsEl.innerHTML=SONGS.map((s,i)=>`<button type="button" data-i="${i}" aria-pressed="false">${esc(s.t)}</button>`).join('')+
        mine.map((s,j)=>`<button type="button" data-i="${SONGS.length+j}" aria-pressed="false">♪ ${esc(s.t)}</button>`).join('')+
        `<button type="button" data-i="new" aria-pressed="false">+ Make a song</button>`;
    }
    const synId=(li,si)=>'mb-s'+li+'-'+si;
    const syl=(li,si)=>root.querySelector('#'+synId(li,si));
    function loadSong(i){
      stopDemo();closeMaker();song=i;
      songsEl.querySelectorAll('button').forEach(b=>b.setAttribute('aria-pressed',String(b.getAttribute('data-i')===String(i))));
      FLAT=[];
      ly.innerHTML=linesOf(i).map((ln,li)=>`<div class="mb-line" data-l="${li}">${ln.syl.map((s,si)=>{const x=ln.notes[si];FLAT.push({li,si,m:x.m,b:x.b});return `<span class="mb-syl" id="${synId(li,si)}" style="--c:${COL[x.m]||'#ffd451'}"><b></b>${esc(s)}</span>`}).join('')}</div>`).join('');
      idx=free?FLAT.length:0;ly.scrollTop=0;lastLine=-1;render();
      editBtn.hidden=delBtn.hidden=!isMine(i);delBtn.textContent='Delete';
      st.song=i;persist();
    }
    on(songsEl,'click',e=>{const b=e.target.closest('button');if(!b)return;const d=b.getAttribute('data-i');if(d==='new')openMaker(-1);else loadSong(+d);try{b.scrollIntoView({inline:'nearest',block:'nearest'})}catch(_){}});

    // song maker
    const maker=$('maker'),mainBtns=$('mainBtns'),mkNotes=$('mkNotes'),
      mkName=$('mkName'),mkWords=$('mkWords'),mkTime=$('mkTime'),mkPlayBtn=$('mkPlay');
    const editBtn=$('edit'),delBtn=$('del');
    let draft=[],editing=-1,lastTap=0,myTiming=false,mkTimer=null;
    const q=ms=>Math.min(4,Math.max(.5,Math.round(ms/430*2)/2));
    function drawDraft(hi){
      if(hi===undefined)hi=-1;
      mkNotes.innerHTML=draft.length?draft.map((x,i)=>`<span class="${x.b<1?'s':x.b>=2?(x.b>=3?'xl':'l'):''}${i===hi?' cur':''}" style="--c:${COL[x.m]}">${NN[x.m%12]}</span>`).join(''):'<span class="empty">No notes yet. Tap the keys below.</span>';
      mkNotes.scrollTop=mkNotes.scrollHeight;
    }
    function openMaker(j){
      stopDemo();stopMk();making=true;editing=j;
      const c=j>=0?mine[j]:null;
      draft=c?c.n.map(([m,b])=>({m,b})):[];mkName.value=c?c.t:'';mkWords.value=c?c.w||'':'';
      maker.hidden=false;ly.hidden=true;mainBtns.hidden=true;lastTap=0;
      songsEl.querySelectorAll('button').forEach(b=>b.setAttribute('aria-pressed',String(j<0?b.getAttribute('data-i')==='new':b.getAttribute('data-i')===String(SONGS.length+j))));
      keysEl.querySelectorAll('.next').forEach(w=>w.classList.remove('next'));
      drawDraft();
    }
    function closeMaker(){if(!making)return;stopMk();making=false;maker.hidden=true;ly.hidden=false;mainBtns.hidden=false}
    function addNote(m){
      const now=performance.now();
      if(draft.length){const p=draft[draft.length-1];p.b=myTiming&&lastTap&&now-lastTap<3000?q(now-lastTap):1}
      draft.push({m,b:1});lastTap=now;drawDraft();
    }
    mkTime.onclick=()=>{myTiming=!myTiming;mkTime.setAttribute('aria-pressed',String(myTiming))};
    $('mkUndo').onclick=()=>{draft.pop();lastTap=0;drawDraft()};
    $('mkClear').onclick=()=>{draft=[];lastTap=0;drawDraft()};
    $('mkCancel').onclick=()=>{const back=editing>=0?SONGS.length+editing:Math.min(song,allCount()-1);closeMaker();loadSong(back)};
    function stopMk(){cancel(mkTimer);mkTimer=null;mkPlayBtn.textContent='▶ Hear it';stopAll()}
    mkPlayBtn.onclick=()=>{
      if(mkTimer){stopMk();drawDraft();return}
      if(!draft.length)return;
      let i=0;mkPlayBtn.textContent='■ Stop';
      const step=()=>{if(i>=draft.length){stopMk();drawDraft();return}const x=draft[i];play(x.m);drawDraft(i);const h=x.b*430;later(()=>stop(x.m),h*.9);i++;mkTimer=later(step,h)};
      step();
    };
    $('mkSave').onclick=()=>{
      if(!draft.length){mkNotes.innerHTML='<span class="empty">Add some notes first by tapping the keys.</span>';return}
      const last=draft[draft.length-1];if(last.b===1)last.b=2;
      const rec={t:mkName.value.trim()||'My song '+(mine.length+1),w:mkWords.value,n:draft.map(x=>[x.m,x.b])};
      let j=editing;if(j>=0)mine[j]=rec;else{mine.push(rec);j=mine.length-1}
      saveMine();drawShelf();closeMaker();loadSong(SONGS.length+j);celebrate();
    };
    editBtn.onclick=()=>{if(isMine(song))openMaker(song-SONGS.length)};
    let delArmed=null;
    delBtn.onclick=()=>{
      if(!isMine(song))return;
      if(!delArmed){delBtn.textContent='Tap again to delete';delArmed=later(()=>{delArmed=null;delBtn.textContent='Delete'},3000);return}
      cancel(delArmed);delArmed=null;mine.splice(song-SONGS.length,1);saveMine();drawShelf();loadSong(0);
    };
    drawShelf();
    let lastLine=-1;
    function render(){
      ly.querySelectorAll('.mb-syl').forEach(s=>{s.classList.remove('next');s.classList.remove('done')});
      ly.querySelectorAll('.mb-line').forEach(l=>l.classList.remove('cur'));
      keysEl.querySelectorAll('.next').forEach(w=>w.classList.remove('next'));
      for(let i=0;i<idx&&i<FLAT.length;i++)syl(FLAT[i].li,FLAT[i].si).classList.add('done');
      if(idx<FLAT.length){
        const x=FLAT[idx];
        syl(x.li,x.si).classList.add('next');
        const line=ly.querySelector(`.mb-line[data-l="${x.li}"]`);line.classList.add('cur');
        if(x.li!==lastLine){lastLine=x.li;ly.scrollTop=Math.max(0,line.offsetTop-ly.offsetTop-ly.clientHeight/2+line.offsetHeight/2)}
        if(!free&&els[x.m])els[x.m].classList.add('next');
      }else lastLine=-1;
    }
    function fx(el){document.body.appendChild(el);later(()=>{if(el.parentNode)el.parentNode.removeChild(el)},1500)}
    function sparkle(el,n){
      if(!el)return;n=n||4;
      const r=el.getBoundingClientRect();
      for(let i=0;i<n;i++){const s=document.createElement('div');s.className='mb-pop';s.textContent='★';
        s.style.cssText=`left:${r.left+r.width/2-12}px;top:${r.top+r.height*.25}px;color:${['#ffd451','#fff','#ffe38a'][i%3]};--dx:${(Math.random()*160-80).toFixed(0)}px;--dy:${(-60-Math.random()*140).toFixed(0)}px`;
        fx(s)}
    }
    function celebrate(){
      const y=document.createElement('div');y.className='mb-yay';y.innerHTML='<div>★ You did it! ★</div>';document.body.appendChild(y);
      for(let i=0;i<24;i++){const s=document.createElement('div');s.className='mb-pop';s.textContent='★';
        s.style.cssText=`left:${50+Math.random()*10-5}vw;top:55vh;color:${['#ffd451','#fff','#ff6b81','#4dabf7','#69db7c'][i%5]};font-size:${20+Math.random()*24}px;--dx:${(Math.random()*90-45).toFixed(0)}vw;--dy:${(-20-Math.random()*50).toFixed(0)}vh`;
        fx(s)}
      [72,76,67,72].forEach((m,i)=>later(()=>{play(m);later(()=>stop(m),500)},i*130));
      later(()=>{if(y.parentNode)y.parentNode.removeChild(y)},2600);
      setTimeout(()=>{if(y.parentNode)y.parentNode.removeChild(y)},2700); // also after teardown
    }
    function pressed(m){
      if(making){if(!mkTimer)addNote(m);return}
      if(free||demoTimer||idx>=FLAT.length)return;
      if(m===FLAT[idx].m){
        sparkle(els[m],FLAT[idx].b>=2?8:4);idx++;render();
        if(idx===FLAT.length)later(celebrate,450);
      }
    }

    // demo
    const demoBtn=$('demo'),freeBtn=$('free');
    function stopDemo(){if(!demoTimer)return;cancel(demoTimer);demoTimer=null;demoBtn.textContent='▶ Play it for me';stopAll()}
    demoBtn.onclick=()=>{
      if(demoTimer){stopDemo();idx=0;render();return}
      initAudio();
      free=false;freeBtn.setAttribute('aria-pressed','false');
      idx=0;render();demoBtn.textContent='■ Stop';
      const beat=430;
      const step=()=>{
        if(idx>=FLAT.length){demoTimer=null;demoBtn.textContent='▶ Play it for me';later(()=>{if(!demoTimer){idx=0;render()}},1200);return}
        const x=FLAT[idx];play(x.m);sparkle(els[x.m],2);
        const hold=x.b*beat;later(()=>stop(x.m),hold*.9);
        idx++;render();demoTimer=later(step,hold);
      };
      demoTimer=later(step,50);
    };
    $('restart').onclick=()=>{stopDemo();if(free){free=false;freeBtn.setAttribute('aria-pressed','false')}idx=0;render()};
    freeBtn.onclick=()=>{stopDemo();free=!free;freeBtn.setAttribute('aria-pressed',String(free));idx=free?FLAT.length:0;render()};

    // sound switch
    const segEl=$('sound');
    function setSound(s){
      sound=s;segEl.querySelectorAll('button').forEach(b=>b.setAttribute('aria-pressed',String(b.getAttribute('data-s')===s)));
      keysEl.classList.toggle('xylo',s==='xylo');keysEl.classList.toggle('both',s==='both');board.classList.toggle('xylo',s==='xylo');
      st.sound=s;persist();
    }
    on(segEl,'click',e=>{const b=e.target.closest('button');if(b){setSound(b.getAttribute('data-s'));play(72);later(()=>stop(72),400)}});

    // pointer input (Pointer Events, or touch + mouse on Safari 12)
    const ptr={};
    const keyAt=(x,y)=>{const e=document.elementFromPoint(x,y);const k=e&&e.closest&&e.closest('[data-m]');return k&&keysEl.contains(k)?+k.getAttribute('data-m'):null};
    const pDown=(id,x,y)=>{if(demoTimer)return;const m=keyAt(x,y);ptr[id]=m;if(m!=null){play(m);pressed(m)}};
    const pMove=(id,x,y)=>{if(!(id in ptr))return;const m=keyAt(x,y);if(m!==ptr[id]){if(ptr[id]!=null)stop(ptr[id]);ptr[id]=m;if(m!=null){play(m);pressed(m)}}};
    const pUp=id=>{if(id in ptr){if(ptr[id]!=null)stop(ptr[id]);delete ptr[id]}};
    if(window.PointerEvent){
      on(keysEl,'pointerdown',e=>{e.preventDefault();try{keysEl.setPointerCapture(e.pointerId)}catch(_){}pDown(e.pointerId,e.clientX,e.clientY)});
      on(keysEl,'pointermove',e=>pMove(e.pointerId,e.clientX,e.clientY));
      on(keysEl,'pointerup',e=>pUp(e.pointerId));on(keysEl,'pointercancel',e=>pUp(e.pointerId));
    }else{
      const each=(e,f)=>{e.preventDefault();for(let i=0;i<e.changedTouches.length;i++){const t=e.changedTouches[i];f('t'+t.identifier,t.clientX,t.clientY)}};
      on(keysEl,'touchstart',e=>each(e,pDown),{passive:false});on(keysEl,'touchmove',e=>each(e,pMove),{passive:false});
      on(keysEl,'touchend',e=>each(e,pUp),{passive:false});on(keysEl,'touchcancel',e=>each(e,pUp),{passive:false});
      let md=false;
      on(keysEl,'mousedown',e=>{md=true;pDown('m',e.clientX,e.clientY)});
      on(window,'mousemove',e=>{if(md)pMove('m',e.clientX,e.clientY)});
      on(window,'mouseup',()=>{if(md){md=false;pUp('m')}});
    }

    // computer keys (only while this game is on screen)
    const KM={a:60,w:61,s:62,e:63,d:64,f:65,t:66,g:67,y:68,h:69,u:70,j:71,k:72,o:73,l:74,p:75,';':76},down={};
    on(window,'keydown',e=>{
      if(!attached()){teardown();return}
      if(!showing()||e.metaKey||e.ctrlKey||e.altKey||e.repeat||demoTimer||/INPUT|TEXTAREA|SELECT/.test(e.target.tagName))return;
      const k=(e.key||'').toLowerCase(),m=KM[k];if(m==null||down[k])return;down[k]=1;play(m);pressed(m);
    });
    on(window,'keyup',e=>{const k=(e.key||'').toLowerCase();if(KM[k]!=null){delete down[k];stop(KM[k])}});

    // stop the music when the game screen is hidden (Home button) or removed
    const watch=setInterval(()=>{if(!attached()){teardown();return}if(!showing()&&(demoTimer||mkTimer)){stopDemo();stopMk();idx=0;render()}},700);

    function teardown(){
      if(dead)return;dead=true;
      clearInterval(watch);timers.forEach(id=>clearTimeout(id));timers.clear();
      offs.forEach(f=>f());offs.length=0;
      try{stopAll()}catch(e){}
      document.querySelectorAll('.mb-pop,.mb-yay').forEach(n=>{if(n.parentNode)n.parentNode.removeChild(n)});
    }
    abortPrev=teardown;

    setSound(['piano','both','xylo'].indexOf(st.sound)>=0?st.sound:'both');
    loadSong(st.song>=0&&st.song<allCount()?st.song:0);
  },
};
