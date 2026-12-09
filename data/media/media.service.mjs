/**
 * 数据层微服务 · 图片服务 (Media Data Service)
 * 职责：管理全部摄影卷册、单张图片元数据、OKLab 光照底色、边缘采样色与响应式封面匹配。
 * 约束：纯数据查询与计算，不触碰任何 DOM 或页面排版模板。
 */
import { readFileSync } from 'node:fs';
import { dirname, join } from 'node:path';
import { fileURLToPath } from 'node:url';
import { HERO_COVER, upcoming, volumes as rawVolumes } from './volumes.mjs';

const HERE = dirname(fileURLToPath(import.meta.url));
const LIGHTING = JSON.parse(readFileSync(join(HERE, 'lighting.json'), 'utf8'));

export const pad2 = n => String(n).padStart(2, '0');

export function parseRatio(ar) {
  const [w, h] = String(ar || '1/1').split('/').map(Number);
  return (w && h) ? w / h : (Number(ar) || 1);
}

export const round4 = x => Math.round(x * 10000) / 10000;

export function normalizeItem(x) {
  return typeof x === 'object' && x !== null ? x : { n: x };
}

export function getHeroCover() {
  return { ...HERO_COVER };
}

export function getUpcoming() {
  return upcoming.map(u => ({ ...u }));
}

export function getLightingMap() {
  return LIGHTING;
}

export function getPlateLight(slug, plateNo) {
  return LIGHTING[slug]?.plates?.[String(plateNo)] || '';
}

export function getPlateEdge(slug, plateNo) {
  return LIGHTING[slug]?.edges?.[String(plateNo)] || null;
}

export function isDarkVolume(volume) {
  return Boolean(LIGHTING[volume.slug]?.night || volume.theme === 'night');
}

export function getPlateRatio(volume, plateNo) {
  const edge = getPlateEdge(volume.slug, plateNo);
  if (edge && edge.r) return edge.r;
  return parseRatio(volume.plates[plateNo]?.ar);
}

export function getImageUrls(slug, plateNo, prefix = '') {
  const id = pad2(plateNo);
  return {
    full: `${prefix}images/series/${slug}/${id}.jpg`,
    sm: `${prefix}images/series/${slug}/sm-${id}.jpg`,
    glow: `${prefix}images/series/${slug}/glow-${id}.webp`,
    blur: `${prefix}images/series/${slug}/blur-${id}.webp`,
  };
}

/**
 * 若卷册未手写 spreads，按画面比例自动编排版式序列
 */
export function getSpreads(volume) {
  if (volume.spreads) return volume.spreads;
  const ns = Object.keys(volume.plates).map(Number).filter(n => n !== volume.cover);
  const out = [];
  let i = 0;
  let side = 0;
  while (i < ns.length) {
    const r = parseRatio(volume.plates[ns[i]].ar);
    const r1 = ns[i + 1] && parseRatio(volume.plates[ns[i + 1]].ar);
    const r2 = ns[i + 2] && parseRatio(volume.plates[ns[i + 2]].ar);
    if (r >= 2) {
      const run = [];
      while (i < ns.length && parseRatio(volume.plates[ns[i]].ar) >= 2) run.push(ns[i++]);
      out.push({ layout: run.length > 1 ? 'emaki' : 'cinema', plates: run });
      continue;
    }
    if (r >= 1.7) { out.push({ layout: 'wide', plates: [ns[i++]] }); continue; }
    if (r < 0.8 && r1 && r1 < 0.8 && r2 && r2 < 0.8) {
      out.push({ layout: 'screen', plates: ns.slice(i, i + 3) });
      i += 3;
      continue;
    }
    if (r1 && out.length % 3 === 1) {
      out.push({ layout: 'pair', plates: [ns[i], ns[i + 1]] });
      i += 2;
      continue;
    }
    out.push(
      r < 0.8 && out.length % 4 === 2
        ? { layout: 'scroll', plates: [ns[i++]] }
        : { layout: 'single', align: ['l', 'r', 'c'][side++ % 3], plates: [ns[i++]] }
    );
  }
  return out;
}

/**
 * 计算卷册中每张照片的阅读顺序编号（封面恒为 1，其余按 spreads 顺序）
 */
export function getPlateNumbers(volume) {
  const map = { [volume.cover]: 1 };
  let seq = 2;
  for (const s of getSpreads(volume)) {
    for (const entry of s.plates) {
      const n = normalizeItem(entry).n;
      if (!(n in map)) map[n] = seq++;
    }
  }
  return map;
}

export function getOrderedPlateIds(volume) {
  const nums = getPlateNumbers(volume);
  return Object.keys(nums).map(Number).sort((a, b) => nums[a] - nums[b]);
}

export function countPlates(volume) {
  return Object.keys(volume.plates).length;
}

/**
 * 按窗口方向（横屏 / 竖屏）挑选最佳代表封面图及边缘延展策略
 */
export function pickAdaptiveCover(volume, wantLandscape) {
  const f = volume.feature || { plate: volume.cover };
  const matches = wantLandscape ? (r => r > 1.05) : (r => r < 0.95);
  const finish = (n, pos, matched) => {
    const edge = getPlateEdge(volume.slug, n);
    return {
      n,
      pos,
      ar: round4(getPlateRatio(volume, n)),
      fit: matched ? 'cover' : (wantLandscape ? 'right' : 'top'),
      edge: edge ? (wantLandscape ? edge.l : edge.b).join(',') : '',
      light: getPlateLight(volume.slug, n),
      urls: getImageUrls(volume.slug, n),
    };
  };

  if (!wantLandscape && f.plateM && volume.plates[f.plateM]) {
    return finish(f.plateM, f.posM || volume.plates[f.plateM].pos || '50% 35%', matches(getPlateRatio(volume, f.plateM)));
  }
  if (f.plate && volume.plates[f.plate] && matches(getPlateRatio(volume, f.plate))) {
    return finish(f.plate, f.pos || volume.plates[f.plate].pos || '50% 38%', true);
  }
  if (volume.cover && volume.plates[volume.cover] && matches(getPlateRatio(volume, volume.cover))) {
    return finish(volume.cover, volume.coverPos || volume.plates[volume.cover].pos || '50% 35%', true);
  }

  const nums = getPlateNumbers(volume);
  const ordered = Object.keys(volume.plates)
    .map(Number)
    .sort((a, b) => (nums[a] ?? 999) - (nums[b] ?? 999) || a - b);

  let hit = ordered.find(n => matches(getPlateRatio(volume, n)));
  if (hit) {
    const pos = (hit === f.plate && f.pos) || (hit === volume.cover && volume.coverPos) || volume.plates[hit].pos || '50% 38%';
    return finish(hit, pos, true);
  }

  if (!wantLandscape) hit = ordered.find(n => getPlateRatio(volume, n) <= 1.05);
  const chosen = hit || f.plate || volume.cover || ordered[0];
  const pos = (chosen === f.plate && f.pos) || (chosen === volume.cover && volume.coverPos) || volume.plates[chosen].pos || '50% 38%';
  return finish(chosen, pos, false);
}

/**
 * 返回所有卷册的浅克隆与自动卷号（不污染原始模块数据）
 */
export function listVolumes() {
  return rawVolumes.map((v, idx) => ({
    ...v,
    no: idx + 1,
    dark: isDarkVolume(v),
    plateCount: countPlates(v),
    plates: Object.fromEntries(
      Object.entries(v.plates).map(([k, p]) => [k, { ...p }])
    ),
  }));
}

export function getCatalogStats(volumes = listVolumes()) {
  const photoCount = volumes.reduce((sum, v) => sum + countPlates(v), 0);
  return {
    volumeCount: volumes.length,
    photoCount,
    latestDate: volumes[0]?.date || '',
    oldestDate: volumes[volumes.length - 1]?.date || '',
  };
}
