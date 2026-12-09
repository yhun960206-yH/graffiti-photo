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

    addEventListener('load', () => requestMeasure(false), { once: true });
    if (document.fonts && document.fonts.ready) {
      document.fonts.ready.then(() => requestMeasure(false));
    }

    if (typeof ResizeObserver === 'function') {
      new ResizeObserver(() => {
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
  "app/runtime/services/media-loader.service.js": (__exp, __req) => {
function createMediaLoaderService({ bus, scheduler }) {
  return {
    name: 'media-loader',
    init() {
      let plates = [];
      let upgrading = false;

      const isNear = (p, y, vh, before = 1.6, after = 0.5) => {
        const top = p.top - y;
        return top < vh * before && top + p.h > -vh * after;
      };

      const warmDecode = (limit = 3) => {
        const { y, vh } = scheduler.state;
        let count = 0;
        for (let i = 0; i < plates.length; i++) {
          const p = plates[i];
          if (!p.decoded && p.img && isNear(p, y, vh, 1.9, 0.4)) {
            p.decoded = true;
            p.img.loading = 'eager';
            if (p.img.decode) p.img.decode().catch(() => {});
            if (p.glow) {
              p.glow.loading = 'eager';
              if (p.glow.decode) p.glow.decode().catch(() => {});
            }
            if (++count >= limit) break;
          }
        }
      };

      const upgradeFullRes = () => {
        if (upgrading || scheduler.state.vw < 768 || scheduler.isScrolling()) return;
        const { y, vh } = scheduler.state;
        const next = plates.find(p => p.img && p.img.dataset.full && !p.full && isNear(p, y, vh, 1.4, 0.5));
        if (!next) return;

        upgrading = true;
        const hi = new Image();
        hi.decoding = 'async';
        hi.src = next.img.dataset.full;

        const swap = () => {
          if (scheduler.isScrolling()) {
            setTimeout(swap, 360);
            return;
          }
          next.img.src = hi.src;
          next.full = true;
          upgrading = false;
          setTimeout(() => {
            if (!scheduler.isScrolling()) upgradeFullRes();
          }, 160);
        };

        (hi.decode ? hi.decode() : new Promise(r => { hi.onload = r; hi.onerror = r; }))
          .then(swap, () => { next.full = true; upgrading = false; });
      };

      const fetchAllForCapture = () => {
        const lazy = [...document.querySelectorAll('img[loading="lazy"], img[data-full]')];
        const step = () => {
          const img = lazy.shift();
          if (!img) return;
          if (img.dataset.full) {
            img.src = img.dataset.full;
            delete img.dataset.full;
          }
          img.loading = 'eager';
          if (img.complete) step();
          else {
            img.addEventListener('load', step, { once: true });
            img.addEventListener('error', step, { once: true });
          }
        };
        step();
      };

      const prefetched = new Set();
      document.querySelectorAll('.vols__item').forEach(a => {
        const warm = () => {
          const href = a.getAttribute('href');
          if (!href || prefetched.has(href)) return;
          prefetched.add(href);
          const link = document.createElement('link');
          link.rel = 'prefetch';
          link.as = 'document';
          link.href = href;
          document.head.appendChild(link);
        };
        a.addEventListener('pointerenter', warm, { once: true });
        a.addEventListener('focus', warm, { once: true });
      });

      bus.on('plates:measured', ({ plates: list }) => {
        plates = list;
        warmDecode(3);
      });

      bus.on('scroll:idle', () => {
        warmDecode(2);
        upgradeFullRes();
      });

      bus.on('mode:still', ({ still }) => {
        if (still) fetchAllForCapture();
      });

      addEventListener('load', () => {
        warmDecode(4);
        if (scheduler.isStill()) fetchAllForCapture();
        else setTimeout(upgradeFullRes, 900);
      }, { once: true });
    },
  };
}

__exp.createMediaLoaderService = createMediaLoaderService;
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
  "presentation/effects/stack-motion.effect.js": (__exp, __req) => {
const TILT_ANGLES = [-2.6, 2.2, -1.8, 2.8, -2.3, 1.9, -2.5, 2.1];
const clamp = (v, a = 0, b = 1) => (v < a ? a : v > b ? b : v);
const smooth = t => t * t * (3 - 2 * t);

function findActiveIndex(plates, y, vh) {
  let lo = 0;
  let hi = plates.length - 1;
  const target = y + vh * 0.55;
  while (lo <= hi) {
    const mid = (lo + hi) >> 1;
    if (plates[mid].top < target) lo = mid + 1;
    else hi = mid - 1;
  }
  return Math.max(0, Math.min(plates.length - 1, hi));
}

function createStackMotionEffect({ bus, scheduler }) {
  return {
    name: 'stack-motion',
    init() {
      const platesBox = document.getElementById('plates');
      const rawPlates = [...document.querySelectorAll('.plate')];
      if (!rawPlates.length) return;

      const plates = rawPlates.map((el, idx) => {
        el.style.zIndex = String(idx + 2);
        const isEnd = el.classList.contains('plate--end');
        return {
          el,
          idx,
          no: el.dataset.no || '',
          light: el.dataset.light || '',
          body: el.querySelector('.plate__body'),
          frame: el.querySelector('.plate__frame'),
          img: el.querySelector('.plate__frame img'),
          glow: el.querySelector('.glow'),
          isEnd,
          tiltMax: isEnd ? 0 : TILT_ANGLES[idx % TILT_ANGLES.length],
          top: 0,
          left: 0,
          right: 0,
          h: 0,
          stickY: 88,
          zs: -1,
          zi: -1,
          tilt: 99,
          tx: 0,
          ty: 0,
          dim: 0,
          noteA: 1,
          cardA: 1,
          covered: false,
          buried: false,
          live: false,
          cp: -1,
          full: false,
          decoded: false,
        };
      });

      let lastActiveNo = '';
      let prevStart = 0;
      let prevEnd = plates.length - 1;

      const measure = () => {
        const root = document.documentElement;
        const { vw, vh, y } = scheduler.state;
        root.classList.add('is-measuring');

        const targetCenter = vw < 768 ? vh * 0.45 : vh * 0.49;
        const rsList = new Array(plates.length);

        for (let i = 0; i < plates.length; i++) {
          const p = plates[i];
          const r = p.body.getBoundingClientRect();
          p.top = r.top + y;
          p.left = r.left;
          p.right = r.right;
          p.h = r.height;
          p.stickY = Math.round(clamp(targetCenter - p.h / 2, 58, vh * 0.32));
          p.zs = -1;
          p.tilt = 99;
          p.cp = -1;
          rsList[i] = Math.min(r.width, r.height);
        }

        if (platesBox && plates.length > 1) {
          const last = plates[plates.length - 1];
          let maxBottom = 0;
          for (let i = 0; i < plates.length; i++) {
            const b = plates[i].stickY + plates[i].h + 64;
            if (b > maxBottom) maxBottom = b;
          }
          const needEnd = Math.max(
            48,
            Math.round(maxBottom - (last.stickY + last.h) + 32),
            Math.round(vh - (last.stickY + last.h) - 88)
          );
          platesBox.style.setProperty('--stack-end', `${needEnd}px`);
        }

        for (let i = 0; i < plates.length; i++) {
          const p = plates[i];
          const s = rsList[i];
          p.el.style.setProperty('--stack-top', `${p.stickY}px`);
          if (p.frame && s) {
            p.frame.style.setProperty('--rs', `${Math.round(Math.min(10, Math.max(2, s * 0.018)))}px`);
          }
        }

        root.classList.remove('is-measuring');
        scheduler.refreshDocHeight();
        prevStart = 0;
        prevEnd = plates.length - 1;
        bus.emit('plates:measured', { plates });
      };

      const updatePlate = (i, y, vh, still) => {
        const p = plates[i];
        const top = p.top - y;
        const nxt = plates[i + 1] || null;
        const nxt2 = plates[i + 2] || null;

        let fadeOut = 0;
        if (!still && nxt2) {
          const n2Top = nxt2.top - y;
          const start2 = Math.max(nxt.stickY + nxt.h * 0.68, vh * 0.68);
          fadeOut = smooth(clamp((start2 - n2Top) / Math.max(110, start2 - nxt2.stickY)));
        }

        const buried = !still && fadeOut >= 0.99;
        if (buried !== p.buried) {
          p.buried = buried;
          p.el.style.visibility = buried ? 'hidden' : '';
          p.el.style.pointerEvents = buried ? 'none' : '';
          if (buried && p.live) {
            p.live = false;
            p.el.classList.remove('is-live');
          }
        }
        if (buried) return;

        let overlap = 0;
        if (!still && nxt) {
          const nTop = nxt.top - y;
          const startAt = Math.max(p.stickY + p.h * 0.85, vh * 0.78);
          const endAt = nxt.stickY;
          overlap = clamp((startAt - nTop) / Math.max(140, startAt - endAt));
        }

        const near = top < vh * 1.25 && top + p.h > -vh * 0.6;
        const live = !still && near && overlap < 0.65;
        let zs = 1;
        let zi = 1;
        let tilt = 0;
        let tx = 0;
        let ty = 0;
        let dim = 0;
        let noteA = 1;

        if (live) {
          const d = (top - p.stickY) / vh;
          const e = smooth(clamp(1 - Math.max(0, d) / 0.75));
          zs = 0.93 + 0.07 * e;
          zi = 1.08 - 0.08 * e;
          if (d > 0) {
            const enter = smooth(clamp(d / 0.7));
            tilt = -p.tiltMax * 0.45 * enter + p.tiltMax * 0.28 * (1 - enter);
          } else {
            tilt = p.tiltMax * 0.28;
          }
        }

        if (overlap > 0) {
          const se = smooth(overlap);
          let extra = 0;
          if (nxt2) {
            const o2 = clamp(((nxt.stickY + nxt.h * 0.75) - (nxt2.top - y)) / Math.max(140, nxt.h));
            extra = smooth(o2);
          }
          zs *= (1 - 0.065 * se - 0.04 * extra);
          tilt = p.tiltMax * (0.28 + 0.85 * se + 0.35 * extra);
          tx = (p.tiltMax > 0 ? 1 : -1) * (4 * se + 2.5 * extra);
          ty = -10 * se - 6 * extra;
          dim = Math.round(clamp(se * 0.34 + extra * 0.18, 0, 0.58) * 40) / 40;
          noteA = Math.round(clamp(1 - overlap * 2.2, 0, 1) * 20) / 20;
        }

        const covered = overlap > 0.45;
        if (covered !== p.covered && p.frame) {
          p.covered = covered;
          p.frame.style.pointerEvents = covered ? 'none' : '';
        }

        const cardA = Math.round((1 - fadeOut) * 20) / 20;
        if (cardA !== p.cardA) {
          p.cardA = cardA;
          p.el.style.opacity = cardA < 1 ? cardA.toFixed(2) : '';
        }

        if (live !== p.live) {
          p.live = live;
          p.el.classList.toggle('is-live', live);
        }

        if (dim !== p.dim && p.frame) {
          p.dim = dim;
          p.frame.style.setProperty('--dim', dim ? dim.toFixed(3) : '0');
          p.body.style.setProperty('--glow-a', Math.max(0, 1 - dim * 1.8).toFixed(2));
        }

        if (noteA !== p.noteA) {
          p.noteA = noteA;
          p.body.style.setProperty('--note-a', String(noteA));
        }

        if (
          Math.abs(zs - p.zs) < 0.0004 &&
          Math.abs(zi - p.zi) < 0.0004 &&
          Math.abs(tilt - p.tilt) < 0.015 &&
          Math.abs(tx - p.tx) < 0.1 &&
          Math.abs(ty - p.ty) < 0.1
        ) {
          return;
        }

        p.zs = zs;
        p.zi = zi;
        p.tilt = tilt;
        p.tx = tx;
        p.ty = ty;

        if (p.frame) {
          p.frame.style.transform = (zs === 1 && tilt === 0 && tx === 0 && ty === 0)
            ? ''
            : `translate3d(${tx.toFixed(2)}px,${ty.toFixed(2)}px,0) scale3d(${zs.toFixed(4)},${zs.toFixed(4)},1) rotate3d(0,0,1,${tilt.toFixed(3)}deg)`;
        }
        if (p.img) {
          p.img.style.transform = zi === 1 ? '' : `scale3d(${zi.toFixed(4)},${zi.toFixed(4)},1)`;
        }
      };

      const render = ({ y, vh }) => {
        const still = scheduler.isStill();
        if (still) {
          for (let i = 0; i < plates.length; i++) updatePlate(i, y, vh, true);
          return;
        }

        const anchor = findActiveIndex(plates, y, vh);
        const start = Math.max(0, anchor - 4);
        const end = Math.min(plates.length - 1, anchor + 3);

        for (let i = prevStart; i < start; i++) updatePlate(i, y, vh, false);
        for (let i = end + 1; i <= prevEnd; i++) updatePlate(i, y, vh, false);

        for (let i = start; i <= end; i++) updatePlate(i, y, vh, false);
        prevStart = start;
        prevEnd = end;

        let activeNo = '01';
        for (let i = anchor; i >= 0; i--) {
          if (plates[i].no && plates[i].top - y < vh * 0.55) {
            activeNo = plates[i].no;
            break;
          }
        }
        if (activeNo !== lastActiveNo) {
          lastActiveNo = activeNo;
          bus.emit('stack:active', { no: activeNo, index: anchor });
        }
      };

      bus.on('layout:measure', measure);
      bus.on('scroll:frame', render);
      bus.on('mode:still', () => { measure(); render(scheduler.state); });
    },
  };
}

__exp.createStackMotionEffect = createStackMotionEffect;
  },
  "presentation/effects/caption-reveal.effect.js": (__exp, __req) => {
const clamp = (v, a = 0, b = 1) => (v < a ? a : v > b ? b : v);
const smooth = t => t * t * (3 - 2 * t);
const CAP = 52;

function createCaptionRevealEffect({ bus, scheduler }) {
  return {
    name: 'caption-reveal',
    init() {
      let plates = [];
      let tales = [];

      const readAt = (h, vw, vh) => (
        h + CAP < vh * 0.9
          ? Math.max(vh * 0.1, (vh - h - CAP) * (vw < 768 ? 0.42 : 0.48))
          : vh * 0.07
      );

      bus.on('plates:measured', ({ plates: list }) => {
        plates = list;
        tales = [...document.querySelectorAll('.tale')]
          .map(el => {
            const host = el.closest('.plate') || el.previousElementSibling;
            const p = plates.find(item => item.el === host);
            return p ? { el, p, float: el.classList.contains('tale--float'), sp: -1 } : null;
          })
          .filter(Boolean);
      });

      bus.on('scroll:frame', ({ y, vw, vh }) => {
        const still = scheduler.isStill();
        for (let i = 0; i < plates.length; i++) {
          const p = plates[i];
          if (p.buried && !still) continue;
          const top = p.top - y;
          let cp = 1;
          if (!still && top + p.h > 0 && top < vh + 48) {
            cp = smooth(clamp((p.stickY + vh * 0.34 - top) / (vh * 0.32)));
          }
          cp = Math.round(cp * 40) / 40;
          if (cp === p.cp) continue;
          p.cp = cp;
          p.body.style.setProperty('--cp', cp.toFixed(3));
        }

        for (let i = 0; i < tales.length; i++) {
          const t = tales[i];
          const top = t.p.top - y;
          const h = t.p.h;
          let sp = 1;
          if (!still && top < vh * 1.2 && top + h > 0) {
            const at = readAt(h, vw, vh);
            sp = t.float
              ? smooth(clamp((at + vh * 0.5 - top) / (vh * 0.42)))
              : smooth(clamp((at + vh * 0.34 - top) / (vh * 0.32)));
          }
          sp = Math.round(sp * 24) / 24;
          if (sp === t.sp) continue;
          t.sp = sp;
          t.el.style.setProperty('--sp', sp.toFixed(3));
        }
      });
    },
  };
}

__exp.createCaptionRevealEffect = createCaptionRevealEffect;
  },
  "presentation/effects/cover-blur.effect.js": (__exp, __req) => {
const clamp = (v, a = 0, b = 1) => (v < a ? a : v > b ? b : v);

function createCoverBlurEffect({ bus, scheduler }) {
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

__exp.createCoverBlurEffect = createCoverBlurEffect;
  },
  "presentation/effects/ambient-light.effect.js": (__exp, __req) => {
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

function createAmbientLightEffect({ bus, scheduler }) {
  return {
    name: 'ambient-light',
    init() {
      const ambientEl = document.querySelector('.ambient');
      const barEl = document.querySelector('.bar');
      const themeMeta = document.querySelector('meta[name="theme-color"]');

      let stops = [];
      let lastAmbientKey = '';
      let lastBarKey = '';
      let lastMetaHex = '';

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
        lastAmbientKey = '';
        lastBarKey = '';

        if (scheduler.isStill()) applyStaticGradient(docH);
        else clearStaticGradient();
      };

      const update = ({ y, vh }, syncMeta = false) => {
        if (!stops.length) return;
        const centerC = sampleStops(stops, y + vh * 0.45);
        const centerKey = `${centerC[0]},${centerC[1]},${centerC[2]}`;

        if (centerKey !== lastAmbientKey) {
          lastAmbientKey = centerKey;
          const rgbCss = `rgb(${centerKey})`;
          if (ambientEl) ambientEl.style.setProperty('--ambient-bg', rgbCss);
          else document.body.style.backgroundColor = rgbCss;
        }

        const topC = sampleStops(stops, y + 30);
        const topKey = `${topC[0]},${topC[1]},${topC[2]}`;
        if (topKey !== lastBarKey) {
          lastBarKey = topKey;
          if (barEl) barEl.style.setProperty('--bar-rgb', topKey);
        }

        if (syncMeta && themeMeta) {
          const hex = '#' + topC.map(v => v.toString(16).padStart(2, '0')).join('');
          if (hex !== lastMetaHex) {
            lastMetaHex = hex;
            themeMeta.content = hex;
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

__exp.createAmbientLightEffect = createAmbientLightEffect;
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
  "app/runtime/entries/volume.entry.js": (__exp, __req) => {
const { bootPage } = __req("app/runtime/kernel/registry.js");
const { createNavbarService } = __req("app/runtime/services/navbar.service.js");
const { createMediaLoaderService } = __req("app/runtime/services/media-loader.service.js");
const { createLightboxService } = __req("app/runtime/services/lightbox.service.js");
const { createStackMotionEffect } = __req("presentation/effects/stack-motion.effect.js");
const { createCaptionRevealEffect } = __req("presentation/effects/caption-reveal.effect.js");
const { createCoverBlurEffect } = __req("presentation/effects/cover-blur.effect.js");
const { createAmbientLightEffect } = __req("presentation/effects/ambient-light.effect.js");
const { createTextFxEffect } = __req("presentation/effects/text-fx.effect.js");
const { createDecorEngineEffect } = __req("presentation/effects/decor-engine.effect.js");
bootPage([
  createNavbarService,
  createStackMotionEffect,
  createCaptionRevealEffect,
  createCoverBlurEffect,
  createAmbientLightEffect,
  createMediaLoaderService,
  createLightboxService,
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
__req("app/runtime/entries/volume.entry.js");
})();
