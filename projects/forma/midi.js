// Standard MIDI File, format 1. Times and durations are in quarter-note beats.
(()=>{
  'use strict';
  const ppq=960, text=new TextEncoder();
  const ascii=s=>Array.from(s,c=>c.charCodeAt(0));
  function tick(beat){
    const t=Math.round(beat*ppq);
    if(!Number.isSafeInteger(t)||t<0||t>0x0fffffff)throw RangeError('Invalid MIDI time');
    return t;
  }
  function vlq(n){
    const a=[n&127];
    while((n>>>=7)>0)a.unshift(128|(n&127));
    return a;
  }
  function track(name,events,end){
    const s=text.encode(name);
    const bytes=[0,255,3,...vlq(s.length),...s];
    let pos=0;
    events.sort((a,b)=>a[0]-b[0]||a[1]-b[1]);
    for(const [t,,msg] of events){
      bytes.push(...vlq(t-pos),...msg);
      pos=t;
    }
    bytes.push(...vlq(Math.max(0,end-pos)),255,47,0);
    const n=bytes.length;
    return [...ascii('MTrk'),n>>>24,(n>>>16)&255,(n>>>8)&255,n&255].concat(bytes);
  }
  function encode(events,tempi=[[0,120]],title='Forma',meter='4/4'){
    const [num,den]=meter.split('/').map(Number), lg=Math.log2(den);
    if(!Number.isInteger(num)||num<1||num>255||!Number.isInteger(lg)||lg<0||lg>7)
      throw RangeError('Invalid MIDI meter');
    const meta=[[0,0,[255,88,4,num,lg,24,8]]],hands=[new Map(),new Map()];
    let end=0;
    const changes=new Map();
    for(const [beat,bpm] of tempi){
      const us=Math.round(60000000/bpm);
      if(!Number.isSafeInteger(us)||us<1||us>0xffffff)throw RangeError('Invalid MIDI tempo');
      changes.set(tick(beat),us);
    }
    for(const [t,us] of changes){
      meta.push([t,1,[255,81,3,us>>>16,(us>>>8)&255,us&255]]);
      end=Math.max(end,t);
    }
    // A piano key can have only one attack per tick on a given channel.
    for(const [start,pitch,duration,velocity,hand] of events){
      const p=Math.round(pitch),v=Math.min(127,Math.max(1,Math.round(velocity)));
      if((hand!==0&&hand!==1)||!Number.isFinite(p)||p<0||p>127||!Number.isFinite(v)||!(duration>0))throw RangeError('Invalid MIDI note');
      const a=tick(start),b=Math.max(a+1,tick(start+duration));
      const key=hands[hand];
      if(!key.has(p))key.set(p,new Map());
      const line=key.get(p),prev=line.get(a);
      line.set(a,{a,b:Math.max(b,prev?.b||0),v:Math.max(v,prev?.v||0)});
      end=Math.max(end,b);
    }
    const tracks=[track(title,meta,end)];
    hands.forEach((pitches,ch)=>{
      const notes=[[0,0,[192+ch,0]]]; // Acoustic grand piano
      for(const [p,attacks] of pitches){
        const seq=Array.from(attacks.values()).sort((x,y)=>x.a-y.a);
        seq.forEach(({a,b,v},i)=>{
          // Release before a repeated attack, including adjacent legato notes.
          notes.push([a,2,[144+ch,p,v]],[Math.min(b,seq[i+1]?.a??b),1,[128+ch,p,0]]);
        });
      }
      tracks.push(track(ch?'Right hand':'Left hand',notes,end));
    });
    return new Uint8Array([...ascii('MThd'),0,0,0,6,0,1,0,3,ppq>>>8,ppq&255].concat(...tracks));
  }
  window.FormaMidi={encode};
})();
