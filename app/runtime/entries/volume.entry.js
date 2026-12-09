/**
 * 卷册画册页运行时装配入口 (Volume Page Microservice Composition)
 * 极简 7 微服务装配：零滚动帧 rAF 循环、零布局测量、全原生 IntersectionObserver + CSS 合成器。
 */
import { bootPage } from '../kernel/registry.js';
import { createPlateDeckService } from '../services/plate-deck.service.js';
import { createNavbarService } from '../services/navbar.service.js';
import { createLightboxService } from '../services/lightbox.service.js';
import { createPrefetchService } from '../services/prefetch.service.js';
import { createAmbientLightEffect } from '../../../presentation/effects/ambient-light.effect.js';
import { createDecorEffect } from '../../../presentation/effects/decor.effect.js';
import { createRevealEffect } from '../../../presentation/effects/reveal.effect.js';

bootPage([
  createPlateDeckService,
  createNavbarService,
  createLightboxService,
  createPrefetchService,
  createAmbientLightEffect,
  createDecorEffect,
  createRevealEffect,
]);
