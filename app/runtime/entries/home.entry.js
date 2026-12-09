/**
 * 首页运行时装配入口 (Home Page Microservice Composition)
 */
import { bootPage } from '../kernel/registry.js';
import { createNavbarService } from '../services/navbar.service.js';
import { createDirectoryService } from '../services/directory.service.js';
import { createBackdropService } from '../services/backdrop.service.js';
import { createContactService } from '../services/contact.service.js';
import { createDecorEffect } from '../../../presentation/effects/decor.effect.js';
import { createRevealEffect } from '../../../presentation/effects/reveal.effect.js';

bootPage([
  createNavbarService,
  createDirectoryService,
  createBackdropService,
  createContactService,
  createDecorEffect,
  createRevealEffect,
]);
