// An old mountain pine, composed from a bent spine and recursively forked boughs.
window.inkPine = function inkPine(c, x, y, height, lean = 1, seed = 1, ink = '#202a26', strokes = null) {
  if (!(height > 0) || !Number.isFinite(height)) return;
  let z = ((seed | 0) ^ 0x7ae649b5) || 1;
  function rand() {
    z ^= z << 13; z ^= z >>> 17; z ^= z << 5;
    return (z >>> 0) / 4294967296;
  }
  const r = (a,b) => a+(b-a)*rand();
  const s = height/200, base = c.globalAlpha, scaleX = r(.89,1.04);
  const {fillStyle,strokeStyle} = c;
  c.save();
  c.translate(x,y);
  c.scale((lean < 0 ? -1:1)*s*scaleX,s);
  c.strokeStyle = c.fillStyle = ink;
  c.lineCap = c.lineJoin = 'round';

  const fans = [], knots = [];
  // A brush mark of variable width, inked more heavily along one edge.
  function brush(p,w0,w1,alpha=.88) {
    if(strokes)strokes.push({width:w0*s,path:p.map(([a,b])=>[x+(lean<0?-1:1)*a*s*scaleX,y+b*s])});
    const pr = [p[0]];
    for(let i=1;i<p.length;i++){
      let a=p[i-1],b=p[i],dx=b[0]-a[0],dy=b[1]-a[1],d=Math.hypot(dx,dy),cnt=Math.ceil(d/4.8);
      let bow=r(-.127,.13);
      for(let k=1;k<cnt;k++){
        let t=k/cnt, off=Math.sin(t*Math.PI)*bow + r(-1,1)*Math.min(.081,(.35+w0*.09)/d);
        pr.push([a[0]+t*dx-off*dy,a[1]+t*dy+off*dx]);
      }
      pr.push(b);
    }
    p=pr;
    const n = p.length, rim = [];
    for (let i=0;i<n;i++) {
      const a=p[Math.max(0,i-1)],b=p[Math.min(n-1,i+1)];
      const dx=b[0]-a[0],dy=b[1]-a[1],L=Math.hypot(dx,dy)||1;
      const w=(w0+(w1-w0)*i/(n-1))*.5*r(.84,1.18);
      rim.push([-w*dy/L,w*dx/L]);
    }
    const pt = (i,k) => c.lineTo(p[i][0]+rim[i][0]*k,p[i][1]+rim[i][1]*k);
    c.globalAlpha=base*(w0>4 ? .71:alpha);
    c.beginPath();
    for(let i=0;i<n;i++)pt(i,1);
    for(let i=n-1;i>=0;i--)pt(i,-1);
    c.closePath();c.fill();
    if(w0>3){
      c.globalAlpha=base*.74;
      c.beginPath();
      for(let i=0;i<n;i++)pt(i,r(.21,.7));
      for(let i=n-1;i>=0;i--)pt(i,r(.85,1.21));
      c.closePath();c.fill();
      c.lineWidth=.72;
      c.beginPath();
      for(let i=0;i<n;i++)pt(i,r(-1.15,-.81));
      c.stroke();
      for(let j=0;j<3;j++){
        let k=r(-.86,.34);
        c.lineWidth=r(.35,.95);c.globalAlpha=r(.34,.8)*base;
        c.beginPath();
        for(let i=0;i<n;i++)pt(i,k+r(-.18,.18));
        c.stroke();
      }
    }
  }
  function fork(a,b,w,depth) {
    const dx=b[0]-a[0], dy=b[1]-a[1], dir=Math.sign(dx)||1;
    let m=[a[0]+dx*r(.35,.65),a[1]+dy*.56+r(-.12,.22)*Math.abs(dx)];
    brush([a,m,b],w,.26*w);
    if(depth>0){
      const spread=(depth+1)*5;
      fork(b,[b[0]+dir*spread*r(.62,1.23),b[1]-r(3,11)],w*.61,depth-1);
      fork(m,[m[0]+dir*spread*r(-.65,.55),m[1]-r(8,14)],w*.5,depth-1);
    }else fans.push([b[0],b[1],r(.74,1.1)]);
  }
  function bough(a,dx,ty,w,depth=2) {
    const k=Math.sign(dx),B=[a[0]+dx,ty],
      J=[a[0]+dx*r(.24,.39),a[1]+r(-8,9)],
      K=[a[0]+dx*r(.46,.61),a[1]*.43+ty*.57+r(-7,8)],
      L=[a[0]+dx*.79,ty+r(-4,6)];
    brush([a,J,K,L,B],w,w*.32);
    fork(B,[B[0]+k*8,ty-r(10,18)],w*.38,depth);
    fork(K,[K[0]+k*r(-12,4),K[1]-r(10,19)],w*.34,1);
    if(Math.abs(dx)>74) fork(L,[L[0]-k*6,L[1]-r(17,26)],w*.38,1);
    if(Math.abs(dx)>40 && rand()<.72){
      const j2 = [J[0]+k*r(-3,15), J[1]+r(2,12)];
      brush([J,j2],w*.52,w*.38);
      fork(j2,[j2[0]+k*r(5,14),j2[1]+r(-4,10)],w*.31,1);
    }
    knots.push(a,K);
  }
  let h=r(.59,1.2), twist=r(-14,12), buckle = r(6,19);
  let trunk=[[0,2],[r(-6,5),-15],[15+twist,-34],[25+twist,-41],
    [29+r(-3,11),-63],[28-buckle,-83],[32+twist*.4,-90],
    [43+twist,-108],[39+twist,-121],[53,-137],
    [65+r(-5,8),-145],[66,-157],[85,-174]].map(([u,v])=>[u*h,v]);
  for(let i=0;i<6;i++){
    let side=i%2 ? -1:1;
    brush([[r(-4,4),r(-11,-4)],[side*r(7,14),r(-6,-1)],[side*r(16,26),r(-4,5)]],r(3,7),.25);
  }
  brush(trunk,12,.9);
  // Vary the woodland silhouette with short broken branches and old splintered ends.
  for(const idx of [2,4,6,8,10]){
    if(rand()<.16)continue;
    const [u,v]=trunk[idx],dir=rand()<.5?-1:1;
    const mid=[u+dir*r(8,16),v+r(-7,4)],next=[mid[0]+dir*r(3,11),mid[1]+r(-9,7)];
    brush([[u,v],mid,next],(11-idx)*.26+.75,.34);
    brush([mid,[mid[0]-dir*2,mid[1]-4],[mid[0]-dir*6,mid[1]-7]],1.2,.24);
    if(rand()<.65)brush([next,[next[0]+dir*4,next[1]+2],[next[0]+dir*11,next[1]-1]],.88,.12);
  }
  bough(trunk[4],r(77,101),r(-84,-37),6);
  bough(trunk[5],-r(36,65),r(-105,-63),5);
  bough(trunk[7],r(35,80),r(-132,-95),4.8);
  bough(trunk[9],-r(35,61),r(-142,-127),4);
  bough(trunk[11],r(21,44),r(-157,-148),3,1);
  fork(trunk[10],[trunk[10][0]-12,-163],2.6,2);
  fork(trunk[11],trunk[12],2.9,2);
  for(let [u,v] of knots.concat(trunk)){
    c.globalAlpha=base*r(.51,.88);
    c.beginPath();c.ellipse(u+r(-2,2),v,r(1.6,3.4),r(.75,1.5),r(-.55,.7),0,6.29);c.fill();
    if(height>65)for(let j=0;j<7;j++){
       c.globalAlpha=base*r(.3,.85);
       c.beginPath();c.ellipse(u+r(-3.8,3.8),v+r(-5,5),r(.5,1.36),r(.46,1.1),r(-.64,.65),0,6.29);c.fill();
    }
  }
  for(let [u,v,size] of fans) {
    // Broken, flattened patches of ink under fans of fine pine needles.
    const R=size*r(13,18);
    c.globalAlpha=base*r(.12,.25);
    c.beginPath();
    for(let i=0;i<19;i++){
      const a=i/19*6.2832;
      c.lineTo(u+Math.cos(a)*R*r(.68,1.31),v-5+Math.sin(a)*R*r(.22,.51));
    }
    c.fill();
    if(height>55){
      for(let j=0;j<5;j++){
        c.globalAlpha=base*r(.15,.53);
        c.beginPath();c.ellipse(u+r(-R,R),v+r(-11,-1),r(.52,2.61),r(.61,1.21),r(-.6,.6),0,6.29);c.fill();
      }
    }
    const groups=height<60?3:5;
    c.beginPath();
    for(let j=0;j<groups;j++){
      const xb=u+(j-(groups-1)*.5)*R*.36, yb=v+r(-2.5,1.5);
      const l=R*(1-Math.abs(j-(groups-1)*.5)*.15)*r(.56,1.06);
      c.moveTo(u,v);c.lineTo(xb,yb);
      for(let i=0;i<17;i++){
        let a=(i/16-.5)*3.25+r(-.18,.18), f=l*r(.42,1.06);
        c.moveTo(xb,yb);
        c.lineTo(xb+Math.sin(a)*f,yb-Math.cos(a)*f*.93);
      }
    }
    c.lineWidth=r(.63,1.04);c.globalAlpha=base*r(.65,.98);c.stroke();
  }
  c.restore();
  // Some offscreen export contexts retain stale style objects after restore().
  if (c.fillStyle!==fillStyle) c.fillStyle=fillStyle;
  if (c.strokeStyle!==strokeStyle) c.strokeStyle=strokeStyle;
};
