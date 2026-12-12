// Tapered brush strokes for 山水 and a small vermilion seal.
window.inscription=function(c,x,y,scale,p){
 const R=window.landscape.rand(714);
 c.save();c.translate(x,y);c.rotate(-.056);c.scale(scale*.89,scale*.93);
 function brush(pts,ink=p.deep){
  let path=[];
  for(let i=0;i<pts.length-1;i++){
   let a=pts[i],b=pts[i+1],n=Math.ceil(Math.hypot(a[0]-b[0],a[1]-b[1]));
   for(let k=0;k<n;k++)path.push(a.map((v,j)=>v+(b[j]-v)*k/n))
  }
  path.push(pts[pts.length-1]);c.fillStyle=ink;
  for(let k=0;k<path.length;k++){
   let [u,v,r]=path[k];c.globalAlpha=.66+R()*.31;c.beginPath();c.ellipse(u,v,r*(1.04+R()*.22),r*.69,-.67,0,Math.PI*2);c.fill();
   if(k%2===0){c.globalAlpha=R()*.68;c.beginPath();c.ellipse(u+r*(R()-.5)*2.45,v+r*(R()-.5)*1.87,1.14,.58,-.67,0,Math.PI*2);c.fill()}
  }
  for(let j=0;j<10;j++){
   let f=R()*2-1;c.strokeStyle=j%3===0?p.paper:ink;c.lineWidth=.18+R()*.56;c.globalAlpha=.12+.27*R();
   c.beginPath();for(let [u,v,r] of path){if(R()>.12)c.lineTo(u+r*f*1.21,v-r*f*.65);else c.moveTo(u+r*f*1.21,v-r*f*.65)}c.stroke()
  }
 }
 brush([[-6,0,1],[-.5,4,4.2],[2,8,4.8],[0,23,3.65],[-2,49,2.83],[-2,56,1.9]]);
 brush([[-27,23,.7],[-26,30,3.5],[-28,47,3],[-31,56,4.8],[-29,60,3.3],[-22,58,2.5],[-8,55,2],[5,53,1.8],[20,52,1]]);
 brush([[24,19,1.1],[27,22,4],[28,27,4.6],[24,45,3.5],[22,55,4],[19,65,1.25]]);
 c.translate(-5,86);c.rotate(.06);
 brush([[-34,26,.65],[-29,29,2.6],[-14,24,2.3],[-10,25,3.86],[-15,34,2.9],[-23,44,2.3],[-31,52,1.42],[-41,57,.2]]);
 brush([[-6,0,.88],[1,4,4.81],[2,8,4.15],[0,21,3.23],[1,51,3.47],[0,63,4.31],[-4,67,3.27],[-9,63,1.3],[-18,56,.24]]);
 brush([[25,10,.3],[25,14,3.9],[21,19,3.6],[8,30,.45]]);
 brush([[2,21,1],[11,35,2],[25,49,4.5],[30,52,4.93],[42,54,.38]]);
 c.translate(-3,96);c.rotate(-.053);c.scale(.93,.93);
 function stamp(d,w){
   c.globalAlpha=.94;c.lineCap='round';c.lineJoin='round';c.strokeStyle=p.dawn;c.lineWidth=w;c.beginPath();
   for(let a of d)c.lineTo(...a);c.stroke()
 }
 stamp([[-12,-12],[11,-13],[12,12],[-12,12],[-12,-12]],2.18);
 stamp([[-8,-7],[-8,0],[0,0],[0,-9]],1.9);stamp([[-4,-9],[-4,-1]],2);
 stamp([[-8,4],[-1,4],[-1,8],[-8,8]],1.97);
 stamp([[4,8],[4,-8],[8,-8],[8,3],[4,3]],2);
 c.restore()
};
