#!/usr/bin/env node
/**
 * T11 发布准备（只读开发库、只写显式 --out，离线、不发布）。
 *
 * 生成 GitHub Release 正文补充与 tarball 资产摘要，供人工粘贴到
 * `gh release edit --notes-file` 或作为发布记录；不调用 gh/npm，不联网。
 *
 * 重要边界：
 * - 没有 --registry-json 或 registry 证据不完整时，正文写成“未验证草稿”，
 *   不会宣称已发布到 npm；
 * - 只有 registry name/version/dist 完整且与本地 tarball 摘要一致、latest 指向
 *   该版本时，才标记为“已核验”；
 * - tarball 必须是真实 gzip/tar，且 package/package.json 的 name/version 与目标一致；
 * - 输出路径拒绝父目录 Junction/符号链接、大小写变体绕过与输入文件覆盖。
 *
 * 退出码：0 成功；1 拒绝或参数错误。
 */
import { readFileSync, writeFileSync } from 'node:fs';
import { basename, dirname, join, resolve } from 'node:path';
import { fileURLToPath } from 'node:url';
import { PUBLIC_FILES } from './export-public.mjs';
import {
  EXIT, PACKAGE_NAME, ReleaseError, isMainModule, isPlainObject, parseArgs, parseTag,
  parseVersion, readJsonFile, readRegistrySnapshot, readTarballFile, resolveSafeOutputPath,
  sha256Text,
} from './release-common.mjs';

const HERE = dirname(fileURLToPath(import.meta.url));
export const ROOT = dirname(HERE);

export const HELP = `用法：
  node scripts/release-prepare.mjs --tag <vX.Y.Z> --version <X.Y.Z> --out <文件> [选项]

离线生成 Release 正文补充与 tarball 摘要；安装说明优先使用 DeepSeek Harness 插件管理器的精确
spec；不联网、不执行 publish、不写仓库内受保护路径。

必填：
  --tag <vX.Y.Z>          计划/已发布 Release 的纯数字 tag
  --version <X.Y.Z>       与 tag 对应的包版本
  --out <文件>            输出文件；--check-only 时可不写

选项：
  --changelog <文件>      CHANGELOG 路径，默认仓库根 CHANGELOG.md
  --release-body <文件>   已有 Release 正文；提供时把补充段追加在其后
  --tarball <文件>        可选：npm pack 产物；会读取 package/package.json 并校验 name/version
  --registry-json <文件>  可选：npm view --json 输出；只有 name/version/dist 完整且与本地
                          tarball 摘要一致、dist-tags.latest 指向该版本时才标记为“已核验”
  --force                 允许覆盖已存在的普通输出文件；不能覆盖输入文件、受保护路径或链接
  --check-only            只打印预览，不写文件
  --json                  输出机器可读结果
  --help                  显示本帮助

退出码：0 成功；1 拒绝或参数错误。
受保护路径（拒绝覆盖）：仓库根、.git、.github、node_modules、scripts、test、docs、locale
以及 ${PUBLIC_FILES.length} 个公开发布文件、AGENTS.md、PROJECT.md。输入文件（CHANGELOG、
已有 Release 正文、tarball、registry JSON）与输出同路径时同样拒绝。`;

function escapeRegExp(text) {
  return text.replace(/[.*+?^${}()|[\]\\]/gu, '\\$&');
}

/** 取出 CHANGELOG 中 `## [version]` 段（含标题），找不到返回 null。 */
export function extractChangelogSection(text, version) {
  const lines = String(text).replace(/\r\n/gu, '\n').split('\n');
  const heading = new RegExp(`^## \\[${escapeRegExp(version)}\\]`, 'u');
  const start = lines.findIndex((line) => heading.test(line));
  if (start === -1) return null;
  let end = lines.length;
  for (let index = start + 1; index < lines.length; index += 1) {
    if (/^## \[/u.test(lines[index])) {
      end = index;
      break;
    }
  }
  return lines.slice(start, end).join('\n').replace(/\s+$/u, '');
}

/** 把正文中的标题降两级，避免 Release 正文层级倒挂。 */
export function demoteHeadings(text) {
  return String(text)
    .split('\n')
    .map((line) => {
      const match = /^(#{2,4}) /u.exec(line);
      if (!match) return line;
      return `${match[1]}## ${line.slice(match[0].length)}`;
    })
    .join('\n');
}

/**
 * 由版本、CHANGELOG 段、tarball 摘要与 registry 证据构造 Release 正文。
 * registry.state 只有 verified 时才输出“已核验”；其余一律是未验证草稿。
 */
export function buildNotes({ version, changelogSection, digest, registry }) {
  const state = registry?.state ?? 'unverified';
  const verified = state === 'verified';
  const note = registry?.note ?? '未提供 registry 证据。';
  const lines = [
    verified ? '## npm 发布已核验' : '## npm 发布（未验证草稿）',
    '',
    `- 包名：\`${PACKAGE_NAME}\``,
    `- 版本：\`${version}\``,
    `- 插件管理器安装（精确 spec）：\`${PACKAGE_NAME}@${version}\``,
    `- 通用 npm 方式（仅作说明）：\`npm install ${PACKAGE_NAME}@${version}\``,
    verified ? '- dist-tag：`latest`（registry 证据显示 latest 指向该版本）' : '- dist-tag：未核验',
    verified
      ? `- npm 页面：https://www.npmjs.com/package/${PACKAGE_NAME}/v/${version}`
      : '- npm 页面：发布并核验后可用',
    '',
  ];
  if (verified) {
    lines.push(`- registry 证据：${note}`, '');
  } else {
    lines.push(`> 发布状态未核验：${note}`, '');
    lines.push(
      '> 本段不能作为 npm 已发布证据；只有 registry name/version/dist 完整、与本地 tarball',
      '> 摘要一致且 latest 指向该版本时，本脚本才会把标题改为核验通过。',
      '',
    );
  }
  if (digest) {
    lines.push(
      '### 包完整性',
      '',
      '| 项目 | 值 |',
      '|---|---|',
      `| 文件大小 | ${digest.size} bytes |`,
      `| integrity（sha512） | \`${digest.integrity}\` |`,
      `| shasum（sha1） | \`${digest.shasum}\` |`,
      `| sha256 | \`${digest.sha256}\` |`,
      '',
    );
  } else {
    lines.push(
      '### 包完整性',
      '',
      '> 尚未提供 tarball；发布后在发布副本内 `npm pack`，再重新运行本脚本生成摘要。',
      '',
    );
  }
  lines.push(
    '### 变更摘要',
    '',
    changelogSection ? demoteHeadings(changelogSection) : `（CHANGELOG 中没有 ${version} 段，请人工补充）`,
    '',
    '> 本段由开发侧 `scripts/release-prepare.mjs` 离线生成；registry 状态来自调用方提供的',
    '> `--registry-json` 快照，不是实时查询；未执行发布、未访问网络。写入 Release 正文仍需人工授权。',
  );
  return `${lines.join('\n')}\n`;
}

function readTextFile(path, label) {
  try {
    return readFileSync(path, 'utf8');
  } catch (error) {
    throw new ReleaseError(`无法读取 ${label}（${error.code ?? 'read-error'}）`);
  }
}

function buildProtectedPaths(root) {
  const directories = ['.github', '.git', 'docs', 'locale', 'node_modules', 'scripts', 'test'];
  const files = [...PUBLIC_FILES, 'AGENTS.md', 'PROJECT.md'];
  return [
    ...directories.map((name) => join(root, name)),
    ...files.map((name) => join(root, name)),
  ];
}

/**
 * 分析 registry 快照，返回可安全写入正文的状态与说明。
 * 错误响应、空 versions、错误包名、空/缺失 dist、摘要不一致都拒绝。
 */
function analyzeRegistry({ registryJsonPath, version, digest }) {
  if (!registryJsonPath) {
    return {
      state: 'unverified',
      latest: undefined,
      note: '未提供 --registry-json；本段为未验证草稿，不能作为已发布证据。',
    };
  }
  const registry = readJsonFile(registryJsonPath, 'registry 元数据');
  const snapshot = readRegistrySnapshot(registry, version);
  if (!snapshot.entry) {
    if (snapshot.latest) {
      return {
        state: 'not-published',
        latest: snapshot.latest,
        note: `registry 证据显示尚未包含 ${version}；latest 当前为 ${snapshot.latest}。`,
      };
    }
    return {
      state: 'unverified',
      latest: undefined,
      note: `registry 证据显示尚未包含 ${version}，但缺少 latest 信息；未核验。`,
    };
  }

  if (snapshot.entry.name !== undefined && snapshot.entry.name !== PACKAGE_NAME) {
    throw new ReleaseError('registry 目标条目的 name 与固定包名不一致');
  }
  if (snapshot.entry.version !== undefined && snapshot.entry.version !== version) {
    throw new ReleaseError('registry 目标条目的 version 与目标版本不一致');
  }
  const dist = snapshot.entry.dist;
  if (
    !isPlainObject(dist)
    || typeof dist.integrity !== 'string'
    || dist.integrity === ''
    || typeof dist.shasum !== 'string'
    || dist.shasum === ''
  ) {
    throw new ReleaseError(
      'registry 元数据的目标版本 dist 缺少 integrity/shasum，不能作为已发布证据',
    );
  }
  if (!digest) {
    return {
      state: 'unverified',
      latest: snapshot.latest,
      note: 'registry 含该版本，但未提供 --tarball，无法核验摘要；未核验。',
    };
  }
  if (dist.integrity !== digest.integrity || dist.shasum !== digest.shasum) {
    throw new ReleaseError('registry integrity/shasum 与本地 tarball 不一致');
  }
  if (!snapshot.latest) {
    return {
      state: 'unverified',
      latest: undefined,
      note: 'registry 的 dist 与本地 tarball 一致，但缺少 dist-tags.latest；未核验 latest。',
    };
  }
  if (snapshot.latest !== version) {
    return {
      state: 'unverified',
      latest: snapshot.latest,
      note: `registry 含该版本且摘要一致，但 latest 指向 ${snapshot.latest}；未核验为 latest。`,
    };
  }
  return {
    state: 'verified',
    latest: snapshot.latest,
    note: 'registry 的 name/version/dist 与本地 tarball 一致，latest 指向该版本。',
  };
}

/**
 * 生成补充正文并（默认）写入 --out。
 * @returns {{out:string|null,bytes:number,sha256:string,notes:string,checkOnly:boolean,
 *   version:string,tag:string,digest:object|null,registryState:string,registryNote:string}}
 */
export function prepare(options = {}) {
  const root = options.root ?? ROOT;
  const version = parseVersion(options.version);
  const tagVersion = parseTag(options.tag);
  if (tagVersion !== version) {
    throw new ReleaseError('tag 与版本不一致');
  }
  const changelogPath = options.changelogPath ?? join(root, 'CHANGELOG.md');
  const changelogText = readTextFile(changelogPath, 'CHANGELOG');
  const section = extractChangelogSection(changelogText, version);
  if (!section) {
    throw new ReleaseError(`CHANGELOG 中没有 ## [${version}] 段，拒绝生成不完整正文`);
  }
  const checkOnly = Boolean(options.checkOnly);

  let digest = null;
  if (options.tarballPath) {
    const record = readTarballFile(options.tarballPath, {
      expectedName: PACKAGE_NAME,
      expectedVersion: version,
    });
    digest = record.digest;
  }

  const registry = analyzeRegistry({
    registryJsonPath: options.registryJsonPath,
    version,
    digest,
  });

  let existingBody = '';
  if (options.releaseBodyPath) {
    existingBody = readTextFile(options.releaseBodyPath, '已有 Release 正文');
  }
  const notes = buildNotes({ version, changelogSection: section, digest, registry });
  const body = existingBody.trim()
    ? `${existingBody.trim()}\n\n---\n\n${notes}`
    : notes;
  const content = `${body.replace(/\s+$/u, '')}\n`;

  let out = null;
  if (!checkOnly) {
    const inputPaths = [
      changelogPath,
      options.releaseBodyPath,
      options.tarballPath,
      options.registryJsonPath,
    ].filter((path) => typeof path === 'string' && path !== '');
    out = resolveSafeOutputPath({
      target: options.out,
      root,
      protectedPaths: buildProtectedPaths(root),
      inputPaths,
      force: Boolean(options.force),
    });
    try {
      writeFileSync(out, content, { encoding: 'utf8', flag: options.force ? 'w' : 'wx' });
    } catch (error) {
      if (error.code === 'EEXIST') {
        throw new ReleaseError('输出文件已存在（加 --force 才覆盖）');
      }
      throw new ReleaseError(`无法写入输出文件（${error.code ?? 'write-error'}）`);
    }
  }

  return {
    out,
    bytes: Buffer.byteLength(content, 'utf8'),
    sha256: sha256Text(content),
    notes: content,
    checkOnly,
    version,
    tag: options.tag,
    digest,
    registryState: registry.state,
    registryNote: registry.note,
  };
}

export function main(argv = process.argv.slice(2)) {
  let options;
  try {
    options = parseArgs(argv, {
      values: [
        '--tag',
        '--version',
        '--out',
        '--changelog',
        '--release-body',
        '--tarball',
        '--registry-json',
      ],
      booleans: ['--help', '--force', '--check-only', '--json'],
    });
  } catch (error) {
    console.error(`release-prepare: ${error.message}`);
    return error instanceof ReleaseError ? error.exitCode : EXIT.rejected;
  }
  if (options.help) {
    console.log(HELP);
    return EXIT.ok;
  }
  let result;
  try {
    result = prepare({
      tag: options.tag,
      version: options.version,
      out: options.out,
      changelogPath: options.changelog,
      releaseBodyPath: options.releaseBody,
      tarballPath: options.tarball,
      registryJsonPath: options.registryJson,
      force: options.force,
      checkOnly: options.checkOnly,
    });
  } catch (error) {
    console.error(`release-prepare: ${error.message}`);
    return error instanceof ReleaseError ? error.exitCode : EXIT.rejected;
  }
  if (options.json) {
    console.log(JSON.stringify({ tool: 'release-prepare', ok: true, ...result }, null, 2));
  } else if (result.checkOnly) {
    console.log('release-prepare: preview (no write)');
    console.log(result.notes);
  } else {
    console.log(`release-prepare: wrote ${result.out} (${result.bytes} bytes, sha256 ${result.sha256})`);
    console.log(`release-prepare: registry: ${result.registryState}`);
  }
  return EXIT.ok;
}

const SELF = fileURLToPath(import.meta.url);
if (isMainModule(import.meta.url)) {
  try {
    process.exitCode = main();
  } catch (error) {
    console.error(`release-prepare: ${error.message}`);
    process.exitCode = error instanceof ReleaseError ? error.exitCode : EXIT.rejected;
  }
} else if (process.argv[1] && basename(resolve(process.argv[1])) === basename(SELF)) {
  console.error('release-prepare: 无法确认脚本入口路径；拒绝静默退出');
  process.exitCode = EXIT.rejected;
}
