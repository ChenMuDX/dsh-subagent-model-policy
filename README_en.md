# Subagent Model Policy

[简体中文](https://github.com/ChenMuDX/dsh-subagent-model-policy/blob/main/README.md) · English

[![npm](https://img.shields.io/npm/v/%40lienze%2Fdsh-subagent-model-policy.svg?style=flat-square)](https://www.npmjs.com/package/@lienze/dsh-subagent-model-policy) [![npm downloads](https://img.shields.io/npm/dm/%40lienze%2Fdsh-subagent-model-policy.svg?style=flat-square)](https://www.npmjs.com/package/@lienze/dsh-subagent-model-policy) [![GitHub](https://img.shields.io/badge/GitHub-ChenMuDX%2Fdsh--subagent--model--policy-blue.svg?style=flat-square&logo=github)](https://github.com/ChenMuDX/dsh-subagent-model-policy) [![GitHub stars](https://img.shields.io/github/stars/ChenMuDX/dsh-subagent-model-policy.svg?style=flat-square)](https://github.com/ChenMuDX/dsh-subagent-model-policy) [![License](https://img.shields.io/badge/license-MIT-blue.svg?style=flat-square)](LICENSE) [![Listed on dsh-plugin.org](https://dsh-plugin.org/badges/listed.svg)](https://dsh-plugin.org/plugins/chenmudx/dsh-subagent-model-policy)

Author: lez · Version `0.6.1` · Target host DeepSeek Harness `>=0.2.2-rc.1` (minimum supported) · Node `>=24.12.0`.

> **Key changes in 0.6.0** (2026-12-03):
> - **Routing dry run**: from "Status and diagnostics" the panel can run one real selection pass over a representative task and report which model it would route to and whether the capability cards or the configured default decided. It creates no subagent and writes nothing; it is how you check that a strategy routes as intended.
> - **Diagnostics are visible**: a collapsible block shows the blocking reasons the host reports, the coverage list, the effective limits and the host ceiling, and the exact text injected into the agent. The backend always computed these; the panel used to drop them, so users could not see *why* a policy was not applying.
> - **Stop using**: either layer's choice can be released from the strategy page (`scope.save` without an id; `strategy.close` outside a workspace). Before this, an enabled strategy could not be released while deleting it required exactly that, which was a dead end.
> - **The new-session default is editable**: a row on the strategy page plus "Set as new-session default" in the editor, with a clear action. It used to appear only as a reason the delete button was disabled, with nowhere to change it.
> - **"Re-check availability" on the model pool**: re-validates authorization and availability without touching the pool or its revision.
> - **Fixes**: a new pool entry no longer copies the host model description into `purpose` (which had permanently blocked preset cards); saving the card of a model outside the pool no longer closes the editor silently; plus the routing default select, validation focus, pool impact preview invalidation, pool cap notice, bilingual evidence lines, bilingual default strategy names, a stable conflict error code, argument validation in `delegate_with_policy`, the root-session check in `saveLimits`, and one cap shared by the card reader and writer.
> - **Tests**: a new `test/` suite (`node --test`, 68 tests) covering the pure rules, the panel's pure helpers and dictionary completeness, and the host command/tool behaviour end to end.

> **Key changes in 0.5.0** (implemented 2026-11-27, direct picking added 2026-12-02):
> - **One shared strategy library**: strategies, the model pool and the capability cards belong to the workspace; the session and the project each pick one entry. Clicking a row in one layer's list makes that layer effective; when both layers point at the same strategy, clicking it in the other layer's list hands the decision to that layer and the other layer's selection is kept. "Edit" only changes content, not the selection.
> - **The model pool is the single source**: removing a model removes it from every strategy that listed it in the same write — no more "needs adjustment" dangling references; a fixed strategy whose target was removed stays in the library until re-targeted and is skipped until then.
> - **Plugin switch**: a session-level switch on the strategy page. Off means "DSH default" (the host decides for this session); turning it back on returns to following the project.
> - **Panel rearranged**: the home page answers only "what does this session delegate with next" and keeps only the two scope entries plus the plugin switch; picking and switching happen inside the target scope's list, with no separate "use" button and without clearing the other layer's selection. The effective layer is highlighted and strategy names open the editor; pool ticks go into a draft with a live impact preview; the enable-scope, new-session default and limits sections are removed from the panel (the backend actions remain).
> - **Selection indicator**: the pick circle is enlarged to a 20px outer ring with a 10px inner dot, matching the prototype.
> - **Upgrading from 0.3.x**: on the first workspace read, the strategies, pool and cards of the old session library merge into the shared library and the enabled strategy becomes the session pointer; sessions outside a workspace behave as before.

Manage the model selection policy for subagents in the current session: one shared strategy library per workspace, a pointer for the session and one for the project, and the model pool as the single source of candidates. Disabled by default; installing it does not change the main model, other sessions' model selection, or host authorization.

## Install

Install from the DeepSeek Harness plugin manager:

```text
@lienze/dsh-subagent-model-policy@0.6.1
```

After installing or updating, reload the plugin and page the way your Harness does; a source change is not a running instance. If your Harness manages profiles through the CLI, add the same package specifier to that profile.

The `@lienze` scope is the publishing account's scope. Internal identifiers keep the historical `lez-` prefix; this does not affect installation, upgrades or stored data.

## First-time use

Follow these steps for a first complete setup; the sections below remain the source of truth for each behavior.

1. **Install and enable the plugin**: finish installing and enabling `@lienze/dsh-subagent-model-policy@0.6.1` in the host's "Plugins" panel, then reload the plugin and page the way your Harness does.

![The host "Plugins" panel: install, enable and configure plugins](https://raw.githubusercontent.com/ChenMuDX/dsh-subagent-model-policy/main/docs/images/host-plugin-manager.png)

2. **Check the host subagent authorization**: the host's built-in "Subagent" configuration decides the maximum recursion depth, the parallel count ceiling and the models the agent may choose for subagents; this plugin only picks among those host-enabled candidates and never widens host authorization. Confirm both groups of settings on the host side first.

![The host "Subagent" configuration: run limits and model selection](https://raw.githubusercontent.com/ChenMuDX/dsh-subagent-model-policy/main/docs/images/host-subagent-config.png)

3. **Build the model pool**: click the "Subagent Model Policy" button in the session title bar. On the "Model pool" page, select candidate models, review or edit their capability cards if needed, and save the pool. The panel previews the impact on existing strategies before saving; sessions in the same workspace share the pool and capability cards.

![Model pool: select candidate models and review capability cards](https://raw.githubusercontent.com/ChenMuDX/dsh-subagent-model-policy/main/docs/images/modelPool-v0.5.0.png)

4. **Create a strategy**: on the "Strategy" page, open the session or project selection list and choose "New strategy". Enter a name and choose a selection mode: fixed model selects one model from the pool; capability-card-based choice selects candidates from the pool and supplies routing rules. Saving a new strategy adds it to the shared library but does not select it automatically.

![Create a strategy: choose a fixed model or capability-card-based selection](https://raw.githubusercontent.com/ChenMuDX/dsh-subagent-model-policy/main/docs/images/stEdit-v0.5.0.png)

5. **Select a strategy**: return to the target scope's list and click a strategy row to select it; there is no separate "Use" button. The adjacent "Edit" action changes the strategy without selecting it. The session and project can each select a strategy; even when both point to the same one, clicking it in the other scope's list hands the decision to that scope while retaining the other selection.

![Session strategy selection: click the strategy row; editing is separate](https://raw.githubusercontent.com/ChenMuDX/dsh-subagent-model-policy/main/docs/images/stSelect-v0.5.0.png)

> These screenshots are from 0.5.0. 0.6.0 added the "New-session default" row and the collapsible "Status and diagnostics" to the strategy page; the screenshots are not updated yet. See "Entry points" below for the current structure.

6. **Check the routing (optional)**: for an agent-choice strategy, open "Status and diagnostics" on the strategy page and run one dry run over a representative task to see whether it lands on the expected model. The dry run creates no subagent and changes nothing that was saved.

7. **Delegate and read evidence**: whether to delegate is still decided by the task. After a delegation, the "Execution insights" page shows the policy captured at creation time and the actual response route; `assistant/message` is the actual-response evidence, `request/header` only the intended request route.

### Trying it out and diagnosing

- **Routing dry run**: offered only for an enabled agent-choice strategy; it spends one auxiliary call on this session's own model. The decision source reads "LLM capability-card selection" or "Default model fallback" — the latter means no candidate fit and the strategy's configured default took over.
- **Status and diagnostics**: the collapsible block lists the blocking reasons the host reports (for example no official authorization snapshot, or an unreadable host concurrency ceiling), the coverage list, the effective limits and host ceiling, and the exact injected text, so it is clear *why* a session is not using a policy.
- **Stop using**: releases one layer's selection; the other layer's selection and every saved strategy stay as they are. It is the prerequisite for deleting a strategy that is in use.

### First-use questions

- **Nothing changed after saving**: saving a still-disabled policy only updates the strategy library; new content of an enabled policy takes effect on the next main-agent model call, and already-created subagents keep their creation-time policy.
- **The expected model is missing**: the pool only shows candidates the host currently allows; enable the model on the host side first — the plugin does not manage API keys or authorization.
- **A "model mismatch" error at delegation**: under a fixed policy a mismatch fails instead of silently switching; if a native entry is refused because it cannot name the target model, use `delegate_with_policy`.
- **Switching or stopping a policy**: click another strategy in the "Session" or "Project" list to change the selection; when both layers use the same one, clicking it in the other layer's list switches the decision over while that layer keeps its selection. You can also press "Stop using" on that layer to release it. Or move the plugin switch to "DSH default" — the policy is kept, the main model does not change and already-created subagents are not terminated; turning it off also drops this session's own choice, and turning it back on returns to following the project. An enabled policy must be released before deletion.
- **A policy does not seem to apply**: open "Status and diagnostics" on the strategy page; its blocking reasons, effective limits and host ceiling are the evidence. For an agent-choice strategy you can also run one routing dry run to see which model it would pick.

## Entry points

The "Subagent Model Policy" button in the session title bar, or the entry with the same name in the right sidebar tabs. The panel has three pages:

- **Strategy**: the effective policy (its name opens the editor), the "Session" and "Project" scope entries (picking happens directly in that scope's strategy list, and "Stop using" releases that layer), the plugin switch, the new-session default row, and the collapsible "Status and diagnostics" (blocking reasons, coverage, effective limits and host ceiling, the injected text, and the routing dry run).
- **Model pool**: candidate ticks (into a draft, with a live impact preview before saving), "Re-check availability" and ability cards.
- **Insights**: real creations and response evidence recorded by this plugin; a request route that differs from the observed response is called out.

## Policy semantics

- **Fixed model**: delegation only uses the selected model; a mismatch fails instead of silently switching.
- **Agent choice**: the agent picks from the pool's candidate subset and must supply an exact provider/model when delegating.
- **One shared strategy library**: every session and the project in a workspace share it; the session and the project each hold a pointer, and a separate deciding-layer marker says which layer owns the decision. Picking in one layer's list makes that layer effective; when both layers point at the same strategy, clicking it in the other layer's list hands the decision to that layer and keeps that layer's selection. When neither is usable the host decides.
- **The project default is not rewritten**: picking the strategy that already is the project default only changes this session's decision source and does not create a new shared-library revision; picking in the "Session" list leaves the project default alone.
- **Plugin switch off = "DSH default"**: the host decides for this session and neither pointer applies; turning it off also drops the session's own choice, and turning it back on returns to following the project.
- After saving an enabled policy, the new content takes effect on the next main-agent model call; saving a disabled policy only updates the library, picking makes it effective. Already-created subagents keep their creation-time policy.
- Saving without changes does not create a new revision.
- A strategy still selected by the session or project cannot be deleted. Pick a different strategy in the corresponding list first, or press "Stop using" on that layer; handing the decision to the other layer does not remove that layer's selection.
- The routing dry run is read-only: it spends one auxiliary call on this session's own model, creates no subagent and writes nothing; a failed judgement or an empty candidate set is reported as an error instead of silently falling back.

## Model pool and limits

- The model pool only lists candidates the host currently allows; selecting them does not widen host authorization, and the plugin does not manage API keys, connections or official authorization.
- **The model pool is the single source**: removing a model removes it from every strategy that listed it (including defaults and fixed targets) in the same write, leaving no dangling references; a fixed strategy whose target was removed stays in the library, is skipped until re-targeted, and the effective layer falls through to the next one.
- Model rows show the thinking levels and ability cards provided by the host; when the host provides none, no level names are guessed. Built-in preset cards fill blank entries that match a preset and mark them "preset"; saved user content (including deliberately blank cards) is never overwritten. Any candidate can open, edit or restore its preset without being added to the pool.
- **Limits follow the Host**: concurrency and recursion are bounded by the host ceiling; this version does not manage limit details in the panel. When the host concurrent capacity cannot be read, picking is refused with the reason.

## Agent tools

- `subagent_policy`: reads the policy, model notes, injection preview and runtime readback.
- `delegate_with_policy`: creates a local fresh/fork subagent and returns its id; agent-choice mode must pass an exact provider/model and a one-line reason. Arguments are shape-checked first (unknown parameters and non-string route fields are refused) and the policy state is checked afterwards; results are delivered by the native subagent runtime.

Every write and the dry run in the panel are user actions: an agent cannot edit the policy, flip the switch, pick a strategy, set the default or run a routing test on its own.

## Tests and self-check

The repository ships a `node --test` suite (`pnpm test` or `node --test test/*.test.js`, 70 tests): the pure rules of `policy.js` and `management.js`, the panel's pure helpers and its bilingual dictionary completeness (key sets, placeholders, untranslated entries), the panel rendered in a minimal React environment (all three pages and the editor views), and the host command/tool behaviour end to end. The tests need no host, no network and no model: the host side runs against a stub with the same service shapes, and `node_modules` only needs `zod` (`pnpm install`).

A dependency-free contract check (`pnpm check` or `node scripts/check.mjs`) verifies six implicit contracts: the command action set, its dispatch branches and its field whitelists agree; the host snapshot produces every field the panel reads; the two dictionaries agree on keys and placeholders with no dead key; `fail()` is the only user-facing failure path and its messages are Chinese; every injected service is used; and no limit is repeated as a literal. It is not wired into CI and is meant to be run locally.

### Code conventions

- Code comments are English, user-facing failures are Chinese (always through `fail()`), log lines are English.
- `read*` parses and validates (throwing), `validate*` checks and throws, `assert*` checks and throws, `resolve*`/`build*`/`apply*` only transform.
- Every ceiling has one home (the `MAX_*` constants in `policy.js`); new code keeps lines at or below 120 characters.
- `F-xx` in comments is the repository's feature number; features added from 0.6.0 on continue at F-67.

Saving a policy never creates subagent tasks; whether to delegate is still decided by the user's task and the agent.

## Native entry boundaries

Local creations through native `subagent`, `subagent_fork`, `workflow` and `spawn_teammate` get admission checks only; the plugin neither fills in nor rewrites model parameters. Under fixed/agent-choice policies, a native entry that cannot name the target model may be refused; use `delegate_with_policy` in that case. The plugin does not monkey-patch or replace official tools, and does not cover external backends or non-local creations.

## Evidence semantics

- `assistant/message`: the actual response route read from the sub-session's own trailing model message.
- `request/header`: only the intended request route, never shown as an actual response.
- `pending`: no evidence yet.
- A sub-agent's self-report, model notes and request configuration cannot replace actual response evidence. Execution insights keep the strategy name captured at creation time and do not rewrite it after later renames or deletions.

## Scope and deferred items

- Covers the shared strategy library, model pool and defaults inside the current session; sessions in the same registered workspace share the strategy library, model pool, capability cards and the project pointer. Does not modify host authorization, the main model, official profile configuration or native tool parameters.
- After the host revokes authorization, subsequent requests of already-bound sub-agents are refused by the host; the plugin does not fall back silently.
- The 0.6.0 changes pass 68 automated tests in the repository (pure rules, panel helpers and dictionaries, panel rendering, host command/tool stub tests); the real Web visual and interaction acceptance, the desktop install and its acceptance are still pending. Real depth/liveness overflow and the latency and cost of a real routing dry run remain deferred; passing synthetic tests does not mean these scenarios were measured. A 0.3.x storage migrates automatically on the first workspace read; sessions outside a workspace behave as before.

## Uninstall

Disable or remove the bundle through the Harness plugin manager. Stored session policies and execution records stay in the host storageDomain and remain readable after re-enabling. Do not hand-edit the profile-generated `package.json`, `cordis.patch.yml` or `cordis.yml`.

## License

MIT. See [LICENSE](LICENSE).
