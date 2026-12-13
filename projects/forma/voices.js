// Forma's degree-d piano texture. No pitch substitution occurs: accompaniment
// voicing only adds/subtracts octaves, then Musical can omit residual pitches.
(()=>{
'use strict';
const {min,max,abs,round,floor}=Math;
const clamp=(x,l,h)=>max(l,min(h,x)),mod=n=>((n%12)+12)%12;
const intervals=[.76,.02,.38,.96,1,.92,.14,.98,.97,.97,.47,.05];
const steps=[1,.98,.94,.85,.75,.66,.49,.45,.32,.24,.17,.12,.08];
const tonic={C:0,D:2,E:4,F:5,G:7,A:9,B:11};
function keyClass(key){
  const accidental=key[1];
  return mod((tonic[key[0]]??0)+(['♯','#'].includes(accidental)?1:['♭','b'].includes(accidental)?-1:0));
}
const contexts=new WeakMap();
function context(s){
  // Each pulse includes notes sustained into that beat and other attacks
  // within it. This also recognizes the harmony of a broken chord.
  let data=contexts.get(s);
  if(data)return data;
  const masks=new Map(),active=new Map(),pickup=s.pickup||0;
  const unit=s.id==='elise'?.5:s.id==='clair'?1.5:1;
  const key=(s.key||'C major').split(' ')[0],scale=/minor/.test(s.key)?[0,2,3,5,7,8,10,11]:[0,2,4,5,7,9,11];
  let diatonic=0;
  for(const a of scale)diatonic|=1<<mod(keyClass(key)+a);
  for(const n of s.notes||[]){
    const last=floor((n.b+n.d-pickup)/unit-1e-7);
    for(let t=floor((n.b-pickup)/unit+1e-7);t<=last;t++)masks.set(t,(masks.get(t)||0)|(1<<mod(n.p)));
    if(n.h){
      const t=round(n.b*960);
      active.set(t,max(active.get(t)||0,n.p));
    }
  }
  data={masks,diatonic,active,pickup,unit};
  contexts.set(s,data);return data;
}
function compatibility(n,p){
  return intervals[abs(n-p)%12];
}
// Choose one real piano key for every point of the residual divisor. The
// greedy bass-to-treble placement is invariant under permutation of the input
// classes (up to permuting equal classes). Keep up to six octaves available
// for a high-multiplicity fiber. No unison with the anchor, even at a branch.
function place(pcs,p,old,mask){
  const m=pcs.length,keys=Array(m),ordered=Array(m);
  let placed=0;
  for(let j=0;j<m;j++){
    const center=m===1?clamp(p-15,44,55):clamp(p-14-(m-1)*2.18,38,51)+j*5.2;
    const previous=old?.[j];
    let best=Infinity,which=-1,note=0;
    for(let k=0;k<m;k++){
      if(placed&(1<<k))continue;
      const pc=pcs[k];
      const bassBonus=j===0?Number((mask&(1<<pc))!==0)*1.35+compatibility(pc,p)*.65:0;
      for(let n=(pc>=9?12:24)+pc;n<=95;n+=12){
        if(n===p)continue;
        let cost=abs(n-center)*.88+max(0,34-n)*2+max(0,n-67)*1.5
          +(previous==null?0:abs(n-previous)*.82)
          +max(0,n-max(58,p-3))*.85-bassBonus;
        if(cost>best)continue;
        for(let a=0;a<j;a++){
          const d=abs(ordered[a]-n);
          if(d===0){cost=Infinity;break}
          cost+=max(0,(min(ordered[a],n)<47?5:3)-d)*2.15;
        }
        if(cost<best||(cost===best&&n<note)){best=cost;which=k;note=n}
      }
    }
    keys[which]=note;ordered[j]=note;placed|=1<<which;
  }
  ordered.sort((a,b)=>a-b);
  return {keys,ordered};
}
function arrange(s,rows,style='musical'){
  const {masks,diatonic,active,pickup,unit}=context(s);
  const beethoven=s.group===3,debussy=s.group===4,rach=s.group===5;
  const detached=s.id==='march'||s.id==='elise';
  const bach=s.group===0,moz=s.group===1,chopin=s.group===2;
  const end=s.beatsTotal??(s.bars*s.beats+pickup);
  const events=[],keys=[],sums=[0,0,0,0];
  let old=null,previousP=null,lastBass=null,held=[],weights=0;
  for(let i=0;i<rows.length;i++){
    const {b,p,d,v,pcs}=rows[i],m=pcs.length,until=rows[i+1]?.b??end,gap=until-b;
    const beat=b-pickup,down=beat>=-1e-7&&abs(beat/s.beats-round(beat/s.beats))<1e-6;
    const pulse=abs(beat/unit-round(beat/unit))<1e-6;
    const mask=masks.get(floor(beat/unit+1e-7))||0,weight=down?1.45:pulse?1.16:1;
    const {keys:voiced,ordered}=place(pcs,p,old,mask);
    keys.push(voiced);
    events.push([b,p,min(d,end-b),v,1]);
    if(!m)continue;
    weights+=weight;
    // The anchor occasionally belongs to the lower staff while a high note
    // is held. Include those held anchor pitches when avoiding collisions.
    held=held.filter(a=>a[1]>b+1e-7);
    let lead=0,pairs=0,motion=0,harmony=0,thirds=0,heldCount=0,bits=0;
    const tone=[],harm=[];
    for(let j=0;j<m;j++){
      const n=ordered[j],pc=mod(n),bit=1<<pc,iv=abs(n-p)%12;
      let fit=intervals[iv];
      for(const a of held)fit=min(fit,compatibility(n,a[0]));
      tone.push(fit);lead+=fit;
      const h=mask&bit?1:diatonic&bit?.45:0;
      harm.push(h);harmony+=h;
      if(iv===3||iv===4||iv===8||iv===9)thirds++;
      if(old&&old.some(q=>mod(q)===pc))heldCount++;
      bits|=bit;
      const step=old?abs(n-(old[j]??n)):0;
      motion+=steps[min(12,step)];
      for(let k=0;k<j;k++)pairs+=compatibility(n,ordered[k]);
    }
    held.push([p,b+d]);
    const consonance=m===1?lead: .72*lead/m+.28*pairs/(m*(m-1)/2);
    let flavor;
    const bassStep=old?ordered[0]-old[0]:0;
    if(bach){
      const product=bassStep*(p-previousP);
      flavor=old?(product<0?1:product===0?.74:.34):.74;
    }else if(moz){
      flavor=.56*min(1,thirds)+.44*steps[min(12,abs(bassStep))];
    }else if(beethoven){
      // Open fifths reinforce the bass. Moonlight rewards a stationary
      // pedal tone, whereas the bagatelle rewards tonic–dominant motion.
      const interval=mod(p-ordered[0]);
      const support=[0,5,7].includes(interval)?1:[3,4,8,9].includes(interval)?.74:.24;
      const axis=abs(bassStep)%12;
      const movement=s.id==='moonlight'?steps[min(12,abs(bassStep))]:
        [5,7].includes(axis)?1:axis<=2?.83:.42;
      flavor=.52*support+.48*movement;
    }else if(debussy){
      // Look for soft parallel motion, open fifths and added tones.
      const color=ordered.filter(n=>[2,5,7,9,10].includes(mod(p-n))).length/m;
      const parallel=old?ordered.filter((n,j)=>abs((n-old[j])-(p-previousP))<=1).length/m:.5;
      flavor=.40*color+.35*parallel+.25*motion/m;
    }else if(rach){
      const reach=clamp((max(p,ordered[m-1])-ordered[0])/24,0,1);
      const octave=ordered.some((n,j)=>mod(n-p)===0||ordered.slice(j+1).some(q=>mod(n-q)===0));
      const bass=abs(bassStep)%12;
      const anchor=s.id==='bells'?Number(octave):[0,5,7].includes(bass)?1:.25;
      flavor=.40*reach+.30*anchor+.30*min(1,thirds);
    }else{
      let distinct=0;
      for(let x=bits;x;x&=x-1)distinct++;
      flavor=.55*(old?heldCount/m:.5)+.45*min(1,distinct/3);
    }
    sums[0]+=weight*consonance;sums[1]+=weight*motion/m;
    sums[2]+=weight*harmony/m;sums[3]+=weight*flavor;
    if(style!=='solo'){
      const full=style==='full';
      let wanted=full?m:bach?1:moz?(pulse&&!down?2:1):(pulse?3:2);
      if(!full&&beethoven)wanted=down?2:pulse?1:0;
      if(!full&&debussy)wanted=pulse?2:1;
      if(!full&&rach)wanted=down?4:pulse?3:s.id==='march'?1:2;
      if(!full&&bach&&!pulse&&abs(beat*2-round(beat*2))>1e-6)wanted=0;
      if(!full&&moz&&!pulse&&!active.has(round(b*960)))wanted=0;
      // Select the most consonant subset, favoring a stable bass and source
      // harmony. Suppress a conflicting onset instead of inventing a pitch.
      const chosen=[];
      if(full)chosen.push(...ordered);
      else while(chosen.length<wanted){
        let best=-Infinity,note;
        for(let j=0;j<m;j++){
          const n=ordered[j];
          const addedTone=debussy&&harm[j]>.4&&[2,9,10].includes(mod(p-n))&&p-n>=10;
          if((tone[j]<.60&&!addedTone)||n===p||held.some(a=>a[0]===n&&a[0]!==p))continue;
          if(chosen.some(q=>(!rach&&mod(q-n)===0)||abs(q-n)<3||compatibility(q,n)<.55))continue;
          const ref=chosen.length?chosen[0]+chosen.length*5:(lastBass??48);
          let value=3*tone[j]+1.75*harm[j]-.084*abs(n-ref)-.045*abs(n-49);
          if(addedTone)value+=1.65;
          if(rach&&chosen.some(q=>n-q===12))value+=.91;
          if(rach&&!chosen.length&&n<45)value+=.58;
          if(beethoven&&[0,5,7].includes(mod(p-n)))value+=.42;
          if(!chosen.length){
            if(n>p-3)value-=1.8;
            if(down)value-=j*.45;
            if(bach&&lastBass!=null&&(n-lastBass)*(p-previousP)<0)value+=.55;
          }else if(n<chosen[0])value-=1.8;
          if(value>best){best=value;note=n}
        }
        if(note==null)break;
        chosen.push(note);
      }
      if(chosen.length)lastBass=chosen[0];
      const stress=down?5:pulse?2:-1;
      const vel=clamp(v*(bach?.68:moz?.62:debussy?.52:rach?.73:s.id==='moonlight'?.55:.60)+stress+3-(chosen.length-1)*3,25,64);
      for(let j=0;j<chosen.length;j++){
        const dur=min(end-b,gap*(chopin?.95:moz?.70:detached?.65:debussy?.98:rach?.95:.88));
        if(dur>0)events.push([b,chosen[j],dur,round(clamp(vel-2*j,20,67)),0]);
      }
    }
    old=ordered;previousP=p;
  }
  events.sort((a,b)=>a[0]-b[0]||a[1]-b[1]||a[4]-b[4]);
  const values=sums.map(x=>clamp(100*x/(weights||1),0,100));
  const [consonance,motion,harmony,flavor]=values;
  const score=.35*consonance+.25*motion+.25*harmony+.15*flavor;
  return {events,keys,score,breakdown:{consonance,motion,harmony,style:flavor}};
}
window.BNVoices={arrange};
})();
