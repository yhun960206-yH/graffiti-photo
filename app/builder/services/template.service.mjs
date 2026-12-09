/**
 * 应用层构建微服务 · 模板与公共片段服务 (Template Service)
 */

const DIG = ['〇', '一', '二', '三', '四', '五', '六', '七', '八', '九'];

export const esc = s => String(s ?? '')
  .replace(/&/g, '&amp;')
  .replace(/</g, '&lt;')
  .replace(/>/g, '&gt;')
  .replace(/"/g, '&quot;');

export const pad2 = n => String(n).padStart(2, '0');

export function cnNum(n) {
  if (n <= 10) return n === 10 ? '十' : DIG[n];
  if (n < 20) return '十' + DIG[n % 10];
  if (n < 100) return DIG[Math.floor(n / 10)] + '十' + (n % 10 ? DIG[n % 10] : '');
  return String(n);
}

export function seasonOf(dateStr) {
  const m = String(dateStr || '').match(/^(\d{4})\.(\d{2})/);
  if (!m) return '';
  const yr = [...m[1]].map(d => DIG[Number(d)]).join('');
  const mo = Number(m[2]);
  const s = mo >= 3 && mo <= 5 ? '春' : mo >= 6 && mo <= 8 ? '夏' : mo >= 9 && mo <= 11 ? '秋' : '冬';
  return `${yr} ${s}`;
}

export function renderSeal(profile, prefix = '', extraClass = '', interactive = true) {
  const chars = profile.seal.map(c => `<span>${esc(c)}</span>`).join('');
  const cls = extraClass ? `seal ${extraClass}` : 'seal';
  if (!interactive) {
    return `<span class="${cls}" aria-hidden="true">${chars}</span>`;
  }
  return `<a class="${cls}" href="${prefix}about.html" aria-label="${esc(profile.sealAriaLabel)}" title="${esc(profile.sealTitle)}">${chars}</a>`;
}

export function renderFontPreloads(fontVersions, prefix = '') {
  const serif = fontVersions['serif.woff2'] ? `serif.woff2?v=${fontVersions['serif.woff2']}` : 'serif.woff2';
  const sans = fontVersions['sans.woff2'] ? `sans.woff2?v=${fontVersions['sans.woff2']}` : 'sans.woff2';
  return [
    `<link rel="preload" as="font" type="font/woff2" href="${prefix}fonts/${serif}" crossorigin>`,
    `<link rel="preload" as="font" type="font/woff2" href="${prefix}fonts/${sans}" crossorigin>`,
  ].join('\n  ');
}

export function renderMotifManifest(motifs) {
  if (!motifs || !Object.keys(motifs).length) return '';
  // Escape </script> defensively
  const json = JSON.stringify(motifs).replace(/<\//g, '<\\/');
  return `<script type="application/json" id="decor-motifs">${json}</script>`;
}

export function renderSpeculationRules() {
  return `<script type="speculationrules">{"prefetch":[{"source":"document","where":{"and":[{"href_matches":"*"},{"not":{"href_matches":"#*"}}]},"eagerness":"moderate"}]}</script>`;
}

export function renderContactBlock(contact, visibleChannels, { eyebrow = 'CONTACT', compact = false } = {}) {
  if (!visibleChannels.length) {
    if (compact) return '';
    return `
        <div class="contact-block" aria-label="联系方式">
          <div class="contact-block__head">
            <span class="contact-block__title">${esc(eyebrow)}</span>
          </div>
          <p class="contact-block__status">${esc(contact.status)}</p>
        </div>`;
  }

  const items = visibleChannels.map(ch => {
    if (ch.href && !ch.copyable) {
      const ext = /^https?:\/\//.test(ch.href) ? ' target="_blank" rel="noopener noreferrer"' : '';
      return `<a class="contact-item" href="${esc(ch.href)}"${ext}><span class="contact-item__k">${esc(ch.label)}</span><span>${esc(ch.value || ch.href)}</span></a>`;
    }
    return `<button class="contact-item" type="button" data-copy="${esc(ch.value)}" data-copy-label="${esc(ch.label)}"><span class="contact-item__k">${esc(ch.label)}</span><span>${esc(ch.value)}</span></button>`;
  }).join('');

  return `
        <div class="contact-block" aria-label="联系方式">
          <div class="contact-block__head">
            <span class="contact-block__title">${esc(eyebrow)}</span>
            ${contact.status ? `<span class="contact-block__status">${esc(contact.status)}</span>` : ''}
          </div>
          <div class="contact-list">${items}</div>
        </div>`;
}
