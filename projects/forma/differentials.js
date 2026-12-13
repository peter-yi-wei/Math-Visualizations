// Two holomorphic forms on a double cover of the square elliptic curve.
// The integration variable lives in an unwrapped copy of the base square.
(()=>{
'use strict';
const {abs,sin,cos,hypot,PI,min,max,floor,ceil,round,tanh}=Math;
const tau=2*PI,mod=(n,k=1)=>((n%k)+k)%k,clamp=(x,l,h)=>min(h,max(l,x));
const mix=(a,b,t)=>[a[0]+t*(b[0]-a[0]),a[1]+t*(b[1]-a[1])];
const distance=([x,y],[a,b])=>hypot(x-a,y-b);
const branches=[[.5,.25],[.5,-.25]];
const paths={
  duet:'Two turns',loop:'One turn',horizontal:'A cycle',vertical:'B cycle',wave:'Waves',custom:'My path'
};
function path(kind){
  const n=kind==='duet'?768:384;
  return Array.from({length:n+1},(_,i)=>{
    const u=i/n;
    if(kind==='horizontal')return [u,.38];
    if(kind==='vertical')return [.1,u-.5];
    if(kind==='wave')return [.06+.88*u,.29*sin(4*PI*u-.92)+.07*cos(2*PI*u)];
    const a=tau*(kind==='duet'?2:1)*u+.38;
    // Each turn encloses only the upper branch value. The second lift starts
    // on the other sheet even though the underlying base path repeats.
    return [.5+.42*cos(a),.115+.29*sin(a)];
  });
}
function gap(p,q,b){
  const x=q[0]-p[0],y=q[1]-p[1];
  const u=clamp(((b[0]-p[0])*x+(b[1]-p[1])*y)/(x*x+y*y||1),0,1);
  return distance(mix(p,q,u),b);
}
function changes(a,b){
  // A sample exactly on the cut uses its left lip (Elliptic.hyper convention).
  const crosses=(a[0]<=.5)!==(b[0]<=.5);
  if(!crosses)return false;
  const f=(.5-a[0])/(b[0]-a[0]);
  return abs(a[1]+f*(b[1]-a[1]))<.25;
}
function invT(z,sheet){
  const [re,im]=window.Elliptic.hyper(z,sheet);
  if(!Number.isFinite(re))return [0,0];
  const d=re*re+im*im;
  if(!d)throw Error('Draw a little farther from the pink branch points.');
  return [re/d,-im/d];
}
function position(g,z,sheet){
  const [x,y]=z,p=window.Surfaces.point;
  if(g===0)return p(0,tau*x,PI*y);
  if(g===1)return p(1,tau*x,tau*y);
  return p(2,tau*x,tau*y,sheet);
}
function integrate(poly,g=2,initial=1){
  if(!poly.length)throw Error('Draw a path first.');
  const first=poly[0];
  let sheet=g===2?initial:1,length=0,i0=0,i1=0,crossings=0;
  const nodes=[];
  const save=z=>nodes.push({z,a:g?[z[0]-first[0],z[1]-first[1]]:[0,0],b:[i0,i1],sheet,length,vec:position(g,z,sheet)});
  save(first);
  function step(a,b){
    const dx=b[0]-a[0],dy=b[1]-a[1],size=hypot(dx,dy);
    if(size<1e-12)return;
    if(g===2){
      const near=min(...branches.map(c=>gap(a,b,c)));
      if(near<.0005)throw Error('The path hits a branch point. Draw just to either side of the pink dot.');
      if(size>near*.12){
        const mid=mix(a,b,.5);step(a,mid);step(mid,b);return;
      }
      // Two-point Gauss–Legendre; evaluate the continuously lifted root at
      // each quadrature node even on a step straddling the cut.
      for(const f of [.5-Math.sqrt(3)/6,.5+Math.sqrt(3)/6]){
        const v=mix(a,b,f),[x,y]=invT(v,changes(a,v)?-sheet:sheet);
        i0+=(dx*x-dy*y)/2;i1+=(dx*y+dy*x)/2;
      }
      if(changes(a,b)){sheet=-sheet;crossings++}
    }
    length+=size;save(b);
  }
  for(let i=1;i<poly.length;i++){
    const a=poly[i-1],b=poly[i],n=max(1,ceil(distance(a,b)*176));
    for(let j=0;j<n;j++)step(mix(a,b,j/n),mix(a,b,(j+1)/n));
  }
  if(length<.015)throw Error('Drag a little farther to make a phrase.');
  function at(f){
    const x=clamp(f,0,1)*length;
    let lo=0,hi=nodes.length-1;
    while(hi-lo>1){const m=(lo+hi)>>1;if(nodes[m].length<=x)lo=m;else hi=m}
    const l=nodes[lo],r=nodes[hi],t=clamp((x-l.length)/(r.length-l.length),0,1);
    const z=mix(l.z,r.z,t),sheet=g===2&&changes(l.z,z)?-l.sheet:l.sheet;
    return {z,a:mix(l.a,r.a,t),b:mix(l.b,r.b,t),sheet,vec:position(g,z,sheet),index:lo};
  }
  return {g,initial,nodes,length,at,crossings};
}
// Describe the supplied transcription, independently of the surface.
function profile(s){
  const attacks=[];
  for(const e of s.notes){
    if(e.b!==attacks.at(-1)?.b)attacks.push({b:e.b,notes:[]});
    attacks.at(-1).notes.push(e);
  }
  const tops=attacks.map(a=>a.notes.findLast(e=>e.h)).filter(Boolean);
  const close=tops.slice(1).filter((e,i)=>abs(e.p-tops[i].p)<=2).length;
  const density=attacks.length/s.beatsTotal,texture=s.notes.length/attacks.length;
  const step=close/(tops.length-1),duration=tops.reduce((a,e)=>a+e.d,0)/tops.length;
  return {density,texture,step,duration,attacks,tops,close};
}
const roots={bwv846:60,bwv772:60,k265:60,k2:65,'op28-4':64,'op28-7':69,
  elise:69,moonlight:61,clair:61,flax:66,bells:61,march:67};
const titles={bwv846:'Prelude in two currents',bwv772:'A mirrored invention',k265:'A theme in motion',k2:'Minuet in a mirror','op28-4':'Nocturnal study','op28-7':'Mazurka in two turns',
  elise:'A returning turn',moonlight:'Triplets at midnight',clair:'Reflected light',
  flax:'A melody in five tones',bells:'An answering bell',march:'March in two voices'};
const plans={bwv846:[0,1,4,0],bwv772:[0,5,4,0],k265:[0,3,4,0],k2:[0,1,4,0],'op28-4':[0,5,4,0],'op28-7':[0,3,4,0],
  elise:[0,4,4,0],moonlight:[0,5,4,0],clair:[0,3,1,0],flax:[0,3,5,0],
  bells:[0,5,4,0],march:[0,3,4,0]};
function arrange(s,curve,listen=[true,true]){
  const {g}=curve,pr=profile(s),{id,beats}=s,minor=id==='op28-4'||s.group===3||s.group===5,key=roots[id];
  const isBach=s.group===0,moz=s.group===1,arp=id==='bwv846',inv=id==='bwv772',minuet=id==='k2';
  const scale=minor?[0,2,3,5,7,8,10]:[0,2,4,5,7,9,11];
  const degree=i=>key+scale[mod(i,7)]+12*floor(i/7);
  const bars=8,total=bars*beats,tempi=[],events=[],notes=[[],[]];
  const nearest=(array,ref)=>array.reduce((best,n)=>abs(n-ref)<abs(best-ref)?n:best);
  const voices=[null,null];
  function emit(b,p,d,v,h){
    const e=[b,p,min(total-b,max(.045,d)),round(clamp(v,26,88)),h];
    notes[h].push(e);
    if(listen[h])events.push(e);
  }
  // Repeat the same four-bar rhythm twice. All upper decisions depend on A,
  // all lower decisions on B. Never feed a lower decision into the upper line.
  for(let bar=0;bar<bars;bar++){
    const phrase=bar%4,origin=s.pickup+phrase*beats,b0=bar*beats,root=plans[id][phrase];
    if(!phrase)voices.fill(null);
    const template=pr.attacks.filter(a=>a.b>=origin-1e-7&&a.b<origin+beats-1e-7);
    tempi.push([b0,s.bpmAt(s.toTime(origin))]);
    const pitch=i=>degree(i)+(minor&&root===4&&mod(i,7)===6?1:0);
    const tones=id==='clair'?[-7,-6,-5,-3,-2]:id==='flax'?[-7,-6,-5,-3]:[-7,-5,-3];
    const chord=Array.from({length:8*tones.length},(_,j)=>pitch(root+tones[j%tones.length]+7*(floor(j/tones.length)-3)));
    const pool=(lo,hi)=>chord.filter(p=>p>=lo&&p<=hi);
    const bass=pool(39,60),top=pool(62,83);
    const modes=Array.from({length:23},(_,k)=>pitch(k-7)).filter(p=>p>=62&&p<=83);
    const rootBass=nearest(bass.filter(p=>mod(p-pitch(root),12)===0),47);
    let rIndex=0,lIndex=0,arpBase=0;
    for(const group of template){
      const offset=group.b-origin,b=b0+offset,pos=curve.at(b/total),on=abs(offset-round(offset))<1e-7;
      const A=tanh(1.65*pos.a[1]+.92*pos.a[0]),B=tanh(1.32*pos.b[1]+1.11*pos.b[0]);
      const right=group.notes.filter(n=>n.h),left=group.notes.filter(n=>!n.h);
      if(s.group>=3){
        // Preserve the opening bars' hand-specific attacks. The two pitch
        // decisions have separate histories and separate integral inputs.
        const soft=s.group===4,wide=s.group===5;
        const unit=id==='clair'?1.5:id==='elise'?.5:id==='moonlight'?2:1;
        const stress=abs(offset/unit-round(offset/unit))<1e-5;
        if(right.length){
          const e=right.at(-1),prev=voices[1],anchor=offset<1e-6;
          let p;
          if(id==='moonlight'){
            // Use a three-note cell for the inner triplets. Chordal
            // attacks carry the longer, independent soprano.
            const slot=mod(round(offset*3),3);
            if(!slot||!rIndex)arpBase=clamp(top.indexOf(nearest(top,64+6*A)),0,top.length-3);
            p=right.length>1?nearest(top,76+6*A):top[arpBase+slot];
          }else if(id==='flax'){
            const pent=modes.filter(n=>[0,2,4,7,9].includes(mod(n-key,12)));
            p=nearest(pent,73+8*A+[0,3,0,-2,-4][rIndex%5]);
          }else if(id==='elise'){
            p=!stress&&prev!=null?prev+(rIndex%2?-1:1):nearest(top,74+6*A+(anchor?2:0));
            p=clamp(p,61,84);
          }else if(id==='clair'){
            p=nearest(stress?top:modes,73+7*A+[0,3,2,0,-2][rIndex%5]);
          }else if(id==='bells'){
            p=nearest(top,74+6*A-[0,2,5][rIndex%3]);
          }else{
            p=nearest(stress?top:modes,70+7*A+(stress?3:-1));
          }
          if(phrase===3&&offset>=beats-unit&&stress)p=nearest(top.filter(n=>mod(n-key,12)===0),72);
          const d=min(beats-offset,e.d*(id==='march'?.68:id==='elise'?.9:.985));
          const v=(soft?54:wide?72:id==='moonlight'?55:63)+.31*(e.v-60)+(stress?4:0)+4*A;
          emit(b,p,d,v,1);
          if(right.length>1){
            const pad=top.filter(n=>n<=p-3);
            if(pad.length)emit(b,pad.at(-1),d*.91,v-(soft?10:14),1);
            // Reserve 61 and below for the left hand on both sheets.
            if(wide&&right.length>=3&&p>=74&&pad.at(-1)!==p-12)emit(b,p-12,d*.90,v-11,1);
          }
          voices[1]=p;rIndex++;
        }
        if(left.length){
          const e=left[0],low=pool(wide?31:36,59);
          const target=id==='elise'?43+6*lIndex:id==='moonlight'?41:
             soft?(stress?44:52):id==='bells'?39:(stress?41:52);
          const p=nearest(low,target+8*B);
          const d=min(e.d*(id==='march'?.68:id==='elise'?.91:.985),beats-offset);
          const v=(soft?39:wide?58:id==='moonlight'?37:46)+.32*(e.v-58)+(stress?4:0)+5*B;
          emit(b,p,d,v,0);
          const upper=pool(p+(p<44?6:3),min(61,p+16));
          if(left.length>=2){
            const q=(id==='moonlight'||wide)&&p<=48?p+12:id==='flax'&&p<=51?p+7:upper[0];
            if(q!=null)emit(b,q,d*.95,v-5,0);
            const extra=upper.filter(n=>q==null||abs(q-n)>2);
            if(left.length>=3&&extra.length)emit(b,extra[0],d*.92,v-9,0);
          }
          voices[0]=p;lIndex++;
        }
        continue;
      }
      if(right.length){
        const e=right.at(-1);
        let p;
        if(arp){
          const figure=[0,1,2,0,1,2],k=figure[rIndex%6];
          if(rIndex%6===0)arpBase=clamp(top.indexOf(nearest(top,67+7*A)),0,top.length-3);
          p=top[arpBase+k];
        }else if(inv){
          const figure=[0,1,2,3,1,2,0,-1],k=figure[rIndex%8];
          const center=modes.indexOf(nearest(modes,71+7*A));
          p=on?nearest(top,71+7*A):modes[clamp(center+k-1,0,modes.length-1)];
        }else{
          // The score's proportion of neighboring notes controls resistance to leaps.
          const prev=voices[1],aim=72+8*A+(moz?[0,2,4,2][rIndex%4]:[0,2,-1,1][rIndex%4]);
          const allowed=offset===0||(!moz&&on)?top:modes;
          const cost=n=>abs(n-aim)+(prev==null?0:pr.step*.48*abs(n-prev)+max(0,abs(n-prev)-4)*1.45)+(top.includes(n)?0:.42);
          p=allowed.reduce((a,n)=>cost(n)<cost(a)?n:a);
        }
        if(phrase===3&&!isBach){
          const landing=nearest(top.filter(n=>mod(n-key,12)===0),72);
          if((rIndex===0&&id==='k265')||offset>=beats-1)p=landing;
          else if(minor)p=nearest(top,70+4*A);
        }
        if(inv&&voices[1]===p&&!on){
          p=nearest(modes.filter(n=>n!==p),p+(rIndex%3===0?-2:2));
        }
        const len=min(e.d*(moz?.90:.99),beats-offset);
        emit(b,p,len,e.v*.66+25+3*A,1);voices[1]=p;
        if(!isBach&&!moz&&right.length>1){
          const pad=top.filter(n=>n<p-2);
          if(pad.length)emit(b,pad.at(-1),len*.96,e.v*.45+10,1);
        }
        rIndex++;
      }
      if(left.length){
        const e=left[0],ref=49+8*B,accent=offset===0;
        const answer=inv?[0,3,5,3,0,-3,0,3][lIndex%8]:0;
        let p=nearest(bass,ref+answer);
        if(arp){
          const start=clamp(bass.indexOf(nearest(bass,46+7*B)),0,bass.length-2);
          p=bass[start+lIndex%2];
        }else if(moz){
          p=nearest(bass,ref+(accent?-2:5));
        }else if(!isBach){
          p=nearest(bass,(accent?49:51)+7*B);
        }
        if(inv&&voices[0]===p&&lIndex%2){
          p=nearest(bass.filter(n=>n!==p),p+(lIndex%4===1?3:-3));
        }
        if(phrase===3&&accent&&abs(B)<.18)p=rootBass;
        const d=min(e.d*(moz?.80:.95),beats-offset);
        const v=(isBach?50:minor?35:43)+(accent?4:0)+4*B+.22*(e.v-60);
        emit(b,p,d,v,0);
        if(!isBach&&!moz&&left.length>=2){
          const upper=pool(p+(p<44?6:3),min(61,p+15));
          if(upper.length)emit(b,upper[0],d*.95,v-3,0);
          if(upper.length>1&&left.length>2)emit(b,upper[1],d*.92,v-6,0);
        }
        voices[0]=p;lIndex++;
      }
    }
  }
  events.sort((x,y)=>x[0]-y[0]||x[1]-y[1]);
  for(const line of notes){
    const active=new Map();
    for(const e of line){
      const last=active.get(e[1]);
      if(last)last[2]=min(last[2],max(.015,e[0]-last[0]-.005));
      active.set(e[1],e);
    }
  }
  const title=titles[id],score=window.Recital.prepareScore({id:'differential-'+id,group:s.group,beats,bars,title,
    catalogue:s.catalogue,meter:s.meter,bpm:s.bpm,pickup:0,tempi,events});
  return {mode:'forms',curve,profile:pr,notes,events,tempi,score,title,bars,listen:[...listen]};
}
window.Differentials={integrate,path,paths,arrange,profile,position,branches};
})();
