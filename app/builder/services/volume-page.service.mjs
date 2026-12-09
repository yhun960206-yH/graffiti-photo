/**
 * 应用层构建微服务 · 卷册画册页装配服务 (Volume Page Assembler)
 * 消费数据层的 media / copy / profile / contact，为每卷输出 series/<slug>.html，
 * 并仅嵌入该卷实际使用的背景插画 SVG（按页摇树裁剪）。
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

const FLOAT_LAYOUTS = new Set(['wide', 'cinema', 'emaki']);

function renderPlate(v, entry, no, { layout, siteCopy, forceAr } = {}) {
  const it = media.normalizeItem(entry);
  const p = v.plates[it.n];
  const ar = forceAr || it.ar || p.ar;
  const urls = media.getImageUrls(v.slug, it.n, '../');
  const altText = p.t || `${v.title} ${pad2(no)}`;
  const titleText = p.t || '';
  const eager = no <= 5;
  const loadAttr = eager ? 'loading="eager"' : 'loading="lazy"';
  const lit = media.getPlateLight(v.slug, it.n);

  const img = `<img src="${urls.sm}" data-full="${urls.full}" alt="${esc(altText)}" ${loadAttr} decoding="async">`;
  const glow = lit
    ? `<img class="glow" src="${urls.glow}" alt="" aria-hidden="true" ${loadAttr} decoding="async">\n          `
    : '';
  const frame = `<button class="plate__frame" type="button"${titleText ? ` data-title="${esc(titleText)}"` : ''} aria-label="${esc(siteCopy.volume.zoomAriaLabel)}">${img}</button>`;

  const timePart = p.d
    ? (p.d === v.date ? '' : p.d.startsWith(v.date + ' · ') ? p.d.slice(v.date.length + 3) : p.d)
    : '';
  const detail = [timePart, p.x].filter(Boolean).map(esc).join('　');
  const isFloat = Boolean(p.s && FLOAT_LAYOUTS.has(layout));
  const tale = p.s && !isFloat ? `<p class="tale" data-fx="tale">${esc(p.s)}</p>` : '';

  return {
    tale,
    html: `<figure class="plate${p.s ? ' has-tale' : ''}" data-no="${pad2(no)}"${lit ? ` data-light="${lit}"` : ''} style="--ar:${ar};--r:${media.round4(media.parseRatio(ar))};--pos:${it.pos || p.pos || '50% 50%'}">
        <div class="plate__body">
          ${glow}${frame}${isFloat ? `\n          <p class="tale tale--float" data-fx="tale">${esc(p.s)}</p>` : ''}
          <figcaption class="note">${p.t ? `<span class="note__t">${esc(p.t)}</span>` : ''}<span class="note__d">${detail}</span></figcaption>
        </div>
      </figure>`,
  };
}

function renderSpread(v, s, nums, siteCopy) {
  const make = (x, extra = {}) => renderPlate(v, x, nums[media.normalizeItem(x).n], { layout: s.layout, siteCopy, ...extra });
  const wrapInner = list => list.map(q => q.html.replace('</figure>', q.tale ? `  ${q.tale}\n      </figure>` : '</figure>')).join('\n      ');

  switch (s.layout) {
    case 'screen': {
      const ars = s.plates.map(x => media.normalizeItem(x).ar || v.plates[media.normalizeItem(x).n].ar);
      const sum = ars.reduce((acc, a) => acc + media.parseRatio(a), 0);
      return `<div class="row row--${s.plates.length}" style="--sum:${media.round4(sum)};--n:${s.plates.length}">
      ${wrapInner(s.plates.map(x => make(x)))}
    </div>`;
    }
    case 'emaki':
      return s.plates.map(x => make(x, { forceAr: media.normalizeItem(x).ar || '2.35/1' }).html).join('\n    ');
    case 'pair':
      return `<div class="pair">${wrapInner(s.plates.map(x => make(x)))}</div>`;
    default: {
      const q = s.layout === 'scroll'
        ? make(s.plates[0], { forceAr: media.normalizeItem(s.plates[0]).ar || '1/2' })
        : make(s.plates[0]);
      return q.html + (q.tale ? `\n    ${q.tale.replace('class="tale"', 'class="tale tale--side"')}` : '');
    }
  }
}

export function buildVolumePages(rootDir, dataset, assets) {
  const { volumes, siteCopy, profile } = dataset;
  const outDir = join(rootDir, 'series');
  mkdirSync(outDir, { recursive: true });

  const year = new Date().getFullYear();
  const sealHtml = renderSeal(profile, '../');

  return volumes.map((v, idx) => {
    const nums = media.getPlateNumbers(v);
    const spreads = media.getSpreads(v);
    const prev = volumes[(idx - 1 + volumes.length) % volumes.length];
    const next = volumes[(idx + 1) % volumes.length];
    const coverUrls = media.getImageUrls(v.slug, v.cover, '../');
    const coverLight = media.getPlateLight(v.slug, v.cover) || (v.dark ? '#17171a' : '#f2efe7');
    const motifs = pickMotifs(v.decor || []);

    const bodyHtml = spreads.map(s => `
    <section class="sp sp--${s.layout}${s.align ? ' sp--' + s.align : ''}">
    ${renderSpread(v, s, nums, siteCopy)}
    </section>`).join('');

    const ledeHtml = v.lede ? `<p class="cv__lede">${esc(v.lede)}</p>\n        ` : '';
    const desc = v.lede
      ? `${v.lede}　${profile.author}的摄影作品。`
      : `${v.title} · ${v.date} · ${v.plateCount} 张 · ${profile.author}的摄影作品。`;
    const ogDesc = v.lede || `${v.date} · ${v.plateCount} 张`;
    const essayHtml = (v.essay && v.essay.length)
      ? `\n      <div class="vi__text">${v.essay.map(p => `<p>${esc(p)}</p>`).join('')}</div>`
      : '';

    const html = `<!DOCTYPE html>
<html lang="${esc(siteCopy.lang)}" style="background-color:${esc(coverLight)}">
<head>
  <meta charset="utf-8">
  <meta name="viewport" content="width=device-width, initial-scale=1, viewport-fit=cover">
  <!-- 由 app/builder/build.mjs 自动生成：修改图片数据请改 data/media/volumes.mjs，修改文案请改 data/copy/volumes/${v.slug}.md -->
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
<body class="book${v.dark ? ' theme-night' : ''}" style="background-color:${esc(coverLight)};--ambient-bg:${esc(coverLight)}" data-decor="${(v.decor || []).join(' ')}">
  <div class="ambient" aria-hidden="true"></div>
  <a class="skip" href="#plates">${esc(siteCopy.nav.skipToPlates)}</a>
  <header class="bar" data-bar>
    <a class="bar__home" href="../index.html#works">${esc(profile.brand)}</a>
    <span class="bar__n" data-count>01 / ${pad2(v.plateCount)}</span>
  </header>

  <main>
    <section class="cv">
      <div class="cv__img">
        <img class="cv__base" src="${coverUrls.full}" srcset="${coverUrls.sm} 900w, ${coverUrls.full} 2400w" sizes="(max-width: 768px) 100vw, 75vw" alt="${esc(v.plates[v.cover]?.t || v.title)}" style="object-position:${esc(v.coverPos || '50% 50%')}" fetchpriority="high" decoding="async">
        <img class="cv__blur" src="${coverUrls.blur}" alt="" aria-hidden="true" style="object-position:${esc(v.coverPos || '50% 50%')}" fetchpriority="high" decoding="async">
      </div>
      <h1 class="cv__t" data-fx="ink">${esc(v.title)}</h1>
      <div class="cv__side">
        ${sealHtml}
        ${ledeHtml}<div class="cv__meta"><p class="cv__date">${esc(v.date)}</p><p class="t-note">第${cnNum(v.no)}卷 · ${v.plateCount} 张</p></div>
      </div>
    </section>

    <section class="vi">${essayHtml}
      <p class="vi__meta t-note">${esc(v.gear)}</p>
    </section>

    <div class="plates" id="plates">${bodyHtml}
      <figure class="plate plate--end" data-light="${esc(coverLight)}">
        <div class="plate__body">
          ${coverLight ? `<img class="glow" src="${coverUrls.glow}" alt="" aria-hidden="true" loading="lazy" decoding="async">\n          ` : ''}<div class="plate__frame vend-card">
            <img class="vend-card__bg" src="${coverUrls.blur}" alt="" aria-hidden="true" loading="lazy" decoding="async" style="object-position:${esc(v.coverPos || '50% 50%')}">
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
                  <p class="t-note">${[v.date, `${v.plateCount} 张`, v.gear || `摄影 ${profile.author}`].map(esc).join(' · ')}</p>
                  <p class="t-note">${esc(contactSvc.getCopyrightText(year))}</p>
                </div>
              </div>
              <div class="vend-card__side">
                <nav class="vols" aria-label="${esc(siteCopy.volume.otherWorksAriaLabel)}">
                  <a class="vols__item vols__item--prev" href="${prev.slug}.html">
                    <span class="vols__k"><span class="vols__arr" aria-hidden="true">←</span> ${esc(siteCopy.volume.prevLabel)} · 第${cnNum(prev.no)}卷</span>
                    <span class="vols__t">${esc(prev.title)}</span>
                    <span class="vols__m">${esc(prev.date)} · ${prev.plateCount} 张</span>
                  </a>
                  <a class="vols__item vols__item--next" href="${next.slug}.html">
                    <span class="vols__k">${esc(siteCopy.volume.nextLabel)} · 第${cnNum(next.no)}卷 <span class="vols__arr" aria-hidden="true">→</span></span>
                    <span class="vols__t">${esc(next.title)}</span>
                    <span class="vols__m">${esc(next.date)} · ${next.plateCount} 张</span>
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
    return { slug: v.slug, title: v.title, count: v.plateCount, motifCount: Object.keys(motifs).length };
  });
}
