/**
 * 外观层微服务 · 纯 CSS 过渡环境底色引擎 (Pure-CSS Ambient Light Effect)
 * 职责：仅监听 IntersectionObserver 触发的 plate:active 事件（切换当前照片时触发一次），
 *      一次性更新根节点 --ambient-bg 与 meta[name="theme-color"]，
 *      颜色渐变完全由 CSS transition 在 GPU 合成器平滑完成：
 *      - 滚动期间 0 行 JS 插值；
 *      - html / body / .ambient / .bar / iOS 状态栏天然共用同一色源，绝对不会出现顶部色差。
 */

export function createAmbientLightEffect({ bus }) {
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
