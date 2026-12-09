/**
 * 应用层微服务 · 相邻卷册预取服务 (Prefetch Service)
 * 职责：悬停或聚焦上下卷导航链接时按需注入 prefetch，实现翻卷零等待。
 */

export function createPrefetchService() {
  return {
    name: 'prefetch',
    init() {
      const seen = new Set();
      document.querySelectorAll('.vols__item').forEach(a => {
        const warm = () => {
          const href = a.getAttribute('href');
          if (!href || seen.has(href)) return;
          seen.add(href);
          const link = document.createElement('link');
          link.rel = 'prefetch';
          link.as = 'document';
          link.href = href;
          document.head.appendChild(link);
        };
        a.addEventListener('pointerenter', warm, { once: true });
        a.addEventListener('focus', warm, { once: true });
      });
    },
  };
}
