# 路线图

更新日期：2026-12-28（`0.7.1` 已发布：修复 DSH 0.4.0 上的项目层匹配；`0.7.0` 适配 DSH `0.4.0-rc.1`；`0.6.0` 的全局模型策略与多条命名全局策略结论不变）。

本文件回答两个问题：**现在代码里有什么**、**还欠什么**。每条状态都对应可在仓库中查到的证据（源码标记、测试用例、发布记录），不引用开发库台账或内部证据。

阶段不是软件版本号，也不是实施授权。截至 2026-12-28：`0.7.1` 已发布——GitHub Release `v0.7.1` 指向 `release/0.7.x` 的清洗提交 `da8cb1b`；`0.7.0` 的 GitHub Release `v0.7.0` 指向 `2cab593`；`0.6.0` 的 GitHub Release `v0.6.0` 指向 `release/0.6.x` 的清洗提交 `d3fc8db`；各版本的 npm 侧均由负责人发布，以 registry 与 GitHub Release、Git 标签的实际回读为准。见[发布规范](RELEASE.md)。

## 1. 当前结论

核心链路（面板配置 → 策略注入 → 委派 → 实际模型回读）已实现并发布。**当前瓶颈是真实 GUI 目视验收，不是开发。**

| 范围 | 状态 | 依据 |
|---|---|---|
| 面板配置 → 注入 → 委派 → 实际响应回读 | 已实现 | `index.js` 的 `delegate_with_policy`、`subagent_policy`；执行证据区分 `assistant/message` 与 `request/header` |
| 自动化回归 | 通过 | 以本次运行为准，不写死总数，见 [测试路书](TESTING.md)；跳过项取决于环境（Windows 符号链接、缺 Bash 时的动态发布模拟） |
| 契约自查与语法门禁 | 通过 | `npm run check`、`npm run check:contract` |
| 宿主兼容声明 | 已对齐 | `engines.dsh: ^0.2.2-rc.1 \|\| ^0.3.0-rc.1 \|\| ^0.4.0-rc.1`、`engines.node: ^24.22.3 \|\| >=26.13.1`；`0.2.3-alpha.4` 与 `0.3.0-rc.1` 均已实机验证（后者见 F‑75）；`0.6.0` 支持 `0.3.0-rc.2`（独立 Web 0.3.0-rc.2 实例已实机验证）；`0.7.0` 支持 `0.4.0-rc.1`（独立 Web 0.4.0-rc.1 实例已验证界面与委派，见 §3.6）；`0.7.1` 修复 0.4.0 上的项目层匹配（见 §3.7）；`includePrerelease` 区间同时覆盖 `0.3.1-rc.1` |
| 真实 GUI 目视验收 | **部分完成**：F‑76 已完成，F‑54、F‑74 仍待做 | 见 §3；F‑76 记录见 [目视基线](../test/VISUAL-BASELINE.md) §7、§8 |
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
| F-76 | 全局模型策略：第三个作用域层，跨工作区兜底；多条命名全局策略（`strategies[]` + `activeStrategyId` + 独立 `enabled`）；候选直接引用宿主放行；左侧全局面板入口、全局策略库与全局策略编辑器 | `management.js` / `index.js` / `client.js`（`0.6.0`） | `host.test.js`、`client.test.js` 的 F‑76 用例 |
| F-54 | 路由模块：LLM 按任务、规则与能力卡选模型，选不出用默认模型 | `index.js` `judge` / `autoSelection`；`policy.js` `routingDefault` | `host.test.js`（5 项）、`client.test.js` |
| F-56 | 新建策略按类型预填默认名（固-N / 灵-N） | `client.js` `namePrefixFixed` / `namePrefixAuto` | `client.test.js` |
| F-57 | 模型池按 provider 分组 | `client.js` `poolGroupCount`、`.lezsp-pool-group` | `client.test.js` |
| F-58 | 项目级作用域：按注册工作区路径判定；DSH 0.4.0 的目录改由工作区默认环境提供 | `management.js` `resolveProjectScope`、`index.js` `workspaceList` / `effectiveScope` | `host.test.js`（含 0.4.0 形状 2 项） |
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

F‑76 的全局策略页、全局策略库、全局策略编辑器、左侧全局面板入口与全局生效时的真实委派回读已于 2026-12-15 在独立 Web 0.3.0-rc.2 实例确认（见 `test/VISUAL-BASELINE.md` §7、§8）。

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

### 3.5 0.6.0：全局模型策略（F‑76，已发布）

`0.6.0` 在会话与项目两个工作区层之外加入第三个作用域层「全局模型策略」，用于跨工作区兜底。

**已实现（0.6.0 口径）**：

- **解析顺序**：插件开关 → 会话 → 项目 → 全局 → 宿主；任一层策略不存在或不可运行即顺延到下一层，指针不回写。插件开关关闭时直接交给宿主；仅关闭「启用全局」时只剩会话与项目两层。
- **自带策略库**：全局层不指向按工作区隔离的策略库；可保存多条命名策略于 `domain.global.strategies[]`，用 `activeStrategyId` 选用其中一条，并有一个独立启用开关 `domain.global.enabled`；与「新会话默认」（`domain.global.default`）并列存储，互不覆盖。早期单条 `globalStrategy` 记录只读映射，首次写入时迁移。
- **候选来源（明确例外）**：全局层不读取任何工作区模型池，候选直接引用宿主放行的模型池；宿主已放行但不在工作区池内的模型可以经全局层生效。工作区层仍以模型池为唯一来源，模型池页不包含全局内容。
- **入口与编辑器**：左侧全局面板列（与「插件」同列）的「子智能体策略」，点击后在中央区整屏展开；页内三行：启用全局、全局策略生效状态、候选模型（引用宿主放行）。由生效状态行进入「全局策略库」列表（多条命名策略的新建、编辑、删除、选用；选中行沿用原选用列表的高亮样式）与全局策略编辑器（与工作区策略编辑器同构）；全局页不显示「生效中」。
- **宿主兼容**：支持 DSH `0.3.0-rc.2`；`engines.dsh` 仍为 `^0.2.2-rc.1 || ^0.3.0-rc.1`，`includePrerelease` 求值覆盖该版本。已在独立 Web 0.3.0-rc.2 实例完成界面与委派验证（见 `test/VISUAL-BASELINE.md` §7、§8）。

**未做 / 不在本版范围**：

- 全局策略自带 limits（深度/并发），当前仍只受宿主上限约束；
- 早期设计稿中的设置页内联/相邻分区入口未采用，本版入口为左侧全局面板列（「子智能体模型策略」）。

**已复验（2026-12-15，独立 Web 0.3.0-rc.2 实例）**：全局策略页、全局策略库、全局策略编辑器、左侧全局面板入口；多条命名策略的新建、选用、删除与启用开关；全局生效时的真实委派及洞察回读（实际响应 `opencode-go/deepseek-v4.1-flash`，证据 `assistant/message`）。记录见 `test/VISUAL-BASELINE.md` §7、§8。

README 中三张全局界面图（全局策略页、全局策略库、全局策略编辑器）为 Web 0.3.0-rc.2 实例实拍。发布记录见 [RELEASE.md](RELEASE.md) 的「0.6.0 发布记录」。

### 3.6 0.7.0：DSH `0.4.0-rc.1` 适配（已发布）

本版只扩展宿主兼容声明，运行代码、存储格式与界面均未改动。

- **问题**：DSH `0.4.0-rc.1` 上，`engines.dsh` 只到 `^0.3.0-rc.1` 的 0.6.0 被宿主以版本不兼容拒载。
- **接口核对**：按宿主升级指南 `v0.3.0-rc.3` 至 `v0.4.0-alpha.3` 逐项对照，并对照 `0.4.0-rc.1` 安装内的接口定义，确认本插件用到的宿主服务、事件与界面槽位全部存在、形状一致。其中「Cordis 关联服务键名改用冒号」一条，本插件保留点号写法 `remote.commands`：`0.4.0-rc.1` 仍接受，`0.2.x` 与 `0.3.x` 的既有验证结论不变。
- **验证**：在独立 Web 0.4.0-rc.1 实例上确认左侧入口、全局策略页、会话策略面板与洞察页，并完成一次真实委派及实际响应模型回读，见 `test/VISUAL-BASELINE.md` §9。
- **未做**：全局策略库的增删切换、启用开关、项目层与会话层交接未在 0.4.0-rc.1 上重新点验，沿用自动化测试与 0.3.0-rc.2 上的结论；`0.4.0` 正式版发布后需按新的升级指南再核对一次。

### 3.7 0.7.1：修复 DSH `0.4.0` 上的项目层策略匹配（已发布）

`0.7.0` 的适配核对只确认了宿主接口存在，没有覆盖 `Workspace` 实体字段的变化：DSH `0.4.0` 把工作区目录从 `Workspace.path` 移入默认环境（`Workspace.defaultEnvironmentId` + `registry.environments.mainDirectory`）。插件按 `workspace.path` 过滤工作区时把每个工作区都丢弃，项目层在 `0.4.0` 上始终提示「本会话不属于任何已注册工作区」。

- **修复**：`index.js` `workspaceList` 同时接受两种形状——有 `path` 直接用（0.2.x/0.3.x），没有则调用 `registry.environments.mainDirectory(workspace.defaultEnvironmentId)` 读取目录（0.4.0）；环境读不出时丢弃该工作区，不猜测目录。宿主存储该目录时已做 `realpath`，与插件对会话 `cwd` 的规范化一致。
- **已保存数据**：项目记录按工作区 ID 的 sha256 寻址，与目录无关。本机 4 个已保存项目记录的工作区 ID 与 `environments` 表中的主目录一一对应，修复后可直接重新匹配，不需要迁移。
- **自动化**：`host.test.js` 新增 2 项 0.4.0 形状用例（无 `path` 时从环境解析；环境不可读时只丢弃该工作区、其余仍匹配）。两项在旧代码上均失败，改后通过。
- **已实机验证（2026-12-28）**：0.7.1 本地构建装入本机 web profile 后，在独立 Web 0.4.0-rc.1 实例打开工作区 `dsh-subagent-model-policy` 下的会话，面板显示「当前生效 灵-1」「项目 生效中」「dsh-subagent-model-policy · 灵-1」；真实委派运行记录命中项目策略「灵-1」，请求与实际响应模型同为 `opencode-go/deepseek-v4.1-flash`。记录见 `test/VISUAL-BASELINE.md` §10 与 `docs/RELEASE.md`。
- **发布（2026-12-28）**：PR #13 合并提交 `3602bcd` → `release/0.7.x` 清洗提交 `da8cb1b`，附注标签 `v0.7.1`，GitHub Release 已发布；npm 侧负责人已发布并回读一致（`latest=0.7.1`，registry tarball 与本地正式包 SHA-256 相同）。记录见 [RELEASE.md](RELEASE.md) 的「0.7.1 发布记录」。

## 4. 长期边界

不做：按型号名称推断能力并自动排名、静默模型回退、Agent 自行启用或扩大授权、替换官方工具或改写冻结参数。没有证据不宣称「全局管控」或「零副作用」。

## 5. 维护约定

新增功能先在本文件登记编号与验收方式，再实施。UI 变更先出原型确认，再改运行代码。发布走 `docs/RELEASE.md`，回归走 `docs/TESTING.md`。本文件只写能在仓库中查证的事实，不复制开发库台账。
