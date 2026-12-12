// Cyclic x-covers of the normalization over C. Multiplicities are computed
// before any conversion to floating point or calculation of root locations.
(() => {
  'use strict';
  const abs = a => a < 0n ? -a : a;
  function gcd(a,b) {
    while (b) [a,b]=[b,a%b];
    return a;
  }
  function trim(a) {
    while(a.length>1 && !a[a.length-1]) a.pop();
    return a;
  }
  function primitive(a) {
    trim(a);
    if(a.length===1) return [a[0]?1n:0n];
    let g=0n;
    for(const v of a) {
      if(v) g=gcd(g,abs(v));
      if(g===1n) break;
    }
    if(a[a.length-1]<0n) g=-g;
    return g===1n ? a : a.map(v=>v/g);
  }
  function remainder(a,b) {
    let r=a.slice();
    const lead=b[b.length-1];
    while(r.length>=b.length) {
      const d=r.length-b.length,k=r[r.length-1];
      for(let j=0;j<r.length;j++) r[j]=lead*r[j]-(j>=d ? k*b[j-d]:0n);
      r=primitive(r);
    }
    return r;
  }
  // Cheap coprimality witness. If the leading coefficients survive modulo
  // a prime, any common nonconstant factor must also survive.
  function coprimeMod(a,b) {
    const p=65521, mod=x=>Number((x%65521n+65521n)%65521n);
    let u=a.map(mod),v=b.map(mod);
    if(!u[u.length-1] || !v[v.length-1]) return false;
    while(v.length>1) {
      while(u.length>=v.length) {
        const k=u[u.length-1],l=v[v.length-1],d=u.length-v.length;
        for(let j=0;j<u.length;j++) u[j]=((l*u[j]-(j>=d?k*v[j-d]:0))%p+p)%p;
        trim(u);
      }
      [u,v]=[v,u];
    }
    return v[0]!==0;
  }
  function common(a,b) {
    if(coprimeMod(a,b)) return [1n];
    while(b.length>1) [a,b]=[b,remainder(a,b)];
    return b[0]?[1n]:a;
  }
  // All arguments are primitive, so exact division is integral by Gauss's lemma.
  function quotient(a,b) {
    if(b.length===1) return a;
    const r=a.slice(),out=Array(a.length-b.length+1).fill(0n),lead=b[b.length-1];
    for(let k=out.length-1;k>=0;k--) {
      const v=r[b.length-1+k];
      if(v%lead) throw Error('Inexact square-free quotient.');
      out[k]=v/lead;
      for(let j=0;j<b.length;j++) r[k+j]-=out[k]*b[j];
    }
    if(r.some(Boolean)) throw Error('Nonzero square-free remainder.');
    return out;
  }
  function factors(f) {
    if(f.length<=1) return [];
    const df=primitive(f.slice(1).map((v,i)=>v*BigInt(i+1)));
    let c=common(f,df),w=quotient(f,c),result=[];
    for(let mult=1;w.length>1 && mult<f.length;mult++) {
      const y=common(w,c),factor=quotient(w,y);
      if(factor.length>1) result.push({mult,factor});
      w=y;
      c=quotient(c,y);
    }
    if(result.reduce((s,z)=>s+z.mult*(z.factor.length-1),0)!==f.length-1)
      throw Error('Incomplete square-free factorization.');
    return result;
  }
  function ratio(a,b) {
    if(!a) return 0;
    if(Number.isFinite(Number(a))&&Number.isFinite(Number(b))) return Number(a)/Number(b);
    const u=abs(a),v=abs(b),j=Math.max(0,u.toString(2).length-54),k=Math.max(0,v.toString(2).length-54);
    return ((a<0n)===(b<0n)?1:-1)*Number(u>>BigInt(j))/Number(v>>BigInt(k))*Math.pow(2,j-k);
  }
  // A plain double array is accepted as a convenience. Treat the finite
  // decimal representation of each entry literally, and mark it as such.
  function decimals(A) {
    let d=0;
    const pairs=Array.from(A,row=>Array.from(row||[],x=>{
      const [mantissa,power]=String(x||0).split('e');
      const places=(mantissa.split('.')[1]||'').length-(Number(power)||0);
      d=Math.max(d,places);
      return [BigInt(mantissa.replace('.','')),places];
    }));
    return pairs.map(row=>row.map(([v,p])=>v*10n**BigInt(d-p)));
  }
  // Check that each simple root of a square-free factor is resolved. For a
  // large |z|, work with the reciprocal polynomial to avoid overflow.
  function rootCheck(c,z) {
    let [x,y]=z;
    if(!Number.isFinite(x)||!Number.isFinite(y)) return false;
    let r=Math.hypot(x,y);
    if(r===0) return c[0]===0 && c[1]!==0;
    if(r>1) {
      x=(x/r)/r;y=-(y/r)/r;r=1/r;c=c.slice().reverse();
    }
    let a=0,b=0,scale=0,da=0,db=0;
    for(let j=c.length-1;j>=0;j--) {
      [da,db]=[da*x-db*y+a,da*y+db*x+b];
      [a,b]=[a*x-b*y+c[j],a*y+b*x];
      scale=scale*r+Math.abs(c[j]);
    }
    const residual=Math.hypot(a,b);
    return residual<=1e-8*scale && Math.hypot(da,db)*r>Math.max(1e-8*scale,residual*1e7);
  }
  function analyze(A) {
    const exactInput=!!A?.exact?.numerators;
    const M=exactInput?A.exact.numerators:decimals(A);
    let n=0;
    for(const row of M) if(row) for(let i=1;i<row.length;i++) if(row[i]) n=Math.max(n,i);
    if(!n||!M[0]?.[n]||M.slice(1).some(row=>row?.[n])) return null;
    if(n>2 && M.some(row=>row?.slice(1,n).some(Boolean))) return null;
    const a=M[0][n],c=trim(Array.from(M,row=>row?.[0]||0n));
    const b=n===2?trim(Array.from(M,row=>row?.[1]||0n)):[0n];
    const translated=b.some(Boolean);
    // y' = y + shift(x). For a quadratic, (y + b/2a)^2 = (b² - 4ac)/4a².
    const shift=b.map(v=>ratio(v,2n*a));
    let Q=c.map(v=>-v),den=a;
    if(translated) {
      den=4n*a*a;
      Q=Array(Math.max(c.length,b.length*2-1)).fill(0n);
      c.forEach((v,i)=>{Q[i]=-4n*a*v});
      b.forEach((u,i)=>b.forEach((v,j)=>{Q[i+j]+=u*v}));
      trim(Q);
    }
    const degree=Q.length-1;
    const coeff=Q.map(v=>ratio(v,den));
    const exactType=n===1?'graph':translated?'quadratic':'superelliptic';
    const base={n,coeff,degree,shift,exactInput,exactType,points:[],uncertain:false,reduced:true,
      singularAffine:false,infinityRam:0,infinityIndex:1,infinitySheets:n,
      genus:null,componentGenus:null,connected:null,components:null,branchCount:0,totalRam:0,warning:''};
    if(n===1) return {...base,connected:true,components:1,genus:0,componentGenus:0};
    if(!degree && !Q[0]) return {...base,reduced:false,singularAffine:true,connected:true,components:1,
      infinitySheets:1,warning:'This equation is a repeated graph. Choose a reduced equation.'};
    let parts;
    try {parts=factors(primitive(Q.slice()))}
    catch(e) {return {...base,uncertain:true,branchCount:null,totalRam:null,
      warning:'The multiplicities could not be resolved. No genus is displayed.'}}
    const infinitySheets=gcd(n,degree),infinityRam=n-infinitySheets;
    let components=n,totalRam=infinityRam,branchCount=infinityRam>0?1:0;
    const points=[];
    let uncertain=coeff.some((x,i)=>!Number.isFinite(x)||(!x&&Q[i]!==0n));
    for(const {factor,mult} of parts) {
      const sheets=gcd(n,mult),ram=n-sheets;
      components=gcd(components,mult);
      totalRam+=(factor.length-1)*ram;
      if(ram) branchCount+=factor.length-1;
      const norm=factor.reduce((v,t)=>abs(t)>v?abs(t):v,1n);
      const poly=factor.map(v=>ratio(v,norm));
      let roots=[];
      try{roots=window.Poly.roots(poly)}catch(e){uncertain=true}
      if(roots.length!==factor.length-1) uncertain=true;
      for(const z of roots) {
        if(!rootCheck(poly,z)) {uncertain=true;continue}
        const r=Math.hypot(...z);
        if(points.some(({x})=>Math.hypot(x[0]-z[0],x[1]-z[1])<=3e-7*Math.max(1,r))) uncertain=true;
        points.push({x:[z[0]||0,z[1]||0],mult,ram,sheets,index:n/sheets});
      }
    }
    points.sort((a,b)=>a.x[0]-b.x[0]||a.x[1]-b.x[1]);
    const connected=components===1;
    const componentGenus=1+(totalRam-2*n)/(2*components);
    if(!Number.isInteger(componentGenus)||componentGenus<0) uncertain=true;
    const singularAffine=parts.some(p=>p.mult>1);
    let warning='';
    if(uncertain) warning='Some root positions are too close or ill-conditioned to resolve numerically. No genus is displayed.';
    else if(!connected) warning='The normalization has '+components+' components. There is no single connected surface.';
    else if(singularAffine) warning='The affine model is singular. The genus refers to its smooth compact normalization.';
    return {...base,points:uncertain?[]:points,uncertain,connected,components,branchCount,totalRam,
      infinityRam,infinitySheets,infinityIndex:n/infinitySheets,singularAffine,
      genus:!uncertain&&connected?componentGenus:null,componentGenus:uncertain?null:componentGenus,warning};
  }
  window.Covers={analyze};
})();
