// Coordinates [x², xy, y², xz, yz, z²] for a quadratic form.
const rad=Math.PI/180;
function quad([a,b,c,d,e,f],x,y,z=1){return ((a*x+b*y+d*z)*x+(c*y+e*z)*y+f*z*z)}
function curve(q,x,y){
  const u=quad(q[0],x,y),v=quad(q[1],x,y);
  return (quad(q[2],x,y)*u+quad(q[3],x,y)*v)*u+quad(q[4],x,y)*v*v
}
function mul(a,b){
  let v=Array(a.length+b.length-1).fill(0);
  for(let i=0;i<a.length;i++)for(let j=0;j<b.length;j++)v[i+j]+=a[i]*b[j];
  return v
}
const add=(a,b,scale=1)=>a.map((v,i)=>v+scale*b[i]);
const unit=a=>a.map(t=>t/Math.hypot(...a));
const cmul=([x,y],[u,v])=>[x*u-y*v,x*v+y*u];
const div=([x,y],[u,v])=>{let d=u*u+v*v;return [(x*u+y*v)/d,(y*u-x*v)/d]};
const cpoly=(q,z)=>q.reduceRight((a,c)=>add(cmul(a,z),[c,0]),[0,0]);

// Ferrari factorization into two real quadratics. Use the largest nonnegative
// root of the resolvent, bracketed to the right of its last turning point.
function quartic(co){
  const [d,c,b,a]=co.map(v=>v/co[4]),h=a/4,p=b-6*h*h,q=c-2*h*b+8*h**3,r=d-h*c+h*h*b-3*h**4;
  let D=p*p-4*r;
  const pair=(h2,disc)=>{const u=Math.sqrt(Math.abs(disc)),s=h2-h;
    return disc>=0?[[s+u,0],[s-u,0]]:[[s,u],[s,-u]]};
  if(Math.abs(q)<1e-14 && D>=0){
    const v=Math.sqrt(D);
    return [...pair(0,(-p+v)/2),...pair(0,(-p-v)/2)]
  }
  const der=4*p*p-3*D;
  let l=der>=0?Math.max(0,(-2*p+Math.sqrt(der))/3):0;
  const G=z=>((z+2*p)*z+D)*z-q*q;
  if(G(l)>0)l=0;
  let u=1+2*Math.abs(p)+Math.sqrt(Math.abs(D))+Math.cbrt(q*q);
  for(let i=0;i<120;i++){let m=(l+u)/2;if(m===l||m===u)break;if(G(m)>0)u=m;else l=m}
  let z=(l+u)/2,w=Math.sqrt(z),v=-p/2-z/4;
  return [...pair(-w/2,v+q/(2*w)),...pair(w/2,v-q/(2*w))]
}
function lineFiber({q,nodes},i,c,s){
  const [x,y]=nodes[i];
  const [U,V,A,B,C]=q.map(Q=>[quad(Q,x,y),(2*Q[0]*x+Q[1]*y+Q[3])*c+(Q[1]*x+2*Q[2]*y+Q[4])*s,quad(Q,c,s,0)]);
  // Both U and V vanish at the center, so divide each by the line parameter.
  const u=U.slice(1),v=V.slice(1);
  const f=add(add(mul(A,mul(u,u)),mul(B,mul(u,v))),mul(C,mul(v,v)));
  return quartic(f).map(([a,b])=>[[x+a*c,b*c],[y+a*s,b*s],[1,0]])
}
function pencil(q,c,s){
  const [U,V,A,B,C]=q;
  return [U.map((v,i)=>c*v+s*V[i]),A.map((v,i)=>s*s*v-c*s*B[i]+c*c*C[i])]
}
// Use several projective frames to avoid projection collisions, vertical
// components and roots at infinity in the auxiliary univariate quartic.
const frames=Array.from({length:18},(_,i)=>{
  let a=i*2.39996,b=i*.93,j=i*.47,x=Math.cos(a),y=Math.sin(a),u=Math.cos(b),v=Math.sin(b);
  let l=[x*u,y*u,-v],m=[-y,x,0],n=[x*v,y*v,u];
  return [l.map((w,k)=>w*Math.cos(j)+m[k]*Math.sin(j)),m.map((w,k)=>w*Math.cos(j)-l[k]*Math.sin(j)),n]
});
function inFrame(q,[x,y,z]){
  let [a,b,c]=[x,y,z].map(v=>quad(q,...v));
  return [[b],[quad(q,...add(y,z))-b-c,quad(q,...add(x,y))-a-b],[c,quad(q,...add(x,z))-a-c,a]]
}
function conicFiber(q,c,s){
  const [P,Q]=pencil(q,c,s).map(unit);
  let best=-1,sol;
  for(const frame of frames){
    const [a,b,d]=inFrame(P,frame),[e,f,g]=inFrame(Q,frame);
    const L=add(mul(a,f),mul(e,b),-1), N=add(mul(a,g),mul(e,d),-1);
    const H=add(mul(N,N),mul(L,add(mul(b,g),mul(f,d),-1)),-1);
    const score=Math.abs(H[4])/(Math.hypot(...H)+1e-30)*Math.abs(N[0]*L[1]**2-N[1]*L[1]*L[0]+N[2]*L[0]**2);
    if(score>best){best=score;sol={frame,L,N,H}}
  }
  const {frame:[u,v,w],L,N,H}=sol;
  return quartic(H).map(x=>{
    const y=div(cpoly(N,x),cpoly(L,x)).map(a=>-a);
    return u.map((a,i)=>add(add([w[i],0],x,a),y,v[i]))
  })
}
function solve(model,i,theta){
  const s=Math.sin(theta*rad),c=Math.cos(theta*rad);
  let roots=i===4?conicFiber(model.q,c,s):lineFiber(model,i,c,s);
  return roots.map(p=>{
    let max=Math.max(...p.map(u=>Math.hypot(...u)));
    let inf=Math.hypot(...p[2])<max*1e-9;
    let d=inf?(Math.hypot(...p[0])>max*.1?p[0]:p[1]):p[2];
    let [x,y]=p.map(t=>div(t,d));
    return {x,y,inf,im:Math.hypot(x[1],y[1])}
  })
}
function intervals(m,i){
  const cuts=[0,...m.branches[i].filter(t=>t>0),180];
  return cuts.slice(1).map((end,j)=>{
    const start=cuts[j],num=solve(m,i,start+(end-start)*0.41237).filter(r=>r.im<1e-7).length;
    return {start,end,num}
  })
}
