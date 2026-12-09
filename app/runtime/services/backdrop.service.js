/**
 * 应用层微服务 · 首页自适应封面背景服务 (Adaptive Backdrop Service)
 * 职责：监听 directory:select 与窗口方向变化，按宽高比自动挑选横图/竖图或无缝延展构图，
 *      并同步更新 html / body / --ambient-bg / theme-color 保持顶底无缝。
 */

function pickForViewport(btn) {
  const winR = innerWidth / Math.max(1, innerHeight);
  const isPort = winR < 1;
  const src = (isPort && btn.dataset.bgM) ? btn.dataset.bgM : btn.dataset.bg;
  const pos = (isPort && btn.dataset.posM) ? btn.dataset.posM : btn.dataset.pos;
  const light = (isPort && btn.dataset.lightM) ? btn.dataset.lightM : btn.dataset.light;
  const ar = parseFloat((isPort && btn.dataset.arM) ? btn.dataset.arM : btn.dataset.ar) || (isPort ? 0.67 : 1.5);
  const rawFit = (isPort && btn.dataset.fitM) ? btn.dataset.fitM : (btn.dataset.fit || 'cover');
  const edge = ((isPort && btn.dataset.edgeM) ? btn.dataset.edgeM : (btn.dataset.edge || '')).split(',').filter(Boolean);

  let fit = 'cover';
  if (rawFit === 'right' && winR > ar * 1.08) fit = 'right';
  else if (rawFit === 'top' && ar > winR * 1.15) fit = 'top';

  return { src, pos, light, ar, fit, edge };
}

function applyLayerStyle(layer, img, picked) {
  layer.classList.toggle('hx__layer--right', picked.fit === 'right');
  layer.classList.toggle('hx__layer--top', picked.fit === 'top');
  const trueAr = (img.naturalWidth && img.naturalHeight) ? (img.naturalWidth / img.naturalHeight) : picked.ar;
  layer.style.setProperty('--ar', trueAr.toFixed(4));
  const fallback = picked.light || '#141416';
  layer.style.setProperty('--base', fallback);
  layer.style.setProperty('--e1', picked.edge[0] || fallback);
  layer.style.setProperty('--e2', picked.edge[1] || picked.edge[0] || fallback);
  layer.style.setProperty('--e3', picked.edge[2] || picked.edge[1] || picked.edge[0] || fallback);
  img.style.objectPosition = picked.fit === 'cover' ? (picked.pos || '50% 50%') : '';
}

export function createBackdropService({ bus }) {
  return {
    name: 'backdrop',
    init() {
      const bg = document.querySelector('.hx__bg');
      if (!bg) return;

      const root = document.documentElement;
      const baseLayer = bg.querySelector('[data-base]') || bg.querySelector('.hx__layer');
      const themeMeta = document.querySelector('meta[name="theme-color"]');
      const defaultTheme = themeMeta ? themeMeta.content : '#141416';
      const layers = new Map();
      let activeButton = null;
      let tokenSeq = 0;
      let resizeTimer = 0;

      const syncSurfaceColor = color => {
        const c = color || defaultTheme;
        root.style.setProperty('--ambient-bg', c);
        root.style.backgroundColor = c;
        document.body.style.backgroundColor = c;
        if (themeMeta && c) themeMeta.content = c;
      };

      const show = picked => {
        const token = ++tokenSeq;
        if (!picked) {
          bg.querySelectorAll('.hx__layer').forEach(el => el.classList.toggle('is-on', el === baseLayer));
          bg.classList.remove('is-right', 'is-top');
          syncSurfaceColor('');
          return;
        }

        syncSurfaceColor(picked.light || '');

        let entry = layers.get(picked.src);
        if (!entry) {
          const layer = document.createElement('div');
          layer.className = 'hx__layer';
          const img = new Image();
          img.alt = '';
          img.decoding = 'async';
          img.addEventListener('error', () => {
            const n = Number(img.dataset.retry || 0);
            if (n < 2) {
              img.dataset.retry = String(n + 1);
              setTimeout(() => { img.src = picked.src + '?r=' + (n + 1); }, 600 * (n + 1));
            }
          });
          img.src = picked.src;
          layer.appendChild(img);
          bg.appendChild(layer);
          entry = { layer, img };
          layers.set(picked.src, entry);
          img.addEventListener('load', () => {
            if (img.naturalWidth && img.naturalHeight) {
              layer.style.setProperty('--ar', (img.naturalWidth / img.naturalHeight).toFixed(4));
            }
          }, { once: true });
        }

        const { layer, img } = entry;
        applyLayerStyle(layer, img, picked);

        const activate = () => {
          if (token !== tokenSeq) return;
          bg.querySelectorAll('.hx__layer').forEach(el => el.classList.toggle('is-on', el === layer));
          bg.classList.toggle('is-right', picked.fit === 'right');
          bg.classList.toggle('is-top', picked.fit === 'top');
        };

        if (img.complete && img.naturalWidth) requestAnimationFrame(activate);
        else img.addEventListener('load', activate, { once: true });
      };

      bus.on('directory:select', ({ button }) => {
        activeButton = button || null;
        show(activeButton ? pickForViewport(activeButton) : null);
      });

      addEventListener('resize', () => {
        if (!activeButton) return;
        clearTimeout(resizeTimer);
        resizeTimer = setTimeout(() => {
          if (activeButton) show(pickForViewport(activeButton));
        }, 120);
      }, { passive: true });
    },
  };
}
