/**
 * 应用层内核 · 微服务容器与隔离启动器 (Service Registry)
 * 职责：按页面清单装配应用服务与外观动效，提供单模块异常熔断保护（零中心化滚动循环）。
 */
import { createEventBus } from './bus.js';

export function bootPage(factories = []) {
  const bus = createEventBus();
  const ctx = { bus };
  const active = [];

  document.documentElement.classList.add('js');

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

  return { bus, active };
}
