(()=>{
'use strict';
const $=id=>document.getElementById(id),list=s=>[...document.querySelectorAll(s)];
const {player,pieces}=window.Recital,{scene}=window.Surfaces;
const {min,max,floor,round}=Math;
const composers=[
  {name:'Bach',full:'Johann Sebastian Bach',taste:'Arpeggios & imitation'},
  {name:'Mozart',full:'Wolfgang Amadeus Mozart',taste:'Steps & dance rhythms'},
  {name:'Chopin',full:'Frédéric Chopin',taste:'Singing lines & chords'},
  {name:'Beethoven',full:'Ludwig van Beethoven',taste:'Turns & triplets'},
  {name:'Debussy',full:'Claude Debussy',taste:'Color & open intervals'},
  {name:'Rachmaninoff',full:'Sergei Rachmaninoff',taste:'Bells & march rhythms'}
];
const shapes=['Riemann sphere','Elliptic curve','Double torus'];
const icons={
  help:'<circle cx="12" cy="12" r="9.3"/><path d="M9.4 9a2.7 2.7 0 1 1 4.2 2.3c-1.2.7-1.6 1.2-1.6 2.3M12 17h.01"/>',
  expand:'<path d="M9 4H4v5m11-5h5v5M4 15v5h5m6 0h5v-5"/>',
  shrink:'<path d="M4 9h5V4m6 0v5h5M4 15h5v5m6 0v-5h5"/>',
  down:'<path d="m6 9 6 6 6-6"/>',
  keyboard:'<rect x="2" y="5" width="20" height="14" rx="2"/><path d="M5.5 9h.1m3.1 0h.1m3.1 0h.1m3.1 0h.1m3.1 0h.1M5.5 12h.1m3.1 0h.1m3.1 0h.1m3.1 0h.1m3.1 0h.1M8 15.4h8"/>',
  tempo:'<path fill="currentColor" stroke="none" d="M14.5 1h1.8v15a5 4-28 1 1-1.8-3z"/>',
  close:'<path d="M6 6l12 12M18 6 6 18"/>',
  play:'<path fill="currentColor" stroke="none" d="M6 4.5q0-2.3 2-1.1l12.1 7.3q2 1.3 0 2.6L8 20.6q-2 1.2-2-1.1z"/>',
  pause:'<rect x="5" y="3.8" height="16.4" width="5" rx="1.1" fill="currentColor" stroke="none"/><rect x="14" y="3.8" height="16.4" width="5" rx="1.1" fill="currentColor" stroke="none"/>',
  next:'<path d="M5 5.5q0-1.6 1.5-.8L16 11q1.3 1 0 2l-9.5 6.3q-1.5.8-1.5-.8z" fill="currentColor" stroke="none"/><path d="M18.6 5v14" stroke-width="2.5"/>',
  previous:'<path d="M19 5.5q0-1.6-1.5-.8L8 11q-1.3 1 0 2l9.5 6.3q1.5.8 1.5-.8z" fill="currentColor" stroke="none"/><path d="M5.4 5v14" stroke-width="2.5"/>',
  sound:'<path d="M11 4.5 6 9H2.5v6H6l5 4.5zM15 8a5.3 5.3 0 0 1 0 8m3-11a9.6 9.6 0 0 1 0 14"/>',
  muted:'<path d="M11 4.5 6 9H2.5v6H6l5 4.5zM16 10l5 5m0-5-5 5"/>',
  repeat:'<path d="M3 11V9a4 4 0 0 1 4-4h12m-3-3 3 3-3 3m5 5v2a4 4 0 0 1-4 4H5m3-3-3 3 3 3"/>',
  reset:'<path d="M3.5 10a8.5 8.5 0 1 1 1.7 7M3.5 4.8v5.4h5.4"/>',
  type:'<path d="M2 18 8 5l6 13M4.5 13h7m6-2.5c2.2-1.3 4.5-.8 4.5 1.7V18m0-4.3c-4.1-.7-6.8 1.7-4.7 3.7 1.3 1.1 3.7.5 4.7-.5"/>',
  spin:'<path d="M19 4c-3 1-8 8-10 13-1.2 3-.7 4.7.9 4.4 2.5-.4 8.1-8.2 9.9-13.6 1-2.9.9-4.5-.8-3.8Z" transform="translate(-2 -1)"/><path d="M19 16c1.4-.7 3-2 3-3.5C22 9 15.7 8 12 8S2 9.5 2 12.5c0 2 2.5 3.5 6.5 4.1m-2.8-3 3.1 3.1L5 19"/>',
  orbit:'<circle cx="12" cy="12" r="8.5"/><ellipse cx="12" cy="12" rx="11.5" ry="4" transform="rotate(-34 12 12)"/>',
  rotate:'<path d="M8 8 4 6l1-4M4 6a9 9 0 1 1-1 10M4 6c7-1.2 15 5.5 16 11"/>',
};
const svg=name=>'<svg viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="1.65" stroke-linecap="round" stroke-linejoin="round" aria-hidden="true">'+icons[name]+'</svg>';
const icon=(id,name)=>$(id).querySelector('i').innerHTML=svg(name);
list('[data-i]').forEach(e=>e.innerHTML=svg(e.dataset.i));
const getPressed=el=>el.getAttribute('aria-pressed')==='true';
const press=(el,value)=>el.setAttribute('aria-pressed',String(value));
const toggle=el=>{press(el,!getPressed(el));return getPressed(el)};
const clock=t=>floor(t/60)+':'+String(floor(t%60)).padStart(2,'0');
const clamp=(x,a,b)=>max(a,min(b,x));
const compact=matchMedia('(max-width:900px)');
let idx=0,current,composer,genus=2,repeat=false,anim=0,noticeTimer,lastVolume=.78,dragging=false,wasPlaying=false;
let studio;
const lastPiece=composers.map((_,g)=>pieces.findIndex(p=>p.group===g));
const model=scene($('surface'),()=>{
  $('drag-hint').classList.add('gone');
  if(getPressed($('spin'))){press($('spin'),false);model.spin(false)}
});
function say(text){
  $('notice').textContent=text;$('notice').hidden=false;clearTimeout(noticeTimer);
  noticeTimer=setTimeout(()=>$('notice').hidden=true,2300);
}
function makeCollection(){
  const el=$('composers');el.replaceChildren();
  composers.forEach((c,i)=>{
    const btn=document.createElement('button');btn.className='row composer';
    btn.innerHTML='<span class="name">'+c.name+'</span>';
    btn.title=c.full+' · '+c.taste;
    btn.onclick=()=>choose(lastPiece[i]);press(btn,i===current.group);el.appendChild(btn);
  });
  makePieces($('pieces'));
}
function makePieces(target){
  target.replaceChildren();
  pieces.forEach((s,i)=>{
    if(s.group!==current.group)return;
    const btn=document.createElement('button');btn.className='piece row';press(btn,i===idx);
    btn.innerHTML='<span><span>'+s.title+'</span><small>'+s.catalogue+'</small></span>';
    btn.onclick=()=>{if($('modal').open)$('modal').close();if(idx!==i)choose(i)};
    target.appendChild(btn);
  });
}
function heading(){
  if(compact.matches){
    const btn=document.createElement('button');btn.setAttribute('aria-label',current.title+', choose a piece');
    btn.innerHTML=current.title+'<i>'+svg('down')+'</i>';btn.onclick=()=>openDialog('tracks');$('title').replaceChildren(btn);
  }else $('title').textContent=current.title;
}
// The source score remains the reference at every setting. Never apply the
// next percentage to an already modified tempo map.
const timingPresets={original:0,light:30,natural:60,expressive:100};
const timing=$('timing'),panel=$('rubato-panel'),amount=$('rubato');
let written,depth=60,currentPhrase=null,plotted=-1;
const nuances=[
  'A light lift through the middle keeps the counterpoint moving.',
  'A small lift between strong beats gives the melody a dance pulse.',
  'High notes get a little space. The melody eases into the end of each phrase.',
  'The pulse stays firm through the middle and broadens near a cadence.',
  'Give sustained notes room and let the intervening notes move forward.',
  'Give the melody weight at its peaks and let the phrase settle.'
];
function phraseHere(){
  const beat=current.toBeat(player.position),phrases=window.Recital.phrasing(written);
  return phrases.find(v=>beat<v.to-1e-6)||phrases.at(-1);
}
function showTiming(){
  if(panel.hidden||!written)return;
  const phrase=phraseHere();
  if(!phrase)return;
  const {from,to,cells,barNo,last}=phrase;
  const graphX=b=>3+262*(b-from)/(to-from);
  const graphY=w=>31+depth*w;
  if(phrase!==currentPhrase||plotted!==depth){
    currentPhrase=phrase;plotted=depth;
    $('timing-bars').textContent=barNo===last?'Bar '+last:'Bars '+barNo+'–'+last;
    $('timing-replay-label').textContent=from?'Replay from bar '+barNo:'Replay from start';
    const bars=[];
    for(let j=barNo;j<last;j++)bars.push('M'+graphX(written.pickup+j*written.beats)+' 4V58');
    $('timing-bars-grid').setAttribute('d',bars.join(' '));
    const path=cells.map(({b,w},i)=>(i?'L':'M')+graphX(b).toFixed(2)+' '+graphY(w).toFixed(2));
    path.push('L265 '+graphY(cells.at(-1).w).toFixed(2));
    $('timing-curve').setAttribute('d',path.join(' '));
    $('rubato-hint').textContent=studio.live?'The pulse stays steady under your hand. Rubato shapes the ending and replay.':composer.name+' · '+nuances[current.group]+(studio.enabled&&studio.mode==='perform'?' Live gestures keep a steady pulse.':'');
  }
  const beat=clamp(current.toBeat(player.position),from,to);
  const k=max(0,cells.findLastIndex(c=>c.b<=beat));
  const cell=cells[k],next=cells[k+1];
  const mix=next?(beat-cell.b)/(next.b-cell.b):0;
  $('timing-head').setAttribute('cx',graphX(beat));
  $('timing-head').setAttribute('cy',graphY(cell.w+mix*((next?.w??cell.w)-cell.w)));
  $('timing-play').textContent=player.playing?'Pause':'Play';
}
function showDepth(value){
  $('timing-amount').textContent=value+'%';
  amount.setAttribute('aria-valuetext',value?value+' percent rubato':'Original timing');
  for(const [name,n] of Object.entries(timingPresets))press($('timing-'+name),n===value);
}
function setTiming(value){
  if(studio.live)return;
  depth=clamp(round(value),0,100);
  amount.value=depth;
  showDepth(depth);
  $('rubato-value').textContent=depth?depth+'%':'Off';
  current=window.Recital.rubato(written,depth/100);
  player.retime(current);
  if(studio.enabled)studio.retime(current);else model.retime(current);
  makeWave();sync();tick();
}
function timingOpen(open){
  panel.hidden=!open;
  $('rubato-control').setAttribute('aria-expanded',String(open));
  if(open){currentPhrase=null;showDepth(depth);showTiming()}
}
$('rubato-control').onclick=()=>timingOpen(panel.hidden);
$('timing-close').onclick=()=>{timingOpen(false);$('rubato-control').focus()};
document.addEventListener('pointerdown',e=>{if(!panel.hidden&&!timing.contains(e.target))timingOpen(false)});
document.addEventListener('focusin',e=>{if(!panel.hidden&&!timing.contains(e.target))timingOpen(false)});
for(const [name,n] of Object.entries(timingPresets))$('timing-'+name).onclick=()=>setTiming(n);
// Preview the number while dragging, then change playback once at release.
amount.oninput=()=>showDepth(+amount.value);
amount.onchange=()=>setTiming(+amount.value);
$('timing-play').onclick=playPause;
$('timing-replay').onclick=()=>{
  const phrase=phraseHere();if(!phrase||studio.live)return;
  player.seek(current.toTime(phrase.from));display();if(!player.playing)start();
};

function bind(score,split=null){
  written=score;currentPhrase=null;
  current=window.Recital.rubato(written,depth/100);
  if(studio.enabled)studio.work.score=current;
  score=current;
  if(split===null)player.setScore(score);else player.finishLive(score,split);
  $('byline').textContent=composer.full+(studio.enabled?'  ·  '+pieces[idx].catalogue:'');
  heading();
  $('catalogue').textContent=studio.enabled?(studio.mode==='bn'?'Brill–Noether':studio.mode==='forms'?'Differentials':studio.mode==='perform'?(studio.work.example?'Example':'Your take'):studio.mode==='source'?'Score path':studio.mode==='compose'?'Original variation':'Your path'):current.catalogue;
  $('meter').textContent=current.meter;
  $('length').textContent=clock(round(current.duration));$('seek').max=current.duration;
  document.title=current.title+' · '+composer.name+' — Forma';
  if(!studio.enabled)setSurface(genus);
  makeWave();sync();tick();
}
function choose(i){
  idx=(i+pieces.length)%pieces.length;
  const source=pieces[idx];composer=composers[source.group];lastPiece[source.group]=idx;
  if(studio.enabled){
    model.spin(false);press($('spin'),false);
    player.setHand(0,true);player.setHand(1,true);
    list('[data-hand]').forEach(el=>press(el,true));
    studio.load(source,genus);
  }else bind(source);
  makeCollection();
}
function setSurface(g){
  genus=g;$('geometry').value=String(g);$('geo-name').textContent=shapes[g];$('genus').textContent='Genus '+g;
  $('surface').setAttribute('aria-label',composer.name+', '+current.title+'. '+shapes[g]+', genus '+g+'. Blue marks the left hand and sienna the right. Use arrow keys to rotate, plus or minus to zoom.');
  $('score-equation').innerHTML='<span class="math-small">g = '+g+'</span><span class="diapason"></span><span class="score-rule">'+guide[g][3]+'</span><span class="more-math" aria-hidden="true">+</span>';
  model.set(current,g);model.update(player.position,player.playing,player.enabled);
}
$('geometry').onchange=()=>setSurface(+$('geometry').value);
compact.addEventListener('change',heading);

// A dynamics preview. Each column is a time bin of decaying note envelopes.
const wave=$('wave'),seek=$('seek');
let waveCtx,width,height,amplitudes=[];
function makeWave(){
  width=wave.clientWidth;height=wave.clientHeight;if(!current||!width||!height)return;
  const ratio=min(2,window.devicePixelRatio||1);
  wave.width=round(width*ratio);wave.height=round(height*ratio);
  waveCtx=wave.getContext('2d');waveCtx.scale(ratio,ratio);
  const n=max(20,floor(width/(width<450?3.3:4))),hop=current.duration/n;
  const energy=Array(n).fill(0);
  for(const e of current.notes){
    for(let j=floor(e.t/hop);j<n&&j*hop<e.end+.38;j++){
      const d=max(0,j*hop-e.t);
      energy[j]+=(e.v/78)**2.65*Math.exp(-1.55*d-9*max(0,j*hop-e.end));
    }
  }
  const peak=max(1,...energy);
  amplitudes=energy.map(v=>.075+.90*(v/peak)**.72);
  drawWave(player.position);
}
function drawWave(t){
  if(!waveCtx||!width)return;
  const c=waveCtx,f=clamp(t/current.duration,0,1),n=amplitudes.length;
  c.clearRect(0,0,width,height);c.lineCap='round';c.lineWidth=width<450?1.3:1.55;
  for(let i=0;i<n;i++){
    const x=(i+.5)*width/n,a=amplitudes[i]*height*.39;
    c.beginPath();c.moveTo(x,height*.5-a);c.lineTo(x,height*.5+a);c.strokeStyle=x<f*width?'#155c81':'#a0acb2';c.stroke();
  }
  c.fillStyle='#222a31';c.fillRect(clamp(f*width-1,0,width-2),height*.055,2,height*.89);
}
new ResizeObserver(makeWave).observe(wave);
function hint(e){
  const rect=wave.getBoundingClientRect(),x=clamp(e.clientX-rect.left,0,rect.width),t=x/rect.width*current.duration;
  const m=current.bar(t);$('peek').hidden=false;
  $('peek').textContent=clock(t)+'  ·  '+(m?'Bar '+m:'Pickup');$('peek').style.left=clamp(x,18,rect.width-18)+'px';
}
seek.onpointermove=hint;seek.onpointerleave=()=>{$('peek').hidden=true};
seek.onpointerdown=e=>{dragging=true;wasPlaying=player.playing;if(wasPlaying)player.pause();hint(e)};
function finishSeeking(){
  if(!dragging)return;
  dragging=false;$('peek').hidden=true;if(wasPlaying)start();
}
window.addEventListener('pointerup',finishSeeking);window.addEventListener('pointercancel',finishSeeking);
seek.oninput=()=>{player.seek(+seek.value);display()};
function display(){
  const t=player.position;
  seek.value=t;$('time').textContent=clock(t>=current.duration?round(t):t);
  const m=current.bar(t);
  $('bar').textContent=m?'Bar '+m+' / '+current.bars:'Pickup';
  seek.setAttribute('aria-valuetext',clock(t)+', '+(m?'bar '+m:'pickup')+' of '+current.bars);
  $('bpm').textContent=round(current.bpmAt(t)*player.rate)+' bpm';
  if(studio.enabled)studio.update(t);else model.update(t,player.playing,player.enabled);
  drawWave(t);showTiming();
}
function sync(){
  const active=player.playing,verb=active?'Pause':'Play';
  $('app').classList.toggle('playing',active);$('play').title=verb+' (Space)';
  $('play').setAttribute('aria-label',verb);icon('play',active?'pause':'play');
}
function tick(){
  cancelAnimationFrame(anim);
  if(player.playing&&player.position>=current.duration-.0005){
    if(repeat)player.seek(0);else{player.pause();player.seek(current.duration);sync()}
  }
  display();if(player.playing)anim=requestAnimationFrame(tick);
}
player.onAudioError=recording=>{
  say(recording?'Recording without sound. Lift your finger and tap Play.':'Audio paused. Tap Play again or open Forma in Safari.');
  sync();tick();
};
async function start(){
  await player.play();
  sync();tick();
}
function playPause(){if(studio.live)return;if(player.playing){player.pause();sync();tick()}else start()}
$('play').onclick=playPause;$('next').onclick=()=>choose(idx+1);$('prev').onclick=()=>choose(idx-1);
$('repeat').onclick=()=>{repeat=toggle($('repeat'));say(repeat?'Repeat on':'Repeat off')};
$('speed').onchange=()=>{player.setRate(+$('speed').value);$('speed-text').textContent=player.rate+'×';display()};
function setVolume(v){
  const el=$('volume');el.value=v;el.style.setProperty('--level',round(100*v)+'%');player.setVolume(v);
  if(v>0)lastVolume=v;
  icon('mute',v===0?'muted':'sound');$('mute').setAttribute('aria-label',v===0?'Unmute':'Mute');$('mute').title=(v===0?'Unmute':'Mute')+' (M)';
}
$('volume').oninput=e=>setVolume(+e.target.value);$('mute').onclick=()=>setVolume(+$('volume').value>0?0:lastVolume);
list('[data-hand]').forEach(el=>el.onclick=()=>{
  const h=+el.dataset.hand;
  if(!player.enabled[1-h]&&player.enabled[h]){
    player.setHand(1-h,true);press(list('[data-hand]')[1-h],true);
  }
  player.setHand(h,toggle(el));display();
});
$('labels').onclick=()=>model.setLabels(toggle($('labels')));
$('spin').onclick=()=>{model.spin(toggle($('spin')));$('drag-hint').classList.add('gone')};
$('reset').onclick=()=>{press($('spin'),false);model.spin(false);model.reset()};
$('expand').onclick=()=>{
  const focus=toggle($('expand'));
  $('app').classList.toggle('focus',focus);icon('expand',focus?'shrink':'expand');
  $('expand').title=focus?'Exit focus mode (F)':'Focus mode (F)';
  $('expand').setAttribute('aria-label',focus?'Exit focus mode':'Focus mode');
};
const guide=[
  ['The Riemann sphere','Time runs around the equator over two bars. Higher pitches lie farther north. A note an octave higher keeps its longitude and moves toward the north pole.','For a fraction f of the two-bar window and MIDI pitch p, use the complex coordinate below, then apply inverse stereographic projection.','w = exp((p − 64)/13 + 2πi f)'],
  ['An elliptic curve','Time runs around the central hole. Pitch runs around the tube, with twelve semitones per turn. Notes an octave apart share a pitch position.','On the flat torus ℂ/(ℤ + iℤ), let f be the fraction of a half-bar and p the MIDI pitch. Paths follow the shorter pitch interval, with ties going down. In bars 1–32 of BWV 846, 8f is integral. Every note then lies in the 24-torsion subgroup because 24z is a lattice point. The final three bars each use a full turn.','z = f + i p/12   (mod ℤ + iℤ)'],
  ['A genus-two surface','The left hand traces one handle and the right hand traces the other. The notes in a bar wrap around each handle. Turning around its tube traces the twelve pitch classes.','Start with a torus with angular coordinates u for time and v for pitch. Take both square roots below. The roots meet at two simple branch points where u = π and cos v = 0. This double cover has Euler characteristic 2 · 0 − 2 = −2, hence genus two. The two signs of the square root separate the hands away from the branch points. The display stretches the imaginary axis and uses height 0.30 sin v.','w² = 1 + (1 + 0.44 cos v) eⁱᵘ']
];
const moments=[
  'Compare bars 1 and 19 on the elliptic curve. The same eight-note figure returns an octave lower. Both figures draw the same loop.',
  'On the elliptic curve, watch the first seven notes. The left hand echoes them two beats later, an octave lower, retracing the same path.',
  'Listen for the repeated notes in the opening. On the sphere they stay at the same latitude while the rhythm carries them east.',
  'The three beats of the minuet divide each bar into thirds. Follow the bass around the lower part of the sphere.',
  'On the double torus, watch the repeated left-hand chords beneath the longer right-hand notes. At bar 23 both hands fall silent.',
  'The opening pickup belongs to the right hand. Listen for the large chord at the start of bar 12, when nine notes sound together.'
];
function openDialog(kind){
  const dialog=$('modal'),body=$('dialog-content');
  $('dialog-eyebrow').textContent=kind==='tracks'?composer.full:'Forma';
  $('dialog-title').textContent=kind==='tracks'?'Choose a piece':kind==='keys'?'Keyboard shortcuts':'How it works';
  body.replaceChildren();
  if(kind==='tracks')makePieces(body);
  else if(kind==='guide'&&studio.enabled){
    $('dialog-title').textContent=studio.mode==='bn'?'One melody, many pencils':studio.mode==='forms'?'Hearing the differentials':studio.mode==='perform'?'Perform with '+composer.name:'The pencil on '+composer.name+'’s surface';
    body.innerHTML=studio.guide();
  }else if(kind==='keys'){
    for(const [what,key] of [['Play or pause','Space'],['Seek five seconds','←   →'],['Previous or next piece','[   ]'],['Mute or unmute','M'],['Show note names','N'],['Rotate automatically','R'],['Reset the view','0'],['Focus mode','F'],['Close or exit focus','Esc']]){
      const line=document.createElement('div');line.className='shortkey';line.innerHTML='<span>'+what+'</span><kbd>'+key+'</kbd>';body.appendChild(line);
    }
  }else{
    const [heading,description,math,formula]=guide[genus];
    body.innerHTML='<p>Each point is a note. The <strong style="color:var(--left)">left hand</strong> plays in blue and the <strong style="color:var(--right)">right hand</strong> in sienna. Rings mark notes as they sound. Lines connect successive notes. Chord tones are linked in pitch order. Labels use a simplified spelling for sharps and flats.</p>'+
    '<h3>'+heading+'</h3><p>'+description+'</p>'+
    '<p>Genus counts handles. The composer and surface can be selected independently. In Scores the original notes stay fixed when you change surfaces.</p>'+
    '<h3>Listen for this</h3><p>'+(current.tip||moments[idx]||'Try isolating one hand and listening for a recurring figure.')+'</p>'+
    '<h3>Explore</h3><p>Drag to rotate and pinch or scroll to zoom. Select a hand to hear the other part alone. Click the waveform to jump to a bar. Use the next and previous buttons to move through the complete collection.</p>'+
    '<details><summary>The mathematics</summary><p>'+math+'</p><p class="math">'+formula+'</p><p>Fixed angle offsets set the viewing orientation. A pickup shares the first time window. The lines interpolate between notes and add no sound.</p></details>'+
    '<details><summary>Score and performance</summary><p>'+current.title+' · '+current.catalogue+'</p><p>'+current.note+' '+(current.performance||'')+'</p><p>Forma synthesizes a piano locally. Dynamics, articulation and tempo are interpretive.</p><p>'+current.credit+'</p><p><a href="'+current.source+'" target="_blank" rel="noopener noreferrer">View the source score</a></p></details>';
  }
  if(kind==='guide')body.insertAdjacentHTML('beforeend','<h3>Rubato</h3><p>Open Rubato beside the tempo. Try Original and then Expressive, replaying the same phrase each time. The blue line rises when the player moves faster than the original and falls when it lingers. Each phrase returns to the original time at its end. The speed menu changes the pace of the entire piece.</p>');
  dialog.showModal();dialog.scrollTop=0;
}
$('guide').onclick=()=>openDialog('guide');
$('score-equation').onclick=()=>{
  openDialog('guide');
  const details=$('dialog-content').querySelector('details');
  details.open=true;details.scrollIntoView?.({block:'nearest'});
};$('shortcuts').onclick=()=>openDialog('keys');
$('close').onclick=()=>$('modal').close();$('modal').onclick=e=>{if(e.target===$('modal'))$('modal').close()};
document.addEventListener('keydown',e=>{
  if(!panel.hidden&&e.key==='Escape'){
    e.preventDefault();timingOpen(false);$('rubato-control').focus();return;
  }
  if(e.metaKey||e.ctrlKey||e.altKey||$('modal').open||$('bn-dialog').open||$('bn-fiber').open||e.target.tagName==='SELECT')return;
  if(studio.live){if(e.key==='Escape')studio.stop();return}
  if(e.target.type==='number'||e.target.type==='checkbox'||e.target.type==='range'&&e.target!==seek)return;
  if(e.target.tagName==='INPUT'&&['ArrowLeft','ArrowRight','ArrowUp','ArrowDown'].includes(e.key))return;
  if(e.key===' '&&e.target.tagName==='BUTTON')return;
  const fn={' ':playPause,'[':()=>choose(idx-1),']':()=>choose(idx+1),
    arrowleft:()=>{player.seek(player.position-5);display()},
    arrowright:()=>{player.seek(min(current.duration-.01,player.position+5));display()},
    n:()=>{if(!studio.enabled)$('labels').click()},f:()=>$('expand').click(),m:()=>$('mute').click(),r:()=>{if(!studio.enabled)$('spin').click()},
    '0':()=>studio.enabled?studio.home():$('reset').click(),'?':()=>openDialog('keys'),escape:()=>{if(getPressed($('expand')))$('expand').click()}
  }[e.key.toLowerCase()];
  if(fn){e.preventDefault();fn()}
});
function pauseForBackground(){
  studio.stop();player.pause();sync();tick();
}
window.addEventListener('pagehide',pauseForBackground);
document.addEventListener('visibilitychange',()=>{if(document.hidden)pauseForBackground()});
studio=window.Studio.create({
  bind,say,rubato:()=>depth,setGenus:g=>{genus=g},play:start,guide:()=>openDialog('guide'),reload:()=>choose(idx),
  pause:()=>{player.pause();sync();tick()},
  seek:t=>{player.seek(t);display()}
});
choose(Math.max(0,pieces.findIndex(s=>s.id==='op28-7')));
$('startup-note').hidden=true;
})();
