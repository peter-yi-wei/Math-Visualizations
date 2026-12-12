// Interpolate edge crossings and draw the implicit zero set. Topology and
// fiber counts are computed independently of this sampling grid.
function contour(g,w,h,s,x0,y0,fn,step,color,width){
  const nx=Math.ceil(w/step),ny=Math.ceil(h/step);
  let last=new Float64Array(nx+1),row=new Float64Array(nx+1);
  g.beginPath();
  for(let j=0;j<=ny;j++){
    let y=j*step;
    for(let i=0;i<=nx;i++){
      let x=i*step,d=row[i]=fn((x-x0)/s,(y0-y)/s);
      if(!i||!j)continue;
      let a=last[i-1],b=last[i],c=row[i-1];
      let code=(a<0?1:0)|(b<0?2:0)|(c<0?4:0)|(d<0?8:0);
      if(!code||code===15)continue;
      let pts=[];
      if((a<0)!=(b<0))pts.push([x-step*b/(b-a),y-step]);
      if((b<0)!=(d<0))pts.push([x,y-step*d/(d-b)]);
      if((d<0)!=(c<0))pts.push([x-step*d/(d-c),y]);
      if((a<0)!=(c<0))pts.push([x-step,y-step*c/(c-a)]);
      if(pts.length===4&&a*d<b*c)pts.unshift(pts.pop());
      for(let k=0;k<pts.length;k+=2){g.moveTo(...pts[k]);g.lineTo(...pts[k+1])}
    }
    let swap=last;last=row;row=swap
  }
  g.strokeStyle=color;g.lineWidth=width;g.lineCap='round';g.stroke()
}
