/**
 * 应用层微服务 · 原生观察器卡片堆叠状态服务 (IntersectionObserver Plate Deck Service)
 * 职责：
 *   - 使用单个原生 IntersectionObserver 监听视口中央阅读带（38%–54%），
 *     零 scroll 监听、零 rAF 逐帧计算、零 getBoundingClientRect、零 .is-measuring；
 *   - 仅在“当前阅读照片索引”实际变化时，更新相邻 2–3 张已吸顶退后卡片的状态类
 *     （is-covered / is-deep / is-buried），并广播一次 plate:active 事件供顶栏与环境色消费；
 *   - 针对不支持 CSS Scroll-Driven Animations 的旧浏览器，使用单次 IntersectionObserver 为封面提供模糊降级。
 */

export function createPlateDeckService({ bus }) {
  return {
    name: 'plate-deck',
    init() {
      const plates = [...document.querySelectorAll('#plates > .plate')];
      if (!plates.length) return;

      const coverLight = document.body.dataset.coverLight || document.querySelector('meta[name="theme-color"]')?.content || '';
      const indexOf = new Map(plates.map((el, i) => [el, i]));
      const inBand = new Set();
      let activeIdx = -1;

      const applyDepth = nextIdx => {
        if (nextIdx === activeIdx) return;
        const prevIdx = activeIdx;
        activeIdx = nextIdx;

        // 仅遍历新旧窗口覆盖的极少卡片，零全表 DOM 扫描
        const lo = Math.max(0, Math.min(prevIdx, nextIdx) - 4);
        const hi = Math.min(plates.length - 1, Math.max(prevIdx, nextIdx) + 1);
        for (let i = lo; i <= hi; i++) {
          const cl = plates[i].classList;
          const depth = nextIdx >= 0 ? nextIdx - i : 0;
          cl.toggle('is-covered', depth === 1);
          cl.toggle('is-deep', depth === 2);
          cl.toggle('is-buried', depth >= 3);
        }

        if (nextIdx < 0) {
          bus.emit('plate:active', { index: -1, no: '01', light: coverLight });
          return;
        }

        const cur = plates[nextIdx];
        let no = cur.dataset.no || '';
        if (!no) {
          for (let i = nextIdx - 1; i >= 0; i--) {
            if (plates[i].dataset.no) { no = plates[i].dataset.no; break; }
          }
        }
        bus.emit('plate:active', {
          index: nextIdx,
          no: no || '01',
          light: cur.dataset.light || coverLight,
        });
      };

      if (typeof IntersectionObserver === 'function') {
        const deckIO = new IntersectionObserver(entries => {
          for (const e of entries) {
            const idx = indexOf.get(e.target);
            if (idx === undefined) continue;
            if (e.isIntersecting) inBand.add(idx);
            else inBand.delete(idx);
          }
          let maxIdx = -1;
          for (const idx of inBand) {
            if (idx > maxIdx) maxIdx = idx;
          }
          applyDepth(maxIdx);
        }, {
          rootMargin: '-38% 0px -46% 0px',
          threshold: 0,
        });

        for (const el of plates) deckIO.observe(el);

        // 旧浏览器封面模糊降级（支持 animation-timeline: view() 的现代浏览器 100% 由纯 CSS GPU 驱动）
        const supportsScrollAnim = typeof CSS !== 'undefined' && CSS.supports && CSS.supports('animation-timeline: view()');
        const cv = document.querySelector('.cv');
        if (cv && !supportsScrollAnim) {
          const cvIO = new IntersectionObserver(entries => {
            const e = entries[0];
            if (e) cv.classList.toggle('is-scrolled', !e.isIntersecting);
          }, { threshold: 0.45 });
          cvIO.observe(cv);
        }
      }
    },
  };
}
