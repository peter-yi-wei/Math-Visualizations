/* A landscape of layered ink washes, generated from a single seed. */
(function () {
'use strict';
const {sin,cos,PI,min,max,abs,sqrt,exp,pow,floor,ceil,round}=Math, TAU=PI*2, W=1600;
const palettes=[
 {name:'Ink',paper:'#f6f3eb',sky:'#efede3',rock:'#59605e',ink:'#192425',deep:'#111918',dawn:'#c34229',mist:'#f9f7f0'},
 {name:'Jade',paper:'#f4f4e8',sky:'#e5ece1',rock:'#557973',ink:'#153b35',deep:'#0c2b2b',dawn:'#cd5230',mist:'#f7f7e9'},
 {name:'Ochre',paper:'#f9edda',sky:'#f6e1c9',rock:'#a3714f',ink:'#633c2c',deep:'#362a26',dawn:'#ba361e',mist:'#fbf3e2'},
 {name:'Indigo',paper:'#eff0f4',sky:'#d8deea',rock:'#53688d',ink:'#243554',deep:'#1b253e',dawn:'#c75d51',mist:'#f3f3f1'}
];
function rand(a){return ()=>{a|=0;a=a+0x6D2B79F5|0;let t=Math.imul(a^a>>>15,1|a);t=t+Math.imul(t^t>>>7,61|t)^t;return ((t^t>>>14)>>>0)/4294967296}}
function noiseTable(){let r=rand(1818);return Float32Array.from({length:65536},()=>r()*2-1)}
const T=noiseTable(), fade=x=>x*x*(3-2*x), mix=(a,b,x)=>a+(b-a)*x, clamp=(x,a=0,b=1)=>min(b,max(a,x));
function noise(x,y=0){
 let u=floor(x),v=floor(y),n=(u+Math.imul(v,521))&65535,d=fade(x-u),e=fade(y-v);
 return mix(mix(T[n],T[(n+1)&65535],d),mix(T[(n+521)&65535],T[(n+522)&65535],d),e)
}
function rgb(hex){return [parseInt(hex.slice(1,3),16),parseInt(hex.slice(3,5),16),parseInt(hex.slice(5),16)]}
function blend(a,b,f){a=rgb(a);b=rgb(b);return '#'+a.map((v,i)=>round(mix(v,b[i],clamp(f))).toString(16).padStart(2,'0')).join('')}
function seg(c,x,y,u,v,color,width,alpha=1){c.beginPath();c.moveTo(x,y);c.lineTo(u,v);c.strokeStyle=color;c.lineWidth=width;c.globalAlpha=alpha;c.stroke()}
function poly(c,a,ink,alpha=1){
 c.beginPath();c.moveTo(a[0],a[1]);for(let i=2;i<a.length;i+=2)c.lineTo(a[i],a[i+1]);c.closePath();c.globalAlpha=alpha;c.fillStyle=ink;c.fill()
}
function spot(c,x,y,w,h,color,alpha=1,rot=0){
 c.beginPath();c.ellipse(x,y,max(.03,w),max(.03,h),rot,0,TAU);c.fillStyle=color;c.globalAlpha=alpha;c.fill()
}
function wash(c,x,y,rx,ry,color,opacity){
 c.save();c.translate(x,y);c.scale(rx,ry);let f=c.createRadialGradient(0,0,0,0,0,1);
 f.addColorStop(0,color);f.addColorStop(1,color+'00');c.globalAlpha=opacity;c.fillStyle=f;c.fillRect(-1,-1,2,2);c.restore()
}
const temp=(w,h)=>{let canvas=document.createElement('canvas');canvas.width=round(w);canvas.height=round(h);return canvas};
let grain;
function paper(c,w,h,scale){
 if(!grain){
   grain=temp(768,768);let g=grain.getContext('2d'),im=g.createImageData(768,768),a=im.data,r=rand(879);
   for(let y=0,i=0;y<768;y++)for(let x=0;x<768;x++,i+=4){
     let n=(r()+r()-1)*31+noise(x*.14,y*.2)*8+noise(x*.05,y*.08)*5;
     a[i]=a[i+1]=a[i+2]=n<0?33:255;a[i+3]=abs(n)*.83;
   }
   g.putImageData(im,0,0);
   for(let j=0;j<5500;j++){let x=r()*768,y=r()*768,d=r()*PI;seg(g,x,y,x+cos(d)*r()*9,y+sin(d)*r()*7,r()>.45?'#fffce6':'#3e3627',.2+r()*.65,r()*.12)}
 }
 c.save();c.globalAlpha=.62;c.scale(1/scale,1/scale);c.fillStyle=c.createPattern(grain,'repeat');c.fillRect(0,0,w*scale,h*scale);c.restore()
}
function sun(c,x,y,r,p,seed){
 let R=rand(seed);wash(c,x,y,r*3.6,r*3.6,p.dawn,.083);
 for(let k=0;k<4;k++){
   c.beginPath();for(let a=0;a<TAU;a+=.03){
     let rad=r*(.986+.02*k/4+noise(a*8,10+k)*.011);c.lineTo(x+cos(a)*rad,y+sin(a)*rad)
   }
   let g=c.createLinearGradient(x,y-r,x,y+r);g.addColorStop(0,p.dawn);g.addColorStop(1,blend(p.dawn,p.paper,.25));
   c.fillStyle=g;c.globalAlpha=.49;c.closePath();c.fill()
 }
 for(let j=0;j<600;j++){let d=r*sqrt(R()),t=TAU*R();spot(c,x+cos(t)*d,y+sin(t)*d,R()*1.65,.3+R()*.75,p.paper,R()*.18)}
}
function gull(c,x,y,s,turn,p){
 c.save();c.translate(x,y);c.rotate(turn);c.scale(s,s);
 c.fillStyle=p.deep;c.globalAlpha=.93;c.beginPath();c.moveTo(-11,-3);c.quadraticCurveTo(-6,-4,-.5,1);c.quadraticCurveTo(3,-5,11,-5);
 c.quadraticCurveTo(4,-3,1,2.3);c.lineTo(2,2.8);c.lineTo(-1.6,2.4);c.quadraticCurveTo(-6,-2,-11,-3);c.fill();c.restore()
}
function smallTree(c,x,y,h,col,R,ghost=false){
 c.save();c.translate(x,y);c.scale(h,h);c.rotate((R()-.48)*.23);
 const shade=ghost?.34:.91;
 poly(c,[-.024,.03,.011,-.98,.024,0],col,shade);
 for(let k=0;k<8;k++){
   let y=-.98+k*.112,w=(.065+k*.031)*(.72+R()*.53);
   for(let b of [-1,1]){
     let t=b*w*(.68+R()*.55);
     if(ghost)seg(c,0,y,t,y+.11,col,.02,shade);
     else poly(c,[0,y-.05,t*.72,y+.06,t,y+.062,t*.44,y+.111,0,y+.118],col,.43+R()*.43)
   }
 }
 c.restore()
}
function mountain(s,H,base,amp,id){
 const R=rand(s.seed*37+id*851),offset=R()*900;
 const levels=s.geo.levels[id-1],N=levels.length-1;
 let values=new Float32Array(W+1),smooth=new Float32Array(W+1);
 const q=.36+.34*s.roughness;
 for(let x=0;x<=W;x++){
   let i=x*N/W,k=floor(i),hill=mix(levels[k],levels[min(N,k+1)],i-k);
   let n=0,weight=1,freq=1/63;
   for(let k=0;k<7;k++){n+=weight*noise(x*freq+offset,k*12+id*5);weight*=q;freq*=2.03}
   const m=amp*(.49+.77*s.height);
   smooth[x]=H*(base-m*hill);
   values[x]=max(.028*H,smooth[x]-H*m*.17*s.roughness*(.15+.85*sqrt(hill))*n);
 }
 return {values,smooth,base:base*H,amp:amp*H,offset,id,q};
}
function edge(c,z,bottom){
 c.beginPath();c.moveTo(-2,bottom);c.lineTo(-2,z[0]);for(let i=0;i<=W;i++)c.lineTo(i,z[i]);c.lineTo(W+2,z[W]);c.lineTo(W+2,bottom);c.closePath()
}
function ridge(c,m,s,p,tone,detail,fast){
 const {values:z,base,amp,id,offset}=m,R=rand(s.seed*101+id*641),ink=blend(p.rock,p.ink,clamp((tone-.25)*1.37));
 let bottom=base+amp*.15, top=base-amp*1.16, col=blend(p.paper,ink,tone),light=blend(col,p.paper,.47);
 let fill=c.createLinearGradient(0,top,0,bottom);fill.addColorStop(0,col);fill.addColorStop(.44,blend(col,p.paper,.16));
 fill.addColorStop(.78,blend(col,p.paper,.58));fill.addColorStop(1,blend(col,p.paper,.94));
 c.save();c.globalAlpha=1;edge(c,z,bottom);c.fillStyle=fill;c.fill();c.clip();
 for(let i=0;i<(fast?34:110);i++){
   let x=R()*W, y=mix(z[round(x)],bottom,R()*.94);
   wash(c,x,y,50+R()*160,30+R()*110,R()<.36?p.ink:p.paper,.04+R()*.22*tone)
 }
 if(detail>0){
  // Creases descend along warped paths from the sampled crest.
  const strands=round((fast?365:1320)*detail);
  for(let i=0;i<strands;i++){
   const x=R()*W,xi=round(x),y=z[xi],h=bottom-y;
   if(h<12)continue;
   const slope=(z[min(W,xi+13)]-z[max(0,xi-13)])/26;
   const direction=clamp(slope*.32,-.66,.66)+noise(x*.016,offset)*.34;
   const width=R()<.16?6+R()*33:.35+R()*3.2;
   let dark=slope>.06?R()>.15:R()>.64, pen=dark?ink:p.paper;
   const strength=(.036+.24*R())*tone*(width>5?.72:1);
   let d=h*(.17+R()*.82),start=R()**3*.42*d;
   const steps=fast?7:14;
   let left=[],right=[];
   for(let k=0;k<=steps;k++){
    let t=k/steps,down=start+(d-start)*t;
    let u=x+direction*down*.68+down*.095*noise(x/68+offset,down/87)+9*noise(x/57+offset,down/30)+R()*2;
    let v=y+down+(R()-.7)*4,w=width*(1-t*.84)*(.6+R()*.72);
    left.push(u-w,v);right.unshift(u+w,v+R()*2);
   }
   poly(c,left.concat(right),pen,strength)
  }
  // Short broken marks and moss gather along rocky outcrops.
  if(!fast)for(let i=0;i<detail*460;i++){
    let x=R()*W,y=z[round(x)]+(R()**2)*amp*.68;
    if(y>base-amp*.2)continue;
    let d=1+3*R(),light=R()<.22;
    for(let j=0;j<8;j++)spot(c,x+R()*22,y+R()*9+sin(j)*3,.5+R()*d,.38+R()*d*.48,light?p.mist:ink,tone*(.14+R()*.29),R()-.55)
  }
 }
 // Fade the foot of each range into the paper.
 let g=c.createLinearGradient(0,base-amp*(.35+s.mist*.5),0,bottom);
 g.addColorStop(0,p.mist+'00');g.addColorStop(.74,p.mist+'ac');g.addColorStop(1,p.paper);
 c.fillStyle=g;c.globalAlpha=1;c.fillRect(-1,0,W+2,bottom+2);
 c.restore();
 if(detail>.4){
   const treeR=rand(id*341+s.seed);
   for(let j=0;j<round((fast?230:590)*s.trees*detail);j++){
    let x=treeR()*W,y=z[round(x)];
    if(y>base-amp*.23||noise(x/59,id*4)<-.1)continue;
    let y0=y+1.2;smallTree(c,x,y0,1.6+treeR()**2*(4+9*tone),blend(col,p.paper,.14),treeR);
   }
 }
 c.globalAlpha=1
}
function fogProfile(x,H,id,s){
 return H*((id===1?.537:.661)+.034*noise(4*x/W,id*10+s.seed%320)+.014*noise(x/93,id*9))
}
function fog(c,H,s,p,id,fast){
 const R=rand(s.seed+410*id);
 for(let j=0;j<(fast?14:44);j++){
   let x=R()*W,y=fogProfile(x,H,id,s)+(R()-.5)*H*.102;
   wash(c,x,y,110+R()*460,(.011+.074*R())*H,p.mist,(.12+.7*s.mist)*(.08+R()*.43)*(fast?2:1));
 }
 c.globalAlpha=1
}

function water(c,H,p,s,fast){
 const R=rand(s.seed*84),y0=H*.74;
 const g=c.createLinearGradient(0,y0-H*.07,0,H);
 g.addColorStop(0,p.paper+'00');g.addColorStop(.25,p.paper);g.addColorStop(.8,blend(p.paper,p.rock,.067));g.addColorStop(1,blend(p.paper,p.rock,.12));
 c.fillStyle=g;c.globalAlpha=1;c.fillRect(0,y0-H*.07,W,H*.34);
 for(let j=0;j<(fast?55:260);j++){
  let u=R()*W,y=y0+R()**1.4*H*.28,d=abs(u-s.sunX*W);
  let k=noise(u/50,y/34),len=10+R()**2*95;
  seg(c,u,y,u+len,y+R()-.5,k<0?p.mist:p.rock,.38+R()*.67,k<0?.56:.04+R()*.16)
 }
 let x=s.sunX*W;
 for(let j=0;j<54;j++){
   let y=y0+R()*H*.18,u=x+(R()-.5)*60;
   seg(c,u,y,u+R()*43,y,p.dawn,.45+R(),R()*.11);
 }
 c.globalAlpha=1
}
function pagoda(c,x,y,scale,p){
 c.save();c.translate(x,y);c.scale(scale,scale);let ink=blend(p.ink,p.rock,.33),face=blend(p.paper,ink,.4);
 for(let level=0;level<5;level++){
   let w=24-level*2,h=level===0?16:11,Y=-level*12;
   if(!level)Y+=5;
   poly(c,[-w*.58,Y,-w*.56,Y-h,w*.56,Y-h,w*.58,Y],ink);
   poly(c,[-w*.47,Y,-w*.47,Y-h,-2,Y-h,-2,Y],face,.72);
   for(let i=-1;i<=1;i++)seg(c,w*i*.25-5,Y-1,w*i*.25-5,Y-8,ink,2.2);
   Y-=h;
   c.globalAlpha=1;c.fillStyle=ink;c.beginPath();c.moveTo(-w,Y-5);c.quadraticCurveTo(-w*.79,Y+1,0,Y-(level===4?14:8));
   c.quadraticCurveTo(w*.79,Y+1,w,Y-5);c.quadraticCurveTo(w*.74,Y+2,0,Y+.8);c.quadraticCurveTo(-w*.76,Y+2,-w,Y-5);c.fill();
   seg(c,-w,Y-5,-w*.87,Y-1,ink,1);seg(c,w,Y-5,w*.87,Y-1,ink,1)
 }
 seg(c,0,-70,0,-83,ink,1.5);spot(c,0,-77,1.75,2,ink);c.restore()
}
function skiff(c,x,y,sc,p){
 c.save();c.translate(x,y);c.scale(sc,sc);const k=p.deep;
 wash(c,2,2,44,3,p.ink,.32);
 for(let i=0;i<16;i++)seg(c,-48*cos(i*.36),i*1.28,21*cos(i*.4),i*1.28,k,.9,i<7?.19:.08);
 poly(c,[-56,-9,-47,-6,8,-4,41,-5,53,-9,44,-2,32,1,-39,1,-50,-3],k);
 poly(c,[-49,-5,-4,-4,43,-5,32,-3,-27,-2],p.paper,.46);
 c.fillStyle=k;c.globalAlpha=.9;c.beginPath();c.moveTo(-29,-6);c.bezierCurveTo(-26,-20,0,-21,4,-5);c.fill();
 c.fillStyle=p.paper;c.globalAlpha=.73;c.beginPath();c.moveTo(-29,-6);c.quadraticCurveTo(-21,-23,-17,-6);c.fill();
 seg(c,-19,-14,-5,-13,p.paper,.91,.57);
 poly(c,[16,-7,15,-16,18,-26,22,-26,24,-17,25,-6],k);
 spot(c,20,-27,2.5,3.3,k);poly(c,[11,-29,19,-33,27,-30],k);
 seg(c,19,-21,29,-19,k,2.2);seg(c,29,-19,33,-23,k,1.5);
 seg(c,18,-35,60,3,k,1.04);seg(c,43,3,76,3,k,.57,.4);
 seg(c,-79,2,-32,2,k,.7,.3);seg(c,-55,7,-21,7,k,.56,.33);
 c.restore()
}
function bank(c,H,s,p,side,dist,fast,forest){
 let R=rand(41+s.seed*76+325*side+dist*987),near=dist===0,far=dist===2;
 let y0=H*(near?(side===1?.965:1.023):far?.743:side===1?.802:.838);
 let width=(near?(side===1?.245:.172):far?(side===1?.377:.409):(side===1?.323:.328))*W*(.94+R()*.15);
 let h=H*(near?.175:far?.068:.113),col=far?blend(p.paper,p.rock,.50):near?p.deep:blend(p.ink,p.rock,.48);
 const coord=x=>side===1?x:W-x;
 const alt=x=>{let t=clamp(x/width);
    return y0-h*max(0,pow(1-t,1.00)*(.84+.26*noise(x/69,dist+s.seed)+.13*noise(x/23,5+side)+.076*noise(x/8,s.seed+dist)+.034*noise(x/3,dist)))
 };
 const island=H<1100?1.0:1.36;
 if(!near){
   for(let j=0;j<120;j++){
    let x=R()*width,y=y0+R()**2*(y0-alt(x))*(far?.65:1.25);
    seg(c,coord(x),y,coord(x+R()*66),y+.2,col,.56+R()*1.45,(1-(y-y0)/h)*R()*.12)
   }
 }
 if(!near&&!far&&side===-1){let x=width*.53;pagoda(c,coord(x),alt(x)+2,.97*island,p)}
 const count=(near?47:far?230:175)*s.trees;
 for(let j=0;j<count;j++){
   let x=R()*width*.979,y=alt(x)+1;
   const size=R(),id=round(R()*99999);
   if(noise(x/39,dist+side*77)<-.52 || (!near&&!far&&side===-1&&abs(x-width*.53)<28))continue;
   if(fast&&j%3>0)continue;
   const th=(far?28:near?60:65)*(.21+size**1.6)*sqrt(1-x/width)*island, xx=coord(x);
   if(j%2===0)forest.push([xx,y,th]);
   smallTree(c,xx,y,th,blend(col,p.paper,.1+size*.13),rand(id));
 }
 c.save();c.beginPath();c.moveTo(coord(-10),y0+1);
 for(let x=-10;x<=width;x+=1.5)c.lineTo(coord(x),alt(x));
 c.lineTo(coord(width),y0);c.closePath();
 const g=c.createLinearGradient(0,y0-h,0,y0);g.addColorStop(0,col);g.addColorStop(.67,blend(col,p.paper,near?.18:.32));g.addColorStop(1,blend(col,p.paper,near?.39:.61));
 c.fillStyle=g;c.globalAlpha=1;c.fill();c.clip();
 for(let i=0;i<(fast?110:600);i++){
   let x=R()*width, y=mix(alt(x),y0,R()),u=coord(x),l=4+R()**2*39;
   poly(c,[u,y,u+l*.9,y+1,u+l,y+4,u+l*.32,y+l*.7,u+1,y+l*.37],R()>.28?col:p.paper,R()*.19)
 }
 c.restore();
 for(let i=0;i<(fast?110:280);i++){
    let x=R()*width, y=alt(x)+R()*h*.13,u=coord(x),rx=(1+R()**2*8)*(near?1.3:.9);
    spot(c,u,y,rx,rx*(.22+R()*.49),col,.27+R()*.69,(R()-.5)*.85);
 }
 if(!near){
   for(let j=0;j<26;j++){
      let x=R()*width, y=y0+R()*3;
      seg(c,coord(x),y,coord(min(width*1.08,x+R()*139)),y+R(),col,R()+.35,.16+R()*.24)
   }
 }else{
   if(s.trees>0){
     const sp=side===1?[[.088,.336,1],[.415,.305,1],[.594,.146,1],[.213,.216,-1],[.712,.113,-1]]:[[.185,.165,1],[.431,.131,1],[.307,.123,-1]];
     let num=ceil(sp.length*sqrt(s.trees));
     for(let j=num-1;j>=0;j--){
       let [a,b,l]=sp[j],x=width*a,y=alt(x)+h*.066,ht=min(251,H*b)*island*(.75+.35*s.trees);
       const strokes=[];forest.push([coord(x),y,ht,l*side,strokes]);
       c.globalAlpha=1;window.inkPine(c,coord(x),y,ht,l*side,j===1&&side===1?1:33+(s.seed+j*17)%125,col,strokes)
     }
   }
   for(let j=0;j<160;j++){
    let x=R()*width,y=alt(x)+R()*(y0-alt(x));
    let u=coord(x),d=(3+R()**3*31);
    poly(c,[u-d,y+7,u-d*.43,y-1,u+d*.33,y-3,u+d,y+4,u+.3*d,y+9,u-d*.4,y+10],col,.25+R()*.64)
   }
   if(side===1){for(let j=0;j<70;j++){let x=R()*(width+74),y=y0+(H-y0)*R()**1.8;seg(c,x,y,x+R()*38,y+R(),col,R()*.88,.46*R())}}
 }
 c.globalAlpha=1
}
function render(canvas,s,fast=false){
 const c=canvas.getContext('2d'),H=W*canvas.height/canvas.width,p=palettes[s.palette],scale=canvas.width/W,R=rand(s.seed),forest=[];
 c.save();c.scale(scale,scale);c.lineCap='round';c.lineJoin='round';
 const bg=c.createLinearGradient(0,0,0,H);
 bg.addColorStop(0,p.paper);bg.addColorStop(.33,p.sky);bg.addColorStop(.7,p.paper);
 c.fillStyle=bg;c.fillRect(0,0,W,H);
 const flipped=false;
 c.save();
 if(flipped){c.translate(W,0);c.scale(-1,1);s={...s,sunX:1-s.sunX}}
 const sunr=clamp(H*.064,42,72);
 sun(c,s.sunX*W,s.sunY*H,sunr,p,s.seed);
 const ranges=[
   mountain(s,H,.587,.352,1),mountain(s,H,.642,.403,2),
   mountain(s,H,.697,.514,3),mountain(s,H,.718,.309,4),mountain(s,H,.756,.212,5)
 ];
 ridge(c,ranges[0],s,p,.24,0,fast);ridge(c,ranges[1],s,p,.36,.37,fast);
 ridge(c,ranges[2],s,p,.70,1.28,fast);
 fog(c,H,s,p,1,fast);ridge(c,ranges[3],s,p,.61,.9,fast);
 fog(c,H,s,p,2,fast);ridge(c,ranges[4],s,p,.66,.88,fast);
 water(c,H,p,s,fast);
 bank(c,H,s,p,1,2,fast,forest);bank(c,H,s,p,-1,2,fast,forest);
 bank(c,H,s,p,1,1,fast,forest);bank(c,H,s,p,-1,1,fast,forest);
 const boatX=(.411+R()*.105)*W;
 skiff(c,boatX,.854*H,clamp(H/800,.82,1.42),p);
 bank(c,H,s,p,-1,0,fast,forest);bank(c,H,s,p,1,0,fast,forest);
 const bx=(.34+R()*.08)*W,by=(.24+R()*.12)*H;
 for(let [x,y,sz,t] of [[0,3,.94,.23],[30,-14,.7,-.24],[53,-5,.89,.04],[76,11,.61,-.14],[104,17,.47,-.39],[127,8,.36,-.05],[17,17,.43,.23]]){
   gull(c,bx+x,by+y*(H/680)+R()*11,sz*(.84+R()*.3),t,p)
 }
 c.restore();
 const cx=flipped?W*.929:W*.071;
 if(window.inscription){
   wash(c,cx,.197*H,113,.24*H,p.paper,.43);
   window.inscription(c,cx,H*.073,clamp(H/734,.76,1.41),p)
 }
 if(!fast)paper(c,W,H,scale);
 c.restore();return {H,ranges,forest,boatX,sunr,flipped}
}
window.landscape={render,palettes,rand,noise,fogProfile,clamp,blend};
})();
