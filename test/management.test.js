// Pure library, pool and migration rules. These run without a Host.
import test from 'node:test';
import assert from 'node:assert/strict';
import {
  isUnderDirectory, resolveProjectScope, readRoutes, readStrategyDraft,
  readStoredStrategies, readLibrary, readCardEntries, setCard, cardOf, applySubmittedCards,
  restorePresetCard, resolveEntrySource, pruneStrategyToPool, usableStrategy, strategyNeedsAdjust,
  pruneLibraryToPool, assertPoolAdditions, limitsConflict, importDefault, readDefault,
  legacyLibrary, materializeLegacy, buildPolicy, emptyLibrary, MAX_CARDS, MAX_MODELS,
  poolImpactPreview, sameSnapshotContent, snapshotForStrategy, readReasoning, noReasoning,
} from '../management.js';

const route = (provider, model) => ({ provider, model });
const entry = (provider, model, extra = {}) => ({ provider, model, purpose: '', note: '', ...extra });
const strategy = (overrides = {}) => ({
  id: 's1', name: 'S1', type: 'auto', models: [route('a', 'x'), route('a', 'y')],
  fixedProvider: '', fixedModel: '', strategyText: '', version: 1, ...overrides,
});
const presetIndex = {
  match: (value) => (value && value.model === 'preset-model'
    ? { scenarios: 'preset scenarios', limitations: 'preset limitations', maker: 'm', canonicalModel: 'preset-model', sources: [] }
    : null),
};

test('isUnderDirectory: segment aware, never a prefix match', () => {
  assert.equal(isUnderDirectory('/a/b', '/a/b'), true);
  assert.equal(isUnderDirectory('/a/b/c', '/a/b'), true);
  assert.equal(isUnderDirectory('/a/bc', '/a/b'), false);
  assert.equal(isUnderDirectory('/a/b', '/a'), true);
  assert.equal(isUnderDirectory('', '/a'), false);
  assert.equal(isUnderDirectory('/a/b/', '/a/b'), true);
});

test('resolveProjectScope: the most specific workspace wins', () => {
  const workspaces = [
    { id: 'wide', path: '/work', title: 'Work' },
    { id: 'narrow', path: '/work/project', title: 'Project' },
  ];
  assert.equal(resolveProjectScope('/work/project/src', workspaces).id, 'narrow');
  assert.equal(resolveProjectScope('/work/other', workspaces).id, 'wide');
  assert.equal(resolveProjectScope('/elsewhere', workspaces), null);
  assert.equal(resolveProjectScope(null, workspaces), null);
  assert.equal(resolveProjectScope('/work', null), null);
});

test('readRoutes: rejects duplicates, extra fields and over-length values', () => {
  assert.deepEqual(readRoutes([route('a', 'x')]), [route('a', 'x')]);
  assert.throws(() => readRoutes([route('a', 'x'), route('a', 'x')]), /重复路由/);
  assert.throws(() => readRoutes([{ provider: 'a', model: 'x', extra: 1 }]), /未知字段/);
  assert.throws(() => readRoutes([route('a', '')]), /不能为空/);
  assert.throws(() => readRoutes(Array.from({ length: MAX_MODELS + 1 }, (_, i) => route('a', `m${i}`))), /最多 24 项/);
});

test('readStrategyDraft: fixed keeps exactly one model, auto keeps no target', () => {
  const fixed = readStrategyDraft({ name: 'F', type: 'fixed', models: [route('a', 'x')] });
  assert.equal(fixed.fixedProvider, 'a');
  assert.equal(fixed.fixedModel, 'x');
  assert.throws(() => readStrategyDraft({ name: 'F', type: 'fixed', models: [route('a', 'x'), route('a', 'y')] }), /只能选择一个模型/);
  assert.throws(() => readStrategyDraft({ name: 'A', type: 'auto', models: [route('a', 'x')], fixedProvider: 'a' }), /不应包含固定模型/);
  const auto = readStrategyDraft({ name: 'A', type: 'auto', models: [route('a', 'x')], routingDefault: route('a', 'x') });
  assert.deepEqual(auto.routingDefault, route('a', 'x'));
  assert.throws(() => readStrategyDraft({ name: 'A', type: 'auto', models: [] }), /至少选择一个模型/);
  assert.throws(() => readStrategyDraft({ name: '', type: 'auto', models: [route('a', 'x')] }), /不能为空/);
});

test('readStoredStrategies: a stored record keeps its version and rejects duplicates', () => {
  const list = readStoredStrategies([strategy()]);
  assert.equal(list[0].version, 1);
  assert.throws(() => readStoredStrategies([strategy(), strategy()]), /存在重复 id/);
});

test('readLibrary: accepts an empty library and rejects a broken one', () => {
  const library = readLibrary(emptyLibrary({ now: 1 }));
  assert.deepEqual(library.strategies, []);
  assert.throws(() => readLibrary({ version: 99 }), /版本/);
});

test('the card writer enforces the same cap the reader enforces', () => {
  const library = emptyLibrary();
  for (let index = 0; index < MAX_CARDS; index += 1) setCard(library, route('p', `m${index}`), { purpose: `p${index}` });
  assert.equal(library.cards.length, MAX_CARDS);
  assert.equal(readCardEntries(library.cards).length, MAX_CARDS);
  // The 49th card is refused instead of writing a record the reader rejects.
  assert.throws(() => setCard(library, route('p', 'overflow'), { purpose: 'x' }), /上限/);
  assert.equal(library.cards.length, MAX_CARDS);
  // Updating an existing card is still allowed at the cap.
  assert.doesNotThrow(() => setCard(library, route('p', 'm0'), { purpose: 'updated' }));
  assert.equal(cardOf(library, route('p', 'm0')).purpose, 'updated');
});

test('resolveEntrySource: preset markers never overwrite what the user wrote', () => {
  const card = { scenarios: 'p', limitations: 'l' };
  // A brand-new empty entry takes the preset.
  assert.equal(resolveEntrySource(undefined, entry('a', 'x'), card), 'preset');
  // A user-written entry stays the user's.
  assert.equal(resolveEntrySource(undefined, entry('a', 'x', { purpose: 'mine' }), card), 'user');
  // Untouched preset text stays a preset; an edit becomes the user's.
  const stored = entry('a', 'x', { purpose: 'p', note: 'l', source: 'preset' });
  assert.equal(resolveEntrySource(stored, entry('a', 'x', { purpose: 'p', note: 'l' }), card), 'preset');
  assert.equal(resolveEntrySource(stored, entry('a', 'x', { purpose: 'changed' }), card), 'user');
  // Clearing text on an existing entry keeps it the user's.
  assert.equal(resolveEntrySource(stored, entry('a', 'x'), card), 'user');
  // No preset at all leaves the source empty for a blank entry.
  assert.equal(resolveEntrySource(undefined, entry('a', 'x'), null), '');
});

test('applySubmittedCards and restorePresetCard keep the card in step with the pool', () => {
  const library = emptyLibrary();
  applySubmittedCards(library, [entry('a', 'preset-model')]);
  // A blank submitted entry writes no card at all.
  assert.equal(cardOf(library, route('a', 'preset-model')), null);
  applySubmittedCards(library, [entry('a', 'preset-model', { purpose: 'mine', source: 'user' })]);
  assert.equal(cardOf(library, route('a', 'preset-model')).source, 'user');
  const restored = restorePresetCard(library, route('a', 'preset-model'), presetIndex);
  assert.equal(restored.scenarios, 'preset scenarios');
  assert.equal(cardOf(library, route('a', 'preset-model')).source, 'preset');
  assert.equal(restorePresetCard(library, route('a', 'other'), presetIndex), null);
});

test('pruneStrategyToPool: a fixed target that left empties the strategy', () => {
  const pool = [entry('a', 'x')];
  const fixed = strategy({ type: 'fixed', fixedProvider: 'a', fixedModel: 'y', models: [route('a', 'y')] });
  assert.deepEqual(pruneStrategyToPool(fixed, pool).models, []);
  assert.equal(usableStrategy(pruneStrategyToPool(fixed, pool), pool), false);
  assert.equal(strategyNeedsAdjust(fixed, pool), true);
  // An auto strategy narrows to the references still in the pool.
  const auto = pruneStrategyToPool(strategy(), pool);
  assert.deepEqual(auto.models, [route('a', 'x')]);
  assert.equal(usableStrategy(auto, pool), true);
  // The pruned strategy no longer needs adjustment; the saved one does.
  assert.equal(strategyNeedsAdjust(auto, pool), false);
  assert.equal(strategyNeedsAdjust(strategy(), pool), true);
  // Nothing removed: the strategy is untouched.
  assert.equal(strategyNeedsAdjust(strategy({ models: [route('a', 'x')] }), pool), false);
  assert.equal(usableStrategy(null, pool), false);
});

test('pruneLibraryToPool: every strategy follows the pool in one pass', () => {
  const library = {
    ...emptyLibrary(),
    pool: [entry('a', 'x')],
    strategies: [strategy(), strategy({ id: 's2', name: 'S2', type: 'fixed', fixedProvider: 'a', fixedModel: 'z', models: [route('a', 'z')] })],
  };
  const pruned = pruneLibraryToPool(library, library.pool);
  assert.deepEqual(pruned.strategies[0].models, [route('a', 'x')]);
  assert.deepEqual(pruned.strategies[1].models, []);
  // The input library is not mutated by the prune.
  assert.equal(library.strategies[0].models.length, 2);
});

test('assertPoolAdditions: it gates additions only, never removals', () => {
  const previous = [entry('a', 'x')];
  assert.doesNotThrow(() => assertPoolAdditions([], previous, { authorized: [], available: [] }));
  assert.doesNotThrow(() => assertPoolAdditions([entry('a', 'x'), entry('a', 'y')], previous, { authorized: [route('a', 'y')], available: [route('a', 'y')] }));
  assert.throws(() => assertPoolAdditions([entry('a', 'y')], previous, { authorized: [], available: [route('a', 'y')] }), /未获宿主授权/);
  assert.throws(() => assertPoolAdditions([entry('a', 'y')], previous, { authorized: [route('a', 'y')], available: [] }), /当前不可用/);
});

test('poolImpactPreview: names narrowed and blocked strategies', () => {
  const library = {
    ...emptyLibrary(),
    strategies: [
      strategy({ id: 'n', name: 'Narrowed' }),
      strategy({ id: 'b', name: 'Blocked', type: 'fixed', fixedProvider: 'a', fixedModel: 'y', models: [route('a', 'y')] }),
      strategy({ id: 'k', name: 'Kept', models: [route('a', 'x')] }),
    ],
  };
  assert.deepEqual(poolImpactPreview(library, [entry('a', 'x')]), { narrowed: ['Narrowed'], blocked: ['Blocked'] });
});

test('limitsConflict: the Host ceiling bounds the saved limits', () => {
  assert.equal(limitsConflict(null, { maxDepth: 4 }), null);
  assert.equal(limitsConflict({ maxDepth: 2, maxActive: 2 }, { maxDepth: 4, maxActive: 8 }), null);
  const depth = limitsConflict({ maxDepth: 8, maxActive: 2 }, { maxDepth: 4, maxActive: 8 });
  assert.equal(depth.depthOver, true);
  assert.equal(depth.activeOver, false);
  const active = limitsConflict({ maxDepth: 2, maxActive: 40 }, { maxDepth: 4, maxActive: 8 });
  assert.equal(active.activeOver, true);
  // An unknown capacity is never compared: it cannot be over an unknown number.
  const unknown = limitsConflict({ maxDepth: 2, maxActive: 40 }, { maxDepth: 4, maxActive: null, activeKnown: false });
  assert.equal(unknown, null);
});

test('importDefault: unauthorized routes are dropped and reported', () => {
  const value = {
    name: 'Default', type: 'auto', sourceId: 's1', sourceVersion: 3,
    models: [route('a', 'x'), route('deny', 'z')],
    modelsInfo: [entry('a', 'x'), entry('deny', 'z', { name: 'Denied' })],
    strategyText: '', limits: null,
  };
  const library = importDefault(value, { now: 1, id: 's1', authorized: [route('a', 'x')] });
  assert.deepEqual(library.strategies[0].models, [route('a', 'x')]);
  assert.equal(library.initialized.source, 'default');
  assert.equal(library.initialized.skipped.length, 1);
  assert.equal(library.initialized.skipped[0].reason, 'unauthorized');
  assert.equal(library.initialized.skipped[0].name, 'Denied');
  // A fixed target that is no longer authorized closes the whole default.
  const closed = importDefault({ ...value, type: 'fixed', fixedModel: 'z', fixedProvider: 'deny' }, { now: 1, id: 's1', authorized: [route('a', 'x')] });
  assert.deepEqual(closed.strategies, []);
  assert.equal(closed.initialized.skipped[0].reason, 'fixed-target-unauthorized');
  // Without an authorization list nothing is filtered.
  const open = importDefault(value, { now: 1, id: 's1', authorized: null });
  assert.equal(open.strategies[0].models.length, 2);
});

test('readDefault: an empty record is null, a broken one is refused', () => {
  assert.equal(readDefault({ default: null }), null);
  assert.throws(() => readDefault(null), /新会话默认数据无效/);
  const value = readDefault({ default: { name: 'D', type: 'auto', sourceId: 's', sourceVersion: 2, version: 3, models: [route('a', 'x')], modelsInfo: [], strategyText: '' } });
  assert.equal(value.name, 'D');
  assert.equal(value.sourceId, 's');
});

test('legacyLibrary: an enabled legacy policy becomes a read-only library view', () => {
  const legacy = {
    enabled: true, mode: 'auto', preset: 'balanced', strategyText: 'rules',
    maxDepth: 2, maxActive: 4, limitsUnset: false, fixedProvider: '', fixedModel: '',
    models: [{ provider: 'a', model: 'x', scenarios: 's', limitations: 'l', cost: 'low', speed: 'fast', source: 'user' }],
  };
  const library = legacyLibrary(legacy);
  assert.equal(library.strategies[0].id, 'legacy');
  assert.equal(library.strategies[0].legacy, true);
  assert.deepEqual(library.pool, [entry('a', 'x', { purpose: 's', note: 'l' })]);
  assert.equal(library.active.strategyId, 'legacy');
  const materialized = materializeLegacy(legacy);
  assert.deepEqual(materialized.legacyPolicy, legacy);
  // A disabled legacy policy keeps no active strategy.
  assert.equal(legacyLibrary({ ...legacy, enabled: false }).active, null);
});

test('buildPolicy: no active strategy means disabled, active means enabled', () => {
  const library = emptyLibrary();
  assert.equal(buildPolicy(library, 5).enabled, false);
  const active = {
    ...library,
    active: { strategyId: 's1', appliedAt: 1, snapshot: snapshotForStrategy(strategy(), [entry('a', 'x'), entry('a', 'y')], { now: 1 }) },
  };
  const policy = buildPolicy(active, 5);
  assert.equal(policy.enabled, true);
  assert.equal(policy.mode, 'auto');
  assert.equal(policy.models.length, 2);
  assert.equal(policy.maxDepth, 5);
  assert.equal(policy.limitsUnset, true);
  // A saved limit wins over the Host default.
  const limited = buildPolicy({ ...active, limits: { maxDepth: 2, maxActive: 3 } }, 5);
  assert.equal(limited.maxDepth, 2);
  assert.equal(limited.maxActive, 3);
  assert.equal(limited.limitsUnset, false);
});

test('snapshotForStrategy and sameSnapshotContent keep the snapshot identity total', () => {
  const pool = [entry('a', 'x')];
  const one = snapshotForStrategy(strategy({ models: [route('a', 'x')] }), pool, { now: 1 });
  const two = snapshotForStrategy(strategy({ models: [route('a', 'x')] }), pool, { now: 2 });
  assert.equal(sameSnapshotContent(one, two), true);
  const three = snapshotForStrategy(strategy(), pool, { now: 1 });
  assert.equal(sameSnapshotContent(one, three), false);
});

test('readReasoning: Host metadata is normalized, never guessed', () => {
  const read = readReasoning({ reasoning: { efforts: [{ id: ' low ', name: ' Low ' }, { id: 'high' }], defaultEffort: 'high' } });
  assert.deepEqual(read.efforts, [{ id: 'low', name: 'Low' }, { id: 'high', name: 'high' }]);
  assert.equal(read.defaultEffort, 'high');
  // A default the list does not contain is dropped, never invented.
  assert.equal(readReasoning({ reasoning: { efforts: [{ id: 'low', name: 'Low' }], defaultEffort: 'max' } }).defaultEffort, '');
  // Missing or broken metadata becomes the empty value.
  assert.deepEqual(readReasoning(null), noReasoning());
  assert.deepEqual(readReasoning({ reasoning: { efforts: 'nope' } }), noReasoning());
  // A nameless effort falls back to its id; a blank id is skipped.
  assert.deepEqual(readReasoning({ reasoning: { efforts: [{ id: 'medium' }, { id: '  ' }] } }).efforts, [{ id: 'medium', name: 'medium' }]);
  // A duplicated id is kept once.
  assert.equal(readReasoning({ reasoning: { efforts: [{ id: 'a', name: 'A' }, { id: 'a', name: 'B' }] } }).efforts.length, 1);
});
