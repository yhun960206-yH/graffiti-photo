/**
 * 卷册画册页运行时装配入口 (Volume Page Microservice Composition)
 * 按需加载作品内页所需的 9 个独立微服务（含堆叠物理、零重绘透光、灯箱与预加载）。
 */
import { bootPage } from '../kernel/registry.js';
import { createNavbarService } from '../services/navbar.service.js';
import { createMediaLoaderService } from '../services/media-loader.service.js';
import { createLightboxService } from '../services/lightbox.service.js';
import { createStackMotionEffect } from '../../../presentation/effects/stack-motion.effect.js';
import { createCaptionRevealEffect } from '../../../presentation/effects/caption-reveal.effect.js';
import { createCoverBlurEffect } from '../../../presentation/effects/cover-blur.effect.js';
import { createAmbientLightEffect } from '../../../presentation/effects/ambient-light.effect.js';
import { createTextFxEffect } from '../../../presentation/effects/text-fx.effect.js';
import { createDecorEngineEffect } from '../../../presentation/effects/decor-engine.effect.js';

bootPage([
  createNavbarService,
  createStackMotionEffect,
  createCaptionRevealEffect,
  createCoverBlurEffect,
  createAmbientLightEffect,
  createMediaLoaderService,
  createLightboxService,
  createTextFxEffect,
  createDecorEngineEffect,
]);
