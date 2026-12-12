// Small, silent previews. The full studies handle playback and editing.
(() => {
  'use strict';
  const tau = 2 * Math.PI;
  const { sin, cos } = Math;

  function dot(c, x, y, radius, ink, outline) {
    c.beginPath();
    c.arc(x, y, radius, 0, tau);
    c.fillStyle = ink;
    c.fill();
    if (outline) {
      c.lineWidth = 1.5;
      c.strokeStyle = outline;
      c.stroke();
    }
  }

  function chord(c, from, to, width, ink, alpha = 1) {
    c.beginPath();
    c.moveTo(...from);
    c.lineTo(...to);
    c.lineWidth = width;
    c.strokeStyle = ink;
    c.globalAlpha = alpha;
    c.stroke();
    c.globalAlpha = 1;
  }

  function mirror(c, w, h, time, k, color, paper, rotation) {
    const hero = c.canvas.id === 'hero';
    const n = hero ? 320 : 180;
    const r = Math.min(w, h) * (hero ? 0.477 : 0.418);
    c.rotate(rotation + time * 0.32);
    const at = a => [-r * sin(a), r * cos(a)];
    for (let i = 0; i < n; i++) {
      const t = tau * (i + 0.5) / n;
      chord(c, at(k * t), at((k + 1) * t), Math.max(0.55, r / 190), color, 0.6);
    }
    c.beginPath();
    c.arc(0, 0, r, 0, tau);
    c.stroke();
    dot(c, 0, r, Math.max(3, r / 45), color, paper);
  }

  // Use the explorer's exact model coefficients, contour method, and quartic solver.
  const sextics = new WeakMap();
  function brill(c, w, h, time, node, color, paper) {
    const m = models[0], [a,b,d,e] = m.box;
    const s = Math.min(w * 0.87 / (b-a), h * 0.86 / (e-d));
    const x0 = -(a+b)*s/2, y0 = (d+e)*s/2;
    let base = sextics.get(c);
    if (!base || base.w !== w || base.h !== h || base.color !== color) {
      const image = document.createElement('canvas');
      image.width = w * 2;
      image.height = h * 2;
      const ctx = image.getContext('2d');
      ctx.scale(2,2);
      contour(ctx, w, h, s, x0+w/2, y0+h/2, (x,y) => curve(m.q,x,y), 0.8, color, Math.max(1.6,h/155));
      base = { w, h, color, image };
      sextics.set(c,base);
    }
    c.drawImage(base.image, -w/2, -h/2, w, h);
    const point = (x, y) => [x0+s*x, y0-s*y];
    const [x, y] = point(...m.nodes[node-1]);
    const angle = (node === 1 || node === 4 ? 27 : 153) + time * 12;
    const dx = w * cos(angle*tau/360), dy = w * sin(angle*tau/360);
    c.setLineDash([5,4]);
    chord(c, [x-dx,y+dy], [x+dx,y-dy], 1.4, color, 0.86);
    c.setLineDash([]);
    for (const p of m.nodes) dot(c,...point(...p),3.4,paper,color);
    dot(c,x,y,4.4,color,paper);
    for (const p of solve(m,node-1,angle)) {
      if (!p.inf && p.im < 1e-7) dot(c,...point(p.x[0],p.y[0]),4.5,'#d95632',paper);
    }
  }

  // Render the same five complex slices as the painting studio. Cache the ink
  // while the guide follows the central ridge so each frame costs just a blit.
  const paintings = new WeakMap();
  let prepared;
  function shanshui(c, w, h, time, angle) {
    let painting = paintings.get(c);
    if (!painting || painting.w !== w || painting.h !== h || painting.angle !== angle) {
      if (!prepared) prepared = Curve.prepare('y^2 = x^5 - x + 1');
      const image = document.createElement('canvas');
      image.width = Math.min(1600, 2*w);
      image.height = image.width * h / w;
      const { ranges, H } = landscape.render(image, {
        geo: Curve.sample(prepared, angle, 0), height: .71, roughness: .62,
        mist: .45, trees: .66, palette: 1, seed: 187, sunX: .314, sunY: .216
      }, true);
      painting = { w, h, angle, image, height: H, ridge: ranges[2].smooth };
      paintings.set(c,painting);
    }
    c.translate(-w/2,-h/2);
    c.drawImage(painting.image,0,0,w,h);
    if (time || c.canvas.id === 'large') {
      const at = i => [w * i / 1600, h * painting.ridge[i] / painting.height];
      const position = Math.round(800 - 800 * cos(time * 0.84));
      c.beginPath();
      for (let i = 0; i <= 1600; i += 2) c.lineTo(...at(i));
      c.strokeStyle = '#b23e27';
      c.lineWidth = 1.4;
      c.stroke();
      dot(c, ...at(position), 4.5, '#b23e27', '#fff');
    }
  }

  function clock(c, x, r, color) {
    const at = f => [x + r * sin(f*tau), -r * cos(f*tau)];
    c.strokeStyle = color;
    c.lineWidth = 1;
    c.beginPath();
    c.arc(x, 0, r, 0, tau);
    c.stroke();
    for (let i = 0; i < 12; i++) dot(c, ...at(i/12), 1.9, color);
    return at;
  }

  function rhythms(c,w,h,time,distance,color,paper) {
    const r = Math.min(w * 0.188,h * 0.35);
    for (const [i,steps] of [[0,1,4,6],[0,1,3,7]].entries()) {
      const x = (i ? 1 : -1) * w * .233;
      const at = clock(c,x,r,color);
      for (const a of steps) for (const b of steps) {
        if (b <= a) continue;
        const active = Math.min(b-a,12-b+a) === distance;
        chord(c,at(a/12),at(b/12),active ? 3.5 : 1.5,active ? '#d56830' : color,active ? 1 : .7);
      }
      chord(c,[x,0],at(time/2.5),1.4,color,.65);
      for (const a of steps) dot(c,...at(a/12),Math.max(4,r*.076),color,paper);
    }
  }

  // Unsnapped period-circle coordinates for the first Elliptic Beats example.
  const multiples = EC.compute({ a: -1, b: 1, x: 1, y: 1, count: 16 }).points;
  function beats(c,w,h,time,n,color,paper) {
    const r = Math.min(w,h)*.404;
    const at = clock(c,0,r,color);
    for (let j = 0; j < 12; j++) chord(c,[0,0],at(j/12),.65,color,.32);
    const points = multiples.slice(0,n).map(p => at(p.turn));
    const current = Math.floor(time*2.2)%n;
    for (let j = 0; j < n; j++) {
      for (let i = 0; i < j; i++) chord(c,points[i],points[j],.8,color,.27);
      chord(c,points[j],points[(j+1)%n],1.65,color);
    }
    chord(c,[0,0],points[current],2,color);
    points.forEach((p,i) => dot(c,...p,i === current ? 6 : 4.5,color,paper));
  }

  const prints = new Map();
  function thread(c,w,h,time,seed,color,paper) {
    if (!prints.has(seed)) {
      const print = threadPrint(seed);
      const { loops } = print.build(print.fresh());
      prints.set(seed, loops.map(loop => new Path2D(loop.path)));
    }
    const paths = prints.get(seed);
    const s = Math.min(w/14.8,h/8.55);
    c.scale(s,s);
    c.translate(-6,-3);
    for (const [index,path] of paths.entries()) {
      const ink = index ? color : '#ca5324';
      for (const [width,stroke] of [[.44,ink],[.34,paper],[.23,ink],[.09,paper]]) {
        c.strokeStyle = stroke;
        c.lineWidth = width;
        c.stroke(path);
      }
    }
    c.setLineDash([1.8,2.6]);
    c.lineDashOffset = -time*4;
    c.lineWidth = .07;
    c.strokeStyle = color;
    c.stroke(paths[0]);
  }

  const sketches = {
    'mirror-ink': mirror, 'real-brill-noether': brill, 'mathematical-shanshui': shanshui,
    'twin-rhythms': rhythms, 'elliptic-beats': beats, 'one-thread': thread
  };
  window.drawCurve = (ctx,key,w,h,time,value,color,paper,rotation) => {
    ctx.save();
    ctx.translate(w/2,h/2);
    ctx.lineCap = ctx.lineJoin = 'round';
    sketches[key](ctx,w,h,time,value,color,paper,rotation);
    ctx.restore();
  };
})();
