/**
 * Synthetic lifecycle regression for the T6 "bundle unload / re-apply" item.
 *
 * WHAT THIS FILE MODELS
 * - The real `apply()` from ../index.js runs against a hand-written
 *   Cordis-like scope. The harness owns three things the real Host owns:
 *     1. `ctx.effect` disposers are collected by the plugin fiber and invoked
 *        when that fiber is disposed (LIFO, as a conventional stack);
 *     2. registrations made through the scoped services (tools, commands,
 *        system-prompt contexts, session projections, event listeners) are
 *        released together with that fiber;
 *     3. the durable records live in a store outside the plugin scope, so
 *        `Domain.close()` releases handles without deleting records.
 *
 * WHAT THIS FILE DOES NOT PROVE
 * - It does not load real Cordis, a real `storageDomain` backend, the desktop
 *   profile, or `plugin_manager`. A pass here is NOT evidence that a real
 *   `remove_bundle` + reinstall round-trip preserves data or unwinds every
 *   registration. T6 therefore stays "synthetic only; real uninstall not
 *   verified" until a real profile round-trip is explicitly authorized.
 * - The fixture reproduces the synthetic service surface already used by
 *   test/host.test.js. That includes a `sessionProjections.stateOf` helper,
 *   which is not part of the inspected Host contract; it exists only so read
 *   paths execute and no evidence/verification claim is derived from it.
 * - The T4/T5 assertions below read the declared `engines` range. They are a
 *   declaration/evidence-boundary check, not a compatibility test: DSH 0.2.0
 *   and 0.2.1 hosts were never executed against this plugin.
 */
import test from 'node:test';
import assert from 'node:assert/strict';
import {readFileSync} from 'node:fs';
import {apply} from '../index.js';

const ROUTE_A = {provider:'p', model:'a'};
const ROUTE_B = {provider:'p', model:'b'};
const DOMAIN_NAME = 'lez_subagent_policy';

function createBackingStore() {
  return {
    tables: {policies:new Map(), runs:new Map(), projects:new Map(), pools:new Map()},
    globalValue: {revision:0, default:null},
    openDomains: new Set(),
    domainOpens: 0,
    domainCloses: 0,
    closeCalls: 0,
    writes: [],
    deletes: [],
  };
}

// One synthetic plugin fiber. A fresh scope with the same backing store models
// "uninstall, then apply again"; the old scope is never reused.
function createScope(backing) {
  const scope = {
    backing,
    tools: new Map(),
    commands: new Map(),
    prompts: [],
    projections: new Map(),
    listeners: new Map(),
    effects: [],
    live: new Map(),
    sessions: new Map(),
    disposed: false,
    domainClosed: false,
  };
  const disposers = [];
  const projectionPromises = [];
  let initiator;

  const assertLive = () => { if (scope.disposed) throw new Error('synthetic scope already disposed'); };
  const own = (dispose) => { disposers.push(dispose); return dispose; };

  const settings = {
    describe(options) {
      assert.equal(options?.redactSecrets, true, 'capacity reads must redact secrets');
      return [{ns:'subagent', applies:'live', revision:7, value:{maxDepth:2, maxActiveSubagents:8}}];
    },
  };

  const makeTable = (name, assertOpen) => {
    const data = backing.tables[name];
    if (!data) throw new Error(`unknown domain table: ${name}`);
    return {
      get(key) { assertOpen(); return data.has(key) ? structuredClone(data.get(key)) : undefined; },
      entries() {
        assertOpen();
        return [...data.entries()].map(([key, value]) => [key, structuredClone(value)])[Symbol.iterator]();
      },
      keys() { assertOpen(); return data.keys(); },
      get size() { assertOpen(); return data.size; },
      async put(key, value) {
        assertOpen();
        data.set(key, structuredClone(value));
        backing.writes.push({op:'put', table:name, key});
      },
      async update(key, mutate) {
        assertOpen();
        const current = data.has(key) ? structuredClone(data.get(key)) : undefined;
        const next = mutate(current);
        data.set(key, structuredClone(next));
        backing.writes.push({op:'update', table:name, key});
        return structuredClone(next);
      },
      async delete(key) {
        assertOpen();
        const removed = data.delete(key);
        if (removed) backing.deletes.push({table:name, key});
        return removed;
      },
      async deleteMany(keys) {
        assertOpen();
        let removed = 0;
        for (const key of keys) if (data.delete(key)) { removed += 1; backing.deletes.push({table:name, key}); }
        return removed;
      },
    };
  };

  const storageDomain = {
    async open(spec) {
      assertLive();
      assert.equal(spec.name, DOMAIN_NAME);
      assert.equal(spec.version, 1);
      if (backing.openDomains.has(spec.name)) throw new Error(`already-open: ${spec.name}`);
      backing.openDomains.add(spec.name);
      backing.domainOpens += 1;
      let closed = false;
      const assertOpen = () => { if (closed) throw new Error('storage domain is closed'); };
      return {
        name: spec.name,
        global: {
          get() { assertOpen(); return structuredClone(backing.globalValue); },
          async set(value) { assertOpen(); backing.globalValue = structuredClone(value); backing.writes.push({op:'global.set'}); },
        },
        table(name) { assertOpen(); return makeTable(name, assertOpen); },
        async close() {
          backing.closeCalls += 1;
          if (closed) return;
          closed = true;
          scope.domainClosed = true;
          backing.openDomains.delete(spec.name);
          backing.domainCloses += 1;
        },
      };
    },
  };

  const ctx = {
    logger: {warn() {}},
    effect(callback) {
      assertLive();
      const dispose = callback();
      assert.equal(typeof dispose, 'function', 'ctx.effect callback must return a disposer');
      scope.effects.push(dispose);
      return dispose;
    },
    on(event, listener) {
      assertLive();
      if (!scope.listeners.has(event)) scope.listeners.set(event, new Set());
      scope.listeners.get(event).add(listener);
      return own(() => { scope.listeners.get(event)?.delete(listener); });
    },
    get(service) { return service === 'settings' ? settings : undefined; },
    agents: {
      get:(id) => scope.live.get(id),
      list:() => [...scope.live.values()],
      currentInitiator:() => initiator,
    },
    sessions: {get:(id) => scope.sessions.get(id)},
    storageDomain,
    subagentModelSelection: {allowedRoutes:() => [ROUTE_A, ROUTE_B]},
    subagents: {
      resolveMaxDepth:() => 2,
      getProvider:() => ({continuable:true, capabilities:{agentOptions:true, depthLimit:true}}),
    },
    llm: {
      listProviders:() => [{id:'p'}],
      resolveModelInfo:async (provider, model) => ({provider, id:model, name:model}),
      resolveCallConfig:async (config) => config,
    },
    tools: {
      register(definition) {
        assertLive();
        scope.tools.set(definition.name, definition);
        return own(() => { scope.tools.delete(definition.name); });
      },
    },
    commands: {
      register(definition) {
        assertLive();
        scope.commands.set(definition.name, definition);
        return own(() => { scope.commands.delete(definition.name); });
      },
    },
    systemPrompt: {
      context(definition) {
        assertLive();
        scope.prompts.push(definition);
        return own(() => {
          const index = scope.prompts.indexOf(definition);
          if (index >= 0) scope.prompts.splice(index, 1);
        });
      },
    },
    sessionProjections: {
      // Real contract: registration is an effect on the calling fiber and
      // returns a promise for a handle. `stateOf` is a fixture-only helper
      // (see the file header): it always reports no live evidence.
      register(definition) {
        assertLive();
        scope.projections.set(definition.key, definition);
        const handle = {
          stateOf:() => undefined,
          async dispose() { scope.projections.delete(definition.key); },
        };
        const promise = Promise.resolve(handle);
        projectionPromises.push(promise);
        return promise;
      },
      stateOf:() => undefined,
    },
  };
  scope.ctx = ctx;

  scope.addAgent = (id, parent) => {
    const agent = {id, options:{...ROUTE_A}};
    const header = {id, ...(parent ? {origin:'subagent', parentSession:parent, delegationDepth:1} : {delegationDepth:0})};
    scope.live.set(id, agent);
    scope.sessions.set(id, {header, requestHeader:() => ({config:{...ROUTE_A}})});
    return agent;
  };

  scope.fire = async (event, ...args) => {
    for (const listener of [...(scope.listeners.get(event) ?? [])]) await listener(...args);
  };

  scope.command = async (request, agent = scope.live.get('root')) => {
    const definition = scope.commands.get('subagent-policy');
    assert.ok(definition, 'the subagent-policy command must be registered');
    const result = await definition.handler({agent, rawInput:JSON.stringify(request), signal:new AbortController().signal});
    return result.kind === 'success' ? JSON.parse(result.text) : result;
  };

  scope.dispose = async () => {
    if (scope.disposed) return;
    scope.disposed = true;
    for (let index = scope.effects.length - 1; index >= 0; index -= 1) await scope.effects[index]();
    for (const promise of projectionPromises.reverse()) {
      try { await (await promise).dispose(); } catch { /* fiber disposal is best-effort here */ }
    }
    for (let index = disposers.length - 1; index >= 0; index -= 1) {
      try { disposers[index](); } catch { /* fiber disposal is best-effort here */ }
    }
    scope.listeners.clear();
    scope.projections.clear();
  };

  return scope;
}

async function seedEnabledPolicy(scope) {
  let state = await scope.command({action:'limits.save', expectedRevision:0, limits:{maxDepth:1, maxActive:2}});
  assert.equal(state.kind, undefined, JSON.stringify(state));
  state = await scope.command({action:'pool.save', expectedRevision:1, pool:[{...ROUTE_A, purpose:'', note:''}]});
  assert.equal(state.kind, undefined, JSON.stringify(state));
  state = await scope.command({
    action:'strategy.save',
    expectedRevision:2,
    strategy:{name:'持久策略', type:'fixed', models:[ROUTE_A], fixedProvider:'p', fixedModel:'a', strategyText:'持久说明'},
  });
  assert.equal(state.kind, undefined, JSON.stringify(state));
  const id = state.management.strategies[0].id;
  state = await scope.command({action:'strategy.enable', expectedRevision:3, id});
  assert.equal(state.kind, undefined, JSON.stringify(state));
  return {id, revision:state.revision};
}

test('T6 synthetic: unload closes the storage effect, keeps policy/runs, and re-apply neither writes nor re-initializes', async () => {
  const backing = createBackingStore();
  const first = createScope(backing);
  first.addAgent('root');
  await apply(first.ctx);

  assert.equal(backing.domainOpens, 1, 'apply opens the declared domain once');
  assert.deepEqual([...first.tools.keys()].sort(), ['delegate_with_policy', 'subagent_policy']);
  assert.ok(first.commands.has('subagent-policy'));
  assert.equal(first.prompts.length, 1);
  assert.ok(first.projections.has('lezSubagentEvidence'));
  for (const event of ['agent/created', 'agent/disposed', 'subagent/start', 'llm/stream']) {
    assert.equal(first.listeners.get(event)?.size, 1, `one listener for ${event}`);
  }

  const {id} = await seedEnabledPolicy(first);
  const child = first.addAgent('child', 'root');
  await first.fire('agent/created', {agent:child, source:'startup'});

  const before = await first.command({action:'read'});
  assert.equal(before.revision, 4, JSON.stringify(before));
  assert.equal(before.policy.enabled, true);
  assert.equal(before.management.strategies.length, 1);
  assert.equal(before.management.active.strategyId, id);
  assert.equal(before.runs.length, 1);
  assert.equal(before.runs[0].status, 'admitted');
  assert.equal(before.runs[0].strategyName, '持久策略');

  const durable = {
    policies: structuredClone(backing.tables.policies),
    runs: structuredClone(backing.tables.runs),
    global: structuredClone(backing.globalValue),
  };
  const writesBeforeUnload = backing.writes.length;
  const oldHandler = first.commands.get('subagent-policy');
  assert.ok(oldHandler);

  // Unload: the plugin's ctx.effect disposers run, closing the domain. The
  // harness additionally releases the synthetic fiber's registrations. Both
  // are a model of Cordis behavior, not a real Host unregister observation.
  await first.dispose();
  assert.equal(backing.closeCalls, 1, 'the domain is closed exactly once on unload');
  assert.equal(backing.domainCloses, 1);
  assert.equal(backing.writes.length, writesBeforeUnload, 'unload must not write');
  assert.deepEqual(backing.deletes, [], 'unload must not delete durable records');
  assert.deepEqual(backing.tables.policies, durable.policies, 'policy record survives unload');
  assert.deepEqual(backing.tables.runs, durable.runs, 'run record survives unload');
  assert.deepEqual(backing.globalValue, durable.global, 'global record survives unload');

  assert.equal(first.tools.size, 0);
  assert.equal(first.commands.size, 0);
  assert.equal(first.prompts.length, 0);
  assert.equal(first.projections.size, 0);
  for (const event of ['agent/created', 'agent/disposed', 'subagent/start', 'llm/stream']) {
    assert.equal(first.listeners.get(event)?.size ?? 0, 0, `released ${event}`);
  }

  // Defensive closed flag: a write that outlives unload must not reach the
  // closed domain. In a live Host the command is unregistered before this can
  // be called, so this retained handler is NOT a reachable UI path.
  const late = await oldHandler.handler({
    agent: first.live.get('root'),
    rawInput: JSON.stringify({action:'save', expectedRevision:4, policy:{}}),
    signal: new AbortController().signal,
  });
  assert.equal(late.kind, 'error');
  assert.match(late.text, /插件已卸载/);
  assert.equal(backing.writes.length, writesBeforeUnload, 'a post-unload mutation must not write');

  // Re-apply on a fresh synthetic scope over the same durable store.
  const writesAtReload = backing.writes.length;
  const second = createScope(backing);
  const root = second.addAgent('root');
  second.addAgent('child', 'root');
  await apply(second.ctx);

  assert.equal(backing.domainOpens, 2, 'a fresh scope opens the domain again');
  assert.equal(backing.openDomains.size, 1);
  assert.equal(second.tools.size, 2);
  assert.deepEqual([...second.commands.keys()], ['subagent-policy']);
  assert.equal(second.prompts.length, 1);
  assert.equal(second.projections.size, 1);
  for (const event of ['agent/created', 'agent/disposed', 'subagent/start', 'llm/stream']) {
    assert.equal(second.listeners.get(event)?.size, 1, `exactly one listener for ${event} after re-apply`);
  }

  const after = await second.command({action:'read'});
  assert.equal(after.revision, before.revision, 're-apply must not bump the policy revision');
  assert.deepEqual(after.policy, before.policy, 'the effective policy is unchanged');
  assert.deepEqual(after.management, before.management, 'strategy library, limits and active snapshot are unchanged');
  assert.deepEqual(after.runs, before.runs, 'execution records are unchanged');
  assert.deepEqual(after.management.strategies.map(row => row.id), [id]);

  // A startup announcement for the already-initialized root must not import a
  // default, add a strategy, enable anything, or write the store.
  await second.fire('agent/created', {agent:root, source:'startup'});
  assert.equal(backing.writes.length, writesAtReload, 'reload + startup must not write the policy store');
  const afterStartup = await second.command({action:'read'});
  assert.deepEqual(afterStartup.management, before.management);
  assert.deepEqual(afterStartup.runs, before.runs);
  assert.equal(afterStartup.revision, before.revision);
  assert.equal(afterStartup.policy.enabled, true);
  assert.deepEqual(backing.tables.policies, durable.policies);
  assert.deepEqual(backing.tables.runs, durable.runs);
});

test('T6 synthetic: a stored legacy v1 record survives unload/re-apply without migration writes or new strategies', async () => {
  const backing = createBackingStore();
  const legacyPolicy = {enabled:false, mode:'inherit', preset:'balanced', maxDepth:1, maxActive:2};
  // Equivalent to a record written by an older plugin version before this run.
  backing.tables.policies.set('root', {revision:3, policy:structuredClone(legacyPolicy)});

  const first = createScope(backing);
  first.addAgent('root');
  await apply(first.ctx);
  const before = await first.command({action:'read'});
  assert.equal(before.revision, 3);
  assert.equal(before.policy.enabled, false);
  assert.equal(before.management.explicit, false);
  assert.deepEqual(before.management.strategies, []);
  assert.equal(backing.writes.length, 0, 'reading a legacy record must not rewrite it');
  assert.equal(backing.tables.policies.get('root').library, undefined);

  await first.dispose();
  const second = createScope(backing);
  second.addAgent('root');
  await apply(second.ctx);
  const after = await second.command({action:'read'});
  assert.deepEqual(after.management, before.management);
  assert.deepEqual(after.policy, before.policy);
  assert.equal(after.revision, 3);
  assert.equal(backing.writes.length, 0, 're-apply must not migrate or rewrite the legacy record');
  assert.deepEqual(backing.tables.policies.get('root'), {revision:3, policy:legacyPolicy});
});

function parseVersion(text) {
  const match = /^(\d+)\.(\d+)\.(\d+)(?:-([0-9A-Za-z.-]+))?$/.exec(text);
  if (!match) return null;
  return {
    core: [Number(match[1]), Number(match[2]), Number(match[3])],
    pre: match[4] ? match[4].split('.') : [],
  };
}

function comparePre(left, right) {
  if (!left.length && !right.length) return 0;
  if (!left.length) return 1;
  if (!right.length) return -1;
  for (let index = 0; index < Math.max(left.length, right.length); index += 1) {
    if (left[index] === undefined) return -1;
    if (right[index] === undefined) return 1;
    const leftNumeric = /^\d+$/.test(left[index]);
    const rightNumeric = /^\d+$/.test(right[index]);
    if (leftNumeric && rightNumeric) {
      const delta = Number(left[index]) - Number(right[index]);
      if (delta !== 0) return delta > 0 ? 1 : -1;
    } else if (leftNumeric) return -1;
    else if (rightNumeric) return 1;
    else if (left[index] !== right[index]) return left[index] > right[index] ? 1 : -1;
  }
  return 0;
}

function compareVersions(left, right) {
  for (let index = 0; index < 3; index += 1) {
    if (left.core[index] !== right.core[index]) return left.core[index] > right.core[index] ? 1 : -1;
  }
  return comparePre(left.pre, right.pre);
}

// Reads only the caret shape this package declares. It does not replace the
// Host's semver.satisfies(..., {includePrerelease:true}) gate.
function satisfiesCaret(version, range) {
  // A caret range's upper bound is exclusive and is itself a zero prerelease,
  // so every prerelease of the next line is excluded along with its release.
  // The line it bounds depends on which field is leftmost non-zero:
  // `^1.2.3` -> `<2.0.0-0`, `^0.2.3` -> `<0.3.0-0`, `^0.0.3` -> `<0.0.4-0`.
  const match = /^\^(\d+)\.(\d+)\.(\d+)(?:-([0-9A-Za-z.-]+))?$/.exec(range);
  assert.ok(match, `unexpected engines.dsh range: ${range}`);
  const major = Number(match[1]), minor = Number(match[2]), patch = Number(match[3]);
  const upperText = major > 0 ? `${major + 1}.0.0-0` : minor > 0 ? `0.${minor + 1}.0-0` : `0.0.${patch + 1}-0`;
  const candidate = parseVersion(version);
  const lower = parseVersion(`${match[1]}.${match[2]}.${match[3]}${match[4] === undefined ? '' : `-${match[4]}`}`);
  const upper = parseVersion(upperText);
  assert.ok(candidate, `unparseable candidate version: ${version}`);
  assert.ok(lower, `unparseable lower bound: ${range}`);
  assert.ok(upper, `unparseable upper bound: ${upperText}`);
  return compareVersions(candidate, lower) >= 0 && compareVersions(candidate, upper) < 0;
}

// F-75: engines.dsh now unions two caret lines, so each alternative is tested
// on its own and the declared range holds when any of them matches.
function satisfiesLowerBound(version, range) {
  return range.split(' || ').some((branch) => satisfiesCaret(version, branch.trim()));
}

test('T4/T5 declaration boundary: DSH 0.3.0-rc.1 and Node 24.22.3 are the declared floors', () => {
  const manifest = JSON.parse(readFileSync(new URL('../package.json', import.meta.url), 'utf8'));
  assert.equal(manifest.engines.dsh, '^0.3.0-rc.1 || ^0.4.0-rc.1', 'the tested lower bound must not be relaxed');
  assert.equal(manifest.engines.node, '^24.22.3 || >=26.13.1', 'the Node floor must follow the Host');

  // Declaration check only: no DSH 0.2.x host and no older Node was executed here.
  // 0.2.x is deliberately outside the declared range: the plugin no longer
  // supports it, and the Host refuses to load the package there.
  assert.equal(satisfiesLowerBound('0.2.0', manifest.engines.dsh), false);
  assert.equal(satisfiesLowerBound('0.2.1', manifest.engines.dsh), false);
  assert.equal(satisfiesLowerBound('0.2.2-alpha.1', manifest.engines.dsh), false);
  assert.equal(satisfiesLowerBound('0.2.2-rc.1', manifest.engines.dsh), false);
  assert.equal(satisfiesLowerBound('0.2.2-rc.5', manifest.engines.dsh), false);
  assert.equal(satisfiesLowerBound('0.2.2', manifest.engines.dsh), false);
  // DSH 0.2.3-alpha.4 was a release this plugin once verified against; 0.7.2
  // drops the whole 0.2.x line on purpose.
  assert.equal(satisfiesLowerBound('0.2.3-alpha.4', manifest.engines.dsh), false);
  assert.equal(satisfiesLowerBound('0.2.9', manifest.engines.dsh), false);
  // F-75: the 0.3 line is declared from the release this plugin was verified on.
  // A caret range covers that line's eventual release, which no run has exercised.
  assert.equal(satisfiesLowerBound('0.3.0-rc.1', manifest.engines.dsh), true);
  assert.equal(satisfiesLowerBound('0.3.0-rc.2', manifest.engines.dsh), true);
  assert.equal(satisfiesLowerBound('0.3.0', manifest.engines.dsh), true);
  // 0.7.2: 0.3.0-rc.5 is the last 0.3 release, checked against its source.
  assert.equal(satisfiesLowerBound('0.3.0-rc.5', manifest.engines.dsh), true);
  // 0.7.0: the 0.4 line is declared from the release this plugin was verified on
  // (isolated Web instance, panels plus a real delegation readback).
  assert.equal(satisfiesLowerBound('0.4.0-rc.1', manifest.engines.dsh), true);
  assert.equal(satisfiesLowerBound('0.4.0', manifest.engines.dsh), true);
  // Each caret stays bounded, and a prerelease below the verified one is excluded.
  assert.equal(satisfiesLowerBound('0.3.0-alpha.1', manifest.engines.dsh), false);
  assert.equal(satisfiesLowerBound('0.4.0-alpha.1', manifest.engines.dsh), false);
  assert.equal(satisfiesLowerBound('0.4.0-alpha.3', manifest.engines.dsh), false);
  assert.equal(satisfiesLowerBound('0.5.0-rc.1', manifest.engines.dsh), false);
  assert.equal(satisfiesLowerBound('1.0.0', manifest.engines.dsh), false);
});
