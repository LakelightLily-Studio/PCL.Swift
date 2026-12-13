(() => {
  document.documentElement.classList.add('js');
  const reducedMotion = matchMedia('(prefers-reduced-motion: reduce)');
  const palettesLight = {
    studio: ['062660', '062763', '05336f', '023978', '063387', '0042aa', '004abe', '0052be',
      '0056ae', '0061c1', '0076cc', '008adb', '009be4', '08b1ec', '4dcdf8', 'f5ffff'],
    pcl: ['a12317', 'ab2716', 'c03119', 'ce3615', 'de3812', 'ed4a0d', 'ed580a', 'e65d06',
      'f36700', 'fc7100', 'ff8100', 'ff9100', 'ff9c00', 'ffb221', 'ffbe35', 'fffdf7',
      '7a7983', '868691', '918e92', '9c9da3', 'a6a8b1', 'b5b7c4', 'c1c6d1'],
    better: ['aa640d', 'b87513', 'c37b14', 'cb8517', 'd5891a', 'dd8a25', 'e08c37', 'e38843',
      'e37f54', 'e6755e', 'e7736e', 'e86f80', 'e8698d', 'dc5983', 'ca5280', 'fffaf7',
      '684e96', '8b60af', '956ac6', 'a083da', 'ad91e8', 'd5c1f3'],
  };
  // 深色底上把暗部提亮，否则深蓝/深紫数字会溶进背景。
  const palettesDark = {
    studio: ['2f6fd0', '3579d8', '3d84e0', '4790e8', '529cf0', '5fa8f7', '6db4ff', '7cc0ff',
      '8bccff', '9ad6ff', 'a9e0ff', 'b9eaff', 'c9f2ff', 'dcfaff', 'f0ffff', 'ffffff'],
    pcl: ['ff5a3c', 'ff6440', 'ff6f45', 'ff7a4a', 'ff8550', 'ff9056', 'ff9b5c', 'ffa662',
      'ffb168', 'ffbc6e', 'ffc774', 'ffd27a', 'ffdd80', 'ffe88c', 'fff39c', 'fffdf7',
      '9a99a3', 'a6a6b1', 'b1b0b4', 'bcbdc3', 'c6c8d1', 'd5d7e4', 'e1e6f1'],
    better: ['d5891a', 'dd8a25', 'e08c37', 'e38843', 'e37f54', 'e6755e', 'e7736e', 'e86f80',
      'e8698d', 'dc5983', 'ca5280', 'e88ba0', 'f09db0', 'f8b0c0', 'ffc4d2', 'fffaf7',
      '8a6eb6', 'ab80cf', 'b58ae6', 'c093fa', 'cd91ff', 'e5c1f3'],
  };
  const schemeDark = matchMedia('(prefers-color-scheme: dark)');
  let palettes = schemeDark.matches ? palettesDark : palettesLight;
  const width = 620;
  const height = 600;
  const hold = 3900;
  const transition = 1700;
  const period = hold + transition;

  function smooth(t) {
    const v = Math.min(1, Math.max(0, t));
    return v * v * (3 - 2 * v);
  }

  // 所有色阶共用一张字形表，重组时也无需逐字切换纹理或计算阴影。
  const atlas = document.createElement('canvas');
  atlas.width = 80;
  const pen = atlas.getContext('2d');
  let colors = [];
  function paintAtlas() {
    colors = Object.values(palettes).flat();
    atlas.height = colors.length * 48;
    pen.clearRect(0, 0, atlas.width, atlas.height);
    pen.font = 'bold 42px Menlo, Consolas, monospace';
    pen.textAlign = 'center';
    pen.textBaseline = 'middle';
    colors.forEach((color, i) => {
      pen.fillStyle = '#' + color;
      pen.fillText('0', 20, i * 48 + 25);
      pen.fillText('1', 60, i * 48 + 25);
    });
  }

  function blit(ctx, digit, ink, cx, cy, size, stretchX = 1, stretchY = 1) {
    const drawWidth = 10 * size * stretchX;
    const drawHeight = 12 * size * stretchY;
    ctx.drawImage(atlas, digit * 40, ink, 40, 48,
      cx - drawWidth / 2, cy - drawHeight / 2, drawWidth, drawHeight);
  }

  // 亮部前凸、暗部内收。按方位配对，让相邻区域的数字成束流动。
  let shapes = [];
  function mapShapes() {
    return binaryMarks.map(({ name, rows }) => {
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
  }

  // ---------- 第一幕：标识轮播 ----------
  const intro = document.getElementById('intro');
  const canvas = intro.querySelector('.emblem');
  const context = canvas.getContext('2d');
  const hint = intro.querySelector('.scroll-hint');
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

  // 数量不同的轮廓之间留出均匀的空位，多余的数字随重组淡入淡出。
  let count = 0;
  let particles = [];
  function makeParticles() {
    count = Math.max(...shapes.map(shape => shape.length));
    return Array.from({ length: count }, (_, i) => {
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
  }
  function rebuildArt() {
    palettes = schemeDark.matches ? palettesDark : palettesLight;
    paintAtlas();
    shapes = mapShapes();
    particles = makeParticles();
    cachedIndex = -1;
    litArea = null;
    requestRender();
  }

  function drawDigit(digit, ink, x, y, size, stretchX = 1, stretchY = 1) {
    blit(context, digit, ink, width / 2 + x, height / 2 + y, size, stretchX, stretchY);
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
  let introVisible = false;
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
    if (!introVisible || document.hidden) {
      cancelAnimationFrame(frame);
      frame = 0;
      pointer.active = false;
      pointer.intensity = 0;
    } else if (!frame) {
      frame = requestAnimationFrame(render);
    }
  }

  function resizeEmblem() {
    const resolution = Math.min(window.devicePixelRatio || 1, 2);
    const pixels = Math.round(canvas.clientWidth * resolution);
    if (pixels && rest.width !== pixels) {
      canvas.width = rest.width = pixels;
      canvas.height = rest.height = Math.round(pixels * height / width);
      rim.width = rim.height = 2 * Math.ceil(pixels * .145);
      cachedIndex = -1;
    }
    requestRender();
  }

  // ---------- 第二幕：卡片展开，图标自然显现 ----------
  const projects = document.getElementById('projects');
  const pvisual = projects.querySelector('.visual');
  const deck = projects.querySelector('.deck');
  const cards = Array.from(deck.querySelectorAll('.card'), (link, i) => ({
    link,
    direction: i === 0 ? -1 : 1,
  }));
  const revealDuration = 1500;
  let visW = 0;
  let running = false;
  let elapsed = 0;
  let lastTick = 0;
  let pframe = 0;

  // 卡片从同一支点向两侧扇形展开，末尾一次轻微回弹落定。
  function cardGeometry(card, progress) {
    const stagger = card.direction > 0 ? .05 : 0;
    const enter = smooth((progress - .1 - stagger) / .5);
    const open = smooth((progress - .2 - stagger) / .46);
    const settle = .06 * Math.sin(Math.PI * smooth((progress - .62 - stagger) / .24));
    const angle = card.direction * .235 * (open + settle);
    const scale = .78 + .22 * enter + settle * .3;
    const x = width * .92 * Math.sin(angle);
    const y = height * (.22 * (1 - enter) - .035) + width * .92 * (1 - Math.cos(angle));
    return { angle, scale, x, y, enter, stagger };
  }

  function arrange(card, progress) {
    const { angle, scale, x, y, enter, stagger } = cardGeometry(card, progress);
    card.link.style.transform = `translate(-50%, -50%) translate(${x * 100 / card.width}%, ${y * 100 / card.height}%) rotate(${angle}rad) scale(${scale})`;
    card.link.style.opacity = enter;
    card.link.style.setProperty('--caption', smooth((progress - .46 - stagger) / .24));
  }

  function measureProjects() {
    visW = pvisual.getBoundingClientRect().width;
    const units = width / visW;
    for (const card of cards) {
      card.width = card.link.offsetWidth * units;
      card.height = card.link.offsetHeight * units;
    }
  }

  function finalizeProjects() {
    running = false;
    cancelAnimationFrame(pframe);
    pframe = 0;
    for (const card of cards) arrange(card, 1);
    projects.dataset.state = 'done';
    projects.classList.add('is-live');
  }

  function resetProjects() {
    running = false;
    cancelAnimationFrame(pframe);
    pframe = 0;
    projects.classList.remove('is-live');
    projects.dataset.state = 'idle';
  }

  function tick(now) {
    pframe = 0;
    if (!running) return;
    elapsed += Math.min(50, Math.max(0, now - lastTick));
    lastTick = now;
    const progress = Math.min(1, elapsed / revealDuration);
    for (const card of cards) arrange(card, progress);
    if (progress < 1) {
      pframe = requestAnimationFrame(tick);
    } else {
      finalizeProjects();
    }
  }

  function startProjects() {
    if (running) return;
    if (reducedMotion.matches) {
      finalizeProjects();
      return;
    }
    measureProjects();
    running = true;
    elapsed = 0;
    lastTick = performance.now();
    projects.dataset.state = 'playing';
    projects.classList.add('is-live');
    pframe = requestAnimationFrame(tick);
  }

  // ---------- 第三幕与滚动提示 ----------
  const about = document.getElementById('about');
  let scrollQueued = false;
  function onScroll() {
    if (scrollQueued) return;
    scrollQueued = true;
    requestAnimationFrame(() => {
      scrollQueued = false;
      const fade = smooth(window.scrollY / 90);
      hint.style.opacity = 1 - fade;
      hint.style.visibility = fade >= 1 ? 'hidden' : 'visible';
    });
  }

  new ResizeObserver(resizeEmblem).observe(canvas);
  new ResizeObserver(measureProjects).observe(projects);
  new ResizeObserver(() => {
    if (projects.dataset.state !== 'idle') measureProjects();
  }).observe(pvisual);

  new IntersectionObserver(([entry]) => {
    introVisible = entry.isIntersecting;
    requestRender();
  }).observe(intro);

  new IntersectionObserver(entries => {
    for (const entry of entries) {
      if (entry.intersectionRatio >= .35) {
        if (projects.dataset.state === 'idle') startProjects();
      } else if (entry.intersectionRatio === 0 && !reducedMotion.matches) {
        if (projects.dataset.state === 'done') resetProjects();
      }
    }
  }, { threshold: [0, .35] }).observe(projects);

  new IntersectionObserver(entries => {
    for (const entry of entries) {
      if (reducedMotion.matches) {
        about.classList.add('is-visible');
      } else {
        about.classList.toggle('is-visible', entry.intersectionRatio >= .2);
      }
    }
  }, { threshold: [0, .2] }).observe(about);

  const tailSections = [document.getElementById('members'), document.getElementById('thanks')];
  const tailObserver = new IntersectionObserver(entries => {
    for (const entry of entries) {
      entry.target.classList.toggle('is-visible', reducedMotion.matches || entry.intersectionRatio >= .15);
    }
  }, { threshold: [0, .15] });
  for (const section of tailSections) tailObserver.observe(section);

  // ---------- 核心成员：只认 GitHub 组织公开标记的成员，不按项目提交推断 ----------
  const memberGrid = document.getElementById('member-grid');
  const membersMeta = document.getElementById('members-meta');
  const membersEmpty = document.getElementById('members-empty');
  const membersEmptyText = document.getElementById('members-empty-text');
  const memberLinks = document.getElementById('member-links');
  const ORG_CACHE = 'lakelight-org-marking';
  const ORG_README = 'https://raw.githubusercontent.com/LakelightLily-Studio/.github/main/profile/README.md';
  // 内嵌快照：gh 读取的组织标记，仅在网络失败时使用。
  const MEMBER_SNAPSHOT = [['functy23', '工作室维护者'], ['Fakani', '组织成员']];
  function parseMembers(text) {
    const section = text.split(/^## 核心成员[^\n]*$/m)[1];
    if (!section) return [];
    const body = section.split(/^## /m)[0];
    const pattern = /^- \[@([A-Za-z0-9-]+)\]\(https:\/\/github\.com\/[A-Za-z0-9-]+\) · (.+)$/gm;
    const list = [];
    let match;
    while ((match = pattern.exec(body))) list.push({ login: match[1], role: match[2].trim() });
    return list;
  }
  function memberCard(person) {
    const link = document.createElement('a');
    link.className = 'member';
    link.href = person.html_url || `https://github.com/${person.login}`;
    const avatar = document.createElement('img');
    avatar.src = person.avatar_url || `https://github.com/${person.login}.png?size=160`;
    avatar.alt = '';
    avatar.width = 72;
    avatar.height = 72;
    avatar.addEventListener('error', () => {
      if (avatar.dataset.retry) {
        avatar.remove();
        const letter = document.createElement('span');
        letter.className = 'letter';
        letter.textContent = person.login.charAt(0).toUpperCase();
        link.prepend(letter);
        return;
      }
      avatar.dataset.retry = '1';
      avatar.src = `https://github.com/${person.login}.png?size=160`;
    });
    const name = document.createElement('strong');
    name.textContent = person.login;
    const handle = document.createElement('span');
    handle.className = 'handle';
    handle.textContent = '@' + person.login;
    const role = document.createElement('p');
    role.textContent = person.role || 'LakelightLily Studio 组织成员';
    link.append(avatar, name, handle, role);
    return link;
  }
  function showMembers(list) {
    memberGrid.textContent = '';
    for (const person of list) memberGrid.append(memberCard(person));
    memberGrid.hidden = list.length === 0;
    membersEmpty.hidden = list.length > 0;
    memberLinks.hidden = list.length === 0;
    membersMeta.textContent = `${list.length} 位核心成员 · 名单来自 GitHub 组织页标记`;
  }
  function showMembersEmpty(reason) {
    memberGrid.hidden = true;
    membersEmpty.hidden = false;
    memberLinks.hidden = true;
    membersEmptyText.textContent = reason === 'unreachable'
      ? 'GitHub 接口暂不可达，成员名单以组织页为准。'
      : 'GitHub 组织尚未公开成员名单；成员关系设为私密时不会出现在这里。';
    membersMeta.textContent = reason === 'unreachable' ? '组织成员 · 暂无法同步' : '组织成员 · 名单未公开';
  }
  function showSnapshot() {
    const list = MEMBER_SNAPSHOT.map(([login, role]) => ({ login, role }));
    showMembers(list);
    membersMeta.textContent = `${list.length} 位核心成员 · 离线缓存标记`;
  }
  async function loadMembers() {
    let cached = null;
    try { cached = JSON.parse(localStorage.getItem(ORG_CACHE)); } catch { cached = null; }
    if (cached && Array.isArray(cached.list) && cached.list.length) showMembers(cached.list);
    try {
      const response = await fetch(ORG_README, { cache: 'no-cache' });
      if (response.ok) {
        const list = parseMembers(await response.text());
        try { localStorage.setItem(ORG_CACHE, JSON.stringify({ t: Date.now(), list })); } catch { /* 隐私模式忽略 */ }
        if (list.length) showMembers(list);
        else if (MEMBER_SNAPSHOT.length) showSnapshot();
        else showMembersEmpty('private');
        return;
      }
    } catch { /* 落到缓存或空态 */ }
    if (cached && Array.isArray(cached.list) && cached.list.length) showMembers(cached.list);
    else if (MEMBER_SNAPSHOT.length) showSnapshot();
    else showMembersEmpty('unreachable');
  }
  loadMembers();

  window.addEventListener('scroll', onScroll, { passive: true });
  window.addEventListener('pageshow', () => {
    resizeEmblem();
    measureProjects();
    onScroll();
  });
  document.addEventListener('visibilitychange', requestRender);
  schemeDark.addEventListener('change', rebuildArt);
  reducedMotion.addEventListener('change', () => {
    startedAt = performance.now();
    requestRender();
    if (reducedMotion.matches) {
      if (projects.dataset.state !== 'done') finalizeProjects();
      about.classList.add('is-visible');
      for (const section of tailSections) section.classList.add('is-visible');
    }
  });

  projects.dataset.state = 'idle';
  rebuildArt();
  measureProjects();
  resizeEmblem();
  onScroll();
  // 带锚点打开时等首帧布局稳定后再落位，避免画布尺寸变化把锚点顶偏。
  if (location.hash) {
    const target = document.getElementById(location.hash.slice(1));
    if (target) requestAnimationFrame(() => target.scrollIntoView({ behavior: 'instant', block: 'start' }));
  }
  if (reducedMotion.matches) {
    finalizeProjects();
    about.classList.add('is-visible');
  }
})();
