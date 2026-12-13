// Small complex polynomials. Coefficients are [real,imaginary], constant first.
// The caller handles projective roots at infinity before passing the polynomial.
(()=>{
'use strict';
const {abs,max,sqrt,hypot,log,exp,atan2,cos,sin,PI}=Math;
function div(a,b,c,d){
  if(abs(c)>=abs(d)){
    const r=d/c,s=1+r*r;
    return [(a/c+(b/c)*r)/s,(b/c-(a/c)*r)/s];
  }
  const r=c/d,s=1+r*r;
  return [((a/d)*r+b/d)/s,((b/d)*r-a/d)/s];
}
// Near a multiple root the polynomial can have a small residual over a
// broad cluster. Polish the derivative of order m−1, and accept coincidence
// only when all m lower Taylor coefficients vanish to working precision.
function repeated(z,a,b,mag,n){
  const used=new Set();
  for(let i=0;i<n;i++){
    if(used.has(i))continue;
    const [x,y]=z[i],r=hypot(x,y);
    const group=[];
    for(let j=0;j<n;j++)if(!used.has(j)){
      const d=hypot(z[j][0]-x,z[j][1]-y);
      if(d<=.04*r)group.push([j,d]);
    }
    if(group.length<2)continue;
    group.sort((p,q)=>p[1]-q[1]);
    for(let m=group.length;m>=2;m--){
      let u=0,v=0;
      for(let j=0;j<m;j++){u+=z[group[j][0]][0]/m;v+=z[group[j][0]][1]/m}
      const X=new Float64Array(m+1),Y=new Float64Array(m+1),W=new Float64Array(m+1);
      for(let it=0;it<7;it++){
        const rad=hypot(u,v);
        X.fill(0);Y.fill(0);W.fill(0);
        for(let h=n;h>=0;h--){
          for(let k=m;k>=0;k--){
            const p=u*X[k]-v*Y[k]+(k?X[k-1]:a[h]);
            Y[k]=v*X[k]+u*Y[k]+(k?Y[k-1]:b[h]);X[k]=p;
            W[k]=rad*W[k]+(k?W[k-1]:mag[h]);
          }
        }
        if(hypot(X[m],Y[m])<2e-14*W[m])break;
        if(hypot(X[m-1],Y[m-1])<=2e-15*W[m-1]||it===6){
          let ok=true;
          for(let j=0;j<m;j++)if(!(hypot(X[j],Y[j])<=3e-15*W[j]))ok=false;
          if(ok&&hypot(u-x,v-y)<=.05*r){
            for(let j=0;j<m;j++){const k=group[j][0];z[k]=[u,v];used.add(k)}
          }
          break;
        }
        const [du,dv]=div(X[m-1],Y[m-1],m*X[m],m*Y[m]);
        u-=du;v-=dv;
      }
      if(used.has(i))break;
    }
  }
}
function solve(c){
  let scale=0,lo=0;
  for(const z of c){
    if(!z||!Number.isFinite(z[0])||!Number.isFinite(z[1]))throw RangeError('Invalid polynomial coefficient');
    scale=max(scale,abs(z[0]),abs(z[1]));
  }
  if(!scale)throw RangeError('The zero polynomial has no isolated roots');
  const top=c.length-1;
  if(!c[top][0]&&!c[top][1])throw RangeError('Trim the zero leading coefficient before solving');
  while(!c[lo][0]&&!c[lo][1])lo++;
  const n=top-lo,z=[];
  if(n===1){
    z.push(div(-c[lo][0],-c[lo][1],c[top][0],c[top][1]));
  }else if(n===2){
    const a=c[top][0]/scale,b=c[top][1]/scale,x=c[lo][0]/scale,y=c[lo][1]/scale;
    const u=c[lo+1][0]/scale/2,v=c[lo+1][1]/scale/2;
    const h=(u-v)*(u+v)-a*x+b*y,k=2*u*v-a*y-b*x;
    if(hypot(h,k)<=1.8e-15*(u*u+v*v+hypot(a,b)*hypot(x,y))){
      const center=div(-u,-v,a,b);
      z.push(center,center.slice());
    }else{
      const r=sqrt((hypot(h,k)+abs(h))/2);
      let s=h>=0?r:abs(k)/(2*r),t=h<0?(k<0?-r:r):r?k/(2*r):0;
      if(u*s+v*t>0){s=-s;t=-t}
      // Compute the larger numerator directly and recover the other by Vieta.
      const re=s-u,im=t-v;
      z.push(div(re,im,a,b),div(x,y,re,im));
    }
  }else if(n>2){
    const a=[],b=[],mag=[],lg=[],hull=[];
    // The upper Newton polygon gives separate starting circles for groups
    // of roots at widely different scales.
    for(let i=0;i<=n;i++){
      a[i]=c[lo+i][0]/scale;b[i]=c[lo+i][1]/scale;
      mag[i]=hypot(a[i],b[i]);
      if(!mag[i])continue;
      lg[i]=log(mag[i]);
      while(hull.length>1){
        const j=hull[hull.length-1],k=hull[hull.length-2];
        if((lg[j]-lg[k])*(i-j)>(lg[i]-lg[j])*(j-k))break;
        hull.pop();
      }
      hull.push(i);
    }
    for(let j=1;j<hull.length;j++){
      const p=hull[j-1],q=hull[j],m=q-p;
      const radius=exp((lg[p]-lg[q])/m);
      const angle=atan2(-b[p],-a[p])-atan2(b[q],a[q])+.17+.11*j;
      for(let k=0;k<m;k++){
        const theta=(angle+2*PI*k)/m;
        z.push([radius*cos(theta),radius*sin(theta)]);
      }
    }
    // Ehrlich–Aberth iteration. Reverse Horner when |z| is large so that
    // the residual check remains meaningful even close to infinity.
    let done=0;
    for(let it=0;it<80&&done!==(1<<n)-1;it++){
      for(let i=0;i<n;i++){
        if(done&(1<<i))continue;
        const x=z[i][0],y=z[i][1],R=hypot(x,y),rev=R>1;
        const u=rev?(x/R)/R:x,v=rev?-(y/R)/R:y;
        let h=rev?0:n,P=a[h],Q=b[h],D=0,E=0,w=mag[h];
        const rad=rev?1/R:R;
        for(let j=0;j<n;j++){
          h+=rev?1:-1;
          const d=u*D-v*E+P;E=v*D+u*E+Q;D=d;
          const p=u*P-v*Q+a[h];Q=v*P+u*Q+b[h];P=p;
          w=w*rad+mag[h];
        }
        if(abs(P)+abs(Q)<=1.5e-15*w){done|=1<<i;continue}
        let H=0,K=0;
        for(let j=0;j<n;j++)if(i!==j){
          const dx=x-z[j][0],dy=y-z[j][1],dist=dx*dx+dy*dy;
          if(dist){H+=dx/dist;K-=dy/dist}
        }
        if(rev){
          const h=n-x*H+y*K,k=-x*K-y*H;
          const d=h*P-k*Q-u*D+v*E;E=k*P+h*Q-v*D-u*E;D=d;
          const p=x*P-y*Q;Q=y*P+x*Q;P=p;
        }else{D-=P*H-Q*K;E-=P*K+Q*H}
        if(!D&&!E){z[i][0]+=(1+R)*1e-8;continue}
        const [sx,sy]=div(P,Q,D,E);
        z[i][0]=x-sx;z[i][1]=y-sy;
        if(abs(sx)+abs(sy)<=R*3e-16)done|=1<<i;
      }
    }
    if(done!==(1<<n)-1)throw RangeError('Polynomial iteration did not converge');
    check:for(let i=1;i<n;i++)for(let j=0;j<i;j++){
      const x=z[i][0],y=z[i][1],dx=x-z[j][0],dy=y-z[j][1];
      if(dx*dx+dy*dy<.0016*(x*x+y*y)){repeated(z,a,b,mag,n);break check}
    }
  }
  for(let j=0;j<lo;j++)z.push([0,0]);
  for(const p of z)if(!Number.isFinite(p[0])||!Number.isFinite(p[1]))throw RangeError('A polynomial root is out of range');
  return z;
}
window.FormaRoots={solve};
})();
