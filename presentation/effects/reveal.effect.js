/**
 * 外观层微服务 · 零拆字入场显影动效 (Clean Intersection Reveal Effect)
 * 职责：使用单个原生 IntersectionObserver 为进入视口的 [data-reveal] 模块添加 .is-in，
 *      整块柔和淡入浮现，彻底杜绝将中文拆成数十个 <span class="ch"> 的 DOM 膨胀。
 */

export function createRevealEffect() {
  return {
    name: 'reveal',
    init() {
      const targets = [...document.querySelectorAll('[data-reveal]')];
      if (!targets.length) return;

      if (typeof IntersectionObserver !== 'function') {
        targets.forEach(el => el.classList.add('is-in'));
        return;
      }

      const io = new IntersectionObserver(entries => {
        for (const e of entries) {
          if (!e.isIntersecting) continue;
          e.target.classList.add('is-in');
          io.unobserve(e.target);
        }
      }, { rootMargin: '0px 0px -8% 0px', threshold: 0.05 });

      for (const el of targets) {
        if (el.dataset.reveal === 'now') {
          requestAnimationFrame(() => el.classList.add('is-in'));
        } else {
          io.observe(el);
        }
      }
    },
  };
}
