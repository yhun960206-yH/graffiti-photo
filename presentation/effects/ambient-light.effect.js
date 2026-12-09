/**
 * 外观层微服务 · 零全页重绘环境透光引擎 (Ambient Light Effect)
 * 优化说明：
 *   - 交互浏览时：在固定视口大小的 .ambient 图层上按当前滚动位置二分插值 RGB 色值，
 *     彻底消除 50,000px 超长 CSS linear-gradient 带来的大瓦片光栅化与滚动掉帧；
 *   - 长截图 / 打印 / ?still 时：自动回退为整页多段静态渐变，确保长截图完整呈现每张图的底纸色。
 */

const clamp = (v, a = 0, b = 1) => (v < a ? a : v > b ? b : v);
const hexToRgb = h => [1, 3, 5].map(i => parseInt(h.slice(i, i + 2), 16));

function sampleStops(stops, y) {
  let lo = 1;
  let hi = stops.length - 1;
  while (lo < hi) {
    const mid = (lo + hi) >> 1;
    if (stops[mid][0] < y) lo = mid + 1;
    else hi = mid;
  }
  const [y0, a] = stops[lo - 1];
  const [y1, b] = stops[lo];
  const t = y1 > y0 ? clamp((y - y0) / (y1 - y0)) : 0;
  return [
    Math.round(a[0] + (b[0] - a[0]) * t),
    Math.round(a[1] + (b[1] - a[1]) * t),
    Math.round(a[2] + (b[2] - a[2]) * t),
  ];
}

export function createAmbientLightEffect({ bus, scheduler }) {
  return {
    name: 'ambient-light',
    init() {
      const rootEl = document.documentElement;
      const ambientEl = document.querySelector('.ambient');
      const barEl = document.querySelector('.bar');
      const themeMeta = document.querySelector('meta[name="theme-color"]');

      let stops = [];
      let lastKey = '';
      let lastMetaHex = '';
      let lastMetaAt = -1e9;

      const applyStaticGradient = docH => {
        if (!stops.length) return;
        const css = c => `rgb(${c[0]},${c[1]},${c[2]})`;
        document.body.style.backgroundImage = `linear-gradient(to bottom,${stops.map(([y, c]) => `${css(c)} ${Math.round(y)}px`).join(',')})`;
        document.body.style.backgroundSize = `100% ${docH}px`;
        document.body.style.backgroundRepeat = 'no-repeat';
      };

      const clearStaticGradient = () => {
        document.body.style.backgroundImage = '';
        document.body.style.backgroundSize = '';
        document.body.style.backgroundRepeat = '';
      };

      const buildStops = plates => {
        const lit = plates.filter(p => p.light);
        if (!lit.length) return;

        stops = [];
        let last = -1e9;
        for (let i = 0; i < lit.length; i++) {
          const p = lit[i];
          if (p.top - last < 60) continue;
          last = p.top;
          const c = hexToRgb(p.light);
          const hold = p.h * 0.4;
          stops.push([p.top + hold, c], [p.top + p.h - hold, c]);
        }

        const docH = scheduler.state.docH;
        stops.unshift([0, stops[0][1]]);
        stops.push([docH, stops[stops.length - 1][1]]);
        lastKey = '';

        if (scheduler.isStill()) applyStaticGradient(docH);
        else clearStaticGradient();
      };

      const update = ({ y, vh }, syncMeta = false) => {
        if (!stops.length) return;
        // 统一单一采样色：
        // - 滚动帧仅写入隔离合成层 .ambient（contain:strict，零主线程根文档重算）；
        // - 根画布 html/body、顶栏 --bar-rgb 与 theme-color 做 140ms 节流 + 停滚立即对齐，兼顾零顶部色差与零主线程卡顿。
        const c = sampleStops(stops, y + vh * 0.45);
        const key = `${c[0]},${c[1]},${c[2]}`;
        const rgbCss = `rgb(${key})`;

        if (key !== lastKey) {
          lastKey = key;
          if (ambientEl) ambientEl.style.backgroundColor = rgbCss;
        }

        const now = performance.now();
        if (syncMeta || now - lastMetaAt >= 140) {
          const hex = '#' + c.map(v => v.toString(16).padStart(2, '0')).join('');
          if (hex !== lastMetaHex) {
            lastMetaHex = hex;
            lastMetaAt = now;
            rootEl.style.backgroundColor = rgbCss;
            document.body.style.backgroundColor = rgbCss;
            if (barEl) barEl.style.setProperty('--bar-rgb', key);
            if (themeMeta) themeMeta.content = hex;
          }
        }
      };

      bus.on('plates:measured', ({ plates }) => {
        buildStops(plates);
        update(scheduler.state, true);
      });
      bus.on('scroll:frame', state => update(state, false));
      bus.on('scroll:idle', state => update(state, true));
      bus.on('mode:still', ({ still }) => {
        if (still) applyStaticGradient(scheduler.state.docH);
        else clearStaticGradient();
      });
    },
  };
}
