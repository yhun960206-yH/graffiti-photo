/**
 * 应用层构建微服务 · 卷册画册页装配服务 (Volume Page Assembler)
 * 消费纯净数据层 DTO（v.gallery / v.photos），输出扁平 #plates > figure.plate 与原生响应式 srcset 图片。
 */
import { mkdirSync, writeFileSync } from 'node:fs';
import { join } from 'node:path';
import { media, contact as contactSvc } from '../../../data/index.mjs';
import { pickMotifs } from '../../../presentation/effects/decor-motifs.registry.js';
import {
  cnNum,
  esc,
  pad2,
  renderFontPreloads,
  renderMotifManifest,
  renderSeal,
  renderSpeculationRules,
} from './template.service.mjs';

function renderPhotoCard(v, photo, stackIndex, siteCopy) {
  const urls = media.getImageUrls(v.slug, photo.id, '../');
  const altText = photo.title || `${v.title} ${pad2(photo.no)}`;
  const eager = photo.no <= 4;
  const loadAttr = eager ? 'loading="eager"' : 'loading="lazy"';
  const timePart = photo.date
    ? (photo.date === v.date ? '' : photo.date.startsWith(v.date + ' · ') ? photo.date.slice(v.date.length + 3) : photo.date)
    : '';
  const detail = [timePart, photo.exif].filter(Boolean).map(esc).join('　');

  const img = `<img src="${urls.sm}" srcset="${urls.sm} 900w, ${urls.full} 2400w" sizes="(max-width: 768px) 92vw, 72vw" data-full="${urls.full}" alt="${esc(altText)}" ${loadAttr} decoding="async">`;
  const frame = `<button class="plate__frame" type="button"${photo.title ? ` data-title="${esc(photo.title)}"` : ''} aria-label="${esc(siteCopy.volume.zoomAriaLabel)}">${img}</button>`;
  const story = photo.story ? `\n        <p class="tale" data-reveal>${esc(photo.story)}</p>` : '';

  return `<figure class="plate${photo.story ? ' has-tale' : ''}" data-no="${pad2(photo.no)}"${photo.light ? ` data-light="${photo.light}"` : ''} style="--z:${stackIndex + 2};--ar:${photo.ar};--r:${photo.ratio};--pos:${photo.pos}">
        <div class="plate__body">
          ${frame}
          <figcaption class="note">${photo.title ? `<span class="note__t">${esc(photo.title)}</span>` : ''}<span class="note__d">${detail}</span></figcaption>
        </div>${story}
      </figure>`;
}

export function buildVolumePages(rootDir, dataset, assets) {
  const { volumes, siteCopy, profile } = dataset;
  const outDir = join(rootDir, 'series');
  mkdirSync(outDir, { recursive: true });

  const year = new Date().getFullYear();
  const sealHtml = renderSeal(profile, '../');

  return volumes.map((v, idx) => {
    const prev = volumes[(idx - 1 + volumes.length) % volumes.length];
    const next = volumes[(idx + 1) % volumes.length];
    const coverUrls = media.getImageUrls(v.slug, v.cover, '../');
    const coverPhoto = v.photoMap.get(v.cover);
    const coverLight = v.coverLight;
    const motifs = pickMotifs(v.decor);

    const cardsHtml = v.gallery
      .map((photo, i) => `\n      ${renderPhotoCard(v, photo, i, siteCopy)}`)
      .join('');
    const endZ = v.gallery.length + 2;

    const ledeHtml = v.lede ? `<p class="cv__lede" data-reveal="now">${esc(v.lede)}</p>\n        ` : '';
    const desc = v.lede
      ? `${v.lede}　${profile.author}的摄影作品。`
      : `${v.title} · ${v.date} · ${v.photoCount} 张 · ${profile.author}的摄影作品。`;
    const ogDesc = v.lede || `${v.date} · ${v.photoCount} 张`;
    const essayHtml = (v.essay && v.essay.length)
      ? `\n      <div class="vi__text" data-reveal>${v.essay.map(p => `<p>${esc(p)}</p>`).join('')}</div>`
      : '';

    const html = `<!DOCTYPE html>
<html lang="${esc(siteCopy.lang)}" style="--ambient-bg:${esc(coverLight)};background-color:${esc(coverLight)}">
<head>
  <meta charset="utf-8">
  <meta name="viewport" content="width=device-width, initial-scale=1, viewport-fit=cover">
  <!-- 由 app/builder/build.mjs 自动生成：修改图片请改 data/media/volumes.mjs，修改文案请改 data/copy/volumes/${v.slug}.md -->
  <title>${esc(v.title)} · ${esc(profile.brand)}</title>
  <meta name="description" content="${esc(desc)}">
  <meta name="theme-color" content="${esc(coverLight)}">
  <meta property="og:title" content="${esc(v.title)} · ${esc(profile.brand)}">
  <meta property="og:description" content="${esc(ogDesc)}">
  <meta property="og:image" content="${esc(profile.siteUrl)}images/series/${v.slug}/${pad2(v.cover)}.jpg">
  <meta property="og:url" content="${esc(profile.siteUrl)}series/${v.slug}.html">
  <link rel="icon" href="../favicon.svg" type="image/svg+xml">
  ${renderFontPreloads(assets.fonts, '../')}
  <link rel="preload" as="image" href="${coverUrls.full}" imagesrcset="${coverUrls.sm} 900w, ${coverUrls.full} 2400w" imagesizes="(max-width: 768px) 100vw, 75vw" fetchpriority="high">
  <link rel="stylesheet" href="../assets/volume.css?v=${assets.css['volume.css']}">
  <script>document.documentElement.classList.add('js')</script>
  ${renderSpeculationRules()}
</head>
<body class="book${v.dark ? ' theme-night' : ''}" style="background-color:${esc(coverLight)}" data-cover-light="${esc(coverLight)}" data-decor="${v.decor.join(' ')}">
  <div class="ambient" aria-hidden="true"></div>
  <a class="skip" href="#plates">${esc(siteCopy.nav.skipToPlates)}</a>
  <header class="bar" data-bar>
    <a class="bar__home" href="../index.html#works">${esc(profile.brand)}</a>
    <span class="bar__n" data-count>01 / ${pad2(v.photoCount)}</span>
  </header>

  <main>
    <section class="cv">
      <div class="cv__img">
        <img class="cv__base" src="${coverUrls.full}" srcset="${coverUrls.sm} 900w, ${coverUrls.full} 2400w" sizes="(max-width: 768px) 100vw, 75vw" alt="${esc(coverPhoto?.title || v.title)}" style="object-position:${esc(v.coverPos)}" fetchpriority="high" decoding="async">
        <img class="cv__blur" src="${coverUrls.blur}" alt="" aria-hidden="true" style="object-position:${esc(v.coverPos)}" fetchpriority="high" decoding="async">
      </div>
      <h1 class="cv__t" data-reveal="now">${esc(v.title)}</h1>
      <div class="cv__side">
        ${sealHtml}
        ${ledeHtml}<div class="cv__meta"><p class="cv__date">${esc(v.date)}</p><p class="t-note">第${cnNum(v.no)}卷 · ${v.photoCount} 张</p></div>
      </div>
    </section>

    <section class="vi">${essayHtml}
      <p class="vi__meta t-note">${esc(v.gear)}</p>
    </section>

    <div class="plates" id="plates">${cardsHtml}
      <figure class="plate plate--end" data-light="${esc(coverLight)}" style="--z:${endZ}">
        <div class="plate__body">
          <div class="plate__frame vend-card">
            <img class="vend-card__bg" src="${coverUrls.blur}" alt="" aria-hidden="true" loading="lazy" decoding="async" style="object-position:${esc(v.coverPos)}">
            <div class="vend-card__in">
              <div class="vend">
                <div class="vend__head">
                  <div class="vend__stamp">
                    ${sealHtml}
                    <span class="vend__tag">第${cnNum(v.no)}卷 · ${esc(siteCopy.volume.endTagSuffix)}</span>
                  </div>
                  <span class="vend__no" aria-hidden="true">${pad2(v.no)}</span>
                </div>
                <div class="vend__body">
                  <p class="vend__t">${esc(v.title)}</p>
                  ${v.lede ? `<p class="vend__lede">${esc(v.lede)}</p>` : ''}
                </div>
                <div class="vend__meta">
                  <p class="t-note">${[v.date, `${v.photoCount} 张`, v.gear || `摄影 ${profile.author}`].map(esc).join(' · ')}</p>
                  <p class="t-note">${esc(contactSvc.getCopyrightText(year))}</p>
                </div>
              </div>
              <div class="vend-card__side">
                <nav class="vols" aria-label="${esc(siteCopy.volume.otherWorksAriaLabel)}">
                  <a class="vols__item vols__item--prev" href="${prev.slug}.html">
                    <span class="vols__k"><span class="vols__arr" aria-hidden="true">←</span> ${esc(siteCopy.volume.prevLabel)} · 第${cnNum(prev.no)}卷</span>
                    <span class="vols__t">${esc(prev.title)}</span>
                    <span class="vols__m">${esc(prev.date)} · ${prev.photoCount} 张</span>
                  </a>
                  <a class="vols__item vols__item--next" href="${next.slug}.html">
                    <span class="vols__k">${esc(siteCopy.volume.nextLabel)} · 第${cnNum(next.no)}卷 <span class="vols__arr" aria-hidden="true">→</span></span>
                    <span class="vols__t">${esc(next.title)}</span>
                    <span class="vols__m">${esc(next.date)} · ${next.photoCount} 张</span>
                  </a>
                </nav>
                <footer class="foot"><a href="../index.html">← ${esc(profile.brand)}首页</a><span class="foot__sep" aria-hidden="true">·</span><a href="../index.html#works">${esc(siteCopy.nav.allWorksDirectory)}</a></footer>
              </div>
            </div>
          </div>
          <figcaption class="note"><span class="note__t">${esc(siteCopy.volume.endCaptionPrefix + v.title)}</span><span class="note__d">第${cnNum(v.no)}卷 · ${esc(siteCopy.volume.endTagSuffix)}</span></figcaption>
        </div>
      </figure>
    </div>
  </main>

  <dialog class="lb" aria-label="${esc(siteCopy.volume.lightboxAriaLabel)}">
    <figure class="lb__fig"><img alt=""><figcaption><span class="lb__count"></span><span class="lb__t"></span></figcaption></figure>
    <div class="lb__bar">
      <button class="lb__btn lb__prev" type="button" aria-label="${esc(siteCopy.volume.lightboxPrev)}">←</button>
      <button class="lb__close" type="button">${esc(siteCopy.volume.lightboxClose)}</button>
      <button class="lb__btn lb__next" type="button" aria-label="${esc(siteCopy.volume.lightboxNext)}">→</button>
    </div>
  </dialog>

  ${renderMotifManifest(motifs)}
  <script src="../assets/volume.js?v=${assets.js['volume.js']}" defer></script>
</body>
</html>
`;

    writeFileSync(join(outDir, `${v.slug}.html`), html, 'utf8');
    return { slug: v.slug, title: v.title, count: v.photoCount, motifCount: Object.keys(motifs).length };
  });
}
