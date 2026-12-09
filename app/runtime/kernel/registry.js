/**
 * 应用层内核 · 微服务容器与隔离启动器 (Service Registry)
 * 职责：按清单装配页面所需的应用服务与外观动效，提供单模块异常熔断保护。
 */
import { createEventBus } from './bus.js';
import { createScheduler } from './scheduler.js';

export function bootPage(factories = []) {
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
