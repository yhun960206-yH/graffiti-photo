/**
 * 个人信息页运行时装配入口 (Profile Page Microservice Composition)
 */
import { bootPage } from '../kernel/registry.js';
import { createNavbarService } from '../services/navbar.service.js';
import { createContactService } from '../services/contact.service.js';
import { createDecorEffect } from '../../../presentation/effects/decor.effect.js';
import { createRevealEffect } from '../../../presentation/effects/reveal.effect.js';

bootPage([
  createNavbarService,
  createContactService,
  createDecorEffect,
  createRevealEffect,
]);
