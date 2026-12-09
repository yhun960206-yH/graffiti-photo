/**
 * 外观层微服务 · 零颤动合成器堆叠动效 (Zero-Jitter Stack Motion Effect)
 * 核心原理：
 *   - 彻底取消在滚动循环中由 JS 逐帧修改卡片 transform（消除主线程与合成器 sticky 1–2 帧相位打架导致的颤动）；
 *   - 每张卡片的纸张微倾角度在初始化时一次性写入静态 CSS 变量；
 *   - 滚动时仅通过 O(log N) 二分窗口 + ±28px 迟滞带宽（Hysteresis）切换离散状态类
 *     （is-entered / is-covered / is-deep / is-buried / is-active-gpu），
 *     所有缩放、微倾、压暗与淡出 100% 由 GPU 合成器线程平滑插值，丝滑零抖动。
 */

const TILT_ANGLES = [-1.8, 1.5, -1.3, 1.9, -1.6, 1.4, -1.7, 1.5];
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
        const isEnd = el.classList.contains('plate--end');
        const tilt = isEnd ? 0 : TILT_ANGLES[idx % TILT_ANGLES.length];
        // 静态纸张倾角一次性写入，滚动期永不逐帧改写
        el.style.setProperty('--tilt-enter', `${(-tilt * 0.45).toFixed(2)}deg`);
        el.style.setProperty('--tilt-rest', `${(tilt * 0.26).toFixed(2)}deg`);
        el.style.setProperty('--tilt-cover', `${(tilt * 1.05).toFixed(2)}deg`);
        el.style.setProperty('--shift-x', `${(tilt > 0 ? 4 : -4)}px`);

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
          top: 0,
          left: 0,
          right: 0,
          h: 0,
          stickY: 88,
          stage: 'idle', // idle | entered | covered | deep | buried
          gpu: false,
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
        cl.toggle('is-entered', nextStage === 'entered');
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
        const p = plates[i];
        if (still) return 'entered';

        const nxt = plates[i + 1] || null;
        const nxt2 = plates[i + 2] || null;
        const top = p.top - y;

        // 1. 被后续第 2 张彻底盖住 → 隐藏释放 GPU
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

        // 2. 被下一张盖住 → 退入卡堆后层
        if (nxt) {
          const nTop = nxt.top - y;
          const coverLine = Math.max(p.stickY + p.h * 0.56, vh * 0.56);
          if (p.stage === 'covered' || p.stage === 'deep' || p.stage === 'buried') {
            if (nTop <= coverLine + HYST) return 'covered';
          } else if (nTop <= coverLine) {
            return 'covered';
          }
        }

        // 3. 进入视口阅读区 → 平滑落位
        const enterLine = vh * 0.84;
        if (p.stage === 'entered') {
          if (top <= enterLine + HYST) return 'entered';
        } else if (top <= enterLine) {
          return 'entered';
        }

        return 'idle';
      };

      const updatePlate = (i, y, vh, still, inGpuWindow) => {
        const p = plates[i];
        const stage = computeStage(i, y, vh, still);
        setStage(p, stage);

        const wantGpu = !still && inGpuWindow && stage !== 'buried';
        if (wantGpu !== p.gpu) {
          p.gpu = wantGpu;
          p.el.classList.toggle('is-active-gpu', wantGpu);
        }
      };

      const render = ({ y, vh }) => {
        const still = scheduler.isStill();
        if (still) {
          for (let i = 0; i < plates.length; i++) updatePlate(i, y, vh, true, false);
          return;
        }

        const anchor = findActiveIndex(plates, y, vh);
        const start = Math.max(0, anchor - 4);
        const end = Math.min(plates.length - 1, anchor + 3);

        for (let i = prevStart; i < start; i++) updatePlate(i, y, vh, false, false);
        for (let i = end + 1; i <= prevEnd; i++) updatePlate(i, y, vh, false, false);

        for (let i = start; i <= end; i++) {
          const inGpu = i >= anchor - 2 && i <= anchor + 2;
          updatePlate(i, y, vh, false, inGpu);
        }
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
