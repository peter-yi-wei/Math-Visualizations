(()=>{
'use strict';
const {PI,abs,cos,sin,tanh,asin,atan2,floor,round,hypot,exp,log,min,max,sqrt}=Math;
const {q,inv,hyper,lifts,branch}=window.Elliptic,{point,phrase}=window.Surfaces;
const tau=2*PI,mod=(x,n=1)=>((x%n)+n)%n,clamp=(x,l,h)=>min(h,max(l,x)),inf=[Infinity,0];
const unit=v=>{const d=hypot(...v);return v.map(x=>x/d)};
const len=(a,b)=>hypot(a[0]-b[0],a[1]-b[1],a[2]-b[2]);
const inner=(a,b)=>a[0]*b[0]+a[1]*b[1]+a[2]*b[2];
const cross=([x,y,z],[a,b,c])=>[y*c-z*b,z*a-x*c,x*b-y*a];
const polar=(r,a)=>[r*cos(a),r*sin(a)];
function sphere([x,y]){
  if(!Number.isFinite(x)||!Number.isFinite(y))return [0,0,1];
  const s=x*x+y*y;
  return [2*x/(1+s),2*y/(1+s),(s-1)/(s+1)];
}
function plane([x,y,z]){
  const r=x*x+y*y;
  if(z>0)return r<1e-25?inf:[x*(1+z)/r,y*(1+z)/r];
  return [x/(1-z),y/(1-z)];
}
function arc(a,b,f){
  if(f<=0)return a;if(f>=1)return b;
  const d=clamp(inner(a,b),-1,1),u=Math.acos(d);
  if(d>.999999)return unit(a.map((x,i)=>x+(b[i]-x)*f));
  const k=d<-.999999999999?unit(cross(a,abs(a[0])<.8?[1,0,0]:[0,1,0])):unit(b.map((x,i)=>x-d*a[i]));
  return a.map((x,i)=>x*cos(u*f)+k[i]*sin(u*f));
}
function circle(center,r,f){
  const u=unit(cross(center,abs(center[2])<.85?[0,0,1]:[1,0,0])),v=cross(center,u);
  return center.map((x,i)=>x*cos(r)+sin(r)*(cos(tau*f)*u[i]+sin(tau*f)*v[i]));
}
const same=(x,y)=>len(sphere(x),sphere(y))<1e-8;
function graph(s,g=[1,0,2,1,2,2][s.group]){
  const pos=s.notes.map(e=>{
    const m=phrase(s,g,s.toTime(e.b));
    return {...e,f:(e.b-m.start)/(m.end-m.start)};
  });
  const pairs=[],attacks=[];
  let last,batch,held=[];
  for(const e of pos){
    if(!batch||batch.b!==e.b){batch={b:e.b,notes:[]};attacks.push(batch)}
    batch.notes.push(e);
  }
  for(const a of attacks){
    held=held.filter(e=>e.b+e.d>a.b+1e-7).concat(a.notes);
    const l=held.filter(e=>!e.h).sort((x,y)=>x.p-y.p)[0];
    const r=held.filter(e=>e.h).sort((x,y)=>y.p-x.p)[0];
    a.anchor=a.notes.findLast(e=>e.h)||a.notes[0];
    if(l&&r&&(!last||l!==last[0]||r!==last[1])){
      last=[l,r];pairs.push(last);
    }
  }
  // Maximize the number of divisors with exactly these outer notes.
  // For Mozart the sufficient statistic is the product. For Bach it is the sum on E.
  const votes=new Map(),mean=pairs.reduce((a,[l,r])=>a+l.p+r.p,0)/max(1,pairs.length);
  for(const [l,r] of pairs){
    const alpha=mod(round((l.f+r.f)*1209600),1209600)/1209600;
    const count=g===1?mod(l.p+r.p,12):l.p+r.p;
    const k=alpha+':'+count;
    if(!votes.has(k))votes.set(k,{alpha,count,hits:0});
    votes.get(k).hits++;
  }
  const choices=[...votes.values()].sort((a,b)=>b.hits-a.hits||abs(a.count-mean)-abs(b.count-mean)||a.alpha-b.alpha);
  const applied=choices[0]||{alpha:0,count:132,hits:0};
  const fit={g,s,pairs,attacks,choices,alpha:applied.alpha,count:applied.count,hits:applied.hits};
  if(g===2){
    fit.choices=[];fit.hits=pairs.filter(([a,b])=>{
      const A=fromNote(fit,a),B=fromNote(fit,b),t=forward(fit,A);
      return same(t,forward(fit,B))&&(len(A.vec,B.vec)>1e-7||branch.some(v=>same(v,t)));
    }).length;
  }
  fit.branches=g===0?[[1,0],[-1,0]]:g===1?[[0,0],[1,0],[-1,0],inf]:branch;
  const gap=new Map();
  for(let i=1;i<attacks.length;i++){
    const k=round((attacks[i].b-attacks[i-1].b)*960);
    gap.set(k,(gap.get(k)||0)+1);
  }
  [fit.step,fit.reps]=[...gap.entries()].sort((a,b)=>b[1]-a[1])[0];fit.step/=960;
  fit.route=attacks.map(({anchor:e})=>({t:forward(fit,fromNote(fit,e)),b:e.b,p:e.p,h:e.h,v:e.v,d:e.d,f:e.f}));
  return fit;
}
function make(g,x,y,sheet=1){
  if(g===0){
    const lat=asin(tanh(y/13));
    return {x,y,tone:64+y,vec:point(0,tau*x+2.35,lat)};
  }
  x=mod(x);y=mod(y);
  if(g===1)return {x,y,tone:mod(12*y,12),vec:point(1,tau*x+2.41,tau*y-.67)};
  return {x,y,sheet,tone:mod(12*(y+.77/tau),12),vec:point(2,tau*x,tau*y,sheet)};
}
function fromNote({g},{f,p,h}){
  if(g===0)return make(0,f,p-64);
  if(g===1)return make(1,f,(p-60)/12);
  const y=(p-60)/12-.77/tau;
  // On the left lip of the slit the principal physical square root changes sign.
  return make(2,f-.5,y,(h?1:-1)*(f===0&&cos(tau*y)>0?-1:1));
}
function forward({g,alpha,count},P){
  if(g===2)return hyper([P.x,P.y],P.sheet);
  if(g===1)return q([P.x-alpha/2,P.y-count/24]);
  if(!Number.isFinite(P.y))return inf;
  const v=(P.y-(count-128)/2)/13,a=tau*(P.x-alpha/2);
  return [Math.cosh(v)*cos(a),Math.sinh(v)*sin(a)];
}
function fiber(F,t){
  const {g,alpha,count}=F;
  if(g===2)return lifts(t).map(v=>make(2,v.x,v.y,v.sheet));
  if(g===1){
    const [x,y]=inv(t);
    return [1,-1].map(j=>make(1,alpha/2+j*x,count/24+j*y));
  }
  // u = w/sqrt(a) satisfies u² − 2tu + 1 = 0. Compute the larger root first.
  const [x,y]=t;
  if(!Number.isFinite(x))return [make(0,0,-Infinity),make(0,0,Infinity)];
  const A=x*x-y*y-1,B=2*x*y,N=hypot(A,B);
  let ar=sqrt(max(0,(N+A)/2)),ai=(B<0?-1:1)*sqrt(max(0,(N-A)/2));
  if(ar>abs(ai))ai=B/(2*ar);else if(ai)ar=B/(2*ai);
  const s=x*ar+y*ai<0?-1:1,rx=x+s*ar,ry=y+s*ai;
  const d=13*log(hypot(rx,ry)),f=atan2(ry,rx)/tau;
  return [1,-1].map(j=>make(0,mod(alpha/2+j*f),(count-128)/2+j*d));
}
const pitchName=p=>['C','C♯','D','E♭','E','F','F♯','G','G♯','A','B♭','B'][mod(p,12)]+(floor(p/12)-1);
function toKey(F,P,near){
  if(!F.g)return (round(P.tone)===near ? clamp(near,21,108) : clamp(round(P.tone),28,94));
  const n=round(P.tone);
  const pitch=n+12*round((near-n)/12);
  return pitch===near ? clamp(pitch,21,108) : clamp(pitch,24,96);
}
function ordered(P,previous){
  if(!previous)return P;
  const d=(i,j)=>len(previous[i].vec,P[j].vec);
  return d(0,0)+d(1,1)>d(1,0)+d(0,1)?[P[1],P[0]]:P;
}
// The color of a lift follows analytic continuation, including permutations.
// Resolve the order in smaller steps between successive attacks.
function liftRoute(F,knots,start=0){
  let prev=start?knots[start-1].points:null;
  for(let i=start;i<knots.length;i++){
    const k=knots[i];k.unit=sphere(k.t);
    if(i){
      const a=knots[i-1];
      const n=max(4,Math.ceil(Math.acos(clamp(inner(k.unit,a.unit),-1,1))*12));
      a.samples=[a.points];
      for(let j=1;j<n;j++){
        const v=arc(a.unit,k.unit,j/n);prev=ordered(fiber(F,plane(v)),prev);a.samples.push(prev);
      }
    }
    k.points=ordered(fiber(F,k.t),prev);prev=k.points;
    if(i)knots[i-1].samples.push(prev);
    k.ram=len(k.points[0].vec,k.points[1].vec)<1e-6;
  }
}
function atBeat(F,knots,b){
  let lo=0,hi=knots.length;
  while(lo+1<hi){const j=(lo+hi)>>1;if(knots[j].b<=b+1e-7)lo=j;else hi=j}
  const a=knots[lo],z=knots[lo+1],f=z?clamp((b-a.b)/(z.b-a.b),0,1):0;
  if(!z||f<1e-7)return {...a,at:lo};
  const unit=arc(a.unit,z.unit,f),t=plane(unit),anchor=a.samples[round(f*(a.samples.length-1))];
  return {t,unit,points:ordered(fiber(F,t),anchor),at:lo,keys:a.keys,ram:false};
}
function orbit(F,index,N=32){
  const c=sphere(F.branches[index]);
  const dist=min(...F.branches.map(sphere).map(b=>Math.acos(clamp(inner(c,b),-1,1))).filter(a=>a>1e-6));
  const radius=min(.55,dist*.44);
  return Array.from({length:N+1},(_,j)=>plane(circle(c,radius,j/N)));
}
window.Pencils={graph,fromNote,forward,fiber,make,arc,plane,sphere,inner,len,ordered,unit,pitchName,toKey,liftRoute,atBeat,orbit};
})();
