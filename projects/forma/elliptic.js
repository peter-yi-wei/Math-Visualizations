/* Square lattice E = C / (Z + iZ). Complex pairs [re,im]; [Infinity,0] denotes infinity.
   q = wp / wp(1/2).  The inverse chooses one preimage, with the other given by negation.
   For the genus-two cover, preserve the sign convention of Surfaces.point(2,2πx,2πy,sheet).
   In particular pass x = 1/2 rather than -1/2 when evaluating a point on the cut. */
(()=>{
  'use strict';
  const {PI,sqrt,abs,round,exp,sin,cos,sinh,cosh,hypot,floor}=Math;
  const K=1.8540746773013719184, rt2=Math.SQRT2;
  const beta=rt2-1, A=(1-beta)/2, B=(1+beta)/2;
  const branch=[1,sqrt(B),sqrt(beta)].flatMap(r=>[[r,0],[-r,0]]);
  const pole=()=>[Infinity,0], finite=([x,y])=>Number.isFinite(x)&&Number.isFinite(y);
  const mod=x=>{const u=x-floor(x);return u===1?0:u};
  const square=([a,b])=>[(a-b)*(a+b),2*a*b];
  const mul=([a,b],[c,d])=>[a*c-b*d,a*d+b*c];
  function div([a,b],[c,d]){
    if(c===0&&d===0)return pole();
    if(abs(c)>=abs(d)){
      const r=d/c,s=1+r*r;
      return [(a/c+(b/c)*r)/s,(b/c-(a/c)*r)/s];
    }
    const r=c/d,s=1+r*r;
    return [((a/d)*r+b/d)/s,((b/d)*r-a/d)/s];
  }
  function root([x,y]){
    const u=sqrt(hypot(x,y)/2+abs(x)/2);
    if(!u)return [0,0];
    if(x>=0)return [u,y/(2*u)];
    return [abs(y)/(2*u),y<0?-u:u];
  }

  // Theta series on the central half-sized square. Using 1/q here avoids the pole.
  const c1=Array.from({length:6},(_,n)=>2*(n%2?-1:1)*exp(-PI*(n+.5)**2));
  const c4=Array.from({length:6},(_,n)=>2*(n%2?1:-1)*exp(-PI*(n+1)**2));
  function reciprocal(x,y){
    let a=0,b=0,c=1,d=0;
    for(let n=0;n<6;n++){
      const u=(2*n+1)*PI,v=(2*n+2)*PI;
      a+=c1[n]*sin(u*x)*cosh(u*y);b+=c1[n]*cos(u*x)*sinh(u*y);
      c+=c4[n]*cos(v*x)*cosh(v*y);d-=c4[n]*sin(v*x)*sinh(v*y);
    }
    const [p,r]=square([a,b]),[s,t]=square([c,d]);
    return div([p,r],[rt2*s-p,rt2*t-r]);
  }
  // Half-period translations act by q ↦ (q+1)/(q-1), (1-q)/(1+q), -1/q.
  function q([x,y]){
    const i=round(2*x),j=round(2*y);
    const [a,b]=reciprocal(x-i/2,y-j/2);
    if((i&1)&&(j&1))return [-a,-b];
    if(i&1)return div([1+a,b],[1-a,-b]);
    if(j&1)return div([a-1,b],[a+1,b]);
    return div([1,0],[a,b]);
  }

  // Carlson RF duplication, with a second-order correction at the common mean.
  function rf(x,y,z){
    for(let n=0;n<10;n++){
      const a=root(x),b=root(y),c=root(z),ab=mul(a,b),bc=mul(b,c),ca=mul(c,a);
      const l=ab[0]+bc[0]+ca[0],m=ab[1]+bc[1]+ca[1];
      x=[(x[0]+l)/4,(x[1]+m)/4];
      y=[(y[0]+l)/4,(y[1]+m)/4];
      z=[(z[0]+l)/4,(z[1]+m)/4];
    }
    const mean=[(x[0]+y[0]+z[0])/3,(x[1]+y[1]+z[1])/3];
    const delta=t=>div([mean[0]-t[0],mean[1]-t[1]],mean);
    const X=delta(x),Y=delta(y),Z=delta(z),xy=mul(X,Y),zz=square(Z);
    return div([1-(xy[0]-zz[0])/10,(zz[1]-xy[1])/10],root(mean));
  }
  function inv(t){
    if(!finite(t))return [0,0];
    const [a,b]=t;
    // Translate to the nearest half-period. Maximize |q| before inverting sn.
    let i=0,j=0;
    const r=hypot(a,b),p=hypot(a+1,b),m=hypot(a-1,b);
    let w;
    if(r>=3)w=div([1,0],t);
    else if(r<=1/3){i=j=.5;w=[-a,-b]}
    else if(Math.max(r,1/r)>=Math.max(p/m,m/p)){
      if(r>=1)w=div([1,0],t);
      else{i=j=.5;w=[-a,-b]}
    }else if(p>m){i=.5;w=div([a-1,b],[a+1,b])}
    else{j=.5;w=div([a+1,b],[1-a,-b])}
    // sn(2Kz | 1/2)^2 = 2/(q(z)+1) = 2w/(1+w).
    const [x,y]=div([2*w[0],2*w[1]],[1+w[0],w[1]]);
    const [re,im]=mul(root([x,y]),rf([1-x,-y],[1-x/2,-y/2],[1,0]));
    return [mod(i+re/(2*K)),mod(j+im/(2*K))];
  }

  // Hyperelliptic quotient: t² = (q(z)-beta)/(q(z)-1) = A q(z-1/2)+B.
  // The principal root has the same slit as the physical root w:
  // x = 1/2, |y| < 1/4 (mod 1).  On its left lip, Im(w)>0
  // and sign(Im(t)) = sign(sin(2πy)). The right lip negates both.
  function hyper([x,y],sheet=1){
    const a=mod(x),b=mod(y);
    if(a===.5&&(b===.25||b===.75))return [0,0];
    const r=q([a-.5,b]);
    if(!finite(r))return pole();
    const [u,v]=root([A*r[0]+B,A*r[1]]);
    if(a===.5&&(b<.25||b>.75))return [0,sheet*(b>.75?-1:1)*abs(v)];
    return [sheet*u,sheet*v];
  }
  function lifts(t){
    if(!finite(t))return [{x:.5,y:0,sheet:1},{x:.5,y:0,sheet:-1}];
    // Trigonometric sphere paths often yield Re(t) ≈ cos(π/2), even for
    // an exact crossing. Snap the full divisor before choosing signs.
    const b=t[1],a=abs(t[0])<=8*Number.EPSILON*Math.max(1,abs(b))?0:t[0];
    if(a===0&&b===0)return [{x:.5,y:.25,sheet:1},{x:.5,y:.75,sheet:1}];
    if(b===0){
      const fixed=abs(a)===1?[0,0]:abs(a)===sqrt(B)?[0,.5]:abs(a)===sqrt(beta)?[.5,.5]:null;
      if(fixed)return [0,1].map(()=>({x:fixed[0],y:fixed[1],sheet:a<0?-1:1}));
    }
    const [r,s]=square([a,b]),[u,v]=inv([(r-B)/A,s/A]);
    function at(x,y){
      x=a===0?.5:mod(x);y=mod(y);
      const seam=x===.5&&(y<.25||y>.75);
      const sheet=seam? (b*(y>.5?-1:1)<0?-1:1) : (a<0?-1:1);
      return {x,y,sheet};
    }
    return [at(.5+u,v),at(.5-u,-v)];
  }
  window.Elliptic={q,inv,hyper,lifts,beta,branch};
})();
