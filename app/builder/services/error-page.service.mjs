/**
 * 应用层构建微服务 · 404 页面装配服务 (Error Page Assembler)
 */
import { readFileSync, writeFileSync } from 'node:fs';
import { join } from 'node:path';
import { minifyCss } from './css-bundle.service.mjs';
import { esc } from './template.service.mjs';

export function buildErrorPage(rootDir, dataset, assets) {
  const { siteCopy, profile } = dataset;
  const serifVer = assets.fonts['serif.woff2'] ? `?v=${assets.fonts['serif.woff2']}` : '';
  const errorCss = minifyCss(readFileSync(join(rootDir, 'presentation', 'styles', 'pages', 'error.css'), 'utf8'));
  const fontCss = `@font-face{font-family:"Noto Serif SC";src:url("fonts/serif.woff2${serifVer}") format("woff2");font-weight:200 400;font-display:swap}`;

  const html = `<!DOCTYPE html>
<html lang="${esc(siteCopy.lang)}">
<head>
  <meta charset="utf-8">
  <meta name="viewport" content="width=device-width, initial-scale=1">
  <title>${esc(siteCopy.notFound.title)} · ${esc(profile.brand)}</title>
  <meta name="robots" content="noindex">
  <link rel="icon" href="favicon.svg" type="image/svg+xml">
  <style>${fontCss}${errorCss}</style>
</head>
<body>
  <p class="n">${esc(siteCopy.notFound.code)}</p>
  <h1>${esc(siteCopy.notFound.heading)}</h1>
  <a href="./">${esc(siteCopy.notFound.cta)}</a>
</body>
</html>
`;

  writeFileSync(join(rootDir, '404.html'), html, 'utf8');
}
