# 路线图

更新日期：2026-12-11（以 `main` 分支代码为准重新核对；开发库旧路书的结论已被代码推翻处见 §5）。

本文件回答两个问题：**现在代码里有什么**、**还欠什么**。每条状态都对应可在仓库中查到的证据（源码标记、测试用例、发布记录），不引用开发库台账或内部证据。

阶段不是软件版本号，也不是实施授权。截至 2026-12-14 的实际状态：GitHub Release 与 npm `latest` 均为 `0.5.2`；`0.5.3` 已在开发线上完成修复、实机验证与构建，发布由负责人执行。发布记录见[发布规范](RELEASE.md)。

## 1. 当前结论

核心链路（面板配置 → 策略注入 → 委派 → 实际模型回读）已实现并发布。**当前瓶颈是真实 GUI 目视验收，不是开发。**

| 范围 | 状态 | 依据 |
|---|---|---|
| 面板配置 → 注入 → 委派 → 实际响应回读 | 已实现 | `index.js` 的 `delegate_with_policy`、`subagent_policy`；执行证据区分 `assistant/message` 与 `request/header` |
| 自动化回归 | 通过 | 以本次运行为准，不写死总数，见 [测试路书](TESTING.md)；跳过项取决于环境（Windows 符号链接、缺 Bash 时的动态发布模拟） |
| 契约自查与语法门禁 | 通过 | `npm run check`、`npm run check:contract` |
| 宿主兼容声明 | 已对齐 | `engines.dsh: ^0.2.2-rc.1 \|\| ^0.3.0-rc.1`、`engines.node: ^24.22.3 \|\| >=26.13.1`；`0.2.3-alpha.4` 与 `0.3.0-rc.1` 均已实机验证（后者见 F‑75），区间同时覆盖 `0.3.1-rc.1` |
| 真实 GUI 目视验收 | **多项未做** | 见 §3 |
| 深度/存活超限、策略版本切换等真实场景 | 暂缓 | 保留单测结论，不写成真实验证通过 |

## 2. 代码中已实现的功能

以下每项都能在 `main` 的源码中查到对应标记，多数另有行为测试。**「已实现」不等于「已目视验收」。**

| 编号 | 功能 | 代码位置 | 测试 |
|---|---|---|---|
| F-50 | 候选不可用时标记并沉底，刷新不删除 | `index.js` `pool.sync` | `host.test.js` |
| F-52 | 预设能力卡随包发布并自动填充空白条目 | `presets/capability-cards.json`、`management.js` `buildPresetIndex` / `resolveEntrySource` | `host.test.js`、`management.test.js`、`client.test.js` |
| F-74 | 策略默认配置：新建策略按类型预填内置模板（固定目标留空、自选候选取池中已授权且可用者、兜底留空） | `client.js` 纯函数块 `STRATEGY_TEMPLATES`、`strategyDraftOf`、`switchType` | `client.test.js` |
| F-75 | 本地后端声明两代兼容：`continuable: true`（DSH `0.3.0-rc.1`）与 `prepareContinuable()`（`0.2.x`）都接受 | `index.js` `delegate_with_policy` 的后端能力判定 | `host.test.js`（4 项）、`lifecycle.test.js`（区间逐段求值） |
| F-77 | 导出的 CHANGELOG 必须保留上一版：`HISTORY_SECTIONS` 漏同步会让刚发布的版本整段消失 | `scripts/export-public.mjs` `HISTORY_SECTIONS` | `export.test.js` |
| F-54 | 路由模块：LLM 按任务、规则与能力卡选模型，选不出用默认模型 | `index.js` `judge` / `autoSelection`；`policy.js` `routingDefault` | `host.test.js`（5 项）、`client.test.js` |
| F-56 | 新建策略按类型预填默认名（固-N / 灵-N） | `client.js` `namePrefixFixed` / `namePrefixAuto` | `client.test.js` |
| F-57 | 模型池按 provider 分组 | `client.js` `poolGroupCount`、`.lezsp-pool-group` | `client.test.js` |
| F-58 | 项目级作用域：按注册工作区路径判定 | `management.js` `resolveProjectScope`、`index.js` `effectiveScope` | `host.test.js` |
| F-59 | 池保存不再被启用中策略的引用阻塞 | `management.js` `recomputeActiveAfterPoolSave` / `applyPoolRemovalOutcome` | `host.test.js`、`client.test.js` |
| F-61 | 工作区共享模型池与能力卡 | `index.js` `pools` 表 | `host.test.js` |
| F-62 | 恢复某模型的默认能力卡 | `index.js` `pool.preset`、`management.js` `restorePresetCard` | `host.test.js`、`client.test.js` |
| F-63 | 池外候选也可保存能力卡 | `management.js` 卡片独立集合 | `client.test.js` |
| F-64 | 看到宿主实时列表不扩大种子会话的授权 | `index.js` `liveRootSession` | `host.test.js` |
| F-66 | 工作区共享策略库 + 会话/项目双指针 + 插件开关 | `index.js` `scope.save` / `scope.pick` / `plugin.toggle` | `host.test.js`（多项） |
| F-67 | 生效中/已选用/未选用三态视觉区分，首页「停用」 | `client.js` `resultCap` / `chipOn` / `chipPicked` / `stopUse` | `client.test.js`（多项） |
| F-69 | 释放某一层的选用 | `client.js` 停用动作 | `client.test.js` |
| F-71 | 重新校验模型可用性（不改池与版本） | `index.js` `pool.sync`、`client.js` `poolRecheck` | `client.test.js` |
| F-72 | 宿主契约适配：投影句柄、稳定冲突码、参数先校验 | `index.js` `await ctx.sessionProjections.register` | `host.test.js`、`lifecycle.test.js` |
| F-73 | 面板文案跟随活动语言，不匹配中文句子 | `client.js`、`index.js` `evidenceKind` | `client.test.js` |

### 2.1 能力卡与策略语义的三条边界

写在这里是因为它们决定了「能力卡文案能保证什么」：

- **能力卡文案是给路由判定器的建议，不是代码强制的能力门禁**。`index.js` 的 `autoSelection` 对候选只复核「精确路由合法 + 发起瞬间已授权 + 可用」，不读 `limitations` 文本；兜底模型同理。文案里的「不选 / 不派」是判定依据，不是宿主拦截。
- **别名只决定填哪张卡**。`buildPresetIndex` 只按 `route.model` 匹配（`modelId` 优先、显示名回退、同名歧义不命中），不改实际调用的 `provider/model`。
- **`reviewAliases` 是维护者复核记录，当前不参与匹配**：`readPresetCards` 不搬入该字段，`buildPresetIndex` 也不读它。它保留在预设文件里，用来记录「为什么某个名字只作显示参考」这类裁决。

预设卡文案在 2026-12-11 做过一次精确化（F-52 的内容更新，非新特性）：9 张卡的「擅长」改写为可判别的任务入口与预期交付物，「限制」改写为会影响委派的排除条件，别名与来源链接未动。

## 3. 还欠什么

### 3.1 真实 GUI 目视验收（主要欠账）

最近一次采集记录在[目视基线](../test/VISUAL-BASELINE.md)：含采集时的插件与宿主版本、实测对比度，以及按代码位置给出的复验触发条件。合成测试与原型不能替代目视核对。

据该基线，以下项**仍未**在真实界面上逐项目视确认：

| 项 | 待确认内容 | 复验前置条件 |
|---|---|---|
| F-54 | 洞察页的判定来源标注 | 一次不传 provider/model 的真实委派 |
| F-74 | 新建策略按类型的预填结果、类型切换不静默择首、空候选提示 | 装入含该实现的构建，在真实面板走一遍新建与切换 |

F-52、F-56、F-57、F-58、F-59、F-61、F-66、F-67、F-71 的界面表现已确认（F-56、F-59 在独立受控实例上用本地构建复验，其余见该基线）；F-67 的次要文字浅色对比度 3.42:1 仍低于 AA 4.5:1，是遗留项而非回归。

F-52 的预设卡**文案**在 2026-12-11 精确化：卡片命中、来源标记与「恢复默认能力卡」的行为不变，但面板上显示的文案随之改变，需按[目视基线](../test/VISUAL-BASELINE.md) §5 的对应行复验显示效果。

### 3.2 实测样本不足

| 项 | 现状 |
|---|---|
| F-53 选择策略遵循性 | 仅有小样本首轮记录（3 次真实委派、非盲测）。结论应按「样本不足」对待，需扩大样本并覆盖不同说明写法、候选子集大小、插件工具与原生入口的对照 |

### 3.3 暂缓（需你决定是否恢复）

深度与存活上限的真实超限场景、策略版本切换与旧子任务绑定、保存期间创建、宿主撤销授权后的真实拒绝、bundle 卸载后重新启用的完整回退。这些保留单测结论，**不因已发布而当作通过**。

### 3.4 远期候选（不是前置条件）

- 能力卡的界面导入/导出（当前只有格式定义，界面未实现）。
- 外部 ACP/CLI 后端覆盖与跨后端容量预留：需先有公开稳定接口。

### 3.5 0.6.0 计划：全局模型策略（F‑76，设计稿；首片只落了存储契约）

**要解决的问题**：现在只有两层作用域，都绑在工作区上。`index.js` 的 `projectScopeFor` 在会话没有工作目录或不属于任何已注册工作区时返回 `available: false`，此时链路直接落到宿主默认——离开工作区的会话没有任何可配置的策略。全局层补的就是这个空档：一条跨工作区、跨 profile 都生效的兜底策略。

**解析优先级**（扩展 `index.js` 的 `recordFor`）：插件开关关闭 → 宿主；否则「会话 → 项目 → 全局 → 宿主」。任一层策略不存在或不可运行就顺延下一层，指针本身不回写，与现有语义一致。

**数据模型**：全局层**不能**指向工作区策略。策略库按工作区隔离（`pools` 表键为 `ws-<hash>`，见 `projectKey`），全局层没有可指向的库，因此全局记录**自带策略内容**：

```text
domain.global = { revision, default, globalStrategy? }
globalStrategy = { id, name, type, models[], fixedProvider, fixedModel,
                   strategyText, routingDefault?, version }
```

它与既有 `default`（`strategy.default` / `default.clear` 维护的「新会话默认」）**并列但语义不同**：`default` 只决定新会话出生时的一次性快照；全局策略是每次委派在会话层与项目层都没有可用策略时的兜底层。两者不合并。

**实施硬约束（已核实）**：`domain.global.set` 目前是整体覆盖——`strategy.default` 写 `{revision, default}`，`default.clear` 写 `{revision, default:null}`。加字段前必须改成「读旧记录 → 展开 → 只改自己的字段」，否则设置或清除新会话默认会把全局策略抹掉。这条要有独立的行为断言，不能只靠读取时兜底。

**候选来源：对「模型池是唯一来源」的明确例外**。模型池仍是会话层与项目层的唯一来源；全局层跨工作区，不能依赖任何一个工作区的池，因此改以**宿主对当前会话的实时授权**为界（`hostAuth(agent).routes`，不是 `officialRoutes`——后者不反映会话级固化快照），委派前照旧复核「精确路由合法 + 发起瞬间已授权 + 可用」，选不出就顺延到宿主。这条例外必须同时写进 README 与面板，否则会被理解成池失效。副作用要如实说明：工作区池里没有、但宿主已授权的模型，可以经由全局层生效；这正是「跨工作区兜底」换来的代价。

**入口 2（本插件内，一期先做）**：策略首页在「项目」行下方加「全局」行，与「项目」同构——点行进列表、在列表里选用即生效、可「停用」；「生效中」标记只在全局真正决定本次委派时出现，不能只因为它是全局层就常亮。

**入口 1（宿主设置内，需先解决槽位）**：目标位置是「设置 → 子智能体」页「子智能体默认模型」下拉右侧的「策略配置」。`0.3.0-rc.1` 实测结论：

- 该页是插件管理卡片 `SubagentCard`（`PropsRuntime<'plugins.item'>` + `InjectFace<SubagentCardFace>`），`SubagentCardFace` 是它自己的控制器 face，**没有对第三方开放的 single/list 子槽位**；
- 公开扩展点是 `settings.section`：`scope.slots.register({ name:'settings.section', id, order, label, inject, children })`，可带 `single`/`list` 子槽位（宿主自己的 `settings.remoteConnection.extensions` 就是 `list`）。

所以「下拉旁内联按钮」当前**没有公开槽位**。一期可行：

- **方案 A**：注册 `settings.section`（id 建议 `subagent-policy`，`order` 紧随子智能体卡片，标签「策略配置」），在设置导航里与「子智能体」相邻，点进去直接是全局策略配置页；
- **方案 B**：向宿主提特性请求，请其在模型选择区开放 `settings.subagent.modelSelection.after` 一类槽位；提供后把同一组件挂过去，两处共享状态。

明确不做：改宿主安装文件、注入 DOM、劫持宿主组件。

**接口与动作**：新增 `global.save` / `global.clear` / `global.pick` / `global.preview`（或让 `scope.pick` 接受 `scope:'global'`），沿用 `expectedGlobalRevision` 做版本冲突，失败文案沿用现有中文风格；`inject` 已含 `slots`，入口 1 不新增依赖。

**切片边界（2026-12-14 评审后收窄）**：

- **首片只落内部契约**：`management.js` 的 `readGlobalStrategy` / `globalLibraryView`、`domain.global` 写入的保字段修复（`setDefault` / `clearDefault` 目前整体覆盖，会抹掉 `globalStrategy`）、快照里的只读投影 `scope.global`。**不开放写动作、不加 `source:'global'`、不动解析链、不动面板**。理由：链路未接就开放写动作，会造出「保存成功但永不生效」的死状态；面板守卫当前拒绝未知 `source`，先加值会让整页读不出来。
- **下一片（必须同期做，否则只是半成品）**：解析链插入全局层 + 两个写动作 + `client.js` 的 `source` 白名单与两处两层写路径 + 「生效中」标识。顾问指出的具体波及点（行号会漂，按函数名找）：`client.js` 快照守卫里对 `source` 的枚举、`managementEditTarget` 在无显式目标时默认归 `session`、以及全局版本不能污染会话/工作区的保存校验。全局层要有稳定的 `sourceKey`、单调版本，并保留 `sessionRevision`。
- **并发**：`domain.global` 的所有写入共用同一个 `enqueue`，在队内重读记录、比对同一 `revision`、展开后递增即可，不需要双 CAS。代价是不同字段的写入也会互相冲突——这个代价可以接受，写清楚比隐藏好。

**首片已落地（2026-12-14，分支 `feat/f76-global-layer`）**：

- `management.js`：`readGlobalStrategy`（拒绝跟随类型，含 `legacy` 标记的也拒）与 `globalLibraryView`（授权路由映射为候选，不可运行返回 `null`；候选条目只标授权、不标可用）。
- `index.js`：`setDefault` / `clearDefault` 改为展开旧记录再改字段，这是真缺陷修复——此前整体覆盖会抹掉将来写入的 `globalStrategy`；快照新增只读投影 `scope.global`（`enabled`/`name`/`type`/`version`/`revision`），脏记录读成「没有全局层」而不是让快照失败。
- 行为断言 8 条：保字段两条（新增默认 / 清除默认各一条，已验证把展开写回退成整体覆盖会让它们转红）、两字段共存、投影与未配置、脏记录不打断快照、读取拒绝、候选投影与不可运行。
- **尚未生效**：没有写动作、没有 `source:'global'`、解析链与面板都没动，所以 `scope.global` 目前恒为 `null`（除非记录由其他构建写入）。

**验收方式**：

- 行为断言：优先级顺延、全局层不可运行时回落宿主且不改写指针、全局记录 revision 冲突、`default` 与 `globalStrategy` 互不覆盖、插件开关关闭时全局层不生效；
- 目视项：三行作用域布局、「生效中」只在真正决定时出现、设置页「策略配置」入口可达；
- 真实委派回读：全局生效时洞察页显示的实际响应模型。

**实施前待你决定**：

1. 全局层是否也要求候选在工作区池内（**已决定：不要求**，以宿主对当前会话的授权为界，README 写明例外与副作用）。
2. 入口 1 一期是否接受「设置里相邻分区」而非下拉旁内联按钮。
3. 全局是「一条策略 + 启用/停用」还是「多条命名策略 + 一个启用指针」（建议前者，语义最简单）。
4. 全局策略是否自带 `limits`（深度/并发），还是只借用宿主上限。

## 4. 长期边界

不做：按型号名称推断能力并自动排名、静默模型回退、Agent 自行启用或扩大授权、替换官方工具或改写冻结参数。没有证据不宣称「全局管控」或「零副作用」。

## 5. 维护约定

新增功能先在本文件登记编号与验收方式，再实施。UI 变更先出原型确认，再改运行代码。发布走 `docs/RELEASE.md`，回归走 `docs/TESTING.md`。本文件只写能在仓库中查证的事实，不复制开发库台账。
