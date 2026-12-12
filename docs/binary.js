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
  const transition = 1650;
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
          x: x * scale + .13 * (depth - 30),
          y: y * scale - .07 * (depth - 30),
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
      delay: Math.random() * .085,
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
    const lift = pointer.strength * Math.max(0, 1 - (dx * dx + dy * dy) / 6400) ** 3;
    const rise = reducedMotion.matches ? 0 : lift * 9;
    drawDigit(context, digit, ink, x, y - rise, size * (1 + lift * .35));
  }

  // 静止轮廓仅在换图或尺寸变化时绘制一次。移动指针时恢复上次照亮的局部，再更新新位置。
  const rest = document.createElement('canvas');
  const still = rest.getContext('2d');
  let cachedIndex = -1;
  let previousLight = null;
  function drawRest(index) {
    if (index !== cachedIndex) {
      still.clearRect(0, 0, width, height);
      for (const dot of shapes[index]) drawDigit(still, dot.digit, dot.ink, dot.x, dot.y, dot.scale);
      context.clearRect(0, 0, width, height);
      context.drawImage(rest, 0, 0, width, height);
      cachedIndex = index;
      previousLight = null;
    }
    if (previousLight) {
      context.save();
      context.resetTransform();
      context.clearRect(...previousLight);
      context.drawImage(rest, ...previousLight, ...previousLight);
      context.restore();
      previousLight = null;
    }
    if (!pointer.strength) return;

    const sx = canvas.width / width;
    const sy = canvas.height / height;
    const left = Math.max(0, Math.floor((pointer.x - radius) * sx));
    const top = Math.max(0, Math.floor((pointer.y - radius) * sy));
    const right = Math.min(canvas.width, Math.ceil((pointer.x + radius) * sx));
    const bottom = Math.min(canvas.height, Math.ceil((pointer.y + radius) * sy));
    previousLight = [left, top, right - left, bottom - top];
    context.save();
    context.resetTransform();
    context.clearRect(...previousLight);
    context.beginPath();
    context.rect(...previousLight);
    context.clip();
    context.scale(sx, sy);
    drawLight();
    for (const dot of shapes[index]) {
      if (Math.abs(dot.x + width / 2 - pointer.x) > radius + 10) continue;
      if (Math.abs(dot.y + height / 2 - pointer.y) > radius + 10) continue;
      drawInteractive(dot.digit, dot.ink, dot.x, dot.y, dot.scale);
    }
    context.restore();
  }

  function smooth(t) {
    const v = Math.min(1, Math.max(0, t));
    return v * v * (3 - 2 * v);
  }

  // 先蓄力，再加速飞向目标。欠阻尼弹簧越过终点后回摆，最后一段平滑收敛到准确位置。
  function spring(t) {
    if (t <= .12) return -.055 * smooth(t / .12);
    const u = (t - .12) / .88;
    const wave = Math.cos(8.8 * u) + .625 * Math.sin(8.8 * u);
    return 1 - 1.055 * Math.exp(-5.5 * u) * wave * (1 - smooth((u - .8) / .2));
  }

  function morph(index, next, progress) {
    cachedIndex = -1;
    context.clearRect(0, 0, width, height);
    drawLight();
    for (const particle of particles) {
      const from = particle.positions[index];
      const to = particle.positions[next];
      if (!from && !to) continue;
      const a = from || to;
      const b = to || from;
      const delay = particle.delay + .15 * (.5 + (a.x - a.y) / 940);
      const t = Math.min(1, Math.max(0, (progress - delay) / .76));
      const travel = spring(t);
      const burst = Math.sin(Math.PI * smooth(t / .54));
      const angle = particle.arc * burst * (index % 2 ? -1 : 1);
      const sin = Math.sin(angle);
      const cos = Math.cos(angle);
      const x = a.x + (b.x - a.x) * travel;
      const y = a.y + (b.y - a.y) * travel;
      const swell = 1 + (travel - 1) * .35 * smooth(t / .12) + burst * particle.spread * .2;
      const px = (x * cos - y * sin) * swell;
      const py = (x * sin + y * cos) * swell - burst * (16 + particle.spread * 26);
      const size = a.scale + (b.scale - a.scale) * travel + burst * particle.spread * .47;
      const ink = travel > .54 ? b.ink : a.ink;
      const digit = (particle.digit + Math.floor(smooth(t / .5) * 6)) % 2;
      const opacity = from && to ? 1 : smooth((from ? .56 - t : t) / .45);
      context.globalAlpha = opacity * (1 - burst * .32);
      if (pointer.strength) drawInteractive(digit, ink, px, py, size);
      else drawDigit(context, digit, ink, px, py, size);
    }
    context.globalAlpha = 1;
  }

  let visible = false;
  let frame = 0;
  let timer = 0;
  let startedAt = performance.now();
  let previousFrame = 0;
  function animate(now) {
    frame = 0;
    const delta = Math.min(40, now - previousFrame);
    previousFrame = now;
    const follow = 1 - Math.exp(-delta / 22);
    pointer.x += (pointer.targetX - pointer.x) * follow;
    pointer.y += (pointer.targetY - pointer.y) * follow;
    const target = Number(pointer.active);
    pointer.strength += (target - pointer.strength) * (1 - Math.exp(-delta / 70));
    if (Math.abs(pointer.strength - target) < .005) pointer.strength = target;

    const time = reducedMotion.matches ? 0 : Math.max(0, now - startedAt);
    const index = Math.floor(time / period) % shapes.length;
    const next = (index + 1) % shapes.length;
    const phase = time % period;
    const progress = (phase - hold) / transition;
    const mark = binaryMarks[progress > .35 ? next : index].name;
    if (intro.dataset.mark !== mark) intro.dataset.mark = mark;
    if (progress > 0) morph(index, next, progress);
    else drawRest(index);

    const moving = Math.abs(pointer.x - pointer.targetX) + Math.abs(pointer.y - pointer.targetY) > .15;
    if (progress > 0 || moving || pointer.strength !== target) start();
    else if (!reducedMotion.matches) timer = setTimeout(start, hold - phase + 1);
  }

  function start() {
    clearTimeout(timer);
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
    if (!pixels || rest.width === pixels && rest.height === canvas.height) return;
    canvas.width = rest.width = pixels;
    canvas.height = rest.height = Math.round(pixels * height / width);
    for (const ctx of [context, still]) ctx.setTransform(canvas.width / width, 0, 0, canvas.height / height, 0, 0);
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
