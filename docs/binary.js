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
  const radius = 98;
  const pointer = { x: 0, y: 0, targetX: 0, targetY: 0, active: false, strength: 0 };

  // 所有色阶共用一张字形表，重组时也无需逐字切换纹理或计算阴影。
  const atlas = document.createElement('canvas');
  const colors = Object.values(palettes).flat();
  atlas.width = 80;
  atlas.height = colors.length * 48;
  const pen = atlas.getContext('2d');
  pen.font = 'bold 42px Menlo, Consolas, monospace';
  pen.textAlign = 'center';
  pen.textBaseline = 'middle';
  colors.forEach((color, i) => {
    pen.fillStyle = '#' + color;
    pen.fillText('0', 20, i * 48 + 25);
    pen.fillText('1', 60, i * 48 + 25);
  });

  const halo = document.createElement('canvas');
  halo.width = halo.height = 2 * radius;
  const light = halo.getContext('2d');
  const gradient = light.createRadialGradient(radius, radius, 0, radius, radius, radius);
  gradient.addColorStop(0, '#ffffff');
  gradient.addColorStop(.33, '#ffffffbc');
  gradient.addColorStop(.68, '#ffffff47');
  gradient.addColorStop(1, '#ffffff00');
  light.fillStyle = gradient;
  light.fillRect(0, 0, halo.width, halo.height);

  // 亮部前凸、暗部内收。按方位配对，让相邻区域的数字成束流动。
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
        const depth = dome * 74 + relief;
        const scale = 1 + depth / 870;
        dots.push({
          x: x * scale,
          y: y * scale,
          depth: Math.round((depth - 30) / 12) * 12,
          scale,
          ink: colors.indexOf(palettes[name][tone]) * 48,
          order: Math.atan2(y, x) + Math.random() * .38,
        });
      }
    });
    return dots.sort((a, b) => a.order - b.order);
  });

  // 数量不同的轮廓之间留出均匀的空位，多余的数字随重组淡入淡出。
  const count = Math.max(...shapes.map(shape => shape.length));
  const particles = Array.from({ length: count }, (_, i) => {
    const digit = Math.random() < .5 ? 0 : 1;
    const positions = shapes.map(shape => {
      const index = Math.floor(i * shape.length / count);
      if (index === Math.floor((i - 1) * shape.length / count)) return null;
      const dot = shape[index];
      dot.digit = digit;
      return dot;
    });
    return {
      positions,
      digit,
      delay: Math.random() * .12,
      arc: .28 + Math.random() * .42,
      spread: Math.random() * 2 - 1,
    };
  });

  function drawDigit(ctx, digit, ink, x, y, size) {
    ctx.drawImage(atlas, digit * 40, ink, 40, 48,
      width / 2 + x - 5 * size, height / 2 + y - 6 * size, 10 * size, 12 * size);
  }

  function drawLight() {
    if (!pointer.strength) return;
    context.globalAlpha = pointer.strength;
    context.drawImage(halo, pointer.x - radius, pointer.y - radius);
    context.globalAlpha = 1;
  }

  function drawInteractive(digit, ink, x, y, size) {
    const dx = x + width / 2 - pointer.x;
    const dy = y + height / 2 - pointer.y;
    const distance = Math.sqrt(dx * dx + dy * dy);
    const lift = reducedMotion.matches ? 0 : pointer.strength * (1 - smooth(distance / 86));
    const push = 23 * lift / Math.sqrt(distance * distance + 90);
    drawDigit(context, digit, ink, x + dx * push, y + dy * push - lift * 7, size * (1 + lift * .23));
  }

  // 按景深缓存数字。平时只移动这些透明图层，悬浮区域才逐字重绘。
  const layers = new Map();
  let cachedIndex = -1;
  function cacheLayers(index) {
    for (const layer of layers.values()) {
      layer.ctx.clearRect(0, 0, width, height);
      layer.dots.length = 0;
    }
    for (const dot of shapes[index]) {
      if (!layers.has(dot.depth)) {
        const surface = document.createElement('canvas');
        surface.width = canvas.width;
        surface.height = canvas.height;
        const ctx = surface.getContext('2d');
        ctx.scale(surface.width / width, surface.height / height);
        layers.set(dot.depth, { ctx, dots: [] });
      }
      const layer = layers.get(dot.depth);
      layer.dots.push(dot);
      drawDigit(layer.ctx, dot.digit, dot.ink, dot.x, dot.y, dot.scale);
    }
    cachedIndex = index;
  }

  function drawRest(index, yaw, pitch) {
    if (index !== cachedIndex) cacheLayers(index);
    for (const [depth, layer] of layers) {
      if (!layer.dots.length) continue;
      context.drawImage(layer.ctx.canvas, depth * yaw, depth * pitch, width, height);
    }
    if (!pointer.strength) return;

    context.save();
    context.beginPath();
    context.rect(pointer.x - radius, pointer.y - radius, 2 * radius, 2 * radius);
    context.clip();
    context.clearRect(0, 0, width, height);
    drawLight();
    for (const [depth, layer] of layers) {
      for (const dot of layer.dots) {
        const x = dot.x + depth * yaw;
        const y = dot.y + depth * pitch;
        if (Math.abs(x + width / 2 - pointer.x) > radius + 10) continue;
        if (Math.abs(y + height / 2 - pointer.y) > radius + 10) continue;
        drawInteractive(dot.digit, dot.ink, x, y, dot.scale);
      }
    }
    context.restore();
  }

  function smooth(t) {
    const v = Math.min(1, Math.max(0, t));
    return v * v * (3 - 2 * v);
  }

  function morph(index, next, progress, yaw, pitch) {
    drawLight();
    for (const particle of particles) {
      const from = particle.positions[index];
      const to = particle.positions[next];
      if (!from && !to) continue;
      const a = from || to;
      const b = to || from;
      const delay = particle.delay + .17 * (.5 + (a.x - a.y) / 1000);
      const t = Math.min(1, Math.max(0, (progress - delay) / .71));
      // 保留整段缓入缓出的速度，只在靠近终点时叠加轻微回弹。
      const eased = smooth(t);
      const rebound = .072 * smooth((t - .67) / .2) * (1 - smooth((t - .87) / .13));
      const travel = eased + rebound;
      const burst = 4 * eased * (1 - eased);
      const angle = particle.arc * burst * (index % 2 ? -1 : 1);
      const sin = Math.sin(angle);
      const cos = Math.cos(angle);
      const x = a.x + (b.x - a.x) * travel;
      const y = a.y + (b.y - a.y) * travel;
      const depth = a.depth + (b.depth - a.depth) * travel;
      const swell = 1 + rebound * .52 + burst * (particle.spread * .14 - .16);
      const px = (x * cos - y * sin) * swell + depth * yaw;
      const py = (x * sin + y * cos) * swell + depth * pitch - burst * (16 + particle.spread * 26);
      const size = a.scale + (b.scale - a.scale) * travel + burst * particle.spread * .47;
      const ink = travel > .54 ? b.ink : a.ink;
      const digit = (particle.digit + Math.floor(eased * 6)) % 2;
      const opacity = from && to ? 1 : smooth(from ? 1 - t : t);
      context.globalAlpha = opacity * (1 - burst * .32);
      if (pointer.strength) drawInteractive(digit, ink, px, py, size);
      else drawDigit(context, digit, ink, px, py, size);
    }
    context.globalAlpha = 1;
  }

  let visible = false;
  let frame = 0;
  const startedAt = performance.now();
  let previousFrame = 0;
  function animate(now) {
    frame = 0;
    const delta = Math.min(40, now - previousFrame);
    previousFrame = now;
    const follow = 1 - Math.exp(-delta / 55);
    pointer.x += (pointer.targetX - pointer.x) * follow;
    pointer.y += (pointer.targetY - pointer.y) * follow;
    const target = Number(pointer.active);
    pointer.strength += (target - pointer.strength) * (1 - Math.exp(-delta / 105));
    if (Math.abs(pointer.strength - target) < .005) pointer.strength = target;

    const time = reducedMotion.matches ? 0 : Math.max(0, now - startedAt);
    const index = Math.floor(time / period) % shapes.length;
    const next = (index + 1) % shapes.length;
    const phase = time % period;
    const progress = (phase - hold) / transition;
    const mark = binaryMarks[progress > .45 ? next : index].name;
    if (intro.dataset.mark !== mark) intro.dataset.mark = mark;
    const yaw = .16 * Math.sin(time / 1650 + .6);
    const pitch = .1 * Math.cos(time / 1250);
    context.clearRect(0, 0, width, height);
    if (progress > 0) morph(index, next, progress, yaw, pitch);
    else drawRest(index, yaw, pitch);

    const moving = Math.abs(pointer.x - pointer.targetX) + Math.abs(pointer.y - pointer.targetY) > .15;
    if (!reducedMotion.matches || moving || pointer.strength !== target) start();
  }

  function start() {
    if (!frame && visible && !document.hidden) frame = requestAnimationFrame(animate);
  }

  canvas.addEventListener('pointermove', event => {
    pointer.targetX = event.offsetX * width / canvas.clientWidth;
    pointer.targetY = event.offsetY * height / canvas.clientHeight;
    if (!pointer.active) {
      pointer.x = pointer.targetX;
      pointer.y = pointer.targetY;
    }
    pointer.active = true;
    start();
  });
  function releasePointer() {
    pointer.active = false;
    start();
  }
  canvas.addEventListener('pointerleave', releasePointer);
  canvas.addEventListener('pointercancel', releasePointer);
  new ResizeObserver(() => {
    const resolution = Math.min(window.devicePixelRatio, 2);
    const pixels = Math.round(canvas.clientWidth * resolution);
    if (!pixels || canvas.width === pixels) return;
    canvas.width = pixels;
    canvas.height = Math.round(pixels * height / width);
    context.scale(canvas.width / width, canvas.height / height);
    layers.clear();
    cachedIndex = -1;
    start();
  }).observe(canvas);
  new IntersectionObserver(([entry]) => {
    visible = entry.isIntersecting;
    if (!visible) releasePointer();
    start();
  }).observe(canvas);
  document.addEventListener('visibilitychange', start);
  reducedMotion.addEventListener('change', start);
})();
