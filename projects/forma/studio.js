(()=>{
'use strict';
const {min,max,floor,abs,round,cos,sin,hypot,PI}=Math;
const {graph,fiber,len,inner,arc,sphere,plane,ordered,orbit,pitchName,toKey,atBeat}=window.Pencils;
const {wire,makeMesh,view,defaults}=window.Surfaces;
const {player}=window.Recital;
const {realize}=window.Composer;
const $=id=>document.getElementById(id),press=(id,v)=>$(id).setAttribute('aria-pressed',v?'true':'false');
const colors=['#65f4dc','#fed185'],pink='#ff9db6',paper='#fff7df',muted='#a4b6c8',back='#0c1421';
const num=(x,d=3)=>String(+x.toFixed(d)).replace('-','−');
function complex([x,y],d=3){
  if(!Number.isFinite(x))return '∞';
  const a=num(x,d),b=num(abs(y),d);
  if(b==='0')return a;
  return (a==='0'?(y<0?'−':''):a+(y<0?' − ':' + '))+(b==='1'?'':b)+'i';
}
const fraction=x=>{
  for(let i=1;i<=384;i++)if(abs(x*i-round(x*i))<1e-6)return i===1?String(round(x)):round(x*i)+'/'+i;
  return num(x);
};
function sphereFrame(canvas){
  const w=canvas.clientWidth,h=canvas.clientHeight;
  if(!w||!h)return null;
  const dpr=min(2,window.devicePixelRatio||1);
  canvas.width=round(w*dpr);canvas.height=round(h*dpr);
  const c=canvas.getContext('2d');c.setTransform(dpr,0,0,dpr,0,0);
  c.lineJoin=c.lineCap='round';return {c,w,h,dpr};
}
function star(c,p,r,color,filled=true,alpha=1){
  c.globalAlpha=alpha;c.beginPath();c.arc(p.x,p.y,r,0,2*PI);
  if(filled){c.fillStyle=color;c.fill()}else{c.lineWidth=1.15;c.strokeStyle=color;c.stroke()}
  c.globalAlpha=1;
}
function jewel(c,p,color,r=5){
  const radius=r*5;const grad=c.createRadialGradient(p.x,p.y,0,p.x,p.y,radius);
  grad.addColorStop(0,color);grad.addColorStop(.26,color+'72');grad.addColorStop(1,color+'00');
  star(c,p,radius,grad);star(c,p,r+5,color,false,.85);
  star(c,p,r+1,back);star(c,p,r,color);star(c,p,r*.55,paper);
}
function stroke(c,a,b,col,alpha,w){
  c.beginPath();c.moveTo(a.x,a.y);c.lineTo(b.x,b.y);c.lineWidth=w;c.strokeStyle=col;
  c.globalAlpha=alpha;c.stroke();c.globalAlpha=1;
}
function tag(c,x,y,text,col,size=14){
  c.font='500 '+size+'px -apple-system, sans-serif';c.textAlign='center';c.textBaseline='middle';
  c.lineWidth=4;c.strokeStyle=back;c.strokeText(text,x,y);c.fillStyle=col;c.fillText(text,x,y);
}
function plate(canvas,g,cam,mesh,isBase){
  const info=sphereFrame(canvas);
  if(!info)return null;
  const {w,h,c,dpr}=info,cache=document.createElement('canvas');
  cache.width=canvas.width;cache.height=canvas.height;
  const p=cache.getContext('2d');p.setTransform(dpr,0,0,dpr,0,0);p.lineJoin=p.lineCap='round';
  const m=view(g,w,h,cam);
  wire(p,g,w,h,m,mesh);
  const pr=a=>m(isBase?a.concat(a):a);
  function pick(e){
    const box=canvas.getBoundingClientRect(),x=e.clientX-box.left,y=e.clientY-box.top;
    const {yaw,tilt,roll,zoom}=cam,ct=cos(tilt),st=sin(tilt),sr=sin(roll),cr=cos(roll);
    const scale=min(w,h)*.464*zoom;
    const X=(x-w/2)/scale,Y=(y-h/2)/scale;
    const L=max(1,hypot(X,Y)),u=(cr*X+sr*Y)/L,v=(cr*Y-sr*X)/L;
    const depth=Math.sqrt(max(0,1-u*u-v*v)),a=v*st+depth*ct,z=depth*st-v*ct;
    return plane([cos(yaw)*u+sin(yaw)*a,-sin(yaw)*u+cos(yaw)*a,z]);
  }
  function clear(){c.clearRect(0,0,w,h);c.drawImage(cache,0,0,w,h)}
  return {...info,pr,clear,pick};
}
function create(hooks){
  let enabled=true,mode='compose',F,source,work,seed=0,both=false,manual=null,t=0;
  let left,right,lMesh,rMesh=makeMesh(0),cam,baseCam,moving=null,bare=null,flipped=false,raf=0;
  const drawn=new Map(),variants=new Map(),fits=new Map(),leftEl=$('fiber-view'),rightEl=$('base-view');
  const shapes=['Riemann sphere','Elliptic curve','Double torus'];
  function request(){if(!raf&&enabled)raf=requestAnimationFrame(()=>{raf=0;paint()})}
  function resize(){
    if(!enabled||!F)return;
    left=plate(leftEl,F.g,cam,lMesh,false);right=plate(rightEl,0,baseCam,rMesh,true);
    // Resizing clears both canvases. Restore them even if Safari defers animation frames.
    paint();
  }
  function home(){
    cam={...defaults[F.g],zoom:.96};
    baseCam={yaw:-.48,tilt:.26,roll:-.14,zoom:.88};flipped=false;
    resize();
  }
  function drawTrail(panel,knots,state,base){
    const {c,pr,w}=panel;
    const all=work.mode==='draw';
    const start=all?0:max(0,state.at-4),end=all?knots.length-1:min(knots.length-1,state.at+5);
    for(let i=start;i<end;i++){
      const a=knots[i],b=knots[i+1],n=a.samples.length-1;
      const ratio=all?.74:max(.13,1-.17*abs(i-state.at));
      const nr=base?1:2;
      for(let j=0;j<nr;j++){
        const color=base?'#f9cf8c':colors[j];
        let last;
        for(let l=0;l<=n;l++){
          const u=pr(base?arc(a.unit,b.unit,l/n):a.samples[l][j].vec);
          if(l){
            const alpha=ratio*(u.face>0?.94:.48);
            stroke(c,last,u,color,alpha*.094,5);stroke(c,last,u,color,alpha,w<400?1.5:2.08);
          }
          last=u;
        }
      }
    }
    for(let i=start;i<=end;i++){
      if(all&&i%2)continue;
      const a=knots[i];
      for(let j=0;j<(base?1:2);j++){
        const q=pr(base?a.unit:a.points[j].vec);
        star(c,q,base?2.6:2.2,base?paper:colors[j],true,q.face>0?.92:.55);
      }
    }
  }
  function paint(){
    if(!enabled||!left||!right||!work||!F)return;
    const {score,knots}=work;
    const state=bare||atBeat(F,knots,score.toBeat(t));
    const {unit,points,keys}=state;
    let ram=state.ram||len(points[0].vec,points[1].vec)<1e-6;
    for(const panel of [left,right]){
      panel.clear();
      if(!bare)drawTrail(panel,knots,state,panel===right);
    }
    const rc=right.c;
    for(const b of F.branches){
      const p=right.pr(sphere(b));
      star(rc,p,5,back,true,.92);star(rc,p,4.1,pink,false,p.face<0?.59:1);
      star(rc,p,1.55,pink);
    }
    if(bare&&bare.trail.length){
      let last;
      for(const v of bare.trail){
        const pt=right.pr(sphere(v));if(last)stroke(rc,last,pt,paper,.88,2.1);last=pt;
      }
    }
    const here=right.pr(unit);jewel(rc,here,paper,4.6);
    if(right.w>220)tag(rc,max(10,min(right.w-10,here.x+14)),max(10,min(right.h-10,here.y-13)),'t',paper,15);
    const marks=points.map(p=>left.pr(p.vec)),c=left.c;
    if(!ram)stroke(c,marks[0],marks[1],paper,.16,.85);
    for(let j=0;j<(ram?1:2);j++){
      const a=marks[j];jewel(c,a,ram?pink:colors[j],5.5);
      let y=a.y+(j===0?-20:20);
      if(y<10||y>left.h-10)y=a.y+(j===0?20:-20);
      tag(c,max(14,min(left.w-14,a.x)),y,ram?'2P':j?'Q':'P',ram?pink:colors[j],14);
    }
    $('P').textContent=ram?'2P':'P';$('second').hidden=ram;$('plus').hidden=ram;
    $('keyP').textContent=pitchName(keys[0]);$('keyQ').textContent=pitchName(keys[1]);
    $('current-t').textContent='t = '+complex(state.t,right.w<250?2:3);
    const struck=bare?[0,1]:knots[state.at].played;
    $('keyP').style.opacity=struck.includes(0)||ram?'1':'.48';$('keyQ').style.opacity=struck.includes(1)?'1':'.48';
  }
  function pathText(){
    if(mode==='draw')return;
    const speed=num(work.average*player.rate,2);
    const label=(mode==='compose'?'After '+source.catalogue+' · '+work.bars+' bars':work.knots.length+' onsets')+' · '+speed+' rad/s mean';
    if($('path-context').textContent!==label)$('path-context').textContent=label;
  }
  function describe(){
    for(const k of ['compose','draw','source'])press('route-'+k,mode===k);
    $('app').classList.toggle('drawing',mode==='draw');
    $('draw-tools').hidden=mode!=='draw';$('play-tools').hidden=mode==='draw';
    $('new-music').hidden=mode!=='compose';$('play-both').checked=both;
    $('fit-info').textContent='Fit '+F.hits+' / '+F.pairs.length;
    $('surface-title').textContent=shapes[F.g];$('surface-genus').textContent='g = '+F.g;
    $('lab-tip').textContent=mode==='draw'?(manual.orbit?'One turn swaps P and Q. Try 0.5× to follow the exchange.':manual.path.length===1?'Drag on the base sphere to record a melody. Pink circles mark branch values.':'Play replays your drawing. Drag again to replace it.'):
      mode==='source'?'Each onset projects one score note to t. Drag on the sphere to make your own path.':'Drag on the base sphere to compose. Pink circles mark branch values.';
    pathText();
  }
  function build(){
    bare=null;
    const choice=mode==='draw'?manual:seed;
    work=realize(F,mode,choice,both);
    describe();t=0;
    hooks.bind(work.score);
  }
  function load(s){
    source=s;
    if(!fits.has(s.id))fits.set(s.id,graph(s));
    F=fits.get(s.id);seed=variants.get(s.id)||0;
    manual=drawn.get(s.id)||{path:orbit(F,0),orbit:true};
    const select=$('branch');
    select.innerHTML=F.branches.map((b,i)=>'<option value="'+i+'">Branch '+complex(b)+'</option>').join('');
    select.value=String(manual.branch??0);
    work=null;lMesh=makeMesh(F.g);home();build();
  }
  function setEnabled(value){
    enabled=value;$('app').classList.toggle('lab-on',enabled);
    press('original',!enabled);press('studio',enabled);$('lab').hidden=!enabled;
    if(!enabled)$('app').classList.remove('drawing');
  }
  function setMode(next){
    if(!enabled||next===mode)return;
    mode=next;both=mode!=='compose';build();
  }
  function listen(path,around=false,sound=false){
    manual={path,orbit:around,branch:+$('branch').value};drawn.set(source.id,manual);
    mode='draw';both=true;build();
    if(sound&&!player.playing)player.preview([...new Set(work.knots[0].keys)]);
  }
  function pauseIfNeeded(){if(player.playing)hooks.pause()}
  $('original').onclick=()=>{if(enabled){setEnabled(false);hooks.reload()}};
  $('studio').onclick=()=>{if(!enabled){setEnabled(true);hooks.reload()}};
  for(const k of ['compose','source','draw'])$('route-'+k).onclick=()=>setMode(k);
  $('fit-info').onclick=()=>hooks.guide();
  $('play-both').onchange=()=>{
    const time=player.position,playing=player.playing;
    if(playing)hooks.pause();both=$('play-both').checked;build();hooks.seek(time);
    if(playing)hooks.play();
  };
  $('new-music').onclick=()=>{seed++;variants.set(source.id,seed);build()};
  $('download').onclick=()=>{
    const out=window.FormaMidi.encode(work.events,work.tempi.map(([b,v])=>[b,v*player.rate]),work.title,work.score.meter);
    const a=document.createElement('a');a.download='Forma-'+source.id+'-'+mode+(mode==='compose'?'-'+(seed+1):'')+'.mid';
    const url=URL.createObjectURL(new Blob([out],{type:'audio/midi'}));a.href=url;
    document.body.appendChild(a);a.click();a.remove();setTimeout(()=>URL.revokeObjectURL(url),30000);
  };
  $('complex').onsubmit=e=>{
    e.preventDefault();const z=[+$('real-part').value,+$('imag-part').value];
    if(!z.every(x=>Number.isFinite(x)&&abs(x)<=1e8)){hooks.say('Use coordinates up to 100 million, or choose ∞.');return}
    pauseIfNeeded();listen([z],false,true);
  };
  $('infinity').onclick=()=>{pauseIfNeeded();listen([[Infinity,0]],false,true)};
  $('visit').onclick=()=>{pauseIfNeeded();listen([F.branches[+$('branch').value]],false,true)};
  $('orbit').onclick=()=>{listen(orbit(F,+$('branch').value),true);if(!player.playing)hooks.play()};
  $('home-view').onclick=()=>home();
  $('hemisphere').onclick=()=>{
    flipped=!flipped;baseCam.yaw+=PI;baseCam.tilt*=-1;
    right=plate(rightEl,0,baseCam,rMesh,true);paint();
  };
  function manualNote(z,path,prev){
    const pts=ordered(fiber(F,z),prev?.points),ram=len(pts[0].vec,pts[1].vec)<1e-6;
    const keys=pts.map((p,i)=>toKey(F,p,i?max(64,min(73,prev?.keys[1]??70)):max(45,min(55,prev?.keys[0]??51))));
    if(ram)keys[0]=keys[1];
    return {t:z,unit:sphere(z),points:pts,keys,at:0,ram,trail:path};
  }
  let path=null,lastAudition=0;
  function draw(e,force=false){
    if(!path||path.id!==e.pointerId)return;
    const z=right.pick(e);
    if(path.line.length&&len(sphere(z),sphere(path.line[path.line.length-1]))<.018)return;
    if(path.line.length>=1200)path.line=path.line.filter((_,i)=>!(i%2));
    path.line.push(z);
    const prev=bare;bare=manualNote(z,path.line,prev);request();
    const now=performance.now();
    if(force||now-lastAudition>115&&path.sound!==bare.keys.join()){
      player.preview([...new Set(bare.keys)]);lastAudition=now;path.sound=bare.keys.join();
    }
    if(Number.isFinite(z[0])){
      $('real-part').value=String(+z[0].toFixed(5));$('imag-part').value=String(+z[1].toFixed(5));
    }
  }
  rightEl.addEventListener('pointerdown',e=>{
    if(e.button!==0||path||!right)return;
    const rect=rightEl.getBoundingClientRect(),x=e.clientX-rect.left,y=e.clientY-rect.top;
    const branch=F.branches.find(t=>{const p=right.pr(sphere(t));return hypot(x-p.x,y-p.y)<8});
    if(branch){pauseIfNeeded();$('branch').value=F.branches.indexOf(branch);listen([branch],false,true);return}
    if(hypot(x-right.w/2,y-right.h/2)>min(right.w,right.h)*.44)return;
    pauseIfNeeded();bare=null;rightEl.setPointerCapture(e.pointerId);path={id:e.pointerId,line:[]};draw(e,true);
  });
  rightEl.addEventListener('pointermove',e=>draw(e));
  function done(e){
    if(!path||path.id!==e.pointerId)return;
    const line=path.line;path=null;if(line.length)listen(line);
  }
  for(const e of ['pointerup','pointercancel','lostpointercapture'])rightEl.addEventListener(e,done);
  leftEl.addEventListener('pointerdown',e=>{
    if(e.button!==0||!left)return;
    moving={id:e.pointerId,x:e.clientX,y:e.clientY,cam:{...cam}};leftEl.setPointerCapture(e.pointerId);
  });
  let redraw=0;
  function rotate(){
    if(!redraw)redraw=requestAnimationFrame(()=>{redraw=0;left=plate(leftEl,F.g,cam,lMesh,false);paint()});
  }
  leftEl.addEventListener('pointermove',e=>{
    if(moving?.id!==e.pointerId)return;
    cam.yaw=moving.cam.yaw-5*(e.clientX-moving.x)/left.w;cam.tilt=max(-1.56,min(1.56,moving.cam.tilt+3*(e.clientY-moving.y)/left.h));rotate();
  });
  leftEl.addEventListener('lostpointercapture',()=>moving=null);
  leftEl.addEventListener('keydown',e=>{
    const turn={ArrowUp:[0,-.12],ArrowDown:[0,.12],ArrowLeft:[.14,0],ArrowRight:[-.14,0]}[e.key];
    if(turn){e.preventDefault();e.stopPropagation();cam.yaw+=turn[0];cam.tilt+=turn[1];rotate()}
  });
  rightEl.addEventListener('keydown',e=>{
    if(e.key==='Enter'){e.preventDefault();setMode('draw');$('real-part').focus()}
  });
  function guide(){
    const n=F.count,k=F.alpha;
    const descr=[
      'For a note with MIDI pitch p and two-bar phase f, w = exp((p − 64)/13 + 2πif). I fit the family of involutions w ↦ a/w, with a = exp(('+(n-128)+')/13 + 2πi · '+fraction(k)+'). Each pair gives a candidate product a. The fiber solves u² − 2tu + 1 = 0, where u = w/√a. Over ∞ the points are 0 and ∞.',
      'Use the square elliptic curve ℂ/(ℤ + iℤ) with z = f + ip/12, where f counts half-bar phase. The last three bars of BWV 846 use full bars. Points in one fiber sum to c = '+fraction(k)+' + '+fraction(n/12)+'i modulo the lattice. I fit c by counting equal sums. Here q = ℘/℘(½).',
      'On the existing surface write z = u/(2π) + iv/(2π) for time and pitch angles. The elliptic quotient is q = ℘(z)/℘(½) on the square lattice. Take β = √2 − 1. Away from the slit, choose the root with the same sign of its real part as w, where w² = 1 + (1 + 0.44 cos v) exp(iu). The square roots glue across the slit. The two lifts generically occupy the same handle. This is the canonical degree-two pencil, unique up to a change of coordinate on the target.'
    ][F.g];
    const formula=['t = (u + 1/u)/2','t = q(z − c/2)','t² = (q − β)/(q − 1)'][F.g];
    const fitMethod=F.g===2?'There is no adjustable degree-two linear system in genus two. The score’s two hands usually lie on opposite handles.':'I chose the most frequent candidate within this family. Ties favor pitch sums closest to the mean total pitch, then the smaller phase.';
    const pieces=[
      'The opening 32 bars repeat each eight-note cell. The new prelude keeps the bass and tenor sustained under six faster notes.',
      'An octave echo follows the opening figure by two beats. The new invention passes a short motif between the two hands.',
      'The right hand often repeats a pitch or moves by step. A new theme answers the opening with a changed phrase.',
      'The left hand articulates three beats per bar. The variation keeps the triple meter and borrows the attack pattern.',
      'Repeated left-hand chords support a slow melody. The new prelude uses an E minor progression with a quieter pulse under the melody.',
      'The pickup leads into groups of three beats. The new miniature retains those accents and alternates short gestures with longer ones.'
    ][window.Recital.pieces.indexOf(source)];
    const projected=F.route.map(k=>sphere(k.t));
    const unique=new Set(projected.map(v=>v.map(x=>round(x*1e7)).join(','))).size;
    const long=projected.slice(1).filter((v,j)=>inner(v,projected[j])<1e-8).length;
    const distance=scoreDistance(F);
    const span=[8,8,4,12,8,3][window.Recital.pieces.indexOf(source)];
    const returns=projected.slice(span).filter((v,j)=>len(v,projected[j])<1e-7).length;
    const memory=returns?' In '+returns+' of '+(projected.length-span)+' comparisons, t returns to the same position after '+span+' attacks.':'';
    return '<p>Choose a point <strong>t</strong> on the base sphere ℙ¹. Its inverse image on the curve C is a degree-two divisor Dₜ = P + Q. Pink marks show the '+F.branches.length+' branch values. At one of them P and Q coincide, so Dₜ = 2P and the piano strikes once.</p>'+
    '<h3>Listen to the pencil</h3><p><strong>Score path</strong> projects the highest right-hand attack at each onset, or the lowest left-hand attack if only the left hand enters. Shorter great-circle arcs join these samples on ℙ¹, with a fixed perpendicular direction for antipodes. <strong>Scores</strong> plays the original transcription.</p>'+
    '<p><strong>Compose</strong> writes a new eight-bar passage from the rhythm and articulation of '+source.catalogue+' with new motifs and harmony. Each anchor projects to t and the piano plays a selection of its lifted notes. Enable <strong>Play both points</strong> to hear every dyad.</p>'+
    '<p><strong>Draw</strong> records a stroke on the sphere. Flip to reach the far side. Playback samples the stroke at equal spherical distances on a regular pulse. Visit a branch value or orbit it once to see P and Q swap. The speed menu changes the travel time.</p>'+
    '<h3>What the score suggests</h3><p>'+pieces+'</p><p>The commonest onset gap is '+fraction(F.step)+' of a quarter note ('+F.reps+' of '+(F.attacks.length-1)+' gaps). The '+F.route.length+' projected attacks visit '+unique+' distinct positions on ℙ¹. Of the '+(F.route.length-1)+' moves, '+long+' cover at least a quarter of a great circle.'+memory+'</p><p>At 1× speed the path travels '+num(distance,1)+' radians on the unit sphere, averaging '+num(distance/source.duration,2)+' rad/s over the piece. These distances depend on the chosen coordinate t.</p>'+
    '<p><span class="hit">'+F.hits+' of '+F.pairs.length+' pairs</span> coincide with complete fibers. At each attack I compare the lowest left and highest right notes still sounding, using their original positions. Each unchanged pair counts once. '+fitMethod+' The resulting music is a geometric reharmonization.</p>'+
    '<h3>The map</h3><p class="math">'+formula+'</p><p>'+descr+'</p><p>Branch values are '+F.branches.map(z=>complex(z,5)).join(', ')+'.</p>'+
    '<h3>From points to keys</h3><p>Pitch labels show the last sampled fiber. The brighter labels indicate attacked notes. On the source sphere, log radius determines pitch, capped at MIDI 28 and 94 at the extremes. On the other surfaces a point determines pitch modulo an octave. Forma rounds to a semitone and chooses a register near the current voice. At a double point it plays one note. The surface moves continuously. The piano samples it at attack times.</p>'+
    '<p><a href="'+source.source+'" target="_blank" rel="noopener noreferrer">'+source.title+' · '+source.catalogue+'</a></p>';
  }
  function scoreDistance(fit){
    return fit.route.slice(1).reduce((sum,k,i)=>sum+Math.acos(max(-1,min(1,inner(sphere(k.t),sphere(fit.route[i].t))))),0);
  }
  new ResizeObserver(resize).observe(leftEl);new ResizeObserver(resize).observe(rightEl);
  setEnabled(true);
  return {load,guide,home,resize,get enabled(){return enabled},
    get work(){return work},get mode(){return mode},
    update(time){t=time;if(enabled&&work){pathText();paint()}}};
}
window.Studio={create};
})();
