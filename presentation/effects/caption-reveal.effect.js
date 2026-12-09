/**
 * 外观层微服务 · 图注落位与故事展开动效 (Caption & Tale Reveal Effect)
 * 职责：随滚动平滑过渡图注位置（--cp：覆于图面 → 落于图下）与单图故事逐字展开（--sp）。
 */

const clamp = (v, a = 0, b = 1) => (v < a ? a : v > b ? b : v);
const smooth = t => t * t * (3 - 2 * t);
const CAP = 52;

export function createCaptionRevealEffect({ bus, scheduler }) {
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
