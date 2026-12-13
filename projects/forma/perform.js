// Musical pitch paths on the existing pencil, with a clocked piano arrangement.
// Input is sampled once per sixteenth, independently of browser pointer frequency.
(()=>{
'use strict';
const {abs,max,min,round,floor,cos,sin,PI}=Math;
const {fromNote,forward,sphere,inner,len,liftRoute,toKey}=window.Pencils;
const clamp=(v,a,b)=>min(b,max(a,v)), mod=(n,p=12)=>((n%p)+p)%p;
const nearest=(n,near)=>n+12*round((near-n)/12);
const major=[0,2,4,5,7,9,11],minor=[0,2,3,5,7,8,10];
const styles={
 'bwv846':{title:'Flowing prelude',key:60,progression:[0,1,4,0,5,1,4,0],kind:'arp',
    description:'The bass and tenor ring beneath a stream of sixteenth notes. Your gesture shapes the upper voice.'},
 'bwv772':{title:'Echo invention',key:60,progression:[0,0,4,4,5,1,4,0],kind:'echo',
    description:'A quieter voice answers your melody two beats later, adapting the echo to the current harmony.'},
 k265:{title:'Little serenade',key:60,progression:[0,0,4,0,3,1,4,0],kind:'theme',
    description:'Paired beats and a light bass frame your phrase. Quicker strokes add passing notes.'},
 k2:{title:'Garden minuet',key:65,progression:[0,4,0,0,3,1,4,0],kind:'minuet',
    description:'A low note on beat one and two detached chords give your melody a dance rhythm.'},
 'op28-4':{title:'Evening prelude',key:64,progression:[0,6,5,4,0,3,4,0],kind:'nocturne',minor:true,
    description:'Long melody notes float over quiet repeated chords and a descending bass in E minor.'},
 'op28-7':{title:'Moonlit mazurka',key:69,progression:[0,4,0,0,3,1,4,0],kind:'mazurka',
    description:'A gentle accent on beat two and occasional dotted turns give this A major dance its lilt.'},
 elise:{title:'Letters in A minor',key:69,progression:[0,4,0,2,5,3,4,0],kind:'elise',minor:true,
    description:'Three small pulses shape each bar. A rising broken chord answers a quick turn in the upper voice.'},
 moonlight:{title:'Night on the lake',key:61,progression:[0,6,5,3,1,0,4,0],kind:'moonlight',minor:true,
    description:'Hold a singing line above continuous triplets. Each half-bar begins with a low, sustained bass.'},
 clair:{title:'Distant light',key:61,progression:[0,5,3,2,1,3,4,0],kind:'clair',
    description:'Three dotted-quarter pulses carry a low bass and floating open chords. The melody can settle on a sixth or a ninth.'},
 flax:{title:'A summer field',key:66,progression:[0,3,0,5,1,3,4,0],kind:'flax',
    description:'A five-note melody in G-flat major leaves room for a quiet answer in open fifths.'},
 bells:{title:'The bronze hour',key:61,progression:[0,5,3,4,0,1,4,0],kind:'bells',minor:true,
    description:'Low octaves alternate with broad answering chords. Hold your gesture to let the bass ring.'},
 march:{title:'March at dusk',key:67,progression:[0,3,4,0,5,1,4,0],kind:'march',minor:true,
    description:'A firm G minor bass on beats one and three alternates with clipped, offbeat chords.'}
};
const cache=new WeakMap();
function field(F){
  if(cache.has(F))return cache.get(F);
  const style=styles[F.s.id],scale=style.minor?minor:major;
  const degree=i=>style.key+12*floor(i/7)+scale[mod(i,7)];
  // Map an entire constant-pitch circle to the target. At the slit on C_2,
  // the last point is the limit from the left, which need not equal the first.
  const rows=new Map(),rails=[];
  const pitches=Array.from({length:style.kind==='march'?23:22},(_,i)=>i+59).filter(p=>scale.includes(mod(p-style.key))||(style.minor&&mod(p-style.key)===11));
  for(const p of pitches){
    const id=F.g?mod(p):p;
    if(!rows.has(id)){
      const samples=[];
      for(let j=0;j<=128;j++){
        const f=j===128?1-1e-10:j/128;
        const a=fromNote(F,{p,f,h:1}),t=forward(F,a);
        samples.push({t,unit:sphere(t),f});
      }
      const row={pc:mod(p),samples,p};
      rows.set(id,row);rails.push(row);
    }
  }
  // The paths the player sees must offer exactly the notes available to play.
  function available(pc,ch){
    const relative=mod(pc-style.key);
    if(style.kind==='flax')return [0,2,4,7,9].includes(relative);
    if(style.minor)return relative!==(ch.root===4?10:11);
    return true;
  }
  function chord(root){
    const notes=[degree(root),degree(root+2)+(style.minor&&root===4?1:0),degree(root+4)];
    const luminous=style.kind==='clair',pentatonic=style.kind==='flax';
    if(luminous||pentatonic)notes.push(degree(root+8));
    if(luminous)notes.push(degree(root+5));
    const pcs=notes.map(n=>mod(n)),majorThird=mod(notes[1]-notes[0])===4;
    const names=luminous||pentatonic?['C','D♭','D','E♭','E','F','G♭','G','A♭','A','B♭',pentatonic?'C♭':'B']:
      ['C','C♯','D','D♯','E','F','F♯','G','G♯','A','B♭','B'];
    const quality=F.s.group>=3&&mod(notes[2]-notes[0])===6?'°':majorThird?'':'m';
    const ninth=pcs.length>3&&mod(pcs[3]-pcs[0])===1?'♭9':'9';
    const sixth=luminous&&mod(pcs[4]-pcs[0])===8?'♭6':'6';
    const label=names[pcs[0]]+quality+(luminous?sixth+'/'+ninth:pentatonic?'add'+ninth:'');
    return {root,notes,pcs,label};
  }
  const result={F,style,rails,rows,pitches,chord,scale,available};
  cache.set(F,result);return result;
}
function selection(bank,gesture,ch,previous,strong,target,forced){
  const {F,style,rows,pitches}=bank,choices=[];
  const distances=new Map();
  for(const p of pitches){
    if(forced!=null&&p!==forced)continue;
    const inChord=ch.pcs.includes(mod(p));
    if(!bank.available(p,ch))continue;
    if(strong&&!inChord)continue;
    const row=rows.get(F.g?mod(p):p);
    if(!distances.has(row)){
      let sample,dist=Infinity;
      for(const point of row.samples){
        const d=2-2*inner(gesture.unit,point.unit);
        if(d<dist){dist=d;sample=point}
      }
      distances.set(row,{sample,d:Math.sqrt(max(0,dist))});
    }
    const {sample,d}=distances.get(row);
    const jump=previous==null?0:abs(p-previous);
    // Geometry sets the attraction, height shapes register, and voice leading
    // discourages leaps. Keep the same note near a tie between paths.
    const directionPenalty=previous!=null&&abs(target-previous)>2.7&&((p-previous)*(target-previous)<=0)?.82:0;
    const cost=1.54*d+.45*abs(p-target)+.12*jump+.56*max(0,jump-4)+1.35*max(0,jump-5)
      +(inChord?0:.23)+(p===previous?-.29:0)+directionPenalty;
    choices.push({cost,p,sample});
  }
  choices.sort((a,b)=>a.cost-b.cost);
  return choices[0];
}
function create(F,accompaniment=true){
  const bank=field(F),{style}=bank,{kind,key}=style,s=F.s;
  const bar=s.beats*4,clock=s.bpm,step=60/clock/4;
  const knots=[],events=[],line=[],melody=[],history=[];
  let last,prev,smoothed,velocity=0,lastGesture,held=0,activeChord,finalized=false,echoNote;
  const chordAt=i=>bank.chord(style.progression[floor(i/bar)%style.progression.length]);
  const inTime=(tick,p,duration,v,h=0)=>{
    // Give a passing tone room by substituting a quieter consonant backing note.
    if(!h&&activeChord&&[1,11].includes(mod(prev-p))){
      const options=activeChord.notes.map(q=>nearest(q,p)).filter(q=>q<prev&&[0,3,4,5,7,8,9].includes(mod(prev-q)));
      if(options.length)p=options.sort((a,b)=>abs(a-p)-abs(b-p))[0];
      v-=5;
    }
    if(!h){
      const same=events.slice(-4).find(e=>!e[4]&&e[0]===tick/4&&e[1]===p);
      if(same)return same;
    }
    const e=[tick/4,p,duration,round(clamp(v,24,86)),h];
    events.push(e);return e;
  };
  function lead(i,g,ch,strong,force=null,dyn=0){
    let target=70.75+smoothed*7.8;
    if(kind==='minuet')target-=1;
    if(kind==='nocturne'||kind==='clair')target+=1.5;
    if(kind==='bells')target-=2;
    if(kind==='elise')target+=1;
    const {p,sample}=selection(bank,g,ch,prev,strong,target,force);
    const k={b:i/4,t:sample.t,p,f:sample.f,h:1,ch,raw:g.unit};
    knots.push(k);liftRoute(F,knots,knots.length-1);
    const aim=fromNote(F,k);
    k.primary=len(aim.vec,k.points[0].vec)<=len(aim.vec,k.points[1].vec)?0:1;
    k.keys=k.points.map((v,j)=>toKey(F,v,j===k.primary?p:54));
    if(k.ram)k.keys[1-k.primary]=p;
    k.played=[k.primary];
    const attack=force!=null||p!==prev||!last||i/4-last[0]>=s.beats;
    const level=kind==='nocturne'?63:kind==='clair'?56:kind==='flax'||kind==='moonlight'?60:kind==='bells'||kind==='march'?75:68;
    const v=level+(strong?4:0)+min(8,velocity*12)+dyn+2.7*sin(i*.23);
    if(attack){
      if(last)last[2]=max(.05,i/4-last[0]-.014);
      last=inTime(i,p,s.beats,v,1);melody.push(last);
    }
    prev=p;
    return k;
  }
  function accompanimentAt(i,ch){
    if(!accompaniment)return;
    const n=i%bar,j=n%8,beat=n/4;
    const [r,third,fifth]=ch.notes;
    const bass=nearest(r,48),top=nearest(third,57),mid=nearest(fifth,56);
    const dyad=(a,b,d,v)=>{inTime(i,a,d,v);if(a!==b)inTime(i,b,d,v-3)};
    const shade=2*sin(i*.23);
    if(kind==='arp'){
      const triad=[bass,bass+mod(third-r),bass+7,bass+12,bass+12+mod(third-r)];
      // Compact inversions keep the arpeggio below the singing hand.
      if(triad[4]>=prev-1){
        const pool=Array.from({length:31},(_,a)=>a+35).filter(p=>p<prev-2&&ch.pcs.includes(mod(p)));
        if(pool.length>=5)triad.splice(0,5,...pool.slice(-5));
      }
      const a=[0,1,2,3,4,2,3,4][j];
      inTime(i,triad[a],j===0?1.91:j===1?1.65:.252,[47,41,39,42,45,36,38,41][j]+shade);
    }else if(kind==='echo'){
      if(i%2)return;
      const answer=history[i-8];
      let a=answer==null?[bass,top,mid,top][j/2]:nearest(answer,54);
      if(i%4===0||!ch.pcs.includes(mod(a))&&abs(a-prev)%12===1){
        const near=i%bar===0?bass:a;
        a=ch.notes.map(p=>nearest(p,near)).sort((x,y)=>abs(x-near)-abs(y-near))[0];
      }
      if(a===echoNote&&i%bar!==0){
        const options=ch.notes.map(q=>nearest(q,54)).filter(q=>q!==a);
        options.sort((x,y)=>abs(x-a)-abs(y-a));
        a=options[0]??a;
      }
      echoNote=a;
      inTime(i,a,.435,43+(i%4?0:5)+shade);
    }else if(kind==='theme'){
      if(j===0)inTime(i,bass,.83,47);
      if(j===4)dyad(top,mid,.59,42);
      if(j===6&&floor(i/bar)%2===1)inTime(i,mid,.21,34);
    }else if(kind==='minuet'||kind==='mazurka'){
      if(n===0)inTime(i,bass,kind==='minuet'?.78:1.45,46);
      if(beat===1||beat===2)dyad(top,mid,kind==='minuet'?.5:.86,beat===1&&kind==='mazurka'?47:40);
    }else if(kind==='elise'){
      const low=nearest(r,43);
      if(n<=2)inTime(i,[low,low+mod(fifth-r),low+12][n],n===0?.78:.245,46-n*4+shade);
    }else if(kind==='moonlight'){
      // The sixteenth gesture sample just before each triplet schedules its
      // exact fractional attack. The melody and hand-off keep their own grid.
      if(n%8===0)inTime(i,nearest(r,39),1.96,43+shade);
      if(i%4!==3){
        const a=nearest(fifth,49),b=a+mod(r-fifth),c=b+mod(third-r);
        inTime(i-i%4+(i%4)*4/3,[a,b,c][i%4],.345,[40,36,35][i%4]+shade);
      }
    }else if(kind==='clair'){
      const low=nearest(r,41),ninth=nearest(ch.notes[3],58),sixth=nearest(ch.notes[4],56);
      if(n===0)inTime(i,low,4.38,39);
      if(n===3)inTime(i,nearest(fifth,49),1.44,34);
      if(n===6)dyad(top,ninth,1.40,37+shade);
      if(n===12)dyad(mid,sixth,1.24,32+shade);
    }else if(kind==='flax'){
      const low=nearest(r,45);
      if(!n)dyad(low,low+mod(fifth-r),1.82,40+shade);
      if(n===6)inTime(i,nearest(ch.notes[3],56),1.23,34+shade);
    }else if(kind==='bells'){
      const low=nearest(r,37);
      if(!n)dyad(low,low+12,3.87,61+shade);
      if(n===4||n===10){
        dyad(top,mid,n===4?1.34:1.16,n===4?52:45);
        inTime(i,nearest(r,53),1.13,40);
      }
    }else if(kind==='march'){
      if(n===0||n===8)inTime(i,nearest(n===0?r:fifth,41),.60,n===0?61:54);
      if(n===3||n===4||n===6||n===11||n===12||n===14)
        dyad(top,mid,n%4===0?.32:.17,n%4===0?53:40);
    }else if(!(i%2)){
      if(n===0)inTime(i,bass,3.88,42);
      const a=nearest(third,56),b=nearest(fifth,59);
      dyad(a,b,.457,(j===0?38:33)+shade);
    }
  }
  function push(g){
    if(finalized)throw Error('This performance is complete');
    const start=events.length,i=line.length,n=i%bar,beat=i%4===0;
    line.push(g);
    const ch=activeChord=chordAt(i);
    const move=lastGesture?len(g.unit,lastGesture.unit):0;
    velocity=velocity*.40+move*.60;
    held=move<.032?held+1:0;
    smoothed=smoothed==null?g.height:smoothed*.32+g.height*.68;
    lastGesture=g;
    const lively=velocity>.145&&held<2;
    let pulse=beat;
    if(kind==='arp')pulse=beat||(lively&&i%2===0);
    if(kind==='echo')pulse=i%2===0;
    if(kind==='theme')pulse=beat||(lively&&n===6);
    if(kind==='minuet')pulse=beat||n===2;
    if(kind==='nocturne')pulse=i%8===0||(lively&&beat);
    if(kind==='mazurka')pulse=beat||(n===7&&lively);
    if(kind==='elise')pulse=n%2===0||(i>1&&lively);
    if(kind==='moonlight')pulse=n%8===0||(lively&&n%8===6);
    if(kind==='clair')pulse=n%6===0||(lively&&n%6===3);
    if(kind==='flax')pulse=n%4===0||(lively&&n===6);
    if(kind==='bells')pulse=n===4||n===8||(lively&&n===10);
    if(kind==='march')pulse=beat||(lively&&(n===3||n===11));
    const pending=i>0&&len(g.unit,knots.at(-1).raw)>.06;
    if(!i||n===0||(pulse&&(held<2||pending))){
      const strong=n===0||(kind==='clair'?n%6===0:kind==='elise'?false:beat&&i%8===0);
      lead(i,g,ch,strong);
    }
    history.push(prev);
    accompanimentAt(i,ch);
    return events.slice(start);
  }
  function finish(){
    if(finalized)throw Error('This performance is complete');
    finalized=true;
    const g=line.at(-1),i=line.length;
    // Resolve on a half-beat boundary, never wait for the next full bar.
    const exit=max(2,2*Math.ceil(i/2)),short=i<=2;
    const V=bank.chord(4),I=bank.chord(0);
    const tonic=nearest(key,clamp(prev,63,74));
    // In the pentatonic study approach from scale degree 5 or 2.
    const approach=tonic+(kind==='flax'?(prev<tonic-1?-5:2):prev<=tonic?-1:2);
    if(!short){
      // Clear sustained bass notes before the dominant, even on a mid-bar release.
      for(const e of events)if(e[4]===0)e[2]=min(e[2],exit/4-e[0]-.015);
      activeChord=V;lead(exit,g,V,true,approach,-8);
      if(accompaniment){
        const d=kind==='elise'?.44:kind==='clair'?1.3:.85;
        inTime(exit,nearest(key+7,48),d,44);
        inTime(exit,nearest(key+11,57),d-.01,36);
      }
    }
    const close=exit+(short?0:kind==='elise'?2:kind==='clair'?6:4);
    if(!short){activeChord=I;lead(close,g,I,true,tonic,-7)}
    const end=close/4+(short?.83:1.55);
    last[2]=end-last[0]-.06;
    if(accompaniment&&!short){
      inTime(close,nearest(key,48),1.4,46);
      inTime(close,nearest(I.notes[1],56),1.3,38);
      inTime(close,nearest(I.notes[2],58),1.25,35);
    }
    // Release any overlapping backing voices before repeated attacks.
    const sounding=new Map();
    for(const e of events){
      const id=e[1]+':'+e[4],old=sounding.get(id);
      if(old)old[2]=min(old[2],max(.018,e[0]-old[0]-.01));
      e[2]=min(e[2],end-e[0]-.015);
      sounding.set(id,e);
    }
    const bars=Math.ceil(end/s.beats),tempi=[[0,clock]];
    const score=window.Recital.prepareScore({id:'perform-'+s.id,group:s.group,beats:s.beats,bars,
      title:style.title,catalogue:s.catalogue,meter:s.meter,bpm:clock,pickup:0,tempi,events,playedBeats:end});
    return {score,knots,events,tempi,bars,title:style.title,mode:'perform',line,bank,accompaniment,melody,exit:exit/4};
  }
  return {push,finish,knots,line,events,step,bank,get chord(){return activeChord}};
}
function replay(F,line,accompaniment=true){
  const session=create(F,accompaniment);
  for(const g of line)session.push(g);
  return session.finish();
}
const camera={yaw:1.03,tilt:.06,roll:-.14,zoom:.96};
function demo(){
  return Array.from({length:64},(_,i)=>{
    const u=i/64,angle=2*PI*u;
    const height=.56*sin(angle*2-.8)+.18*sin(angle*3+.5);
    // Project the same figure-eight stroke used in the introductory example.
    const {yaw,tilt,roll}=camera;
    const raw=.72*cos(angle+.1),x=cos(roll)*raw-sin(roll)*height;
    const y=-sin(roll)*raw-cos(roll)*height,d=Math.sqrt(max(0,1-x*x-y*y));
    const proj=y*sin(tilt)+d*cos(tilt);
    const xyz=[cos(yaw)*x+sin(yaw)*proj,-sin(yaw)*x+cos(yaw)*proj,d*sin(tilt)-y*cos(tilt)];
    const norm=Math.hypot(...xyz);
    return {unit:xyz.map(v=>v/norm),height};
  });
}
window.PerformanceMusic={field,create,replay,demo,camera};
})();
