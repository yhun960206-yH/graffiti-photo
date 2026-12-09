/**
 * 数据层微服务 · 图片服务 (Media Data Service)
 * 职责：管理全部摄影卷册、纯净照片元数据、OKLab 主色调、边缘采样色与响应式封面匹配。
 * 原则：纯数据契约（DTO），零排版指令、零 DOM/样式耦合。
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

export function getHeroCover() {
  return { ...HERO_COVER, decor: [...(HERO_COVER.decor || [])] };
}

export function getUpcoming() {
  return upcoming.map(u => ({ ...u }));
}

export function getLightingMap() {
  return LIGHTING;
}

export function getPhotoLight(slug, photoId) {
  return LIGHTING[slug]?.plates?.[String(photoId)] || '';
}

export function getPhotoEdge(slug, photoId) {
  return LIGHTING[slug]?.edges?.[String(photoId)] || null;
}

export function isDarkVolume(volume) {
  return Boolean(LIGHTING[volume.slug]?.night ?? true);
}

export function getPhotoRatio(volume, photoId) {
  const edge = getPhotoEdge(volume.slug, photoId);
  if (edge && edge.r) return edge.r;
  const p = volume.photoMap?.get(photoId) || volume.photos.find(x => x.id === photoId);
  return parseRatio(p?.ar);
}

export function getImageUrls(slug, photoId, prefix = '') {
  const id = pad2(photoId);
  return {
    full: `${prefix}images/series/${slug}/${id}.jpg`,
    sm: `${prefix}images/series/${slug}/sm-${id}.jpg`,
    blur: `${prefix}images/series/${slug}/blur-${id}.webp`,
  };
}

/**
 * 按窗口方向（横屏 / 竖屏）挑选最佳代表封面图及边缘延展策略
 */
export function pickAdaptiveCover(volume, wantLandscape) {
  const f = volume.feature || { plate: volume.cover };
  const byId = id => volume.photoMap.get(id);
  const matches = wantLandscape ? (r => r > 1.05) : (r => r < 0.95);

  const finish = (id, pos, matched) => {
    const edge = getPhotoEdge(volume.slug, id);
    return {
      id,
      pos,
      ar: round4(getPhotoRatio(volume, id)),
      fit: matched ? 'cover' : (wantLandscape ? 'right' : 'top'),
      edge: edge ? (wantLandscape ? edge.l : edge.b).join(',') : '',
      light: getPhotoLight(volume.slug, id),
      urls: getImageUrls(volume.slug, id),
    };
  };

  if (!wantLandscape && f.plateM && byId(f.plateM)) {
    return finish(f.plateM, f.posM || byId(f.plateM).pos || '50% 35%', matches(getPhotoRatio(volume, f.plateM)));
  }
  if (f.plate && byId(f.plate) && matches(getPhotoRatio(volume, f.plate))) {
    return finish(f.plate, f.pos || byId(f.plate).pos || '50% 38%', true);
  }
  if (volume.cover && byId(volume.cover) && matches(getPhotoRatio(volume, volume.cover))) {
    return finish(volume.cover, volume.coverPos || byId(volume.cover).pos || '50% 35%', true);
  }

  const ordered = volume.photos.map(p => p.id);
  let hit = ordered.find(id => matches(getPhotoRatio(volume, id)));
  if (hit) {
    const pos = (hit === f.plate && f.pos) || (hit === volume.cover && volume.coverPos) || byId(hit).pos || '50% 38%';
    return finish(hit, pos, true);
  }

  if (!wantLandscape) hit = ordered.find(id => getPhotoRatio(volume, id) <= 1.05);
  const chosen = hit || f.plate || volume.cover || ordered[0];
  const pos = (chosen === f.plate && f.pos) || (chosen === volume.cover && volume.coverPos) || byId(chosen)?.pos || '50% 38%';
  return finish(chosen, pos, false);
}

/**
 * 输出标准化卷册 DTO（含照片序号、光照底色、封面与画册正文列表）
 */
export function listVolumes() {
  return rawVolumes.map((v, idx) => {
    let seq = 2;
    const photos = v.photos.map(raw => {
      const no = raw.id === v.cover ? 1 : seq++;
      return {
        id: raw.id,
        no,
        ar: raw.ar,
        ratio: round4(parseRatio(raw.ar)),
        pos: raw.pos || '50% 50%',
        date: raw.date || '',
        exif: raw.exif || '',
        light: getPhotoLight(v.slug, raw.id),
        coverOnly: Boolean(raw.coverOnly),
        title: '',
        story: '',
      };
    });
    const photoMap = new Map(photos.map(p => [p.id, p]));
    const gallery = photos.filter(p => !p.coverOnly);
    const dark = isDarkVolume(v);
    const coverLight = getPhotoLight(v.slug, v.cover) || (dark ? '#17171a' : '#f2efe7');

    return {
      slug: v.slug,
      no: idx + 1,
      kind: v.kind,
      year: v.year,
      date: v.date,
      decor: [...(v.decor || [])],
      gear: v.gear,
      cover: v.cover,
      coverPos: v.coverPos || '50% 50%',
      coverLight,
      feature: v.feature ? { ...v.feature } : null,
      dark,
      photoCount: photos.length,
      photos,
      gallery,
      photoMap,
      title: v.slug,
      lede: '',
      essay: [],
    };
  });
}

export function getCatalogStats(volumes = listVolumes()) {
  const photoCount = volumes.reduce((sum, v) => sum + v.photoCount, 0);
  return {
    volumeCount: volumes.length,
    photoCount,
    latestDate: volumes[0]?.date || '',
    oldestDate: volumes[volumes.length - 1]?.date || '',
  };
}
