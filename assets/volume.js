(() => {
'use strict';
const __mods = {
  "app/runtime/kernel/bus.js": (__exp, __req) => {
function createEventBus() {
  const listeners = new Map();

  function on(event, handler) {
    let set = listeners.get(event);
    if (!set) {
      set = new Set();
      listeners.set(event, set);
    }
    set.add(handler);
    return () => set.delete(handler);
  }

  function emit(event, payload) {
    const set = listeners.get(event);
    if (!set || !set.size) return;
    for (const handler of set) {
      try {
        handler(payload);
      } catch (err) {
        if (typeof console !== 'undefined' && console.error) {
          console.error(`[bus:${event}]`, err);
        }
      }
    }
  }

  function clear() {
    listeners.clear();
  }

  return { on, emit, clear };
}

__exp.createEventBus = createEventBus;
  },
  "app/runtime/kernel/registry.js": (__exp, __req) => {
const { createEventBus } = __req("app/runtime/kernel/bus.js");
function bootPage(factories = []) {
  const bus = createEventBus();
  const ctx = { bus };
  const active = [];

  document.documentElement.classList.add('js');

  for (let i = 0; i < factories.length; i++) {
    try {
      const mod = factories[i](ctx);
      if (mod && typeof mod.init === 'function') {
        mod.init();
        active.push(mod.name || `service-${i}`);
      }
    } catch (err) {
      if (typeof console !== 'undefined' && console.error) {
        console.error('[registry] service init failed:', err);
      }
    }
  }

  return { bus, active };
}

__exp.bootPage = bootPage;
  },
  "app/runtime/services/plate-deck.service.js": (__exp, __req) => {
function createPlateDeckService({ bus }) {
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

__exp.createPlateDeckService = createPlateDeckService;
  },
  "app/runtime/services/navbar.service.js": (__exp, __req) => {
function createNavbarService({ bus }) {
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

__exp.createNavbarService = createNavbarService;
  },
  "app/runtime/services/lightbox.service.js": (__exp, __req) => {
function createLightboxService() {
  return {
    name: 'lightbox',
    init() {
      const lb = document.querySelector('.lb');
      if (!lb) return;

      const lbImg = lb.querySelector('img');
      const lbTitle = lb.querySelector('.lb__t');
      const lbCount = lb.querySelector('.lb__count');

      const items = [...document.querySelectorAll('button.plate__frame')].map(trigger => {
        const img = trigger.querySelector('img');
        const sm = img.getAttribute('src');
        return {
          sm,
          full: img.dataset.full || sm,
          alt: img.alt,
          t: trigger.dataset.title || '',
          trigger,
        };
      });
      if (!items.length) return;

      const preloaded = new Set();
      let at = 0;
      let opener = null;
      let swapTimer = 0;
      let loadToken = 0;

      const preloadAdjacent = idx => {
        [-1, 1].forEach(offset => {
          const item = items[(idx + offset + items.length) % items.length];
          if (!item || !item.full || preloaded.has(item.full)) return;
          preloaded.add(item.full);
          const img = new Image();
          img.decoding = 'async';
          img.src = item.full;
          if (img.decode) img.decode().catch(() => {});
        });
      };

      const render = i => {
        clearTimeout(swapTimer);
        const token = ++loadToken;
        at = (i + items.length) % items.length;
        const it = items[at];

        const apply = () => {
          if (token !== loadToken) return;
          lbImg.alt = it.alt;
          lbTitle.textContent = it.t;
          lbTitle.hidden = !it.t;
          lbCount.textContent = `${at + 1} / ${items.length}`;
          lbImg.src = it.sm;
          lbImg.classList.remove('is-swap');

          if (it.full && it.full !== it.sm) {
            const hi = new Image();
            hi.decoding = 'async';
            hi.src = it.full;
            (hi.decode ? hi.decode() : new Promise(r => { hi.onload = r; hi.onerror = r; }))
              .then(() => {
                if (token === loadToken && lb.open) {
                  lbImg.src = it.full;
                  preloaded.add(it.full);
                  preloadAdjacent(at);
                }
              })
              .catch(() => {});
          } else {
            preloadAdjacent(at);
          }
        };

        if (lb.open) {
          lbImg.classList.add('is-swap');
          swapTimer = setTimeout(apply, 110);
        } else {
          apply();
        }
      };

      items.forEach((it, idx) => {
        it.trigger.addEventListener('click', () => {
          opener = it.trigger;
          render(idx);
          lb.showModal();
          document.body.style.overflow = 'hidden';
        });
      });

      lb.addEventListener('close', () => {
        clearTimeout(swapTimer);
        loadToken++;
        document.body.style.overflow = '';
        if (opener) opener.focus({ preventScroll: true });
      });

      lb.querySelector('.lb__prev')?.addEventListener('click', () => render(at - 1));
      lb.querySelector('.lb__next')?.addEventListener('click', () => render(at + 1));
      lb.querySelector('.lb__close')?.addEventListener('click', () => lb.close());
      lb.addEventListener('click', e => { if (e.target === lb) lb.close(); });
      lb.addEventListener('keydown', e => {
        if (e.key === 'ArrowLeft') render(at - 1);
        if (e.key === 'ArrowRight') render(at + 1);
      });

      let sx = null;
      let sy = null;
      lb.addEventListener('touchstart', e => {
        sx = e.touches[0].clientX;
        sy = e.touches[0].clientY;
      }, { passive: true });
      lb.addEventListener('touchend', e => {
        if (sx === null) return;
        const dx = e.changedTouches[0].clientX - sx;
        const dy = e.changedTouches[0].clientY - sy;
        sx = null;
        if (Math.abs(dx) > 50 && Math.abs(dx) > Math.abs(dy)) render(at + (dx < 0 ? 1 : -1));
        else if (dy > 90) lb.close();
      });
    },
  };
}

__exp.createLightboxService = createLightboxService;
  },
  "app/runtime/services/prefetch.service.js": (__exp, __req) => {
function createPrefetchService() {
  return {
    name: 'prefetch',
    init() {
      const seen = new Set();
      document.querySelectorAll('.vols__item').forEach(a => {
        const warm = () => {
          const href = a.getAttribute('href');
          if (!href || seen.has(href)) return;
          seen.add(href);
          const link = document.createElement('link');
          link.rel = 'prefetch';
          link.as = 'document';
          link.href = href;
          document.head.appendChild(link);
        };
        a.addEventListener('pointerenter', warm, { once: true });
        a.addEventListener('focus', warm, { once: true });
      });
    },
  };
}

__exp.createPrefetchService = createPrefetchService;
  },
  "presentation/effects/ambient-light.effect.js": (__exp, __req) => {
function createAmbientLightEffect({ bus }) {
  return {
    name: 'ambient-light',
    init() {
      const root = document.documentElement;
      const themeMeta = document.querySelector('meta[name="theme-color"]');
      let lastHex = themeMeta ? themeMeta.content : '';

      const applyColor = hex => {
        if (!hex || hex === lastHex) return;
        lastHex = hex;
        root.style.setProperty('--ambient-bg', hex);
        root.style.backgroundColor = hex;
        document.body.style.backgroundColor = hex;
        if (themeMeta) themeMeta.content = hex;
      };

      bus.on('plate:active', ({ light }) => {
        if (light) applyColor(light);
      });
    },
  };
}

__exp.createAmbientLightEffect = createAmbientLightEffect;
  },
  "presentation/effects/decor.effect.js": (__exp, __req) => {
const hash = s => [...s].reduce((h, c) => Math.imul(h ^ c.charCodeAt(0), 16777619), 2166136261) >>> 0;
const makeRng = seed => () => {
  seed |= 0;
  seed = (seed + 0x6D2B79F5) | 0;
  let t = Math.imul(seed ^ (seed >>> 15), 1 | seed);
  t = (t + Math.imul(t ^ (t >>> 7), 61 | t)) ^ t;
  return ((t ^ (t >>> 14)) >>> 0) / 4294967296;
};

const SLOTS = [
  [4, 14], [91, 16],
  [3, 34], [93, 38],
  [5, 56], [92, 60],
  [4, 78], [91, 82],
  [14, 24], [84, 28],
  [13, 68], [85, 72],
];

function createDecorEffect() {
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

__exp.createDecorEffect = createDecorEffect;
  },
  "presentation/effects/reveal.effect.js": (__exp, __req) => {
function createRevealEffect() {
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

__exp.createRevealEffect = createRevealEffect;
  },
  "app/runtime/entries/volume.entry.js": (__exp, __req) => {
const { bootPage } = __req("app/runtime/kernel/registry.js");
const { createPlateDeckService } = __req("app/runtime/services/plate-deck.service.js");
const { createNavbarService } = __req("app/runtime/services/navbar.service.js");
const { createLightboxService } = __req("app/runtime/services/lightbox.service.js");
const { createPrefetchService } = __req("app/runtime/services/prefetch.service.js");
const { createAmbientLightEffect } = __req("presentation/effects/ambient-light.effect.js");
const { createDecorEffect } = __req("presentation/effects/decor.effect.js");
const { createRevealEffect } = __req("presentation/effects/reveal.effect.js");
bootPage([
  createPlateDeckService,
  createNavbarService,
  createLightboxService,
  createPrefetchService,
  createAmbientLightEffect,
  createDecorEffect,
  createRevealEffect,
]);
  }
};
const __cache = Object.create(null);
function __req(id) {
  if (__cache[id]) return __cache[id];
  const exp = (__cache[id] = {});
  __mods[id](exp, __req);
  return exp;
}
__req("app/runtime/entries/volume.entry.js");
})();
