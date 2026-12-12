// 不支持原生对话框的浏览器直接打开对应项目的 GitHub 页面。
if (window.HTMLDialogElement?.prototype.showModal) {
  for (const link of document.querySelectorAll('[data-dialog]')) {
    const dialog = document.getElementById(link.dataset.dialog);
    link.setAttribute('aria-haspopup', 'dialog');
    link.addEventListener('click', event => {
      if (event.metaKey || event.ctrlKey || event.shiftKey || event.altKey) return;
      event.preventDefault();
      link.closest('dialog')?.close();
      dialog.showModal();
    });
  }

  for (const dialog of document.querySelectorAll('dialog')) {
    dialog.addEventListener('click', event => {
      if (event.target === dialog) dialog.close();
    });
  }
}
