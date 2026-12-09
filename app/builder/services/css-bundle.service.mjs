/**
 * 应用层构建微服务 · CSS 模块打包与压缩服务 (CSS Bundle Service)
 * 职责：将外观层拆分的原子 CSS 微模块按页面组装成单文件压缩产物（零 @import 瀑布流），
 *      自动注入字体内容哈希版本号，并返回每份产物的 SHA-1 缓存指纹。
 */
import { createHash } from 'node:crypto';
import { existsSync, mkdirSync, readdirSync, readFileSync, writeFileSync } from 'node:fs';
import { join } from 'node:path';

export function sha8(bufOrStr) {
  const input = typeof bufOrStr === 'string' ? bufOrStr.replace(/\r\n/g, '\n') : bufOrStr;
  return createHash('sha1').update(input).digest('hex').slice(0, 8);
}

export function getFontVersions(rootDir) {
  const fontsDir = join(rootDir, 'fonts');
  if (!existsSync(fontsDir)) return {};
  const out = {};
  for (const f of readdirSync(fontsDir)) {
    if (f.endsWith('.woff2')) {
      out[f] = sha8(readFileSync(join(fontsDir, f)));
    }
  }
  return out;
}

/**
 * 安全的 CSS 压缩：保护 data: URL 与字符串字面量，去除注释与多余空白
 */
export function minifyCss(css) {
  const strings = [];
  let safe = css.replace(/(["'])(?:\\.|(?!\1).)*\1/g, m => {
    const idx = strings.push(m) - 1;
    return `__STR_${idx}__`;
  });
  safe = safe
    .replace(/\/\*[\s\S]*?\*\//g, '')
    .replace(/\s+/g, ' ')
    .replace(/\s*([{};,>~])\s*/g, '$1')
    .replace(/:\s+/g, ':')
    .replace(/;}/g, '}')
    .trim();
  return safe.replace(/__STR_(\d+)__/g, (_, i) => strings[Number(i)]);
}

const CSS_BUNDLES = {
  home: [
    'tokens.css',
    'fonts.css',
    'base.css',
    'components/navbar.css',
    'components/seal.css',
    'components/contact.css',
    'components/decor.css',
    'pages/home.css',
  ],
  volume: [
    'tokens.css',
    'fonts.css',
    'base.css',
    'components/navbar.css',
    'components/seal.css',
    'components/cover.css',
    'components/plate.css',
    'components/lightbox.css',
    'components/decor.css',
    'pages/volume.css',
  ],
  profile: [
    'tokens.css',
    'fonts.css',
    'base.css',
    'components/navbar.css',
    'components/seal.css',
    'components/contact.css',
    'components/decor.css',
    'pages/profile.css',
  ],
};

export function buildCssBundles(rootDir, fontVersions) {
  const stylesDir = join(rootDir, 'presentation', 'styles');
  const assetsDir = join(rootDir, 'assets');
  mkdirSync(assetsDir, { recursive: true });

  const versions = {};
  const sizes = {};

  for (const [name, files] of Object.entries(CSS_BUNDLES)) {
    let combined = files
      .map(rel => readFileSync(join(stylesDir, rel), 'utf8').replace(/\r\n/g, '\n'))
      .join('\n');

    // Stamp font content hashes
    combined = combined.replace(
      /(\.\.\/fonts\/)([\w-]+\.woff2)(?:\?v=\w+)?/g,
      (m, pre, file) => (fontVersions[file] ? `${pre}${file}?v=${fontVersions[file]}` : m)
    );

    const min = minifyCss(combined);
    const outFile = join(assetsDir, `${name}.css`);
    writeFileSync(outFile, min, 'utf8');
    versions[`${name}.css`] = sha8(min);
    sizes[`${name}.css`] = Buffer.byteLength(min, 'utf8');
  }

  return { versions, sizes };
}
