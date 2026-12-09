/**
 * 外观层微服务 · 统一粘性堆叠物理动效 (Stack Motion Effect)
 * 职责：
 *   1. 单次批量测量全部卡片几何坐标（零 layout thrashing）并发布 plates:measured；
 *   2. 滚动期使用二分查找锁定视口邻近卡片窗口 O(log N)，46 张长卷仅计算 ~4 张可见卡片；
 *   3. 自动隐藏并释放被压两层以上的旧卡片 GPU 图层，严控显存占用；
 *   4. 发布 stack:active 事件驱动顶栏当前张数显示，零跨模块 DOM 耦合。
 */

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

        // Pass 1: pure reads (zero style writes)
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

        // Pass 2: pure writes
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

        // Ensure plates exiting the previous active window settle cleanly into hidden/rest state
        for (let i = prevStart; i < start; i++) updatePlate(i, y, vh, false);
        for (let i = end + 1; i <= prevEnd; i++) updatePlate(i, y, vh, false);

        for (let i = start; i <= end; i++) updatePlate(i, y, vh, false);
        prevStart = start;
        prevEnd = end;

        // Emit active plate number for navbar counter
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
