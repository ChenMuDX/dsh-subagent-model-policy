# 路线图

更新日期：2026-12-08（以 `main` 分支代码为准重新核对；开发库旧路书的结论已被代码推翻处见 §5）。

本文件回答两个问题：**现在代码里有什么**、**还欠什么**。每条状态都对应可在仓库中查到的证据（源码标记、测试用例、发布记录），不引用开发库台账或内部证据。

阶段不是软件版本号，也不是实施授权。npm `latest` 与 GitHub Release 均为 `0.5.1`。

## 1. 当前结论

核心链路（面板配置 → 策略注入 → 委派 → 实际模型回读）已实现并发布。**当前瓶颈是真实 GUI 目视验收，不是开发。**

| 范围 | 状态 | 依据 |
|---|---|---|
| 面板配置 → 注入 → 委派 → 实际响应回读 | 已实现 | `index.js` 的 `delegate_with_policy`、`subagent_policy`；执行证据区分 `assistant/message` 与 `request/header` |
| 自动化回归 | 通过 | 以本次运行为准，不写死总数，见 [测试路书](TESTING.md)；跳过项取决于环境（Windows 符号链接、缺 Bash 时的动态发布模拟） |
| 契约自查与语法门禁 | 通过 | `npm run check`、`npm run check:contract` |
| 宿主兼容声明 | 已对齐 | `engines.dsh: ^0.2.2-rc.1`、`engines.node: ^24.22.3 \|\| >=26.13.1`；已在 DSH `0.2.3-alpha.4` 实机验证 |
| 真实 GUI 目视验收 | **多项未做** | 见 §3 |
| 深度/存活超限、策略版本切换等真实场景 | 暂缓 | 保留单测结论，不写成真实验证通过 |

## 2. 代码中已实现的功能

以下每项都能在 `main` 的源码中查到对应标记，多数另有行为测试。**「已实现」不等于「已目视验收」。**

| 编号 | 功能 | 代码位置 | 测试 |
|---|---|---|---|
| F-50 | 候选不可用时标记并沉底，刷新不删除 | `index.js` `pool.sync` | `host.test.js` |
| F-52 | 预设能力卡随包发布并自动填充空白条目 | `presets/capability-cards.json`、`management.js` `buildPresetIndex` / `resolveEntrySource` | `host.test.js`、`management.test.js`、`client.test.js` |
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

## 3. 还欠什么

### 3.1 真实 GUI 目视验收（主要欠账）

最近一次采集记录在[目视基线](../test/VISUAL-BASELINE.md)：含采集时的插件与宿主版本、实测对比度，以及按代码位置给出的复验触发条件。合成测试与原型不能替代目视核对。

据该基线，以下项**仍未**在真实界面上逐项目视确认：

| 项 | 待确认内容 | 复验前置条件 |
|---|---|---|
| F-54 | 洞察页的判定来源标注 | 一次不传 provider/model 的真实委派 |
| F-56 | 新建策略时默认名自动填充与改名 | 在专用测试环境新建策略 |
| F-59 | 移除被引用模型后的策略收窄与停用提示 | 安装含该修复的构建；在专用测试环境执行一次池保存 |

F-52、F-57、F-58、F-61、F-66、F-67、F-71 的界面表现已在该基线中确认；F-67 的次要文字浅色对比度 3.42:1 仍低于 AA 4.5:1，是遗留项而非回归。

### 3.2 实测样本不足

| 项 | 现状 |
|---|---|
| F-53 选择策略遵循性 | 仅有小样本首轮记录（3 次真实委派、非盲测）。结论应按「样本不足」对待，需扩大样本并覆盖不同说明写法、候选子集大小、插件工具与原生入口的对照 |

### 3.3 暂缓（需你决定是否恢复）

深度与存活上限的真实超限场景、策略版本切换与旧子任务绑定、保存期间创建、宿主撤销授权后的真实拒绝、bundle 卸载后重新启用的完整回退。这些保留单测结论，**不因已发布而当作通过**。

### 3.4 远期候选（不是前置条件）

- 能力卡的界面导入/导出（当前只有格式定义，界面未实现）。
- 外部 ACP/CLI 后端覆盖与跨后端容量预留：需先有公开稳定接口。

## 4. 长期边界

不做：按型号名称推断能力并自动排名、静默模型回退、Agent 自行启用或扩大授权、替换官方工具或改写冻结参数。没有证据不宣称「全局管控」或「零副作用」。

## 5. 与开发库旧路书的差异

开发库（GitCode）路书最后更新于 2026-12-04，与 `main` 代码存在以下实质差异，以本文件为准：

| 旧路书结论 | `main` 代码实际 |
|---|---|
| F-54 标注「已实施并真实委派验证通过」 | 路由主体在（`judge` / `autoSelection` / `routingDefault` / `routingSource`），但**没有 `route.test` 试运行动作**：`ACTIONS` 集合不含它，源码中也无 `testRoute`。开发库记忆里的「0.6.0 路由试运行」在 `main` 上不存在 |
| F-55「启用策略自动置顶」 | **已决定不做（2026-12-08 用户决定）**：选用列表按策略库顺序渲染，生效项靠三态标记与「生效中」标签区分，不改变位置；该特性未进入 `main`，也没有相关代码或测试 |
| F-51「README 徽章」 | 已落地：npm 版本、下载量、GitHub、Star、License、dsh-plugin.org 六枚徽章 |
| 宿主基线 `>=0.2.2-rc.1`、Node `>=24.12.0` | 已收紧为 `^0.2.2-rc.1`、`^24.22.3 \|\| >=26.13.1`（PR #5） |
| 客户端 inject 两项 | 已增补 `@deepseek-ai/dsh-client-ui-renderer`（`slots` 服务的实际提供者，PR #5） |
| 「包版本 0.4.1」 | npm `latest` 与 GitHub Release 均为 `0.5.1` |

## 6. 维护约定

新增功能先在本文件登记编号与验收方式，再实施。UI 变更先出原型确认，再改运行代码。发布走 `docs/RELEASE.md`，回归走 `docs/TESTING.md`。本文件只写能在仓库中查证的事实，不复制开发库台账。
