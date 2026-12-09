/**
 * 外观层微服务 · 文字动效 (Text FX Effect)
 * 支持 ink（墨晕）、rise（逐字浮现）、decode（解码落定）、tale（随滚动展开）。
 * 完全通过 EventBus 通信（监听 fx:decode），零全局污染。
 */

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

export function createTextFxEffect({ bus, scheduler }) {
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
