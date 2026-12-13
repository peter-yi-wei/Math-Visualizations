(()=>{
'use strict';
const {floor,exp,sin,cos,min,max}=Math, tau=Math.PI*2, clamp=(x,a,b)=>max(a,min(x,b));
function prepareScore(s){
  const pickup=s.pickup||0, beats=pickup+s.bars*s.beats;
  const tempi=(s.tempi||[[0,s.bpm]]).map(([b,bpm])=>({b,bpm,t:0}));
  for(let i=1;i<tempi.length;i++){
    const p=tempi[i-1];
    tempi[i].t=p.t+(tempi[i].b-p.b)*60/p.bpm;
  }
  function activeTempo(x,key){
    let i=tempi.length-1;
    while(i>0 && tempi[i][key]>x+1e-8)i--;
    return tempi[i];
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
let ac,bus,send,verb,master,voices=[],interval,runStart,offset=0,cursor=0,playing=false;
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
  }
function now(){return silent?performance.now()/1000:ac.currentTime}
function position(){return playing?clamp(offset+(now()-runStart)*rate,offset,score.duration):offset}
function release(){
  clearInterval(interval);
  for(const node of voices){
    node.gain.cancelScheduledValues(ac.currentTime);
    node.gain.setTargetAtTime(0,ac.currentTime,.010);
    setTimeout(()=>node.disconnect(),120);
  }
  voices=[];playing=false;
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
    const v=(e.v/76)**1.24*(e.h?.99:.91)*(score.group===2?1.03:1);
    const pedal=score.group===2?.16:score.group===1?.035:.058;
    strike(e.p,t+late,remaining+pedal,v,voices[e.h],late);
  }
}
function start(){
  release();
  if(offset>=score.duration-.0001)offset=0;
  if(!silent){
    voices=enabled.map(on=>{
      const v=ac.createGain();v.gain.value=on?1:0;v.connect(bus);v.connect(send);return v;
    });
    cursor=0;
    while(cursor<score.notes.length&&score.notes[cursor].end<=offset+.001)cursor++;
    for(let i=cursor;i<min(score.notes.length,cursor+5);i++)piano(score.notes[i].p);
  }
  runStart=now()+.04;playing=true;
  if(!silent){schedule();interval=setInterval(schedule,60)}
}
const api={
  get playing(){return playing}, get rate(){return rate}, get position(){return position()}, get enabled(){return enabled}, get silent(){return silent},
  async play(){
    if(waiting||playing)return; waiting=true;
    try{
      if(!ac)prepare();
      if(ac.state!=='running')await ac.resume();
      silent=ac.state!=='running';
    }catch(e){silent=true}
    waiting=false;start();
  },
  async preview(keys){
    if(playing||!keys.length)return;
    try{
      if(!ac)prepare();
      if(ac.state!=='running')await ac.resume();
      if(playing)return;
      const stamp=ac.currentTime+.012;
      for(const p of keys)strike(p,stamp,.225,.69,bus);
    }catch(e){silent=true}
  },
  pause(){offset=position();release()},
  setScore(s){const resume=playing;release();score=s;offset=0;if(resume)start()},
  seek(t){offset=clamp(t,0,score.duration);if(playing)start()},
  setRate(x){offset=position();rate=x;if(playing)start()},
  setVolume(v){volume=v;if(master)master.gain.setTargetAtTime(v,ac.currentTime,.015)},
  setHand(h,on){enabled[h]=on;if(voices[h])voices[h].gain.setTargetAtTime(+on,ac.currentTime,.018)}
};
window.Recital={player:api,prepareScore,pieces:window.SCORES.map(prepareScore)};
})();
