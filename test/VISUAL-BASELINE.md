# 真实界面目视基线

本文件记录一次真实宿主界面（Web GUI）的目视核对结果，作为后续判断「代码变更后是否需要补测或复验」的对照基线。

**边界**：只记录范围、数值与结论。不含截图、真实会话内容、凭据、本机路径或私有原始记录——这些按协作规范不进入公开研发树。

## 1. 采集环境与版本

| 项 | 值 | 依据 |
|---|---|---|
| 采集日期 | 2026-12-08 | — |
| 被测插件 | `@lienze/dsh-subagent-model-policy` **0.5.1** | Web profile 实际安装的包版本；即 npm `latest` |
| 宿主 | `@deepseek-ai/dsh` **0.2.3-alpha.4** | 宿主包 `package.json` |
| Node | v26.13.1 | — |
| 浏览器工具 | `dsh-builtin-browser` 1.2.2 | profile 依赖 |
| 视口 | 1272×683，设备像素比 1.04 | 浏览器状态读数 |
| 仓库对照 | `main` @ `fff7f32`（PR #6 合入后） | — |

**重要**：本次目视的是**已发布的 0.5.1**，不是仓库 `main`。`main` 已含 F‑59 提示修复，`feat/f55-pin-active-strategy` 分支含 F‑55 置顶；这两项**均不在本基线覆盖范围内**（见 §4）。

被测时的实时配置（属宿主侧数据，非仓库内容）：项目作用域生效策略 1 个，模型池 7 个候选、已选 6 个，策略库版本 v7。

## 2. 已目视确认

| 项 | 实测事实 | 依赖的代码位置 |
|---|---|---|
| 两个入口 | 右侧栏页签「子智能体模型策略」与标题栏按钮「打开子智能体模型策略」均存在 | `package.json` 的 `dsh.client` 槽位声明、`client.js` 槽位注册 |
| 面板标题行 | 显示版本徽标 `0.5.1` 与 GitHub 链接 | `client.js` 标题行 |
| 三页结构 | 策略 / 模型池 / 洞察 | `client.js` 页签导航 |
| F‑57 provider 分组 | 按 provider 分组并显示「N 个候选 · 已选 M」 | `client.js` `poolGroupCount`、`.lezsp-pool-group` |
| F‑52 预设能力卡 | 命中预设的模型显示「预设」标记、限制文案与思考等级；未命中的显示「未填写能力卡」 | `presets/capability-cards.json`、`management.js` `buildPresetIndex`、`client.js` |
| F‑61 工作区共享池 | 模型池页说明「共用同一份模型池和能力卡」并显示策略库版本 | `index.js` 共享记录读写 |
| F‑58 两处配置 | 首页并列「本会话」与「项目」两行；本会话为「跟随项目」并带「选择」入口 | `index.js` `saveScope`、`client.js` 作用域行 |
| F-67 三态标记 | 生效中＝强调色边框＋实心勾＋「生效中」标签；本层未选用＝空心圆、无标签 | `client.js` `resultCap` / `chipOn` / `chipPicked`、`.lezsp-scope-row.on` |
| F-67 首页模型名 | 策略名后接模型 id，放不下时截断 | `client.js` 首页行 |
| F-67 首页「停用」 | 作用域行内提供「停用」与「更换」 | `client.js` `stopUse` |
| F-56 新建策略默认名 | 新建策略时按类型自动填充默认名，用户改名后以用户输入为准 | `client.js` `namePrefixFixed` / `namePrefixAuto`（由用户在真实界面确认，助手未采集截图） |
| F-71 重新校验 | 模型池页提供「重新校验可用性」 | `index.js` `pool.sync`、`client.js` |
| F‑66 插件开关 | 首页「插件」开关可见且为开启 | `index.js` `plugin.toggle` |
| 洞察页 | 「开发中」提示、Star 链接、证据语义说明；真实执行记录按时间倒序列出，展开显示请求模型 / 实际模型 / 证据 / 记录时间 | `client.js` 洞察页、`policy.js` `executionEvidence` |
| **真实响应回读** | 展开记录显示请求模型与实际模型一致，证据为 `assistant/message` | `policy.js` `executionEvidence` |
| 结构体检 | 控制台 0 条报错；面板横向溢出 0 | — |

### 2.1 F‑59 保存后影响提示（第二次采集）

2026-12-08 在**独立受控实例**（同 profile，独立端口；主实例未重启，避免中断其承载的会话）上，用**从 `main` 导出的本地构建**复验 F‑59。环境：插件为本地构建（版本字段仍 0.5.1），宿主 0.2.3-alpha.4，测试工作区 `06-chat`。

操作：真实保存模型池（写操作），读取面板横幅的实际文本与样式类。

| 场景 | 实测提示 | 样式类 |
|---|---|---|
| 自动策略失去一个候选但仍有剩余 | 已保存模型池：灵‑1（已收窄为剩余候选）。 | `lezsp-banner warn` |
| 固定策略的目标模型被移出池 | 已保存模型池：固‑1（需重新指定目标）。 | `lezsp-banner warn` |
| 移除的模型没有任何策略引用 | 已保存模型池。 | `lezsp-banner`（普通提示，自动消失） |

同时观察到：固定策略目标失效后，其选用列表行显示「目标模型已移出模型池，需重新指定」。保存前的宿主预览同样给出「保存后有 1 条策略会改变」与逐条结论。修复前的 0.5.1 在同样操作下只显示「已保存模型池。」，不点名任何策略。

## 3. 实测对比度

采集方式：读取元素计算样式后按 WCAG 相对亮度公式计算，非目测估计。

| 元素 | 浅色主题 | 深色主题 | 判定 |
|---|---|---|---|
| 生效行边框 vs 面板底 | 3.91:1 | 5.2:1 | 达标（非文字对比需 ≥3:1） |
| 「生效中」标签文字 vs 自身底色 | 16.04:1 | 9.79:1 | 达标 |
| 次要文字 vs 面板底 | 3.42:1 | 8.03:1 | **浅色低于 AA 4.5:1** |

F‑67 立项时记录的问题是「首页生效行只靠底色，对比约 1.11:1（浅）／1.28:1（深）」。当前边框对比 3.91 / 5.2，**三态标记已达标**。

但次要文字浅色 3.42:1 与立项时记录的 3.08–3.42:1 一致，**未被改善**，属遗留项而非回归。是否提高到 AA 4.5:1 需单独决定。

## 4. 未验证项与原因

| 项 | 原因 | 复验前置条件 |
|---|---|---|
| F‑55 生效策略置顶 | 0.5.1 不含该实现；且当时策略库只有 1 个策略，无法体现置顶 | 安装含该实现的构建，且策略库有 ≥2 个策略、生效项不在首位 |
| F‑74 默认配置与 0.5.2 预设卡新文案 | 0.5.2 构建未装进本机 profile 做真实界面复验；交付时只有行为测试与代码审查，没有目视结论 | 安装 0.5.2 构建，在 `06-chat` 工作区各新建一条固定模型与自选策略看预填结果，并查看一张命中预设的能力卡新文案与「恢复默认能力卡」后的回填 |
| F‑54 判定来源行 | 本轮全部委派均显式指定 provider/model，未走自动路由，洞察页从未出现「判定来源」行 | 需要一次不传 provider/model 的真实委派（本次未做） |
| 标题栏入口在无会话时的表现 | 无会话时标题栏不显示该按钮；未判定为缺陷 | — |

## 5. 复验触发条件

代码变更后按下表判断是否需要复验或补测；未列出的改动不默认要求复验。

| 变更位置 | 需要复验的内容 |
|---|---|
| `client.js` 选用列表、作用域行、首页行 | F‑67 三态标记、首页模型名截断、「停用」入口；F‑55 置顶顺序 |
| `client.js` 策略新建表单与类型切换 | F‑74 预填结果（固定目标留空、自选候选、兜底留空）、切换类型不静默择首、空候选提示 |
| `client.js` 模型池页 | F‑57 分组与计数、F‑52 预设卡显示、「重新校验可用性」 |
| `client.js` `poolRemovalImpacts` | F‑59 三种保存后提示（见 §2.1）：收窄、需重新指定目标、无影响 |
| `client.js` 洞察页 | 记录列表、展开字段、判定来源行 |
| `client.js` 样式与主题令牌 | §3 全部对比度数值 |
| `presets/capability-cards.json`、`management.js` `buildPresetIndex` | F‑52 预设卡命中与「未填写能力卡」显示；**预设文案本身改动时，还要看卡面显示的新文案与「恢复默认能力卡」后的回填结果** |
| `index.js` `savePool` / `pruneLibraryToPool` / 共享记录读写 | 池保存后的策略状态与提示、共享池版本显示 |
| `index.js` `saveScope` / `plugin.toggle` | F‑58 两处配置、插件开关 |
| `policy.js` `executionEvidence` 与证据定义 | 洞察页证据语义与实际响应回读 |
| `package.json` 的 `dsh.client` 槽位与 inject | 两个入口是否仍然注册 |

## 6. 采集方法与已知陷阱

- **先确认会话身份再判断数据**：浏览器可能停在新建的空会话，此时洞察页显示「暂无执行洞察」并非插件缺陷。必须先切到目标会话再核对。
- **面板滚动容器是 `.lezsp`**，不是页面本身；按页面滚动不会生效。
- **主题默认为「跟随系统」**；切换取证后必须恢复原值，避免留下偏好改动。
- **删除策略会弹原生 `confirm`**：自动化点击前先把浏览器对话框策略设为自动接受，否则对话框阻塞页面、浏览器会话被隔离。
- **普通状态提示约 2.5 秒后自动消失**，警告提示保留到下一次操作。要取普通提示的原文，用变更观察器把横幅文本写进 `localStorage` 再读，不能靠事后截图。
- **承载当前会话的主实例不能重启**：验证改动要另起独立实例（同 profile、独立端口），主实例重启会中断正在运行的会话。
- 目视核对不替代真实委派的响应回读；`request/header` 不是实际响应。
## 7. 0.6.0 全局策略真实界面复验（Web 0.3.0-rc.2，2026-12-15）

独立 Web 实例：DSH `0.3.0-rc.2`（`dsh.cmd` 由桌面安装包 runtime 启动，`--profile web --port 0`），安装本分支 0.6.0 本地 tarball。

| 项 | 结果 |
|---|---|
| 左侧全局面板入口 | 出现「子智能体模型策略」（在「代码评审」之后、「OpenViking」之前）；点击后中央区整屏展开 |
| 全局策略页三行 | 未配置时显示「未配置」「请先配置全局策略，再开启全局兜底。」「宿主授权 7 个」；保存后显示名称与引用模型、停止/更换按钮 |
| 全局策略编辑器 | 名称、选型方式（固定模型/按能力卡自选）、候选来自宿主授权 7 个、路由规则、兜底模型；保存成功提示「全局策略已保存。」 |
| 保存落盘 | `global.json` revision 15，`globalStrategy.type=auto`、models 两条、`enabled=true`；页面显示「全局-1 · qwen3.8-flash · deepseek-v4.1-flash」 |
| 全局层生效（真实 Web 会话） | 在无项目策略的工作区新会话执行 `/subagent-policy {"action":"read"}`：`effective.source=global`、`strategyName=全局-1`、`globalRevision=15`，preview 含 `[子智能体策略 v15]` |
| 开关关闭回落 | 关闭「启用全局兜底」后 `global.json` revision 16 `enabled=false`，同一会话 `effective.source=host`、`globalEnabled=false` |
| 重新开启 | revision 17 `enabled=true`，`effective.source=global` |
| 优先级 | 在项目已启用（applied=true）的工作区新会话：`effective.source=project`、`strategyName=灵-1`，未被全局覆盖 |
| 会话策略面板 | 全局生效的会话里显示「当前生效 全局-1」「当前由全局策略兜底：全局策略在左侧「子智能体模型策略」面板中管理。」；本会话「未单独选择」、项目「未启用」，两行无「已生效/已选用」标记 |

| 真实委派回读 | 全局生效的会话里模型实际调用 `delegate_with_policy`：子会话 `ae593d9a-5142-4ba0-940c-a3f0ae6000e8` 回复 OK；洞察页 1 条（全局-1 / 已释放），展开显示请求模型与实际模型均为 `opencode-go/deepseek-v4.1-flash`、判定来源「LLM 按能力卡选择」、证据 `assistant/message`。runs 记录 `version=17`、`strategyId=global-05ff052d-…` |

观察：委派刚完成时洞察列表显示 0，刷新页面后才出现该条（本版行为，非本次改动引入）。

| 优先级（会话 vs 项目） | 在项目已启用的工作区新会话里，本会话选「固-2」后：当前生效 固-2，本会话行「生效中」；项目行指向灵-1但未标；read 回读 `effective.source=session`、`strategyName=固-2` |
| 优先级（显式项目优先交接） | `scope.effective=project`（expectedRevision 1）后 read：`effective.source=project`、`strategyName=灵-1`；再设回 `session` 后 `effective.source=session`、`strategyName=固-2` |
| 优先级（项目 vs 全局） | 项目已启用、会话无指针的工作区新会话：`effective.source=project`（灵-1），即使全局已启用也未被全局覆盖 |
| 优先级（全局 vs 宿主） | 无项目/会话策略的新工作区会话：全局启用时 `effective.source=global`；关闭全局开关后 `effective.source=host` |

未实测：插件开关关闭时的 `source=off`（自动化测试覆盖，真实界面未再点一次）；`effectiveScope=project` 但项目策略不可用时回落到会话指针（自动化测试覆盖）。

## 8. 多条命名全局策略（全局策略库）真实界面验证（Web 0.3.0-rc.2，2026-12-15）

独立 Web 实例（DSH 0.3.0-rc.2，port 0 → 61688），装入本分支 0.6.0 新构建：

| 项 | 结果 |
|---|---|
| 旧单条记录只读映射 | 旧 `global.json`（`globalStrategy` 单条、enabled=true）打开全局页显示「全局-1」已选中态，未写回 |
| 全局策略库列表 | 点「更换」→「全局策略库」：列出「全局-1 已选用（高亮）+ 按能力卡自选 · qwen3.8-flash、deepseek-v4.1-flash」；顶部「返回」「新建策略」 |
| 新建第二条 | 「新建策略」→ 编辑器（候选为宿主放行 7 个）→ 名称 全局-2、固定模型 qwen3.8-flash → 保存成功，列表出现「全局-2」 |
| 切换到 全局-2 | 点该行→回到首页，显示「全局-2 · qwen3.8-flash」；读取会话快照：`effective.source=global`、`strategyName=全局-2`、`globalStrategies=2`、`globalActiveStrategyId`=全局-2 的 id |
| 迁移落盘 | 首次写入后 `global.json` 为 revision 19 的新形状：`enabled`、`activeStrategyId`、`strategies[2]`，旧 `globalStrategy` 键消失 |
| 开关关闭 | 关「启用全局兜底」→ revision 20 `enabled=false`；读取同一工作区会话：`effective.source=host`（选中仍为全局-2，但不生效） |
| 开关重开 + 切回 全局-1 | 开开关 → 列表点「全局-1」→ 首页显示 全局-1；读取会话：`effective.source=global`、`strategyName=全局-1`；最终 `global.json` revision 22 `enabled=true`、`strategies` 2 条、`activeStrategyId`=全局-1 |

测试残留：`$DSH_HOME/storages/lez_subagent_policy/global.json` 多了一条测试策略「全局-2」（固定模型 qwen3.8-flash），当前选中 全局-1；可删除。web profile 的依赖指向 `release/lienze-dsh-subagent-model-policy-0.6.0-multi.tgz`（同内容副本，为让 pnpm 刷新）。

## 9. DSH 0.4.0-rc.1 宿主适配验证（Web 0.4.0-rc.1，2026-12-28）

独立 Web 实例（桌面安装包自带的 `dsh.cmd`，`--profile web --port 0`，宿主 `0.4.0-rc.1`），装入本分支 0.7.0 构建。本次通过浏览器无障碍文本树读取界面结构，未做像素级目视比对；配色、对比度与布局仍以 §7、§8 在 0.3.0-rc.2 上的结论为准，界面代码本版未改动。

| 项 | 结果 |
|---|---|
| 版本闸门 | 同一实例上，0.6.0（`engines.dsh` 只到 `^0.3.0-rc.1`）被宿主报为与 `0.4.0-rc.1` 不兼容；换成 0.7.0（声明含 `^0.4.0-rc.1`）后不再报不兼容，启动日志的跳过清单中没有本插件 |
| 左侧入口 | 全局面板列出现「子智能体模型策略」按钮（在「代码评审」之后） |
| 全局策略页 | 点击后中央区展开：标题、版本胶囊 `0.7.0`、仓库链接；三行为「启用全局」「全局策略生效状态：全局-1 · qwen3.8-flash · deepseek-v4.1-flash」「候选模型：宿主授权 7 个」；带「停用」「更换」「全局策略库」按钮 |
| 会话面板 | 会话头部出现「打开子智能体模型策略」；右侧标签页显示「策略 / 模型池 / 洞察」、「当前生效 全局-1」、插件策略开关 |
| 真实委派 | 新建会话，让模型调用 `delegate_with_policy`（任务「只回复数字 42」）。工具返回后子智能体完成并回复 `42` |
| 证据回读 | 洞察页当场列出 1 条记录（「全局-1 / 兼容性验证 / 已释放」）。独立回读 `storages/lez_subagent_policy/runs/` 下本次运行记录：`entry=delegate_with_policy`、`backend=spawn`、`strategyName=全局-1`、`routingSource=llm`，`evidenceSnapshot.requested` 与 `actual` 均为 `opencode-go/deepseek-v4.1-flash` |

未复验（本版未改这些路径，沿用自动化测试与 §7、§8 结论）：全局策略库的新建/删除/切换、启用开关的开与关、项目层与会话层的优先级交接。

测试残留：web profile 现安装 `@lienze/dsh-subagent-model-policy@0.7.0`（来自本地 `file:` 包）；留下一个用于委派验证的临时会话。

## 10. 0.7.1 项目层修复真实界面复验（Web 0.4.0-rc.1，2026-12-28）

独立 Web 实例（桌面安装包自带的 `dsh.cmd`，`--profile web --port 0`，宿主 `0.4.0-rc.1`），web profile 装入 `0.7.1` 本地构建。通过浏览器无障碍文本树读取界面，未做像素级目视比对（界面代码本版未改）。

| 项 | 结果 |
|---|---|
| 版本与加载 | 会话策略面板显示包版本 `0.7.1`；启动日志的跳过清单中没有本插件 |
| 项目层恢复 | 打开工作区 `dsh-subagent-model-policy` 下已有会话（自身没有策略指针）：面板显示「当前生效 编辑策略：灵-1」「本会话：跟随项目」「项目 生效中」「dsh-subagent-model-policy · 灵-1」（模型 `deepseek-v4.1-flash、hy4flash-free、gpt-6.3-astra、DeepSeek-Flash`） |
| 修复前对照 | 同一会话在 0.7.0 上项目层不可用，只能落到全局层「全局-1」（§9 的委派即由全局策略路由） |
| 真实委派 | 在同一会话让模型调用 `delegate_with_policy`（任务「只回复数字 7」，描述「项目层验证」）。子智能体完成并回复 7，助手报告与委派 prompt 一致 |
| 证据回读 | 独立回读插件 `runs` 记录：`entry=delegate_with_policy`、`backend=spawn`、`strategyName=灵-1`、`strategyType=auto`、`routingSource=llm`；`evidenceSnapshot.requested` 与 `actual` 均为 `opencode-go/deepseek-v4.1-flash` |
| 数据未改写 | 共享池记录的 `projectStrategyId` 仍指向「灵-1」，`global.json` 未被改写（revision 22、启用、选中「全局-1」） |

未复验（本版未改这些路径，沿用自动化测试及 §7、§8）：全局策略库增删切换、启用开关、会话优先于项目的显式切换。测试残留：web profile 已升级为本地 `file:` 的 0.7.1 构建；测试会话新增一条委派消息，`runs` 目录新增一条记录。
