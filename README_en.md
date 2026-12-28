# Subagent Model Policy

[简体中文](https://github.com/ChenMuDX/dsh-subagent-model-policy/blob/main/README.md) · English

[![npm](https://img.shields.io/npm/v/%40lienze%2Fdsh-subagent-model-policy.svg?style=flat-square)](https://www.npmjs.com/package/@lienze/dsh-subagent-model-policy) [![npm downloads](https://img.shields.io/npm/dm/%40lienze%2Fdsh-subagent-model-policy.svg?style=flat-square)](https://www.npmjs.com/package/@lienze/dsh-subagent-model-policy) [![GitHub](https://img.shields.io/badge/GitHub-ChenMuDX%2Fdsh--subagent--model--policy-blue.svg?style=flat-square&logo=github)](https://github.com/ChenMuDX/dsh-subagent-model-policy) [![GitHub stars](https://img.shields.io/github/stars/ChenMuDX/dsh-subagent-model-policy.svg?style=flat-square)](https://github.com/ChenMuDX/dsh-subagent-model-policy) [![DSH](https://img.shields.io/badge/DSH-0.4.0--rc.1-blue.svg?style=flat-square)](https://github.com/ChenMuDX/dsh-subagent-model-policy) [![License](https://img.shields.io/badge/license-MIT-blue.svg?style=flat-square)](LICENSE) [![Listed on dsh-plugin.org](https://dsh-plugin.org/badges/listed.svg)](https://dsh-plugin.org/plugins/chenmudx/dsh-subagent-model-policy)

Author: lez · DeepSeek Harness `^0.2.2-rc.1 || ^0.3.0-rc.1 || ^0.4.0-rc.1` (`0.2.2-rc.1` to `0.2.3-alpha.4` verified on a real host; `0.3.0-rc.1` and `0.3.0-rc.2` supported, with delegation verified on `0.3.0-rc.1`; `0.4.0-rc.1` verified for the panels and delegation; the declared range also covers `0.3.1-rc.1`) · Node `^24.22.3 || >=26.13.1`.

> **What's new in 0.7.1**:
> - **Fixes the project layer on DSH `0.4.0`**: DSH 0.4.0 moved a workspace's directory from `Workspace.path` into its default environment (`Workspace.defaultEnvironmentId` + `registry.environments.mainDirectory`); matching on the old field made the project layer report that the session belongs to no registered workspace. Version 0.7.1 accepts both shapes: use `path` when present (0.2.x/0.3.x), otherwise read the default environment (0.4.0); a workspace whose environment cannot be read is dropped rather than guessed. Saved project records are matched by workspace id and are unaffected.
>
> **What's new in 0.7.0**:
> - **Supports DeepSeek Harness `0.4.0-rc.1`**: earlier releases declared Host support only up to `0.3.x`, so `0.4.0-rc.1` refused to load the plugin as incompatible. The declaration is now `^0.2.2-rc.1 || ^0.3.0-rc.1 || ^0.4.0-rc.1`.
> - **No change in behaviour**: strategies, the model pool, the global layer, the storage format and the interface are unchanged. Every Host upgrade-guide item was checked against the plugin, and each Host service, event and UI slot the plugin uses was confirmed against the interface definitions inside the `0.4.0-rc.1` installation; none changed.
> - **Verified on a real Host**: on an isolated DSH `0.4.0-rc.1` Web instance, the left entry, the global strategy page, the session strategy panel and the insight page all work, and a real delegation's actual responding model matched the requested one.
>
> **The 0.6.0 feature: global model policy**:
> - **Global model policy, the third scope layer**: a cross-workspace fallback. Resolution order is plugin switch → session → project → global → host; a layer whose strategy is missing or not runnable falls through to the next one, and pointers are never rewritten by the fallback.
> - **Entry in the left global panel column**: "Subagent Model Policy", in the same column as "Plugins", opens full-screen in the central area. Its three rows are "Enable global", "Global strategy status" and "Candidate models (referencing Host-allowed models)". The global strategy editor is isomorphic to the workspace strategy editor, and the global page never shows "In effect".
> - **Candidates come from Host-allowed models, an explicit exception**: the global layer reads no workspace model pool; its candidates directly reference the Host-allowed model pool, so a model the Host allows but a workspace pool lacks can take effect through the global layer. The Model pool page does not include global content.
> - **The global strategy carries its own content**: the global layer does not point at the workspace strategy library. It stores one strategy itself (in `domain.global.globalStrategy`, stored alongside the new-session default and never merged with it). Session and project layers still use the workspace shared library and model pool; when the plugin switch is off none of the three layers applies and the host decides directly.

Manage the model selection policy for subagents, the candidate model pool and execution evidence: each workspace has one shared strategy library, the session and the project each select one strategy, and the workspace layers take candidates only from the model pool. The global layer added in 0.6.0 is a cross-workspace fallback with its own strategy content and candidates drawn directly from Host-allowed models (an explicit exception to "the model pool is the single source"). Disabled by default; installing it does not change the main model, other sessions' model selection, or host authorization.

## Global strategy (new in 0.6.0)

The third scope layer added in 0.6.0: **cross-workspace fallback**. When neither the session nor the project has a usable strategy (including outside any registered workspace), it takes over; only when that is unavailable does the Host decide. It carries its own strategy content instead of pointing at a workspace strategy library, and its candidates come directly from **Host-allowed** models — no workspace model pool involved.

- **Entry point**: the "Subagent model policy" item in the Host's left global-panel column (same column as "Plugins"); clicking expands it in the centre area; it is not in the session panel.
- **Three rows**: ① enable global ② global strategy status ③ candidate models (Host-allowed; no separate candidate list).
- **Global strategy editor**: isomorphic to the workspace strategy editor (name, selection mode, referenced models, routing rules, fallback model); the only difference is that candidates come from the Host-allowed list.
- **Global strategy library**: multiple named global strategies can be stored and one is selected; reach it from "Change / Select" on the global strategy status row. Clicking a row selects it; the selected row keeps the existing list highlight style and shows no "In effect" badge.
- **No "In effect" badge**: the global page has no session context; "In effect" only appears in the current session's resolution chain.
- **Resolution order**: plugin switch → session → project → global → Host (see "Precedence" below).

![Global strategy page (captured in a DSH 0.3.0-rc.2 Web instance): enable global, global strategy status and candidates from Host-allowed models](docs/images/globalPolicy-v0.6.0.png)

![Global strategy library (captured in a DSH 0.3.0-rc.2 Web instance): multiple named global strategies; the selected "全局-1" keeps the existing list highlight and an "in use" chip](docs/images/globalLibrary-v0.6.0.png)

![Global strategy editor (captured in a DSH 0.3.0-rc.2 Web instance): isomorphic to the workspace strategy editor, with candidates from Host-allowed models](docs/images/globalStrategyEdit-v0.6.0.png)


## Install

Enter this package specifier in the DeepSeek Harness plugin manager to install the latest stable version on npm. To install a specific version, check that it is available in the [npm version list](https://www.npmjs.com/package/@lienze/dsh-subagent-model-policy?activeTab=versions) before appending the version to the package name.

```text
@lienze/dsh-subagent-model-policy
```

After installing or updating, reload the plugin and page the way your Harness does; a source change is not a running instance. If your Harness manages profiles through the CLI, add the same package specifier to that profile.

## First-time use

Follow these steps for a first complete setup; the sections below remain the source of truth for each behavior.

The plugin screenshots below are from 0.5.0. They still show where to find the controls, but strategy state indicators and the new-strategy default templates look different now. The global section's images are actual UI captures from a 0.6.0 build on a DSH 0.3.0-rc.2 Web instance.

1. **Install and enable the plugin**: follow the installation instructions above in the host's “Plugins” panel, then reload the plugin and page.

![The host "Plugins" panel: install, enable and configure plugins](https://raw.githubusercontent.com/ChenMuDX/dsh-subagent-model-policy/main/docs/images/host-plugin-manager.png)

2. **Check the host subagent authorization**: the host's built-in "Subagent" configuration decides the maximum recursion depth, the parallel count ceiling and the models the agent may choose for subagents; this plugin only picks among those host-enabled candidates and never widens host authorization. Confirm both groups of settings on the host side first.

![The host "Subagent" configuration: run limits and model selection](https://raw.githubusercontent.com/ChenMuDX/dsh-subagent-model-policy/main/docs/images/host-subagent-config.png)

3. **Build the model pool**: click the "Subagent Model Policy" button in the session title bar. On the "Model pool" page, select candidate models, review or edit their capability cards if needed, and save the pool. The panel previews the impact on existing strategies before saving; sessions in the same workspace share the pool and capability cards.

![Model pool: select candidate models and review capability cards](https://raw.githubusercontent.com/ChenMuDX/dsh-subagent-model-policy/main/docs/images/modelPool-v0.5.0.png)

4. **Create a strategy**: on the "Strategy" page, open the session or project selection list and choose "New strategy". Enter a name and choose a selection mode: fixed model selects one model from the pool; capability-card-based choice selects candidates from the pool and supplies routing rules. The form pre-fills a default template by mode — a fixed model leaves the target empty for you to name, and agent choice pre-fills the pool's Host-authorized and available models plus a routing note. Saving a new strategy adds it to the shared library but does not select it automatically.

![Create a strategy: choose a fixed model or capability-card-based selection](https://raw.githubusercontent.com/ChenMuDX/dsh-subagent-model-policy/main/docs/images/stEdit-v0.5.0.png)

5. **Select a strategy**: return to the target scope's list and click a strategy row to select it; there is no separate "Use" button. The adjacent "Edit" action changes the strategy without selecting it. The session and project can each select a strategy; even when both point to the same one, clicking it in the other scope's list hands the decision to that scope while retaining the other selection.

![Session strategy selection: click the strategy row; editing is separate](https://raw.githubusercontent.com/ChenMuDX/dsh-subagent-model-policy/main/docs/images/stSelect-v0.5.0.png)

6. **Delegate and read evidence**: whether to delegate is still decided by the task. After a delegation, the "Execution insights" page shows the policy captured at creation time and the actual response route; `assistant/message` is the actual-response evidence, `request/header` only the intended request route.

### Global fallback strategy (cross-workspace, optional)

Sessions and projects are bound to a workspace. When a session is outside any registered workspace, or neither the session nor the project layer has a usable strategy, the global layer serves as the fallback. Click "Subagent Model Policy" in the host's left global panel column (the same column as "Plugins"); the page expands full-screen in the central area and has three rows:

1. **Enable global**: controls whether this layer takes part. When off, only project/session-level strategies are enabled. When on, a project or session strategy can override this one.
2. **Global strategy status**: view or replace the current global strategy. The global page does not show "In effect" — there is no session context here to tell whether the global layer is actually deciding; "In effect" only appears in the current session's resolution chain.
3. **Candidate models**: taken directly from the Host-allowed model pool, with no separate candidate list; the workspace model pool does not take part in the global layer.

The global strategy editor is opened from the status row. It is isomorphic to the workspace strategy editor (name, selection mode, referenced models, routing rules, fallback model); the only difference is that candidates come from the Host-allowed list instead of the workspace model pool.

Screenshots: see "Global strategy (new in 0.6.0)" above.

### Precedence (who decides this delegation)

A delegation walks the layers below and uses the first usable strategy; the pointers are never rewritten because an upper layer is unusable.

| Order | Layer | When it applies |
|---|---|---|
| 0 | **Plugin switch** (session) | When off the plugin does not take part at all and the Host decides (`source=off`); lower layers are not consulted. |
| 1 | **Session** | The session has a picked strategy that still exists and can still run (its models are in the allowed pool) → the session strategy is used. |
| 2 | **Project** | When the session has no usable strategy, the project strategy currently selected by its workspace is used. |
| 3 | **Global** | When neither session nor project has a usable strategy (outside a workspace, project layer not enabled, project strategy unusable) → the global strategy is used (if enabled). |
| 4 | **Host** | Nothing above applies → the Host default decides. |

Details:

- **Explicit hand-off to the project layer**: when the session sets its effective scope to `project` (`effectiveScope=project`), the project strategy decides as long as it is usable, even if the session picked one too; if the project strategy becomes unusable, the session's own pick applies again.
- **Outside a workspace**: there is no project layer; only Session → Global → Host, and the session's own strategy still comes first.
- "Usable" means: the strategy still exists in its library, its referenced models are in the allowed pool (workspace pool for session/project; Host-authorized models for global), and its type can still be enabled. An unusable layer is skipped; the pointer is not rewritten.

### Stop using and re-check

- **Stop using**: releases one layer's selection from that scope's row on the home page; the other layer's selection and every saved strategy stay as they are. It is the prerequisite for deleting a strategy that is in use.
- **Re-check availability**: the model-pool action re-validates authorization and availability without changing the pool or its revision.

### First-use questions

- **Nothing changed after saving**: saving a still-disabled policy only updates the strategy library; new content of an enabled policy takes effect on the next main-agent model call, and already-created subagents keep their creation-time policy.
- **The expected model is missing**: the pool only shows candidates the host currently allows; enable the model on the host side first — the plugin does not manage API keys or authorization.
- **A "model mismatch" error at delegation**: under a fixed policy a mismatch fails instead of silently switching; if a native entry is refused because it cannot name the target model, use `delegate_with_policy`.
- **Switching or stopping a policy**: click another strategy in the "Session" or "Project" list to change the selection; when both layers use the same one, clicking it in the other layer's list switches the decision over while that layer keeps its selection. You can also press "Stop using" on that layer's home row to release it. For the global layer, replace the strategy or turn off "Enable global fallback" on the global panel page. Or move the plugin switch to "DSH default" — the policy is kept, the main model does not change and already-created subagents are not terminated; turning it off also drops this session's own choice, and turning it back on returns to following the project (and then the global fallback when the project has no usable strategy). An enabled policy must be released before deletion.
- **A policy does not seem to apply**: check the plugin switch, the session/project/global layer selections or enable state, and the host authorization first. Under a fixed policy a mismatch fails instead of silently switching; if a native entry is refused, use `delegate_with_policy`.

## Entry points

There are two kinds of entry:

- **Session panel**: the "Subagent Model Policy" button in the session title bar, or the entry with the same name in the right sidebar tabs. It has three pages:
  - **Strategy**: the effective policy (its name opens the editor), the "Session" and "Project" scope rows (picking happens directly in that scope's strategy list, "Stop using" on the row releases that layer, and the models the strategy would use follow its name) and the plugin switch. The layer that currently decides is marked "In effect" on its row.
  - **Model pool**: candidate ticks (into a draft, with a live impact preview before saving), "Re-check availability" and ability cards. The Model pool page does not include global content.
  - **Insights**: real creations and response evidence recorded by this plugin; a request route that differs from the observed response is called out. A notice at the top says the page is still under development and links to the GitHub Star page.
- **Global panel**: the "Subagent Model Policy" entry in the host's left global panel column (the same column as "Plugins"); clicking it expands full-screen in the central area. It only manages the global fallback layer: enabling global fallback, the global strategy status and candidate models (drawn from Host-allowed models). It has no model-pool or insights page and does not show "In effect".

## Policy semantics

- **Fixed model**: delegation only uses the selected model; a mismatch fails instead of silently switching.
- **Agent choice**: the agent picks from the pool's candidate subset and must supply an exact provider/model when delegating.
- **A new strategy starts from a default configuration**: creating one pre-fills a built-in template by type. A fixed-model strategy pre-fills no target — you must name one, and when that target is unavailable the delegation is refused, never switched. An agent-choice strategy pre-fills the models of the current pool that are **both Host-authorized and available** as its candidates and adds a routing note (an existing note is never overwritten), and leaves the fallback model unset (when the router cannot place a candidate, the delegation is refused). With no candidate at all the form says why instead of staying blank. A template is only a pre-filled value: it is not written to the strategy library and never rewrites a strategy you already saved.
- **Switching the type never picks a model for you**: switching from agent choice to a fixed model keeps only a fixed target you picked explicitly that is still Host-authorized and available; otherwise it stays empty for you to set. The first entry of the candidate list is never chosen silently.
- **Three scope layers and resolution order**: with the plugin switch on, resolution goes session → project → global → host; a layer whose strategy is missing or not runnable falls through to the next one without rewriting any pointer. The global layer carries its own strategy content and does not point at the workspace strategy library.
- **One shared strategy library (workspace layers)**: every session and the project in a workspace share it; the session and the project each hold a pointer, and a separate deciding-layer marker says which layer owns the decision. Picking in one layer's list makes that layer effective; when both layers point at the same strategy, clicking it in the other layer's list hands the decision to that layer and keeps that layer's selection. When neither the session nor the project layer is usable, the global layer comes next; when the global layer is not usable either, the host decides.
- **The project default is not rewritten**: picking the strategy that already is the project default only changes this session's decision source and does not create a new shared-library revision; picking in the "Session" list leaves the project default alone.
- **Plugin switch off = "DSH default"**: the host decides for this session and none of the session, project or global layers applies; turning it off also drops the session's own choice, and turning it back on returns to following the project (and then the global fallback when the project has no usable strategy).
- After saving an enabled policy, the new content takes effect on the next main-agent model call; saving a disabled policy only updates the library, picking makes it effective. Already-created subagents keep their creation-time policy.
- Saving without changes does not create a new revision.
- A strategy still selected by the session or project cannot be deleted. Pick a different strategy in the corresponding list first, or press "Stop using" on that layer's home row; handing the decision to the other layer does not remove that layer's selection.

## Model pool and limits

- The model pool only lists candidates the host currently allows; selecting them does not widen host authorization, and the plugin does not manage API keys, connections or official authorization.
- **The model pool is the single source (workspace layers)**: removing a model removes it from every workspace strategy that listed it (including defaults and fixed targets) in the same write, leaving no dangling references; a fixed strategy whose target was removed stays in the library, is skipped until re-targeted, and the effective layer falls through to the next one.
- **The global layer is the explicit exception**: the global layer spans workspaces and reads no workspace model pool; its candidates directly reference the models the Host allows for the current session. A model the Host allows but a workspace pool lacks can therefore take effect through the global layer. The Model pool page does not include global content, and ticking or removing models in a workspace pool does not change where the global layer draws its candidates from.
- Model rows show the thinking levels and ability cards provided by the host; when the host provides none, no level names are guessed. Built-in preset cards fill blank entries that match a preset and mark them "preset"; saved user content (including deliberately blank cards) is never overwritten. Any candidate can open, edit or restore its preset without being added to the pool.
- **Limits follow the Host**: concurrency and recursion are bounded by the host ceiling; this version does not manage limit details in the panel. When the host concurrent capacity cannot be read, picking is refused with the reason. The global strategy carries no limits of its own (not implemented) and likewise relies only on the host ceilings.

## Agent tools

- `subagent_policy`: reads the policy, model notes, injection preview and runtime readback.
- `delegate_with_policy`: creates a local fresh/fork subagent and returns its id; agent-choice mode must pass an exact provider/model and a one-line reason. Arguments are shape-checked first (unknown parameters and non-string route fields are refused) and the policy state is checked afterwards; results are delivered by the native subagent runtime.

Every write in the panel is a user action: an agent cannot edit the policy, flip the switch or pick a strategy on its own.

Saving a policy never creates subagent tasks; whether to delegate is still decided by the user's task and the agent.

## Native entry boundaries

Local creations through native `subagent`, `subagent_fork`, `workflow` and `spawn_teammate` get admission checks only; the plugin neither fills in nor rewrites model parameters. Under fixed/agent-choice policies, a native entry that cannot name the target model may be refused; use `delegate_with_policy` in that case. The plugin does not monkey-patch or replace official tools, and does not cover external backends or non-local creations.

## Evidence semantics

- `assistant/message`: the actual response route read from the sub-session's own trailing model message.
- `request/header`: only the intended request route, never shown as an actual response.
- `pending`: no evidence yet.
- A sub-agent's self-report, model notes and request configuration cannot replace actual response evidence. Execution insights keep the strategy name captured at creation time and do not rewrite it after later renames or deletions.

## Scope and deferred items

- Covers the workspace shared strategy library, model pool, capability cards and defaults, plus the cross-workspace global fallback layer added in 0.6.0. Sessions in the same registered workspace share the strategy library, model pool, capability cards and the project pointer; the global layer is a library of multiple named strategies (`domain.global.strategies` plus the selected pointer `activeStrategyId`) with its own enable switch (`domain.global.enabled`); an early 0.6.0 single-strategy record is mapped read-only and migrated on the first write. It acts as the fallback when neither the session nor the project layer has a usable strategy. Does not modify host authorization, the main model, official profile configuration or native tool parameters.
- After the host revokes authorization, subsequent requests of already-bound sub-agents are refused by the host; the plugin does not fall back silently.
- Depth and liveness limit violations have not been exercised with real delegations. The global layer supports multiple named strategies (library + selection pointer) and its own enable switch, but does not carry limits of its own. A 0.3.x storage migrates automatically on the first workspace read.
- The 0.6.0 global strategy page, the global strategy editor, the left global entry and the real delegation readback have been verified in a DSH `0.3.0-rc.2` Web instance (see `test/VISUAL-BASELINE.md` §7). The two global screenshots in this README are captures from that instance.

## Uninstall

Disable or remove the bundle through the Harness plugin manager. Stored session policies and execution records stay in the host storageDomain and remain readable after re-enabling. Do not hand-edit the profile-generated `package.json`, `cordis.patch.yml` or `cordis.yml`.

## License

MIT. See [LICENSE](LICENSE).
