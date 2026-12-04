// Pure policy rules. These run without a Host: `node --test test/`.
import test from 'node:test';
import assert from 'node:assert/strict';
import {
  defaults, validatePolicy, exactCandidate, selectRoute, checkAdmission,
  renderContext, executionEvidence, sameRoute, routeKey, PRESETS, readJudgeAnswer,
} from '../policy.js';

const route = (provider, model) => ({ provider, model });
const model = (provider, model, extra = {}) => ({
  provider, model, scenarios: '', limitations: '', cost: 'unknown', speed: 'unknown', source: 'unverified', ...extra,
});
const authorized = [route('anthropic', 'big'), route('openai', 'small')];

function policy(overrides = {}) {
  return {
    enabled: true, mode: 'auto', preset: 'balanced', strategyText: '',
    maxDepth: 2, maxActive: 4, limitsUnset: false,
    fixedProvider: '', fixedModel: '',
    models: [model('anthropic', 'big'), model('openai', 'small')],
    ...overrides,
  };
}

test('defaults: disabled, inherit mode, models trimmed to 24', () => {
  const many = Array.from({ length: 30 }, (_, index) => route(`p${index}`, `m${index}`));
  const value = defaults(3, many);
  assert.equal(value.enabled, false);
  assert.equal(value.mode, 'inherit');
  assert.equal(value.maxDepth, 3);
  assert.equal(value.models.length, 24);
  assert.equal(value.models[0].source, 'unverified');
  assert.deepEqual(Object.keys(PRESETS), ['balanced', 'quality', 'efficiency', 'custom']);
});

test('validatePolicy: rejects unknown fields and malformed input', () => {
  assert.throws(() => validatePolicy(null, 4, authorized), /策略必须是对象/);
  assert.throws(() => validatePolicy(policy({ surprise: 1 }), 4, authorized), /未知策略字段/);
  assert.throws(() => validatePolicy(policy({ enabled: 'yes' }), 4, authorized), /enabled 必须为布尔值/);
  assert.throws(() => validatePolicy(policy({ mode: 'other' }), 4, authorized), /模式/);
  assert.throws(() => validatePolicy(policy({ maxDepth: 9 }), 4, authorized), /递归深度/);
  assert.throws(() => validatePolicy(policy({ maxActive: 0 }), 4, authorized), /并发子智能体数量/);
  assert.throws(() => validatePolicy(policy({ models: [model('openai', 'small'), model('openai', 'small')] }), 4, authorized), /模型路由重复/);
  assert.throws(() => validatePolicy(policy({ models: [] }), 4, authorized), /至少需要一个授权模型/);
  assert.throws(() => validatePolicy(policy({ models: [model('openai', 'small', { cost: 'cheap' })] }), 4, authorized), /成本/);
});

test('validatePolicy: an enabled policy cannot name an unauthorized route', () => {
  const draft = policy({ models: [model('ghost', 'gone')] });
  assert.throws(() => validatePolicy(draft, 4, authorized), /模型未获当前宿主及会话授权/);
  // A disabled draft may keep the route for later editing.
  const disabled = validatePolicy(policy({ enabled: false, models: [model('ghost', 'gone')] }), 4, authorized);
  assert.equal(disabled.enabled, false);
});

test('validatePolicy: fixed mode requires the target inside the model list', () => {
  const valid = validatePolicy(policy({ mode: 'fixed', fixedProvider: 'openai', fixedModel: 'small' }), 4, authorized);
  assert.equal(valid.mode, 'fixed');
  assert.throws(() => validatePolicy(policy({ mode: 'fixed', fixedProvider: 'openai', fixedModel: 'big' }), 4, authorized), /固定模型必须在本会话选择的模型中/);
});

test('validatePolicy: routingDefault belongs to auto candidates only', () => {
  const value = validatePolicy(policy({ routingDefault: route('openai', 'small') }), 4, authorized);
  assert.deepEqual(value.routingDefault, route('openai', 'small'));
  assert.throws(() => validatePolicy(policy({ routingDefault: route('nope', 'nope') }), 4, authorized), /默认模型必须是自选策略中的精确候选路由/);
  assert.throws(() => validatePolicy(policy({ mode: 'fixed', fixedProvider: 'openai', fixedModel: 'small', routingDefault: route('openai', 'small') }), 4, authorized), /默认模型必须是自选策略中的精确候选路由/);
});

test('exactCandidate: only an exact {provider, model} pair that is a candidate', () => {
  assert.deepEqual(exactCandidate(route('openai', 'small'), [route('openai', 'small')]), route('openai', 'small'));
  assert.equal(exactCandidate(route('openai', 'other'), [route('openai', 'small')]), null);
  assert.equal(exactCandidate({ provider: 'openai', model: 'small', extra: 1 }, [route('openai', 'small')]), null);
  assert.equal(exactCandidate(null, [route('openai', 'small')]), null);
});

test('selectRoute: each mode keeps its own rule and never silently replaces', () => {
  const parent = route('anthropic', 'big');
  assert.deepEqual(selectRoute(policy({ mode: 'inherit', models: [] }), parent), parent);
  assert.throws(() => selectRoute(policy({ mode: 'inherit', models: [] }), parent, route('openai', 'small')), /跟随模式不允许切换到其他模型/);

  const fixed = policy({ mode: 'fixed', fixedProvider: 'openai', fixedModel: 'small' });
  assert.deepEqual(selectRoute(fixed, parent), route('openai', 'small'));
  assert.throws(() => selectRoute(fixed, parent, route('anthropic', 'big')), /显式模型与会话固定模型冲突/);

  const auto = policy();
  assert.deepEqual(selectRoute(auto, parent, route('openai', 'small')), route('openai', 'small'));
  assert.throws(() => selectRoute(auto, parent), /自选模式请依据策略显式提供/);
  assert.throws(() => selectRoute(auto, parent, route('openai', 'other')), /不在本会话授权子集中/);
  assert.throws(() => selectRoute(auto, parent, { provider: 'openai' }), /provider 与 model 必须成对提供/);
});

test('checkAdmission: depth, live capacity and mode rules', () => {
  const auto = policy();
  assert.doesNotThrow(() => checkAdmission(auto, route('openai', 'small'), route('openai', 'small'), 2, 0, 4));
  assert.throws(() => checkAdmission(auto, route('openai', 'small'), route('openai', 'small'), 3, 0, 4), /深度 3 超过上限 2/);
  assert.throws(() => checkAdmission(auto, route('openai', 'small'), route('openai', 'small'), 1, 4, 4), /并发子智能体已达 4/);
  // The Host ceiling narrows this plugin's own limit but never widens it.
  assert.throws(() => checkAdmission(policy({ maxActive: 8 }), route('openai', 'small'), route('openai', 'small'), 1, 2, 4, 2), /并发子智能体已达 2/);
  assert.throws(() => checkAdmission(auto, route('openai', 'other'), route('openai', 'other'), 1, 0, 4), /不在会话授权子集中/);
  // A fork-style child that kept the parent route is inheritance, not selection.
  assert.doesNotThrow(() => checkAdmission(auto, route('anthropic', 'top'), route('anthropic', 'top'), 1, 0, 4, null, { inheritsParentContext: true }));
  assert.throws(() => checkAdmission(auto, route('anthropic', 'top'), route('openai', 'small'), 1, 0, 4, null, { inheritsParentContext: true }), /不在会话授权子集中/);
});

test('checkAdmission: fixed and inherit modes reject a different native route', () => {
  const fixed = policy({ mode: 'fixed', fixedProvider: 'openai', fixedModel: 'small' });
  assert.doesNotThrow(() => checkAdmission(fixed, route('openai', 'small'), route('openai', 'small'), 1, 0, 4));
  assert.throws(() => checkAdmission(fixed, route('anthropic', 'big'), route('anthropic', 'big'), 1, 0, 4), /原生入口未使用固定模型/);
  const inherit = policy({ mode: 'inherit', models: [] });
  assert.doesNotThrow(() => checkAdmission(inherit, route('anthropic', 'big'), route('anthropic', 'big'), 1, 0, 4));
  assert.throws(() => checkAdmission(inherit, route('openai', 'small'), route('anthropic', 'big'), 1, 0, 4), /原生入口必须跟随父模型/);
});

test('renderContext: disabled injects nothing, enabled injects the policy', () => {
  assert.equal(renderContext({ revision: 1, policy: policy({ enabled: false }) }), '');
  const text = renderContext({ revision: 7, policy: policy({ routingDefault: route('openai', 'small') }) }, { depth: 1, ceiling: 2, authorized });
  assert.match(text, /子智能体策略 v7/);
  assert.match(text, /模式=auto/);
  assert.match(text, /"provider":"anthropic","model":"big"/);
  assert.match(text, /delegate_with_policy/);
  // A route outside the authorization is not offered as a candidate.
  const narrow = renderContext({ revision: 1, policy: policy() }, { authorized: [route('openai', 'small')] });
  assert.doesNotMatch(narrow.split('\n').find((line) => line.startsWith('可自选候选=')), /anthropic/);
});

test('renderContext: inherit mode states that nothing is picked for the agent', () => {
  const text = renderContext({ revision: 1, policy: policy({ mode: 'inherit', models: [] }) }, { authorized });
  assert.match(text, /跟随创建时的父模型/);
});

test('executionEvidence: inherited prefix is ignored, response beats request', () => {
  const initial = { floor: 3 };
  assert.equal(executionEvidence(initial, { seq: 2, type: 'request/header', data: { header: { config: { provider: 'a', model: 'b' } } } }, 3), initial);
  const requested = executionEvidence(initial, { seq: 5, type: 'request/header', data: { header: { config: { provider: 'a', model: 'b' } } } }, 3);
  assert.deepEqual(requested.requested, { provider: 'a', model: 'b' });
  assert.equal(requested.requestSeq, 5);
  const actual = executionEvidence(requested, { seq: 6, type: 'assistant/message', data: { message: { source: { provider: 'a', model: 'c' } } } }, 3);
  assert.deepEqual(actual.actual, { provider: 'a', model: 'c' });
  assert.equal(actual.responseSeq, 6);
  // An event with no model source leaves the evidence untouched.
  assert.equal(executionEvidence(actual, { seq: 7, type: 'assistant/message', data: { message: {} } }, 3), actual);
});

test('routeKey and sameRoute agree on the route identity', () => {
  assert.equal(routeKey(route('a', 'b')), routeKey(route('a', 'b')));
  assert.notEqual(routeKey(route('a', 'b')), routeKey(route('a', 'c')));
  assert.equal(sameRoute(route('a', 'b'), route('a', 'b')), true);
  assert.equal(sameRoute(null, route('a', 'b')), false);
});

test('readJudgeAnswer: only a whole object is read, and null is a refusal', () => {
  assert.deepEqual(readJudgeAnswer('{"provider":"a","model":"b"}'), { provider: 'a', model: 'b' });
  assert.deepEqual(readJudgeAnswer('```json\n{"provider":"a","model":"b"}\n```'), { provider: 'a', model: 'b' });
  assert.deepEqual(readJudgeAnswer('The answer is {"provider":"a","model":"b"}.'), { provider: 'a', model: 'b' });
  // Trailing prose or a second object cannot break the parse.
  assert.deepEqual(readJudgeAnswer('{"provider":"a","model":"b"} and {"other":1}'), { provider: 'a', model: 'b' });
  // A bare null is the model's own refusal, not a parse failure.
  assert.equal(readJudgeAnswer('null'), null);
  assert.equal(readJudgeAnswer(''), null);
  assert.equal(readJudgeAnswer('no object here'), null);
  assert.equal(readJudgeAnswer('{"provider":'), null);
  // A brace inside a string does not end the object early.
  assert.deepEqual(readJudgeAnswer('{"provider":"a{b","model":"c}"}'), { provider: 'a{b', model: 'c}' });
});
