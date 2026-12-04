#!/usr/bin/env node
// Contract self-check. No dependencies, no Host, no network: it reads the four
// modules as text and verifies the invariants this plugin is built on.
//
// Run: node scripts/check.mjs   (or: npm run check:contract)
//
// The checks exist because three contracts stay implicit in the code and drift
// silently when only one side is edited:
//   1. the command action set, its dispatch branches and its field whitelists;
//   2. the snapshot the Host produces and the fields the panel reads;
//   3. the two dictionaries and the keys the panel asks for.
// The rest are the cheap hygiene rules the repository already follows.
import { readFileSync } from 'node:fs';
import { fileURLToPath } from 'node:url';

const root = fileURLToPath(new URL('..', import.meta.url));
const read = (name) => readFileSync(`${root}${name}`, 'utf8');
const failures = [];
const notes = [];
const fail = (check, message) => failures.push(`${check}: ${message}`);
const note = (check, message) => notes.push(`${check}: ${message}`);

const index = read('index.js');
const client = read('client.js');
const management = read('management.js');
const policy = read('policy.js');
const pkg = JSON.parse(read('package.json'));

/** Every match of `pattern`, as an array of capture arrays. */
const all = (source, pattern) => {
  const global = pattern.global ? pattern : new RegExp(pattern.source, `${pattern.flags}g`);
  return [...source.matchAll(global)].map((match) => match.slice(1));
};

/** The `{...}` block that starts at `start`, honouring strings and nesting. */
function block(source, start) {
  let depth = 0;
  let quote = null;
  for (let index = start; index < source.length; index += 1) {
    const char = source[index];
    if (quote) {
      if (char === '\\') index += 1;
      else if (char === quote) quote = null;
      continue;
    }
    if (char === "'" || char === '"' || char === '`') { quote = char; continue; }
    if (char === '{') depth += 1;
    else if (char === '}') {
      depth -= 1;
      if (depth === 0) return source.slice(start, index + 1);
    }
  }
  return '';
}

// ---- 1. the command action contract -------------------------------------
{
  const actions = all(index, /const ACTIONS = new Set\(\[([\s\S]*?)\]\);/)[0];
  const declared = new Set((actions[0] || '').match(/'[a-z.]+'/g)?.map((value) => value.slice(1, -1)) || []);
  const dispatched = new Set(all(index, /action\s*===\s*'([a-z.]+)'/g).map((match) => match[0]));
  const whitelists = all(index, /rejectUnknown\(request,\[([^\]]*)\]\)/g).map((match) => match[0]);

  for (const action of declared) if (!dispatched.has(action)) fail('actions', `declared but never dispatched: ${action}`);
  for (const action of dispatched) if (!declared.has(action)) fail('actions', `dispatched but not in ACTIONS: ${action}`);
  for (const list of whitelists) if (!list.includes("'action'")) fail('actions', `a rejectUnknown whitelist omits 'action': ${list}`);
}

// ---- 2. the snapshot contract -------------------------------------------
/** Top-level property names of one object literal, shorthand included. */
function topLevelKeys(objectText) {
  const inner = objectText.slice(1, -1);
  const keys = [];
  let depth = 0, quote = null, token = '';
  const flush = () => {
    const text = token.trim();
    token = '';
    if (!text || text.startsWith('...')) return;
    const named = text.match(/^([A-Za-z_$][\w$]*)\s*:/) || text.match(/^([A-Za-z_$][\w$]*)$/);
    if (named) keys.push(named[1]);
  };
  for (let cursor = 0; cursor < inner.length; cursor += 1) {
    const char = inner[cursor];
    if (quote) {
      token += char;
      if (char === '\\') { token += inner[cursor + 1] || ''; cursor += 1; }
      else if (char === quote) quote = null;
      continue;
    }
    if (char === "'" || char === '"' || char === '`') { quote = char; token += char; continue; }
    if (char === '(' || char === '[' || char === '{') { depth += 1; token += char; continue; }
    if (char === ')' || char === ']' || char === '}') { depth -= 1; token += char; continue; }
    if (char === ',' && depth === 0) { flush(); continue; }
    token += char;
  }
  flush();
  return keys;
}

{
  const start = index.indexOf('return {sessionId:agent.id');
  const produced = new Set(topLevelKeys(block(index, index.indexOf('{', start))));
  const consumed = new Set(all(client, /snap\??\.([a-zA-Z]+)/g).map((match) => match[0]));
  // These two are produced through a conditional spread (`...(packageMeta && …)`),
  // which the literal reader cannot see.
  const conditional = new Set(['version', 'repository']);
  for (const key of consumed) {
    if (!produced.has(key) && !conditional.has(key)) fail('snapshot', `the panel reads snap.${key}, which snapshot() does not produce`);
  }
  const unused = [...produced].filter((key) => !consumed.has(key));
  if (unused.length) note('snapshot', `produced but never read by the panel: ${unused.join(', ')}`);
}

// ---- 3. the dictionaries -------------------------------------------------
{
  const en = client.slice(client.indexOf('const en = {'), client.indexOf('const zh = {'));
  const zh = client.slice(client.indexOf('const zh = {'), client.indexOf('const CSS = '));
  const keysOf = (text) => all(text, /([a-zA-Z][a-zA-Z0-9_]*)\s*:\s*['"`]/g).map((match) => match[0]);
  const enKeys = keysOf(en);
  const zhKeys = keysOf(zh);

  for (const key of enKeys) if (!zhKeys.includes(key)) fail('i18n', `missing in zh: ${key}`);
  for (const key of zhKeys) if (!enKeys.includes(key)) fail('i18n', `missing in en: ${key}`);

  const placeholders = (text, key) => {
    const match = text.match(new RegExp(`${key}\\s*:\\s*'((?:[^'\\\\]|\\\\.)*)'`)) || text.match(new RegExp(`${key}\\s*:\\s*"([^"]*)"`));
    return match ? [...match[1].matchAll(/\{(\w+)\}/g)].map((item) => item[1]).sort().join(',') : '';
  };
  for (const key of enKeys) {
    if (placeholders(en, key) !== placeholders(zh, key)) fail('i18n', `placeholder mismatch for ${key}`);
  }
  // A key that only appears inside the two dictionaries is dead.
  const body = client.replace(en, '').replace(zh, '');
  for (const key of enKeys) {
    if (!new RegExp(`['"\`]${key}['"\`]`).test(body)) fail('i18n', `dead dictionary key: ${key}`);
  }
  // Every literal the panel asks for must exist.
  for (const match of client.matchAll(/\b(?:t|translate)\(([^()]*)\)/g)) {
    const argument = match[1].replace(/(?:[=!]==\s*'[^']*'|'[^']*'\s*[=!]==)/g, '');
    for (const literal of argument.matchAll(/'([A-Za-z][A-Za-z0-9_]*)'/g)) {
      if (!enKeys.includes(literal[1])) fail('i18n', `used but not defined: ${literal[1]}`);
    }
  }
}

// ---- 4. the failure convention ------------------------------------------
{
  for (const [name, source] of [['index.js', index], ['management.js', management], ['policy.js', policy]]) {
    for (const match of source.matchAll(/\bfail\((`[^`]*`|'[^']*')/g)) {
      if (!/[\u4e00-\u9fff]/.test(match[1])) fail('fail', `${name}: the message is not Chinese: ${match[1]}`);
    }
  }
  // The only non-`fail` throw is the internal unregistered-provider marker.
  for (const [name, source] of [['index.js', index], ['management.js', management], ['policy.js', policy]]) {
    const throws = all(source, /throw new Error\(([^)]{0,160})\)/g)
      .map((match) => match[0])
      .filter((text) => !text.includes('SUBAGENT_POLICY'));
    if (throws.length > 1 || (throws.length === 1 && !throws[0].includes('unregistered'))) {
      fail('fail', `${name}: unexpected throw new Error(${throws.join('; ')})`);
    }
  }
}

// ---- 5. injected services are used --------------------------------------
{
  const injected = all(index, /export const inject = \[([^\]]*)\]/)[0];
  for (const service of (injected[0] || '').match(/'[a-zA-Z]+'/g)?.map((value) => value.slice(1, -1)) || []) {
    if (!new RegExp(`ctx\\.${service}\\b`).test(index)) fail('inject', `injected but never used: ${service}`);
  }
}

// ---- 6. the ceilings have one home --------------------------------------
{
  // policy.js owns the shared ceilings; management.js owns the text lengths.
  // The Host modules must use the exported constants instead of repeating the
  // number.
  const declared = new Map();
  for (const match of policy.matchAll(/export const (MAX_[A-Z_]+) = (\d+);/g)) declared.set(match[1], match[2]);
  for (const match of management.matchAll(/export const (MAX_[A-Z_]+) = (\d+);/g)) {
    if (!declared.has(match[1])) declared.set(match[1], match[2]);
  }
  for (const name of ['MAX_DEPTH', 'MAX_ACTIVE', 'MAX_MODELS']) {
    if (!declared.has(name)) fail('limits', `the pure modules do not export ${name}`);
  }
  for (const [name, source] of [['index.js', index], ['management.js', management]]) {
    for (const match of source.matchAll(/Math\.min\((\d+),/g)) {
      fail('limits', `hardcoded ceiling in ${name}: Math.min(${match[1]}, …)`);
    }
  }
  // The panel runs in the browser and cannot import the Host modules, so it
  // mirrors the ceilings it needs. A mirror must agree with the source of
  // truth; the panel need not mirror every ceiling.
  const mirrored = new Map();
  for (const match of client.matchAll(/const (MAX_[A-Z_]+|PLUGIN_MAX_ACTIVE) = (\d+);/g)) mirrored.set(match[1], match[2]);
  const sourceOf = (name) => declared.get(name === 'PLUGIN_MAX_ACTIVE' ? 'MAX_ACTIVE' : name);
  for (const [name, actual] of mirrored) {
    const expected = sourceOf(name);
    if (expected === undefined) fail('limits', `client.js declares ${name}, which policy.js does not export`);
    else if (actual !== expected) fail('limits', `client.js mirrors ${name} as ${actual}, but policy.js says ${expected}`);
  }
  // The panel may not repeat a limit inline.
  for (const match of client.matchAll(/size >= (\d+)/g)) fail('limits', `hardcoded limit in client.js: size >= ${match[1]}`);
  // Every exported helper of the pure modules is imported or used somewhere.
  const tests = ['client.test.js', 'host.test.js', 'management.test.js', 'panel.test.js', 'policy.test.js']
    .map((name) => read(`test/${name}`)).join('');
  for (const match of management.matchAll(/^export function ([A-Za-z0-9_]+)/gm)) {
    const name = match[1];
    if (!new RegExp(`\\b${name}\\b`).test(index.replace(/^export function [\s\S]*$/m, '')) && !new RegExp(`\\b${name}\\b`).test(tests)
      && !new RegExp(`\\b${name}\\b`).test(management.replace(new RegExp(`export function ${name}`), ''))) {
      fail('naming', `management.js exports ${name}, which nothing uses`);
    }
  }
}

// ---- 7. version and document consistency -------------------------------
{
  const version = pkg.version;
  const readme = read('README.md');
  const readmeEn = read('README_en.md');
  const changelog = read('CHANGELOG.md');
  // The development line does not state a version in its README: the released
  // version is the npm `latest` and the Git tag, not this field. When a
  // document does name a version, it must name this one.
  const stated = [];
  for (const [name, text] of [['README.md', readme], ['README_en.md', readmeEn]]) {
    const match = text.match(/(?:版本|Version) `([0-9][^`]*)`/);
    if (match) stated.push([name, match[1]]);
  }
  for (const [name, found] of stated) {
    if (found !== version) fail('version', `${name} states ${found}, but package.json says ${version}`);
  }
  if (readme.includes('@lienze/dsh-subagent-model-policy@')) {
    const pinned = readme.match(/@lienze\/dsh-subagent-model-policy@([0-9][^\s`]*)/);
    if (pinned && pinned[1] !== version) fail('version', `README.md install line pins ${pinned[1]}, but package.json says ${version}`);
  }
  if (!changelog.includes(`## [${version}]`)) fail('version', `CHANGELOG.md has no ${version} section`);
}

// ---- 8. hygiene --------------------------------------------------------
{
  for (const [name, source] of [['index.js', index], ['client.js', client], ['management.js', management], ['policy.js', policy]]) {
    if (source.charCodeAt(0) === 0xfeff) fail('hygiene', `${name} starts with a byte-order mark`);
    if (/\r/.test(source)) fail('hygiene', `${name} uses CRLF line endings`);
    if (/[ \t]+$/m.test(source)) fail('hygiene', `${name} has trailing whitespace`);
    if (/\bconsole\.(log|warn|error)\b/.test(source)) fail('hygiene', `${name} writes to the console`);
    if (/\bTODO\b/.test(source)) fail('hygiene', `${name} contains a TODO`);
    if (/\t/.test(source)) fail('hygiene', `${name} contains a tab character`);
  }
  for (const [name, source] of [['README.md', read('README.md')], ['README_en.md', read('README_en.md')]]) {
    if (/\r/.test(source)) fail('hygiene', `${name} uses CRLF line endings`);
  }
}

// ---- report -----------------------------------------------------------
for (const message of notes) console.log(`note  ${message}`);
for (const message of failures) console.log(`FAIL  ${message}`);
if (failures.length) {
  console.log(`FAILED: ${failures.length} failure(s), ${notes.length} note(s)`);
  process.exitCode = 1;
} else {
  console.log(`OK: 0 failures, ${notes.length} note(s)`);
}
