import test from 'node:test';
import assert from 'node:assert/strict';
import { existsSync, readFileSync } from 'node:fs';
import { dirname, join } from 'node:path';
import { fileURLToPath } from 'node:url';
import vm from 'node:vm';

import { loadSiteDataset, media, copy, profile, contact } from '../data/index.mjs';
import { validateSiteIntegrity } from '../app/builder/services/integrity.service.mjs';
import { createEventBus } from '../app/runtime/kernel/bus.js';
import { DECOR_MOTIFS, pickMotifs } from '../presentation/effects/decor-motifs.registry.js';

const ROOT = join(dirname(fileURLToPath(import.meta.url)), '..');

test('Data Layer: loads all 4 independent domains with pure layout-free photo DTOs', () => {
  const ds = loadSiteDataset();
  assert.equal(ds.volumes.length, 17);
  assert.equal(ds.stats.photoCount, 215);
  assert.equal(ds.profile.author, '涂鸦');
  assert.ok(ds.siteCopy.home.directoryTitle);
  assert.ok(Array.isArray(ds.contact.channels));
  assert.ok(contact.getCopyrightText(2026).includes('涂鸦'));
  assert.ok(profile.getPersonSchema()['@type'] === 'ProfilePage');

  // Strict decoupling: Data Layer must contain zero legacy spreads/layout directives
  const volumesSrc = readFileSync(join(ROOT, 'data/media/volumes.mjs'), 'utf8');
  assert.ok(!volumesSrc.includes('spreads:'), 'volumes.mjs must not contain legacy spreads layout directives');
  for (const v of ds.volumes) {
    assert.ok(Array.isArray(v.photos) && v.photos.length > 0, `${v.slug} missing photos array`);
    assert.ok(Array.isArray(v.gallery) && v.gallery.length > 0, `${v.slug} missing gallery array`);
    assert.ok(v.coverLight, `${v.slug} missing coverLight`);
  }
});

test('Data Layer: copy parser handles titles, lede, essay, photos and draft tags', () => {
  const sample = `
> 注释
卷名：测试卷
简介【待审】：一段简介
正文：第一段
第二段

---
## 01 晨光【待审】
![](sm-01.jpg)
故事内容
`;
  const parsed = copy.parseVolumeCopy(sample, 'sample.md');
  assert.equal(parsed.title, '测试卷');
  assert.equal(parsed.lede, '一段简介');
  assert.deepEqual(parsed.essay, ['第一段第二段']);
  assert.equal(parsed.photos[1].title, '晨光');
  assert.equal(parsed.photos[1].story, '故事内容');
  assert.ok(parsed.drafts.has('lede'));
  assert.ok(parsed.drafts.has(1));
});

test('Data Layer: adaptive cover picks orientation-matched photo or edge-extended fallback', () => {
  const ds = loadSiteDataset();
  const aman = ds.volumes.find(v => v.slug === 'aman');
  const amanDesk = media.pickAdaptiveCover(aman, true);
  assert.equal(amanDesk.fit, 'right');
  assert.ok(amanDesk.edge.split(',').length === 3);

  const rem = ds.volumes.find(v => v.slug === 'rem');
  const remDesk = media.pickAdaptiveCover(rem, true);
  const remMob = media.pickAdaptiveCover(rem, false);
  assert.equal(remDesk.fit, 'cover');
  assert.equal(remMob.fit, 'cover');
  assert.ok(remDesk.ar > 1.05);
  assert.ok(remMob.ar < 0.95);
});

test('Integrity Validator: all 215 photos, lighting, and motifs pass verification', () => {
  const ds = loadSiteDataset();
  const res = validateSiteIntegrity(ROOT, ds);
  assert.equal(res.ok, true, res.errors.join('\n'));
  assert.equal(res.errors.length, 0);
});

test('Presentation Layer: motif tree-shaking only includes requested motifs', () => {
  const picked = pickMotifs(['hairpin']);
  assert.deepEqual(Object.keys(picked), ['hairpin']);
  assert.ok(Object.keys(DECOR_MOTIFS).length >= 25);
});

test('Runtime Kernel: EventBus isolates failing subscribers from siblings', () => {
  const bus = createEventBus();
  const seen = [];
  const origErr = console.error;
  console.error = () => {};
  try {
    bus.on('ping', () => { throw new Error('boom'); });
    bus.on('ping', v => seen.push(v));
    bus.emit('ping', 42);
  } finally {
    console.error = origErr;
  }
  assert.deepEqual(seen, [42]);
});

test('Clean-room Build Outputs: lean zero-scroll-loop bundles and flat sticky HTML', () => {
  for (const rel of ['index.html', 'about.html', '404.html', 'assets/home.css', 'assets/home.js', 'assets/volume.css', 'assets/volume.js', 'assets/profile.css', 'assets/profile.js']) {
    assert.ok(existsSync(join(ROOT, rel)), `Missing build output: ${rel}`);
  }
  for (const jsRel of ['assets/home.js', 'assets/volume.js', 'assets/profile.js']) {
    const code = readFileSync(join(ROOT, jsRel), 'utf8');
    new vm.Script(code, { filename: jsRel });
  }

  const volumeJs = readFileSync(join(ROOT, 'assets/volume.js'), 'utf8');
  const volumeCss = readFileSync(join(ROOT, 'assets/volume.css'), 'utf8');

  // Clean-room architecture guarantees:
  // 1. Ultra-lean bundle (< 18KB unminified; down >60% from 42.8KB)
  assert.ok(Buffer.byteLength(volumeJs, 'utf8') < 18 * 1024, `volume.js too large: ${Buffer.byteLength(volumeJs, 'utf8')} bytes`);
  // 2. Zero rAF scroll loops, zero .is-measuring, zero getBoundingClientRect in volume runtime, zero char-splitting
  assert.ok(!volumeJs.includes('is-measuring'), 'volume.js must not use legacy .is-measuring layout thrashing');
  assert.ok(!volumeJs.includes('getBoundingClientRect'), 'volume.js must not read layout rects during scroll');
  assert.ok(!volumeJs.includes('sampleStops'), 'volume.js must not compute per-frame JS ambient RGB interpolation');
  assert.ok(!volumeJs.includes('is-active-gpu'), 'volume.js must not toggle will-change dynamically');
  // 3. Uses IntersectionObserver + single --ambient-bg source of truth
  assert.ok(volumeJs.includes('IntersectionObserver'), 'volume.js must use native IntersectionObserver');
  assert.ok(volumeJs.includes('--ambient-bg'), 'volume.js must sync unified --ambient-bg');
  // 4. CSS guarantees: zero display:contents, zero overflow-x:clip, uses native CSS Scroll-Driven Animations
  assert.ok(!volumeCss.includes('display:contents'), 'volume.css must not use display:contents around sticky cards');
  assert.ok(!volumeCss.includes('overflow-x:clip'), 'volume.css must not put overflow-x:clip on sticky ancestors');
  assert.ok(volumeCss.includes('animation-timeline:view()'), 'volume.css must include native CSS scroll-driven animation');

  const ds = loadSiteDataset();
  for (const v of ds.volumes) {
    const html = readFileSync(join(ROOT, 'series', `${v.slug}.html`), 'utf8');
    assert.ok(html.includes('id="decor-motifs"'), `${v.slug}.html missing tree-shaken motif manifest`);
    assert.ok(html.includes('class="ambient"'), `${v.slug}.html missing ambient layer`);
    assert.ok(!html.includes('class="glow"'), `${v.slug}.html must not embed moving .glow veil`);
    assert.ok(!html.includes('class="sp '), `${v.slug}.html must not wrap sticky .plate in .sp`);
    assert.ok(!html.includes('data-fx='), `${v.slug}.html must not use legacy char-splitting data-fx`);
    assert.ok(html.includes('srcset='), `${v.slug}.html must use native responsive srcset`);
    assert.ok(/<html[^>]+--ambient-bg:#[0-9a-f]{6}/i.test(html), `${v.slug}.html missing initial --ambient-bg on html`);
  }
});
