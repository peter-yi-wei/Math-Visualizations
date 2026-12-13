(()=>{
'use strict';
const {min,max,floor,abs,round,cos,sin,hypot,PI}=Math;
const {graph,fiber,len,inner,arc,sphere,plane,ordered,orbit,pitchName,toKey,atBeat}=window.Pencils;
const {wire,makeMesh,view,defaults}=window.Surfaces;
const {player}=window.Recital;
const {realize}=window.Composer;
const $=id=>document.getElementById(id),press=(id,v)=>$(id).setAttribute('aria-pressed',v?'true':'false');
const colors=['#155c81','#a04127'],branchInk='#ab2e51',ink='#1d2931',muted='#606b72',page='#fbfaf7';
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
function pointMark(c,p,color,r=5){
  star(c,p,r+1.65,page);
  star(c,p,r,color);
}
function stroke(c,a,b,col,alpha,w){
  c.beginPath();c.moveTo(a.x,a.y);c.lineTo(b.x,b.y);c.lineWidth=w;c.strokeStyle=col;
  c.globalAlpha=alpha;c.stroke();c.globalAlpha=1;
}
function tag(c,x,y,text,col,size=14){
  c.font='italic '+(size+2)+'px Georgia, serif';c.textAlign='center';c.textBaseline='middle';
  c.lineWidth=4;c.strokeStyle=page;c.strokeText(text,x,y);c.fillStyle=col;c.fillText(text,x,y);
}
function plate(canvas,g,cam,mesh,isBase){
  const info=sphereFrame(canvas);
  if(!info)return null;
  const {w,h,c,dpr}=info,cache=document.createElement('canvas');
  cache.width=canvas.width;cache.height=canvas.height;
  const p=cache.getContext('2d');p.setTransform(dpr,0,0,dpr,0,0);p.lineJoin=p.lineCap='round';
  const m=view(g,w,h,cam);
  wire(p,g,w,h,m,mesh,null,isBase);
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
  let enabled=true,mode='bn',F,source,work,seed=0,both=false,manual=null,t=0;
  let left,right,lMesh,rMesh=makeMesh(0),cam,baseCam,moving=null,bare=null,flipped=false,raf=0;
  const drawn=new Map(),variants=new Map(),fits=new Map(),leftEl=$('fiber-view'),rightEl=$('base-view');
  const shapes=['Riemann sphere','Elliptic curve','Double torus'];
  // The sample nearest a finger is compared in the round metric on P¹.
  // A hollow circle marks the raw gesture. The filled point is the musical t.
  const music=window.PerformanceMusic,demo=music.demo(),beats=['beat-a','beat-b','beat-c','beat-d'];
  let take=null,example=true,backing=true,paths=true,live=null,keyboard=[0,0],railCache=null;
  const visibleLine=()=>example||!take?demo:take;
  function plotRails(panel,bank,ch){
    if(!paths)return;
    if(!railCache||railCache.panel!==panel||railCache.bank!==bank)railCache={panel,bank,images:new Map()};
    if(!railCache.images.has(ch.root)){
      const el=document.createElement('canvas'),{dpr,w,h}=panel;
      el.width=round(w*dpr);el.height=round(h*dpr);
      const c=el.getContext('2d');
      c.setTransform(dpr,0,0,dpr,0,0);
      c.lineCap=c.lineJoin='round';
      for(const hot of [false,true]){
        for(const row of bank.rails){
          if(hot!==ch.pcs.includes(row.pc))continue;
          if(!bank.available(row.pc,ch))continue;
          let last;
          for(const s of row.samples){
            const p=panel.pr(s.unit);
            if(last){
              const alpha=(p.face<0?.26:1)*(hot?.85:.57);

              stroke(c,last,p,hot?colors[1]:colors[0],alpha,hot?1.46:1.02);
            }
            last=p;
          }
        }
      }
      railCache.images.set(ch.root,el);
    }
    panel.c.drawImage(railCache.images.get(ch.root),0,0,panel.w,panel.h);
  }
  function performStatus(k,b){
    const pulses=source.meter==='2/2'?2:['3/8','9/8'].includes(source.meter)?3:source.beats;
    const beat=max(0,floor(b*pulses/source.beats+1e-6))%pulses;
    for(let i=0;i<4;i++){
      const dot=$(beats[i]);dot.hidden=i>=pulses;
      dot.classList.toggle('lit',i===beat);
    }
    $('harmony').textContent=k.ch.label;
    $('lead-note').textContent=source.id==='op28-4'?pitchName(k.p).replace('E♭','D♯'):pitchName(k.p);
    if(live){
      $('bar').textContent='Bar '+(1+floor(b/source.beats));
      $('bpm').textContent=round(source.bpm*player.rate)+' bpm';
    }
  }
  function showInput(panel,unit,b,line){
    const {pr,c}=panel;
    const stop=live?line.length-1:min(line.length-1,max(0,floor(b*4)));
    let p;
    for(let i=max(0,stop-24);i<=stop;i++){
      const q=pr(line[i].unit);
      if(p)stroke(c,p,q,ink,.15+.48*(1-(stop-i)/25),1.5);
      p=q;
    }
    const raw=live?live.g.unit:line[stop].unit;
    const spot=pr(raw);
    if(p)stroke(c,p,spot,ink,.65,1.4);
    stroke(c,spot,pr(unit),ink,.52,.85);
    star(c,spot,6,page,true,.68);star(c,spot,6,ink,false,.9);
  }
  function controls(locked){
    $('app').classList.toggle('capturing',locked);
    for(const id of ['studio-surface','play','seek','speed','rubato-control','hear-take','recall','backing','download','hemisphere','home-view'])$(id).disabled=locked;
  }
  function cancelLive(){
    if(!live)return;
    clearInterval(live.timer);player.cancelLive();live=null;controls(false);
  }
  function pump(){
    if(!live)return;
    const {engine}=live;
    while(engine.line.length*engine.step<=player.liveTime+.033*player.rate||!engine.line.length){
      const events=engine.push(live.g);
      player.liveNotes(events,source);
    }
    request();
  }
  function begin(g,id){
    if(live)return;
    pauseIfNeeded();
    const engine=music.create(F,backing);
    player.beginLive();
    live={id,engine,g,trail:[g],timer:setInterval(pump,22)};
    controls(true);
    $('catalogue').textContent='Live';
    $('lab-tip').textContent='Glide up or down for pitch. Hold to sustain. Release to resolve.';
    if(player.silent)hooks.say('Audio is unavailable. Your gesture will still be recorded.');
    pump();
  }
  function changeGesture(g){
    if(!live)return;
    const a=live.trail.at(-1);
    if(len(g.unit,a.unit)>.015){
      live.trail.push(g);
      if(live.trail.length>800)live.trail=live.trail.filter((_,i)=>!(i%2));
    }
    live.g=g;request();
  }
  function stop(){
    if(!live)return;
    pump();
    const {engine,trail}=live;
    clearInterval(live.timer);
    const split=engine.line.length/4;
    // Catch a quick flick that ended before the next melody pulse. Play the
    // rest of that short motion in time instead of losing it between ticks.
    if(trail.length>1&&engine.line.length<5){
      const travel=trail.slice(1).reduce((d,g,i)=>d+len(g.unit,trail[i].unit),0);
      if(travel>.16){
        const end=travel>.8?9:5;
        const count=end-engine.line.length;
        for(let j=1;j<=count;j++){
          const x=(trail.length-1)*j/count,a=trail[floor(x)],z=trail[Math.ceil(x)],f=x-floor(x);
          engine.push({unit:arc(a.unit,z.unit,f),height:a.height+(z.height-a.height)*f});
        }
      }
    }
    work=engine.finish();take=engine.line;example=false;work.example=false;
    live=null;controls(false);describe();
    hooks.bind(work.score,split);request();
  }
  function atPointer(e){
    const unit=sphere(right.pick(e)),rect=rightEl.getBoundingClientRect();
    const y=(right.h*.5-(e.clientY-rect.top))/(min(right.w,right.h)*.464*baseCam.zoom);
    return {unit,height:max(-1,min(1,y))};
  }
  function keyGesture(){
    const box=rightEl.getBoundingClientRect(),r=min(right.w,right.h)*.464*baseCam.zoom;
    return atPointer({clientX:box.left+right.w*.5+keyboard[0]*r,clientY:box.top+right.h*.5-keyboard[1]*r});
  }
  function keyboardPlay(e){
    if(!right||mode!=='perform')return false;
    const dir={ArrowLeft:[-.15,0],ArrowRight:[.15,0],ArrowUp:[0,.15],ArrowDown:[0,-.15]}[e.key];
    if(!dir&&e.key!=='Enter'&&e.key!==' ')return false;
    e.stopPropagation();e.preventDefault();
    if(live&&live.id!=='keys')return true;
    if(dir){
      keyboard=keyboard.map((v,i)=>max(-.98,min(.98,v+dir[i])));
      if(live)changeGesture(keyGesture());
      else if(!e.repeat)begin(keyGesture(),'keys');
    }else if(!e.repeat){
      if(live)stop();else begin(keyGesture(),'keys');
    }
    return true;
  }
  $('hear-take').onclick=()=>{if(live)return;hooks.seek(0);if(!player.playing)hooks.play()};
  $('recall').onclick=()=>{
    if(!take||live)return;
    example=!example;build();
    if(!player.playing)hooks.play();
  };
  $('paths').onchange=()=>{paths=$('paths').checked;request()};
  $('backing').onchange=()=>{
    backing=$('backing').checked;
    const stamp=work.score.toBeat(player.position),playing=player.playing;
    if(playing)hooks.pause();
    build();hooks.seek(work.score.toTime(stamp));
    if(playing)hooks.play();
  };
  window.addEventListener('blur',()=>{if(live)stop()});
  rightEl.addEventListener('blur',()=>{if(live?.id==='keys')stop()});
  const forms=window.Differentials;
  let route='duet',custom=null,startSheet=1,formVoice=[true,true],strokeInput=null,surface=2;
  let mapCache=null;
  const modeKey=()=>source.id+'-'+surface;
  function formWork(){
    const poly=route==='custom'?custom:forms.path(route);
    return forms.arrange(source,forms.integrate(poly,F.g,startSheet),formVoice);
  }
  function squareBox(panel){
    const side=max(1,min(panel.w-24,panel.h-20)),x=(panel.w-side)/2,y=(panel.h-side)/2;
    const xy=([u,v])=>({x:x+u*side,y:y+(.5-v)*side});
    function pick(e){
      const box=rightEl.getBoundingClientRect(),u=(e.clientX-box.left-x)/side,v=.5-(e.clientY-box.top-y)/side;
      return [max(0,min(1,u)),max(-.5,min(.5,v))];
    }
    return {side,x,y,xy,pick};
  }
  function formPlate(curve){
    if(mapCache&&mapCache.curve===curve&&mapCache.left===left&&mapCache.right===right)return mapCache;
    const box=squareBox(right),{xy,side}=box;
    function layer(panel){
      const buffer=document.createElement('canvas');
      buffer.width=round(panel.w*panel.dpr);buffer.height=round(panel.h*panel.dpr);
      const c=buffer.getContext('2d');
      c.setTransform(panel.dpr,0,0,panel.dpr,0,0);c.lineCap=c.lineJoin='round';
      return {buffer,c};
    }
    const C=layer(left),R=layer(right),c=R.c;
    // A fundamental square for E. Genus zero uses longitude and latitude alone.
    c.fillStyle='#e7edf0';c.globalAlpha=.52;c.fillRect(box.x,box.y,side,side);c.globalAlpha=1;
    for(let i=0;i<=16;i++){
      const v=i/16,alpha=!(i%16)?.68:!(i%8)?.47:i%4===0?.28:.12;
      stroke(c,xy([v,-.5]),xy([v,.5]),'#527489',alpha,.85);
      stroke(c,xy([0,v-.5]),xy([1,v-.5]),'#527489',alpha,.85);
    }
    if(curve.g===2){
      const u=xy(forms.branches[0]),v=xy(forms.branches[1]);

      c.setLineDash([3,4]);stroke(c,u,v,branchInk,.85,1.45);c.setLineDash([]);
      for(const p of [u,v]){star(c,p,6,page);star(c,p,4.3,branchInk,false);star(c,p,1.8,branchInk)}
    }
    const ns=curve.nodes,n=ns.length;
    const scene=ns.map(p=>left.pr(p.vec)),sketch=ns.map(p=>xy(p.z));
    // P ∈ C and its projection have the same time parameter.
    for(let i=1;i<n;i++){
      const p=ns[i],q=scene[i],hue=p.sheet===1?colors[0]:colors[1],alpha=q.face<0?.54:.95;
      stroke(C.c,scene[i-1],q,hue,.10*alpha,6);
      stroke(C.c,scene[i-1],q,hue,alpha,1.9);
      if(route!=='duet'||p.length<=curve.length*.50001){

        stroke(c,sketch[i-1],sketch[i],ink,.79,1.65);
      }
    }
    for(let k=0;k<32;k++){
      const node=curve.at(k/32),color=node.sheet>0?colors[0]:colors[1];
      star(C.c,left.pr(node.vec),k%4?1.6:3,color,true,.92);
      if(k%2===0)star(c,xy(node.z),k%4?2:3,ink,true,.92);
    }
    if(side>200){
      tag(c,box.x+14,box.y+side-13,curve.g?'−i/2':'S',muted,10);
      tag(c,box.x+14,box.y+13,curve.g?'i/2':'N',muted,10);
      tag(c,box.x+side-14,box.y+side/2-10,curve.g?'1':'2π',muted,11);
    }
    mapCache={C,R,curve,left,right,scene,sketch,box};
    return mapCache;
  }
  function paintForms(){
    const {curve,score,notes}=work;
    const b=score.toBeat(t),u=max(0,min(1,b/score.beatsTotal)),p=curve.at(u);
    const {box,scene,sketch,C,R}=formPlate(curve);
    left.clear();left.c.drawImage(C.buffer,0,0,left.w,left.h);
    right.c.clearRect(0,0,right.w,right.h);right.c.drawImage(R.buffer,0,0,right.w,right.h);
    const col=p.sheet===1?colors[0]:colors[1];
    if(strokeInput){
      const pts=strokeInput.line;
      for(let j=1;j<pts.length;j++)stroke(right.c,box.xy(pts[j-1]),box.xy(pts[j]),colors[1],1,2.5);
      pointMark(right.c,box.xy(pts.at(-1)),colors[1],4.3);
    }else{
      const n=p.index,from=max(0,n-80);
      for(let j=from+1;j<=n;j++){
        const k=(j-from)/(n-from);
        stroke(right.c,sketch[j-1],sketch[j],col,k,3.3);
        stroke(left.c,scene[j-1],scene[j],ink,k,2.35);
      }
      pointMark(right.c,box.xy(p.z),col,4.8);
    }
    const spot=left.pr(p.vec);
    pointMark(left.c,spot,col,5.6);
    tag(left.c,max(16,min(left.w-16,spot.x)),spot.y<32?spot.y+21:spot.y-21,curve.g===2?(p.sheet===1?'P₊':'P₋'):'P',col,15);
    const digits=min(right.w,left.w)<252?2:3;
    $('integral-a').textContent=curve.g?'∫ dz = '+complex(p.a,digits):'No holomorphic forms';
    $('integral-b').textContent=curve.g===2?'∫ dz/t = '+complex(p.b,digits):curve.g===1?'One differential':'Reference phrase';
    for(const [h,label] of [[1,'note-a'],[0,'note-b']]){
      const n=notes[h].findLast(v=>v[0]<=b+1e-7);
      const a=n?notes[h].find(v=>v[0]===n[0]):null;
      $(label).textContent=a?(source.id==='op28-4'?pitchName(a[1]).replace('E♭','D♯'):pitchName(a[1])):'–';
      $(label).style.opacity=a&&b<a[0]+a[2]?'1':'.57';
    }
  }
  function formInfo(){
    const p=work.profile;
    const hint=['Arpeggios & imitation','Steps & dance rhythms','Singing lines & chords','Turns & triplets','Color & open intervals','Bells & march rhythms'][source.group];
    return '<p><strong>'+source.catalogue+' · '+hint+'</strong></p>'+
      '<p>This eight-bar study takes the attack times, durations and dynamics of the first four complete bars and repeats that rhythmic pattern. The pitches are new. Open Scores to hear the original.</p>'+
      '<p>The source has '+p.density.toFixed(2)+' distinct attacks per quarter, '+p.texture.toFixed(2)+' notes per attack and an average upper note length of '+p.duration.toFixed(2)+' quarters. The highest new right-hand note moves by at most two semitones in '+p.close+' of '+(p.tops.length-1)+' transitions. These observations describe this transcription.</p>'+
      '<h3>One path, three surfaces</h3><p>Choose the surface above the left view. Draw inside the square or select a path above it. Change composers to keep the same geometry. Drag the surface to turn it.</p>'+
      '<p><strong>Sphere</strong> has no nonzero holomorphic one-forms. You hear a reference arrangement with both integral inputs set to zero. Its square is a longitude–latitude chart.</p>'+
      '<p><strong>Elliptic curve</strong> uses E = ℂ/(ℤ + iℤ). The integral A = ∫ dz shapes the upper line. The lower part plays the reference harmony.</p>'+
      '<p><strong>Double torus</strong> uses the same square as E with a two-sheeted cover. The red dots mark its branch values and the dotted slit joins them. The upper voice uses A. The bass register and chord inversions also respond to B = ∫ dz/t.</p>'+
      '<h3>Listen to the sheet change</h3><p>In Two turns the first circuit reaches the opposite point over the same z. The second returns home. The upper phrase repeats while the bass answers it differently. Toggle Upper to hear just the lower part, then use Swap sheets to change the sign of B while preserving A.</p>'+
      '<p>Blue and sienna on the path show the two sheets. The moving point P follows a single lift. A and B accumulate along that path from zero. The numbers below the panels are complex integrals, before reduction modulo periods. The A and B cycle presets wind around the square horizontally and vertically.</p>'+
      '<h3>The holomorphic forms</h3><p class="math">t² = (q − β)/(q − 1)</p><p>Here q = ℘(z)/℘(½) and β = √2 − 1. The zeros of t are the two ramification points above ½ ± i/4. The pullback of dz vanishes simply at both, so dz/t is regular there. At either pole of t it vanishes. The deck transformation t ↦ −t fixes dz and negates dz/t. This second form gives the Prym direction.</p>'+
      '<p>Signed real projections of the integrals are compressed with tanh and mapped to nearby scale or chord tones. This is a musical choice. The lower voice is quantized independently of the upper melody.</p>'+
      '<p><a href="'+source.source+'" target="_blank" rel="noopener noreferrer">'+source.title+' · '+source.catalogue+'</a></p>';
  }
  function formControls(on){
    $('app').classList.toggle('forms-on',on);
    for(const id of ['form-tools','integral-a','integral-b','path-title'])$(id).hidden=!on;
    for(const id of ['pencil-title','base-coordinate','divisor'])$(id).hidden=on;
    $('switch-sheet').hidden=!on||F.g!==2;
    leftEl.setAttribute('aria-label',on?'Surface and lifted path. Drag or use the arrow keys to rotate.':'Lifted divisor. Drag to rotate.');
    if(!on)return;
    rightEl.setAttribute('aria-label','Draw a path in the square and release to play. Press Enter to choose a preset.');
    $('forms-path').value=route;$('path-name').textContent=forms.paths[route];
    $('path-symbol').textContent=F.g?'z':'φ';
    $('switch-sheet').textContent=startSheet===1?'Swap sheets':'Swap back';
    $('switch-sheet').title=startSheet===1?'Begin on the opposite sheet':'Return to the first sheet';
    $('switch-sheet').setAttribute('aria-pressed',String(startSheet===-1));
    $('taste').textContent=['Pulse · '+work.profile.density.toFixed(1)+' attacks / ♩','Steps · '+round(100*work.profile.step)+'%','Texture · '+work.profile.texture.toFixed(1)+' notes / attack'][[0,1,2,0,1,2][source.group]];
    press('voice-a',formVoice[1]);press('voice-b',formVoice[0]);
    $('lab-tip').textContent=F.g===0?'No holomorphic forms on the sphere. Hear the reference arrangement.':F.g===1?'Draw in the square. The integral of dz guides the upper line.':route==='duet'?'One turn changes sheets. Two bring you home. Draw a new path in the square.':'Draw across the red slit to change sheets. Swap sheets to change the bass.';
  }
  function compare(change){
    const time=player.position,beat=work.score.toBeat(time),playing=player.playing,done=time>=work.score.duration-.01;
    if(playing)hooks.pause();
    change();hooks.seek(done?0:work.score.toTime(beat));
    if(playing)hooks.play();
  }
  $('switch-sheet').onclick=()=>compare(()=>{startSheet*=-1;build()});
  $('taste').onclick=()=>hooks.guide();
  for(const [id,h] of [['voice-a',1],['voice-b',0]])$(id).onclick=()=>compare(()=>{
    formVoice[h]=!formVoice[h];if(!formVoice[h])formVoice[1-h]=true;
    build();
  });
  $('forms-path').onchange=()=>{
    const choice=$('forms-path').value;
    if(choice==='custom'&&custom){
      try{forms.integrate(custom,F.g,startSheet)}
      catch(err){hooks.say(err.message);$('forms-path').value=route;return}
    }
    route=choice==='custom'&&!custom?'duet':choice;build();
  };
  $('studio-surface').onchange=()=>{
    const choice=+$('studio-surface').value;
    if(choice===F.g)return;
    if(choice===2&&route==='custom'){
      try{forms.integrate(custom,2,startSheet)}
      catch(err){
        if(mode==='forms'){hooks.say(err.message);$('studio-surface').value=String(F.g);return}
        route='duet';
      }
    }
    const update=()=>{hooks.setGenus(choice);load(source,choice)};
    if(mode==='forms'||mode==='bn')compare(update);else update();
  };
  function addPoint(e){
    const v=squareBox(right).pick(e),line=strokeInput.line,a=line.at(-1);
    if(!a||hypot(v[0]-a[0],v[1]-a[1])>.005)line.push(v);
    if(line.length>1200)strokeInput.line=line.filter((_,i)=>!(i%2));
    request();
  }
  function completeStroke(e){
    if(e.type==='pointerup')addPoint(e);
    const poly=strokeInput.line;strokeInput=null;
    if(e.type==='pointercancel'){request();return}
    try{forms.integrate(poly,F.g,startSheet)}
    catch(err){hooks.say(err.message);request();return}
    route='custom';custom=poly;$('custom-path').disabled=false;build();hooks.play();
  }
  // Vary the map while keeping the score lifts fixed. The separate audition
  // state only changes what is displayed while the transport is paused.
  const B=window.Brill,voiceInk=[...colors,'#5e4b91','#1c7358','#80560f','#903760'];
  const degrees=['two','three','four','five','six'];
  let bnMap=null,bnGenus=-1,bnStyle='full',param='a1',probe=null,lastPaint=null;
  const whichBN=()=>max(0,work.rows.findLastIndex(k=>k.b<=work.score.toBeat(t)+.00001));
  // A single score point, pencil and fiber supply all three representations.
  const threads=$('fiber-links'),equation=$('map-equation'),ledger=$('bn-notes');
  let markModel=null,branchMarks=null,showBranches=true,chosen=-1,chosenTimer=0;
  let layer=null,displayed=null,lastRows=null;
  const subscript=i=>'₀₁₂₃₄₅₆'[i];
  const symbol=(i,free)=>!free&&!i?'M':'P'+subscript(i+(free?1:0));
  const fractionBox=(a,b)=>'<span class="quotient"><span>'+a+'</span><span>'+b+'</span></span>';
  const sep='<span class="diapason" aria-hidden="true"></span>';
  function pencilFormula(m){
    if(m.kind==='pair')return '<i>t</i>';
    if(m.kind==='square')return '<i>t</i>²';
    if(m.kind==='chart')return fractionBox('<i>A</i> + <i>uS</i>','<i>B</i>');
    const [x,y]=m.l,coef=abs(x)===1?'':abs(x)===.75?'¾':num(abs(x),6);
    // Leave long or complex coefficients symbolic. The detail view supplies λ.
    const symbolic=y!==0||coef.length>4||Number(num(abs(x),6))!==abs(x);
    const addition=symbolic?' + λ<i>t</i>':x?(x<0?' − ':' + ')+coef+'<i>t</i>':'';
    return fractionBox('<i>u</i>','<i>t</i>² − 1')+addition;
  }
  function setEquation(){
    const g=F.g,bn=mode==='bn',formsMode=mode==='forms';
    threads.hidden=formsMode||mode==='perform';chosen=-1;displayed=null;lastRows=null;
    let main,head='<i>f</i> : <i>C</i> ⟶ ℙ¹',tail='deg <i>f</i> = '+(bn?work.m.d:2);
    if(bn){
      if(markModel!==work.model){markModel=work.model;branchMarks=B.ramification(markModel)}
      main='<i>f</i> = '+pencilFormula(work.m);
    }else if(formsMode){
      head='H⁰(<i>C</i>, <i>K</i><sub>C</sub>)';
      main=['H⁰(ℙ¹, <i>K</i>) = 0','<i>ω</i> = d<i>z</i>', '<i>ω</i>₁ = d<i>z</i> &nbsp; <i>ω</i>₂ = '+fractionBox('d<i>z</i>','<i>t</i>')][g];
      if(!g)head='<i>C</i> ≅ ℙ¹';
      tail='dim = '+g;
    }else{
      main=['<i>t</i> = ½(<i>w</i> + <i>w</i>⁻¹)','<i>t</i> = <i>q</i>(<i>z</i> − <i>c</i>/2)',
        '<i>t</i>² = '+fractionBox('<i>q</i>(<i>z</i>) − β','<i>q</i>(<i>z</i>) − 1')][g];
    }
    equation.innerHTML='<span class="map-type">'+head+'</span>'+sep+'<span class="map-rule">'+main+'</span>'+sep+
      '<span class="math-small">'+tail+'</span><span class="more-math" aria-hidden="true">+</span>';
    equation.setAttribute('aria-label','Explore the mathematics. '+(formsMode?'Holomorphic differentials, dimension '+g:'Pencil of degree '+(bn?work.m.d:2)+' on a curve of genus '+g));
    $('branch-stars').hidden=!bn||!branchMarks;
    if(bn&&branchMarks){
      const desc=branchMarks.length+' branch values. Toggle markers on the base sphere.';
      $('branch-count').textContent=branchMarks.length;
      $('branch-stars').title=desc;$('branch-stars').setAttribute('aria-label',desc);
    }
  }
  $('branch-stars').onclick=()=>{
    showBranches=!showBranches;press('branch-stars',showBranches);lastPaint=null;request();
  };
  function drawBranch(c,p,compact){
    const r=compact?3.15:4.15,near=p.face>=0;
    star(c,p,r+.15,page,true,near?1:.8);
    star(c,p,r,branchInk,false,near?1:.6);
    if(near)star(c,p,r*.36,branchInk);
  }
  // The pencil is represented by one line per preimage. These curves live
  // in the diagram plane, not in the domain or the target.
  function threadArt(pts,end,lit,indexes){
    if(threads.hidden||!right||!left)return;
    if(!layer||left!==layer.left||right!==layer.right){
      const a=leftEl.getBoundingClientRect(),b=rightEl.getBoundingClientRect();
      const dx=b.left-a.left,dy=b.top-a.top;
      const w=round(dx+right.w),h=left.h;
      if(w<1||h<1)return;
      // The links span both plots, so measure from their shared frame.
      const frame=threads.parentElement.getBoundingClientRect();
      threads.style.left=(a.left-frame.left)+'px';
      threads.style.top=(a.top-frame.top)+'px';threads.style.height=h+'px';
      threads.style.width=w+'px';threads.width=round(left.dpr*w);threads.height=round(left.dpr*h);
      const c=threads.getContext('2d');c.setTransform(left.dpr,0,0,left.dpr,0,0);c.lineCap='round';
      layer={c,dx,dy,left,right,w,h};
    }
    const {c,dx,dy,w,h}=layer;
    c.clearRect(0,0,w,h);
    const target={x:end.x+dx,y:end.y+dy};
    const order=pts.map((p,i)=>i).sort((i,j)=>pts[i].y-pts[j].y);
    const compact=w<550,trail=[];
    for(let n=0;n<pts.length;n++){
      const j=order[n],p=pts[j],index=indexes?.[j]??j,focus=chosen===index,col=voiceInk[index];
      const bend=(n-(pts.length-1)/2)/max(1,pts.length-1);
      const startX=p.x+min(compact?4.6:6.6,(target.x-p.x)*.08),endX=target.x-(compact?4.6:6.4);
      const mid=left.w+(dx-left.w)/2;
      const shoulder=h*(.5+.69*bend);
      const y1=.70*p.y+.30*shoulder+h*bend*.25;
      const y2=.83*shoulder+.17*target.y;
      const path=new Path2D();
      path.moveTo(startX,p.y);
      path.bezierCurveTo((startX+mid)/2,y1,mid,y2,endX,target.y);
      // Sample the visible links so the point labels can avoid them.
      if(indexes)for(let i=0;i<=64;i++){
        const t=i/64,u=1-t;
        const x=u**3*startX+3*u*u*t*(startX+mid)/2+3*u*t*t*mid+t**3*endX;
        if(x>left.w+12)break;
        trail.push({x,y:u**3*p.y+3*u*u*t*y1+3*u*t*t*y2+t**3*target.y});
      }
      const opacity=focus?1:chosen>=0?.15:lit(j)?.9:.35;
      if(!lit(j)&&!focus)c.setLineDash([2,4]);
      // A thin clearance keeps strands distinct at crossings.
      c.strokeStyle=page;c.globalAlpha=opacity*.94;c.lineWidth=focus?4:compact?2.2:3;c.stroke(path);
      c.strokeStyle=col;c.globalAlpha=opacity;c.lineWidth=focus?2.2:compact?.98:1.32;c.stroke(path);
      c.setLineDash([]);
      if(focus){star(c,p,compact?10:15,col,false,.95);star(c,target,compact?10:15,col,false,.75)}
    }
    c.globalAlpha=1;
    return trail;
  }
  function highlight(j){
    if(mode!=='bn'||chosen===j)return;
    chosen=j;lastPaint=null;request();
  }
  function selectTerm(e){
    const el=e.target.closest?.('[data-voice]');
    return el?Number(el.dataset.voice):-1;
  }
  ledger.onpointerover=e=>{if(e.pointerType!=='touch')highlight(selectTerm(e))};
  ledger.onpointerleave=()=>highlight(-1);
  ledger.onfocusin=e=>highlight(selectTerm(e));
  ledger.onfocusout=()=>highlight(-1);
  ledger.onclick=e=>{
    const j=selectTerm(e);if(j<0||!displayed)return;
    const n=displayed.notes[j];
    pauseIfNeeded();highlight(j);player.preview([n]);
    clearTimeout(chosenTimer);chosenTimer=setTimeout(()=>highlight(-1),1100);
  };
  function collectionOf(k,notes){
    const groups=[];
    for(const [j,p] of k.points.entries()){
      const found=groups.find(a=>len(a.p.vec,p.vec)<(k.mark?1e-4:1e-7));
      if(found&&k===probe){found.mult++;continue}
      groups.push({j,p,mult:1,name:symbol(groups.length,k===probe),note:pitchName(notes[j])});
    }
    return groups;
  }
  function chartExample(k,groups){
    if(probe){
      return '<p>You chose <i>r</i> on the right sphere. '+
        (Number.isFinite(k.r[0])?'The points on the left solve <i>f</i>(<i>t</i>, <i>u</i>) = <i>r</i>.':'The points on the left are the poles, where <i>f</i> takes the value ∞.')+
        ' Each distinct point supplies a pitch.</p>';
    }
    const {t,u}=k.anchor;
    return '<p>The melody note <strong>'+groups[0].note+'</strong> selects the point <i>M</i> on the left. The pencil <i>f</i> sends its two coordinates to one point <i>r</i> on the right sphere.</p>'+
      '<div class="math"><i>t</i> ≈ '+complex(t,4)+'<br><i>u</i> ≈ '+complex(u,4)+'<br><i>f</i>(<i>M</i>) ≈ '+complex(k.r,5)+'</div>'+
      '<p>Now solve <i>f</i>(<i>t</i>, <i>u</i>) = <i>r</i> backwards. In Full fiber the other '+(groups.length===2?'point gives':'points give')+
      ' the harmony ('+groups.slice(1).map(({note})=>'<strong>'+note+'</strong>').join(', ')+').</p>';
  }
  function chartDetails(model){
    const {m,A,S}=model;
    const poles=B.atTarget(model,[Infinity,0]);
    const positions=m.a.map((a,i)=>{
      const u=B.ordinate(model.base,poles[i],a);
      return '(<i>a</i>'+subscript(i)+', <i>u</i>'+subscript(i)+') ≈ ('+complex(a,4)+', '+complex(u,4)+')';
    }).join('<br>');
    const polynomial=c=>c.map((v,i)=>i?'('+complex(v,4)+')<i>t</i>'+(i===1?'':'<sup>'+i+'</sup>'):complex(v,4)).join(' + ');
    return '<p><i>t</i> and <i>u</i> are coordinates on the left surface. Usually one <i>t</i> gives two points, with opposite values of <i>u</i>. The term <i>uS</i> lets the pencil tell them apart.</p>'+
      '<p><i>A</i>, <i>B</i> and <i>S</i> are polynomials in <i>t</i>. The roots of <i>B</i> give the <i>t</i> coordinates of the poles, where <i>f</i> goes to ∞. <i>S</i> weights <i>u</i>, and <i>A</i> makes only the chosen point of each pair a pole.</p>'+
      '<details><summary>Why degree '+m.d+'? See the poles and polynomials</summary>'+
      '<p>Choose '+m.d+' points (<i>aᵢ</i>, <i>uᵢ</i>) as poles. Forma builds the denominator and chooses the polynomial <i>A</i> of degree below '+m.d+' by interpolation.</p>'+
      '<div class="math"><i>B</i>(<i>t</i>) = ∏ᵢ (<i>t</i> − <i>aᵢ</i>)<br><i>A</i>(<i>aᵢ</i>) = <i>uᵢ S</i>(<i>aᵢ</i>)</div>'+
      '<p>At the chosen point the numerator is 2<i>uᵢ S</i>(<i>aᵢ</i>) ≠ 0. At the opposite point (<i>aᵢ</i>, −<i>uᵢ</i>) the numerator vanishes, cancelling the simple zero of <i>B</i>. There are no other poles, so the degree is '+m.d+'.</p>'+
      '<p class="small-note">'+positions+'</p>'+
      '<p><i>A</i>(<i>t</i>) ≈ '+polynomial(A)+'</p><p><i>S</i>(<i>t</i>) '+(S.length===1?'= ':'≈ ')+polynomial(S)+'</p>'+
      '<p class="small-note">Open Pencil details to change a pole, its sign or an available coefficient of <i>S</i>.</p>'+
      '<button type="button" class="lab-button fit-pick" data-poles="show">Hear the poles over ∞</button></details>';
  }
  function inspectMath(){
    if(mode!=='bn'){hooks.guide();return}
    pauseIfNeeded();
    const k=probe||work.rows[whichBN()],ns=probe?probe.notes:work.notes[whichBN()];
    const g=F.g,m=work.m,d=m.d,groups=collectionOf(k,ns);
    const curve=['<i>t</i>² − 1','<i>t</i>³ − <i>t</i>','(<i>t</i>² − 1)(<i>t</i>² − β)(<i>t</i>² − γ)'][g];
    const actual=groups.map(({p,j,mult,name,note})=>{
      const v=window.Pencils.forward(work.model.base,p);
      return '<div class="point-row" style="--ink-point:'+voiceInk[j]+'"><em>'+(mult>1?mult:'')+name+'</em><span>'+complex(v,4)+'</span><strong>'+note+'</strong></div>';
    }).join('');
    const chips=branchMarks?branchMarks.map(({r,weight},i)=>'<button data-critical="'+i+'" title="Hear this fiber, ramification weight '+weight+'">'+complex(r,3)+'</button>').join(''):'';
    $('dialog-title').textContent='The pencil and its fiber';
    $('dialog-eyebrow').textContent='Genus '+g+' · Degree '+d;
    const body=$('dialog-content');
    const chart=m.kind==='chart';
    const formula=chart?'<i>f</i>(<i>t</i>, <i>u</i>) = '+fractionBox('<i>A</i>(<i>t</i>) + <i>uS</i>(<i>t</i>)','<i>B</i>(<i>t</i>)'):
      '<i>f</i> : <i>C</i> ⟶ ℙ¹ &nbsp; &nbsp; <i>f</i> = '+pencilFormula(m);
    body.innerHTML='<div class="math-sheet"><div class="sheet-map">'+formula+'</div>'+
      (chart?chartExample(k,groups):'<p>All the points in this fiber have the same image on the sphere. Their pitches form a chord. Select a term below the surface to hear one note.</p>')+
      '<div class="sheet-value">D<sub>r</sub> = f<sup>∗</sup>(r) &nbsp; · &nbsp; r '+(Number.isFinite(k.r[0])?'≈ ':'= ')+complex(k.r,5)+'</div>'+
      '<div class="point-row row-names"><span>Point</span><span>t coordinate</span><span>Pitch</span></div>'+actual+
      '<p class="small-note">'+(chart?'Select a term below the surface to hear one note.':probe?'These points lie over your selected value.':'M is the melody point. The remaining points supply the harmony.')+' Coordinates are rounded. Repeated points count with multiplicity.</p>'+
      '<h3>The curve</h3><div class="math"><i>u</i>² = '+curve+'</div>'+
      (g===2?'<p class="small-note">β = √2 − 1 &nbsp; · &nbsp; γ = 1/√2</p>':'')+
      (chart?chartDetails(work.model):m.kind==='lambda'?'<p>Here v = u/(t² − 1) and λ = '+complex(m.l,14)+'. At λ = ±1 a pole at infinity cancels, so the degree falls from four to three.</p>':m.kind==='square'?'<p>The two values ±√r each give a pair of points on the curve. At a branch value, count repeated points twice.</p>':'<p>The degree-two map projects to t. The two lifts coincide over a branch value.</p>')+
      '<h3>Ramification</h3><div class="math">deg R<sub>f</sub> = 2g + 2d − 2 = '+(2*g+2*d-2)+'</div>'+
      '<p>Riemann–Hurwitz counts ramification with multiplicity.'+(branchMarks?' Here '+branchMarks.length+' distinct branch values share that total. Choose a value to hear where points merge.':' The branch markers are hidden for this pencil because the numerical calculation is uncertain.')+'</p>'+
      (chips?'<div class="critical-list">'+chips+'</div>':'')+
      '<h3>Brill–Noether number</h3><div class="math">ρ(g,1,d) = 2d − g − 2 = '+rho(g,d)+'</div>'+
      '<p>This is the expected dimension of the family of degree-'+d+' pencils on a genus-'+g+' curve.</p></div>';
    $('modal').showModal();$('modal').scrollTop=0;
  }
  equation.onclick=inspectMath;
  $('dialog-content').addEventListener('click',e=>{
    const button=e.target.closest?.('[data-critical],[data-poles]');
    if(!button||mode!=='bn')return;
    if(button.dataset.poles==='show'){$('modal').close();inspectBN([Infinity,0]);return}
    const p=branchMarks?.[Number(button.dataset.critical)];
    if(p){$('modal').close();inspectBN(p.r)}
  });

  function makeBN(){
    probe=null;lastPaint=null;
    const ctx=B.context(F);
    if(!bnMap||bnGenus!==F.g){
      bnMap=B.defaultMap(F.g,bnMap?.d||4);bnGenus=F.g;param='a1';
    }
    if(staged){const result=staged;staged=null;return result}
    try{return B.realize(B.geometry(ctx,bnMap),bnStyle)}
    catch(err){
      hooks.say(err.message+' Restored the default pencil.');
      bnMap=B.defaultMap(F.g,bnMap.d);return B.realize(B.geometry(ctx,bnMap),bnStyle);
    }
  }
  let staged=null;
  function applyBN(m,style=bnStyle,sound=false){
    if(!m||mode!=='bn')return;
    try{staged=B.realize(m===work.m?work:B.geometry(work.ctx,m),style)}
    catch(err){hooks.say(err.message);bnControls(true);return false}
    if(m.kind!==bnMap.kind||m.d!==bnMap.d)param='a1';
    bnMap=m;bnStyle=style;
    compare(build);
    if(sound&&!player.playing)hearBN();
    return true;
  }
  const formatNotes=arr=>arr.map(pitchName).join('  ');
  const optionsBN=items=>items.map(([k,v])=>'<option value="'+k+'">'+v+'</option>').join('');
  function editBN(){
    const {kind,l,a,signs,coeff}=bnMap,general=kind==='chart',single=kind==='lambda';
    $('bn-params').hidden=!(single||general);
    $('bn-fixed').hidden=single||general;
    $('bn-fixed').textContent=kind==='square'?'Two conjugate pairs over ±√r':F.g===2?'The unique degree-two pencil':'A double cover of the sphere';
    if(!single&&!general)return;
    $('bn-param').hidden=!general;$('bn-lambda').hidden=general;
    const pole=general&&param.startsWith('a'),index=Number(param.slice(1));
    if(general){
      $('bn-param').innerHTML=optionsBN([...a.slice(1).map((x,i)=>['a'+(i+1),'Pole '+(i+1)]),...coeff.map((x,i)=>['s'+(i+1),'s'+(i+1)])]);
      $('bn-param').value=param;
    }
    $('bn-sign').hidden=!pole;
    if(pole)$('bn-sign').textContent=signs[index]>0?'+√H':'−√H';
    const [x,y]=single?l:pole?a[index]:coeff[index-1];
    $('bn-re').value=String(+x.toFixed(7));$('bn-im').value=String(+y.toFixed(7));$('bn-slider').value=String(x);
  }
  function changeBN(index,val){
    if(!Number.isFinite(val)||abs(val)>10){hooks.say('Choose a value from −10 to 10.');editBN();return}
    let m=JSON.parse(JSON.stringify(bnMap));
    delete m.sample;
    if(m.kind==='lambda'){
      m.l[index]=val;m=B.lambda(m.l);
    }else if(m.kind==='chart'){
      const i=Number(param.slice(1));
      if(index===2)m.signs[i]*=-1;
      else (param[0]==='a'?m.a[i]:m.coeff[i-1])[index]=val;
    }else return;
    applyBN(m,bnStyle,true);
  }
  const more=$('pencil-toggle'),fields=$('pencil-fields');
  more.onclick=()=>{
    fields.hidden=!fields.hidden;
    $('lab-tip').hidden=fields.hidden;
    more.setAttribute('aria-expanded',String(!fields.hidden));
  };
  function bnControls(on){
    $('lab-tip').hidden=on&&fields.hidden;
    $('app').classList.toggle('bn-on',on);
    $('current-t').hidden=on;$('bn-coordinate').hidden=!on;
    for(const id of ['bn-search','bn-tools','bn-notes','bn-editor'])$(id).hidden=!on;
    if(!on)return;
    for(const id of ['play-tools','divisor','fit-info'])$(id).hidden=true;
    const {kind,d}=bnMap,{both,complete,triads,count}=work.metrics;
    degrees.forEach((n,i)=>press('bn-'+n,d===i+2));
    const items=[];
    if(d===2)items.push(['pair','t']);
    if(F.g===2&&d===4)items.push(['square','t²']);
    if(F.g===2&&(d===3||d===4))items.push(['lambda','v + λt']);
    if(d>=F.g+1)items.push(['chart','Pole chart']);
    $('bn-family').innerHTML=optionsBN(items);$('bn-family').value=kind;$('bn-family').disabled=items.length===1;
    $('bn-style').value=bnStyle;
    $('bn-demo').hidden=!(F.g===2&&source.id==='op28-7');
    $('base-title').textContent='Base sphere';
    rightEl.setAttribute('aria-label','Tap the sphere to inspect a fiber. Enter plays the displayed chord.');
    $('lab-tip').textContent=(F.g===2?'Both handles '+both+' / '+count:'Attacks '+count)+'  ·  '+complete+' with distinct classes'+(d>=3?'  ·  '+triads+' with triads':'')+'  ·  Fit '+work.quality.toFixed(1);
    $('lab-tip').title='Counts use the full pitch classes, before octave choices or arranging. Open the guide for details.';
    editBN();
  }
  degrees.forEach((n,i)=>$('bn-'+n).onclick=()=>{
    if(bnMap.d!==i+2)applyBN(B.defaultMap(F.g,i+2),bnStyle,true);
  });
  $('bn-family').onchange=()=>{
    const d=bnMap.d,v=$('bn-family').value;
    applyBN(v==='chart'?B.chart(F.g,d):v==='square'?{d,kind:v}:B.defaultMap(F.g,d),bnStyle,true);
  };
  $('bn-style').onchange=()=>applyBN(bnMap,$('bn-style').value,true);
  $('bn-param').onchange=()=>{param=$('bn-param').value;editBN()};
  $('bn-sign').onclick=()=>changeBN(2,0);
  $('bn-slider').oninput=()=>{$('bn-re').value=$('bn-slider').value};
  $('bn-slider').onchange=()=>changeBN(0,Number($('bn-slider').value));
  for(const [i,id] of ['bn-re','bn-im'].entries()){
    $(id).onchange=()=>changeBN(i,$(id).value===''?NaN:Number($(id).value));
    $(id).onkeydown=e=>{if(e.key==='Enter')$(id).blur()};
  }
  function notesBN(i){
    const active=work.active.get(work.rows[i].b);
    return work.notes[i].filter((n,j)=>j===0||active?.has(n));
  }
  function hearBN(){
    if(player.playing)pauseIfNeeded();
    player.preview(probe?[...new Set(probe.notes)]:notesBN(whichBN()));
  }
  function stepBN(i){
    pauseIfNeeded();probe=null;
    const k=work.rows[(i+work.rows.length)%work.rows.length];
    hooks.seek(work.score.toTime(k.b));hearBN();request();
  }
  $('bn-prev').onclick=()=>stepBN(whichBN()-1);
  $('bn-next').onclick=()=>stepBN(whichBN()+1);
  $('bn-hear').onclick=()=>{if(probe){probe=null;request()}hearBN()};
  $('bn-demo').onclick=()=>{
    pauseIfNeeded();
    if(applyBN(B.lambda([.75,0]),'full'))stepBN(12);
  };
  function probeBN(e){
    const rect=rightEl.getBoundingClientRect();
    if(hypot(e.clientX-rect.left-right.w/2,e.clientY-rect.top-right.h/2)>.415*min(right.w,right.h))return;
    // Snap only inside the visible marker. Precision entry remains available via r.
    if(showBranches&&branchMarks?.length){
      const x=e.clientX-rect.left,y=e.clientY-rect.top;
      let best=null,d=right.w<240?8:10;
      for(const mark of branchMarks){
        const p=right.pr(sphere(mark.r)),dist=hypot(x-p.x,y-p.y);
        if(dist<d){best=mark;d=dist}
      }
      if(best){inspectBN(best.r);return}
    }
    inspectBN(right.pick(e));
  }
  function inspectBN(r){
    try{
      const points=B.atTarget(work.model,r);
      if(points.some(p=>!p.vec.every(Number.isFinite)))throw Error('Try another point on the base sphere.');
      const notes=points.map((p,i)=>{
        if(!Number.isFinite(p.tone))return p.tone>0?94:28;
        const n=round(p.tone),near=48+i*5;
        return n+12*round((near-n)/12);
      });
      const mark=branchMarks?.find(p=>len(sphere(p.r),sphere(r))<1e-8);
      // Repeated preimages have one pitch and one key attack.
      for(let j=0;j<points.length;j++){
        const earlier=points.findIndex(p=>len(p.vec,points[j].vec)<(mark?1e-4:1e-7));
        if(earlier>=0&&earlier<j)notes[j]=notes[earlier];
      }
      pauseIfNeeded();probe={points,notes,r,unit:sphere(r),mark};request();hearBN();
    }catch(err){hooks.say(err.message)}
  }
  $('bn-coordinate').onclick=()=>{
    const r=probe?.r||work.rows[whichBN()].r;
    $('bn-real').value=String(Number.isFinite(r[0])?+r[0].toFixed(9):0);
    $('bn-imag').value=String(Number.isFinite(r[1])?+r[1].toFixed(9):0);
    $('bn-fiber').showModal();
  };
  $('bn-back').onclick=()=>$('bn-fiber').close();
  $('bn-poles').onclick=()=>{$('bn-fiber').close();inspectBN([Infinity,0])};
  $('bn-value').onsubmit=e=>{
    e.preventDefault();
    const r=[Number($('bn-real').value),Number($('bn-imag').value)];
    if(r.every(x=>Number.isFinite(x)&&abs(x)<=10000)){$('bn-fiber').close();inspectBN(r)}
  };
  function paintBN(){
    const i=whichBN(),k=probe||work.rows[i],notes=probe?probe.notes:work.notes[i];
    const active=work.active.get(k.b),lit=j=>!!probe||j===0||active?.has(notes[j]);
    if(lastPaint?.k===k&&lastPaint.left===left&&lastPaint.right===right)return;
    lastPaint={k,left,right};
    left.clear();right.clear();
    const compact=left.w<300,curves=left.c,globe=right.c;
    // Ghosts show the sampled orbit of this particular pencil. A path on
    // the sphere is drawn only for adjacent score samples.
    const rs=work.rows,seen=new Set();
    let prev=null;
    for(const row of rs){
      const pt=right.pr(row.unit);
      if(prev&&rs.length<160)stroke(globe,prev,pt,muted,.12,.8);
      prev=pt;
      if(seen.has(row.anchor.key))continue;
      seen.add(row.anchor.key);
      star(globe,pt,compact?1.2:1.7,muted,true,pt.face>0?.53:.21);
      for(let j=0;j<row.points.length;j++){
        const point=left.pr(row.points[j].vec);
        star(curves,point,compact?.95:1.45,voiceInk[j],true,rs.length>100?.16:.29);
      }
    }
    const markers=showBranches&&branchMarks?branchMarks.map(m=>right.pr(sphere(m.r))):[];
    for(const marker of markers)drawBranch(globe,marker,compact);
    const rp=right.pr(k.unit);
    pointMark(globe,rp,ink,compact?3.6:5.2);
    // Keep the coordinate clear of branch values and incoming strands.
    const offset=compact?14:18;
    let label,cost=Infinity;
    for(const angle of [0,1,2,3,4,-1,-2,-3]){
      const x=rp.x+offset*sin(angle*PI/4),y=rp.y-offset*cos(angle*PI/4);
      const score=(x<8||y<10||x>right.w-8||y>right.h-10?500:0)+
        markers.filter(q=>hypot(q.x-x,q.y-y)<offset*.8).length*20+(angle<0?6:angle);
      if(score<cost){cost=score;label={x,y}}
    }
    tag(globe,label.x,label.y,'r',ink,compact?13:17);
    const pts=k.points.map(p=>left.pr(p.vec)),labels=[];
    const groups=collectionOf(k,notes);
    if(lastRows!==k)chosen=-1;
    const indexes=groups.map(a=>a.j);
    const trail=threadArt(indexes.map(j=>pts[j]),rp,i=>lit(indexes[i]),indexes)||[];
    for(const {j,mult,name} of groups){
      const p=pts[j],col=voiceInk[j];
      if(lit(j))pointMark(curves,p,col,compact?3.6:5.6);
      else{star(curves,p,5,page);star(curves,p,5,col,false,.94)}
      const text=(mult>1?mult:'')+name,scale=compact?14:20;
      let best=Infinity,at;
      for(const radius of [1.15,1.8,2.6])for(let h=0;h<12;h++){
        const angle=h*PI/6,x=p.x+sin(angle)*radius*scale,y=p.y-cos(angle)*radius*scale;
        const penalty=(x<scale||x>left.w-scale||y<11||y>left.h-11?1000:0)+
         labels.filter(v=>abs(x-v.x)<scale*1.9&&abs(y-v.y)<scale*1.1).length*100+
         (trail.some(v=>abs(v.x-x)<scale*.65&&abs(v.y-y)<scale*.51)?10:0)+
         pts.filter(v=>hypot((x-v.x)*.8,y-v.y)<scale*.99).length*50+radius+h*.01;
        if(penalty<best){best=penalty;at={x,y,j,text}}
      }
      labels.push(at);
      if(hypot(at.x-p.x,at.y-p.y)>1.25*scale)stroke(curves,p,at,col,.72,.9);
    }
    labels.forEach(a=>{
      const c=curves;
      c.font='italic '+(compact?14:18)+'px Georgia, serif';c.textAlign='center';c.textBaseline='middle';
      c.strokeStyle=page;c.lineWidth=4.2;c.strokeText(a.text,a.x,a.y);
      c.fillStyle=lit(a.j)?voiceInk[a.j]:muted;c.fillText(a.text,a.x,a.y);
    });
    if(lastRows!==k){
      lastRows=k;displayed={k,notes};
      ledger.dataset.terms=groups.length;
      ledger.innerHTML='<span class="fiber-equals">D<sub>r</sub> =</span>'+groups.map(({j,mult,name,note},i)=>{
        const desc=(mult>1?mult:'')+name,part=!i&&!probe?'Melody':'Point '+name;
        return (i?'<span class="fiber-plus">+</span>':'')+'<button data-voice="'+j+'" aria-label="Hear '+part+', '+note+'" style="--ink-point:'+voiceInk[j]+';opacity:'+(lit(j)?1:.59)+'" title="'+part+' · Play '+note+'"><em>'+desc+'</em><span>'+note+'</span></button>';
      }).join('');
    }
    ledger.title=probe?'Free fiber':formatNotes(notes)+' · '+(i+1)+' / '+rs.length;
    $('bn-coordinate').textContent='r '+(Number.isFinite(k.r[0])?'≈ ':'= ')+complex(k.r,compact?2:3);
    $('bn-hear').textContent=probe?'Back to score':'♫  '+(i+1)+' / '+rs.length;
    $('bn-hear').setAttribute('aria-label',probe?'Return to the score':'Hear attack '+(i+1)+' of '+rs.length);
  }
  function mapName(m){
    if(m.kind==='pair')return 't';
    if(m.kind==='square')return 't²';
    if(m.kind==='lambda'){
      if(m.l[1]===0){const l=m.l[0];return l===0?'v':'v '+(l<0?'−':'+')+' '+(abs(l)===1?'':num(abs(l)))+'t'}
      return 'v + ('+complex(m.l)+')t';
    }
    return m.sample?'Pole chart '+m.sample:'Pole chart';
  }
  const dialogBN=$('bn-dialog');
  let results=[],stamp=0;
  const rho=(g,d)=>2*d-g-2;
  const scoreFields={consonance:'Consonance',motion:'Voice leading',harmony:'Score harmony',style:'Style'};
  function evaluateBN(m){
    const geo=B.geometry(work.ctx,m),res=window.BNVoices.arrange(source,geo.rows,'solo');
    return {m,metrics:B.measures(geo.rows),quality:res.score,breakdown:res.breakdown};
  }
  function resultRow(o,bench){
    const btn=document.createElement('button'),{metrics:x,breakdown:y,m}=o;
    const detail=Object.keys(y).map(key=>scoreFields[key]+' '+round(y[key])).join('  ·  ')+(m.d>=4?'  ·  Backing triads '+x.residual:'');
    btn.className='bn-result'+(bench?' bn-comparison':'');
    const label=mapName(m);
    const extras=(bench||F.g===2?'<span>'+x.both+'</span>':'')+'<span>'+x.complete+'</span><span>'+x.triads+'</span>';
    btn.innerHTML='<span class="bn-mapname">'+label+'</span>'+extras+'<strong>'+o.quality.toFixed(1)+'</strong>'+(bench?'':'<small>'+detail+'</small>');
    btn.title=detail;
    btn.onclick=()=>{
      dialogBN.close();
      applyBN(m,bnStyle,true);
    };
    return btn;
  }
  function resultLabels(){
    const label=document.createElement('div');
    label.className='bn-result bn-columns';
    label.innerHTML='<span>Pencil</span>'+(F.g===2?'<span>Both</span>':'')+'<span>Distinct</span><span>Triads</span><span>Fit</span>';
    return label;
  }
  function rankBN(){
    const goal=$('bn-goal').value;
    const compareBy=o=>o.breakdown[goal]??o.metrics[goal]??o.quality;
    const ranked=results.slice().sort((a,b)=>compareBy(b)-compareBy(a)||b.quality-a.quality);
    $('bn-results').replaceChildren(resultLabels(),...ranked.map(o=>resultRow(o,false)));
  }
  function searchBN(){
    const {d}=bnMap,serial=++stamp,options=B.candidates(F.g,d),total=options.length;
    $('bn-kicker').textContent='Genus '+F.g+'  ·  Degree '+d+'  ·  ρ = '+rho(F.g,d);
    $('bn-heading').textContent='Find pencils';
    $('bn-caption').textContent=source.title+'  ·  '+work.rows.length+' attacks. '+(F.g===2?'Both counts fibers on both handles. ':'')+'Distinct counts fibers with no repeated pitch class. Triads counts fibers containing a major or minor triad. Backing triads exclude the melody.';
    dialogBN.classList.toggle('bn-handles',F.g===2);
    const bench=$('bn-bench');
    bench.hidden=F.g!==2;
    if(F.g===2){
      const heading=document.createElement('h3');heading.textContent='Compare five pencils';
      const choices=[B.defaultMap(2,2),{kind:'square',d:4},B.lambda([1,0]),B.lambda([.5,0]),B.lambda([.75,0])];
      const rows=[];
      for(const m of choices){try{rows.push(resultRow(evaluateBN(m),true))}catch(err){/* Omit singular maps. */}}
      bench.replaceChildren(heading,resultLabels(),...rows);
    }
    $('bn-rank-title').textContent='Degree '+d;
    $('bn-goal').disabled=total===1;
    $('bn-results').replaceChildren();
    results=[];let i=0;
    $('bn-progress').textContent='Comparing '+total+' pencils…';
    dialogBN.showModal();
    function batch(){
      if(serial!==stamp||!dialogBN.open)return;
      const stop=performance.now()+24;
      do{
        const m=options[i++];
        try{results.push(evaluateBN(m))}catch(err){/* Omit singular maps. */}
      }while(i<total&&performance.now()<stop);
      $('bn-progress').textContent=total===1?'The hyperelliptic pencil is unique up to a change of base coordinate.':i<total?'Tested '+i+' of '+total+'…':results.length+' valid pencils in a sample of '+total+'. Select any row to hear it.';
      if(i<total)setTimeout(batch,0);else rankBN();
    }
    setTimeout(batch,0);
  }
  $('bn-goal').onchange=rankBN;
  $('bn-search').onclick=searchBN;
  $('bn-close').onclick=()=>dialogBN.close();
  dialogBN.onclick=e=>{if(e.target===dialogBN)dialogBN.close()};
  function infoBN(){
    const {m,metrics:x,breakdown:y}=work;
    const g=F.g,d=m.d;
    const chart=m.kind==='chart'?'<details><summary>Current pole coordinates</summary><p>'+m.a.map((p,i)=>'a'+i+' = '+complex(p,6)+' ('+(m.signs[i]>0?'+':'−')+'√H)').join('<br>')+'<br>S(t) = 1'+m.coeff.map((p,i)=>' + ('+complex(p,6)+')t<sup>'+(i+1)+'</sup>').join('')+'</p></details>':'';
    return '<p>At each attack Forma keeps one note from the score, the highest new right-hand note or, if there is none, the lowest new left-hand note. That note is the blue point M on C. Open <strong>Pencil details</strong> to inspect the fit or adjust the parameters of the current pencil.</p>'+
      '<p class="math">r = f(M) &nbsp; · &nbsp; Dᵣ = M + P₁ + … + P<sub>d−1</sub></p>'+
      '<p>The fine colored lines show which points map to the same value r. Choose a term of the divisor to hear its pitch. Red circles mark branch values. Tap a circle to see points merge, or open the equation to choose a branch value by number.</p>'+
    '<p><strong>Full fiber</strong> plays one voice per point, counted with multiplicity. A triad needs three distinct pitch classes. With four points you can hear a triad beneath a separate melody. Doublings, collisions and dissonances can all occur.</p>'+
      '<p><strong>Arranged</strong> selects compatible companions with rhythms and dynamics for this composer. <strong>Melody solo</strong> keeps just the anchor line. Hollow points stay visible when silent. Each point determines a pitch class. Octaves are chosen for smooth motion.</p>'+
      '<p>Tap the base sphere to audition a free fiber, or select the value of r to enter exact coordinates or hear the poles over ∞. Press <strong>Back to score</strong> or Play to return. Drag the surface to rotate. Small dots mark sampled positions and fine lines join adjacent base samples. The display steps on the score attacks.</p>'+
      '<h3>'+mapName(m)+' · degree '+d+'</h3>'+
      '<p>For '+x.count+' attacks, '+x.complete+' fibers have distinct pitch classes, '+x.triads+' include a major or minor triad, and '+x.residual+' include a triad among the companions alone.</p>'+
      (g===2?'<p>Both handles are occupied at '+x.both+' attacks. This compares the two sides of the waist of this rendering, excluding the seam. The involution for t preserves each open half in this model. The pencil t² adds the pair above −t, but can repeat pitch classes.</p>'+
      '<p class="math">u² = (t² − 1)(t² − β)(t² − γ)<br>β = √2 − 1 &nbsp; · &nbsp; γ = (1 + β)/2<br>v = u / (t² − 1)</p>'+
      '<p>The map v + λt has degree four. At λ = 1 or −1 the pole at one of the two points at infinity cancels, so the degree drops to three. Open Pencil details and change Re or Im to move through this family.</p>':'')+
      '<h3>Explore G¹<sub>'+d+'</sub>(C)</h3>'+
      '<p class="math">ρ = 2d − g − 2 = '+rho(g,d)+'</p>'+
      '<p>For d ≥ g + 1 the pole chart fixes one pole, moves the other d − 1 and varies d − g − 1 coefficients of S. Toggle ±√H to choose the lift of a pole. A pole collision or a zero of S can make these coordinates fail.</p>'+
      '<p class="math">u² = H(t) = '+['t² − 1','t³ − t','(t² − 1)(t² − β)(t² − γ)'][g]+'<br>f = (A + uS) / B &nbsp; · &nbsp; B = ∏(t − aᵢ)</p>'+
      '<p>Here S(0) = 1 and A is the polynomial of degree below d interpolating A(aᵢ) = uᵢ S(aᵢ). This cancels the conjugate poles. The solver divides (A − rB)² − HS² by B, removes the known melody root, then lifts the other roots to C.</p>'+chart+
      '<h3>How the fit is scored</h3>'+
      '<p>Find pencils ranks a reproducible finite sample for this score and degree. The fit is a listening heuristic. Strong beats carry extra weight. The four components for this pencil are</p>'+
      '<p>'+Object.keys(y).map((key,i)=>scoreFields[key]+' &nbsp; '+y[key].toFixed(1)+' &nbsp; × '+[35,25,25,15][i]+'%').join('<br>')+'</p>'+
      '<p>Consonance checks simultaneous intervals. Voice leading favors small steps. Score harmony rewards pitches heard in the same beat and gives partial credit for other scale tones. Style rewards contrary motion for Bach, thirds, sixths and steps for Mozart, and common tones and varied textures for Chopin. Beethoven favors clear bass motion, Debussy favors open and added tones, and Rachmaninoff favors octave weight and broad spacing.</p>';
  }

  function request(){if(!raf&&enabled)raf=requestAnimationFrame(()=>{raf=0;paint()})}
  function resize(){
    if(!enabled||!F)return;
    left=plate(leftEl,F.g,cam,lMesh,false);right=plate(rightEl,0,baseCam,rMesh,true);
    // Resizing clears both canvases. Restore them even when animation frames are deferred.
    paint();
  }
  function home(){
    cam={...defaults[F.g],zoom:.96};
    baseCam=mode==='perform'?{...music.camera}:{yaw:-.48,tilt:.26,roll:-.14,zoom:.88};flipped=false;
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
        const color=base?colors[1]:colors[j];
        let last;
        for(let l=0;l<=n;l++){
          const u=pr(base?arc(a.unit,b.unit,l/n):a.samples[l][j].vec);
          if(l){
            const alpha=ratio*(u.face>0?.94:.48);
            stroke(c,last,u,color,alpha,w<400?1.5:2.08);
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
        star(c,q,base?2.6:2.2,base?ink:colors[j],true,q.face>0?.92:.55);
      }
    }
  }
  function paint(){
    if(!enabled||!left||!right||!work||!F)return;
    if(mode==='bn'){paintBN();return}
    if(mode==='forms'){paintForms();return}
    const current=live?live.engine:work;
    const {knots}=current;
    const b=live?max(0,player.liveTime*source.bpm/60):work.score.toBeat(t);
    const state=bare||atBeat(F,knots,b);
    const {unit,points,keys}=state;
    let ram=state.ram||len(points[0].vec,points[1].vec)<1e-6;
    for(const panel of [left,right]){
      panel.clear();
      if(mode==='perform'&&panel===right)plotRails(right,current.bank,knots[state.at].ch);
      if(!bare)drawTrail(panel,knots,state,panel===right);
    }
    const rc=right.c;
    if(mode==='perform'){
      performStatus(knots[state.at],b);
      showInput(right,unit,b,current.line);
    }
    if(mode!=='perform')for(const b of F.branches){
      const p=right.pr(sphere(b));
      star(rc,p,5,page,true,.92);star(rc,p,4.1,branchInk,false,p.face<0?.59:1);
      star(rc,p,1.55,branchInk);
    }
    if(bare&&bare.trail.length){
      let last;
      for(const v of bare.trail){
        const pt=right.pr(sphere(v));if(last)stroke(rc,last,pt,ink,.88,2.1);last=pt;
      }
    }
    const here=right.pr(unit);pointMark(rc,here,ink,4.6);
    if(right.w>220)tag(rc,max(10,min(right.w-10,here.x+14)),max(10,min(right.h-10,here.y-13)),'t',ink,15);
    const marks=points.map(p=>left.pr(p.vec)),c=left.c;
    if(mode!=='perform')threadArt(ram?marks.slice(0,1):marks,here,()=>true);
    if(!ram)stroke(c,marks[0],marks[1],ink,.16,.85);
    for(let j=0;j<(ram?1:2);j++){
      const a=marks[j];pointMark(c,a,ram?branchInk:colors[j],5.5);
      const side=ram||marks[0].y<=marks[1].y?1:-1;
      let y=a.y+(j===0?-20:20)*side;
      if(y<10||y>left.h-10)y=a.y+(j===0?20:-20)*side;
      tag(c,max(14,min(left.w-14,a.x)),y,ram?'2P':j?'Q':'P',ram?branchInk:colors[j],14);
    }
    $('P').textContent=ram?'2P':'P';$('second').hidden=ram;$('plus').hidden=ram;
    const noteLabel=p=>mode==='perform'&&source.id==='op28-4'?pitchName(p).replace('E♭','D♯'):pitchName(p);
    $('keyP').textContent=noteLabel(keys[0]);$('keyQ').textContent=noteLabel(keys[1]);
    $('current-t').textContent='t = '+complex(state.t,right.w<250?2:3);
    const struck=bare?[0,1]:knots[state.at].played;
    $('keyP').style.opacity=struck.includes(0)||ram?'1':'.48';$('keyQ').style.opacity=struck.includes(1)?'1':'.48';
  }
  function pathText(){
    if(mode==='bn'||mode==='draw'||mode==='perform'||mode==='forms')return;
    const speed=num(work.average*player.rate,2);
    const label=(mode==='compose'?'After '+source.catalogue+' · '+work.bars+' bars':work.knots.length+' onsets')+' · '+speed+' rad/s mean';
    if($('path-context').textContent!==label)$('path-context').textContent=label;
  }
  function describe(){
    for(const k of ['bn','forms','perform','compose','draw','source'])press('route-'+k,mode===k);
    const perform=mode==='perform';
    $('app').classList.toggle('performing',perform);
    $('app').classList.toggle('drawing',mode==='draw');
    $('perform-tools').hidden=!perform;
    $('hear-take').hidden=!perform;$('fit-info').hidden=perform||mode==='forms';
    $('recall').hidden=!perform||!take;
    $('recall').textContent=example?'My take':'Example';
    $('hear-take').textContent=example?'Play example':'Replay take';
    $('backing').checked=backing;$('paths').checked=paths;
    $('base-title').textContent=perform?'Play here':'Base sphere';
    rightEl.setAttribute('aria-label',perform?'Perform. Hold and glide to play. Keyboard users can press Enter to start or stop and use arrows to move.':'Draw on the parameter sphere, or press Enter for coordinate fields.');
    $('draw-tools').hidden=mode!=='draw';$('play-tools').hidden=mode==='draw'||perform||mode==='forms';
    $('new-music').hidden=mode!=='compose';$('play-both').checked=both;
    $('fit-info').textContent='Fit '+F.hits+' / '+F.pairs.length;
    $('surface-title').textContent=shapes[F.g];$('surface-genus').textContent='g = '+F.g;
    $('lab-tip').textContent=mode==='draw'?(manual.orbit?'One turn swaps P and Q. Try 0.5× to follow the exchange.':manual.path.length===1?'Drag on the base sphere to record a melody. Red circles mark branch values.':'Play replays your drawing. Drag again to replace it.'):
      mode==='source'?'Each onset projects one score note to t. Drag on the sphere to make your own path.':'Drag on the base sphere to compose. Red circles mark branch values.';
    if(perform){
      $('lab-tip').textContent=example?'Hold and glide on the sphere. Sienna paths follow the chord. Release to finish.':'Play again or switch composers to hear your gesture in a new style.';
    }
    $('studio-surface').value=String(F.g);
    formControls(mode==='forms');bnControls(mode==='bn');pathText();setEquation();
  }
  function build(){
    bare=null;
    const choice=mode==='draw'?manual:seed;
    if(mode==='bn'){work=makeBN()}else if(mode==='forms'){work=formWork()}else if(mode==='perform'){
      work=music.replay(F,visibleLine(),backing);work.example=example;
    }else work=realize(F,mode,choice,both);
    describe();t=0;
    hooks.bind(work.score);
  }
  function load(s,g=surface){
    cancelLive();path=null;strokeInput=null;source=s;surface=g;
    if(g===2&&route==='custom'){
      try{forms.integrate(custom,2,startSheet)}
      catch(err){route='duet';hooks.say('This drawing touches a branch point. Showing Two turns on the double torus.')}
    }
    if(!fits.has(modeKey()))fits.set(modeKey(),graph(s,g));
    F=fits.get(modeKey());seed=variants.get(s.id)||0;
    manual=drawn.get(modeKey())||{path:orbit(F,0),orbit:true};
    const select=$('branch');
    select.innerHTML=F.branches.map((b,i)=>'<option value="'+i+'">Branch '+complex(b)+'</option>').join('');
    select.value=String(manual.branch??0);
    work=null;lMesh=makeMesh(F.g);home();build();
  }
  function setEnabled(value){
    enabled=value;$('app').classList.toggle('lab-on',enabled);
    press('original',!enabled);press('studio',enabled);$('lab').hidden=!enabled;
    if(!enabled){cancelLive();path=null;strokeInput=null;$('app').classList.remove('drawing','performing','forms-on','bn-on')}
  }
  function setMode(next){
    if(!enabled||next===mode)return;
    cancelLive();path=null;strokeInput=null;
    const adjust=mode==='perform'||next==='perform'||next==='bn'||mode==='bn';
    mode=next;both=mode!=='compose';
    if(adjust){work=null;home()}
    build();
  }
  function listen(path,around=false,sound=false){
    manual={path,orbit:around,branch:+$('branch').value};drawn.set(modeKey(),manual);
    mode='draw';both=true;build();
    if(sound&&!player.playing)player.preview([...new Set(work.knots[0].keys)]);
  }
  function pauseIfNeeded(){if(player.playing)hooks.pause()}
  $('original').onclick=()=>{if(enabled){setEnabled(false);hooks.reload()}};
  $('studio').onclick=()=>{if(!enabled){setEnabled(true);hooks.reload()}};
  for(const k of ['bn','forms','perform','compose','source','draw'])$('route-'+k).onclick=()=>setMode(k);
  $('fit-info').onclick=()=>hooks.guide();
  $('play-both').onchange=()=>{
    const beat=work.score.toBeat(player.position),playing=player.playing;
    if(playing)hooks.pause();both=$('play-both').checked;build();hooks.seek(work.score.toTime(beat));
    if(playing)hooks.play();
  };
  $('new-music').onclick=()=>{seed++;variants.set(source.id,seed);build()};
  $('download').onclick=()=>{
    const out=window.FormaMidi.encode(work.events,work.score.tempi.map(([b,v])=>[b,v*player.rate]),work.title,work.score.meter);
    const a=document.createElement('a');a.download='Forma-'+source.id+'-g'+F.g+'-'+mode+(mode==='bn'?'-d'+work.m.d+'-'+work.style:'')+(mode==='forms'?'-'+route+(F.g===2&&startSheet===-1?'-opposite':''):'')+(mode==='compose'?'-'+(seed+1):'')+(hooks.rubato() ? '-rubato-'+hooks.rubato() : '')+'.mid';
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
    if(e.button!==0||path||live||strokeInput||!right)return;
    if(mode==='bn'){probeBN(e);return}
    if(mode==='forms'){
      const box=squareBox(right),rect=rightEl.getBoundingClientRect();
      const x=e.clientX-rect.left-box.x,y=e.clientY-rect.top-box.y;
      if(min(x,y)<-2||max(x,y)>box.side+2)return;
      pauseIfNeeded();rightEl.setPointerCapture(e.pointerId);
      strokeInput={id:e.pointerId,line:[]};addPoint(e);return;
    }
    const rect=rightEl.getBoundingClientRect(),x=e.clientX-rect.left,y=e.clientY-rect.top;
    if(mode==='perform'){
      if(hypot(x-right.w/2,y-right.h/2)>min(right.w,right.h)*.46)return;
      rightEl.setPointerCapture(e.pointerId);
      begin(atPointer(e),e.pointerId);return;
    }
    const branch=F.branches.find(t=>{const p=right.pr(sphere(t));return hypot(x-p.x,y-p.y)<8});
    if(branch){pauseIfNeeded();$('branch').value=F.branches.indexOf(branch);listen([branch],false,true);return}
    if(hypot(x-right.w/2,y-right.h/2)>min(right.w,right.h)*.44)return;
    pauseIfNeeded();bare=null;rightEl.setPointerCapture(e.pointerId);path={id:e.pointerId,line:[]};draw(e,true);
  });
  rightEl.addEventListener('pointermove',e=>{
    if(strokeInput&&strokeInput.id===e.pointerId){addPoint(e);return}
    if(live&&live.id===e.pointerId){changeGesture(atPointer(e));return}
    draw(e);
  });
  function done(e){
    if(strokeInput&&strokeInput.id===e.pointerId){completeStroke(e);return}
    if(live&&live.id===e.pointerId){
      if(e.type==='pointerup')changeGesture(atPointer(e));
      stop();return;
    }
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
    if(mode==='bn'){if(e.key==='Enter'){e.preventDefault();hearBN()}return}
    if(mode==='forms'){
      if(e.key==='Enter'){e.preventDefault();$('forms-path').focus()}
      return;
    }
    if(keyboardPlay(e))return;
    if(e.key==='Enter'){e.preventDefault();setMode('draw');$('real-part').focus()}
  });
  function guide(){
    if(mode==='bn')return infoBN();
    if(mode==='forms')return formInfo();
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
    ][window.Recital.pieces.indexOf(source)]||source.tip||source.note;
    const projected=F.route.map(k=>sphere(k.t));
    const unique=new Set(projected.map(v=>v.map(x=>round(x*1e7)).join(','))).size;
    const long=projected.slice(1).filter((v,j)=>inner(v,projected[j])<1e-8).length;
    const distance=scoreDistance(F);
    const span=[8,8,4,12,8,3,6,12,9,6,4,8][window.Recital.pieces.indexOf(source)];
    const returns=projected.slice(span).filter((v,j)=>len(v,projected[j])<1e-7).length;
    const memory=returns?' In '+returns+' of '+(projected.length-span)+' comparisons, t returns to the same position after '+span+' attacks.':'';
    const performanceGuide=mode==='perform'?'<h3>Perform with '+source.catalogue+'</h3><p>'+work.bank.style.description+'</p>'+
      '<p><strong>Press and glide</strong> on the right sphere. Moving up favors a higher register. Faster strokes can add smaller note values. Hold still to sustain while the accompaniment carries the beat. Release to hear a cadence. For keyboard playing, focus the sphere, press Enter and use the arrow keys. Press Enter again to finish.</p>'+
      '<p><strong>Sienna paths</strong> are images of constant-pitch curves for the current chord. Blue paths show other scale tones. Paths can overlap. The hollow marker follows your hand. The solid t follows a nearby path, balancing distance, pitch contour and the preceding note. Strong beats favor chord tones.</p>'+
      '<p>The darker note of the divisor supplies the melody. A separate piano arrangement supplies the accompaniment. Turn it off to hear the lifted melody alone. Switch composers or pieces to reinterpret the same gesture, measured in sixteenths. Use Replay take to listen again and MIDI to keep it. Your last gesture stays available until you reload.</p>':'';
    return performanceGuide+'<p>Choose a point <strong>t</strong> on the base sphere ℙ¹. Its inverse image on the curve C is a degree-two divisor Dₜ = P + Q. In Draw, red marks show the '+F.branches.length+' branch values. At one of them P and Q coincide, so Dₜ = 2P and the piano strikes once.</p>'+
    '<h3>Listen to the pencil</h3><p><strong>Score path</strong> projects the highest right-hand attack at each onset, or the lowest left-hand attack if only the left hand enters. Shorter great-circle arcs join these samples on ℙ¹, with a fixed perpendicular direction for antipodes. <strong>Scores</strong> plays the original transcription.</p>'+
    '<p><strong>Compose</strong> writes a new eight-bar passage from the rhythm and articulation of '+source.catalogue+' with new motifs and harmony. Each anchor projects to t and the piano plays a selection of its lifted notes. Enable <strong>Play both points</strong> to hear every dyad.</p>'+
    '<p><strong>Draw</strong> records a stroke on the sphere. Flip to reach the far side. Playback samples the stroke at equal spherical distances on a regular pulse. Visit a branch value or orbit it once to see P and Q swap. The speed menu changes the travel time.</p>'+
    '<h3>What the score suggests</h3><p>'+pieces+'</p><p>The commonest onset gap is '+fraction(F.step)+' of a quarter note ('+F.reps+' of '+(F.attacks.length-1)+' gaps). The '+F.route.length+' projected attacks visit '+unique+' distinct positions on ℙ¹. Of the '+(F.route.length-1)+' moves, '+long+' cover at least a quarter of a great circle.'+memory+'</p><p>At 1× speed the path travels '+num(distance,1)+' radians on the unit sphere, averaging '+num(distance/source.duration,2)+' rad/s over the piece. These distances depend on the chosen coordinate t.</p>'+
    '<p><span class="hit">'+F.hits+' of '+F.pairs.length+' pairs</span> coincide with complete fibers. At each attack I compare the lowest left and highest right notes still sounding, using their original positions. Each unchanged pair counts once. '+fitMethod+' The resulting music is a geometric reharmonization.</p>'+
    '<h3>The map</h3><p class="math">'+formula+'</p><p>'+descr+'</p><p>Branch values are '+F.branches.map(z=>complex(z,5)).join(', ')+'.</p>'+
    '<h3>From points to keys</h3><p>Pitch labels show the last sampled fiber. Darker labels indicate the notes being played. On the source sphere, log radius determines pitch, capped at MIDI 28 and 94 at the extremes. On the other surfaces a point determines pitch modulo an octave. Forma rounds to a semitone and chooses a register near the current voice. At a double point it plays one note. The surface moves continuously. The piano samples it at attack times.</p>'+
    '<p><a href="'+source.source+'" target="_blank" rel="noopener noreferrer">'+source.title+' · '+source.catalogue+'</a></p>';
  }
  function scoreDistance(fit){
    return fit.route.slice(1).reduce((sum,k,i)=>sum+Math.acos(max(-1,min(1,inner(sphere(k.t),sphere(fit.route[i].t))))),0);
  }
  new ResizeObserver(resize).observe(leftEl);new ResizeObserver(resize).observe(rightEl);
  setEnabled(true);
  return {load,guide,home,resize,stop,get live(){return !!live},get enabled(){return enabled},
    get work(){return work},get mode(){return mode},
    retime(score){work.score=score;t=player.position},
    update(time){if(mode==='bn'&&(player.playing||time!==t))probe=null;t=time;if(enabled&&work){pathText();paint()}}};
}
window.Studio={create};
})();
