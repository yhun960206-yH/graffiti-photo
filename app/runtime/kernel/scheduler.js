/**
 * 应用层内核 · 统一帧与生命周期调度器 (Unified Scheduler)
 * 职责：
 *   - 全站仅注册 1 个 passive scroll 监听、1 个 ResizeObserver、1 条 rAF 渲染管线；
 *   - 严格区分 测量期（layout:measure）与 渲染期（scroll:frame），彻底杜绝强制同步回流；
 *   - 锁定稳定视口高度 VH（仅宽度变化时更新），避免移动端地址栏伸缩引起卡片跳动；
 *   - 统一管理 ?still / 长截图 / 打印静止模式与空闲队列。
 */

export function createScheduler(bus) {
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
        // 卡片尺寸均由 aspect-ratio 预先锁定：仅当视口宽度实际变化或未滚动时才重新测量，
        // 严禁在滚动过程中触发 .is-measuring 破坏 position:sticky！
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
