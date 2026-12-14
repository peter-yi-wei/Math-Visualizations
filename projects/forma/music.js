(()=>{
'use strict';
const {floor,exp,sin,cos,min,max}=Math, tau=Math.PI*2, clamp=(x,a,b)=>max(a,min(x,b));
function prepareScore(s){
  const pickup=s.pickup||0, beats=s.playedBeats??(pickup+s.bars*s.beats);
  const tempi=(s.tempi||[[0,s.bpm]]).map(([b,bpm])=>({b,bpm,t:0}));
  for(let i=1;i<tempi.length;i++){
    const p=tempi[i-1];
    tempi[i].t=p.t+(tempi[i].b-p.b)*60/p.bpm;
  }
  function activeTempo(x,key){
    let lo=0,hi=tempi.length;
    while(hi-lo>1){
      const mid=(hi+lo)>>>1;
      if(tempi[mid][key]>x+1e-8)hi=mid;else lo=mid;
    }
    return tempi[lo];
  }
  function toTime(b){const p=activeTempo(b,'b');return p.t+(b-p.b)*60/p.bpm}
  function toBeat(t){const p=activeTempo(t,'t');return p.b+(t-p.t)*p.bpm/60}
  const duration=toTime(beats);
  const notes=s.events.map(([b,p,d,v,h],i)=>{
    const roll=s.id==='bwv846'&&b===136?(i-s.events.length+5)*.036:0;
    const t=toTime(b)+roll,end=toTime(b+d);
    return {b,p,d,h,v,t,end,i};
  });
  return {...s,notes,pickup,beatsTotal:beats,duration,toTime,toBeat,
    bar(t){return min(s.bars,floor((toBeat(t)-pickup+1e-7)/s.beats)+1)},
    bpmAt(t){return activeTempo(t,'t').bpm}
  };
}
// A phrase is re-timed in beat space. One strictly increasing clock drives
// every voice, both views, seeking and the MIDI conductor track.
const originalOf=new WeakMap(),profiles=new WeakMap();
const styles=[
  // size, swell near the end of the phrase, melodic emphasis, metrical emphasis
  [.064,.76,.22,.115],  // Bach
  [.099,.88,.30,.160],  // Mozart
  [.204,.97,.69,.235],  // Chopin
  [.145,1.02,.53,.155], // Beethoven
  [.176,.87,.72,.105],  // Debussy
  [.189,1.06,.59,.175]  // Rachmaninoff
];
function phrasing(s){
  if(profiles.has(s))return profiles.get(s);
  const [size,swell,accent,meter]=styles[s.group]||styles[1];
  const beat=s.meter==='9/8'?1.5:s.meter==='3/8'?.5:1;
  const total=s.beatsTotal,bar=s.beats,windows=[];
  // Follow the upper voice even when the accompaniment has many more attacks.
  const line=[],melody=s.notes.some(n=>n.h===1)?s.notes.filter(n=>n.h===1):s.notes;
  for(const e of melody){
    const prev=line.at(-1);
    if(!prev||e.b-prev.b>1e-6)line.push(e);
    else if(e.p>prev.p)line[line.length-1]=e;
  }
  const shape=t=>exp(-t*t/2),weights=[];
  for(let i=0;i<line.length;i++){
    const n=line[i],a=line[i-1],z=line[i+1];
    const span=((z?.b??total)-n.b)/beat;
    const space=clamp((span-.50)/1.6,0,1);
    const crest=a&&z&&n.p>a.p&&n.p>=z.p?clamp((n.p-a.p)/7,0,1):0;
    const rest=clamp((span-n.d/beat-.07)/.75,0,1);
    const strength=.44*space+.48*crest+.42*rest;
    if(strength>.04)weights.push({at:n.b+beat*min(.26,span*.15),size:strength,width:beat*(.3+.19*space)});
  }
  // The pickup joins the first group. A short coda joins the preceding group.
  let from=0,i=0;
  for(let barNo=1;from<total-1e-8;barNo+=4){
    let to=min(total,s.pickup+(barNo+3)*bar);
    if(total-to<bar*.85)to=total;
    const cells=[],span=to-from;
    let sum=0,seconds=0;
    const marks=[from,to];
    for(let j=1;j<8*span-1e-8;j++)marks.push(from+j/8);
    for(const [b] of s.tempi||[])if(b>from&&b<to)marks.push(b);
    marks.sort((x,y)=>x-y);
    for(let j=1;j<marks.length;j++){
      const b=marks[j-1],end=marks[j];
      if(end-b<1e-9)continue;
      const t=(b+end)/2,phase=(t-from)/span;
      const bpm=s.bpmAt(s.toTime(t)),dt=60*(end-b)/bpm;
      // Gentle forward motion through the middle, breadth at the cadence.
      const cadence=swell*shape((phase-.908)/.104);
      const arc=.27*shape(phase/.078)-.41*shape((phase-.39)/.21);
      const barPhase=(t-s.pickup)/bar;
      const lift=meter*cos(tau*(barPhase-(s.group===2&&bar===3?.30:.09)));
      while(i<weights.length&&weights[i].at<t-2*beat)i++;
      let sing=0;
      for(let k=i;k<weights.length&&weights[k].at<t+2*beat;k++){
        const e=weights[k];sing+=e.size*shape((t-e.at)/e.width);
      }
      const w=size*(arc+cadence+lift+accent*min(1.2,sing));
      sum+=w*dt;seconds+=dt;cells.push({b,bpm,w});
    }
    // Center in elapsed time, not beat count. This gives the time back even
    // over a pre-existing ritardando and keeps every phrase boundary fixed.
    const mean=sum/seconds,peak=cells.reduce((a,c)=>max(a,Math.abs(c.w-mean)),0);
    const norm=.26/max(.26,peak);
    for(const cell of cells)cell.w=(cell.w-mean)*norm;
    windows.push({from,to,barNo,last:min(s.bars,Math.ceil((to-s.pickup)/bar-1e-8)),cells});
    from=to;
  }
  profiles.set(s,windows);
  return windows;
}
function rubato(score,amount=.6){
  const s=originalOf.get(score)||score;
  const depth=Number.isFinite(amount)?clamp(amount,0,1):0;
  if(!depth)return s;
  const tempi=[];
  for(const phrase of phrasing(s))for(const {b,bpm,w} of phrase.cells)tempi.push([b,bpm/(1+depth*w)]);
  const timed=prepareScore({...s,tempi});
  originalOf.set(timed,s);
  return timed;
}
let ac,bus,send,verb,master,voices=[],interval,runStart,offset=0,cursor=0,playing=false;
let live=false,held=null,generation=0;
let waking=null,previewId=0;
const ringing=new Map();
let score,rate=1,volume=.78,enabled=[true,true],silent=false,waiting=false;
  const sounds=new Map();
  function prepare(){
    const Audio=window.AudioContext||window.webkitAudioContext;
    if(!Audio)throw Error('No Web Audio');
    ac=new Audio();
    bus=ac.createGain();bus.gain.value=.78;
    const comp=ac.createDynamicsCompressor();
    comp.threshold.value=-12;comp.knee.value=10;comp.ratio.value=3.2;
    comp.attack.value=.009;comp.release.value=.22;
    master=ac.createGain();master.gain.value=volume;bus.connect(comp);comp.connect(master);master.connect(ac.destination);
    const impulse=ac.createBuffer(2,floor(ac.sampleRate*1.9),ac.sampleRate);
    let seed=1294;
    const noise=()=>((seed=Math.imul(seed,1664525)+1013904223|0)>>>0)/2147483648-1;
    for(let ch=0;ch<2;ch++){
      const b=impulse.getChannelData(ch);
      let prev=0;
      for(let i=0;i<b.length;i++){
        const s=i/ac.sampleRate-.017;
        prev=prev*.57+noise()*.43;
        b[i]=s<0?0:prev*min(1,s*62)*exp(-3.3*s);
      }
    }
    verb=ac.createConvolver();verb.buffer=impulse;
    send=ac.createGain();send.gain.value=.19;send.connect(verb);verb.connect(bus);
    const ctx=ac;
    ctx.onstatechange=()=>{
      if(ctx!==ac||ctx.state==='running'||waking||silent)return;
      if(playing||live)audioBlocked();
    };
  }
  // Call from the original tap, before any await. On iOS the default Web
  // Audio session can obey the ringer switch even at full media volume.
  function activate(){
    try{
      const session=window.navigator?.audioSession;
      if(session&&session.type!=='playback')session.type='playback';
    }catch{} // Optional API. Web Audio still works without it.
    if(!ac||ac.state==='closed'){
      try{prepare()}catch(error){
        const failed=ac;ac=master=null;
        failed?.close?.().catch(()=>{});
        throw error;
      }
    }
    if(ac.state==='running')return;
    if(waking)return waking;
    const ctx=ac,attempt=ctx.resume();
    if(ctx.state==='running')return attempt;
    // A blocked resume can stay pending indefinitely. A touch on a canvas
    // may first count as a user activation when the finger lifts.
    waking=new Promise((resolve,reject)=>{
      let done=false;
      const finish=()=>{
        if(done)return;
        done=true;clearTimeout(timer);waking=null;
        for(const name of ['pointerup','touchend'])window.removeEventListener?.(name,retry,true);
        ctx.removeEventListener?.('statechange',check);
        if(ctx===ac&&ctx.state==='running')resolve();
        else reject(Error('Audio did not start'));
      };
      const check=()=>{if(ctx.state==='running')finish()};
      const retry=()=>{
        if(ctx.state==='running')return finish();
        try{ctx.resume().then(check,check)}catch{}
      };
      const timer=setTimeout(finish,1800);
      for(const name of ['pointerup','touchend'])window.addEventListener?.(name,retry,{capture:true,passive:true});
      ctx.addEventListener?.('statechange',check);
      attempt.then(finish,finish);
    });
    return waking;
  }
function audioBlocked(){
  if(live){
    // Continue recording the gesture on a wall clock. Disconnect queued
    // notes so that a later successful resume cannot replay stale attacks.
    const elapsed=now()-runStart;
    for(const voice of voices)voice.disconnect();
    voices=[];held=null;ringing.clear();
    silent=true;runStart=now()-elapsed;
  }else{
    if(playing)api.pause();
    silent=true;
  }
  api.onAudioError?.(live);
}
  function piano(p){
    if(sounds.has(p))return sounds.get(p);
    const sr=24000,n=sr*(p<=71?13:8), f=440*2**((p-69)/12);
    const b=ac.createBuffer(1,n,sr), data=b.getChannelData(0);
    const low=clamp((60-p)/24,0,1), high=clamp((p-60)/24,0,1);
    const stiff=.000139+.00015*high+.000048*low;
    const modes=[.95-.36*low,.56+.14*low,.30+.13*low,.132+.1*low,.082,.054,.036,.008,.023,.018,.012,.009,.006,.004,.003,.002];
    for(let i=0;i<modes.length;i++){
      const h=i+1,hz=h*f*Math.sqrt((1+stiff*h*h)/(1+stiff));
      if(hz>9200)break;
      const decay=(.63+high*.53-low*.21)*(1+.35*i+.057*i*i);
      for(let s=0;s<2;s++){
        const w=tau*hz*(1+(s?1:-1)*(.00048+.00028*low))/sr;
        const r=exp(-decay*(s?.78:1.29)/sr), k=2*r*cos(w),r2=r*r;
        const N=min(n,Math.ceil(9*sr/decay));
        const level=modes[i]*(s?.37:.63), ph=i*.84+.08*s;
        let a=sin(ph-w)*level/r,b0=sin(ph)*level;
        for(let j=0;j<N;j++){
          data[j]+=b0;
          const t=k*b0-r2*a;a=b0;b0=t;
        }
      }
    }
    let z=p*119, filtered=0;
    for(let i=0;i<n;i++){
      const t=i/sr;
      if(i<2600){
        z=(Math.imul(1664525,z)+1013904223)|0;
        filtered=filtered*.67+.33*z/2147483648;
        data[i]+=filtered*.048*exp(-t*53);
      }
      data[i]*=min(1,i/(sr*.0045))*min(1,(n-i)/1800)*(.156+.015*low-.02*high);
    }
    sounds.set(p,b);return b;
  }
  function strike(p,t,len,v,destination,skip=0){
    const node=ac.createBufferSource(),amp=ac.createGain();
    node.buffer=piano(p);
    if(skip>=node.buffer.duration-.03)return;
    const release=clamp(.46+(60-p)*.006,.31,.62);
    amp.gain.setValueAtTime(0,t);
    amp.gain.linearRampToValueAtTime(v,t+.004);
    amp.gain.setValueAtTime(v,t+max(.006,len));
    amp.gain.exponentialRampToValueAtTime(.0001,t+max(.006,len)+release);
    node.connect(amp);
    if(ac.createStereoPanner){
      const pan=ac.createStereoPanner();
      pan.pan.value=clamp((p-59)/82,-.30,.30);
      amp.connect(pan);pan.connect(destination);
    }else amp.connect(destination);
    node.start(t,skip);node.stop(t+max(.006,len)+release+.02);
    return when=>{
      const cut=max(ac.currentTime,t+.006,when);
      if(cut>=t+len)return;
      amp.gain.cancelScheduledValues(cut);amp.gain.setValueAtTime(v,cut);
      amp.gain.exponentialRampToValueAtTime(.0001,cut+release);
      node.stop(cut+release+.02);
    };
  }
function now(){return silent?performance.now()/1000:ac.currentTime}
function position(){return playing?clamp(offset+(now()-runStart)*rate,offset,score.duration):offset}
function release(){
  live=false;held=null;ringing.clear();generation++;waiting=false;
  clearInterval(interval);
  for(const node of voices){
    node.gain.cancelScheduledValues(ac.currentTime);
    node.gain.setTargetAtTime(0,ac.currentTime,.010);
    setTimeout(()=>node.disconnect(),120);
  }
  voices=[];playing=false;
}
function openVoices(){
  voices=enabled.map(on=>{
    const v=ac.createGain();v.gain.value=on?1:0;v.connect(bus);v.connect(send);return v;
  });
}
function performNote(p,t,remaining,v,h,group,late=0){
  const level=(v/76)**1.24*(h?.99:.91)*(group===2?1.03:1);
  const pedal=[.058,.035,.16,.085,.17,.11][group]??.07;
  return strike(p,t,remaining+pedal,level,voices[h],late);
}
function schedule(){
  if(silent||!playing)return;
  const next=ac.currentTime+.34;
  while(cursor<score.notes.length){
    const e=score.notes[cursor],t=runStart+(e.t-offset)/rate;
    if(t>next)break;
    cursor++;
    const late=max(0,ac.currentTime-t), remaining=(e.end-e.t)/rate-late;
    if(remaining<.01)continue;
    performNote(e.p,t+late,remaining,e.v,e.h,score.group,late);
  }
}
function start(delay=.04){
  release();
  if(offset>=score.duration-.0001)offset=0;
  if(!silent){
    openVoices();
    cursor=0;
    while(cursor<score.notes.length&&score.notes[cursor].end<=offset+.001)cursor++;
    for(let i=cursor;i<min(score.notes.length,cursor+5);i++)piano(score.notes[i].p);
  }
  runStart=now()+delay;playing=true;
  if(!silent){schedule();interval=setInterval(schedule,60)}
}
const api={
  get playing(){return playing}, get rate(){return rate}, get position(){return position()}, get enabled(){return enabled}, get silent(){return silent},
  // The same audio clock drives the live pulse and the release cadence.
  beginLive(){
    release();offset=0;previewId++;
    const token=generation;
    try{
      const ready=activate();
      silent=false;
      ready?.catch(()=>{if(token===generation&&!silent)audioBlocked()});
      openVoices();
    }catch(e){silent=true}
    runStart=now()+.035;live=true;
  },
  get liveTime(){return live?(now()-runStart)*rate:0},
  liveNotes(events,source){
    if(!live||silent)return;
    const seconds=60/(source.bpm*rate);
    for(const event of events){
      const [b,p,d,v,h]=event;
      const attack=runStart+b*seconds,late=max(0,ac.currentTime-attack);
      if(late>=d*seconds)continue;
      if(h&&held)held(attack+.012);
      const off=performNote(p,attack+late,d*seconds-late,v,h,source.group);
      if(h)held=off;
      else if(off){
        for(const [key,r] of ringing)if(r.end<=attack)ringing.delete(key);
        if(ringing.has(p))ringing.get(p).off(attack);
        ringing.set(p,{off,event,end:attack+d*seconds});
      }
    }
  },
  finishLive(s,split){
    if(!live||silent){this.setScore(s);return}
    // The hand played a steady pulse. Match the first unplayed sixteenth
    // exactly, so applying the expressive ending never repeats a live note.
    runStart+=(split*60/s.bpm-s.toTime(split))/rate;
    score=s;offset=0;cursor=0;
    while(cursor<s.notes.length&&s.notes[cursor].b<split-1e-7)cursor++;
    if(held){
      let i=cursor-1;
      while(i>=0&&!s.notes[i].h)i--;
      if(i>=0)held(runStart+s.notes[i].end/rate+.035);
    }
    for(const {off,event,end} of ringing.values()){
      const cut=runStart+s.toTime(event[0]+event[2])/rate;
      if(cut<end-.001)off(cut);
    }
    ringing.clear();held=null;live=false;playing=true;
    if(!silent){schedule();interval=setInterval(schedule,60)}
  },
  cancelLive(){if(live)release()},
  async play(){
    if(waiting||playing||live)return;waiting=true;previewId++;
    const token=generation;
    try{
      const ready=activate();
      if(ready)await ready;
      if(token!==generation)return;
      if(ac.state!=='running')throw Error('Audio interrupted');
      silent=false;start();
    }catch{
      if(token===generation){waiting=false;audioBlocked()}
    }
  },
  async preview(keys){
    if(playing||waiting||live||!keys.length)return;
    const id=++previewId;
    try{
      const ready=activate();
      if(ready)await ready;
      if(id!==previewId)return;
      if(ac.state!=='running')throw Error('Audio interrupted');
      silent=false;
      const stamp=ac.currentTime+.012;
      for(const p of keys)strike(p,stamp,.225,.69,bus);
    }catch{if(id===previewId)audioBlocked()}
  },
  pause(){previewId++;offset=position();release()},
  retime(s){
    if(live||!score)return;
    const beat=score.toBeat(position());
    score=s;offset=clamp(score.toTime(beat),0,s.duration);
    if(playing)start(0);
  },
  setScore(s){const resume=playing;release();score=s;offset=0;if(resume)start()},
  seek(t){offset=clamp(t,0,score.duration);if(playing)start()},
  setRate(x){offset=position();rate=x;if(playing)start()},
  setVolume(v){volume=v;if(master)master.gain.setTargetAtTime(v,ac.currentTime,.015)},
  setHand(h,on){enabled[h]=on;if(voices[h])voices[h].gain.setTargetAtTime(+on,ac.currentTime,.018)}
};
window.Recital={player:api,prepareScore,rubato,phrasing,pieces:window.SCORES.map(prepareScore)};
})();
