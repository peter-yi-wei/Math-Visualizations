// An orthographic view of the affine surface over a disk in the complex x-plane.
// Projecting to (Re x, Im x, atan(Re y / scale)) forgets Im y. Apparent
// crossings need not be singularities. The mesh is a local numerical sample.
(() => {
  'use strict';
  const cache = new WeakMap();
  const { min, max, atan, sqrt, sin, cos, round, abs } = Math;
  const clamp = n => max(0,min(1,n));
  const diff = (p,q) => (p.a-q.a)**2+(p.b-q.b)**2;

  function link(a,b) {
    // Only keep mutually nearest neighbours in complex y. This deliberately
    // leaves gaps near ambiguous continuation, pole crossings and collisions.
    const m=Array(a.length).fill(-1);
    for(let i=0;i<a.length;i++){
      let v=a[i], d=Infinity, j=-1;
      for(let k=0;k<b.length;k++){
        const e=diff(v,b[k]);
        if(e<d){ d=e; j=k; }
      }
      if(j<0 || d>6.25*(1+min(v.norm,b[j].norm))**2)continue;
      if(a.some((u,k)=>k!==i && diff(u,b[j])<d))continue;
      if(m.includes(j))continue;
      m[i]=j;
    }
    return m;
  }
  function dotAtBranch(cover,x) {
    let a=0,b=0;
    for(let i=cover.shift.length-1;i>=0;i--){
      const t=a*x[0]-b*x[1]+cover.shift[i];
      b=b*x[0]+a*x[1];a=t;
    }
    return {a:-a,b:-b,norm:Math.hypot(a,b)};
  }

  function mesh(geo) {
    const {A,center,scale,theta,offset}=geo;
    const extent=max(1.16,Math.hypot(1,offset)*1.035);
    const degree=max(...A.map(r=>r.length-1));
    const size=degree<=3?43:degree<=6?35:27;
    const rows=[],coords=[],magnitudes=[],cells=[];
    function lift(u,v){
      let roots=[];
      try{ roots=window.Poly.fiber(A,[center[0]+u*scale,center[1]+v*scale]) }catch(e){return []}
      const points=[];
      for(const [a,b] of roots)if(Number.isFinite(a) && Number.isFinite(b)){
        const norm=Math.hypot(a,b);
        const p={u:u/extent,v:v/extent,a,b,norm};
        coords.push(p); points.push(p);
      }
      return points;
    }
    // A square-to-disk map gives an even weave with a rounded edge.
    for(let j=0;j<=size;j++){
      const t=j*2/size-1, row=[];
      for(let i=0;i<=size;i++){
        const s=i*2/size-1;
        const pts=lift(s*sqrt(1-t*t/2)*extent,t*sqrt(1-s*s/2)*extent);
        for(let p of pts) magnitudes.push(abs(p.a));
        const node={pts}; row.push(node);
        if(i)row[i-1].right=link(row[i-1].pts,pts);
        if(j)rows[j-1][i].down=link(rows[j-1][i].pts,pts);
      }
      rows.push(row);
    }
    magnitudes.sort((a,b)=>a-b);
    const vertical=magnitudes[Math.floor(.57*magnitudes.length)] || magnitudes[magnitudes.length-1] || 1;
    // A simple ramification cell in a known cyclic cover has a unique
    // center y = -shift(x). Fan the matched boundary edges onto that point.
    const critical=(geo.cover?.points||[]).filter(p=>p.mult===1 && p.ram>0 && geo.cover.shift).map(({x})=>({
      u:(x[0]-center[0])/(scale*extent), v:(x[1]-center[1])/(scale*extent),...dotAtBranch(geo.cover,x)
    }));
    for(let j=0;j<size;j++)for(let i=0;i<size;i++){
      const a=rows[j][i],b=rows[j][i+1],d=rows[j+1][i],e=rows[j+1][i+1];
      const corners=[a.pts[0],b.pts[0],e.pts[0],d.pts[0]];
      if(critical.length&&corners.every(Boolean)){
        const inCell=critical.filter(g=>corners.every((p,k)=>{
          const q=corners[(k+1)%4];
          return (q.u-p.u)*(g.v-p.v) - (q.v-p.v)*(g.u-p.u)>=0;
        }));
        if(inCell.length===1){
          const branch=inCell[0];coords.push(branch);
          for(const [start,end,links,reverse] of [[a,b,a.right,false],[b,e,b.down,false],[d,e,d.right,true],[a,d,a.down,true]]){
            links.forEach((to,from)=>{
              if(to<0)return;
              const x=start.pts[from],y=end.pts[to];
              cells.push({p:reverse?y:x,q:reverse?x:y,r:branch,s:branch,i,j,edge:0});
            });
          }
          continue;
        }
      }
      for(let k=0;k<a.pts.length;k++){
        const u=a.right[k],v=a.down[k];
        // A cell enclosing a branch value can switch sheets. Never bridge it.
        if(u<0||v<0||b.down[u]<0||b.down[u]!==d.right[v])continue;
        cells.push({p:a.pts[k],q:b.pts[u],r:e.pts[b.down[u]],s:d.pts[v],i,j});
      }
    }
    const section=[], ends=[];
    let prev;
    for(let i=0;i<=192;i++){
      const t=i/96-1;
      const next=lift(t*cos(theta)-offset*sin(theta),t*sin(theta)+offset*cos(theta));
      if(i===0||i===192)ends.push(...next);
      if(prev){
        const joined=points=>points.length>1&&points.every(p=>diff(p,points[0])===0);
        if(joined(prev))for(const p of next)section.push([prev[0],p]);
        else if(joined(next))for(const p of prev)section.push([p,next[0]]);
        else link(prev,next).forEach((b,a)=>{ if(b>=0)section.push([prev[a],next[b]]) });
      }
      prev=next;
    }
    for(let p of coords){
      p.z=atan(p.a/vertical)*.48;
      p.tint=atan(p.b/vertical)*.32+.5;
    }
    // Shade using a fixed side light in model space and an ink tint keyed
    // to Im y, so overlapping sheets can still be distinguished.
    for(let f of cells){
      const {p,q,r,s}=f;
      let u=q.u-p.u,v=q.v-p.v,z=q.z-p.z;
      const nx=v*(s.z-p.z)-z*(s.v-p.v), ny=z*(s.u-p.u)-u*(s.z-p.z), nz=u*(s.v-p.v)-v*(s.u-p.u);
      const t=(p.tint+q.tint+r.tint+s.tint)*.25, h=(p.z+q.z+r.z+s.z)*.25;
      const sun=(-.58*nx+.27*ny+.77*nz)/(Math.hypot(nx,ny,nz)||1);
      const wash=clamp(.34+.22*sun+.34*h+.13*t);
      const col=[21+18*t,64+48*t,78+10*t], paper=[243,244,222];
      f.fill='rgb('+col.map((x,i)=>round(x+(paper[i]-x)*wash)).join(',')+')';
      f.edge=iEdge(f.i,f.j,size);
    }
    return {cells,coords,section,ends};
  }
  function iEdge(i,j,size){
    return (i===0?1:0)|(j===0?2:0)|(i===size-1?4:0)|(j===size-1?8:0)
  }

  window.paintSurface=function(canvas,geo,angle=.5){
    const w=canvas.clientWidth||canvas.width||400,h=canvas.clientHeight||canvas.height||300;
    const dpr=min(2.5,max(1,window.devicePixelRatio||1));
    if(canvas.width!==round(w*dpr))canvas.width=round(w*dpr);
    if(canvas.height!==round(h*dpr))canvas.height=round(h*dpr);
    const ctx=canvas.getContext('2d');
    ctx.setTransform(dpr,0,0,dpr,0,0);
    ctx.clearRect(0,0,w,h);
    const key=[...geo.center,geo.scale,geo.offset,geo.theta].join('/');
    let g=cache.get(canvas);
    if(!g||g.poly!==geo.A||g.key!==key){
      g=mesh(geo);g.key=key;g.poly=geo.A;cache.set(canvas,g);
    }
    if(!g.cells.length)return false;
    const ca=cos(angle),sa=sin(angle),e=.43,ce=cos(e),se=sin(e);
    let low=Infinity,high=-Infinity;
    for(let p of g.coords){
      const f=p.v*ca-p.u*sa;
      p.x=p.u*ca+p.v*sa;
      p.y=-f*se-p.z*ce;
      p.depth=p.z*se-f*ce;
      low=min(low,p.y);high=max(high,p.y);
    }
    const sc=min((w-18)*.49,(h-18)/(high-low||1)),mid=(high+low)*.5;
    for(let p of g.coords){
      p.x=w/2+p.x*sc;p.y=h/2+(p.y-mid)*sc;
    }
    for(let f of g.cells)f.depth=f.p.depth+f.q.depth+f.r.depth+f.s.depth;
    g.cells.sort((a,b)=>a.depth-b.depth);
    ctx.save();
    ctx.lineJoin='round';ctx.lineCap='round';
    const to=p=>ctx.lineTo(p.x,p.y);
    const from=p=>ctx.moveTo(p.x,p.y);
    for(let f of g.cells){
      const {p,q,r,s,i,j,edge}=f;
      ctx.beginPath();from(p);to(q);to(r);to(s);ctx.closePath();
      ctx.fillStyle=ctx.strokeStyle=f.fill;ctx.lineWidth=.65;ctx.globalAlpha=.93;ctx.fill();ctx.stroke();
      ctx.beginPath();
      if(!(j%2)){from(p);to(q)}
      if(!(i%2)){from(p);to(s)}
      ctx.lineWidth=.6;ctx.globalAlpha=.47;ctx.strokeStyle='#193c3a';ctx.stroke();
      if(edge){
        ctx.beginPath();
        if(edge&1){from(p);to(s)}
        if(edge&2){from(p);to(q)}
        if(edge&4){from(q);to(r)}
        if(edge&8){from(s);to(r)}
        ctx.globalAlpha=.84;ctx.lineWidth=1.15;ctx.stroke();
      }
    }
    // Highlight all lifts as an overlay, even on the farther sheets.
    ctx.beginPath();
    for(const [p,q] of g.section){from(p);to(q)}
    ctx.lineWidth=3.25;ctx.strokeStyle='#fff7e9';ctx.globalAlpha=.86;ctx.stroke();
    ctx.lineWidth=1.78;ctx.strokeStyle='#ba3823';ctx.globalAlpha=1;ctx.stroke();
    for(const p of g.ends){
      ctx.beginPath();ctx.arc(p.x,p.y,2.9,0,2*Math.PI);
      ctx.fillStyle='#ba3823';ctx.fill();ctx.lineWidth=1;ctx.strokeStyle='#fff5e2';ctx.stroke()
    }
    ctx.restore();return true;
  };
})();
