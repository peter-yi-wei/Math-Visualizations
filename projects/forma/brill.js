// Linear pencils on three fixed complex curves. Polynomial coefficients ascend.
// t always denotes a degree-two coordinate. r = f(P) denotes the selected pencil.
(()=>{
'use strict';
const {PI,abs,max,min,round,cos,sin,sqrt,hypot}=Math;
const {fiber,fromNote,forward,len,sphere}=window.Pencils;
const {q,beta}=window.Elliptic;
const gamma=(1+beta)/2,Z=[0,0],I=[1,0],inf=[Infinity,0];
const polar=(r,t)=>[r*cos(t),r*sin(t)],mag=a=>hypot(...a);
const add=([x,y],[a,b])=>[x+a,y+b],sub=([x,y],[a,b])=>[x-a,y-b],shift=([x,y],n)=>[x+n,y];
const mul=([x,y],[a,b])=>[x*a-y*b,y*a+x*b],scale=([x,y],n)=>[x*n,y*n],square=([x,y])=>[x*x-y*y,2*x*y];
const div=([x,y],[a,b])=>[(x*a+y*b)/(a*a+b*b),(y*a-x*b)/(a*a+b*b)];
const root=([x,y])=>polar(sqrt(hypot(x,y)),Math.atan2(y,x)/2);
const opp=v=>scale(v,-1);
function plus(a,b,factor=1){
  return Array.from({length:max(a.length,b.length)},(_,i)=>add(a[i]||Z,scale(b[i]||Z,factor)));
}
function times(a,b){
  const c=Array(a.length+b.length-1).fill(Z);
  for(let i=0;i<a.length;i++)for(let j=0;j<b.length;j++)c[i+j]=add(c[i+j],mul(a[i],b[j]));
  return c;
}
function quotient(a,b){ // division by a monic polynomial
  const r=a.slice(),n=b.length-1,ans=Array(a.length-n);
  for(let j=ans.length-1;j>=0;j--){
    const x=ans[j]=r[j+n];
    for(let k=0;k<n;k++)r[k+j]=sub(r[k+j],mul(x,b[k]));
  }
  return ans;
}
function value(c,t){
  let v=c.at(-1);
  for(let i=c.length-2;i>=0;i--)v=add(c[i],mul(v,t));
  return v;
}
const h=[[-1,0,1],[0,-1,0,1],[-beta*gamma,0,beta+gamma+beta*gamma,0,-1-beta-gamma,0,1]].map(a=>a.map(x=>[x,0]));
// u²=H(t). Resolve the sign relative to the existing physical point. Only the
// sign needs a derivative; the magnitude and phase come from the algebraic root.
function ordinate(base,p,t){
  const g=base.g;
  if(!g){
    const a=2*PI*(p.x-base.alpha/2),m=(p.y-(base.count-128)/2)/13;
    return [Math.sinh(m)*cos(a),Math.cosh(m)*sin(a)];
  }
  const z=g===1?[p.x-base.alpha/2,p.y-base.count/24]:[p.x,p.y];
  const e=1e-6,delta=sub(q(shift(z,e)),q(shift(z,-e)));
  const direction=g===1?delta:mul(div(delta,shift(q(z),-1)),shift(square(t),-1));
  const u=root(value(h[g],t));
  return u[0]*direction[0]+u[1]*direction[1]<0?opp(u):u;
}
const atlas=new WeakMap();
function context(F){
  if(atlas.has(F))return atlas.get(F);
  const s=F.s,g=F.g;
  // The auxiliary uniformizers for g=0,1 keep all transcribed anchors finite.
  const base=g===2?F:{g,alpha:.274,count:g?3.528:128};
  const coords=new Map(),rows=F.route.map(k=>{
    const p=fromNote(F,k),key=[p.x.toFixed(10),p.y.toFixed(10),p.sheet].join('/');
    if(!coords.has(key)){
      const t=forward(base,p);
      coords.set(key,{p,t,u:ordinate(base,p,t),key});
    }
    return {...k,anchor:coords.get(key)};
  });
  const ctx={s,F,g,base,rows};atlas.set(F,ctx);return ctx;
}
function chart(g,d){
  const sign=i=>((i+1)%3===0?-1:1);
  const a=Array.from({length:d},(_,i)=>polar(1.45+.14*cos(i*2.62),.41+2*PI*i/d));
  const signs=a.map((p,i)=>sign(i));
  const coeff=Array.from({length:d-g-1},(_,i)=>polar(.16/(i+1),i*1.5+.51));
  return {kind:'chart',d,a,signs,coeff};
}
const degree=l=>l[1]===0&&abs(l[0])===1?3:4;
const lambda=l=>({kind:'lambda',l,d:degree(l)});
function defaultMap(g,d){
  if(d===2)return {kind:'pair',d};
  if(g===2&&d<=4)return lambda(d===3?I:[.75,0]);
  return chart(g,d);
}
function mapData(ctx,m){
  const {g,base,F}=ctx;
  if(m.kind==='pair')return {m,g,base:F};
  if(m.kind==='square')return {m,g,base:F};
  if(m.kind==='lambda'){
    if(g!==2)throw Error('This family lives on the double torus.');
    return {m,base,g,l:m.l};
  }
  const {a,d,signs,coeff}=m,S=[I,...coeff];
  if(d<g+1||a.length!==d||S.length!==d-g)throw Error('Incompatible pencil coordinates.');
  const B=a.reduce((b,t)=>times(b,[opp(t),I]),[I]);
  let A=[Z];
  for(let i=0;i<d;i++){
    const t=a[i],u=scale(root(value(h[g],t)),signs[i]),si=value(S,t);
    if(mag(u)<1e-5||mag(si)<1e-5||a.some((x,j)=>i!==j&&mag(sub(t,x))<.025))
      throw Error('Choose separated poles away from branch points and zeros of S.');
    const basis=quotient(B,[opp(t),I]),w=div(mul(si,u),value(basis,t));
    A=plus(A,basis.map(v=>mul(v,w)));
  }
  // (A² − H S²)/B is polynomial. Removing the common factor avoids the
  // spurious roots on the hyperelliptic conjugate of the pole divisor.
  const top=plus(times(A,A),times(h[g],times(S,S)),-1);
  const J=quotient([...top,...Array(max(0,2*d+1-top.length)).fill(Z)],B);
  return {m,g,base,A,B,S,J};
}
function evaluate(map,t,u){
  if(map.l)return add(div(u,shift(square(t),-1)),mul(map.l,t));
  const b=value(map.B,t);
  if(mag(b)<1e-8)throw Error('One of these poles coincides with a score point. Move it slightly.');
  return div(add(value(map.A,t),mul(u,value(map.S,t))),b);
}
function target(map,anchor){
  if(map.m.kind==='pair')return forward(map.base,anchor.p);
  if(map.m.kind==='square')return square(forward(map.base,anchor.p));
  return evaluate(map,anchor.t,anchor.u);
}
function equation(map,r){
  const rr=square(r);
  if(map.l){
    const a=square(map.l),b=scale(mul(r,map.l),2);
    return [shift(opp(rr),-beta*gamma),b,shift(sub(rr,a),beta+gamma),opp(b),shift(a,-1)].slice(0,map.m.d+1);
  }
  return plus(plus(map.J,map.A.map(a=>mul(a,r)),-2),map.B.map(b=>mul(b,rr)));
}
function poleAtInfinity(map,r,k){
  const {g,base,l,S}=map,choice=fiber(base,inf);
  if(g===1)return choice[0];
  const side=l?opp(l):S.at(-1);
  const first=mag(side)<1e-12?k%2: l?(side[0]<0?0:1):mag(add(r,side))<mag(sub(r,side))?0:1;
  return choice[first];
}
function poleFiber(map){
  const {m,base}=map;
  if(m.kind==='pair')return fiber(base,inf);
  if(m.kind==='square')return [...fiber(base,inf),...fiber(base,inf)];
  if(m.kind==='lambda'){
    const ends=fiber(base,inf);
    // At t=±1 a branch coordinate cancels just one of the two orders
    // of the denominator. The other poles are at the two ends of t.
    const pts=[fiber(base,[1,0])[0],fiber(base,[-1,0])[0]];
    if(m.d===4)pts.push(...ends);else pts.push(ends[map.l[0]===1?1:0]);
    return pts;
  }
  return m.a.map((a,i)=>{
    const pts=fiber(base,a),u=ordinate(base,pts[0],a);
    const chosen=scale(root(value(h[map.g],a)),m.signs[i]);
    return pts[mag(sub(u,chosen))<mag(add(u,chosen))?0:1];
  });
}
function atTarget(map,r,anchor=null){
  const {m,base}=map;
  if(!Number.isFinite(r[0])||!Number.isFinite(r[1])){
    const poles=poleFiber(map);
    if(anchor){
      const dist=poles.map(v=>len(v.vec,anchor.p.vec));
      poles.splice(dist.indexOf(min(...dist)),1);
    }
    return poles;
  }
  if(m.kind==='pair'||m.kind==='square'){
    let all;
    if(m.kind==='pair')all=fiber(base,r);
    else{
      const t=root(r);
      all=[...fiber(base,t),...fiber(base,opp(t))];
    }
    if(anchor){
      const dist=all.map(v=>len(v.vec,anchor.p.vec));
      all.splice(dist.indexOf(min(...dist)),1);
    }
    return all;
  }
  let poly=equation(map,r);
  // Factor out the chosen melody point exactly before solving the residual.
  if(anchor)poly=quotient(poly,[opp(anchor.t),I]);
  const result=[];
  let n=0;
  while(poly.length>1&&mag(poly.at(-1))<1e-12){
    poly.pop();result.push(poleAtInfinity(map,r,n++));
  }
  const roots=window.FormaRoots.solve(poly);
  for(let j=0;j<roots.length;j++){
    const t=roots[j],lifts=fiber(base,t),a=ordinate(base,lifts[0],t);
    let expected;
    if(map.l)expected=mul(sub(r,mul(map.l,t)),shift(square(t),-1));
    else{
      const den=value(map.S,t);
      if(mag(den)<1e-7){
        // Both conjugates lie over the same t when S and rB−A vanish.
        const found=roots.slice(0,j).filter(z=>mag(sub(z,t))<1e-5).length;
        const taken=anchor&&mag(sub(t,anchor.t))<1e-5&&len(anchor.p.vec,lifts[0].vec)<1e-4;
        result.push(lifts[(found+(taken?1:0))%2]);continue;
      }
      expected=div(sub(mul(r,value(map.B,t)),value(map.A,t)),den);
    }
    const error=min(mag(sub(a,expected)),mag(add(a,expected)))/(1+mag(expected));
    if(!Number.isFinite(error)||error>.0003)throw Error('This parameter is numerically singular. Try a nearby value.');
    result.push(lifts[mag(sub(a,expected))<=mag(add(a,expected))?0:1]);
  }
  if(result.length!==m.d-(anchor?1:0))throw Error('Incomplete fiber.');
  return result;
}
const pc=p=>((round(Number.isFinite(p.tone)?p.tone:p.tone===Infinity?94:28)%12)+12)%12;
function geometry(ctx,m){
  const model=mapData(ctx,m),memo=new Map();
  const rows=ctx.rows.map(k=>{
    const a=k.anchor;
    if(!memo.has(a.key)){
      const r=target(model,a),others=atTarget(model,r,a);
      const sorted=others.map((p,i)=>({p,pc:pc(p),i})).sort((a,b)=>a.pc-b.pc||a.p.vec[0]-b.p.vec[0]);
      const points=[a.p,...sorted.map(o=>o.p)],pcs=sorted.map(o=>o.pc);
      if(points.some(p=>!p.vec.every(Number.isFinite)))throw Error('Invalid surface point.');
      const both=points.some(p=>p.vec[0]<-1e-6)&&points.some(p=>p.vec[0]>1e-6);
      memo.set(a.key,{r,unit:sphere(r),points,pcs,both});
    }
    return {...k,...memo.get(a.key)};
  });
  return {ctx,m,model,rows};
}
function triad(ks){
  for(const r of ks)for(const t of [4,3])if(ks.includes((r+t)%12)&&ks.includes((r+7)%12))return [r,t===4?'major':'minor'];
  return null;
}
function measures(rows){
  let complete=0,triads=0,residual=0,both=0;
  for(const k of rows){
    const pitches=[k.p%12,...k.pcs];
    if(new Set(pitches).size===pitches.length)complete++;
    if(triad(pitches))triads++;
    if(triad(k.pcs))residual++;
    if(k.both)both++;
  }
  return {complete,triads,residual,both,count:rows.length};
}
function realize(geo,style='full'){
  const {ctx,rows,m}=geo,{s}=ctx;
  const result=window.BNVoices.arrange(s,rows,style);
  const {events,keys,breakdown}=result;
  const score=window.Recital.prepareScore({id:'bn-'+s.id,group:s.group,beats:s.beats,bars:s.bars,title:s.title,
    catalogue:s.catalogue,meter:s.meter,bpm:s.bpm,pickup:s.pickup,tempi:s.tempi,events});
  const active=new Map();
  for(const [b,p,,,h] of events)if(!h){if(!active.has(b))active.set(b,new Set());active.get(b).add(p)}
  const notes=rows.map((k,i)=>[k.p,...keys[i]]);
  return {...geo,events,tempi:s.tempi,title:s.title,score,style,active,notes,breakdown,quality:result.score,metrics:measures(rows),mode:'bn'};
}
function candidates(g,d,num=48){
  const choices=[];
  if(d===2)choices.push(defaultMap(g,2));
  if(g===2&&d===3)choices.push(lambda(I),lambda([-1,0]));
  if(g===2&&d===4){
    choices.push({kind:'square',d:4});
    for(const l of [[.75,0],[.5,0],[.25,0],[-.75,0],[-.5,0],[0,.5],[0,-.5],[0,1],[.5,.5],[.25,-.25],[1,.5],[-.5,-.5],[0,0]])choices.push(lambda(l));
  }
  if(g===2&&d===2)return choices;
  choices.push(chart(g,d));
  let seed=82343+g*331+d*899;
  const rng=()=>((seed=(1664525*seed+1013904223)>>>0)/4294967296);
  while(choices.length<num){
    const m=chart(g,d);
    m.sample=choices.length+1;
    for(let j=1;j<d;j++){
      m.a[j]=polar(.82+1.02*rng(),.41+(j+.56*(rng()-.5))*2*PI/d);
      if(rng()<.5)m.signs[j]*=-1;
    }
    m.coeff=m.coeff.map((_,j)=>polar((.1+.72*rng())/(j+1),rng()*2*PI));
    choices.push(m);
  }
  return choices;
}
// Total weights of the branch values on the target sphere. The degree-two
// branch values are NOT the branch values of a general pencil on this curve.
function ramification(map){
  const {g,m,l}=map,total=2*(g+m.d-1);
  if(m.kind==='pair')return map.base.branches.map(r=>({r,weight:1}));
  if(m.kind==='square')return g===2?[Z,[beta,0],[gamma,0],I,inf].map(r=>({r,weight:2})):null;
  const marks=[],bad=()=>{throw Error('Unresolved critical value')};
  function mark(r,weight=1){
    if(!r.every(Number.isFinite))bad();
    const old=marks.find(o=>len(sphere(r),sphere(o.r))<1e-8);
    if(old)old.weight+=weight;else marks.push({r,weight});
  }
  const sq=a=>times(a,a),diff=a=>a.slice(1).map((u,i)=>scale(u,i+1));
  function roots(a,n){
    const norm=max(...a.map(mag));
    if(!Number.isFinite(norm)||!norm||a.slice(n+1).some(x=>mag(x)>1e-8*norm)||mag(a[n])<1e-13*norm)bad();
    return window.FormaRoots.solve(a.slice(0,n+1));
  }
  // Pick the sheet on which x + y = 0. Reject uncertain signs and
  // unresolved roots. A branch mark must be safe to tap in the player.
  function sign(x,y){
    const a=mag(add(x,y)),b=mag(sub(x,y));
    if(!Number.isFinite(a+b)||min(a,b)>2e-5*max(a,b)||!max(a,b))bad();
    return a<b?1:-1;
  }
  try{
    if(m.kind==='lambda'){
      // f = v + λt, x = t², v² = U(x)/(x−1), V = U′(x)(x−1)−U(x).
      // Critical points satisfy tV + λv(x−1)² = 0. Solve the norm in x.
      const U=[[beta*gamma,0],[-beta-gamma,0],I];
      const V=[[beta+gamma-beta*gamma,0],[-2,0],I],D=[[-1,0],I];
      if(!mag(l)){
        // x=0 has one t. Each root of V has two t's sharing the same v.
        for(const x of [Z,...roots(V,2)]){
          const v=root(div(value(U,x),shift(x,-1))),w=x===Z?1:2;
          mark(v,w);mark(opp(v),w);
        }
      }else{
        const poly=plus([Z,...sq(V)],times(times(U,times(D,sq(D))),[square(l)]),-1);
        for(const x of roots(poly,total/2)){
          const t=root(x),d=shift(x,-1),v=root(div(value(U,x),d));
          const s=sign(mul(t,value(V,x)),mul(l,mul(v,square(d))));
          const r=add(mul(l,t),scale(v,s));
          mark(r);mark(opp(r));
        }
      }
    }else if(m.kind==='chart'){
      // 2u B² df/dt = Y + 2uX. At each conjugate of a selected pole,
      // the numerator has a spurious double zero. Remove B² from its norm.
      const {A,B,S}=map,H=h[g],dB=diff(B);
      const bracket=p=>plus(times(diff(p),B),times(p,dB),-1);
      const X=bracket(A),Y=plus(times(times(diff(H),S),B),times(H,bracket(S)),2);
      const norm=plus(sq(Y),times(H,sq(X)),-4),poly=quotient(norm,sq(B));
      for(const t of roots(poly,total)){
        const u=root(value(H,t)),s=sign(value(Y,t),scale(mul(u,value(X,t)),2));
        mark(evaluate(map,t,scale(u,s)));
      }
    }else return null;
    if(marks.reduce((n,v)=>n+v.weight,0)!==total)return null;
    for(const {r,weight} of marks){
      const unique=[];
      for(const p of atTarget(map,r)){
        if(!p.vec.every(Number.isFinite))bad();
        if(!unique.some(v=>len(p.vec,v)<1e-4))unique.push(p.vec);
      }
      if(m.d-unique.length!==weight)bad();
    }
    return marks;
  }catch{return null}
}

window.Brill={ramification,context,degree,lambda,chart,defaultMap,mapData,target,atTarget,geometry,realize,measures,triad,ordinate,evaluate,candidates};
})();
