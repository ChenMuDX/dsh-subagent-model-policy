import test from 'node:test';
import assert from 'node:assert/strict';
import { existsSync, mkdirSync, mkdtempSync, readFileSync, rmSync, writeFileSync } from 'node:fs';
import { tmpdir } from 'node:os';
import { join } from 'node:path';
import { fileURLToPath } from 'node:url';
import {
  HISTORY_SECTIONS, PUBLIC_FILES, PUBLIC_IMAGES, SCAN_PATTERNS, buildPublicCopy, cleanChangelog,
  describeSource, scanText, sha256, sha256Bytes, writePublicCopy,
} from '../scripts/export-public.mjs';

const root = fileURLToPath(new URL('../', import.meta.url));
const pkg = JSON.parse(readFileSync(join(root, 'package.json'), 'utf8'));
const PUBLIC_IMAGE_PATHS = [
  'docs/images/host-plugin-manager.png',
  'docs/images/host-subagent-config.png',
  'docs/images/plugin-pool.png',
  'docs/images/modelPool-v0.5.0.png',
  'docs/images/stEdit-v0.5.0.png',
  'docs/images/stSelect-v0.5.0.png',
  'docs/images/globalPolicy-v0.6.0.png',
  'docs/images/globalStrategyEdit-v0.6.0.png', 'docs/images/globalLibrary-v0.6.0.png',
];

test('public file list is explicit, unique and free of development files', () => {
  assert.equal(new Set(PUBLIC_FILES).size, PUBLIC_FILES.length);
  assert.equal(PUBLIC_FILES.length, 27);
  assert.deepEqual(
    PUBLIC_FILES.filter((path) => path.startsWith('docs/images/')),
    PUBLIC_IMAGE_PATHS,
  );
  assert.deepEqual([...PUBLIC_IMAGES], PUBLIC_IMAGE_PATHS);
  for (const path of PUBLIC_FILES) {
    assert.ok(existsSync(join(root, path)), path);
    if (PUBLIC_IMAGES.has(path)) continue;
    assert.ok(!SCAN_PATTERNS.ledger.test(path), path);
    assert.ok(!path.startsWith('docs/') && !path.startsWith('test/'), path);
  }
  assert.ok(PUBLIC_FILES.includes('README_en.md'));
});

test('changelog keeps only whitelisted versions and never Unreleased', () => {
  const input = [
    '# Changelog',
    '',
    '简介。',
    '',
    '## [Unreleased]',
    '',
    '- 内部台账口径。',
    '',
    '## [0.3.0-rc.1] - 2026-11-09',
    '',
    '- 新内容。',
    '',
    '## [0.2.0-rc.1] - 2026-11-06',
    '',
    '- 旧内容。',
    '',
    '## [0.1.0] - 2026-11-04',
    '',
    '- 更旧内容。',
    '',
  ].join('\n');
  const cleaned = cleanChangelog(input, ['0.3.0-rc.1', '0.2.0-rc.1']);
  assert.ok(cleaned.startsWith('# Changelog\n\n简介。'));
  assert.ok(cleaned.includes('## [0.3.0-rc.1]'));
  assert.ok(cleaned.includes('## [0.2.0-rc.1]'));
  assert.ok(!cleaned.includes('Unreleased'));
  assert.ok(!cleaned.includes('内部台账口径'));
  assert.ok(!cleaned.includes('## [0.1.0]'));
});

test('changelog can keep an extra section on request', () => {
  const input = '# C\n\n## [0.3.0-rc.1]\n\n- A\n\n## [0.1.0]\n\n- B\n';
  const cleaned = cleanChangelog(input, ['0.3.0-rc.1', '0.1.0']);
  assert.ok(cleaned.includes('## [0.1.0]'));
});

// F-77: the export keeps the current version plus HISTORY_SECTIONS. A release
// that is not added there silently loses its own section from the shipped
// CHANGELOG, which is how 0.5.2 disappeared from the 0.5.3 package. The
// previous release must always be the first kept section.
test('HISTORY_SECTIONS keeps the previous release and every older section it lists', () => {
  const changelog = readFileSync(join(root, 'CHANGELOG.md'), 'utf8');
  const versions = [...changelog.matchAll(/^## \[([^\]]+)\]/gm)].map((match) => match[1]);
  const older = versions.filter((version) => version !== pkg.version);
  assert.ok(older.length > 0, 'the repository changelog must list an older release');
  assert.equal(HISTORY_SECTIONS[0], older[0], 'the previous release must be the first kept section');
  for (const version of HISTORY_SECTIONS) {
    assert.ok(versions.includes(version), `HISTORY_SECTIONS lists ${version}, which the changelog does not`);
  }
  const cleaned = cleanChangelog(changelog, [...HISTORY_SECTIONS, pkg.version]);
  assert.ok(cleaned.includes(`## [${pkg.version}]`), 'the current version is always kept');
  assert.ok(cleaned.includes(`## [${older[0]}]`), 'the previous release survives the export');
  assert.ok(!cleaned.includes('## [Unreleased]'), 'the development section never ships');
});

test('scan reports kind and line without echoing content', () => {
  const text = ['# 标题', '本机路径 C:\\work\\x', 'api_key=abc123'].join('\n');
  const hits = scanText(text);
  assert.ok(hits.some((hit) => hit.kind === 'path' && hit.line === 2));
  assert.ok(hits.some((hit) => hit.kind === 'credential' && hit.line === 3));
  assert.ok(!JSON.stringify(hits).includes('C:\\\\work'));
});

test('build reads exactly the whitelist and produces a stable digest', () => {
  const first = buildPublicCopy({ root });
  const second = buildPublicCopy({ root });
  assert.equal(first.files.size, PUBLIC_FILES.length);
  assert.equal(first.digest, second.digest);
  assert.equal(first.pkg.name, pkg.name);
  const changelog = first.files.get('CHANGELOG.md');
  assert.ok(changelog.includes(`## [${pkg.version}]`));
  assert.ok(!changelog.includes('Unreleased'));
  assert.equal(sha256(changelog).length, 64);
  const published = JSON.parse(first.files.get('package.json'));
  assert.equal(published.name, pkg.name);
  assert.equal(published.version, pkg.version);
  assert.equal(published.scripts, undefined, 'development scripts must not ship');
  assert.equal(published.dsh.bundle.patch, './cordis.patch.yml');
  assert.match(readFileSync(join(root, '.gitignore'), 'utf8'), /^node_modules\r?$/m);
  assert.match(first.files.get('.gitignore'), /^node_modules\/\r?$/m);
  for (const path of PUBLIC_IMAGE_PATHS) {
    const bytes = first.files.get(path);
    assert.ok(Buffer.isBuffer(bytes), `${path} must be copied as bytes`);
    assert.ok(bytes.equals(readFileSync(join(root, path))), `${path} bytes changed`);
    assert.equal(sha256Bytes(bytes).length, 64);
  }
});

test('write creates the release copy and refuses to overwrite silently', () => {
  const out = join(mkdtempSync(join(tmpdir(), 'dsh-public-')), 'copy');
  const result = writePublicCopy({ root, out });
  assert.equal(result.count, PUBLIC_FILES.length);
  for (const path of PUBLIC_FILES) assert.ok(existsSync(join(out, path)), path);
  for (const path of PUBLIC_IMAGE_PATHS) {
    assert.ok(readFileSync(join(out, path)).equals(readFileSync(join(root, path))), path);
  }
  assert.throws(() => writePublicCopy({ root, out }), /output directory exists/);
  rmSync(out, { recursive: true, force: true });
  assert.ok(describeSource().commit.length > 0);
});

test('a git working copy is updated in place, never deleted', () => {
  const out = join(mkdtempSync(join(tmpdir(), 'dsh-public-git-')), 'copy');
  writePublicCopy({ root, out });
  mkdirSync(join(out, '.git'), { recursive: true });
  writeFileSync(join(out, '.git', 'HEAD'), 'ref: refs/heads/main\n');
  assert.throws(() => writePublicCopy({ root, out, force: true }), /git working copy/);
  const updated = writePublicCopy({ root, out, update: true });
  assert.equal(updated.count, PUBLIC_FILES.length);
  assert.ok(existsSync(join(out, '.git', 'HEAD')));
  rmSync(out, { recursive: true, force: true });
});
