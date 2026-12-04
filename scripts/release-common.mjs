#!/usr/bin/env node
/**
 * T11 发布自动化共享工具：纯函数、参数解析、输出路径保护与 tarball 只读检查。
 *
 * 约束（与开发与发布 §7.9 一致）：
 * - 只读开发库与显式传入的本地文件，不访问网络、不执行 publish；
 * - 凭据类参数一律拒绝，错误与结果只输出固定文案，不回显任意用户输入值；
 * - 失败关闭：无法确认、结构不合法或含链接的输入一律拒绝，不猜默认成功；
 * - tarball 只在内存中 gunzip 并读取 tar 头，不落盘解压。
 */
import { createHash } from 'node:crypto';
import { existsSync, lstatSync, readFileSync, realpathSync } from 'node:fs';
import { basename, dirname, resolve, sep } from 'node:path';
import { fileURLToPath } from 'node:url';
import { gunzipSync } from 'node:zlib';

/** 退出码约定：0 通过；2 安全跳过/证据不足；1 拒绝或参数错误。 */
export const EXIT = { ok: 0, rejected: 1, skip: 2 };

/** 固定仓库白名单：发布自动化只允许在这一个公开仓库运行。 */
export const REPOSITORY = 'ChenMuDX/dsh-subagent-model-policy';
export const PACKAGE_NAME = '@lienze/dsh-subagent-model-policy';

/** 发布 tag 只接受纯数字 vX.Y.Z（不接受 -rc.N、+build、分支名或任意 ref）。 */
export const TAG_RE = /^v(?:0|[1-9]\d*)\.(?:0|[1-9]\d*)\.(?:0|[1-9]\d*)$/u;
export const VERSION_RE = /^(?:0|[1-9]\d*)\.(?:0|[1-9]\d*)\.(?:0|[1-9]\d*)$/u;
/** registry 里允许存在的历史版本形状（含 -rc.N）；只用于结构判断，不用于比较。 */
export const ANY_VERSION_RE = /^(?:0|[1-9]\d*)\.(?:0|[1-9]\d*)\.(?:0|[1-9]\d*)(?:-[0-9A-Za-z.-]+)?(?:\+[0-9A-Za-z.-]+)?$/u;
export const COMMIT_RE = /^[0-9a-f]{40}$/u;
export const TAG_REF_PREFIX = 'refs/tags/';

/** tarball 只读检查上限：压缩后 32 MiB、解压后 64 MiB、单条目 16 MiB。 */
export const MAX_TARBALL_BYTES = 32 * 1024 * 1024;
export const MAX_TARBALL_UNPACKED = 64 * 1024 * 1024;
export const MAX_TARBALL_ENTRY = 16 * 1024 * 1024;
export const MAX_PACKAGE_JSON_BYTES = 2 * 1024 * 1024;

/** 显式拒绝的凭据选项名；任何带这些语义的选项都会在解析阶段失败。 */
const CREDENTIAL_OPTION_RE = /token|otp|password|auth|secret|credential/iu;

export class ReleaseError extends Error {
  constructor(message, exitCode = EXIT.rejected, reason = 'rejected') {
    super(message);
    this.name = 'ReleaseError';
    this.exitCode = exitCode;
    this.reason = reason;
  }
}

function invalid(reason, message) {
  return new ReleaseError(message, EXIT.rejected, reason);
}

export function parseTag(tag) {
  if (typeof tag !== 'string' || !TAG_RE.test(tag)) {
    throw new ReleaseError(
      'tag 必须是纯数字 vX.Y.Z；rc/预发布 tag 不能用于 npm latest 自动发布',
    );
  }
  return tag.slice(1);
}

export function parseVersion(version) {
  if (typeof version !== 'string' || !VERSION_RE.test(version)) {
    throw new ReleaseError('版本号必须是纯数字 X.Y.Z');
  }
  return version;
}

/** 纯数字 X.Y.Z 比较；不引入 semver 依赖。 */
export function compareVersions(left, right) {
  const a = parseVersion(left).split('.').map(BigInt);
  const b = parseVersion(right).split('.').map(BigInt);
  for (let index = 0; index < 3; index += 1) {
    if (a[index] !== b[index]) return a[index] < b[index] ? -1 : 1;
  }
  return 0;
}

export function parseBoolean(raw, name, fallback) {
  if (raw === undefined || raw === null) return fallback;
  if (raw === 'true' || raw === 'false') return raw === 'true';
  throw new ReleaseError(`--${name} 只接受 true 或 false`);
}

function camelCase(name) {
  return name
    .replace(/^--/u, '')
    .replace(/-([a-z])/gu, (_, letter) => letter.toUpperCase());
}

/**
 * 解析 --key value / --key=value / --flag 形式的参数。
 * 未知选项、位置参数与凭据类选项都直接拒绝；错误消息不包含用户输入值。
 */
export function parseArgs(argv, { values = [], booleans = [] } = {}) {
  const options = {};
  const valueSet = new Set(values);
  const booleanSet = new Set(booleans);
  for (let index = 0; index < argv.length; index += 1) {
    const arg = String(argv[index]);
    if (arg === '--help' || arg === '-h') {
      options.help = true;
      continue;
    }
    if (!arg.startsWith('--')) {
      throw new ReleaseError('不接受位置参数（用 --help 查看用法）');
    }
    const equals = arg.indexOf('=');
    const name = equals === -1 ? arg : arg.slice(0, equals);
    const inline = equals === -1 ? undefined : arg.slice(equals + 1);
    if (CREDENTIAL_OPTION_RE.test(name)) {
      throw new ReleaseError(
        '拒绝凭据类参数；发布脚本不接受 token/OTP，发布凭据只能来自 CI secrets 或 npm trusted publishing',
      );
    }
    const key = camelCase(name);
    if (booleanSet.has(name)) {
      if (inline !== undefined) throw new ReleaseError(`${name} 不接受取值`);
      options[key] = true;
    } else if (valueSet.has(name)) {
      if (inline !== undefined) {
        options[key] = inline;
      } else if (index + 1 < argv.length) {
        index += 1;
        options[key] = String(argv[index]);
      } else {
        throw new ReleaseError(`缺少 ${name} 的取值`);
      }
    } else {
      throw new ReleaseError('未知选项（用 --help 查看用法）');
    }
  }
  return options;
}

/** 读取 JSON；错误信息只给出标签与错误码，不输出文件内容。 */
export function readJsonFile(path, label) {
  let text;
  try {
    text = readFileSync(path, 'utf8');
  } catch (error) {
    throw new ReleaseError(`无法读取 ${label}（${error.code ?? 'read-error'}）`);
  }
  try {
    return JSON.parse(text);
  } catch {
    throw new ReleaseError(`无法解析 ${label}：不是合法 JSON`);
  }
}

/** 计算 tarball 的标准摘要：npm integrity（sha512/base64）、shasum（sha1）与 sha256。 */
export function digestBuffer(buffer) {
  return {
    size: buffer.length,
    integrity: `sha512-${createHash('sha512').update(buffer).digest('base64')}`,
    shasum: createHash('sha1').update(buffer).digest('hex'),
    sha256: createHash('sha256').update(buffer).digest('hex'),
  };
}

export function sha256Text(text) {
  return createHash('sha256').update(text, 'utf8').digest('hex');
}

export function splitList(raw) {
  if (raw === undefined || raw === '') return [];
  return String(raw)
    .split(',')
    .map((item) => item.trim())
    .filter(Boolean);
}

export function isPlainObject(value) {
  return typeof value === 'object' && value !== null && !Array.isArray(value);
}

/**
 * 判断当前文件是否被直接执行；用 realpath 比较，兼容通过 junction/symlink 路径调用。
 * 无法解析时退回字符串路径比较，绝不把“未执行 main”当成成功。
 */
export function isMainModule(importMetaUrl, argv1 = process.argv[1]) {
  if (!argv1) return false;
  let script;
  try {
    script = fileURLToPath(importMetaUrl);
  } catch {
    return false;
  }
  try {
    return realpathSync.native(argv1) === realpathSync.native(script);
  } catch {
    return resolve(argv1) === resolve(script);
  }
}

function normalizeForCompare(path) {
  const normalized = resolve(path);
  return process.platform === 'win32' ? normalized.toLowerCase() : normalized;
}

/** 把路径解析为真实路径；不存在的尾部按父目录 realpath 补齐。 */
function canonicalPath(path) {
  let current = resolve(path);
  const suffix = [];
  while (!existsSync(current)) {
    const parent = dirname(current);
    if (parent === current) break;
    suffix.unshift(basename(current));
    current = parent;
  }
  let base = current;
  try {
    base = realpathSync.native(current);
  } catch {
    // 无法 realpath 时保留已解析路径；后续 lstat/写入会失败关闭。
  }
  return resolve(base, ...suffix);
}

function sameOrInside(child, parent) {
  const c = normalizeForCompare(child);
  const p = normalizeForCompare(parent);
  const prefix = p.endsWith(sep) ? p : `${p}${sep}`;
  return c === p || c.startsWith(prefix);
}

function lstatOrNull(path) {
  try {
    return lstatSync(path);
  } catch (error) {
    if (error.code === 'ENOENT') return null;
    throw new ReleaseError('无法检查输出路径或其父级');
  }
}

/** 拒绝输出父链上的符号链接/Junction；stopDir 为 null 时一直检查到文件系统根。 */
function assertNoSymlinkAncestors(startDir, stopDir) {
  let current = resolve(startDir);
  const stop = stopDir ? normalizeForCompare(stopDir) : null;
  while (true) {
    const stat = lstatOrNull(current);
    if (stat) {
      if (stat.isSymbolicLink()) throw new ReleaseError('拒绝输出路径经过符号链接或 Junction');
      if (!stat.isDirectory()) throw new ReleaseError('输出路径的父级不是目录');
    }
    if (stop && normalizeForCompare(current) === stop) break;
    const parent = dirname(current);
    if (parent === current) break;
    current = parent;
  }
}

/**
 * 解析并校验输出路径：
 * - root 与目标父链按 realpath 检查，拒绝符号链接/Junction 别名与大小写变体绕过；
 * - 拒绝覆盖 root、受保护路径、输入文件、目录与非普通文件；
 * - 已存在文件必须显式 force；实际写入仍应由调用方使用 wx 排他创建防竞态。
 */
export function resolveSafeOutputPath({
  target,
  root,
  protectedPaths = [],
  inputPaths = [],
  force = false,
}) {
  if (typeof target !== 'string' || target === '') {
    throw new ReleaseError('缺少输出路径 --out');
  }
  const rootResolved = resolve(root);
  let rootCanonical;
  try {
    rootCanonical = realpathSync.native(rootResolved);
  } catch {
    throw new ReleaseError('输出根目录不存在或不可解析');
  }
  if (!lstatSync(rootCanonical).isDirectory()) {
    throw new ReleaseError('输出根目录不是目录');
  }

  const absolute = resolve(rootCanonical, target);
  if (normalizeForCompare(absolute) === normalizeForCompare(rootCanonical)) {
    throw new ReleaseError('拒绝把仓库根目录当作输出文件');
  }

  const stopDir = sameOrInside(absolute, rootCanonical) ? rootCanonical : null;
  assertNoSymlinkAncestors(dirname(absolute), stopDir);

  const targetCanonical = canonicalPath(absolute);
  for (const guarded of protectedPaths) {
    if (sameOrInside(targetCanonical, canonicalPath(guarded))) {
      throw new ReleaseError('拒绝写受保护路径');
    }
  }
  for (const input of inputPaths) {
    if (typeof input !== 'string' || input === '') continue;
    if (normalizeForCompare(canonicalPath(input)) === normalizeForCompare(targetCanonical)) {
      throw new ReleaseError('拒绝把输出写到输入文件上（会覆盖输入）');
    }
  }

  const finalStat = lstatOrNull(absolute);
  if (finalStat) {
    if (finalStat.isSymbolicLink()) throw new ReleaseError('拒绝覆盖符号链接或 Junction');
    if (!finalStat.isFile()) throw new ReleaseError('输出路径不是普通文件');
    if (finalStat.nlink > 1) throw new ReleaseError('拒绝覆盖存在硬链接别名的输出文件');
    if (!force) throw new ReleaseError('输出文件已存在（加 --force 才覆盖）');
  }
  return absolute;
}

function tarString(buffer, start, length) {
  const chunk = buffer.subarray(start, start + length);
  const nul = chunk.indexOf(0);
  return chunk.subarray(0, nul === -1 ? chunk.length : nul).toString('utf8');
}

function tarOctal(buffer) {
  const text = buffer.toString('ascii').replace(/\0/gu, ' ').trim();
  if (text === '') return 0;
  if (!/^[0-7]+$/u.test(text)) {
    throw invalid('tarball-structure', 'tarball 头部不是合法 tar 八进制字段');
  }
  return Number.parseInt(text, 8);
}

function tarChecksum(header) {
  let sum = 0;
  for (let index = 0; index < 512; index += 1) {
    sum += index >= 148 && index < 156 ? 32 : header[index];
  }
  return sum;
}

/** 读取 PAX 扩展头里的 path 覆盖值；解析失败按结构错误拒绝。 */
function paxPath(text) {
  const bytes = Buffer.from(text, 'utf8');
  const inert = new Set(['mtime', 'atime', 'ctime', 'uid', 'gid', 'uname', 'gname']);
  let offset = 0;
  let path;
  while (offset < bytes.length) {
    const space = bytes.indexOf(32, offset);
    if (space < 0) throw invalid('tarball-structure', 'tarball PAX 扩展头结构不合法');
    const rawLength = bytes.toString('ascii', offset, space);
    const length = /^\d+$/u.test(rawLength) ? Number(rawLength) : NaN;
    const end = offset + length;
    if (!Number.isSafeInteger(length) || length <= space - offset + 2 || end > bytes.length || bytes[end - 1] !== 10) {
      throw invalid('tarball-structure', 'tarball PAX 扩展头结构不合法');
    }
    const record = bytes.toString('utf8', space + 1, end - 1);
    const equals = record.indexOf('=');
    if (equals <= 0) throw invalid('tarball-structure', 'tarball PAX 扩展头结构不合法');
    const key = record.slice(0, equals);
    if (key === 'path') {
      if (path !== undefined) throw invalid('tarball-structure', 'tarball PAX path 重复');
      path = record.slice(equals + 1);
    } else if (!inert.has(key)) {
      // size/linkpath/sparse 等会改变标准解包语义；未实现时必须拒绝而不是忽略。
      throw invalid('tarball-structure', 'tarball PAX 含不支持的语义字段');
    }
    offset = end;
  }
  return path;
}

function validateTarPath(raw) {
  if (typeof raw !== 'string' || raw === '' || raw.includes('\0')) {
    throw invalid('tarball-path', 'tarball 条目路径为空或不合法');
  }
  let name = raw.replace(/\\/gu, '/');
  if (name.endsWith('/')) name = name.slice(0, -1);
  if (name === '' || name.startsWith('/') || /^[A-Za-z]:/u.test(name)) {
    throw invalid('tarball-path', 'tarball 条目路径不能是绝对路径');
  }
  const segments = name.split('/');
  if (segments.some((segment) => segment === '' || segment === '.' || segment === '..')) {
    throw invalid('tarball-path', 'tarball 条目路径不能含空段、. 或 ..');
  }
  if (name !== 'package' && !name.startsWith('package/')) {
    throw invalid('tarball-path', 'tarball 条目必须位于 package/ 下');
  }
  return name;
}

/**
 * 只读检查 npm tarball：
 * - 只用内置 zlib/gunzipSync 在内存解压，不写盘；
 * - 拒绝绝对路径、..、package/ 之外的路径、符号/硬链接、设备等非普通条目；
 * - 限制压缩/解压/条目大小，失败关闭；
 * - 必须且只能有一个 package/package.json，其 name/version 与期望值一致。
 */
export function inspectTarball(buffer, { expectedName, expectedVersion } = {}) {
  if (!Buffer.isBuffer(buffer) || buffer.length === 0) {
    throw invalid('tarball-empty', 'tarball 为空');
  }
  if (buffer.length > MAX_TARBALL_BYTES) {
    throw invalid('tarball-too-large', 'tarball 超过允许的压缩大小');
  }
  let tar;
  try {
    tar = gunzipSync(buffer, { maxOutputLength: MAX_TARBALL_UNPACKED });
  } catch {
    throw invalid('tarball-gzip', 'tarball 不是有效的 gzip 数据');
  }
  if (!Buffer.isBuffer(tar) || tar.length === 0) {
    throw invalid('tarball-gzip', 'tarball 解压后为空');
  }

  let offset = 0;
  let packageJson;
  let entries = 0;
  let pendingPath;
  let terminated = false;
  const seenPaths = new Set();
  while (offset + 512 <= tar.length) {
    const header = tar.subarray(offset, offset + 512);
    if (header.every((byte) => byte === 0)) {
      if (tar.length - offset < 1024 || !tar.subarray(offset).every((byte) => byte === 0) || pendingPath !== undefined) {
        throw invalid('tarball-structure', 'tarball 结束块不完整或含尾随数据');
      }
      terminated = true;
      break;
    }
    if (tarChecksum(header) !== tarOctal(header.subarray(148, 156))) {
      throw invalid('tarball-structure', 'tarball 头部校验和不匹配');
    }
    const prefix = tarString(header, 345, 155);
    const baseName = tarString(header, 0, 100);
    const typeByte = header[156];
    const type = typeByte === 0 ? '0' : String.fromCharCode(typeByte);
    const size = tarOctal(header.subarray(124, 136));
    if (size > MAX_TARBALL_ENTRY) {
      throw invalid('tarball-too-large', 'tarball 单条目超过允许大小');
    }
    const dataStart = offset + 512;
    const dataEnd = dataStart + size;
    if (dataEnd > tar.length) {
      throw invalid('tarball-structure', 'tarball 条目数据被截断');
    }

    if (type === 'g') {
      throw invalid('tarball-structure', 'tarball 全局 PAX 语义尚未实现，拒绝忽略');
    }
    if (type === 'x') {
      if (size > 64 * 1024) {
        throw invalid('tarball-structure', 'tarball 扩展头超过允许大小');
      }
      if (type === 'x') {
        pendingPath = paxPath(tar.toString('utf8', dataStart, dataEnd)) ?? pendingPath;
      }
      offset = dataStart + Math.ceil(size / 512) * 512;
      continue;
    }

    let name = pendingPath ?? (prefix ? `${prefix}/${baseName}` : baseName);
    pendingPath = undefined;
    name = validateTarPath(name);
    if (seenPaths.has(name)) throw invalid('tarball-structure', 'tarball 含重复条目路径');
    seenPaths.add(name);

    if (type === '0' || type === '7') {
      entries += 1;
      if (name === 'package/package.json') {
        if (packageJson !== undefined) {
          throw invalid('tarball-structure', 'tarball 含重复的 package/package.json');
        }
        if (size > MAX_PACKAGE_JSON_BYTES) {
          throw invalid('tarball-too-large', 'package/package.json 超过允许大小');
        }
        const text = tar.toString('utf8', dataStart, dataEnd);
        try {
          packageJson = JSON.parse(text);
        } catch {
          throw invalid('tarball-package-invalid', 'tarball 的 package/package.json 不是合法 JSON');
        }
      }
    } else if (type === '5') {
      // 目录条目允许存在；不落盘、不递归。
    } else if (type === '1' || type === '2') {
      throw invalid('tarball-links', 'tarball 不得包含符号链接或硬链接');
    } else if (type === '3' || type === '4' || type === '6') {
      throw invalid('tarball-structure', 'tarball 不得包含设备/管道等特殊条目');
    } else {
      throw invalid('tarball-structure', 'tarball 含不支持的条目类型');
    }
    offset = dataStart + Math.ceil(size / 512) * 512;
  }

  if (!terminated) throw invalid('tarball-structure', 'tarball 缺少完整结束块');
  if (!isPlainObject(packageJson)) {
    throw invalid('tarball-package-missing', 'tarball 缺少 package/package.json');
  }
  if (typeof expectedName === 'string' && packageJson.name !== expectedName) {
    throw invalid('tarball-name', 'tarball 的 package.json name 与固定包名不一致');
  }
  if (typeof expectedVersion === 'string' && packageJson.version !== expectedVersion) {
    throw invalid('tarball-version', 'tarball 的 package.json version 与目标版本不一致');
  }
  return {
    name: packageJson.name,
    version: packageJson.version,
    entries,
    packageJson,
  };
}

/** 读取并检查 tarball 文件；大小、gzip、tar 结构与 package.json 绑定均在内存完成。 */
export function readTarballFile(path, { expectedName, expectedVersion } = {}) {
  let stat;
  try {
    stat = lstatSync(path);
  } catch (error) {
    throw invalid('tarball-unreadable', `无法读取 tarball（${error.code ?? 'read-error'}）`);
  }
  if (stat.isSymbolicLink()) {
    throw invalid('tarball-unreadable', 'tarball 不得是符号链接或 Junction');
  }
  if (!stat.isFile()) {
    throw invalid('tarball-unreadable', 'tarball 不是普通文件');
  }
  if (stat.size > MAX_TARBALL_BYTES) {
    throw invalid('tarball-too-large', 'tarball 超过允许的压缩大小');
  }
  let buffer;
  try {
    buffer = readFileSync(path);
  } catch (error) {
    throw invalid('tarball-unreadable', `无法读取 tarball（${error.code ?? 'read-error'}）`);
  }
  const info = inspectTarball(buffer, { expectedName, expectedVersion });
  return { buffer, digest: digestBuffer(buffer), info };
}

/**
 * 校验 registry 快照的结构，返回版本列表、latest 与目标版本条目。
 * error 响应、空 versions、错误包名/版本结构都拒绝；latest 非法直接拒绝。
 */
export function readRegistrySnapshot(registry, version) {
  if (!isPlainObject(registry)) {
    throw invalid('registry-structure', 'registry 元数据必须是 JSON 对象');
  }
  if (Object.prototype.hasOwnProperty.call(registry, 'error')) {
    throw invalid('registry-error', 'registry 元数据是错误响应，不能作为已发布证据');
  }
  if (registry.name !== PACKAGE_NAME) {
    throw invalid('registry-name', 'registry 元数据的包名与固定包名不一致');
  }
  let versions;
  if (registry.versions !== undefined) {
    if (!isPlainObject(registry.versions) || Object.keys(registry.versions).length === 0) {
      throw invalid('registry-versions', 'registry 元数据的 versions 为空或结构不合法');
    }
    versions = Object.keys(registry.versions);
    for (const key of versions) {
      if (!ANY_VERSION_RE.test(key)) {
        throw invalid('registry-versions', 'registry 元数据含非法版本键');
      }
      if (!isPlainObject(registry.versions[key])) {
        throw invalid('registry-versions', 'registry 元数据的版本条目结构不合法');
      }
    }
  } else if (typeof registry.version === 'string' && ANY_VERSION_RE.test(registry.version)) {
    versions = [registry.version];
  } else {
    throw invalid('registry-versions', 'registry 元数据缺少 versions 或 version');
  }
  const latest = readRegistryLatest(registry);
  if (registry.versions !== undefined && latest && !versions.includes(latest)) {
    throw invalid('registry-structure', 'registry latest 不在 versions 列表中');
  }
  const entry = registry.versions?.[version]
    ?? (registry.version === version ? registry : undefined);
  return { versions, latest, entry };
}

function readRegistryLatest(registry) {
  const tags = registry['dist-tags'];
  if (tags === undefined) return undefined;
  if (!isPlainObject(tags)) {
    throw invalid('registry-structure', 'registry 元数据的 dist-tags 结构不合法');
  }
  const latest = tags.latest;
  if (latest === undefined) return undefined;
  if (typeof latest !== 'string' || !VERSION_RE.test(latest)) {
    throw invalid('invalid-latest', 'registry latest 不是纯数字 X.Y.Z');
  }
  return latest;
}
