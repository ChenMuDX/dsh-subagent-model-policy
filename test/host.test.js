// Host-side integration: the plugin is loaded against a stub Host that speaks the
// same service shapes the real Host exposes. No storage, no network, no model.
import test from 'node:test';
import assert from 'node:assert/strict';
import { mkdtempSync, realpathSync } from 'node:fs';
import { tmpdir } from 'node:os';
import { join } from 'node:path';
import { apply } from '../index.js';

const WORKSPACE = realpathSync(mkdtempSync(join(tmpdir(), 'lezsp-test-')));

function table() {
  const map = new Map();
  return {
    get: (key) => map.get(key),
    put: (key, value) => { map.set(key, structuredClone(value)); },
    update: async (key, fn) => {
      if (!map.has(key)) throw new Error(`missing-key: ${key}`);
      const next = fn(structuredClone(map.get(key)));
      map.set(key, structuredClone(next));
      return next;
    },
    entries: () => [...map.entries()].map(([key, value]) => [key, structuredClone(value)]),
  };
}

function makeHost({ workspace = WORKSPACE, judging = '{"provider":"openai","model":"small"}',
  allowed = [{ provider: 'anthropic', model: 'big' }, { provider: 'openai', model: 'small' }] } = {}) {
  const tables = new Map();
  const domain = {
    table: (name) => { if (!tables.has(name)) tables.set(name, table()); return tables.get(name); },
    global: {
      value: { revision: 0, default: null },
      get() { return structuredClone(this.value); },
      set(next) { this.value = structuredClone(next); },
    },
    close: () => {},
  };
  const sessions = new Map();
  const registrations = { command: null, tools: new Map(), prompt: null, projection: null };
  const listeners = [];
  let initiator;
  const started = [];

  const service = {
    ctx: {
      effect: (register) => { const dispose = register(); return dispose; },
      get(name) {
        if (name === 'settings') return { describe: () => [{ ns: 'subagent', applies: 'live', revision: 1, value: { maxActiveSubagents: 4 } }] };
        if (name === 'workspaceRegistry') return { list: () => (workspace ? [{ id: 'ws-1', path: workspace, title: 'WS' }] : []) };
        return undefined;
      },
      logger: { warn: () => {}, error: () => {}, info: () => {} },
      agents: {
        currentInitiator: () => initiator,
        get: (id) => sessions.get(id)?.agent,
        list: () => [...sessions.values()].map((entry) => entry.agent),
      },
      sessions: { get: (id) => sessions.get(id)?.session },
      on: (name, handler) => { listeners.push({ name, handler }); },
      commands: { register: (definition) => { registrations.command = definition; } },
      tools: { register: (definition) => { registrations.tools.set(definition.name, definition); } },
      systemPrompt: { context: (definition) => { registrations.prompt = definition; } },
      sessionProjections: {
        register: async (definition) => {
          registrations.projection = definition;
          return { stateOf: (session) => (session?.evidence ? structuredClone(session.evidence) : undefined) };
        },
      },
      storageDomain: { open: async () => domain },
      subagentModelSelection: {
        current: () => ({ enabled: true, allowedModels: allowed.map((route) => ({ ...route })) }),
      },
      subagents: {
        resolveMaxDepth: () => 4,
        getProvider: (id) => ({ id, inheritsParentContext: false, prepareContinuable: () => {}, capabilities: { agentOptions: true, depthLimit: true } }),
        startActivation: async (spec) => { started.push(spec); return { childId: spec.childId }; },
      },
      llm: {
        listProviders: () => [{ id: 'anthropic' }, { id: 'openai' }],
        resolveModelInfo: async (provider, model) => ({ name: `${model} display`, description: `${model} description`, reasoning: { efforts: [{ id: 'low', name: 'Low' }], defaultEffort: 'low' } }),
        resolveCallConfig: async (route) => ({ provider: route.provider, model: route.model }),
        stream: async function* () {
          yield { type: 'text-delta', text: judging };
          yield { type: 'finish', reason: { kind: 'stop' } };
        },
      },
    },
  };

  function addSession(id, { origin = 'main', parentSession = undefined, cwd = WORKSPACE, evidence } = {}) {
    const session = {
      id, evidence,
      header: { origin, parentSession, cwd, delegationDepth: origin === 'subagent' ? 1 : 0, isSeeded: false },
      requestHeader: () => ({ config: { provider: 'anthropic', model: 'big' } }),
      snapshotEvents: () => [],
    };
    const agent = { id, options: { provider: 'anthropic', model: 'big' } };
    sessions.set(id, { session, agent });
    return agent;
  }

  async function versions(agent) {
    const reply = await invoke(agent, { action: 'read' });
    assert.equal(reply.ok, true, reply.error);
    return { library: reply.value.scope.libraryRevision, session: reply.value.scope.sessionRevision, snap: reply.value };
  }

  async function invoke(agent, body, { asUser = true } = {}) {
    initiator = asUser ? undefined : agent;
    const rawInput = typeof body === 'string' ? body : JSON.stringify(body);
    const result = await registrations.command.handler({ agent, rawInput, signal: new AbortController().signal });
    if (result.kind === 'success') {
      try { return { ok: true, value: JSON.parse(result.text) }; } catch { return { ok: true, value: result.text }; }
    }
    let payload = null;
    try { payload = JSON.parse(result.text); } catch { payload = null; }
    return { ok: false, error: payload?.message || result.text, code: payload?.code || '' };
  }

  return { ctx: service.ctx, domain, registrations, listeners, started, addSession, invoke, versions, setInitiator: (value) => { initiator = value; } };
}

async function boot(options) {
  const host = makeHost(options);
  await apply(host.ctx);
  return host;
}

test('apply registers the command, the tools, the prompt and the projection', async () => {
  const host = await boot();
  assert.equal(host.registrations.command.name, 'subagent-policy');
  assert.deepEqual([...host.registrations.tools.keys()], ['subagent_policy', 'delegate_with_policy']);
  assert.equal(host.registrations.prompt.name, 'lez:subagent-policy');
  assert.equal(host.registrations.prompt.required, true);
  assert.equal(host.registrations.projection.key, 'lezSubagentEvidence');
  assert.equal(host.registrations.projection.stateVersion, 1);
});

test('read answers with the documented snapshot contract', async () => {
  const host = await boot();
  const agent = host.addSession('root');
  const reply = await host.invoke(agent, { action: 'read' });
  assert.equal(reply.ok, true, reply.error);
  const snap = reply.value;
  assert.equal(snap.sessionId, 'root');
  assert.equal(snap.canEdit, true);
  assert.equal(snap.policy.enabled, false);
  assert.equal(snap.effective.source, 'host');
  assert.deepEqual(snap.management.strategies, []);
  assert.deepEqual(snap.management.pool, []);
  assert.equal(snap.scope.available, true);
  assert.equal(snap.host.maxDepth, 4);
  assert.equal(snap.host.maxActive, 4);
  assert.deepEqual(snap.candidates.map((row) => row.model).sort(), ['big', 'small']);
  assert.equal(typeof snap.preview, 'string');
  assert.equal(Array.isArray(snap.diagnostics), true);
});

test('read is allowed to an agent, every write is not', async () => {
  const host = await boot();
  const agent = host.addSession('root');
  assert.equal((await host.invoke(agent, { action: 'read' }, { asUser: false })).ok, true);
  const denied = await host.invoke(agent, { action: 'plugin.toggle', expectedRevision: 0, pluginOn: false }, { asUser: false });
  assert.equal(denied.ok, false);
  assert.match(denied.error, /Agent 不可自行授权/);
  assert.equal((await host.invoke(agent, { action: 'route.test', task: 'x' }, { asUser: false })).ok, false);
});

test('a pool save and a strategy save become the session choice', async () => {
  const host = await boot();
  const agent = host.addSession('root');

  const pool = await host.invoke(agent, {
    action: 'pool.save', expectedRevision: 0, expectedPoolRevision: 0,
    pool: [{ provider: 'anthropic', model: 'big', purpose: 'design work', note: '' }, { provider: 'openai', model: 'small', purpose: 'small edits', note: '' }],
  });
  assert.equal(pool.ok, true, pool.error);
  assert.equal(pool.value.management.pool.length, 2);
  // The card is the user's: a submitted purpose is never re-marked as a preset.
  assert.equal(pool.value.management.pool[0].source, 'user');

  const saved = await host.invoke(agent, {
    action: 'strategy.save', expectedRevision: 1,
    strategy: { name: 'Main', type: 'auto', models: [{ provider: 'anthropic', model: 'big' }, { provider: 'openai', model: 'small' }], strategyText: 'split by task' },
  });
  assert.equal(saved.ok, true, saved.error);
  assert.equal(saved.value.management.strategies.length, 1);
  const strategyId = saved.value.management.strategies[0].id;

  const picked = await host.invoke(agent, { action: 'scope.pick', scope: 'session', id: strategyId, expectedRevision: saved.value.scope.sessionRevision });
  assert.equal(picked.ok, true, picked.error);
  assert.equal(picked.value.effective.source, 'session');
  assert.equal(picked.value.policy.enabled, true);
  assert.equal(picked.value.policy.mode, 'auto');
});

test('a new pool entry left blank takes the shipped preset card', async () => {
  const host = await boot({ allowed: [{ provider: 'openai', model: 'gpt-6.2-sol' }] });
  const agent = host.addSession('root');
  // 0.6.0: the panel sends an empty purpose for a new entry, so the Host can
  // fill the matched preset instead of recording the model description as the
  // user's own words.
  const reply = await host.invoke(agent, {
    action: 'pool.save', expectedRevision: 0, expectedPoolRevision: 0,
    pool: [{ provider: 'openai', model: 'gpt-6.2-sol', purpose: '', note: '' }],
  });
  assert.equal(reply.ok, true, reply.error);
  const entry = reply.value.management.pool[0];
  assert.equal(entry.source, 'preset');
  assert.match(entry.purpose, /日常编码/);
  assert.match(entry.note, /不接收音视频/);
});

test('a stale expectedRevision is a conflict with a stable code', async () => {
  const host = await boot();
  const agent = host.addSession('root');
  const pool = await host.invoke(agent, { action: 'pool.save', expectedRevision: 0, expectedPoolRevision: 0, pool: [{ provider: 'openai', model: 'small', purpose: '', note: '' }] });
  assert.equal(pool.ok, true, pool.error);
  const stale = await host.invoke(agent, { action: 'pool.save', expectedRevision: 0, expectedPoolRevision: 0, pool: [] });
  assert.equal(stale.ok, false);
  assert.equal(stale.code, 'conflict');
  assert.match(stale.error, /版本冲突/);
});

test('a child session cannot write the limits or the strategy', async () => {
  const host = await boot();
  const parent = host.addSession('root');
  const child = host.addSession('child', { origin: 'subagent', parentSession: 'root' });
  const pool = await host.invoke(parent, { action: 'pool.save', expectedRevision: 0, expectedPoolRevision: 0, pool: [{ provider: 'openai', model: 'small', purpose: '', note: '' }] });
  assert.equal(pool.ok, true, pool.error);
  const limits = await host.invoke(child, { action: 'limits.save', expectedRevision: 0, limits: { maxDepth: 3, maxActive: 3 } });
  assert.equal(limits.ok, false);
  assert.match(limits.error, /子会话仅继承根会话策略/);
  const saved = await host.invoke(child, { action: 'strategy.save', expectedRevision: 1, strategy: { name: 'X', type: 'auto', models: [{ provider: 'openai', model: 'small' }] } });
  assert.equal(saved.ok, false);
  assert.match(saved.error, /子会话仅继承根会话策略/);
});

test('the new-session default can be set and cleared', async () => {
  const host = await boot();
  const agent = host.addSession('root');
  await host.invoke(agent, { action: 'pool.save', expectedRevision: 0, expectedPoolRevision: 0, pool: [{ provider: 'openai', model: 'small', purpose: '', note: '' }] });
  const saved = await host.invoke(agent, { action: 'strategy.save', expectedRevision: 1, strategy: { name: 'Default', type: 'fixed', models: [{ provider: 'openai', model: 'small' }] } });
  assert.equal(saved.ok, true, saved.error);
  const id = saved.value.management.strategies[0].id;

  const set = await host.invoke(agent, { action: 'strategy.default', expectedRevision: 2, expectedDefaultRevision: 0, id });
  assert.equal(set.ok, true, set.error);
  assert.equal(set.value.defaultSetting.snapshot.name, 'Default');
  assert.equal(set.value.defaultSetting.revision, 1);

  const cleared = await host.invoke(agent, { action: 'default.clear', expectedDefaultRevision: 1 });
  assert.equal(cleared.ok, true, cleared.error);
  assert.equal(cleared.value.defaultSetting.snapshot, null);
});

test('a strategy that is in use cannot be deleted until its layer stops using it', async () => {
  const host = await boot();
  const agent = host.addSession('root');
  await host.invoke(agent, { action: 'pool.save', expectedRevision: 0, expectedPoolRevision: 0, pool: [{ provider: 'openai', model: 'small', purpose: '', note: '' }] });
  const saved = await host.invoke(agent, { action: 'strategy.save', expectedRevision: 1, strategy: { name: 'A', type: 'fixed', models: [{ provider: 'openai', model: 'small' }] } });
  const id = saved.value.management.strategies[0].id;
  await host.invoke(agent, { action: 'scope.pick', scope: 'session', id, expectedRevision: saved.value.scope.sessionRevision });

  const afterPick = await host.versions(agent);
  assert.equal(afterPick.snap.scope.sessionStrategyId, id);
  const refused = await host.invoke(agent, { action: 'strategy.delete', expectedRevision: afterPick.library, id });
  assert.equal(refused.ok, false);
  assert.match(refused.error, /请先关闭策略再删除/);

  // 0.6.0: `scope.save` without an id clears the pointer, so the panel's
  // "stop using" action is what makes the delete reachable.
  const stopped = await host.invoke(agent, { action: 'scope.save', scope: 'session', expectedRevision: afterPick.session });
  assert.equal(stopped.ok, true, stopped.error);
  assert.equal(stopped.value.scope.sessionStrategyId, '');

  const deleted = await host.invoke(agent, { action: 'strategy.delete', expectedRevision: stopped.value.scope.libraryRevision, id });
  assert.equal(deleted.ok, true, deleted.error);
  assert.deepEqual(deleted.value.management.strategies, []);
});

test('the routing dry run answers with the judged route and never creates a child', async () => {
  const host = await boot();
  const agent = host.addSession('root');
  await host.invoke(agent, { action: 'pool.save', expectedRevision: 0, expectedPoolRevision: 0, pool: [{ provider: 'anthropic', model: 'big', purpose: '', note: '' }, { provider: 'openai', model: 'small', purpose: '', note: '' }] });
  const saved = await host.invoke(agent, { action: 'strategy.save', expectedRevision: 1, strategy: { name: 'Auto', type: 'auto', models: [{ provider: 'anthropic', model: 'big' }, { provider: 'openai', model: 'small' }] } });
  const id = saved.value.management.strategies[0].id;
  await host.invoke(agent, { action: 'scope.pick', scope: 'session', id, expectedRevision: saved.value.scope.sessionRevision });

  const decision = await host.invoke(agent, { action: 'route.test', task: 'rename a variable' });
  assert.equal(decision.ok, true, decision.error);
  assert.equal(decision.value.provider, 'openai');
  assert.equal(decision.value.model, 'small');
  assert.equal(decision.value.routingSource, 'llm');
  assert.equal(host.started.length, 0);

  // A task the judge refuses falls back to the configured default model.
  const fallbackHost = await boot({ judging: 'null' });
  const fallbackAgent = fallbackHost.addSession('root');
  await fallbackHost.invoke(fallbackAgent, { action: 'pool.save', expectedRevision: 0, expectedPoolRevision: 0, pool: [{ provider: 'anthropic', model: 'big', purpose: '', note: '' }, { provider: 'openai', model: 'small', purpose: '', note: '' }] });
  const autoSaved = await fallbackHost.invoke(fallbackAgent, { action: 'strategy.save', expectedRevision: 1, strategy: { name: 'Auto', type: 'auto', models: [{ provider: 'anthropic', model: 'big' }, { provider: 'openai', model: 'small' }], routingDefault: { provider: 'anthropic', model: 'big' } } });
  await fallbackHost.invoke(fallbackAgent, { action: 'scope.pick', scope: 'session', id: autoSaved.value.management.strategies[0].id, expectedRevision: autoSaved.value.scope.sessionRevision });
  const fallback = await fallbackHost.invoke(fallbackAgent, { action: 'route.test', task: 'anything' });
  assert.equal(fallback.ok, true, fallback.error);
  assert.equal(fallback.value.routingSource, 'default');
  assert.equal(fallback.value.model, 'big');
});

test('the routing dry run needs an enabled auto strategy', async () => {
  const host = await boot();
  const agent = host.addSession('root');
  const disabled = await host.invoke(agent, { action: 'route.test', task: 'x' });
  assert.equal(disabled.ok, false);
  assert.match(disabled.error, /未启用策略/);

  await host.invoke(agent, { action: 'pool.save', expectedRevision: 0, expectedPoolRevision: 0, pool: [{ provider: 'openai', model: 'small', purpose: '', note: '' }] });
  const saved = await host.invoke(agent, { action: 'strategy.save', expectedRevision: 1, strategy: { name: 'Fixed', type: 'fixed', models: [{ provider: 'openai', model: 'small' }] } });
  await host.invoke(agent, { action: 'scope.pick', scope: 'session', id: saved.value.management.strategies[0].id, expectedRevision: saved.value.scope.sessionRevision });
  const fixed = await host.invoke(agent, { action: 'route.test', task: 'x' });
  assert.equal(fixed.ok, false);
  assert.match(fixed.error, /只有「按 Agent 自选」策略/);

  const empty = await host.invoke(agent, { action: 'route.test', task: '   ' });
  assert.equal(empty.ok, false);
  assert.match(empty.error, /试运行任务/);
});

test('delegate_with_policy validates its arguments before anything is created', async () => {
  const host = await boot();
  const agent = host.addSession('root');
  const tool = host.registrations.tools.get('delegate_with_policy');
  const exec = { agent, signal: new AbortController().signal };

  await assert.rejects(() => tool.execute({ prompt: 'p', description: 'd', reason: 'r', surprise: 1 }, exec), /未知参数/);
  await assert.rejects(() => tool.execute({ prompt: 'p', description: 'd', reason: 'r', provider: 5 }, exec), /provider 无效/);
  await assert.rejects(() => tool.execute({ prompt: 'p', description: 'd', reason: 'r' }, exec), /尚未启用策略/);

  await host.invoke(agent, { action: 'pool.save', expectedRevision: 0, expectedPoolRevision: 0, pool: [{ provider: 'openai', model: 'small', purpose: '', note: '' }] });
  const saved = await host.invoke(agent, { action: 'strategy.save', expectedRevision: 1, strategy: { name: 'Fixed', type: 'fixed', models: [{ provider: 'openai', model: 'small' }] } });
  await host.invoke(agent, { action: 'scope.pick', scope: 'session', id: saved.value.management.strategies[0].id, expectedRevision: saved.value.scope.sessionRevision });

  const created = await tool.execute({ prompt: 'do it', description: 'label', reason: 'fixed policy', context: 'fresh' }, exec);
  assert.equal(created.provider, 'openai');
  assert.equal(created.model, 'small');
  assert.equal(host.started.length, 1);
  assert.equal(host.started[0].agentOptions.model, 'small');
});

test('the plugin switch off hands the session back to the Host', async () => {
  const host = await boot();
  const agent = host.addSession('root');
  await host.invoke(agent, { action: 'pool.save', expectedRevision: 0, expectedPoolRevision: 0, pool: [{ provider: 'openai', model: 'small', purpose: '', note: '' }] });
  const saved = await host.invoke(agent, { action: 'strategy.save', expectedRevision: 1, strategy: { name: 'A', type: 'fixed', models: [{ provider: 'openai', model: 'small' }] } });
  await host.invoke(agent, { action: 'scope.pick', scope: 'session', id: saved.value.management.strategies[0].id, expectedRevision: saved.value.scope.sessionRevision });
  const afterPick = await host.versions(agent);
  const off = await host.invoke(agent, { action: 'plugin.toggle', expectedRevision: afterPick.session, pluginOn: false });
  assert.equal(off.ok, true, off.error);
  assert.equal(off.value.effective.source, 'off');
  assert.equal(off.value.policy.enabled, false);
  assert.equal(off.value.scope.pluginOn, false);
});

test('the injected context describes the enabled strategy', async () => {
  const host = await boot();
  const agent = host.addSession('root');
  await host.invoke(agent, { action: 'pool.save', expectedRevision: 0, expectedPoolRevision: 0, pool: [{ provider: 'openai', model: 'small', purpose: 'small edits', note: '' }] });
  const saved = await host.invoke(agent, { action: 'strategy.save', expectedRevision: 1, strategy: { name: 'A', type: 'auto', models: [{ provider: 'openai', model: 'small' }], strategyText: 'prefer the small model' } });
  await host.invoke(agent, { action: 'scope.pick', scope: 'session', id: saved.value.management.strategies[0].id, expectedRevision: saved.value.scope.sessionRevision });
  const text = host.registrations.prompt.text({ agent });
  assert.match(text, /子智能体策略 v/);
  assert.match(text, /模式=auto/);
  assert.match(text, /"provider":"openai","model":"small"/);
});

test('an unknown action and a non-JSON request are refused', async () => {
  const host = await boot();
  const agent = host.addSession('root');
  const unknown = await host.invoke(agent, { action: 'nope' });
  assert.equal(unknown.ok, false);
  assert.match(unknown.error, /未知 action/);
  const broken = await host.invoke(agent, '{not json');
  assert.equal(broken.ok, false);
  assert.match(broken.error, /不是合法 JSON/);
  const extra = await host.invoke(agent, { action: 'read', surprise: true });
  assert.equal(extra.ok, false);
  assert.match(extra.error, /未知字段/);
});
