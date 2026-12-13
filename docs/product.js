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
  document.getElementById('dark-theme').addEventListener('change', event => {
    preview.toggleAttribute('data-dark', event.target.checked);
  });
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

  function closeMsg() {
    msg.hidden = true;
    luckButton.focus();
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
    if (!msg.hidden) return;
    const { date, value } = todayLucky();
    msgTitle.textContent = `今日人品 - ${date}`;
    msgContent.textContent = `你今天的人品值是：${formatLucky(value)}`;
    msg.classList.toggle('error', value <= 30);
    msg.hidden = false;
    msgOk.focus();
    luckButton.classList.remove('rolling');
    void luckButton.offsetWidth;
    luckButton.classList.add('rolling');
  });
}
