/* Browser-only lazy module. No Harness Client package is a runtime dependency. */
window.__ModuleLoader__.load({
  id: '@lienze/dsh-subagent-model-policy',
  factory(require) {
    'use strict';
    const React = require('react');
    const { createElement: h, useCallback, useEffect, useId, useRef, useState } = React;
    const ID = '@lienze/dsh-subagent-model-policy';
    const KIND = 'lez-subagent-policy';
    const GLOBAL_PANEL_ID = 'subagent-policy-global';
    const NS = 'lez.subagentPolicy';
    const en = {
      title: 'Subagent Model Policy', open: 'Open subagent model policy',
      description: 'Strategies, model pool, ability cards and delegation insights for this session.',
      versionLabel: 'Package version: {version}', repoLink: 'GitHub', repoLinkLabel: 'GitHub repository: {repo} (opens in a new tab)',
      loading: 'Reading…', saving: 'Saving…',
      refresh: 'Refresh server state', cancel: 'Cancel wait', retry: 'Try again', error: 'Request failed', serverError: 'The Host returned no result.',
      noModelsSelected: 'No models selected', badResponse: 'The Host returned an invalid policy snapshot.', missingCommand: 'The Host did not recognize /subagent-policy.', staleResponse: 'A response for a different session was rejected.',
      conflict: 'Version conflict, not written', conflictWhy: 'The strategy library was updated elsewhere while you were editing; your draft was not written.', conflictMine: 'Your draft', conflictTheirs: 'Latest saved', conflictDrop: 'Discard my draft and load the latest', conflictCopy: 'Copy my draft content', conflictCopied: 'Draft content copied.', conflictCopyManual: 'The clipboard is unavailable; copy the draft content manually.', conflictNone: '(none)', conflictLine: '{label}: {value}',
      readOnly: 'This session cannot edit the policy. The inherited snapshot is read-only.', noSession: 'Select a session to view its policy.', noSnapshot: 'No policy snapshot loaded.',
      navLabel: 'Policy management pages', pageStrategies: 'Strategy', pageModels: 'Model pool', pageRecords: 'Insights',
      policyLabelOn: 'Plugin policy: enabled', policyLabelOff: 'Plugin policy: disabled',
      resultOff: 'DSH default', resultHost: 'Decided by the Host',
      scopeSessionTitle: 'This session', scopeProjectTitle: 'Project',
      scopeFollowOff: 'DSH default', scopeFollowProject: 'Follows the project', scopeNoChoice: 'No separate choice',
      scopeNoProject: 'No registered workspace', scopeNotEnabled: 'Not enabled', scopeMorePaths: '+{count} more folders',
      scopeUnavailable: 'This session belongs to no registered workspace, so the project scope is unavailable.',
      pickChoose: 'Choose', pickChange: 'Change',
      pluginTitle: 'Plugin', pluginOnHint: 'This plugin configures subagent model selection.', pluginOffHint: 'DSH default (usually follows the parent model): the plugin steps aside and the Host decides.',
      homeNotice: 'Concurrency and recursion: follow the Host settings.',
      pluginOnNotice: 'Plugin policy enabled.', pluginOffNotice: "Switched to the DSH default; this session's delegations are decided by the Host.",
      pickTitleSession: 'Choose a strategy for this session', pickTitleProject: 'Choose a strategy for the project',
      pickEmpty: 'The strategy library is still empty.', pickInUse: 'In use',
      statusBlocked: 'The fixed target left the model pool; pick a new one',
      backPick: '‹ Back', back: '‹ Back to the strategy list', backModels: '‹ Back to the model pool',
      newStrategy: 'New strategy', edit: 'Edit', editLabel: 'Edit strategy: {name}', delete: 'Delete', deleteLabel: 'Delete strategy: {name}',
      deleteActiveHint: 'Currently in use; stop using it before deleting.', deleteDefaultHint: 'Source of the new-session default; change or clear the default before deleting.',
      libraryShared: 'The strategy library is shared within the project. ',
      useHintSession: 'This strategy is in use by this session; saving also affects it. ',
      useHintProject: 'This strategy is in use by the project; saving also affects it. ',
      useHintBoth: 'This strategy is in use by this session and the project; saving affects both. ',
      saveNoEnable: 'Saving only stores it in the strategy library; nothing is enabled. ',
      libraryVersionLine: 'Library version v{version}.',
      fixedBlockedHint: 'The fixed target left the model pool. Pick a new model.',
      saveDone: 'Saved to the strategy library.',
      newStrategyTitle: 'New strategy', editStrategyTitle: 'Edit strategy',
      nameLabel: 'Strategy name', namePlaceholder: 'e.g. Implementation default', typeLabel: 'Selection mode', typeFixed: 'Fixed model', typeAuto: 'Agent chooses',
      fixedPanel: 'Fixed model', autoPanel: 'Candidates', poolOnlyHint: 'Only models saved in the model pool can be selected.',
      noPoolEmpty: 'The model pool is empty. Add and save models on the model pool page first.',
      // F-74: the two built-in templates explain themselves here.
      fixedTargetHint: 'Only the model you pick is used. When it is unavailable the delegation is refused, '
        + 'never switched.',
      templateEmpty: 'No candidate was pre-filled: the model pool has no model that is both Host-authorized '
        + 'and available. Check the model pool, or pick a candidate yourself.',
      routingLabel: 'Default model when no candidate fits', routingNone: 'No default; refuse the delegation when nothing fits', routingEmpty: 'Select candidates first', routingHint: 'Used only when the routing LLM cannot pick a candidate from the capability cards; leave it unset to refuse such a delegation.',
      textLabel: 'Routing rules', textHint: 'The routing LLM picks a model from the task, the routing rules and the candidates’ capability cards.', textCount: '{count}/{max}',
      saveStrategy: 'Save', discard: 'Discard unsaved changes?',
      formError: 'Correct the marked fields before saving.', errNameEmpty: 'Enter a strategy name.', errNameLong: 'The strategy name is too long.', errNameDup: 'Another strategy already uses this name.',
      errFixed: 'Select one fixed model.', errModels: 'Select at least one candidate.', errText: 'The selection note is too long.', errRouting: 'Pick the default model from the checked candidates.',
      convertedHint: 'This legacy strategy followed the parent model. Saving as fixed or Agent-chosen is an explicit conversion.',
      legacyBadge: 'Legacy follow (read-only)',
      pendingRecoveryHint: 'Referenced models are currently unavailable and usable again after recovery: {models}.',
      modelsTitle: 'Model pool',
      poolCaptionSession: 'Used by this session only. ', poolCaptionProject: 'The model pool and ability cards are shared within {title}. ',
      poolDirty: 'Unsaved model-pool changes; they take effect only after saving.',
      savePool: 'Save model pool', discardPool: 'Discard changes', emptyModels: 'No candidates are available in this session.',
      poolSaved: 'Model pool saved.', poolSavedAffected: 'Model pool saved: {list}.', poolImpactBlockedName: '{name} (needs a new target)', poolImpactNarrowedName: '{name} (narrowed to the remaining candidates)',
      poolNoChanges: 'No model-pool changes to save.',
      poolPreviewTitle: 'After saving, {count} strategies will change.', poolPreviewBlocked: '{name}: the fixed target was removed; pick a new one before it can run.', poolPreviewNarrowed: '{name}: narrowed to the remaining candidates.', poolPreviewSource: 'The model pool is the single source: removed models leave these strategies in the same write, so no broken reference is kept.', poolPreviewInUse: '{count} of them are in use.',
      poolGroupCount: '{count} candidates · {selected} selected',
      poolToggleLabel: 'Model pool: {name}', poolToggleLabelStale: 'Model pool: {name} (currently unavailable)', abilityCard: 'Ability card', abilityCardLabel: 'Open ability card: {name} ({provider})', abilityTitle: 'Ability card',
      noPurpose: 'No ability card yet', presetBadge: 'Preset', userSourceBadge: 'User written', presetSourceHint: 'Filled from a preset card; editing it keeps your text.', presetSourceEmpty: 'This model has no preset card.',
      presetDefaultLabel: 'Default capability card', restorePreset: 'Enable default capability', presetMissing: 'This model has no default capability card.', presetRestored: 'Default capability card enabled; it takes effect on the next main-Agent model call.',
      cardKeepHint: 'Saving a card does not change pool membership; clearing also saves as your content.',
      noteHintUseCase: 'Describe use cases and limits only; do not record prices or performance conclusions.',
      noteHintEffect: 'Saving the note only: it takes effect on the next main-Agent model call.',
      saveNote: 'Save note', discardNote: 'Discard note changes', noteSaved: 'Ability card saved; it takes effect on the next main-Agent model call.',
      reasoningLine: 'Reasoning levels: {names}', reasoningDefault: ' (default {name})', reasoningNone: 'Reasoning levels: —',
      unavailableHint: 'Currently not authorized or available; it cannot be added to the pool.',
      unavailableKeptHint: 'Currently not authorized or unavailable; usable again after recovery.',
      recordsTitle: 'Insights', recordsSub: 'The requested model is not the actual response; only a response with evidence counts as the actual model.',
      recordsHint: 'Records keep the strategy name from creation, even if the strategy is later renamed or deleted.',
      noRecords: 'No execution insights yet.', status: 'Status', statusAdmitted: 'Admitted', statusStarted: 'Started', statusDisposed: 'Released',
      requested: 'Requested model', actual: 'Actual model', evidence: 'Evidence', recordedAt: 'Recorded at', noRequest: 'Not recorded', noActual: 'Not confirmed',
      legacyStrategyName: 'Legacy session strategy',
      sourceLabel: 'Decision source', sourceLlm: 'LLM capability-card selection', sourceDefault: 'Default model fallback',
      listSeparator: ', ',
      deletedNotice: 'Deleted “{name}”.',
      deleteConfirm: 'Delete “{name}”? This does not affect the current session.',
      noChanges: 'No changes to save.', draftPreserved: 'Server state refreshed; unsaved drafts were preserved.', refreshed: 'Server state refreshed.', readCancelled: 'Reading cancelled; the panel will read again when reopened.',
      writeCancelled: 'Waiting cancelled; the Host may have applied the write. Refresh to confirm.',
      mustRefresh: 'Refresh is required before another write.',
      hostCapacityUnknownBlocked: 'The Host concurrent-subagent ceiling is currently unavailable, so enabling a strategy is blocked. Refresh after the Host can report it.',
      // PR #1: scope release and pool re-check; the 0.5.0 panel surfaces stay.
      stopUse: 'Stop using', stopUseHint: 'Clear this layer’s choice; the other layer stays as it is.',
      stopUseDone: 'This layer no longer uses a strategy.', stopUseLabel: 'Stop using the strategy of {scope}',
      poolFull: 'The model pool is limited to {max} models.', poolRecheck: 'Re-check availability', poolRechecked: 'Candidates re-checked against the Host.',
      candidatesLabel: 'Candidates', namePrefixFixed: 'Fixed-', namePrefixAuto: 'Auto-',
      evidenceKindActual: 'assistant/message', evidenceKindRequested: 'request/header (no response yet)', evidenceKindPending: 'pending (no response yet)',
      evidenceMismatch: 'The actual model differs from the requested one.', evidenceMissing: 'No actual model was observed.',
      // F-67: the three states by shape, border and label. The home page marks
      // only the layer in effect; "chosen" belongs to the strategy pool list.
      resultCap: 'In effect', chipOn: 'In effect', chipPicked: 'Chosen', pickedHint: 'Chosen; picking it hands the decision to this layer',
      devTitle: 'Insights are under development', devStar: 'If it helps, please leave a Star on GitHub.', devStarLink: 'Leave a Star',
      // F-76: global policy panel and editor. The global layer is the last fallback.
      globalPanelLabel: 'Subagent model policy', globalTag: 'Global',
      globalIntro: 'Global strategy management. Project- and session-level strategies can be configured in the sidebar of a specific project.',
      globalEnableTitle: 'Enable global',
      globalEnableHint: 'Controls whether this layer takes part. When off, only project/session-level strategies are enabled. When on, a project or session strategy can override this one.',
      globalEnableFirstHint: 'Configure a global strategy first, then turn this on.',
      globalStatusTitle: 'Global strategy status', globalUnconfigured: 'Not configured',
      globalLibraryTitle: 'Global strategy library',
      globalConfigure: 'Configure', globalStopHint: 'Stop using the selected global strategy; the library is kept.',
      globalCandidateTitle: 'Candidate models',
      globalCandidateIntro: 'Directly references the Host-allowed model pool; there is no separate candidate list.',
      globalCandidateOff: 'The global layer is off; candidates do not take part in resolution.',
      globalAuthorizedCount: 'Host-authorized: {count}',
      globalEditorTitle: 'Edit global strategy',
      globalEditorHint: 'Built like the workspace strategy editor; the only difference is that '
        + 'candidates come from the Host allow-list, not the workspace model pool.',
      globalCandidatesHint: 'Candidates come from the Host allow-list ({count}), not the workspace model pool. '
        + 'Fixed picks one; agent-chosen can pick several.',
      globalNamePrefix: 'Global-', globalNamePlaceholder: 'e.g. Global fallback',
      globalStaleModel: 'No longer in the Host allow-list',
      globalNoCandidates: 'No Host-authorized model is available right now.',
      globalRoutingLabel: 'Fallback model', globalRoutingUnset: 'Not set',
      globalRoutingHint: 'Used when no candidate fits; leave it unset for no fallback.',
      globalCancel: 'Cancel', globalSaved: 'Global strategy saved.',
      globalToggledOn: 'Global fallback enabled.',
      globalToggledOff: 'Global fallback disabled; the configuration is kept.',
      globalNeedSession: 'Open any session to load and edit the global strategy here.',
      resultGlobal: 'Global policy',
      resultGlobalHint: 'Resolved by the global fallback; manage it in the “Subagent model policy” panel on the left.',
    };
    const zh = {
      title: '子智能体模型策略', open: '打开子智能体模型策略',
      description: '本会话的策略、模型池、能力卡与执行洞察。',
      versionLabel: '包版本号：{version}', repoLink: 'GitHub', repoLinkLabel: 'GitHub 仓库：{repo}（在新标签页打开）',
      loading: '正在读取…', saving: '正在保存…',
      refresh: '刷新服务端状态', cancel: '取消等待', retry: '重试读取', error: '请求失败', serverError: '宿主未返回结果。',
      noModelsSelected: '未选择模型', badResponse: '宿主返回的策略快照不符合约定。', missingCommand: '宿主未识别 /subagent-policy 命令。', staleResponse: '已拒绝属于其他会话的响应。',
      conflict: '版本冲突，未写入', conflictWhy: '策略库在你编辑期间被其他位置更新过，你的草稿没有写入。', conflictMine: '你的草稿', conflictTheirs: '最新已保存', conflictDrop: '放弃我的草稿，载入最新', conflictCopy: '复制我的草稿内容', conflictCopied: '已复制草稿内容。', conflictCopyManual: '无法访问剪贴板；请手动复制草稿内容。', conflictNone: '（无）', conflictLine: '{label}：{value}',
      readOnly: '当前会话无权编辑策略，继承的快照为只读。', noSession: '请选择会话后查看策略。', noSnapshot: '尚未读取策略快照。',
      navLabel: '策略管理页面', pageStrategies: '策略', pageModels: '模型池', pageRecords: '洞察',
      policyLabelOn: '插件策略：已启用', policyLabelOff: '插件策略：未启用',
      resultOff: 'DSH默认', resultHost: '由宿主决定',
      scopeSessionTitle: '本会话', scopeProjectTitle: '项目',
      scopeFollowOff: '按 DSH 默认', scopeFollowProject: '跟随项目', scopeNoChoice: '未单独选择',
      scopeNoProject: '未归属已注册项目', scopeNotEnabled: '未启用', scopeMorePaths: '+{count} 个目录',
      scopeUnavailable: '本会话不属于任何已注册工作区，项目级不可用。',
      pickChoose: '选择', pickChange: '更换',
      pluginTitle: '插件', pluginOnHint: '使用本插件配置子代理模型选择', pluginOffHint: 'DSH默认（通常跟随父模型）：插件不介入，交给宿主决定',
      homeNotice: '并发与递归：跟随宿主设置。',
      pluginOnNotice: '已启用插件策略。', pluginOffNotice: '已切换到 DSH 默认，本会话的委派交给宿主决定。',
      pickTitleSession: '本会话选用策略', pickTitleProject: '项目选用策略',
      pickEmpty: '策略库还是空的。', pickInUse: '正在使用',
      statusBlocked: '目标模型已移出模型池，需重新指定',
      backPick: '‹ 返回', back: '‹ 返回策略列表', backModels: '‹ 返回模型池',
      newStrategy: '新建策略', edit: '编辑', editLabel: '编辑策略：{name}', delete: '删除', deleteLabel: '删除策略：{name}',
      deleteActiveHint: '正在使用，请先停用后再删除。', deleteDefaultHint: '新会话默认来源，删除前需先更改或清除新会话默认。',
      libraryShared: '策略库在项目内共用一份。',
      useHintSession: '这条策略正在本会话使用，保存会同时影响该处。',
      useHintProject: '这条策略正在项目使用，保存会同时影响该处。',
      useHintBoth: '这条策略正在本会话与项目使用，保存会同时影响该处。',
      saveNoEnable: '保存只是存入策略库，不会启用。',
      libraryVersionLine: '策略库版本 v{version}。',
      fixedBlockedHint: '目标模型已移出模型池，请重新指定一个模型。',
      saveDone: '已保存到策略库。',
      newStrategyTitle: '新建策略', editStrategyTitle: '编辑策略',
      nameLabel: '策略名称', namePlaceholder: '例如：实现默认', typeLabel: '选型方式', typeFixed: '固定模型', typeAuto: '按能力卡自选',
      fixedPanel: '固定模型', autoPanel: '候选模型', poolOnlyHint: '只能选已保存在模型池里的模型。',
      noPoolEmpty: '模型池为空，请先到模型池添加模型。',
      // F-74: the two built-in templates explain themselves here.
      fixedTargetHint: '仅使用你选择的固定模型；不可用时拒绝委派，不自动替换。',
      templateEmpty: '未预填候选：模型池里没有同时满足宿主授权与可用的模型。请检查模型池，或自行选择候选。',
      routingLabel: '没有合适候选时的默认模型', routingNone: '不设默认，无法选出时拒绝委派', routingEmpty: '请先勾选候选模型', routingHint: '仅在路由 LLM 无法从能力卡选出候选时使用；留空则该情况下拒绝委派。',
      textLabel: '路由规则', textHint: '路由 LLM 根据任务、路由规则和已勾候选的能力卡选择模型。', textCount: '{count}/{max}',
      saveStrategy: '保存', discard: '放弃未保存的修改？',
      formError: '请修正标记的字段后再保存。', errNameEmpty: '请填写策略名称。', errNameLong: '策略名称过长。', errNameDup: '已有同名策略，请换一个名称。',
      errFixed: '请选择一个固定模型。', errModels: '至少勾选一个候选模型。', errText: '选择说明过长。', errRouting: '请从已勾候选中选择默认模型。',
      convertedHint: '当前为旧版跟随策略；保存为固定或 Agent 自选会显式转换。',
      legacyBadge: '旧版跟随（只读）',
      pendingRecoveryHint: '引用的模型当前不可用，恢复后可启用：{models}。',
      modelsTitle: '模型池',
      poolCaptionSession: '仅本会话使用。', poolCaptionProject: '{title}内共用同一份模型池和能力卡。',
      poolDirty: '有未保存的模型池修改；保存前不生效。',
      savePool: '保存模型池', discardPool: '放弃改动', emptyModels: '当前会话没有可用候选。',
      poolSaved: '已保存模型池。', poolSavedAffected: '已保存模型池：{list}。', poolImpactBlockedName: '{name}（需重新指定目标）', poolImpactNarrowedName: '{name}（已收窄为剩余候选）',
      poolNoChanges: '没有需要保存的模型池修改。',
      poolPreviewTitle: '保存后有 {count} 条策略会改变', poolPreviewBlocked: '{name}：固定目标被移出，需重新指定后才能使用', poolPreviewNarrowed: '{name}：收窄为剩余候选', poolPreviewSource: '模型池是唯一来源：移出的模型会同时从这些策略里移除，不留待修复的失效引用。', poolPreviewInUse: '其中 {count} 条正在使用。',
      poolGroupCount: '{count} 个候选 · 已选 {selected}',
      poolToggleLabel: '模型池：{name}', poolToggleLabelStale: '模型池：{name}（当前不可用）', abilityCard: '能力卡', abilityCardLabel: '打开能力卡：{name}（{provider}）', abilityTitle: '能力卡',
      noPurpose: '未填写能力卡', presetBadge: '预设', userSourceBadge: '用户填写', presetSourceHint: '内容来自预设能力卡；你修改后以你的内容为准。', presetSourceEmpty: '该模型没有预设能力卡。',
      presetDefaultLabel: '默认能力卡', restorePreset: '启用默认能力', presetMissing: '该模型没有默认能力卡。', presetRestored: '已启用默认能力卡，下次发起模型调用时生效。',
      cardKeepHint: '保存能力卡不会改变入池状态；清空也按你的内容保存。',
      noteHintUseCase: '只写使用场景与限制，不记录价格或性能结论。',
      noteHintEffect: '仅保存说明：保存后，在下一次主 Agent 发起模型调用时生效。',
      saveNote: '保存说明', discardNote: '放弃说明修改', noteSaved: '已保存能力卡，下次发起模型调用时生效。',
      reasoningLine: '思考等级：{names}', reasoningDefault: '（默认 {name}）', reasoningNone: '思考等级：—',
      unavailableHint: '当前会话无权使用或模型不可用，不能加入会话池。',
      unavailableKeptHint: '当前未获宿主授权或不可用；恢复后可启用。',
      recordsTitle: '洞察', recordsSub: '请求中的模型不是实际响应；只有带来源的响应才算实际模型。',
      recordsHint: '记录保留创建时的策略名，之后重命名或删除策略不会改写历史。',
      noRecords: '暂无执行洞察。', status: '状态', statusAdmitted: '已准入', statusStarted: '执行中', statusDisposed: '已释放',
      requested: '请求模型', actual: '实际模型', evidence: '证据', recordedAt: '记录时间', noRequest: '未记录', noActual: '待确认',
      legacyStrategyName: '旧版会话策略',
      sourceLabel: '判定来源', sourceLlm: 'LLM 按能力卡选择', sourceDefault: '默认模型兜底',
      listSeparator: '、',
      deletedNotice: '已删除「{name}」。',
      deleteConfirm: '删除「{name}」？不影响当前会话。',
      noChanges: '没有需要保存的修改。', draftPreserved: '服务端状态已刷新，未保存草稿已保留。', refreshed: '服务端状态已刷新。', readCancelled: '已取消读取；重新打开面板时会再次读取。',
      writeCancelled: '已取消等待；宿主可能已经完成写入。再次保存前，请先刷新确认。',
      mustRefresh: '再次写入前需要先刷新确认。',
      hostCapacityUnknownBlocked: '当前无法读取宿主并发子智能体数量上限，因此无法选用策略。待宿主可报告后刷新。',
      stopUse: '停用', stopUseHint: '清除本层的选用；另一层的选用不受影响。',
      stopUseDone: '本层已不再使用策略。', stopUseLabel: '停用{scope}的策略',
      poolFull: '模型池最多 {max} 个模型。', poolRecheck: '重新校验可用性', poolRechecked: '已按宿主重新校验候选。',
      candidatesLabel: '候选模型', namePrefixFixed: '固-', namePrefixAuto: '灵-',
      evidenceKindActual: 'assistant/message', evidenceKindRequested: 'request/header（尚无响应）', evidenceKindPending: 'pending（尚无响应）',
      evidenceMismatch: '实际响应模型与请求模型不一致。', evidenceMissing: '尚未观察到实际响应模型。',
      // F-67: the three states differ by shape, border and label; the home page marks only the one in effect.
      resultCap: '当前生效', chipOn: '生效中', chipPicked: '已选用', pickedHint: '已选用；点选后由本层决定',
      devTitle: '洞察功能开发中', devStar: '欢迎在 GitHub 点个 Star 支持一下。', devStarLink: '去点 Star',
      // F-76: 全局策略面板与编辑器。全局层是最后一层兜底。
      globalPanelLabel: '子智能体模型策略', globalTag: '全局',
      globalIntro: '全局策略管理，项目及会话级策略可进入具体项目侧边栏进行配置。',
      globalEnableTitle: '启用全局',
      globalEnableHint: '控制这一层是否参与。关闭后只启用项目/会话级策略。开启时，项目/会话策略可覆盖当前。',
      globalEnableFirstHint: '请先配置全局策略，再开启全局。',
      globalStatusTitle: '全局策略生效状态', globalUnconfigured: '未配置',
      globalLibraryTitle: '全局策略库',
      globalConfigure: '配置', globalStopHint: '停用当前选用的全局策略，策略库保留。',
      globalCandidateTitle: '候选模型',
      globalCandidateIntro: '直接引用宿主放行的模型池，不另设候选列表。',
      globalCandidateOff: '全局层已停用，候选不参与判定。',
      globalAuthorizedCount: '宿主授权 {count} 个',
      globalEditorTitle: '编辑全局策略',
      globalEditorHint: '与工作区策略编辑器同构，差别只有一处：候选列表来自宿主放行清单，不是工作区模型池。',
      globalCandidatesHint: '候选来自宿主放行的模型池（{count} 个），不是工作区模型池。固定模型需单选，自选可多选。',
      globalNamePrefix: '全局-', globalNamePlaceholder: '例如：全局兜底',
      globalStaleModel: '不在宿主放行清单内',
      globalNoCandidates: '当前没有宿主放行的候选模型。',
      globalRoutingLabel: '兜底模型', globalRoutingUnset: '不设置', globalRoutingHint: '选不出候选时用它；留空表示不兜底。',
      globalCancel: '取消', globalSaved: '全局策略已保存。',
      globalToggledOn: '已启用全局兜底。', globalToggledOff: '已关闭全局兜底，配置保留。',
      globalNeedSession: '请先打开任意会话，再在这里读取和编辑全局策略。',
      resultGlobal: '全局策略',
      resultGlobalHint: '当前由全局策略兜底；全局策略在左侧「子智能体模型策略」面板中管理。',
    };
    const CSS = `
      .lezsp{box-sizing:border-box;width:100%;height:100%;min-width:0;overflow:auto;overflow-wrap:anywhere;padding:14px;color:var(--dsw-alias-label-primary);background:var(--dsw-alias-bg-module-platform);font:inherit;font-size:13px;line-height:1.55}
      .lezsp *,.lezsp-header *{box-sizing:border-box}.lezsp [hidden]{display:none!important}
      .lezsp h1{font-size:17px;line-height:1.3;margin:0}.lezsp h2{font-size:16px;line-height:1.4;margin:0}.lezsp h3{font-size:13px;margin:0;font-weight:600}
      .lezsp p{margin:5px 0}.lezsp section{margin:12px 0}.lezsp small,.lezsp .lezsp-muted{color:var(--dsw-alias-label-tertiary);font-size:12px}
      .lezsp-sub{margin-top:2px;color:var(--dsw-alias-label-tertiary);font-size:12px}
      .lezsp-nav{display:flex;gap:3px;margin-top:12px;padding:3px;border:1px solid var(--dsw-alias-border-l2);border-radius:10px;background:var(--dsw-alias-bg-layer-1)}
      .lezsp-nav button{flex:1 1 0;min-width:0;padding:6px 3px;border:1px solid transparent;border-radius:7px;background:transparent;color:var(--dsw-alias-label-tertiary);font:inherit;font-size:12px;font-weight:600;cursor:pointer;white-space:normal;overflow-wrap:anywhere}
      .lezsp-nav button[aria-current="page"]{border-color:var(--dsw-alias-border-l2);background:var(--dsw-alias-bg-module-platform);color:var(--dsw-alias-label-primary)}
      .lezsp-status{margin:10px 0;padding:10px;border:1px solid var(--dsw-alias-border-l2);border-radius:10px;background:var(--dsw-alias-bg-layer-1);display:grid;gap:6px}
      .lezsp-pill{display:inline-flex;align-items:center;padding:2px 8px;border:1px solid var(--dsw-alias-border-l2);border-radius:999px;font-size:11px;font-weight:700;white-space:nowrap}
      .lezsp-pill.on{border-color:var(--dsw-alias-brand-primary);background:var(--dsw-alias-brand-primary);color:var(--dsw-alias-bg-module-platform)}
      .lezsp-row{display:flex;flex-wrap:wrap;align-items:center;gap:8px;min-width:0}.lezsp-between{justify-content:space-between}.lezsp-stack{display:grid;gap:10px;min-width:0}
      .lezsp-grid{display:grid;grid-template-columns:repeat(auto-fit,minmax(min(140px,100%),1fr));gap:10px;min-width:0}
      .lezsp-card{padding:10px;border:1px solid var(--dsw-alias-border-l2);border-radius:10px;min-width:0;background:var(--dsw-alias-bg-layer-1)}
      .lezsp-card.active{border-color:var(--dsw-alias-brand-primary)}
      .lezsp-badges{display:flex;flex-wrap:wrap;gap:4px}.lezsp-badge{padding:1px 6px;border:1px solid var(--dsw-alias-border-l2);border-radius:999px;font-size:11px;color:var(--dsw-alias-label-secondary);background:var(--dsw-alias-bg-module-platform)}
      .lezsp-badge.on{border-color:var(--dsw-alias-brand-primary);background:var(--dsw-alias-brand-primary);color:var(--dsw-alias-bg-module-platform);font-weight:700}
      .lezsp-badge.warn{border-color:var(--dsw-alias-state-warn-primary,var(--dsw-alias-label-primary));color:var(--dsw-alias-state-warn-primary,var(--dsw-alias-label-primary));font-weight:700}
      .lezsp-meta{margin-top:3px;color:var(--dsw-alias-label-secondary);font-size:12px}.lezsp-meta strong{color:var(--dsw-alias-label-primary)}
      .lezsp-actions{display:flex;flex-wrap:wrap;gap:6px;margin-top:9px}
      .lezsp .lezsp-switch{position:relative;display:inline-flex;align-items:center;flex:none;cursor:pointer}
      .lezsp .lezsp-seg{display:flex;gap:4px;margin:0 0 10px;padding:3px;border:1px solid var(--dsw-alias-border-l2);border-radius:9px;background:var(--dsw-alias-bg-layer-1)}
      .lezsp .lezsp-seg button{flex:1 1 0;min-width:0;border:1px solid transparent;background:transparent;color:var(--dsw-alias-label-tertiary);font-weight:700}
      .lezsp .lezsp-seg button[aria-pressed="true"]{border-color:var(--dsw-alias-border-l2);background:var(--dsw-alias-bg-module-platform);color:var(--dsw-alias-label-primary)}
      .lezsp input.lezsp-switch-input[type=checkbox]{position:absolute;width:1px;height:1px;opacity:0;margin:0}
      .lezsp .lezsp-switch-track{position:relative;display:inline-block;width:34px;height:18px;border-radius:999px;background:var(--dsw-alias-border-l2);transition:background .15s}
      .lezsp .lezsp-switch-track::after{content:'';position:absolute;top:2px;left:2px;width:14px;height:14px;border-radius:50%;background:var(--dsw-alias-bg-module-platform);box-shadow:0 1px 2px rgba(0,0,0,.25);transition:transform .15s}
      .lezsp .lezsp-switch input:checked+.lezsp-switch-track{background:var(--dsw-alias-brand-primary)}
      .lezsp .lezsp-switch input:checked+.lezsp-switch-track::after{transform:translateX(16px)}
      .lezsp .lezsp-switch input:focus-visible+.lezsp-switch-track{outline:2px solid var(--dsw-alias-brand-primary);outline-offset:2px}
      .lezsp .lezsp-card-head{display:flex;flex-wrap:wrap;align-items:baseline;gap:2px 6px;margin:0}
      .lezsp .lezsp-card-name{font-size:14px;font-weight:700;line-height:1.4}
      .lezsp .lezsp-card-models{margin:4px 0 0;color:var(--dsw-alias-label-tertiary);font-size:11px}
      .lezsp .lezsp-card-model-line{display:block}
      .lezsp .lezsp-state{color:var(--dsw-alias-label-tertiary);font-size:12px}
      .lezsp .lezsp-state.on{color:var(--dsw-alias-brand-primary);font-weight:700}
      .lezsp .lezsp-state.warn{color:var(--dsw-alias-state-warn-primary,var(--dsw-alias-label-primary));font-weight:700}
      .lezsp .lezsp-detail-meta{margin-left:6px;color:var(--dsw-alias-label-tertiary);font-size:12px;font-weight:400}
      .lezsp button,.lezsp-header button{font:inherit;border:1px solid var(--dsw-alias-border-l2);border-radius:8px;padding:6px 10px;background:var(--dsw-alias-bg-layer-1);color:var(--dsw-alias-label-primary);cursor:pointer;white-space:normal;overflow-wrap:anywhere}
      .lezsp button:hover:not(:disabled),.lezsp-header button:hover:not(:disabled){background:var(--dsw-alias-bg-layer-3)}
      .lezsp button:disabled{opacity:.55;cursor:not-allowed}.lezsp .lezsp-primary{border-color:var(--dsw-alias-brand-primary);background:var(--dsw-alias-brand-primary);color:var(--dsw-alias-bg-module-platform);font-weight:700}
      .lezsp .lezsp-small{padding:4px 8px;font-size:11px}
      .lezsp .lezsp-link{padding:2px 0;border:0;background:transparent;color:var(--dsw-alias-brand-primary);font-weight:600;text-decoration:underline;text-underline-offset:2px}
      .lezsp .lezsp-link.lezsp-quiet{font-weight:400;font-size:12px;color:var(--dsw-alias-label-tertiary);text-decoration-color:transparent}
      .lezsp .lezsp-link.lezsp-quiet:hover{color:var(--dsw-alias-brand-primary);text-decoration-color:currentColor}
      .lezsp :is(button,input,textarea,select,summary):focus-visible,.lezsp-header button:focus-visible{outline:2px solid var(--dsw-alias-brand-primary);outline-offset:2px}
      .lezsp h1:focus-visible,.lezsp h2:focus-visible,.lezsp h3:focus-visible{outline:2px solid var(--dsw-alias-brand-primary);outline-offset:2px}
      .lezsp fieldset{padding:9px 10px;margin:0 0 11px;border:1px solid var(--dsw-alias-border-l2);border-radius:10px;min-width:0}.lezsp legend{padding:0 4px;font-size:12px;font-weight:700}
      .lezsp-field{display:grid;gap:4px;margin:0 0 11px;min-width:0}.lezsp-field>span:first-child{font-size:12px;font-weight:700}
      .lezsp input:not([type=checkbox]):not([type=radio]),.lezsp select,.lezsp textarea{width:100%;min-width:0;max-width:100%;border:1px solid var(--dsw-alias-border-l2);border-radius:8px;padding:7px 9px;background:var(--dsw-alias-bg-layer-1);color:var(--dsw-alias-label-primary);font:inherit;line-height:1.5}
      .lezsp textarea{resize:vertical;min-height:62px;overflow-wrap:anywhere}
      .lezsp input[type=checkbox],.lezsp input[type=radio]{width:16px;height:16px;flex:none;margin:2px 0;accent-color:var(--dsw-alias-brand-primary)}
      .lezsp :is(input,textarea,select,fieldset)[aria-invalid="true"]{border-color:var(--dsw-alias-state-error-primary)}
      .lezsp .lezsp-error{color:var(--dsw-alias-state-error-primary);font-size:11px;font-weight:700}
      .lezsp .lezsp-warn{color:var(--dsw-alias-state-warn-primary,var(--dsw-alias-label-primary));font-size:11px;font-weight:700}
      .lezsp .lezsp-banner{margin:9px 0;padding:8px 10px;border:1px solid var(--dsw-alias-border-l2);border-left:4px solid var(--dsw-alias-brand-primary);border-radius:8px;background:var(--dsw-alias-bg-layer-1);min-width:0}
      .lezsp .lezsp-banner.warn{border-left-color:var(--dsw-alias-state-warn-primary,var(--dsw-alias-label-primary))}
      .lezsp .lezsp-banner.err{border-left-color:var(--dsw-alias-state-error-primary);color:var(--dsw-alias-state-error-primary)}
      .lezsp .lezsp-fold{padding:9px 10px;border:1px solid var(--dsw-alias-border-l2);border-radius:10px;background:var(--dsw-alias-bg-layer-1);min-width:0}
      .lezsp .lezsp-fold>summary{cursor:pointer;font-size:12px;font-weight:700}.lezsp .lezsp-fold>div,.lezsp .lezsp-fold>dl{margin-top:8px}
      .lezsp dl{display:grid;grid-template-columns:minmax(76px,auto) minmax(0,1fr);gap:3px 10px;margin:8px 0}.lezsp dt{color:var(--dsw-alias-label-tertiary)}.lezsp dd{margin:0;min-width:0;overflow-wrap:anywhere}
      .lezsp ul,.lezsp ol{padding-left:20px;margin:6px 0}.lezsp .lezsp-route{font-family:ui-monospace,monospace;font-size:11px;color:var(--dsw-alias-label-secondary);overflow-wrap:anywhere}
      .lezsp pre{max-width:100%;white-space:pre-wrap;overflow-wrap:anywhere;font:inherit;font-family:ui-monospace,monospace;font-size:11px;margin:8px 0}
      .lezsp .lezsp-model-choice{display:grid;grid-template-columns:auto minmax(0,1fr);gap:8px;align-items:start;padding:7px 8px;border:1px solid var(--dsw-alias-border-l2);border-radius:8px;background:var(--dsw-alias-bg-module-platform);cursor:pointer;min-width:0}
      .lezsp .lezsp-model-choice.checked{border-color:var(--dsw-alias-brand-primary);background:var(--dsw-alias-interactive-bg-hover)}
      .lezsp .lezsp-model-choice.stale{border-color:var(--dsw-alias-state-warn-primary,var(--dsw-alias-label-primary))}
      .lezsp .lezsp-choice-body{display:grid;gap:1px;min-width:0}.lezsp .lezsp-choice-name{font-size:12px;font-weight:700}
      .lezsp .lezsp-pool-row{display:grid;grid-template-columns:auto minmax(0,1fr) auto;gap:8px;align-items:start;padding:8px 9px;border:1px solid var(--dsw-alias-border-l2);border-radius:9px;background:var(--dsw-alias-bg-layer-1);min-width:0}
      .lezsp .lezsp-pool-row.stale{border-color:var(--dsw-alias-state-warn-primary,var(--dsw-alias-label-primary))}
      /* F-57: provider group header inside the model pool */
      .lezsp .lezsp-pool-group{margin:2px 0}
      .lezsp .lezsp-pool-group-head{display:flex;align-items:center;gap:8px;flex-wrap:wrap;padding:6px 9px;border:1px solid var(--dsw-alias-border-l2);border-radius:9px;background:var(--dsw-alias-bg-layer-2,var(--dsw-alias-bg-layer-1))}
      .lezsp .lezsp-pool-group-name{font-weight:700}
      .lezsp .lezsp-pool-group-head .lezsp-muted{margin-right:auto}
      .lezsp .lezsp-empty{padding:14px;border:1px dashed var(--dsw-alias-border-l2);border-radius:10px;color:var(--dsw-alias-label-tertiary);font-size:12px;text-align:center}
      .lezsp .lezsp-record{border:1px solid var(--dsw-alias-border-l2);border-radius:10px;background:var(--dsw-alias-bg-layer-1);min-width:0}
      .lezsp .lezsp-record summary{padding:9px 10px;cursor:pointer;list-style-position:inside}.lezsp .lezsp-record-body{padding:0 10px 10px;border-top:1px solid var(--dsw-alias-border-l2)}
      .lezsp .lezsp-record-head{display:flex;flex-wrap:wrap;gap:3px 8px;align-items:baseline}.lezsp .lezsp-time{color:var(--dsw-alias-label-tertiary);font-size:11px;font-variant-numeric:tabular-nums}
      .lezsp .lezsp-status-tag{padding:0 6px;border:1px solid currentColor;border-radius:999px;font-size:11px;font-weight:700;white-space:nowrap;color:var(--dsw-alias-label-secondary)}
      .lezsp .lezsp-form-actions{display:flex;flex-wrap:wrap;gap:8px;margin-top:12px;padding-top:10px;border-top:1px solid var(--dsw-alias-border-l2)}
      .lezsp .lezsp-section-head{display:flex;flex-wrap:wrap;align-items:center;justify-content:space-between;gap:8px;margin:14px 0 8px}
      .lezsp .lezsp-count{color:var(--dsw-alias-label-tertiary);font-weight:400;font-size:12px}
      .lezsp .lezsp-detail-title{margin-top:8px;font-size:16px;line-height:1.35}.lezsp .lezsp-note{margin:9px 0;padding:8px 10px;border:1px solid var(--dsw-alias-border-l2);border-left:4px solid var(--dsw-alias-brand-primary);border-radius:8px;background:var(--dsw-alias-bg-layer-1);font-size:12px}
      .lezsp .lezsp-note.warn{border-left-color:var(--dsw-alias-state-warn-primary,var(--dsw-alias-label-primary))}
      .lezsp .lezsp-session-chip{display:inline-flex;align-items:center;padding:2px 8px;border:1px solid var(--dsw-alias-border-l2);border-radius:999px;background:var(--dsw-alias-bg-layer-1);color:var(--dsw-alias-label-tertiary);font-size:11px;font-weight:600;white-space:nowrap}
      .lezsp .lezsp-title-row{display:flex;flex-wrap:wrap;align-items:center;justify-content:space-between;gap:4px 8px;min-width:0}
      .lezsp .lezsp-title-row h1{min-width:0}
      .lezsp .lezsp-head-meta{display:flex;flex-wrap:wrap;align-items:center;gap:6px;min-width:0}
      .lezsp .lezsp-version-badge{color:var(--dsw-alias-label-primary);font-variant-numeric:tabular-nums;font-weight:700}
      .lezsp .lezsp-repo-link{color:var(--dsw-alias-brand-primary);font-size:12px;font-weight:600;text-decoration:underline;text-underline-offset:2px;white-space:nowrap}
      .lezsp .lezsp-repo-link:focus-visible{outline:2px solid var(--dsw-alias-brand-primary);outline-offset:2px}
      .lezsp .lezsp-global-head{justify-content:flex-start;align-items:center;gap:6px 8px}
      .lezsp .lezsp-global-head h1{font-size:22px;font-weight:700;line-height:1.25}
      .lezsp .lezsp-global-head .lezsp-badge{padding:3px 11px;font-size:12px;line-height:1.55;font-weight:600}
      .lezsp .lezsp-global-head .lezsp-repo-link{text-decoration:none}
      .lezsp .lezsp-global-head .lezsp-repo-link:hover{text-decoration:underline}
      .lezsp-header{display:inline-flex;gap:4px;align-items:center;min-width:0}.lezsp-header button{display:inline-flex;align-items:center;justify-content:center;width:28px;height:28px;padding:4px;border:0;background:transparent;color:var(--dsw-alias-label-secondary)}
      /* F-66: home page (policyPage) */
      .lezsp .lezsp-busy-row{margin-top:6px}
      .lezsp .lezsp-result{padding:4px 0 10px}
      .lezsp .lezsp-result h2{display:flex;flex-wrap:wrap;align-items:center;gap:4px 8px;font-size:19px;line-height:1.3;font-weight:680;letter-spacing:.015em;margin:0}
      .lezsp .lezsp-linkish{font:inherit;color:inherit;background:none;border:0;padding:0;cursor:pointer;text-align:left;text-decoration:underline;text-decoration-color:var(--dsw-alias-border-l2);text-underline-offset:3px;border-radius:2px}
      .lezsp .lezsp-linkish:hover{background:none;text-decoration-color:var(--dsw-alias-brand-primary)}
      .lezsp .lezsp-scope-row{padding:11px 0;border-top:1px solid var(--dsw-alias-border-l2);margin:0}
      .lezsp .lezsp-scope-row.on{background:var(--dsw-alias-interactive-bg-hover);border-top-color:transparent;border-bottom:1px solid var(--dsw-alias-border-l2)}
      .lezsp .lezsp-scope-row.on+.lezsp-scope-row{border-top-color:transparent}
      .lezsp .lezsp-off{opacity:.5}
      .lezsp .lezsp-switch-row{padding:11px 0;border-top:1px solid var(--dsw-alias-border-l2);margin:0}
      .lezsp .lezsp-home-notice{padding:9px 0;border-top:1px solid var(--dsw-alias-border-l2);color:var(--dsw-alias-label-tertiary);font-size:12px;margin:0}
      /* F-66: the pick list. The row itself is the pick action; the marker
         shows the entry this layer decides with. */
      .lezsp .lezsp-pick-entry{flex:1 1 auto;min-width:0;box-sizing:border-box;display:flex;align-items:center;gap:10px;padding:6px;border:1px solid transparent;border-radius:8px;background:transparent;color:var(--dsw-alias-label-primary);font:inherit;text-align:left}
      .lezsp .lezsp-pick-entry:hover:not(:disabled){background:var(--dsw-alias-interactive-bg-hover)}
      .lezsp .lezsp-pick-body{display:grid;gap:1px;min-width:0}
      .lezsp .lezsp-pick-name{font-size:14px;font-weight:700;line-height:1.4}
      .lezsp .lezsp-pick-mark{width:20px;height:20px;box-sizing:border-box;flex:none;display:inline-flex;align-items:center;justify-content:center;border:2px solid var(--dsw-alias-border-l2);border-radius:50%}
      .lezsp .lezsp-pick-mark::before{content:'';width:10px;height:10px;border-radius:50%}
      .lezsp .lezsp-pick-mark.on{border-color:var(--dsw-alias-brand-primary)}
      .lezsp .lezsp-pick-mark.on::before{background:var(--dsw-alias-brand-primary)}
      /* F-66: conflict compare block */
      .lezsp .lezsp-conflict{margin:10px 0;padding:12px;border:1px solid var(--dsw-alias-brand-primary);border-radius:10px;background:var(--dsw-alias-bg-layer-1);display:grid;gap:8px;min-width:0}
      .lezsp .lezsp-conflict h2{font-size:14px;color:var(--dsw-alias-brand-primary)}
      .lezsp .lezsp-compare{display:grid;grid-template-columns:repeat(2,minmax(0,1fr));gap:8px;min-width:0}
      .lezsp .lezsp-compare>div{min-width:0}
      .lezsp .lezsp-compare h3{font-size:12px;margin-bottom:3px}
      .lezsp .lezsp-compare pre{margin:0;padding:7px 8px;border:1px solid var(--dsw-alias-border-l2);border-radius:7px;background:var(--dsw-alias-bg-module-platform);font:12px/1.5 ui-monospace,monospace;white-space:pre-wrap;overflow-wrap:anywhere;max-height:9em;overflow:auto}
      /* F-67: three states by shape, border and label. The accent colour marks
         only "in effect" and "chosen"; everything else stays neutral. */
      .lezsp .lezsp-muted{color:var(--dsw-alias-label-secondary)}
      .lezsp :is(button,input,textarea,select,summary):focus-visible{outline-color:var(--dsw-alias-state-business-primary)}
      .lezsp .lezsp-repo-link{color:var(--dsw-alias-state-business-primary)}
      /* Home: the header is only a quick link into the editor, no card. */
      .lezsp .lezsp-result{padding:2px 0 12px 18px}
      .lezsp .lezsp-result h2{gap:2px 8px;font-size:15px;font-weight:650}
      .lezsp .lezsp-result-cap{flex:none;font-size:11px;font-weight:700;letter-spacing:.02em;color:var(--dsw-alias-label-secondary)}
      .lezsp .lezsp-linkish{font-weight:650}
      .lezsp .lezsp-linkish:hover{text-decoration-color:var(--dsw-alias-state-business-primary)}
      /* Home rows: no fill; the layer in effect is boxed with the accent
         colour and keeps its label, the strategy name is followed by its model
         ids and cut with an ellipsis. Every row keeps the same inner padding,
         so the box changes the frame only. */
      .lezsp :is(.lezsp-scope-row,.lezsp-switch-row,.lezsp-home-notice){padding-left:18px;padding-right:18px}
      .lezsp .lezsp-scope-row.on{background:transparent;border:2px solid var(--dsw-alias-state-business-primary);border-radius:10px;padding:10px 16px;margin:8px 0}
      .lezsp .lezsp-scope-row.on+.lezsp-scope-row{border-top-color:var(--dsw-alias-border-l2)}
      .lezsp .lezsp-scope-row h3{display:flex;flex-wrap:wrap;align-items:center;gap:6px}
      .lezsp .lezsp-scope-row .lezsp-stack{flex:1 1 0}
      .lezsp .lezsp-row-actions{display:flex;flex:none;align-items:center;gap:12px}
      .lezsp .lezsp-value{display:flex;align-items:baseline;gap:6px;min-width:0;margin:5px 0 0;color:var(--dsw-alias-label-primary);font-size:13px}
      .lezsp .lezsp-value-name{flex:none}
      .lezsp .lezsp-value-models{flex:1 1 auto;min-width:0;overflow:hidden;text-overflow:ellipsis;white-space:nowrap;color:var(--dsw-alias-label-secondary)}
      .lezsp .lezsp-value-path{min-width:0;margin:3px 0 0;color:var(--dsw-alias-label-secondary);font-size:12px;overflow-wrap:anywhere}
      .lezsp .lezsp-chip{display:inline-flex;align-items:center;padding:0 7px;border:1px solid var(--dsw-alias-state-business-primary);border-radius:999px;background:transparent;color:var(--dsw-alias-label-primary);font-size:11px;font-weight:600;line-height:18px;white-space:nowrap}
      .lezsp .lezsp-chip.on{background:var(--dsw-alias-state-business-tertiary);font-weight:700}
      .lezsp .lezsp-quiet{padding:4px 2px;border:0;background:transparent;color:var(--dsw-alias-label-secondary);font-size:12px;font-weight:600}
      .lezsp .lezsp-quiet:hover:not(:disabled){background:transparent;color:var(--dsw-alias-label-primary);text-decoration:underline;text-underline-offset:2px}
      /* Pick list: one card per row; in effect = 2px accent border, a filled
         check and a label; chosen = an accent dot and a label; idle = a grey ring. */
      .lezsp .lezsp-pick-row{display:flex;align-items:center;gap:8px;margin:0;padding:4px 8px 4px 10px;border:1px solid var(--dsw-alias-border-l2);border-radius:10px;background:var(--dsw-alias-bg-layer-1)}
      .lezsp .lezsp-pick-row.on{padding:3px 7px 3px 9px;border:2px solid var(--dsw-alias-state-business-primary)}
      .lezsp .lezsp-pick-row .lezsp-pick-entry{padding:6px 4px}
      .lezsp .lezsp-pick-row>.lezsp-small{flex:none;white-space:nowrap}
      .lezsp .lezsp-pick-name{display:flex;flex-wrap:wrap;align-items:center;gap:6px}
      .lezsp .lezsp-pick-mark{border-color:var(--dsw-alias-label-tertiary)}
      .lezsp .lezsp-pick-mark.picked{border-color:var(--dsw-alias-state-business-primary)}
      .lezsp .lezsp-pick-mark.picked::before{background:var(--dsw-alias-state-business-primary)}
      .lezsp .lezsp-pick-mark.on{border-color:var(--dsw-alias-state-business-primary);background:var(--dsw-alias-state-business-primary)}
      .lezsp .lezsp-pick-mark.on::before{content:none}
      .lezsp .lezsp-check{width:5px;height:9px;border:solid var(--dsw-alias-bg-module-platform);border-width:0 2px 2px 0;transform:translateY(-1px) rotate(45deg)}
      /* Insights: the notice that the page is still being built, with the Star link. */
      .lezsp .lezsp-devnote{display:grid;gap:3px;margin:10px 0;padding:10px 12px;border:1px solid var(--dsw-alias-border-l2);border-radius:10px;background:var(--dsw-alias-bg-layer-1)}
      .lezsp .lezsp-devnote strong{font-size:13px}
      .lezsp .lezsp-devnote p{margin:0;color:var(--dsw-alias-label-secondary)}
      @media(max-width:420px){.lezsp{padding:10px}.lezsp-nav button{font-size:11px}.lezsp dl{grid-template-columns:1fr;gap:1px}.lezsp dd{margin-bottom:6px}.lezsp-pool-row{grid-template-columns:auto minmax(0,1fr)}.lezsp .lezsp-compare{grid-template-columns:1fr}}
    `;

    // @lez-pure-start
    const keyOf = (route) => JSON.stringify([route && route.provider, route && route.model]);
    const routeLabel = (route) => route && route.provider && route.model ? route.provider + '/' + route.model : '';
    const sameRoute = (left, right) => !!left && !!right && left.provider === right.provider && left.model === right.model;
    const sameRouteSet = (left, right) => {
      const a = left instanceof Set ? left : new Set(left || []);
      const b = right instanceof Set ? right : new Set(right || []);
      if (a.size !== b.size) return false;
      for (const key of a) if (!b.has(key)) return false;
      return true;
    };
    // F-59: what a pool save did to the strategies, read from the two
    // snapshots. The Host prunes every strategy to the new pool in the same
    // write, so the removed routes are already gone from `after`: what a
    // strategy lost is read from `before`. Whether it can still run is the
    // Host's own `blocked` flag on the row it returned — the panel never
    // recomputes the outcome and never expects a marker of its own.
    function poolRemovalImpacts(before, after) {
      const none = { affected: [], total: 0 };
      if (!before || !after || !before.management || !after.management) return none;
      const oldKeys = new Set(before.management.pool.map(keyOf));
      const newKeys = new Set(after.management.pool.map(keyOf));
      const removed = new Set([...oldKeys].filter((key) => !newKeys.has(key)));
      if (!removed.size) return none;
      const afterById = new Map((after.management.strategies || []).map((row) => [row.id, row]));
      const affected = [];
      for (const strategy of before.management.strategies || []) {
        const refs = [...(strategy.models || [])];
        // A fixed target is a reference too: it can leave the pool without the
        // model list carrying it, and the Host then reports the row as blocked.
        if (strategy.type === 'fixed' && strategy.fixedProvider && strategy.fixedModel) {
          refs.push({ provider: strategy.fixedProvider, model: strategy.fixedModel });
        }
        if (!refs.some((route) => removed.has(keyOf(route)))) continue;
        const row = afterById.get(strategy.id);
        affected.push({ name: (row && row.name) || strategy.name, blocked: Boolean(row && row.blocked === true) });
      }
      return { affected, total: affected.length };
    }
    // One constructor for the {provider, model, purpose, note} shape the pool and
    // the capability cards share, so the copies cannot drift apart.
    const entryOf = (route, extra = {}) => ({
      provider: route.provider, model: route.model,
      purpose: typeof extra.purpose === 'string' ? extra.purpose : '',
      note: typeof extra.note === 'string' ? extra.note : '',
    });
    const isStale = (generation, serial, alive) => !alive || generation !== serial;
    // Mirrors of the Host ceilings (policy.js / management.js). The panel only
    // needs them for labels and for the pool cap; the Host still enforces them.
    const PLUGIN_MAX_ACTIVE = 32;
    const MAX_MODELS = 24;
    const MAX_TEXT = 2000;
    function hostCapacity(host) {
      const raw = host && Number.isSafeInteger(host.maxActive) ? host.maxActive : null;
      const known = Boolean(host && host.maxActiveKnown === true && raw !== null && raw >= 0);
      const reason = host && typeof host.maxActiveReason === 'string' ? host.maxActiveReason.trim() : '';
      const ceiling = known ? Math.min(PLUGIN_MAX_ACTIVE, raw) : PLUGIN_MAX_ACTIVE;
      return {known, raw: known ? raw : null, ceiling, reason, canSave: known && ceiling >= 1};
    }
    function repoName(url) {
      const match = typeof url === 'string' ? url.match(/^https:\/\/github\.com\/([^/?#]+)\/([^/?#]+?)\/?$/) : null;
      return match ? `${match[1]}/${match[2]}` : '';
    }
    // F-74: the two built-in strategy templates are code constants: no storage,
    // no Host command and no write when the form opens, previews or is
    // cancelled. `fixed-v1` fills nothing — the target, the models and the note
    // stay empty, so the user must name the target. `auto-v1` fills the pool
    // routes the Host authorizes and serves, leaves the fallback unset and
    // carries the routing-rules note.
    const TEMPLATE_TEXT = '根据任务所需输入、工具和交付物选择候选；必要条件未满足或未经核实的，不作为合适候选。';
    const STRATEGY_TEMPLATES = Object.freeze({
      'fixed-v1': {type: 'fixed', prefill: 'none', text: ''},
      'auto-v1': {type: 'auto', prefill: 'pool', text: TEMPLATE_TEXT},
    });
    const templateOf = (type) => (type === 'auto' ? STRATEGY_TEMPLATES['auto-v1'] : STRATEGY_TEMPLATES['fixed-v1']);
    // F-74: the exact routes the auto template offers — authorized AND
    // available, in pool order, each as an exact provider/model pair, so two
    // providers' same-named models stay two candidates. The Host caps the pool
    // at MAX_MODELS, the ceiling the strategy also enforces, so the template
    // never has to truncate, reorder or merge anything.
    function templateCandidates(pool) {
      if (!Array.isArray(pool)) return [];
      return pool.filter((row) => row && row.authorized === true && row.available === true).map(keyOf);
    }
    // F-74: a target survives a type switch only while the Host still keeps it
    // in the pool and still authorizes and serves it.
    function routeUsable(snap, key) {
      if (!key || !snap || !snap.management) return false;
      if (!(snap.management.pool || []).some((row) => keyOf(row) === key)) return false;
      const row = (snap.candidates || []).find((item) => keyOf(item) === key);
      return Boolean(row && row.authorized === true && row.available === true);
    }
    // F-74: an untouched auto template note never travels into a fixed
    // strategy; the user's own wording always does.
    const isTemplateText = (text) => String(text || '').trim() === TEMPLATE_TEXT;
    function strategyDraftOf(strategy, snap, prefixFor) {
      const type = strategy ? (strategy.type === 'inherit' ? 'fixed' : strategy.type) : 'fixed';
      const allModels = new Set((strategy && strategy.models || []).map(keyOf));
      // A fixed strategy whose target left the pool carries no model and no
      // route: the empty target must not become a phantom ["",""] choice.
      const storedFixed = strategy && strategy.type === 'fixed' && strategy.fixedProvider
        ? keyOf({ provider: strategy.fixedProvider, model: strategy.fixedModel })
        : '';
      const fixedRoute = storedFixed || (allModels.size ? [...allModels][0] : '');
      const models = type === 'fixed' ? new Set(fixedRoute ? [fixedRoute] : []) : allModels;
      // F-74: the fixed target the user explicitly chose. A saved fixed
      // strategy's stored target is such a choice; a new draft, an auto draft
      // and a converted legacy strategy start without one, so a type switch
      // never silently turns a candidate into a fixed target.
      const pickedFixed = storedFixed;
      // F-56: a new draft pre-fills a typed default name (固-N / 灵-N, counted
      // over the strategies of the same type, skipping taken names). Editing an
      // existing strategy never touches its name; `lastAutoName` tracks the
      // auto-filled value so a type switch follows only while the user has not
      // renamed the draft. F-73: the prefix comes from the active dictionary.
      let name = strategy && strategy.name ? strategy.name : '';
      let lastAutoName = '';
      if (!strategy && snap) {
        name = defaultStrategyName(type, snap, prefixFor);
        lastAutoName = name;
      }
      // F-54: the fallback route is optional and only lives on auto drafts.
      const routingDefault = type === 'auto' && strategy && strategy.routingDefault ? keyOf(strategy.routingDefault) : '';
      return { id: strategy && strategy.id ? strategy.id : null, name, type, models, fixedRoute, pickedFixed, routingDefault, strategyText: strategy && strategy.strategyText ? strategy.strategyText : '', dirty: false, legacy: Boolean(strategy && strategy.type === 'inherit'), converting: Boolean(strategy && strategy.type === 'inherit'), lastAutoName };
    }
    // F-56: next default name for a draft of `type` — same-type count + 1,
    // skipping names that already exist (re-deletion may leave gaps).
    function defaultStrategyName(type, snap, prefixFor) {
      const prefix = typeof prefixFor === 'function' ? prefixFor(type) : (type === 'fixed' ? '固-' : '灵-');
      const taken = new Set(snap.management.strategies.map((row) => row.name));
      let n = snap.management.strategies.filter((row) => row.type === type).length + 1;
      while (taken.has(prefix + n)) n += 1;
      return prefix + n;
    }
    function assertSnapshotShape(snap, sessionId) {
      if (!snap || typeof snap !== 'object' || snap.sessionId !== sessionId) {
        const error = new Error(snap && snap.sessionId ? 'stale-session' : 'bad-snapshot');
        error.code = snap && snap.sessionId ? 'staleResponse' : 'badResponse';
        throw error;
      }
      const whole = (value) => Number.isSafeInteger(value) && value >= 0;
      // Reasoning metadata is optional so older Host snapshots stay readable.
      const validReasoning = (value) => value === undefined || value === null || (
        typeof value === 'object' && Array.isArray(value.efforts)
        && (value.defaultEffort === undefined || typeof value.defaultEffort === 'string')
        && value.efforts.every((effort) => effort && typeof effort.id === 'string' && typeof effort.name === 'string'));
      // Newer Hosts add {provider, model, name?} issue rows and a reason string on
      // skipped rows. Both fields stay optional so older Host snapshots remain valid.
      const validIssue = (value, withReason) => Boolean(value) && typeof value === 'object' && !Array.isArray(value)
        && typeof value.provider === 'string' && value.provider.length > 0
        && typeof value.model === 'string' && value.model.length > 0
        && (value.name === undefined || value.name === null || typeof value.name === 'string')
        && (!withReason || value.reason === undefined || value.reason === null || typeof value.reason === 'string');
      const validIssues = (value, withReason) => value === undefined || value === null
        || (Array.isArray(value) && value.every((entry) => validIssue(entry, withReason)));
      if (!whole(snap.revision) || typeof snap.canEdit !== 'boolean' || typeof snap.preview !== 'string') throw new Error('bad-snapshot');
      // Package metadata is additive: older Host snapshots omit it entirely.
      if (snap.version !== undefined && typeof snap.version !== 'string') throw new Error('bad-snapshot');
      if (snap.repository !== undefined && (typeof snap.repository !== 'string' || !snap.repository.startsWith('https://'))) throw new Error('bad-snapshot');
      // F-66: the effective layer label is optional but typed when present.
      if (snap.effective !== undefined && snap.effective !== null) {
        if (typeof snap.effective !== 'object' || Array.isArray(snap.effective)
          || !['session', 'project', 'host', 'global', 'off'].includes(snap.effective.source)) {
          throw new Error('bad-snapshot');
        }
      }
      // F-76: the global strategy and its revision are additive; older Hosts
      // omit both and stay readable. A present value must be fully typed.
      if (snap.globalRevision !== undefined && !whole(snap.globalRevision)) throw new Error('bad-snapshot');
      const validGlobalRoute = (route) => Boolean(route) && typeof route === 'object' && !Array.isArray(route)
        && typeof route.provider === 'string' && typeof route.model === 'string';
      const validGlobalStrategy = (global) => Boolean(global) && typeof global === 'object' && !Array.isArray(global)
        && typeof global.id === 'string' && typeof global.name === 'string'
        && ['fixed', 'auto'].includes(global.type)
        && Array.isArray(global.models) && global.models.every(validGlobalRoute)
        && typeof global.fixedProvider === 'string' && typeof global.fixedModel === 'string'
        && typeof global.strategyText === 'string'
        && (global.routingDefault === undefined || global.routingDefault === null
          || validGlobalRoute(global.routingDefault))
        && Number.isSafeInteger(global.version) && typeof global.enabled === 'boolean';
      if (snap.globalStrategy !== undefined && snap.globalStrategy !== null
        && !validGlobalStrategy(snap.globalStrategy)) {
        throw new Error('bad-snapshot');
      }
      // F-76: the named global library and its selection travel beside the
      // selected strategy. Older Hosts omit them and stay readable.
      if (snap.globalStrategies !== undefined
        && (!Array.isArray(snap.globalStrategies) || !snap.globalStrategies.every(validGlobalStrategy))) {
        throw new Error('bad-snapshot');
      }
      if (snap.globalActiveStrategyId !== undefined && typeof snap.globalActiveStrategyId !== 'string') {
        throw new Error('bad-snapshot');
      }
      if (snap.globalEnabled !== undefined && typeof snap.globalEnabled !== 'boolean') {
        throw new Error('bad-snapshot');
      }
      // F-66: the scope view carries the switch, the two record revisions and
      // the two pointers. Every field stays optional so older Hosts remain readable.
      if (snap.scope !== undefined && snap.scope !== null) {
        if (typeof snap.scope !== 'object' || Array.isArray(snap.scope)) throw new Error('bad-snapshot');
        if (snap.scope.pluginOn !== undefined && typeof snap.scope.pluginOn !== 'boolean') throw new Error('bad-snapshot');
        if (snap.scope.libraryRevision !== undefined && !whole(snap.scope.libraryRevision)) throw new Error('bad-snapshot');
        if (snap.scope.sessionRevision !== undefined && !whole(snap.scope.sessionRevision)) throw new Error('bad-snapshot');
        if (snap.scope.sessionStrategyId !== undefined && typeof snap.scope.sessionStrategyId !== 'string') throw new Error('bad-snapshot');
        if (snap.scope.projectStrategyId !== undefined && typeof snap.scope.projectStrategyId !== 'string') throw new Error('bad-snapshot');
        if (snap.scope.global !== undefined && snap.scope.global !== null
          && (typeof snap.scope.global !== 'object' || Array.isArray(snap.scope.global))) {
          throw new Error('bad-snapshot');
        }
      }
      const policy = snap.policy;
      if (!policy || typeof policy.enabled !== 'boolean' || !['inherit', 'fixed', 'auto'].includes(policy.mode) || !Array.isArray(policy.models)) throw new Error('bad-snapshot');
      const management = snap.management;
      if (!management || typeof management !== 'object' || !Array.isArray(management.strategies) || !Array.isArray(management.pool)) throw new Error('bad-snapshot');
      if (management.initialized !== undefined && management.initialized !== null) {
        if (typeof management.initialized !== 'object' || Array.isArray(management.initialized)
          || !validIssues(management.initialized.skipped, true)) throw new Error('bad-snapshot');
      }
      for (const strategy of management.strategies) {
        if (!strategy || typeof strategy.id !== 'string' || typeof strategy.name !== 'string'
          || !['fixed', 'auto', 'inherit'].includes(strategy.type) || !Number.isSafeInteger(strategy.version)
          || !Array.isArray(strategy.models) || !strategy.models.every((route) => route && typeof route.provider === 'string' && typeof route.model === 'string')) throw new Error('bad-snapshot');
        // F-59: the Host reports a strategy that can no longer run through
        // `blocked`; the panel reads that flag and nothing else.
        // F-66: a fixed strategy with no usable model cannot run. Optional for
        // older Hosts.
        if (strategy.blocked !== undefined && typeof strategy.blocked !== 'boolean') throw new Error('bad-snapshot');
      }
      if (management.limits !== null && management.limits !== undefined) {
        if (!whole(management.limits.maxDepth) || !Number.isSafeInteger(management.limits.maxActive)) throw new Error('bad-snapshot');
      }
      if (management.active !== null && management.active !== undefined) {
        const active = management.active;
        if (!active || typeof active.strategyId !== 'string' || !active.snapshot || !Array.isArray(active.snapshot.models)) throw new Error('bad-snapshot');
      }
      const fallback = snap.defaultSetting;
      if (!fallback || !whole(fallback.revision) || !(fallback.snapshot === null || typeof fallback.snapshot === 'object')) throw new Error('bad-snapshot');
      if (fallback.modelConflict !== undefined && fallback.modelConflict !== null) {
        const modelConflict = fallback.modelConflict;
        if (typeof modelConflict !== 'object' || Array.isArray(modelConflict)
          || !validIssues(modelConflict.unauthorized, false) || !validIssues(modelConflict.unavailable, false)) throw new Error('bad-snapshot');
      }
      if (fallback.snapshot) {
        if (typeof fallback.snapshot.name !== 'string' || !['fixed', 'auto'].includes(fallback.snapshot.type) || !Array.isArray(fallback.snapshot.models)) throw new Error('bad-snapshot');
      }
      if (!snap.host || !whole(snap.host.maxDepth) || !(snap.host.maxActive === null || Number.isSafeInteger(snap.host.maxActive)) || typeof snap.host.maxActiveKnown !== 'boolean') throw new Error('bad-snapshot');
      if (snap.host.maxActiveKnown ? !Number.isSafeInteger(snap.host.maxActive) : snap.host.maxActive !== null) throw new Error('bad-snapshot');
      if (snap.host.maxActiveReason !== undefined && snap.host.maxActiveReason !== null && typeof snap.host.maxActiveReason !== 'string') throw new Error('bad-snapshot');
      if (!Array.isArray(snap.candidates) || !Array.isArray(snap.runs) || !Array.isArray(snap.diagnostics) || !Array.isArray(snap.coverage)) throw new Error('bad-snapshot');
      for (const item of snap.candidates) {
        if (!item || typeof item.provider !== 'string' || typeof item.model !== 'string' || typeof item.authorized !== 'boolean' || typeof item.available !== 'boolean' || !validReasoning(item.reasoning)) throw new Error('bad-snapshot');
      }
      return snap;
    }
    // @lez-pure-end

    function PolicyIcon({ size = 20 } = {}) {
      return h('svg', { width: size, height: size, viewBox: '0 0 24 24', fill: 'none', stroke: 'currentColor', strokeWidth: 1.6, strokeLinecap: 'round', strokeLinejoin: 'round', 'aria-hidden': true },
        h('rect', { x: 8.3, y: 2, width: 7.4, height: 6.5, rx: 1.3 }),
        h('path', { d: 'M9.8 1v1m4.4-1v1M9.8 8.5v1m4.4-1v1M12 9.5v1.2' }),
        h('rect', { x: 5.4, y: 11.5, width: 13.2, height: 9.3, rx: 2.6 }),
        h('path', { d: 'M9.5 15.7v.4m5-.4v.4' }));
    }
    // F-76: the global panel icon. It receives {size, active} from the
    // sidebar's panel list and draws a simple globe for the cross-workspace layer.
    function GlobalPolicyIcon({ size = 20, active = false } = {}) {
      return h('svg', {
        width: size, height: size, viewBox: '0 0 24 24', fill: 'none', stroke: 'currentColor',
        strokeWidth: active ? 1.9 : 1.6, strokeLinecap: 'round', strokeLinejoin: 'round', 'aria-hidden': true,
      },
        h('circle', { cx: 12, cy: 12, r: 8.6 }),
        h('path', {
          d: 'M3.4 12h17.2M12 3.4c2.6 2.4 4 5.3 4 8.6s-1.4 6.2-4 8.6M12 3.4C9.4 5.8 8 8.7 8 12s1.4 6.2 4 8.6',
        }));
    }

    return {
      inject: ['slots', 'locale', 'remote', 'remote.commands', 'sidebarRight', 'sidebarRightTabs'],
      apply(ctx) {
        const translate = ctx.locale.bind(NS);
        ctx.effect(() => ctx.locale.register(NS, { zh, en }), `${ID}: dictionaries`);
        const fmt = (text, values = {}) => String(text).replace(/\{(\w+)\}/g, (match, key) => values[key] === undefined ? match : String(values[key]));

        function PolicySession({ sessionId, t, visible, tabSignal }) {
          const prefix = useId();
          const [ui, setUi] = useState({ snap: null, page: 'policy', view: null, viewStack: [], poolDraft: null, poolPreview: null, strategyDraft: null, modelDraft: null, busy: null, error: null, notice: null, noticeKind: '', conflict: false, mustRefresh: false });
          const uiRef = useRef(ui);
          const operation = useRef(null);
          const serial = useRef(0);
          const alive = useRef(false);
          // F-73: the cancel message built inside the mount effect must follow
          // the active dictionary, not the one captured at mount.
          const tRef = useRef(t);
          tRef.current = t;
          const attempted = useRef(false);
          const wasVisible = useRef(visible);
          const previewSerial = useRef(0);
          const previewAbort = useRef(null);
          const invalidatePreview = () => { previewSerial.current += 1; previewAbort.current?.abort(); previewAbort.current = null; };
          const commit = useCallback((update) => {
            const next = typeof update === 'function' ? update(uiRef.current) : update;
            uiRef.current = next;
            setUi(next);
          }, []);
          const focusEl = (element) => { if (element && typeof element.focus === 'function') { try { element.focus({ preventScroll: true }); } catch { element.focus(); } } };
          const idFor = (name) => `${prefix}-${name}`;
          // F-73: the default name of a new strategy follows the active
          // dictionary instead of a hardcoded Chinese prefix.
          const namePrefix = useCallback((type) => t(type === 'fixed' ? 'namePrefixFixed' : 'namePrefixAuto'), [t]);

          useEffect(() => {
            alive.current = true;
            const stop = () => {
              invalidatePreview();
              const active = operation.current;
              serial.current += 1;
              active?.controller.abort();
              operation.current = null;
              if (!uiRef.current.snap) attempted.current = false;
              // An abort rejects the pending request, so its catch returns without
              // clearing busy: release the gate here or the panel stays disabled.
              if (active && alive.current) {
                commit((state) => ({
                  ...state,
                  busy: null,
                  mustRefresh: state.mustRefresh || active.kind !== 'read',
                  notice: tRef.current(active.kind === 'read' ? 'readCancelled' : 'writeCancelled'),
                  noticeKind: '',
                }));
              }
            };
            tabSignal?.addEventListener('abort', stop, { once: true });
            return () => {
              alive.current = false;
              stop();
              tabSignal?.removeEventListener('abort', stop);
            };
          }, [tabSignal]);

          const draftsFrom = useCallback((snap) => {
            if (!snap) return { poolDraft: null, strategyDraft: null, modelDraft: null };
            const entries = new Map(snap.management.pool.map((entry) => [keyOf(entry), entryOf(entry, entry)]));
            return {
              poolDraft: { keys: new Set(entries.keys()), entries },
              strategyDraft: null, modelDraft: null,
            };
          }, []);
          const dirtyOf = (state) => {
            const snap = state.snap;
            if (!snap) return false;
            if (state.poolDraft && !sameRouteSet(state.poolDraft.keys, new Set(snap.management.pool.map(keyOf)))) return true;
            if (state.strategyDraft?.dirty) return true;
            if (state.modelDraft?.dirty) return true;
            return false;
          };

          function noticeFor(key, reset) {
            return fmt(t(key), { name: reset.name || '' });
          }

          const request = useCallback(async (body, signal) => {
            const reply = await ctx.remote.commands.execute(sessionId, '/subagent-policy ' + JSON.stringify(body), [], signal);
            if (!reply?.ok) { const error = reply?.error || new Error(t('serverError')); error.transport = true; throw error; }
            const outcome = reply.value?.result;
            if (!outcome) throw new Error(t('missingCommand'));
            if (outcome.kind !== 'success') {
              let payload;
              try { payload = JSON.parse(outcome.text); } catch { /* plain text */ }
              const error = new Error(payload?.message || payload?.error?.message || outcome.text || t('error'));
              error.code = payload?.code || '';
              error.definite = true;
              throw error;
            }
            let snap;
            try { snap = JSON.parse(outcome.text); } catch { throw new Error(t('badResponse')); }
            try { return assertSnapshotShape(snap, sessionId); } catch (error) { throw new Error(t(error.code === 'staleResponse' ? 'staleResponse' : 'badResponse')); }
          }, [sessionId, t]);

          const perform = useCallback(async (kind, body, reset = {}) => {
            if (!sessionId || operation.current || tabSignal?.aborted) return;
            invalidatePreview();
            const generation = ++serial.current;
            const controller = new AbortController();
            operation.current = { controller, generation, kind };
            const isCurrent = () => !isStale(generation, serial.current, alive.current) && !controller.signal.aborted && !tabSignal?.aborted;
            commit((state) => ({ ...state, busy: kind, poolPreview: null, error: null, notice: null, noticeKind: '' }));
            try {
              const payload = body || { action: 'read' };
              const prev = uiRef.current.snap;
              // F-76: an effective global layer is read-only on this page; it
              // never turns the session/project target into a third kind.
              const editTarget = prev?.management.editTarget === 'project' ? 'project' : 'session';
              const scoped = !prev || prev.effective ? { editTarget, ...payload } : payload;
              const snap = await request(scoped, controller.signal);
              if (!isCurrent()) return;
              commit((state) => {
                const kept = dirtyOf(state);
                const patch = {
                  snap, busy: null, conflict: false, mustRefresh: false, error: null, noticeKind: '',
                };
                if (kind === 'read') {
                  patch.notice = kept ? t('draftPreserved') : null;
                  // F-73: a fresh snapshot invalidates the advisory pool
                  // preview, so the next edit asks again instead of showing a
                  // result computed against the previous library.
                  return kept ? { ...state, ...patch, poolPreview: null } : { ...state, ...patch, poolPreview: null, ...draftsFrom(snap) };
                }
                let notice = '';
                let noticeKind = '';
                if (reset.notice === null) notice = null;
                else {
                  const key = reset.notice || 'refreshed';
                  if (key === 'poolSaved') {
                    // F-59: a pool save is never blocked by strategy references.
                    // The Host prunes the strategies and recomputes the
                    // effective content in the same write; the panel reports
                    // the affected strategies by name from the two snapshots.
                    const impacts = poolRemovalImpacts(state.snap, snap);
                    notice = impacts.total
                      ? fmt(t('poolSavedAffected'), {
                        list: impacts.affected.map((row) => fmt(row.blocked ? t('poolImpactBlockedName') : t('poolImpactNarrowedName'), { name: row.name })).join(t('listSeparator')),
                      })
                      : t('poolSaved');
                    if (impacts.total) noticeKind = 'warn';
                  } else notice = noticeFor(key, reset);
                }
                patch.notice = notice;
                patch.noticeKind = noticeKind;
                if (reset.closeView) {
                  // F-66: a completed pick or save returns to the list it came
                  // from; the draft is dropped with the view.
                  patch.view = state.viewStack[state.viewStack.length - 1] || null;
                  patch.viewStack = state.viewStack.slice(0, -1);
                }
                // F-73: any write invalidates the advisory preview; the next
                // pool edit asks the Host again.
                patch.poolPreview = null;
                if (!kept) return { ...state, ...patch, ...draftsFrom(snap) };
                if (reset.pool) patch.poolDraft = draftsFrom(snap).poolDraft;
                if (reset.model) {
                  const currentModel = state.modelDraft;
                  const entry = currentModel ? snap.management.pool.find((row) => sameRoute(row, currentModel)) : null;
                  // F-73: a card may outlive pool membership (F-63). Without the
                  // saved card as a fallback, saving such a card closed the
                  // editor silently.
                  const card = currentModel ? (snap.candidates.find((row) => sameRoute(row, currentModel))?.savedCard || null) : null;
                  const shown = entry || (card ? { ...card, name: card.name || card.model } : null);
                  patch.modelDraft = shown ? { ...shown, name: shown.name || shown.model, purpose: shown.purpose || '', note: shown.note || '', dirty: false } : null;
                  if (entry && state.poolDraft) {
                    const entries = new Map(state.poolDraft.entries);
                    entries.set(keyOf(entry), entryOf(entry, entry));
                    patch.poolDraft = { keys: new Set(state.poolDraft.keys), entries };
                  }
                }
                if (reset.closeView) {
                  patch.strategyDraft = null;
                  patch.modelDraft = null;
                }
                return { ...state, ...patch };
              });
            } catch (error) {
              if (!isCurrent()) return;
              // F-72: the Host sends a stable `conflict` code; the message
              // match stays as a fallback for an older Host.
              const conflict = error?.code === 'conflict' || (error?.code === '' && /conflict|revision|版本|冲突|其他位置更新/i.test(`${error?.code || ''} ${error?.message || ''}`));
              commit((state) => ({
                ...state, busy: null,
                error: { message: error?.message || String(error) },
                conflict: state.conflict || conflict,
                mustRefresh: !error?.definite && kind !== 'read' ? true : state.mustRefresh,
                notice: error?.definite ? null : t(kind === 'read' ? 'readCancelled' : 'writeCancelled'),
                noticeKind: '',
              }));
            } finally {
              // Both the success and the failure path already cleared `busy`;
              // the gate only has to be released, and only when it still belongs
              // to this request.
              if (operation.current?.controller === controller) operation.current = null;
            }
          }, [sessionId, tabSignal, t, commit, request, draftsFrom]);

          useEffect(() => {
            const becameVisible = visible && !wasVisible.current;
            wasVisible.current = visible;
            if (!visible || operation.current) return;
            if (uiRef.current.conflict || uiRef.current.mustRefresh) return;
            if (!uiRef.current.snap) {
              if (attempted.current) return;
              attempted.current = true;
              void perform('read');
              return;
            }
            if (becameVisible) void perform('read');
          }, [visible, perform]);

          const read = () => void perform('read');
          function capacityBlockMessage(action) {
            const current = uiRef.current.snap;
            if (!current) return '';
            if (action !== 'strategy.enable') return '';
            const cap = hostCapacity(current.host);
            // F-66 (0.5.0): limits follow the Host — a saved limit above the
            // Host ceiling clamps at admission and no longer blocks the choice.
            if (!cap.known) return t('hostCapacityUnknownBlocked');
            return '';
          }
          const mutation = (action, extra = {}, reset = {}) => {
            const current = uiRef.current;
            const snap = current.snap;
            // One write at a time: a second click while a write is in flight
            // is dropped instead of queued, so a double click sends one write.
            if (!snap || !snap.canEdit || current.busy || current.conflict || current.mustRefresh) return;
            const blocked = capacityBlockMessage(action);
            if (blocked) {
              commit((state) => ({ ...state, error: { message: blocked }, notice: null }));
              return;
            }
            // F-66: the record a write lands in decides its version. Session
            // writes (the switch, a selection) carry the session record's own
            // version; content writes (strategies, pool, cards, the project
            // pointer) carry the shared library's version. A pick names the
            // record it writes itself, so it carries that version.
            const scopeView = snap.scope || {};
            const libraryRevision = Number.isSafeInteger(scopeView.libraryRevision) ? scopeView.libraryRevision : snap.revision;
            const sessionRevision = Number.isSafeInteger(scopeView.sessionRevision) ? scopeView.sessionRevision : snap.revision;
            const sessionAction = action === 'plugin.toggle' || action === 'strategy.enable' || action === 'strategy.close' || action === 'scope.effective';
            const revision = sessionAction ? sessionRevision : libraryRevision;
            void perform(action, {
              action,
              expectedRevision: revision,
              ...(action === 'pool.save' ? { expectedPoolRevision: libraryRevision } : {}),
              ...extra,
            }, reset);
          };

          const cancel = () => {
            const active = operation.current;
            if (!active) return;
            serial.current += 1;
            active.controller.abort();
            operation.current = null;
            commit((state) => ({ ...state, busy: null, mustRefresh: state.mustRefresh || active.kind !== 'read', notice: t(active.kind === 'read' ? 'readCancelled' : 'writeCancelled'), noticeKind: '' }));
          };

          // F-66: page and view navigation. `view` is the open sub-page (pick,
          // edit or card); `viewStack` remembers the list each view came from so
          // an editor returns to the list it was opened from.
          function openPick(scope) {
            commit((state) => ({ ...state, viewStack: [...state.viewStack, state.view], view: { kind: 'pick', scope }, error: null, notice: null, noticeKind: '' }));
          }
          function effectiveScope() {
            const source = uiRef.current.snap?.effective?.source;
            return source === 'project' ? 'project' : source === 'session' ? 'session' : null;
          }
          function openEdit(id, pickScope) {
            const snap = uiRef.current.snap;
            if (!snap) return;
            const strategy = id ? snap.management.strategies.find((row) => row.id === id) : null;
            if (id && !strategy) return;
            const source = { kind: 'pick', scope: pickScope || effectiveScope() };
            commit((state) => ({ ...state, viewStack: [...state.viewStack, source], view: { kind: 'edit' }, strategyDraft: strategyDraftOf(strategy, snap, namePrefix), modelDraft: null, error: null, notice: null, noticeKind: '' }));
          }
          function back() {
            if (!discardIfDirty()) return;
            commit((state) => ({ ...state, view: state.viewStack[state.viewStack.length - 1] || null, viewStack: state.viewStack.slice(0, -1), strategyDraft: null, modelDraft: null, error: null, notice: null, noticeKind: '' }));
          }
          function discardIfDirty() {
            if (uiRef.current.strategyDraft?.dirty || uiRef.current.modelDraft?.dirty) return window.confirm(t('discard'));
            return true;
          }
          function goPage(page) {
            if (page === uiRef.current.page && !uiRef.current.view) return;
            if (!discardIfDirty()) return;
            commit((state) => ({ ...state, page, view: null, viewStack: [], strategyDraft: null, modelDraft: null, error: null, notice: null, noticeKind: '' }));
          }

          function editStrategyField(field, value) {
            // F-73: editing a field drops the previous validation result, so a
            // corrected field no longer keeps its red text.
            commit((state) => state.strategyDraft ? { ...state, strategyDraft: { ...state.strategyDraft, [field]: value, dirty: true }, ...(state.error?.fields ? { error: null } : {}) } : state);
          }
          function switchType(type) {
            commit((state) => {
              const draft = state.strategyDraft;
              if (!draft || draft.type === type) return state;
              // F-74: only a new draft follows the built-in templates; editing a
              // saved strategy or converting a legacy one keeps its own fields.
              const templated = !draft.id;
              const template = templateOf(type);
              let models = new Set(draft.models);
              let fixedRoute = draft.fixedRoute;
              let routingDefault = draft.routingDefault || '';
              let strategyText = draft.strategyText;
              if (type === 'fixed') {
                // F-74: the panel never picks a model for the user. Only the
                // target the user picked survives the switch, and only while
                // the Host still lists, authorizes and serves it; otherwise the
                // target stays empty and the user chooses again.
                const picked = draft.pickedFixed || '';
                fixedRoute = picked && routeUsable(state.snap, picked) ? picked : '';
                models = new Set(fixedRoute ? [fixedRoute] : []);
                // F-54: the fallback route belongs to auto drafts only.
                routingDefault = '';
                // F-74: the auto template note must not end up on a fixed
                // strategy; the user's own wording is kept.
                if (isTemplateText(strategyText)) strategyText = template.text;
              } else {
                fixedRoute = '';
                routingDefault = templated ? '' : routingDefault;
                if (templated) {
                  // `prefill: 'pool'` is the only pool-sourced prefill; the
                  // fixed template fills nothing at all.
                  const fromPool = template.prefill === 'pool';
                  const filled = fromPool ? templateCandidates(state.snap && state.snap.management.pool) : [];
                  models = new Set(filled);
                  if (!strategyText.trim()) strategyText = template.text;
                }
              }
              // F-56: on a new draft the name follows the type switch only while
              // it still equals the last auto-filled default (user has not
              // renamed); an edited or existing strategy keeps its name.
              let { name } = draft;
              let lastAutoName = draft.lastAutoName || '';
              if (!draft.id && lastAutoName && draft.name.trim() === lastAutoName) {
                name = defaultStrategyName(type, state.snap, namePrefix);
                lastAutoName = name;
              }
              return { ...state, strategyDraft: { ...draft, type, models, fixedRoute, routingDefault, strategyText, name, lastAutoName, dirty: true, converting: false }, ...(state.error?.fields ? { error: null } : {}) };
            });
          }
          function validateStrategyDraft() {
            const snap = uiRef.current.snap;
            const draft = uiRef.current.strategyDraft;
            if (!snap || !draft) return {};
            const errors = {};
            const name = draft.name.trim();
            if (!name) errors.name = t('errNameEmpty');
            else if (name.length > 60) errors.name = t('errNameLong');
            else if (snap.management.strategies.some((row) => row.id !== draft.id && row.name === name)) errors.name = t('errNameDup');
            if (draft.type === 'fixed') { if (!draft.fixedRoute || draft.models.size !== 1 || !draft.models.has(draft.fixedRoute)) errors.fixed = t('errFixed'); }
            else if (!draft.models.size) errors.models = t('errModels');
            if (draft.type === 'auto' && draft.routingDefault && !draft.models.has(draft.routingDefault)) errors.routing = t('errRouting');
            if (draft.strategyText.length > MAX_TEXT) errors.text = t('errText');
            return errors;
          }
          function strategyBody() {
            const draft = uiRef.current.strategyDraft;
            const fixed = draft.type === 'fixed' ? JSON.parse(draft.fixedRoute || '["",""]') : ['', ''];
            const models = draft.type === 'fixed'
              ? (draft.fixedRoute ? [{ provider: fixed[0], model: fixed[1] }] : [])
              : [...draft.models].map((key) => JSON.parse(key)).map(([provider, model]) => ({ provider, model }));
            // F-54: the fallback route travels only when it is still a candidate.
            const fallback = draft.type === 'auto' && draft.routingDefault && draft.models.has(draft.routingDefault)
              ? (([provider, model]) => ({ provider, model }))(JSON.parse(draft.routingDefault))
              : null;
            return { id: draft.id || undefined, name: draft.name.trim(), type: draft.type, models, fixedProvider: fixed[0], fixedModel: fixed[1], strategyText: draft.strategyText, ...(fallback ? { routingDefault: fallback } : {}) };
          }
          function saveStrategy() {
            const errors = validateStrategyDraft();
            if (Object.keys(errors).length) {
              commit((state) => ({ ...state, error: { message: t('formError'), fields: errors } }));
              // F-73: the routing error belongs to the fallback select, not to
              // the routing-rules textarea.
              const first = errors.name ? idFor('sName') : (errors.fixed || errors.models) ? idFor('sChoice') : errors.routing ? idFor('sRoutingDefault') : idFor('sText');
              focusEl(document.getElementById(first));
              return;
            }
            const current = uiRef.current;
            const saved = current.strategyDraft?.id ? current.snap.management.strategies.find((row) => row.id === current.strategyDraft.id) : null;
            const activeSnapshot = current.snap.management.active?.snapshot || null;
            const isActive = Boolean(saved && current.snap.management.active?.strategyId === saved.id);
            // A lagging legacy snapshot is aligned by the Host on a save even
            // without field edits, so that case must still reach the Host.
            const needsAlignment = Boolean(isActive && activeSnapshot && (activeSnapshot.version || 0) < (saved.version || 0));
            if (!current.strategyDraft?.dirty && !needsAlignment) {
              commit((state) => ({ ...state, error: null, notice: t('noChanges'), noticeKind: '' }));
              return;
            }
            if (isActive) {
              const blocked = capacityBlockMessage('strategy.enable');
              if (blocked) { commit((state) => ({ ...state, error: { message: blocked }, notice: null })); return; }
            }
            mutation('strategy.save', { strategy: strategyBody() }, { closeView: true, notice: 'saveDone' });
          }
          function deleteStrategyDraft() {
            const draft = uiRef.current.strategyDraft;
            if (!draft?.id) return;
            if (!window.confirm(fmt(t('deleteConfirm'), { name: draft.name }))) return;
            mutation('strategy.delete', { id: draft.id }, { closeView: true, notice: 'deletedNotice', name: draft.name });
          }
          function loadServer() {
            operation.current?.controller.abort();
            operation.current = null;
            serial.current += 1;
            commit((state) => ({ ...state, conflict: false, error: null, mustRefresh: false, strategyDraft: null, modelDraft: null, view: null, viewStack: [] }));
            void perform('read');
          }
          function openModel(key) {
            const snap = uiRef.current.snap;
            // F-63: a candidate that is not in the pool can still carry a card.
            const entry = snap.management.pool.find((row) => keyOf(row) === key);
            const candidate = snap.candidates.find((row) => keyOf(row) === key);
            if (!entry && !candidate) return;
            const name = entry?.name || candidate?.name || candidate?.model;
            commit((state) => ({ ...state, viewStack: [...state.viewStack, state.view], view: { kind: 'card', key }, modelDraft: { provider: candidate?.provider ?? entry?.provider, model: candidate?.model ?? entry?.model, name, purpose: (candidate?.savedCard ?? entry)?.purpose || '', note: (candidate?.savedCard ?? entry)?.note || '', source: (candidate?.savedCard ?? entry)?.source || '', dirty: false }, error: null, notice: null, noticeKind: '' }));
          }
          function saveModelNote() {
            const draft = uiRef.current.modelDraft;
            if (!draft) return;
            if (!draft.dirty) { commit((state) => ({ ...state, notice: t('noChanges') })); return; }
            mutation('pool.note', entryOf(draft, draft), { model: true, notice: 'noteSaved' });
          }
          // F-62: restore the capability card from the preset the Host matched.
          function restoreModelPreset() {
            const draft = uiRef.current.modelDraft;
            if (!draft) return;
            mutation('pool.preset', { provider: draft.provider, model: draft.model }, { model: true, notice: 'presetRestored' });
          }
          function togglePool(route) {
            commit((state) => {
              const pool = state.poolDraft;
              if (!pool) return state;
              const keys = new Set(pool.keys); const entries = new Map(pool.entries);
              const key = keyOf(route); const candidate = state.snap.candidates.find((row) => keyOf(row) === key);
              if (keys.has(key)) keys.delete(key);
              else {
                if (!candidate?.authorized || !candidate?.available) return state;
                // F-73: the cap is reported instead of silently ignoring the click.
                if (keys.size >= MAX_MODELS) return { ...state, notice: fmt(t('poolFull'), { max: MAX_MODELS }), noticeKind: 'warn' };
                keys.add(key);
                // F-73: a new pool entry starts empty. Copying the Host's model
                // description into `purpose` marked the entry as user-written, so
                // the preset capability card could never fill it (F-52).
                if (!entries.has(key)) entries.set(key, entryOf(route));
              }
              return { ...state, poolDraft: { keys, entries } };
            });
          }
          function savePool() {
            const snap = uiRef.current.snap; const pool = uiRef.current.poolDraft;
            if (!snap || !pool) return;
            const savedKeys = new Set(snap.management.pool.map(keyOf));
            const removals = [...savedKeys].filter((key) => !pool.keys.has(key));
            const additions = [...pool.keys].filter((key) => !savedKeys.has(key));
            if (!removals.length && !additions.length) {
              commit((state) => ({ ...state, error: null, notice: t('poolNoChanges'), noticeKind: '' }));
              return;
            }
            // F-59: a pool save is never blocked because an enabled strategy
            // references a removed entry. The Host recomputes the effective
            // content in the same write (narrowed to the remaining references,
            // or disabled when the last reference / fixed target is gone); the
            // panel reports the outcome in the save notice and the pre-save
            // preview.
            const order = [...snap.candidates.map(keyOf), ...[...pool.keys].filter((key) => !snap.candidates.some((row) => keyOf(row) === key))];
            const entries = order.filter((key) => pool.keys.has(key)).map((key) => pool.entries.get(key) || (() => { const [provider, model] = JSON.parse(key); return { provider, model, purpose: '', note: '' }; })());
            mutation('pool.save', { pool: entries }, { pool: true, notice: 'poolSaved' });
          }
          // F-66: the pre-save impact preview. The Host computes it (read-only);
          // the panel never recomputes the impact itself.
          const refreshPreview = useCallback(async (keys) => {
            const current = uiRef.current.snap;
            if (!current) return;
            const generation = ++previewSerial.current;
            // F-73: the previous preview request is cancelled, so a stale or
            // abandoned ask cannot land after the page changed.
            previewAbort.current?.abort();
            const controller = new AbortController();
            previewAbort.current = controller;
            const pool = [...keys].map((key) => { const [provider, model] = JSON.parse(key); return { provider, model }; });
            try {
              const reply = await ctx.remote.commands.execute(sessionId, '/subagent-policy ' + JSON.stringify({ action: 'pool.preview', pool }), [], controller.signal);
              if (generation !== previewSerial.current || !alive.current || controller.signal.aborted) return;
              const value = reply?.value?.result;
              if (!value || value.kind !== 'success') return;
              let parsed = {};
              try { parsed = JSON.parse(value.text) || {}; } catch { parsed = {}; }
              const narrowed = Array.isArray(parsed.narrowed) ? parsed.narrowed.filter((name) => typeof name === 'string') : [];
              const blocked = Array.isArray(parsed.blocked) ? parsed.blocked.filter((name) => typeof name === 'string') : [];
              commit((state) => ({ ...state, poolPreview: { narrowed, blocked } }));
            } catch {
              // The preview is advisory: a failed ask clears the stale result
              // instead of showing an answer computed against another library.
              if (!controller.signal.aborted && generation === previewSerial.current && alive.current) {
                commit((state) => ({ ...state, poolPreview: null }));
              }
            }
          }, [sessionId]);

          // F-66: the plugin's own switch. Off means the Host decides; the
          // backend clears the session pointer in the same write, so turning it
          // on again follows the project.
          function togglePlugin(on) {
            const snap = uiRef.current.snap;
            if (!snap) return;
            mutation('plugin.toggle', { pluginOn: on }, { notice: on ? 'pluginOnNotice' : 'pluginOffNotice' });
          }
          // F-69: release the choice of one layer. Inside a workspace the
          // pointer of that layer is cleared (the other layer is never touched);
          // outside one the session's own enabled strategy is closed. Without
          // this, a strategy that is in use could never be deleted.
          function stopUsing(scope) {
            const current = uiRef.current.snap;
            if (!current) return;
            const view = current.scope || {};
            if (scope === 'session' && !view.project) {
              mutation('strategy.close', {}, { notice: 'stopUseDone' });
              return;
            }
            const revision = scope === 'project'
              ? (Number.isSafeInteger(view.libraryRevision) ? view.libraryRevision : current.revision)
              : (Number.isSafeInteger(view.sessionRevision) ? view.sessionRevision : current.revision);
            mutation('scope.save', { scope, expectedRevision: revision }, { notice: 'stopUseDone' });
          }

          // F-66: the pick action of the list. Inside a workspace the pick
          // writes the pointer of that layer AND hands the decision of this
          // session to it, so the click takes effect at once; the other layer
          // is never written. The version travels with the record the picked
          // layer writes: the session record for the session, the shared
          // library for the project. Outside a workspace the session's own
          // library is the activity library, so the pick enables the strategy
          // there.
          // F-67: a pick shows no notice — the home page it returns to already
          // marks the layer that now decides.
          function useStrategy(scope, id) {
            const snap = uiRef.current.snap;
            if (!snap) return;
            const scopeView = snap.scope || {};
            // The plugin switch decides whether a pick can take effect at all;
            // with it off the Host decides, so the panel sends no pick.
            if (scopeView.pluginOn === false) return;
            if (scope === 'project') {
              mutation('scope.pick', { scope: 'project', id, expectedRevision: Number.isSafeInteger(scopeView.libraryRevision) ? scopeView.libraryRevision : snap.revision }, { closeView: true, notice: null });
            } else if (scopeView.project) {
              mutation('scope.pick', { scope: 'session', id, expectedRevision: Number.isSafeInteger(scopeView.sessionRevision) ? scopeView.sessionRevision : snap.revision }, { closeView: true, notice: null });
            } else {
              mutation('strategy.enable', { id }, { closeView: true, notice: null });
            }
          }

          const snap = ui.snap;
          const page = ui.page;
          const draft = ui.strategyDraft;
          const busy = Boolean(ui.busy);
          const editable = Boolean(snap?.canEdit) && !busy && !ui.conflict && !ui.mustRefresh;
          const scopeView = (snap && snap.scope) || {};
          const pluginOn = scopeView.pluginOn !== false;
          const libraryRevision = Number.isSafeInteger(scopeView.libraryRevision) ? scopeView.libraryRevision : (snap?.revision ?? 0);
          const strategyById = (id) => snap?.management.strategies.find((row) => row.id === id) || null;
          const active = snap?.management.active || null;
          const effectiveSource = snap && snap.effective && typeof snap.effective.source === 'string' ? snap.effective.source : (pluginOn ? 'host' : 'off');
          const inWorkspace = Boolean(scopeView.project);
          // The preview follows the draft: every membership change asks the
          // Host what saving would do, and only the latest answer is kept.
          const poolKeySig = ui.poolDraft ? [...ui.poolDraft.keys].sort().join('|') : '';
          useEffect(() => {
            if (page === 'pool' && ui.poolDraft) void refreshPreview(ui.poolDraft.keys);
          }, [poolKeySig, page, refreshPreview]);
          const titleRefs = useRef({});
          const titleRef = (name) => (element) => { if (element) titleRefs.current[name] = element; else delete titleRefs.current[name]; };
          useEffect(() => {
            if (!snap) return;
            if (ui.view?.kind === 'edit') focusEl(titleRefs.current.edit);
            else if (ui.view?.kind === 'card') focusEl(titleRefs.current.card);
            else if (ui.view?.kind === 'pick') focusEl(titleRefs.current.pick);
            else focusEl(titleRefs.current[ui.page]);
          }, [ui.page, ui.view, snap?.revision]);
          // F-67: a status notice only confirms what the panel already shows,
          // so it clears itself after a moment; a warning stays until the next
          // action, and an error is not a notice at all.
          useEffect(() => {
            if (!ui.notice || ui.noticeKind) return undefined;
            const timer = setTimeout(() => {
              if (!alive.current) return;
              commit((state) => (state.notice && !state.noticeKind ? { ...state, notice: null, noticeKind: '' } : state));
            }, 2500);
            // A pending timer must not keep a Node test process alive.
            if (timer && typeof timer === 'object' && typeof timer.unref === 'function') timer.unref();
            return () => clearTimeout(timer);
          }, [ui.notice, ui.noticeKind]);

          const button = (label, handler, options = {}) => h('button', { type: 'button', onClick: handler, disabled: options.disabled, className: options.className, title: options.title, 'aria-label': options.aria || label }, label);
          const banner = (content, kind = '') => h('div', { className: `lezsp-banner ${kind}`.trim(), role: kind === 'err' ? 'alert' : 'status' }, content);
          const formatTime = (value) => {
            if (!value) return '—';
            const date = new Date(value);
            if (Number.isNaN(date.getTime())) return String(value);
            const pad = (number) => String(number).padStart(2, '0');
            return `${date.getFullYear()}-${pad(date.getMonth() + 1)}-${pad(date.getDate())} ${pad(date.getHours())}:${pad(date.getMinutes())}`;
          };
          const typeLabel = (type) => type === 'fixed' ? t('typeFixed') : type === 'auto' ? t('typeAuto') : t('legacyBadge');
          function modelName(route) {
            const found = snap?.management.pool.find((row) => sameRoute(row, route)) || snap?.candidates.find((row) => sameRoute(row, route));
            return found?.name || route?.model || '';
          }
          function pendingNames(strategy) {
            if (!snap) return [];
            const poolKeys = new Set(snap.management.pool.map(keyOf));
            return [...new Set((strategy.models || []).filter((route) => {
              if (!poolKeys.has(keyOf(route))) return false;
              const row = snap.candidates.find((item) => keyOf(item) === keyOf(route));
              return !row?.authorized || !row?.available;
            }).map((route) => modelName(route)))].filter(Boolean);
          }

          const switchControl = (suffix, checked, disabled, aria, onChange) => h('label', { className: 'lezsp-switch' },
            h('input', { id: idFor(suffix), type: 'checkbox', role: 'switch', className: 'lezsp-switch-input', checked, disabled, 'aria-label': aria, onChange: (event) => onChange(event.target.checked) }),
            h('span', { className: 'lezsp-switch-track', 'aria-hidden': true }));

          const reasoningText = (candidate, entry) => {
            const reasoning = candidate?.reasoning || entry?.reasoning || null;
            const efforts = Array.isArray(reasoning?.efforts) ? reasoning.efforts : [];
            if (!efforts.length) return t('reasoningNone');
            const names = efforts.map((effort) => effort.name || effort.id).join(' · ');
            const current = reasoning.defaultEffort ? efforts.find((effort) => effort.id === reasoning.defaultEffort) : null;
            return fmt(t('reasoningLine'), { names }) + (current ? fmt(t('reasoningDefault'), { name: current.name || current.id }) : '');
          };

          // F-66: the home page. The effective strategy is a link into its
          // editor; the two scope rows carry the pointers; the plugin switch is
          // the only master control.
          // F-67: the header is only that quick link (no card, no layer tag);
          // the row of the deciding layer is the one that is marked, and each
          // row names the models its strategy would use.
          function policyPage() {
            const sessionStrategy = strategyById(scopeView.sessionStrategyId);
            const projectStrategy = strategyById(scopeView.projectStrategyId);
            const activeLayer = effectiveSource === 'session' ? 'session' : effectiveSource === 'project' ? 'project' : null;
            const effectiveName = snap.effective?.strategyName || active?.snapshot?.name || '';
            const effectiveId = snap.effective?.strategyId || active?.strategyId || '';
            // F-73: a source whose entry is no longer in the library renders as
            // plain text; the old button looked clickable and did nothing.
            const effectiveOpenable = Boolean(effectiveId && strategyById(effectiveId));
            const editLabel = fmt(t('editLabel'), { name: effectiveName });
            const effectiveText = effectiveSource === 'global'
              ? (effectiveName || t('resultGlobal'))
              : effectiveSource === 'off' ? t('resultOff')
                : effectiveSource === 'host' ? t('resultHost') : effectiveName;
            const result = h('header', { className: `lezsp-result${pluginOn ? '' : ' lezsp-off'}` },
              h('h2', { tabIndex: -1, ref: titleRef('policy') },
                h('span', { className: 'lezsp-result-cap' }, t('resultCap')),
                (effectiveSource === 'session' || effectiveSource === 'project') && effectiveOpenable
                  ? h('button', { type: 'button', className: 'lezsp-linkish', onClick: () => openEdit(effectiveId, effectiveSource), 'aria-label': editLabel, title: editLabel }, effectiveName)
                  : h('span', null, effectiveText)));
            const projectInfo = () => {
              const project = scopeView.project || {};
              const paths = Array.isArray(project.paths) ? project.paths : [];
              const mainPath = typeof project.path === 'string' ? project.path : '';
              const dirs = mainPath && paths.length
                ? [mainPath, ...(paths.length > 1 ? [fmt(t('scopeMorePaths'), { count: paths.length - 1 })] : [])]
                : [];
              return {title: project.title || '', dirs};
            };
            const scopeRow = (scope) => {
              const lit = Boolean(activeLayer === scope && pluginOn);
              const pointerSet = Boolean(scope === 'session' ? scopeView.sessionStrategyId : scopeView.projectStrategyId);
              const strategy = scope === 'session' ? sessionStrategy : projectStrategy;
              const scopeLabel = scope === 'session' ? t('scopeSessionTitle') : t('scopeProjectTitle');
              const project = scope === 'project' ? projectInfo() : null;
              const value = scope === 'session'
                ? (strategy ? strategy.name : !pluginOn ? t('scopeFollowOff') : (inWorkspace && projectStrategy) ? t('scopeFollowProject') : t('scopeNoChoice'))
                : (!inWorkspace ? t('scopeNoProject') : [project.title, strategy ? strategy.name : t('scopeNotEnabled')].filter(Boolean).join(' · '));
              const pathText = scope === 'project' && inWorkspace ? project.dirs.join(' · ') : '';
              const canPick = editable && pluginOn && (scope === 'session' || inWorkspace);
              // F-67: the models follow the strategy name by model id (not the
              // display name of the ability card) and are cut with an ellipsis
              // when the row is too narrow; the name itself is never cut.
              const modelIds = strategy
                ? (strategy.blocked ? t('statusBlocked') : (strategy.models || []).map((route) => route && route.model).filter(Boolean).join(t('listSeparator')) || t('noModelsSelected'))
                : '';
              return h('section', { key: scope, className: `lezsp-scope-row${lit ? ' on' : ''}${pluginOn ? '' : ' lezsp-off'}` },
                h('div', { className: 'lezsp-between lezsp-row' },
                  h('div', { className: 'lezsp-stack' },
                    h('h3', null, scopeLabel, lit ? h('span', { className: 'lezsp-chip on' }, t('chipOn')) : null),
                    strategy
                      ? h('p', { className: 'lezsp-value' }, h('span', { className: 'lezsp-value-name' }, value), h('span', { className: 'lezsp-value-models' }, modelIds))
                      : h('p', { className: 'lezsp-muted' }, value),
                    pathText ? h('p', { className: 'lezsp-value-path' }, pathText) : null),
                  h('div', { className: 'lezsp-row-actions' },
                    // F-67: releasing this layer's choice sits here, beside the
                    // list button; the list itself only picks and edits.
                    pointerSet ? button(t('stopUse'), () => stopUsing(scope), { className: 'lezsp-quiet', disabled: !canPick, title: t('stopUseHint'), aria: fmt(t('stopUseLabel'), { scope: scopeLabel }) }) : null,
                    button(pointerSet ? t('pickChange') : t('pickChoose'), () => openPick(scope), { className: 'lezsp-small lezsp-scope-open', disabled: !canPick, title: scope === 'project' && !inWorkspace ? t('scopeUnavailable') : undefined }))));
            };
            return h(React.Fragment, null,
              result,
              effectiveSource === 'global' ? h('p', { className: 'lezsp-muted' }, t('resultGlobalHint')) : null,
              scopeRow('session'),
              scopeRow('project'),
              h('section', { className: 'lezsp-switch-row' },
                h('div', { className: 'lezsp-between lezsp-row' },
                  h('div', { className: 'lezsp-stack' },
                    h('h3', null, t('pluginTitle')),
                    h('p', { className: 'lezsp-muted' }, pluginOn ? t('pluginOnHint') : t('pluginOffHint'))),
                  switchControl('policyToggle', pluginOn, !editable, pluginOn ? t('policyLabelOn') : t('policyLabelOff'), togglePlugin))),
              h('p', { className: 'lezsp-home-notice' }, t('homeNotice')));
          }

          // F-66: the pick page. One shared library; each layer picks a pointer
          // into it. The row is the pick action itself, and the edit stays a
          // separate action beside it. The row names the strategy and its
          // models; a strategy that cannot run keeps its diagnostic.
          // F-67: the row is a card. The marker shows the entry this layer has
          // chosen; the filled check, the accent border and the label show the
          // one this layer decides with.
          function pickPage(scope) {
            const title = scope === 'session' ? t('pickTitleSession') : t('pickTitleProject');
            const pointerId = scope === 'session' ? scopeView.sessionStrategyId : scopeView.projectStrategyId;
            const capacityReason = capacityBlockMessage('strategy.enable');
            const rows = snap.management.strategies.map((strategy) => {
              const pointed = pointerId === strategy.id;
              // F-66: both layers may point at the same strategy. One click in
              // the list of the other layer hands the decision over.
              const current = pointed && effectiveSource === scope;
              const blocked = Boolean(strategy.blocked);
              const pending = Boolean(strategy.pendingRecovery) && pendingNames(strategy).length > 0;
              const pendingText = pending ? fmt(t('pendingRecoveryHint'), { models: pendingNames(strategy).join(t('listSeparator')) }) : '';
              // The description is the normal one; a strategy that cannot run
              // says why instead.
              const modelNames = (strategy.models || []).map(modelName).filter(Boolean).join(t('listSeparator')) || t('noModelsSelected');
              const description = blocked ? t('statusBlocked') : pending ? pendingText : `${typeLabel(strategy.type)} · ${modelNames}`;
              // The row stays clickable when this layer already points at the
              // strategy: picking it again hands the decision to this layer.
              // A write in flight and the plugin switch off both refuse the
              // click, so one click sends one write.
              const disabled = blocked || pending || strategy.type === 'inherit' || !editable || !pluginOn || Boolean(capacityReason);
              const titleAttr = current ? t('pickInUse') : blocked ? t('statusBlocked') : pending ? pendingText : strategy.type === 'inherit' ? t('legacyBadge') : capacityReason || (pointed ? t('pickedHint') : undefined);
              return h('section', { key: strategy.id, className: `lezsp-pick-row${current ? ' on' : ''}` },
                h('button', {
                  type: 'button', className: 'lezsp-pick-entry', onClick: () => useStrategy(scope, strategy.id),
                  disabled, 'aria-pressed': current, title: titleAttr,
                },
                  h('span', { className: `lezsp-pick-mark${current ? ' on' : pointed ? ' picked' : ''}`, 'aria-hidden': true }, current ? h('span', { className: 'lezsp-check' }) : null),
                  h('span', { className: 'lezsp-pick-body' },
                    h('span', { className: 'lezsp-pick-name' }, strategy.name, current ? h('span', { className: 'lezsp-chip on' }, t('chipOn')) : pointed ? h('span', { className: 'lezsp-chip' }, t('chipPicked')) : null),
                    h('span', { className: 'lezsp-muted' }, description))),
                button(t('edit'), () => openEdit(strategy.id, scope), { disabled: busy, className: 'lezsp-small', aria: fmt(t('editLabel'), { name: strategy.name }) }));
            });
            return h(React.Fragment, null,
              h('div', { className: 'lezsp-row' }, button(t('backPick'), back, { className: 'lezsp-link' })),
              h('div', { className: 'lezsp-section-head' },
                h('h2', { tabIndex: -1, id: idFor('pickTitle'), ref: titleRef('pick') }, title),
                button(t('newStrategy'), () => openEdit(null, scope), { className: 'lezsp-small lezsp-primary', disabled: !editable })),
              capacityReason ? banner(capacityReason, 'warn') : null,
              snap.management.strategies.length ? h('div', { className: 'lezsp-stack' }, rows) : h('div', { className: 'lezsp-empty' }, t('pickEmpty')));
          }

          function strategyDetail() {
            const errors = ui.error?.fields || {};
            const saved = draft.id ? strategyById(draft.id) : null;
            const isActive = Boolean(saved && active?.strategyId === saved.id);
            const saveBlocked = isActive ? capacityBlockMessage('strategy.enable') : '';
            const pool = snap.management.pool;
            const inUse = Boolean(saved && (scopeView.sessionStrategyId === saved.id || scopeView.projectStrategyId === saved.id));
            const isDefaultSource = Boolean(saved && snap.defaultSetting.snapshot?.sourceId === saved.id);
            const deleteTitle = inUse ? t('deleteActiveHint') : isDefaultSource ? t('deleteDefaultHint') : undefined;
            const usage = saved
              ? (scopeView.sessionStrategyId === saved.id && scopeView.projectStrategyId === saved.id) ? t('useHintBoth')
                : scopeView.sessionStrategyId === saved.id ? t('useHintSession')
                  : scopeView.projectStrategyId === saved.id ? t('useHintProject')
                    : t('saveNoEnable')
              : t('saveNoEnable');
            const description = (inWorkspace ? t('libraryShared') : '') + usage + fmt(t('libraryVersionLine'), { version: libraryRevision });
            const poolChoiceKeys = pool.map(keyOf);
            const choiceLabel = (key) => {
              const [provider, model] = JSON.parse(key);
              const entry = pool.find((row) => keyOf(row) === key);
              const candidate = snap.candidates.find((row) => keyOf(row) === key);
              return { provider, model, name: entry?.name || candidate?.name || model };
            };
            const choose = (key, checked, type) => {
              if (type === 'fixed') {
                // F-74: the picked target is remembered, so a type round trip
                // keeps exactly this model instead of falling back to a guess.
                commit((state) => state.strategyDraft ? { ...state, strategyDraft: { ...state.strategyDraft, models: new Set([key]), fixedRoute: key, pickedFixed: key, dirty: true }, ...(state.error?.fields ? { error: null } : {}) } : state);
              } else {
                commit((state) => {
                  const current = new Set(state.strategyDraft.models);
                  if (checked) current.add(key); else current.delete(key);
                  // F-54: unchecking the fallback route clears it; the panel never
                  // picks another model on the user's behalf.
                  const routingDefault = current.has(state.strategyDraft.routingDefault) ? state.strategyDraft.routingDefault : '';
                  return { ...state, strategyDraft: { ...state.strategyDraft, models: current, routingDefault, dirty: true }, ...(state.error?.fields ? { error: null } : {}) };
                });
              }
            };
            const choiceRows = (type) => {
              if (!poolChoiceKeys.length) return null;
              return h('div', { className: 'lezsp-stack' }, poolChoiceKeys.map((key) => {
                const info = choiceLabel(key);
                const checked = type === 'fixed' ? draft.fixedRoute === key : draft.models.has(key);
                return h('label', { key, className: `lezsp-model-choice ${checked ? 'checked' : ''}` },
                  h('input', { type: type === 'fixed' ? 'radio' : 'checkbox', name: type === 'fixed' ? idFor('fixedChoice') : undefined, checked, disabled: !editable, 'aria-label': (type === 'fixed' ? t('fixedPanel') : t('autoPanel')) + ': ' + info.name, onChange: (event) => choose(key, event.target.checked, type) }),
                  h('span', { className: 'lezsp-choice-body' },
                    h('span', { className: 'lezsp-choice-name' }, info.name, ' - ', h('span', { className: 'lezsp-muted' }, info.provider))));
              }));
            };
            return h('section', { 'aria-label': saved ? t('editStrategyTitle') : t('newStrategyTitle') },
              h('div', { className: 'lezsp-row' }, button(t('back'), back, { className: 'lezsp-link' })),
              h('h2', { className: 'lezsp-detail-title', tabIndex: -1, id: idFor('strategyDetailTitle'), ref: titleRef('edit') }, saved ? t('editStrategyTitle') : t('newStrategyTitle')),
              h('p', { className: 'lezsp-muted' }, description),
              // F-66: a fixed strategy whose target left the pool cannot run.
              draft.type === 'fixed' && draft.models.size === 0 && saved ? h('p', { className: 'lezsp-warn', role: 'status' }, t('fixedBlockedHint')) : null,
              draft.converting ? h('p', { className: 'lezsp-note warn' }, t('convertedHint')) : null,
              saveBlocked ? h('p', { className: 'lezsp-note warn', role: 'status' }, saveBlocked) : null,
              h('form', { onSubmit: (event) => { event.preventDefault(); saveStrategy(); } },
                h('label', { className: 'lezsp-field', htmlFor: idFor('sName') },
                  h('span', null, t('nameLabel')),
                  h('input', { id: idFor('sName'), type: 'text', maxLength: 60, autoComplete: 'off', value: draft.name, disabled: !editable, placeholder: t('namePlaceholder'), 'aria-invalid': errors.name ? 'true' : undefined, 'aria-describedby': errors.name ? idFor('sName-error') : undefined, onChange: (event) => editStrategyField('name', event.target.value) }),
                  errors.name ? h('small', { className: 'lezsp-error', id: idFor('sName-error') }, errors.name) : null),
                h('label', { className: 'lezsp-field', htmlFor: idFor('sType') },
                  h('span', null, t('typeLabel')),
                  h('select', { id: idFor('sType'), disabled: !editable, value: draft.type, onChange: (event) => switchType(event.target.value) },
                    h('option', { value: 'fixed' }, t('typeFixed')),
                    h('option', { value: 'auto' }, t('typeAuto')))),
                h('fieldset', { id: idFor('sChoice'), tabIndex: -1, 'aria-label': t(draft.type === 'fixed' ? 'fixedPanel' : 'autoPanel'), 'aria-invalid': (errors.fixed || errors.models) ? 'true' : undefined },
                  h('legend', null, draft.type === 'fixed' ? t('fixedPanel') : t('autoPanel')),
                  h('p', { className: 'lezsp-muted' }, t('poolOnlyHint')),
                  // F-74: the fixed panel says what an empty target means: the
                  // delegation is refused instead of switching to another model.
                  draft.type === 'fixed' ? h('p', { className: 'lezsp-muted' }, t('fixedTargetHint')) : null,
                  choiceRows(draft.type) || h('p', { className: 'lezsp-muted' }, t('noPoolEmpty')),
                  // F-74: an auto draft with no candidate says the pool has
                  // nothing to offer, instead of blaming the user for a miss.
                  draft.type === 'auto' && draft.models.size === 0
                    ? h('p', { className: 'lezsp-warn', role: 'status' }, t('templateEmpty'))
                    : null,
                  errors.fixed ? h('small', { className: 'lezsp-error' }, errors.fixed) : null,
                  errors.models ? h('small', { className: 'lezsp-error' }, errors.models) : null),
                draft.type === 'auto' ? h('label', { className: 'lezsp-field', htmlFor: idFor('sText') },
                  h('span', null, t('textLabel')),
                  h('textarea', { id: idFor('sText'), rows: 4, maxLength: MAX_TEXT, value: draft.strategyText, disabled: !editable, 'aria-invalid': errors.text ? 'true' : undefined, onChange: (event) => editStrategyField('strategyText', event.target.value) }),
                  h('small', { className: 'lezsp-muted' }, fmt(t('textCount'), { count: draft.strategyText.length, max: MAX_TEXT }) + ' · ' + t('textHint')),
                  errors.text ? h('small', { className: 'lezsp-error' }, errors.text) : null) : null,
                // F-54: the fallback route. Only the checked candidates are
                // offered, and an empty choice means "no fallback".
                draft.type === 'auto' ? h('label', { className: 'lezsp-field', htmlFor: idFor('sRoutingDefault') },
                  h('span', null, t('routingLabel')),
                  h('select', {
                    id: idFor('sRoutingDefault'), disabled: !editable || !draft.models.size,
                    value: draft.routingDefault,
                    'aria-invalid': errors.routing ? 'true' : undefined,
                    onChange: (event) => editStrategyField('routingDefault', event.target.value),
                  },
                    h('option', { value: '' }, draft.models.size ? t('routingNone') : t('routingEmpty')),
                    [...draft.models].map((key) => {
                      const info = choiceLabel(key);
                      return h('option', { key, value: key }, info.name + ' - ' + info.provider);
                    })),
                  h('small', { className: 'lezsp-muted' }, t('routingHint')),
                  errors.routing ? h('small', { className: 'lezsp-error' }, errors.routing) : null) : null,
                ui.error?.fields ? h('div', { className: 'lezsp-banner err', role: 'alert' }, t('formError')) : null,
                h('div', { className: 'lezsp-form-actions' },
                  h('button', { type: 'submit', className: 'lezsp-primary', disabled: !editable }, t('saveStrategy')),
                  saved ? button(t('delete'), deleteStrategyDraft, { disabled: !editable || inUse || isDefaultSource, title: deleteTitle, aria: fmt(t('deleteLabel'), { name: draft.name }) }) : null)));
          }

          function poolPage() {
            const pool = ui.poolDraft;
            if (!pool) return null;
            const keys = pool.keys;
            const savedKeys = new Set(snap.management.pool.map(keyOf));
            const dirty = !sameRouteSet(keys, savedKeys);
            const preview = ui.poolPreview;
            const previewRows = preview
              ? [...preview.blocked.map((name) => ({ name, blocked: true })), ...preview.narrowed.map((name) => ({ name, blocked: false }))]
              : [];
            const previewCount = previewRows.length;
            const inUseNames = [strategyById(scopeView.sessionStrategyId)?.name, strategyById(scopeView.projectStrategyId)?.name].filter(Boolean);
            const previewInUse = new Set([...(preview?.narrowed || []), ...(preview?.blocked || [])].filter((name) => inUseNames.includes(name))).size;
            const byKey = new Map(snap.management.pool.map((entry) => [keyOf(entry), entry]));
            const staleCandidates = snap.candidates.filter((row) => !row.authorized || !row.available);
            // F-50 display partition (available first, stale sink with order
            // kept) composed with the F-57 provider grouping: group order is
            // first appearance within that partition, rows keep their order
            // inside each group, and the draft/save semantics do not change.
            const orderedCandidates = [
              ...snap.candidates.filter((row) => row.authorized && row.available),
              ...staleCandidates,
            ];
            const groups = new Map();
            for (const candidate of orderedCandidates) {
              if (!groups.has(candidate.provider)) groups.set(candidate.provider, []);
              groups.get(candidate.provider).push(candidate);
            }
            const poolRow = (candidate) => {
              const key = keyOf(candidate);
              const checked = keys.has(key);
              const entry = pool.entries.get(key) || byKey.get(key);
              const stale = !candidate.authorized || !candidate.available;
              const keptStale = stale && savedKeys.has(key);
              // F-52 (2026-11-24 increment): a blank or out-of-pool row still
              // shows the preset as its effective card. The Host puts that
              // content in `savedCard`; the row falls back to it after the
              // saved/draft entry, so the editor and the list agree.
              const cardSource = byKey.get(key)?.source || candidate.savedCard?.source;
              const cardText = entry?.note || entry?.purpose || candidate.savedCard?.note || candidate.savedCard?.purpose || candidate.description || t('noPurpose');
              const inputId = idFor(`pool-${encodeURIComponent(key)}`);
              return h('div', { key, className: `lezsp-pool-row${stale ? ' stale' : ''}` },
                h('input', { id: inputId, type: 'checkbox', checked, disabled: !editable || (!checked && stale), 'aria-label': fmt(stale ? t('poolToggleLabelStale') : t('poolToggleLabel'), { name: candidate.name || candidate.model }), onChange: (event) => { event.stopPropagation(); togglePool(candidate); } }),
                h('label', { className: 'lezsp-choice-body', htmlFor: inputId },
                  h('span', { className: 'lezsp-choice-name' }, candidate.name || candidate.model, ' ', h('span', { className: 'lezsp-muted' }, candidate.provider),
                    // F-52: the pool row says where the card text came from.
                    // The marker is server state, so it is read from the saved
                    // pool rather than from the local draft.
                    cardSource === 'preset' ? h('span', { className: 'lezsp-state' }, t('presetBadge')) : null),
                  h('span', { className: 'lezsp-muted' }, (() => { const card = cardText; return card.length > 120 ? `${card.slice(0, 120)}…` : card; })()),
                  h('span', { className: 'lezsp-muted' }, reasoningText(candidate, entry)),
                  stale ? h('span', { className: keptStale ? 'lezsp-warn' : 'lezsp-error' }, keptStale ? t('unavailableKeptHint') : t('unavailableHint')) : null),
                button(t('abilityCard'), () => openModel(key), { className: 'lezsp-small', disabled: busy, aria: fmt(t('abilityCardLabel'), { name: candidate.name || candidate.model, provider: candidate.provider }) }));
            };
            return h(React.Fragment, null,
              h('div', { className: 'lezsp-between lezsp-row' },
                h('h2', { id: idFor('modelsTitle'), tabIndex: -1, ref: titleRef('pool') }, t('modelsTitle')),
                h('div', { className: 'lezsp-row' },
                  h('span', { className: 'lezsp-count' }, `${keys.size} / ${snap.candidates.length}`),
                  // F-71: re-read authorization and availability without
                  // touching the pool. `pool.sync` changes nothing, so it is
                  // safe beside the draft.
                  button(t('poolRecheck'), () => mutation('pool.sync', {}, { notice: 'poolRechecked' }), { className: 'lezsp-small', disabled: !editable }))),
              h('p', { className: 'lezsp-muted' }, (inWorkspace ? fmt(t('poolCaptionProject'), { title: scopeView.project.title }) : t('poolCaptionSession')) + fmt(t('libraryVersionLine'), { version: libraryRevision })),
              dirty && previewCount > 0 ? h('section', { className: 'lezsp-note warn', role: 'status' },
                h('strong', null, fmt(t('poolPreviewTitle'), { count: previewCount })),
                h('ul', null, previewRows.map((row, index) => h('li', { key: `${row.name}-${index}` }, fmt(row.blocked ? t('poolPreviewBlocked') : t('poolPreviewNarrowed'), { name: row.name })))),
                h('small', null, t('poolPreviewSource') + (previewInUse ? ' ' + fmt(t('poolPreviewInUse'), { count: previewInUse }) : ''))) : null,
              dirty ? banner(t('poolDirty'), 'warn') : null,
              snap.candidates.length
                ? h('div', { className: 'lezsp-stack' }, [...groups].map(([provider, rows]) => h('section', { key: provider, className: 'lezsp-pool-group', 'aria-label': provider },
                  h('div', { className: 'lezsp-pool-group-head' },
                    h('span', { className: 'lezsp-pool-group-name' }, provider),
                    h('span', { className: 'lezsp-muted' }, fmt(t('poolGroupCount'), { count: rows.length, selected: rows.filter((row) => keys.has(keyOf(row))).length }))),
                  rows.map(poolRow))))
                : h('div', { className: 'lezsp-empty' }, t('emptyModels')),
              h('div', { className: 'lezsp-form-actions' },
                button(t('savePool'), savePool, { className: 'lezsp-primary', disabled: !editable || !dirty }),
                dirty ? button(t('discardPool'), () => { invalidatePreview(); commit((state) => ({ ...state, poolDraft: draftsFrom(snap).poolDraft, poolPreview: null, error: null })); }, { disabled: busy }) : null));
          }

          function modelDetail() {
            const draft = ui.modelDraft;
            // F-62: the preset the Host matched for this model, if any.
            const presetCard = snap.candidates.find((row) => row.provider === draft.provider && row.model === draft.model)?.preset || null;
            return h('section', { 'aria-label': t('abilityTitle') },
              h('div', { className: 'lezsp-row' }, button(t('backModels'), back, { className: 'lezsp-link' })),
              h('h2', { className: 'lezsp-detail-title', tabIndex: -1, id: idFor('modelDetailTitle'), ref: titleRef('card') },
                t('abilityTitle'), h('span', { className: 'lezsp-detail-meta' }, `${draft.name || draft.model} · ${draft.provider}`)),
              h('textarea', { id: idFor('mNote'), 'aria-label': t('abilityTitle'), rows: 4, maxLength: 500, value: draft.note, disabled: !editable, onChange: (event) => commit((state) => ({ ...state, modelDraft: { ...state.modelDraft, note: event.target.value, dirty: true } })) }),
              h('p', { className: 'lezsp-muted' }, t('noteHintUseCase')),
              // F-52: say where the current text came from, and that editing
              // keeps the user's own words.
              h('p', { className: 'lezsp-muted' }, draft.source === 'preset' ? t('presetSourceHint') : draft.source === 'user' ? t('userSourceBadge') : t('presetSourceEmpty')),
              h('p', { className: 'lezsp-muted' }, t('cardKeepHint')),
              // F-62: the default capability data the Host matched for this
              // model, shown read-only; the restore button puts it back.
              presetCard ? h('div', { className: 'lezsp-note' },
                h('p', { className: 'lezsp-muted' }, t('presetDefaultLabel')),
                h('p', null, presetCard.scenarios),
                presetCard.limitations ? h('p', { className: 'lezsp-muted' }, presetCard.limitations) : null) : null,
              h('p', { className: 'lezsp-muted' }, t('noteHintEffect')),
              h('div', { className: 'lezsp-form-actions' },
                button(t('saveNote'), saveModelNote, { className: 'lezsp-primary', disabled: !editable || !draft.dirty }),
                button(t('restorePreset'), restoreModelPreset, { disabled: !editable || !presetCard, title: presetCard ? undefined : t('presetMissing') }),
                button(t('discardNote'), () => commit((state) => {
                  const current = state.modelDraft;
                  if (!current) return state;
                  const entry = snap.management.pool.find((row) => sameRoute(row, current));
                  const card = snap.candidates.find((row) => sameRoute(row, current))?.savedCard ?? entry;
                  return {
                    ...state,
                    modelDraft: { ...current, name: entry?.name || current.name, purpose: card?.purpose || '', note: card?.note || '', source: card?.source || '', dirty: false },
                    error: null,
                  };
                }), { disabled: busy || !draft.dirty })));
          }

          function recordsPage() {
            return h(React.Fragment, null,
              h('div', { className: 'lezsp-between lezsp-row' },
                h('h2', { id: idFor('recordsTitle'), tabIndex: -1, ref: titleRef('records') }, t('recordsTitle')),
                h('span', { className: 'lezsp-count' }, String(snap.runs.length))),
              // F-67: the page says it is still being built and invites a Star.
              // The link uses the repository the Host read from the package; a
              // snapshot without one shows the sentence only.
              h('section', { className: 'lezsp-devnote', role: 'note' },
                h('strong', null, t('devTitle')),
                h('p', null, t('devStar'), packageRepository ? h('a', { className: 'lezsp-repo-link', href: packageRepository, target: '_blank', rel: 'noopener noreferrer', 'aria-label': fmt(t('repoLinkLabel'), { repo: packageRepoName || packageRepository }) }, t('devStarLink')) : null)),
              h('p', { className: 'lezsp-sub' }, t('recordsSub')),
              h('p', { className: 'lezsp-muted' }, t('recordsHint')),
              snap.runs.length ? h('div', { className: 'lezsp-stack' }, snap.runs.map((record) => {
                const name = record.strategyName || (record.strategyId === 'legacy' ? t('legacyStrategyName') : record.strategyId || t('conflictNone'));
                const status = record.status === 'started' ? t('statusStarted') : record.status === 'disposed' ? t('statusDisposed') : t('statusAdmitted');
                // F-73: the evidence line reads the Host's stable
                // `evidenceKind` enum instead of matching a Chinese sentence,
                // and a route that answered with a different model is called out.
                const kind = record.evidenceKind || (record.evidence === 'assistant/message' ? 'actual' : record.evidence === 'pending' ? 'pending' : 'requested');
                const actual = kind === 'actual' && record.actualModel ? routeLabel({ provider: record.actualProvider, model: record.actualModel }) : t('noActual');
                const evidence = kind === 'actual' ? t('evidenceKindActual') : kind === 'requested' ? t('evidenceKindRequested') : t('evidenceKindPending');
                const mismatch = kind === 'actual' && record.actualModel && (record.actualProvider !== record.requestedProvider || record.actualModel !== record.requestedModel);
                const missing = kind !== 'actual' && record.requestedModel;
                return h('article', { key: record.id, className: 'lezsp-record' },
                  h('details', null,
                    h('summary', null, h('span', { className: 'lezsp-record-head' },
                      h('span', { className: 'lezsp-time' }, formatTime(record.createdAt)),
                      h('strong', null, name),
                      h('span', { className: 'lezsp-muted' }, record.label || record.id),
                      h('span', { className: 'lezsp-status-tag' }, status))),
                    h('div', { className: 'lezsp-record-body' },
                      h('dl', null,
                        h('dt', null, t('requested')), h('dd', { className: 'lezsp-route' }, routeLabel({ provider: record.requestedProvider, model: record.requestedModel }) || t('noRequest')),
                        // F-54: how the route was chosen (plugin judgement or the
                        // configured fallback). Absent for native entries.
                        record.routingSource ? h('dt', null, t('sourceLabel')) : null,
                        record.routingSource ? h('dd', null, record.routingSource === 'default' ? t('sourceDefault') : t('sourceLlm')) : null,
                        h('dt', null, t('actual')), h('dd', { className: 'lezsp-route' }, actual),
                        mismatch ? h('dd', { className: 'lezsp-warn', role: 'status' }, t('evidenceMismatch')) : null,
                        missing ? h('dd', { className: 'lezsp-muted' }, t('evidenceMissing')) : null,
                        h('dt', null, t('evidence')), h('dd', null, evidence),
                        h('dt', null, t('recordedAt')), h('dd', null, formatTime(record.createdAt))))));
              })) : h('div', { className: 'lezsp-empty' }, t('noRecords')));
          }

          // F-66: the conflict block. The draft and the saved content stay side
          // by side; nothing is merged automatically.
          function choiceNameOf(key) {
            if (!snap) return '';
            const [, model] = JSON.parse(key);
            const entry = snap.management.pool.find((row) => keyOf(row) === key);
            const candidate = snap.candidates.find((row) => keyOf(row) === key);
            return entry?.name || candidate?.name || model || '';
          }
          function conflictDraftText() {
            const state = uiRef.current;
            if (state.strategyDraft) {
              const d = state.strategyDraft;
              const names = [...d.models].map(choiceNameOf).filter(Boolean).join(t('listSeparator')) || t('conflictNone');
              const lines = [
                fmt(t('conflictLine'), { label: t('nameLabel'), value: d.name }),
                fmt(t('conflictLine'), { label: t('typeLabel'), value: d.type === 'fixed' ? t('typeFixed') : t('typeAuto') }),
                fmt(t('conflictLine'), { label: t('candidatesLabel'), value: names }),
              ];
              if (d.type === 'auto') {
                lines.push(fmt(t('conflictLine'), { label: t('textLabel'), value: d.strategyText || t('conflictNone') }));
                lines.push(fmt(t('conflictLine'), { label: t('routingLabel'), value: d.routingDefault ? choiceNameOf(d.routingDefault) : t('routingNone') }));
              }
              return lines.join('\n');
            }
            if (state.poolDraft && snap && !sameRouteSet(state.poolDraft.keys, new Set(snap.management.pool.map(keyOf)))) {
              return fmt(t('conflictLine'), { label: t('candidatesLabel'), value: [...state.poolDraft.keys].map(choiceNameOf).filter(Boolean).join(t('listSeparator')) || t('conflictNone') });
            }
            return t('conflictNone');
          }
          function conflictServerText() {
            if (!snap) return t('noSnapshot');
            const lines = [fmt(t('libraryVersionLine'), { version: libraryRevision })];
            for (const strategy of snap.management.strategies) {
              const names = (strategy.models || []).map(modelName).filter(Boolean).join(t('listSeparator')) || t('conflictNone');
              lines.push(`${strategy.name} · ${typeLabel(strategy.type)} · ${names}`);
            }
            return lines.join('\n');
          }
          async function copyDraft() {
            const text = conflictDraftText();
            let copied = false;
            try {
              if (typeof navigator !== 'undefined' && navigator.clipboard && typeof navigator.clipboard.writeText === 'function') {
                await navigator.clipboard.writeText(text);
                copied = true;
              }
            } catch { copied = false; }
            if (alive.current) commit((state) => ({ ...state, notice: t(copied ? 'conflictCopied' : 'conflictCopyManual'), noticeKind: '' }));
          }
          function conflictBlock() {
            return h('section', { className: 'lezsp-conflict', role: 'alert' },
              h('h2', null, t('conflict')),
              h('p', null, t('conflictWhy')),
              ui.error?.message ? h('p', { className: 'lezsp-muted' }, ui.error.message) : null,
              h('div', { className: 'lezsp-compare' },
                h('div', null, h('h3', null, t('conflictMine')), h('pre', null, conflictDraftText())),
                h('div', null, h('h3', null, t('conflictTheirs')), h('pre', null, conflictServerText()))),
              h('div', { className: 'lezsp-actions' },
                button(t('conflictDrop'), loadServer, { className: 'lezsp-primary', disabled: busy }),
                button(t('conflictCopy'), copyDraft, { disabled: busy })));
          }

          // Package metadata is optional: a snapshot without it renders no header extras.
          const packageVersion = snap && typeof snap.version === 'string' ? snap.version : '';
          const packageRepository = snap && typeof snap.repository === 'string' ? snap.repository : '';
          const packageRepoName = repoName(packageRepository);

          if (!sessionId) return h('div', { className: 'lezsp' }, h('style', null, CSS), t('noSession'));
          const body = !snap ? null
            : ui.view?.kind === 'pick' ? pickPage(ui.view.scope)
              : ui.view?.kind === 'edit' && draft ? strategyDetail()
                : ui.view?.kind === 'card' && ui.modelDraft ? modelDetail()
                  : page === 'pool' ? poolPage()
                    : page === 'records' ? recordsPage()
                      : policyPage();
          return h('div', { className: 'lezsp', role: 'region', 'aria-label': t('title'), 'aria-busy': busy },
            h('style', null, CSS),
            h('header', null,
              h('div', { className: 'lezsp-title-row' },
                h('h1', null, t('title')),
                packageVersion || packageRepoName ? h('div', { className: 'lezsp-head-meta' },
                  packageVersion
                    ? h('span', { className: 'lezsp-badge lezsp-version-badge', 'aria-label': fmt(t('versionLabel'), { version: packageVersion }) }, packageVersion)
                    : null,
                  packageRepoName
                    ? h('a', { className: 'lezsp-repo-link', href: packageRepository, target: '_blank', rel: 'noopener noreferrer', 'aria-label': fmt(t('repoLinkLabel'), { repo: packageRepoName }) }, t('repoLink'))
                    : null) : null),
              busy ? h('div', { className: 'lezsp-between lezsp-row lezsp-busy-row' },
                h('span', { className: 'lezsp-session-chip', role: 'status', 'aria-live': 'polite' }, t(ui.busy === 'read' ? 'loading' : 'saving')),
                button(t('cancel'), cancel, { className: 'lezsp-small' })) : null),
            h('nav', { className: 'lezsp-nav', 'aria-label': t('navLabel') },
              ['policy', 'pool', 'records'].map((key) => h('button', { key, type: 'button', 'aria-current': page === key ? 'page' : undefined, onClick: () => goPage(key) }, t(key === 'policy' ? 'pageStrategies' : key === 'pool' ? 'pageModels' : 'pageRecords')))),
            ui.error && !ui.conflict && !ui.error.fields ? h('div', { className: 'lezsp-banner err', role: 'alert' },
              h('p', null, `${t('error')}: ${ui.error.message}`),
              snap ? h('div', { className: 'lezsp-actions' }, button(t('retry'), read, { disabled: busy })) : null) : null,
            ui.notice ? banner(ui.notice, ui.noticeKind) : null,
            ui.mustRefresh ? h('div', { className: 'lezsp-banner warn' }, h('p', null, t('mustRefresh')), h('div', { className: 'lezsp-actions' }, button(t('refresh'), read, { disabled: busy }))) : null,
            !snap ? h('div', { className: 'lezsp-banner' },
              h('p', null, t('noSnapshot')),
              button(t('retry'), read, { disabled: busy })) : h(React.Fragment, null,
              !snap.canEdit ? banner(t('readOnly')) : null,
              body),
            ui.conflict ? conflictBlock() : null);
        }

        // F-76: the global panel spans workspaces and sessions. The Host still
        // resolves the command on a real session, so the page reads the session
        // the main view currently retains from the global `useSessions` slot
        // prop and sends through the same remote channel and snapshot guard as
        // the sidebar panel.
        function mainSessionIdOf(state) {
          const ids = state && Array.isArray(state.ids) ? state.ids : [];
          const byId = state && state.byId && typeof state.byId === 'object' ? state.byId : {};
          for (const id of ids) {
            const row = byId[id];
            if (row && row.retainedBy && row.retainedBy.mainView > 0) return id;
          }
          return '';
        }
        function newGlobalId() {
          const random = typeof crypto !== 'undefined' && crypto && typeof crypto.randomUUID === 'function'
            ? crypto.randomUUID()
            : `${Date.now().toString(36)}-${Math.random().toString(36).slice(2, 10)}`;
          return 'global-' + random;
        }
        function globalRevisionOf(snap) {
          return snap && Number.isSafeInteger(snap.globalRevision) ? snap.globalRevision : 0;
        }
        function globalDraftOf(strategy, t) {
          const type = strategy && strategy.type === 'auto' ? 'auto' : 'fixed';
          const all = new Set((strategy && strategy.models || []).map(keyOf));
          const stored = strategy && strategy.type === 'fixed' && strategy.fixedProvider
            ? keyOf({ provider: strategy.fixedProvider, model: strategy.fixedModel })
            : '';
          const fixedRoute = stored || (all.size ? [...all][0] : '');
          const models = type === 'fixed' ? new Set(fixedRoute ? [fixedRoute] : []) : all;
          const routingDefault = type === 'auto' && strategy && strategy.routingDefault
            ? keyOf(strategy.routingDefault) : '';
          return {
            id: strategy && typeof strategy.id === 'string' ? strategy.id : '',
            version: strategy && Number.isSafeInteger(strategy.version) && strategy.version > 0 ? strategy.version : 1,
            name: strategy && strategy.name ? strategy.name : t('globalNamePrefix') + '1',
            type, models, fixedRoute, routingDefault,
            strategyText: strategy && strategy.strategyText ? strategy.strategyText : '',
            dirty: false,
          };
        }
        // F-76: the named global library and the selected entry. The list is
        // additive; older snapshots fall back to the single stored strategy.
        function globalStrategiesOf(snap) {
          if (Array.isArray(snap.globalStrategies)) return snap.globalStrategies;
          return snap.globalStrategy ? [snap.globalStrategy] : [];
        }
        function globalSelectedIdOf(snap) {
          if (typeof snap.globalActiveStrategyId === 'string') return snap.globalActiveStrategyId;
          return snap.globalStrategy && typeof snap.globalStrategy.id === 'string' ? snap.globalStrategy.id : '';
        }
        function globalEnabledOf(snap) {
          if (typeof snap.globalEnabled === 'boolean') return snap.globalEnabled;
          return Boolean(snap.globalStrategy && snap.globalStrategy.enabled !== false);
        }
        // The Host checks a selected global strategy against its authorized
        // routes before enabling it. Mirror that check from the candidate rows
        // so the switch stays off until a runnable entry is selected.
        function globalStrategyUsable(snap, strategy) {
          if (!strategy || !['fixed', 'auto'].includes(strategy.type)) return false;
          const authorized = new Set((snap.candidates || [])
            .filter((row) => row && row.authorized === true).map(keyOf));
          const models = strategy.models || [];
          if (strategy.type === 'fixed') {
            const target = strategy.fixedProvider && strategy.fixedModel
              ? { provider: strategy.fixedProvider, model: strategy.fixedModel }
              : models.length === 1 ? models[0] : null;
            return Boolean(target) && authorized.has(keyOf(target))
              && models.some((route) => sameRoute(route, target));
          }
          return models.some((route) => route && authorized.has(keyOf(route)));
        }
        function validateGlobalDraft(draft, t) {
          const errors = {};
          const name = draft.name.trim();
          if (!name) errors.name = t('errNameEmpty');
          else if (name.length > 60) errors.name = t('errNameLong');
          if (draft.type === 'fixed') {
            if (!draft.fixedRoute || draft.models.size !== 1 || !draft.models.has(draft.fixedRoute)) {
              errors.fixed = t('errFixed');
            }
          } else if (!draft.models.size) errors.models = t('errModels');
          if (draft.type === 'auto' && draft.routingDefault && !draft.models.has(draft.routingDefault)) {
            errors.routing = t('errRouting');
          }
          if (draft.strategyText.length > MAX_TEXT) errors.text = t('errText');
          return errors;
        }
        // F-76: the editor view of the global page. Candidates come from the
        // Host allow-list (`snap.candidates` with `authorized === true`), never
        // from the workspace model pool. A stale referenced route stays visible
        // so the user can replace it; the Host still rejects it on save.
        function GlobalStrategyEditor(props) {
          const {
            t, draft, errors, editable, choices, idFor, onField, onType, onChoose, onSave, onCancel, onDelete, busy,
          } = props;
          return h('section', { 'aria-label': t('globalEditorTitle') },
            h('h2', { className: 'lezsp-detail-title', tabIndex: -1 }, t('globalEditorTitle')),
            h('p', { className: 'lezsp-muted' }, t('globalEditorHint')),
            h('form', { onSubmit: (event) => { event.preventDefault(); onSave(); } },
              h('label', { className: 'lezsp-field', htmlFor: idFor('globalName') },
                h('span', null, t('nameLabel')),
                h('input', {
                  id: idFor('globalName'), type: 'text', maxLength: 60, autoComplete: 'off', value: draft.name,
                  disabled: !editable, placeholder: t('globalNamePlaceholder'),
                  'aria-invalid': errors.name ? 'true' : undefined,
                  onChange: (event) => onField('name', event.target.value),
                }),
                errors.name ? h('small', { className: 'lezsp-error' }, errors.name) : null),
              h('label', { className: 'lezsp-field', htmlFor: idFor('globalType') },
                h('span', null, t('typeLabel')),
                h('select', {
                  id: idFor('globalType'), disabled: !editable, value: draft.type,
                  onChange: (event) => onType(event.target.value),
                },
                  h('option', { value: 'fixed' }, t('typeFixed')),
                  h('option', { value: 'auto' }, t('typeAuto')))),
              h('fieldset', {
                id: idFor('globalChoice'), tabIndex: -1, 'aria-label': t('globalCandidateTitle'),
                'aria-invalid': errors.fixed || errors.models ? 'true' : undefined,
              },
              h('legend', null, t('candidatesLabel')),
              h('p', { className: 'lezsp-muted' },
                fmt(t('globalCandidatesHint'), { count: choices.filter((row) => !row.stale).length })),
              choices.length ? h('div', { className: 'lezsp-stack' }, choices.map((row) => {
                const checked = draft.type === 'fixed' ? draft.fixedRoute === row.key : draft.models.has(row.key);
                return h('label', { key: row.key, className: `lezsp-model-choice${checked ? ' checked' : ''}` },
                  h('input', {
                    type: draft.type === 'fixed' ? 'radio' : 'checkbox',
                    name: draft.type === 'fixed' ? idFor('globalFixed') : undefined,
                    checked, disabled: !editable,
                    'aria-label': (draft.type === 'fixed' ? t('fixedPanel') : t('autoPanel')) + ': ' + row.name,
                    onChange: (event) => onChoose(row.key, event.target.checked),
                  }),
                  h('span', { className: 'lezsp-choice-body' },
                    h('span', { className: 'lezsp-choice-name' }, row.name,
                      row.stale ? h('span', { className: 'lezsp-muted' }, ' · ' + t('globalStaleModel')) : null),
                    h('span', { className: 'lezsp-muted' }, row.provider + '/' + row.model)));
              })) : h('p', { className: 'lezsp-muted' }, t('globalNoCandidates')),
              errors.fixed ? h('small', { className: 'lezsp-error' }, errors.fixed) : null,
              errors.models ? h('small', { className: 'lezsp-error' }, errors.models) : null),
              draft.type === 'auto' ? h('label', { className: 'lezsp-field', htmlFor: idFor('globalText') },
                h('span', null, t('textLabel')),
                h('small', { className: 'lezsp-muted' }, t('textHint')),
                h('textarea', {
                  id: idFor('globalText'), rows: 4, maxLength: MAX_TEXT, value: draft.strategyText,
                  disabled: !editable, 'aria-invalid': errors.text ? 'true' : undefined,
                  onChange: (event) => onField('strategyText', event.target.value),
                }),
                errors.text ? h('small', { className: 'lezsp-error' }, errors.text) : null) : null,
              draft.type === 'auto' ? h('label', { className: 'lezsp-field', htmlFor: idFor('globalRouting') },
                h('span', null, t('globalRoutingLabel')),
                h('small', { className: 'lezsp-muted' }, t('globalRoutingHint')),
                h('select', {
                  id: idFor('globalRouting'), disabled: !editable || !draft.models.size, value: draft.routingDefault,
                  'aria-invalid': errors.routing ? 'true' : undefined,
                  onChange: (event) => onField('routingDefault', event.target.value),
                },
                h('option', { value: '' }, t('globalRoutingUnset')),
                [...draft.models].map((key) => {
                  const row = choices.find((item) => item.key === key);
                  return h('option', { key, value: key }, row ? row.name : JSON.parse(key)[1]);
                })),
                errors.routing ? h('small', { className: 'lezsp-error' }, errors.routing) : null) : null,
              errors && Object.keys(errors).length
                ? h('div', { className: 'lezsp-banner err', role: 'alert' }, t('formError')) : null,
              h('div', { className: 'lezsp-form-actions' },
                h('button', { type: 'submit', className: 'lezsp-primary', disabled: !editable }, t('saveStrategy')),
                draft.id ? h('button', {
                  type: 'button', onClick: onDelete, disabled: !editable,
                  'aria-label': fmt(t('deleteLabel'), { name: draft.name }),
                }, t('delete')) : null,
                h('button', { type: 'button', onClick: onCancel, disabled: busy }, t('globalCancel')))));
        }
        function GlobalPolicyPage(props) {
          const t = props.t || translate;
          const useSessions = typeof props.useSessions === 'function' ? props.useSessions : null;
          const selectedSessionId = useSessions ? useSessions(mainSessionIdOf) : '';
          const sessionId = selectedSessionId || props.sessionId || '';
          const prefix = useId();
          const [ui, setUi] = useState({
            snap: null, busy: null, error: null, notice: null, view: 'home', draft: null, editReturn: 'home',
          });
          const uiRef = useRef(ui);
          const alive = useRef(false);
          const serial = useRef(0);
          const currentController = useRef(null);
          const tRef = useRef(t);
          tRef.current = t;
          const sessionRef = useRef(sessionId);
          sessionRef.current = sessionId;
          const commit = useCallback((update) => {
            const next = typeof update === 'function' ? update(uiRef.current) : update;
            uiRef.current = next;
            setUi(next);
          }, []);
          const idFor = (name) => `${prefix}-${name}`;

          const request = useCallback(async (body, signal) => {
            const sid = sessionRef.current;
            if (!sid) throw new Error(tRef.current('globalNeedSession'));
            const command = '/subagent-policy ' + JSON.stringify(body);
            const reply = await ctx.remote.commands.execute(sid, command, [], signal);
            if (!reply?.ok) {
              const error = reply?.error || new Error(tRef.current('serverError'));
              error.transport = true;
              throw error;
            }
            const outcome = reply.value?.result;
            if (!outcome) throw new Error(tRef.current('missingCommand'));
            if (outcome.kind !== 'success') {
              let payload;
              try { payload = JSON.parse(outcome.text); } catch { /* plain text */ }
              const message = payload?.message || payload?.error?.message || outcome.text || tRef.current('error');
              const error = new Error(message);
              error.code = payload?.code || '';
              error.definite = true;
              throw error;
            }
            let snap;
            try { snap = JSON.parse(outcome.text); } catch { throw new Error(tRef.current('badResponse')); }
            try { return assertSnapshotShape(snap, sid); } catch (error) {
              throw new Error(tRef.current(error.code === 'staleResponse' ? 'staleResponse' : 'badResponse'));
            }
          }, []);

          const perform = useCallback(async (kind, body, onSuccess) => {
            if (!sessionRef.current) return;
            const busy = uiRef.current.busy;
            if (busy && kind !== 'read') return;
            if (busy === 'read' && kind === 'read' && uiRef.current.snap) return;
            if (busy === 'save' && kind === 'read') return;
            serial.current += 1;
            const generation = serial.current;
            currentController.current?.abort();
            const controller = new AbortController();
            currentController.current = controller;
            commit((state) => ({ ...state, busy: kind, error: null, notice: null }));
            try {
              const snap = await request(body || { action: 'read' }, controller.signal);
              if (!alive.current || generation !== serial.current || controller.signal.aborted) return;
              commit((state) => {
                const patch = { snap, busy: null, error: null };
                return typeof onSuccess === 'function'
                  ? { ...state, ...patch, ...onSuccess(state, snap) } : { ...state, ...patch };
              });
            } catch (error) {
              if (!alive.current || generation !== serial.current || controller.signal.aborted) return;
              commit((state) => ({
                ...state, busy: null, notice: null,
                error: { message: error?.message || String(error), code: error?.code || '' },
              }));
            } finally {
              if (currentController.current === controller) currentController.current = null;
            }
          }, [commit, request]);

          useEffect(() => {
            alive.current = true;
            return () => {
              alive.current = false;
              serial.current += 1;
              currentController.current?.abort();
              currentController.current = null;
            };
          }, []);

          useEffect(() => {
            serial.current += 1;
            currentController.current?.abort();
            currentController.current = null;
            commit((state) => (
              state.snap || state.busy || state.error || state.notice || state.draft || state.view !== 'home'
                ? {
                  snap: null, busy: null, error: null, notice: null, view: 'home', draft: null, editReturn: 'home',
                } : state));
            if (sessionId) void perform('read');
          }, [sessionId, perform, commit]);

          function globalChoices(snap, draft) {
            const list = [];
            const known = new Set();
            for (const row of snap.candidates || []) {
              if (!row || row.authorized !== true) continue;
              const key = keyOf(row);
              if (known.has(key)) continue;
              known.add(key);
              list.push({ key, provider: row.provider, model: row.model, name: row.name || row.model, stale: false });
            }
            if (draft) {
              for (const key of draft.models) {
                if (known.has(key)) continue;
                known.add(key);
                const [provider, model] = JSON.parse(key);
                list.push({ key, provider, model, name: model, stale: true });
              }
            }
            return list;
          }

          function toggleGlobal(next) {
            const state = uiRef.current;
            const snap = state.snap;
            if (!snap || state.busy || !snap.canEdit) return;
            if (next && !globalStrategyUsable(snap, snap.globalStrategy)) return;
            void perform('save', {
              action: 'global.enable', expectedGlobalRevision: globalRevisionOf(snap), enabled: Boolean(next),
            }, () => ({
              notice: tRef.current(next ? 'globalToggledOn' : 'globalToggledOff'),
            }));
          }
          function selectGlobal(id) {
            const state = uiRef.current;
            const snap = state.snap;
            if (!snap || state.busy || !snap.canEdit) return;
            void perform('save', {
              action: 'global.select', expectedGlobalRevision: globalRevisionOf(snap), id: String(id || ''),
            }, () => ({ view: 'home', draft: null, notice: null }));
          }
          function stopGlobal() {
            const state = uiRef.current;
            const snap = state.snap;
            if (!snap || !globalSelectedIdOf(snap) || state.busy || !snap.canEdit) return;
            void perform('save', {
              action: 'global.select', expectedGlobalRevision: globalRevisionOf(snap), id: '',
            }, () => ({ view: 'home', draft: null, notice: tRef.current('stopUseDone') }));
          }
          function openGlobalLibrary() {
            const state = uiRef.current;
            const snap = state.snap;
            if (!snap || state.busy || !snap.canEdit) return;
            commit((prev) => ({ ...prev, view: 'pick', draft: null, error: null, notice: null }));
          }
          function backGlobalHome() {
            commit((prev) => ({ ...prev, view: 'home', draft: null, error: null, notice: null }));
          }
          function openGlobalEditor(strategy) {
            const state = uiRef.current;
            const snap = state.snap;
            if (!snap || state.busy || !snap.canEdit) return;
            const editReturn = state.view === 'pick' ? 'pick' : 'home';
            commit((prev) => ({
              ...prev, view: 'edit', draft: globalDraftOf(strategy || null, tRef.current), editReturn,
              error: null, notice: null,
            }));
          }
          function cancelGlobalEditor() {
            commit((state) => ({
              ...state, view: state.editReturn === 'pick' ? 'pick' : 'home', draft: null, error: null,
            }));
          }
          function editGlobalField(field, value) {
            commit((state) => state.draft
              ? {
                ...state, draft: { ...state.draft, [field]: value, dirty: true },
                ...(state.error?.fields ? { error: null } : {}),
              }
              : state);
          }
          function changeGlobalType(type) {
            commit((state) => {
              const draft = state.draft;
              if (!draft || draft.type === type) return state;
              let models;
              let fixedRoute = '';
              let routingDefault = draft.routingDefault || '';
              if (type === 'fixed') {
                const key = draft.fixedRoute && draft.models.has(draft.fixedRoute) ? draft.fixedRoute
                  : draft.models.size === 1 ? [...draft.models][0] : '';
                fixedRoute = key;
                models = new Set(key ? [key] : []);
                routingDefault = '';
              } else {
                models = new Set(draft.models);
              }
              return {
                ...state, draft: { ...draft, type, models, fixedRoute, routingDefault, dirty: true },
                error: state.error?.fields ? null : state.error,
              };
            });
          }
          function chooseGlobalModel(key, checked) {
            commit((state) => {
              const draft = state.draft;
              if (!draft) return state;
              let models;
              let fixedRoute = '';
              if (draft.type === 'fixed') {
                fixedRoute = checked ? key : '';
                models = new Set(fixedRoute ? [fixedRoute] : []);
              } else {
                models = new Set(draft.models);
                if (checked) models.add(key); else models.delete(key);
              }
              const routingDefault = draft.type === 'auto' && models.has(draft.routingDefault)
                ? draft.routingDefault : '';
              return {
                ...state, draft: { ...draft, models, fixedRoute, routingDefault, dirty: true },
                error: state.error?.fields ? null : state.error,
              };
            });
          }
          function saveGlobalDraft() {
            const state = uiRef.current;
            const snap = state.snap;
            const draft = state.draft;
            if (!snap || !draft || state.busy || !snap.canEdit) return;
            const errors = validateGlobalDraft(draft, t);
            if (Object.keys(errors).length) {
              commit((prev) => ({ ...prev, error: { message: t('formError'), fields: errors } }));
              return;
            }
            const fixed = draft.type === 'fixed' ? JSON.parse(draft.fixedRoute) : ['', ''];
            const models = draft.type === 'fixed'
              ? [{ provider: fixed[0], model: fixed[1] }]
              : [...draft.models].map((key) => JSON.parse(key)).map(([provider, model]) => ({ provider, model }));
            const fallback = draft.type === 'auto' && draft.routingDefault && draft.models.has(draft.routingDefault)
              ? ((key) => {
                const [provider, model] = JSON.parse(key);
                return { provider, model };
              })(draft.routingDefault)
              : null;
            const strategy = {
              id: draft.id || newGlobalId(), name: draft.name.trim(), type: draft.type, models,
              fixedProvider: fixed[0], fixedModel: fixed[1],
              strategyText: draft.type === 'auto' ? draft.strategyText : '',
              ...(fallback ? { routingDefault: fallback } : {}),
              version: Number.isSafeInteger(draft.version) && draft.version > 0 ? draft.version : 1,
              enabled: true,
            };
            const returnView = state.editReturn === 'home' ? 'home' : 'pick';
            void perform('save', {
              action: 'global.strategy.save', expectedGlobalRevision: globalRevisionOf(snap), strategy,
            }, () => ({ view: returnView, draft: null, notice: tRef.current('globalSaved') }));
          }
          function deleteGlobalDraft() {
            const state = uiRef.current;
            const snap = state.snap;
            const draft = state.draft;
            if (!snap || !draft || !draft.id || state.busy || !snap.canEdit) return;
            if (!window.confirm(fmt(t('deleteConfirm'), { name: draft.name }))) return;
            const name = draft.name;
            const returnView = state.editReturn === 'home' ? 'home' : 'pick';
            void perform('save', {
              action: 'global.strategy.delete', expectedGlobalRevision: globalRevisionOf(snap), id: draft.id,
            }, () => ({
              view: returnView, draft: null, notice: fmt(tRef.current('deletedNotice'), { name }),
            }));
          }

          const snap = ui.snap;
          const busyKind = ui.busy;
          const busy = Boolean(busyKind);
          const packageVersion = snap && typeof snap.version === 'string' ? snap.version : '';
          const packageRepository = snap && typeof snap.repository === 'string' ? snap.repository : '';
          const packageRepoName = repoName(packageRepository);
          const header = h('header', null,
            h('div', { className: 'lezsp-title-row lezsp-global-head' },
              h('h1', null, t('title')),
              h('span', { className: 'lezsp-badge' }, t('globalTag')),
              packageVersion
                ? h('span', {
                  className: 'lezsp-badge lezsp-version-badge',
                  'aria-label': fmt(t('versionLabel'), { version: packageVersion }),
                }, packageVersion)
                : null,
              packageRepoName
                ? h('a', {
                  className: 'lezsp-badge lezsp-repo-link', href: packageRepository, target: '_blank', rel: 'noopener noreferrer',
                  'aria-label': fmt(t('repoLinkLabel'), { repo: packageRepoName }),
                }, t('repoLink'))
                : null),
            busyKind ? h('div', { className: 'lezsp-between lezsp-row lezsp-busy-row' },
              h('span', { className: 'lezsp-session-chip', role: 'status', 'aria-live': 'polite' },
                t(busyKind === 'read' ? 'loading' : 'saving'))) : null);
          const button = (label, handler, options = {}) => h('button', {
            type: 'button', onClick: handler, disabled: options.disabled, className: options.className,
            title: options.title, 'aria-label': options.aria || label,
          }, label);
          const switchControl = (suffix, checked, disabled, aria, onChange) => h('label', { className: 'lezsp-switch' },
            h('input', {
              id: idFor(suffix), type: 'checkbox', role: 'switch', className: 'lezsp-switch-input',
              checked, disabled, 'aria-label': aria,
              onChange: (event) => onChange(event.target.checked),
            }),
            h('span', { className: 'lezsp-switch-track', 'aria-hidden': true }));
          const errorBlock = ui.error && !ui.error.fields ? h('div', { className: 'lezsp-banner err', role: 'alert' },
            h('p', null, `${t('error')}: ${ui.error.message}`),
            h('div', { className: 'lezsp-actions' },
              h('button', { type: 'button', disabled: busy, onClick: () => void perform('read') },
                t(snap ? 'refresh' : 'retry')))) : null;
          const noticeBlock = ui.notice ? h('div', { className: 'lezsp-banner', role: 'status' }, ui.notice) : null;
          if (!sessionId) {
            return h('div', { className: 'lezsp lezsp-global', role: 'region', 'aria-label': t('globalPanelLabel') },
              h('style', null, CSS), header, h('p', { className: 'lezsp-sub' }, t('globalIntro')),
              h('div', { className: 'lezsp-banner', role: 'status' }, t('globalNeedSession')));
          }
          let body;
          if (!snap) {
            body = h(React.Fragment, null, errorBlock,
              h('div', { className: 'lezsp-banner' }, h('p', null, busy ? t('loading') : t('noSnapshot'))));
          } else {
            const strategies = globalStrategiesOf(snap);
            const strategy = snap.globalStrategy || null;
            const selectedId = globalSelectedIdOf(snap);
            const enabled = globalEnabledOf(snap);
            const usable = globalStrategyUsable(snap, strategy);
            const editable = Boolean(snap.canEdit) && !busy;
            const authorized = (snap.candidates || []).filter((row) => row && row.authorized === true).length;
            const modelsText = strategy
              ? ((strategy.models || []).map((route) => route && route.model).filter(Boolean).join(' · ')
                || t('noModelsSelected'))
              : '';
            const readOnlyBlock = !snap.canEdit ? h('div', { className: 'lezsp-banner' }, t('readOnly')) : null;
            if (ui.view === 'edit' && ui.draft) {
              const errors = ui.error && ui.error.fields ? ui.error.fields : {};
              body = h(React.Fragment, null, errorBlock, noticeBlock, readOnlyBlock,
                h(GlobalStrategyEditor, {
                  t, draft: ui.draft, errors, editable, busy, choices: globalChoices(snap, ui.draft), idFor,
                  onField: editGlobalField, onType: changeGlobalType, onChoose: chooseGlobalModel,
                  onSave: saveGlobalDraft, onCancel: cancelGlobalEditor, onDelete: deleteGlobalDraft,
                }));
            } else if (ui.view === 'pick') {
              // F-76: the named global library. The row is the pick action and
              // reuses the session pick list's selected highlight; the active
              // wording is deliberately not shown because the library switch
              // is the only thing that decides whether this layer takes part.
              const rows = strategies.map((entry) => {
                const selected = selectedId === entry.id;
                const typeText = entry.type === 'fixed' ? t('typeFixed') : t('typeAuto');
                const names = (entry.models || []).map((route) => route && route.model).filter(Boolean)
                  .join(t('listSeparator')) || t('noModelsSelected');
                return h('section', { key: entry.id, className: `lezsp-pick-row${selected ? ' on' : ''}` },
                  h('button', {
                    type: 'button', className: `lezsp-pick-entry${selected ? ' on' : ''}`,
                    onClick: () => selectGlobal(entry.id), disabled: !editable, 'aria-pressed': selected,
                  },
                    h('span', { className: `lezsp-pick-mark${selected ? ' on' : ''}`, 'aria-hidden': true },
                      selected ? h('span', { className: 'lezsp-check' }) : null),
                    h('span', { className: 'lezsp-pick-body' },
                      h('span', { className: 'lezsp-pick-name' }, entry.name,
                        selected ? h('span', { className: 'lezsp-chip' }, t('chipPicked')) : null),
                      h('span', { className: 'lezsp-muted' }, `${typeText} · ${names}`))),
                  button(t('edit'), () => openGlobalEditor(entry), {
                    disabled: !editable, className: 'lezsp-small', aria: fmt(t('editLabel'), { name: entry.name }),
                  }));
              });
              body = h(React.Fragment, null, errorBlock, noticeBlock, readOnlyBlock,
                h('div', { className: 'lezsp-row' },
                  button(t('backPick'), backGlobalHome, { className: 'lezsp-link' })),
                h('div', { className: 'lezsp-section-head' },
                  h('h2', { tabIndex: -1 }, t('globalLibraryTitle')),
                  button(t('newStrategy'), () => openGlobalEditor(null), {
                    className: 'lezsp-small lezsp-primary', disabled: !editable,
                  })),
                strategies.length ? h('div', { className: 'lezsp-stack' }, rows)
                  : h('div', { className: 'lezsp-empty' }, t('pickEmpty')));
            } else {
              body = h(React.Fragment, null, errorBlock, noticeBlock, readOnlyBlock,
                h('section', { className: 'lezsp-switch-row' },
                  h('div', { className: 'lezsp-between lezsp-row' },
                    h('div', { className: 'lezsp-stack' },
                      h('h3', null, t('globalEnableTitle')),
                      h('p', { className: 'lezsp-muted' }, t('globalEnableHint')),
                      usable ? null : h('p', { className: 'lezsp-muted' }, t('globalEnableFirstHint'))),
                    switchControl('globalToggle', enabled, !editable || !usable,
                      t('globalEnableTitle'), toggleGlobal))),
                h('section', { className: 'lezsp-scope-row' },
                  h('div', { className: 'lezsp-between lezsp-row' },
                    h('div', { className: 'lezsp-stack' },
                      h('h3', null, t('globalStatusTitle')),
                      strategy
                        ? h('p', { className: 'lezsp-value' },
                          h('span', { className: 'lezsp-value-name' }, strategy.name),
                          h('span', { className: 'lezsp-value-models' }, modelsText),
                          enabled ? null : h('span', { className: 'lezsp-muted' }, t('scopeNotEnabled')))
                        : h('p', { className: 'lezsp-muted' }, t('globalUnconfigured'))),
                    h('div', { className: 'lezsp-row-actions' },
                      strategy ? button(t('stopUse'), stopGlobal, {
                        className: 'lezsp-quiet', disabled: !editable, title: t('globalStopHint'),
                      }) : null,
                      button(strategy ? t('pickChange') : t('pickChoose'), openGlobalLibrary,
                        { className: 'lezsp-small' + (strategy ? '' : ' lezsp-primary'), disabled: !editable }),
                      button(t('globalLibraryTitle'), openGlobalLibrary, {
                        className: 'lezsp-small', disabled: !editable, title: t('globalConfigure'),
                      })))),
                h('section', { className: 'lezsp-switch-row' },
                  h('div', { className: 'lezsp-between lezsp-row' },
                    h('div', { className: 'lezsp-stack' },
                      h('h3', null, t('globalCandidateTitle')),
                      h('p', { className: 'lezsp-muted' },
                        enabled ? t('globalCandidateIntro') : t('globalCandidateOff'))),
                    h('span', { className: 'lezsp-badge' },
                      fmt(t('globalAuthorizedCount'), { count: authorized })))));
            }
          }
          return h('div', {
            className: 'lezsp lezsp-global', role: 'region', 'aria-label': t('globalPanelLabel'), 'aria-busy': busy,
          },
            h('style', null, CSS), header, h('p', { className: 'lezsp-sub' }, t('globalIntro')), body);
        }

        function PolicyTab(props) {
          const { tab } = props.useTabInfo();
          return h(PolicySession, { key: props.sessionId, sessionId: props.sessionId, t: props.t, visible: tab.visible, tabSignal: tab.signal });
        }
        function HeaderButton({ sessionId, t }) {
          const [error, setError] = useState('');
          return h('span', { className: 'lezsp-header' }, h('style', null, CSS),
            h('button', { type: 'button', title: t('open'), 'aria-label': t('open'), disabled: !sessionId, onClick: () => {
              try { ctx.sidebarRight.openTab(KIND); setError(''); } catch (failure) { setError(failure?.message || String(failure)); }
            } }, h(PolicyIcon, { size: 18 })),
            error ? h('span', { role: 'alert', title: error }, error) : null);
        }
        ctx.effect(() => ctx.sidebarRightTabs.register({
          id: ID, kind: KIND, title: () => translate('title'), keepMounted: true,
          guide: [{ id: 'session-policy', order: 45, title: () => translate('title'), description: () => translate('description'), icon: PolicyIcon }],
        }), `${ID}: tab type and native guide card`);
        ctx.effect(() => ctx.slots.inject('sidebar.right.pane.tab', () => ctx.slots.register({
          name: 'sidebar.right.pane.tab', key: ID, locale: NS,
        }, PolicyTab)), `${ID}: policy tab body`);
        ctx.effect(() => ctx.slots.inject('conversation.session.header.utilities', () => ctx.slots.register({
          name: 'conversation.session.header.utilities', id: ID, order: 45, locale: NS,
        }, HeaderButton)), `${ID}: session header opener`);
        // F-76: the paired global panel registration: the main page and its
        // sidebar row share one stable id; the row sits after code review (20).
        ctx.effect(() => ctx.slots.inject('main', () => ctx.slots.register({
          name: 'main', key: GLOBAL_PANEL_ID, locale: NS,
        }, GlobalPolicyPage)), `${ID}: global policy panel`);
        ctx.effect(() => ctx.slots.inject('sidebar.panellist', () => ctx.slots.register({
          name: 'sidebar.panellist', id: GLOBAL_PANEL_ID, order: 30, locale: NS,
          label: () => translate('globalPanelLabel'),
        }, GlobalPolicyIcon)), `${ID}: global panel sidebar entry`);
      },
    };
  },
});
