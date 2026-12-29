#!/usr/bin/env node
/**
 * 从公开研发树（GitHub `main`）导出清洗后的发布副本。
 *
 * 单一事实源是公开研发树：发布维护线与 npm 包内容都按本脚本的固定清单生成，
 * 不手工复制。脚本只读本仓库、只写 --out 指定的目录；不改 package.json、不碰 git。
 *
 * 用法：
 *   node scripts/export-public.mjs                      # 输出到 <仓库>/release/<name>-<version>（已 gitignore）
 *   node scripts/export-public.mjs --out <目录>        # 指定输出目录
 *   node scripts/export-public.mjs --out <目录> --force # 覆盖已存在的目录（含 .git 时拒绝）
 *   node scripts/export-public.mjs --out <目录> --update # 只覆盖清单内的文件，保留 .git 等
 *   node scripts/export-public.mjs --keep 0.2.0-rc.1   # 额外保留一段公开 CHANGELOG
 *
 * 退出码：0 成功；1 缺少文件、扫描命中或目录已存在。
 */
import { createHash } from 'node:crypto';
import { existsSync, mkdirSync, readFileSync, rmSync, statSync, writeFileSync } from 'node:fs';
import { execFileSync } from 'node:child_process';
import { dirname, join, relative, resolve } from 'node:path';
import { fileURLToPath } from 'node:url';

const HERE = dirname(fileURLToPath(import.meta.url));
const ROOT = dirname(HERE);

/** 进入公开副本的文件白名单。docs 下只有下列白名单图片会进入公开副本；台账、测试、脚本与内部证据永不在此出现。 */
export const PUBLIC_FILES = [
  '.editorconfig',
  '.gitattributes',
  '.gitignore',
  'CHANGELOG.md',
  'LICENSE',
  'README.md',
  'README_en.md',
  'client.js',
  'cordis.patch.yml',
  'docs/images/host-plugin-manager.png',
  'docs/images/host-subagent-config.png',
  'docs/images/plugin-pool.png',
  'docs/images/modelPool-v0.5.0.png',
  'docs/images/stEdit-v0.5.0.png',
  'docs/images/stSelect-v0.5.0.png',
  'docs/images/globalPolicy-v0.6.0.png',
  'docs/images/globalStrategyEdit-v0.6.0.png',
  'docs/images/globalLibrary-v0.6.0.png',
  'icon.svg',
  'index.js',
  'locale/en.json',
  'locale/zh.json',
  'management.js',
  'package.json',
  'pnpm-lock.yaml',
  'policy.js',
  // F-52: the preset capability-card library ships with the plugin.
  'presets/capability-cards.json',
];

/**
 * 二进制文件：逐字节复制，不参与文本扫描（扫描只针对文本）。
 * README 以公开仓库的 raw URL 引用它们，因此这些图片必须随公开副本发布。
 */
export const PUBLIC_IMAGES = new Set([
  'docs/images/host-plugin-manager.png',
  'docs/images/host-subagent-config.png',
  'docs/images/plugin-pool.png',
  // 0.5.0 教程三图：模型池、新建策略、会话策略选用（README 首次使用章节引用）。
  'docs/images/modelPool-v0.5.0.png',
  'docs/images/stEdit-v0.5.0.png',
  'docs/images/stSelect-v0.5.0.png',
  // 0.6.0 全局三图：全局策略页、全局策略库与全局策略编辑器（Web 实例实拍，README 全局策略章节引用）。
  'docs/images/globalPolicy-v0.6.0.png',
  'docs/images/globalStrategyEdit-v0.6.0.png',
  'docs/images/globalLibrary-v0.6.0.png',
]);

/** 公开 CHANGELOG 保留的版本段；Unreleased 永远丢弃。新增发布时在这里追加版本号。 */
export const HISTORY_SECTIONS = ['0.7.1', '0.7.0', '0.6.0', '0.5.3', '0.5.2', '0.5.1', '0.5.0', '0.4.1', '0.4.0', '0.3.3', '0.3.2', '0.3.1', '0.3.0', '0.2.0-rc.1'];

/** docs/RELEASE.md 规定的发布副本扫描：本机路径、凭据与内部台账。 */
export const SCAN_PATTERNS = {
  path: /(?<!\w)[A-Za-z]:[\\/]|\.dsh[\\/]|\/home\/|\/Users\//u,
  credential: /session-[0-9a-f]{8}-|api[-_]?key|bearer\s+[A-Za-z0-9._-]{10,}|token\s*[:=]\s*\S{4,}|(?:ghp|gho|github_pat)_[A-Za-z0-9_]{10,}/iu,
  ledger: /^(?:PROJECT\.md|AGENTS\.md|docs\/|test\/)/u,
};

export function sha256(text) {
  return createHash('sha256').update(text, 'utf8').digest('hex');
}

/** 二进制文件按字节哈希，用于清单与复制一致性。 */
export function sha256Bytes(buffer) {
  return createHash('sha256').update(buffer).digest('hex');
}

/**
 * 只保留白名单版本段的 CHANGELOG：丢掉 Unreleased，也丢掉未列入的旧版本。
 * 段标题保持原样，段间空行归一。
 */
export function cleanChangelog(text, keep = HISTORY_SECTIONS) {
  const lines = text.replace(/\r\n/gu, '\n').split('\n');
  const firstSection = lines.findIndex((line) => line.startsWith('## ['));
  if (firstSection === -1) return text;
  const header = lines.slice(0, firstSection);
  const sections = [];
  let current = null;
  for (const line of lines.slice(firstSection)) {
    const heading = /^## \[([^\]]+)\]/u.exec(line);
    if (heading) {
      current = { version: heading[1], lines: [line] };
      sections.push(current);
    } else if (current) {
      current.lines.push(line);
    }
  }
  const kept = sections
    .filter((section) => section.version !== 'Unreleased' && keep.includes(section.version))
    .map((section) => section.lines.join('\n').replace(/\s+$/u, ''));
  const head = header.join('\n').replace(/\s+$/u, '');
  return `${head}\n\n${kept.join('\n\n')}\n`;
}

/** 扫描一个文件的内容，返回命中行号；不返回正文。 */
export function scanText(text, patterns = SCAN_PATTERNS) {
  const hits = [];
  text.split('\n').forEach((line, index) => {
    for (const [kind, pattern] of Object.entries(patterns)) {
      pattern.lastIndex = 0;
      if (pattern.test(line)) hits.push({ kind, line: index + 1 });
    }
  });
  return hits;
}

function git(args) {
  try {
    return execFileSync('git', args, { cwd: ROOT, encoding: 'utf8' }).trim();
  } catch {
    return '';
  }
}

export function describeSource() {
  return {
    commit: git(['rev-parse', 'HEAD']) || '(not a git repository)',
    dirty: git(['status', '--porcelain']) !== '',
  };
}

function parseArgs(argv) {
  const options = { out: '', force: false, update: false, keep: [] };
  for (let index = 0; index < argv.length; index += 1) {
    const arg = argv[index];
    if (arg === '--out') options.out = argv[++index] ?? '';
    else if (arg === '--force') options.force = true;
    else if (arg === '--update') options.update = true;
    else if (arg === '--keep') options.keep.push(argv[++index] ?? '');
    else throw new Error(`unknown argument: ${arg}`);
  }
  if (options.force && options.update) throw new Error('use --force or --update, not both');
  return options;
}

function defaultOutDir(name, version) {
  return resolve(ROOT, 'release', `${name.split('/').pop()}-${version}`);
}

export function buildPublicCopy({ root = ROOT, out, keep = [] } = {}) {
  const pkg = JSON.parse(readFileSync(join(root, 'package.json'), 'utf8'));
  const files = new Map();
  for (const path of PUBLIC_FILES) {
    const source = join(root, path);
    if (!existsSync(source) || !statSync(source).isFile()) {
      throw new Error(`missing public file: ${path}`);
    }
    if (PUBLIC_IMAGES.has(path)) {
      // 截图是二进制：逐字节复制，不做文本转换与文本扫描；完整性由字节哈希保证。
      files.set(path, readFileSync(source));
      continue;
    }
    let text = readFileSync(source, 'utf8');
    if (path === 'CHANGELOG.md') {
      text = cleanChangelog(text, [...HISTORY_SECTIONS, ...keep, pkg.version]);
    }
    if (path === '.gitignore') {
      // The contribution checkout also ignores a linked node_modules. Keep the
      // established directory rule in the clean, reproducible release tree.
      text = text.replace(/^node_modules(?=\r?$)/m, 'node_modules/');
    }
    if (path === 'package.json') {
      // 开发脚本（test/check/verify/export:public）引用 test/ 与 scripts/，它们在公开副本中不存在；
      // 发布元数据里保留失效入口会误导使用者，因此整体移除 scripts 字段。
      const published = { ...pkg };
      delete published.scripts;
      text = `${JSON.stringify(published, null, 2)}\n`;
    }
    if (SCAN_PATTERNS.ledger.test(path)) throw new Error(`ledger file in public list: ${path}`);
    const hits = scanText(text);
    if (hits.length > 0) {
      const detail = hits.map((hit) => `${hit.kind}@${path}:${hit.line}`).join(', ');
      throw new Error(`scan hit in release copy: ${detail}`);
    }
    files.set(path, text);
  }
  return { pkg, files, out: out ?? defaultOutDir(pkg.name, pkg.version) };
}

export function writePublicCopy({ root = ROOT, out, force = false, update = false, keep = [] } = {}) {
  const { pkg, files, out: target } = buildPublicCopy({ root, out, keep });
  if (existsSync(target)) {
    // 已在版本控制里的目录只允许 --update：删目录会连 .git 一起删掉。
    if (existsSync(join(target, '.git'))) {
      if (!update) throw new Error(`git working copy; use --update instead: ${target}`);
    } else if (force) rmSync(target, { recursive: true, force: true });
    else if (!update) throw new Error(`output directory exists (use --force or --update): ${target}`);
  }
  for (const [path, text] of files) {
    const destination = join(target, path);
    mkdirSync(dirname(destination), { recursive: true });
    writeFileSync(destination, text, 'utf8');
  }
  const manifest = [...files.entries()]
    .map(([path, data]) => `${path} ${Buffer.isBuffer(data) ? sha256Bytes(data) : sha256(data)}`)
    .sort();
  const digest = sha256(manifest.join('\n'));
  return { name: pkg.name, version: pkg.version, out: target, count: files.size, digest, manifest };
}

export function main(argv = process.argv.slice(2)) {
  const options = parseArgs(argv);
  const source = describeSource();
  const result = writePublicCopy({
    out: options.out ? resolve(options.out) : undefined,
    force: options.force,
    update: options.update,
    keep: options.keep,
  });
  console.log(`source: ${source.commit}${source.dirty ? ' (dirty worktree)' : ''}`);
  console.log(`package: ${result.name}@${result.version}`);
  console.log(`output: ${relative(process.cwd(), result.out) || result.out}`);
  console.log(`files: ${result.count}`);
  for (const line of result.manifest) console.log(`  ${line}`);
  console.log(`manifest digest: ${result.digest}`);
  console.log('scan: 0 hits (path / credential / ledger)');
  return 0;
}

if (process.argv[1] && resolve(process.argv[1]) === fileURLToPath(import.meta.url)) {
  try {
    process.exitCode = main();
  } catch (error) {
    console.error(`export-public: ${error.message}`);
    process.exitCode = 1;
  }
}
