/**
 * 首页运行时装配入口 (Home Page Microservice Composition)
 * 按需加载首页所需的 6 个独立微服务，零冗余代码。
 */
import { bootPage } from '../kernel/registry.js';
import { createNavbarService } from '../services/navbar.service.js';
import { createDirectoryService } from '../services/directory.service.js';
import { createBackdropService } from '../services/backdrop.service.js';
import { createContactService } from '../services/contact.service.js';
import { createTextFxEffect } from '../../../presentation/effects/text-fx.effect.js';
import { createDecorEngineEffect } from '../../../presentation/effects/decor-engine.effect.js';

bootPage([
  createNavbarService,
  createDirectoryService,
  createBackdropService,
  createContactService,
  createTextFxEffect,
  createDecorEngineEffect,
]);
