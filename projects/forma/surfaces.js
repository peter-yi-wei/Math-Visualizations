(()=>{
'use strict';
const P=Math.PI, T=2*P, {cos,sin,max,min,floor,abs,sqrt,hypot,round}=Math;
const clamp=(x,a,b)=>min(b,max(a,x));
const handColors=['#64e8dc','#ffd58a'];
const noteName=(p,sharp)=>(sharp?['C','C♯','D','D♯','E','F','F♯','G','G♯','A','A♯','B']:['C','C♯','D','E♭','E','F','F♯','G','A♭','A','B♭','B'])[p%12]+(floor(p/12)-1);
const rng=seed=>()=>((seed=Math.imul(seed,1664525)+1013904223|0)>>>0)/4294967296;

// Points store position and outward unit normal. Parameters u and v are angles.
// Genus 2 is a branched cover: w² = 1 + (1 + d cos v) exp(iu), z = h sin v.
// Both roots are needed. The cuts across negative real values join opposite sheets.
function point(g,u,v,sheet=1){
  const cu=cos(u),su=sin(u),cv=cos(v),sv=sin(v);
  if(g===0)return [cu*cv,su*cv,sv,cu*cv,su*cv,sv];
  if(g===1){
    const rr=2.38+.86*cv;
    return [rr*cu,rr*su,.86*sv,cv*cu,cv*su,sv];
  }
  const d=.44,h=.30,B=1.27,rho=1+d*cv,re=1+rho*cu,im=rho*su,rad=hypot(re,im);
  const x=sheet*sqrt(max(0,(rad+re)/2)),y=sheet*(im<0?-1:1)*sqrt(max(0,(rad-re)/2));
  const a=cv*2*x*(rad-1)/(d*rho),b=cv*2*y*(rad+1)/(d*rho*B),c=sv/h,l=hypot(a,b,c)||1;
  return [x,B*y,h*sv,a/l,b/l,c/l];
}
const defaults=[
  {yaw:-.23,tilt:.36,roll:-.30},
  {yaw:0,tilt:.575,roll:-.25},
  {yaw:.08,tilt:.97,roll:-.21}
];
function view(g,w,h,cam,mini=false){
  const {yaw,tilt,roll,zoom=1}=cam;
  const co=cos(yaw),so=sin(yaw),ct=cos(tilt),st=sin(tilt),cr=cos(roll),sr=sin(roll);
  // Keep a stable camera scale through rotations.
  const ar=g===1?[3.22,2.28]:g===0?[1,1]:[1.60,.95];
  const scale=zoom*(mini?.97:.928)*min(w/(2*ar[0]),h/(2*ar[1]));
  const r=g===1?3.24:g===0?1:1.58;
  return a=>{
    const x=co*a[0]-so*a[1],y=so*a[0]+co*a[1],v=y*st-a[2]*ct;
    return {x:w*.5+scale*(cr*x-sr*v),y:h*.5+scale*(sr*x+cr*v),
      z:(y*ct+a[2]*st)/r,face:(so*a[3]+co*a[4])*ct+a[5]*st};
  };
}
function prepare(canvas,w,h,quality=2){
  const ratio=clamp(window.devicePixelRatio||1,1,quality);
  canvas.width=round(w*ratio);canvas.height=round(h*ratio);
  const c=canvas.getContext('2d');c.setTransform(ratio,0,0,ratio,0,0);c.lineCap='round';c.lineJoin='round';return c;
}
function stroke(c,path,color,width,alpha=1){
  c.strokeStyle=color;c.globalAlpha=alpha;c.lineWidth=width;c.stroke(path);c.globalAlpha=1;
}
function disc(c,x,y,r,color,alpha=1){
  c.globalAlpha=alpha;c.fillStyle=color;c.beginPath();c.arc(x,y,r,0,T);c.fill();c.globalAlpha=1;
}
function glow(c,x,y,r,color,alpha){
  const grad=c.createRadialGradient(x,y,0,x,y,r);
  grad.addColorStop(0,color);grad.addColorStop(.19,color+'a0');grad.addColorStop(.49,color+'42');grad.addColorStop(1,color+'00');
  disc(c,x,y,r,grad,alpha);
}
function circuit(c,x,y,r,col,line,alpha=1){
  c.globalAlpha=alpha;c.lineWidth=line;c.strokeStyle=col;c.beginPath();c.arc(x,y,r,0,T);c.stroke();c.globalAlpha=1;
}
function drawSky(canvas){
  const w=canvas.clientWidth,h=canvas.clientHeight;if(!w||!h)return;
  const c=prepare(canvas,w,h),rand=rng(4207);
  glow(c,w*.69,h*.48,min(w,h)*.77,'#205958',.16);
  glow(c,w*.25,h*.52,min(w,h)*.67,'#254580',.13);
  for(let i=0;i<w*h/740;i++){
    const x=w*rand(),y=h*rand(),a=rand()**4;
    const col=i%8===0?'#f2d499':i%4===0?'#7dd0cb':'#bacada';
    disc(c,x,y,.28+a*.54,col,.12+.37*a);
    if(i%37===0)glow(c,x,y,3+rand()*3,col,.20);
  }
}
function makeMesh(g,mini=false){
  const lines=[],cloud=[],rand=rng(495+g);
  const countU=mini?(g===2?10:16):g===2?64:g===1?112:56;
  const countV=mini?(g===0?8:9):g===0?32:52;
  const u=t=>g===2?P*sin(P*(t-.5)):T*t;
  const v=t=>g===0?P*(t-.5):T*t;
  for(const sheet of g===2?[-1,1]:[1]){
    const sample=(a,b)=>point(g,u(a),v(b),sheet);
    for(let axis=0;axis<2;axis++){
      const n=axis?countV:countU,m=mini?36:axis?160:88;
      for(let k=0;k<n;k++){
        const line=[];
        for(let j=0;j<=m;j++)line.push(axis?sample(j/m,k/n):sample(k/n,j/m));
        lines.push({list:line,axis,k});
      }
    }
    if(!mini){
      const total=g===2?4400:8800;
      for(let i=0;i<total;i++){
        const s=rand(),t=rand(),a=sample(s,t);
        const drift=rand()>.93?rand()*.23:rand()*.013;
        for(let j=0;j<3;j++)a[j]+=a[j+3]*drift*(g===1?2.6:1);
        cloud.push([a,.3+.99*rand()**4,.15+.83*rand()**2]);
      }
    }
  }
  return {lines,cloud};
}
function wire(c,g,w,h,pr,geometry,miniColor=null){
  const mini=!!miniColor, bins=mini?4:11;
  const paths=Array.from({length:bins*2},()=>new Path2D());
  const grad=c.createLinearGradient(w*.11,h*.76,w*.9,h*.17);
  grad.addColorStop(0,'#70b3d8');grad.addColorStop(.22,'#6eb3d3');grad.addColorStop(.53,'#7ad2cf');grad.addColorStop(.76,'#a6dcca');grad.addColorStop(1,'#f8d292');
  if(!mini){
    const rad=min(w,h);
    glow(c,w*.31,h*.66,rad*.58,'#287bba',.155);
    glow(c,w*.69,h*.38,rad*.52,'#79e2ba',.098);
    glow(c,w*.77,h*.27,rad*.42,'#ffc276',.052);
  }
  for(const {list,axis,k} of geometry.lines){
    let a=pr(list[0]),last=-1;
    for(let i=1;i<list.length;i++){
      const b=pr(list[i]),side=(a.face+b.face)*.5,z=(a.z+b.z)*.5;
      let intensity=side<0?.06+.14*(1+side)+.048*z:.47+.32*z+.14*(1-side)+.08*cos(k/4);
      if(k%(axis?4:8)===0)intensity+=.105;
      const id=axis*bins+clamp(floor(intensity*bins),0,bins-1),path=paths[id];
      if(last!==id)path.moveTo(a.x,a.y);
      path.lineTo(b.x,b.y);a=b;last=id;
    }
  }
  if(!mini)c.globalCompositeOperation='lighter';
  for(let j=0;j<bins;j++)for(let axis=0;axis<2;axis++){
    const k=j/(bins-1),path=paths[j+axis*bins];
    if(mini)stroke(c,path,miniColor,.62,.17+.65*k);
    else{
      const wgt=(w<550?.76:1)*(axis?.88:.71);
      stroke(c,path,grad,wgt,.067+(.65*k**1.58)*(axis?1:.82));
    }
  }
  if(!mini){
    const glints=new Path2D(),dust=new Path2D();
    for(const [vec,r,l] of geometry.cloud){
      const a=pr(vec);
      if(a.face<-.32&&l<.77)continue;
      const rad=r*(w<530?.62:.82);
      const p=l>.74&&a.face>-.10?glints:dust;
      p.moveTo(a.x+rad,a.y);p.arc(a.x,a.y,rad,0,T);
    }
    c.globalAlpha=.24;c.fillStyle=grad;c.fill(dust);
    c.globalAlpha=.70;c.fill(glints);c.globalAlpha=1;
    c.globalCompositeOperation='source-over';
  }
}
function emblem(canvas,g,active){
  const w=canvas.clientWidth||56,h=canvas.clientHeight||50,c=prepare(canvas,w,h,3);
  wire(c,g,w,h,view(g,w,h,defaults[g],true),makeMesh(g,true),active?'#f6d39a':'#b0bfd2');
}

// Time windows are anchored to the musical downbeats. The pickup belongs
// to the first window, and is included in the angular scale for that window.
function phrase(s,g,t){
  const b=min(s.beatsTotal-.000001,s.toBeat(t));
  let length=g===1?s.beats/2:g===2?s.beats:s.beats*2;
  const coda=s.id==='bwv846'&&b>=128;
  if(coda&&g===1)length=4;
  const n=max(0,floor((b-s.pickup+.0000001)/length));
  const start=n===0?0:s.pickup+length*n,end=min(s.beatsTotal,s.pickup+length*(n+1));
  return {start,end,b,cycle:s.id==='bwv846'&&!coda&&g===1};
}
function address(g,f,p,hand){
  if(g===0)return point(0,T*f+2.35,Math.asin(Math.tanh((p-64)/13)));
  if(g===1)return point(1,T*f+2.41,T*(p-60)/12-.67);
  return point(2,(2*f-1)*P,T*(p-60)/12-.77,hand?1:-1);
}
function trace(s,g,ph,enabled){
  const start=ph.start,end=ph.end,len=end-start;
  const events=s.notes.filter(e=>e.b>=start-1e-7&&e.b<end-1e-7&&enabled[e.h]);
  const nodes=events.map(e=>({...e,f:(e.b-start)/len}));
  const lines=[];
  function add(a,b){
    if(!a||!b||b.f<=a.f+1e-7)return;
    const dp=g===0?b.p-a.p:((b.p-a.p+126)%12)-6;
    const h=a.h;
    const evalAt=r=>address(g,a.f+(b.f-a.f)*r,a.p+r*dp,h);
    const count=Math.ceil(18+84*(b.f-a.f));
    lines.push({a,b,h,evalAt,pts:Array.from({length:count+1},(_,i)=>evalAt(i/count))});
  }
  if(s.id==='bwv846'&&g===1&&enabled[0]&&enabled[1]){
    for(let i=1;i<nodes.length;i++)add(nodes[i-1],nodes[i]);
    if(ph.cycle)add(nodes[nodes.length-1],{...nodes[0],f:1,b:end});
  }else{
    for(let h=0;h<=1;h++){
      const rows=[];
      for(const e of nodes.filter(n=>n.h===h)){
        if(!rows.length||abs(rows[rows.length-1][0].b-e.b)>.00001)rows.push([]);
        rows[rows.length-1].push(e);
      }
      for(let j=1;j<rows.length;j++){
        const a=rows[j-1],b=rows[j],count=max(a.length,b.length);
        if(b[0].b-a[0].b>max(s.beats*.67,...a.map(e=>e.d+.001)))continue;
        for(let i=0;i<count;i++){
          const f=i/max(1,count-1);
          add(a[round(f*(a.length-1))],b[round(f*(b.length-1))]);
        }
      }
    }
  }
  return {nodes,lines,sharp:s.group===2};
}
function labelLayout(c,items,w,h,obstacles){
  const taken=[],out=[];
  for(const p of items){
    const half=c.measureText(p.name).width/2+2;
    let best=null,cost=Infinity;
    for(const d of [0,10,22,34])for(let j=0;j<16;j++){
      const a=j*T/16,dx=cos(a),dy=sin(a);
      const x=p.x+(half+13+d)*dx,y=p.y+(19+d)*dy;
      if(x<half+3||x>w-half-3||y<10||y>h-10)continue;
      if(taken.some(q=>abs(q.x-x)<half+q.half+5&&abs(q.y-y)<20))continue;
      if(items.some(q=>abs(q.x-x)<half+8&&abs(q.y-y)<15))continue;
      let value=d-.014*(dx*(p.x-w/2)+dy*(p.y-h/2));
      for(const q of obstacles)if(abs(q.x-x)<half+2&&abs(q.y-y)<10)value+=7;
      if(value<cost){best={p,x,y,half};cost=value}
    }
    if(best){taken.push(best);out.push(best)}
  }
  return out;
}
function makePlot(c,pr,w,h,g,data,labels){
  const dots=[],obstacles=[],segments=[];
  for(const line of data.lines){
    const {h:hand,pts}=line,col=handColors[hand];
    const path=new Path2D(),near=new Path2D();let prev=null,front=false;
    for(let i=0;i<pts.length;i++){
      const a=pr(pts[i]);
      if(i===0)path.moveTo(a.x,a.y);else path.lineTo(a.x,a.y);
      if(i%4===0)obstacles.push(a);
      if(a.face>-.05&&prev){
        if(i===1||!front)near.moveTo(prev.x,prev.y);
        near.lineTo(a.x,a.y);
      }
      front=a.face>-.05;prev=a;
    }
    segments.push({path,near,col});
  }
  for(const {path,col} of segments){
    stroke(c,path,'#030910',4,.38);
    stroke(c,path,col,9,.046);stroke(c,path,col,4,.12);
    stroke(c,path,col,1.46,.58);
  }
  for(const {near,col} of segments){
    stroke(c,near,col,7,.08);stroke(c,near,col,2.2,.85);stroke(c,near,'#fffbe4',.8,.58);
  }
  for(const e of data.nodes){
    const p=pr(address(g,e.f,e.p,e.h)),existing=dots.find(q=>hypot(p.x-q.x,p.y-q.y)<2.1);
    if(existing){
      existing.notes.push(e);
      if(existing.name!==noteName(e.p,data.sharp)&&existing.name.length<6)existing.name+=' · '+noteName(e.p,data.sharp);
      continue;
    }
    dots.push({...p,name:noteName(e.p,data.sharp),notes:[e],col:handColors[e.h]});
  }
  for(const p of dots){
    const r=w<500?3.05:3.75;
    glow(c,p.x,p.y,17,p.col,.52);
    disc(c,p.x,p.y,r+1.45,'#12171e',.94);disc(c,p.x,p.y,r,p.col,.98);
    disc(c,p.x,p.y,1.65,'#fff9eb');
  }
  if(labels){
    c.font='500 '+(w<540?12:14)+'px -apple-system,BlinkMacSystemFont,"Segoe UI",Arial,sans-serif';
    c.textAlign='center';c.textBaseline='middle';
    const selected=dots.length>(w<530?11:19)?dots.filter((p,i)=>i%Math.ceil(dots.length/(w<530?10:18))===0):dots;
    for(const {x,y,p} of labelLayout(c,selected,w,h,obstacles)){
      if(hypot(x-p.x,y-p.y)>35){
        const path=new Path2D();path.moveTo(x,y);path.lineTo(p.x,p.y);stroke(c,path,p.col,.7,.45);
      }
      c.shadowBlur=5;c.shadowColor='#050709';
      c.strokeStyle='#090f18';c.lineWidth=3.3;c.strokeText(p.name,x,y);
      c.fillStyle=p.col;c.fillText(p.name,x,y);c.shadowBlur=0;
    }
  }
  return dots;
}
function scene(canvas,onInteraction){
  let w=0,h=0,c,meshCtx,pathCtx,pr,geom,cam,g=1,s,labels=true,spinning=false;
  let key='',dots=[],data,dirty=true,last=0,frame=0;
  let active=[true,true],time=0,playing=false;
  const pointers=new Map(),reduced=matchMedia('(prefers-reduced-motion: reduce)').matches;
  const mesh=document.createElement('canvas'),plot=document.createElement('canvas');
  function resize(){
    w=canvas.clientWidth;h=canvas.clientHeight;if(!(w&&h))return;
    c=prepare(canvas,w,h);meshCtx=prepare(mesh,w,h);pathCtx=prepare(plot,w,h);
    drawSky(document.getElementById('sky'));invalidate();
  }
  function invalidate(){dirty=true;key='';request()}
  function request(){if(!frame)frame=requestAnimationFrame(paint)}
  function drawAt(t){
    const ph=phrase(s,g,t),newKey=ph.start+':'+ph.end+':'+g+':'+active.join(',')+':'+labels;
    if(dirty){
      const viewH=max(90,h-26);
      pr=view(g,w,viewH,cam);
      meshCtx.clearRect(0,0,w,h);wire(meshCtx,g,w,viewH,pr,geom);dirty=false;
    }
    if(newKey!==key){
      data=trace(s,g,ph,active);
      pathCtx.clearRect(0,0,w,h);
      pathCtx.drawImage(mesh,0,0,w,h);
      dots=makePlot(pathCtx,pr,w,h-19,g,data,labels);
      // A tied note remains in its original position until the key is released.
      for(const e of s.notes){
        if(e.b>=ph.start-1e-7)break;
        if(active[e.h]&&e.b+e.d>ph.start+1e-7){
          const original=phrase(s,g,s.toTime(e.b));
          const f=(e.b-original.start)/(original.end-original.start);
          dots.push({...pr(address(g,f,e.p,e.h)),notes:[e]});
        }
      }
      key=newKey;
    }
    c.clearRect(0,0,w,h);c.drawImage(plot,0,0,w,h);
    if(playing&&!reduced){
      for(const line of data.lines){
        if(line.a.b>ph.b||line.b.b<=ph.b)continue;
        const dx=line.b.b-line.a.b;
        if(dx>max(1.5,line.a.d+.01))continue;
        const r=clamp((ph.b-line.a.b)/dx,0,1);
        const head=pr(line.evalAt(r)),trail=new Path2D();
        for(let i=0;i<=12;i++){
          const p=pr(line.evalAt(max(0,r-(1-i/12)*min(.45,.135/dx))));
          if(!i)trail.moveTo(p.x,p.y);else trail.lineTo(p.x,p.y);
        }
        stroke(c,trail,handColors[line.h],3.4,.8);stroke(c,trail,'#fffbed',1.4,.88);
        glow(c,head.x,head.y,16,handColors[line.h],.9);disc(c,head.x,head.y,2.8,'#fffbe5');
      }
    }
    for(const p of dots){
      const live=p.notes.find(n=>n.t<=t+.0001&&t<n.end);
      if(!live)continue;
      const pulse=playing&&!reduced?Math.exp(-7*(t-live.t)):.22;
      const col=handColors[live.h];
      glow(c,p.x,p.y,30+16*pulse,col,.82);
      circuit(c,p.x,p.y,10.2+pulse*3,col,1.1,.9);
      disc(c,p.x,p.y,6.4,col);disc(c,p.x,p.y,3.9,'#fffdec');
    }
  }
  function paint(now){
    frame=0;if(!c||!s||!w||!h)return;
    if(spinning&&!pointers.size){
      if(!last||now-last>=32){
        cam.yaw+=last?min(70,now-last)*.00016:0;last=now;
        dirty=true;key='';
      }request();
    }
    drawAt(time);
  }
  function turn(dx,dy){
    cam.yaw+=dx;cam.tilt=clamp(cam.tilt+dy,-1.571,1.571);invalidate();
  }
  function zoom(f){cam.zoom=clamp(cam.zoom*f,.57,2.2);invalidate()}
  canvas.addEventListener('pointerdown',e=>{
    if(e.button!==0)return;
    onInteraction();pointers.set(e.pointerId,[e.clientX,e.clientY]);canvas.setPointerCapture(e.pointerId);
  });
  function span(){const [a,b]=[...pointers.values()];return max(5,hypot(a[0]-b[0],a[1]-b[1]))}
  canvas.addEventListener('pointermove',e=>{
    const prev=pointers.get(e.pointerId);if(!prev)return;
    const width=pointers.size===2?span():0;pointers.set(e.pointerId,[e.clientX,e.clientY]);
    if(width)zoom(span()/width);
    else turn(-5*(e.clientX-prev[0])/w,3.6*(e.clientY-prev[1])/h);
  });
  canvas.addEventListener('lostpointercapture',e=>pointers.delete(e.pointerId));
  canvas.addEventListener('wheel',e=>{
    if(e.ctrlKey||e.metaKey)return;
    e.preventDefault();onInteraction();zoom(Math.exp(-.0012*clamp(e.deltaY,-250,250)));
  },{passive:false});
  canvas.addEventListener('keydown',e=>{
    const d={ArrowUp:[0,-.10],ArrowDown:[0,.10],ArrowLeft:[.12,0],ArrowRight:[-.12,0]}[e.key];
    if(d){e.preventDefault();e.stopPropagation();onInteraction();turn(...d)}
    if(['+','=','-'].includes(e.key)){e.preventDefault();zoom(e.key==='-'?.9:1.1)}
  });
  const api={
    set(score,genus){s=score;g=genus;cam={...defaults[g],zoom:1};geom=makeMesh(g);invalidate()},
    update(t,play,hands){time=t;playing=play;active=hands.slice();request()},
    reset(){cam={...defaults[g],zoom:1};invalidate()},
    setLabels(value){labels=value;key='';request()},
    spin(value){spinning=value;last=0;request()},
    resize
  };
  new ResizeObserver(resize).observe(canvas);resize();return api;
}
window.Surfaces={scene,emblem,point,phrase,trace,view,wire,makeMesh,makePlot,address,defaults};
})();
