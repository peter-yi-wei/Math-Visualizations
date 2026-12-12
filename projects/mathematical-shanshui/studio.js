(() => {
'use strict';
const $=id=>document.getElementById(id), all=q=>[...document.querySelectorAll(q)];
const frame=document.querySelector('.frame'),handle=document.querySelector('.sun-handle'),canvas=$('scroll'),haze=$('haze'),guide=$('guide');
const {clamp,palettes,render,rand,noise,fogProfile}=window.landscape;
const init={source:'y^2 = x^5 - x + 1',angle:25,offset:0,height:.71,roughness:.62,mist:.45,trees:.66,palette:0,seed:187,sunX:.314,sunY:.216};
const sliders={height:$('height'),roughness:$('roughness'),mist:$('mist'),trees:$('treesCount')};
let info,selected='ridge',math=false,solo=false,singing=false,pending=0,full,notifier,activeDrag=null,signature='',pointer=.56,cache=null;
const reduced=matchMedia('(prefers-reduced-motion: reduce)');
function unpack(hash){
 if(!hash)return {...init};
 if(!hash.startsWith('c2:'))return {...init};
 const i=hash.indexOf(':',3),s=hash.slice(3,i).split(',').map(Number),source=decodeURIComponent(hash.slice(i+1));
 if(i<0||!source||s.length!==10||s.some(x=>!Number.isSafeInteger(x)))throw Error('This scene code is incomplete.');
 return {source,seed:clamp(s[0],1,9999999),palette:clamp(s[1],0,3),height:clamp(s[2]/100),roughness:clamp(s[3]/100),
 mist:clamp(s[4]/100),trees:clamp(s[5]/100),sunX:clamp(s[6]/1000,.06,.94),sunY:clamp(s[7]/1000,.095,.51),
 angle:clamp(s[8],0,360),offset:clamp(s[9],-80,80)}
}
let state={...init},prepared=Curve.prepare(state.source);
function sceneHash(){
 const s=state;return '#c2:'+[s.seed,s.palette,...Object.keys(sliders).map(k=>Math.round(s[k]*100)),Math.round(s.sunX*1000),Math.round(s.sunY*1000),s.angle,s.offset].join(',')+':'+encodeURIComponent(s.source);
}
function problem(msg=''){
 $('curveInput').setAttribute('aria-invalid',!!msg);
 $('curveError').hidden=!msg;$('curveError').textContent=msg?msg+' The previous painting is still shown.':'';
}
function adopt(next){
 try{
   const model=Curve.prepare(next.source);
   const geo=Curve.sample(model,next.angle,next.offset);
   state=next;prepared=model;cache=geo;problem();
   $('curveInput').value=state.source;sync();paint();return true
 }catch(e){problem(e.message||'Could not resolve that curve.');return false}
}
function loadScene(key){
 try{return adopt(unpack(key))}catch(e){problem('Could not open that scene.');return false}
}
function profile(quick){
 if(cache&&cache.A===prepared.A&&cache.theta===Math.PI*state.angle/180&&cache.offset===state.offset/100&&(quick||cache.N===800))return cache;
 return cache=Curve.sample(prepared,state.angle,state.offset,quick)
}
function displayInput(i,value,unit){
 i.value=value;i.parentNode.querySelector('output').textContent=unit;setInput(i)
}
function putStats(){
 const stats=Curve.stats(prepared);
 $('stats').replaceChildren(...stats.map(t=>{let a=document.createElement('span');a.textContent=t;return a}));
 $('seedText').textContent=stats[0];
 $('stats').title=prepared.cover?.warning||'Generic sheets of the projection to x';
}
function drawMap(el,g,small=false,probeT=null){
 const box=el.getBoundingClientRect(),w=box.width,h=box.height;if(!w||!h)return;
 el.width=Math.ceil(2*w);el.height=Math.ceil(2*h);
 const c=el.getContext('2d');c.scale(2,2);
 let R=Math.min(w*.44,h*.45)/Math.max(1,Math.hypot(1,Math.max(...g.offsets.map(Math.abs)))*.94),red='#b13923',ink='#173933';
 const X=a=>w/2+R*(a[0]-g.center[0])/g.scale,Y=a=>h/2-R*(a[1]-g.center[1])/g.scale;
 const line=(x,y,x1,y1,color,stroke)=>{c.strokeStyle=color;c.lineWidth=stroke;c.beginPath();c.moveTo(x,y);c.lineTo(x1,y1);c.stroke()};
 const dot=(x,y,r,fill,stroke)=>{
   c.beginPath();c.arc(x,y,r,0,Math.PI*2);c.fillStyle=fill;c.fill();c.strokeStyle=stroke;c.lineWidth=1.3;c.stroke();
 };
 c.font='italic 13px Georgia,serif';c.fillStyle='#69736e';
 line(9,h/2,w-12,h/2,'#c6ccc5',.85);line(w/2,5,w/2,h-5,'#c6ccc5',.85);
 c.fillText('Re',w-23,h/2-6);c.fillText('Im',w/2+5,14);
 c.strokeStyle='#bac6bd';c.lineWidth=1;c.setLineDash([2,4]);c.beginPath();c.arc(w/2,h/2,R,0,Math.PI*2);c.stroke();c.setLineDash([]);
 for(let j=0;j<g.offsets.length;j++){
   const a=Curve.at(g,-1,g.offsets[j]),b=Curve.at(g,1,g.offsets[j]);
   line(X(a),Y(a),X(b),Y(b),j===2?red:'#60776f80',j===2?1.9:1.2);
 }
 for(const pt of g.cover?.points||[])if(pt.ram>0)dot(X(pt.x),Y(pt.x),small?3.4:4.2,ink,'#fffdf5');
 if(probeT!==null){let x=Curve.at(g,probeT);dot(X(x),Y(x),4.3,red,'#fffdf5')}
}
function labelSheet(s){
 return s.n+' '+(s.n===1?'sheet':'sheets')
}
function sampleText(){
 if(!info||!math||selected==='trees')return;
 const g=info.geo,a=Curve.probe(g,pointer);
 $('readout').textContent='x = '+Curve.complex(a.x)+'    ·    '+(Number.isFinite(a.speed)?'speed '+Curve.fmt(a.speed):'exceptional fiber');
}
let surfaceView=null,orbitDrag=null,meshFrame=0;
function refreshSurface(){
 if(!$('surfaceBox').open)return;
 const a=+$('sAngle').value,h=+$('sOffset').value;
 displayInput($('sAngle'),a,a+'°');displayInput($('sOffset'),h,(h/100).toFixed(2));
 setInput($('orbit'));
 // Keep the same coefficient array so rotating does not solve the mesh again.
 const geo=surfaceView={...prepared,theta:a*Math.PI/180,offset:h/100,offsets:[-.57,.32,0,-.245,.59].map(v=>v+h/100)};
 cancelAnimationFrame(meshFrame);meshFrame=requestAnimationFrame(()=>{
   if(!$('surfaceBox').open)return;
   drawMap($('atlas'),geo);
   try{
    const ok=window.paintSurface($('riemann'),geo,Number($('orbit').value)*Math.PI/180);
    if(!ok)throw Error();
    $('meshText').textContent='The red lines lift the central slice to the sheets. Height compresses Re(y) with an arctangent. Points differing in Im(y) can overlap. This numerical patch omits ambiguous joins.';
   }catch{
     const el=$('riemann');el.getContext('2d').clearRect(0,0,el.width,el.height);
     $('meshText').textContent='The local mesh could not be resolved for this equation. Try rescaling x or y.'
   }
 });
}
function openSurface(){
 if($('curveInput').value.trim()!==state.source){
   if(!adopt({...state,source:$('curveInput').value.trim()}))return;
   saveScene()
 }
 const c=prepared.cover;
 $('surfaceEq').textContent=state.source+'   ·   '+Curve.stats(prepared).join('  ·  ');
 $('pointsList').hidden=!c||c.uncertain||!c.branchCount;$('pointsList').open=false;
 $('list').textContent='';
 let msg='The five lines are sampled in the affine x-plane. The red line generates the main ridge.';
 if(prepared.certificate){
   const z=prepared.certificate;
   msg='The projective closure is smooth of degree '+z.d+'. Its genus is (d − 1)(d − 2)/2 = '+z.genus+'. The branch set is not computed.';
   if(z.p){
     $('pointsList').hidden=false;
     $('pointsList').querySelector('summary').textContent='Smoothness certificate';
     $('list').textContent='The degree-'+z.k+' part of the Jacobian ideal has full rank '+z.rank+' modulo '+z.p+'. Its maximal minor remains nonzero over ℚ, so the partial derivatives have no common projective zero over ℂ.'
   }
 }else if(!c)msg+=' The genus and branch set were not certified for this plane model.';
 else if(c.genus!=null){
   msg='Riemann–Hurwitz gives 2g − 2 = −2 × '+c.n+' + '+c.totalRam+', so g = '+c.genus+'. ';
   msg+=c.infinityRam?'The value at infinity contributes '+c.infinityRam+' to ramification.':'There is no ramification over infinity.';
 }
 if(c?.warning)msg+=' '+c.warning;
 $('theorem').textContent=msg;
 $('mapKey').textContent='Five slices in the x-plane centered at '+Curve.complex(prepared.center)+'. The circle has radius '+Curve.fmt(prepared.scale)+'.'+(c?.points.some(p=>p.ram>0)?' Dots mark finite branch values.':'');
 if(c&&!c.uncertain){
   $('pointsList').querySelector('summary').textContent='Branch values';
   const pts=c.points.filter(p=>p.ram>0).map(p=>Curve.complex(p.x)+'  (e = '+p.index+')');
   if(c.infinityRam)pts.push('∞  (e = '+c.infinityIndex+')');
   $('list').textContent=pts.join('  ·  ');
 }
 $('sAngle').value=state.angle;$('sOffset').value=state.offset;$('surfaceBox').showModal();refreshSurface();
}
$('surface').onclick=openSurface;
for(let key of ['sAngle','sOffset','orbit'])$(key).oninput=refreshSurface;
$('riemann').onpointerdown=e=>{orbitDrag=[e.clientX,Number($('orbit').value)];$('riemann').setPointerCapture(e.pointerId)};
$('riemann').onpointermove=e=>{if(!orbitDrag)return;$('orbit').value=((orbitDrag[1]+(e.clientX-orbitDrag[0])*.67+3780)%360)-180;refreshSurface()};
$('riemann').onlostpointercapture=()=>{orbitDrag=null};
$('apply').onclick=()=>{
 const next={...state,angle:+$('sAngle').value,offset:+$('sOffset').value};
 $('surfaceBox').close();if(adopt(next)){saveScene();morph()}
};
$("surfaceBox").onclick=e=>{
 if(e.target!==$("surfaceBox"))return;
 const b=e.target.getBoundingClientRect();
 if(e.clientX<b.left||e.clientX>b.right||e.clientY<b.top||e.clientY>b.bottom)e.target.close();
};
window.addEventListener('resize',()=>{refreshSurface()});
function submitEquation(){
 const source=$('curveInput').value.trim();
 if(adopt({...state,source})){saveScene();morph();if(prepared.cover?.warning)note(prepared.cover.warning)}
}
$('curveForm').onsubmit=e=>{e.preventDefault();submitEquation()};
$('curveInput').oninput=()=>problem();
$('example').onchange=()=>{if(!$('example').value)return;$('curveInput').value=$('example').value;$('example').value='';submitEquation()};
for(let k of ['angle','offset']){
 $(k).oninput=()=>{state[k]=+$(k).value;change(true)};
 $(k).onchange=()=>{saveScene();paint()}
}
frame.addEventListener('pointermove',e=>{
 if(!math||selected==='trees'||activeDrag!==null||!info)return;
 const box=frame.getBoundingClientRect();pointer=clamp((e.clientX-box.x)*2/box.width-1,-1,1);
 showMath()
});
frame.addEventListener('pointerdown',e=>{
 if(!math||selected==='trees'||!info)return;
 const box=frame.getBoundingClientRect();pointer=clamp((e.clientX-box.x)*2/box.width-1,-1,1);showMath()
});

function saveScene(){
 try{history.replaceState(null,'',location.pathname+location.search+sceneHash())}catch(e){}
}
function note(str){
 clearTimeout(notifier);$('toast').textContent=str;notifier=setTimeout(()=>$('toast').textContent='',2800);
}
function setInput(el){el.style.setProperty('--v',((el.value-el.min)*100/(el.max-el.min))+'%')}
function sync(){
 Object.entries(sliders).forEach(([k,v])=>{
   v.value=Math.round(state[k]*100);v.parentNode.querySelector('output').textContent=v.value;setInput(v)
 });
 all('[data-p]').forEach(b=>b.setAttribute('aria-pressed',+b.dataset.p===state.palette));
 $('paletteLabel').textContent=palettes[state.palette].name;
 displayInput($('angle'),state.angle,state.angle+'°');displayInput($('offset'),state.offset,(state.offset/100).toFixed(2));
 putStats();
 document.documentElement.style.setProperty('--paper',palettes[state.palette].paper);
 document.querySelector('meta[name="theme-color"]').content=palettes[state.palette].paper;
 shanMusic.update(state);
}
function cloudVeil(){
 const c=haze.getContext('2d'),R=rand(state.seed+715),ink=palettes[state.palette].mist;
 haze.width=1100;haze.height=420;
 if(info.flipped){c.translate(1100,0);c.scale(-1,1)}
 if(!state.mist)return;
 for(let i=0;i<24;i++){
   let u=R()*1100, v=fogProfile((u-50)*1.6,420,i%2+1,state)+(R()-.5)*37;
   c.save();c.translate(u,v);c.scale(35+R()*178,2+R()*13);
   const g=c.createRadialGradient(0,0,0,0,0,1);g.addColorStop(0,ink);g.addColorStop(1,ink+'00');
   c.globalAlpha=state.mist*.55;c.fillStyle=g;c.fillRect(-1,-1,2,2);c.restore()
 }
}
function draw(quick=false){
 const rect=frame.getBoundingClientRect();if(rect.width<1||rect.height<1)return;
 const ratio=rect.height/rect.width;
 const w=quick?Math.min(1120,Math.max(780,Math.round(rect.width))):Math.round(clamp(rect.width* Math.max(1.2,devicePixelRatio),900,Math.min(2880,3200/ratio)));
 const h=Math.round(w*ratio);
 if(canvas.width!==w||canvas.height!==h){canvas.width=w;canvas.height=h}
 let geo;
 try{geo=profile(quick)}catch(e){problem(e.message);return}
 state.geo=geo;info=render(canvas,state,quick);info.geo=geo;signature=rect.width+' '+rect.height;
 handle.style.left=(state.sunX*100)+'%';handle.style.top=(state.sunY*100)+'%';
 let size=Math.max(40,2*info.sunr*rect.width/1600);
 handle.style.width=size+'px';handle.style.height=size+'px';
 cloudVeil();showMath();
}
function paint(quick=false){
 if(pending)cancelAnimationFrame(pending);clearTimeout(full);
 pending=requestAnimationFrame(()=>{pending=0;draw(quick)});
 if(quick)full=setTimeout(()=>paint(),170);
}
function change(quick=false){
 sync();paint(quick);if(!quick)saveScene();
}
function morph(){
 if(!reduced.matches)canvas.animate([{opacity:.33},{opacity:1}],{duration:520,easing:'ease-out'})
}
function showMath(){
 const ctx=guide.getContext('2d');
 if(!math||!info){ctx.clearRect(0,0,guide.width,guide.height);haze.style.opacity='';return}
 const w=1600,H=info.H,t=$('structure').value/100,p=palettes[state.palette];
 guide.width=canvas.width;guide.height=canvas.height;
 ctx.scale(guide.width/w,guide.height/H);
 if(info.flipped){ctx.translate(w,0);ctx.scale(-1,1)}
 $('lesson').dataset.view=selected;
 $('mini').hidden=selected!=='paths';$('readout').hidden=selected==='trees';
 const u=clamp(1350/frame.clientWidth,.75,2.65);
 ctx.fillStyle=p.paper;ctx.globalAlpha=t*.9;ctx.fillRect(0,0,w,H);
 ctx.lineJoin='round';ctx.lineCap='round';
 const line=(points,stroke,alpha,width=1,dash=[])=>{
   ctx.beginPath();points.forEach(([x,y],i)=>{if(i===0)ctx.moveTo(x,y);else ctx.lineTo(x,y)});
   ctx.setLineDash(dash);ctx.strokeStyle=stroke;ctx.globalAlpha=clamp(alpha);ctx.lineWidth=width*u;ctx.stroke();ctx.setLineDash([])
 };
 const sample=(f,step=2)=>{let a=[];for(let x=0;x<=w;x+=step)a.push([x,f(x)]);return a};
 const red='#b23e27';
 const t1=Math.min(1,t*1.65);
 if(selected==='ridge'||selected==='paths'){
   const m=info.ranges[2];
   for(const z of info.ranges)line(sample(x=>z.values[x]),p.ink,t*.65,1);
   line(sample(x=>m.values[x],1),p.ink,t1,1.22,[4,5]);
   line(sample(x=>m.smooth[x]),red,t1,1.86);
   const xi=Math.round((pointer+1)*800);
   line([[xi,0],[xi,H]],red,.48*t1,.82,[3,4]);
   ctx.beginPath();ctx.arc(xi,m.smooth[xi],4*u,0,Math.PI*2);ctx.fillStyle=red;ctx.globalAlpha=t1;ctx.fill();
   if(selected==='ridge'){
    $('equation').innerHTML='<i>S</i>(<i>x</i>) = max<sub>y</sub> (|<i>F</i><sub>x</sub>/<i>F</i><sub>y</sub>| / (1+|<i>y</i>|²))';
    $('explanation').textContent='The red ridge follows the fastest sheet over each x, measured in the spherical metric on y. Peaks often form near branch values. The dashed line adds brush texture.';
    $('observations').textContent='Move across the painting to sample the central slice.';
   }else{
    drawMap($('mini'),info.geo,true,pointer);
    $('explanation').textContent='Each line in the complex x-plane traces one ridge. The red slice makes the main ridge.'+(info.geo.cover?.points.some(p=>p.ram>0)?' Dots are finite branch values.':'')+' Move the slice angle or offset.';
    $('observations').textContent='Each profile is compressed and smoothed before painting.';
   }
   sampleText();
 }else{
   for(const [x,y,h,q,strokes] of info.forest){
     if(q) for(const {path,width} of strokes)line(path,width>=1.4?red:p.ink,t1*(width>.9?.93:.67),clamp(width*.31,.45,2.5));
     else if(h>9)line([[x-h*.23,y],[x,y-h],[x+h*.23,y],[x-h*.23,y]],p.ink,.76*t,1);
   }
   $('equation').innerHTML='<i>w</i><sub>1</sub> = 0.61<i>w</i> &nbsp; <i>w</i><sub>2</sub> = 0.50<i>w</i>';
   $('explanation').textContent='The lines trace the strokes of the old pines. At each fork, two smaller twigs start at 61% and 50% of the parent’s brush width. Fine needles gather at their tips.';
   $('observations').textContent=state.trees===0?'Raise tree density to plant the banks.':'Foreground pines  '+info.forest.filter(a=>a[3]).length;
 }
}
function reveal(on){
 math=on;$('lesson').hidden=!on;document.body.classList.toggle('studying',on);
 $('math').setAttribute('aria-pressed',on);$('math').lastElementChild.textContent=on?'Hide math':'Reveal math';
 $('math').title=on?'Hide math':'Reveal math';$('math').setAttribute('aria-label',$('math').title);showMath()
}
function view(on){
 if(on)reveal(false);solo=on;document.body.classList.toggle('viewing',on);
 const button=$('focus');button.setAttribute('aria-pressed',on);button.querySelector('use').setAttribute('href',on?'#contract':'#expand');
 button.title=on?'Show controls':'View painting only';button.setAttribute('aria-label',button.title);paint()
}
Object.entries(sliders).forEach(([key,input])=>{
 input.oninput=()=>{state[key]=Number(input.value)/100;change(true)};
 input.onchange=()=>{saveScene();paint()};
});
all('[data-p]').forEach(b=>b.onclick=()=>{state.palette=+b.dataset.p;change();morph()});
$('new').onclick=()=>{
 state.angle=(state.angle+67+Math.floor(Math.random()*132))%360;state.offset=Math.floor(Math.random()*83)-41;
 change();morph();
};
$('revert').onclick=()=>{adopt({...init,source:state.source});saveScene();morph();note('View reset for this curve')};
$('structure').oninput=()=>{setInput($('structure'));showMath()};
all('[data-topic]').forEach(b=>b.onclick=()=>{selected=b.dataset.topic;all('[data-topic]').forEach(x=>x.setAttribute('aria-pressed',x===b));showMath()});
$('math').onclick=()=>reveal(!math);
$('dismiss').onclick=()=>{reveal(false);$('math').focus()};
$('focus').onclick=()=>view(!solo);
document.addEventListener('keydown',e=>{
 if(e.key==='Escape'&&!$('intro').open&&!$('surfaceBox').open){if(solo)view(false);else if(math)reveal(false)}
});
handle.onpointerdown=e=>{
 if(activeDrag!==null)return;activeDrag=e.pointerId;handle.setPointerCapture(e.pointerId);e.preventDefault();
};
handle.onpointermove=e=>{
 if(activeDrag!==e.pointerId)return;const b=frame.getBoundingClientRect();
 state.sunX=+clamp((e.clientX-b.left)/b.width,info.flipped?.06:.15,info.flipped?.85:.94).toFixed(3);
 state.sunY=+clamp((e.clientY-b.top)/b.height,.095,.51).toFixed(3);paint(true)
};
handle.onlostpointercapture=()=>{activeDrag=null;saveScene();paint()};
$('sound').onclick=async()=>{
 const b=$('sound');b.disabled=true;
 try{
   if(!singing)await shanMusic.start(state);else shanMusic.stop();singing=!singing;
   b.setAttribute('aria-pressed',singing);b.lastElementChild.textContent=singing?'Sound on':'Sound off';
   b.title=singing?'Turn sound off':'Turn sound on';b.setAttribute('aria-label',b.title)
 }catch(e){note(e.message||'Sound could not start. Try another browser.')}
 finally{b.disabled=false}
};
$('save').onclick=async()=>{
 const b=$('save');b.disabled=true;
 const data={...state,geo:profile(false)},ratio=frame.clientHeight/frame.clientWidth;
 try{
   const picture=document.createElement('canvas');
   picture.width=Math.round(Math.min(3840,4500/ratio));picture.height=Math.round(picture.width*ratio);
   render(picture,data);
   const blob=await new Promise(resolve=>picture.toBlob(resolve,'image/png'));
   if(!blob)throw Error('No image');
   const a=document.createElement('a'),url=URL.createObjectURL(blob);a.href=url;
   a.download='Shanshui-'+palettes[data.palette].name+'-'+data.angle+'deg.png';document.body.appendChild(a);a.click();a.remove();setTimeout(()=>URL.revokeObjectURL(url),45000);
   note('PNG ready · '+picture.width+' × '+picture.height);picture.width=picture.height=1
 }catch(e){note('Could not create the PNG. Try a smaller window.')}
 finally{b.disabled=false}
};
$('about').onclick=$('aboutIcon').onclick=()=>{$('copy').textContent='Copy scene link';$('intro').showModal()};
$('intro').onclick=e=>{if(e.target===$('intro')){const b=$('intro').getBoundingClientRect();if(e.clientX<b.left||e.clientX>b.right||e.clientY<b.top||e.clientY>b.bottom)$('intro').close()}};
$('copy').onclick=async()=>{
 let link=location.href.split('#')[0]+sceneHash();
 try{await navigator.clipboard.writeText(link);$('copy').textContent='Copied'}
 catch(e){window.prompt('Copy this scene link',link)}
};
window.addEventListener('hashchange',()=>{loadScene(location.hash.slice(1))});
window.addEventListener('pagehide',()=>{shanMusic.stop();singing=false;$('sound').lastElementChild.textContent='Sound off';$('sound').setAttribute('aria-pressed','false');$('sound').title='Turn sound on';$('sound').setAttribute('aria-label','Turn sound on')});
new ResizeObserver(entries=>{
 const {width,height}=entries[0].contentRect;
 if(width+' '+height!==signature)paint();
}).observe(frame);
setInput($('structure'));if(!loadScene(location.hash.slice(1))){sync();paint()}
})();
