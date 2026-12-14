# Subagent Model Policy

[简体中文](https://github.com/ChenMuDX/dsh-subagent-model-policy/blob/main/README.md) · English

[![npm](https://img.shields.io/npm/v/%40lienze%2Fdsh-subagent-model-policy.svg?style=flat-square)](https://www.npmjs.com/package/@lienze/dsh-subagent-model-policy) [![npm downloads](https://img.shields.io/npm/dm/%40lienze%2Fdsh-subagent-model-policy.svg?style=flat-square)](https://www.npmjs.com/package/@lienze/dsh-subagent-model-policy) [![GitHub](https://img.shields.io/badge/GitHub-ChenMuDX%2Fdsh--subagent--model--policy-blue.svg?style=flat-square&logo=github)](https://github.com/ChenMuDX/dsh-subagent-model-policy) [![GitHub stars](https://img.shields.io/github/stars/ChenMuDX/dsh-subagent-model-policy.svg?style=flat-square)](https://github.com/ChenMuDX/dsh-subagent-model-policy) [![License](https://img.shields.io/badge/license-MIT-blue.svg?style=flat-square)](LICENSE) [![Listed on dsh-plugin.org](https://dsh-plugin.org/badges/listed.svg)](https://dsh-plugin.org/plugins/chenmudx/dsh-subagent-model-policy)

Author: lez · DeepSeek Harness `^0.2.2-rc.1 || ^0.3.0-rc.1` (`0.2.2-rc.1` to `0.2.3-alpha.4` verified on a real host; delegation verified on `0.3.0-rc.1`, and the declared range covers `0.3.1-rc.1`) · Node `^24.22.3 || >=26.13.1`.

> **What's new in 0.5.3**:
> - **Delegation on DSH `0.3.0-rc.1` no longer fails**: that release replaced the local backend's `prepareContinuable()` with `continuable: true`, and the old check only accepted the method, so `delegate_with_policy` always reported a missing capability. Both declarations are accepted now, so one build serves 0.2.x and 0.3.x.
> - **Wider compatibility range**: `^0.2.2-rc.1 || ^0.3.0-rc.1`, which also covers `0.3.1-rc.1`; delegation is verified on `0.3.0-rc.1`.
> - **The packaged changelog keeps the previous release**: the export's history list was out of date and had dropped the whole 0.5.2 section from the package. It is fixed, with a test that fails when it happens again.
>
> **What's new in 0.5.2**:
> - **New strategies start from a default configuration**: creating one pre-fills a built-in template by type. A fixed model **pre-selects no target** — you name it, and an unavailable target refuses the delegation instead of switching. Agent choice pre-fills the pool's **Host-authorized and available** models as candidates and adds a routing note, and says why when there is no candidate rather than leaving a blank form.
> - **Switching the type never picks a model for you**: going from agent choice to a fixed model keeps only a target you picked explicitly that is still Host-authorized and available, and otherwise leaves it empty for you to set.
> - **Sharper capability-card wording**: the 9 preset cards now say which kind of task each model is for and what it delivers, and their limitations list the conditions that rule a delegation out. Aliases, sources and matching are unchanged.
> - **Templates are code defaults**: opening the form, previewing and cancelling write nothing and never rewrite a saved strategy; editing an existing strategy or converting a legacy inherit strategy applies no template.
>
> > **Key changes in 0.5.1**:
> > - **Clearer strategy status**: the home page outlines the scope that currently decides and labels it “In effect.” Model IDs follow the strategy name, which opens the editor. The selection list distinguishes in-effect, chosen, and unselected strategies.
> > - **Stop using a strategy from the home page**: the action clears only that session or project's selection. It does not delete the strategy or clear the other scope's selection. Selecting a strategy no longer shows a success notice; warnings remain visible.
> > - **Re-check model availability**: the model pool can re-check host authorization and model availability without changing its contents or revision. This update also fixes preset capability cards, saving edits, model-pool impact previews, and version conflict handling.
> > - **Insights**: the page notes that the feature is still in development and links to the GitHub repository to leave a star. See the [changelog](CHANGELOG.md) for details.

Manage the model selection policy for subagents in the current session: one shared strategy library per workspace, a pointer for the session and one for the project, and the model pool as the single source of candidates. Disabled by default; installing it does not change the main model, other sessions' model selection, or host authorization.

## Install

Enter this package specifier in the DeepSeek Harness plugin manager to install the latest stable version on npm. To install a specific version, check that it is available in the [npm version list](https://www.npmjs.com/package/@lienze/dsh-subagent-model-policy?activeTab=versions) before appending the version to the package name.

```text
@lienze/dsh-subagent-model-policy
```

After installing or updating, reload the plugin and page the way your Harness does; a source change is not a running instance. If your Harness manages profiles through the CLI, add the same package specifier to that profile.

The `@lienze` scope is the publishing account's scope. Internal identifiers keep the historical `lez-` prefix; this does not affect installation, upgrades or stored data.

## First-time use

Follow these steps for a first complete setup; the sections below remain the source of truth for each behavior.

The plugin screenshots below are from 0.5.0. They still show where to find the controls, but strategy state indicators and the new-strategy default templates look different now.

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

### Stop using and re-check

- **Stop using**: releases one layer's selection from that scope's row on the home page; the other layer's selection and every saved strategy stay as they are. It is the prerequisite for deleting a strategy that is in use.
- **Re-check availability**: the model-pool action re-validates authorization and availability without changing the pool or its revision.

### First-use questions

- **Nothing changed after saving**: saving a still-disabled policy only updates the strategy library; new content of an enabled policy takes effect on the next main-agent model call, and already-created subagents keep their creation-time policy.
- **The expected model is missing**: the pool only shows candidates the host currently allows; enable the model on the host side first — the plugin does not manage API keys or authorization.
- **A "model mismatch" error at delegation**: under a fixed policy a mismatch fails instead of silently switching; if a native entry is refused because it cannot name the target model, use `delegate_with_policy`.
- **Switching or stopping a policy**: click another strategy in the "Session" or "Project" list to change the selection; when both layers use the same one, clicking it in the other layer's list switches the decision over while that layer keeps its selection. You can also press "Stop using" on that layer's home row to release it. Or move the plugin switch to "DSH default" — the policy is kept, the main model does not change and already-created subagents are not terminated; turning it off also drops this session's own choice, and turning it back on returns to following the project. An enabled policy must be released before deletion.
- **A policy does not seem to apply**: check the plugin switch, both scope selections and the host authorization first. Under a fixed policy a mismatch fails instead of silently switching; if a native entry is refused, use `delegate_with_policy`.

## Entry points

The "Subagent Model Policy" button in the session title bar, or the entry with the same name in the right sidebar tabs. The panel has three pages:

- **Strategy**: the effective policy (its name opens the editor), the "Session" and "Project" scope rows (picking happens directly in that scope's strategy list, "Stop using" on the row releases that layer, and the models the strategy would use follow its name) and the plugin switch. The layer that currently decides is marked "In effect" on its row.
- **Model pool**: candidate ticks (into a draft, with a live impact preview before saving), "Re-check availability" and ability cards.
- **Insights**: real creations and response evidence recorded by this plugin; a request route that differs from the observed response is called out. A notice at the top says the page is still under development and links to the GitHub Star page.

## Policy semantics

- **Fixed model**: delegation only uses the selected model; a mismatch fails instead of silently switching.
- **Agent choice**: the agent picks from the pool's candidate subset and must supply an exact provider/model when delegating.
- **A new strategy starts from a default configuration**: creating one pre-fills a built-in template by type. A fixed-model strategy pre-fills no target — you must name one, and when that target is unavailable the delegation is refused, never switched. An agent-choice strategy pre-fills the models of the current pool that are **both Host-authorized and available** as its candidates and adds a routing note (an existing note is never overwritten), and leaves the fallback model unset (when the router cannot place a candidate, the delegation is refused). With no candidate at all the form says why instead of staying blank. A template is only a pre-filled value: it is not written to the strategy library and never rewrites a strategy you already saved.
- **Switching the type never picks a model for you**: switching from agent choice to a fixed model keeps only a fixed target you picked explicitly that is still Host-authorized and available; otherwise it stays empty for you to set. The first entry of the candidate list is never chosen silently.
- **One shared strategy library**: every session and the project in a workspace share it; the session and the project each hold a pointer, and a separate deciding-layer marker says which layer owns the decision. Picking in one layer's list makes that layer effective; when both layers point at the same strategy, clicking it in the other layer's list hands the decision to that layer and keeps that layer's selection. When neither is usable the host decides.
- **The project default is not rewritten**: picking the strategy that already is the project default only changes this session's decision source and does not create a new shared-library revision; picking in the "Session" list leaves the project default alone.
- **Plugin switch off = "DSH default"**: the host decides for this session and neither pointer applies; turning it off also drops the session's own choice, and turning it back on returns to following the project.
- After saving an enabled policy, the new content takes effect on the next main-agent model call; saving a disabled policy only updates the library, picking makes it effective. Already-created subagents keep their creation-time policy.
- Saving without changes does not create a new revision.
- A strategy still selected by the session or project cannot be deleted. Pick a different strategy in the corresponding list first, or press "Stop using" on that layer's home row; handing the decision to the other layer does not remove that layer's selection.

## Model pool and limits

- The model pool only lists candidates the host currently allows; selecting them does not widen host authorization, and the plugin does not manage API keys, connections or official authorization.
- **The model pool is the single source**: removing a model removes it from every strategy that listed it (including defaults and fixed targets) in the same write, leaving no dangling references; a fixed strategy whose target was removed stays in the library, is skipped until re-targeted, and the effective layer falls through to the next one.
- Model rows show the thinking levels and ability cards provided by the host; when the host provides none, no level names are guessed. Built-in preset cards fill blank entries that match a preset and mark them "preset"; saved user content (including deliberately blank cards) is never overwritten. Any candidate can open, edit or restore its preset without being added to the pool.
- **Limits follow the Host**: concurrency and recursion are bounded by the host ceiling; this version does not manage limit details in the panel. When the host concurrent capacity cannot be read, picking is refused with the reason.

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

- Covers the shared strategy library, model pool and defaults inside the current session; sessions in the same registered workspace share the strategy library, model pool, capability cards and the project pointer. Does not modify host authorization, the main model, official profile configuration or native tool parameters.
- After the host revokes authorization, subsequent requests of already-bound sub-agents are refused by the host; the plugin does not fall back silently.
- Depth and liveness limit violations have not been exercised with real delegations. A 0.3.x storage migrates automatically on the first workspace read; sessions outside a workspace behave as before.
- The 0.5.2 new-strategy default configuration is covered by behavior tests; this release has not been visually verified in the real panel yet. That step happens before publishing, on this build, and its result is recorded in `test/VISUAL-BASELINE.md`.

## Uninstall

Disable or remove the bundle through the Harness plugin manager. Stored session policies and execution records stay in the host storageDomain and remain readable after re-enabling. Do not hand-edit the profile-generated `package.json`, `cordis.patch.yml` or `cordis.yml`.

## License

MIT. See [LICENSE](LICENSE).
