(()=>{
'use strict';
const {max,min,round,floor,abs}=Math;
const {fromNote,forward,toKey,liftRoute,len,arc,plane,sphere,inner}=window.Pencils;
const {prepareScore}=window.Recital;
const clamp=(x,l,h)=>min(h,max(l,x));
const mod=(x,n=12)=>((x%n)+n)%n;
const generator=seed=>()=>((seed=Math.imul(seed,1664525)+1013904223|0)>>>0)/4294967296;
const nearest=(p,center)=>p+12*round((center-p)/12);
const names={
 'bwv846':['Glass Prelude','Prelude in F major'],
 'bwv772':['Mirror Invention','Invention in C major'],
 'k265':['Little Constellation','Theme in C major'],
 'k2':['Minuet of Two Stars','Minuet in F major'],
 'op28-4':['Dusk on the Water','Prelude in E minor'],
 'op28-7':['A Letter at Dawn','Prelude in A major'],
 elise:['An Unsent Letter','Bagatelle in A minor'],
 moonlight:['Lake at Midnight','Adagio in C♯ minor'],
 clair:['Light on Still Water','Reverie in D♭ major'],
 flax:['Fields of Gold','Air in G♭ major'],
 bells:['The Last Bell','Prelude in C♯ minor'],
 march:['Winter Footsteps','March in G minor']
};
// Scale degrees of the bass. The second half answers the first.
const major=[[0,5,1,4,2,3,4,0],[0,2,3,4,5,1,4,0],[0,4,5,2,3,1,4,0],[0,3,2,5,1,4,4,0]];
const minor=[[0,5,3,4,0,1,4,0],[0,6,5,4,3,1,4,0],[0,3,6,2,5,3,4,0]];
const title=(s,seed)=>names[s.id][0]+' · '+(seed+1);
// Degree-two sketches keep an actual score point as the leading voice at every
// onset. The second lift may sound on accents if it belongs to this harmony.
const designs={
  elise:     {key:57,minor:true,plan:[0,4,0,2,5,3,4,0]},
  moonlight: {key:61,minor:true,plan:[0,6,5,3,1,0,4,0]},
  clair:     {key:61,plan:[0,5,3,2,1,3,4,0]},
  flax:      {key:54,plan:[0,3,0,5,1,3,4,0]},
  bells:     {key:61,minor:true,plan:[0,5,3,4,0,1,4,0]},
  march:     {key:55,minor:true,plan:[0,3,4,0,5,1,4,0]}
};
function study(F,seed){
  const {s}=F,{beats,id,pickup}=s,{key,minor:minorMode,plan}=designs[id];
  const bars=8,end=pickup+beats*bars,knots=[],tempi=[[0,s.bpm]];
  const scale=minorMode?[0,2,3,5,7,8,10]:[0,2,4,5,7,9,11];
  const degree=i=>key+12*floor(i/7)+scale[mod(i,7)];
  const rng=generator(9093+seed*8471+s.notes.length);
  const alternatives=minorMode?minor:major;
  const sequence=seed%3?alternatives[(seed-1)%alternatives.length]:plan;
  const variant=(seed+floor(rng()*3))%3;
  const nextTo=(pool,target)=>pool.reduce((a,b)=>abs(b-target)<abs(a-target)?b:a);
  let previous=nearest(key,72);
  for(let bar=0;bar<bars;bar++){
    const b0=pickup+bar*beats,root=sequence[bar],cadence=bar===7;
    const degreeAt=i=>degree(i)+(minorMode&&root===4&&mod(i,7)===6?1:0);
    const colors=id==='clair'?[0,2,4,5,8]:id==='flax'?[0,2,4,8]:root===4?[0,2,4,6]:[0,2,4];
    const chord=colors.map(k=>mod(degreeAt(root+k))),bass=nearest(degree(root),id==='bells'?39:44);
    const high=Array.from({length:22},(_,k)=>62+k).filter(p=>chord.includes(mod(p)));
    const top=target=>nextTo(high,target),tonic=nearest(key,72);
    const pentatonic=Array.from({length:24},(_,k)=>61+k).filter(p=>[0,2,4,7,9].includes(mod(p-key)));
    const sourceBar=(bar+2*seed)%s.bars;
    const sourceBeat=pickup+sourceBar*beats;
    const contour=F.attacks.filter(x=>x.b>=sourceBeat-1e-6&&x.b<sourceBeat+beats-1e-6);
    const accent=.95+.065*Math.sin(bar*1.16)+(bar===6?.09:0);
    if(bar)tempi.push([b0,round(s.bpmAt(s.toTime(min(sourceBeat,s.beatsTotal-.01)))*(cadence?.84:bar===6?.97:1))]);
    function add(off,p,h,d,v,strong=false){
      const b=b0+off;if(b>=end-1e-6||b<0)return;
      const k=knots.at(-1);if(k&&k.b>=b-1e-6)return;
      const time=F.g===0?beats*2:F.g===1?beats/2:beats;
      const f=F.g===2&&bar===0?b/(pickup+beats):mod(b-pickup,time)/time;
      const at=sourceBeat+off;
      const ref=contour.reduce((a,c)=>!a||abs(c.b-at)<abs(a.b-at)?c:a,null);
      const vel=ref?.anchor.v??60;
      const e={b,p,h,d:min(d,end-b),f,v:round(clamp(v*accent+.24*(vel-60)+rng()*4-2,29,84)),
        accent:strong,echo:false,harmony:chord};
      e.t=forward(F,fromNote(F,e));knots.push(e);if(h)previous=p;
    }
    const target=73+3*Math.sin((bar+variant)*1.36)+rng()*3-1.5;
    const sing=top(.45*previous+.55*target);
    if(!bar&&pickup){
      if(id==='elise'){
        add(-pickup,76,1,pickup*.44,60);
        add(-pickup/2,75,1,pickup*.46,53);
      }else add(-pickup,nearest(key+7,71),1,pickup*.88,54);
    }
    if(cadence){
      add(0,nearest(key,44),0,.97*beats,id==='bells'?66:46,true);
      add(min(beats/3,.5),tonic,1,beats*.8,58,true);continue;
    }
    if(id==='elise'){
      const eye=top(target+1.5);
      add(0,bass,0,.71,54,true);
      add(.25,bass+mod(degreeAt(root+4)-bass),0,.24,45);
      add(.5,bass+12,0,.24,41);
      add(.75,eye,1,.23,67);
      add(1,eye+(seed%2?-1:1),1,.22,55);
      add(1.25,eye,1,.23,62);
    }else if(id==='moonlight'){
      const low=nearest(degreeAt(root+4),49);
      const roll=[low,low+mod(degree(root)-low),low+mod(degree(root)-low)+mod(degreeAt(root+2)-degree(root))];
      for(let j=0;j<12;j++){
        if(j===0||j===6+(seed%2?2:0))add(j/3,j===0?sing:top(target+(bar%2?2:-2)),1,j===0?1.94:1.27,62,j===0);
        else add(j/3,roll[j%3],0,.34,[42,40,46][j%3],j===3);
      }
    }else if(id==='clair'){
      // Three groups of three eighths. Keep the short response airy.
      add(0,sing,1,1.4,55,true);
      add(.5,bass,0,3.45,39);
      add(1.5,top(target+3),1,.9,58,true);
      add(2.5,top(target+1),1,.48,47);
      add(3,nearest(degreeAt(root+4),55),0,1.38,39);
      add(3.5,top(target-1.5),1,.94,51);
    }else if(id==='flax'){
      const a=nextTo(pentatonic,target),index=pentatonic.indexOf(a);
      add(0,a,1,1.21,59,true);
      add(.5,bass,0,1.55,42);
      add(1.5,pentatonic[clamp(index+(bar%2?1:-1),0,pentatonic.length-1)],1,.49,51);
      add(2,pentatonic[clamp(index+(seed%2?0:-2),0,pentatonic.length-1)],1,.86,53,true);
    }else if(id==='bells'){
      const motto=[top(target+3),top(target),top(target-3)];
      add(0,bass,0,2.68,78,true);
      add(1,motto[0],1,.82,71,true);
      add(2,motto[1],1,.81,66,true);
      add(3,motto[2],1,.94,76,true);
    }else if(id==='march'){
      for(const off of [0,2]){
        add(off,off?nearest(degreeAt(root+4),43):bass,0,.61,76,true);
        add(off+.75,top(target-2),1,.18,60);
        add(off+1,off?top(target+2):sing,1,.34,73,true);
        add(off+1.5,top(target-2),1,.26,60);
      }
    }
  }
  return {knots,bars,pickup,tempi,title:title(s,seed),subtitle:names[id][1],seed};
}
function compose(F,seed){
  if(designs[F.s.id])return study(F,seed);
  const s=F.s,pre=s.id==='bwv846',inv=s.id==='bwv772',c1=s.id==='op28-4',c2=s.id==='op28-7',
    moz=s.group===1,minKey=c1,rng=generator(33883+seed*953+s.notes.length*13);
  const key=pre||s.id==='k2'?53:c1?52:c2?57:60;
  const scale=minKey?[0,2,3,5,7,8,10]:[0,2,4,5,7,9,11];
  const degree=i=>key+12*floor(i/7)+scale[mod(i,7)];
  const chordList=minKey?minor:major;
  const plan=chordList[seed%chordList.length].slice();
  const bars=8,beats=s.beats,pickup=s.pickup,knots=[],end=pickup+bars*beats;
  const sourceBars=Array.from({length:s.bars},(_,i)=>F.attacks.filter(a=>a.b>=pickup+i*beats-1e-7&&a.b<pickup+(i+1)*beats-1e-7));
  const fragment=2*floor(rng()*(moz?8:c1?3:c2?4:2));
  let prevTop=key+(moz&&key===53?12:16);
  const variation=floor(rng()*3);
  const add=(b,p,h,d,v,accent,echo=false)=>{
    const n=knots[knots.length-1];if(n&&b<=n.b+1e-6)return;
    const f=b<pickup+beats?(b/(pickup+beats)):mod(b-pickup,beats)/beats;
    const phase=F.g===1?mod(b,beats/2)/(beats/2):F.g===0?mod(b,beats*2)/(beats*2):f;
    const e={b,p,h,d:min(d,end-b),f:phase,v:round(clamp(v,28,86)),accent,echo};
    e.t=forward(F,fromNote(F,e));knots.push(e);
  };
  if(pickup){
    const entry=F.attacks.filter(a=>a.b<pickup);
    for(const {anchor:e} of entry)add(e.b,nearest(key+7,e.p)+(rng()>.76?-2:0),1,e.d,e.v,false);
  }
  const theme=[];
  for(let bar=0;bar<bars;bar++){
    const root=plan[bar],cadence=bar===7,b0=pickup+bar*beats;
    const chord=[degree(root),degree(root+2)+(minKey&&root===4?1:0),degree(root+4)];
    if(root===4)chord.push(degree(root+6));
    const bass=nearest(chord[0],key-5);
    const triad=(k,ref)=>nearest(chord[mod(k,chord.length)],ref);
    const dyn=1+.12*Math.sin((bar+.3)*.96)+(bar===6?.08:0)-(cadence?.13:0);
    const template=sourceBars[pre?(seed+bar)%30:inv?bar:(fragment+bar)%s.bars];
    if(pre){
      const step=F.step,half=round(beats/step/2);
      const ten=triad(1,bass+5);
      const base=[bass,ten,triad(2,bass+9),triad(0,bass+13),triad(1,bass+17)];
      while(base[2]<=base[1])base[2]+=12;
      for(let k=3;k<base.length;k++)while(base[k]<=base[k-1])base[k]+=12;
      const pattern=[[0,1,2,4,3,2,3,4],[0,1,3,2,4,3,2,3],[0,1,2,3,4,2,4,3]][variation];
      for(let j=0;j<half*2;j++){
        const k=j%half,p=base[pattern[k]];
        if(cadence&&j===half){add(b0+j*step,key+12,1,beats/2,64,true,true);break}
        const shade=template[j]?.anchor.v||62;
        add(b0+j*step,p,k<2?0:1,k<2?(half-k)*step-.04:step*.97,shade*dyn,k===0,k===0&&j===0);
      }
    }else if(inv){
      const motifs=[[0,2,1,3,2,0,1,2],[0,1,3,2,4,2,3,1],[0,2,4,3,1,2,1,0]],m=motifs[variation];
      const L=round(beats/F.step),shift=root>3?root-7:root;
      for(let j=0;j<L;j++){
        if(cadence&&j===L/2){add(b0+j*F.step,key+12,1,beats/2,62,true,true);break}
        const h=((j<L/2)!==(bar%2===1))?1:0;
        const p=degree(shift+(bar%3===2?4-m[j%8]:m[j%8]))+(h?12:0);
        add(b0+j*F.step,p,h,F.step*.92,(template[j%template.length]?.anchor.v||66)*dyn,j%4===0,j%(L/2)===0);
      }
    }else{
      const origin=pickup+((fragment+bar)%s.bars)*beats;
      let j=0;
      for(const group of template){
        const off=group.b-origin,b=b0+off,down=abs(off)<1e-6;
        const e=group.anchor,bright=e.h,upper=group.notes.filter(n=>n.h).length;
        if(cadence){if(j===0)add(b0,key+12,1,beats*.96,61,true,true);break}
        const accent=down||(moz&&abs(off-round(off))<.0001);
        const center=moz?(key===53?70:75):c1?72:74;
        let p;
        if(bright){
          const jump=[-2,-1,1,2,3,-3][floor(rng()*6)];
          let guess=down?triad((bar+variation)%3,center):prevTop+jump;
          if(bar===4&&theme[j]!=null)guess=theme[j]+(seed%2?2:-2);
          if(bar===6&&down)guess=nearest(chord[1],center);
          const pool=[];
          for(let k=0;k<21;k++){
            const note=degree(k),strong=chord.some(x=>mod(x-note)===0);
            if((down&&!strong)||abs(note-center)>8)continue;
            pool.push({p:note,cost:abs(note-guess)*1.4+abs(note-prevTop)*.45+abs(note-center)*.22+(!strong?.95:0)+rng()*.68});
          }
          p=pool.sort((a,b)=>a.cost-b.cost)[0].p;
          if(bar===0)theme[j]=p;
          prevTop=p;
        }else{
          p=down?bass:triad(c1?[0,1,2,1][j%4]:j,bass+(c1?5:(j%3===0?0:6)));
        }
        const v=e.v*dyn+(bright?0:c1?-6:4);
        add(b,p,bright,min(e.d,beats-off)*.97,v,accent,down||(!bright&&j%2===0)||upper>1);
        if(c1)knots.at(-1).harmony=chord.map(p=>mod(p));
        j++;
      }
    }
  }
  const tempi=[[0,s.bpm]];
  for(let i=1;i<bars;i++){
    const bpm=s.bpmAt(s.toTime(min(s.beatsTotal-.01,pickup+(i+fragment)*beats)));
    tempi.push([pickup+i*beats,round(bpm*(i===bars-1?.81:i===bars-2?.95:1))]);
  }
  return {knots,bars,pickup,tempi,title:title(s,seed),subtitle:names[s.id][1],seed};
}
function fromPath(F,path,orbit=false){
  const s=F.s,beats=s.beats,pulse=s.group===0||s.id==='elise'?.25:s.id==='moonlight'?1/3:.5;
  const perBar=round(beats/pulse),bars=orbit?ceilBars(32,perBar):4,n=bars*perBar;
  function ceilBars(size,count){return max(2,Math.ceil(size/count))}
  const lengths=[0],vectors=path.map(sphere);
  for(let i=1;i<vectors.length;i++)lengths.push(lengths[i-1]+Math.acos(clamp(inner(vectors[i-1],vectors[i]),-1,1)));
  const total=lengths[lengths.length-1];
  const count=total<1e-6?1:n+1;
  const knots=Array.from({length:count},(_,j)=>{
    const x=j*total/n;let i=1;
    while(i<lengths.length-1&&lengths[i]<x)i++;
    const value=j===0?path[0]:j===n?path[path.length-1]:plane(arc(vectors[i-1],vectors[i],(x-lengths[i-1])/max(1e-11,lengths[i]-lengths[i-1])));
    return {t:value,b:j*pulse,d:j===n?beats*.8:pulse*.92,v:j%perBar===0?70:55,h:1,accent:j%perBar===0};
  });
  return {knots,bars:count===1?1:bars+1,pickup:0,tempi:[[0,s.bpm]],title:count===1?'A single fiber':orbit?'Branch loop':'Your melody',subtitle:'Free path'};
}
// Convert a path into a score only after recovering the two points of every fiber.
// Each resulting MIDI note keeps the index of its source point on the curve.
function realize(F,mode,choice,both=true){
  const s=F.s;
  const info=mode==='source'?{knots:F.route.map(k=>({...k})),tempi:s.tempi,bars:s.bars,pickup:s.pickup,title:s.title,subtitle:s.catalogue}:
    mode==='compose'?compose(F,choice):fromPath(F,choice.path,choice.orbit);
  const {knots,bars,tempi,pickup}=info;
  liftRoute(F,knots);
  const events=[],last=[null,null],end=mode==='source'?s.beatsTotal:bars*s.beats+pickup;
  let prev=[51,70];
  for(let i=0;i<knots.length;i++){
    const k=knots[i],next=knots[i+1]?.b??end,gap=next-k.b;
    const manual=mode==='draw',h=k.h;
    const aim=manual?null:fromNote(F,k);
    let j=manual?1:len(aim.vec,k.points[0].vec)<=len(aim.vec,k.points[1].vec)?0:1;
    let lead=manual?toKey(F,k.points[j],prev[1]):toKey(F,k.points[j],k.p);
    let mate=toKey(F,k.points[1-j],manual?prev[0]:h?clamp(lead-15,43,57):clamp(lead+14,62,74));
    if(manual&&F.g>0){
      lead=nearest(lead,clamp(prev[1],64,73));mate=nearest(mate,clamp(prev[0],45,55));
    }
    if(k.ram)mate=lead;
    k.keys=j?[mate,lead]:[lead,mate];k.primary=j;k.played=[];
    const emit=(idx,hand,duration,v)=>{
      const p=k.keys[idx],old=last[hand];
      if(old&&old[0]+old[2]>k.b)old[2]=max(.005,k.b-old[0]-.002);
      const a=[k.b,p,min(end-k.b,max(.016,duration)),round(clamp(v,23,94)),hand];
      events.push(a);last[hand]=a;prev[hand]=p;k.played.push(idx);
    };
    const tight=both||manual;
    emit(j,h,tight?min(k.d,gap*.96):k.d,k.v);
    const consonant=[0,3,4,5,7,8,9].includes(mod(lead-mate));
    // In the slow prelude let held soprano notes outlive the left-hand pulse.
    const fitsHarmony=!k.harmony||(mate!==lead&&k.harmony.includes(mod(mate)));
    const interrupt=k.harmony&&!h&&last[1]&&last[1][0]+last[1][2]>k.b;
    if(!k.ram&&(tight||((k.accent||k.echo)&&consonant&&fitsHarmony&&!interrupt))){
      const duration=tight?gap*.89:min(s.beats/2,max(gap*.9,.5));
      emit(1-j,1-h,duration,k.v*(tight?.73:.70));
    }
  }
  const score=prepareScore({id:'fiber-'+s.id,title:info.title,catalogue:s.catalogue,group:s.group,beats:s.beats,meter:s.meter,bpm:s.bpm,bars,pickup,tempi,events,playedBeats:end});
  const distances=knots.slice(1).map((k,i)=>Math.acos(clamp(inner(k.unit,knots[i].unit),-1,1)));
  const angle=distances.reduce((x,y)=>x+y,0);
  return {...info,events,score,angle,mode,both,average:angle/score.duration};
}
window.Composer={realize,fromPath,compose};
})();
