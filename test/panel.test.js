// Panel rendering: the real component tree rendered by a tiny React stand-in.
// No browser and no DOM — the goal is to prove that the shipped render paths run
// and that each page shows the state it was given.
import test from 'node:test';
import assert from 'node:assert/strict';
import { readFileSync } from 'node:fs';
import { fileURLToPath } from 'node:url';

const source = readFileSync(fileURLToPath(new URL('../client.js', import.meta.url)), 'utf8');

class Element {
  constructor(type, props, children, engine) {
    this.type = type; this.props = props; this.children = children; this.engine = engine;
  }
}

// One component instance is rendered at a time, so a flat hook array suffices.
function createEngine() {
  const engine = { hooks: [], index: 0, effects: [], dirty: false, ids: 0 };
  const React = {
    Fragment: 'Fragment',
    createElement: (type, props, ...children) => new Element(type, props || {}, children.flat(Infinity), engine),
    useId: () => `id${(engine.ids += 1)}`,
    useRef: (initial) => {
      const index = engine.index++;
      if (!(index in engine.hooks)) engine.hooks[index] = { current: initial };
      return engine.hooks[index];
    },
    useState: (initial) => {
      const index = engine.index++;
      if (!(index in engine.hooks)) engine.hooks[index] = initial;
      const set = (next) => {
        engine.hooks[index] = typeof next === 'function' ? next(engine.hooks[index]) : next;
        engine.dirty = true;
      };
      return [engine.hooks[index], set];
    },
    useCallback: (fn) => fn,
    useEffect: (fn, deps) => { engine.effects.push({ fn, deps }); },
  };
  engine.React = React;
  return engine;
}

// Expands the tree into host elements, running the one component instance.
function hostElements(node, engine, out = []) {
  if (node === null || node === undefined || node === false || node === true) return out;
  if (typeof node === 'string' || typeof node === 'number') return out;
  if (Array.isArray(node)) { for (const child of node) hostElements(child, engine, out); return out; }
  if (typeof node.type === 'function') {
    const saved = engine.index;
    engine.index = 0;
    const output = node.type(node.props || {});
    engine.index = saved;
    return hostElements(output, engine, out);
  }
  out.push(node);
  for (const child of node.children || []) hostElements(child, engine, out);
  return out;
}

function textOf(node, engine) {
  const parts = [];
  const walk = (value) => {
    if (value === null || value === undefined || value === false) return;
    if (typeof value === 'string' || typeof value === 'number') { parts.push(String(value)); return; }
    if (Array.isArray(value)) { value.forEach(walk); return; }
    if (typeof value.type === 'function') {
      const saved = engine.index;
      engine.index = 0;
      const output = value.type(value.props || {});
      engine.index = saved;
      walk(output);
      return;
    }
    walk(value.children || []);
  };
  walk(node);
  return parts.join(' ');
}

// Renders until no effect asks for another pass.
async function paint(tree) {
  const { engine, root } = tree;
  let text = '';
  for (let round = 0; round < 8; round += 1) {
    engine.index = 0;
    engine.effects = [];
    text = textOf(root(), engine);
    const effects = engine.effects;
    engine.dirty = false;
    for (const { fn } of effects) fn();
    for (let tick = 0; tick < 8; tick += 1) await Promise.resolve();
    if (!engine.dirty) break;
  }
  return text;
}

// Invokes the first button whose text matches, then repaints.
async function press(tree, label) {
  const { engine, root } = tree;
  engine.index = 0;
  const buttons = hostElements(root(), engine).filter((element) => element.type === 'button');
  for (const button of buttons) {
    const text = textOf(button, engine);
    if (!text.includes(label)) continue;
    const handler = button.props.onClick;
    if (typeof handler !== 'function') continue;
    await handler({ preventDefault() {}, stopPropagation() {}, target: { value: '', checked: true } });
    return true;
  }
  return false;
}

function loadPlugin() {
  const engine = createEngine();
  let factory;
  new Function('window', source)({ __ModuleLoader__: { load: ({ factory: make }) => { factory = make; } } });
  const plugin = factory((name) => (name === 'react' ? engine.React : {}));
  let tabComponent = null;
  const replies = [];
  let dictionaries = null;
  const t = (key) => (dictionaries && typeof dictionaries.en[key] === 'string' ? dictionaries.en[key] : key);
  const ctx = {
    effect: (register) => { register(); },
    locale: { bind: () => t, register: (_ns, value) => { dictionaries = value; } },
    remote: { commands: { execute: async () => replies.shift() || { ok: true, value: { result: { kind: 'success', text: '{}' } } } } },
    sidebarRight: { openTab: () => {} },
    sidebarRightTabs: { register: () => {} },
    slots: { inject: (_name, register) => register(), register: (_name, value) => { if (!tabComponent) tabComponent = value; } },
  };
  plugin.apply(ctx);
  assert.ok(tabComponent, 'the panel component was registered');
  const root = () => engine.React.createElement(tabComponent, {
    sessionId: 'root',
    t,
    useTabInfo: () => ({ tab: { visible: true, signal: new AbortController().signal } }),
  });
  return { engine, root, replies };
}

function snapshot(overrides = {}) {
  const strategy = {
    id: 's1', name: 'Main strategy', type: 'auto', version: 2,
    models: [{ provider: 'openai', model: 'small' }], blocked: false, needsAdjust: false, pendingRecovery: false,
    strategyText: 'split by task', routingDefault: { provider: 'openai', model: 'small' },
  };
  return {
    sessionId: 'root', rootId: 'root', inherited: false, revision: 3, canEdit: true,
    version: '0.6.0', repository: 'https://github.com/ChenMuDX/dsh-subagent-model-policy',
    policy: { enabled: true, mode: 'auto', models: [{ provider: 'openai', model: 'small' }], maxDepth: 2, maxActive: 4 },
    effective: { source: 'session', revision: 3, strategyId: 's1', strategyName: 'Main strategy', strategyVersion: 2, strategyType: 'auto', appliedAt: 1 },
    candidates: [
      { provider: 'openai', model: 'small', name: 'Small display', description: 'small model', authorized: true, available: true, reasoning: { efforts: [{ id: 'low', name: 'Low' }], defaultEffort: 'low' } },
      { provider: 'anthropic', model: 'big', name: 'Big display', description: 'big model', authorized: true, available: false, reasoning: { efforts: [], defaultEffort: '' } },
    ],
    ceilings: { maxDepth: 4 },
    host: { maxDepth: 4, maxActive: 8, maxActiveKnown: true },
    preview: 'INJECTED POLICY TEXT',
    coverage: [{ entry: 'delegate_with_policy', status: 'managed-local', detail: 'plugin tool' }],
    scope: {
      available: true, applied: true, project: { id: 'ws-1', path: '/work', title: 'Workspace' },
      projectRevision: 1, pluginOn: true, libraryRevision: 3, sessionRevision: 1,
      sessionStrategyId: 's1', projectStrategyId: '', effectiveScope: 'session',
    },
    authorization: { hostEnabled: true, hostAllowed: 2, sessionFrozen: null, source: 'host' },
    management: {
      editTarget: 'session', explicit: true, poolRevision: 3,
      strategies: [strategy],
      pool: [{ provider: 'openai', model: 'small', name: 'Small display', purpose: 'small edits', note: '', source: 'user', authorized: true, available: true, reasoning: { efforts: [], defaultEffort: '' } }],
      limits: { maxDepth: 2, maxActive: 4 },
      active: { strategyId: 's1', appliedAt: 1, snapshot: { strategyId: 's1', name: 'Main strategy', type: 'auto', version: 2, models: [{ provider: 'openai', model: 'small' }] } },
      initialized: null,
      scope: {},
    },
    defaultSetting: { revision: 1, snapshot: { name: 'New session default', sourceId: 's1', type: 'auto', models: [] }, conflict: null, modelConflict: null, hostKnown: true },
    runs: [{ id: 'child-1', strategyId: 's1', strategyName: 'Main strategy', status: 'started', createdAt: 1, requestedProvider: 'openai', requestedModel: 'small', actualProvider: 'openai', actualModel: 'big', evidence: 'assistant/message', evidenceKind: 'actual', routingSource: 'llm' }],
    diagnostics: ['DIAGNOSTIC LINE'],
    ...overrides,
  };
}

function replyFor(snap) {
  return { ok: true, value: { result: { kind: 'success', text: JSON.stringify(snap) } } };
}

async function openPanel(overrides) {
  const tree = loadPlugin();
  tree.replies.push(replyFor(snapshot(overrides)));
  const text = await paint(tree);
  return { tree, text };
}

test('the strategy page renders the effective strategy and the switch without the removed panels', async () => {
  const { text } = await openPanel();
  assert.match(text, /Main strategy/);
  assert.match(text, /Strategy/);
  assert.match(text, /Plugin/);
  assert.doesNotMatch(text, /New-session default/);
  assert.doesNotMatch(text, /Status and diagnostics/);
  assert.doesNotMatch(text, /DIAGNOSTIC LINE/);
  assert.doesNotMatch(text, /INJECTED POLICY TEXT/);
  assert.doesNotMatch(text, /Test the routing/);
  // F-67: the header only names what is in effect; the deciding row is marked
  // and the layer that points at a strategy can release it right there.
  assert.match(text, /In effect/);
  assert.match(text, /Stop using/);
  // The row names its models by model id, not by the display name.
  assert.match(text, /Main strategy small/);
  assert.doesNotMatch(text, /Small display/);
});

test('a session outside a workspace reports why the project scope is unavailable', async () => {
  const { text } = await openPanel({
    scope: { available: false, applied: false, project: null, pluginOn: true, libraryRevision: 1, sessionRevision: 1, sessionStrategyId: '', projectStrategyId: '', effectiveScope: 'session' },
    effective: { source: 'host', revision: 1, strategyId: '', strategyName: '', strategyVersion: 0, strategyType: '' },
    policy: { enabled: false, mode: 'inherit', models: [], maxDepth: 4, maxActive: 4 },
  });
  assert.match(text, /Decided by the Host/);
  assert.match(text, /No registered workspace/);
  assert.doesNotMatch(text, /Stop using/);
});

test('a pointer that names a removed strategy still renders and can be released', async () => {
  const { tree, text } = await openPanel({ management: { ...snapshot().management, strategies: [] } });
  assert.match(text, /Main strategy/);
  // The panel cannot open an editor for an entry that is gone, but the home
  // row of that layer still releases the dangling pointer.
  assert.match(text, /Stop using/);
  assert.equal(await press(tree, 'Change'), true);
  assert.doesNotMatch(await paint(tree), /Stop using/);
});

test('the plugin switch off reports the DSH default', async () => {
  const { text } = await openPanel({
    scope: { available: true, applied: true, project: { id: 'ws-1', path: '/work', title: 'Workspace' }, pluginOn: false, libraryRevision: 3, sessionRevision: 1, sessionStrategyId: 's1', projectStrategyId: '', effectiveScope: 'session' },
    effective: { source: 'off', revision: 3, strategyId: '', strategyName: '', strategyVersion: 0, strategyType: '' },
    policy: { enabled: false, mode: 'inherit', models: [], maxDepth: 4, maxActive: 4 },
  });
  assert.match(text, /DSH default/);
  assert.match(text, /the plugin steps aside and the Host decides/);
});

test('the model pool page renders the candidates, the draft and the re-check', async () => {
  const { tree } = await openPanel();
  assert.equal(await press(tree, 'Model pool'), true);
  const text = await paint(tree);
  assert.match(text, /Small display/);
  assert.match(text, /small edits/);
  assert.match(text, /Re-check availability/);
  assert.match(text, /cannot be added to the pool/);
});

test('the insights page renders the evidence kind and the mismatch marker', async () => {
  const { tree } = await openPanel();
  assert.equal(await press(tree, 'Insights'), true);
  const text = await paint(tree);
  assert.match(text, /assistant\/message/);
  assert.match(text, /The actual model differs from the requested one\./);
  assert.match(text, /LLM capability-card selection/);
});

test('the pick page offers a row per strategy and no longer carries stop-using', async () => {
  const { tree } = await openPanel();
  assert.equal(await press(tree, 'Change'), true);
  const text = await paint(tree);
  assert.match(text, /Choose a strategy for this session/);
  assert.match(text, /Main strategy/);
  assert.match(text, /New strategy/);
  assert.match(text, /In effect/);
  assert.doesNotMatch(text, /Stop using/);
});

test('the insights page carries the under-development notice with the Star link', async () => {
  const { tree } = await openPanel();
  assert.equal(await press(tree, 'Insights'), true);
  const text = await paint(tree);
  assert.match(text, /Insights are under development/);
  assert.match(text, /please leave a Star on GitHub/);
  assert.match(text, /Leave a Star/);
});

test('the strategy editor renders the candidates and the routing rules', async () => {
  const { tree } = await openPanel();
  assert.equal(await press(tree, 'Change'), true);
  await paint(tree);
  assert.equal(await press(tree, 'Edit'), true);
  const text = await paint(tree);
  assert.match(text, /Edit strategy/);
  assert.match(text, /Small display/);
  assert.doesNotMatch(text, /Set as new-session default/);
  assert.match(text, /Routing rules/);
});

test('the ability card editor opens for a pool model', async () => {
  const { tree } = await openPanel();
  assert.equal(await press(tree, 'Model pool'), true);
  await paint(tree);
  assert.equal(await press(tree, 'Ability card'), true);
  const text = await paint(tree);
  assert.match(text, /Ability card/);
  assert.match(text, /Save note/);
  assert.match(text, /Enable default capability|Preset/);
});
