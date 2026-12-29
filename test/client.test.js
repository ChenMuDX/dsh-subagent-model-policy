import test from 'node:test';
import assert from 'node:assert/strict';
import {readFileSync} from 'node:fs';
import vm from 'node:vm';

const source = readFileSync(new URL('../client.js', import.meta.url), 'utf8');
function pureApi() {
  const start = source.indexOf('// @lez-pure-start');
  const end = source.indexOf('// @lez-pure-end');
  assert.ok(start > 0 && end > start, 'pure block markers');
  const block = source.slice(start, end);
  const context = vm.createContext({module: {exports: {}}});
  const exported = 'module.exports = {keyOf, routeLabel, sameRoute, sameRouteSet, poolRemovalImpacts, isStale, '
    + 'assertSnapshotShape, strategyDraftOf, hostCapacity, repoName, templateCandidates, routeUsable, '
    + 'isTemplateText, TEMPLATE_TEXT, STRATEGY_TEMPLATES};';
  vm.runInContext(block + '\n' + exported, context);
  return context.module.exports;
}
function dictionary(name) {
  const match = source.match(new RegExp(`const ${name} = (\\{[\\s\\S]*?\\n    \\});`));
  assert.ok(match, `${name} dictionary`);
  return vm.runInNewContext('(' + match[1] + ')');
}
const en = dictionary('en');
const zh = dictionary('zh');
const t = (key, values = {}) => String(en[key] || key).replace(/\{(\w+)\}/g, (match, name) => values[name] === undefined ? match : String(values[name]));

const A = {provider: 'p', model: 'a'};
const B = {provider: 'p', model: 'b'};
const C = {provider: 'p', model: 'c'};
const key = (route) => JSON.stringify([route.provider, route.model]);
const flat = (value) => String(value).replace(/\s+/g, ' ').trim();
function reasoning(over = {}) {
  return {efforts: [{id: 'low', name: '低'}, {id: 'medium', name: '中'}, {id: 'high', name: '高'}], defaultEffort: 'medium', ...over};
}
function poolEntry(route, over = {}) {
  return {provider: route.provider, model: route.model, purpose: '', note: '', name: route.model.toUpperCase(), authorized: true, available: true, reasoning: reasoning(), ...over};
}
function candidate(route, over = {}) {
  return {provider: route.provider, model: route.model, name: route.model.toUpperCase(), description: '', authorized: true, available: true, reasoning: reasoning(), ...over};
}
function fixedStrategy(route = A, over = {}) {
  return {id: 's1', name: '实现', type: 'fixed', models: [route], fixedProvider: route.provider, fixedModel: route.model, strategyText: '', version: 1, needsAdjust: false, blocked: false, ...over};
}
function autoStrategy(routes = [A], over = {}) {
  return {id: 's2', name: '自选', type: 'auto', models: routes, fixedProvider: '', fixedModel: '', strategyText: '', version: 1, needsAdjust: false, pendingRecovery: false, blocked: false, ...over};
}
function applied(route = A, over = {}) {
  return {
    version: 1, name: '实现', type: 'fixed', models: [route],
    fixedProvider: route.provider, fixedModel: route.model, strategyText: '',
    modelsInfo: [{...route, name: route.model.toUpperCase(), purpose: '用途', note: '说明'}],
    capturedAt: 1, ...over,
  };
}
function defaultValue(route = A, over = {}) {
  return {
    version: 1, name: '实现', type: 'fixed', models: [route], fixedProvider: route.provider, fixedModel: route.model, strategyText: '',
    modelsInfo: [{...route, name: route.model.toUpperCase(), purpose: '用途', note: '说明'}], capturedAt: 1700000000000,
    sourceId: 's1', sourceName: '实现', limits: {maxDepth: 1, maxActive: 2}, ...over,
  };
}
function management(over = {}) {
  return {
    explicit: true,
    strategies: [fixedStrategy()],
    pool: [poolEntry(A)],
    limits: {maxDepth: 1, maxActive: 2},
    active: {strategyId: 's1', appliedAt: 1, snapshot: applied()},
    initialized: null,
    ...over,
  };
}
function snapshot(over = {}) {
  const base = {
    sessionId: 'session-1', revision: 3, canEdit: true, preview: 'v3',
    policy: {enabled: true, mode: 'fixed', models: []},
    management: management(),
    defaultSetting: {revision: 0, snapshot: null, conflict: null, modelConflict: null},
    host: {maxDepth: 2, maxActive: 5, maxActiveKnown: true},
    candidates: [candidate(A)],
    runs: [{id: 'c1', label: 'hello', status: 'admitted', requestedProvider: 'p', requestedModel: 'a', actualProvider: 'p', actualModel: 'a', evidence: 'assistant/message', strategyId: 's1', strategyName: '实现', strategyVersion: 1, version: 3, createdAt: 1700000000000}],
    diagnostics: [], coverage: [],
    // F-66: the scope state. The switch, the two record revisions and the two
    // pointers travel with every snapshot.
    scope: {available: false, applied: false, project: null, reason: '本会话不属于任何已注册工作区，项目级不可用', projectRevision: 0, pluginOn: true, libraryRevision: 3, sessionRevision: 3, sessionStrategyId: 's1', projectStrategyId: ''},
  };
  const result = {...base, ...over};
  result.host = {...base.host, ...(over.host || {})};
  result.defaultSetting = {...base.defaultSetting, ...(over.defaultSetting || {})};
  result.management = {...base.management, ...(over.management || {})};
  result.scope = {...base.scope, ...(over.scope || {})};
  if (!over.effective) {
    // The effective layer is derived the way the Host computes it: off when the
    // plugin switch is off, else the session pointer, else the Host.
    if (result.scope.pluginOn === false) {
      result.effective = {source: 'off', revision: result.revision, strategyId: '', strategyName: '', strategyVersion: result.revision, strategyType: ''};
    } else {
      const activeId = result.management.active?.strategyId || '';
      const strategy = result.management.strategies.find((row) => row.id === activeId);
      result.effective = strategy
        ? {source: 'session', revision: result.revision, strategyId: strategy.id, strategyName: strategy.name, strategyVersion: strategy.version, strategyType: strategy.type}
        : {source: 'host', revision: result.revision, strategyId: '', strategyName: '', strategyVersion: result.revision, strategyType: ''};
    }
  }
  if (!over.scope) result.scope.sessionStrategyId = result.management.active?.strategyId || '';
  return result;
}
function multiSnapshot(over = {}) {
  return snapshot({
    management: management({
      pool: [poolEntry(A)],
      strategies: [fixedStrategy(A)],
      active: {strategyId: 's1', appliedAt: 1, snapshot: applied(A)},
    }),
    candidates: [candidate(A), candidate(B), candidate(C)],
    ...over,
  });
}
// F-74: an empty strategy library with the given pool and candidates, so the
// only thing a new-draft test varies is what the pool holds.
function newDraftSnapshot(pool, candidates) {
  return snapshot({
    management: management({strategies: [], pool, active: null}),
    candidates,
  });
}
// F-74: an empty library offers no strategy to edit, so the session row opens
// the list and the list opens a new draft.
async function openNewDraft(harness) {
  await harness.clickButton('Choose');
  await harness.clickButton('New strategy');
}
// F-74: a save that succeeds, so the submitted body can be read back.
function saveOk() {
  return (body) => body.action === 'strategy.save' ? ok(snapshot({revision: 4})) : undefined;
}
function ok(value) {
  return {ok: true, value: {result: {kind: 'success', text: JSON.stringify(value)}}};
}
function commandError(message, code = '') {
  return {ok: true, value: {result: {kind: 'error', text: JSON.stringify({message, code})}}};
}
function deferred() {
  let resolve;
  let reject;
  const promise = new Promise((res, rej) => { resolve = res; reject = rej; });
  return {promise, resolve, reject};
}
function createServer(initial) {
  let state = initial;
  let handler = null;
  const calls = [];
  async function execute(sessionId, command, args, signal) {
    const split = command.indexOf(' ');
    const name = command.slice(0, split);
    assert.equal(name, '/subagent-policy');
    const body = JSON.parse(command.slice(split + 1));
    const call = {sessionId, body, signal, name};
    calls.push(call);
    if (handler) {
      const result = await handler(body, call, calls);
      if (result !== undefined) return result;
    }
    return ok(state);
  }
  return {
    execute,
    calls,
    get state() { return state; },
    setState(value) { state = value; },
    setHandler(fn) { handler = fn; },
  };
}

function textOf(node) {
  if (node === null || node === undefined || typeof node === 'boolean') return '';
  if (node.kind === 'text') return node.text;
  if (node.kind === 'host' || node.kind === 'group') return node.children.map(textOf).join(' ');
  return '';
}
function sameDeps(left, right) {
  if (left === undefined || right === undefined) return false;
  if (left.length !== right.length) return false;
  return left.every((value, index) => Object.is(value, right[index]));
}

class Harness {
  constructor({
    server, visible = true, tabSignal = null, sessionId = 'session-1', confirmResult = false, clipboard = true,
    global = false, sessionsState = null,
  }) {
    this.server = server;
    this.visible = visible;
    this.tabSignal = tabSignal;
    this.sessionId = sessionId;
    this.global = global;
    this.sessionsState = sessionsState || (sessionId
      ? {ids: [sessionId], byId: {[sessionId]: {id: sessionId, retainedBy: {mainView: 1}}}}
      : {ids: [], byId: {}});
    this.confirmResult = confirmResult;
    this.confirmCalls = [];
    this.clipboardWrites = [];
    this.instances = new Map();
    this.current = null;
    this.latest = null;
    this.mounted = false;
    this.dirty = false;
    this.scheduled = false;
    this.postUnmountUpdates = 0;
    this.idCounter = 0;
    this.clipboard = clipboard;
    this.React = this.createReact();
    this.loadClient();
    this.mount();
  }
  createReact() {
    const harness = this;
    return {
      Fragment: Symbol('Fragment'),
      createElement(type, props, ...children) {
        return {type, props: {...(props || {}), children: children.length <= 1 ? children[0] : children}};
      },
      useState(initial) {
        const {inst, index, slot} = harness.hookSlot('state');
        if (!Object.hasOwn(slot, 'value')) slot.value = typeof initial === 'function' ? initial() : initial;
        const set = (next) => {
          if (!harness.mounted) { harness.postUnmountUpdates += 1; return; }
          const current = inst.slots[index].value;
          const value = typeof next === 'function' ? next(current) : next;
          if (Object.is(value, current)) return;
          inst.slots[index].value = value;
          harness.scheduleRender();
        };
        return [slot.value, set];
      },
      useRef(initial) {
        const {slot} = harness.hookSlot('ref');
        if (!Object.hasOwn(slot, 'value')) slot.value = {current: initial};
        return slot.value;
      },
      useEffect(fn, deps) {
        const {slot} = harness.hookSlot('effect');
        slot.fn = fn;
        slot.deps = deps;
        slot.pending = true;
      },
      useCallback(fn, deps) {
        const {slot} = harness.hookSlot('memo');
        if (!slot.fn || !sameDeps(slot.deps, deps)) {
          slot.fn = fn;
          slot.deps = deps;
        }
        return slot.fn;
      },
      useId() {
        const {slot} = harness.hookSlot('id');
        if (!slot.value) slot.value = 't' + (++harness.idCounter);
        return slot.value;
      },
    };
  }
  loadClient() {
    const harness = this;
    const loaded = {};
    const context = vm.createContext({
      window: {
        __ModuleLoader__: {load(definition) { loaded.definition = definition; }},
        confirm(message) { harness.confirmCalls.push(message); return harness.confirmResult; },
      },
      confirm(message) { harness.confirmCalls.push(message); return harness.confirmResult; },
      document: {getElementById(id) { return harness.findHost((node) => node.props && node.props.id === id) ? {focus() {}} : null; }},
      AbortController,
      // F-67: the status notice clears itself on a timer.
      setTimeout,
      clearTimeout,
      console,
      ...(harness.clipboard ? {navigator: {clipboard: {writeText: async (text) => { harness.clipboardWrites.push(text); }}}} : {}),
    });
    vm.runInContext(source, context);
    const moduleExports = loaded.definition.factory((specifier) => {
      if (specifier === 'react') return harness.React;
      throw new Error(`unexpected require: ${specifier}`);
    });
    let activeSlot = null;
    let tabComponent = null;
    let mainComponent = null;
    let mainRegistration = null;
    const panelRegistrations = [];
    const ctx = {
      locale: {register() { return () => {}; }, bind() { return (name) => name; }},
      effect(fn) { fn(); },
      slots: {
        inject(name, callback) { activeSlot = name; callback(); activeSlot = null; },
        register(_definition, component) {
          if (activeSlot === 'sidebar.right.pane.tab') tabComponent = component;
          if (activeSlot === 'main') { mainComponent = component; mainRegistration = _definition; }
          if (activeSlot === 'sidebar.panellist') panelRegistrations.push({definition: _definition, component});
          return component;
        },
      },
      sidebarRightTabs: {register() { return () => {}; }},
      sidebarRight: {openTab() {}},
      remote: {commands: {execute: (...args) => harness.server.execute(...args)}},
    };
    moduleExports.apply(ctx);
    assert.ok(tabComponent, 'sidebar.right.pane.tab component');
    assert.ok(mainComponent, 'main global panel component');
    this.tabComponent = tabComponent;
    this.mainComponent = mainComponent;
    this.mainRegistration = mainRegistration;
    this.panelRegistrations = panelRegistrations;
    this.component = this.global ? mainComponent : tabComponent;
  }
  mount() {
    this.mounted = true;
    this.root = this.React.createElement(this.component, this.global
      ? {
        t,
        useSessions: (selector) => {
          return typeof selector === 'function' ? selector(this.sessionsState) : this.sessionsState;
        },
      }
      : {
        sessionId: this.sessionId,
        t,
        useTabInfo: () => ({tab: {visible: this.visible, signal: this.tabSignal}}),
      });
    this.render();
  }
  instanceFor(path) {
    let inst = this.instances.get(path);
    if (!inst) {
      inst = {path, slots: [], hookIndex: 0, seen: false};
      this.instances.set(path, inst);
    }
    return inst;
  }
  hookSlot(kind) {
    const inst = this.current;
    assert.ok(inst, 'hook outside render');
    const index = inst.hookIndex++;
    let slot = inst.slots[index];
    if (!slot || slot.kind !== kind) slot = inst.slots[index] = {kind};
    return {inst, index, slot};
  }
  renderNode(node, path) {
    if (node === null || node === undefined || typeof node === 'boolean') return null;
    if (typeof node === 'string' || typeof node === 'number') return {kind: 'text', text: String(node), parent: null};
    if (Array.isArray(node)) {
      const group = {kind: 'group', children: [], parent: null};
      group.children = node.map((child, index) => this.renderNode(child, `${path}.${index}`)).filter(Boolean);
      for (const child of group.children) child.parent = group;
      return group;
    }
    if (node.type === this.React.Fragment) {
      const group = {kind: 'group', children: [], parent: null};
      const children = Array.isArray(node.props.children) ? node.props.children : [node.props.children];
      group.children = children.map((child, index) => this.renderNode(child, `${path}.${index}`)).filter(Boolean);
      for (const child of group.children) child.parent = group;
      return group;
    }
    if (typeof node.type === 'function') return this.renderComponent(node.type, node.props, path);
    const host = {kind: 'host', type: node.type, props: node.props || {}, children: [], parent: null};
    const children = node.props && node.props.children;
    const list = Array.isArray(children) ? children : [children];
    host.children = list.map((child, index) => this.renderNode(child, `${path}.${index}`)).filter(Boolean);
    for (const child of host.children) child.parent = host;
    return host;
  }
  renderComponent(type, props, path) {
    const inst = this.instanceFor(path);
    inst.seen = true;
    inst.hookIndex = 0;
    const previous = this.current;
    this.current = inst;
    let output;
    try {
      output = type(props || {});
    } finally {
      this.current = previous;
    }
    return this.renderNode(output, `${path}>`);
  }
  render() {
    if (!this.mounted) return;
    this.dirty = false;
    for (const inst of this.instances.values()) inst.seen = false;
    this.latest = this.renderNode(this.root, 'root');
    for (const [path, inst] of [...this.instances]) {
      if (!inst.seen) {
        this.cleanupInstance(inst);
        this.instances.delete(path);
      } else {
        this.commitEffects(inst);
      }
    }
  }
  commitEffects(inst) {
    for (const slot of inst.slots) {
      if (!slot || slot.kind !== 'effect' || !slot.pending) continue;
      slot.pending = false;
      if (!slot.prev || !sameDeps(slot.prev.deps, slot.deps)) {
        if (slot.prev && slot.prev.cleanup) slot.prev.cleanup();
        const cleanup = slot.fn();
        slot.prev = {deps: slot.deps, cleanup: typeof cleanup === 'function' ? cleanup : undefined};
      }
    }
  }
  cleanupInstance(inst) {
    for (const slot of inst.slots) {
      if (slot && slot.kind === 'effect' && slot.prev && slot.prev.cleanup) slot.prev.cleanup();
    }
  }
  scheduleRender() {
    if (!this.mounted) return;
    this.dirty = true;
    if (this.scheduled) return;
    this.scheduled = true;
    queueMicrotask(() => {
      this.scheduled = false;
      if (this.mounted && this.dirty) this.render();
    });
  }
  async settle(rounds = 8) {
    let quiet = 0;
    for (let index = 0; index < rounds && quiet < 3; index += 1) {
      await new Promise((resolve) => setImmediate(resolve));
      if (this.dirty) {
        this.render();
        quiet = 0;
      } else {
        quiet += 1;
      }
    }
  }
  unmount() {
    if (!this.mounted) return;
    this.mounted = false;
    for (const inst of this.instances.values()) this.cleanupInstance(inst);
    this.instances.clear();
  }
  hostNodes() {
    const nodes = [];
    const walk = (node) => {
      if (!node) return;
      if (node.kind === 'host') nodes.push(node);
      if (node.children) node.children.forEach(walk);
    };
    walk(this.latest);
    return nodes;
  }
  findHost(predicate) {
    return this.hostNodes().find(predicate) || null;
  }
  text() {
    return textOf(this.latest);
  }
  flatText() {
    return flat(this.text());
  }
  count(needle) {
    return this.text().split(needle).length - 1;
  }
  button(label) {
    const buttons = this.hostNodes().filter((node) => node.type === 'button');
    return buttons.find((node) => textOf(node).trim() === label || node.props['aria-label'] === label)
      || buttons.find((node) => textOf(node).includes(label))
      || null;
  }
  requireButton(label) {
    const node = this.button(label);
    assert.ok(node, `button not found: ${label}`);
    return node;
  }
  disabled(label) {
    return Boolean(this.requireButton(label).props.disabled);
  }
  // F-66: the pick list. Each row is the pick action of one strategy.
  pickRows() {
    return this.hostNodes().filter((node) => node.type === 'button'
      && typeof node.props.className === 'string' && node.props.className.split(/\s+/).includes('lezsp-pick-entry'));
  }
  pickRow(name) {
    return this.pickRows().find((node) => flat(textOf(node)).includes(name)) || null;
  }
  async clickPickRow(name) {
    const node = this.pickRow(name);
    assert.ok(node, `pick row not found: ${name}`);
    assert.ok(!node.props.disabled, `pick row is disabled: ${name}`);
    node.props.onClick({preventDefault() {}, stopPropagation() {}});
    await this.settle();
  }
  descendants(node, out = []) {
    if (!node) return out;
    for (const child of node.children || []) {
      out.push(child);
      this.descendants(child, out);
    }
    return out;
  }
  // F-66: the scope row of the home page and the button that opens its list.
  scopeRow(scope) {
    const label = scope === 'session' ? 'This session' : 'Project';
    return this.sections('lezsp-scope-row').find((row) => flat(textOf(row)).includes(label)) || null;
  }
  scopeButton(scope) {
    const row = this.scopeRow(scope);
    if (!row) return null;
    // F-67: the row also carries the stop action, so the list button is the
    // one marked `lezsp-scope-open`.
    return this.descendants(row).find((node) => node.type === 'button' && typeof node.props.className === 'string' && node.props.className.split(/\s+/).includes('lezsp-scope-open')) || null;
  }
  // F-67: the action that releases this layer's own choice.
  scopeStop(scope) {
    const row = this.scopeRow(scope);
    if (!row) return null;
    return this.descendants(row).find((node) => node.type === 'button' && typeof node.props.className === 'string' && node.props.className.split(/\s+/).includes('lezsp-quiet')) || null;
  }
  closest(node, type) {
    let current = node;
    while (current) {
      if (current.type === type) return current;
      current = current.parent;
    }
    return null;
  }
  async clickButton(label) {
    const node = this.requireButton(label);
    assert.ok(!node.props.disabled, `button is disabled: ${label}`);
    if (node.props.type === 'submit') {
      const form = this.closest(node, 'form');
      assert.ok(form && form.props.onSubmit, `no form for submit button: ${label}`);
      form.props.onSubmit({preventDefault() {}});
    } else if (node.props.onClick) {
      node.props.onClick({preventDefault() {}, stopPropagation() {}});
    }
    await this.settle();
  }
  input(suffix) {
    return this.findHost((node) => (node.type === 'input' || node.type === 'textarea' || node.type === 'select')
      && String(node.props.id || '').endsWith(`-${suffix}`));
  }
  requireInput(suffix) {
    const node = this.input(suffix);
    assert.ok(node, `input not found: ${suffix}`);
    return node;
  }
  value(suffix) {
    return this.requireInput(suffix).props.value;
  }
  async setInput(suffix, value) {
    const node = this.requireInput(suffix);
    assert.ok(!node.props.disabled, `input is disabled: ${suffix}`);
    node.props.onChange({target: {value}});
    await this.settle();
  }
  control(aria) {
    return this.findHost((node) => (node.type === 'input' || node.type === 'button') && node.props['aria-label'] === aria);
  }
  async checkControl(aria, checked = true) {
    const node = this.control(aria);
    assert.ok(node, `control not found: ${aria}`);
    node.props.onChange({target: {checked}, stopPropagation() {}});
    await this.settle();
  }
  switchBox(suffix) {
    return this.findHost((node) => node.type === 'input' && String(node.props.id || '').endsWith(`-${suffix}`));
  }
  async toggleSwitch(suffix, checked) {
    const node = this.switchBox(suffix);
    assert.ok(node, `switch not found: ${suffix}`);
    assert.ok(!node.props.disabled, `switch is disabled: ${suffix}`);
    node.props.onChange({target: {checked}});
    await this.settle();
  }
  banner() {
    return this.findHost((node) => node.props && typeof node.props.className === 'string' && node.props.className.split(/\s+/).includes('lezsp-banner'));
  }
  bannerText() {
    const node = this.banner();
    return node ? textOf(node) : '';
  }
  banners() {
    return this.hostNodes().filter((node) => node.props && typeof node.props.className === 'string' && node.props.className.split(/\s+/).includes('lezsp-banner'));
  }
  byClass(className) {
    return this.findHost((node) => node.props && typeof node.props.className === 'string' && node.props.className.split(/\s+/).includes(className));
  }
  sections(className) {
    return this.hostNodes().filter((node) => node.type === 'section' && typeof node.props?.className === 'string' && node.props.className.split(/\s+/).includes(className));
  }
}

async function mount(snapshotValue, over = {}) {
  const server = over.server || createServer(snapshotValue);
  if (over.handler) server.setHandler(over.handler);
  const harness = new Harness({server, ...over});
  await harness.settle();
  return {server, harness};
}
// F-76: the global layer shares one snapshot with the session panel. These
// helpers keep the synthetic global strategy shaped like the Host's contract.
function globalStrategy(over = {}) {
  return {
    id: 'g1', name: '全局兜底', type: 'auto', models: [A, B], fixedProvider: '', fixedModel: '',
    strategyText: '按能力卡选择', routingDefault: B, version: 1, enabled: true, ...over,
  };
}
function globalSnapshot(over = {}) {
  return snapshot({
    globalStrategy: null, globalStrategies: [], globalActiveStrategyId: '', globalEnabled: false,
    globalRevision: 1, ...over,
  });
}
async function mountGlobal(snapshotValue, over = {}) {
  const server = over.server || createServer(snapshotValue);
  if (over.handler) server.setHandler(over.handler);
  const harness = new Harness({server, ...over, global: true});
  await harness.settle();
  return {server, harness};
}

test('client snapshot guard accepts the current host shape', () => {
  const {assertSnapshotShape} = pureApi();
  assert.equal(assertSnapshotShape(snapshot(), 'session-1').revision, 3);
  assert.equal(assertSnapshotShape(snapshot({host: {maxDepth: 2, maxActive: null, maxActiveKnown: false}}), 'session-1').host.maxActiveKnown, false);
  assert.equal(assertSnapshotShape(snapshot({host: {maxDepth: 2, maxActive: 5, maxActiveKnown: true, maxActiveReason: null}}), 'session-1').host.maxActive, 5);
  const metadata = {version: '0.3.0', repository: 'https://github.com/ChenMuDX/dsh-subagent-model-policy'};
  assert.equal(assertSnapshotShape(snapshot(metadata), 'session-1').version, '0.3.0');
  assert.equal(assertSnapshotShape(snapshot(metadata), 'session-1').repository, metadata.repository);
  // F-66: the scope view fields the panel reads.
  const scope = assertSnapshotShape(snapshot(), 'session-1').scope;
  assert.equal(scope.pluginOn, true);
  assert.equal(scope.libraryRevision, 3);
  assert.equal(scope.sessionRevision, 3);
  assert.equal(scope.sessionStrategyId, 's1');
  assert.equal(scope.projectStrategyId, '');
  assert.equal(assertSnapshotShape(snapshot(), 'session-1').effective.source, 'session');
});

test('client snapshot guard rejects stale sessions and malformed payloads', () => {
  const {assertSnapshotShape} = pureApi();
  assert.throws(() => assertSnapshotShape(snapshot({sessionId: 'other'}), 'session-1'), (error) => error.code === 'staleResponse');
  const brokenCases = {
    'missing policy': snapshot({policy: null}),
    'missing management': {...snapshot(), management: null},
    'bad strategy type': snapshot({management: {...snapshot().management, strategies: [{id: 's1', name: 'x', type: 'bad', models: [], version: 1}]}}),
    'missing host capacity fields': {...snapshot(), host: {maxDepth: 2}},
    'known host capacity without a number': snapshot({host: {maxDepth: 2, maxActive: null, maxActiveKnown: true}}),
    'unknown host capacity with a number': snapshot({host: {maxDepth: 2, maxActive: 5, maxActiveKnown: false}}),
    'missing default revision': {...snapshot(), defaultSetting: {revision: 0}},
    'bad candidate': snapshot({candidates: [{provider: 'p'}]}),
    'non-string package version': snapshot({version: 3}),
    'non-https repository': snapshot({repository: 'git@github.com:ChenMuDX/dsh-subagent-model-policy.git'}),
    'scope is not an object': {...snapshot(), scope: 'bad'},
    'pluginOn is not a boolean': snapshot({scope: {pluginOn: 'yes'}}),
    'libraryRevision is negative': snapshot({scope: {libraryRevision: -1}}),
    'sessionStrategyId is not a string': snapshot({scope: {sessionStrategyId: 3}}),
    'effective source is unknown': {...snapshot(), effective: {source: 'bad'}},
  };
  for (const [name, broken] of Object.entries(brokenCases)) assert.throws(() => assertSnapshotShape(broken, 'session-1'), /bad-snapshot/, name);
});

test('client host capacity helper distinguishes known, unknown and zero ceilings', () => {
  const {hostCapacity} = pureApi();
  assert.deepEqual({...hostCapacity({maxDepth: 2, maxActive: 5, maxActiveKnown: true})}, {known: true, raw: 5, ceiling: 5, reason: '', canSave: true});
  assert.deepEqual({...hostCapacity({maxDepth: 2, maxActive: null, maxActiveKnown: false, maxActiveReason: 'settings api missing'})}, {known: false, raw: null, ceiling: 32, reason: 'settings api missing', canSave: false});
  assert.deepEqual({...hostCapacity({maxDepth: 2, maxActive: 0, maxActiveKnown: true})}, {known: true, raw: 0, ceiling: 0, reason: '', canSave: false});
  assert.deepEqual({...hostCapacity({maxDepth: 2, maxActive: 80, maxActiveKnown: true})}, {known: true, raw: 80, ceiling: 32, reason: '', canSave: true});
});

test('repoName parses the GitHub repository URL', () => {
  const {repoName} = pureApi();
  assert.equal(repoName('https://github.com/ChenMuDX/dsh-subagent-model-policy'), 'ChenMuDX/dsh-subagent-model-policy');
  assert.equal(repoName('https://github.com/ChenMuDX/dsh-subagent-model-policy/'), 'ChenMuDX/dsh-subagent-model-policy');
  assert.equal(repoName('https://example.com/x/y'), '');
  assert.equal(repoName(undefined), '');
});

test('route helpers compare exact providers and models', () => {
  const {keyOf, routeLabel, sameRoute, sameRouteSet} = pureApi();
  assert.equal(keyOf({provider: 'p', model: 'a'}), JSON.stringify(['p', 'a']));
  assert.equal(routeLabel({provider: 'p', model: 'a'}), 'p/a');
  assert.equal(routeLabel({}), '');
  assert.equal(sameRoute({provider: 'p', model: 'a'}, {provider: 'p', model: 'a'}), true);
  assert.equal(sameRoute({provider: 'p', model: 'a'}, {provider: 'p', model: 'b'}), false);
  assert.equal(sameRouteSet(new Set(['x', 'y']), ['y', 'x']), true);
  assert.equal(sameRouteSet(new Set(['x']), ['x', 'y']), false);
});

test('stale response guard rejects older generations', () => {
  const {isStale} = pureApi();
  assert.equal(isStale(2, 2, true), false);
  assert.equal(isStale(1, 2, true), true);
  assert.equal(isStale(2, 2, false), true);
});

test('strategy drafts convert legacy inherit to exactly one fixed target', () => {
  const {strategyDraftOf} = pureApi();
  const a = {provider: 'p', model: 'a'};
  const b = {provider: 'p', model: 'b'};
  let draft = strategyDraftOf({id: 'legacy-inherit', name: '旧版', type: 'inherit', models: [a, b], strategyText: '说明', version: 1});
  assert.equal(draft.type, 'fixed');
  assert.equal(draft.converting, true);
  assert.equal(draft.models.size, 1);
  assert.equal(draft.fixedRoute, JSON.stringify(['p', 'a']));
  draft = strategyDraftOf({id: 's', name: 'S', type: 'auto', models: [a, b], fixedProvider: '', fixedModel: '', strategyText: '', version: 1});
  assert.equal(draft.type, 'auto');
  assert.equal(draft.models.size, 2);
  assert.equal(draft.fixedRoute, JSON.stringify(['p', 'a']));
  draft = strategyDraftOf({id: 'f', name: 'F', type: 'fixed', models: [b], fixedProvider: 'p', fixedModel: 'b', strategyText: '', version: 1});
  assert.equal(draft.models.size, 1);
  assert.equal(draft.fixedRoute, JSON.stringify(['p', 'b']));
  draft = strategyDraftOf(null);
  assert.equal(draft.type, 'fixed');
  assert.equal(draft.models.size, 0);
  assert.equal(draft.id, null);
});

test('F-54: a draft keeps the fallback route, and only an auto draft can carry one', () => {
  const {strategyDraftOf} = pureApi();
  const a = {provider: 'p', model: 'a'};
  const b = {provider: 'p', model: 'b'};
  const auto = strategyDraftOf({id: 's', name: 'S', type: 'auto', models: [a, b], fixedProvider: '', fixedModel: '', strategyText: '按能力卡选', routingDefault: b, version: 1});
  assert.equal(auto.routingDefault, JSON.stringify(['p', 'b']));
  assert.equal(auto.strategyText, '按能力卡选');
  // A fixed strategy never carries a fallback route.
  const fixed = strategyDraftOf({id: 'f', name: 'F', type: 'fixed', models: [b], fixedProvider: 'p', fixedModel: 'b', strategyText: '', routingDefault: b, version: 1});
  assert.equal(fixed.routingDefault, '');
  // A draft without one starts empty.
  assert.equal(strategyDraftOf({id: 's2', name: 'T', type: 'auto', models: [a], version: 1}).routingDefault, '');
});

test('F-56: a new draft pre-fills a typed default name and follows an unrenamed type switch', () => {
  const {strategyDraftOf} = pureApi();
  const a = {provider: 'p', model: 'a'};
  const b = {provider: 'p', model: 'b'};
  // Two saved fixed strategies and one auto: next fixed = 固-3, next auto = 灵-2.
  const snap = {management: {strategies: [
    {id: 's1', name: '固-1', type: 'fixed', models: [a], version: 1},
    {id: 's2', name: '固-2', type: 'fixed', models: [a], version: 1},
    {id: 's3', name: '灵-1', type: 'auto', models: [a, b], version: 1},
  ]}};
  const draft = strategyDraftOf(null, snap);
  assert.equal(draft.name, '固-3');
  assert.equal(draft.lastAutoName, '固-3');
  // Editing an existing strategy keeps its name and never sets lastAutoName.
  const edit = strategyDraftOf(snap.management.strategies[0], snap);
  assert.equal(edit.name, '固-1');
  assert.equal(edit.lastAutoName, '');
  // Taken names are skipped: a strategy named 固-3 pushes the default to 固-4.
  const withGap = {management: {strategies: [...snap.management.strategies, {id: 's4', name: '固-3', type: 'fixed', models: [a], version: 1}]}};
  assert.equal(strategyDraftOf(null, withGap).name, '固-4');
});

test('F-59: poolRemovalImpacts reads the lost references from before and the outcome from after', () => {
  const {poolRemovalImpacts} = pureApi();
  // The helper runs inside the client's vm realm: round-trip the result so the
  // nested arrays compare against host literals.
  const plain = (value) => JSON.parse(JSON.stringify(value));
  // The Host prunes every strategy to the new pool in the same write, so the
  // `after` rows no longer carry the removed route: what a strategy lost is
  // read from `before`, and whether it can still run is the Host's `blocked`.
  const before = snapshot({
    management: management({
      pool: [poolEntry(A), poolEntry(B)],
      strategies: [fixedStrategy(A), autoStrategy([A, B])],
      active: {strategyId: 's1', appliedAt: 1, snapshot: applied(A)},
    }),
  });
  // The fixed target left the pool: the row keeps its place without models and
  // the Host reports it as blocked.
  const stopped = snapshot({
    management: management({
      pool: [poolEntry(B)],
      strategies: [
        fixedStrategy(A, {models: [], fixedProvider: '', fixedModel: '', blocked: true}),
        autoStrategy([B]),
      ],
      active: null,
    }),
  });
  assert.deepEqual(plain(poolRemovalImpacts(before, stopped)), {
    affected: [{name: '实现', blocked: true}, {name: '自选', blocked: false}], total: 2,
  });
  // Only the auto strategy referenced the removed model: it narrowed.
  const narrowed = snapshot({
    management: management({
      pool: [poolEntry(A)],
      strategies: [fixedStrategy(A), autoStrategy([A])],
      active: {strategyId: 's1', appliedAt: 1, snapshot: applied(A)},
    }),
  });
  assert.deepEqual(plain(poolRemovalImpacts(before, narrowed)), {affected: [{name: '自选', blocked: false}], total: 1});
  // Nothing was removed, and a removal no strategy referenced is no impact.
  const untouched = snapshot({management: management({pool: [poolEntry(A), poolEntry(B)], strategies: [fixedStrategy(A), autoStrategy([A, B])]})});
  assert.deepEqual(plain(poolRemovalImpacts(before, untouched)), {affected: [], total: 0});
  // A removed model no strategy referenced is no impact at all.
  const noRefBefore = snapshot({
    management: management({pool: [poolEntry(A), poolEntry(B)], strategies: [fixedStrategy(A), autoStrategy([A])]}),
  });
  const unreferenced = snapshot({
    management: management({pool: [poolEntry(A)], strategies: [fixedStrategy(A), autoStrategy([A])]}),
  });
  assert.deepEqual(plain(poolRemovalImpacts(noRefBefore, unreferenced)), {affected: [], total: 0});
  // A fixed strategy whose target left the pool while its model list did not
  // carry it still cannot run: the Host's `blocked` flag is the outcome.
  const targetOnly = snapshot({management: management({pool: [poolEntry(A), poolEntry(B)], strategies: [fixedStrategy(B, {models: [C], fixedProvider: 'p', fixedModel: 'b', blocked: false})]})});
  const targetGone = snapshot({management: management({pool: [poolEntry(A)], strategies: [fixedStrategy(B, {models: [C], fixedProvider: '', fixedModel: '', blocked: true})]})});
  assert.deepEqual(plain(poolRemovalImpacts(targetOnly, targetGone)), {affected: [{name: '实现', blocked: true}], total: 1});
  const missing = poolRemovalImpacts(null, snapshot());
  assert.deepEqual(plain(missing), {affected: [], total: 0});
});

test('client dictionaries keep identical keys and every used literal key exists', () => {
  assert.deepEqual(Object.keys(en).sort(), Object.keys(zh).sort());
  for (const [name, value] of Object.entries(en)) assert.ok(typeof value === 'string' && value.length > 0, `en.${name}`);
  for (const [name, value] of Object.entries(zh)) assert.ok(typeof value === 'string' && value.length > 0, `zh.${name}`);
  // Every dictionary key the panel asks for, in any call shape. In a
  // conditional call only the result arms are dictionary keys; the condition
  // side compares a value (a strategy type, a page name).
  const used = new Set();
  for (const match of source.matchAll(/\b(?:t|translate)\(([^()]*)\)/g)) {
    const argument = match[1];
    const direct = argument.match(/^'([A-Za-z][A-Za-z0-9_]*)'$/);
    if (direct) { used.add(direct[1]); continue; }
    for (const arm of argument.matchAll(/\?\s*'([A-Za-z][A-Za-z0-9_]*)'\s*:\s*'([A-Za-z][A-Za-z0-9_]*)'/g)) {
      used.add(arm[1]);
      used.add(arm[2]);
    }
  }
  assert.ok(used.size > 80, `literal keys found: ${used.size}`);
  for (const name of used) {
    assert.ok(Object.hasOwn(en, name), `missing en key: ${name}`);
    assert.ok(Object.hasOwn(zh, name), `missing zh key: ${name}`);
  }
  // The two dictionaries fill the same placeholders. A key that lost a
  // placeholder in one language shows the raw "{name}" to the user.
  const placeholders = (text) => [...String(text).matchAll(/\{(\w+)\}/g)].map((match) => match[1]).sort();
  for (const [name, value] of Object.entries(en)) {
    assert.deepEqual(placeholders(value), placeholders(zh[name]), `placeholder mismatch for ${name}`);
  }
});

test('client CSS uses only published alias theme tokens and keeps a narrow nav', () => {
  const css = source.match(/const CSS = `([\s\S]*?)`;/);
  assert.ok(css, 'CSS block');
  const tokens = new Set([...css[1].matchAll(/var\((--dsw-[a-z0-9-]+)/g)].map((match) => match[1]));
  assert.ok(tokens.size > 5, 'theme tokens');
  for (const token of tokens) assert.match(token, /^--dsw-alias-/, `non-alias token: ${token}`);
  assert.ok(!css[1].includes('--proto-'), 'prototype variables leaked');
  assert.match(css[1], /\.lezsp-nav\{display:flex/);
  assert.match(css[1], /\.lezsp-nav button\{[^}]*min-width:0/);
  assert.match(css[1], /@media\(max-width:420px\)/);
});

test('client keeps drafts per session and contains no prototype fixture data or HTML shell', () => {
  assert.match(source, /key: props\.sessionId/);
  for (const marker of ['BASE_MODELS', 'demoMaxActive', 'simulatedNewSession', '模拟新会话', 'buildInitialState', '状态：示例']) {
    assert.ok(!source.includes(marker), `prototype marker leaked into client: ${marker}`);
  }
  assert.ok(!/<html|<iframe|createElement\('iframe'/.test(source), 'no HTML shell or iframe');
});

test('interactive harness exposes exactly the three confirmed pages', async () => {
  const {harness} = await mount(snapshot());
  const nav = harness.hostNodes().find((node) => node.type === 'nav');
  assert.ok(nav, 'navigation exists');
  assert.equal(nav.props['aria-label'], 'Policy management pages');
  assert.ok(harness.flatText().includes('Plugin'));
  assert.equal(harness.button('Strategy').props['aria-current'], 'page');
  await harness.clickButton('Model pool');
  assert.ok(harness.flatText().includes('Used by this session only.'));
  await harness.clickButton('Insights');
  assert.ok(harness.text().includes('hello'));
  assert.ok(harness.text().includes('assistant/message'));
  await harness.clickButton('Strategy');
  assert.ok(harness.flatText().includes('Plugin'));
});

test('header shows the version badge and GitHub link from the snapshot on every page', async () => {
  const repository = 'https://github.com/ChenMuDX/dsh-subagent-model-policy';
  const {harness} = await mount(snapshot({version: '0.3.0', repository}));
  const version = harness.byClass('lezsp-version-badge');
  assert.ok(version, 'version badge');
  assert.equal(flat(textOf(version)), '0.3.0');
  assert.equal(version.props['aria-label'], 'Package version: 0.3.0');
  const link = harness.byClass('lezsp-repo-link');
  assert.ok(link, 'GitHub link');
  assert.equal(link.type, 'a');
  assert.equal(flat(textOf(link)), 'GitHub');
  assert.equal(link.props.href, repository);
  assert.equal(link.props.target, '_blank');
  assert.equal(link.props.rel, 'noopener noreferrer');
  assert.equal(link.props['aria-label'], 'GitHub repository: ChenMuDX/dsh-subagent-model-policy (opens in a new tab)');
  assert.equal(zh.versionLabel, '包版本号：{version}');
  assert.equal(zh.repoLinkLabel, 'GitHub 仓库：{repo}（在新标签页打开）');
  for (const page of ['Model pool', 'Insights', 'Strategy']) {
    await harness.clickButton(page);
    assert.ok(harness.byClass('lezsp-version-badge'), `version badge on ${page}`);
    assert.ok(harness.byClass('lezsp-repo-link'), `GitHub link on ${page}`);
  }
});

test('header omits package metadata the snapshot does not carry', async () => {
  const {harness} = await mount(snapshot());
  assert.equal(harness.byClass('lezsp-version-badge'), null);
  assert.equal(harness.byClass('lezsp-repo-link'), null);
  assert.ok(!harness.text().includes('GitHub'), 'no GitHub link without a repository');
  const versionOnly = await mount(snapshot({version: '0.3.0'}));
  assert.ok(versionOnly.harness.byClass('lezsp-version-badge'));
  assert.equal(versionOnly.harness.byClass('lezsp-repo-link'), null);
  const repoOnly = await mount(snapshot({repository: 'https://github.com/ChenMuDX/dsh-subagent-model-policy'}));
  assert.equal(repoOnly.harness.byClass('lezsp-version-badge'), null);
  assert.ok(repoOnly.harness.byClass('lezsp-repo-link'));
});

test('the home page shows the effective strategy, the two scope rows and the plugin switch', async () => {
  const {harness} = await mount(snapshot());
  // The effective strategy is a link into its editor; the header only says
  // what is in effect and carries no layer tag any more.
  assert.ok(harness.control('Edit strategy: 实现'), 'the effective strategy name is a link');
  assert.ok(harness.byClass('lezsp-result-cap'), 'the header names what is in effect');
  assert.ok(!harness.flatText().includes('This session only'), 'the layer tag moved to the deciding row');
  // Two scope rows: the session pointer and the project row.
  assert.ok(harness.flatText().includes('No registered workspace'));
  assert.ok(harness.switchBox('policyToggle').props.checked, 'the plugin switch is on');
  assert.ok(harness.flatText().includes('This plugin configures subagent model selection.'));
  assert.ok(harness.flatText().includes('Concurrency and recursion: follow the Host settings.'));
  // The deciding layer's row is the only one marked, by the bar and in words.
  const litRows = harness.sections('lezsp-scope-row').filter((row) => String(row.props.className).split(/\s+/).includes('on'));
  assert.equal(litRows.length, 1, 'exactly one row is highlighted');
  assert.ok(flat(textOf(litRows[0])).includes('This session'));
  assert.ok(flat(textOf(litRows[0])).includes('In effect'), 'the deciding row says so');
  const chips = harness.hostNodes().filter((node) => typeof node.props?.className === 'string' && node.props.className.split(/\s+/).includes('lezsp-chip'));
  assert.equal(chips.length, 1, 'the home page marks the deciding layer only');
  assert.ok(!harness.flatText().includes('Active'), 'the highlight replaces the Active tag');
  // F-67: the row names its models by model id, not by the display name of
  // the ability card.
  const models = harness.byClass('lezsp-value-models');
  assert.ok(models, 'the deciding row lists its models');
  assert.equal(flat(textOf(models)), 'a');
  assert.ok(!harness.flatText().includes(' A '), 'the display name is not used on the home page');
});

test('the home page keeps the list action and the stop action per scope row', async () => {
  const project = {id: 'w1', path: 'G:/project', title: 'demo'};
  const {harness} = await mount(snapshot({
    management: management({strategies: [fixedStrategy(A)], pool: [poolEntry(A)]}),
    candidates: [candidate(A)],
    scope: {available: true, applied: true, project, reason: '', projectRevision: 2, libraryRevision: 4, sessionRevision: 6, sessionStrategyId: 's1', projectStrategyId: 's1', effectiveScope: 'session'},
  }));
  // F-66: the home page only opens the list of a layer. The pick, and the
  // handover of the decision when both layers point at the same strategy, both
  // happen in that list.
  assert.equal(harness.button('Follow the project'), null, 'the session row drops no pointer');
  assert.equal(harness.button('No session-specific choice'), null);
  assert.equal(harness.button('No project default'), null, 'the project row drops no pointer');
  assert.equal(harness.button('Make the project effective'), null, 'the deciding layer is not switched from the home page');
  assert.equal(harness.button('Make this session effective'), null);
  const rows = harness.sections('lezsp-scope-row');
  assert.equal(rows.length, 2, 'the two scope rows');
  for (const scope of ['session', 'project']) {
    const row = harness.scopeRow(scope);
    assert.ok(row, `the ${scope} row`);
    const buttons = harness.descendants(row).filter((node) => node.type === 'button');
    // F-67: a row that points at a strategy carries two actions — releasing
    // its own choice and opening its list.
    assert.equal(buttons.length, 2, `the ${scope} row carries the stop and the list action`);
    assert.ok(harness.scopeStop(scope), `the ${scope} row can release its own choice`);
    assert.ok(harness.scopeButton(scope), `the ${scope} row can open its list`);
  }
  assert.ok(harness.scopeButton('session').props.disabled === false, 'the session list can be opened');
  assert.ok(harness.scopeButton('project').props.disabled === false, 'the project list can be opened');
  // A row without a pointer carries the list action only.
  const empty = await mount(snapshot({
    management: management({strategies: [fixedStrategy(A)], pool: [poolEntry(A)], active: null}),
    candidates: [candidate(A)],
    scope: {available: true, applied: false, project, reason: '', projectRevision: 2, libraryRevision: 4, sessionRevision: 6, sessionStrategyId: '', projectStrategyId: '', effectiveScope: 'session'},
  }));
  assert.equal(empty.harness.scopeStop('session'), null);
  assert.equal(empty.harness.scopeStop('project'), null);
  assert.equal(empty.harness.descendants(empty.harness.scopeRow('session')).filter((node) => node.type === 'button').length, 1);
});

test('the project row shows the name and models on one line and the path on its own line', async () => {
  const base = {available: true, applied: true, reason: '', projectRevision: 2, libraryRevision: 4, sessionRevision: 6, sessionStrategyId: 's1', projectStrategyId: 's1', effectiveScope: 'session'};
  const row = async (project) => {
    const {harness} = await mount(snapshot({
      management: management({strategies: [fixedStrategy(A)], pool: [poolEntry(A)]}),
      candidates: [candidate(A)],
      scope: {...base, project},
    }));
    const section = harness.scopeRow('project');
    const classed = (className) => harness.descendants(section)
      .find((node) => typeof node.props?.className === 'string' && node.props.className.split(/\s+/).includes(className)) || null;
    return {
      text: flat(textOf(section)),
      name: flat(textOf(classed('lezsp-value-name'))),
      models: flat(textOf(classed('lezsp-value-models'))),
      path: classed('lezsp-value-path') ? flat(textOf(classed('lezsp-value-path'))) : '',
    };
  };
  const multi = await row({id: 'w1', title: 'demo', path: 'G:/project', paths: ['G:/project', 'G:/shared', 'G:/docs']});
  assert.equal(multi.name, 'demo · 实现', 'the project name and strategy stay on the value line');
  assert.equal(multi.models, 'a', 'the models follow the strategy on the same line');
  assert.equal(multi.path, 'G:/project · +2 more folders', 'the path and folder count are their own line');
  assert.ok(multi.text.includes('demo · 实现 a G:/project · +2 more folders'), multi.text);
  const single = await row({id: 'w1', title: 'demo', path: 'G:/project', paths: ['G:/project']});
  assert.equal(single.name, 'demo · 实现');
  assert.equal(single.path, 'G:/project');
  assert.ok(!single.text.includes('+'), 'a single folder carries no extra count');
  for (const project of [
    {id: 'w1', title: 'demo', path: 'G:/project', paths: []},
    {id: 'w1', title: 'demo', path: '', paths: ['G:/project']},
  ]) {
    const missing = await row(project);
    assert.equal(missing.name, 'demo · 实现', missing.text);
    assert.equal(missing.path, '', 'an unreadable directory adds no path line');
    assert.ok(!missing.text.includes('G:/project'), 'an unreadable directory adds no path text');
    assert.ok(!missing.text.includes('+'), 'an unreadable directory adds no extra count');
  }
});

test('the pick list marks the decided entry, keeps the diagnostics and edits on its own', async () => {
  const strategies = [fixedStrategy(A), fixedStrategy(B, {id: 's2', name: '备用'})];
  const {harness} = await mount(snapshot({
    management: management({strategies, pool: [poolEntry(A), poolEntry(B)]}),
    candidates: [candidate(A), candidate(B)],
  }));
  await harness.clickButton('Change');
  assert.ok(harness.flatText().includes('Choose a strategy for this session'));
  assert.ok(harness.flatText().includes('Fixed model · A'));
  assert.ok(harness.flatText().includes('Fixed model · B'));
  // F-66: the list names the strategy and its models. The normal state is not
  // spelled out again, and the shared-library caption is gone.
  assert.ok(!harness.flatText().includes('Used by this session'), 'the normal state is not a line of its own');
  assert.ok(!harness.flatText().includes('Unused'));
  assert.ok(!harness.flatText().includes('The strategy library is visible to this session only.'), 'the list carries no caption');
  // One row per strategy, and the row itself is the pick action.
  const rows = harness.pickRows();
  assert.equal(rows.length, 2, 'one pick row per strategy');
  assert.equal(harness.pickRow('实现').props['aria-pressed'], true, 'the decided entry is marked');
  assert.equal(harness.pickRow('备用').props['aria-pressed'], false, 'the other entry is not');
  const marker = harness.byClass('lezsp-pick-mark');
  assert.ok(marker, 'the marker is drawn');
  assert.equal(marker.props['aria-hidden'], true, 'the marker is decorative');
  assert.ok(marker.props.className.split(/\s+/).includes('on'), 'the marker of the decided entry is filled');
  // F-67: the decided entry also shows a check and says so in words; the
  // release of a choice is no longer part of the list.
  assert.ok(harness.descendants(marker).some((node) => node.props.className === 'lezsp-check'), 'the decided entry shows a check');
  assert.ok(flat(textOf(harness.pickRow('实现'))).includes('In effect'));
  assert.equal(harness.button('Stop using'), null, 'the list no longer carries the stop action');
  assert.equal(harness.sections('lezsp-pick-row').length, 2, 'every strategy is a card of its own');
  // The edit stays a separate action beside the row.
  assert.ok(harness.control('Edit strategy: 备用'), 'the row offers its own edit action');
  await harness.clickButton('Edit strategy: 备用');
  assert.ok(harness.flatText().includes('Edit strategy'));
  await harness.clickButton('‹ Back to the strategy list');
  assert.ok(harness.flatText().includes('Choose a strategy for this session'));
});

test('the same strategy can be picked in either layer and the click names the layer', async () => {
  const project = {id: 'w1', path: 'G:/project', title: 'demo'};
  const strategies = [fixedStrategy(A)];
  const both = snapshot({
    management: management({strategies, pool: [poolEntry(A)]}),
    candidates: [candidate(A)],
    scope: {available: true, applied: true, project, reason: '', projectRevision: 2, libraryRevision: 4, sessionRevision: 6, sessionStrategyId: 's1', projectStrategyId: 's1', effectiveScope: 'session'},
    effective: {source: 'session', revision: 4, strategyId: 's1', strategyName: '实现', strategyVersion: 1, strategyType: 'fixed'},
  });
  const {server, harness} = await mount(both, {handler: (body) => body.action === 'scope.pick' ? ok(both) : undefined});
  // The session list: the strategy both layers point at is marked, because the
  // session decides.
  await harness.scopeButton('session').props.onClick({preventDefault() {}, stopPropagation() {}});
  await harness.settle();
  assert.ok(harness.flatText().includes('Choose a strategy for this session'));
  assert.equal(harness.pickRow('实现').props['aria-pressed'], true, 'the session decides');
  await harness.clickPickRow('实现');
  let call = server.calls.at(-1).body;
  assert.equal(call.action, 'scope.pick');
  assert.equal(call.scope, 'session');
  assert.equal(call.id, 's1');
  assert.equal(call.expectedRevision, 6, 'the session record version travels');
  // The project list: the same strategy is still clickable there, and the
  // click hands the decision to the project layer.
  await harness.scopeButton('project').props.onClick({preventDefault() {}, stopPropagation() {}});
  await harness.settle();
  assert.ok(harness.flatText().includes('Choose a strategy for the project'));
  assert.equal(harness.pickRow('实现').props['aria-pressed'], false, 'the session still decides');
  // F-67: the entry this layer has chosen is marked as chosen, not as in effect.
  const projectRow = harness.pickRow('实现');
  const projectMark = harness.descendants(projectRow).find((node) => typeof node.props?.className === 'string' && node.props.className.split(/\s+/).includes('lezsp-pick-mark'));
  assert.ok(projectMark.props.className.split(/\s+/).includes('picked'), 'the project list marks the entry it has chosen');
  assert.ok(!projectMark.props.className.split(/\s+/).includes('on'));
  assert.ok(flat(textOf(projectRow)).includes('Chosen'));
  assert.equal(projectRow.props.title, 'Chosen; picking it hands the decision to this layer');
  await harness.clickPickRow('实现');
  call = server.calls.at(-1).body;
  assert.equal(call.action, 'scope.pick');
  assert.equal(call.scope, 'project');
  assert.equal(call.id, 's1');
  assert.equal(call.expectedRevision, 4, 'the shared library version travels');
});

test('opening the editor of a row never picks it', async () => {
  const strategies = [fixedStrategy(A), fixedStrategy(B, {id: 's2', name: '备用'})];
  const {server, harness} = await mount(snapshot({
    management: management({strategies, pool: [poolEntry(A), poolEntry(B)]}),
    candidates: [candidate(A), candidate(B)],
  }));
  await harness.clickButton('Change');
  await harness.clickButton('Edit strategy: 备用');
  assert.ok(harness.flatText().includes('Edit strategy'));
  assert.equal(server.calls.filter((call) => call.body.action === 'scope.pick').length, 0, 'the edit never picks');
  assert.equal(server.calls.filter((call) => call.body.action === 'strategy.enable').length, 0, 'the edit never enables');
  assert.equal(server.calls.filter((call) => call.body.action === 'strategy.save').length, 0, 'the edit never writes the library');
});

test('the pick marker is a 20px ring with a 2px border and a 10px dot, centred by flex', () => {
  const css = source.match(/const CSS = `([\s\S]*?)`;/)[1];
  assert.match(css, /\.lezsp \.lezsp-pick-mark\{[^}]*width:20px[^}]*height:20px[^}]*box-sizing:border-box/, 'the outer ring is really 20px');
  assert.match(css, /\.lezsp \.lezsp-pick-mark\{[^}]*border:2px solid/, 'the outer ring is 2px');
  assert.match(css, /\.lezsp \.lezsp-pick-mark\{[^}]*display:inline-flex[^}]*align-items:center/, 'the ring centres the dot by flex');
  assert.match(css, /\.lezsp \.lezsp-pick-mark::before\{[^}]*width:10px[^}]*height:10px/, 'the inner dot is 10px');
  assert.match(css, /\.lezsp \.lezsp-pick-entry\{[^}]*align-items:center/, 'the row centres the marker by flex');
});

test('F-67: the home row releases its own choice with scope.save and the record version of that layer', async () => {
  const project = {id: 'w1', path: 'G:/project', title: 'demo'};
  const strategies = [fixedStrategy(A)];
  const both = snapshot({
    management: management({strategies, pool: [poolEntry(A)]}),
    candidates: [candidate(A)],
    scope: {available: true, applied: true, project, reason: '', projectRevision: 2, libraryRevision: 4, sessionRevision: 6, sessionStrategyId: 's1', projectStrategyId: 's1', effectiveScope: 'session'},
    effective: {source: 'session', revision: 4, strategyId: 's1', strategyName: '实现', strategyVersion: 1, strategyType: 'fixed'},
  });
  const {server, harness} = await mount(both, {handler: (body) => body.action === 'scope.save' ? ok(both) : undefined});
  const stop = harness.scopeStop('session');
  assert.ok(stop, 'the session row offers the stop action');
  assert.equal(stop.props['aria-label'], 'Stop using the strategy of This session');
  assert.match(stop.props.title, /Clear this layer/);
  stop.props.onClick({preventDefault() {}, stopPropagation() {}});
  await harness.settle();
  let call = server.calls.at(-1).body;
  assert.equal(call.action, 'scope.save');
  assert.equal(call.scope, 'session');
  assert.equal(call.id, undefined, 'no id clears the pointer of that layer');
  assert.equal(call.expectedRevision, 6, 'the session record version travels');
  const projectStop = harness.scopeStop('project');
  assert.equal(projectStop.props['aria-label'], 'Stop using the strategy of Project');
  projectStop.props.onClick({preventDefault() {}, stopPropagation() {}});
  await harness.settle();
  call = server.calls.at(-1).body;
  assert.equal(call.action, 'scope.save');
  assert.equal(call.scope, 'project');
  assert.equal(call.expectedRevision, 4, 'the shared library version travels');
});

test('F-67: outside a workspace the home row closes the session strategy, and the stop action is off while the plugin switch is off', async () => {
  const {server, harness} = await mount(snapshot(), {handler: (body) => body.action === 'strategy.close' ? ok(snapshot()) : undefined});
  const stop = harness.scopeStop('session');
  assert.ok(stop, 'the session row offers the stop action');
  stop.props.onClick({preventDefault() {}, stopPropagation() {}});
  await harness.settle();
  assert.equal(server.calls.at(-1).body.action, 'strategy.close');
  assert.equal(harness.scopeStop('project'), null, 'the project row has nothing to release');
  // The plugin switch is off: the Host decides, so no layer can be released.
  const off = await mount(snapshot({
    scope: {pluginOn: false, sessionStrategyId: '', projectStrategyId: 's1'},
    management: management({active: null}),
  }));
  assert.ok(off.harness.scopeStop('project'), 'the project pointer is still shown');
  assert.equal(off.harness.scopeStop('project').props.disabled, true);
  assert.equal(off.harness.scopeStop('session'), null);
});

test('F-67: the three states are told apart by shape, border and label, and the accent marks only in-effect and chosen', () => {
  const css = source.match(/const CSS = `([\s\S]*?)`;/)[1];
  // The accent is the Host's business colour, with its tint behind the label.
  assert.match(css, /\.lezsp \.lezsp-scope-row\.on\{[^}]*border:2px solid var\(--dsw-alias-state-business-primary\)/);
  assert.doesNotMatch(css, /\.lezsp \.lezsp-scope-row\.on::before/, 'the home row is boxed, not barred');
  assert.match(css, /\.lezsp \.lezsp-chip\.on\{[^}]*background:var\(--dsw-alias-state-business-tertiary\)/);
  assert.match(css, /\.lezsp \.lezsp-pick-row\.on\{[^}]*border:2px solid var\(--dsw-alias-state-business-primary\)\}/);
  assert.match(css, /\.lezsp \.lezsp-pick-mark\.picked\{[^}]*border-color:var\(--dsw-alias-state-business-primary\)\}/);
  assert.match(css, /\.lezsp \.lezsp-pick-mark\.on\{[^}]*background:var\(--dsw-alias-state-business-primary\)\}/);
  assert.match(css, /\.lezsp \.lezsp-check\{[^}]*border:solid/);
  // The home page no longer fills the deciding row, and the header is no card.
  assert.match(css, /\.lezsp \.lezsp-scope-row\.on\{[^}]*background:transparent/);
  assert.doesNotMatch(css, /\.lezsp \.lezsp-result\{[^}]*(?:background|border)/);
  assert.doesNotMatch(css, /\.lezsp \.lezsp-pick-row\{[^}]*box-shadow/);
  // The models are cut with an ellipsis; the strategy name is not.
  assert.match(css, /\.lezsp \.lezsp-value-models\{[^}]*text-overflow:ellipsis/);
  assert.match(css, /\.lezsp \.lezsp-value-name\{flex:none\}/);
  // The secondary text uses the second label colour.
  assert.match(css, /\.lezsp \.lezsp-muted\{color:var\(--dsw-alias-label-secondary\)\}/);
});

test('F-67: the insights page says it is under development and links to the repository for a Star', async () => {
  const withRepo = await mount(snapshot({repository: 'https://github.com/ChenMuDX/dsh-subagent-model-policy'}));
  await withRepo.harness.clickButton('Insights');
  const note = withRepo.harness.byClass('lezsp-devnote');
  assert.ok(note, 'the notice is on the insights page');
  assert.equal(note.props.role, 'note');
  assert.ok(flat(textOf(note)).includes('Insights are under development'));
  assert.ok(flat(textOf(note)).includes('If it helps, please leave a Star on GitHub.'));
  const link = withRepo.harness.descendants(note).find((node) => node.type === 'a');
  assert.equal(link.props.href, 'https://github.com/ChenMuDX/dsh-subagent-model-policy');
  assert.equal(link.props.target, '_blank');
  assert.equal(link.props.rel, 'noopener noreferrer');
  assert.equal(flat(textOf(link)), 'Leave a Star');
  const nodes = withRepo.harness.hostNodes();
  assert.ok(nodes.indexOf(note) < nodes.findIndex((node) => node.type === 'article'), 'the notice comes before the records');
  // Without a repository the sentence stays, the link does not.
  const noRepo = await mount(snapshot());
  await noRepo.harness.clickButton('Insights');
  const plain = noRepo.harness.byClass('lezsp-devnote');
  assert.ok(plain);
  assert.equal(noRepo.harness.descendants(plain).find((node) => node.type === 'a'), undefined);
  // The other pages do not show it.
  const home = await mount(snapshot());
  assert.equal(home.harness.byClass('lezsp-devnote'), null);
});

test('F-67: a status notice clears itself after a moment, a warning stays', async (t) => {
  t.mock.timers.enable({apis: ['setTimeout']});
  // A status notice: the plugin switch.
  const offSnap = snapshot({revision: 4, scope: {pluginOn: false, sessionStrategyId: '', sessionRevision: 4}, management: management({active: null})});
  const onSnap = snapshot({revision: 5});
  const {harness} = await mount(snapshot(), {handler: (body) => body.action === 'plugin.toggle' ? ok(body.pluginOn ? onSnap : offSnap) : undefined});
  await harness.toggleSwitch('policyToggle', false);
  const statusNotice = "Switched to the DSH default; this session's delegations are decided by the Host.";
  assert.ok(harness.flatText().includes(statusNotice), 'the status notice is shown');
  t.mock.timers.tick(2600);
  await harness.settle();
  assert.ok(!harness.flatText().includes(statusNotice), 'the status notice cleared itself');
  assert.equal(harness.banner(), null);
  // A warning stays until the next action: a pool save that touched a strategy.
  const start = snapshot({
    management: management({pool: [poolEntry(A), poolEntry(B)], strategies: [fixedStrategy(A)], active: {strategyId: 's1', appliedAt: 1, snapshot: applied(A)}}),
    candidates: [candidate(A), candidate(B)],
  });
  // What the Host really returns: the removed route is pruned from the
  // strategy in the same write and the row is reported as blocked.
  const saved = snapshot({
    revision: 4,
    management: management({pool: [poolEntry(B)], strategies: [fixedStrategy(A, {models: [], fixedProvider: '', fixedModel: '', blocked: true})], active: null}),
    candidates: [candidate(A), candidate(B)],
  });
  const warn = await mount(start, {handler: (body) => body.action === 'pool.save' ? ok(saved) : undefined});
  await warn.harness.clickButton('Model pool');
  await warn.harness.checkControl('Model pool: A', false);
  await warn.harness.clickButton('Save model pool');
  assert.ok(warn.harness.banner().props.className.includes('warn'));
  t.mock.timers.tick(6000);
  await warn.harness.settle();
  assert.ok(warn.harness.flatText().includes('Model pool saved: 实现 (needs a new target).'), 'the warning is still there');
});

test('the pick refuses to send while the plugin switch is off', async () => {
  const strategies = [fixedStrategy(A), fixedStrategy(B, {id: 's2', name: '备用'})];
  const off = snapshot({scope: {pluginOn: false, sessionStrategyId: ''}, management: management({strategies, active: null})});
  const {server, harness} = await mount(off);
  // The home page offers no list while the plugin switch is off.
  assert.ok(harness.scopeButton('session').props.disabled, 'the session list is closed');
  assert.ok(harness.scopeButton('project').props.disabled, 'the project list is closed');
  // Even if the list is open, the row refuses the pick: with the switch off
  // the Host decides, so a pick would not take effect.
  await harness.scopeButton('session').props.onClick({preventDefault() {}, stopPropagation() {}});
  await harness.settle();
  const row = harness.pickRow('备用');
  assert.ok(row, 'the list shows the strategy');
  assert.ok(row.props.disabled, 'the row refuses the pick while the plugin is off');
  row.props.onClick({preventDefault() {}, stopPropagation() {}});
  await harness.settle();
  assert.equal(server.calls.filter((call) => call.body.action === 'scope.pick').length, 0, 'no pick is sent');
  assert.equal(server.calls.filter((call) => call.body.action === 'strategy.enable').length, 0, 'nothing is enabled');
});

test('one click sends one write while a write is in flight', async () => {
  const strategies = [fixedStrategy(A), fixedStrategy(B, {id: 's2', name: '备用'})];
  const pending = deferred();
  const server = createServer(snapshot({
    management: management({strategies, pool: [poolEntry(A), poolEntry(B)]}),
    candidates: [candidate(A), candidate(B)],
  }));
  server.setHandler((body) => body.action === 'strategy.enable' ? pending.promise : undefined);
  const harness = new Harness({server});
  await harness.settle();
  await harness.clickButton('Change');
  harness.pickRow('备用').props.onClick({preventDefault() {}, stopPropagation() {}});
  await harness.settle();
  assert.equal(server.calls.filter((call) => call.body.action === 'strategy.enable').length, 1, 'the first click sends the write');
  assert.ok(harness.pickRow('备用').props.disabled, 'the row is disabled while the write is in flight');
  harness.pickRow('备用').props.onClick({preventDefault() {}, stopPropagation() {}});
  await harness.settle();
  assert.equal(server.calls.filter((call) => call.body.action === 'strategy.enable').length, 1, 'a second click sends no second write');
  pending.resolve(ok(snapshot({revision: 4})));
  await harness.settle();
});

test('the plugin switch sends plugin.toggle with the session record version and greys the rows when off', async () => {
  const offSnap = snapshot({revision: 4, scope: {pluginOn: false, sessionStrategyId: '', sessionRevision: 4}, management: management({active: null})});
  const onSnap = snapshot({revision: 5});
  const {server, harness} = await mount(snapshot(), {
    handler: (body) => body.action === 'plugin.toggle' ? ok(body.pluginOn ? onSnap : offSnap) : undefined,
  });
  assert.equal(harness.switchBox('policyToggle').props.checked, true);
  await harness.toggleSwitch('policyToggle', false);
  const call = server.calls.at(-1);
  assert.equal(call.body.action, 'plugin.toggle');
  assert.equal(call.body.pluginOn, false);
  assert.equal(call.body.expectedRevision, 3, 'the session record version travels');
  assert.equal(harness.switchBox('policyToggle').props.checked, false);
  assert.ok(harness.flatText().includes("Switched to the DSH default; this session's delegations are decided by the Host."));
  assert.ok(harness.flatText().includes('DSH default (usually follows the parent model)'));
  // Both scope rows are greyed and their buttons are disabled.
  const rows = harness.sections('lezsp-scope-row');
  assert.equal(rows.length, 2);
  for (const row of rows) assert.ok(String(row.props.className).split(/\s+/).includes('lezsp-off'), 'the row is greyed');
  assert.ok(harness.button('Choose').props.disabled);
  assert.equal(harness.hostNodes().filter((node) => node.type === 'button' && textOf(node).trim() === 'Choose' && node.props.disabled).length, 2, 'both scope buttons are disabled');
  assert.equal(harness.sections('lezsp-scope-row').filter((row) => String(row.props.className).split(/\s+/).includes('on')).length, 0, 'no row is highlighted');

  await harness.toggleSwitch('policyToggle', true);
  assert.equal(server.calls.at(-1).body.pluginOn, true);
  assert.equal(server.calls.at(-1).body.expectedRevision, 4);
  assert.ok(harness.flatText().includes('Plugin policy enabled.'));
});

test('the effective strategy link opens the editor and returns to the layer list', async () => {
  const {harness} = await mount(snapshot());
  await harness.clickButton('Edit strategy: 实现');
  assert.ok(harness.flatText().includes('Edit strategy'));
  await harness.clickButton('‹ Back to the strategy list');
  assert.ok(harness.flatText().includes('Choose a strategy for this session'), 'back returns to the layer list');
  await harness.clickButton('‹ Back');
  assert.ok(harness.flatText().includes('Concurrency and recursion'), 'back returns home');
});

test('using a strategy inside a workspace sends scope.pick with the session revision', async () => {
  const project = {id: 'w1', path: 'G:/project', title: 'demo'};
  const strategies = [fixedStrategy(A), fixedStrategy(B, {id: 's2', name: '备用'})];
  const updated = snapshot({
    management: management({strategies, pool: [poolEntry(A), poolEntry(B)], active: {strategyId: 's2', appliedAt: 2, snapshot: applied(B, {id: 's2', name: '备用'})}}),
    candidates: [candidate(A), candidate(B)],
    scope: {available: true, applied: false, project, reason: '', projectRevision: 2, libraryRevision: 4, sessionRevision: 6, sessionStrategyId: 's2', projectStrategyId: ''},
  });
  const {server, harness} = await mount(snapshot({
    management: management({strategies, pool: [poolEntry(A), poolEntry(B)]}),
    candidates: [candidate(A), candidate(B)],
    scope: {available: true, applied: false, project, reason: '', projectRevision: 2, libraryRevision: 4, sessionRevision: 6, sessionStrategyId: 's1', projectStrategyId: ''},
  }), {handler: (body) => body.action === 'scope.pick' ? ok(updated) : undefined});
  await harness.clickButton('Change');
  await harness.clickPickRow('备用');
  const call = server.calls.at(-1);
  assert.equal(call.body.action, 'scope.pick');
  assert.equal(call.body.scope, 'session');
  assert.equal(call.body.id, 's2');
  assert.equal(call.body.expectedRevision, 6, 'the session record version travels');
  // F-67: the pick shows no notice; the home page it returns to marks the
  // layer that now decides.
  assert.equal(harness.banner(), null, 'a pick closes without a notice');
  assert.ok(harness.flatText().includes('Concurrency and recursion'), 'back on the home page');
});

test('using a strategy for the project sends scope.pick with the library revision', async () => {
  const project = {id: 'w1', path: 'G:/project', title: 'demo'};
  const strategies = [fixedStrategy(A), fixedStrategy(B, {id: 's2', name: '备用'})];
  const updated = snapshot({
    management: management({strategies, pool: [poolEntry(A), poolEntry(B)]}),
    candidates: [candidate(A), candidate(B)],
    scope: {available: true, applied: false, project, reason: '', projectRevision: 3, libraryRevision: 4, sessionRevision: 6, sessionStrategyId: 's1', projectStrategyId: 's2'},
  });
  const {server, harness} = await mount(snapshot({
    management: management({strategies, pool: [poolEntry(A), poolEntry(B)]}),
    candidates: [candidate(A), candidate(B)],
    scope: {available: true, applied: false, project, reason: '', projectRevision: 2, libraryRevision: 4, sessionRevision: 6, sessionStrategyId: 's1', projectStrategyId: ''},
  }), {handler: (body) => body.action === 'scope.pick' ? ok(updated) : undefined});
  await harness.clickButton('Choose');
  assert.ok(harness.flatText().includes('Choose a strategy for the project'));
  await harness.clickPickRow('实现');
  const call = server.calls.at(-1);
  assert.equal(call.body.action, 'scope.pick');
  assert.equal(call.body.scope, 'project');
  assert.equal(call.body.id, 's1');
  assert.equal(call.body.expectedRevision, 4, 'the shared library version travels');
  assert.equal(harness.banner(), null, 'a project pick closes without a notice');
});

test('using a strategy outside a workspace sends strategy.enable with the session revision', async () => {
  const strategies = [fixedStrategy(A), fixedStrategy(B, {id: 's2', name: '备用'})];
  const updated = snapshot({
    revision: 4,
    management: management({strategies, pool: [poolEntry(A), poolEntry(B)], active: {strategyId: 's2', appliedAt: 2, snapshot: applied(B, {id: 's2', name: '备用'})}}),
    candidates: [candidate(A), candidate(B)],
  });
  const {server, harness} = await mount(snapshot({
    management: management({strategies, pool: [poolEntry(A), poolEntry(B)]}),
    candidates: [candidate(A), candidate(B)],
  }), {handler: (body) => body.action === 'strategy.enable' ? ok(updated) : undefined});
  await harness.clickButton('Change');
  await harness.clickPickRow('备用');
  const call = server.calls.at(-1);
  assert.equal(call.body.action, 'strategy.enable');
  assert.equal(call.body.id, 's2');
  assert.equal(call.body.expectedRevision, 3, 'the session record version travels');
  assert.equal(harness.banner(), null, 'the pick outside a workspace closes without a notice');
});

test('the project row cannot be opened without a registered workspace', async () => {
  const {harness} = await mount(snapshot());
  const choose = harness.button('Choose');
  assert.ok(choose, 'the project row offers a pick action');
  assert.equal(choose.props.disabled, true, 'the project pick is unavailable');
  assert.equal(choose.props.title, 'This session belongs to no registered workspace, so the project scope is unavailable.');
});

test('a blocked strategy shows the blocked status, refuses the pick and warns in the editor', async () => {
  const blocked = fixedStrategy(A, {id: 's2', name: '已停', blocked: true, models: [], fixedProvider: '', fixedModel: ''});
  const {harness} = await mount(snapshot({
    management: management({pool: [poolEntry(A)], strategies: [fixedStrategy(), blocked]}),
  }));
  await harness.clickButton('Change');
  // F-66: a strategy that cannot run says why instead of its models.
  assert.ok(harness.flatText().includes('The fixed target left the model pool; pick a new one'));
  assert.ok(!harness.flatText().includes('No models selected'), 'the diagnostic replaces the model list');
  const row = harness.pickRow('已停');
  assert.ok(row, 'the blocked strategy is listed');
  assert.ok(row.props.disabled, 'a blocked strategy cannot be picked');
  assert.equal(row.props.title, 'The fixed target left the model pool; pick a new one');
  await harness.clickButton('Edit strategy: 已停');
  assert.ok(harness.flatText().includes('The fixed target left the model pool. Pick a new model.'));
});

test('a pending strategy reports recovery and refuses the pick', async () => {
  const pendingStrategy = {id: 's2', name: '自选', type: 'auto', models: [A, B], fixedProvider: '', fixedModel: '', strategyText: '', version: 1, needsAdjust: false, pendingRecovery: true, blocked: false};
  const {harness} = await mount(snapshot({
    management: management({pool: [poolEntry(A), poolEntry(B, {authorized: false})], strategies: [fixedStrategy(), pendingStrategy], active: {strategyId: 's1', appliedAt: 1, snapshot: applied(A)}}),
    candidates: [candidate(A), candidate(B, {authorized: false})],
  }));
  await harness.clickButton('Change');
  assert.ok(harness.flatText().includes('Referenced models are currently unavailable and usable again after recovery: B.'));
  const row = harness.pickRow('自选');
  assert.ok(row, 'the pending strategy is listed');
  assert.ok(row.props.disabled, 'a pending strategy cannot be picked');
});

test('strategy detail shows the usage description, the library version and pool-only choices', async () => {
  const strategies = [fixedStrategy(A), fixedStrategy(B, {id: 's2', name: '备用'})];
  const {harness} = await mount(snapshot({
    management: management({strategies, pool: [poolEntry(A), poolEntry(B)]}),
    candidates: [candidate(A), candidate(B)],
  }));
  await harness.clickButton('Change');
  await harness.clickButton('Edit strategy: 备用');
  assert.ok(harness.flatText().includes('Saving only stores it in the strategy library; nothing is enabled.'));
  assert.ok(harness.flatText().includes('Library version v3.'));
  assert.ok(flat(harness.text()).includes('A - p'), 'choices show name - provider');
  assert.equal(harness.hostNodes().filter((node) => node.type === 'button' && textOf(node).trim() === 'Save').length, 1);
  assert.ok(harness.button('Delete'), 'an existing strategy offers delete');
  assert.ok(!harness.text().includes('Save and apply'));
  // The pointed strategy says its save also affects the session.
  await harness.clickButton('‹ Back to the strategy list');
  await harness.clickButton('Edit strategy: 实现');
  assert.ok(harness.flatText().includes('This strategy is in use by this session; saving also affects it.'));
});

test('strategy detail validation marks an empty name and a missing fixed target', async () => {
  const {server, harness} = await mount(snapshot());
  await harness.clickButton('Change');
  await harness.clickButton('New strategy');
  // F-56: the new draft starts with the auto-filled default name 固-2, so the
  // name field is valid on the first save; the missing fixed choice is the
  // first error. Clearing the name then flags the empty-name error.
  await harness.clickButton('Save');
  assert.ok(harness.flatText().includes('Select one fixed model.'));
  assert.ok(!server.calls.some((call) => call.body.action === 'strategy.save'), 'invalid drafts must not be sent');
  await harness.setInput('sName', '');
  await harness.clickButton('Save');
  assert.equal(harness.requireInput('sName').props['aria-invalid'], 'true');
  assert.ok(harness.flatText().includes('Correct the marked fields before saving.'));
  await harness.setInput('sName', '新策略');
  await harness.clickButton('Save');
  assert.ok(harness.flatText().includes('Select one fixed model.'));
  assert.ok(!server.calls.some((call) => call.body.action === 'strategy.save'), 'invalid drafts must not be sent');
});

test('saving a strategy closes the editor and reports the library save', async () => {
  const strategies = [fixedStrategy(A), fixedStrategy(B, {id: 's2', name: '备用'})];
  const saved = snapshot({
    revision: 4,
    scope: {libraryRevision: 4},
    management: management({strategies: [fixedStrategy(A, {name: '实现改', version: 2}), fixedStrategy(B, {id: 's2', name: '备用'})]}),
  });
  const {server, harness} = await mount(snapshot({
    management: management({strategies, pool: [poolEntry(A), poolEntry(B)]}),
    candidates: [candidate(A), candidate(B)],
  }), {handler: (body) => body.action === 'strategy.save' ? ok(saved) : undefined});
  await harness.clickButton('Change');
  await harness.clickButton('Edit strategy: 实现');
  await harness.setInput('sName', '实现改');
  await harness.clickButton('Save');
  const call = server.calls.at(-1);
  assert.equal(call.body.action, 'strategy.save');
  assert.equal(call.body.strategy.name, '实现改');
  assert.equal(call.body.expectedRevision, 3, 'the library revision travels');
  assert.ok(harness.flatText().includes('Saved to the strategy library.'));
  assert.ok(harness.flatText().includes('Choose a strategy for this session'), 'the editor closes back to the list');
  assert.ok(harness.control('Edit strategy: 实现改'), 'the list shows the saved name');
});

test('strategy save errors keep the draft and the previous content', async () => {
  const {server, harness} = await mount(snapshot(), {handler: (body) => body.action === 'strategy.save' ? commandError('保存失败：名称重复') : undefined});
  await harness.clickButton('Change');
  await harness.clickButton('Edit strategy: 实现');
  await harness.setInput('sName', '改过');
  await harness.clickButton('Save');
  assert.equal(server.calls.at(-1).body.action, 'strategy.save');
  assert.ok(harness.flatText().includes('保存失败：名称重复'));
  assert.equal(harness.value('sName'), '改过');
  harness.confirmResult = true;
  await harness.clickButton('‹ Back to the strategy list');
  assert.ok(harness.control('Edit strategy: 实现'), 'the list keeps the strategy');
});

test('fixed strategy keeps the explicitly selected target and saves without apply', async () => {
  const start = snapshot({
    management: management({pool: [poolEntry(A), poolEntry(B)], strategies: [fixedStrategy(A)], active: {strategyId: 's1', appliedAt: 1, snapshot: applied(A)}}),
    candidates: [candidate(A), candidate(B)],
  });
  const savedB = snapshot({
    revision: 4,
    management: management({
      pool: [poolEntry(A), poolEntry(B)],
      strategies: [fixedStrategy(B, {version: 2})],
      active: {strategyId: 's1', appliedAt: 2, snapshot: applied(B, {version: 2})},
    }),
    candidates: [candidate(A), candidate(B)],
  });
  const {server, harness} = await mount(start);
  await harness.clickButton('Change');
  await harness.clickButton('Edit strategy: 实现');
  assert.equal(server.calls.filter((call) => call.body.action !== 'read').length, 0, 'opening a detail must not save');
  assert.equal(harness.control('Fixed model: A').props.checked, true);
  await harness.checkControl('Fixed model: B', true);
  assert.equal(harness.control('Fixed model: B').props.checked, true);
  assert.equal(harness.control('Fixed model: A').props.checked, false);

  server.setHandler((body) => body.action === 'strategy.save' ? ok(savedB) : undefined);
  await harness.clickButton('Save');
  assert.equal(server.calls.at(-1).body.action, 'strategy.save');
  assert.equal(server.calls.at(-1).body.strategy.fixedModel, 'b');
  assert.ok(!server.calls.some((call) => call.body.action === 'strategy.apply'));
  assert.ok(harness.flatText().includes('Saved to the strategy library.'));
  assert.ok(harness.control('Edit strategy: 实现'), 'back at the list');
});

test('agent-chosen strategy detail edits the candidate subset and the selection note', async () => {
  const auto = {id: 's1', name: '自选', type: 'auto', models: [A, B], fixedProvider: '', fixedModel: '', strategyText: '旧说明', version: 1, needsAdjust: false, blocked: false};
  const autoApplied = {version: 1, name: '自选', type: 'auto', models: [A, B], fixedProvider: '', fixedModel: '', strategyText: '旧说明', modelsInfo: [{...A, name: 'A', purpose: '', note: ''}, {...B, name: 'B', purpose: '', note: ''}], capturedAt: 1};
  const start = snapshot({
    management: management({pool: [poolEntry(A), poolEntry(B)], strategies: [auto], active: {strategyId: 's1', appliedAt: 1, snapshot: autoApplied}}),
    candidates: [candidate(A), candidate(B)],
  });
  const server = createServer(start);
  const harness = new Harness({server});
  await harness.settle();
  await harness.clickButton('Change');
  await harness.clickButton('Edit strategy: 自选');
  assert.ok(harness.text().includes('Candidates'));
  assert.equal(harness.control('Candidates: A').props.checked, true);
  await harness.checkControl('Candidates: B', false);
  await harness.setInput('sText', '只使用 A');
  assert.equal(harness.requireInput('sText').props.value, '只使用 A');
  assert.equal(harness.requireInput('sText').props.maxLength, 2000);
  const updated = snapshot({
    revision: 4,
    management: management({
      pool: [poolEntry(A), poolEntry(B)],
      strategies: [{...auto, models: [A], strategyText: '只使用 A', version: 2}],
      active: {strategyId: 's1', appliedAt: 2, snapshot: {...autoApplied, models: [A], strategyText: '只使用 A', version: 2}},
    }),
    candidates: [candidate(A), candidate(B)],
  });
  server.setHandler((body) => body.action === 'strategy.save' ? ok(updated) : undefined);
  await harness.clickButton('Save');
  const saved = server.calls.at(-1).body;
  assert.equal(saved.action, 'strategy.save');
  assert.equal(saved.strategy.type, 'auto');
  assert.deepEqual(saved.strategy.models, [A]);
  assert.equal(saved.strategy.strategyText, '只使用 A');
  assert.ok(harness.flatText().includes('Saved to the strategy library.'));
});

test('F-54: the auto editor offers a default model from the checked candidates and never picks one by itself', async () => {
  const strategy = autoStrategy([A, B], {id: 's1', strategyText: '按能力卡选', routingDefault: B});
  const appliedSnapshot = {version: 1, name: '自选', type: 'auto', models: [A, B], fixedProvider: '', fixedModel: '', strategyText: '按能力卡选', routingDefault: B, modelsInfo: [{...A, name: 'A', purpose: '', note: ''}, {...B, name: 'B', purpose: '', note: ''}], capturedAt: 1};
  const start = snapshot({
    management: management({pool: [poolEntry(A), poolEntry(B)], strategies: [strategy], active: {strategyId: 's1', appliedAt: 1, snapshot: appliedSnapshot}}),
    candidates: [candidate(A), candidate(B)],
  });
  const server = createServer(start);
  const harness = new Harness({server});
  await harness.settle();
  await harness.clickButton('Change');
  await harness.clickButton('Edit strategy: 自选');
  const optionNodes = harness.requireInput('sRoutingDefault').props.children.flat(Infinity).filter(Boolean);
  assert.deepEqual(optionNodes.map((option) => option.props.value), ['', key(A), key(B)], 'only the checked candidates are offered');
  assert.equal(harness.requireInput('sRoutingDefault').props.value, key(B));
  // Unchecking the fallback candidate also clears the controlled UI selection.
  await harness.checkControl('Candidates: B', false);
  assert.equal(harness.requireInput('sRoutingDefault').props.value, '');
  const cleared = harness.requireInput('sRoutingDefault').props.children.flat(Infinity).filter(Boolean);
  assert.deepEqual(cleared.map((option) => option.props.value), ['', key(A)]);
  await harness.clickButton('Save');
  assert.equal(server.calls.at(-1).body.strategy.routingDefault, undefined, 'no fallback travels when it was cleared');
});

test('F-54: the default model travels with the strategy and only names a checked candidate', async () => {
  const strategy = autoStrategy([A, B], {id: 's1', strategyText: '按能力卡选'});
  const start = snapshot({
    management: management({pool: [poolEntry(A), poolEntry(B)], strategies: [strategy]}),
    candidates: [candidate(A), candidate(B)],
  });
  const server = createServer(start);
  const harness = new Harness({server});
  await harness.settle();
  await harness.clickButton('Change');
  await harness.clickButton('Edit strategy: 自选');
  await harness.setInput('sRoutingDefault', key(A));
  const updated = snapshot({
    revision: 4,
    management: management({pool: [poolEntry(A), poolEntry(B)], strategies: [{...strategy, routingDefault: A, version: 2}]}),
    candidates: [candidate(A), candidate(B)],
  });
  server.setHandler((body) => body.action === 'strategy.save' ? ok(updated) : undefined);
  await harness.clickButton('Save');
  const saved = server.calls.at(-1).body;
  assert.deepEqual(saved.strategy.routingDefault, A);
  assert.equal(saved.strategy.strategyText, '按能力卡选', 'the routing rules travel unchanged');
});

test('F-54: the execution insight names the decision source', async () => {
  const record = {id: 'r1', label: 'F-54', strategyName: '自选', status: 'disposed', requestedProvider: 'p', requestedModel: 'a', actualProvider: 'p', actualModel: 'a', evidence: 'assistant/message', routingSource: 'llm', createdAt: 1};
  const start = snapshot({runs: [record]});
  const server = createServer(start);
  const harness = new Harness({server});
  await harness.settle();
  await harness.clickButton('Insights');
  assert.ok(harness.flatText().includes('Decision source'));
  assert.ok(harness.flatText().includes('LLM capability-card selection'));
});

test('deleting a strategy asks for confirmation and returns to the list', async () => {
  const strategies = [fixedStrategy(A), fixedStrategy(B, {id: 's2', name: '备用'})];
  const deleted = snapshot({revision: 4, management: management({strategies: [fixedStrategy(A)]})});
  const {server, harness} = await mount(snapshot({management: management({strategies})}), {
    handler: (body) => body.action === 'strategy.delete' ? ok(deleted) : undefined,
  });
  await harness.clickButton('Change');
  await harness.clickButton('Edit strategy: 备用');
  harness.confirmResult = false;
  await harness.clickButton('Delete');
  assert.equal(harness.confirmCalls.length, 1);
  assert.equal(server.calls.filter((call) => call.body.action === 'strategy.delete').length, 0);
  assert.equal(harness.value('sName'), '备用', 'cancelled delete keeps the editor');
  harness.confirmResult = true;
  await harness.clickButton('Delete');
  assert.equal(server.calls.at(-1).body.action, 'strategy.delete');
  assert.equal(server.calls.at(-1).body.id, 's2');
  assert.ok(harness.flatText().includes('Deleted “备用”.'));
  assert.ok(harness.flatText().includes('Choose a strategy for this session'), 'the editor closes back to the list');
  assert.equal(harness.control('Edit strategy: 备用'), null);
});

test('an in-use or default-source strategy cannot be deleted from the editor', async () => {
  const source = fixedStrategy(A, {name: '默认源'});
  const start = snapshot({
    management: management({strategies: [source], active: null}),
    defaultSetting: {revision: 1, snapshot: defaultValue(A, {name: '默认源', sourceName: '默认源'}), conflict: null},
  });
  const {harness} = await mount(start);
  await harness.clickButton('Choose');
  await harness.clickButton('Edit strategy: 默认源');
  const del = harness.button('Delete');
  assert.ok(del.props.disabled, 'the default source cannot be deleted');
  assert.equal(del.props.title, 'Source of the new-session default; change or clear the default before deleting.');
  // An in-use strategy is equally protected.
  const active = snapshot({management: management({strategies: [fixedStrategy(A)]})});
  const {harness: harness2} = await mount(active);
  await harness2.clickButton('Edit strategy: 实现');
  const del2 = harness2.button('Delete');
  assert.ok(del2.props.disabled);
  assert.equal(del2.props.title, 'Currently in use; stop using it before deleting.');
});

test('legacy follow strategies stay viewable and convert explicitly', async () => {
  const legacy = {id: 's1', name: '旧版', type: 'inherit', models: [A], version: 1, needsAdjust: false, blocked: false};
  const {harness} = await mount(snapshot({management: management({strategies: [legacy], pool: [poolEntry(A)], active: null})}));
  await harness.clickButton('Choose');
  assert.ok(harness.flatText().includes('Legacy follow (read-only)'));
  const row = harness.pickRow('旧版');
  assert.ok(row, 'the legacy strategy is listed');
  assert.ok(row.props.disabled, 'a legacy strategy cannot be picked');
  assert.equal(row.props.title, 'Legacy follow (read-only)');
  await harness.clickButton('Edit strategy: 旧版');
  assert.ok(harness.flatText().includes('This legacy strategy followed the parent model. Saving as fixed or Agent-chosen is an explicit conversion.'));
});

test('a lagging enabled snapshot is aligned by a save without edits', async () => {
  const start = snapshot({
    management: management({strategies: [fixedStrategy(A, {version: 2})], active: {strategyId: 's1', appliedAt: 1, snapshot: applied(A, {version: 1})}}),
  });
  const aligned = snapshot({
    revision: 4,
    management: management({strategies: [fixedStrategy(A, {version: 2})], active: {strategyId: 's1', appliedAt: 2, snapshot: applied(A, {version: 2})}}),
  });
  const {server, harness} = await mount(start, {handler: (body) => body.action === 'strategy.save' ? ok(aligned) : undefined});
  await harness.clickButton('Edit strategy: 实现');
  await harness.clickButton('Save');
  assert.equal(server.calls.at(-1).body.action, 'strategy.save');
  assert.ok(harness.flatText().includes('Saved to the strategy library.'));
});

test('F-61/F-66: a pool edit carries the library revision in both version fields', async () => {
  const start = snapshot({scope: {libraryRevision: 4, sessionRevision: 7}});
  const server = createServer(start);
  const harness = new Harness({server});
  await harness.settle();
  await harness.clickButton('Model pool');
  await harness.checkControl('Model pool: A', false);
  await harness.clickButton('Save model pool');
  const call = server.calls.find((entry) => entry.body.action === 'pool.save');
  assert.ok(call, 'pool.save was sent');
  assert.equal(call.body.expectedRevision, 4, 'the library revision travels');
  assert.equal(call.body.expectedPoolRevision, 4, 'both version fields carry the same library revision');
  // A strategy edit carries the library revision, not the session revision.
  await harness.clickButton('Strategy');
  await harness.clickButton('Change');
  await harness.clickButton('Edit strategy: 实现');
  await harness.setInput('sName', '改名后的策略');
  await harness.clickButton('Save');
  const strategyCall = server.calls.find((entry) => entry.body.action === 'strategy.save');
  assert.ok(strategyCall, 'strategy.save was sent');
  assert.equal(strategyCall.body.expectedRevision, 4, 'a strategy edit carries the library revision');
  assert.equal(strategyCall.body.expectedPoolRevision, undefined, 'a strategy edit does not carry a pool version');
});

test('F-62: the ability card shows the default capability data and can restore it', async () => {
  const preset = {scenarios: 'Default scenarios', limitations: 'Default limits', maker: 'p', canonicalModel: 'a', sources: []};
  const start = snapshot({effective: {source: 'host', revision: 3, strategyId: '', strategyName: '', strategyVersion: 3, strategyType: ''}, candidates: [{provider: 'p', model: 'a', name: 'A', authorized: true, available: true, preset}]});
  const server = createServer(start);
  const harness = new Harness({server});
  await harness.settle();
  await harness.clickButton('Model pool');
  await harness.clickButton('Open ability card: A (p)');
  assert.ok(harness.flatText().includes('Default capability card'));
  assert.ok(harness.flatText().includes('Default scenarios'));
  const restore = harness.button('Enable default capability');
  assert.ok(restore, 'the restore action exists');
  assert.equal(restore.props.disabled, false);
  server.setHandler((body) => body.action === 'pool.preset' ? ok(start) : undefined);
  restore.props.onClick();
  await harness.settle();
  const call = server.calls.find((entry) => entry.body.action === 'pool.preset');
  assert.ok(call, 'pool.preset was sent');
  assert.equal(call.body.editTarget, 'session');
  assert.equal(call.body.provider, 'p');
  assert.equal(call.body.model, 'a');
});

test('F-63: a candidate outside the pool can open and save its ability card', async () => {
  const start = snapshot({candidates: [{provider: 'p', model: 'b', name: 'B', authorized: true, available: true}]});
  const server = createServer(start);
  const harness = new Harness({server});
  await harness.settle();
  await harness.clickButton('Model pool');
  const card = harness.button('Open ability card: B (p)');
  assert.ok(card, 'the ability card action exists for a candidate outside the pool');
  assert.equal(card.props.disabled, false, 'the action is available');
});

test('F-63: reopening an out-of-pool card shows the saved text, not its factory preset', async () => {
  const outCandidate = {provider: 'p', model: 'b', name: 'B', authorized: true, available: true,
    savedCard: {purpose: '', note: 'Saved custom text', source: 'user'},
    preset: {scenarios: 'Factory scenario', limitations: 'Factory limit'}};
  const harness = new Harness({server: createServer(snapshot({candidates: [outCandidate]}))});
  await harness.settle();
  await harness.clickButton('Model pool');
  await harness.clickButton('Open ability card: B (p)');
  assert.equal(harness.value('mNote'), 'Saved custom text');
  assert.ok(harness.flatText().includes('User written'));
  assert.ok(harness.flatText().includes('Factory limit'));
});

test('the ability card says saving does not change pool membership', async () => {
  const {harness} = await mount(snapshot());
  await harness.clickButton('Model pool');
  await harness.clickButton('Open ability card: A (p)');
  assert.ok(harness.flatText().includes('Saving a card does not change pool membership; clearing also saves as your content.'));
});

test('pool checkboxes edit only the draft and the discard button appears when dirty', async () => {
  const {server, harness} = await mount(multiSnapshot());
  await harness.clickButton('Model pool');
  assert.equal(harness.button('Discard changes'), null, 'no discard button without changes');
  const before = server.calls.length;
  await harness.checkControl('Model pool: B', true);
  // The only traffic is the read-only impact preview.
  assert.ok(server.calls.slice(before).every((call) => call.body.action === 'pool.preview'), 'checkbox edits stay local apart from the preview');
  assert.ok(harness.text().includes('2 / 3'), 'the draft count updates');
  assert.ok(harness.button('Discard changes'), 'the discard button appears with changes');
  await harness.clickButton('Discard changes');
  assert.equal(harness.control('Model pool: B').props.checked, false);
  assert.equal(harness.button('Discard changes'), null);
  assert.ok(harness.text().includes('1 / 3'));
});

test('F-57: the pool groups candidates by provider with counts', async () => {
  const {harness} = await mount(multiSnapshot());
  await harness.clickButton('Model pool');
  assert.ok(harness.text().includes('p'), 'group header shows the provider');
  assert.ok(harness.text().includes('3 candidates · 1 selected'), 'group count shows total and selected');
  assert.equal(harness.button('Select group'), null, 'group select/clear actions are gone');
  assert.equal(harness.button('Select all'), null, 'global select-all is gone');
  assert.equal(harness.button('Refresh candidates'), null, 'the sync button is gone');
});

test('the pool page shows the pre-save impact preview from the Host', async () => {
  const {server, harness} = await mount(multiSnapshot(), {
    handler: (body) => body.action === 'pool.preview' ? ok({narrowed: ['实现'], blocked: []}) : undefined,
  });
  await harness.clickButton('Model pool');
  assert.ok(!harness.flatText().includes('will change'), 'no preview without draft changes');
  await harness.checkControl('Model pool: A', false);
  assert.ok(harness.flatText().includes('After saving, 1 strategies will change.'));
  assert.ok(harness.flatText().includes('实现: narrowed to the remaining candidates.'));
  assert.ok(harness.flatText().includes('The model pool is the single source'));
});

test('the pool page marks a blocked preview target', async () => {
  const {harness} = await mount(multiSnapshot(), {
    handler: (body) => body.action === 'pool.preview' ? ok({narrowed: [], blocked: ['实现']}) : undefined,
  });
  await harness.clickButton('Model pool');
  await harness.checkControl('Model pool: A', false);
  assert.ok(harness.flatText().includes('实现: the fixed target was removed; pick a new one before it can run.'));
});

test('F-59: a pool save is not blocked by a reference of the enabled strategy', async () => {
  const start = snapshot({
    management: management({pool: [poolEntry(A), poolEntry(B)], strategies: [fixedStrategy(A)], active: {strategyId: 's1', appliedAt: 1, snapshot: applied(A)}}),
    candidates: [candidate(A), candidate(B)],
  });
  // The Host prunes the strategy in the same write: the row keeps its place
  // without models, the effective content is cleared and the row is blocked.
  const saved = snapshot({
    revision: 4,
    management: management({pool: [poolEntry(B)], strategies: [fixedStrategy(A, {models: [], fixedProvider: '', fixedModel: '', blocked: true})], active: null}),
    candidates: [candidate(A), candidate(B)],
  });
  const {server, harness} = await mount(start, {handler: (body) => body.action === 'pool.save' ? ok(saved) : undefined});
  await harness.clickButton('Model pool');
  await harness.checkControl('Model pool: A', false);
  await harness.clickButton('Save model pool');
  assert.equal(server.calls.at(-1).body.action, 'pool.save', 'the save is sent instead of being blocked');
  assert.equal(server.calls.at(-1).body.pool.length, 1);
  assert.ok(harness.flatText().includes('Model pool saved: 实现 (needs a new target).'));
  assert.ok(harness.banner().props.className.includes('warn'));
  assert.ok(!harness.flatText().includes('Cannot save:'), 'the old blocking message is gone');
});

test('F-59: an auto strategy that lost a reference is reported as narrowed', async () => {
  const start = snapshot({
    management: management({
      pool: [poolEntry(A), poolEntry(B)],
      strategies: [autoStrategy([A, B])],
      active: {strategyId: 's2', appliedAt: 1, snapshot: applied(A, {type: 'auto', models: [A, B], fixedProvider: '', fixedModel: ''})},
    }),
    candidates: [candidate(A), candidate(B)],
  });
  // The Host keeps the strategy and narrows it to the remaining candidate.
  const saved = snapshot({
    revision: 4,
    management: management({
      pool: [poolEntry(A)],
      strategies: [autoStrategy([A])],
      active: {strategyId: 's2', appliedAt: 2, snapshot: applied(A, {type: 'auto', models: [A], fixedProvider: '', fixedModel: ''})},
    }),
    candidates: [candidate(A), candidate(B)],
  });
  const {server, harness} = await mount(start, {handler: (body) => body.action === 'pool.save' ? ok(saved) : undefined});
  await harness.clickButton('Model pool');
  await harness.checkControl('Model pool: B', false);
  await harness.clickButton('Save model pool');
  assert.equal(server.calls.at(-1).body.action, 'pool.save');
  assert.ok(harness.flatText().includes('Model pool saved: 自选 (narrowed to the remaining candidates).'));
  assert.ok(harness.banner().props.className.includes('warn'));
});

test('F-59: a pool save without affected strategies keeps the main notice', async () => {
  const start = snapshot({
    management: management({pool: [poolEntry(A), poolEntry(B)], strategies: [fixedStrategy(A)], active: {strategyId: 's1', appliedAt: 1, snapshot: applied(A)}}),
    candidates: [candidate(A), candidate(B)],
  });
  // Only a model no strategy referenced left the pool.
  const saved = snapshot({
    revision: 4,
    management: management({pool: [poolEntry(A)], strategies: [fixedStrategy(A)], active: {strategyId: 's1', appliedAt: 1, snapshot: applied(A)}}),
    candidates: [candidate(A), candidate(B)],
  });
  const {server, harness} = await mount(start, {handler: (body) => body.action === 'pool.save' ? ok(saved) : undefined});
  await harness.clickButton('Model pool');
  await harness.checkControl('Model pool: B', false);
  await harness.clickButton('Save model pool');
  assert.equal(server.calls.at(-1).body.action, 'pool.save');
  assert.ok(harness.flatText().includes('Model pool saved.'));
  assert.ok(!harness.flatText().includes('Model pool saved:'), 'no list without affected strategies');
  assert.ok(!harness.banner().props.className.includes('warn'), 'the main notice stays a normal notice');
});

test('pool page sinks unavailable candidates and marks kept ones', async () => {
  const alpha = candidate(A, {name: 'Alpha'});
  const beta = candidate(B, {name: 'Beta', authorized: false});
  const gamma = candidate(C, {name: 'Gamma'});
  const start = snapshot({
    management: management({pool: [poolEntry(A), poolEntry(B, {authorized: false})], active: null}),
    candidates: [alpha, beta, gamma],
  });
  const {harness} = await mount(start);
  await harness.clickButton('Model pool');
  const text = harness.flatText();
  assert.ok(text.includes('3 candidates · 2 selected'), 'the group count includes the selection');
  assert.ok(text.indexOf('Alpha') < text.indexOf('Gamma') && text.indexOf('Gamma') < text.indexOf('Beta'), 'unavailable candidates sink to the bottom, available ones keep their order');
  const betaRow = harness.control('Model pool: Beta (currently unavailable)');
  assert.ok(betaRow, 'the stale row carries the unavailable aria label');
  assert.equal(betaRow.props.checked, true, 'kept stale rows stay checked');
  assert.equal(betaRow.props.disabled, false, 'checked stale rows stay interactive for manual removal');
  assert.ok(harness.text().includes('Currently not authorized or unavailable; usable again after recovery.'), 'in-pool stale rows use the kept wording');
});

test('pool checkboxes refuse unavailable candidates not in the pool', async () => {
  const start = snapshot({
    management: management({pool: [poolEntry(A)], active: null}),
    candidates: [candidate(A), candidate(B, {authorized: false})],
  });
  const {harness} = await mount(start);
  await harness.clickButton('Model pool');
  const betaRow = harness.control('Model pool: B (currently unavailable)');
  assert.ok(betaRow, 'the not-in-pool stale candidate is still listed');
  assert.equal(betaRow.props.checked, false);
  assert.equal(betaRow.props.disabled, true, 'unchecked stale candidates cannot be added to the pool');
  assert.ok(harness.text().includes('Currently not authorized or available; it cannot be added to the pool.'), 'not-in-pool stale rows keep the join refusal wording');
});

test('a saved limit above the host ceiling no longer blocks enabling', async () => {
  const strategies = [fixedStrategy(A), fixedStrategy(B, {id: 's2', name: '备用'})];
  const updated = snapshot({
    management: management({strategies, limits: {maxDepth: 1, maxActive: 9}, active: {strategyId: 's2', appliedAt: 2, snapshot: applied(B, {id: 's2', name: '备用'})}}),
    candidates: [candidate(A), candidate(B)],
  });
  const {server, harness} = await mount(snapshot({
    host: {maxDepth: 2, maxActive: 5, maxActiveKnown: true},
    management: management({strategies, limits: {maxDepth: 1, maxActive: 9}}),
    candidates: [candidate(A), candidate(B)],
  }), {handler: (body) => body.action === 'strategy.enable' ? ok(updated) : undefined});
  await harness.clickButton('Change');
  assert.ok(!harness.pickRow('备用').props.disabled, 'limits follow the Host: a saved limit above the ceiling clamps at admission');
  await harness.clickPickRow('备用');
  assert.equal(server.calls.at(-1).body.action, 'strategy.enable');
});

test('an unknown host cap blocks enabling while pool edits stay available', async () => {
  const strategies = [fixedStrategy(A), fixedStrategy(B, {id: 's2', name: '备用'})];
  const unknown = snapshot({
    host: {maxDepth: 2, maxActive: null, maxActiveKnown: false, maxActiveReason: 'settings API unreadable'},
    management: management({strategies, pool: [poolEntry(A), poolEntry(B)]}),
    candidates: [candidate(A), candidate(B)],
  });
  const {server, harness} = await mount(unknown);
  await harness.clickButton('Change');
  // The capacity read blocks the pick, and the reason is now visible on the
  // page instead of hiding in the button's tooltip.
  assert.ok(harness.pickRow('备用').props.disabled, 'enabling is blocked while the host cap is unknown');
  assert.ok(harness.flatText().includes('The Host concurrent-subagent ceiling is currently unavailable'));
  // Pool and note edits stay available.
  await harness.clickButton('Model pool');
  await harness.checkControl('Model pool: B', true);
  assert.ok(harness.button('Save model pool'), 'pool edits are not blocked');
  const noteSaved = snapshot({
    revision: 4,
    host: unknown.host,
    management: management({strategies, pool: [poolEntry(A, {note: '可用'}), poolEntry(B)]}),
  });
  server.setHandler((body) => body.action === 'pool.note' ? ok(noteSaved) : undefined);
  await harness.clickButton('Open ability card: A (p)');
  await harness.setInput('mNote', '可用');
  await harness.clickButton('Save note');
  assert.equal(server.calls.at(-1).body.action, 'pool.note');
});

test('an enabled strategy can be saved while saved limits exceed the host cap', async () => {
  const over = snapshot({
    host: {maxDepth: 2, maxActive: 5, maxActiveKnown: true},
    management: management({limits: {maxDepth: 1, maxActive: 9}}),
  });
  const {server, harness} = await mount(over, {handler: (body) => body.action === 'strategy.save' ? ok(over) : undefined});
  await harness.clickButton('Edit strategy: 实现');
  await harness.setInput('sName', '实现改');
  const before = server.calls.length;
  await harness.clickButton('Save');
  assert.ok(server.calls.length > before, 'the save is sent');
  assert.equal(server.calls.at(-1).body.action, 'strategy.save');
});

test('dirty strategy detail asks before a page switch and keeps the draft when cancelled', async () => {
  const {harness} = await mount(multiSnapshot());
  await harness.clickButton('Change');
  await harness.clickButton('Edit strategy: 实现');
  await harness.setInput('sName', '改过');
  harness.confirmResult = false;
  await harness.clickButton('Model pool');
  assert.ok(harness.text().includes('Edit strategy'), 'cancelled switch keeps the detail');
  assert.equal(harness.value('sName'), '改过');
  assert.equal(harness.confirmCalls.length, 1);

  harness.confirmResult = true;
  await harness.clickButton('Model pool');
  await harness.checkControl('Model pool: B', true);
  await harness.clickButton('Strategy');
  await harness.clickButton('Change');
  await harness.clickButton('Model pool');
  assert.ok(harness.text().includes('2 / 3'), 'pool draft survives page switches');
});

test('a detail notice clears when leaving the detail', async () => {
  const {harness} = await mount(snapshot());
  await harness.clickButton('Change');
  await harness.clickButton('Edit strategy: 实现');
  await harness.clickButton('Save');
  assert.ok(harness.text().includes('No changes to save.'));
  await harness.clickButton('‹ Back to the strategy list');
  assert.ok(!harness.text().includes('No changes to save.'), 'the detail notice does not persist on the list');
});

test('read-only snapshots remain viewable while writes are disabled', async () => {
  const strategies = [fixedStrategy(A), fixedStrategy(A, {id: 's2', name: '备用'})];
  const {harness} = await mount(snapshot({canEdit: false, management: management({strategies})}));
  assert.ok(harness.text().includes('This session cannot edit the policy.'));
  assert.ok(harness.switchBox('policyToggle').props.disabled);
  assert.ok(harness.button('Change').props.disabled);
  await harness.clickButton('Model pool');
  assert.ok(harness.disabled('Save model pool'));
  assert.equal(harness.control('Model pool: A').props.disabled, true, 'pool checkboxes are disabled');
});

test('a read conflict is recoverable and reveals the server version', async () => {
  let first = true;
  const {harness} = await mount(snapshot(), {
    handler: (body) => {
      if (body.action === 'read' && first) { first = false; return commandError('版本冲突：策略已在其他位置更新', 'conflict'); }
      return undefined;
    },
  });
  assert.ok(harness.flatText().includes('Version conflict, not written'));
  assert.ok(harness.text().includes('Discard my draft and load the latest'));
  assert.ok(harness.text().includes('Latest saved'));
  await harness.clickButton('Discard my draft and load the latest');
  assert.ok(!harness.flatText().includes('Version conflict, not written'));
  assert.ok(harness.flatText().includes('Concurrency and recursion'));
});

test('a write conflict shows the draft next to the saved content and offers copy or drop', async () => {
  const {server, harness} = await mount(snapshot(), {handler: (body) => body.action === 'strategy.save' ? commandError('版本冲突：策略库已在其他位置更新', 'conflict') : undefined});
  await harness.clickButton('Change');
  await harness.clickButton('Edit strategy: 实现');
  await harness.setInput('sName', '改过');
  await harness.clickButton('Save');
  assert.ok(harness.flatText().includes('Version conflict, not written'));
  assert.ok(harness.flatText().includes('Your draft'));
  assert.ok(harness.flatText().includes('Latest saved'));
  assert.ok(harness.flatText().includes('Library version v3.'), 'the saved column names the library version');
  assert.ok(harness.flatText().includes('改过'), 'the draft column names the draft');
  // Copy puts the draft on the clipboard.
  await harness.clickButton('Copy my draft content');
  assert.equal(harness.clipboardWrites.length, 1);
  assert.ok(harness.clipboardWrites[0].includes('改过'));
  assert.ok(harness.flatText().includes('Draft content copied.'));
  // Drop reloads the server version and returns home.
  server.setHandler(undefined);
  await harness.clickButton('Discard my draft and load the latest');
  assert.ok(!harness.flatText().includes('Version conflict, not written'));
  assert.ok(harness.flatText().includes('Concurrency and recursion'));
});

test('copy falls back to a manual hint when the clipboard is unavailable', async () => {
  const {server, harness} = await mount(snapshot(), {clipboard: false, handler: (body) => body.action === 'strategy.save' ? commandError('版本冲突：策略库已在其他位置更新', 'conflict') : undefined});
  await harness.clickButton('Change');
  await harness.clickButton('Edit strategy: 实现');
  await harness.setInput('sName', '改过');
  await harness.clickButton('Save');
  await harness.clickButton('Copy my draft content');
  assert.ok(harness.flatText().includes('The clipboard is unavailable; copy the draft content manually.'));
});

test('a response for another session is rejected and busy recovers', async () => {
  let first = true;
  const {harness} = await mount(snapshot(), {
    handler: (body) => {
      if (body.action === 'read' && first) { first = false; return ok(snapshot({sessionId: 'session-other'})); }
      return undefined;
    },
  });
  assert.ok(harness.text().includes('A response for a different session was rejected.'));
  assert.ok(harness.text().includes('No policy snapshot loaded.'));
  assert.equal(harness.button('Refresh server state'), null, 'the header refresh button is gone');
  await harness.clickButton('Try again');
  assert.ok(harness.flatText().includes('Concurrency and recursion'));
});

test('a cancelled read ignores its late response and a retry can load the snapshot', async () => {
  const pending = deferred();
  let readCount = 0;
  const server = createServer(snapshot());
  server.setHandler((body) => {
    if (body.action === 'read') {
      readCount += 1;
      if (readCount === 1) return pending.promise;
    }
    return undefined;
  });
  const harness = new Harness({server});
  await harness.settle(3);
  assert.ok(harness.text().includes('Reading…'));
  await harness.clickButton('Cancel wait');
  assert.ok(harness.text().includes('Reading cancelled; the panel will read again when reopened.'));
  pending.resolve(ok(snapshot()));
  await harness.settle();
  assert.ok(harness.text().includes('No policy snapshot loaded.'));
  assert.ok(!harness.flatText().includes('Concurrency and recursion'));
  await harness.clickButton('Try again');
  assert.ok(harness.flatText().includes('Concurrency and recursion'));
  assert.equal(readCount, 2);
});

test('unmount aborts an in-flight write and ignores the late result', async () => {
  const strategies = [fixedStrategy(A), fixedStrategy(A, {id: 's2', name: '备用'})];
  const server = createServer(snapshot({management: management({strategies})}));
  const pending = deferred();
  let enableSignal = null;
  server.setHandler((body, call) => {
    if (body.action === 'strategy.enable') { enableSignal = call.signal; return pending.promise; }
    return undefined;
  });
  const harness = new Harness({server});
  await harness.settle();
  await harness.clickButton('Change');
  await harness.clickPickRow('备用');
  assert.ok(enableSignal, 'enable request started');
  assert.equal(enableSignal.aborted, false);
  harness.unmount();
  assert.equal(enableSignal.aborted, true);
  pending.resolve(ok(snapshot({revision: 4})));
  await new Promise((resolve) => setImmediate(resolve));
  assert.equal(harness.postUnmountUpdates, 0);
});

test('cancelling a write requires a refresh before the next write and ignores the late result', async () => {
  const strategies = [fixedStrategy(A), fixedStrategy(A, {id: 's2', name: '备用'})];
  const server = createServer(snapshot({management: management({strategies})}));
  const pending = deferred();
  server.setHandler((body) => body.action === 'strategy.enable' ? pending.promise : undefined);
  const harness = new Harness({server});
  await harness.settle();
  await harness.clickButton('Change');
  await harness.clickPickRow('备用');
  assert.ok(harness.text().includes('Saving…'));
  await harness.clickButton('Cancel wait');
  assert.ok(harness.text().includes('Waiting cancelled; the Host may have applied the write. Refresh to confirm.'));
  assert.ok(harness.text().includes('Refresh is required before another write.'));
  pending.resolve(ok(snapshot({revision: 4})));
  await harness.settle();
  assert.ok(harness.text().includes('Refresh is required before another write.'), 'late write result must not clear the refresh requirement');
  await harness.clickButton('Refresh server state');
  assert.ok(!harness.text().includes('Refresh is required before another write.'));
  assert.ok(harness.flatText().includes('Choose a strategy for this session'), 'the refresh keeps the pick page open');
});

test('a transport rejection shows an error, clears busy and retries', async () => {
  let first = true;
  const {harness} = await mount(snapshot(), {
    handler: () => {
      if (first) { first = false; throw new Error('socket down'); }
      return undefined;
    },
  });
  assert.ok(harness.text().includes('Request failed: socket down'));
  assert.equal(harness.button('Refresh server state'), null, 'the header refresh button is gone');
  await harness.clickButton('Try again');
  assert.ok(harness.flatText().includes('Concurrency and recursion'));
});

test('execution insights keep the creation-time strategy name without versions or statistics', async () => {
  const {harness} = await mount(snapshot());
  await harness.clickButton('Insights');
  assert.ok(harness.flatText().includes('Insights'));
  assert.ok(!harness.text().includes('Execution records'));
  assert.ok(harness.text().includes('hello'));
  assert.ok(harness.text().includes('assistant/message'));
  assert.ok(!harness.text().includes('No execution insights yet.'));
  assert.ok(!/v\d/.test(harness.text()), 'records must not show a version');
  assert.ok(!harness.text().includes('Selection reason'), 'the reason row is removed');
  assert.ok(harness.flatText().includes('Records keep the strategy name from creation, even if the strategy is later renamed or deleted.'));
  assert.ok(harness.flatText().includes('The requested model is not the actual response; only a response with evidence counts as the actual model.'));
});

test('diagnostics and preview blocks stay out of the normal panel', async () => {
  const {harness} = await mount(snapshot());
  assert.ok(!harness.text().includes('Diagnostics'));
  assert.ok(!harness.text().includes('Injected-context preview'));
  assert.ok(!harness.text().includes('Creation-entry coverage'));
});

test('the 0.5.0 panel keeps diagnostics, the new-session default and the routing test out of the UI', async () => {
  const {harness} = await mount(snapshot({
    diagnostics: ['host note', '原生 subagent 诊断'],
    defaultSetting: {revision: 1, snapshot: {id: 's1', name: '实现', sourceId: 's1'}, conflict: null, modelConflict: null},
  }));
  assert.ok(!harness.text().includes('Status and diagnostics'));
  assert.ok(!harness.text().includes('host note'));
  assert.ok(!harness.text().includes('原生 subagent'));
  assert.ok(!harness.text().includes('New-session default'));
  assert.ok(!harness.text().includes('Test the routing'));
});

test('client snapshot guard accepts the optional default-authorization fields and their absence', () => {
  const {assertSnapshotShape} = pureApi();
  const withIssues = snapshot({
    defaultSetting: {revision: 1, snapshot: null, conflict: null, modelConflict: {unauthorized: [{provider: 'p', model: 'gone', name: 'Gone'}], unavailable: [{provider: 'p', model: 'off'}]}},
    management: management({initialized: {skipped: [{provider: 'p', model: 'gone', name: 'Gone', reason: 'fixed-target-unauthorized'}]}}),
  });
  const accepted = assertSnapshotShape(withIssues, 'session-1');
  assert.equal(accepted.defaultSetting.modelConflict.unauthorized.length, 1);
  assert.equal(accepted.management.initialized.skipped.length, 1);
  // Older Hosts omit both fields entirely; that stays a valid snapshot.
  const absent = snapshot();
  delete absent.management.initialized;
  delete absent.defaultSetting.modelConflict;
  assert.equal(assertSnapshotShape(absent, 'session-1').defaultSetting.revision, 0);
});

test('client snapshot guard rejects malformed optional authorization fields', () => {
  const {assertSnapshotShape} = pureApi();
  const defaultWith = (modelConflict) => snapshot({defaultSetting: {revision: 0, snapshot: null, conflict: null, modelConflict}});
  const initializedWith = (initialized) => snapshot({management: management({initialized})});
  const brokenCases = {
    'modelConflict is a string': defaultWith('bad'),
    'modelConflict is an array': defaultWith([]),
    'unauthorized is not an array': defaultWith({unauthorized: 'gone'}),
    'unauthorized row without a model': defaultWith({unauthorized: [{provider: 'p'}]}),
    'unauthorized row with an empty provider': defaultWith({unauthorized: [{provider: '', model: 'gone'}]}),
    'unavailable row with a non-string name': defaultWith({unavailable: [{provider: 'p', model: 'off', name: 3}]}),
    'initialized is not an object': initializedWith('ready'),
    'skipped is not an array': initializedWith({skipped: 'gone'}),
    'skipped row without a provider': initializedWith({skipped: [{model: 'gone', reason: 'unauthorized'}]}),
    'skipped row with a non-string reason': initializedWith({skipped: [{provider: 'p', model: 'gone', reason: 3}]}),
  };
  for (const [name, broken] of Object.entries(brokenCases)) assert.throws(() => assertSnapshotShape(broken, 'session-1'), /bad-snapshot/, name);
});

test('discarding a model note keeps the pool draft intact', async () => {
  const {harness} = await mount(multiSnapshot());
  await harness.clickButton('Model pool');
  await harness.checkControl('Model pool: B', true);
  assert.ok(harness.text().includes('2 / 3'));

  await harness.clickButton('Open ability card: A (p)');
  await harness.setInput('mNote', '临时说明');
  assert.ok(!harness.disabled('Discard note changes'));
  await harness.clickButton('Discard note changes');
  assert.equal(harness.value('mNote'), '');
  assert.ok(harness.disabled('Save note'));
  assert.ok(harness.text().includes('‹ Back to the model pool'), 'the ability card stays open');

  await harness.clickButton('‹ Back to the model pool');
  assert.equal(harness.control('Model pool: B').props.checked, true);
  assert.ok(harness.text().includes('2 / 3'));
});

test('discarding pool edits never clears another draft', async () => {
  const {harness} = await mount(multiSnapshot());
  await harness.clickButton('Model pool');
  await harness.checkControl('Model pool: B', true);

  const discardPool = harness.requireButton('Discard changes');
  await harness.clickButton('Open ability card: A (p)');
  await harness.setInput('mNote', '临时说明');
  discardPool.props.onClick({preventDefault() {}, stopPropagation() {}});
  await harness.settle();
  assert.equal(harness.value('mNote'), '临时说明');
  assert.ok(!harness.disabled('Save note'));
  assert.ok(harness.text().includes('‹ Back to the model pool'), 'a pool discard must not close the note detail');

  harness.confirmResult = true;
  await harness.clickButton('‹ Back to the model pool');
  assert.equal(harness.control('Model pool: B').props.checked, false);
  assert.ok(harness.text().includes('1 / 3'));
});

test('a tab abort during a pending write clears busy and keeps the refresh gate', async () => {
  const strategies = [fixedStrategy(A), fixedStrategy(A, {id: 's2', name: '备用'})];
  const server = createServer(snapshot({management: management({strategies})}));
  const pending = deferred();
  server.setHandler((body) => body.action === 'strategy.enable' ? pending.promise : undefined);
  const controller = new AbortController();
  const harness = new Harness({server, tabSignal: controller.signal});
  await harness.settle();
  await harness.clickButton('Change');
  await harness.clickPickRow('备用');
  assert.ok(harness.text().includes('Saving…'));

  controller.abort();
  await harness.settle();
  assert.ok(!harness.text().includes('Saving…'), 'busy must be released by the tab abort');
  assert.equal(harness.button('Cancel wait'), null, 'the panel must not stay stuck in a cancellable write');
  assert.ok(!harness.disabled('Refresh server state'));
  assert.ok(harness.text().includes('Waiting cancelled; the Host may have applied the write. Refresh to confirm.'));
  assert.ok(harness.text().includes('Refresh is required before another write.'));

  pending.resolve(ok(snapshot({revision: 4, management: management({strategies: strategies.concat(fixedStrategy(A, {id: 's3', name: '迟到结果'}))})})));
  await harness.settle();
  assert.ok(harness.text().includes('Refresh is required before another write.'), 'a late write result must not clear the refresh gate');
  assert.ok(!harness.text().includes('迟到结果'));

  harness.visible = false;
  harness.render();
  harness.tabSignal = new AbortController().signal;
  harness.visible = true;
  harness.render();
  await harness.settle();
  const refreshed = snapshot({revision: 5, management: management({strategies: strategies.concat(fixedStrategy(A, {id: 's4', name: '刷新后'}))})});
  server.setState(refreshed);
  await harness.clickButton('Refresh server state');
  assert.equal(server.calls.at(-1).body.action, 'read');
  assert.ok(harness.text().includes('刷新后'), 'the read after the abort must refresh the snapshot');
  assert.ok(!harness.text().includes('Refresh is required before another write.'));
  assert.ok(!harness.text().includes('Saving…'));
});

test('a tab abort during the first read clears busy and re-reads when visible again', async () => {
  const pending = deferred();
  let readCount = 0;
  const server = createServer(snapshot());
  server.setHandler((body) => {
    if (body.action === 'read') {
      readCount += 1;
      if (readCount === 1) return pending.promise;
    }
    return undefined;
  });
  const controller = new AbortController();
  const harness = new Harness({server, tabSignal: controller.signal});
  await harness.settle(3);
  assert.ok(harness.text().includes('Reading…'));

  controller.abort();
  await harness.settle();
  assert.ok(!harness.text().includes('Reading…'), 'busy must be released by the tab abort');
  assert.equal(harness.button('Refresh server state'), null, 'the header refresh button is gone');
  assert.ok(harness.text().includes('Reading cancelled; the panel will read again when reopened.'));
  assert.ok(harness.text().includes('No policy snapshot loaded.'));
  pending.resolve(ok(snapshot()));
  await harness.settle();
  assert.ok(harness.text().includes('No policy snapshot loaded.'), 'the late read result is ignored after an abort');

  harness.visible = false;
  harness.render();
  harness.tabSignal = new AbortController().signal;
  harness.visible = true;
  harness.render();
  await harness.settle();
  assert.equal(readCount, 2);
  assert.ok(harness.flatText().includes('Concurrency and recursion'));
  assert.ok(!harness.text().includes('Reading…'));
});

test('F-56: opening a new strategy pre-fills the typed default name', async () => {
  const strategies = [fixedStrategy(A, {id: 's1', name: '固-1'}), autoStrategy([A], {id: 's2', name: '灵-1'})];
  const {harness} = await mount(snapshot({management: management({strategies, pool: [poolEntry(A)]})}));
  await harness.clickButton('Change');
  await harness.clickButton('New strategy');
  assert.equal(harness.value('sName'), 'Fixed-2', 'English fixed count 1 → Fixed-2');
  await harness.setInput('sType', 'auto');
  assert.equal(harness.value('sName'), 'Auto-2', 'unrenamed switch follows to the English auto default');
  await harness.setInput('sName', '我的策略');
  await harness.setInput('sType', 'fixed');
  assert.equal(harness.value('sName'), '我的策略', 'renamed drafts keep the user name');
});

test('model pool rows show reasoning levels and the ability card', async () => {
  const start = snapshot({
    management: management({pool: [poolEntry(A), poolEntry(B), poolEntry(C)], strategies: [fixedStrategy(A)]}),
    candidates: [candidate(A), candidate(B, {reasoning: {efforts: [], defaultEffort: ''}}), candidate(C, {reasoning: {efforts: [{id: 'x', name: '极低'}], defaultEffort: 'x'}})],
  });
  const {server, harness} = await mount(start);
  await harness.clickButton('Model pool');
  assert.ok(harness.flatText().includes('Reasoning levels: 低 · 中 · 高 (default 中)'));
  assert.ok(harness.flatText().includes('Reasoning levels: —'));
  assert.ok(harness.flatText().includes('Reasoning levels: 极低 (default 极低)'));
  assert.ok(harness.flatText().includes('No ability card yet'));

  await harness.clickButton('Open ability card: A (p)');
  const title = harness.findHost((node) => String(node.props.id || '').endsWith('-modelDetailTitle'));
  assert.ok(title, 'ability card title exists');
  assert.equal(flat(textOf(title)), 'Ability card A · p');
  assert.ok(!harness.text().includes('Short description'), 'the short description field and its input are gone');
  const noteField = harness.findHost((node) => String(node.props.id || '').endsWith('-mNote'));
  assert.ok(noteField, 'one ability card field remains');
  assert.equal(noteField.props['aria-label'], 'Ability card', 'the single field is labelled by the shared heading');
  assert.ok(harness.text().includes('Describe use cases and limits only; do not record prices or performance conclusions.'));
  assert.ok(harness.text().includes('Saving the note only: it takes effect on the next main-Agent model call.'));
  assert.ok(!/v\d/.test(harness.text()), 'the ability card must not show a version');
  const saved = snapshot({
    revision: 4,
    management: management({pool: [poolEntry(A, {note: '场景说明'})], strategies: [fixedStrategy(A)], active: {strategyId: 's1', appliedAt: 1, snapshot: applied(A)}}),
  });
  server.setHandler((body) => body.action === 'pool.note' ? ok(saved) : undefined);
  await harness.setInput('mNote', '场景说明');
  await harness.clickButton('Save note');
  assert.equal(server.calls.at(-1).body.action, 'pool.note');
  assert.ok(harness.flatText().includes('Ability card saved; it takes effect on the next main-Agent model call.'));
});

test('F-52: the pool row marks a preset entry and the ability card names its source', async () => {
  const preset = multiSnapshot({management: management({pool: [poolEntry(A, {purpose: '适合写代码', note: '限制', source: 'preset'})]})});
  const {harness} = await mount(preset);
  await harness.clickButton('Model pool');
  assert.ok(harness.flatText().includes('Preset'), 'the pool row marks the preset source');
  await harness.clickButton('Open ability card: A (p)');
  assert.ok(harness.flatText().includes('Filled from a preset card'), 'the ability card says where the text came from');
});

test('F-52 (2026-11-24): a blank in-pool row and an out-of-pool row show the preset as their effective card', async () => {
  // The Host puts the effective preset content into `savedCard` for every
  // candidate; the pool row must show it like the ability-card editor does.
  // Candidate C has neither a preset nor a description and keeps the empty
  // label — that is the correct fallback for a genuinely unmatched model.
  const snap = multiSnapshot({
    management: management({pool: [poolEntry(A)]}),
    candidates: [
      candidate(A, {savedCard: {provider: A.provider, model: A.model, purpose: '预设场景', note: '预设限制', source: 'preset'}}),
      candidate(B, {savedCard: {provider: B.provider, model: B.model, purpose: '池外预设场景', note: '', source: 'preset'}}),
      candidate(C, {description: ''}),
    ],
  });
  const {harness} = await mount(snap);
  await harness.clickButton('Model pool');
  const text = harness.flatText();
  assert.ok(text.includes('预设场景'), 'the blank in-pool row shows the effective preset scenarios');
  assert.ok(text.includes('池外预设场景'), 'the out-of-pool row shows the effective preset scenarios');
  const cRow = text.slice(text.indexOf('C p'), text.indexOf('C p') + 300);
  assert.ok(cRow.includes('No ability card yet'), 'a genuinely unmatched candidate keeps the empty label');
});

test('PR #4: the pool cap is reported at 24 and the 25th candidate is refused', async () => {
  const routes = Array.from({length: 24}, (_, index) => ({provider: 'p', model: `m${index}`}));
  const start = snapshot({
    management: management({pool: routes.map((route) => poolEntry(route)), active: null}),
    candidates: [...routes.map((route) => candidate(route)), candidate({provider: 'p', model: 'm24'})],
  });
  const {harness} = await mount(start);
  await harness.clickButton('Model pool');
  assert.ok(harness.text().includes('24 / 25'), 'the draft count shows the saved cap');
  await harness.checkControl('Model pool: M24', true);
  // The cap is reported instead of silently ignoring the click.
  assert.ok(harness.text().includes('The model pool is limited to 24 models.'), 'the cap is reported');
  assert.equal(harness.control('Model pool: M24').props.checked, false, 'the 25th candidate is not added');
});

test('PR #4: the empty-pool hint still renders after the two texts were merged', async () => {
  const {harness} = await mount(snapshot({management: management({pool: []}), candidates: []}));
  await harness.clickButton('Change');
  await harness.clickButton('New strategy');
  // The two identical texts became one key; the sentence itself is unchanged.
  assert.ok(harness.flatText().includes('The model pool is empty. Add and save models on the model pool page first.'));
});

test('PR #4: a record without evidenceKind falls back to the legacy evidence field', async () => {
  const legacy = (id, evidence) => ({id, label: id, status: 'admitted', requestedProvider: 'p', requestedModel: 'a', evidence, strategyId: 's1', strategyName: 'Main', strategyVersion: 1, version: 3, createdAt: 1700000000000});
  const {harness} = await mount(snapshot({runs: [legacy('c1', 'pending'), legacy('c2', 'request/header')]}));
  await harness.clickButton('Insights');
  // An older Host sends only `evidence`. Each legacy value keeps its own
  // meaning: the fallback is a chain, not one blanket default.
  assert.ok(harness.flatText().includes('pending (no response yet)'), 'the legacy pending field is read as the pending kind');
  assert.ok(harness.flatText().includes('request/header (no response yet)'), 'the legacy request field is read as the requested kind');
  assert.ok(harness.flatText().includes('Not confirmed'), 'a request without an actual response is not shown as one');
});

test('PR #4: a conflict from an older Host without a code is still recognized', async () => {
  const {harness} = await mount(snapshot(), {handler: (body) => body.action === 'strategy.save' ? commandError('版本冲突：策略库已在其他位置更新，请刷新后重试') : undefined});
  await harness.clickButton('Change');
  await harness.clickButton('Edit strategy: 实现');
  await harness.setInput('sName', '改名');
  await harness.clickButton('Save');
  // The code is the stable fact; the sentence match stays as the fallback for
  // a Host that does not send one.
  assert.ok(harness.flatText().includes('Version conflict, not written'));
  assert.ok(harness.flatText().includes('Your draft'));
});

test('F-74: a new fixed draft starts empty and refuses to save without a target', async () => {
  const {server, harness} = await mount(newDraftSnapshot([poolEntry(A), poolEntry(B)], [candidate(A), candidate(B)]));
  await openNewDraft(harness);
  assert.equal(harness.value('sName'), 'Fixed-1', 'the typed default name still follows the type');
  assert.equal(harness.value('sType'), 'fixed');
  assert.equal(harness.control('Fixed model: A').props.checked, false, 'no target is pre-filled');
  assert.equal(harness.control('Fixed model: B').props.checked, false);
  assert.equal(harness.input('sText'), null, 'a fixed draft carries no routing-rules note');
  assert.ok(harness.flatText().includes(t('fixedTargetHint')), 'the fixed panel says what the target means');
  await harness.clickButton('Save');
  assert.ok(harness.flatText().includes(t('errFixed')), 'the empty target is refused, not filled in');
  assert.equal(server.calls.filter((call) => call.body.action === 'strategy.save').length, 0);
});

test('F-74: the auto template pre-fills the authorized and available pool routes in pool order', async () => {
  const {templateCandidates, TEMPLATE_TEXT, STRATEGY_TEMPLATES} = pureApi();
  assert.equal(TEMPLATE_TEXT, '根据任务所需输入、工具和交付物选择候选；必要条件未满足或未经核实的，不作为合适候选。');
  assert.deepEqual([...Object.keys(STRATEGY_TEMPLATES)], ['fixed-v1', 'auto-v1'],
    'the two templates are code constants');
  assert.deepEqual({...STRATEGY_TEMPLATES['fixed-v1']}, {type: 'fixed', prefill: 'none', text: ''},
    'fixed-v1 fills nothing');
  assert.deepEqual({...STRATEGY_TEMPLATES['auto-v1']}, {type: 'auto', prefill: 'pool', text: TEMPLATE_TEXT});
  // One route of each unavailable kind is left out; the pool order is kept.
  const pool = [
    poolEntry(C), poolEntry(A),
    poolEntry(B, {authorized: false}),
    poolEntry({provider: 'q', model: 'd'}, {available: false}),
  ];
  assert.deepEqual([...templateCandidates(pool)], [key(C), key(A)]);
  const {harness} = await mount(newDraftSnapshot(pool, [
    candidate(A), candidate(B), candidate(C), candidate({provider: 'q', model: 'd'}, {available: false}),
  ]));
  await openNewDraft(harness);
  await harness.setInput('sType', 'auto');
  const options = harness.requireInput('sRoutingDefault').props.children.flat(Infinity).filter(Boolean);
  assert.deepEqual(options.map((option) => option.props.value), ['', key(C), key(A)],
    'the offered candidates are the exact routes in pool order');
  assert.equal(harness.value('sText'), TEMPLATE_TEXT, 'the note starts with the template wording');
});

test('F-74: same-named models of two providers stay two candidates', async () => {
  const one = {provider: 'p1', model: 'm'};
  const two = {provider: 'p2', model: 'm'};
  const {templateCandidates} = pureApi();
  const keys = [...templateCandidates([poolEntry(one), poolEntry(two)])];
  assert.deepEqual(keys, [key(one), key(two)], 'the exact provider/model pairs are kept apart');
  assert.notEqual(keys[0], keys[1]);
  const {harness} = await mount(newDraftSnapshot([poolEntry(one), poolEntry(two)], [candidate(one), candidate(two)]));
  await openNewDraft(harness);
  await harness.setInput('sType', 'auto');
  const boxes = harness.hostNodes().filter((node) => node.type === 'input'
    && String(node.props['aria-label'] || '').startsWith('Candidates: '));
  assert.equal(boxes.length, 2, 'two candidate rows, one per pair');
  const options = harness.requireInput('sRoutingDefault').props.children.flat(Infinity).filter(Boolean);
  assert.deepEqual(options.map((option) => option.props.value), ['', key(one), key(two)],
    'the panel offers both pairs');
});

test('F-74: no authorized and available route leaves the auto template empty and explains it', async () => {
  const {TEMPLATE_TEXT} = pureApi();
  const pool = [poolEntry(A, {authorized: false}), poolEntry(B, {available: false})];
  const candidates = [candidate(A, {authorized: false}), candidate(B, {available: false})];
  const {server, harness} = await mount(newDraftSnapshot(pool, candidates));
  await openNewDraft(harness);
  await harness.setInput('sType', 'auto');
  assert.ok(harness.flatText().includes(t('templateEmpty')), 'the empty template says why nothing was pre-filled');
  assert.equal(harness.requireInput('sRoutingDefault').props.disabled, true, 'the fallback offers nothing');
  assert.equal(harness.value('sText'), TEMPLATE_TEXT, 'the note is still the template wording');
  await harness.clickButton('Save');
  assert.ok(harness.flatText().includes(t('errModels')), 'the existing candidate error still blocks the save');
  assert.equal(server.calls.filter((call) => call.body.action === 'strategy.save').length, 0);
});

test('F-74: editing a saved auto strategy never applies the template', async () => {
  const strategy = autoStrategy([A, B], {id: 's1', name: '灵-1', strategyText: '旧说明'});
  const appliedAuto = applied(A, {
    type: 'auto', models: [A, B], fixedProvider: '', fixedModel: '', strategyText: '旧说明',
  });
  const {harness} = await mount(snapshot({
    management: management({
      pool: [poolEntry(A), poolEntry(B, {authorized: false})],
      strategies: [strategy],
      active: {strategyId: 's1', appliedAt: 1, snapshot: appliedAuto},
    }),
    candidates: [candidate(A), candidate(B, {authorized: false})],
  }));
  await harness.clickButton('Edit strategy: 灵-1');
  assert.equal(harness.control('Candidates: A').props.checked, true);
  assert.equal(harness.control('Candidates: B').props.checked, true, 'the template would drop B; an edit keeps it');
  assert.equal(harness.value('sText'), '旧说明', 'the stored note is not replaced by the template wording');
});

test('F-74: switching an auto draft to fixed never turns the first candidate into a target', async () => {
  const {server, harness} = await mount(newDraftSnapshot([poolEntry(A), poolEntry(B)], [candidate(A), candidate(B)]));
  await openNewDraft(harness);
  await harness.setInput('sType', 'auto');
  assert.equal(harness.control('Candidates: A').props.checked, true);
  assert.equal(harness.control('Candidates: B').props.checked, true);
  await harness.setInput('sType', 'fixed');
  assert.equal(harness.control('Fixed model: A').props.checked, false,
    'the first candidate is not picked for the user');
  assert.equal(harness.control('Fixed model: B').props.checked, false);
  await harness.clickButton('Save');
  assert.ok(harness.flatText().includes(t('errFixed')), 'the empty target and the empty set are both refused');
  assert.equal(server.calls.filter((call) => call.body.action === 'strategy.save').length, 0);
});

test('F-74: a picked target survives a type round trip while an unusable one does not', async () => {
  const {routeUsable} = pureApi();
  const start = newDraftSnapshot([poolEntry(A), poolEntry(B)], [candidate(A), candidate(B)]);
  assert.equal(routeUsable(start, key(B)), true);
  assert.equal(routeUsable(start, key({provider: 'p', model: 'gone'})), false,
    'a route outside the pool never becomes a target');
  const kept = await mount(start);
  await openNewDraft(kept.harness);
  await kept.harness.checkControl('Fixed model: B', true);
  await kept.harness.setInput('sType', 'auto');
  await kept.harness.setInput('sType', 'fixed');
  assert.equal(kept.harness.control('Fixed model: B').props.checked, true, 'the picked target comes back');
  assert.equal(kept.harness.control('Fixed model: A').props.checked, false, 'and it is the only target');
  // A target the Host stops serving is dropped instead of kept silently.
  const stale = newDraftSnapshot([poolEntry(A), poolEntry(B, {available: false})],
    [candidate(A), candidate(B, {available: false})]);
  assert.equal(routeUsable(stale, key(B)), false);
  const dropped = await mount(stale);
  await openNewDraft(dropped.harness);
  await dropped.harness.checkControl('Fixed model: B', true);
  await dropped.harness.setInput('sType', 'auto');
  await dropped.harness.setInput('sType', 'fixed');
  assert.equal(dropped.harness.control('Fixed model: B').props.checked, false, 'an unusable target is not kept');
});

test('F-74: the auto template note is cleared on a switch to fixed and a user note is kept', async () => {
  const {TEMPLATE_TEXT} = pureApi();
  const start = newDraftSnapshot([poolEntry(A)], [candidate(A)]);
  const cleared = await mount(start, {handler: saveOk()});
  await openNewDraft(cleared.harness);
  await cleared.harness.setInput('sType', 'auto');
  assert.equal(cleared.harness.value('sText'), TEMPLATE_TEXT);
  await cleared.harness.setInput('sType', 'fixed');
  await cleared.harness.checkControl('Fixed model: A', true);
  await cleared.harness.clickButton('Save');
  assert.equal(cleared.server.calls.at(-1).body.strategy.strategyText, '',
    'the template note is not forced onto a fixed strategy');
  const kept = await mount(start);
  await openNewDraft(kept.harness);
  await kept.harness.setInput('sType', 'auto');
  await kept.harness.setInput('sText', '只使用 A');
  await kept.harness.setInput('sType', 'fixed');
  await kept.harness.setInput('sType', 'auto');
  assert.equal(kept.harness.value('sText'), '只使用 A', 'the user wording survives the round trip');
});

test('F-74: the template never travels in the strategy body', async () => {
  const start = newDraftSnapshot([poolEntry(A), poolEntry(B)], [candidate(A), candidate(B)]);
  const {server, harness} = await mount(start, {handler: saveOk()});
  await openNewDraft(harness);
  await harness.checkControl('Fixed model: A', true);
  await harness.clickButton('Save');
  const body = server.calls.at(-1).body;
  assert.equal(body.action, 'strategy.save');
  assert.deepEqual(Object.keys(body.strategy).sort(),
    ['fixedModel', 'fixedProvider', 'models', 'name', 'strategyText', 'type'], 'no template field travels');
  assert.equal(body.strategy.strategyText, '');
  assert.equal(body.strategy.fixedModel, 'a');
  assert.deepEqual(body.strategy.models, [A]);
});

test('F-74: opening, switching and cancelling a new draft sends no write', async () => {
  const start = newDraftSnapshot([poolEntry(A), poolEntry(B)], [candidate(A), candidate(B)]);
  const {server, harness} = await mount(start);
  const before = server.calls.length;
  await openNewDraft(harness);
  await harness.setInput('sType', 'auto');
  await harness.setInput('sType', 'fixed');
  harness.confirmResult = true;
  await harness.clickButton('‹ Back to the strategy list');
  const writes = server.calls.slice(before).filter((call) => call.body.action !== 'read');
  assert.deepEqual(writes.map((call) => call.body.action), [], 'a template is local state only');
  assert.ok(harness.flatText().includes('Choose a strategy for this session'), 'the editor closed back to the list');
});

test('F-74: the auto template pre-fills no fallback and the body carries none', async () => {
  const {TEMPLATE_TEXT} = pureApi();
  const start = newDraftSnapshot([poolEntry(A)], [candidate(A)]);
  const {server, harness} = await mount(start, {handler: saveOk()});
  await openNewDraft(harness);
  await harness.setInput('sType', 'auto');
  assert.equal(harness.value('sRoutingDefault'), '', 'no fallback is pre-filled');
  assert.ok(harness.flatText().includes(t('routingNone')), 'the empty choice reuses the shared wording');
  await harness.clickButton('Save');
  const body = server.calls.at(-1).body;
  assert.equal(body.strategy.routingDefault, undefined, 'no fallback travels');
  assert.equal(body.strategy.strategyText, TEMPLATE_TEXT, 'the template note travels as the user-visible rules');
});

test('F-74: the template candidates stay within the mirrored model ceiling', () => {
  const {templateCandidates} = pureApi();
  const max = Number(source.match(/const MAX_MODELS = (\d+);/)[1]);
  assert.ok(Number.isSafeInteger(max) && max > 0, 'the mirrored ceiling is a decimal integer');
  const routes = Array.from({length: max}, (_, index) => ({provider: 'p', model: `m${index}`}));
  const keys = [...templateCandidates(routes.map((route) => poolEntry(route)))];
  assert.equal(keys.length, max, 'every authorized and available route is offered');
  assert.ok(keys.length <= max, 'the pool ceiling bounds the template');
  // The Host caps the pool at the same number, so the one-larger list cannot
  // come from a real snapshot. The template still reports what it is handed
  // instead of truncating a list the Host has already bounded.
  const extra = routes.concat({provider: 'p', model: 'extra'});
  assert.equal([...templateCandidates(extra.map((route) => poolEntry(route)))].length, max + 1);
});

test('F-74: the two new dictionary keys carry the confirmed wording', () => {
  assert.equal(en.fixedTargetHint, 'Only the model you pick is used. When it is unavailable the delegation is refused, '
    + 'never switched.');
  assert.equal(zh.fixedTargetHint, '仅使用你选择的固定模型；不可用时拒绝委派，不自动替换。');
  assert.equal(en.templateEmpty, 'No candidate was pre-filled: the model pool has no model that is both '
    + 'Host-authorized and available. Check the model pool, or pick a candidate yourself.');
  assert.equal(zh.templateEmpty, '未预填候选：模型池里没有同时满足宿主授权与可用的模型。请检查模型池，或自行选择候选。');
});

test('F-76: snapshot guard accepts the global library and rejects malformed global fields', () => {
  const {assertSnapshotShape} = pureApi();
  const strategy = globalStrategy();
  const withGlobal = snapshot({
    globalStrategy: strategy, globalStrategies: [strategy], globalActiveStrategyId: 'g1', globalEnabled: true,
    globalRevision: 2,
    effective: {
      source: 'global', revision: 3, strategyId: 'g1', strategyName: '全局兜底', strategyVersion: 1, strategyType: 'auto',
    },
    scope: {global: {enabled: true, name: '全局兜底', type: 'auto', version: 1, revision: 2}},
  });
  const accepted = assertSnapshotShape(withGlobal, 'session-1');
  assert.equal(accepted.globalStrategy.name, '全局兜底');
  assert.equal(accepted.globalRevision, 2);
  assert.equal(accepted.effective.source, 'global');
  assert.equal(accepted.globalStrategies.length, 1);
  assert.equal(accepted.globalStrategies[0].id, 'g1');
  assert.equal(accepted.globalActiveStrategyId, 'g1');
  assert.equal(accepted.globalEnabled, true);
  // Older Host snapshots omit every global field and stay readable.
  const older = snapshot();
  delete older.globalStrategy;
  delete older.globalStrategies;
  delete older.globalActiveStrategyId;
  delete older.globalEnabled;
  delete older.globalRevision;
  const olderAccepted = assertSnapshotShape(older, 'session-1');
  assert.equal(olderAccepted.globalStrategy, undefined);
  assert.equal(olderAccepted.globalStrategies, undefined);
  // A null selection with an empty library is the unconfigured state.
  const unconfigured = assertSnapshotShape(globalSnapshot({
    globalStrategy: null, globalStrategies: [], globalActiveStrategyId: '', globalEnabled: false, globalRevision: 0,
  }), 'session-1');
  assert.equal(unconfigured.globalStrategy, null);
  assert.deepEqual(unconfigured.globalStrategies, []);
  assert.equal(unconfigured.globalActiveStrategyId, '');
  assert.equal(unconfigured.globalEnabled, false);
  const noEnabled = globalStrategy();
  delete noEnabled.enabled;
  const brokenCases = {
    'globalRevision is not an integer': snapshot({globalRevision: 1.5}),
    'globalRevision is negative': snapshot({globalRevision: -1}),
    'globalStrategy is a string': snapshot({globalStrategy: 'g'}),
    'globalStrategy has an unknown type': snapshot({globalStrategy: globalStrategy({type: 'inherit'})}),
    'globalStrategy has no id': snapshot({globalStrategy: globalStrategy({id: 3})}),
    'globalStrategy has a malformed model': snapshot({globalStrategy: globalStrategy({models: [{provider: 'p'}]})}),
    'globalStrategy has a malformed routingDefault': snapshot({
      globalStrategy: globalStrategy({routingDefault: {provider: 'p'}}),
    }),
    'globalStrategy has no enabled flag': snapshot({globalStrategy: noEnabled}),
    'globalStrategies is not an array': snapshot({globalStrategies: 'g'}),
    'globalStrategies contains a malformed entry': snapshot({globalStrategies: [globalStrategy({type: 'inherit'})]}),
    'globalStrategies entry has no enabled flag': snapshot({globalStrategies: [noEnabled]}),
    'globalActiveStrategyId is not a string': snapshot({globalActiveStrategyId: 3}),
    'globalEnabled is not a boolean': snapshot({globalEnabled: 'yes'}),
    'scope.global is an array': snapshot({scope: {global: []}}),
  };
  for (const [name, broken] of Object.entries(brokenCases)) {
    assert.throws(() => assertSnapshotShape(broken, 'session-1'), /bad-snapshot/, name);
  }
});

test('F-76: the global main page and its sidebar entry share one id at order 30', async () => {
  const server = createServer(globalSnapshot());
  const harness = new Harness({server, global: true});
  assert.equal(harness.mainRegistration.name, 'main');
  assert.equal(harness.mainRegistration.key, 'subagent-policy-global');
  assert.equal(harness.mainRegistration.locale, 'lez.subagentPolicy');
  assert.equal(harness.panelRegistrations.length, 1);
  const {definition, component} = harness.panelRegistrations[0];
  assert.equal(definition.name, 'sidebar.panellist');
  assert.equal(definition.id, harness.mainRegistration.key);
  assert.equal(definition.order, 30);
  assert.equal(definition.locale, 'lez.subagentPolicy');
  assert.equal(definition.label(), 'globalPanelLabel');
  assert.equal(en.globalPanelLabel, 'Subagent model policy');
  assert.equal(zh.globalPanelLabel, '子智能体模型策略');
  const icon = component({size: 18, active: true});
  assert.equal(icon.type, 'svg');
  assert.equal(icon.props.width, 18);
  assert.equal(icon.props.height, 18);
});

test('F-76: the unconfigured global page reads the shared snapshot and explains the switch', async () => {
  const snap = globalSnapshot({
    candidates: [candidate(A), candidate(B), candidate(C, {authorized: false})],
    management: management({pool: [], strategies: [], active: null}),
  });
  const {server, harness} = await mountGlobal(snap);
  const reads = server.calls.filter((call) => call.body.action === 'read');
  assert.equal(reads.length, 1);
  assert.equal(reads[0].sessionId, 'session-1');
  assert.ok(harness.flatText().includes('Not configured'));
  assert.ok(harness.flatText().includes('Host-authorized: 2'));
  assert.ok(!harness.flatText().includes('In effect'), 'the global page never shows the session in-effect label');
  assert.ok(harness.flatText().includes('Configure a global strategy first'));
  assert.ok(harness.flatText().includes('Global strategy management. Project- and session-level strategies'));
  assert.equal(harness.disabled('Choose'), false);
  assert.ok(harness.button('Global strategy library'), 'the home page keeps an entry into the library');
  assert.equal(harness.switchBox('globalToggle').props.disabled, true, 'the switch waits for a selected strategy');
  assert.equal(harness.switchBox('globalToggle').props.checked, false);
});

test('F-76: the global switch sends global.enable and keeps the stored library on disable', async () => {
  const strategy = globalStrategy();
  const base = globalSnapshot({
    globalStrategy: strategy, globalStrategies: [strategy], globalActiveStrategyId: 'g1', globalEnabled: true,
    globalRevision: 5, candidates: [candidate(A), candidate(B)],
    management: management({pool: [poolEntry(A), poolEntry(B)], strategies: [], active: null}),
  });
  let state = base;
  const server = createServer(state);
  server.setHandler((body) => {
    if (body.action !== 'global.enable') return undefined;
    state = globalSnapshot({
      globalStrategy: strategy, globalStrategies: [strategy], globalActiveStrategyId: 'g1',
      globalEnabled: body.enabled, globalRevision: state.globalRevision + 1, candidates: base.candidates,
      management: management({pool: [poolEntry(A), poolEntry(B)], strategies: [], active: null}),
    });
    return ok(state);
  });
  const {harness} = await mountGlobal(null, {server});
  assert.ok(harness.flatText().includes('全局兜底'));
  assert.ok(harness.text().includes('a · b'));
  assert.equal(harness.switchBox('globalToggle').props.checked, true);
  await harness.toggleSwitch('globalToggle', false);
  const off = server.calls.at(-1).body;
  assert.deepEqual(Object.keys(off).sort(), ['action', 'enabled', 'expectedGlobalRevision']);
  assert.equal(off.action, 'global.enable');
  assert.equal(off.expectedGlobalRevision, 5);
  assert.equal(off.enabled, false);
  assert.equal(harness.switchBox('globalToggle').props.checked, false);
  assert.ok(harness.flatText().includes('Not enabled'));
  assert.ok(harness.flatText().includes('Global fallback disabled; the configuration is kept.'));
  assert.equal(harness.pickRow('全局兜底'), null, 'toggling stays on the home page');
  await harness.toggleSwitch('globalToggle', true);
  const on = server.calls.at(-1).body;
  assert.equal(on.action, 'global.enable');
  assert.equal(on.expectedGlobalRevision, 6);
  assert.equal(on.enabled, true);
  assert.equal(harness.switchBox('globalToggle').props.checked, true);
  assert.ok(harness.flatText().includes('Global fallback enabled.'));
  assert.ok(server.calls.filter((call) => call.body.action !== 'read')
    .every((call) => call.body.action === 'global.enable'), 'only the switch action is sent');
});

test('F-76: the global editor lists only host-authorized candidates and saves an auto strategy', async () => {
  const unauthorized = candidate(C, {authorized: false});
  const base = globalSnapshot({
    globalStrategy: null, globalStrategies: [], globalActiveStrategyId: '', globalEnabled: false,
    globalRevision: 2, candidates: [candidate(A), candidate(B), unauthorized],
    management: management({pool: [poolEntry(A)], strategies: [], active: null}),
  });
  let state = base;
  const server = createServer(state);
  server.setHandler((body) => {
    if (body.action !== 'global.strategy.save') return undefined;
    state = globalSnapshot({
      globalStrategy: null, globalStrategies: [...state.globalStrategies, body.strategy],
      globalActiveStrategyId: '', globalEnabled: false, globalRevision: state.globalRevision + 1,
      candidates: base.candidates,
      management: management({pool: [poolEntry(A)], strategies: [], active: null}),
    });
    return ok(state);
  });
  const {harness} = await mountGlobal(null, {server});
  await harness.clickButton('Choose');
  assert.ok(harness.flatText().includes('Global strategy library'));
  assert.ok(harness.byClass('lezsp-empty'), 'the empty global library shows its empty state');
  assert.ok(harness.flatText().includes('The strategy library is still empty.'));
  await harness.clickButton('New strategy');
  assert.ok(harness.flatText().includes('Edit global strategy'));
  assert.equal(harness.value('globalName'), 'Global-1');
  assert.ok(harness.control('Fixed model: A'), 'the fixed list offers the authorized candidate');
  assert.equal(harness.control('Fixed model: C'), null, 'an unauthorized candidate is not offered');
  await harness.setInput('globalType', 'auto');
  const writesBeforeSave = server.calls.filter((call) => call.body.action !== 'read');
  assert.equal(writesBeforeSave.length, 0, 'opening and switching only edit the draft');
  assert.equal(harness.control('Candidates: C'), null);
  await harness.checkControl('Candidates: A', true);
  await harness.checkControl('Candidates: B', true);
  await harness.setInput('globalText', '按能力卡选择');
  const keyB = JSON.stringify([B.provider, B.model]);
  await harness.setInput('globalRouting', keyB);
  await harness.clickButton('Save');
  const save = server.calls.find((call) => call.body.action === 'global.strategy.save');
  assert.ok(save, 'saving sends global.strategy.save');
  assert.deepEqual(Object.keys(save.body).sort(), ['action', 'expectedGlobalRevision', 'strategy']);
  assert.equal(save.body.expectedGlobalRevision, 2);
  const strategy = save.body.strategy;
  assert.match(strategy.id, /^global-/);
  assert.equal(strategy.name, 'Global-1');
  assert.equal(strategy.type, 'auto');
  assert.equal(strategy.version, 1);
  assert.equal(strategy.enabled, true);
  assert.deepEqual(strategy.models, [A, B]);
  assert.equal(strategy.fixedProvider, '');
  assert.equal(strategy.fixedModel, '');
  assert.equal(strategy.strategyText, '按能力卡选择');
  assert.deepEqual(strategy.routingDefault, B);
  assert.ok(harness.flatText().includes('Global strategy saved'));
  assert.ok(harness.flatText().includes('Global-1'));
  assert.ok(harness.text().includes('a, b'));
  assert.ok(harness.flatText().includes('Global strategy library'), 'saving returns to the library list');
  assert.ok(harness.button('New strategy'));
});

test('F-76: a fixed global strategy validates its target and a rejected save keeps the draft', async () => {
  const base = globalSnapshot({
    globalStrategy: null, globalStrategies: [], globalActiveStrategyId: '', globalEnabled: false,
    globalRevision: 2, candidates: [candidate(A), candidate(B)],
    management: management({pool: [], strategies: [], active: null}),
  });
  const server = createServer(base);
  server.setHandler((body) => body.action === 'global.strategy.save'
    ? commandError('全局策略引用的模型不在宿主放行清单中', 'global-model') : undefined);
  const {harness} = await mountGlobal(null, {server});
  await harness.clickButton('Choose');
  await harness.clickButton('New strategy');
  await harness.clickButton('Save');
  assert.ok(harness.flatText().includes('Select one fixed model.'));
  assert.equal(server.calls.filter((call) => call.body.action === 'global.strategy.save').length, 0);
  await harness.checkControl('Fixed model: B', true);
  await harness.setInput('globalName', 'Global fixed');
  await harness.clickButton('Save');
  const save = server.calls.find((call) => call.body.action === 'global.strategy.save');
  assert.ok(save);
  assert.equal(save.body.expectedGlobalRevision, 2);
  assert.match(save.body.strategy.id, /^global-/);
  assert.equal(save.body.strategy.type, 'fixed');
  assert.deepEqual(save.body.strategy.models, [B]);
  assert.equal(save.body.strategy.fixedProvider, 'p');
  assert.equal(save.body.strategy.fixedModel, 'b');
  assert.equal(save.body.strategy.strategyText, '');
  assert.equal(save.body.strategy.enabled, true);
  assert.ok(harness.flatText().includes('Edit global strategy'), 'the editor stays open after a rejection');
  assert.ok(harness.text().includes('全局策略引用的模型不在宿主放行清单中'), 'the Host message is shown');
  assert.equal(harness.value('globalName'), 'Global fixed');
  assert.equal(harness.control('Fixed model: B').props.checked, true);
});

test('F-76: stop using clears the global selection through global.select and keeps the library', async () => {
  const strategy = globalStrategy({
    type: 'fixed', models: [A], fixedProvider: 'p', fixedModel: 'a', strategyText: '', routingDefault: undefined,
  });
  const base = globalSnapshot({
    globalStrategy: strategy, globalStrategies: [strategy], globalActiveStrategyId: 'g1', globalEnabled: false,
    globalRevision: 7, candidates: [candidate(A)],
    management: management({pool: [], strategies: [], active: null}),
  });
  const server = createServer(base);
  server.setHandler((body) => {
    if (body.action !== 'global.select') return undefined;
    const next = globalSnapshot({
      globalStrategy: null, globalStrategies: [strategy], globalActiveStrategyId: '', globalEnabled: false,
      globalRevision: 8, candidates: base.candidates,
      management: management({pool: [], strategies: [], active: null}),
    });
    server.setState(next);
    return ok(next);
  });
  const {harness} = await mountGlobal(null, {server});
  await harness.clickButton('Stop using');
  const clear = server.calls.find((call) => call.body.action === 'global.select');
  assert.ok(clear);
  assert.deepEqual(Object.keys(clear.body).sort(), ['action', 'expectedGlobalRevision', 'id']);
  assert.equal(clear.body.id, '');
  assert.equal(clear.body.expectedGlobalRevision, 7);
  assert.ok(harness.flatText().includes('Not configured'));
  assert.ok(harness.flatText().includes('This layer no longer uses a strategy.'));
  assert.equal(harness.switchBox('globalToggle').props.disabled, true);
  assert.equal(harness.button('Stop using'), null, 'the stopped selection hides its stop action');
  await harness.clickButton('Global strategy library');
  assert.ok(harness.pickRow('全局兜底'), 'stopping keeps the entry in the library');
  assert.ok(!harness.pickRow('全局兜底').props.className.split(/\s+/).includes('on'), 'no row is selected');
});

test('F-76: the global library lists strategies and highlights only the selected entry', async () => {
  const selected = globalStrategy();
  const other = globalStrategy({
    id: 'g2', name: '备用全局', type: 'fixed', models: [A], fixedProvider: 'p', fixedModel: 'a',
    strategyText: '', routingDefault: undefined, version: 2,
  });
  const base = globalSnapshot({
    globalStrategy: selected, globalStrategies: [selected, other], globalActiveStrategyId: 'g1',
    globalEnabled: false, globalRevision: 4, candidates: [candidate(A), candidate(B)],
    management: management({pool: [poolEntry(A)], strategies: [], active: null}),
  });
  const {server, harness} = await mountGlobal(base);
  assert.ok(harness.button('Change'));
  await harness.clickButton('Global strategy library');
  assert.ok(harness.flatText().includes('Global strategy library'));
  assert.ok(harness.button('‹ Back'));
  assert.ok(harness.button('New strategy'));
  const selectedEntry = harness.pickRow('全局兜底');
  const otherEntry = harness.pickRow('备用全局');
  assert.ok(selectedEntry && otherEntry);
  assert.ok(selectedEntry.parent.props.className.split(/\s+/).includes('on'), 'selected row reuses pick-row on');
  assert.ok(selectedEntry.props.className.split(/\s+/).includes('on'), 'selected entry carries the on class');
  assert.ok(!otherEntry.parent.props.className.split(/\s+/).includes('on'));
  assert.ok(!otherEntry.props.className.split(/\s+/).includes('on'));
  const selectedMark = harness.descendants(selectedEntry).find((node) => Boolean(node.props)
    && typeof node.props.className === 'string' && node.props.className.split(/\s+/).includes('lezsp-pick-mark'));
  assert.ok(selectedMark && selectedMark.props.className.split(/\s+/).includes('on'));
  assert.ok(harness.descendants(selectedEntry).some((node) => node.props?.className === 'lezsp-check'));
  assert.equal(selectedEntry.props['aria-pressed'], true);
  assert.equal(otherEntry.props['aria-pressed'], false);
  assert.ok(flat(textOf(selectedEntry)).includes('Agent chooses'));
  assert.ok(flat(textOf(selectedEntry)).includes('a, b'));
  assert.ok(flat(textOf(otherEntry)).includes('Fixed model'));
  assert.ok(flat(textOf(otherEntry)).includes('a'));
  assert.equal(harness.count('Chosen'), 1);
  assert.ok(!harness.flatText().includes('In effect'));
  assert.ok(!harness.flatText().includes('生效中'));
  assert.equal(server.calls.filter((call) => call.body.action !== 'read').length, 0,
    'opening the library sends nothing');
});

test('F-76: clicking a global library row selects it through global.select', async () => {
  const selected = globalStrategy();
  const other = globalStrategy({
    id: 'g2', name: '备用全局', type: 'fixed', models: [A], fixedProvider: 'p', fixedModel: 'a',
    strategyText: '', routingDefault: undefined, version: 2,
  });
  const base = globalSnapshot({
    globalStrategy: selected, globalStrategies: [selected, other], globalActiveStrategyId: 'g1',
    globalEnabled: false, globalRevision: 4, candidates: [candidate(A), candidate(B)],
    management: management({pool: [poolEntry(A)], strategies: [], active: null}),
  });
  let state = base;
  const server = createServer(state);
  server.setHandler((body) => {
    if (body.action !== 'global.select') return undefined;
    const target = base.globalStrategies.find((row) => row.id === body.id) || null;
    state = globalSnapshot({
      globalStrategy: target, globalStrategies: base.globalStrategies, globalActiveStrategyId: body.id,
      globalEnabled: false, globalRevision: state.globalRevision + 1, candidates: base.candidates,
      management: base.management,
    });
    return ok(state);
  });
  const {harness} = await mountGlobal(null, {server});
  await harness.clickButton('Change');
  await harness.clickPickRow('备用全局');
  const select = server.calls.find((call) => call.body.action === 'global.select');
  assert.ok(select);
  assert.deepEqual(Object.keys(select.body).sort(), ['action', 'expectedGlobalRevision', 'id']);
  assert.equal(select.body.expectedGlobalRevision, 4);
  assert.equal(select.body.id, 'g2');
  assert.ok(!harness.button('New strategy'), 'selecting returns to the home page');
  const value = harness.byClass('lezsp-value');
  assert.ok(value);
  assert.ok(flat(textOf(value)).includes('备用全局'));
  assert.ok(flat(textOf(value)).includes('a'));
  assert.equal(harness.switchBox('globalToggle').props.disabled, false,
    'a runnable fixed selection unlocks the switch');
  assert.ok(server.calls.filter((call) => call.body.action !== 'read')
    .every((call) => call.body.action === 'global.select'));
});

test('F-76: editing a global strategy keeps its id and saves through global.strategy.save', async () => {
  const original = globalStrategy({version: 3});
  const other = globalStrategy({
    id: 'g2', name: '备用全局', type: 'fixed', models: [A], fixedProvider: 'p', fixedModel: 'a',
    strategyText: '', routingDefault: undefined, version: 2,
  });
  const base = globalSnapshot({
    globalStrategy: original, globalStrategies: [original, other], globalActiveStrategyId: 'g1',
    globalEnabled: false, globalRevision: 8, candidates: [candidate(A), candidate(B)],
    management: management({pool: [poolEntry(A)], strategies: [], active: null}),
  });
  let state = base;
  const server = createServer(state);
  server.setHandler((body) => {
    if (body.action !== 'global.strategy.save') return undefined;
    const strategies = base.globalStrategies.map((row) => row.id === body.strategy.id ? body.strategy : row);
    const active = strategies.find((row) => row.id === state.globalActiveStrategyId) || null;
    state = globalSnapshot({
      globalStrategy: active, globalStrategies: strategies, globalActiveStrategyId: state.globalActiveStrategyId,
      globalEnabled: state.globalEnabled, globalRevision: state.globalRevision + 1, candidates: base.candidates,
      management: base.management,
    });
    return ok(state);
  });
  const {harness} = await mountGlobal(null, {server});
  await harness.clickButton('Change');
  await harness.clickButton('Edit strategy: 全局兜底');
  assert.ok(harness.flatText().includes('Edit global strategy'));
  assert.equal(harness.value('globalName'), '全局兜底');
  await harness.setInput('globalName', '全局兜底改');
  await harness.setInput('globalText', '改后的选择说明');
  await harness.clickButton('Save');
  const save = server.calls.find((call) => call.body.action === 'global.strategy.save');
  assert.ok(save);
  assert.deepEqual(Object.keys(save.body).sort(), ['action', 'expectedGlobalRevision', 'strategy']);
  assert.equal(save.body.expectedGlobalRevision, 8);
  const strategy = save.body.strategy;
  assert.equal(strategy.id, 'g1');
  assert.equal(strategy.name, '全局兜底改');
  assert.equal(strategy.type, 'auto');
  assert.equal(strategy.version, 3, 'editing keeps the stored version');
  assert.equal(strategy.enabled, true);
  assert.deepEqual(strategy.models, [A, B]);
  assert.deepEqual(strategy.routingDefault, B);
  assert.equal(strategy.strategyText, '改后的选择说明');
  assert.equal(server.calls.filter((call) => call.body.action === 'global.strategy.save').length, 1);
  assert.ok(harness.flatText().includes('Global strategy saved'));
  assert.ok(harness.flatText().includes('Global strategy library'), 'saving returns to the library it came from');
  assert.ok(harness.pickRow('全局兜底改'));
  assert.equal(harness.control('Edit strategy: 全局兜底'), null, 'the old name is no longer listed');
  assert.ok(harness.control('Edit strategy: 全局兜底改'));
  assert.ok(harness.pickRow('备用全局'));
});

test('F-76: creating a second global strategy posts a new id without touching the selected entry', async () => {
  const selected = globalStrategy();
  const base = globalSnapshot({
    globalStrategy: selected, globalStrategies: [selected], globalActiveStrategyId: 'g1',
    globalEnabled: false, globalRevision: 3, candidates: [candidate(A), candidate(B)],
    management: management({pool: [poolEntry(A)], strategies: [], active: null}),
  });
  let state = base;
  const server = createServer(state);
  server.setHandler((body) => {
    if (body.action !== 'global.strategy.save') return undefined;
    state = globalSnapshot({
      globalStrategy: selected, globalStrategies: [...base.globalStrategies, body.strategy],
      globalActiveStrategyId: 'g1', globalEnabled: false, globalRevision: state.globalRevision + 1,
      candidates: base.candidates, management: base.management,
    });
    return ok(state);
  });
  const {harness} = await mountGlobal(null, {server});
  await harness.clickButton('Change');
  await harness.clickButton('New strategy');
  assert.equal(harness.value('globalName'), 'Global-1');
  await harness.setInput('globalName', '第二条全局');
  await harness.checkControl('Fixed model: A', true);
  await harness.clickButton('Save');
  const save = server.calls.find((call) => call.body.action === 'global.strategy.save');
  assert.ok(save);
  const strategy = save.body.strategy;
  assert.match(strategy.id, /^global-/);
  assert.notEqual(strategy.id, 'g1');
  assert.equal(strategy.name, '第二条全局');
  assert.equal(strategy.type, 'fixed');
  assert.deepEqual(strategy.models, [A]);
  assert.equal(strategy.fixedProvider, 'p');
  assert.equal(strategy.fixedModel, 'a');
  assert.equal(strategy.version, 1);
  assert.equal(strategy.enabled, true);
  assert.equal(server.calls.filter((call) => call.body.action === 'global.strategy.save').length, 1);
  assert.ok(harness.pickRow('全局兜底'));
  assert.ok(harness.pickRow('第二条全局'));
  assert.ok(harness.pickRow('全局兜底').props.className.split(/\s+/).includes('on'));
  assert.ok(!harness.pickRow('第二条全局').props.className.split(/\s+/).includes('on'));
});

test('F-76: deleting a global strategy asks for confirmation and returns to the library', async () => {
  const selected = globalStrategy({version: 3});
  const other = globalStrategy({
    id: 'g2', name: '备用全局', type: 'fixed', models: [A], fixedProvider: 'p', fixedModel: 'a',
    strategyText: '', routingDefault: undefined, version: 2,
  });
  const base = globalSnapshot({
    globalStrategy: selected, globalStrategies: [selected, other], globalActiveStrategyId: 'g1',
    globalEnabled: false, globalRevision: 6, candidates: [candidate(A), candidate(B)],
    management: management({pool: [poolEntry(A)], strategies: [], active: null}),
  });
  let state = base;
  const server = createServer(state);
  server.setHandler((body) => {
    if (body.action !== 'global.strategy.delete') return undefined;
    const strategies = base.globalStrategies.filter((row) => row.id !== body.id);
    const activeId = base.globalActiveStrategyId === body.id ? '' : base.globalActiveStrategyId;
    const active = strategies.find((row) => row.id === activeId) || null;
    state = globalSnapshot({
      globalStrategy: active, globalStrategies: strategies, globalActiveStrategyId: activeId,
      globalEnabled: false, globalRevision: state.globalRevision + 1, candidates: base.candidates,
      management: base.management,
    });
    return ok(state);
  });
  const {harness} = await mountGlobal(null, {server});
  await harness.clickButton('Change');
  await harness.clickButton('Edit strategy: 备用全局');
  assert.equal(harness.value('globalName'), '备用全局');
  assert.ok(harness.button('Delete'));
  harness.confirmResult = false;
  await harness.clickButton('Delete');
  assert.equal(harness.confirmCalls.length, 1);
  assert.ok(harness.confirmCalls[0].includes('备用全局'));
  assert.equal(server.calls.filter((call) => call.body.action === 'global.strategy.delete').length, 0);
  assert.equal(harness.value('globalName'), '备用全局', 'a cancelled delete keeps the editor open');
  harness.confirmResult = true;
  await harness.clickButton('Delete');
  const del = server.calls.find((call) => call.body.action === 'global.strategy.delete');
  assert.ok(del);
  assert.deepEqual(Object.keys(del.body).sort(), ['action', 'expectedGlobalRevision', 'id']);
  assert.equal(del.body.id, 'g2');
  assert.equal(del.body.expectedGlobalRevision, 6);
  assert.ok(harness.flatText().includes('Deleted “备用全局”.'));
  assert.ok(harness.flatText().includes('Global strategy library'), 'deleting returns to the library list');
  assert.ok(harness.pickRow('全局兜底'));
  assert.equal(harness.pickRow('备用全局'), null);
  assert.ok(harness.pickRow('全局兜底').props.className.split(/\s+/).includes('on'));
  assert.equal(server.calls.filter((call) => call.body.action === 'global.strategy.delete').length, 1);
});

test('F-76: the global switch waits for a runnable selected strategy', async () => {
  const stale = globalStrategy({
    type: 'fixed', models: [C], fixedProvider: 'p', fixedModel: 'c', strategyText: '', routingDefault: undefined,
  });
  const base = globalSnapshot({
    globalStrategy: stale, globalStrategies: [stale], globalActiveStrategyId: 'g1', globalEnabled: false,
    globalRevision: 2, candidates: [candidate(A), candidate(C, {authorized: false})],
    management: management({pool: [], strategies: [], active: null}),
  });
  const {harness} = await mountGlobal(base);
  assert.ok(harness.flatText().includes('全局兜底'));
  assert.ok(harness.flatText().includes('Configure a global strategy first, then turn this on.'));
  assert.equal(harness.switchBox('globalToggle').props.disabled, true);
});

test('F-76: the global page runs commands on the main-view session from useSessions', async () => {
  const snap = globalSnapshot({sessionId: 'main-7', globalRevision: 0});
  const server = createServer(snap);
  const sessionsState = {
    ids: ['child-9', 'main-7'],
    byId: {
      'child-9': {id: 'child-9', retainedBy: {mainView: 0}},
      'main-7': {id: 'main-7', retainedBy: {mainView: 1}},
    },
  };
  const {harness} = await mountGlobal(null, {server, sessionId: '', sessionsState});
  const reads = server.calls.filter((call) => call.body.action === 'read');
  assert.equal(reads.length, 1);
  assert.equal(reads[0].sessionId, 'main-7');
  assert.ok(harness.flatText().includes('Not configured'));
});

test('F-76: without an open session the global page explains what is missing and sends nothing', async () => {
  const server = createServer(globalSnapshot());
  const harness = new Harness({server, global: true, sessionId: '', sessionsState: {ids: [], byId: {}}});
  harness.render();
  await harness.settle();
  assert.equal(server.calls.length, 0);
  assert.ok(harness.flatText().includes('Open any session'));
});

test('F-76: a snapshot resolved by the global layer renders read-only and marks no scope row', async () => {
  const snap = snapshot({
    effective: {
      source: 'global', revision: 3, strategyId: 'g1', strategyName: '全局兜底', strategyVersion: 1, strategyType: 'auto',
    },
    globalStrategy: globalStrategy(), globalRevision: 2,
  });
  const {harness} = await mount(snap);
  const header = harness.byClass('lezsp-result');
  assert.ok(header);
  assert.ok(flat(textOf(header)).includes('全局兜底'));
  assert.equal(harness.button('Edit strategy: 全局兜底'), null, 'the global layer is not editable from the session home');
  assert.ok(harness.flatText().includes('Resolved by the global fallback'));
  assert.ok(!harness.scopeRow('session').props.className.split(/\s+/).includes('on'));
  assert.ok(!harness.scopeRow('project').props.className.split(/\s+/).includes('on'));
  assert.equal(harness.count('In effect'), 1, 'only the header result cap names what is in effect');
});

test('F-76: a global effective layer never makes the session editor send a third edit target', async () => {
  const snap = snapshot({
    effective: {
      source: 'global', revision: 3, strategyId: 'g1', strategyName: '全局兜底', strategyVersion: 1, strategyType: 'auto',
    },
    globalStrategy: globalStrategy(), globalRevision: 2,
    management: management({editTarget: 'global', pool: [poolEntry(A)], strategies: [fixedStrategy(A)]}),
  });
  const {server, harness} = await mount(snap);
  await harness.clickButton('Change');
  await harness.clickPickRow('实现');
  const write = server.calls.find((call) => call.body.action !== 'read');
  assert.ok(write);
  assert.equal(write.body.editTarget, 'session');
});
