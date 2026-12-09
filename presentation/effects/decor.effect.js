/**
 * 外观层微服务 · 轻量纯 CSS 氛围装饰层 (Pure-CSS Ambient Decor Effect)
 * 职责：读取页面按卷摇树裁剪的 #decor-motifs SVG 清单，在视口四周留白处确定性布置少量装饰元素，
 *      动画完全交由 CSS @keyframes 驱动：
 *      - 零滚动监听、零 rAF 视差、零数百次碰撞布局测量、零主线程负担。
 */

const hash = s => [...s].reduce((h, c) => Math.imul(h ^ c.charCodeAt(0), 16777619), 2166136261) >>> 0;
const makeRng = seed => () => {
  seed |= 0;
  seed = (seed + 0x6D2B79F5) | 0;
  let t = Math.imul(seed ^ (seed >>> 15), 1 | seed);
  t = (t + Math.imul(t ^ (t >>> 7), 61 | t)) ^ t;
  return ((t ^ (t >>> 14)) >>> 0) / 4294967296;
};

// 固定留白锚点（左右边缘与上下角落，避开正中主体阅读区）
const SLOTS = [
  [4, 14], [91, 16],
  [3, 34], [93, 38],
  [5, 56], [92, 60],
  [4, 78], [91, 82],
  [14, 24], [84, 28],
  [13, 68], [85, 72],
];

export function createDecorEffect() {
  return {
    name: 'decor',
    init() {
      const manifestEl = document.getElementById('decor-motifs');
      if (!manifestEl) return;

      let motifs;
      try {
        motifs = JSON.parse(manifestEl.textContent || '{}');
      } catch {
        return;
      }

      const kinds = Object.keys(motifs);
      if (!kinds.length) return;

      const variants = k => [].concat(motifs[k].svg);

      const defs = document.createElementNS('http://www.w3.org/2000/svg', 'svg');
      defs.setAttribute('aria-hidden', 'true');
      defs.style.cssText = 'position:absolute;width:0;height:0;overflow:hidden';
      defs.innerHTML = kinds
        .map(k => variants(k).map((v, i) => `<symbol id="dc-${k}-${i}" viewBox="0 0 100 100">${v}</symbol>`).join(''))
        .join('');
      document.body.prepend(defs);

      const layer = document.createElement('div');
      layer.className = 'decor';
      layer.setAttribute('aria-hidden', 'true');

      const rand = makeRng(hash(location.pathname));
      const wide = innerWidth >= 1024;
      const count = wide ? SLOTS.length : 8;
      const totalW = kinds.reduce((s, k) => s + (motifs[k].w || 1), 0);
      const pickKind = () => {
        let t = rand() * totalW;
        for (const k of kinds) {
          t -= (motifs[k].w || 1);
          if (t <= 0) return k;
        }
        return kinds[0];
      };

      const html = [];
      for (let i = 0; i < count; i++) {
        const k = pickKind();
        const m = motifs[k];
        const v = Math.floor(rand() * variants(k).length);
        const [bx, by] = SLOTS[i];
        const x = Math.max(1, Math.min(95, bx + (rand() - 0.5) * 4));
        const y = Math.max(8, Math.min(90, by + (rand() - 0.5) * 6));
        const baseSize = m.size ? (m.size[0] + rand() * (m.size[1] - m.size[0])) : 32;
        const size = Math.round(Math.min(wide ? 58 : 38, baseSize * (wide ? 1.15 : 0.85)));
        const rot = Math.round((rand() - 0.5) * 50);
        const dur = (7 + rand() * 7).toFixed(1);
        const delay = (-rand() * 10).toFixed(1);
        const alpha = Math.min(0.42, (m.a || 0.25) * 0.82).toFixed(2);
        const anim = m.move === 'sway' ? 'dc--sway' : m.move === 'breathe' ? 'dc--breathe' : 'dc--float';

        html.push(
          `<i class="dc ${anim}" style="left:${x.toFixed(1)}%;top:${y.toFixed(1)}%;width:${size}px;height:${size}px;--a:${alpha};--r:${rot}deg;--d:${dur}s;--dl:${delay}s"><svg><use href="#dc-${k}-${v}"/></svg></i>`
        );
      }

      layer.innerHTML = html.join('');
      document.body.prepend(layer);
    },
  };
}
