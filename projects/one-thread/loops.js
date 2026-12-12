// Join endpoints of quarter-circles and walk each closed component.
function threadPrint(seed = 731) {
 const W=12,H=6,N=W*H;
 function random(){seed=(Math.imul(1664525,seed)+1013904223)>>>0;return seed/4294967296}
 function build(bits){
   const nodes=new Map(), edges=[], tileLoops=Array.from({length:N},()=>[]);
   function add(a,b,sweep,tile=-1){
     const edge={a,b,sweep,tile};edges.push(edge);
     for(const p of [a,b]) {const id=p.join(',');if(!nodes.has(id))nodes.set(id,[]);nodes.get(id).push(edge)}
   }
   for(let i=0;i<N;i++){
     const x=i%W,y=Math.floor(i/W),T=[x+.5,y],R=[x+1,y+.5],B=[x+.5,y+1],L=[x,y+.5];
     if(bits[i]){add(T,L,1,i);add(B,R,1,i)}else{add(T,R,0,i);add(B,L,0,i)}
   }
   for(let x=.5;x<W;x+=2){add([x,0],[x+1,0],1);add([x,H],[x+1,H],0)}
   for(let y=.5;y<H;y+=2){add([0,y],[0,y+1],0);add([W,y],[W,y+1],1)}
   const loops=[];
   for(let first of edges){
     if(first.used)continue;
     let edge=first, p=first.a, path='M'+p.join(' '), length=0;
     while(edge){
       edge.used=true;
       if(edge.tile>=0)tileLoops[edge.tile].push(loops.length);
       const forward=edge.a[0]===p[0] && edge.a[1]===p[1];
       p=forward?edge.b:edge.a;
       path+=' A.5 .5 0 0 '+(forward?edge.sweep:1-edge.sweep)+' '+p.join(' ');
       length+=edge.tile<0?2:1;
       edge=nodes.get(p.join(',')).find(a=>!a.used);
     }
     loops.push({path:path+'Z',length});
   }
   const choices=tileLoops.map(([a,b],i)=>a!==b?i:-1).filter(i=>i>=0);
   return {loops:loops.sort((a,b)=>b.length-a.length),choices}
 }
 function fresh(){
   let bits;
   for(let attempt=0;attempt<140;attempt++){
     bits=Array.from({length:N},()=>random()<.5?1:0);
     if(attempt<70)for(let i=0;i<N;i++)if(i%W>=W/2)bits[i]=1-bits[i+W-1-2*(i%W)];
     let L=build(bits).loops;
     if(L.length>=6&&L.length<=9&&L[0].length>=52&&L[0].length<=100)break
   }
   return bits;
 }
 return {W,H,N,random,build,fresh};
}
