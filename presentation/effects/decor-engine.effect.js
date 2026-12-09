/**
 * 外观层微服务 · 背景插画视差引擎 (Decor Engine Effect)
 * 职责：消费页面按需裁剪的 SVG 素材清单，避让图片与文字确定性排布，
 *      接入统一调度器实现 4 层景深 GPU 视差与视口内动画按需激活。
 */

const MOVE = {
  fall: [11, 18, 'normal'],
  drift: [13, 20, 'normal'],
  rise: [7, 12, 'normal'],
  tumble: [9, 16, 'alternate'],
  bob: [4, 7, 'alternate'],
  sway: [5, 8, 'alternate'],
  breathe: [6, 11, 'alternate'],
  glide: [14, 22, 'alternate'],
};

const seedOf = s => [...s].reduce((h, c) => Math.imul(h ^ c.charCodeAt(0), 16777619), 2166136261) >>> 0;
const createRng = seed => () => {
  seed |= 0;
  seed = (seed + 0x6D2B79F5) | 0;
  let t = Math.imul(seed ^ (seed >>> 15), 1 | seed);
  t = (t + Math.imul(t ^ (t >>> 7), 61 | t)) ^ t;
  return ((t ^ (t >>> 14)) >>> 0) / 4294967296;
};

const turnOf = p => (
  p.soft || p.m.move === 'glide'
    ? 0
    : ['fall', 'drift', 'tumble'].includes(p.m.move)
      ? p.rot % 360
      : p.sw * 0.25
);

export function createDecorEngineEffect({ bus, scheduler }) {
  return {
    name: 'decor-engine',
    init() {
      const manifestEl = document.getElementById('decor-motifs');
      if (!manifestEl) return;

      let motifs = {};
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
      document.body.prepend(layer);

      let items = [];
      let bands = [];
      let builtKey = '';
      let moving = false;
      let plateBoxes = [];

      const updateActive = (y, vh) => {
        if (scheduler.isStill()) return;
        const mid = y + vh * 0.5;
        const span = vh * 1.4;
        for (let i = 0; i < items.length; i++) {
          const it = items[i];
          const on = Math.abs(it.cy - mid) < span;
          if (on !== it.on) {
            it.on = on;
            it.el.classList.toggle('on', on);
          }
        }
      };

      const applyParallax = (y, vh, forceActive = false) => {
        if (!moving) {
          for (let i = 0; i < bands.length; i++) bands[i].el.style.transform = '';
          return;
        }
        for (let i = 0; i < bands.length; i++) {
          const b = bands[i];
          const py = y * b.k;
          if (Math.abs(py - b.y) < 0.05) continue;
          b.y = py;
          b.el.style.transform = `translate3d(0,${py.toFixed(2)}px,0)`;
        }
        if (forceActive) updateActive(y, vh);
      };

      const build = (force = false) => {
        if (scheduler.isScrolling() && !force) return;
        const { vw: W, vh, docH: H, y: Y } = scheduler.state;
        const still = scheduler.isStill();
        const key = `${W}x${Math.round(H / 40)}x${still ? 1 : 0}`;
        if (!force && key === builtKey) return;
        builtKey = key;

        moving = !still;
        layer.style.height = (moving ? vh : H) + 'px';

        const rect = (el, pad) => {
          const r = el.getBoundingClientRect();
          return r.width ? [r.left - pad, r.top + Y - pad, r.right + pad, r.bottom + Y + pad] : null;
        };

        const pRects = plateBoxes.length
          ? plateBoxes
          : [...document.querySelectorAll('.plate__frame')].map(el => rect(el, 6)).filter(Boolean);

        const blocks = [
          ...pRects,
          ...[...document.querySelectorAll('.cv__img, .hx, .bar')].map(el => rect(el, 6)).filter(Boolean),
        ];
        const words = [
          ...pRects,
          ...[...document.querySelectorAll('.vi, .vend, .vols, .foot, .dir, .cv__side, .pf__card')].map(el => rect(el, 14)).filter(Boolean),
        ];
        const hit = (list, x0, y0, x1, y1) => {
          for (let i = 0; i < list.length; i++) {
            const r = list[i];
            if (x0 < r[2] && x1 > r[0] && y0 < r[3] && y1 > r[1]) return true;
          }
          return false;
        };

        const BAND = 700;
        const seed = seedOf(location.pathname + W);
        const per = (W * BAND) / (W < 700 ? 56000 : 96000);
        const pickW = kinds.reduce((s, k) => s + motifs[k].w, 0);
        const placed = [];

        for (let b0 = 0, band = 0; b0 < H; b0 += BAND, band++) {
          const rand = createRng(seed + band * 7919);
          const pick = () => {
            let t = rand() * pickW;
            for (let i = 0; i < kinds.length; i++) {
              t -= motifs[kinds[i]].w;
              if (t <= 0) return kinds[i];
            }
            return kinds[0];
          };
          const want = Math.round(per * Math.min(1, (H - b0) / BAND));
          let got = 0;
          for (let tries = 0; got < want && tries < want * 8; tries++) {
            const k = pick();
            const m = motifs[k];
            const z = 0.55 + rand() * 0.45;
            const s = (m.size[0] + rand() * (m.size[1] - m.size[0])) * (m.soft ? 1 : 0.7 + z * 0.3) * (W >= 1024 ? 1.45 : 1);
            const x = rand() * (W - s * 0.6) - s * 0.2;
            const y = b0 + rand() * BAND - s / 2;
            const v = Math.floor(rand() * variants(k).length);
            const [d0, d1, dir] = MOVE[m.move];
            const d = d0 + rand() * (d1 - d0);
            const ph = rand();
            const rot = (rand() < 0.5 ? -1 : 1) * (90 + rand() * 270);
            const sw = (rand() - 0.5) * 60;
            const cx = x + s / 2;
            const cy = y + s / 2;
            if (y < 0 || y + s > H) continue;
            if (m.soft ? hit(blocks, cx - 4, cy - 4, cx + 4, cy + 4) : (hit(blocks, x, y, x + s, y + s) || hit(words, x, y, x + s, y + s))) continue;
            const gap = m.soft ? 0 : Math.max(60, s * 1.6);
            if (gap && placed.some(p => !p.soft && Math.hypot(p.cx - cx, p.cy - cy) < gap)) continue;
            placed.push({ k, v, m, z, s, x, y, cx, cy, soft: m.soft, d, dir, ph, rot, sw });
            got++;
          }
        }

        const BANDS = 4;
        const kOf = b => 0.2 + (1 - (0.55 + ((b + 0.5) / BANDS) * 0.45)) * 0.52;
        bands = Array.from({ length: BANDS }, (_, b) => ({ k: kOf(b), el: document.createElement('div'), y: NaN }));
        const html = bands.map(() => []);
        const bandItems = bands.map(() => []);
        items = [];

        for (let i = 0; i < placed.length; i++) {
          const p = placed[i];
          const b = Math.min(BANDS - 1, Math.floor(((p.z - 0.55) / 0.45) * BANDS));
          const k = bands[b].k;
          const top = moving ? (p.y - p.cy * (1 + k) + vh * 0.5 * (1 + k)) : p.y;
          html[b].push(
            `<i class="dc${p.soft ? ' dc--soft' : ''}" style="left:${p.x.toFixed(0)}px;top:${top.toFixed(0)}px;width:${p.s.toFixed(0)}px;height:${p.s.toFixed(0)}px;--a:${(p.m.a * (0.55 + p.z * 0.45)).toFixed(2)};--r:${turnOf(p).toFixed(0)}deg"><i class="dc__m dc--${p.m.move}${p.sw < 0 && p.m.move === 'drift' ? ' dc--alt' : ''}" style="--d:${p.d.toFixed(1)}s;--dl:-${(p.ph * p.d).toFixed(1)}s;--dir:${p.dir}"><svg><use href="#dc-${p.k}-${p.v}"/></svg></i></i>`
          );
          const item = { cy: p.cy, on: false, el: null };
          items.push(item);
          bandItems[b].push(item);
        }

        layer.textContent = '';
        for (let b = 0; b < BANDS; b++) {
          bands[b].el.className = 'decor__band';
          bands[b].el.innerHTML = html[b].join('');
          layer.appendChild(bands[b].el);
          const kids = bands[b].el.children;
          for (let j = 0; j < kids.length; j++) bandItems[b][j].el = kids[j];
        }

        applyParallax(Y, vh, true);
      };

      bus.on('plates:measured', ({ plates }) => {
        plateBoxes = plates.map(p => [p.left - 6, p.top - 6, p.right + 6, p.top + p.h + 54]);
        scheduler.scheduleIdle(() => build());
      });

      bus.on('layout:changed', () => scheduler.scheduleIdle(() => build()));
      bus.on('mode:still', () => build(true));
      bus.on('scroll:frame', ({ y, vh }) => applyParallax(y, vh, false));
      bus.on('scroll:idle', ({ y, vh }) => updateActive(y, vh));

      scheduler.scheduleIdle(() => build());
    },
  };
}
