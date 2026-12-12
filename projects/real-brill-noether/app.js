let choice,model,idx,theta,pts=[],atBranch=false,runs=[],raf=0;
const names=['4 nodes','2 nodes','0 nodes','Special'];
const starts=[[23,150,154,34,23],[16,155,0,0,140],[0,0,0,0,169],[32,53.18,32,6,48]];
const nodeText=['Four real nodes, each with two real branches.','P₁ and P₂ are real. P₃ and P₄ are conjugate.','Conjugation swaps P₁ with P₂ and P₃ with P₄.','Three crossings and one isolated real node at P₁.'];
const fmt=(n,d=2)=>(Math.abs(n)<.5*10**(-d)?0:n).toFixed(d).replace('-','−');
const pName=i=>'P'+sub[i];
function choose(n){
  choice=n;model=models[n];zoom=1;panX=panY=0;
  Array.from($('choices').children).forEach((btn,k)=>btn.setAttribute('aria-pressed',k===n));
  $('nodeinfo').textContent=nodeText[n];
  $('count').textContent=(model.nodes.filter(Boolean).length+1)+' of 5 real';
  pick(n===2?4:0);background()
}
function pick(i){
  pauseSweep();idx=i;pts=[];focus=-1;
  const branches=model.branches[i];
  runs=intervals(model,i);
  Array.from($('picks').children).forEach((btn,k)=>{
    btn.setAttribute('aria-pressed',k===idx);btn.disabled=!model.branches[k];
    btn.title=btn.disabled?'This node and its line pencil are nonreal':k===4?'Conics through all four nodes':'Lines through '+pName(k)
  });
  $('desc').innerHTML=i===4?'Conics through all four nodes.':'Lines through <em>'+pName(i)+'</em> = ('+model.nodes[i].join(', ').replaceAll('-','−')+').';
  $('moving').textContent=i===4?'Conic':'Line';
  $('moving').previousElementSibling.style.borderTopStyle=i===4?'solid':'dashed';
  $('hint').textContent=i===4?'Drag to vary the conic':'Drag to rotate the line';
  $('next').disabled=!branches.length;
  $('next').innerHTML=branches.length?'<svg><use href="#skip"/></svg>Next branch':'No real branching';
  $('rail').innerHTML=runs.map(r=>'<div class="k'+r.num+'" style="width:'+((r.end-r.start)/1.8)+'%"></div>').join('');
  $('ticks').innerHTML=branches.map(v=>'<i style="left:'+v/1.8+'%"></i>').join('');
  $('sep').innerHTML=(runs.every(r=>r.num===4)?'Separating pencil':'Non-separating pencil')+' <span class="infob">i</span>';
  move(starts[choice][idx])
}
function distance(p,q){return (p.x[0]-q.x[0])**2+(p.y[0]-q.y[0])**2+(p.x[1]-q.x[1])**2+(p.y[1]-q.y[1])**2}
function permute(a){return a.length?a.flatMap(n=>permute(a.filter(v=>v!==n)).map(b=>[n,...b])):[[]]}
const orders=permute([0,1,2,3]);
function track(a,old){
  if(!old.length)return a.sort((p,q)=>q.real-p.real||p.x[0]-q.x[0]||p.y[0]-q.y[0]);
  let order=orders[0],cost=Infinity;
  for(let seq of orders){
    const sum=seq.reduce((s,k,j)=>s+distance(a[k],old[j]),0);
    if(sum<cost){order=seq;cost=sum}
  }
  return order.map(i=>a[i])
}
function coord([re,im],real){
  if(real||Math.abs(im)<1e-7)return fmt(re,3);
  if(Math.abs(re)<.005)return fmt(im)+'i';
  return fmt(re)+(im<0?' − ':' + ')+fmt(Math.abs(im))+'i'
}
function move(angle,snap=false){
  if(snap){
    const b=model.branches[idx].find(v=>Math.abs(angle-v)<.27);
    if(b!==undefined)angle=b
  }
  const old=theta;theta=angle;
  const k=model.branches[idx].indexOf(theta);
  atBranch=k>=0;
  let region=runs.findIndex(r=>theta<=r.end);
  let num=atBranch?Math.max(runs[region].num,runs[(region+1)%runs.length].num):runs[region].num;
  let roots=solve(model,idx,theta).sort((a,b)=>a.im-b.im);
  // A line through the isolated node of the special sextic has two nonreal
  // points mapping to that same real plane point on the normalization.
  if(choice===3&&idx>0&&idx<4&&num===2&&roots.filter(p=>Math.hypot(p.x[0],p.y[0])<1e-6).length===2)
    roots.sort((a,b)=>Math.hypot(b.x[0],b.y[0])-Math.hypot(a.x[0],a.y[0]));
  roots.forEach((p,j)=>p.real=j<num);
  if(atBranch){
    let min=Infinity,u,v;
    for(let j=0;j<num;j++)for(let l=j+1;l<num;l++){
      const d=distance(roots[j],roots[l]);if(d<min){u=roots[j];v=roots[l];min=d}
    }
    for(const key of ['x','y'])u[key]=v[key]=[(u[key][0]+v[key][0])/2,0];
  }
  pts=track(roots,Math.min(Math.abs(theta-old),180-Math.abs(theta-old))>12?[]:pts);
  $('theta').value=theta;
  $('value').textContent='θ = '+fmt(theta,atBranch?3:(Math.abs(theta*10-Math.round(theta*10))>.00001?2:1))+'°';
  $('summary').innerHTML='<span><i class="hit"></i>'+num+' real</span><span><i class="cplx"></i>'+((4-num)/2)+' conjugate pair'+(num===2?'':'s')+'</span>';
  let collision=false;
  pts.forEach((p,j)=>{
    const tr=$('points').rows[j];
    tr.classList.toggle('complex',!p.real);
    let x=coord(p.x,p.real),y=coord(p.y,p.real);
    tr.cells[1].textContent=x;tr.cells[2].textContent=y;
    tr.title=p.inf?'Point at infinity':'('+x+', '+y+')';
    if(pts.some((q,k)=>k<j&&distance(p,q)<1e-14))collision=true
  });
  $('note').textContent=atBranch?'Ramification · one real point counts twice.':collision?'Two branches share one plane point.':pts.some(p=>p.inf)?'At infinity, coordinates are [x : y : 0].':'';
  $('live').setAttribute('aria-label','Sextic with '+(idx===4?'a conic':'a line through '+pName(idx))+', '+num+' real points counting multiplicity'+(atBranch?', at a branch value':''));
  foreground()
}
function highlight(j){
  if(j===focus)return;focus=j;
  Array.from($('points').rows).forEach((r,k)=>r.classList.toggle('active',j===k));foreground()
}
function pauseSweep(){
  cancelAnimationFrame(raf);raf=0;$('play').innerHTML='<svg><use href="#triangle"/></svg>';$('play').setAttribute('aria-label','Play sweep')
}
$('play').onclick=()=>{
  if(raf){pauseSweep();return}
  $('play').innerHTML='<svg><use href="#pause"/></svg>';$('play').setAttribute('aria-label','Pause sweep');
  let last=performance.now();
  function sweep(now){
    let end=theta+Math.min(70,Math.max(0,now-last))*.009;
    const b=model.branches[idx].find(v=>v>theta&&v<=end);
    if(b!==undefined){move(b);last=now+500}
    else if(now>=last){move(end%180);last=now}
    raf=requestAnimationFrame(sweep)
  }
  raf=requestAnimationFrame(sweep)
};
$('theta').onpointerdown=pauseSweep;
$('theta').oninput=e=>{pauseSweep();move(+e.target.value,true)};
$('theta').onkeydown=e=>{
  if(!['ArrowLeft','ArrowRight','ArrowUp','ArrowDown'].includes(e.key))return;
  e.preventDefault();pauseSweep();const step=e.shiftKey ? .01 : .2;
  move((theta+(e.key==='ArrowLeft'||e.key==='ArrowDown'?-step:step)+180)%180)
};
$('next').onclick=()=>{pauseSweep();let b=model.branches[idx];move(b.find(v=>v>theta+1e-7)??b[0])};
$('reset').onclick=()=>choose(0);
names.forEach((n,k)=>{
  const b=document.createElement('button');b.innerHTML='<canvas aria-hidden="true"></canvas>'+n;
  b.title=k===3?'A curve with a separating pencil':n+' in the real plane';
  b.onclick=()=>choose(k);$('choices').appendChild(b)
});
for(let i=0;i<5;i++){
  const b=document.createElement('button');b.textContent=i===4?'Conic':pName(i);
  b.onclick=()=>pick(i);$('picks').appendChild(b)
}
for(let j=0;j<4;j++){
  const tr=$('points').insertRow();tr.innerHTML='<td><i>'+(j+1)+'</i></td><td></td><td></td>';
  tr.onpointerenter=()=>highlight(j);tr.onpointerleave=()=>highlight(-1)
}
function poly(q){
  return q.map((n,i)=>{
    let m=['x²','xy','y²','x','y',''][i];return !n?'':(n<0?' − ':' + ')+(Math.abs(n)===1&&m?'':Math.abs(n))+m
  }).join('').trim().replace(/^\+ /,'').replace(/^− /,'−')
}
function equations(){
  let q=model.q;
  return '<p>In the affine chart <i>z</i> = 1, the selected curve has equation</p><div class="math">F = AU² + BUV + CV² = 0</div><div class="math">'+q.map((v,j)=>'UVABC'[j]+' = '+poly(v)).join('<br>')+'</div>'+
  '<p>The four nodes are the common zeros of <i>U</i> and <i>V</i>. Homogenize each quadratic to degree two to recover the projective model.</p><h3>Nodes over ℂ</h3><div class="math">'+
  ['P₁, P₂ = (∓1, −1)<br>P₃, P₄ = (∓1, 1)','P₁, P₂ = (∓1, −1)<br>P₃, P₄ = (∓i√2, 2)','P₁, P₂ = (∓i√2, −2)<br>P₃, P₄ = (∓i√2, 2)','P₁ = (0, 0), P₂ = (1, 0)<br>P₃ = (0, 1), P₄ = (−3/5, −4/5)'][choice]+
  '</div><h3>Current pencil</h3><p>Write <i>c</i> = cos θ and <i>s</i> = sin θ. The current parameter is approximately ['+fmt(Math.cos(theta*rad),5)+' : '+fmt(Math.sin(theta*rad),5)+'].</p>'+
  (idx===4?'<div class="math">cU + sV = 0<br>s²A − csB + c²C = 0</div><p>The first conic belongs to the pencil. On it, [U : V] = [−s : c] away from the base points. The second equation cuts out the residual four points, including limits at the nodes.</p>':
  '<div class="math">(x, y) = '+pName(idx)+' + t(c, s)<br>F('+pName(idx)+' + t(c, s)) / t² = 0</div><p>Cancel the fixed double root at the node before solving the resulting quartic.</p>')+
  '<h3>Real branch values</h3><p>'+(model.branches[idx].map(a=>fmt(a,5)+'°').join(' · ')||'None')+'</p><p>Branch angles come from isolating real roots of a discriminant in exact rational arithmetic. For lines we remove the squared directions to the other nodes. For conics we take the discriminant of the binary cubic det(λM + μN), where M and N represent the two conics above. The plot and coordinates use numerical approximations.</p>'
}
function guide(){
  return '<p>Choose a curve, then drag across the plane. The orange line turns through a node. The four numbered points trace the fiber of a degree-four map to the projective line.</p>'+
  '<h3>Three things to try</h3><p><b>Catch a collision.</b> On the first curve, use Next branch. Two real points merge. Increase θ slightly to see their complex conjugate coordinates.</p><button data-try="0">Show the first collision</button>'+
  '<p><b>Find a real pencil with no real points in a fiber.</b> Choose 0 nodes. Only the conic pencil remains real. Watch the real points disappear in pairs.</p><button data-try="2">Try the conic pencil</button>'+
  '<p><b>Test a separating pencil.</b> Choose Special and rotate a line about P₁. The line always has four real preimages on the normalization.</p><button data-try="3">Try the separating pencil</button>'+
  '<h3>Why five pencils?</h3><p>Blowing up the four ordinary double points gives a smooth curve C of genus 10 − 4 = 6. Its five minimal pencils are the points of W¹₄(C) over ℂ. Each is a one-parameter family of degree-four divisors.</p>'+
  '<p>A line through one node spends two of its six intersections there. A conic through all four spends eight of its twelve intersections at the nodes. In both cases four moving points remain.</p>'+
  '<details><summary>Why are these all the minimal pencils?</summary><p>Canonical sections are cubics through the nodes. By Riemann–Roch, a general base-point-free moving fiber of degree at most four fails to impose independent conditions on canonical sections. Together with the nodes, these distinct points therefore fail to impose independent conditions on cubics.</p><p>For at most eight points, this requires five on a line or eight on a conic. Indeed, if a line contains a maximal three or four, interpolate first on that line and correct off it with the line times a quadric. Otherwise use a conic through five and correct with the conic times a line.</p><p>No three nodes are collinear, and a line through two nodes has room for just two further intersections. Thus the moving degree must be four. Its fiber lies on a line through one node or on a conic through all four. These five systems are distinct, since two different supporting curves cannot share those four general points in addition to their common base points.</p></details>'+
  '<h3>What does real mean?</h3><p>Conjugation acts on the four line pencils just as it acts on their centers. The conic pencil is always fixed. Hence 4, 2 or 0 real nodes give 5, 3 or 1 real pencils. Each tile selects a different sextic.</p>'+
  '<h3>Controls</h3><p>Click a real node or use its pencil button. Play sweeps from 0° to 180°, whose endpoints represent the same member. Use the slider’s arrow keys for 0.2° steps or hold Shift for 0.01°. Shift-drag to pan, or drag after zooming in on a touchscreen.</p>'
}
function separation(){
  const sep=runs.every(v=>v.num===4);
  let r=runs.find(v=>v.num!==4);
  return '<p>A real pencil defines a map <i>f</i> on the smooth normalization C. It is <b>separating</b> if every point above a real parameter is real.</p><div class="math">f⁻¹(ℙ¹(ℝ)) = C(ℝ)</div>'+
  (sep?'<p>This pencil has no real branch values. The real fiber count is therefore constant, and a single regular fiber has four real points.</p>':
  '<p>This pencil is defined over ℝ, but at θ ≈ '+fmt((r.start+r.end)/2,3)+'° it has only '+r.num+' real points. The remaining points occur in conjugate pairs.</p><button data-witness="'+((r.start+r.end)/2)+'">Show this fiber</button>')+
  '<h3>A separating example</h3><p>On the Special curve, P₁ is an isolated real node. Put R = x² + y². Its equation is</p><div class="math">9R(R − 1)² = D₁² + D₂²<br>D₁ = 2x²(x − 1) − y²(y − 1)<br>D₂ = xy(2x + y + 2).</div><p>On a general line through the origin, divide the difference of the two sides by the squared radial parameter. The quartic is positive at zero and both ends of the line, and negative at the two unit-circle crossings. Its four roots are real. Limits give total reality at the remaining angles.</p><button data-try="3">Explore this example</button>'
}
function fiberHelp(){
  return '<p>The table lists the four points of the moving divisor on the normalization, expressed in plane coordinates. The numbers help track nearby points during a sweep. They are local labels, not a global ordering of the sheets.</p><p>Orange points are real. Purple entries come in conjugate pairs. At a simple real branch value one real point counts twice, marked ×2 on the plot.</p><p>At a node, two distinct points of the normalization may have identical plane coordinates. They are real at a crossing and conjugate at an isolated node. Such a coincidence alone does not signal ramification.</p><p>The colored intervals below the plot show the number of real points between successive branch values. Use Next branch to visit even narrowly spaced values.</p>'
}
document.addEventListener('click',e=>{
  const btn=e.target.closest('button');if(!btn)return;
  const {open,try:n,witness}=btn.dataset;
  if(open){
    pauseSweep();
    const [title,body]={guide:['Field guide',guide],equations:['Curve equations',equations],separation:['Separating pencils',separation],fiberHelp:['Reading the fiber',fiberHelp]}[open];
    $('mt').textContent=title;$('copy').innerHTML=body();$('modal').showModal();$('modal').scrollTop=0
  }else if(n!==undefined){$('modal').close();choose(+n);if(+n===0)$('next').click()}
  else if(witness){$('modal').close();move(+witness)}
});
$('close').onclick=()=>$('modal').close();
$('modal').onclick=e=>{if(e.target===$('modal'))$('modal').close()};
choose(0);
new ResizeObserver(background).observe($('board'));
