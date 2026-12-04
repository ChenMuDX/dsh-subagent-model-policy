import test from 'node:test';
import assert from 'node:assert/strict';
import { linkSync, mkdirSync, mkdtempSync, readFileSync, rmSync, writeFileSync } from 'node:fs';
import { tmpdir } from 'node:os';
import { join } from 'node:path';
import { gzipSync } from 'node:zlib';
import { compareVersions, inspectTarball, PACKAGE_NAME, resolveSafeOutputPath } from '../scripts/release-common.mjs';

// Lead's narrow follow-up to the independent rereview. These are local fixtures,
// never real repository metadata or user inputs.
function directory(t) {
  const path = mkdtempSync(join(tmpdir(), 'dsh-release-hardening-'));
  t.after(() => rmSync(path, { recursive: true, force: true }));
  return path;
}
function entry(name, text, type = '0') {
  const data = Buffer.from(text);
  const header = Buffer.alloc(512);
  header.write(name, 0, 100);
  header.write('0000644\0', 100);
  header.write(`${data.length.toString(8).padStart(11, '0')}\0`, 124);
  header.fill(32, 148, 156);
  header.write(type, 156);
  header.write('ustar\0', 257);
  const sum = [...header].reduce((a, b) => a + b, 0);
  header.write(`${sum.toString(8).padStart(6, '0')}\0 `, 148);
  return Buffer.concat([header, data, Buffer.alloc((512 - data.length % 512) % 512)]);
}
function pax(key, value) {
  const payload = `${key}=${value}\n`;
  let size = Buffer.byteLength(payload) + 2;
  while (true) {
    const record = `${size} ${payload}`;
    const actual = Buffer.byteLength(record);
    if (actual === size) return record;
    size = actual;
  }
}
const packageEntry = () => entry('package/package.json', JSON.stringify({ name: PACKAGE_NAME, version: '0.3.0' }));
const inspect = (chunks, tail = Buffer.alloc(1024)) => inspectTarball(gzipSync(Buffer.concat([...chunks, tail])), {
  expectedName: PACKAGE_NAME, expectedVersion: '0.3.0',
});

test('force cannot write through a hardlink alias to protected metadata or an input', (t) => {
  const root = directory(t);
  mkdirSync(join(root, '.git'));
  const protectedFile = join(root, '.git', 'config');
  const input = join(root, 'input.tgz');
  writeFileSync(protectedFile, 'original-config');
  writeFileSync(input, 'original-input');
  for (const [source, name] of [[protectedFile, 'metadata-alias'], [input, 'input-alias']]) {
    const alias = join(root, name);
    linkSync(source, alias);
    assert.throws(() => resolveSafeOutputPath({
      root, target: alias, force: true, protectedPaths: [join(root, '.git')], inputPaths: [input],
    }), /硬链接/);
  }
  assert.equal(readFileSync(protectedFile, 'utf8'), 'original-config');
  assert.equal(readFileSync(input, 'utf8'), 'original-input');
});

test('numeric version comparison preserves integers beyond Number precision', () => {
  assert.equal(compareVersions('9007199254740993.0.0', '9007199254740992.0.0'), 1);
  assert.equal(compareVersions('0.9007199254740992.0', '0.9007199254740993.0'), -1);
});

test('PAX size linkpath and sparse semantics fail closed rather than being ignored', () => {
  for (const [key, value] of [['size', '10'], ['linkpath', 'elsewhere'], ['GNU.sparse.map', '0,1']]) {
    assert.throws(() => inspect([entry('PaxHeader', pax(key, value), 'x'), packageEntry()]), /不支持/);
  }
  assert.throws(() => inspect([entry('GlobalHeader', pax('path', 'package/package.json'), 'g'), packageEntry()]), /全局 PAX/);
});

test('PAX path supports UTF-8 byte lengths and rejects malformed records', () => {
  const result = inspect([
    packageEntry(), entry('PaxHeader', pax('path', 'package/说明.txt'), 'x'), entry('placeholder', 'text'),
  ]);
  assert.equal(result.entries, 2);
  assert.throws(() => inspect([entry('PaxHeader', 'invalid-record', 'x'), packageEntry()]), /结构不合法/);
});

test('external actions are pinned to official resolved commit IDs', () => {
  const workflow = readFileSync(new URL('./fixtures/publish-npm.yml.fixture', import.meta.url), 'utf8');
  const uses = [...workflow.matchAll(/uses:\s+([^\s#]+)/gu)].map((match) => match[1]);
  assert.equal(uses.length, 4);
  for (const action of uses) {
    assert.ok([
      'actions/checkout@11d5960a326750d5838078e36cf38b85af677262',
      'actions/setup-node@49933ea5288caeca8642d1e84afbd3f7d6820020',
    ].includes(action));
  }
});

test('duplicate paths and ambiguous or truncated tar endings are rejected', () => {
  assert.throws(() => inspect([packageEntry(), entry('package/a', 'one'), entry('package/a', 'two')]), /重复/);
  assert.throws(() => inspect([packageEntry()], Buffer.alloc(512)), /结束块/);
  assert.throws(() => inspect([packageEntry()], Buffer.concat([Buffer.alloc(1024), Buffer.from('trailing')])), /尾随数据/);
  assert.equal(inspect([packageEntry()]).version, '0.3.0');
});
