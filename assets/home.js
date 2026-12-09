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
  "app/runtime/kernel/scheduler.js": (__exp, __req) => {
function createScheduler(bus) {
  const stillParam = new URLSearchParams(location.search).has('still');
  const captureMQ = matchMedia('(max-aspect-ratio: 1/3)');
  const printMQ = matchMedia('print');

  const state = {
    y: scrollY,
    prevY: scrollY,
    dy: 0,
    vw: innerWidth,
    vh: innerHeight,
    docH: document.documentElement.scrollHeight,
  };

  let lastScrollAt = -1e9;
  let ticking = false;
  let dirtyMeasure = true;
  let idleTimer = 0;
  let roTimer = 0;
  let deferMeasureTimer = 0;
  let resizeTimer = 0;

  const isStill = () => stillParam || captureMQ.matches || printMQ.matches;
  const isScrolling = () => performance.now() - lastScrollAt < 340;

  const scheduleIdle = fn => {
    if (typeof requestIdleCallback === 'function') {
      requestIdleCallback(() => fn(), { timeout: 600 });
    } else {
      setTimeout(fn, 48);
    }
  };

  const refreshDocHeight = () => {
    state.docH = document.documentElement.scrollHeight;
  };

  const runFrame = () => {
    ticking = false;
    if (dirtyMeasure) {
      dirtyMeasure = false;
      if (innerWidth !== state.vw || !state.vh) {
        state.vw = innerWidth;
        state.vh = innerHeight;
      }
      state.y = scrollY;
      bus.emit('layout:measure', state);
      refreshDocHeight();
      bus.emit('layout:changed', state);
    }

    const nextY = scrollY;
    state.dy = nextY - state.prevY;
    state.prevY = state.y;
    state.y = nextY;

    bus.emit('scroll:frame', state);
  };

  const requestFrame = () => {
    if (!ticking) {
      ticking = true;
      requestAnimationFrame(runFrame);
    }
  };

  const requestMeasure = (force = false) => {
    if (!force && isScrolling()) {
      clearTimeout(deferMeasureTimer);
      deferMeasureTimer = setTimeout(() => requestMeasure(false), 300);
      return;
    }
    const newH = document.documentElement.scrollHeight;
    if (!force && innerWidth === state.vw && Math.abs(newH - state.docH) < 4) return;
    dirtyMeasure = true;
    requestFrame();
  };

  function start() {
    document.documentElement.classList.add('js');

    addEventListener('scroll', () => {
      lastScrollAt = performance.now();
      requestFrame();
      clearTimeout(idleTimer);
      idleTimer = setTimeout(() => {
        state.y = scrollY;
        bus.emit('scroll:idle', state);
      }, 220);
    }, { passive: true });

    addEventListener('resize', () => {
      clearTimeout(resizeTimer);
      resizeTimer = setTimeout(() => {
        const widthChanged = innerWidth !== state.vw;
        if (widthChanged) {
          state.vw = innerWidth;
          state.vh = innerHeight;
          dirtyMeasure = true;
          requestFrame();
        }
        bus.emit('viewport:resize', { vw: innerWidth, vh: innerHeight });
      }, 80);
    }, { passive: true });

    addEventListener('load', () => {
      if (scrollY < 4) requestMeasure(false);
    }, { once: true });
    if (document.fonts && document.fonts.ready) {
      document.fonts.ready.then(() => {
        if (scrollY < 4) requestMeasure(false);
      });
    }

    if (typeof ResizeObserver === 'function') {
      new ResizeObserver(() => {

        if (innerWidth === state.vw && scrollY >= 4) return;
        clearTimeout(roTimer);
        roTimer = setTimeout(() => requestMeasure(false), 160);
      }).observe(document.body);
    }

    const onModeChange = () => {
      dirtyMeasure = true;
      bus.emit('mode:still', { still: isStill(), capture: captureMQ.matches, print: printMQ.matches });
      requestFrame();
    };
    captureMQ.addEventListener('change', onModeChange);
    printMQ.addEventListener('change', onModeChange);
    addEventListener('beforeprint', () => {
      bus.emit('mode:still', { still: true, capture: false, print: true });
    });

    runFrame();
  }

  return {
    state,
    isStill,
    isScrolling,
    scheduleIdle,
    refreshDocHeight,
    requestFrame,
    requestMeasure,
    start,
  };
}

__exp.createScheduler = createScheduler;
  },
  "app/runtime/kernel/registry.js": (__exp, __req) => {
const { createEventBus } = __req("app/runtime/kernel/bus.js");
const { createScheduler } = __req("app/runtime/kernel/scheduler.js");
function bootPage(factories = []) {
  const bus = createEventBus();
  const scheduler = createScheduler(bus);
  const ctx = { bus, scheduler };
  const active = [];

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

  scheduler.start();
  return { bus, scheduler, active };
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

__exp.createNavbarService = createNavbarService;
  },
  "app/runtime/services/directory.service.js": (__exp, __req) => {
function bindRetry(img) {
  img.addEventListener('error', () => {
    const n = Number(img.dataset.retry || 0);
    if (n < 2) {
      img.dataset.retry = String(n + 1);
      setTimeout(() => {
        img.src = img.src.split('?')[0] + '?r=' + (n + 1);
      }, 600 * (n + 1));
    }
  });
}

const prefetchedUrls = new Set();
function prefetchPage(href) {
  if (!href || prefetchedUrls.has(href)) return;
  prefetchedUrls.add(href);
  const link = document.createElement('link');
  link.rel = 'prefetch';
  link.as = 'document';
  link.href = href;
  document.head.appendChild(link);
}

function createDirectoryService({ bus, scheduler }) {
  return {
    name: 'directory',
    init() {
      const dir = document.querySelector('.dir');
      if (!dir) return;

      const heads = [...dir.querySelectorAll('button.dir__h')];

      const loadStrip = panel => {
        if (!panel) return;
        panel.querySelectorAll('img[data-src]').forEach(img => {
          bindRetry(img);
          img.src = img.dataset.src;
          img.removeAttribute('data-src');
        });
        const link = panel.querySelector('a.dir__go');
        if (link) prefetchPage(link.getAttribute('href'));
      };

      const setOpen = (btn, open) => {
        const panel = document.getElementById(btn.getAttribute('aria-controls'));
        if (!panel) return;
        btn.setAttribute('aria-expanded', String(open));
        panel.classList.toggle('is-open', open);
        panel.inert = !open;
        if (!open) return;

        loadStrip(panel);
        const lede = panel.querySelector('.dir__lede');
        if (lede) bus.emit('fx:decode', { el: lede });

        setTimeout(() => {
          const r = panel.getBoundingClientRect();
          if (r.bottom > innerHeight - 12) {
            scrollBy({
              top: r.bottom - innerHeight + 24,
              behavior: scheduler.isStill() ? 'auto' : 'smooth',
            });
          }
        }, 420);
      };

      const expandAllForCapture = () => {
        heads.forEach(btn => {
          btn.setAttribute('aria-expanded', 'true');
          const panel = document.getElementById(btn.getAttribute('aria-controls'));
          if (panel) {
            panel.classList.add('is-open');
            panel.inert = false;
            loadStrip(panel);
          }
        });
      };

      heads.forEach(btn => {
        setOpen(btn, false);
        btn.addEventListener('click', () => {
          const opening = btn.getAttribute('aria-expanded') !== 'true';
          heads.forEach(other => {
            if (other !== btn && other.getAttribute('aria-expanded') === 'true') {
              setOpen(other, false);
            }
          });
          setOpen(btn, opening);
          dir.classList.toggle('has-open', opening);
          bus.emit('directory:select', { button: opening ? btn : null });
        });

        const warm = () => loadStrip(document.getElementById(btn.getAttribute('aria-controls')));
        btn.addEventListener('pointerenter', warm, { once: true });
        btn.addEventListener('focus', warm, { once: true });
      });

      if (scheduler.isStill()) expandAllForCapture();
      bus.on('mode:still', ({ still }) => {
        if (still) expandAllForCapture();
      });
    },
  };
}

__exp.createDirectoryService = createDirectoryService;
  },
  "app/runtime/services/backdrop.service.js": (__exp, __req) => {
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

function createBackdropService({ bus }) {
  return {
    name: 'backdrop',
    init() {
      const bg = document.querySelector('.hx__bg');
      if (!bg) return;

      const baseLayer = bg.querySelector('[data-base]') || bg.querySelector('.hx__layer');
      const themeMeta = document.querySelector('meta[name="theme-color"]');
      const defaultTheme = themeMeta ? themeMeta.content : '#141416';
      const layers = new Map();
      let activeButton = null;
      let tokenSeq = 0;

      const syncSurfaceColor = color => {
        const c = color || defaultTheme;
        document.documentElement.style.backgroundColor = c;
        document.body.style.backgroundColor = color || '';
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

      bus.on('viewport:resize', () => {
        if (activeButton) show(pickForViewport(activeButton));
      });
    },
  };
}

__exp.createBackdropService = createBackdropService;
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
  "presentation/effects/text-fx.effect.js": (__exp, __req) => {
const DECODE_POOL = '一丁七万丈三上下与丑专且世丘业东丝丢两严丧个中丰串临丸丹为主丽举乃久么义之乌乍乎乏乐乔乖乘乙九也习乡书买乱乳了予争事二于云互五井亚些亡交亦产亨享京亭亮人亿什仁今介从仓他付仙代令以仪们仰仲件价任份仿企伊伍伏伐休众优伙会伞伟传伤伦伪伯估伴伸似但位低住体何余佛作你佣佩佳使来例供依侠侧侨侯侵便促俄俊俗保信修俯俱倍倒候借倦值倾假偏做停健偶偷傅傍储催傲像僧';

function splitChars(el) {
  if (el.dataset.fxSplit) return [...el.querySelectorAll('.ch')];
  const text = el.textContent;
  el.setAttribute('aria-label', text.trim());
  el.textContent = '';

  const units = [];
  for (const c of text) {
    if (units.length && /[，。、；：！？」』）》…—,.!?;:)]/.test(c)) units[units.length - 1] += c;
    else if (units.length && /[「『（《(]$/.test(units[units.length - 1])) units[units.length - 1] += c;
    else units.push(c);
  }

  const frag = document.createDocumentFragment();
  const chars = units.map((c, i) => {
    const s = document.createElement('span');
    s.className = 'ch';
    s.setAttribute('aria-hidden', 'true');
    s.textContent = c;
    s.style.setProperty('--i', i);
    frag.appendChild(s);
    return s;
  });
  el.appendChild(frag);
  el.dataset.fxSplit = '1';
  return chars;
}

function runDecode(el, { speed = 34, scramble = 5 } = {}) {
  const chars = splitChars(el);
  const finals = chars.map(c => c.dataset.c ?? (c.dataset.c = c.textContent));
  el.classList.add('is-decoding');
  let frame = 0;
  cancelAnimationFrame(el._fx);
  const t0 = performance.now();
  const rnd = () => DECODE_POOL[(Math.random() * DECODE_POOL.length) | 0];

  const step = now => {
    const k = Math.floor((now - t0) / speed);
    if (k === frame) { el._fx = requestAnimationFrame(step); return; }
    frame = k;
    let done = true;
    for (let i = 0; i < chars.length; i++) {
      const c = chars[i];
      if (/\s|[，。、；：！？·—（）《》「」]/.test(finals[i])) {
        c.textContent = finals[i];
        c.classList.add('ok');
        continue;
      }
      if (k >= i + scramble) {
        c.textContent = finals[i];
        c.classList.add('ok');
      } else {
        done = false;
        c.classList.remove('ok');
        c.textContent = (k >= i ? rnd() : '　') + finals[i].slice(1);
      }
    }
    if (done) el.classList.remove('is-decoding');
    else el._fx = requestAnimationFrame(step);
  };
  el._fx = requestAnimationFrame(step);
}

function createTextFxEffect({ bus, scheduler }) {
  return {
    name: 'text-fx',
    init() {
      if (scheduler.isStill()) return;
      document.documentElement.classList.add('fx');

      const play = el => {
        const delay = parseFloat(el.dataset.fxDelay) || 0;
        setTimeout(() => {
          el.classList.add('is-in');
          setTimeout(() => el.classList.add('is-done'), 1200);
        }, delay);
      };

      const io = new IntersectionObserver(entries => {
        for (let i = 0; i < entries.length; i++) {
          const e = entries[i];
          if (e.isIntersecting) {
            play(e.target);
            io.unobserve(e.target);
          }
        }
      }, { rootMargin: '0px 0px -12% 0px' });

      for (const el of document.querySelectorAll('[data-fx="tale"]')) {
        el.style.setProperty('--n', splitChars(el).length);
      }

      const vh = scheduler.state.vh;
      for (const el of document.querySelectorAll('[data-fx="ink"], [data-fx="rise"]')) {
        splitChars(el);
        const r = el.getBoundingClientRect();
        if (el.dataset.fx === 'ink' || r.top < vh) requestAnimationFrame(() => play(el));
        else io.observe(el);
      }

      bus.on('fx:decode', ({ el, opts }) => {
        if (!el || scheduler.isStill()) return;
        runDecode(el, opts);
      });
    },
  };
}

__exp.createTextFxEffect = createTextFxEffect;
  },
  "presentation/effects/decor-engine.effect.js": (__exp, __req) => {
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

function createDecorEngineEffect({ bus, scheduler }) {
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

__exp.createDecorEngineEffect = createDecorEngineEffect;
  },
  "app/runtime/entries/home.entry.js": (__exp, __req) => {
const { bootPage } = __req("app/runtime/kernel/registry.js");
const { createNavbarService } = __req("app/runtime/services/navbar.service.js");
const { createDirectoryService } = __req("app/runtime/services/directory.service.js");
const { createBackdropService } = __req("app/runtime/services/backdrop.service.js");
const { createContactService } = __req("app/runtime/services/contact.service.js");
const { createTextFxEffect } = __req("presentation/effects/text-fx.effect.js");
const { createDecorEngineEffect } = __req("presentation/effects/decor-engine.effect.js");
bootPage([
  createNavbarService,
  createDirectoryService,
  createBackdropService,
  createContactService,
  createTextFxEffect,
  createDecorEngineEffect,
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
__req("app/runtime/entries/home.entry.js");
})();
