const EC = (() => {
'use strict';
function rational(a,b=1n){
 if(b===0n)throw Error('A fraction cannot have denominator zero.');
 if(b<0n){a=-a;b=-b}
 let m=a<0n?-a:a,n=b;
 while(n)[m,n]=[n,m%n];
 return [a/m,b/m];
}
function read(s){
 const z=/^([+-]?\d+)(?:\/(\d+))?$/.exec((''+s).trim().replace(/−/g,'-'));
 if(!z||BigInt(z[1])>1000n||BigInt(z[1])< -1000n||BigInt(z[2]||1)>100n)throw Error('Use integers or fractions with numerator between −1000 and 1000 and denominator 1 to 100.');
 return rational(BigInt(z[1]),BigInt(z[2]||1))
}
const add=([a,b],[c,d])=>rational(a*d+c*b,b*d),sub=([a,b],[c,d])=>rational(a*d-c*b,b*d),mul=([a,b],[c,d])=>rational(a*c,b*d),div=([a,b],[c,d])=>rational(a*d,b*c),sq=x=>mul(x,x),str=([a,b])=>b===1n?String(a):a+'/'+b,numR=([a,b])=>Number(a)/Number(b);
function plus(P,Q,a){
 if(!P||!Q)return P||Q;
 const den=sub(Q.x,P.x);let m;
 if(den[0])m=div(sub(Q.y,P.y),den);
 else{
  if(!add(P.y,Q.y)[0])return null;
  m=div(add(mul([3n,1n],sq(P.x)),a),add(P.y,P.y));
 }
 const x=sub(sub(sq(m),P.x),Q.x);
 return {x,y:sub(mul(m,sub(P.x,x)),P.y)};
}
function RF(x,y,z){
 for(let i=0;i<44;i++){
  const m=(x+y+z)/3;
  if(Math.max(Math.abs(x-m),Math.abs(y-m),Math.abs(z-m))<m*1e-8)return 1/Math.sqrt(m);
  const r=Math.sqrt(x*y)+Math.sqrt(y*z)+Math.sqrt(x*z);
  x=(x+r)/4;y=(y+r)/4;z=(z+r)/4;
 }
 throw Error('These roots are too close to resolve.');
}
function compute(c){
 const [a,b,x,y]=[c.a,c.b,c.x,c.y].map(read),D=add(mul([4n,1n],mul(sq(a),a)),mul([27n,1n],sq(b)));
 if(!D[0])throw Error('The curve is singular. Choose coefficients with 4a³ + 27b² ≠ 0.');
 if(sub(sq(y),add(mul(x,add(sq(x),a)),b))[0])throw Error('The point is off the curve. Check that y² = x³ + ax + b.');
 const A=numR(a),B=numR(b),X=numR(x),Y=numR(y);
 function root(l,h,up){
  for(let i=0;i<105;i++){
   const z=(l+h)*.5,g=z*z*z+A*z+B;
   if(!g)return z;
   if((g<0)===up)l=z;else h=z;
  }
  return (l+h)*.5;
 }
 const H=Math.sqrt(Math.max(0,-A/3)),roots=D[0]<0n?[root(-1024,-H,true),root(-H,H,false),root(H,1024,true)]:[root(-1024,1024,true)];
 const r=roots.at(-1),oval=roots.length===3&&X<(r+roots[1])/2;
 let alpha;
 if(!Y)alpha=oval&&Math.abs(X-roots[0])<Math.abs(X-roots[1])?0:.5;
 else{
  const q=oval?(r-roots[0])*(roots[1]-X)/(X-roots[0]):X-r;
  const h=Math.sqrt(3*r*r+A),mc=.5+3*r/(4*h),v=(q-h)/(q+h),w=2*Math.sqrt(q*h)/(q+h);
  if(!(q>0&&mc>0))throw Error('The point is too near a branch point to resolve.');
  let t=w*RF(v*v,v*v+mc*w*w,1)/(4*RF(0,mc,1));if(v<0)t=.5-t;
  alpha=((Y<0)!==oval)?t:1-t;
 }
 const P={x,y},points=[];let Q=null,order=0;
 for(let k=1;k<=c.count;k++){
  Q=plus(Q,P,a);if(!Q&&!order)order=k;
  points.push({x:Q?str(Q.x):'',y:Q?str(Q.y):'',k,infinity:!Q});
 }
 const wind=order?Math.round(order*alpha):0;
 if(order)alpha=wind/order;
 for(const p of points){
  const t=order?(p.k*wind%order)/order:p.k*alpha%1;
  p.turn=p.infinity||t<1e-13||t>1-1e-13?0:t;
 }
 return {points,alpha,roots,order,components:roots.length===3?2:1}
}
return {compute,parse:z=>numR(read(z))};
})();
