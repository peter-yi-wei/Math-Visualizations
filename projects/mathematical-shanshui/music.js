// A pentatonic miniature for a modelled plucked string. All samples, including
// the room response, are made here. Audio starts only from a user gesture.
(() => {
  'use strict';
  const scale = [0, 2, 5, 7, 9]; // C D F G A
  const phrases = [
    [[0,1.55],[3,.84],[4,.49],[3,1.7],[1,.88],[0,2.15],[-2,2.6]],
    [[-2,1.8],[0,1.1],[1,.56],[3,1.4],[5,2],[4,.65],[3,2.55]],
    [[3,1.6],[1,.81],[0,1.85],[-2,.66],[-1,.72],[0,3.3]],
    [[0,1.3],[1,.45],[3,.95],[4,1.65],[6,.75],[5,1.8],[3,2.4]],
    [[3,.72],[4,.65],[5,1.65],[3,.75],[1,1.25],[0,3.2]]
  ];
  let active = null;
  const clamp = x => Number.isFinite(x) ? Math.max(0,Math.min(x,1)) : .5;
  function random(seed) {
    let x = seed|0;
    return () => {
      x = (x+0x6d2b79f5)|0;
      let v = Math.imul(x^(x>>>15),1|x);
      v ^= v + Math.imul(v^(v>>>7),61|v);
      return ((v^(v>>>14))>>>0)/4294967296;
    };
  }
  function pitch(k) {
    const semitones = 12*Math.floor(k/5)+scale[(k%5+5)%5];
    return 130.81278265 * 2**(semitones/12);
  }
  // A diffuse stereo tail with a few early wall reflections.
  function room(c) {
    const sr=c.sampleRate, buf=c.createBuffer(2, Math.round(3.6*sr), sr);
    const rand=random(14117);
    for (let ch=0;ch<2;ch++) {
      const out=buf.getChannelData(ch);
      let smooth=0;
      for(let i=Math.floor(.03*sr);i<out.length;i++){
        const t=i/sr;
        smooth+=(2*rand()-1-smooth)*.41;
        out[i]=smooth*Math.exp(-2*t)*Math.min(1,(t-.03)*30);
      }
      for(const ms of [17,28,43,59])out[Math.round(sr*(ms+ch*1.6)/1000)]=1;
    }
    return buf;
  }
  // String modes. Moving the contact point towards the bridge strengthens
  // high partials. Stiffness stretches their frequencies and they die first.
  function string(c,f,rough,rng,flageolet) {
    const sr=c.sampleRate;
    const life=(flageolet?1.14:1)*(.69+.13*rng())*(145/f)**.32;
    const buf=c.createBuffer(1,Math.ceil(sr*life*7),sr);
    const samples=buf.getChannelData(0);
    const pick=.225-.139*rough+.025*rng(), B=.000021+.000024*rng();
    const w=Math.PI*2/sr;
    for (let n=1;n<=21;n++) {
      const hz=f*n*Math.sqrt(1+B*n*n);
      if(hz>Math.min(6000,sr*.45))break;
      const a=.42*Math.sin(n*Math.PI*pick)/Math.sin(Math.PI*pick) /
        Math.pow(n,flageolet?2.65:1.76-.36*rough);
      const tau=life/(1+.072*(n*n-1));
      const len=Math.min(samples.length,Math.ceil(7*sr*tau));
      const r=Math.exp(-1/(sr*tau)), m=2*r*Math.cos(w*hz), r2=r*r;
      let prev=0, y=a*Math.sin(w*hz);
      for(let i=0;i<len;++i) {
        samples[i]+=y;
        const next=m*y-r2*prev;
        prev=y; y=next;
      }
    }
    // Brief attacks from the soundboard and the release of the finger.
    let noise=0;
    for(let i=0;i<Math.min(samples.length,sr*.19);i++){
      const t=i/sr;
      noise+=.4*(2*rng()-1-noise);
      samples[i]+=(flageolet ? .15 : 1)*(
        (.085*Math.sin(i*w*182)+.043*Math.sin(i*w*357))*Math.exp(-40*t)+
        noise*.118*Math.exp(-108*t));
      samples[i]*=Math.min(t/.003,1);
    }
    const tail=Math.round(sr*.025);
    for(let i=0;i<tail;i++)samples[samples.length-i-1]*=i/tail;
    return buf;
  }
  function strike(s,k,t,velocity,expressive=false,flageolet=false) {
    const {c,rng}=s, hz=pitch(k);
    const voice=c.createBufferSource();
    voice.buffer=string(c,hz,s.roughness,rng,flageolet);
    const g=c.createGain();
    g.gain.value=velocity*(.85+.13*rng());
    const pan=c.createStereoPanner();
    pan.pan.value=(rng()-.5)*.35;
    voice.connect(g).connect(pan).connect(s.body);
    const bend=voice.detune;
    if(expressive) {
      const delay=.14+.15*rng();
      bend.setValueAtTime(-118,t);
      bend.setValueAtTime(-118,t+.052);
      bend.linearRampToValueAtTime(3,t+delay);
      for(let j=1;j<15;j++)bend.linearRampToValueAtTime(
        (j%2?-1:1)*Math.min(j*2,13)*Math.exp(-.09*j),t+delay+j*.103);
    } else {
      bend.setValueAtTime(6,t);
      bend.exponentialRampToValueAtTime(.1,t+.088);
    }
    voice.start(t);
  }
  function sequence(s){
    if(s.c.state!=='running')return;
    const current=s.c.currentTime;
    if(s.next>current+.13)return;
    const t=Math.max(current+.02,s.next);
    const {rng}=s;
    if(s.i===0)s.phrase=phrases[Math.floor(rng()*phrases.length)];
    const [step,beats]=s.phrase[s.i];
    const center=Math.round(5*s.height);
    const high=s.i>0 && step>=3 && rng()<.18;
    strike(s,center+step+(high?5:0),t,s.i===0 ? .82 : .69,
           s.i>0 && !high && beats>1 && rng()<.43,high);
    if(s.i===0 && center+step>=0)strike(s,center+step-5,t+.096,.46);
    s.i=(s.i+1)%s.phrase.length;
    s.next=t+beats*(1.16-.55*s.trees)*(.94+.12*rng());
  }
  function update(settings={}){
    const s=active;
    if(!s)return;
    for(const k of ['height','roughness','trees','mist'])
      if(k in settings)s[k]=clamp(settings[k]);
    if(!s.rng || ('seed' in settings && (settings.seed|0)!==s.seed)){
      s.seed=settings.seed|0;
      s.rng=random(s.seed);
      s.i=0;
    }
    if(s.ready)s.wet.gain.setTargetAtTime(.17+.77*s.mist,s.c.currentTime,.24);
  }
  function stop() {
    const s=active;
    if(!s)return;
    active=null;
    clearInterval(s.timer);
    const now=s.c.currentTime;
    s.out.gain.cancelScheduledValues(now);
    s.out.gain.setTargetAtTime(0,now,.061);
    setTimeout(()=>{if(s.c.state!=='closed')s.c.close().catch(()=>{})},410);
  }
  async function start(settings={}) {
    if(active){update(settings);return}
    const Audio=window.AudioContext||window.webkitAudioContext;
    if(!Audio)throw Error('Audio is unavailable in this browser.');
    const c=new Audio();
    const s=active={c,body:c.createBiquadFilter(),wet:c.createGain(),out:c.createGain(),
      height:.5,roughness:.5,mist:.5,trees:.5};
    update(settings);
    let deadline;
    try{
      await Promise.race([c.resume(),new Promise((_,reject)=>{
        deadline=setTimeout(()=>reject(Error('Playback was blocked.')),2200);
      })]);
      if(active!==s)return;
      if(c.state!=='running')throw Error('Audio could not start.');
      const hall=c.createConvolver(), limiter=c.createDynamicsCompressor();
      hall.buffer=room(c);
      s.body.type='highshelf';
      s.body.frequency.value=1700;
      s.body.gain.value=-4;
      s.body.connect(limiter);
      s.body.connect(hall).connect(s.wet).connect(limiter);
      limiter.threshold.value=-14;
      limiter.knee.value=9;
      limiter.ratio.value=4;
      limiter.connect(s.out).connect(c.destination);
      s.out.gain.value=.58;
      s.wet.gain.value=.17+.77*s.mist;
      s.ready=true;
      s.next=c.currentTime+.045;
      sequence(s);
      s.timer=setInterval(()=>sequence(s),54);
    } catch(err) {
      if(active===s){stop();throw err}
    } finally { clearTimeout(deadline) }
  }
  window.shanMusic={start,stop,update};
})();
