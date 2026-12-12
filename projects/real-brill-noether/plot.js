const $=id=>document.getElementById(id);
const blue='#244fce',red='#e9532c',navy='#192a44',purple='#7453ba',sub='₁₂₃₄';
let W,H,S,X,Y,zoom=1,panX=0,panY=0,focus=-1;
const px=x=>X+S*x,py=y=>Y-S*y;
function canvas(el,w,h){
  const d=Math.min(window.devicePixelRatio||1,3);
  el.width=Math.round(w*d);el.height=Math.round(h*d);
  let g=el.getContext('2d');g.scale(d,d);
  return g
}
function miniature(el,m,active){
  let [a,b,c,d]=m.box;
  const w=el.clientWidth,h=el.clientHeight,s=Math.min((w-10)/(b-a),(h-4)/(d-c));
  const ctx=canvas(el,w,h);
  contour(ctx,w,h,s,w/2-(a+b)*s/2,h/2+(c+d)*s/2,(x,y)=>curve(m.q,x,y),.42,active?blue:'#556783',1.55)
}
function segment(g,x,y,u,v,color,width=1){
  g.beginPath();g.moveTo(x,y);g.lineTo(u,v);g.lineWidth=width;g.strokeStyle=color;g.stroke()
}
function circle(g,x,y,r,fill,stroke,width=1){
  g.beginPath();g.arc(x,y,r,0,Math.PI*2);g.fillStyle=fill;g.fill();
  if(stroke){g.strokeStyle=stroke;g.lineWidth=width;g.stroke()}
}
function background(){
  const b=$('board');W=b.clientWidth;H=b.clientHeight;
  if(!W||!H)return;
  const g=canvas($('fixed'),W,H); canvas($('live'),W,H);
  const [a,bx,c,d]=model.box;
  S=Math.min((W-(W<540?55:110))/(bx-a),(H-(W<540?116:138))/(d-c))*zoom;
  X=W/2-((a+bx)/2+panX)*S;Y=H/2+((c+d)/2+panY)*S+3;
  let step=S>240?.25:S>100?.5:1;
  let ax=Math.max(20,Math.min(W-20,X)),ay=Math.max(15,Math.min(H-25,Y));
  g.font='12px -apple-system, Arial';g.fillStyle='#778499';g.textBaseline='middle';
  let tick=t=>String(t).replace('-','−');
  for(let k=Math.ceil(-X/(S*step));px(k*step)<W;k++){
    let x=px(k*step);segment(g,x,0,x,H,k?'#eaf0f6':'#cbd5e2',k?1:1.3);
    if(k && (Number.isInteger(k*step)||S>200)){g.textAlign='center';g.fillText(tick(k*step),x,ay+15)}
  }
  for(let k=Math.ceil((Y-H)/(S*step));py(k*step)>0;k++){
    let y=py(k*step);segment(g,0,y,W,y,k?'#eaf0f6':'#cbd5e2',k?1:1.3);
    if(k && (Number.isInteger(k*step)||S>200)){g.textAlign='right';g.fillText(tick(k*step),ax-9,y)}
  }
  g.font='italic 17px Georgia';g.textAlign='center';g.fillStyle='#637189';
  if(ay===Y)g.fillText('x',W-15,Y-14);
  if(ax===X)g.fillText('y',X+14,18);
  contour(g,W,H,S,X,Y,(x,y)=>curve(model.q,x,y),W>600?1.28:.84,blue,W>600?3.1:2.5);
  $('plus').disabled=zoom>=4;$('minus').disabled=zoom<=.68;
  document.querySelectorAll('#choices canvas').forEach((e,k)=>miniature(e,models[k],k===choice));
  foreground()
}
function foreground(){
  if(!W||!pts.length)return;
  const g=$('live').getContext('2d');g.clearRect(0,0,W,H);
  let c=Math.cos(theta*rad),s=Math.sin(theta*rad);
  const pos=model.nodes.map(n=>n&&[px(n[0]),py(n[1])]);
  let small=W<520, r=small?8:10.5;
  if(idx===4){
    const P=pencil(model.q,c,s)[0];
    contour(g,W,H,S,X,Y,(x,y)=>quad(P,x,y),2,red,2.2)
  }else{
    let [x,y]=pos[idx],l=W+H+Math.abs(x)+Math.abs(y);
    g.setLineDash([9,6]);segment(g,x-l*c,y+l*s,x+l*c,y-l*s,red,2.2);g.setLineDash([])
  }
  g.textAlign='center';g.textBaseline='middle';
  const used=pts.filter(p=>p.real).map(p=>[px(p.x[0]),py(p.y[0])]);
  pos.forEach((p,i)=>{
    if(!p)return;
    let [x,y]=p;
    if(i===idx){
      circle(g,x,y,14,'#274bc41c','#3867df77',1.3);
      circle(g,x,y,7,navy,'white',2)
    }else circle(g,x,y,small?4.6:5.6,'white',navy,2.35);
    let signX=x>W/2?1:-1,signY=y>H/2?1:-1;
    let dx=signX*19,dy=signY*18;
    const choices=[[dx,dy],[-dx,dy],[dx,-dy],[-dx,-dy],[0,dy*1.65],[dx*1.6,0]];
    let [u,v]=choices.find(([a,b])=>!used.some(([j,k])=>Math.hypot(j-x-a,k-y-b)<24))||choices[0];
    used.push([x+u,y+v]);
    g.font='italic '+(small?16:19)+'px Georgia';g.strokeStyle='white';g.lineWidth=5;g.lineJoin='round';
    g.strokeText('P'+sub[i],x+u,y+v);g.fillStyle=navy;g.fillText('P'+sub[i],x+u,y+v)
  });
  let drawn=[];
  pts.forEach((p,i)=>{
    if(!p.real)return;
    let x=px(p.x[0]),y=py(p.y[0]);
    let same=drawn.find(j=>Math.hypot(j.x-x,j.y-y)<.05);
    let number=same?(atBranch?'×2':(same.i+1)+'·'+(i+1)):String(i+1);
    let radius=same?r+4:r;
    if(i===focus||same?.i===focus||same)circle(g,x,y,radius+5,'#fa673d30',red,1.4);
    circle(g,x,y,radius,'#e44e26','white',2.1);
    g.font='600 '+(small?10:12)+'px -apple-system, Arial';g.fillStyle='white';g.fillText(number,x,y+.5);
    drawn.push({x,y,i})
  })
}
let drag=null;
function boardPoint(e){let b=$('live').getBoundingClientRect();return [e.clientX-b.left,e.clientY-b.top]}
function nodeAt(x,y){return model.nodes.findIndex(n=>n&&Math.hypot(x-px(n[0]),y-py(n[1]))<14)}
function pointAngle(x,y){
  x=(x-X)/S;y=(Y-y)/S;
  return ((idx===4?Math.atan2(-quad(model.q[0],x,y),quad(model.q[1],x,y)):Math.atan2(y-model.nodes[idx][1],x-model.nodes[idx][0]))/rad+180)%180
}
$('live').onpointerdown=e=>{
  pauseSweep();let [x,y]=boardPoint(e);
  const k=nodeAt(x,y);
  if(k>=0&&k!==idx){pick(k);return}
  drag={x,y,a:panX,b:panY,pan:e.shiftKey||e.button===1||zoom>1&&e.pointerType==='touch'};
  $('live').setPointerCapture(e.pointerId);
  if(!drag.pan&&k<0)move(pointAngle(x,y),true)
};
$('live').onpointermove=e=>{
  let [x,y]=boardPoint(e);
  if(!drag){
    $('live').style.cursor=nodeAt(x,y)>=0?'pointer':e.shiftKey?'grab':'crosshair';
    let k=pts.findIndex(p=>p.real&&Math.hypot(px(p.x[0])-x,py(p.y[0])-y)<14);
    highlight(k);return
  }
  if(drag.pan){panX=drag.a-(x-drag.x)/S;panY=drag.b+(y-drag.y)/S;background()}
  else if(nodeAt(x,y)<0)move(pointAngle(x,y),true)
};
$('live').onlostpointercapture=$('live').onpointerup=$('live').onpointercancel=()=>{drag=null};
$('live').onpointerleave=()=>highlight(-1);
$('plus').onclick=()=>{zoom=Math.min(4,zoom*1.28);background()};
$('minus').onclick=()=>{zoom=Math.max(.68,zoom/1.28);if(zoom<=1)panX=panY=0;background()};
$('fit').onclick=()=>{zoom=1;panX=panY=0;background()};
