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

const instanceCard = document.querySelector('.instances-card');
if (instanceCard) {
  instanceCard.querySelector('.card-heading').addEventListener('click', event => {
    const expanded = event.currentTarget.getAttribute('aria-expanded') !== 'true';
    event.currentTarget.setAttribute('aria-expanded', String(expanded));
    instanceCard.classList.toggle('folded', !expanded);
  });

  const launchLabel = document.querySelector('.launch');
  for (const item of instanceCard.querySelectorAll('.pcl-list-item')) {
    item.addEventListener('click', () => {
      instanceCard.querySelector('.pcl-list-item.selected')?.classList.remove('selected');
      item.classList.add('selected');
      if (launchLabel) launchLabel.lastChild.textContent = item.querySelector('strong').textContent;
    });
  }
}
