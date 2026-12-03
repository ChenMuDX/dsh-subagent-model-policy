// The browser module is plain JavaScript loaded through `window.__ModuleLoader__`.
// These tests load it in a stub environment: no Host, no browser, no React
// render — enough to check the dictionaries, the declared contracts and the pure
// helpers the panel is built from.
import test from 'node:test';
import assert from 'node:assert/strict';
import { readFileSync } from 'node:fs';
import { fileURLToPath } from 'node:url';

const source = readFileSync(fileURLToPath(new URL('../client.js', import.meta.url)), 'utf8');

// A React stand-in: the loader only stores the component functions here.
const React = {
  createElement: () => null, Fragment: 'Fragment',
  useCallback: (fn) => fn, useEffect: () => {}, useId: () => 'id',
  useRef: (value) => ({ current: value }), useState: (value) => [value, () => {}],
};

function loadModule() {
  let captured = null;
  const window = {
    __ModuleLoader__: { load: ({ id, factory }) => { captured = { id, plugin: factory((name) => (name === 'react' ? React : (() => ({})))) }; } },
  };
  new Function('window', source)(window);
  assert.ok(captured, 'the module registered itself');
  return captured;
}

function captureContext() {
  const context = { dictionaries: null, tabs: [], slots: [] };
  const ctx = {
    effect: (register) => { register(); },
    locale: { bind: (ns) => ((key) => key), register: (ns, dictionaries) => { context.dictionaries = dictionaries; } },
    remote: { commands: {} },
    sidebarRight: { openTab: () => {} },
    sidebarRightTabs: { register: (value) => { context.tabs.push(value); } },
    slots: { inject: (_name, register) => register(), register: (args, value) => { context.slots.push({ name: args.name, value }); } },
  };
  return { ctx, context };
}

const module = loadModule();
const plugin = module.plugin;
const { ctx, context } = captureContext();
plugin.apply(ctx);

test('the module declares its identity, injections and dictionary namespace', () => {
  assert.equal(module.id, '@lienze/dsh-subagent-model-policy');
  assert.deepEqual(plugin.inject, ['slots', 'locale', 'remote', 'remote.commands', 'sidebarRight', 'sidebarRightTabs']);
  assert.equal(plugin.apply instanceof Function, true);
  assert.ok(context.dictionaries, 'the dictionaries were registered');
});

test('both dictionaries carry exactly the same keys', () => {
  const { zh, en } = context.dictionaries;
  assert.ok(zh && en, 'both dictionaries are registered');
  assert.deepEqual(Object.keys(zh).sort(), Object.keys(en).sort());
});

test('every key the panel asks for exists in both dictionaries', () => {
  const { zh, en } = context.dictionaries;
  const keys = new Set();
  // Every literal inside a t('...') / translate('...') call, including the
  // literals of a ternary argument.
  const comparison = /(?:[=!]==\s*'[^']*'|'[^']*'\s*[=!]==)/g;
  for (const match of source.matchAll(/\b(?:t|translate)\(([^()]*)\)/g)) {
    // Literals compared against a variable are values, not keys.
    const argument = match[1].replace(comparison, '');
    for (const literal of argument.matchAll(/'([A-Za-z][A-Za-z0-9_]*)'/g)) keys.add(literal[1]);
  }
  assert.ok(keys.size > 100, `found ${keys.size} referenced keys`);
  assert.deepEqual([...keys].filter((key) => !(key in en)), []);
  assert.deepEqual([...keys].filter((key) => !(key in zh)), []);
});

test('a dictionary entry is never left in the other language', () => {
  const { zh, en } = context.dictionaries;
  const identical = Object.keys(en).filter((key) => en[key] === zh[key] && /[A-Za-z]{4}/.test(String(en[key])));
  // Only values that are genuinely the same in both languages may match.
  // Values that are the same in both languages by nature: a product name, a
  // pure placeholder and a protocol event name.
  const allowed = new Set(['repoLink', 'textCount', 'defaultValue', 'evidenceKindActual']);
  assert.deepEqual(identical.filter((key) => !allowed.has(key)), []);
});

test('every placeholder of a dictionary entry is used in both languages', () => {
  const { zh, en } = context.dictionaries;
  const placeholders = (value) => [...String(value).matchAll(/\{(\w+)\}/g)].map((match) => match[1]).sort();
  const mismatched = Object.keys(en).filter((key) => String(placeholders(en[key])) !== String(placeholders(zh[key])));
  assert.deepEqual(mismatched, []);
});

test('the tab type, the pane tab and the header opener are registered', () => {
  assert.equal(context.tabs.length, 1);
  assert.equal(context.tabs[0].kind, 'lez-subagent-policy');
  assert.equal(context.tabs[0].keepMounted, true);
  assert.deepEqual(context.slots.map((slot) => slot.name), ['sidebar.right.pane.tab', 'conversation.session.header.utilities']);
});

test('pure helpers: keyOf, routeLabel, sameRoute and sameRouteSet agree', () => {
  const pure = loadPure();
  assert.equal(pure.keyOf({ provider: 'a', model: 'b' }), '["a","b"]');
  assert.equal(pure.routeLabel({ provider: 'a', model: 'b' }), 'a/b');
  assert.equal(pure.routeLabel(null), '');
  assert.equal(pure.sameRoute({ provider: 'a', model: 'b' }, { provider: 'a', model: 'b' }), true);
  assert.equal(pure.sameRoute(null, { provider: 'a', model: 'b' }), false);
  assert.equal(pure.sameRouteSet(new Set(['a', 'b']), new Set(['b', 'a'])), true);
  assert.equal(pure.sameRouteSet(new Set(['a']), new Set(['b'])), false);
});

test('pure helpers: hostCapacity never guesses an unknown ceiling', () => {
  const pure = loadPure();
  assert.deepEqual(pure.hostCapacity({ maxActive: 4, maxActiveKnown: true }), { known: true, raw: 4, ceiling: 4, reason: '', canSave: true });
  assert.equal(pure.hostCapacity({ maxActive: null, maxActiveKnown: false, maxActiveReason: 'x' }).known, false);
  assert.equal(pure.hostCapacity({ maxActive: 99, maxActiveKnown: true }).ceiling, 32);
  assert.equal(pure.hostCapacity(null).known, false);
});

test('pure helpers: a new strategy is named from the active dictionary', () => {
  const pure = loadPure();
  const snap = { management: { strategies: [{ name: '固-1', type: 'fixed' }, { name: '固-2', type: 'fixed' }] } };
  assert.equal(pure.defaultStrategyName('fixed', snap), '固-3');
  assert.equal(pure.defaultStrategyName('fixed', snap, () => 'Fixed-'), 'Fixed-3');
  assert.equal(pure.defaultStrategyName('auto', snap, (type) => (type === 'fixed' ? 'F-' : 'A-')), 'A-1');
});

test('pure helpers: a draft of a fixed strategy without a target has no phantom route', () => {
  const pure = loadPure();
  const draft = pure.strategyDraftOf({ id: 's', name: 'S', type: 'fixed', models: [] }, { management: { strategies: [] } });
  assert.equal(draft.models.size, 0);
  assert.equal(draft.fixedRoute, '');
  const auto = pure.strategyDraftOf({ id: 's', name: 'S', type: 'auto', models: [{ provider: 'a', model: 'x' }] }, { management: { strategies: [] } });
  assert.deepEqual([...auto.models], ['["a","x"]']);
});

test('pure helpers: a snapshot for another session is refused', () => {
  const pure = loadPure();
  assert.throws(() => pure.assertSnapshotShape({ sessionId: 'other' }, 'mine'), (error) => error.code === 'staleResponse');
  assert.throws(() => pure.assertSnapshotShape(null, 'mine'), (error) => error.code === 'badResponse');
  assert.throws(() => pure.assertSnapshotShape({ sessionId: 'mine' }, 'mine'), /bad-snapshot/);
});

test('pure helpers: a complete snapshot is accepted', () => {
  const pure = loadPure();
  const snap = {
    sessionId: 'mine', revision: 3, canEdit: true, preview: '',
    policy: { enabled: true, mode: 'auto', models: [] },
    management: { strategies: [], pool: [], active: null, limits: null, initialized: null },
    defaultSetting: { revision: 0, snapshot: null },
    host: { maxDepth: 4, maxActive: 8, maxActiveKnown: true },
    candidates: [], runs: [], diagnostics: [], coverage: [],
  };
  assert.equal(pure.assertSnapshotShape(snap, 'mine'), snap);
  // A candidate without the required booleans is refused.
  assert.throws(() => pure.assertSnapshotShape({ ...snap, candidates: [{ provider: 'a', model: 'b' }] }, 'mine'), /bad-snapshot/);
});

// The panel keeps its Host-free helpers between two markers so they can be read
// out and exercised without a browser.
function loadPure() {
  const start = source.indexOf('// @lez-pure-start');
  const end = source.indexOf('// @lez-pure-end');
  assert.ok(start > 0 && end > start, 'the pure block is marked');
  const block = source.slice(start, end);
  return new Function(`${block}
    return { keyOf, routeLabel, sameRoute, sameRouteSet, poolRemovalImpacts, isStale, hostCapacity, repoName,
      strategyDraftOf, defaultStrategyName, assertSnapshotShape };`)();
}
