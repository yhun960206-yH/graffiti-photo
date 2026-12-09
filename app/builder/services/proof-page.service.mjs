/**
 * 应用层构建微服务 · 本地校对页生成服务 (Proofing Page Assembler)
 * 仅在本地生成 proof.html（已写入 .gitignore，不发布上线）。
 */
import { existsSync, readFileSync, writeFileSync } from 'node:fs';
import { join } from 'node:path';
import { copy as copySvc } from '../../../data/index.mjs';
import { esc, pad2, seasonOf } from './template.service.mjs';

const shownChars = s => [...String(s || '')].filter(c => c.charCodeAt(0) > 0x7e && !/\s/.test(c));

export function buildProofPage(rootDir, dataset) {
  const { volumes, copyReport, profile, stats } = dataset;
  const season = seasonOf(stats.latestDate);
  const charsFile = join(rootDir, 'fonts', 'chars.txt');
  const fontChars = existsSync(charsFile) ? new Set(readFileSync(charsFile, 'utf8')) : null;
  const missing = new Set();

  if (fontChars) {
    const allTexts = [
      season,
      profile.bio,
      profile.motto,
      ...volumes.flatMap(v => [v.title, v.lede, ...(v.essay || []), ...v.photos.flatMap(p => [p.title, p.story])]),
    ];
    for (const s of allTexts) {
      for (const c of shownChars(s)) {
        if (!fontChars.has(c)) missing.add(c);
      }
    }
  }

  let drafts = 0;
  let notes = 0;

  const body = copyReport.map(rep => {
    const v = rep.v;
    const lintRes = copySvc.lintVolumeCopy(v);
    const tag = k => (rep.drafts.has(k) ? '<b class="dr">待审</b>' : '<b class="ok">已定</b>');
    const warn = k => (lintRes[k] || [])
      .map(w => (w.startsWith('i:') ? `<p class="i">${esc(w.slice(2))}</p>` : (notes++, `<p class="w">${esc(w)}</p>`)))
      .join('');

    drafts += rep.drafts.size;

    return `
  <section>
    <h2>${esc(v.title)} <small>data/copy/volumes/${v.slug}.md · 待审 ${rep.drafts.size} 处</small></h2>
    ${warn('title')}${rep.warn.map(w => (notes++, `<p class="w">${esc(w)}</p>`)).join('')}
    <div class="head">
      <p><span class="k">简介</span>${tag('lede')}<span class="n">${shownChars(v.lede).length} 字</span></p><p class="txt">${esc(v.lede)}</p>${warn('lede')}
      <p><span class="k">正文</span>${tag('essay')}</p>${(v.essay || []).map(p => `<p class="txt">${esc(p)}</p>`).join('')}
    </div>
    <ol class="grid">${v.photos.map(p => `
      <li class="${rep.drafts.has(p.id) ? 'is-dr' : ''}">
        <img src="images/series/${v.slug}/sm-${pad2(p.id)}.jpg" alt="" loading="lazy">
        <p class="meta"><span>## ${pad2(p.id)}</span><span>${p.coverOnly ? '卷首封面' : `图 ${pad2(p.no)}`} · ${esc(p.ar)}</span>${tag(p.id)}</p>
        <p class="t">${esc(p.title) || '<i>（无标题）</i>'}<span class="n">${shownChars(p.title).length} 字</span></p>
        ${p.story ? `<p class="s">${esc(p.story)}<span class="n">${shownChars(p.story).length} 字</span></p>` : '<p class="s none">无文字</p>'}
        ${warn(p.id)}
      </li>`).join('')}
    </ol>
  </section>`;
  }).join('');

  const html = `<!DOCTYPE html>
<html lang="zh-CN"><head><meta charset="utf-8"><meta name="viewport" content="width=device-width, initial-scale=1">
<meta name="robots" content="noindex"><title>校对 · ${esc(profile.brand)}</title>
<style>
  :root { --paper:#f6f4ef; --ink:#22211f; --soft:#6b6862; --line:#dedad2; --dr:#b6402c; --ok:#5d7a52; }
  @media (prefers-color-scheme: dark) { :root { --paper:#18181b; --ink:#ebe9e4; --soft:#9a978f; --line:#33322f; --dr:#e0816f; --ok:#9cbf8c; } }
  * { box-sizing:border-box; } body { margin:0; padding:24px 16px 80px; background:var(--paper); color:var(--ink); font:15px/1.8 "Noto Serif SC","Songti SC",SimSun,serif; }
  main { max-width:1180px; margin:0 auto; } h1 { font-weight:400; letter-spacing:.2em; font-size:22px; margin:0 0 6px; }
  .sum { color:var(--soft); margin:0 0 8px; } .sum b { color:var(--ink); font-weight:400; }
  .how { color:var(--soft); font-size:13px; border-left:2px solid var(--line); padding-left:12px; margin:12px 0 32px; }
  section { border-top:1px solid var(--line); padding-top:22px; margin-top:40px; }
  h2 { font-weight:400; letter-spacing:.2em; font-size:20px; margin:0 0 12px; } h2 small { font-size:12px; letter-spacing:.05em; color:var(--soft); margin-left:10px; }
  .head { max-width:680px; margin-bottom:22px; } .head p { margin:4px 0; } .k { color:var(--soft); margin-right:8px; font-size:13px; } .txt { padding-left:1em; }
  .grid { list-style:none; padding:0; margin:0; display:grid; grid-template-columns:repeat(auto-fill,minmax(230px,1fr)); gap:18px; }
  li { border:1px solid var(--line); border-radius:6px; padding:10px; } li.is-dr { border-color:color-mix(in srgb,var(--dr) 45%,var(--line)); }
  li img { width:100%; height:170px; object-fit:contain; background:color-mix(in srgb,var(--line) 50%,transparent); border-radius:3px; display:block; }
  .meta { display:flex; gap:8px; align-items:center; font-size:12px; color:var(--soft); margin:8px 0 2px; flex-wrap:wrap; }
  .t { margin:4px 0 2px; font-size:15px; } .s { margin:2px 0 0; font-size:13px; color:var(--soft); } .none { opacity:.5; }
  .n { font-size:11px; color:var(--soft); margin-left:6px; } .dr { color:var(--dr); font-weight:400; font-size:11px; } .ok { color:var(--ok); font-weight:400; font-size:11px; }
  .w { margin:6px 0 0; font-size:12px; color:var(--dr); } .i { margin:6px 0 0; font-size:12px; color:var(--soft); }
</style></head><body><main>
  <h1>${esc(profile.brand)} · 文案校对</h1>
  <p class="sum">共 <b>${volumes.length}</b> 卷 · <b>${stats.photoCount}</b> 张 · 待审 <b>${drafts}</b> 处 · 提醒 <b>${notes}</b> 条${missing.size ? ` · 字体缺少 <b>${missing.size}</b> 字：${esc([...missing].join(''))}` : ''}</p>
  <p class="how">文案位于 <code>data/copy/volumes/*.md</code>；改完运行 <code>node app/builder/build.mjs</code> 即可刷新此校对页。</p>
  ${body}
</main></body></html>`;

  writeFileSync(join(rootDir, 'proof.html'), html, 'utf8');
  return { drafts, notes, missing: [...missing] };
}
