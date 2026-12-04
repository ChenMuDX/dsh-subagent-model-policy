import test from 'node:test';
import assert from 'node:assert/strict';
import { spawnSync } from 'node:child_process';
import {
  existsSync, mkdirSync, mkdtempSync, readFileSync, rmSync, rmdirSync, symlinkSync, writeFileSync,
} from 'node:fs';
import { tmpdir } from 'node:os';
import { join } from 'node:path';
import { fileURLToPath } from 'node:url';
import { gzipSync } from 'node:zlib';
import { digestBuffer, sha256Text } from '../scripts/release-common.mjs';
import {
  buildNotes, demoteHeadings, extractChangelogSection, prepare,
} from '../scripts/release-prepare.mjs';

const root = fileURLToPath(new URL('../', import.meta.url));
const PACKAGE = '@lienze/dsh-subagent-model-policy';
const CHANGELOG = [
  '# Changelog',
  '',
  '简介。',
  '',
  '## [Unreleased]',
  '',
  '- 内部台账。',
  '',
  '## [0.3.0] - 2026-11-09',
  '',
  '### Added',
  '',
  '- 新功能 A。',
  '- 新功能 B。',
  '',
  '## [0.2.0-rc.1] - 2026-11-06',
  '',
  '- 旧内容。',
  '',
].join('\n');

function tempDir(t) {
  const dir = mkdtempSync(join(tmpdir(), 'dsh-release-prepare-'));
  t.after(() => rmSync(dir, { recursive: true, force: true }));
  return dir;
}

function tarHeader(name, size, type = '0', linkname = '') {
  const header = Buffer.alloc(512);
  header.write(name, 0, 100, 'utf8');
  header.write('0000644\0', 100, 'ascii');
  header.write('0000000\0', 108, 'ascii');
  header.write('0000000\0', 116, 'ascii');
  header.write(`${size.toString(8).padStart(11, '0')}\0`, 124, 'ascii');
  header.write('00000000000\0', 136, 'ascii');
  header.fill(0x20, 148, 156);
  header.write(type, 156, 'ascii');
  if (linkname) header.write(linkname, 157, 100, 'ascii');
  header.write('ustar\0', 257, 'ascii');
  header.write('00', 263, 'ascii');
  let sum = 0;
  for (let index = 0; index < 512; index += 1) sum += header[index];
  header.write(`${sum.toString(8).padStart(6, '0')}\0 `, 148, 'ascii');
  return header;
}

/** 生成结构真实的 tgz fixture：真实 ustar 头 + gzip，不是任意 Buffer。 */
function makeTarball({
  name = PACKAGE,
  version = '0.3.0',
  omitPackageJson = false,
  entries = [],
} = {}) {
  const all = [];
  if (!omitPackageJson) {
    all.push({
      path: 'package/package.json',
      content: Buffer.from(JSON.stringify({ name, version }), 'utf8'),
    });
  }
  all.push(...entries);
  const chunks = [];
  for (const entry of all) {
    const content = entry.content ?? Buffer.alloc(0);
    chunks.push(tarHeader(entry.path, content.length, entry.type ?? '0', entry.linkname ?? ''));
    chunks.push(content);
    const pad = (512 - (content.length % 512)) % 512;
    if (pad) chunks.push(Buffer.alloc(pad));
  }
  chunks.push(Buffer.alloc(1024));
  return gzipSync(Buffer.concat(chunks));
}

function makeWorkspace(t) {
  const dir = tempDir(t);
  writeFileSync(join(dir, 'CHANGELOG.md'), CHANGELOG, 'utf8');
  writeFileSync(join(dir, 'existing-body.md'), '# 0.3.0\n\n原始 Release 正文。\n', 'utf8');
  writeFileSync(join(dir, 'pkg.tgz'), makeTarball());
  writeFileSync(join(dir, 'registry.json'), JSON.stringify({ versions: {} }), 'utf8');
  return dir;
}

function baseOptions(dir) {
  return {
    root: dir,
    tag: 'v0.3.0',
    version: '0.3.0',
    changelogPath: join(dir, 'CHANGELOG.md'),
    out: join(dir, 'notes.md'),
  };
}

function runCli(args) {
  const result = spawnSync(process.execPath, [join(root, 'scripts', 'release-prepare.mjs'), ...args], {
    cwd: root,
    encoding: 'utf8',
    env: { ...process.env, NODE_AUTH_TOKEN: 'npm_secret_marker_should_not_echo' },
  });
  return { status: result.status, stdout: result.stdout ?? '', stderr: result.stderr ?? '' };
}

function runScript(scriptPath, args) {
  const result = spawnSync(process.execPath, [scriptPath, ...args], {
    cwd: root,
    encoding: 'utf8',
  });
  return { status: result.status, stdout: result.stdout ?? '', stderr: result.stderr ?? '' };
}

function writeRegistry(dir, data) {
  const path = join(dir, 'registry.json');
  writeFileSync(path, JSON.stringify(data), 'utf8');
  return path;
}

function makeJunction(link, target) {
  return spawnSync('cmd', ['/c', 'mklink', '/J', link, target], { encoding: 'utf8' });
}

function removeJunction(link) {
  try {
    rmdirSync(link);
  } catch {
    // 忽略清理失败。
  }
}

test('extractChangelogSection keeps only the requested version section', () => {
  const section = extractChangelogSection(CHANGELOG, '0.3.0');
  assert.ok(section.startsWith('## [0.3.0]'));
  assert.ok(section.includes('新功能 A'));
  assert.ok(!section.includes('旧内容'));
  assert.ok(!section.includes('Unreleased'));
  assert.equal(extractChangelogSection(CHANGELOG, '9.9.9'), null);
});

test('demoteHeadings lowers section headings by two levels', () => {
  const text = '## [0.3.0]\n\n### Added\n\n- a\n';
  assert.ok(demoteHeadings(text).startsWith('#### [0.3.0]'));
  assert.ok(demoteHeadings(text).includes('##### Added'));
});

test('buildNotes uses an unverified draft without registry evidence', () => {
  const notes = buildNotes({
    version: '0.3.0',
    changelogSection: extractChangelogSection(CHANGELOG, '0.3.0'),
    digest: null,
    registry: { state: 'unverified', note: '未提供 --registry-json。' },
  });
  assert.ok(notes.startsWith('## npm 发布（未验证草稿）'));
  assert.ok(notes.includes('插件管理器安装'));
  assert.ok(notes.includes(`${PACKAGE}@0.3.0`));
  assert.ok(notes.includes('dist-tag：未核验'));
  assert.ok(!notes.includes('已发布到 npm'));
  assert.ok(notes.includes('尚未提供 tarball'));
});

test('buildNotes marks verified only with complete registry evidence', () => {
  const digest = digestBuffer(Buffer.from('tarball bytes', 'utf8'));
  const verified = buildNotes({
    version: '0.3.0',
    changelogSection: extractChangelogSection(CHANGELOG, '0.3.0'),
    digest,
    registry: { state: 'verified', latest: '0.3.0', note: 'registry 证据一致。' },
  });
  assert.ok(verified.startsWith('## npm 发布已核验'));
  assert.ok(verified.includes('dist-tag：`latest`'));
  assert.ok(verified.includes(digest.integrity));
});

test('prepare writes an unverified draft by default and reports a stable sha256', (t) => {
  const dir = makeWorkspace(t);
  const result = prepare(baseOptions(dir));
  assert.equal(result.checkOnly, false);
  assert.equal(result.registryState, 'unverified');
  assert.ok(existsSync(result.out));
  const content = readFileSync(result.out, 'utf8');
  assert.equal(content, result.notes);
  assert.equal(result.bytes, Buffer.byteLength(content, 'utf8'));
  assert.equal(result.sha256, sha256Text(content));
  assert.ok(content.startsWith('## npm 发布（未验证草稿）'));
  assert.ok(!content.includes('已发布到 npm'));
  assert.ok(content.includes('新功能 A'));
});

test('check-only previews without writing anything', (t) => {
  const dir = makeWorkspace(t);
  const result = prepare({ ...baseOptions(dir), out: join(dir, 'preview.md'), checkOnly: true });
  assert.equal(result.checkOnly, true);
  assert.equal(result.out, null);
  assert.ok(result.notes.startsWith('## npm 发布（未验证草稿）'));
  assert.equal(existsSync(join(dir, 'preview.md')), false);
});

test('tag and version must agree', (t) => {
  const dir = makeWorkspace(t);
  assert.throws(() => prepare({ ...baseOptions(dir), version: '0.4.0' }), /不一致/u);
  assert.throws(() => prepare({ ...baseOptions(dir), tag: 'v0.3.0-rc.1' }), /纯数字/u);
});

test('a missing CHANGELOG section is refused instead of silently empty', (t) => {
  const dir = makeWorkspace(t);
  assert.throws(() => prepare({ ...baseOptions(dir), version: '0.5.0', tag: 'v0.5.0' }), /没有 ## \[0\.5\.0\]/u);
});

test('protected paths cannot be overwritten', (t) => {
  const dir = makeWorkspace(t);
  for (const target of [
    'package.json',
    'index.js',
    'README.md',
    'AGENTS.md',
    'PROJECT.md',
    'docs/04-progress-and-verification.md',
    'test/x.md',
    'scripts/x.md',
    '.github/workflows/publish-npm.yml',
    'node_modules/pkg/x.md',
    '.git/config',
  ]) {
    assert.throws(
      () => prepare({ ...baseOptions(dir), out: target, force: true }),
      /拒绝写受保护路径/u,
      target,
    );
  }
});

test('existing output needs --force and directories are refused', (t) => {
  const dir = makeWorkspace(t);
  const out = join(dir, 'notes.md');
  writeFileSync(out, 'old', 'utf8');
  assert.throws(() => prepare({ ...baseOptions(dir), out }), /已存在/u);
  const overwritten = prepare({ ...baseOptions(dir), out, force: true });
  assert.ok(readFileSync(overwritten.out, 'utf8').includes('未验证草稿'));

  mkdirSync(join(dir, 'outdir'));
  assert.throws(() => prepare({ ...baseOptions(dir), out: join(dir, 'outdir') }), /不是普通文件/u);
});

test('output cannot overwrite an input file even with --force', (t) => {
  const dir = makeWorkspace(t);
  const body = join(dir, 'existing-body.md');
  const before = readFileSync(body, 'utf8');
  assert.throws(
    () => prepare({
      ...baseOptions(dir),
      out: body,
      releaseBodyPath: body,
      force: true,
    }),
    /输入文件/u,
  );
  assert.equal(readFileSync(body, 'utf8'), before);

  const tarball = join(dir, 'pkg.tgz');
  const tarballBefore = readFileSync(tarball);
  assert.throws(
    () => prepare({
      ...baseOptions(dir),
      out: tarball,
      tarballPath: tarball,
      force: true,
    }),
    /输入文件|受保护路径/u,
  );
  assert.deepEqual(readFileSync(tarball), tarballBefore);
});

test('symbolic link targets are refused', (t) => {
  const dir = makeWorkspace(t);
  const link = join(dir, 'link.md');
  try {
    symlinkSync(join(dir, 'CHANGELOG.md'), link, 'file');
  } catch {
    t.skip('当前环境不允许创建符号链接');
    return;
  }
  assert.throws(() => prepare({ ...baseOptions(dir), out: link, force: true }), /符号链接|Junction/u);
});

test('parent junction escapes are refused instead of writing through', (t) => {
  if (process.platform !== 'win32') {
    t.skip('junction 反例仅在 Windows 上稳定复现');
    return;
  }
  const dir = makeWorkspace(t);
  mkdirSync(join(dir, 'docs'));
  const escape = join(dir, 'escape');
  const created = makeJunction(escape, join(dir, 'docs'));
  if (created.status !== 0) {
    t.skip('当前环境不允许创建 junction');
    return;
  }
  t.after(() => removeJunction(escape));
  assert.throws(
    () => prepare({ ...baseOptions(dir), out: join(escape, 'notes.md') }),
    /符号链接|Junction/u,
  );
  assert.throws(
    () => prepare({ ...baseOptions(dir), out: 'escape/notes.md' }),
    /符号链接|Junction/u,
  );
  assert.equal(existsSync(join(dir, 'docs', 'notes.md')), false);
});

test('.git junction cannot overwrite git metadata', (t) => {
  if (process.platform !== 'win32') {
    t.skip('junction 反例仅在 Windows 上稳定复现');
    return;
  }
  const dir = makeWorkspace(t);
  mkdirSync(join(dir, '.git'));
  writeFileSync(join(dir, '.git', 'config'), '[core]\nrepositoryformatversion = 0\n', 'utf8');
  const gitlink = join(dir, 'gitlink');
  const created = makeJunction(gitlink, join(dir, '.git'));
  if (created.status !== 0) {
    t.skip('当前环境不允许创建 junction');
    return;
  }
  t.after(() => removeJunction(gitlink));
  assert.throws(
    () => prepare({ ...baseOptions(dir), out: join(gitlink, 'config'), force: true }),
    /符号链接|Junction/u,
  );
  assert.ok(readFileSync(join(dir, '.git', 'config'), 'utf8').includes('repositoryformatversion'));
});

test('Windows case variants cannot bypass protected paths', (t) => {
  if (process.platform !== 'win32') {
    t.skip('大小写变体绕过只在 Windows 文件系统上复现');
    return;
  }
  const dir = makeWorkspace(t);
  mkdirSync(join(dir, 'docs'));
  assert.throws(
    () => prepare({ ...baseOptions(dir), out: join(dir, 'DOCS', 'case.md') }),
    /拒绝写受保护路径/u,
  );
  assert.equal(existsSync(join(dir, 'docs', 'case.md')), false);
});

test('junction root alias still resolves protected paths canonically', (t) => {
  if (process.platform !== 'win32') {
    t.skip('junction 反例仅在 Windows 上稳定复现');
    return;
  }
  const dir = makeWorkspace(t);
  mkdirSync(join(dir, 'docs'));
  const alias = join(tempDir(t), 'workspace-alias');
  const created = makeJunction(alias, dir);
  if (created.status !== 0) {
    t.skip('当前环境不允许创建 junction');
    return;
  }
  t.after(() => removeJunction(alias));
  assert.throws(
    () => prepare({
      root: alias,
      tag: 'v0.3.0',
      version: '0.3.0',
      changelogPath: join(alias, 'CHANGELOG.md'),
      out: join(alias, 'docs', 'x.md'),
    }),
    /符号链接|Junction|受保护路径/u,
  );
  assert.equal(existsSync(join(dir, 'docs', 'x.md')), false);
});

test('previous release body is kept and the supplement appended', (t) => {
  const dir = makeWorkspace(t);
  const result = prepare({ ...baseOptions(dir), releaseBodyPath: join(dir, 'existing-body.md') });
  assert.ok(result.notes.startsWith('# 0.3.0'));
  assert.ok(result.notes.includes('原始 Release 正文'));
  assert.ok(result.notes.includes('## npm 发布（未验证草稿）'));
  assert.ok(result.notes.indexOf('原始 Release 正文') < result.notes.indexOf('## npm 发布'));
});

test('tarball digest is computed only from a real tgz with matching identity', (t) => {
  const dir = makeWorkspace(t);
  const digest = digestBuffer(readFileSync(join(dir, 'pkg.tgz')));
  const withTarball = prepare({
    ...baseOptions(dir),
    out: join(dir, 'tarball-notes.md'),
    tarballPath: join(dir, 'pkg.tgz'),
  });
  assert.ok(withTarball.notes.includes(digest.integrity));
  assert.equal(withTarball.digest.shasum, digest.shasum);

  writeFileSync(join(dir, 'arbitrary.tgz'), Buffer.from('not a tarball'), 'utf8');
  assert.throws(
    () => prepare({
      ...baseOptions(dir),
      out: join(dir, 'arbitrary-notes.md'),
      tarballPath: join(dir, 'arbitrary.tgz'),
    }),
    /tarball/u,
  );

  writeFileSync(join(dir, 'wrong-name.tgz'), makeTarball({ name: '@other/package' }), 'utf8');
  assert.throws(
    () => prepare({
      ...baseOptions(dir),
      out: join(dir, 'wrong-name-notes.md'),
      tarballPath: join(dir, 'wrong-name.tgz'),
    }),
    /name/u,
  );

  writeFileSync(join(dir, 'wrong-version.tgz'), makeTarball({ version: '0.2.0' }), 'utf8');
  assert.throws(
    () => prepare({
      ...baseOptions(dir),
      out: join(dir, 'wrong-version-notes.md'),
      tarballPath: join(dir, 'wrong-version.tgz'),
    }),
    /version/u,
  );
});

test('registry without the target version stays an unverified draft', (t) => {
  const dir = makeWorkspace(t);
  const registry = writeRegistry(dir, {
    name: PACKAGE,
    'dist-tags': { latest: '0.2.0' },
    versions: {
      '0.2.0': { name: PACKAGE, version: '0.2.0', dist: { integrity: 'sha512-old', shasum: 'old' } },
    },
  });
  const result = prepare({
    ...baseOptions(dir),
    out: join(dir, 'not-published.md'),
    tarballPath: join(dir, 'pkg.tgz'),
    registryJsonPath: registry,
  });
  assert.equal(result.registryState, 'not-published');
  assert.ok(result.registryNote.includes('尚未包含'));
  assert.ok(result.notes.startsWith('## npm 发布（未验证草稿）'));
  assert.ok(!result.notes.includes('已核验'));
});

test('registry target with complete dist and latest becomes verified', (t) => {
  const dir = makeWorkspace(t);
  const digest = digestBuffer(readFileSync(join(dir, 'pkg.tgz')));
  const registry = writeRegistry(dir, {
    name: PACKAGE,
    'dist-tags': { latest: '0.3.0' },
    versions: {
      '0.3.0': {
        name: PACKAGE,
        version: '0.3.0',
        dist: { integrity: digest.integrity, shasum: digest.shasum },
      },
    },
  });
  const result = prepare({
    ...baseOptions(dir),
    out: join(dir, 'verified.md'),
    tarballPath: join(dir, 'pkg.tgz'),
    registryJsonPath: registry,
  });
  assert.equal(result.registryState, 'verified');
  assert.ok(result.notes.startsWith('## npm 发布已核验'));
  assert.ok(result.notes.includes('latest'));
});

test('registry target without latest or without tarball is not verified', (t) => {
  const dir = makeWorkspace(t);
  const digest = digestBuffer(readFileSync(join(dir, 'pkg.tgz')));
  const noLatest = writeRegistry(dir, {
    name: PACKAGE,
    versions: {
      '0.3.0': {
        name: PACKAGE,
        version: '0.3.0',
        dist: { integrity: digest.integrity, shasum: digest.shasum },
      },
    },
  });
  const noLatestResult = prepare({
    ...baseOptions(dir),
    out: join(dir, 'no-latest.md'),
    tarballPath: join(dir, 'pkg.tgz'),
    registryJsonPath: noLatest,
  });
  assert.equal(noLatestResult.registryState, 'unverified');
  assert.ok(noLatestResult.registryNote.includes('缺少 dist-tags.latest'));

  const latestMismatch = writeRegistry(dir, {
    name: PACKAGE,
    'dist-tags': { latest: '0.2.0' },
    versions: {
      '0.2.0': { name: PACKAGE, version: '0.2.0', dist: { integrity: 'sha512-old', shasum: 'old' } },
      '0.3.0': {
        name: PACKAGE,
        version: '0.3.0',
        dist: { integrity: digest.integrity, shasum: digest.shasum },
      },
    },
  });
  const mismatchResult = prepare({
    ...baseOptions(dir),
    out: join(dir, 'latest-mismatch.md'),
    tarballPath: join(dir, 'pkg.tgz'),
    registryJsonPath: latestMismatch,
  });
  assert.equal(mismatchResult.registryState, 'unverified');
  assert.ok(mismatchResult.registryNote.includes('latest 指向'));

  const noTarballResult = prepare({
    ...baseOptions(dir),
    out: join(dir, 'no-tarball.md'),
    registryJsonPath: latestMismatch,
  });
  assert.equal(noTarballResult.registryState, 'unverified');
  assert.ok(noTarballResult.registryNote.includes('未提供 --tarball'));
});

test('error, empty or wrong registry structures are rejected', (t) => {
  const dir = makeWorkspace(t);
  const cases = [
    [{ error: { code: 'E500' } }, /错误响应/u],
    [{ name: '@other/package', versions: { '0.3.0': {} } }, /包名/u],
    [{ name: PACKAGE, versions: {} }, /versions/u],
    [{ name: PACKAGE, versions: { 'not-a-version': {} } }, /版本键/u],
    [{
      name: PACKAGE,
      'dist-tags': { latest: '0.3.0' },
      versions: { '0.3.0': { dist: {} } },
    }, /dist/u],
    [{
      name: PACKAGE,
      'dist-tags': { latest: '0.3.0' },
      versions: { '0.3.0': { name: '@other/package', version: '0.3.0', dist: {} } },
    }, /name/u],
    [{
      name: PACKAGE,
      'dist-tags': { latest: '0.3.0' },
      versions: { '0.3.0': { name: PACKAGE, version: '0.4.0', dist: {} } },
    }, /version/u],
  ];
  for (const [registry, pattern] of cases) {
    const path = writeRegistry(dir, registry);
    assert.throws(
      () => prepare({
        ...baseOptions(dir),
        out: join(dir, 'bad-registry.md'),
        tarballPath: join(dir, 'pkg.tgz'),
        registryJsonPath: path,
      }),
      pattern,
    );
  }

  const digest = digestBuffer(readFileSync(join(dir, 'pkg.tgz')));
  const mismatch = writeRegistry(dir, {
    name: PACKAGE,
    'dist-tags': { latest: '0.3.0' },
    versions: {
      '0.3.0': {
        name: PACKAGE,
        version: '0.3.0',
        dist: { integrity: 'sha512-wrong', shasum: digest.shasum },
      },
    },
  });
  assert.throws(
    () => prepare({
      ...baseOptions(dir),
      out: join(dir, 'mismatch.md'),
      tarballPath: join(dir, 'pkg.tgz'),
      registryJsonPath: mismatch,
    }),
    /不一致/u,
  );
});

test('registry for another version is not reported as consistent', (t) => {
  const dir = makeWorkspace(t);
  const registry = writeRegistry(dir, {
    name: PACKAGE,
    'dist-tags': { latest: '0.4.0' },
    versions: {
      '0.4.0': {
        name: PACKAGE,
        version: '0.4.0',
        dist: { integrity: 'sha512-other', shasum: 'other' },
      },
    },
  });
  const result = prepare({
    ...baseOptions(dir),
    out: join(dir, 'other-version.md'),
    tarballPath: join(dir, 'pkg.tgz'),
    registryJsonPath: registry,
  });
  assert.equal(result.registryState, 'not-published');
  assert.ok(result.registryNote.includes('尚未包含'));
  assert.ok(!result.registryNote.includes('一致'));
});

test('cli help, write, json output and credential refusal', (t) => {
  const dir = makeWorkspace(t);
  const help = runCli(['--help']);
  assert.equal(help.status, 0);
  assert.ok(help.stdout.includes('release-prepare'));
  assert.ok(help.stdout.includes('插件管理器'));
  assert.ok(help.stdout.includes('退出码'));

  const out = join(dir, 'cli-notes.md');
  const written = runCli([
    '--tag', 'v0.3.0',
    '--version', '0.3.0',
    '--out', out,
    '--changelog', join(dir, 'CHANGELOG.md'),
  ]);
  assert.equal(written.status, 0);
  assert.ok(written.stdout.includes('wrote'));
  const content = readFileSync(out, 'utf8');
  assert.ok(content.startsWith('## npm 发布（未验证草稿）'));
  assert.ok(!content.includes('已发布到 npm'));
  assert.ok(!written.stdout.includes('npm_secret_marker_should_not_echo'));
  assert.ok(!written.stderr.includes('npm_secret_marker_should_not_echo'));

  const json = runCli([
    '--tag', 'v0.3.0',
    '--version', '0.3.0',
    '--out', join(dir, 'cli-json.md'),
    '--changelog', join(dir, 'CHANGELOG.md'),
    '--json',
  ]);
  assert.equal(json.status, 0);
  assert.equal(JSON.parse(json.stdout).registryState, 'unverified');

  const credential = runCli(['--token', 'npm_supersecret_marker']);
  assert.equal(credential.status, 1);
  assert.ok(credential.stderr.includes('拒绝凭据类参数'));
  assert.ok(!credential.stderr.includes('npm_supersecret_marker'));

  const marker = ['ghp', 'FAKEFAKEFAKEFAKEFAKE1234567890'].join('_');
  const tag = runCli(['--tag', marker, '--version', '0.3.0', '--out', join(dir, 'never.md')]);
  assert.equal(tag.status, 1);
  assert.ok(!tag.stderr.includes(marker));
  assert.ok(!tag.stdout.includes(marker));

  const unknown = runCli([`--${marker}`, marker]);
  assert.equal(unknown.status, 1);
  assert.ok(unknown.stderr.includes('未知选项'));
  assert.ok(!unknown.stderr.includes(marker));
  assert.ok(!unknown.stdout.includes(marker));
});

test('junction invocation writes the output instead of exiting 0 with no output', (t) => {
  if (process.platform !== 'win32') {
    t.skip('junction 反例仅在 Windows 上稳定复现');
    return;
  }
  const dir = makeWorkspace(t);
  const link = join(tempDir(t), 'scripts-link');
  const created = makeJunction(link, join(root, 'scripts'));
  if (created.status !== 0) {
    t.skip('当前环境不允许创建 junction');
    return;
  }
  t.after(() => removeJunction(link));

  const invalid = runScript(join(link, 'release-prepare.mjs'), ['--tag', 'not-a-tag']);
  assert.notEqual(invalid.status, 0);
  assert.ok(`${invalid.stdout}${invalid.stderr}`.trim().length > 0);

  const out = join(dir, 'junction-notes.md');
  const valid = runScript(join(link, 'release-prepare.mjs'), [
    '--tag', 'v0.3.0',
    '--version', '0.3.0',
    '--out', out,
    '--changelog', join(dir, 'CHANGELOG.md'),
  ]);
  assert.equal(valid.status, 0);
  assert.ok(existsSync(out));
  assert.ok(readFileSync(out, 'utf8').startsWith('## npm 发布（未验证草稿）'));
});
