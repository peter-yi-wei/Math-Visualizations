// A short, evenly paced listening study using the same pencil as Forma.
(() => {
  'use strict';
  const { min, max, PI, sin, cos, hypot } = Math;
  const studies = new Map();
  const step = 2;
  const inks = ['#174bb8', '#b84019', '#7843ac', '#007661'];
  const lights = ['#89baff', '#ff9166', '#d4a8ff', '#58dabe'];

  function excerpt(genus) {
    if (!studies.has(genus)) {
      const piece = Recital.pieces.find(s => s.id === 'op28-7');
      const context = Brill.context(Pencils.graph(piece, genus));
      const music = Brill.realize(Brill.geometry(context, Brill.defaultMap(genus, 4)), 'full');
      // Start on “Dmaj7 · bar 4” and keep the voicing of the full score.
      const chords = music.rows.slice(12, 24).map((row, i) => ({
        ...row, notes: music.notes[12 + i], model: music.model
      }));
      studies.set(genus, chords);
    }
    return studies.get(genus);
  }

  // Follow the four preimages of a short arc on the base sphere. Sorting
  // roots by pitch would swap paths at crossings. Match by distance instead.
  function paths(from, to) {
    if (from.paths) return from.paths;
    const lines = to.points.map(p => [p]);
    for (let k = 47; k >= 0; k--) {
      const r = Pencils.plane(Pencils.arc(from.unit, to.unit, k / 48));
      const pool = k ? Brill.atTarget(from.model, r) : from.points.slice();
      for (const line of lines) {
        const d = pool.map(p => Pencils.len(p.vec, line.at(-1).vec));
        line.push(pool.splice(d.indexOf(min(...d)), 1)[0]);
      }
    }
    from.paths = lines.map(line => line.reverse());
    return from.paths;
  }

  function disc(c, x, y, r, fill, stroke, width) {
    c.beginPath();
    c.arc(x, y, r, 0, 2 * PI);
    if (fill) {
      c.fillStyle = fill;
      c.fill();
    }
    if (stroke) {
      c.lineWidth = width;
      c.strokeStyle = stroke;
      c.stroke();
    }
  }

  // Only the traveling highlights interpolate. Labels and keys stay on
  // the sounding chord until all four highlights reach the next fiber.
  function flow(c, from, to, t, screen, colors, size, paper) {
    const progress = 1 - (1 - t) ** 2;
    paths(from, to).forEach((line, i) => {
      const head = progress * (line.length - 1), n = Math.floor(head);
      const a = screen(line[n]), b = screen(line[min(n + 1, line.length - 1)]);
      const tip = a.map((x, j) => x + (b[j] - x) * (head - n));
      c.beginPath();
      for (let j = max(0, n - 12); j <= n; j++) c.lineTo(...screen(line[j]));
      c.lineTo(...tip);
      c.lineCap = 'round';
      c.globalAlpha = min(1, t * 6);
      c.strokeStyle = paper;
      c.lineWidth = .29 * size;
      c.stroke();
      c.strokeStyle = colors[i];
      c.lineWidth = .14 * size;
      c.stroke();
      disc(c, ...tip, size * .32, colors[i], paper, 1.5);
      c.globalAlpha = 1;
    });
  }

  // A piano spanning G2 through E5 covers the excerpt on all three surfaces.
  function keyboard(c, w, h, notes, colors, dark, solo) {
    const black = p => [1, 3, 6, 8, 10].includes(p % 12);
    const whiteWidth = min(w * .82 / 20, h * .078);
    const left = w / 2 - 10 * whiteWidth, top = .785 * h, height = .15 * h;
    const keys = [];
    for (const sharp of [false, true]) {
      let x = left;
      for (let p = 43; p <= 76; p++) {
        if (black(p) === sharp) {
          const i = notes.indexOf(p), width = whiteWidth * (sharp ? .64 : 1);
          const y = top, bottom = y + height * (sharp ? .61 : 1);
          const l = x - (sharp ? width / 2 : 0);
          c.beginPath();
          c.roundRect(l, y, width, bottom - y, [1, 1, 2, 2]);
          c.fillStyle = i >= 0 && (solo == null || solo === i) ? colors[i] : sharp ? '#242b40' : dark ? '#bac3d7' : '#fff';
          c.fill();
          c.strokeStyle = sharp ? (dark ? '#151c30' : '#ffffff') : dark ? '#4b556c' : '#939dbb';
          c.lineWidth = sharp ? .9 : .7;
          c.stroke();
          keys.push({ x: l, y, width, bottom, i });
          if (i >= 0) {
            const dot = solo != null && solo !== i ? colors[i] : dark ? '#182138' : '#fff';
            disc(c, l + width / 2, bottom - height * .18, width * (sharp ? .19 : .14), dot);
          }
        }
        if (!black(p)) x += whiteWidth;
      }
    }
    return keys.reverse();
  }

  function draw(c, w, h, time, genus, screen, paper, dark, solo) {
    const chords = excerpt(genus), index = Math.floor(time / step) % chords.length;
    const chord = chords[index], age = time % step;
    const { notes } = chord;
    const colors = dark ? lights : inks;
    const size = max(12, min(21, w * .037, h * .06));
    const radius = size * .42;
    c.save();
    const keys = keyboard(c, w, h, notes, colors, dark, solo);
    if (solo == null && age > step - .8) {
      flow(c, chord, chords[(index + 1) % chords.length], (age - step + .8) / .8, screen, colors, size, paper);
    }
    const points = chord.points.map(screen);
    const labels = [];
    c.font = '600 ' + size + 'px "DM Sans", sans-serif';
    c.textAlign = 'center';
    c.textBaseline = 'middle';
    c.lineJoin = 'round';
    points.forEach(([x, y], i) => {
      const ink = colors[i], name = Pencils.pitchName(notes[i]);
      const pulse = solo == null ? max(0, 1 - age / .72) : Number(solo === i);
      c.globalAlpha = .6 * pulse;
      disc(c, x, y, radius * (3 - pulse * 1.65), null, ink, 1.4);
      c.globalAlpha = 1;
      if (solo == null || solo === i) disc(c, x, y, radius * (1 + pulse * .18), ink, paper, size * .15);
      else disc(c, x, y, radius * .85, paper, ink, size * .12);

      // Prefer open space outside the wireframe, keeping labels readable
      // even when the visitor turns the surface edge-on.
      const half = c.measureText(name).width / 2;
      let best = Infinity, label;
      for (const ring of [1, 1.65, 2.3]) for (let j = 0; j < 12; j++) {
        const a = j * PI / 6;
        const u = x + cos(a) * (half + size * .76) * ring;
        const v = y + sin(a) * size * 1.19 * ring;
        const outside = u < half + 4 || u > w - half - 4 || v < .7 * size || v > .78 * h - .8 * size;
        const hit = points.some(([px, py]) => hypot(max(0, Math.abs(u - px) - half), max(0, Math.abs(v - py) - size * .42)) < radius + 1);
        const overlap = labels.some(p => Math.abs(p.u - u) < p.half + half + 5 && Math.abs(p.v - v) < 1.25 * size);
        const cost = 1000 * outside + 100 * overlap + 10 * hit + ring
          - Math.abs(u / w - .5) - Math.abs(v / h - .4);
        if (cost < best) {
          best = cost;
          label = { u, v, half, ink, name };
        }
      }
      labels.push(label);
    });
    for (const { u, v, ink, name } of labels) {
      c.lineWidth = size * .36;
      c.strokeStyle = paper;
      c.strokeText(name, u, v);
      c.fillStyle = ink;
      c.fillText(name, u, v);
    }
    c.restore();
    return {
      chord,
      hit(x, y) {
        const key = keys.find(k => x >= k.x && x <= k.x + k.width && y >= k.y && y <= k.bottom);
        if (key) return key.i;
        const distances = points.map(([u, v]) => hypot(u - x, v - y));
        const nearest = min(...distances);
        if (nearest < radius + 1) return distances.indexOf(nearest);
        const label = labels.findIndex(p => Math.abs(x - p.u) < p.half + 4 && Math.abs(y - p.v) < size * .8);
        if (label >= 0) return label;
        return nearest < max(14, radius * 2) ? distances.indexOf(nearest) : -1;
      }
    };
  }
  window.FormaPreview = { draw, step };
})();
