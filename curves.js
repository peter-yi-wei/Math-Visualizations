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

  const sketches = {
    'real-brill-noether': brill, 'mathematical-shanshui': shanshui,
    'elliptic-beats': beats
  };
  window.drawCurve = (ctx,key,w,h,time,value,color,paper) => {
    ctx.save();
    ctx.translate(w/2,h/2);
    ctx.lineCap = ctx.lineJoin = 'round';
    sketches[key](ctx,w,h,time,value,color,paper);
    ctx.restore();
  };
})();
