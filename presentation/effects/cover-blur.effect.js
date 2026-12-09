/**
 * 外观层微服务 · 封面滚出模糊过渡 (Cover Blur Effect)
 * 职责：滚动离开封面时平滑叠加预烘焙模糊层 blur-NN.webp 并淡出竖排标题；
 *      滚过封面后零 CPU 开销。
 */

const clamp = (v, a = 0, b = 1) => (v < a ? a : v > b ? b : v);

export function createCoverBlurEffect({ bus, scheduler }) {
  return {
    name: 'cover-blur',
    init() {
      const cvEl = document.querySelector('.cv');
      const cvImg = document.querySelector('.cv__img');
      if (!cvImg) return;

      const cvBlur = document.querySelector('.cv__blur');
      const cvTitle = document.querySelector('.cv__t');
      let span = 0;
      let lastProg = -1;

      const measure = () => {
        span = cvImg
          ? Math.max(220, cvImg.getBoundingClientRect().height * 0.65)
          : (cvEl ? Math.max(260, cvEl.getBoundingClientRect().height * 0.82) : 320);
        lastProg = -1;
      };

      const render = ({ y, vh }) => {
        if (scheduler.isStill()) {
          if (lastProg !== 0) {
            lastProg = 0;
            if (cvBlur) cvBlur.style.opacity = '0';
            if (cvTitle) cvTitle.style.opacity = '1';
          }
          return;
        }
        const s = span || Math.max(220, vh * 0.52);
        const t = clamp(y / s, 0, 1);
        if (t === lastProg) return;
        lastProg = t;
        if (cvBlur) cvBlur.style.opacity = clamp(t * 1.35, 0, 0.82).toFixed(3);
        if (cvTitle) cvTitle.style.opacity = clamp(1 - t * 1.15, 0, 1).toFixed(3);
      };

      bus.on('layout:measure', measure);
      bus.on('scroll:frame', render);
      bus.on('mode:still', () => render(scheduler.state));
    },
  };
}
