import test from 'node:test';
import assert from 'node:assert/strict';
import { spawnSync } from 'node:child_process';
import {
  mkdirSync, mkdtempSync, readFileSync, rmSync, rmdirSync, writeFileSync,
} from 'node:fs';
import { tmpdir } from 'node:os';
import { dirname, join } from 'node:path';
import { fileURLToPath } from 'node:url';
import { gzipSync } from 'node:zlib';
import { compareVersions, digestBuffer, parseTag } from '../scripts/release-common.mjs';
import { verifyRelease } from '../scripts/release-verify.mjs';

const root = fileURLToPath(new URL('../', import.meta.url));
const PACKAGE = '@lienze/dsh-subagent-model-policy';
const REPO = 'ChenMuDX/dsh-subagent-model-policy';
const SHA = 'a'.repeat(40);
const OTHER_SHA = 'b'.repeat(40);
const PUBLIC_FILES = [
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
  'docs/images/globalStrategyEdit-v0.6.0.png', 'docs/images/globalLibrary-v0.6.0.png',
  'icon.svg',
  'index.js',
  'locale/en.json',
  'locale/zh.json',
  'management.js',
  'package.json',
  'pnpm-lock.yaml',
  'policy.js',
  'presets/capability-cards.json',
];

function identityArgs() {
  return {
    tag: 'v0.3.0',
    ref: 'refs/tags/v0.3.0',
    releaseTagCommit: SHA,
    checkedOutCommit: SHA,
    event: 'release',
    repository: REPO,
    automationEnabled: 'true',
    prerelease: 'false',
    draft: 'false',
  };
}

function tempDir(t) {
  const dir = mkdtempSync(join(tmpdir(), 'dsh-release-verify-'));
  t.after(() => rmSync(dir, { recursive: true, force: true }));
  return dir;
}

function runCli(args, options = {}) {
  const result = spawnSync(process.execPath, [join(root, 'scripts', 'release-verify.mjs'), ...args], {
    cwd: options.cwd ?? root,
    encoding: 'utf8',
    env: { ...process.env, ...(options.env ?? {}) },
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
  packageJsonContent,
  entries = [],
} = {}) {
  const all = [];
  if (!omitPackageJson) {
    all.push({
      path: 'package/package.json',
      content: Buffer.from(
        packageJsonContent ?? JSON.stringify({ name, version }),
        'utf8',
      ),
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

function writeTarball(t, bytes, name = 'pkg.tgz') {
  const dir = tempDir(t);
  const path = join(dir, name);
  writeFileSync(path, bytes);
  return path;
}

function writeJson(t, data, name = 'registry.json') {
  const dir = tempDir(t);
  const path = join(dir, name);
  writeFileSync(path, JSON.stringify(data), 'utf8');
  return path;
}

function registryWith({ latest = '0.2.0', versions, name = PACKAGE } = {}) {
  const resolvedVersions = versions ?? {
    [latest]: {
      name,
      version: latest,
      dist: { integrity: 'sha512-placeholder', shasum: 'placeholder' },
    },
  };
  return {
    name,
    'dist-tags': { latest },
    versions: resolvedVersions,
  };
}

function evidence(t, {
  version = '0.3.0',
  latest = '0.2.0',
  tarballName = PACKAGE,
  tarballVersion = version,
  registry = registryWith({ latest }),
} = {}) {
  return {
    tarballPath: writeTarball(t, makeTarball({ name: tarballName, version: tarballVersion })),
    registryJsonPath: writeJson(t, registry),
  };
}

function passArgs(t) {
  // 显式给出与 tag 配套的 package.json fixture，避免随仓库当前版本变化而耦合。
  const fixture = fixturePackage(t, '0.3.0');
  return { ...identityArgs(), ...evidence(t), packagePath: fixture.packagePath };
}

function fixturePackage(t, version, extra = {}) {
  const dir = tempDir(t);
  const pkg = {
    name: PACKAGE,
    version,
    private: false,
    dsh: { bundle: { patch: './cordis.patch.yml' } },
    ...extra,
  };
  writeFileSync(join(dir, 'package.json'), `${JSON.stringify(pkg, null, 2)}\n`, 'utf8');
  for (const file of ['index.js', 'policy.js', 'management.js', 'client.js', 'cordis.patch.yml']) {
    writeFileSync(join(dir, file), '// fixture\n', 'utf8');
  }
  return { dir, packagePath: join(dir, 'package.json') };
}

function writePublicTree(t) {
  const dir = tempDir(t);
  mkdirSync(join(dir, 'locale'));
  mkdirSync(join(dir, 'presets'));
  const contents = {
    '.editorconfig': 'root = true\n',
    '.gitattributes': '* text=auto\n',
    '.gitignore': 'node_modules/\n',
    'CHANGELOG.md': '# Changelog\n\n## [0.3.0]\n',
    LICENSE: 'MIT\n',
    'README.md': '# readme\n',
    'README_en.md': '# readme\n',
    'client.js': '// client\n',
    'cordis.patch.yml': '- insert: []\n',
    'icon.svg': '<svg xmlns="http://www.w3.org/2000/svg" />\n',
    'index.js': 'export const name = "fixture";\n',
    'locale/en.json': '{}\n',
    'locale/zh.json': '{}\n',
    'management.js': '// management\n',
    'pnpm-lock.yaml': 'lockfileVersion: 9\n',
    'policy.js': '// policy\n',
    'presets/capability-cards.json': '{"format":"dsh-subagent-policy/capability-cards","schemaVersion":1,"cards":[]}\n',
  };
  for (const [file, content] of Object.entries(contents)) {
    writeFileSync(join(dir, file), content, 'utf8');
  }
  mkdirSync(join(dir, 'docs', 'images'), { recursive: true });
  for (const image of ['host-plugin-manager.png', 'host-subagent-config.png', 'plugin-pool.png', 'modelPool-v0.5.0.png', 'stEdit-v0.5.0.png', 'stSelect-v0.5.0.png', 'globalPolicy-v0.6.0.png', 'globalStrategyEdit-v0.6.0.png', 'globalLibrary-v0.6.0.png']) {
    writeFileSync(join(dir, 'docs', 'images', image), Buffer.from([0x89, 0x50, 0x4e, 0x47, 0x0d, 0x0a, 0x1a, 0x0a]));
  }
  writeFileSync(
    join(dir, 'package.json'),
    JSON.stringify({ name: PACKAGE, version: '0.3.0', private: false }, null, 2),
    'utf8',
  );
  return { dir, packagePath: join(dir, 'package.json') };
}

function makeJunction(link, target) {
  return spawnSync('cmd', ['/c', 'mklink', '/J', link, target], { encoding: 'utf8' });
}

function removeJunction(link) {
  try {
    rmdirSync(link);
  } catch {
    // 忽略清理失败；测试断言不依赖残留链接。
  }
}

test('parseTag accepts only pure numeric vX.Y.Z tags', () => {
  assert.equal(parseTag('v0.3.0'), '0.3.0');
  assert.equal(parseTag('v10.20.30'), '10.20.30');
  assert.throws(() => parseTag('0.3.0'), /纯数字/u);
  assert.throws(() => parseTag('v0.3.0-rc.1'), /纯数字/u);
  assert.throws(() => parseTag('v0.3'), /纯数字/u);
  assert.throws(() => parseTag('v01.2.3'), /纯数字/u);
  assert.throws(() => parseTag('main'), /纯数字/u);
});

test('compareVersions orders numeric segments', () => {
  assert.equal(compareVersions('0.3.0', '0.3.0'), 0);
  assert.equal(compareVersions('0.3.0', '0.4.0'), -1);
  assert.equal(compareVersions('0.10.0', '0.9.9'), 1);
  assert.equal(compareVersions('1.0.0', '0.99.99'), 1);
});

test('complete offline evidence passes but does not claim source proof', (t) => {
  const args = passArgs(t);
  const result = verifyRelease(args);
  assert.equal(result.status, 'pass');
  assert.equal(result.reason, 'ok');
  assert.equal(result.publishable, true);
  assert.equal(result.exitCode, 0);
  assert.ok(result.checks.every((check) => check.status === 'pass'));
  assert.equal(result.evidenceScope, 'offline-input-only');
  assert.equal(result.sourceProof, false);
  assert.equal(result.digest.sha256, digestBuffer(readFileSync(args.tarballPath)).sha256);
});

test('missing registry, draft, prerelease or tarball evidence skips with exit 2', (t) => {
  const args = passArgs(t);
  const noRegistry = verifyRelease({ ...args, registryJsonPath: undefined });
  assert.equal(noRegistry.status, 'skip');
  assert.equal(noRegistry.reason, 'registry-evidence-missing');
  assert.equal(noRegistry.exitCode, 2);
  assert.equal(noRegistry.publishable, false);

  assert.equal(
    verifyRelease({ ...args, draft: undefined }).reason,
    'draft-evidence-missing',
  );
  assert.equal(
    verifyRelease({ ...args, prerelease: undefined }).reason,
    'prerelease-evidence-missing',
  );
  assert.equal(
    verifyRelease({ ...args, tarballPath: undefined }).reason,
    'tarball-missing',
  );
  assert.equal(
    verifyRelease({ ...args, automationEnabled: undefined }).reason,
    'automation-disabled',
  );
});

test('invalid latest, published versions and registry JSON are rejected', (t) => {
  const args = passArgs(t);
  const flags = {
    ...identityArgs(),
    tarballPath: args.tarballPath,
    packagePath: args.packagePath,
    publishedVersions: '0.2.0',
  };
  assert.equal(
    verifyRelease({ ...flags, latestPublished: 'not-a-version' }).reason,
    'invalid-latest',
  );
  assert.equal(
    verifyRelease({ ...flags, publishedVersions: 'nope', latestPublished: '0.2.0' }).reason,
    'invalid-published-versions',
  );
  assert.equal(
    verifyRelease({ ...flags, publishedVersions: '', latestPublished: '0.2.0' }).reason,
    'invalid-published-versions',
  );
  assert.equal(
    verifyRelease({ ...flags, publishedVersions: '0.2.0', latestPublished: '' }).reason,
    'invalid-latest',
  );

  const cases = [
    [{ error: { code: 'E500' } }, 'registry-error'],
    [[], 'registry-structure'],
    [{}, 'registry-name'],
    [{ name: PACKAGE, versions: {} }, 'registry-versions'],
    [{ name: '@other/package', versions: { '0.2.0': {} } }, 'registry-name'],
    [{ name: PACKAGE, versions: { 'not-a-version': {} } }, 'registry-versions'],
    [{ name: PACKAGE, versions: { '0.2.0': 'bad' } }, 'registry-versions'],
    [{ name: PACKAGE, versions: { '0.2.0': {} }, 'dist-tags': { latest: '0.9.9' } }, 'registry-structure'],
    [{ name: PACKAGE, versions: { '0.2.0': {} }, 'dist-tags': { latest: 'nope' } }, 'invalid-latest'],
  ];
  for (const [registry, reason] of cases) {
    const result = verifyRelease({
      ...args,
      registryJsonPath: writeJson(t, registry),
    });
    assert.equal(result.status, 'fail', JSON.stringify(registry));
    assert.equal(result.reason, reason, JSON.stringify(registry));
  }

  const malformed = tempDir(t);
  const badJson = join(malformed, 'registry.json');
  writeFileSync(badJson, '{not json', 'utf8');
  assert.equal(
    verifyRelease({ ...args, registryJsonPath: badJson }).reason,
    'registry-unreadable',
  );
});

test('expected-integrity requires a tarball and must match', (t) => {
  const args = passArgs(t);
  const withoutTarball = verifyRelease({
    ...args,
    tarballPath: undefined,
    expectedIntegrity: 'sha512-placeholder',
  });
  assert.equal(withoutTarball.status, 'fail');
  assert.equal(withoutTarball.reason, 'integrity-without-tarball');

  const mismatch = verifyRelease({ ...args, expectedIntegrity: 'sha512-wrong' });
  assert.equal(mismatch.reason, 'integrity-mismatch');

  const digest = digestBuffer(readFileSync(args.tarballPath));
  assert.equal(
    verifyRelease({ ...args, expectedIntegrity: digest.integrity }).status,
    'pass',
  );
});

test('already published and not-newer-than-latest are safe skips', (t) => {
  const args = passArgs(t);
  const published = verifyRelease({
    ...args,
    registryJsonPath: writeJson(t, registryWith({
      latest: '0.4.0',
      versions: {
        '0.3.0': { dist: { integrity: 'sha512-x', shasum: 'x' } },
        '0.4.0': { dist: { integrity: 'sha512-y', shasum: 'y' } },
      },
    })),
  });
  assert.equal(published.status, 'skip');
  assert.equal(published.reason, 'already-published');

  const newer = verifyRelease({
    ...args,
    registryJsonPath: writeJson(t, registryWith({
      latest: '0.4.0',
      versions: { '0.4.0': { dist: { integrity: 'sha512-y', shasum: 'y' } } },
    })),
  });
  assert.equal(newer.status, 'skip');
  assert.equal(newer.reason, 'not-newer-than-latest');

  const flags = verifyRelease({
    ...identityArgs(),
    tarballPath: args.tarballPath,
    packagePath: args.packagePath,
    publishedVersions: '0.1.0,0.2.0',
    latestPublished: '0.4.0',
  });
  assert.equal(flags.reason, 'not-newer-than-latest');
});

test('explicit published-versions and latest evidence can pass', (t) => {
  const args = passArgs(t);
  const result = verifyRelease({
    ...identityArgs(),
    tarballPath: args.tarballPath,
    packagePath: args.packagePath,
    publishedVersions: '0.1.0,0.2.0',
    latestPublished: '0.2.0',
  });
  assert.equal(result.status, 'pass');
  assert.ok(result.checks.some((check) => check.id === 'registry' && check.status === 'pass'));
});

test('incomplete flag evidence skips instead of passing', (t) => {
  const args = passArgs(t);
  assert.equal(
    verifyRelease({
      ...identityArgs(),
      tarballPath: args.tarballPath,
      packagePath: args.packagePath,
      publishedVersions: '0.2.0',
    }).reason,
    'registry-evidence-incomplete',
  );
});

test('tarball must be a real tgz with matching package name and version', (t) => {
  const args = passArgs(t);
  const arbitrary = writeTarball(t, Buffer.from('not a tarball'));
  assert.equal(
    verifyRelease({ ...args, tarballPath: arbitrary }).reason,
    'tarball-gzip',
  );

  const empty = writeTarball(t, Buffer.alloc(0));
  assert.equal(verifyRelease({ ...args, tarballPath: empty }).reason, 'tarball-empty');

  const wrongName = writeTarball(t, makeTarball({ name: '@other/package' }));
  assert.equal(verifyRelease({ ...args, tarballPath: wrongName }).reason, 'tarball-name');

  const wrongVersion = writeTarball(t, makeTarball({ version: '0.2.0' }));
  assert.equal(verifyRelease({ ...args, tarballPath: wrongVersion }).reason, 'tarball-version');

  const missingPackage = writeTarball(t, makeTarball({ omitPackageJson: true }));
  assert.equal(
    verifyRelease({ ...args, tarballPath: missingPackage }).reason,
    'tarball-package-missing',
  );

  const invalidPackage = writeTarball(t, makeTarball({ packageJsonContent: '{not json' }));
  assert.equal(
    verifyRelease({ ...args, tarballPath: invalidPackage }).reason,
    'tarball-package-invalid',
  );

  const symlinkEntry = writeTarball(t, makeTarball({
    entries: [{
      path: 'package/link.js',
      type: '2',
      linkname: 'package/index.js',
    }],
  }));
  assert.equal(
    verifyRelease({ ...args, tarballPath: symlinkEntry }).reason,
    'tarball-links',
  );

  const traversal = writeTarball(t, makeTarball({
    entries: [{ path: 'package/../evil.js', content: Buffer.from('x') }],
  }));
  assert.equal(
    verifyRelease({ ...args, tarballPath: traversal }).reason,
    'tarball-path',
  );
});

test('public source enforces the complete 27-file whitelist', (t) => {
  const tree = writePublicTree(t);
  const args = { ...passArgs(t), source: 'public', packagePath: tree.packagePath };
  assert.equal(verifyRelease(args).status, 'pass');

  mkdirSync(join(tree.dir, '.git'));
  writeFileSync(join(tree.dir, '.git', 'config'), '[core]\n', 'utf8');
  assert.equal(verifyRelease(args).status, 'pass');

  for (const extra of [
    ['docs', '04-progress-and-verification.md'],
    ['test', 'leak.test.js'],
    ['scripts', 'export-public.mjs'],
    ['.github', 'workflows/publish-npm.yml'],
  ]) {
    const dir = writePublicTree(t);
    const target = join(dir.dir, ...extra);
    mkdirSync(dirname(target), { recursive: true });
    writeFileSync(target, 'leak\n', 'utf8');
    const result = verifyRelease({ ...args, packagePath: dir.packagePath });
    assert.equal(result.status, 'fail', extra.join('/'));
    assert.equal(result.reason, 'public-tree-extra', extra.join('/'));
  }

  const agents = writePublicTree(t);
  writeFileSync(join(agents.dir, 'AGENTS.md'), 'internal\n', 'utf8');
  assert.equal(
    verifyRelease({ ...args, packagePath: agents.packagePath }).reason,
    'public-tree-extra',
  );

  const missing = writePublicTree(t);
  rmSync(join(missing.dir, 'policy.js'));
  assert.equal(
    verifyRelease({ ...args, packagePath: missing.packagePath }).reason,
    'public-tree-incomplete',
  );
});

test('public source rejects symlinks and junctions', (t) => {
  if (process.platform === 'win32') {
    const tree = writePublicTree(t);
    const outside = tempDir(t);
    rmSync(join(tree.dir, 'locale'), { recursive: true, force: true });
    const junction = join(tree.dir, 'locale');
    const created = makeJunction(junction, outside);
    if (created.status !== 0) {
      t.skip('当前环境不允许创建 junction');
      return;
    }
    t.after(() => removeJunction(junction));
    const result = verifyRelease({
      ...passArgs(t),
      source: 'public',
      packagePath: tree.packagePath,
    });
    assert.equal(result.status, 'fail');
    assert.equal(result.reason, 'public-tree-symlink');
    return;
  }
  t.skip('junction 反例仅在 Windows 上稳定复现');
});

test('public package.json scripts and private are refused', (t) => {
  const tree = writePublicTree(t);
  const pkg = JSON.parse(readFileSync(tree.packagePath, 'utf8'));
  writeFileSync(
    tree.packagePath,
    JSON.stringify({ ...pkg, scripts: { test: 'node --test' } }, null, 2),
    'utf8',
  );
  assert.equal(
    verifyRelease({ ...passArgs(t), source: 'public', packagePath: tree.packagePath }).reason,
    'package-scripts',
  );

  writeFileSync(
    tree.packagePath,
    JSON.stringify({ ...pkg, private: true }, null, 2),
    'utf8',
  );
  assert.equal(
    verifyRelease({ ...passArgs(t), source: 'public', packagePath: tree.packagePath }).reason,
    'package-private',
  );
});

test('repository, tag, ref and commit gates remain strict', (t) => {
  const args = passArgs(t);
  assert.equal(
    verifyRelease({ ...args, repository: 'Someone/other-repo' }).reason,
    'repository-not-allowed',
  );
  for (const tag of ['0.3.0', 'v0.3.0-rc.1', 'v0.3', 'v01.2.3', 'main', 'refs/tags/v0.3.0']) {
    assert.equal(
      verifyRelease({ ...args, tag, ref: `refs/tags/${tag}` }).reason,
      'invalid-tag',
    );
  }
  assert.equal(
    verifyRelease({ ...args, ref: 'refs/heads/main' }).reason,
    'ref-not-tag',
  );
  assert.equal(
    verifyRelease({ ...args, event: 'push' }).reason,
    'event-not-allowed',
  );
  assert.equal(
    verifyRelease({ ...args, checkedOutCommit: SHA.slice(0, 12) }).reason,
    'invalid-commit',
  );
  assert.equal(
    verifyRelease({ ...args, checkedOutCommit: OTHER_SHA }).reason,
    'commit-mismatch',
  );
  assert.equal(
    verifyRelease({ ...args, tag: 'v0.4.0', ref: 'refs/tags/v0.4.0' }).reason,
    'version-mismatch',
  );
});

test('cli help, fail-closed arguments and json output', (t) => {
  const help = runCli(['--help']);
  assert.equal(help.status, 0);
  assert.ok(help.stdout.includes('release-verify'));
  assert.ok(help.stdout.includes('registry-json'));
  assert.ok(help.stdout.includes('离线'));

  const unknown = runCli(['--not-a-real-option']);
  assert.equal(unknown.status, 1);
  assert.ok(unknown.stderr.includes('未知选项'));

  const missing = runCli([]);
  assert.equal(missing.status, 1);
  assert.ok(missing.stdout.includes('missing-argument'));

  const args = passArgs(t);
  const json = runCli([
    '--tag', 'v0.3.0',
    '--ref', 'refs/tags/v0.3.0',
    '--release-tag-commit', SHA,
    '--checked-out-commit', SHA,
    '--automation-enabled', 'true',
    '--prerelease', 'false',
    '--draft', 'false',
    '--tarball', args.tarballPath,
    '--registry-json', args.registryJsonPath,
    '--package', args.packagePath,
    '--json',
  ]);
  assert.equal(json.status, 0);
  const parsed = JSON.parse(json.stdout);
  assert.equal(parsed.status, 'pass');
  assert.equal(parsed.publishable, true);
  assert.equal(parsed.evidenceScope, 'offline-input-only');
});

test('credential-like and secret-shaped inputs are never echoed', (t) => {
  const marker = ['ghp', 'FAKEFAKEFAKEFAKEFAKE1234567890'].join('_');
  const credential = runCli(['--token', marker]);
  assert.equal(credential.status, 1);
  assert.ok(credential.stderr.includes('拒绝凭据类参数'));
  assert.ok(!credential.stderr.includes(marker));
  assert.ok(!credential.stdout.includes(marker));

  const unknown = runCli([`--${marker}`, marker]);
  assert.equal(unknown.status, 1);
  assert.ok(unknown.stderr.includes('未知选项'));
  assert.ok(!unknown.stderr.includes(marker));
  assert.ok(!unknown.stdout.includes(marker));

  const tag = runCli([
    '--tag', marker,
    '--ref', `refs/tags/${marker}`,
    '--release-tag-commit', SHA,
    '--checked-out-commit', SHA,
  ]);
  assert.equal(tag.status, 1);
  assert.ok(tag.stderr.includes('纯数字') || tag.stdout.includes('invalid-tag'));
  assert.ok(!tag.stderr.includes(marker));
  assert.ok(!tag.stdout.includes(marker));

  const repository = runCli([
    '--tag', 'v0.3.0',
    '--ref', 'refs/tags/v0.3.0',
    '--release-tag-commit', SHA,
    '--checked-out-commit', SHA,
    '--repository', marker,
  ]);
  assert.equal(repository.status, 1);
  assert.ok(!repository.stderr.includes(marker));
  assert.ok(!repository.stdout.includes(marker));
});

test('junction invocation executes main instead of exiting 0 with no output', (t) => {
  if (process.platform !== 'win32') {
    t.skip('junction 反例仅在 Windows 上稳定复现');
    return;
  }
  const dir = tempDir(t);
  const link = join(dir, 'scripts-link');
  const created = makeJunction(link, join(root, 'scripts'));
  if (created.status !== 0) {
    t.skip('当前环境不允许创建 junction');
    return;
  }
  t.after(() => removeJunction(link));

  const invalid = runScript(join(link, 'release-verify.mjs'), ['--tag', 'not-a-tag']);
  assert.notEqual(invalid.status, 0);
  assert.ok(`${invalid.stdout}${invalid.stderr}`.trim().length > 0);

  const args = passArgs(t);
  const valid = runScript(join(link, 'release-verify.mjs'), [
    '--tag', 'v0.3.0',
    '--ref', 'refs/tags/v0.3.0',
    '--release-tag-commit', SHA,
    '--checked-out-commit', SHA,
    '--automation-enabled', 'true',
    '--prerelease', 'false',
    '--draft', 'false',
    '--tarball', args.tarballPath,
    '--registry-json', args.registryJsonPath,
    '--package', args.packagePath,
  ]);
  assert.equal(valid.status, 0);
  assert.ok(valid.stdout.includes('release-verify: PASS'));
});
