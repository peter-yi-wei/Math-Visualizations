(() => {
  'use strict';

  const studies = {
    forma: {
      name: 'Forma', topics: ['Music', 'Geometry'], surface: true,
      colors: ['#eaedf9', '#2c4bbc', '#202a45', '#b2c1ff'],
      parameter: 'Genus', min: 0, max: 2, value: 2,
      summary: 'Draw a path on a sphere to compose music, or follow a piano score on a surface.',
      text: 'Genus counts the handles on a surface. Change it here, then open Pencil studio to see how a path on the sphere moves two points on the surface. Choose Scores to follow six works by Bach, Mozart, and Chopin.',
      formula: 'Euler characteristic χ = 2 − 2g'
    },
    'mirror-ink': {
      name: 'Mirror Ink', topics: ['Geometry', 'Art'], rotate: true,
      colors: ['#f9ede2', '#b64315', '#382922', '#ffa67b'],
      parameter: 'Reflection', min: 1, max: 3, value: 1,
      summary: 'Trace the caustics of rays reflecting inside a circular mirror.',
      text: 'A point on the rim sends rays across a circle. The envelope of the first reflected rays is a cardioid. Change the reflection number to see the next two envelopes.',
      formula: 'Reflection k joins angles kt and (k + 1)t.'
    },
    'mathematical-shanshui': {
      name: 'Mathematical Shanshui', topics: ['Art', 'Geometry'],
      colors: ['#e4f1ed', '#077465', '#183431', '#7ee1c4'],
      parameter: 'Slice angle (°)', min: 0, max: 360, value: 25,
      summary: 'Turn five slices of a complex curve into mountain ridges.',
      text: 'Rotate parallel lines in the complex x-plane. The mountains follow how quickly y moves on the Riemann sphere. The red line traces the middle slice of this genus-two curve.',
      formula: 'y² = x⁵ − x + 1'
    },
    'real-brill-noether': {
      name: 'Real Brill–Noether Explorer', topics: ['Geometry'],
      colors: ['#efebfa', '#6b42b2', '#302740', '#c9aaff'],
      parameter: 'Base node', min: 1, max: 4, value: 1,
      summary: 'Follow four points cut out by a moving line or conic on a genus-six curve.',
      text: 'A line through a node of a plane sextic uses two of its six intersections there. The four remaining points move as the line turns. Only real points are marked in orange.',
      formula: 'Genus of the normalization g = 10 − 4 = 6'
    },
    'elliptic-beats': {
      name: 'Elliptic Beats', topics: ['Music', 'Geometry'],
      colors: ['#f8e8eb', '#aa335c', '#402533', '#ff99b9'],
      parameter: 'Multiples', min: 1, max: 16, value: 7,
      summary: 'Hear multiples of a rational point as pitches around a period circle.',
      text: 'Start with P = (1, 1) and add P repeatedly on the elliptic curve. A turn θ around the period circle sets the pitch of each note. One complete turn spans an octave.',
      formula: 'y² = x³ − x + 1, f = 220 × 2ᶿ Hz'
    },
    'one-thread': {
      name: 'One Thread', topics: ['Art', 'Geometry'],
      colors: ['#f6efda', '#77541c', '#373021', '#efca74'],
      parameter: 'Print seed', min: 725, max: 750, value: 731,
      summary: 'Join and split closed loops by turning pairs of quarter-circles.',
      text: 'Every endpoint meets exactly one other endpoint, so the arcs form closed loops. Choose a starting print, then open One Thread to turn individual tiles and try to join every loop.',
      formula: '12 × 6 tiles, 144 quarter-circles'
    },
    'bach-on-a-torus': {
      name: 'Bach on a Torus', topics: ['Music', 'Geometry'], surface: true,
      colors: ['#e4f1ed', '#077465', '#183431', '#7ee1c4'],
      parameter: 'Bar', min: 1, max: 8, value: 1,
      summary: 'Wrap the notes of Bach’s C major prelude around two circular coordinates.',
      text: 'The first eight bars of BWV 846 each repeat an eight-note figure. Position in that figure wraps around one circle and pitch class around the other. Compare bars 1 and 4, then listen to all 35 bars in the full study.',
      formula: '(time step / 8, pitch / 12) modulo 1'
    },
    'twin-rhythms': {
      name: 'Twin Rhythms', topics: ['Music'],
      colors: ['#eaedf9', '#2c4bbc', '#202a45', '#b2c1ff'],
      parameter: 'Distance', min: 1, max: 6, value: 4,
      summary: 'Compare two different rhythms with identical sets of pairwise distances.',
      text: 'Each rhythm has four notes on a twelve-step clock. Pick a circular distance. Exactly one pair in each rhythm spans that distance, even though the rhythms sound different.',
      formula: 'A = {0, 1, 4, 6}, B = {0, 1, 3, 7}'
    }
  };

  const $ = selector => document.querySelector(selector);
  const root = document.documentElement;
  const motion = matchMedia('(prefers-reduced-motion: reduce)');
  const dialog = $('dialog');
  const slider = $('#parameter');
  const featured = ['forma', 'bach-on-a-torus', 'mirror-ink'];
  let selected = 0;

  function icon(button, name, label) {
    button.querySelector('use').setAttribute('href', '#' + name);
    button.setAttribute('aria-label', label);
    button.title = label;
  }

  function palette(element, key) {
    const [paper, , shade] = studies[key].colors;
    element.style.setProperty('--tint', paper);
    element.style.setProperty('--shade', shade);
  }

  const views = [];
  const visibility = new IntersectionObserver(entries => {
    for (const entry of entries) {
      const view = views.find(v => v.canvas === entry.target);
      view.visible = entry.isIntersecting;
      view.previous = null;
      if (view.toggle) view.render();
    }
    schedule();
  });

  // Redraw only moving, visible figures. A dialog suspends the page behind it.
  let frame;
  function schedule() {
    if (!frame) frame = requestAnimationFrame(animate);
  }

  function animate(now) {
    frame = null;
    for (const view of views) {
      if (!view.visible || !view.playing || view.drag || dialog.open !== (view === detail)) {
        view.previous = null;
        continue;
      }
      if (view.previous === null || now - view.previous > 1000 / 35) {
        if (view.previous !== null) view.time += Math.min(0.08, (now - view.previous) / 1000);
        view.previous = now;
        view.render();
      }
      schedule();
    }
  }

  class Figure {
    constructor(canvas, key, toggle = null) {
      this.canvas = canvas;
      this.ctx = canvas.getContext('2d');
      this.toggle = toggle;
      this.visible = false;
      this.setStudy(key);
      if (toggle) {
        toggle.addEventListener('click', () => this.play(!this.playing));
        this.enableRotation();
      }
      views.push(this);
      visibility.observe(canvas);
      new ResizeObserver(() => this.render()).observe(canvas);
    }

    setStudy(key) {
      this.key = key;
      this.value = studies[key].value;
      this.time = this.yaw = this.pitch = 0;
      this.drag = null;
      this.previous = null;
      if (this.toggle) {
        const { name, surface, rotate } = studies[key];
        this.canvas.setAttribute('aria-label', name + ((surface || rotate) && this.canvas.id === 'large' ? '. Drag or use arrow keys to rotate.' : ''));
        if (surface || rotate) this.canvas.tabIndex = 0;
        else this.canvas.removeAttribute('tabindex');
        this.play(this.playing ?? !motion.matches);
      }
      if (this.visible) this.render();
    }

    play(playing) {
      this.playing = playing;
      this.previous = null;
      if (this.toggle) icon(this.toggle, playing ? 'pause' : 'play', playing ? 'Pause animation' : 'Play animation');
      schedule();
    }

    render() {
      if (!this.visible && this.toggle) return;
      const { canvas, ctx, key, time, value } = this;
      const w = canvas.clientWidth, h = canvas.clientHeight;
      if (!w || !h) return;
      const dpr = Math.min(3, Math.max(2, window.devicePixelRatio));
      const width = Math.round(w * dpr), height = Math.round(h * dpr);
      if (canvas.width !== width || canvas.height !== height) {
        canvas.width = width;
        canvas.height = height;
      }
      ctx.setTransform(width / w, 0, 0, height / h, 0, 0);
      ctx.clearRect(0, 0, w, h);
      const { colors, surface } = studies[key];
      const isHero = canvas.id === 'hero';
      const theme = root.dataset.theme === 'dark' ? 2 : 0;
      const paper = isHero ? (theme ? '#131721' : '#fbfaf7') : colors[theme];
      const color = isHero ? (theme ? '#9cafff' : '#234ad0') : colors[theme + 1];
      if (surface) {
        const padX = isHero ? 0.025 : 0.074;
        const padY = isHero ? 0.015 : 0.105;
        ctx.translate(w * padX, h * padY);
        drawSurface(ctx, key, w * (1 - 2 * padX), h * (1 - 2 * padY), time, value, color, paper, this.yaw, this.pitch);
      } else {
        drawCurve(ctx, key, w, h, time, value, color, paper, this.yaw + this.pitch);
      }
    }

    enableRotation() {
      const canvas = this.canvas;
      canvas.addEventListener('pointerdown', e => {
        if (!canvas.hasAttribute('tabindex') || !e.isPrimary || e.button !== 0) return;
        canvas.setPointerCapture(e.pointerId);
        this.drag = { x: e.clientX, y: e.clientY, yaw: this.yaw, pitch: this.pitch };
      });
      canvas.addEventListener('pointermove', e => {
        if (!this.drag || !canvas.hasPointerCapture(e.pointerId)) return;
        this.yaw = this.drag.yaw + (e.clientX - this.drag.x) / 105;
        this.pitch = this.drag.pitch + (e.clientY - this.drag.y) / 105;
        this.render();
      });
      canvas.addEventListener('lostpointercapture', () => {
        this.drag = null;
        schedule();
      });
      canvas.addEventListener('keydown', e => {
        if (e.key === 'ArrowUp') this.pitch -= 0.12;
        else if (e.key === 'ArrowDown') this.pitch += 0.12;
        else if (e.key === 'ArrowLeft') this.yaw -= 0.12;
        else if (e.key === 'ArrowRight') this.yaw += 0.12;
        else if (e.key === ' ') this.play(!this.playing);
        else return;
        e.preventDefault();
        this.render();
      });
    }
  }

  const hero = new Figure($('#hero'), featured[0], $('#hero-toggle'));
  const detail = new Figure($('#large'), featured[0], $('#study-toggle'));

  function changeFigure(offset) {
    selected = (selected + offset + featured.length) % featured.length;
    hero.setStudy(featured[selected]);
    $('.fig-number').textContent = 'Fig. 0' + (selected + 1);
    $('.fig-name').textContent = studies[hero.key].name;
  }
  $('#next').onclick = () => changeFigure(1);
  $('#prev').onclick = () => changeFigure(-1);
  $('#figure-link').onclick = () => openStudy(hero.key);

  function updateParameter() {
    detail.value = slider.valueAsNumber;
    $('#value').value = slider.value;
    detail.render();
  }
  slider.oninput = updateParameter;

  function openStudy(key) {
    const { name, text, formula, min, max, value, parameter } = studies[key];
    $('#study-title').textContent = name;
    $('#explanation').textContent = text;
    const parts = formula.split(' ').map(term => {
      const span = document.createElement('span');
      span.textContent = term;
      return span;
    });
    $('#formula').replaceChildren(...parts);
    $('label[for=parameter]').textContent = parameter;
    Object.assign(slider, { min, max, value });
    $('#open-project').href = projectURL(key);
    $('#open-project').setAttribute('aria-label', 'Open ' + name);
    palette(dialog, key);
    detail.setStudy(key);
    detail.play(!motion.matches);
    updateParameter();
    dialog.showModal();
    dialog.scrollTop = 0;
  }

  $('#restore').onclick = () => {
    detail.setStudy(detail.key);
    slider.value = detail.value;
    updateParameter();
  };
  $('#dismiss').onclick = () => dialog.close();
  dialog.addEventListener('click', e => {
    if (e.target === dialog) dialog.close();
  });
  dialog.addEventListener('close', schedule);

  function projectURL(key) {
    return './projects/' + key + '/';
  }

  for (const [key, { name, topics, summary }] of Object.entries(studies)) {
    const card = $('#card').content.firstElementChild.cloneNode(true);
    card.querySelector('.study-name').textContent = name;
    card.querySelector('.category').textContent = summary;
    card.querySelector('.card-label').href = projectURL(key);
    card.querySelector('.art').setAttribute('aria-label', 'Preview ' + name);
    card.dataset.topics = topics.join(' ');
    palette(card, key);
    $('#gallery').append(card);
    const preview = new Figure(card.querySelector('canvas'), key);
    card.addEventListener('pointerenter', e => {
      if (!motion.matches && e.pointerType === 'mouse') preview.play(true);
    });
    card.addEventListener('pointerleave', () => preview.play(false));
    card.querySelector('.art').addEventListener('click', () => {
      preview.play(false);
      openStudy(key);
    });
  }

  const filters = document.querySelectorAll('.filters button');
  for (const filter of filters) {
    filter.addEventListener('click', () => {
      filters.forEach(button => button.setAttribute('aria-pressed', button === filter));
      for (const card of $('#gallery').children) {
        const topic = filter.textContent;
        card.hidden = topic !== 'All' && !card.dataset.topics.split(' ').includes(topic);
      }
    });
  }

  function updateTheme() {
    const dark = root.dataset.theme === 'dark';
    icon($('#theme'), dark ? 'sun' : 'moon', dark ? 'Switch to light mode' : 'Switch to dark mode');
  }

  $('#theme').onclick = () => {
    root.dataset.theme = root.dataset.theme === 'dark' ? 'light' : 'dark';
    try { localStorage.setItem('motion-theme', root.dataset.theme); } catch {}
    updateTheme();
    views.forEach(v => v.render());
  };
  motion.addEventListener('change', () => {
    views.forEach(v => v.play(v.toggle && !motion.matches));
  });
  updateTheme();
})();
