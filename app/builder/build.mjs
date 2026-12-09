/**
 * 应用层构建编排器 (Build Orchestrator)
 * 运行方式：node app/builder/build.mjs
 *
 * 编排流程：
 *   1. 数据层加载（media + copy + profile + contact）
 *   2. 完整性校验（防断图 / 防缺配置）
 *   3. 外观层 CSS 打包压缩 + 运行时微服务 JS 打包校验
 *   4. 页面装配（index.html / series/*.html / about.html / 404.html / proof.html）
 */
import { dirname, join } from 'node:path';
import { fileURLToPath } from 'node:url';
import { loadSiteDataset } from '../../data/index.mjs';
import { buildCssBundles, getFontVersions } from './services/css-bundle.service.mjs';
import { buildJsBundles } from './services/js-bundle.service.mjs';
import { buildHomePage } from './services/home-page.service.mjs';
import { buildVolumePages } from './services/volume-page.service.mjs';
import { buildProfilePage } from './services/profile-page.service.mjs';
import { buildErrorPage } from './services/error-page.service.mjs';
import { buildProofPage } from './services/proof-page.service.mjs';
import { validateSiteIntegrity } from './services/integrity.service.mjs';

const ROOT = join(dirname(fileURLToPath(import.meta.url)), '..', '..');
const t0 = performance.now();

const dataset = loadSiteDataset();
const integrity = validateSiteIntegrity(ROOT, dataset);

if (!integrity.ok) {
  console.error('[integrity] 发现阻断性错误：');
  integrity.errors.forEach(e => console.error('  ✗', e));
  process.exit(1);
}
if (integrity.warnings.length) {
  console.warn(`[integrity] ${integrity.warnings.length} 条提醒（不阻断构建）`);
}

const fontVersions = getFontVersions(ROOT);
const css = buildCssBundles(ROOT, fontVersions);
const js = buildJsBundles(ROOT);
const assets = { fonts: fontVersions, css: css.versions, js: js.versions };

const homeInfo = buildHomePage(ROOT, dataset, assets);
const volumeList = buildVolumePages(ROOT, dataset, assets);
buildProfilePage(ROOT, dataset, assets);
buildErrorPage(ROOT, dataset, assets);
const proofInfo = buildProofPage(ROOT, dataset);

const elapsed = (performance.now() - t0).toFixed(0);
const kb = n => `${(n / 1024).toFixed(1)}KB`;

console.log(`[build] 完成于 ${elapsed}ms · ${volumeList.length} 卷 · ${dataset.stats.photoCount} 张 · ${homeInfo.season}`);
console.log(`[css]   ${Object.entries(css.sizes).map(([k, v]) => `${k}(${kb(v)}, v=${css.versions[k]})`).join('  ')}`);
console.log(`[js]    ${Object.entries(js.sizes).map(([k, v]) => `${k}(${kb(v)}, v=${js.versions[k]})`).join('  ')}`);
console.log(`[proof] 待审 ${proofInfo.drafts} 处 · 提醒 ${proofInfo.notes} 条${proofInfo.missing.length ? ` · 字体缺字: ${proofInfo.missing.join('')}` : ''}`);
