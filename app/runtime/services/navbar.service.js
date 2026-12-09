/**
 * 应用层微服务 · 极简顶栏导航服务 (Navbar Service)
 * 职责：
 *   - 监听 plate:active 实时更新当前张数计数（零滚动轮询）；
 *   - 极轻量 passive 方向阈值切换顶栏显隐（零 rAF、零布局读取）。
 */

export function createNavbarService({ bus }) {
  return {
    name: 'navbar',
    init() {
      const bar = document.querySelector('[data-bar]');
      if (!bar) return;

      const countEl = bar.querySelector('[data-count]');
      const totalSuffix = countEl ? countEl.textContent.split('/')[1] : '';
      let lastText = countEl ? countEl.textContent : '';

      if (countEl) {
        bus.on('plate:active', ({ no }) => {
          const text = `${no || '01'} /${totalSuffix}`;
          if (text !== lastText) {
            lastText = text;
            countEl.textContent = text;
          }
        });
      }

      let lastY = scrollY;
      let hidden = false;
      addEventListener('scroll', () => {
        const y = scrollY;
        const dy = y - lastY;
        if (Math.abs(dy) < 18) return;
        lastY = y;
        const nextHidden = dy > 0 && y > 240;
        if (nextHidden !== hidden) {
          hidden = nextHidden;
          bar.classList.toggle('is-hidden', hidden);
        }
      }, { passive: true });
    },
  };
}
