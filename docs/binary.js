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
  const pointer = { x: 0, y: 0, targetX: 0, targetY: 0, active: false, intensity: 0 };
  const rest = document.createElement('canvas');
  const cache = rest.getContext('2d');
  const rim = document.createElement('canvas');
  const edge = rim.getContext('2d');
  let cachedIndex = -1;
  let litArea = null;

  canvas.addEventListener('pointermove', event => {
    if (event.pointerType === 'touch') return;
    pointer.targetX = event.offsetX * canvas.width / canvas.clientWidth;
    pointer.targetY = event.offsetY * canvas.height / canvas.clientHeight;
    if (!pointer.active) {
      pointer.x = pointer.targetX;
      pointer.y = pointer.targetY;
    }
    pointer.active = true;
    requestRender();
  });
  function hideGlow() {
    pointer.active = false;
    requestRender();
  }
  canvas.addEventListener('pointerleave', hideGlow);
  canvas.addEventListener('pointercancel', hideGlow);

  // 在指针附近扩展笔画轮廓，扣除字形本身。光边从数字背后合成，不覆盖笔画。
  function illuminate() {
    if (!pointer.intensity) return;
    const { x, y } = pointer;
    const side = rim.width;
    const radius = side / 2;
    const left = Math.round(x - radius);
    const top = Math.round(y - radius);
    const source = cachedIndex < 0 ? canvas : rest;
    const offset = Math.max(1, Math.round(canvas.width / width));
    const sample = (dx, dy) => edge.drawImage(source, left, top, side, side, dx, dy, side, side);

    edge.clearRect(0, 0, side, side);
    edge.save();
    edge.globalAlpha = .28;
    sample(-2 * offset, 0);
    sample(2 * offset, 0);
    sample(0, -2 * offset);
    sample(0, 2 * offset);
    edge.globalAlpha = 1;
    sample(-offset, 0);
    sample(offset, 0);
    sample(0, -offset);
    sample(0, offset);
    edge.globalCompositeOperation = 'destination-out';
    sample(0, 0);
    edge.globalCompositeOperation = 'source-in';
    const falloff = edge.createRadialGradient(radius, radius, 0, radius, radius, radius);
    falloff.addColorStop(0, '#ffffff');
    falloff.addColorStop(.32, '#fffffff5');
    falloff.addColorStop(.7, '#ffffff55');
    falloff.addColorStop(1, '#ffffff00');
    edge.fillStyle = falloff;
    edge.fillRect(0, 0, side, side);
    edge.restore();

    context.save();
    context.globalAlpha = pointer.intensity;
    context.globalCompositeOperation = 'destination-over';
    context.drawImage(rim, left, top);
    context.restore();
    litArea = [left, top, side, side];
  }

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
      return shape[index];
    });
    return {
      positions,
      digit,
      delay: Math.random() * .12,
      arc: .28 + Math.random() * .42,
      spread: Math.random() * 2 - 1,
    };
  });

  function drawDigit(digit, ink, x, y, size) {
    context.drawImage(atlas, digit * 40, ink, 40, 48,
      width / 2 + x - 5 * size, height / 2 + y - 6 * size, 10 * size, 12 * size);
  }

  function drawRest(index) {
    if (cachedIndex !== index) {
      context.clearRect(0, 0, canvas.width, canvas.height);
      context.save();
      context.scale(canvas.width / width, canvas.height / height);
      for (const particle of particles) {
        const dot = particle.positions[index];
        if (dot) drawDigit(particle.digit, dot.ink, dot.x, dot.y, dot.scale);
      }
      context.restore();
      cache.clearRect(0, 0, rest.width, rest.height);
      cache.drawImage(canvas, 0, 0);
      cachedIndex = index;
    } else if (litArea) {
      context.clearRect(...litArea);
      context.drawImage(rest, ...litArea, ...litArea);
    }
    litArea = null;
  }

  function smooth(t) {
    const v = Math.min(1, Math.max(0, t));
    return v * v * (3 - 2 * v);
  }

  function morph(index, next, progress) {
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
      const swell = 1 + rebound * .52 + burst * (particle.spread * .14 - .16);
      const px = (x * cos - y * sin) * swell;
      const py = (x * sin + y * cos) * swell - burst * (16 + particle.spread * 26);
      const size = a.scale + (b.scale - a.scale) * travel + burst * particle.spread * .47;
      const ink = travel > .54 ? b.ink : a.ink;
      const digit = (particle.digit + Math.floor(eased * 6)) % 2;
      const opacity = from && to ? 1 : smooth(from ? 1 - t : t);
      context.globalAlpha = opacity * (1 - burst * .32);
      drawDigit(digit, ink, px, py, size);
    }
    context.globalAlpha = 1;
  }

  // 两次重组之间只保留已绘制的画布。轻微起伏由合成层的 transform 完成。
  let visible = false;
  let frame = 0;
  let timer = 0;
  let startedAt = performance.now();
  let lastFrame = 0;
  function render(now) {
    frame = 0;
    const delta = Math.max(0, now - lastFrame);
    lastFrame = now;
    const follow = reducedMotion.matches ? 1 : 1 - Math.exp(-delta / 55);
    pointer.x += (pointer.targetX - pointer.x) * follow;
    pointer.y += (pointer.targetY - pointer.y) * follow;
    const target = Number(pointer.active);
    pointer.intensity += (target - pointer.intensity) * (1 - Math.exp(-Math.min(delta, 34) / 90));
    if (Math.abs(target - pointer.intensity) < .005) pointer.intensity = target;
    const time = reducedMotion.matches ? 0 : Math.max(0, now - startedAt);
    const index = Math.floor(time / period) % shapes.length;
    const next = (index + 1) % shapes.length;
    const phase = time % period;
    const progress = (phase - hold) / transition;
    const mark = binaryMarks[progress > .45 ? next : index].name;
    if (intro.dataset.mark !== mark) intro.dataset.mark = mark;
    if (progress > 0) {
      cachedIndex = -1;
      context.clearRect(0, 0, canvas.width, canvas.height);
      context.save();
      context.scale(canvas.width / width, canvas.height / height);
      morph(index, next, progress);
      context.restore();
    } else {
      drawRest(index);
    }
    illuminate();
    const moving = Math.abs(pointer.x - pointer.targetX) + Math.abs(pointer.y - pointer.targetY) > .25;
    if (progress > 0 || moving || pointer.intensity !== target) {
      requestRender();
    } else if (!reducedMotion.matches) {
      timer = setTimeout(requestRender, hold - phase + 1);
    }
  }

  function requestRender() {
    clearTimeout(timer);
    if (!visible || document.hidden) {
      cancelAnimationFrame(frame);
      frame = 0;
      pointer.active = false;
      pointer.intensity = 0;
    } else if (!frame) {
      frame = requestAnimationFrame(render);
    }
  }

  new ResizeObserver(([entry]) => {
    const resolution = Math.min(window.devicePixelRatio, 2);
    const pixels = Math.round(entry.contentRect.width * resolution);
    if (!pixels || (rest.width === pixels && rest.height === canvas.height)) return;
    canvas.width = rest.width = pixels;
    canvas.height = rest.height = Math.round(pixels * height / width);
    rim.width = rim.height = 2 * Math.ceil(pixels * .145);
    cachedIndex = -1;
    hideGlow();
  }).observe(canvas);
  new IntersectionObserver(([entry]) => {
    visible = entry.isIntersecting;
    requestRender();
  }).observe(canvas);
  document.addEventListener('visibilitychange', requestRender);
  reducedMotion.addEventListener('change', () => {
    startedAt = performance.now();
    requestRender();
  });
})();
