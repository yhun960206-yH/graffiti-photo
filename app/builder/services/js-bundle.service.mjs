/**
 * 应用层构建微服务 · ES 模块零依赖打包服务 (JS Bundle Service)
 * 职责：
 *   - 从页面运行时入口（home/volume/profile.entry.js）递归解析全部 ES 模块依赖图；
 *   - 打包为每页单文件作用域隔离产物（assets/<page>.js），彻底消除 HTTP ESM 瀑布流；
 *   - 使用 Node vm.Script 对每份产物进行语法校验，保证上线前零语法错误。
 */
import { createHash } from 'node:crypto';
import { mkdirSync, readFileSync, writeFileSync } from 'node:fs';
import { dirname, join, relative, resolve } from 'node:path';
import vm from 'node:vm';

const sha8 = str => createHash('sha1').update(str.replace(/\r\n/g, '\n')).digest('hex').slice(0, 8);

const IMPORT_RE = /^import\s+\{([^}]+)\}\s+from\s+['"]([^'"]+)['"]\s*;?\s*$/gm;

function transformModule(code, filePath, rootDir) {
  const deps = [];
  let transformed = code.replace(/\r\n/g, '\n');

  transformed = transformed.replace(IMPORT_RE, (_, specifiers, relPath) => {
    const absDep = resolve(dirname(filePath), relPath);
    const depId = relative(rootDir, absDep).replace(/\\/g, '/');
    deps.push({ abs: absDep, id: depId });
    const bindings = specifiers
      .split(',')
      .map(s => s.trim())
      .filter(Boolean)
      .map(s => {
        const m = s.match(/^(\w+)\s+as\s+(\w+)$/);
        return m ? `${m[1]}: ${m[2]}` : s;
      })
      .join(', ');
    return `const { ${bindings} } = __req(${JSON.stringify(depId)});`;
  });

  const exportsList = [];
  transformed = transformed.replace(/^export\s+function\s+(\w+)/gm, (_, name) => {
    exportsList.push(name);
    return `function ${name}`;
  });
  transformed = transformed.replace(/^export\s+const\s+(\w+)/gm, (_, name) => {
    exportsList.push(name);
    return `const ${name}`;
  });

  if (exportsList.length) {
    transformed += `\n${exportsList.map(n => `__exp.${n} = ${n};`).join('\n')}`;
  }

  return { code: transformed, deps };
}

function collectGraph(entryPath, rootDir) {
  const visited = new Map();
  const order = [];

  function visit(absPath) {
    const norm = resolve(absPath);
    const id = relative(rootDir, norm).replace(/\\/g, '/');
    if (visited.has(id)) return id;
    visited.set(id, null);

    const raw = readFileSync(norm, 'utf8');
    const { code, deps } = transformModule(raw, norm, rootDir);
    for (const d of deps) visit(d.abs);

    visited.set(id, code);
    order.push({ id, code });
    return id;
  }

  const entryId = visit(entryPath);
  return { entryId, order };
}

/**
 * 轻量安全去注释（保留字符串字面量与正则，避免破坏 SVG/URL/RegExp）
 */
function stripBlockComments(code) {
  return code
    .replace(/^\s*\/\*\*[\s\S]*?\*\/\s*$/gm, '')
    .replace(/^\s*\/\/.*$/gm, '')
    .replace(/\n{3,}/g, '\n\n')
    .trim();
}

const JS_ENTRIES = {
  home: 'app/runtime/entries/home.entry.js',
  volume: 'app/runtime/entries/volume.entry.js',
  profile: 'app/runtime/entries/profile.entry.js',
};

export function buildJsBundles(rootDir) {
  const assetsDir = join(rootDir, 'assets');
  mkdirSync(assetsDir, { recursive: true });

  const versions = {};
  const sizes = {};

  for (const [name, entryRel] of Object.entries(JS_ENTRIES)) {
    const entryAbs = join(rootDir, entryRel);
    const { entryId, order } = collectGraph(entryAbs, rootDir);

    const moduleDefs = order
      .map(({ id, code }) => `  ${JSON.stringify(id)}: (__exp, __req) => {\n${stripBlockComments(code)}\n  }`)
      .join(',\n');

    const bundle = `(() => {\n'use strict';\nconst __mods = {\n${moduleDefs}\n};\nconst __cache = Object.create(null);\nfunction __req(id) {\n  if (__cache[id]) return __cache[id];\n  const exp = (__cache[id] = {});\n  __mods[id](exp, __req);\n  return exp;\n}\n__req(${JSON.stringify(entryId)});\n})();\n`;

    // Syntax integrity verification at build time
    new vm.Script(bundle, { filename: `assets/${name}.js` });

    const outFile = join(assetsDir, `${name}.js`);
    writeFileSync(outFile, bundle, 'utf8');
    versions[`${name}.js`] = sha8(bundle);
    sizes[`${name}.js`] = Buffer.byteLength(bundle, 'utf8');
  }

  return { versions, sizes };
}
