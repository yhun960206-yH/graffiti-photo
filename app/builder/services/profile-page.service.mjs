/**
 * 应用层构建微服务 · 个人信息页装配服务 (Profile Page Assembler)
 * 消费数据层的 profile + contact + media 统计，输出 about.html。
 */
import { writeFileSync } from 'node:fs';
import { join } from 'node:path';
import { profile as profileSvc, contact as contactSvc } from '../../../data/index.mjs';
import { pickMotifs } from '../../../presentation/effects/decor-motifs.registry.js';
import {
  cnNum,
  esc,
  renderContactBlock,
  renderFontPreloads,
  renderMotifManifest,
  renderSeal,
  renderSpeculationRules,
} from './template.service.mjs';

export function buildProfilePage(rootDir, dataset, assets) {
  const { stats, siteCopy, profile, contact, visibleContacts } = dataset;
  const totalText = `${cnNum(stats.volumeCount)}卷 · ${stats.photoCount} 张`;
  const year = new Date().getFullYear();
  const facts = profileSvc.getProfileFacts(totalText);
  const motifs = pickMotifs(profile.decor);

  const tagsHtml = profile.tags
    .map(t => `          <li><span>${esc(t.no)}</span>${esc(t.label)}</li>`)
    .join('\n');

  const factsHtml = facts.map(f => {
    const val = f.gear
      ? f.gear.map(g => (g.nowrap ? `<span class="pf__nowrap">${esc(g.name)}</span>` : `<span>${esc(g.name)}</span>`)).join(' · ')
      : esc(f.value);
    return `          <div>
            <dt>${esc(f.term)}</dt>
            <dd>${val}</dd>
          </div>`;
  }).join('\n');

  const contactHtml = renderContactBlock(contact, visibleContacts, {
    eyebrow: siteCopy.profile.contactEyebrow,
    compact: false,
  });

  const html = `<!DOCTYPE html>
<html lang="${esc(siteCopy.lang)}" style="--ambient-bg:${esc(profile.themeColor)};background-color:${esc(profile.themeColor)}">
<head>
  <meta charset="utf-8">
  <meta name="viewport" content="width=device-width, initial-scale=1, viewport-fit=cover">
  <!-- 由 app/builder/build.mjs 自动生成：修改个人介绍请改 data/profile/profile.mjs，修改联系方式请改 data/contact/contact.mjs -->
  <title>${esc(siteCopy.profile.pageTitleSuffix)} · ${esc(profile.brand)}</title>
  <meta name="description" content="${esc(siteCopy.profile.metaDescription)}">
  <meta name="theme-color" content="${esc(profile.themeColor)}">
  <meta property="og:title" content="${esc(siteCopy.profile.pageTitleSuffix)} · ${esc(profile.brand)}">
  <meta property="og:description" content="${esc(siteCopy.profile.ogDescription)}">
  <meta property="og:image" content="${esc(profile.siteUrl + profile.ogImage)}">
  <meta property="og:url" content="${esc(profile.siteUrl)}about.html">
  <link rel="icon" href="favicon.svg" type="image/svg+xml">
  ${renderFontPreloads(assets.fonts)}
  <link rel="stylesheet" href="assets/profile.css?v=${assets.css['profile.css']}">
  <script>document.documentElement.classList.add('js')</script>
  ${renderSpeculationRules()}
</head>
<body class="theme-night profile-page" style="background-color:${esc(profile.themeColor)}" data-decor="${profile.decor.join(' ')}">
  <header class="bar" data-bar>
    <a class="bar__home" href="index.html">${esc(profile.brand)}</a>
    <a href="index.html#works">${esc(siteCopy.nav.works)}</a>
    <a href="index.html#about">${esc(siteCopy.nav.about)}</a>
  </header>

  <main class="pf">
    <article class="pf__card" aria-labelledby="pf-name">
      <div class="pf__aura" aria-hidden="true"></div>

      <aside class="pf__left">
        <div class="pf__stamp-wrap">
          ${renderSeal(profile, '', 'pf__seal', false)}
          <span class="pf__label">${esc(profile.roleLabel)}</span>
        </div>
        <h1 class="pf__name" id="pf-name" data-reveal="now">${esc(profile.author)}</h1>
      </aside>

      <section class="pf__right" aria-label="个人简介">
        <p class="pf__eyebrow">${esc(siteCopy.profile.eyebrow)}</p>
        <p class="pf__bio" data-reveal="now" style="--reveal-delay:140ms">${esc(profile.bio)}</p>

        <ul class="pf__tags" aria-label="偏好方向">
${tagsHtml}
        </ul>

        <dl class="pf__facts">
${factsHtml}
        </dl>
${contactHtml}

        <nav class="pf__nav" aria-label="页面导航">
          <a class="pf__link pf__link--back" href="index.html">${esc(siteCopy.nav.backHome)}</a>
          <a class="pf__link" href="index.html#works">${esc(siteCopy.nav.browseAll)}</a>
        </nav>
      </section>
    </article>
  </main>

  <footer class="pf__foot">
    <span>${esc(contactSvc.getCopyrightText(year))}</span>
  </footer>

  ${renderMotifManifest(motifs)}
  <script src="assets/profile.js?v=${assets.js['profile.js']}" defer></script>
</body>
</html>
`;

  writeFileSync(join(rootDir, 'about.html'), html, 'utf8');
}
