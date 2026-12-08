#!/usr/bin/env node
/**
 * T11 发布门禁核验（只读、离线）。
 *
 * 用途：核对「公开 Release 的纯数字 tag → 该 tag 的精确 commit → 非 draft/非预发布 →
 * 版本一致 → registry 未发布且 latest 更旧 → tarball 绑定包名/版本」这条链。
 *
 * 重要边界：本脚本只验证调用方提供的离线输入，不访问 registry/GitHub，不构成
 * “真实来源已核验”的证明。证据不足返回 skip（退出码 2），输入非法返回 fail（退出码 1）；
 * 只有身份、draft/prerelease、registry、tarball 证据完整且一致时才可能 pass（退出码 0）。
 * 脚本不执行 publish，不读取任何凭据。
 */
import { lstatSync, readdirSync } from 'node:fs';
import { basename, dirname, join, resolve } from 'node:path';
import { fileURLToPath } from 'node:url';
import { PUBLIC_FILES } from './export-public.mjs';
import {
  ANY_VERSION_RE, COMMIT_RE, EXIT, PACKAGE_NAME, REPOSITORY, TAG_REF_PREFIX, VERSION_RE,
  ReleaseError, compareVersions, isMainModule, parseArgs,
  parseBoolean, parseTag, readJsonFile, readRegistrySnapshot, readTarballFile, splitList,
} from './release-common.mjs';

const HERE = dirname(fileURLToPath(import.meta.url));
export const ROOT = dirname(HERE);

const EVENT_NAMES = new Set(['release', 'workflow_dispatch']);
const SOURCE_NAMES = new Set(['dev', 'public']);
const PUBLIC_WHITELIST = new Set(PUBLIC_FILES);
const PUBLIC_DIRECTORIES = new Set();
for (const file of PUBLIC_FILES) {
  const parts = file.split('/');
  for (let index = 1; index < parts.length; index += 1) {
    PUBLIC_DIRECTORIES.add(parts.slice(0, index).join('/'));
  }
}

export const HELP = `用法：
  node scripts/release-verify.mjs --tag <vX.Y.Z> --ref <refs/tags/vX.Y.Z> \\
    --release-tag-commit <40 位小写 commit> --checked-out-commit <同左或实际 checkout> \\
    --draft <true|false> --prerelease <true|false> --tarball <file> \\
    (--registry-json <file> | --published-versions <a,b> --latest-published <ver>) [选项]

只读核对 GitHub Release → npm latest 的离线输入；不联网、不发布、不读凭据。

必填：
  --tag <vX.Y.Z>                公开 Release 的纯数字 tag（不接受 -rc.N / 分支名）
  --ref <ref>                   workflow 触发 ref；必须等于 refs/tags/<tag>
  --release-tag-commit <sha>    Release/tag 对象解析出的 40 位小写 commit
  --checked-out-commit <sha>    CI 实际 checkout 的 40 位小写 commit
  --draft <true|false>          必须显式声明；未声明时证据不足，不判定可发布
  --prerelease <true|false>     必须显式声明；true 时安全跳过
  --tarball <file>              必须提供 npm pack 产物；脚本会读取其中的 package/package.json
                                校验包名/版本并计算摘要

registry 证据（二选一，缺一不可判定 pass）：
  --registry-json <file>        npm view --json 输出；要求 name、versions/version、dist-tags.latest
  --published-versions <a,b>    已知已发布版本；与 --latest-published 必须同时提供
  --latest-published <ver>      当前 npm latest；必须是纯数字 X.Y.Z

选项：
  --event <name>                release 或 workflow_dispatch，默认 release
  --repository <owner/repo>     固定白名单，默认 ${REPOSITORY}
  --automation-enabled <bool>   默认 false；只有显式 true 才可能发布
  --package <file>              待发布 package.json，默认仓库根 package.json
  --source <dev|public>         默认 dev；public 时按当前公开白名单（24 文件）递归检查，
                                不跟随符号链接/Junction；白名单外文件一律拒绝
                                （docs 下仅白名单图片允许）
  --expected-integrity <sha512> 可选：期望的 sha512 integrity；没有 --tarball 时直接拒绝
  --json                        输出机器可读结果
  --help                        显示本帮助

退出码：0 离线证据完整一致；2 证据不足/安全跳过（不发布）；1 输入非法或拒绝。
本脚本永不执行 publish，也不接受 token/OTP 等凭据参数；pass 仅是离线输入结论，
不是 registry/Release 的真实来源证明，实际发布仍需人工批准。`;

function makeDecision(status, reason, checks, extra = {}) {
  return {
    tool: 'release-verify',
    status,
    reason,
    publishable: status === 'pass',
    exitCode: status === 'pass' ? EXIT.ok : status === 'skip' ? EXIT.skip : EXIT.rejected,
    evidenceScope: 'offline-input-only',
    sourceProof: false,
    checks,
    ...extra,
  };
}

function namedError(reason, message, checkId = 'evidence') {
  const error = new ReleaseError(message, EXIT.rejected, reason);
  error.checkId = checkId;
  return error;
}

/** 递归扫描公开副本；拒绝符号链接、非白名单文件/目录与额外 workflow。 */
function scanPublicTree(packageDir) {
  let rootStat;
  try {
    rootStat = lstatSync(packageDir);
  } catch {
    throw namedError('public-tree-unreadable', '无法读取公开副本目录', 'package');
  }
  if (rootStat.isSymbolicLink()) {
    throw namedError('public-tree-symlink', '公开副本目录不得是符号链接/Junction', 'package');
  }
  if (!rootStat.isDirectory()) {
    throw namedError('public-tree-invalid', '公开副本 package.json 的父级不是目录', 'package');
  }

  const actual = [];
  const walk = (current, relativeDir) => {
    let entries;
    try {
      entries = readdirSync(current, { withFileTypes: true });
    } catch {
      throw namedError('public-tree-unreadable', '无法读取公开副本目录', 'package');
    }
    for (const entry of entries) {
      const absolute = join(current, entry.name);
      const relative = relativeDir ? `${relativeDir}/${entry.name}` : entry.name;
      let stat;
      try {
        stat = lstatSync(absolute);
      } catch {
        throw namedError('public-tree-unreadable', '无法读取公开副本条目', 'package');
      }
      if (relative === '.git') {
        // 只允许真实的仓库元数据；链接/特殊文件一律拒绝。
        if (stat.isSymbolicLink() || (!stat.isDirectory() && !stat.isFile())) {
          throw namedError('public-tree-symlink', '公开副本的 .git 必须是真实目录或文件', 'package');
        }
        continue;
      }
      if (stat.isSymbolicLink()) {
        throw namedError('public-tree-symlink', '公开副本不得包含符号链接/Junction', 'package');
      }
      if (stat.isDirectory()) {
        if (!PUBLIC_DIRECTORIES.has(relative)) {
          throw namedError(
            'public-tree-extra',
            '公开副本含白名单外目录（docs 下仅白名单图片允许，其余一律拒绝）',
            'package',
          );
        }
        walk(absolute, relative);
        continue;
      }
      if (!stat.isFile() || !PUBLIC_WHITELIST.has(relative)) {
        throw namedError(
          'public-tree-extra',
          '公开副本含白名单外文件（额外 workflow/台账/测试/脚本一律拒绝）',
          'package',
        );
      }
      actual.push(relative);
    }
  };
  walk(packageDir, '');
  return actual;
}

/** 校验公开白名单（当前 24 文件）：既查缺失，也在扫描阶段拒绝任何额外文件/目录/链接。 */
function validatePublicTree(packageDir) {
  const actual = scanPublicTree(packageDir);
  const present = new Set(actual);
  const missing = PUBLIC_FILES.filter((file) => !present.has(file));
  if (missing.length > 0) {
    throw namedError(
      'public-tree-incomplete',
      `公开副本缺少白名单文件：${missing.join(', ')}`,
      'package',
    );
  }
  if (actual.length !== PUBLIC_FILES.length) {
    throw namedError('public-tree-extra', `公开副本文件数与 ${PUBLIC_FILES.length} 文件白名单不一致`, 'package');
  }
}

function collectRegistryFromJson(registryJsonPath, version) {
  let registry;
  try {
    registry = readJsonFile(registryJsonPath, 'registry 元数据');
  } catch (error) {
    throw namedError('registry-unreadable', error.message, 'registry');
  }
  let snapshot;
  try {
    snapshot = readRegistrySnapshot(registry, version);
  } catch (error) {
    throw namedError(error.reason ?? 'registry-invalid', error.message, 'registry');
  }
  if (snapshot.versions.includes(version)) {
    return { state: 'already-published', detail: 'registry 证据显示目标版本已存在' };
  }
  if (!snapshot.latest) {
    return {
      state: 'incomplete',
      reason: 'registry-latest-missing',
      detail: 'registry 证据缺少 dist-tags.latest，不能判断是否最新',
    };
  }
  if (compareVersions(version, snapshot.latest) <= 0) {
    return {
      state: 'not-newer',
      detail: `目标版本不高于 registry latest ${snapshot.latest}`,
    };
  }
  return {
    state: 'ok',
    detail: `registry 证据：目标版本未发布，latest=${snapshot.latest}`,
  };
}

function collectRegistryFromFlags(publishedRaw, latestRaw, version) {
  const hasPublished = publishedRaw !== undefined && publishedRaw !== null && String(publishedRaw) !== '';
  const hasLatest = typeof latestRaw === 'string' && latestRaw.trim() !== '';
  let published = [];
  if (publishedRaw !== undefined && publishedRaw !== null) {
    const text = String(publishedRaw);
    published = splitList(text);
    if (text.trim() === '' || published.length === 0) {
      throw namedError('invalid-published-versions', '--published-versions 为空，不能作为已发布证据', 'registry');
    }
    for (const item of published) {
      if (!ANY_VERSION_RE.test(item)) {
        throw namedError('invalid-published-versions', '--published-versions 含非法版本', 'registry');
      }
    }
  }
  let latest;
  if (latestRaw !== undefined && latestRaw !== null) {
    if (!hasLatest || !VERSION_RE.test(String(latestRaw).trim())) {
      throw namedError('invalid-latest', '--latest-published 必须是纯数字 X.Y.Z', 'registry');
    }
    latest = String(latestRaw).trim();
  }
  if (!hasPublished || !hasLatest) {
    return {
      state: 'incomplete',
      reason: 'registry-evidence-incomplete',
      detail: 'registry 证据不足：--published-versions 与 --latest-published 必须同时提供',
    };
  }
  if (published.includes(version)) {
    return { state: 'already-published', detail: '已发布版本列表包含目标版本' };
  }
  if (compareVersions(version, latest) <= 0) {
    return { state: 'not-newer', detail: `目标版本不高于 latest ${latest}` };
  }
  return { state: 'ok', detail: `registry 证据：目标版本未发布，latest=${latest}` };
}

function collectRegistryEvidence(input, version) {
  if (typeof input.registryJsonPath === 'string' && input.registryJsonPath !== '') {
    return collectRegistryFromJson(input.registryJsonPath, version);
  }
  if (
    input.publishedVersions !== undefined
    || input.latestPublished !== undefined
  ) {
    return collectRegistryFromFlags(input.publishedVersions, input.latestPublished, version);
  }
  return { state: 'missing' };
}

function gatherEvidence(input, version) {
  const evidence = {
    draftMissing: false,
    prereleaseMissing: false,
    draft: undefined,
    prerelease: undefined,
    automation: false,
    tarball: null,
    expectedMismatch: false,
    registry: { state: 'missing' },
  };

  if (input.draft === undefined || input.draft === null || input.draft === '') {
    evidence.draftMissing = true;
  } else {
    try {
      evidence.draft = parseBoolean(input.draft, 'draft', undefined);
    } catch (error) {
      throw namedError('invalid-argument', error.message, 'draft');
    }
  }

  if (input.prerelease === undefined || input.prerelease === null || input.prerelease === '') {
    evidence.prereleaseMissing = true;
  } else {
    try {
      evidence.prerelease = parseBoolean(input.prerelease, 'prerelease', undefined);
    } catch (error) {
      throw namedError('invalid-argument', error.message, 'prerelease');
    }
  }

  try {
    evidence.automation = parseBoolean(input.automationEnabled, 'automation-enabled', false);
  } catch (error) {
    throw namedError('invalid-argument', error.message, 'automation');
  }

  const hasExpected = typeof input.expectedIntegrity === 'string' && input.expectedIntegrity !== '';
  const hasTarball = typeof input.tarballPath === 'string' && input.tarballPath !== '';
  if (hasExpected && !hasTarball) {
    throw namedError(
      'integrity-without-tarball',
      '提供了 --expected-integrity 但缺少 --tarball；拒绝静默忽略期望摘要',
      'integrity',
    );
  }
  if (hasTarball) {
    let record;
    try {
      record = readTarballFile(input.tarballPath, {
        expectedName: PACKAGE_NAME,
        expectedVersion: version,
      });
    } catch (error) {
      throw namedError(error.reason ?? 'tarball-invalid', error.message, 'tarball');
    }
    evidence.tarball = record;
    if (hasExpected && input.expectedIntegrity !== record.digest.integrity) {
      evidence.expectedMismatch = true;
    }
  }

  evidence.registry = collectRegistryEvidence(input, version);
  return evidence;
}

/**
 * 按固定顺序执行门禁：先拒绝非法输入，再处理证据不足/安全跳过，最后才可能 pass。
 * 返回结构可序列化，不含凭据；pass 仅代表离线输入完整一致。
 */
export function verifyRelease(input = {}) {
  const checks = [];
  const add = (id, status, detail) => {
    checks.push({ id, status, detail });
  };
  const reject = (reason, id, detail) => {
    add(id, 'fail', detail);
    return makeDecision('fail', reason, checks);
  };
  const skip = (reason, id, detail) => {
    add(id, 'skip', detail);
    return makeDecision('skip', reason, checks);
  };

  for (const [key, name] of [
    ['tag', '--tag'],
    ['ref', '--ref'],
    ['releaseTagCommit', '--release-tag-commit'],
    ['checkedOutCommit', '--checked-out-commit'],
  ]) {
    if (typeof input[key] !== 'string' || input[key] === '') {
      return reject('missing-argument', 'arguments', `缺少必填参数 ${name}`);
    }
  }

  let version;
  try {
    version = parseTag(input.tag);
  } catch (error) {
    return reject('invalid-tag', 'tag', error.message);
  }
  add('tag', 'pass', 'tag 形状合法');

  const repository = input.repository ?? REPOSITORY;
  if (repository !== REPOSITORY) {
    return reject('repository-not-allowed', 'repository', '仓库不在固定白名单');
  }
  add('repository', 'pass', repository);

  const event = input.event ?? 'release';
  if (!EVENT_NAMES.has(event)) {
    return reject(
      'event-not-allowed',
      'event',
      '只接受 release / workflow_dispatch；push、branch 或任意 ref 事件不进入发布',
    );
  }
  add('event', 'pass', event);

  const expectedRef = `${TAG_REF_PREFIX}${input.tag}`;
  if (input.ref !== expectedRef) {
    return reject(
      'ref-not-tag',
      'ref',
      '必须从 Release 的 tag 精确 commit 构建：不接受分支或任意 ref',
    );
  }
  add('ref', 'pass', expectedRef);

  if (!COMMIT_RE.test(input.releaseTagCommit)) {
    return reject('invalid-commit', 'commit', '--release-tag-commit 必须是 40 位小写 commit');
  }
  if (!COMMIT_RE.test(input.checkedOutCommit)) {
    return reject('invalid-commit', 'commit', '--checked-out-commit 必须是 40 位小写 commit');
  }
  if (input.releaseTagCommit !== input.checkedOutCommit) {
    return reject('commit-mismatch', 'commit', 'checkout 的 commit 与 Release tag 的 commit 不一致');
  }
  add('commit', 'pass', input.checkedOutCommit);

  const packagePath = input.packagePath ?? join(ROOT, 'package.json');
  let pkg;
  try {
    pkg = readJsonFile(packagePath, 'package.json');
  } catch (error) {
    return reject('package-unreadable', 'package', error.message);
  }
  if (pkg.name !== PACKAGE_NAME) {
    return reject('package-name', 'package', `包名不是 ${PACKAGE_NAME}，拒绝发布`);
  }
  if (pkg.version !== version) {
    return reject('version-mismatch', 'version', 'tag 版本与 package.json 的 version 不一致');
  }
  add('version', 'pass', version);

  const source = input.source ?? 'dev';
  if (!SOURCE_NAMES.has(source)) {
    return reject('invalid-source', 'package', '--source 只接受 dev 或 public');
  }
  if (source === 'public') {
    if (pkg.scripts && Object.keys(pkg.scripts).length > 0) {
      return reject('package-scripts', 'package', '公开副本 package.json 不得包含开发 scripts');
    }
    if (pkg.private === true) {
      return reject('package-private', 'package', '公开副本不得设置 private: true');
    }
    try {
      validatePublicTree(dirname(resolve(packagePath)));
    } catch (error) {
      return reject(error.reason ?? 'public-tree-invalid', error.checkId ?? 'package', error.message);
    }
    add('package', 'pass', `public 副本符合 ${PUBLIC_FILES.length} 文件白名单、无开发 scripts/private`);
  } else {
    add('package', 'pass', 'dev 源（开发库允许 scripts；公开副本由 export 脚本清洗）');
  }

  let evidence;
  try {
    evidence = gatherEvidence(input, version);
  } catch (error) {
    return reject(
      error.reason ?? 'invalid-evidence',
      error.checkId ?? 'evidence',
      error.message,
    );
  }

  // 非法状态优先拒绝，不能被“证据不足”的 skip 掩盖。
  if (evidence.draft === true) {
    return reject('draft-release', 'draft', 'draft Release 不能发布');
  }
  if (evidence.expectedMismatch) {
    return reject(
      'integrity-mismatch',
      'integrity',
      '--expected-integrity 与本地 tarball 的 integrity 不一致',
    );
  }

  if (evidence.draftMissing) {
    return skip(
      'draft-evidence-missing',
      'draft',
      '缺少 --draft 明确证据；未声明 draft 状态时不判定可发布',
    );
  }
  if (evidence.prereleaseMissing) {
    return skip(
      'prerelease-evidence-missing',
      'prerelease',
      '缺少 --prerelease 明确证据；未声明预发布状态时不判定可发布',
    );
  }
  if (evidence.prerelease === true) {
    return skip(
      'prerelease-release',
      'prerelease',
      '预发布 Release 不发 npm latest：本项目只对非预发布的纯数字版本走 latest',
    );
  }
  if (!evidence.automation) {
    return skip('automation-disabled', 'automation', 'NPM_PUBLISH_ENABLED 未显式为 true；默认不发布');
  }

  const registry = evidence.registry;
  if (registry.state === 'missing') {
    return skip(
      'registry-evidence-missing',
      'registry',
      '缺少 registry 证据：提供 --registry-json，或同时提供 --published-versions 与 --latest-published',
    );
  }
  if (registry.state === 'incomplete') {
    return skip(registry.reason ?? 'registry-evidence-incomplete', 'registry', registry.detail);
  }
  if (registry.state === 'already-published') {
    return skip('already-published', 'registry', `${version} 已存在于 registry，按要求不重发`);
  }
  if (registry.state === 'not-newer') {
    return skip(
      'not-newer-than-latest',
      'registry',
      '目标版本不高于当前 latest，拒绝以 latest 覆盖发布',
    );
  }
  if (!evidence.tarball) {
    return skip(
      'tarball-missing',
      'tarball',
      '缺少 --tarball；无法绑定 package/package.json 的 name/version，不判定 pass',
    );
  }

  add('draft', 'pass', 'false');
  add('prerelease', 'pass', 'false');
  add('automation', 'pass', 'true');
  add('registry', 'pass', registry.detail);
  add('tarball', 'pass', `package/package.json 绑定 ${PACKAGE_NAME}@${version}`);
  add('integrity', 'pass', evidence.tarball.digest.integrity);

  return makeDecision('pass', 'ok', checks, {
    tag: input.tag,
    version,
    commit: input.checkedOutCommit,
    repository,
    digest: evidence.tarball.digest,
  });
}

export function formatDecision(result) {
  const lines = [`release-verify: ${result.status.toUpperCase()} (${result.reason})`];
  for (const check of result.checks) {
    lines.push(`  ${check.status.padEnd(5)} ${check.id}: ${check.detail}`);
  }
  if (result.status === 'pass') {
    lines.push('  结论：离线输入证据完整且一致；本脚本未执行 publish，实际发布仍需人工批准');
    lines.push('  边界：本结论只验证调用方提供的离线输入，不构成 registry/Release 的真实来源证明');
  } else if (result.status === 'skip') {
    lines.push('  结论：证据不足或安全跳过，不执行任何发布');
  } else {
    lines.push('  结论：输入非法或证据不一致，拒绝发布');
  }
  return lines.join('\n');
}

export function main(argv = process.argv.slice(2)) {
  let options;
  try {
    options = parseArgs(argv, {
      values: [
        '--tag',
        '--ref',
        '--release-tag-commit',
        '--checked-out-commit',
        '--event',
        '--repository',
        '--automation-enabled',
        '--prerelease',
        '--draft',
        '--published-versions',
        '--latest-published',
        '--package',
        '--source',
        '--tarball',
        '--registry-json',
        '--expected-integrity',
      ],
      booleans: ['--help', '--json'],
    });
  } catch (error) {
    console.error(`release-verify: ${error.message}`);
    return error instanceof ReleaseError ? error.exitCode : EXIT.rejected;
  }
  if (options.help) {
    console.log(HELP);
    return EXIT.ok;
  }
  const result = verifyRelease({
    ...options,
    packagePath: options.package,
    tarballPath: options.tarball,
    registryJsonPath: options.registryJson,
  });
  console.log(options.json ? JSON.stringify(result, null, 2) : formatDecision(result));
  return result.exitCode;
}

const SELF = fileURLToPath(import.meta.url);
if (isMainModule(import.meta.url)) {
  try {
    process.exitCode = main();
  } catch (error) {
    console.error(`release-verify: ${error.message}`);
    process.exitCode = error instanceof ReleaseError ? error.exitCode : EXIT.rejected;
  }
} else if (process.argv[1] && basename(resolve(process.argv[1])) === basename(SELF)) {
  // 入口路径无法 realpath 且看起来就是本脚本：拒绝 exit 0 空输出。
  console.error('release-verify: 无法确认脚本入口路径；拒绝静默退出');
  process.exitCode = EXIT.rejected;
}
