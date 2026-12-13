// Line studies of the three Forma surfaces and Bach's pitch/time torus.
// The featured figure stays a pure wireframe. The Forma previews add a score.
(() => {
  'use strict';
  const { sin, cos, sqrt, hypot, PI } = Math;
  const tau = 2 * PI;
  const cache = new Map();

  function torus(u, v, radius) {
    const r = radius + 0.86 * cos(v);
    return [r * cos(u), r * sin(u), 0.86 * sin(v)];
  }

  function point(genus, t, v, sheet, bach) {
    if (genus === 0) {
      const u = PI * (t - 0.5);
      return [cos(u) * cos(v), cos(u) * sin(v), sin(u)];
    }
    if (genus === 1) return torus(tau * t, v, bach ? 2.45 : 2.38);

    // Forma's two sheets: w² = 1 + (1 + .44 cos v) exp(iu).
    // Cluster samples around the cut where the sheets meet.
    const u = PI * sin(PI * (t - 0.5));
    const rho = 1 + 0.44 * cos(v);
    const re = 1 + rho * cos(u), im = rho * sin(u);
    const mod = hypot(re, im);
    return [
      sheet * sqrt((mod + re) / 2),
      sheet * Math.sign(im) * 1.27 * sqrt((mod - re) / 2),
      0.30 * sin(v)
    ];
  }

  function meshFor(genus, bach) {
    const key = bach ? 'bach' : genus;
    if (cache.has(key)) return cache.get(key);
    const rows = genus === 0 ? 72 : 144, cols = bach ? 48 : 96;
    const stride = cols + 1, size = (rows + 1) * stride;
    const count = size * (genus === 2 ? 2 : 1);
    const points = new Float32Array(count * 3);
    const blocks = [];

    for (let base = 0; base < count; base += size) {
      for (let i = 0; i <= rows; i++) {
        for (let j = 0; j <= cols; j++) {
          const start = base + i * stride + j;
          points.set(point(genus, i / rows, tau * j / cols, base ? -1 : 1, bach), start * 3);
          if (i < rows && j < cols && i % 6 === 0 && j % 8 === 0) blocks.push({ start, z: 0 });
        }
      }
    }
    const mesh = { points, stride, blocks, projected: new Float32Array(points.length) };
    cache.set(key, mesh);
    return mesh;
  }

  // The first eight bars of BWV 846, in the same format as the full study.
  const patterns = [
    [60,64,67,72,76], [60,62,69,74,77], [59,62,67,74,77], [60,64,67,72,76],
    [60,64,69,76,81], [60,62,66,69,74], [59,62,67,74,79], [59,60,64,67,72]
  ];

  function bachPath(ctx, project, bar, scale, time, color, paper) {
    const [a,b,c,d,e] = patterns[bar - 1];
    const notes = [a,b,c,d,e,c,d,e,a];
    function at(beat) {
      const i = Math.min(7, Math.floor(beat));
      const delta = (notes[i + 1] - notes[i] + 126) % 12 - 6;
      const pitch = notes[i] + (beat - i) * delta;
      return project(...torus(2.42 + beat * tau / 8, -0.64 + pitch * tau / 12, 2.45));
    }
    ctx.beginPath();
    for (let i = 0; i <= 240; i++) ctx.lineTo(...at(i / 30));
    for (const [ink, weight] of [[paper, 5], [color, 2]]) {
      ctx.lineWidth = weight / scale;
      ctx.strokeStyle = ink;
      ctx.stroke();
    }
    for (let i = 0; i <= 8; i++) {
      const [x, y] = at(i === 8 ? time * 2 % 8 : i);
      ctx.beginPath();
      ctx.arc(x, y, (i === 8 ? 6 : 4) / scale, 0, tau);
      ctx.fillStyle = i === 8 ? '#db642e' : color;
      ctx.fill();
      ctx.strokeStyle = paper;
      ctx.lineWidth = 1.3 / scale;
      ctx.stroke();
    }
  }

  window.drawSurface = (ctx, key, w, h, time, value, color, paper, yaw, pitch, dark, solo) => {
    const bach = key === 'bach-on-a-torus';
    const musical = !bach && ctx.canvas.id !== 'hero';
    const genus = bach ? 1 : value;
    const { points, projected: p, stride, blocks } = meshFor(genus, bach);
    const spin = yaw + (genus === 2 ? 0.22 * sin(time * 0.32) : time * 0.2);
    const tilt = pitch + (genus === 2 ? 0.76 : 1) + 0.13 * sin(time * 0.4);
    const roll = (genus === 2 ? (musical ? -0.35 : -0.56) : -0.24) + 0.12 * sin(time * 0.28);
    const c = cos(spin), s = sin(spin), ct = cos(tilt), st = sin(tilt), cr = cos(roll), sr = sin(roll);
    const xx = cr*c - sr*ct*s, xy = -cr*s - sr*ct*c, xz = sr*st;
    const yx = sr*c + cr*ct*s, yy = -sr*s + cr*ct*c, yz = -cr*st;
    const project = (x, y, z) => [xx*x + xy*y + xz*z, yx*x + yy*y + yz*z];
    let mx = 0, my = 0;
    for (let i = 0; i < points.length; i += 3) {
      const x = points[i], y = points[i+1], z = points[i+2];
      p[i] = xx*x + xy*y + xz*z;
      p[i+1] = yx*x + yy*y + yz*z;
      p[i+2] = (s*x + c*y)*st + ct*z;
      mx = Math.max(mx, Math.abs(p[i]));
      my = Math.max(my, Math.abs(p[i+1]));
    }
    const scale = musical ? Math.min(.39 * w / mx, .31 * h / my) : Math.min(w / (2 * mx), h / (2 * my));
    const cx = w / 2, cy = h * (musical ? .402 : .5);
    ctx.save();
    ctx.translate(cx, cy);
    ctx.scale(scale, scale);
    ctx.strokeStyle = color;
    ctx.lineJoin = 'round';
    ctx.lineWidth = Math.max(0.5, Math.min(1.05, h / (musical ? 520 : 420))) / scale;

    // Paint each sheet in small patches, ordered from back to front.
    for (const patch of blocks) patch.z = p[3 * (patch.start + 3 * stride + 4) + 2];
    blocks.sort((a, b) => a.z - b.z);
    function trace(start, step, count, move = false) {
      if (move) ctx.moveTo(p[3*start], p[3*start+1]);
      for (let i = 1; i <= count; i++) {
        const k = 3 * (start + step * i);
        ctx.lineTo(p[k], p[k+1]);
      }
    }
    ctx.fillStyle = paper;
    for (const { start, z } of blocks) {
      const end = start + stride * 6 + 8;
      ctx.globalAlpha = 0.84;
      ctx.beginPath();
      trace(start, stride, 6, true);
      trace(end - 8, 1, 8);
      trace(end, -stride, 6);
      trace(start + 8, -1, 8);
      ctx.fill();
      ctx.globalAlpha = bach ? 0.33 : 0.37 + 0.06 * z;
      ctx.beginPath();
      for (let i = 0; i <= 6; i += 2) trace(start + i * stride, 1, 8, true);
      ctx.stroke();
      ctx.globalAlpha = bach ? 0.47 : 0.83 + 0.05 * z;
      ctx.beginPath();
      for (let j = 0; j <= 8; j++) trace(start + j, stride, 6, true);
      ctx.stroke();
    }
    ctx.globalAlpha = 1;
    if (bach) bachPath(ctx, project, value, scale, time, color, paper);
    ctx.restore();
    if (musical) {
      const screen = point => {
        const [x, y] = project(...point.vec);
        return [cx + scale * x, cy + scale * y];
      };
      return FormaPreview.draw(ctx, w, h, time, genus, screen, paper, dark, solo);
    }
  };
})();
