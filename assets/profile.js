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
  "app/runtime/services/contact.service.js": (__exp, __req) => {
function createContactService() {
  return {
    name: 'contact',
    init() {
      const buttons = [...document.querySelectorAll('[data-copy]')];
      if (!buttons.length) return;

      let toastEl = null;
      let hideTimer = 0;

      const showToast = msg => {
        if (!toastEl) {
          toastEl = document.createElement('div');
          toastEl.className = 'toast';
          toastEl.setAttribute('role', 'status');
          toastEl.setAttribute('aria-live', 'polite');
          document.body.appendChild(toastEl);
        }
        toastEl.textContent = msg;
        toastEl.classList.add('is-on');
        clearTimeout(hideTimer);
        hideTimer = setTimeout(() => toastEl.classList.remove('is-on'), 1800);
      };

      buttons.forEach(btn => {
        btn.addEventListener('click', async () => {
          const val = btn.dataset.copy || '';
          const label = btn.dataset.copyLabel || '联系方式';
          if (!val) return;
          try {
            if (navigator.clipboard && navigator.clipboard.writeText) {
              await navigator.clipboard.writeText(val);
            } else {
              const ta = document.createElement('textarea');
              ta.value = val;
              ta.style.cssText = 'position:fixed;opacity:0';
              document.body.appendChild(ta);
              ta.select();
              document.execCommand('copy');
              ta.remove();
            }
            showToast(`已复制${label}：${val}`);
          } catch {
            showToast(`${label}：${val}`);
          }
        });
      });
    },
  };
}

__exp.createContactService = createContactService;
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
  "app/runtime/entries/profile.entry.js": (__exp, __req) => {
const { bootPage } = __req("app/runtime/kernel/registry.js");
const { createNavbarService } = __req("app/runtime/services/navbar.service.js");
const { createContactService } = __req("app/runtime/services/contact.service.js");
const { createDecorEffect } = __req("presentation/effects/decor.effect.js");
const { createRevealEffect } = __req("presentation/effects/reveal.effect.js");
bootPage([
  createNavbarService,
  createContactService,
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
__req("app/runtime/entries/profile.entry.js");
})();
