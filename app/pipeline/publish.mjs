/**
 * 应用层管线微服务 · 一键发布工具 (Publish Pipeline)
 * 用法：node app/pipeline/publish.mjs [本次修改说明]
 */
import { execFileSync } from 'node:child_process';
import { existsSync } from 'node:fs';
import { createConnection } from 'node:net';
import { dirname, join } from 'node:path';
import { fileURLToPath } from 'node:url';
import { homedir } from 'node:os';

const root = join(dirname(fileURLToPath(import.meta.url)), '..', '..');
const tool = (p, fallback) => (existsSync(p) ? p : fallback);
const GIT = tool(join(homedir(), 'tools', 'mingit', 'cmd', 'git.exe'), 'git');
const NODE = process.execPath;
const LOCAL_PROXY_HOST = '127.0.0.1';
const LOCAL_PROXY_PORT = 7897;

const portOpen = (host, port, ms = 150) => new Promise(resolve => {
  const s = createConnection({ host, port });
  const done = ok => { s.destroy(); resolve(ok); };
  s.setTimeout(ms, () => done(false));
  s.once('connect', () => done(true));
  s.once('error', () => done(false));
});

const env = { ...process.env };
if (!env.HTTPS_PROXY && !env.HTTP_PROXY && !env.https_proxy && !env.http_proxy) {
  if (await portOpen(LOCAL_PROXY_HOST, LOCAL_PROXY_PORT)) {
    const proxy = `http://${LOCAL_PROXY_HOST}:${LOCAL_PROXY_PORT}`;
    env.HTTPS_PROXY = proxy;
    env.HTTP_PROXY = proxy;
    console.log(`[网络] 检测到本机代理 ${proxy}`);
  }
}

const run = (cmd, args, quiet) => execFileSync(cmd, args, {
  cwd: root,
  env,
  stdio: quiet ? 'pipe' : 'inherit',
  encoding: 'utf8',
});

const msg = process.argv.slice(2).join(' ') || '更新网站内容';
const fontsSrc = join(root, '..', '_fonts-src');

try {
  console.log('[1/4] 取回远端改动');
  run(GIT, ['checkout', '--', 'series', 'assets', 'fonts'], true);
  run(GIT, ['pull', '--ff-only', '--autostash', '-q']);
  console.log('[2/4] 构建微服务静态站点');
  run(NODE, ['app/builder/build.mjs']);
  if (existsSync(join(fontsSrc, 'NotoSerifSC-VF.ttf'))) {
    console.log('[3/4] 字体子集增量更新');
    run('python', ['app/pipeline/fonts.py', fontsSrc]);
    run(NODE, ['app/builder/build.mjs'], true);
  } else {
    console.log('[3/4] 跳过字体（未检测到 ../_fonts-src）');
  }
  console.log('[4/4] 提交并发布');
  run(GIT, ['-c', 'core.safecrlf=false', 'add', '-A']);
  if (!run(GIT, ['status', '--porcelain'], true).trim()) {
    console.log('\n没有需要发布的改动。');
    process.exit(0);
  }
  run(GIT, ['commit', '-q', '-m', msg]);
  run(GIT, ['push', '-q']);
  console.log(`\n已发布「${msg}」：约 1 分钟后 https://yhun960206-yh.github.io/graffiti-photo/ 自动上线。`);
} catch (e) {
  console.log(`\n发布失败（${e.message.split('\n')[0]}），未推送任何改动。`);
  process.exit(1);
}
