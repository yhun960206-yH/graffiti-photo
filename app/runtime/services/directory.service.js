/**
 * 应用层微服务 · 首页目录服务 (Directory Service)
 * 职责：手风琴卷册展开/收起、缩略图按需加载与失败重试、悬停预取目标卷册页，
 *      并通过 EventBus 通知封面背景服务（directory:select）与文字解码动效（fx:decode）。
 */

function bindRetry(img) {
  img.addEventListener('error', () => {
    const n = Number(img.dataset.retry || 0);
    if (n < 2) {
      img.dataset.retry = String(n + 1);
      setTimeout(() => {
        img.src = img.src.split('?')[0] + '?r=' + (n + 1);
      }, 600 * (n + 1));
    }
  });
}

const prefetchedUrls = new Set();
function prefetchPage(href) {
  if (!href || prefetchedUrls.has(href)) return;
  prefetchedUrls.add(href);
  const link = document.createElement('link');
  link.rel = 'prefetch';
  link.as = 'document';
  link.href = href;
  document.head.appendChild(link);
}

export function createDirectoryService({ bus, scheduler }) {
  return {
    name: 'directory',
    init() {
      const dir = document.querySelector('.dir');
      if (!dir) return;

      const heads = [...dir.querySelectorAll('button.dir__h')];

      const loadStrip = panel => {
        if (!panel) return;
        panel.querySelectorAll('img[data-src]').forEach(img => {
          bindRetry(img);
          img.src = img.dataset.src;
          img.removeAttribute('data-src');
        });
        const link = panel.querySelector('a.dir__go');
        if (link) prefetchPage(link.getAttribute('href'));
      };

      const setOpen = (btn, open) => {
        const panel = document.getElementById(btn.getAttribute('aria-controls'));
        if (!panel) return;
        btn.setAttribute('aria-expanded', String(open));
        panel.classList.toggle('is-open', open);
        panel.inert = !open;
        if (!open) return;

        loadStrip(panel);
        const lede = panel.querySelector('.dir__lede');
        if (lede) bus.emit('fx:decode', { el: lede });

        setTimeout(() => {
          const r = panel.getBoundingClientRect();
          if (r.bottom > innerHeight - 12) {
            scrollBy({
              top: r.bottom - innerHeight + 24,
              behavior: scheduler.isStill() ? 'auto' : 'smooth',
            });
          }
        }, 420);
      };

      const expandAllForCapture = () => {
        heads.forEach(btn => {
          btn.setAttribute('aria-expanded', 'true');
          const panel = document.getElementById(btn.getAttribute('aria-controls'));
          if (panel) {
            panel.classList.add('is-open');
            panel.inert = false;
            loadStrip(panel);
          }
        });
      };

      heads.forEach(btn => {
        setOpen(btn, false);
        btn.addEventListener('click', () => {
          const opening = btn.getAttribute('aria-expanded') !== 'true';
          heads.forEach(other => {
            if (other !== btn && other.getAttribute('aria-expanded') === 'true') {
              setOpen(other, false);
            }
          });
          setOpen(btn, opening);
          dir.classList.toggle('has-open', opening);
          bus.emit('directory:select', { button: opening ? btn : null });
        });

        const warm = () => loadStrip(document.getElementById(btn.getAttribute('aria-controls')));
        btn.addEventListener('pointerenter', warm, { once: true });
        btn.addEventListener('focus', warm, { once: true });
      });

      if (scheduler.isStill()) expandAllForCapture();
      bus.on('mode:still', ({ still }) => {
        if (still) expandAllForCapture();
      });
    },
  };
}
