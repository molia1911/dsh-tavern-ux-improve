#!/usr/bin/env node
// 更新后自动恢复本地界面定制：
//   custom-ui/design-system/tokens.css  → 语义令牌（唯一来源）
//   custom-ui/tavern-overrides.css      → 历史页面布局与细节（只保留页面规则）
//   custom-ui/design-system/components.css → 标准组件 .tui-* 与旧控件的统一桥接
// 按 tokens → overrides → components 的顺序合并写回 tavern.css，并重建 client.js。
// 母本都在 apps 之外，不会被上游更新覆盖。
const fs = require('fs');
const path = require('path');
const { spawnSync } = require('child_process');

const ROOT = process.argv[2] || path.resolve(__dirname, '..');
const APP = path.join(ROOT, 'apps', 'dsh-tavern');
const CSS = path.join(APP, 'tavern-plugin', 'lib', 'client-assets', 'tavern.css');
const CLIENT = path.join(APP, 'tavern-plugin', 'lib', 'client.js');
const MASTER = path.join(ROOT, 'custom-ui', 'tavern-overrides.css');
const DESIGN_DIR = path.join(ROOT, 'custom-ui', 'design-system');
const TOKENS = path.join(DESIGN_DIR, 'tokens.css');
const COMPONENTS = path.join(DESIGN_DIR, 'components.css');
const MARKER = '/* ===== DSH-Tavern 设计语言层（v3.0）=====';
const LEGACY_MARKERS = [MARKER, '/* ===== DSH-Tavern 本地界面定制（v2.5–v2.13）====='];

function log(msg) { console.log('[UI 修复] ' + msg); }
function readCss(file) {
  if (!fs.existsSync(file)) return '';
  return fs.readFileSync(file, 'utf8').replace(/\r\n?/g, '\n').trim();
}

if (!fs.existsSync(MASTER) || !fs.existsSync(CSS)) {
  log('缺少母本或 tavern.css，跳过。');
  process.exit(0);
}
const layers = [
  { name: 'tokens', css: readCss(TOKENS) },
  { name: 'overrides', css: readCss(MASTER) },
  { name: 'components', css: readCss(COMPONENTS) }
].filter(layer => layer.css);
const master = MARKER + '\n' + layers.map(layer => layer.css).join('\n\n');

let css = fs.readFileSync(CSS, 'utf8').replace(/\r\n?/g, '\n');
let cssChanged = false;
let idx = -1;
for (const marker of LEGACY_MARKERS) {
  const found = css.indexOf(marker);
  if (found >= 0 && (idx < 0 || found < idx)) idx = found;
}
if (idx >= 0) {
  const current = css.slice(idx).trim();
  if (current !== master) {
    css = css.slice(0, idx).replace(/\s+$/, '') + '\n\n' + master + '\n';
    cssChanged = true;
  }
} else {
  // 更新器用上游基线覆盖了 tavern.css：先备份，再整体追加本地设计语言层
  const backupDir = path.join(ROOT, 'custom-ui', 'backups');
  fs.mkdirSync(backupDir, { recursive: true });
  const stamp = new Date().toISOString().replace(/[:.]/g, '-');
  fs.writeFileSync(path.join(backupDir, `tavern-upstream-${stamp}.css`), css, 'utf8');
  css = css.replace(/\s+$/, '') + '\n\n' + master + '\n';
  cssChanged = true;
}
if (cssChanged) {
  fs.writeFileSync(CSS, css, 'utf8');
  log('已把设计语言层（' + layers.map(layer => layer.name).join(' → ') + '）写回 tavern.css。');
}

const client = fs.existsSync(CLIENT) ? fs.readFileSync(CLIENT, 'utf8') : '';
const clientMarkersOk = client.includes('dsh-tavern-wb-zonebar')
  && client.includes('--tavern-side-panel-bg')
  && client.includes('fork-status-resource-bar')
  && client.includes('--tui-color-accent')
  && client.includes('tui-page');

let needClientBuild = cssChanged || !clientMarkersOk;

// 固定标记只能证明某次旧构建存在，不能证明 JS 源文件没有新改动。
// CSS 未变化但 onboarding/feature 等 JS 已改时，使用构建器自带的 --check 兜底，避免假阴性。
if (!needClientBuild) {
  const check = spawnSync(process.execPath, [path.join('bin', 'build-tavern-client.mjs'), '--check'], {
    cwd: APP,
    stdio: 'inherit',
  });
  if (check.status !== 0) {
    log('client.js 与当前源码不一致，准备重建。');
    needClientBuild = true;
  }
}

if (needClientBuild) {
  log('正在重建 client.js…');
  const result = spawnSync(process.execPath, [path.join('bin', 'build-tavern-client.mjs')], { cwd: APP, stdio: 'inherit' });
  if (result.status !== 0) {
    console.error('[UI 修复] 构建失败，请检查上方输出。');
    process.exit(result.status || 1);
  }
  log('client.js 已重建。');
} else {
  log('界面样式与构建产物均为最新，无需处理。');
}