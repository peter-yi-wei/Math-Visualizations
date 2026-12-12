// Self-contained arithmetic for real plane equations and complex y-fibers.
(function () {
  'use strict';
  const maxDegree = 12;
  const maxBits = 1n << 512n;
  const abs = n => n < 0n ? -n : n;
  function gcd(a,b) {
    a = abs(a); b = abs(b);
    while (b) [a,b] = [b,a % b];
    return a;
  }
  // The three 4-bit fields of each key are the powers of x, y and z.
  const degree = key => (key & 15) + (key >> 4 & 15) + (key >> 8);
  function polynomial(terms,den=1n) {
    if (!den) throw Error('The divisor cannot be zero.');
    let divisor = den;
    for (const [k,v] of terms) {
      if (!v) terms.delete(k);
      else if (divisor !== 1n) divisor = gcd(divisor,v);
    }
    if (!terms.size) return {terms,den:1n};
    divisor = den < 0n ? -abs(divisor) : abs(divisor);
    if (divisor !== 1n) {
      den /= divisor;
      for (const [k,v] of terms) terms.set(k,v/divisor);
    }
    if (den >= maxBits || [...terms.values()].some(v=>abs(v)>=maxBits))
      throw Error('Use smaller coefficients or simplify the expression.');
    return {terms,den};
  }
  const monomial = (k,n=1n,d=1n) => polynomial(new Map([[k,n]]),d);
  function add(a,b,sign) {
    const m = new Map();
    for (const [i,u] of a.terms) m.set(i,u*b.den);
    for (const [i,v] of b.terms) m.set(i,(m.get(i)||0n)+sign*v*a.den);
    return polynomial(m,a.den*b.den);
  }
  function mul(a,b) {
    const m = new Map();
    for (const [i,u] of a.terms) for (const [j,v] of b.terms) {
      if (degree(i)+degree(j)>maxDegree) throw Error('Choose a plane equation of total degree at most 12.');
      m.set(i+j,(m.get(i+j)||0n)+u*v);
    }
    return polynomial(m,a.den*b.den);
  }
  function literal(s) {
    const [a,e='0'] = s.split('e');
    const exponent = +e - ((a.split('.')[1]||'').length);
    if (a.length>40 || Math.abs(exponent)>85) throw Error('Use shorter numbers or smaller exponents.');
    return monomial(0,BigInt(a.replace('.',''))*10n**BigInt(Math.max(0,exponent)),10n**BigInt(Math.max(0,-exponent)));
  }
  function parse(input) {
    if (typeof input!=='string' || !input.trim()) throw Error('Enter a polynomial, for example y^2 = x^5 - x + 1.');
    if (input.length > 640) throw Error('Keep the equation under 640 characters.');
    const sup='⁰¹²³⁴⁵⁶⁷⁸⁹';
    let s=input.toLowerCase().trim().replace(/^f\s*\(\s*x\s*,\s*y\s*(,\s*z\s*)?\)\s*=/,'')
      .replace(/[−–﹣－]/g,'-').replace(/[×⋅·]/g,'*').replace(/\*\*/g,'^')
      .replace(/[⁰¹²³⁴⁵⁶⁷⁸⁹]+/g,t=>'^'+Array.from(t,d=>sup.indexOf(d)).join(''))
      .replace(/\\(left|right)/g,'').replace(/\\(cdot|times)/g,'*')
      .replace(/\\(?:d|t)?frac\s*\{([^{}]+)\}\s*\{([^{}]+)\}/g,'(($1)/($2))')
      .replace(/\^\s*\{\s*(\d+)\s*\}/g,'^$1');
    const tokens=[];
    const re=/\s+|(?:\d+(?:\.\d*)?|\.\d+)(?:e[+-]?\d+)?|[xyz()+*/^=\-]/gy;
    for(let i=0;i<s.length;){
      const token=re.exec(s);
      if(!token)throw Error('Use x, y, numbers, parentheses and polynomial operations. For homogeneous input you may also use z.');
      i=re.lastIndex;
      if(!token[0].trim())continue;
      if(tokens.length>=480)throw Error('Simplify the equation to fewer than 480 terms and symbols.');
      tokens.push(token[0]);
    }
    let pos=0,depth=0;
    const peek=()=>tokens[pos]||'';
    const take=op=>peek()===op && (++pos>0);
    const isNumber=t=>/^[\d.]/.test(t);
    const fields={x:1,y:16,z:256};
    function factor(){
      let sign=1n;
      while (peek()==='+'||peek()==='-') if(tokens[pos++]==='-')sign=-sign;
      let a;
      if (take('(')) {
        if (++depth>24)throw Error('Use fewer nested parentheses.');
        a=sum();
        if (!take(')'))throw Error('Close each group with a matching parenthesis.');
        depth--;
      } else if (isNumber(peek()))a=literal(tokens[pos++]);
      else if(fields[peek()])a=monomial(fields[tokens[pos++]]);
      else throw Error('Expected a number, variable or parenthesized expression.');
      if(take('^')){
        const grouped=take('('), exponent=peek();
        if(!/^\d+$/.test(exponent) || +exponent>maxDegree)
          throw Error('Exponents must be integers from 0 to 12.');
        pos++;
        if(grouped && !take(')'))throw Error('Use a single integer exponent.');
        let p=monomial(0);
        for(let n=0;n<+exponent;n++)p=mul(p,a);
        a=p;
      }
      return sign===1n?a:mul(monomial(0,-1n),a);
    }
    function product(){
      let a=factor();
      while(true){
        if(take('/')){
          const b=factor();
          if(!b.terms.size)throw Error('The divisor cannot be zero.');
          if(b.terms.size!==1||!b.terms.has(0))throw Error('Only divide by constants. Clear variable denominators first.');
          a=mul(a,monomial(0,b.den,b.terms.get(0)));
        } else if(take('*')||peek()==='('||fields[peek()]||(isNumber(peek())&&!isNumber(tokens[pos-1])))a=mul(a,factor());
        else break;
      }
      return a;
    }
    function sum(){
      let a=product();
      while(peek()==='+'||peek()==='-'){
        const sign=tokens[pos++]==='+'?1n:-1n;
        a=add(a,product(),sign);
      }
      return a;
    }
    let a=sum();
    if(take('='))a=add(a,sum(),-1n);
    if(peek())throw Error('Check the parentheses and operators. Enter only one equation.');
    const keys=[...a.terms.keys()];
    if(!keys.length || (keys.length===1&&keys[0]===0))throw Error('A constant does not define a plane curve. Include x or y.');
    if(tokens.includes('z') && keys.some(k=>degree(k)!==degree(keys[0])))
      throw Error('Each term must have the same total degree if z is used. Alternatively set z = 1 and enter the affine equation.');
    const nx=Math.max(...keys.map(k=>k&15)),ny=Math.max(...keys.map(k=>k>>4&15));
    if(nx+ny===0)throw Error('No curve appears in the chart z = 1. Try another affine chart.');
    const numerators=Array.from({length:nx+1},()=>Array(ny+1).fill(0n));
    for(const [k,v] of a.terms)numerators[k&15][k>>4&15]=v;
    const A=numerators.map(row=>row.map(v=>{
      const x=Number(v)/Number(a.den);
      if(v && (Math.abs(x)<1e-60 || Math.abs(x)>1e60))
        throw Error('Rescale your equation so every nonzero coefficient lies between 10^-60 and 10^60 in magnitude.');
      return x;
    }));
    Object.defineProperty(A,'exact',{value:{numerators,denominator:a.den}});
    return A;
  }

  // Exact tests over Q[x,y] for the chosen x-projection. In characteristic
  // zero, a common factor of F and dF/dy over Q(x) detects a repeated sheet.
  function trim(a) {
    while(a.length&&!a[a.length-1])a.pop();
    return a;
  }
  function primitive(a) {
    trim(a);
    if(a.length<2)return a.length?[1n]:[];
    let g=0n;
    for(const v of a)if(v){
      g=gcd(g,v);
      if(g===1n)break;
    }
    if(a[a.length-1]<0n)g=-g;
    return g===1n?a:a.map(v=>v/g);
  }
  // If degrees survive the reduction, coprimality modulo p proves coprimality
  // over Q. Otherwise use primitive integer pseudo-division, never a tolerance.
  function coprimeMod(a,b){
    const p=65521,mod=u=>Number(u%65521n);
    let u=a.map(mod),v=b.map(mod);
    if(!u[u.length-1]||!v[v.length-1])return false;
    while(v.length>1){
      while(u.length>=v.length){
        const k=u.length-v.length,t=u[u.length-1],lead=v[v.length-1];
        for(let i=0;i<u.length;i++)u[i]=(lead*u[i]-(i>=k?t*v[i-k]:0))%p;
        trim(u);
      }
      [u,v]=[v,u];
    }
    return v.length===1;
  }
  function polyGcd(a,b) {
    a=primitive(a.slice());b=primitive(b.slice());
    if(a.length && b.length && coprimeMod(a,b))return [1n];
    while(b.length){
      if(b.length===1)return [1n];
      while(a.length>=b.length){
        const k=a.length-b.length,t=a[a.length-1],lead=b[b.length-1];
        for(let i=0;i<a.length;i++)a[i]=lead*a[i]-(i>=k?t*b[i-k]:0n);
        a=primitive(a);
      }
      [a,b]=[b,a];
    }
    return a;
  }
  function vertical(A) {
    const m=A.exact.numerators;
    let common=[];
    for(let j=m[0].length-1;j>=0;j--){
      const col=trim(m.map(row=>row[j]));
      if(!col.length)continue;
      if(col.length===1)return false;
      common=common.length?polyGcd(common,col):col;
      if(common.length===1)return false;
    }
    return common.length>1;
  }
  function repeatedInY(A){
    const m=A.exact.numerators,n=m[0].length-1;
    if(n<2)return false;
    let d=n;
    for(let i=0;i<m.length;i++)for(let j=0;j<=n;j++)if(m[i][j])d=Math.max(d,i+j);
    // Res_y(F,F_y) has x-degree <= (2n-1)d - n^2 <= d(d-1).
    // More distinct zeros force it to vanish identically. Skip x-values
    // where deg_y drops. Usually a single regular sample suffices.
    const bound=(2*n-1)*d-n*n;
    for(let k=0,count=0;count<=bound;k++){
      const x=BigInt(k%2?(k+1)/2:-k/2);
      const a=Array(n+1).fill(0n);
      for(let i=m.length-1;i>=0;i--)for(let j=0;j<=n;j++)a[j]=a[j]*x+m[i][j];
      if(!a[n])continue;
      const b=a.slice(1).map((v,i)=>v*BigInt(i+1));
      if(coprimeMod(a,b)||polyGcd(a,b).length===1)return false;
      count++;
    }
    return true;
  }

  // Smith's scaled complex division avoids squaring a tiny or huge divisor.
  function divide(a,b,c,d) {
    if(Math.abs(c)>=Math.abs(d)){
      const t=d/c,h=c+t*d;
      return [(a+b*t)/h,(b-a*t)/h];
    }
    const t=c/d,h=d+t*c;
    return [(a*t+b)/h,(b*t-a)/h];
  }

  // Do not let an exact repeated root of a real polynomial spread into
  // a fictitious cluster. Lift the actual IEEE-754 coefficients to integers
  // with one common power-of-two denominator before taking a polynomial gcd.
  function repeatedReal(ar) {
    const n=ar.length-1;
    let multiplier=1;
    for(const v of ar)if(v) {
      const shift=53-Math.floor(Math.log2(Math.abs(v)));
      if(shift>640)return null;
      multiplier=Math.max(multiplier,2**shift);
    }
    const a=primitive(ar.map(z=>BigInt(z*multiplier)));
    const b=polyGcd(a,a.slice(1).map((z,i)=>z*BigInt(i+1)));
    if(b.length<2)return null;
    if(b.length===n){
      const u=-ar[n-1]/ar[n]/n;
      return Array.from({length:n},()=>[u,0]);
    }
    // The primitive gcd divides the primitive polynomial over Z.
    const q=Array(a.length-b.length+1).fill(0n);
    for(let j=q.length-1;j>=0;j--){
      q[j]=a[j+b.length-1]/b[b.length-1];
      for(let i=0;i<b.length;i++)a[i+j]-=q[j]*b[i];
    }
    if(a.some(Boolean))return null;
    return roots(q.map(Number)).concat(roots(b.map(Number)));
  }
  function purePower(ar,ai,n) {
    // If P(z)=a(z-u)^n, successive coefficients obey
    // n a_n (n-k) a_k = (k+1) a_{n-1} a_{k+1}.
    const a=ar[n],b=ai[n],c=ar[n-1],d=ai[n-1];
    if((!c&&!d)||Math.max(Math.abs(a),Math.abs(b))<1e-140||Math.max(Math.abs(ar[0]),Math.abs(ai[0]))<1e-140)return null;
    for(let k=n-2;k>=0;k--){
      const r=n*(n-k),s=k+1;
      if(r*(a*ar[k]-b*ai[k])!==s*(c*ar[k+1]-d*ai[k+1])||
         r*(a*ai[k]+b*ar[k])!==s*(c*ai[k+1]+d*ar[k+1]))return null;
    }
    const u=divide(-c,-d,n*a,n*b);
    return Array.from({length:n},()=>u.slice());
  }
  function solve(ar,ai,n) {
    if(n===1)return [divide(-ar[0],-ai[0],ar[1],ai[1])];
    let binomial=true;
    for(let k=1;k<n;k++)if(ar[k]||ai[k]){binomial=false;break}
    if(binomial){
      const logR=(Math.log(Math.hypot(ar[0],ai[0]))-Math.log(Math.hypot(ar[n],ai[n])))/n;
      const r=Math.exp(logR);
      const phase=Math.atan2(-ai[0],-ar[0])-Math.atan2(ai[n],ar[n]);
      return Array.from({length:n},(_,k)=>{
        const t=(phase+2*Math.PI*k)/n, x=Math.cos(t),y=Math.sin(t);
        return [Math.abs(x)<1e-15?0:r*x,Math.abs(y)<1e-15?0:r*y];
      });
    }
    if(n===2){
      const [c,b,a]=ar,[v,u,t]=ai;
      const re=b*b-u*u-4*(a*c-t*v),im=2*b*u-4*(a*v+t*c);
      const m=Math.sqrt((Math.hypot(re,im)+Math.abs(re))/2);
      if(!m){
        const root=divide(-b,-u,2*a,2*t);
        return [root,root.slice()];
      }
      let sx=re>=0?m:im/(2*m),sy=re>=0?im/(2*m):m;
      if(sx*b+sy*u<0){sx=-sx;sy=-sy}
      const qr=-.5*(b+sx),qi=-.5*(u+sy);
      return [divide(qr,qi,a,t),divide(c,v,qr,qi)];
    }
    const repeated=ai.some(Boolean)?purePower(ar,ai,n):repeatedReal(ar);
    if(repeated)return repeated;
    // Tropical radii from the upper hull of log coefficient magnitudes.
    const absA=ar.map((a,k)=>Math.hypot(a,ai[k])),logs=absA.map(Math.log),hull=[];
    for(let k=0;k<=n;k++)if(absA[k]){
      while(hull.length>=2){
        const b=hull[hull.length-1],a=hull[hull.length-2];
        if((logs[b]-logs[a])*(k-b)>(logs[k]-logs[b])*(b-a))break;
        hull.pop();
      }
      hull.push(k);
    }
    const x=new Float64Array(n),y=new Float64Array(n),done=new Uint8Array(n);
    for(let attempt=0;attempt<2;attempt++){
      done.fill(0);
      for(let h=1;h<hull.length;h++){
        const a=hull[h-1],b=hull[h],r=Math.exp((logs[a]-logs[b])/(b-a));
        const phase=Math.atan2(-ai[a],-ar[a])-Math.atan2(ai[b],ar[b]);
        for(let k=a;k<b;k++){
          const t=(phase+2*Math.PI*(k-a)+(attempt?1.91:.161)+.114*Math.sin(k*3.87))/(b-a);
          const mag=r*(attempt?.83+((k*7)%13)/21:1.035+.013*Math.cos(k));
          x[k]=mag*Math.cos(t);y[k]=mag*Math.sin(t);
        }
      }
      const eps=(n+3)*Number.EPSILON;
      for(let step=0;step<80;step++){
        let remaining=0;
        for(let k=0;k<n;k++)if(!done[k]){
          const u=x[k],v=y[k],rev=Math.abs(u)>1 || Math.abs(v)>1;
          const [wr,wi]=rev?divide(1,0,u,v):[u,v],wmod=Math.hypot(wr,wi);
          const head=rev?0:n,inc=rev?1:-1;
          let pr=ar[head],pi=ai[head],dr=0,di=0,bound=absA[head];
          for(let j=head+inc;j>=0&&j<=n;j+=inc){
            const d=dr*wr-di*wi+pr;
            di=dr*wi+di*wr+pi;dr=d;
            const p=pr*wr-pi*wi+ar[j];
            pi=pr*wi+pi*wr+ai[j];pr=p;
            bound=bound*wmod+absA[j];
          }
          // A small backward error also handles roots with small derivative.
          if(Math.abs(pr)+Math.abs(pi)<=eps*bound){done[k]=1;continue}
          remaining++;
          // For |z| large use Q(w)=w^n P(1/w). Then P/P'=z Q/(n Q-w Q').
          if(rev){
            const d=n*pr-(dr*wr-di*wi);
            di=n*pi-(dr*wi+di*wr);dr=d;
            const p=pr*u-pi*v;
            pi=pr*v+pi*u;pr=p;
          }
          let sr=0,si=0;
          for(let j=0;j<n;j++)if(j!==k){
            const du=u-x[j],dv=v-y[j],sq=du*du+dv*dv;
            if(sq>1e-295){sr+=du/sq;si-=dv/sq}
            else if(du||dv){const z=divide(1,0,du,dv);sr+=z[0];si+=z[1]}
          }
          // Ehrlich-Aberth correction suppresses convergence to another root.
          let [dx,dy]=divide(pr,pi,dr-(pr*sr-pi*si),di-(pr*si+pi*sr));
          if(!Number.isFinite(dx)||!Number.isFinite(dy)){dx=u*.013-v*.04;dy=v*.013+u*.04}
          x[k]=u-dx;y[k]=v-dy;
        }
        if(!remaining)return Array.from(x,(v,i)=>[v,y[i]]);
      }
    }
    throw Error('The roots could not be separated numerically. Try simplifying the curve or changing the projection.');
  }
  function roots(coefs) {
    if(coefs.length>33)throw Error('The univariate solver supports degree at most 32.');
    let ar=[],ai=[],scale=0,zeros=0;
    for(const z of coefs){
      let a=typeof z==='number'?z:z[0],b=typeof z==='number'?0:z[1];
      if(!Number.isFinite(a)||!Number.isFinite(b))throw Error('A polynomial coefficient is outside the numerical range.');
      if(!ar.length&&a===0&&b===0){zeros++;continue}
      scale=Math.max(scale,Math.abs(a),Math.abs(b));
      ar.push(a);ai.push(b);
    }
    if(!scale)throw Error('The zero polynomial has no finite list of roots.');
    while(!ar[ar.length-1]&&!ai[ai.length-1]){ar.pop();ai.pop()}
    const n=ar.length-1;
    // Power-of-two normalization retains exact dyadic cancellations.
    const factor=2**Math.min(1023,Math.floor(Math.log2(scale)));
    for(let i=0;i<=n;i++){ar[i]/=factor;ai[i]/=factor}
    if((!ar[0]&&!ai[0])||(!ar[n]&&!ai[n]))throw Error('Rescale the variable before solving for roots.');
    const out=n?solve(ar,ai,n):[];
    for(const [u,v] of out)if(!Number.isFinite(u)||!Number.isFinite(v))
      throw Error('A root lies outside the numerical range. Try rescaling the coordinates.');
    for(let j=0;j<zeros;j++)out.push([0,0]);
    return out;
  }
  function fiber(A,point) {
    const [u,v]=typeof point==='number'?[point,0]:point;
    const coefs=[];
    let columns=0;
    for(let i=0;i<A.length;i++)columns=Math.max(columns,A[i].length);
    for(let j=0;j<columns;j++){
      let a=0,b=0;
      for(let i=A.length-1;i>=0;i--){
        const r=a*u-b*v+(A[i][j]??0);
        b=a*v+b*u;a=r;
      }
      coefs.push([a,b]);
    }
    return roots(coefs);
  }
  window.Poly=Object.freeze({parse,roots,fiber,vertical,repeatedInY});
})();
