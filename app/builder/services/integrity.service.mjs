/**
 * 应用层构建微服务 · 数据与资产完整性校验服务 (Integrity Validator)
 * 职责：在构建阶段拦截断图、缺失光照数据、无效插画标识、文案失配等问题。
 */
import { existsSync } from 'node:fs';
import { join } from 'node:path';
import { media } from '../../../data/index.mjs';
import { DECOR_MOTIFS } from '../../../presentation/effects/decor-motifs.registry.js';

export function validateSiteIntegrity(rootDir, dataset) {
  const errors = [];
  const warnings = [];

  for (const v of dataset.volumes) {
    if (!v.title) errors.push(`[copy] ${v.slug} 缺少卷名`);
    if (!v.photoMap.has(v.cover)) errors.push(`[media] ${v.slug} 封面图 ${v.cover} 不存在`);

    for (const m of v.decor || []) {
      if (!DECOR_MOTIFS[m]) errors.push(`[presentation] ${v.slug} 引用了未注册的背景插画 "${m}"`);
    }

    for (const p of v.photos) {
      const urls = media.getImageUrls(v.slug, p.id);
      if (!existsSync(join(rootDir, urls.full))) errors.push(`[media] 缺少原图 ${urls.full}`);
      if (!existsSync(join(rootDir, urls.sm))) errors.push(`[media] 缺少缩略图 ${urls.sm}`);
      if (!p.light) warnings.push(`[light] ${v.slug}/${p.id} 缺少 OKLab 底色数据`);
      if (p.id === v.cover && !existsSync(join(rootDir, urls.blur))) {
        warnings.push(`[media] 缺少封面模糊图 ${urls.blur}`);
      }
    }
  }

  const hero = media.getImageUrls(dataset.heroCover.slug, dataset.heroCover.plate);
  if (!existsSync(join(rootDir, hero.full))) errors.push(`[media] 缺少首页主图 ${hero.full}`);
  if (!existsSync(join(rootDir, dataset.profile.ogImage))) errors.push(`[profile] 缺少 OG 分享图 ${dataset.profile.ogImage}`);
  if (!existsSync(join(rootDir, 'images', 'grain.webp'))) warnings.push('[presentation] 缺少纸纹图片 images/grain.webp');

  return { ok: errors.length === 0, errors, warnings };
}
