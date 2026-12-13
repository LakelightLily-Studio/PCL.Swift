const form = document.getElementById('filter-form');
const blacklist = document.querySelector('.rules-blacklist');
const whitelist = document.querySelector('.rules-whitelist');
const result = document.querySelector('.picked-result');
const title = document.getElementById('pick-title');
const reason = document.getElementById('pick-reason');
const builtInWhitelist = new Set(['铁块', '薄荷', '甜甜花', '白铁块', '树莓', '水晶块']);
const builtInBlacklist = new Set(['烹饪', '锻造', '对话', '进入「靶场」']);

const terms = value => new Set(value.split(/[,，;；\n]/).map(item => item.trim()).filter(Boolean));

function decide(item) {
  const data = new FormData(form);
  if (data.get('mode') === 'whitelist') {
    const excluded = data.get('white-exclude') ? terms(data.get('white-excluded')) : new Set();
    if (excluded.has(item)) return [false, `命中自定义不拾取名单：${item}`];
    if (terms(data.get('append')).has(item) || builtInWhitelist.has(item)) {
      return [true, `拾取：${item}`];
    }
    return [false, `不在拾取白名单：${item}`];
  }

  const allowed = data.get('allow') ? terms(data.get('allowed')) : new Set();
  if (allowed.has(item) && !builtInBlacklist.has(item)) {
    return [true, `拾取：${item}（自定义精确允许）`];
  }
  if (terms(data.get('exclude')).has(item)) return [false, `命中自定义不拾取名单：${item}`];
  if ([...terms(data.get('fuzzy'))].some(word => item.includes(word))) {
    return [false, `命中模糊不拾取关键词，已跳过：${item}`];
  }
  if ([...terms(data.get('ignored'))].some(word => item.includes(word))) {
    return [false, `命中忽略关键词，已跳过：${item}`];
  }
  if (builtInBlacklist.has(item)) return [false, `命中内置排除规则：${item}`];
  return [true, `拾取：${item}`];
}

function test(item) {
  const [pick, message] = decide(item);
  title.textContent = pick ? '将按下拾取键' : '跳过这次交互';
  reason.textContent = message;
  result.classList.toggle('pick', pick);
  result.classList.toggle('skip', !pick);
  result.classList.remove('flash');
  void result.offsetWidth;
  result.classList.add('flash');
  for (const button of document.querySelectorAll('[data-item]')) {
    button.setAttribute('aria-pressed', String(button.dataset.item === item));
  }
}

for (const button of document.querySelectorAll('[data-item]')) {
  button.addEventListener('click', () => test(button.dataset.item));
}

for (const radio of form.querySelectorAll('input[name="mode"]')) {
  radio.addEventListener('change', () => {
    const white = radio.value === 'whitelist' && radio.checked;
    const black = radio.value === 'blacklist' && radio.checked;
    blacklist.hidden = !black;
    whitelist.hidden = !white;
    title.textContent = '等待选择物品';
    reason.textContent = '点击上方任意名称开始测试。';
    result.classList.remove('pick', 'skip');
  });
}

form.addEventListener('reset', () => {
  requestAnimationFrame(() => {
    blacklist.hidden = false;
    whitelist.hidden = true;
    title.textContent = '等待选择物品';
    reason.textContent = '点击上方任意名称开始测试。';
    result.classList.remove('pick', 'skip');
  });
});

const apply = document.getElementById('filter-apply');
apply.addEventListener('click', () => {
  if (!form.reportValidity()) return;
  apply.textContent = '已应用';
  apply.disabled = true;
  setTimeout(() => {
    apply.textContent = '应用规则';
    apply.disabled = false;
  }, 1100);
});
