/**
 * 应用层微服务 · 渐进式图片加载与预热服务 (Media Loader Service)
 * 职责：
 *   1. 首屏及视口附近缩略图异步预解码（warmDecode），消除滑入瞬间的解码白屏；
 *   2. 桌面端页面静止后按需后台解码并无缝替换为 2400px 原图，一旦重新滚动立刻让路；
 *   3. 长截图 / 打印模式下自动全量拉取所有原图；
 *   4. 悬停上下卷链接时预取相邻卷册 HTML，实现翻卷零等待。
 */

export function createMediaLoaderService({ bus, scheduler }) {
  return {
    name: 'media-loader',
    init() {
      let plates = [];
      let upgrading = false;

      const isNear = (p, y, vh, before = 1.6, after = 0.5) => {
        const top = p.top - y;
        return top < vh * before && top + p.h > -vh * after;
      };

      const warmDecode = (limit = 3) => {
        const { y, vh } = scheduler.state;
        let count = 0;
        for (let i = 0; i < plates.length; i++) {
          const p = plates[i];
          if (!p.decoded && p.img && isNear(p, y, vh, 1.9, 0.4)) {
            p.decoded = true;
            p.img.loading = 'eager';
            if (p.img.decode) p.img.decode().catch(() => {});
            if (p.glow) {
              p.glow.loading = 'eager';
              if (p.glow.decode) p.glow.decode().catch(() => {});
            }
            if (++count >= limit) break;
          }
        }
      };

      const upgradeFullRes = () => {
        if (upgrading || scheduler.state.vw < 768 || scheduler.isScrolling()) return;
        const { y, vh } = scheduler.state;
        const next = plates.find(p => p.img && p.img.dataset.full && !p.full && isNear(p, y, vh, 1.4, 0.5));
        if (!next) return;

        upgrading = true;
        const hi = new Image();
        hi.decoding = 'async';
        hi.src = next.img.dataset.full;

        const swap = () => {
          if (scheduler.isScrolling()) {
            setTimeout(swap, 360);
            return;
          }
          next.img.src = hi.src;
          next.full = true;
          upgrading = false;
          setTimeout(() => {
            if (!scheduler.isScrolling()) upgradeFullRes();
          }, 160);
        };

        (hi.decode ? hi.decode() : new Promise(r => { hi.onload = r; hi.onerror = r; }))
          .then(swap, () => { next.full = true; upgrading = false; });
      };

      const fetchAllForCapture = () => {
        const lazy = [...document.querySelectorAll('img[loading="lazy"], img[data-full]')];
        const step = () => {
          const img = lazy.shift();
          if (!img) return;
          if (img.dataset.full) {
            img.src = img.dataset.full;
            delete img.dataset.full;
          }
          img.loading = 'eager';
          if (img.complete) step();
          else {
            img.addEventListener('load', step, { once: true });
            img.addEventListener('error', step, { once: true });
          }
        };
        step();
      };

      // Prefetch adjacent volume links on hover/focus
      const prefetched = new Set();
      document.querySelectorAll('.vols__item').forEach(a => {
        const warm = () => {
          const href = a.getAttribute('href');
          if (!href || prefetched.has(href)) return;
          prefetched.add(href);
          const link = document.createElement('link');
          link.rel = 'prefetch';
          link.as = 'document';
          link.href = href;
          document.head.appendChild(link);
        };
        a.addEventListener('pointerenter', warm, { once: true });
        a.addEventListener('focus', warm, { once: true });
      });

      bus.on('plates:measured', ({ plates: list }) => {
        plates = list;
        warmDecode(3);
      });

      bus.on('scroll:idle', () => {
        warmDecode(2);
        upgradeFullRes();
      });

      bus.on('mode:still', ({ still }) => {
        if (still) fetchAllForCapture();
      });

      addEventListener('load', () => {
        warmDecode(4);
        if (scheduler.isStill()) fetchAllForCapture();
        else setTimeout(upgradeFullRes, 900);
      }, { once: true });
    },
  };
}
