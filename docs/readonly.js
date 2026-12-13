// 全站展示文字只读：禁止复制、剪切与选中，双击也不选词。
// 表单字段与页脚署名保留正常选择/复制能力。
(() => {
  const editable = target => target instanceof Element &&
    !!target.closest('input, textarea, [contenteditable], footer');
  for (const type of ['copy', 'cut', 'selectstart', 'dblclick']) {
    document.addEventListener(type, event => {
      if (!editable(event.target)) event.preventDefault();
    });
  }
  // 连击的第二下按下时就不让起选区，避免双击在空白处选出换行符。
  document.addEventListener('mousedown', event => {
    if (event.detail > 1 && !editable(event.target)) {
      event.preventDefault();
      window.getSelection()?.removeAllRanges();
    }
  });
})();
