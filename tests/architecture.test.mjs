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

test('Data Layer: loads all 4 independent domains cleanly', () => {
  const ds = loadSiteDataset();
  assert.equal(ds.volumes.length, 17);
  assert.equal(ds.stats.photoCount, 215);
  assert.equal(ds.profile.author, '涂鸦');
  assert.ok(ds.siteCopy.home.directoryTitle);
  assert.ok(Array.isArray(ds.contact.channels));
  assert.ok(contact.getCopyrightText(2026).includes('涂鸦'));
  assert.ok(profile.getPersonSchema()['@type'] === 'ProfilePage');
});

test('Data Layer: copy parser handles titles, lede, essay, plates and draft tags', () => {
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
  assert.equal(parsed.plates[1].t, '晨光');
  assert.equal(parsed.plates[1].s, '故事内容');
  assert.ok(parsed.drafts.has('lede'));
  assert.ok(parsed.drafts.has(1));
});

test('Data Layer: adaptive cover picks orientation-matched photo or edge-extended fallback', () => {
  const ds = loadSiteDataset();
  const aman = ds.volumes.find(v => v.slug === 'aman'); // all portrait
  const amanDesk = media.pickAdaptiveCover(aman, true);
  assert.equal(amanDesk.fit, 'right');
  assert.ok(amanDesk.edge.split(',').length === 3);

  const rem = ds.volumes.find(v => v.slug === 'rem'); // mixed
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

test('Build Outputs: HTML pages and minified bundles exist and pass syntax verification', () => {
  for (const rel of ['index.html', 'about.html', '404.html', 'assets/home.css', 'assets/home.js', 'assets/volume.css', 'assets/volume.js', 'assets/profile.css', 'assets/profile.js']) {
    assert.ok(existsSync(join(ROOT, rel)), `Missing build output: ${rel}`);
  }
  for (const jsRel of ['assets/home.js', 'assets/volume.js', 'assets/profile.js']) {
    const code = readFileSync(join(ROOT, jsRel), 'utf8');
    new vm.Script(code, { filename: jsRel });
  }
  // Regression guard: stack motion must use native hardware sticky, zero display:contents/overflow-x:clip barriers, zero .glow moving veil, zero dynamic will-change churn
  const volumeJs = readFileSync(join(ROOT, 'assets/volume.js'), 'utf8');
  const volumeCss = readFileSync(join(ROOT, 'assets/volume.css'), 'utf8');
  assert.ok(!volumeJs.includes('p.frame.style.transform'), 'volume.js must not mutate plate frame transform per scroll frame');
  assert.ok(!volumeJs.includes('p.img.style.transform'), 'volume.js must not counter-scale plate img per scroll frame');
  assert.ok(!volumeJs.includes('is-active-gpu'), 'volume.js must not toggle will-change dynamically mid-scroll');
  assert.ok(!volumeCss.includes('display:contents'), 'volume.css must not use display:contents around position:sticky');
  assert.ok(!volumeCss.includes('overflow-x:clip'), 'volume.css must not set overflow-x:clip on sticky ancestors');
  // Regression guard: ambient light must keep html, body, .ambient and theme-color locked to one unified color (no iOS top seam)
  assert.ok(volumeJs.includes('rootEl.style.backgroundColor'), 'volume.js must sync documentElement backgroundColor with ambient color');
  assert.ok(volumeJs.includes('document.body.style.backgroundColor'), 'volume.js must sync body backgroundColor with ambient color');
  assert.ok(!volumeJs.includes('sampleStops(stops,y+30)'), 'volume.js must not sample a separate mismatched topC for theme-color');
  const ds = loadSiteDataset();
  for (const v of ds.volumes) {
    const html = readFileSync(join(ROOT, 'series', `${v.slug}.html`), 'utf8');
    assert.ok(html.includes('id="decor-motifs"'), `${v.slug}.html missing tree-shaken motif manifest`);
    assert.ok(html.includes('class="ambient"'), `${v.slug}.html missing zero-repaint ambient layer`);
    assert.ok(!html.includes('class="glow"'), `${v.slug}.html must not embed moving .glow backdrop veil`);
    assert.ok(!html.includes('class="sp '), `${v.slug}.html must not wrap sticky .plate inside display:contents .sp`);
    assert.ok(/<html[^>]+style="background-color:#[0-9a-f]{6}"/i.test(html), `${v.slug}.html missing initial html background-color`);
    assert.ok(html.includes('../assets/volume.css?v='), `${v.slug}.html missing hashed volume.css`);
    assert.ok(html.includes('../assets/volume.js?v='), `${v.slug}.html missing hashed volume.js`);
  }
});
