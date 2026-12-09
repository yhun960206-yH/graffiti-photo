/**
 * 个人信息页运行时装配入口 (Profile Page Microservice Composition)
 */
import { bootPage } from '../kernel/registry.js';
import { createNavbarService } from '../services/navbar.service.js';
import { createContactService } from '../services/contact.service.js';
import { createTextFxEffect } from '../../../presentation/effects/text-fx.effect.js';
import { createDecorEngineEffect } from '../../../presentation/effects/decor-engine.effect.js';

bootPage([
  createNavbarService,
  createContactService,
  createTextFxEffect,
  createDecorEngineEffect,
]);
