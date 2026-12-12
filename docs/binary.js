(() => {
  const canvas = document.querySelector('.emblem');
  const context = canvas.getContext('2d');
  const intro = canvas.closest('.intro');
  const reducedMotion = matchMedia('(prefers-reduced-motion: reduce)');
  const palettes = {
    studio: ['062660', '062763', '05336f', '023978', '063387', '0042aa', '004abe', '0052be',
      '0056ae', '0061c1', '0076cc', '008adb', '009be4', '08b1ec', '4dcdf8', 'f5ffff'],
    pcl: ['a12317', 'ab2716', 'c03119', 'ce3615', 'de3812', 'ed4a0d', 'ed580a', 'e65d06',
      'f36700', 'fc7100', 'ff8100', 'ff9100', 'ff9c00', 'ffb221', 'ffbe35', 'fffdf7',
      '7a7983', '868691', '918e92', '9c9da3', 'a6a8b1', 'b5b7c4', 'c1c6d1'],
    better: ['aa640d', 'b87513', 'c37b14', 'cb8517', 'd5891a', 'dd8a25', 'e08c37', 'e38843',
      'e37f54', 'e6755e', 'e7736e', 'e86f80', 'e8698d', 'dc5983', 'ca5280', 'fffaf7',
      '684e96', '8b60af', '956ac6', 'a083da', 'ad91e8', 'd5c1f3'],
  };
  const hold = 3900;
  const transition = 1700;
  const period = hold + transition;
  const width = 620;
  const height = 600;

  function smooth(t) {
    const v = Math.min(1, Math.max(0, t));
    return v * v * (3 - 2 * v);
  }

  // 预绘制字形，动画帧只需投影和移动已有的数字。
  const glyphs = new Map();
  function glyph(color) {
    if (glyphs.has(color)) return glyphs.get(color);
    const strip = document.createElement('canvas');
    strip.width = 80;
    strip.height = 48;
    const pen = strip.getContext('2d');
    pen.font = 'bold 42px Menlo, Consolas, monospace';
    pen.textAlign = 'center';
    pen.textBaseline = 'middle';
    pen.fillStyle = '#' + color;
    pen.fillText('0', 20, 25);
    pen.fillText('1', 60, 25);
    glyphs.set(color, strip);
    return strip;
  }

  // 亮部向前凸起，暗部向内收。按方位排列，换图时相邻区域的数字成束流动。
  const shapes = binaryMarks.map(({ name, rows }) => {
    const dots = [];
    rows.forEach((row, j) => {
      for (let i = 0; i < row.length; i++) {
        if (row[i] === ' ') continue;
        const tone = row.charCodeAt(i) - 97;
        const x = (i - (row.length - 1) / 2) * 6.94;
        const y = (j - (rows.length - 1) / 2) * 9.5;
        const dome = Math.max(0, 1 - (x * x + y * y) / 85000);
        const relief = name === 'studio' ? (tone - 10) * 3.2 : tone === 15 ? 18 : 0;
        dots.push({ x, y, z: dome * 74 + relief, ink: glyph(palettes[name][tone]),
          order: Math.atan2(y, x) + Math.random() * .38 });
      }
    });
    return dots.sort((a, b) => a.order - b.order);
  });

  // 各轮廓的数字数量不同，将多余位置均匀留空，在重组时淡入或淡出。
  const count = Math.max(...shapes.map(shape => shape.length));
  const particles = Array.from({ length: count }, (_, i) => ({
    positions: shapes.map(shape => {
      const index = Math.floor(i * shape.length / count);
      return index === Math.floor((i - 1) * shape.length / count) ? null : shape[index];
    }),
    digit: Math.random() < .5 ? 0 : 1,
    delay: Math.random(),
    arc: Math.random() * 2 - 1,
    phase: Math.random() * 2 * Math.PI,
  }));

  const pointer = { x: 0, y: 0, active: false, strength: 0 };
  canvas.addEventListener('pointermove', event => {
    const box = canvas.getBoundingClientRect();
    pointer.x = (event.clientX - box.left) * width / box.width;
    pointer.y = (event.clientY - box.top) * height / box.height;
    pointer.active = true;
    start();
  });
  function releasePointer() {
    pointer.active = false;
    start();
  }
  canvas.addEventListener('pointerleave', releasePointer);
  canvas.addEventListener('pointercancel', releasePointer);

  function draw(time) {
    const index = Math.floor(time / period) % shapes.length;
    const next = (index + 1) % shapes.length;
    const progress = Math.max(0, (time % period - hold) / transition);
    const mark = binaryMarks[progress > .35 ? next : index].name;
    if (intro.dataset.mark !== mark) intro.dataset.mark = mark;
    const yaw = .16 * Math.sin(time / 1650 + .6);
    const pitch = .1 * Math.cos(time / 1250);
    context.clearRect(0, 0, width, height);
    if (pointer.strength > .01) {
      const light = context.createRadialGradient(pointer.x, pointer.y, 0, pointer.x, pointer.y, 115);
      light.addColorStop(0, '#ffffffef');
      light.addColorStop(.45, '#ffffff85');
      light.addColorStop(1, '#ffffff00');
      context.globalAlpha = pointer.strength;
      context.fillStyle = light;
      context.fillRect(0, 0, width, height);
    }
    for (const particle of particles) {
      const from = particle.positions[index];
      const to = particle.positions[next];
      if (!from && (!progress || !to)) continue;
      const a = from || to;
      const b = to || from;
      const t = smooth((progress - particle.delay * .29) / .71);
      const flight = 4 * t * (1 - t);
      const depth = a.z + (b.z - a.z) * t + particle.arc * flight * 110;
      const scale = 1 + depth / 870;
      const dx = a.x + (b.x - a.x) * t + flight * 96 * Math.cos(particle.phase);
      const dy = a.y + (b.y - a.y) * t + flight * 85 * Math.sin(particle.phase);
      const x = width / 2 + dx * scale + yaw * (depth - 30);
      let y = height / 2 + dy * scale + pitch * (depth - 30);
      let lift = 0;
      if (pointer.strength > .01) {
        const distance = (x - pointer.x) ** 2 + (y - pointer.y) ** 2;
        lift = pointer.strength * Math.exp(-distance / 2600);
        if (!reducedMotion.matches) y -= lift * 10;
      }
      const size = scale * (1 + lift * .42);
      const digit = flight > 0 ? (particle.digit + Math.floor(t * 6)) % 2 : particle.digit;
      const sprite = t > .5 ? b.ink : a.ink;
      context.globalAlpha = (from ? (to ? 1 : 1 - t) : t) * (1 - flight * .32);
      if (lift > .04) {
        context.shadowColor = '#ffffff';
        context.shadowBlur = 11 * lift;
      }
      context.drawImage(sprite, digit * 40, 0, 40, 48, x - 5 * size, y - 6 * size, 10 * size, 12 * size);
      if (lift > .04) context.shadowBlur = 0;
    }
    context.globalAlpha = 1;
  }

  let frame = 0;
  let elapsed = 0;
  let previous = 0;
  let visible = false;
  function animate(now) {
    frame = 0;
    if (!visible || document.hidden) {
      previous = 0;
      return;
    }
    const delta = previous ? Math.min(80, now - previous) : 16;
    previous = now;
    if (!reducedMotion.matches) elapsed += delta;
    const target = Number(pointer.active);
    pointer.strength += (target - pointer.strength) * (1 - Math.exp(-delta / 85));
    draw(reducedMotion.matches ? 0 : elapsed);
    if (!reducedMotion.matches || Math.abs(pointer.strength - target) > .01) start();
  }
  function start() {
    if (!frame) frame = requestAnimationFrame(animate);
  }
  new ResizeObserver(() => {
    const resolution = Math.min(window.devicePixelRatio, 2);
    canvas.width = Math.round(canvas.clientWidth * resolution);
    canvas.height = Math.round(canvas.width * height / width);
    context.setTransform(canvas.width / width, 0, 0, canvas.height / height, 0, 0);
    start();
  }).observe(canvas);
  new IntersectionObserver(([entry]) => {
    visible = entry.isIntersecting;
    start();
  }).observe(canvas);
  document.addEventListener('visibilitychange', start);
  reducedMotion.addEventListener('change', start);
})();
