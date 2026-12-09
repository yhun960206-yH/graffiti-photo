/**
 * 数据层微服务 · 文案服务 (Copy Data Service)
 * 职责：解析 data/copy/volumes/<slug>.md、提供全站公共文案、执行文案校对。
 */
import { existsSync, readFileSync, writeFileSync } from 'node:fs';
import { dirname, join } from 'node:path';
import { fileURLToPath } from 'node:url';
import { SITE_COPY } from './site.mjs';

const HERE = dirname(fileURLToPath(import.meta.url));
export const VOLUMES_COPY_DIR = join(HERE, 'volumes');
export const DRAFT_TAG = '【待审】';

const pad2 = n => String(n).padStart(2, '0');

const HELP_HEADER = `> 改这一卷的文字：卷名、简介、正文，每张图的标题（## 那一行）和故事（图片下面那一段，可以不写）。
> 【待审】表示还是代拟稿——写好或确认过，就把【待审】删掉。图片那一行不用动。
> 改完运行 node app/builder/build.mjs，再打开 proof.html 校对。`;

export function getSiteCopy() {
  return SITE_COPY;
}

export function parseVolumeCopy(markdown, file = '') {
  const res = { title: '', lede: '', essay: [], photos: {}, drafts: new Set(), warn: [] };
  const lines = markdown.replace(/\r/g, '').replace(/<!--[\s\S]*?-->/g, '').split('\n');
  let mode = 'head';
  let cur = null;
  let para = [];
  const essay = [];

  const flushPara = () => {
    if (para.length) {
      essay.push(para.join(''));
      para = [];
    }
  };

  const matchField = (line, name) => {
    const m = line.match(new RegExp(`^${name}(${DRAFT_TAG})?[：:]\\s*(.*)$`));
    return m ? { draft: Boolean(m[1]), text: m[2].trim() } : null;
  };

  for (const raw of lines) {
    const line = raw.trim();
    if (line.startsWith('>')) continue;

    const heading = line.match(/^##\s*(\d+)\s*(.*)$/);
    if (heading) {
      if (mode === 'essay') { flushPara(); res.essay = essay; }
      mode = 'photo';
      let title = heading[2].trim();
      const draft = title.endsWith(DRAFT_TAG);
      if (draft) title = title.slice(0, -DRAFT_TAG.length).trim();
      cur = { id: Number(heading[1]), title, story: [] };
      res.photos[cur.id] = cur;
      if (draft) res.drafts.add(cur.id);
      continue;
    }

    if (mode === 'photo') {
      if (!line || line.startsWith('![') || line === '---') continue;
      cur.story.push(line);
      continue;
    }

    if (line === '---') {
      if (mode === 'essay') { flushPara(); res.essay = essay; }
      mode = 'rule';
      continue;
    }

    let field;
    if ((field = matchField(line, '卷名'))) { res.title = field.text; continue; }
    if ((field = matchField(line, '简介'))) {
      res.lede = field.text;
      if (field.draft) res.drafts.add('lede');
      continue;
    }
    if ((field = matchField(line, '正文'))) {
      mode = 'essay';
      if (field.draft) res.drafts.add('essay');
      if (field.text) para.push(field.text);
      continue;
    }
    if (mode === 'essay') {
      if (line) para.push(line);
      else flushPara();
    }
  }

  if (mode === 'essay') { flushPara(); res.essay = essay; }
  for (const p of Object.values(res.photos)) p.story = p.story.join('');
  if (!res.title) res.warn.push(`${file}：没有找到「卷名：」`);
  return res;
}

export function loadVolumeCopy(slug, dir = VOLUMES_COPY_DIR) {
  const file = join(dir, `${slug}.md`);
  if (!existsSync(file)) {
    return {
      missing: true,
      title: slug,
      lede: '',
      essay: [],
      photos: {},
      drafts: new Set(),
      warn: [`data/copy/volumes/${slug}.md 不存在`],
    };
  }
  return parseVolumeCopy(readFileSync(file, 'utf8'), `data/copy/volumes/${slug}.md`);
}

export function applyVolumeCopy(volumes, dir = VOLUMES_COPY_DIR) {
  const report = [];
  for (const v of volumes) {
    const copy = loadVolumeCopy(v.slug, dir);
    if (copy.missing) {
      report.push({ v, missing: true, drafts: new Set(), warn: copy.warn });
      continue;
    }
    if (copy.title) v.title = copy.title;
    v.lede = copy.lede || '';
    v.essay = copy.essay || [];

    for (const [idStr, item] of Object.entries(copy.photos)) {
      const target = v.photoMap.get(Number(idStr));
      if (!target) {
        copy.warn.push(`图 ${pad2(idStr)}：文案里有，但图片元数据里没有这张图`);
        continue;
      }
      target.title = item.title;
      target.story = item.story;
    }
    for (const photo of v.photos) {
      if (!copy.photos[photo.id]) {
        copy.warn.push(`图 ${pad2(photo.id)}：文案里没有这张图`);
      }
    }
    report.push({ v, drafts: copy.drafts, warn: copy.warn });
  }
  return report;
}

const visibleLen = s => [...(s || '')].filter(c => !/\s/.test(c)).length;

export function lintVolumeCopy(v) {
  const out = {};
  const add = (k, msg) => (out[k] = out[k] || []).push(msg);
  if (!v.title) add('title', '没有卷名');
  if (visibleLen(v.title) > 8) add('title', `卷名 ${visibleLen(v.title)} 字，封面上竖排会很挤（建议 8 字以内）`);
  if (v.lede && visibleLen(v.lede) > 40) add('lede', `简介 ${visibleLen(v.lede)} 字，偏长（建议 40 字以内）`);
  for (const p of v.photos) {
    const tl = visibleLen(p.title);
    if (tl > 10) add(p.id, `标题 ${tl} 字，偏长（建议 10 字以内）`);
    if (p.story && visibleLen(p.story) > 60) {
      add(p.id, `故事 ${visibleLen(p.story)} 字，偏长（建议 60 字以内）`);
    }
    if (p.coverOnly) {
      add(p.id, 'i:这张只用作封面');
    }
  }
  return out;
}

export function serializeVolumeCopy(v, { draft = true } = {}) {
  const d = draft ? DRAFT_TAG : '';
  const out = [`<!-- ${v.title} · 文案 -->`, HELP_HEADER, '', `卷名：${v.title}`, `简介${d}：${v.lede || ''}`, `正文${d}：`];
  (v.essay || []).forEach((p, i) => { if (i) out.push(''); out.push(p); });
  out.push('', '---');
  for (const p of [...v.photos].sort((a, b) => a.id - b.id)) {
    out.push('', `## ${pad2(p.id)} ${p.title || ''}${d}`, `![](../../../images/series/${v.slug}/sm-${pad2(p.id)}.jpg)`);
    if (p.story) out.push(p.story);
  }
  return out.join('\n') + '\n';
}

export function writeVolumeCopy(v, dir = VOLUMES_COPY_DIR, opts) {
  writeFileSync(join(dir, `${v.slug}.md`), serializeVolumeCopy(v, opts), 'utf8');
}
