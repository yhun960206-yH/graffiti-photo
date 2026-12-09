/**
 * 应用层微服务 · 顶栏导航服务 (Navbar Service)
 * 职责：监听滚动方向智能收起/唤出顶栏，监听 stack:active 更新当前张数计数。
 */

export function createNavbarService({ bus }) {
  return {
    name: 'navbar',
    init() {
      const bar = document.querySelector('[data-bar]');
      if (!bar) return;

      const countEl = bar.querySelector('[data-count]');
      const totalSuffix = countEl ? countEl.textContent.split('/')[1] : '';
      let hidden = false;
      let lastText = countEl ? countEl.textContent : '';

      bus.on('scroll:frame', ({ y, dy, vh }) => {
        if (Math.abs(dy) > 6) {
          const nextHidden = dy > 0 && y > vh * 0.5;
          if (nextHidden !== hidden) {
            hidden = nextHidden;
            bar.classList.toggle('is-hidden', hidden);
          }
        }
      });

      if (countEl) {
        bus.on('stack:active', ({ no }) => {
          const text = `${no || '01'} /${totalSuffix}`;
          if (text !== lastText) {
            lastText = text;
            countEl.textContent = text;
          }
        });
      }
    },
  };
}
