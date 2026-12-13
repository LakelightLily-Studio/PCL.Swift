(() => {
  const canvas = document.querySelector('.emblem');
  const context = canvas.getContext('2d');
  const intro = canvas.closest('.intro');
  const story = intro.closest('.story');
  const copy = intro.querySelector('.intro-copy');
  const title = intro.querySelector('#projects-title');
  const deck = intro.querySelector('.deck');
  const hint = intro.querySelector('.scroll-hint');
  const visual = canvas.parentElement;
  const cards = Array.from(deck.querySelectorAll('.card'), (link, i) => ({
    link,
    icon: link.querySelector('.icon'),
    direction: i === 0 ? -1 : 1,
    mark: binaryMarks.findIndex(mark => link.classList.contains(mark.name)),
  }));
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

  function morph(index, next, progress, snapshot) {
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
      const alpha = opacity * (1 - burst * .32);
      if (snapshot) {
        snapshot.push({ x: px, y: py, scale: size, digit, ink, alpha });
        continue;
      }
      context.globalAlpha = alpha;
      drawDigit(digit, ink, px, py, size);
    }
    context.globalAlpha = 1;
  }

  // 记录滚动开始时的每个数字，轮播正在重组时也能从当前帧接上。
  function capture(time) {
    const index = Math.floor(time / period) % shapes.length;
    const progress = (time % period - hold) / transition;
    const dots = [];
    if (progress > 0) {
      morph(index, (index + 1) % shapes.length, progress, dots);
    } else {
      for (const particle of particles) {
        const dot = particle.positions[index];
        if (dot) dots.push({ ...dot, digit: particle.digit, alpha: 1 });
      }
    }
    // 交替分给两张牌，保证每束都覆盖图标的完整轮廓。
    for (let i = 0; i < dots.length; i++) {
      const dot = dots[i];
      const card = cards[i % cards.length];
      const shape = shapes[card.mark];
      const destination = shape[Math.floor(i * shape.length / dots.length)];
      dot.card = card;
      dot.destination = destination;
      dot.delay = .1 * (1 - dot.y / height) + particles[i].delay;
      dot.bend = particles[i].spread;
    }
    return dots;
  }

  // 卡片和数字使用同一个旋转中心。角度与半径共同决定扇形展开时图标的实时落点。
  function arrange(card, progress) {
    const stagger = card.direction > 0 ? .045 : 0;
    const enter = smooth((progress - .24 - stagger) / .45);
    const open = smooth((progress - .32 - stagger) / .43);
    const settle = .07 * Math.sin(Math.PI * smooth((progress - .65 - stagger) / .21));
    const angle = card.direction * .235 * (open + settle);
    const sin = Math.sin(angle);
    const cos = Math.cos(angle);
    const scale = .76 + .24 * enter + settle * .3;
    const x = width * .92 * sin;
    const y = height * (.24 * (1 - enter) - .035) + width * .92 * (1 - cos);
    const iconOffset = card.iconOffset * scale;
    card.x = x - iconOffset * sin;
    card.y = y + iconOffset * cos;
    card.cos = cos;
    card.sin = sin;
    card.scale = scale * card.iconSize / 440;
    card.link.style.transform = `translate(-50%, -50%) translate(${x * 100 / card.width}%, ${y * 100 / card.height}%) rotate(${angle}rad) scale(${scale})`;
    card.link.style.opacity = enter;
    card.link.style.setProperty('--caption', smooth((progress - .52 - stagger) / .22));
    card.icon.style.opacity = smooth((progress - .81) / .12);
  }

  function fly(dots, progress) {
    context.save();
    context.scale(canvas.width / width, canvas.height / height);
    for (const dot of dots) {
      const { card, destination } = dot;
      const t = smooth((progress - dot.delay) / .56);
      const arc = 4 * t * (1 - t);
      const angle = card.direction * arc * (.82 + dot.bend * .42);
      const sin = Math.sin(angle);
      const cos = Math.cos(angle);
      const targetX = card.x + card.scale * (destination.x * card.cos - destination.y * card.sin);
      const targetY = card.y + card.scale * (destination.x * card.sin + destination.y * card.cos);
      const x = (dot.x * cos - dot.y * sin) * (1 - t) + targetX * t;
      const y = (dot.x * sin + dot.y * cos) * (1 - t) + targetY * t;
      const driftX = card.direction * arc * (65 + dot.bend * 52);
      const driftY = -arc * (95 + dot.bend * 60);
      const size = dot.scale * (1 - t) + card.scale * 1.35 * t + arc * .22;
      const ink = t > .52 ? destination.ink : dot.ink;
      context.globalAlpha = (dot.alpha + (1 - dot.alpha) * t) * (1 - arc * .24);
      drawDigit((dot.digit + Math.floor(t * 4)) % 2, ink, x + driftX, y + driftY, size);
    }
    context.restore();
  }

  let snapshot;
  let heldTime = 0;
  let showProjects = location.hash === '#projects';
  let scrollProgress = Number(showProjects);
  let stageHeight = intro.offsetHeight;
  let extraScale = 0;
  let transitionStart = 0;
  let transitionFrom = scrollProgress;

  function drawStory(progress, now) {
    if (!snapshot) {
      heldTime = Math.max(0, now - startedAt);
      snapshot = capture(heldTime);
      cachedIndex = -1;
      pointer.active = false;
      pointer.intensity = 0;
      canvas.style.pointerEvents = 'none';
      canvas.style.animationPlayState = 'paused';
    }
    const leave = smooth(progress / .37);
    const reveal = smooth((progress - .32) / .39);
    const fade = smooth((progress - .82) / .11);
    copy.style.opacity = 1 - leave;
    copy.style.transform = `translateY(${-96 * leave}px)`;
    title.style.opacity = reveal;
    title.style.transform = `translateY(${86 * (1 - reveal)}px)`;
    if (extraScale) visual.style.transform = `translateY(${-10 * reveal}%) scale(${1 + extraScale * reveal})`;
    deck.style.visibility = progress > .24 ? 'visible' : 'hidden';
    deck.inert = progress < .93;
    canvas.style.opacity = 1 - fade;
    canvas.style.visibility = fade === 1 ? 'hidden' : 'visible';
    if (progress > .36 && intro.dataset.mark !== 'projects') intro.dataset.mark = 'projects';
    for (const card of cards) arrange(card, progress);
    if (fade < 1) {
      context.clearRect(0, 0, canvas.width, canvas.height);
      fly(snapshot, progress);
    }
  }

  function resumeIntro(now) {
    startedAt = now - heldTime;
    snapshot = null;
    copy.style.removeProperty('opacity');
    copy.style.removeProperty('transform');
    title.style.removeProperty('opacity');
    visual.style.removeProperty('transform');
    deck.style.visibility = 'hidden';
    canvas.style.removeProperty('animation-play-state');
    canvas.style.removeProperty('pointer-events');
    canvas.style.removeProperty('opacity');
    canvas.style.removeProperty('visibility');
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
    const end = Number(showProjects);
    const duration = 1550 * Math.abs(end - transitionFrom);
    const elapsed = Math.max(0, now - transitionStart);
    if (reducedMotion.matches || elapsed >= duration) scrollProgress = end;
    else scrollProgress = transitionFrom + (end - transitionFrom) * elapsed / duration;
    if (scrollProgress > 0 || showProjects) {
      drawStory(scrollProgress, now);
      if (scrollProgress !== end) requestRender();
      return;
    }
    if (snapshot) resumeIntro(now);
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

  // 滚动只决定要去哪一幕，转场按照时间独立播放。反向滚动从当前帧平滑折返。
  let turningPoint = 0;
  let settleTimer = 0;
  function onScroll() {
    const offset = Math.max(0, -story.getBoundingClientRect().top);
    const threshold = Math.min(60, stageHeight * .08);
    const position = Math.min(offset, stageHeight);
    const distance = position - turningPoint;
    const next = showProjects ? position > 1 && distance > -threshold
                              : position >= stageHeight - 1 || distance >= threshold;
    if (next !== showProjects) {
      showProjects = next;
      transitionStart = performance.now();
      transitionFrom = scrollProgress;
      turningPoint = position;
      requestRender();
    }
    turningPoint = showProjects ? Math.max(turningPoint, position) : Math.min(turningPoint, position);
    hint.style.opacity = 1 - smooth(offset / threshold);
    hint.style.visibility = offset >= threshold ? 'hidden' : 'visible';

    clearTimeout(settleTimer);
    if (offset > 1 && offset < stageHeight - 1) {
      settleTimer = setTimeout(() => {
        const top = window.scrollY + story.getBoundingClientRect().top;
        window.scrollTo({ top: top + (showProjects ? stageHeight : 0), behavior: 'auto' });
      }, 160);
    }
  }

  function resize() {
    stageHeight = intro.offsetHeight;
    const units = width / canvas.clientWidth;
    // 短屏上首屏的数字画布会缩小，标题退出后可把空间让给卡片。
    extraScale = window.innerWidth <= 480 ? Math.max(0, .87 * window.innerWidth / canvas.clientWidth - 1) : 0;
    if (!extraScale) visual.style.removeProperty('transform');
    for (const card of cards) {
      card.width = card.link.offsetWidth * units;
      card.height = card.link.offsetHeight * units;
      card.iconOffset = card.icon.offsetTop * units - card.height / 2;
      card.iconSize = card.icon.offsetWidth * units;
    }
    const resolution = Math.min(window.devicePixelRatio, 2);
    const pixels = Math.round(canvas.clientWidth * resolution);
    if (pixels && rest.width !== pixels) {
      canvas.width = rest.width = pixels;
      canvas.height = rest.height = Math.round(pixels * height / width);
      rim.width = rim.height = 2 * Math.ceil(pixels * .145);
      cachedIndex = -1;
    }
    onScroll();
    requestRender();
  }
  // 从项目子页返回时，直接显示已合成的卡片。
  if (showProjects) document.getElementById('projects').scrollIntoView({ behavior: 'instant' });
  const sizes = new ResizeObserver(resize);
  sizes.observe(canvas);
  sizes.observe(intro);
  window.addEventListener('scroll', onScroll, { passive: true });
  window.addEventListener('pageshow', resize);
  new IntersectionObserver(([entry]) => {
    visible = entry.isIntersecting;
    requestRender();
  }).observe(intro);
  document.addEventListener('visibilitychange', requestRender);
  reducedMotion.addEventListener('change', () => {
    startedAt = performance.now();
    requestRender();
  });

  const about = document.querySelector('.about-story');
  if (about) {
    if (reducedMotion.matches) {
      about.classList.add('is-visible');
    } else {
      document.documentElement.classList.add('motion-ready');
      new IntersectionObserver(entries => {
        for (const entry of entries) {
          about.classList.toggle('is-visible', entry.isIntersecting);
        }
      }, { threshold: .18 }).observe(about);
    }
  }
})();
