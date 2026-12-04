import test from 'node:test';
import assert from 'node:assert/strict';
import { createHash } from 'node:crypto';
import {
  chmodSync,
  existsSync,
  mkdirSync,
  mkdtempSync,
  readFileSync,
  rmSync,
  writeFileSync,
} from 'node:fs';
import { tmpdir } from 'node:os';
import { dirname, join } from 'node:path';
import { spawnSync } from 'node:child_process';
import { fileURLToPath } from 'node:url';
import { PUBLIC_FILES, buildPublicCopy } from '../scripts/export-public.mjs';

const root = fileURLToPath(new URL('../', import.meta.url));
// A non-deployable fixture is the public copy of the release specification.
const workflowPath = join(root, 'test', 'fixtures', 'publish-npm.yml.fixture');
const text = readFileSync(workflowPath, 'utf8');
const lines = text.split('\n');

const PURE_TAG = 'v0.4.0';
const VERSION = '0.4.0';
const COMMIT = 'a'.repeat(40);
const OTHER_COMMIT = 'b'.repeat(40);
const TAG_OBJECT = 'c'.repeat(40);
const TGZ_NAME = 'lienze-dsh-subagent-model-policy-0.4.0.tgz';
const TGZ_BYTES = 'stub-tarball-bytes\n';
const TGZ_INTEGRITY = `sha512-${createHash('sha512').update(TGZ_BYTES).digest('base64')}`;
const REPO = 'ChenMuDX/dsh-subagent-model-policy';
const PKG = '@lienze/dsh-subagent-model-policy';
const REGISTRY = 'https://registry.npmjs.org';

// ---------------------------------------------------------------------------
// 最小 workflow 结构解析：只覆盖本仓库模板用到的 YAML 子集（job / step / env /
// with / run 块 / 折叠 if）。解析失败会直接表现为断言失败，而不是静默通过。
// ---------------------------------------------------------------------------
function indentOf(line) {
  return line.length - line.trimStart().length;
}

function unquote(value) {
  const text = value.trim();
  if (text.length >= 2) {
    const first = text[0];
    const last = text[text.length - 1];
    if ((first === "'" && last === "'") || (first === '"' && last === '"')) {
      return text.slice(1, -1);
    }
  }
  return text;
}

function parseWorkflow(source) {
  const all = source.split('\n');
  const env = {};
  const jobs = {};
  let section = null;
  let job = null;
  let step = null;
  let pendingJobKey = null;
  let pendingStepKey = null;
  let foldIf = false;
  let inRun = false;
  let runIndent = -1;
  let runLines = [];

  const flushRun = () => {
    if (inRun && step) {
      step.run = `${runLines.join('\n')}\n`;
    }
    inRun = false;
    runIndent = -1;
    runLines = [];
  };

  for (const line of all) {
    if (inRun && line.trim() === '') {
      runLines.push('');
      continue;
    }
    const indent = indentOf(line);
    if (inRun) {
      if (runIndent < 0) {
        runIndent = indent;
      }
      if (indent >= runIndent) {
        runLines.push(line.slice(runIndent));
        continue;
      }
      flushRun();
    }
    const trimmed = line.trim();
    if (trimmed === '' || trimmed.startsWith('#')) {
      continue;
    }
    if (indent === 0) {
      flushRun();
      section = null;
      job = null;
      step = null;
      pendingJobKey = null;
      pendingStepKey = null;
      foldIf = false;
      const match = /^([A-Za-z0-9_-]+):/u.exec(trimmed);
      if (match && (match[1] === 'env' || match[1] === 'jobs')) {
        section = match[1];
      }
      continue;
    }
    if (section === 'env' && indent === 2) {
      const match = /^([A-Za-z0-9_]+):\s*(.*)$/u.exec(trimmed);
      if (match) {
        env[match[1]] = unquote(match[2]);
      }
      continue;
    }
    if (section !== 'jobs') {
      continue;
    }
    if (indent === 2 && /^[A-Za-z0-9_-]+:$/u.test(trimmed)) {
      job = { name: trimmed.slice(0, -1), steps: [] };
      jobs[job.name] = job;
      step = null;
      pendingJobKey = null;
      pendingStepKey = null;
      foldIf = false;
      continue;
    }
    if (!job) {
      continue;
    }
    if (indent === 4) {
      const match = /^([A-Za-z0-9_-]+):\s*(.*)$/u.exec(trimmed);
      if (!match) {
        continue;
      }
      if (match[2] === '>-' || match[2] === '>') {
        job[match[1]] = '';
        pendingJobKey = match[1];
        foldIf = true;
      } else if (match[2] === '') {
        job[match[1]] = job[match[1]] ?? {};
        pendingJobKey = match[1];
        foldIf = false;
      } else {
        job[match[1]] = unquote(match[2]);
        pendingJobKey = null;
        foldIf = false;
      }
      continue;
    }
    if (indent === 6 && trimmed.startsWith('- ')) {
      step = { name: trimmed.slice(2).replace(/^name:\s*/u, '') };
      job.steps.push(step);
      pendingStepKey = null;
      continue;
    }
    if (indent === 6 && !trimmed.startsWith('- ')) {
      if (foldIf && pendingJobKey) {
        job[pendingJobKey] = `${job[pendingJobKey]} ${trimmed}`.trim();
        continue;
      }
      if (pendingJobKey && typeof job[pendingJobKey] === 'object' && job[pendingJobKey] !== null) {
        const match = /^([A-Za-z0-9_-]+):\s*(.*)$/u.exec(trimmed);
        if (match) {
          job[pendingJobKey][match[1]] = unquote(match[2]);
        }
      }
      continue;
    }
    if (!step) {
      continue;
    }
    if (indent === 8) {
      const match = /^([A-Za-z0-9_-]+):\s*(.*)$/u.exec(trimmed);
      if (!match) {
        continue;
      }
      if (match[1] === 'run' && match[2] === '|') {
        inRun = true;
        runIndent = -1;
        runLines = [];
        step.run = '';
        pendingStepKey = null;
        continue;
      }
      if (match[2] === '') {
        step[match[1]] = {};
        pendingStepKey = match[1];
      } else {
        step[match[1]] = unquote(match[2]);
        pendingStepKey = null;
      }
      continue;
    }
    if (indent === 10 && pendingStepKey) {
      const match = /^([A-Za-z0-9_-]+):\s*(.*)$/u.exec(trimmed);
      if (match) {
        step[pendingStepKey][match[1]] = unquote(match[2]);
      }
    }
  }
  flushRun();
  return { env, jobs };
}

const parsed = parseWorkflow(text);
const preflight = parsed.jobs.preflight;
const publish = parsed.jobs.publish;

function findStep(job, fragment) {
  const step = job.steps.find((entry) => entry.name.includes(fragment));
  assert.ok(step, `step not found in ${job.name}: ${fragment}`);
  return step;
}

function publicFilesText() {
  return parsed.env.PUBLIC_FILES.trim().split(/\s+/u).join(' ');
}

// ---------------------------------------------------------------------------
// 静态结构断言
// ---------------------------------------------------------------------------
test('workflow parses into exactly the two expected jobs with a default-off gate', () => {
  assert.deepEqual(Object.keys(parsed.jobs).sort(), ['preflight', 'publish']);
  assert.equal(preflight.steps.length, 7);
  assert.equal(publish.steps.length, 7);
  assert.equal(preflight.if, "github.repository == 'ChenMuDX/dsh-subagent-model-policy' && vars.NPM_PUBLISH_ENABLED == 'true'");
  assert.equal(publish.if, "needs.preflight.outputs.publish == 'true'");
  assert.equal(publish.needs, 'preflight');
  assert.equal(publish.environment, parsed.env.ENVIRONMENT_NAME);
  assert.equal(publish.environment, 'npm-publish');
  assert.equal(preflight.outputs.publish, '${{ steps.registry.outputs.publish }}');
});

test('default-off means every job is skipped, so no gate step can run', () => {
  // preflight 的开关必须在 job 级；任何 step 级 if 都会在默认关闭时仍可能执行。
  assert.ok(preflight.if.includes('vars.NPM_PUBLISH_ENABLED'), 'enable flag must be a job-level condition');
  for (const step of preflight.steps) {
    assert.equal(step.if, undefined, `preflight step must not have its own if: ${step.name}`);
  }
  // publish 只由 preflight 的输出驱动；默认关闭时该输出为空，job 整体跳过。
  assert.equal(publish.if, "needs.preflight.outputs.publish == 'true'");
  const gatedUpload = publish.steps.filter((step) => step.if);
  assert.deepEqual(
    gatedUpload.map((step) => step.name),
    ['Verify digest again and publish that exact tarball', 'Verify registry integrity and latest after publish'],
  );
});

// 只实现这两个 job 级条件用到的 GHA 表达式子集：context 取值、==、!=、&&、||、
// 单引号字面量。用它直接求值，而不是比对字符串。
function evalCondition(expression, context) {
  const resolve = (raw) => {
    const token = raw.trim();
    if (token.length >= 2 && token.startsWith("'") && token.endsWith("'")) {
      return token.slice(1, -1);
    }
    if (!/^[A-Za-z_][A-Za-z0-9_.-]*$/u.test(token)) {
      throw new Error(`unsupported token in condition: ${token}`);
    }
    const value = token.split('.').reduce((acc, key) => (acc === undefined || acc === null ? undefined : acc[key]), context);
    return value === undefined || value === null ? '' : String(value);
  };
  const evaluateClause = (clause) => {
    const match = /^(.+?)\s*(==|!=)\s*(.+)$/u.exec(clause);
    if (!match) {
      throw new Error(`unsupported clause in condition: ${clause}`);
    }
    const left = resolve(match[1]);
    const right = resolve(match[3]);
    // GitHub Actions compares strings without regard to case.
    return match[2] === '==' ? left.toLowerCase() === right.toLowerCase() : left.toLowerCase() !== right.toLowerCase();
  };
  return expression
    .trim()
    .split('&&')
    .every((group) => group.split('||').some((clause) => evaluateClause(clause)));
}

test('job-level conditions evaluate: unset skips and Actions true comparison ignores case', () => {
  const disabled = {
    github: { repository: REPO },
    vars: {},
    needs: { preflight: { outputs: {} } },
  };
  assert.equal(evalCondition(preflight.if, disabled), false, 'preflight must stay disabled');
  assert.equal(evalCondition(publish.if, disabled), false, 'publish must not run without preflight output');
  const enabled = {
    github: { repository: REPO },
    vars: { NPM_PUBLISH_ENABLED: 'true' },
    needs: { preflight: { outputs: { publish: 'true' } } },
  };
  assert.equal(evalCondition(preflight.if, enabled), true);
  assert.equal(evalCondition(publish.if, enabled), true);
  for (const [label, context] of [
    ['other repository', { ...enabled, github: { repository: 'other/repo' } }],
    ['flag yes', { ...enabled, vars: { NPM_PUBLISH_ENABLED: 'yes' } }],
    ['flag missing', { ...enabled, vars: {} }],
  ]) {
    assert.equal(evalCondition(preflight.if, context), false, label);
  }
  for (const value of ['TRUE', 'True', 'true']) {
    assert.equal(evalCondition(preflight.if, { ...enabled, vars: { NPM_PUBLISH_ENABLED: value } }), true);
  }
  assert.equal(preflight.permissions['actions'], 'read', 'environment inspection needs Actions read');
  const skipped = { ...enabled, needs: { preflight: { outputs: { publish: 'false' } } } };
  assert.equal(evalCondition(publish.if, skipped), false, 'duplicate/skip result must not publish');
});

test('both jobs checkout the parsed commit, never the movable tag name or a branch', () => {
  const preflightCheckout = findStep(preflight, 'Checkout the exact tag commit');
  const publishCheckout = findStep(publish, 'Checkout the exact tag commit');
  assert.equal(preflightCheckout.with.ref, '${{ steps.gate.outputs.commit }}');
  assert.equal(publishCheckout.with.ref, '${{ needs.preflight.outputs.commit }}');
  assert.equal(preflightCheckout.with['persist-credentials'], 'false');
  assert.equal(publishCheckout.with['persist-credentials'], 'false');
  assert.ok(!text.includes('ref: ${{ steps.gate.outputs.tag }}'));
  assert.ok(!text.includes('ref: ${{ needs.preflight.outputs.tag }}'));
  for (const step of [...preflight.steps, ...publish.steps]) {
    assert.ok(!step.run || !step.run.includes('${{'), 'run blocks must not interpolate');
  }
  assert.ok(!preflightCheckout.with.ref.includes('github.ref'));
  assert.ok(!publishCheckout.with.ref.includes('github.ref'));
  assert.ok(!lines.some((line) => /ref:\s*(?:main|master)\s*$/u.test(line)), 'no branch checkout');
});

test('public tree is strictly the fixed 24 files and offers no 24+1 exception', () => {
  const listed = publicFilesText().split(' ').sort();
  assert.deepEqual(listed, [...PUBLIC_FILES].sort());
  assert.equal(listed.length, 24);
  assert.ok(!text.includes('ALLOWED_EXTRA'), 'the 24+1 workflow exception must not exist');
  assert.ok(!/\bALLOW_EXTRA\b/u.test(text));
  const treeStep = findStep(preflight, 'Verify fixed 24-file public tree');
  assert.ok(treeStep.run.includes('PUBLIC_FILES'));
  assert.ok(!publicFilesText().includes('.github'), 'the workflow itself is not part of the 24-file tree');
  assert.ok(text.includes('24+1'), 'deployment decision must be documented in the template header');
});

test('four entry points are syntax checked only; no lifecycle or repository script runs', () => {
  const treeStep = findStep(preflight, 'Verify fixed 24-file public tree');
  assert.ok(treeStep.run.includes('node --check "$entry"'));
  assert.deepEqual(treeStep.env, { TAG: '${{ steps.gate.outputs.tag }}', VERSION: '${{ steps.gate.outputs.version }}', COMMIT: '${{ steps.gate.outputs.commit }}' });
  assert.equal(parsed.env.ENTRY_FILES, 'index.js policy.js management.js client.js');
  // node --check 只有在 package.json 声明 type: module 时才按 ESM 严格解析；发布树确实如此。
  const pkg = JSON.parse(readFileSync(join(root, 'package.json'), 'utf8'));
  assert.equal(pkg.type, 'module');
  assert.ok(!text.includes('npm test'));
  assert.ok(!text.includes('npm run '));
  assert.ok(!text.includes('npm ci'));
  assert.ok(!text.includes('npm install'));
  assert.ok(!text.includes('npx '));
  assert.ok(!text.includes('node scripts/'));
});

test('npm pack and npm publish always use --ignore-scripts and a fixed npmjs registry', () => {
  assert.equal(parsed.env.REGISTRY, REGISTRY);
  assert.equal(parsed.env.NPM_CONFIG_REGISTRY, REGISTRY);
  const packSteps = [];
  for (const job of [preflight, publish]) {
    for (const step of job.steps) {
      if (step.run && /\bnpm pack\b/u.test(step.run)) {
        packSteps.push(step);
        assert.ok(/npm pack --ignore-scripts\b/u.test(step.run), `${step.name} must pack with --ignore-scripts`);
        assert.ok(step.run.includes('--registry "$REGISTRY"'), `${step.name} must pin the registry`);
      }
    }
  }
  assert.equal(packSteps.length, 2, 'preflight and publish each pack exactly once');
  const upload = findStep(publish, 'Verify digest again and publish');
  assert.ok(upload.run.includes('npm publish "$TARBALL" --ignore-scripts'));
  assert.ok(upload.run.includes('--access public'));
  assert.ok(upload.run.includes('--tag latest'));
  assert.ok(upload.run.includes('--registry "$REGISTRY"'));
  assert.ok(!text.includes('npm publish --access public --tag latest'), 'must never publish by repacking the directory');
  assert.ok(!text.includes('npm unpublish'));
});

test('publish re-checks registry and tarball digest immediately before upload', () => {
  const packStep = findStep(publish, 'Pack the exact tarball');
  const recheckStep = findStep(publish, 'Re-check registry and latest');
  const upload = findStep(publish, 'Verify digest again and publish');
  const post = findStep(publish, 'Verify registry integrity and latest after publish');
  const order = [
    publish.steps.indexOf(packStep),
    publish.steps.indexOf(recheckStep),
    publish.steps.indexOf(upload),
    publish.steps.indexOf(post),
  ];
  assert.deepEqual(order, [...order].sort((a, b) => a - b));
  assert.deepEqual(recheckStep.env, { VERSION: '${{ needs.preflight.outputs.version }}' });
  assert.ok(recheckStep.run.includes('dist-tags.latest'));
  assert.equal(upload.env.TARBALL, '${{ steps.pack.outputs.tarball }}');
  assert.equal(upload.env.INTEGRITY, '${{ steps.pack.outputs.integrity }}');
  assert.equal(upload.env.EXPECTED_INTEGRITY, '${{ needs.preflight.outputs.integrity }}');
  assert.ok(upload.run.includes('ACTUAL_INTEGRITY'));
  assert.equal(post.env.EXPECTED_INTEGRITY, '${{ needs.preflight.outputs.integrity }}');
  assert.ok(findStep(publish, 'Pack the exact tarball').run.includes('EXPECTED_INTEGRITY'));
});

test('environment approval is verified through the API and fails closed', () => {
  const envStep = findStep(preflight, 'Require a verifiable protected npm-publish environment');
  assert.equal(envStep.env.GH_TOKEN, '${{ github.token }}');
  assert.ok(envStep.run.includes('gh api "repos/$REPO/environments/$ENVIRONMENT_NAME"'));
  assert.ok(envStep.run.includes('required_reviewers'));
  assert.ok(envStep.run.includes('发布硬禁用'));
});

test('run blocks never interpolate expressions and the template embeds no credentials', () => {
  for (const job of [preflight, publish]) {
    for (const step of job.steps) {
      if (step.run) {
        assert.ok(!step.run.includes('${{'), `run block interpolates an expression: ${step.name}`);
      }
    }
  }
  assert.ok(!text.includes('secrets.'));
  assert.ok(!text.includes('NODE_AUTH_TOKEN:'));
  assert.ok(!/(?:ghp|gho|github_pat|npm)_[A-Za-z0-9_]{10,}/u.test(text));
  assert.ok(!text.includes('npm login'));
  assert.ok(!text.includes('--otp'));
  assert.ok(text.includes('id-token: write'));
  assert.ok(publish.permissions['id-token'] === 'write');
  assert.ok(!('id-token' in preflight.permissions));
  assert.ok(text.includes('NPM_CONFIG_PROVENANCE'));
});

test('workflow itself stays out of the 24-file export and is plain YAML', () => {
  assert.ok(!PUBLIC_FILES.some((path) => path.startsWith('.github')));
  const copy = buildPublicCopy({ root });
  assert.equal(copy.files.size, 24);
  assert.ok(!copy.files.has('.github/workflows/publish-npm.yml'));
  const pkg = JSON.parse(readFileSync(join(root, 'package.json'), 'utf8'));
  for (const entry of pkg.files) {
    assert.ok(!/^(?:\.github|test\/|docs\/|scripts\/)/u.test(entry), entry);
  }
  assert.ok(!text.includes('\t'), 'tabs are invalid YAML indentation');
  for (const [index, line] of lines.entries()) {
    assert.ok(!/\s+$/u.test(line), `trailing whitespace at line ${index + 1}`);
  }
  assert.ok(text.endsWith('\n'));
});

// ---------------------------------------------------------------------------
// 动态执行：抽出 run 块，用 stub npm/gh/git 在隔离临时目录中执行。
// 只调用 stub 的 npm/gh/git；driver 会先校验 PATH 上的 npm/gh/git 都来自 stub，
// 否则以 RC=99 中止，绝不回落到真实 npm/gh/git。
// ---------------------------------------------------------------------------
function findBash() {
  const candidates = [
    process.env.GIT_BASH,
    'C:\\Program Files\\Git\\bin\\bash.exe',
    'C:\\Program Files\\Git\\usr\\bin\\bash.exe',
    '/usr/bin/bash',
    '/bin/bash',
  ].filter(Boolean);
  for (const candidate of candidates) {
    if (candidate.includes('\\') || candidate.startsWith('/')) {
      if (existsSync(candidate)) {
        return candidate;
      }
      continue;
    }
    const probe = spawnSync(candidate, ['-c', 'echo ok'], { encoding: 'utf8' });
    if (probe.status === 0) {
      return candidate;
    }
  }
  return null;
}

const bash = findBash();
const skipDynamic = bash ? false : 'Git Bash 不可用，动态门禁测试跳过（未执行，不能当作通过）';

const STUBS = {
  gh: `#!/bin/sh
set -u
api="\${1:-}"
path="\${2:-}"
[ "$api" = "api" ] || exit 2
case "$path" in
  */releases/tags/*) rc="\${GH_RELEASE_RC:-0}"; file=release.json ;;
  */git/ref/tags/*) rc="\${GH_REF_RC:-0}"; file=ref.json ;;
  */git/tags/*) rc="\${GH_TAG_RC:-0}"; file=tag.json ;;
  */environments/*) rc="\${GH_ENV_RC:-0}"; file=environment.json ;;
  *) exit 2 ;;
esac
if [ "$rc" != "0" ]; then exit "$rc"; fi
cat "$FIXTURE_DIR/$file"
`,
  git: `#!/bin/sh
set -u
case "\${1:-}" in
  rev-parse) printf '%s\\n' "\${STUB_HEAD_SHA:-}" ;;
  ls-files) cat "$FIXTURE_DIR/files.txt" ;;
  *) exit 2 ;;
esac
`,
  npm: `#!/bin/sh
set -u
printf '%s\\n' "npm $*" >> "$CALLS_LOG"
cmd="\${1:-}"
case "$cmd" in
  --version) printf '%s\\n' "\${STUB_NPM_VERSION:-11.19.1}" ;;
  pack)
    [ "\${STUB_PACK_MODE:-ok}" != "fail" ] || exit 1
    if [ "\${STUB_PACK_MODE:-ok}" != "missing" ]; then
      printf 'stub-tarball-bytes\\n' > "\${STUB_TGZ_NAME:-pkg.tgz}"
    fi
    if [ "\${STUB_PACK_MODE:-ok}" = "badjson" ]; then printf 'bad-json\\n'; exit 0; fi
    printf '[{"filename":"%s","files":[{"path":"package.json"},{"path":"index.js"}]}]\\n' "\${STUB_TGZ_NAME:-pkg.tgz}"
    ;;
  view)
    field="\${3:-}"
    if [ "$field" = "version" ]; then
      case "\${STUB_VIEW_MODE:-missing}" in
        exists) printf '"%s"\\n' "\${STUB_VIEW_VERSION:-0.4.0}" ;;
        empty) : ;;
        badjson) printf 'not-json\\n' ;;
        e500) printf 'npm error code E500\\n' >&2; exit 1 ;;
        fake404) printf 'npm error code E500\\n' >&2; printf 'proxy notice: upstream E404\\n' >&2; exit 1 ;;
        data404) printf '{"versions":{}}\\n'; printf 'npm error code E404\\n' >&2; exit 1 ;;
        *) printf 'npm error code E404\\n' >&2; exit 1 ;;
      esac
    elif [ "$field" = "dist-tags.latest" ]; then
      case "\${STUB_LATEST_MODE:-value}" in
        value) printf '"%s"\\n' "\${STUB_LATEST:-0.3.0}" ;;
        missing) printf 'npm error code E404\\n' >&2; exit 1 ;;
        empty) : ;;
        badjson) printf 'oops\\n' ;;
        e500) printf 'npm error code E500\\n' >&2; exit 1 ;;
      esac
    elif [ "$field" = "dist.integrity" ]; then
      case "\${STUB_POST_MODE:-ok}" in
        ok) printf '"%s"\\n' "\${STUB_POST_INTEGRITY:-}" ;;
        mismatch) printf '"sha512-not-the-verified-one"\\n' ;;
        empty) : ;;
        e500) printf 'npm error code E500\\n' >&2; exit 1 ;;
      esac
    fi
    ;;
  publish) : ;;
esac
`,
  sleep: `#!/bin/sh
exit 0
`,
};

const BASE_ENV = {
  REPO,
  PKG,
  REGISTRY,
  NPM_CONFIG_REGISTRY: REGISTRY,
  ENVIRONMENT_NAME: 'npm-publish',
  PUBLIC_FILES: PUBLIC_FILES.join(' '),
  ENTRY_FILES: 'index.js policy.js management.js client.js',
  GH_TOKEN: 'stub-token',
  STUB_TGZ_NAME: TGZ_NAME,
  STUB_NPM_VERSION: '11.19.1',
  STUB_VIEW_MODE: 'missing',
  STUB_LATEST_MODE: 'value',
  STUB_LATEST: '0.3.0',
  STUB_POST_MODE: 'ok',
  STUB_POST_INTEGRITY: TGZ_INTEGRITY,
};

function shellExport(name, value) {
  assert.ok(!String(value).includes("'"), `test env value must not contain a quote: ${name}`);
  return `export ${name}='${value}'`;
}

function makeDriver(extraEnv) {
  const env = { ...BASE_ENV, ...extraEnv };
  const exports = Object.entries(env).map(([name, value]) => shellExport(name, value));
  return `#!/bin/bash
set -u
CASE_DIR="$PWD"
cd "$CASE_DIR/ws"
export PATH="$CASE_DIR/stub:$PATH"
export RUNNER_TEMP="$CASE_DIR/tmp"
mkdir -p "$RUNNER_TEMP"
: > "$CASE_DIR/github_output.txt"
: > "$CASE_DIR/calls.log"
export GITHUB_OUTPUT="$CASE_DIR/github_output.txt"
export FIXTURE_DIR="$CASE_DIR/fixtures"
export CALLS_LOG="$CASE_DIR/calls.log"
${exports.join('\n')}
for tool in npm gh git; do
  resolved="$(command -v "$tool" || true)"
  case "$resolved" in
    "$CASE_DIR"/stub/*) ;;
    *)
      printf 'STUB_MISSING=%s\\n' "$tool" > "$CASE_DIR/result.txt"
      exit 0
      ;;
  esac
done
bash "$CASE_DIR/step.sh"
rc=$?
printf 'RC=%s\\n' "$rc" > "$CASE_DIR/result.txt"
exit 0
`;
}

function defaultPackageJson() {
  return JSON.stringify({
    name: PKG,
    version: VERSION,
    private: false,
    type: 'module',
    dsh: { bundle: { patch: './cordis.patch.yml' } },
  }, null, 2);
}

function defaultWorkspace() {
  return {
    'package.json': defaultPackageJson(),
    'index.js': 'export const a = 1;\n',
    'policy.js': 'export const b = 2;\n',
    'management.js': 'export const c = 3;\n',
    'client.js': 'export const d = 4;\n',
  };
}

function createCase(t) {
  const dir = mkdtempSync(join(tmpdir(), 'dsh-wf-'));
  t.after(() => rmSync(dir, { recursive: true, force: true }));
  for (const sub of ['stub', 'tmp', 'ws', 'fixtures']) {
    mkdirSync(join(dir, sub), { recursive: true });
  }
  for (const [name, body] of Object.entries(STUBS)) {
    writeFileSync(join(dir, 'stub', name), body);
    chmodSync(join(dir, 'stub', name), 0o755);
  }
  const writeFiles = (base, files) => {
    for (const [rel, content] of Object.entries(files)) {
      const target = join(base, rel);
      mkdirSync(dirname(target), { recursive: true });
      writeFileSync(target, content);
    }
  };
  writeFiles(join(dir, 'ws'), defaultWorkspace());
  return {
    dir,
    ws: join(dir, 'ws'),
    writeWorkspace(files) {
      writeFiles(join(dir, 'ws'), files);
    },
    writeFixtures(files) {
      writeFiles(join(dir, 'fixtures'), files);
    },
    run(stepName, extraEnv = {}, job = preflight) {
      const step = findStep(job, stepName);
      writeFileSync(join(dir, 'step.sh'), step.run);
      writeFileSync(join(dir, 'driver.sh'), makeDriver(extraEnv));
      const result = spawnSync(bash, ['driver.sh'], { cwd: dir, encoding: 'utf8', timeout: 120000 });
      const resultText = readFileSync(join(dir, 'result.txt'), 'utf8');
      if (resultText.startsWith('STUB_MISSING=')) {
        throw new Error(`stub not on PATH: ${resultText.trim()}`);
      }
      const rcMatch = /^RC=(\d+)$/mu.exec(resultText);
      assert.ok(rcMatch, `driver did not report rc: ${resultText} ${result.stderr}`);
      const outputText = readFileSync(join(dir, 'github_output.txt'), 'utf8');
      const outputs = {};
      for (const entry of outputText.split('\n')) {
        const match = /^([A-Za-z0-9_]+)=(.*)$/u.exec(entry.replace(/\r$/u, ''));
        if (match) {
          outputs[match[1]] = match[2];
        }
      }
      const calls = readFileSync(join(dir, 'calls.log'), 'utf8')
        .split('\n')
        .map((line) => line.replace(/\r$/u, ''))
        .filter(Boolean);
      return {
        rc: Number(rcMatch[1]),
        outputs,
        calls,
        stdout: result.stdout ?? '',
        stderr: result.stderr ?? '',
      };
    },
  };
}

function assertFails(result, label) {
  assert.notEqual(result.rc, 0, `${label} must fail closed, got rc=0; stdout=${result.stdout}`);
}

function assertSucceeds(result, label) {
  assert.equal(result.rc, 0, `${label} must succeed; stdout=${result.stdout}\nstderr=${result.stderr}`);
}

function releaseFixture(overrides = {}) {
  const base = {
    tag_name: PURE_TAG,
    draft: false,
    prerelease: false,
    published_at: '2026-11-09T06:34:00Z',
    id: 42,
    ...overrides,
  };
  for (const key of Object.keys(base)) {
    if (base[key] === undefined) {
      delete base[key];
    }
  }
  return JSON.stringify(base);
}

function refFixture(type = 'commit', sha = COMMIT) {
  return JSON.stringify({ object: { type, sha } });
}

function environmentFixture(overrides = {}) {
  const base = {
    name: 'npm-publish',
    protection_rules: [
      { id: 1, type: 'required_reviewers', reviewers: [{ type: 'User', id: 1 }] },
    ],
    ...overrides,
  };
  return JSON.stringify(base);
}

function filesFixture(entries = PUBLIC_FILES) {
  return `${entries.join('\n')}\n`;
}

function baseGateEnv(overrides = {}) {
  return {
    EVENT_NAME: 'release',
    EVENT_ACTION: 'published',
    RELEASE_TAG: PURE_TAG,
    DISPATCH_TAG: '',
    GIT_REF: `refs/tags/${PURE_TAG}`,
    ...overrides,
  };
}

function gateFixtures(overrides = {}) {
  return {
    'release.json': releaseFixture(),
    'ref.json': refFixture('commit', COMMIT),
    ...overrides,
  };
}

// ---------------------------------------------------------------------------
// 动态：tag / Release / commit 解析
// ---------------------------------------------------------------------------
test('gate accepts a lightweight released tag and resolves the exact commit', { skip: skipDynamic }, (t) => {
  // The driver must not mask a missing production token mapping on this step.
  assert.equal(findStep(preflight, 'Resolve strict numeric tag').env.GH_TOKEN, '${{ github.token }}');
  const harness = createCase(t);
  harness.writeFixtures(gateFixtures());
  const result = harness.run('Resolve strict numeric tag', baseGateEnv());
  assertSucceeds(result, 'valid release');
  assert.equal(result.outputs.tag, PURE_TAG);
  assert.equal(result.outputs.version, VERSION);
  assert.equal(result.outputs.commit, COMMIT);
});

test('gate resolves annotated tags to the underlying commit', { skip: skipDynamic }, (t) => {
  const harness = createCase(t);
  harness.writeFixtures({
    'release.json': releaseFixture(),
    'ref.json': refFixture('tag', TAG_OBJECT),
    'tag.json': JSON.stringify({ object: { type: 'commit', sha: COMMIT } }),
  });
  const result = harness.run('Resolve strict numeric tag', baseGateEnv());
  assertSucceeds(result, 'annotated tag');
  assert.equal(result.outputs.commit, COMMIT);
});

test('gate rejects draft, prerelease, missing state, wrong tag and non numeric tags', { skip: skipDynamic }, (t) => {
  const cases = [
    ['draft', { 'release.json': releaseFixture({ draft: true }) }, {}],
    ['prerelease', { 'release.json': releaseFixture({ prerelease: true }) }, {}],
    ['missing draft', { 'release.json': releaseFixture({ draft: undefined }) }, {}],
    ['missing prerelease', { 'release.json': releaseFixture({ prerelease: undefined }) }, {}],
    ['string draft', { 'release.json': releaseFixture({ draft: 'false' }) }, {}],
    ['missing published_at', { 'release.json': releaseFixture({ published_at: undefined }) }, {}],
    ['wrong tag name', { 'release.json': releaseFixture({ tag_name: 'v0.5.0' }) }, {}],
    ['invalid json', { 'release.json': '{not json' }, {}],
    ['release api error', { 'release.json': '' }, { GH_RELEASE_RC: '404' }],
  ];
  for (const [label, fixtures, env] of cases) {
    const harness = createCase(t);
    harness.writeFixtures(gateFixtures(fixtures));
    assertFails(harness.run('Resolve strict numeric tag', { ...baseGateEnv(), ...env }), label);
  }
  for (const tag of ['v0.4.0-rc.1', 'v0.4', '0.4.0', 'main', 'v01.2.3', `refs/tags/${PURE_TAG}`]) {
    const harness = createCase(t);
    harness.writeFixtures(gateFixtures());
    assertFails(harness.run('Resolve strict numeric tag', baseGateEnv({ RELEASE_TAG: tag })), `tag ${tag}`);
  }
});

test('gate rejects a non-published action and dispatch outside public main', { skip: skipDynamic }, (t) => {
  const harness = createCase(t);
  harness.writeFixtures(gateFixtures());
  assertFails(harness.run('Resolve strict numeric tag', baseGateEnv({ EVENT_ACTION: 'created' })), 'action created');

  const dispatch = createCase(t);
  dispatch.writeFixtures(gateFixtures());
  assertFails(
    dispatch.run('Resolve strict numeric tag', {
      EVENT_NAME: 'workflow_dispatch',
      EVENT_ACTION: '',
      RELEASE_TAG: '',
      DISPATCH_TAG: PURE_TAG,
      GIT_REF: 'refs/heads/feature',
    }),
    'dispatch from feature branch',
  );
  const mainDispatch = createCase(t);
  mainDispatch.writeFixtures(gateFixtures());
  const result = mainDispatch.run('Resolve strict numeric tag', {
    EVENT_NAME: 'workflow_dispatch',
    EVENT_ACTION: '',
    RELEASE_TAG: '',
    DISPATCH_TAG: PURE_TAG,
    GIT_REF: 'refs/heads/main',
  });
  assertSucceeds(result, 'dispatch from main');
  assert.equal(result.outputs.commit, COMMIT);
});

// ---------------------------------------------------------------------------
// 动态：environment 保护
// ---------------------------------------------------------------------------
test('environment step fails closed without verifiable required reviewers', { skip: skipDynamic }, (t) => {
  const good = createCase(t);
  good.writeFixtures({ 'environment.json': environmentFixture() });
  assertSucceeds(good.run('Require a verifiable protected npm-publish environment'), 'protected environment');

  const cases = [
    ['no rules', environmentFixture({ protection_rules: [] })],
    ['wrong rule type', environmentFixture({ protection_rules: [{ type: 'wait_timer', wait_timer: 0 }] })],
    ['no reviewers', JSON.stringify({ name: 'npm-publish', protection_rules: [{ type: 'required_reviewers', reviewers: [] }] })],
    ['no rules field', JSON.stringify({ name: 'npm-publish' })],
    ['wrong name', environmentFixture({ name: 'other' })],
    ['invalid json', '{nope'],
  ];
  for (const [label, body] of cases) {
    const harness = createCase(t);
    harness.writeFixtures({ 'environment.json': body });
    assertFails(harness.run('Require a verifiable protected npm-publish environment'), label);
  }
  for (const code of ['403', '404', '500']) {
    const harness = createCase(t);
    harness.writeFixtures({ 'environment.json': environmentFixture() });
    assertFails(harness.run('Require a verifiable protected npm-publish environment', { GH_ENV_RC: code }), `api ${code}`);
  }
});

// ---------------------------------------------------------------------------
// 动态：24 文件树 + 包身份 + 四入口语法
// ---------------------------------------------------------------------------
function treeEnv(overrides = {}) {
  return {
    TAG: PURE_TAG,
    VERSION,
    COMMIT,
    STUB_HEAD_SHA: COMMIT,
    ...overrides,
  };
}

const treeStepName = 'Verify fixed 24-file public tree';

test('tree step accepts exactly the 24 public files', { skip: skipDynamic }, (t) => {
  const harness = createCase(t);
  harness.writeFixtures({ 'files.txt': filesFixture() });
  assertSucceeds(harness.run(treeStepName, treeEnv()), '24 files');
});

test('tree step rejects any extra file, including the workflow itself', { skip: skipDynamic }, (t) => {
  const harness = createCase(t);
  harness.writeFixtures({ 'files.txt': filesFixture([...PUBLIC_FILES, '.github/workflows/publish-npm.yml']) });
  assertFails(harness.run(treeStepName, treeEnv()), 'extra workflow file');
});

test('tree step rejects missing public files and divergent checkout commit', { skip: skipDynamic }, (t) => {
  const missing = createCase(t);
  missing.writeFixtures({ 'files.txt': filesFixture(PUBLIC_FILES.filter((path) => path !== 'icon.svg')) });
  assertFails(missing.run(treeStepName, treeEnv()), 'missing icon.svg');

  const divergent = createCase(t);
  divergent.writeFixtures({ 'files.txt': filesFixture() });
  assertFails(divergent.run(treeStepName, treeEnv({ STUB_HEAD_SHA: OTHER_COMMIT })), 'commit mismatch');
});

test('tree step rejects wrong package identity, scripts, private and broken syntax', { skip: skipDynamic }, (t) => {
  const pkg = (overrides) => JSON.stringify({ name: PKG, version: VERSION, type: 'module', dsh: { bundle: { patch: './cordis.patch.yml' } }, ...overrides });
  const cases = [
    ['wrong name', { 'package.json': pkg({ name: '@other/pkg' }) }],
    ['wrong version', { 'package.json': pkg({ version: '0.5.0' }) }],
    ['scripts present', { 'package.json': pkg({ scripts: { test: 'node --test' } }) }],
    ['private true', { 'package.json': pkg({ private: true }) }],
    ['no bundle patch', { 'package.json': JSON.stringify({ name: PKG, version: VERSION, type: 'module' }) }],
    ['syntax error', { 'client.js': 'export const = ;\n' }],
    ['missing entry', { 'management.js': '' }],
  ];
  for (const [label, files] of cases) {
    const harness = createCase(t);
    harness.writeFixtures({ 'files.txt': filesFixture() });
    if (label === 'missing entry') {
      rmSync(join(harness.ws, 'management.js'));
    } else {
      harness.writeWorkspace(files);
    }
    assertFails(harness.run(treeStepName, treeEnv()), label);
  }
});

// ---------------------------------------------------------------------------
// 动态：npm >= 11.5.1
// ---------------------------------------------------------------------------
test('npm version gate enforces trusted publishing minimum 11.5.1', { skip: skipDynamic }, (t) => {
  for (const [version, expected] of [['11.5.1', 0], ['11.19.1', 0], ['12.0.0', 0], ['11.5.0', 1], ['10.24.1', 1], ['garbage', 1], ['11.5.1-rc.1', 1], ['11.05.1', 1]]) {
    const harness = createCase(t);
    const result = harness.run('Require npm CLI with trusted publishing support', { STUB_NPM_VERSION: version });
    assert.equal(result.rc, expected, `npm ${version}`);
  }
});

// ---------------------------------------------------------------------------
// 动态：registry 判定（preflight）
// ---------------------------------------------------------------------------
const registryStepName = 'Check registry, pack content and tarball integrity';

test('registry step publishes when the version is missing and latest is lower', { skip: skipDynamic }, (t) => {
  const harness = createCase(t);
  harness.writeFixtures({});
  const result = harness.run(registryStepName, { VERSION, STUB_VIEW_MODE: 'missing', STUB_LATEST: '0.3.0' });
  assertSucceeds(result, 'missing version newer than latest');
  assert.equal(result.outputs.publish, 'true');
  assert.equal(result.outputs.tarball, TGZ_NAME);
  assert.equal(result.outputs.integrity, TGZ_INTEGRITY);
  assert.ok(result.calls.some((call) => call.startsWith('npm pack --ignore-scripts')));
  assert.ok(!result.calls.some((call) => call.includes('publish')));
});

test('registry step skips an already published version without packing', { skip: skipDynamic }, (t) => {
  const harness = createCase(t);
  const result = harness.run(registryStepName, { VERSION, STUB_VIEW_MODE: 'exists', STUB_VIEW_VERSION: VERSION });
  assertSucceeds(result, 'already published');
  assert.equal(result.outputs.publish, 'false');
  assert.ok(!result.calls.some((call) => call.startsWith('npm pack')));
});

test('registry step fails closed on empty success, invalid JSON and fake E404', { skip: skipDynamic }, (t) => {
  for (const mode of ['empty', 'badjson', 'e500', 'fake404', 'data404']) {
    const harness = createCase(t);
    assertFails(harness.run(registryStepName, { VERSION, STUB_VIEW_MODE: mode }), `view mode ${mode}`);
  }
  const emptyLatest = createCase(t);
  assertFails(emptyLatest.run(registryStepName, { VERSION, STUB_VIEW_MODE: 'missing', STUB_LATEST_MODE: 'empty' }), 'latest empty success');
  const badLatest = createCase(t);
  assertFails(badLatest.run(registryStepName, { VERSION, STUB_VIEW_MODE: 'missing', STUB_LATEST_MODE: 'badjson' }), 'latest invalid json');
  const latestError = createCase(t);
  assertFails(latestError.run(registryStepName, { VERSION, STUB_VIEW_MODE: 'missing', STUB_LATEST_MODE: 'e500' }), 'latest E500');
});

test('registry step rejects a target that is not newer than latest', { skip: skipDynamic }, (t) => {
  for (const latest of ['0.4.0', '0.5.0', 'not-a-version']) {
    const harness = createCase(t);
    assertFails(harness.run(registryStepName, { VERSION, STUB_VIEW_MODE: 'missing', STUB_LATEST: latest }), `latest ${latest}`);
  }
  const harness = createCase(t);
  assertFails(harness.run(registryStepName, { VERSION, STUB_VIEW_MODE: 'exists', STUB_VIEW_VERSION: '0.3.0' }), 'version mismatch');
});

test('registry step allows the very first publish when the package does not exist', { skip: skipDynamic }, (t) => {
  const harness = createCase(t);
  const result = harness.run(registryStepName, { VERSION, STUB_VIEW_MODE: 'missing', STUB_LATEST_MODE: 'missing' });
  assertSucceeds(result, 'first publish');
  assert.equal(result.outputs.publish, 'true');
});

test('version comparison keeps full integer precision beyond float range', { skip: skipDynamic }, (t) => {
  // 两个数在 IEEE-754 double 下相等；只有 BigInt 比较才能判定 9007199254740993 更大。
  const harness = createCase(t);
  const result = harness.run(registryStepName, {
    VERSION: '9007199254740993.0.0',
    STUB_VIEW_MODE: 'missing',
    STUB_LATEST: '9007199254740992.0.0',
  });
  assertSucceeds(result, 'BigInt precision');
  assert.equal(result.outputs.publish, 'true');
});

test('registry step rejects a tarball that contains development files', { skip: skipDynamic }, (t) => {
  const harness = createCase(t);
  const stubNpm = readFileSync(join(harness.dir, 'stub', 'npm'), 'utf8').replace(
    '[{"path":"package.json"},{"path":"index.js"}]',
    '[{"path":"package.json"},{"path":"docs/04-progress-and-verification.md"}]',
  );
  writeFileSync(join(harness.dir, 'stub', 'npm'), stubNpm);
  assertFails(harness.run(registryStepName, { VERSION, STUB_VIEW_MODE: 'missing' }), 'forbidden pack content');
});

// ---------------------------------------------------------------------------
// 动态：审批后 checkout 身份与打包步骤（补齐初审未执行的两个 run 块）
// ---------------------------------------------------------------------------
test('publish checkout reverification rejects changed identity commit type or old npm', { skip: skipDynamic }, (t) => {
  const name = 'Re-verify commit, package identity and npm CLI';
  const good = createCase(t);
  assertSucceeds(good.run(name, treeEnv(), publish), 'approval reverify');
  for (const env of [{ STUB_HEAD_SHA: OTHER_COMMIT }, { STUB_NPM_VERSION: '11.5.0' }]) {
    const fixture = createCase(t);
    assertFails(fixture.run(name, treeEnv(env), publish), 'changed commit or old npm');
  }
  for (const delta of [{ name: 'wrong-package' }, { version: '0.9.0' }, { type: 'commonjs' }]) {
    const fixture = createCase(t);
    fixture.writeWorkspace({ 'package.json': JSON.stringify({ ...JSON.parse(defaultPackageJson()), ...delta }) });
    assertFails(fixture.run(name, treeEnv(), publish), 'changed package identity/type');
  }
});

test('publish pack records exact digest and rejects mismatch missing bytes or failed pack', { skip: skipDynamic }, (t) => {
  const name = 'Pack the exact tarball and record its digest';
  const good = createCase(t);
  const result = good.run(name, { VERSION, EXPECTED_INTEGRITY: TGZ_INTEGRITY }, publish);
  assertSucceeds(result, 'approval pack');
  assert.equal(result.outputs.tarball, TGZ_NAME);
  assert.equal(result.outputs.integrity, TGZ_INTEGRITY);
  for (const env of [
    { EXPECTED_INTEGRITY: 'sha512-wrong' },
    { STUB_PACK_MODE: 'missing' },
    { STUB_PACK_MODE: 'fail' },
    { STUB_PACK_MODE: 'badjson' },
  ]) {
    const fixture = createCase(t);
    assertFails(fixture.run(name, { VERSION, EXPECTED_INTEGRITY: TGZ_INTEGRITY, ...env }, publish), 'failed approval pack');
  }
});

// ---------------------------------------------------------------------------
// 动态：发布前 registry 复查（审批等待窗口）
// ---------------------------------------------------------------------------
const recheckStepName = 'Re-check registry and latest immediately before upload';

test('publish recheck fails closed when latest moved forward during approval', { skip: skipDynamic }, (t) => {
  const harness = createCase(t);
  const result = harness.run(recheckStepName, { VERSION, STUB_VIEW_MODE: 'missing', STUB_LATEST: '0.5.0' }, publish);
  assertFails(result, 'latest advanced after approval');
  assert.equal(result.outputs.publish, undefined);
});

test('publish recheck skips when the version appeared during approval', { skip: skipDynamic }, (t) => {
  const harness = createCase(t);
  const result = harness.run(recheckStepName, { VERSION, STUB_VIEW_MODE: 'exists', STUB_VIEW_VERSION: VERSION }, publish);
  assertSucceeds(result, 'appeared during approval');
  assert.equal(result.outputs.publish, 'false');
});

test('publish recheck fails closed on empty success and E404 lookalikes', { skip: skipDynamic }, (t) => {
  for (const mode of ['empty', 'badjson', 'fake404']) {
    const harness = createCase(t);
    assertFails(harness.run(recheckStepName, { VERSION, STUB_VIEW_MODE: mode }, publish), `recheck ${mode}`);
  }
});

test('publish recheck allows a genuinely missing version with lower latest', { skip: skipDynamic }, (t) => {
  const harness = createCase(t);
  const result = harness.run(recheckStepName, { VERSION, STUB_VIEW_MODE: 'missing', STUB_LATEST: '0.3.0' }, publish);
  assertSucceeds(result, 'recheck pass');
  assert.equal(result.outputs.publish, 'true');
});

// ---------------------------------------------------------------------------
// 动态：实际上传的必须是已校验的精确 tgz
// ---------------------------------------------------------------------------
const uploadStepName = 'Verify digest again and publish that exact tarball';

function uploadEnv(overrides = {}) {
  return {
    TARBALL: TGZ_NAME,
    INTEGRITY: TGZ_INTEGRITY,
    EXPECTED_INTEGRITY: TGZ_INTEGRITY,
    ...overrides,
  };
}

test('upload step publishes the verified tarball path and never repacks', { skip: skipDynamic }, (t) => {
  const harness = createCase(t);
  harness.writeWorkspace({ [TGZ_NAME]: TGZ_BYTES });
  const result = harness.run(uploadStepName, uploadEnv(), publish);
  assertSucceeds(result, 'verified tarball');
  const publishCall = result.calls.find((call) => call.startsWith('npm publish'));
  assert.ok(publishCall, `expected npm publish call, got ${JSON.stringify(result.calls)}`);
  assert.equal(
    publishCall,
    `npm publish ${TGZ_NAME} --ignore-scripts --access public --tag latest --registry ${REGISTRY}`,
  );
  assert.ok(!result.calls.some((call) => call.startsWith('npm pack')));
});

test('upload step refuses a tarball whose digest changed or is not the verified one', { skip: skipDynamic }, (t) => {
  const cases = [
    ['digest drift', { [TGZ_NAME]: 'tampered-bytes\n' }],
    ['preflight mismatch', { [TGZ_NAME]: TGZ_BYTES }, { EXPECTED_INTEGRITY: 'sha512-other' }],
    ['pack mismatch', { [TGZ_NAME]: TGZ_BYTES }, { INTEGRITY: 'sha512-other' }],
  ];
  for (const [label, files, overrides] of cases) {
    const harness = createCase(t);
    harness.writeWorkspace(files);
    const result = harness.run(uploadStepName, uploadEnv(overrides), publish);
    assertFails(result, label);
    assert.ok(!result.calls.some((call) => call.startsWith('npm publish')), `${label} must not publish`);
  }
});

test('upload step refuses a missing file and path traversal', { skip: skipDynamic }, (t) => {
  const missing = createCase(t);
  const missingResult = missing.run(uploadStepName, uploadEnv(), publish);
  assertFails(missingResult, 'missing tarball');
  assert.ok(!missingResult.calls.some((call) => call.startsWith('npm publish')));

  const traversal = createCase(t);
  traversal.writeWorkspace({ [TGZ_NAME]: TGZ_BYTES });
  assertFails(traversal.run(uploadStepName, uploadEnv({ TARBALL: '../escape.tgz' }), publish), 'path traversal');
});

// ---------------------------------------------------------------------------
// 动态：发布后 registry 核对
// ---------------------------------------------------------------------------
test('post publish verification requires matching integrity and latest', { skip: skipDynamic }, (t) => {
  const harness = createCase(t);
  const result = harness.run(
    'Verify registry integrity and latest after publish',
    { VERSION, EXPECTED_INTEGRITY: TGZ_INTEGRITY, STUB_POST_MODE: 'ok', STUB_POST_INTEGRITY: TGZ_INTEGRITY, STUB_LATEST: VERSION },
    publish,
  );
  assertSucceeds(result, 'post publish ok');
});

test('post publish verification fails closed on mismatched registry bytes', { skip: skipDynamic }, (t) => {
  const harness = createCase(t);
  assertFails(
    harness.run(
      'Verify registry integrity and latest after publish',
      { VERSION, EXPECTED_INTEGRITY: TGZ_INTEGRITY, STUB_POST_MODE: 'mismatch' },
      publish,
    ),
    'post publish mismatch',
  );
});

test('post publish verification gives up after bounded retries', { skip: skipDynamic }, (t) => {
  const harness = createCase(t);
  const result = harness.run(
    'Verify registry integrity and latest after publish',
    { VERSION, EXPECTED_INTEGRITY: TGZ_INTEGRITY, STUB_POST_MODE: 'empty' },
    publish,
  );
  assertFails(result, 'post publish retry exhaustion');
  const viewCalls = result.calls.filter((call) => call.includes('dist.integrity'));
  assert.equal(viewCalls.length, 6);
});
