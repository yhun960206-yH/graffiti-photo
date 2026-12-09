/**
 * 应用层微服务 · 原生大图灯箱服务 (Lightbox Service)
 * 职责：
 *   - 即时展示已解码缩略图 → 后台异步解码替换为 2400px 原图（零白屏闪烁）；
 *   - 自动静默预热相邻 ±1 张原图，左右切图零延迟；
 *   - 支持键盘（← / → / Esc）、点击遮罩关闭、移动端左右划动切图与下拉关闭。
 */

export function createLightboxService() {
  return {
    name: 'lightbox',
    init() {
      const lb = document.querySelector('.lb');
      if (!lb) return;

      const lbImg = lb.querySelector('img');
      const lbTitle = lb.querySelector('.lb__t');
      const lbCount = lb.querySelector('.lb__count');

      const items = [...document.querySelectorAll('button.plate__frame')].map(trigger => {
        const img = trigger.querySelector('img');
        const sm = img.getAttribute('src');
        return {
          sm,
          full: img.dataset.full || sm,
          alt: img.alt,
          t: trigger.dataset.title || '',
          trigger,
        };
      });
      if (!items.length) return;

      const preloaded = new Set();
      let at = 0;
      let opener = null;
      let swapTimer = 0;
      let loadToken = 0;

      const preloadAdjacent = idx => {
        [-1, 1].forEach(offset => {
          const item = items[(idx + offset + items.length) % items.length];
          if (!item || !item.full || preloaded.has(item.full)) return;
          preloaded.add(item.full);
          const img = new Image();
          img.decoding = 'async';
          img.src = item.full;
          if (img.decode) img.decode().catch(() => {});
        });
      };

      const render = i => {
        clearTimeout(swapTimer);
        const token = ++loadToken;
        at = (i + items.length) % items.length;
        const it = items[at];

        const apply = () => {
          if (token !== loadToken) return;
          lbImg.alt = it.alt;
          lbTitle.textContent = it.t;
          lbTitle.hidden = !it.t;
          lbCount.textContent = `${at + 1} / ${items.length}`;
          lbImg.src = it.sm;
          lbImg.classList.remove('is-swap');

          if (it.full && it.full !== it.sm) {
            const hi = new Image();
            hi.decoding = 'async';
            hi.src = it.full;
            (hi.decode ? hi.decode() : new Promise(r => { hi.onload = r; hi.onerror = r; }))
              .then(() => {
                if (token === loadToken && lb.open) {
                  lbImg.src = it.full;
                  preloaded.add(it.full);
                  preloadAdjacent(at);
                }
              })
              .catch(() => {});
          } else {
            preloadAdjacent(at);
          }
        };

        if (lb.open) {
          lbImg.classList.add('is-swap');
          swapTimer = setTimeout(apply, 110);
        } else {
          apply();
        }
      };

      items.forEach((it, idx) => {
        it.trigger.addEventListener('click', () => {
          opener = it.trigger;
          render(idx);
          lb.showModal();
          document.body.style.overflow = 'hidden';
        });
      });

      lb.addEventListener('close', () => {
        clearTimeout(swapTimer);
        loadToken++;
        document.body.style.overflow = '';
        if (opener) opener.focus({ preventScroll: true });
      });

      lb.querySelector('.lb__prev')?.addEventListener('click', () => render(at - 1));
      lb.querySelector('.lb__next')?.addEventListener('click', () => render(at + 1));
      lb.querySelector('.lb__close')?.addEventListener('click', () => lb.close());
      lb.addEventListener('click', e => { if (e.target === lb) lb.close(); });
      lb.addEventListener('keydown', e => {
        if (e.key === 'ArrowLeft') render(at - 1);
        if (e.key === 'ArrowRight') render(at + 1);
      });

      let sx = null;
      let sy = null;
      lb.addEventListener('touchstart', e => {
        sx = e.touches[0].clientX;
        sy = e.touches[0].clientY;
      }, { passive: true });
      lb.addEventListener('touchend', e => {
        if (sx === null) return;
        const dx = e.changedTouches[0].clientX - sx;
        const dy = e.changedTouches[0].clientY - sy;
        sx = null;
        if (Math.abs(dx) > 50 && Math.abs(dx) > Math.abs(dy)) render(at + (dx < 0 ? 1 : -1));
        else if (dy > 90) lb.close();
      });
    },
  };
}
