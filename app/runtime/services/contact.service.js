/**
 * 应用层微服务 · 联系方式交互服务 (Contact Action Service)
 * 职责：为标记 data-copy 的联系方式按钮提供一键复制到剪贴板与轻量提示。
 */

export function createContactService() {
  return {
    name: 'contact',
    init() {
      const buttons = [...document.querySelectorAll('[data-copy]')];
      if (!buttons.length) return;

      let toastEl = null;
      let hideTimer = 0;

      const showToast = msg => {
        if (!toastEl) {
          toastEl = document.createElement('div');
          toastEl.className = 'toast';
          toastEl.setAttribute('role', 'status');
          toastEl.setAttribute('aria-live', 'polite');
          document.body.appendChild(toastEl);
        }
        toastEl.textContent = msg;
        toastEl.classList.add('is-on');
        clearTimeout(hideTimer);
        hideTimer = setTimeout(() => toastEl.classList.remove('is-on'), 1800);
      };

      buttons.forEach(btn => {
        btn.addEventListener('click', async () => {
          const val = btn.dataset.copy || '';
          const label = btn.dataset.copyLabel || '联系方式';
          if (!val) return;
          try {
            if (navigator.clipboard && navigator.clipboard.writeText) {
              await navigator.clipboard.writeText(val);
            } else {
              const ta = document.createElement('textarea');
              ta.value = val;
              ta.style.cssText = 'position:fixed;opacity:0';
              document.body.appendChild(ta);
              ta.select();
              document.execCommand('copy');
              ta.remove();
            }
            showToast(`已复制${label}：${val}`);
          } catch {
            showToast(`${label}：${val}`);
          }
        });
      });
    },
  };
}
