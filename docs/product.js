// 原图链接兼作不支持原生对话框时的入口。
const shot = document.querySelector('.window-shot');
if (window.HTMLDialogElement?.prototype.showModal) {
  const viewer = document.createElement('dialog');
  viewer.className = 'viewer';
  viewer.setAttribute('aria-label', '应用界面大图');
  const close = document.createElement('button');
  close.type = 'button';
  close.textContent = '×';
  close.setAttribute('aria-label', '关闭大图');
  viewer.append(shot.querySelector('img').cloneNode(), close);
  document.body.append(viewer);
  shot.setAttribute('aria-haspopup', 'dialog');
  shot.addEventListener('click', event => {
    if (event.metaKey || event.ctrlKey || event.shiftKey || event.altKey) return;
    event.preventDefault();
    viewer.showModal();
  });
  viewer.addEventListener('click', event => {
    if (event.target === viewer || event.target === close) viewer.close();
  });
}

if (!matchMedia('(prefers-reduced-motion: reduce)').matches) {
  const observer = new IntersectionObserver(entries => {
    for (const entry of entries) {
      if (!entry.isIntersecting) continue;
      entry.target.classList.add('revealed');
      observer.unobserve(entry.target);
    }
  });
  document.querySelectorAll('.chapter').forEach(section => observer.observe(section));
}

const swatches = document.querySelector('.swatches');
if (swatches) {
  // 名称和基色来自 PCL.Swift/Managers/ThemeManager.swift 的 Theme。
  const themes = {
    主题橙: '#f14710', 主题蓝: '#1370f3', 龙猫蓝: '#2f7fd1', 甜柠青: '#11b7a5',
    小草绿: '#3da35d', 菠萝黄: '#e0a106', 橡木棕: '#8a6236', 玄素黑: '#4a4a4a',
    铁杆粉: '#d6457f', 神秘紫: '#7b4fd1', 秋仪金: '#b8860b', 活跃橙: '#f57c00',
    跳票红: '#ce2111', 极客蓝: '#0e7bd1',
  };
  const preview = document.querySelector('.theme-demo');
  const output = document.getElementById('theme-name');
  for (const [name, color] of Object.entries(themes)) {
    const label = document.createElement('label');
    label.title = name;
    label.style.setProperty('--color', color);
    const option = document.createElement('input');
    option.type = 'radio';
    option.name = 'theme';
    option.checked = name === output.value;
    option.setAttribute('aria-label', name);
    option.addEventListener('change', () => {
      preview.style.setProperty('--base', color);
      document.body.style.setProperty('--ps-base', color);
      output.value = name;
    });
    label.append(option);
    swatches.append(label);
  }
}

// MyCard 式下拉卡片：标题点击折叠 / 展开，箭头与内容高度走同一条弹簧。
for (const card of document.querySelectorAll('.component-card')) {
  const heading = card.querySelector('.card-heading');
  if (!heading) continue;
  heading.addEventListener('click', () => {
    const expanded = heading.getAttribute('aria-expanded') !== 'true';
    heading.setAttribute('aria-expanded', String(expanded));
    card.classList.toggle('folded', !expanded);
  });
}

// 指南区只读：禁止复制、剪切与选中，双击也不选词。
for (const guide of document.querySelectorAll('.guide')) {
  for (const type of ['copy', 'cut', 'selectstart', 'dblclick']) {
    guide.addEventListener(type, event => event.preventDefault());
  }
}

// 「今日人品」与 PCL.Swift ToolboxViewModel 同逻辑：用户名 + 日期 + ")" 做种，
// MT19937-64 输出取高 32 位、无符号模 100 加 1；文案分档与弹窗层级照搬原版。
// 浏览器读不到 macOS 用户名，这里用工作室名作为演示身份。
const luckButton = document.getElementById('luck-btn');
if (luckButton) {
  const msg = document.getElementById('ps-msg');
  const msgTitle = document.getElementById('ps-msg-title');
  const msgContent = document.getElementById('ps-msg-content');
  const msgOk = document.getElementById('ps-msg-ok');
  const MASK64 = (1n << 64n) - 1n;

  function mersenne64(seed) {
    const mt = new Array(312);
    let index = 313;
    mt[0] = seed & MASK64;
    for (let i = 1; i < 312; i++) {
      mt[i] = (6364136223846793005n * (mt[i - 1] ^ (mt[i - 1] >> 62n)) + BigInt(i)) & MASK64;
    }
    return () => {
      if (index >= 312) {
        for (let i = 0; i < 312; i++) {
          const x = (mt[i] & 0xFFFFFFFF80000000n) | (mt[(i + 1) % 312] & 0x7FFFFFFFn);
          mt[i] = mt[(i + 156) % 312] ^ (x >> 1n) ^ (x & 1n ? 0xB5026F5AA96619E9n : 0n);
        }
        index = 0;
      }
      let x = mt[index++];
      x ^= (x >> 29n) & 0x5555555555555555n;
      x ^= (x << 17n) & 0x71D67FFFEDA60000n;
      x ^= (x << 37n) & 0xFFF7EEE000000000n;
      x ^= x >> 43n;
      return x & MASK64;
    };
  }

  function todayLucky() {
    const now = new Date();
    const date = `${now.getFullYear()}/${String(now.getMonth() + 1).padStart(2, '0')}/${String(now.getDate()).padStart(2, '0')}`;
    let seed = 0n;
    for (const byte of new TextEncoder().encode(`LakelightLily${date})`)) {
      seed = (seed * 257n + BigInt(byte)) & MASK64;
    }
    const next = mersenne64(seed);
    return { date, value: Number((next() >> 32n) % 100n) + 1 };
  }

  function formatLucky(value) {
    if (value >= 100) return `${value}！${value}！${value}！\n隐藏主题 欧皇…… 不对，主题系统好像还没做……`;
    if (value >= 95) return `${value}！差一点就到100了呢…`;
    if (value >= 90) return `${value}！好评如潮！`;
    if (value >= 60) return `${value}！还行啦，还行啦。`;
    if (value >= 40) return `${value}…勉强还行吧…`;
    if (value >= 30) return `${value}…呜…`;
    if (value >= 10) return `${value}…不会吧！`;
    return `${value}…（是百分制哦）`;
  }

  // 弹窗动画照搬 PCL.Swift MessageBoxOverlay：
  // 入场 offsetY 40→0 走 spring(duration .3, bounce .3)，opacity/rotation 走 easeOut .3；
  // 退场对齐 PCL2 MyMsgText.Close：80ms 淡出（延迟 20ms）、150ms 下移 20pt、150ms easeIn 转到 6°。
  const msgBox = msg.querySelector('.ps-msg-box');
  const reduce = matchMedia('(prefers-reduced-motion: reduce)');
  let msgRaf = 0;
  let msgTimer = 0;
  let msgBusy = false;

  function bezier(p1x, p1y, p2x, p2y) {
    const cx = 3 * p1x, bx = 3 * (p2x - p1x) - cx, ax = 1 - cx - bx;
    const cy = 3 * p1y, by = 3 * (p2y - p1y) - cy, ay = 1 - cy - by;
    const sampleX = t => ((ax * t + bx) * t + cx) * t;
    const sampleY = t => ((ay * t + by) * t + cy) * t;
    return x => {
      if (x <= 0) return 0;
      if (x >= 1) return 1;
      let t = x;
      for (let i = 0; i < 6; i++) {
        const dx = sampleX(t) - x;
        const d = (3 * ax * t + 2 * bx) * t + cx;
        if (Math.abs(dx) < 1e-4 || d === 0) break;
        t -= dx / d;
      }
      return sampleY(Math.min(1, Math.max(0, t)));
    };
  }
  const easeOut = bezier(0, 0, .58, 1);
  const easeIn = bezier(.42, 0, 1, 1);
  const OMEGA = 2 * Math.PI / .3;
  const ZETA = .7;
  const OMEGA_D = OMEGA * Math.sqrt(1 - ZETA * ZETA);
  const springOffset = t => 40 * Math.exp(-ZETA * OMEGA * t) *
    (Math.cos(OMEGA_D * t) + (ZETA * OMEGA / OMEGA_D) * Math.sin(OMEGA_D * t));

  function paintMsg(opacity, offsetY, rotation) {
    msg.style.opacity = opacity;
    msgBox.style.transform = `translateY(${offsetY}px) rotate(${rotation}deg)`;
  }
  function stopMsg() {
    cancelAnimationFrame(msgRaf);
    clearTimeout(msgTimer);
    msgRaf = 0;
    msgTimer = 0;
  }
  function openMsg() {
    stopMsg();
    msg.hidden = false;
    msgBusy = true;
    if (reduce.matches) {
      paintMsg(1, 0, 0);
      msgBusy = false;
      msgOk.focus();
      return;
    }
    paintMsg(0, 40, 4);
    const start = performance.now();
    const step = now => {
      const t = (now - start) / 1000;
      if (t >= .3) {
        paintMsg(1, 0, 0);
        msgRaf = 0;
        msgBusy = false;
        return;
      }
      const e = easeOut(t / .3);
      paintMsg(e, springOffset(t), 4 * (1 - e));
      msgRaf = requestAnimationFrame(step);
    };
    msgRaf = requestAnimationFrame(step);
    msgOk.focus();
  }
  function closeMsg() {
    if (msg.hidden) return;
    stopMsg();
    msgBusy = true;
    const finish = () => {
      msg.hidden = true;
      paintMsg(0, 40, 4);
      msgBusy = false;
      luckButton.focus();
    };
    if (reduce.matches) {
      finish();
      return;
    }
    const start = performance.now();
    const step = now => {
      const t = (now - start) / 1000;
      const fade = easeOut(Math.min(1, Math.max(0, (t - .02) / .08)));
      const move = easeOut(Math.min(1, t / .15));
      const turn = easeIn(Math.min(1, t / .15));
      paintMsg(1 - fade, 20 * move, 6 * turn);
      if (t < .15) {
        msgRaf = requestAnimationFrame(step);
      } else {
        msgRaf = 0;
        finish();
      }
    };
    msgRaf = requestAnimationFrame(step);
    msgTimer = setTimeout(() => {
      if (msgBusy && !msg.hidden) finish();
    }, 220);
  }
  msgOk.addEventListener('click', closeMsg);
  msg.addEventListener('click', event => {
    if (event.target === msg) closeMsg();
  });
  document.addEventListener('keydown', event => {
    if (event.key === 'Escape' && !msg.hidden) closeMsg();
  });
  luckButton.addEventListener('animationend', () => luckButton.classList.remove('rolling'));
  luckButton.addEventListener('click', () => {
    if (!msg.hidden || msgBusy) return;
    const { date, value } = todayLucky();
    msgTitle.textContent = `今日人品 - ${date}`;
    msgContent.textContent = `你今天的人品值是：${formatLucky(value)}`;
    msg.classList.toggle('error', value <= 30);
    openMsg();
    luckButton.classList.remove('rolling');
    void luckButton.offsetWidth;
    luckButton.classList.add('rolling');
  });
}
