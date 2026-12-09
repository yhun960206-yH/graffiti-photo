/**
 * 应用层构建微服务 · 首页装配服务 (Home Page Assembler)
 * 消费纯净数据层 DTO，输出 index.html。
 */
import { writeFileSync } from 'node:fs';
import { join } from 'node:path';
import { media, contact as contactSvc } from '../../../data/index.mjs';
import { pickMotifs } from '../../../presentation/effects/decor-motifs.registry.js';
import {
  cnNum,
  esc,
  pad2,
  renderContactBlock,
  renderFontPreloads,
  renderMotifManifest,
  renderSeal,
  renderSpeculationRules,
  seasonOf,
} from './template.service.mjs';

const THUMBS = 6;

function renderVolumeEntry(v, idx, siteCopy) {
  const desk = media.pickAdaptiveCover(v, true);
  const mob = media.pickAdaptiveCover(v, false);
  const href = `series/${v.slug}.html`;

  const strip = v.photos.slice(0, THUMBS).map(photo => {
    const urls = media.getImageUrls(v.slug, photo.id);
    const alt = photo.title || `${v.title} ${pad2(photo.no)}`;
    return `<a href="${href}" tabindex="-1"><img data-src="${urls.sm}" alt="${esc(alt)}" style="aspect-ratio:${photo.ar}" decoding="async"></a>`;
  }).join('');

  const ledeLine = v.lede ? `\n              <p class="dir__lede">${esc(v.lede)}</p>` : '';
  const deskMeta = `data-light="${desk.light}" data-bg="${desk.urls.full}" data-pos="${desk.pos}" data-ar="${desk.ar}" data-fit="${desk.fit}"${desk.edge ? ` data-edge="${desk.edge}"` : ''}`;
  const mobMeta = `data-light-m="${mob.light}" data-bg-m="${mob.urls.full}" data-pos-m="${mob.pos}" data-ar-m="${mob.ar}" data-fit-m="${mob.fit}"${mob.edge ? ` data-edge-m="${mob.edge}"` : ''}`;

  return `
        <li class="dir__i" style="--k:${idx}">
          <button class="dir__h" type="button" aria-expanded="false" aria-controls="dir-${v.slug}" ${deskMeta} ${mobMeta}>
            <span class="dir__no">${cnNum(v.no)}</span><span class="dir__t">${esc(v.title)}</span><span class="dir__m">${esc(v.date.slice(0, 7))}</span>
          </button>
          <div class="dir__p" id="dir-${v.slug}" role="region" aria-label="${esc(v.title)}">
            <div class="dir__in">${ledeLine}
              <p class="dir__meta">${esc(v.kind)} · ${v.photoCount} 张</p>
              <div class="dir__strip">${strip}</div>
              <a class="dir__go" href="${href}">${esc(siteCopy.home.openVolumeCta)}</a>
            </div>
          </div>
        </li>`;
}

export function buildHomePage(rootDir, dataset, assets) {
  const {
    volumes,
    upcoming,
    heroCover,
    stats,
    siteCopy,
    profile,
    gearText,
    personSchema,
    contact,
    visibleContacts,
  } = dataset;

  const season = seasonOf(stats.latestDate);
  const totalText = `${cnNum(stats.volumeCount)}卷 · ${stats.photoCount} 张`;
  const year = new Date().getFullYear();
  const heroUrls = media.getImageUrls(heroCover.slug, heroCover.plate);
  const motifs = pickMotifs(heroCover.decor);

  const upcomingHtml = upcoming
    .map((u, k) => `        <li class="dir__i is-later" style="--k:${volumes.length + k}"><span class="dir__h"><span class="dir__no">${cnNum(volumes.length + k + 1)}</span><span class="dir__t">${esc(u.title)}</span><span class="dir__m">${esc(u.note)}</span></span></li>`)
    .join('\n');

  const aboutParagraphs = profile.about.paragraphs.map(p => `        <p>${esc(p)}</p>`).join('\n');
  const contactHtml = renderContactBlock(contact, visibleContacts, { compact: true });

  const html = `<!DOCTYPE html>
<html lang="${esc(siteCopy.lang)}" style="--ambient-bg:${esc(profile.homeThemeColor)};background-color:${esc(profile.homeThemeColor)}">
<head>
  <meta charset="utf-8">
  <meta name="viewport" content="width=device-width, initial-scale=1, viewport-fit=cover">
  <!-- 由 app/builder/build.mjs 自动生成 · 微服务三层架构（数据层 data/ · 应用层 app/ · 外观层 presentation/） -->
  <title>${esc(profile.brand)}</title>
  <meta name="description" content="${esc(siteCopy.home.metaDescription)}">
  <meta name="theme-color" content="${esc(profile.homeThemeColor)}">
  <meta property="og:title" content="${esc(profile.brand)}">
  <meta property="og:description" content="${esc(profile.motto)}">
  <meta property="og:image" content="${esc(profile.siteUrl + profile.ogImage)}">
  <meta property="og:url" content="${esc(profile.siteUrl)}">
  <link rel="icon" href="favicon.svg" type="image/svg+xml">
  ${renderFontPreloads(assets.fonts)}
  <link rel="preload" as="image" href="${heroUrls.full}" imagesrcset="${heroUrls.sm} 900w, ${heroUrls.full} 2400w" imagesizes="100vw" fetchpriority="high">
  <link rel="stylesheet" href="assets/home.css?v=${assets.css['home.css']}">
  <script>document.documentElement.classList.add('js')</script>
  <script type="application/ld+json">${JSON.stringify(personSchema)}</script>
  ${renderSpeculationRules()}
</head>
<body class="theme-night" style="background-color:${esc(profile.homeThemeColor)}" data-decor="${heroCover.decor.join(' ')}">
  <a class="skip" href="#works">${esc(siteCopy.nav.skipToDirectory)}</a>

  <header class="bar" data-bar>
    <a class="bar__home" href="#top">${esc(profile.brand)}</a>
    <a href="#works">${esc(siteCopy.nav.works)}</a>
    <a href="#about">${esc(siteCopy.nav.about)}</a>
  </header>

  <main id="top">
    <section class="hx" id="works" aria-label="${esc(siteCopy.home.heroAriaLabel)}">
      <div class="hx__bg" aria-hidden="true">
        <div class="hx__layer is-on" data-base>
          <img src="${heroUrls.full}" srcset="${heroUrls.sm} 900w, ${heroUrls.full} 2400w" sizes="100vw" alt="" style="object-position:${esc(heroCover.pos)}" fetchpriority="high" decoding="async">
        </div>
      </div>
      <div class="hx__fg">
        <div class="hx__top">
          ${renderSeal(profile)}
          <p class="hx__lede" data-reveal="now" style="--reveal-delay:180ms">${esc(profile.motto)}</p>
          <p class="hx__meta">${esc(siteCopy.edition)}　${esc(season)}　${esc(totalText)}</p>
        </div>
        <h1 class="hx__t" data-reveal="now">${esc(profile.brand)}</h1>
        <nav class="hx__dir" aria-label="${esc(siteCopy.home.directoryAriaLabel)}">
          <p class="hx__dirt">${esc(siteCopy.home.directoryTitle)}</p>
          <ol class="dir">${volumes.map((v, i) => renderVolumeEntry(v, i, siteCopy)).join('')}${upcomingHtml ? '\n' + upcomingHtml : ''}
          </ol>
        </nav>
      </div>
    </section>

    <section class="about" id="about" aria-labelledby="about-t">
      <h2 class="sr" id="about-t">${esc(siteCopy.home.aboutHeading)}</h2>
      <p class="about__lede" data-reveal>${esc(profile.about.lede)}</p>
      <div class="about__text" data-reveal>
${aboutParagraphs}
      </div>
      <p class="about__meta t-note">${esc(profile.author)}<br>${esc(profile.experienceLine)}<br>${esc(gearText)}</p>
    </section>

    <section class="close" aria-label="${esc(siteCopy.home.closingAriaLabel)}">
      ${renderSeal(profile)}
      <p class="t-note">${esc(siteCopy.home.closingNote)}</p>${contactHtml}
    </section>
  </main>

  <footer class="foot">
    <span>${esc(contactSvc.getCopyrightText(year))}</span>
    <a href="#top">${esc(siteCopy.nav.backTop)}</a>
  </footer>

  ${renderMotifManifest(motifs)}
  <script src="assets/home.js?v=${assets.js['home.js']}" defer></script>
</body>
</html>
`;

  writeFileSync(join(rootDir, 'index.html'), html, 'utf8');
  return { totalText, season };
}
