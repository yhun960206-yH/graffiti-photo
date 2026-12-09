/**
 * 外观层微服务 · 原生硬件粘性堆叠动效 (Native-Sticky Zero-Jitter Stack Motion)
 * 核心原理：
 *   - DOM 已拍平为 #plates > .plate（彻底消除 display:contents 与 overflow-x:clip 对 iOS Safari ScrollingTreeStickyNode 的破坏）；
 *   - 滚动期永不逐帧写卡片 transform、永不动态切换 will-change、滑入与阅读态保持 1:1 紧跟手指（零 translateY 突跳与小数 rotate 边缘闪烁）；
 *   - 仅通过 O(log N) 二分窗口 + ±28px 迟滞带宽（Hysteresis）在卡片已吸顶静止并被下一张盖住后，切换离散状态类
 *     （is-covered / is-deep / is-buried），由 GPU 合成器执行轻微退远缩放与压暗。
 */

const clamp = (v, a = 0, b = 1) => (v < a ? a : v > b ? b : v);
const HYST = 28; // 像素迟滞带宽，防止在阈值边缘微滑时来回抖动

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

export function createStackMotionEffect({ bus, scheduler }) {
  return {
    name: 'stack-motion',
    init() {
      const platesBox = document.getElementById('plates');
      const rawPlates = [...document.querySelectorAll('.plate')];
      if (!rawPlates.length) return;

      const plates = rawPlates.map((el, idx) => {
        el.style.zIndex = String(idx + 2);
        return {
          el,
          idx,
          no: el.dataset.no || '',
          light: el.dataset.light || '',
          body: el.querySelector('.plate__body'),
          frame: el.querySelector('.plate__frame'),
          img: el.querySelector('.plate__frame img'),
          isEnd: el.classList.contains('plate--end'),
          top: 0,
          left: 0,
          right: 0,
          h: 0,
          stickY: 88,
          stage: 'idle', // idle | covered | deep | buried
          settled: false,
          full: false,
          decoded: false,
        };
      });

      let lastActiveNo = '';
      let prevStart = 0;
      let prevEnd = plates.length - 1;

      const setStage = (p, nextStage) => {
        if (p.stage === nextStage) return;
        p.stage = nextStage;
        const cl = p.el.classList;
        cl.toggle('is-covered', nextStage === 'covered');
        cl.toggle('is-deep', nextStage === 'deep');
        cl.toggle('is-buried', nextStage === 'buried');
      };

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

      const computeStage = (i, y, vh, still) => {
        if (still) return 'idle';
        const p = plates[i];
        const nxt = plates[i + 1] || null;
        const nxt2 = plates[i + 2] || null;

        // 1. 被后续第 2 张完全盖住 → 纯 GPU 隐去
        if (nxt2) {
          const n2Top = nxt2.top - y;
          const buryLine = nxt2.stickY + Math.min(160, nxt2.h * 0.25);
          const deepLine = Math.max(nxt.stickY + nxt.h * 0.62, vh * 0.64);
          if (p.stage === 'buried') {
            if (n2Top <= buryLine + HYST) return 'buried';
          } else if (n2Top <= buryLine) {
            return 'buried';
          }
          if (p.stage === 'deep') {
            if (n2Top <= deepLine + HYST) return 'deep';
          } else if (n2Top <= deepLine) {
            return 'deep';
          }
        }

        // 2. 已吸顶静止并被下一张盖住 → 退入卡堆后层轻微缩小压暗
        if (nxt) {
          const nTop = nxt.top - y;
          const coverLine = Math.max(p.stickY + p.h * 0.56, vh * 0.56);
          if (p.stage === 'covered' || p.stage === 'deep' || p.stage === 'buried') {
            if (nTop <= coverLine + HYST) return 'covered';
          } else if (nTop <= coverLine) {
            return 'covered';
          }
        }

        return 'idle';
      };

      const render = ({ y, vh }) => {
        const still = scheduler.isStill();
        if (still) {
          for (let i = 0; i < plates.length; i++) setStage(plates[i], 'idle');
          return;
        }

        const anchor = findActiveIndex(plates, y, vh);
        const start = Math.max(0, anchor - 4);
        const end = Math.min(plates.length - 1, anchor + 3);

        for (let i = prevStart; i < start; i++) setStage(plates[i], computeStage(i, y, vh, false));
        for (let i = end + 1; i <= prevEnd; i++) setStage(plates[i], computeStage(i, y, vh, false));
        for (let i = start; i <= end; i++) setStage(plates[i], computeStage(i, y, vh, false));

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
