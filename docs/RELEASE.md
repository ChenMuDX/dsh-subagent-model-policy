# 正式版本与验证源码

GitHub `main` 是贡献与源码验证线；`release/<major>.<minor>.x` 是只维护清洗产物的发布线。npm 包与 GitHub Release 是独立的公开交付，二者均须实际回读，不通过 `main` 或包版本字段推断是否已发布。

## 验证与交付

1. 固定公开验证源码 SHA，从干净 clone 安装锁定依赖，执行 [测试路书](TESTING.md)。必要的真实 Desktop GUI 和实际响应模型回读单独验收，不能用合成测试或原型替代。
2. 在该提交运行 `npm run export:public -- --out <new-directory>`。发布源码以[导出脚本的显式清单](../scripts/export-public.mjs)为准；npm 内容以包的 `files` 与实际 tarball 为准。扫描目录、源码和解包内容；检查 Host/Client 入口、locale、版本和变更日志，确认不包含公开研发线的 Agent 指南、测试、工作流或内部证据。出现额外/缺失文件、凭据、个人路径或不一致时失败关闭。
3. 用正式维护线保存清洗副本，不再手工另改运行时代码；核对清洗提交的树与导出一致。经负责人授权，才可在精确清洗提交上创建新标签与正式 Release；npm 发布另行授权。不能移动已发标签，也不能把公开 `main` 上的测试或 CI 配置带入正式发布树。
4. 记录公开验证源码 SHA、正式清洗提交 SHA、标签、归一化文件核对结果和 npm tarball 摘要。线上验证分别对照 GitHub 标签指向与 npm registry 下载包。公开 PR 测试没有任何发布授权。

## 0.7.2 本地构建（供测试）

本版把宿主兼容范围收敛到 DSH `0.3.x` 与 `0.4.x` 两个大版本，并把项目层改为按宿主登记的工作区成员关系判定会话归属；同时移除 0.2.x 兼容分支与已从宿主移除的入口文案。本节只记录本地构建占位，不表示已发布，不写未回读的 registry 结论，未创建 tag 或 Release。

| 项 | 值 |
|---|---|
| 版本 | `0.7.2`（分支 `feat/workspace-membership`；本地构建时尚未提交） |
| 宿主兼容 | `engines.dsh: ^0.3.0-rc.1 \|\| ^0.4.0-rc.1`；不再支持 `0.2.x`；`engines.node` 保持 `^24.22.3 \|\| >=26.13.1` |
| 改动摘要 | 项目层按宿主登记的工作区成员关系判定归属（0.3.x 与 0.4.x 共用）；移除旧版宿主的授权契约与按会话固化快照、旧版本地后端的续接声明、旧版嵌套的激活参数形状；注入文案与覆盖说明只保留 `subagent` 与 `subagent_fork`；项目作用域行分两行：第一行显示工作区标题、当前项目策略名与模型名，第二行显示主目录与其余目录数量；README 顶部只保留最近两次发布更新，DSH 徽章改为适配区间，正文去掉内部标识 |
| 测试结论 | `npm run check`、`npm run check:contract` 通过（0 failures / 1 既有 note）；`git diff --check` 干净；全量 493 项：454 通过、0 失败、7 跳过。32 项失败全部是本机会话沙箱禁止子进程管道捕获所致（`spawnSync` 返回 EPERM），失败用例集合与改动前逐条一致，非仓库缺陷；改动相关的 405 项定向测试（host/management/lifecycle/client/panel/policy/export/manifest）全绿 |
| 真实验证 | 独立 Web `0.4.0-rc.1` 实例（web profile 装入本分支 0.7.2 本地构建）：面板版本胶囊显示 `0.7.2`，启动日志跳过清单中没有本插件；工作区 `06-chat` 下一个既有会话显示「当前生效 灵-1」「本会话 跟随项目」「项目 生效中」，项目层归属正确。该工作区加入第二个目录后复验，项目作用域行显示「06-chat · G:\03-workSpace\06-chat · +1 个目录 · 灵-1」，目录数量显示正确（该次记录为项目行两行布局调整前；新布局待复验）。详见 `test/VISUAL-BASELINE.md` §11 与 §11.1 |
| 本地构建 | 由 `npm run export:public -- --out <目录>` 生成清洗副本后 `npm pack --ignore-scripts` 打包：14 个文件、131725 字节；SHA-256 `b5bfe30c308106dc86068e87e1a82a5be2906acdcc36ddd31a39429254a58362`、SHA-1 `a5034c55884ae477afa5d3eb6cbad7c8a54f0eb4`、Integrity `sha512-kFOqBB/AdiZVqty0JVP4se1/ja/hQseLugyChRaauUQAy2eup6agcrOAbv9fSs/Z0lNT+6+s7LLYYBqFVu/p0A==`；导出扫描 0 命中（路径 / 凭据 / 台账），清单摘要 `f4e3fd4cfa342a357a2b0a3c44c4025a4207d6f868ef871abc37ae7955f92d5c`；该构建含项目行两行布局（第一行名称、策略名与模型名，第二行项目路径），本地 tarball 位于仓库 `release/`（已被 `.gitignore` 忽略） |

## 0.7.2 发布记录

GitHub 侧已发布（2026-12-29）：PR #14 合并到 `main` 后，从合并提交 `f2f9aac` 导出并在 `release/0.7.x` 提交清洗副本与标签；npm 侧由负责人发布，registry 回读见下表。

| 项 | 值 |
|---|---|
| 公开验证源码 | `main` 的 PR #14 合并提交 `f2f9aacd41b94afbd3c8cebcfd80b9d6cedff6b9`（树与 `b401bee` 相同） |
| 清洗提交 | `1bb5410a32db22d6412c001eb0e0faff4b429fad`（`release/0.7.x`，提交信息 `release: 0.7.2`），27 个文件与导出逐文件一致 |
| tag | `v0.7.2`（附注标签 `fa6cc1be35c5c0297d7e0823605bd7dee12d79db`，指向 `1bb5410`），不可移动 |
| GitHub Release | https://github.com/ChenMuDX/dsh-subagent-model-policy/releases/tag/v0.7.2 （非 draft、非预发布、Latest，附件为同一 tarball；发布时间 `2026-12-29T08:44:03Z`） |
| 干净导出 | 27 个文件，路径/凭据/台账扫描 0 命中，清单摘要 `f4e3fd4cfa342a357a2b0a3c44c4025a4207d6f868ef871abc37ae7955f92d5c` |
| npm 包 | 由导出副本 `npm pack --ignore-scripts` 生成，14 个文件，131725 字节 |
| tarball | `lienze-dsh-subagent-model-policy-0.7.2.tgz` |
| SHA-256 | `b5bfe30c308106dc86068e87e1a82a5be2906acdcc36ddd31a39429254a58362` |
| SHA-1 | `a5034c55884ae477afa5d3eb6cbad7c8a54f0eb4` |
| Integrity | `sha512-kFOqBB/AdiZVqty0JVP4se1/ja/hQseLugyChRaauUQAy2eup6agcrOAbv9fSs/Z0lNT+6+s7LLYYBqFVu/p0A==` |
| 测试 | `npm run check`、`npm run check:contract`、`git diff --check` 通过；改动相关的 405 项定向测试全部通过（host / management / lifecycle / client / panel / policy / export / manifest） |
| 真实验证 | 见上方「0.7.2 本地构建（供测试）」：独立 Web `0.4.0-rc.1` 实例已验证项目层归属与多目录显示；项目行两行布局调整后的真实界面仍待复验 |
| npm 侧 | 已发布并回读（`2026-12-29T08:33:20.455Z`）：`dist-tags.latest=0.7.2`；registry tarball SHA-256 与本地正式包相同（`b5bfe30c…58362`），SHA-1 / integrity 与本地一致，14 个文件、131725 字节 |

## 0.7.1 本地构建（供测试）

本版修复 DSH `0.4.0` 上项目层策略因工作区目录字段变化而全部失效的问题；`engines.dsh` 不变（`^0.2.2-rc.1 || ^0.3.0-rc.1 || ^0.4.0-rc.1`）。

| 项 | 值 |
|---|---|
| 版本 | `0.7.1`（分支 `fix/project-workspace-path`；本地构建时尚未提交） |
| 本地构建 | 2026-12-28，从分支工作树 `npm pack --pack-destination release` |
| npm 包 | 14 个文件，132646 字节 |
| 本地测试 tarball | `lienze-dsh-subagent-model-policy-0.7.1.tgz`（工作树构建，仓库 `release/` 中的文件随后已替换为正式导出包） |
| SHA-256 | `1ad6a931b4ae774ca9db5fe362c0722d41b6551bf53d6206d8cb7324cec1fa17` |
| SHA-1 | `5e39ff7972560ac47ebdfba989de4479eedc81b0` |
| Integrity | `sha512-0i+K7oOeQsf5yw0lA8uuOjRyLuh7LR+HNxEAq9HX2LQoQvP9KydLzK0c0echOYOqQCk8A9wyqKw/dRL+qlovIQ==` |
| 测试 | `npm run check`、`npm run check:contract`（0 failures / 1 既有 note）、`git diff --check` 通过；全量 493 项：492 通过、0 失败、1 跳过（Windows 符号链接）；新增 2 项 0.4.0 形状用例（旧代码上均失败、修复后通过） |
| 本机安装 | 装入本机 web profile（`dsh plugin --profile web add file:<tarball>`），安装后版本 `0.7.1`；独立 Web 0.4.0-rc.1 实例验证见 `test/VISUAL-BASELINE.md` §10 |
| 真实界面与委派 | 项目层面板恢复：项目 `dsh-subagent-model-policy` 生效中，当前生效「灵-1」；真实委派运行记录 `strategyName=灵-1`，请求与实际响应模型同为 `opencode-go/deepseek-v4.1-flash` |
| 测试残留 | web profile 现安装 0.7.1 本地 `file:` 包；测试会话新增一条委派消息与一条运行记录 |

本地测试构建与正式导出包只差 `package.json`：公开导出脚本移除研发用 `scripts` 字段，其余 13 个包内文件逐字节相同。正式包的摘要见下。

## 0.7.1 发布记录

GitHub 侧已发布（2026-12-28）：PR #13 合并到 `main` 后，从合并提交 `3602bcd` 导出并在 `release/0.7.x` 提交清洗副本与标签；npm 侧由负责人执行，此处不写未回读的 registry 结论。

| 项 | 值 |
|---|---|
| 公开验证源码 | `main` 的 PR #13 合并提交 `3602bcd` |
| 清洗提交 | `da8cb1b`（`release/0.7.x`，提交信息 `release: 0.7.1`），27 个文件与导出逐文件一致 |
| tag | `v0.7.1`（附注标签，指向 `da8cb1b`），不可移动 |
| GitHub Release | https://github.com/ChenMuDX/dsh-subagent-model-policy/releases/tag/v0.7.1 （非 draft、非预发布，附件为同一 tarball） |
| 干净导出 | 27 个文件，路径/凭据/台账扫描 0 命中，清单摘要 `d007304adfc7b3b846e525bb313a6e974b327bb01cd3a0705af313598aa50a06` |
| npm 包 | 由导出副本 `npm pack --ignore-scripts` 生成，14 个文件，132512 字节 |
| tarball | `lienze-dsh-subagent-model-policy-0.7.1.tgz` |
| SHA-256 | `2a49e7e3c67a82308fbb05667656b1eab3a556749bceb095be55dccb20f6e836` |
| SHA-1 | `f7f27e4654810dc6ce55f686f848d6b8486380f9` |
| Integrity | `sha512-TPcEyWBtl+x3qCXBstA4WdCsCTKLIe/zYK9+2eHf48ghtDMqebycsMaCuemycCRx6mJOiJe9tTthC7zh9KBcOw==` |
| 测试 | `npm run check`、`npm run check:contract`、`git diff --check` 通过；全量 493 项：492 通过、0 失败、1 跳过（Windows 符号链接） |
| 真实验证 | 独立 Web `0.4.0-rc.1` 实例：项目层面板显示「当前生效 灵-1」「项目 生效中」；真实委派运行记录 `strategyName=灵-1`，请求与实际响应均为 `opencode-go/deepseek-v4.1-flash`。详见 `test/VISUAL-BASELINE.md` §10 |
| npm 侧 | 已发布并回读（2026-12-28）：`dist-tags.latest=0.7.1`（registry 发布时间 `2026-12-28T03:15:04.249Z`）；registry tarball 下载后 SHA-256 与本地正式包相同（`2a49e7e3c67a82308fbb05667656b1eab3a556749bceb095be55dccb20f6e836`），integrity 与 shasum 一致，14 个文件、132512 字节 |

## 0.7.0 本地构建与发布记录

本版只扩展宿主兼容声明（`engines.dsh` 增加 `^0.4.0-rc.1`），运行代码未改动。

| 项 | 值 |
|---|---|
| 公开验证源码 | `main` 的 PR #12 合并提交 `bafee3a` |
| 清洗提交 | `2cab593`（`release/0.7.x`，提交信息 `release: 0.7.0`），27 个文件与导出逐文件一致 |
| tag | `v0.7.0`（附注标签，指向 `2cab593`），不可移动 |
| GitHub Release | https://github.com/ChenMuDX/dsh-subagent-model-policy/releases/tag/v0.7.0 （非 draft、非预发布，附件为同一 tarball） |
| 干净导出 | 27 个文件，路径/凭据/台账扫描 0 命中，清单摘要 `41d547ae9f72624fcd5bfd01bc791acc4a04da36c31f21b9baf73f004307e366` |
| npm 包 | 由导出副本 `npm pack --ignore-scripts` 生成，14 个文件，131562 字节 |
| tarball | `lienze-dsh-subagent-model-policy-0.7.0.tgz` |
| SHA-256 | `68eb275078b0087b861d18d722b768c2f8885256f0244ec8f9b78852424bbee4` |
| SHA-1 | `6de33d6bd561d5e7b2d45a6699ba70981b416812` |
| Integrity | `sha512-MEICNLaYPNuBDJmL4qy4IfzPCGVRZhAbCtEcriz/J7O0WbQSALv2MgfIi6PvIA+djm64mrDFStml+th7AI1YJQ==` |
| 测试 | `npm run check`、`npm run check:contract`（0 failures / 1 既有 note）、`git diff --check` 通过；全量 491 项：490 通过、0 失败、1 跳过（Windows 符号链接） |
| 真实验证（Web 0.4.0-rc.1 实例） | 版本闸门：旧声明的 0.6.0 被拒载，本版正常加载；左侧入口、全局策略页、会话策略面板、洞察页正常；真实委派的请求模型与实际响应模型回读一致。详见 `test/VISUAL-BASELINE.md` §9 |
| 未复验 | 全局策略库的增删切换、启用开关、项目层与会话层交接未在 0.4.0-rc.1 上重新点验 |
| npm 侧 | 待负责人发布后回填 registry 摘要 |

## 0.6.0 本地构建（供测试）

| 项 | 值 |
|---|---|
| 版本 | `0.6.0`（分支 `feat/f76-global-policy`，PR #11；尚未合并、未发布） |
| 宿主兼容 | 支持 DSH `0.3.0-rc.2`；`engines.dsh` 为 `^0.2.2-rc.1 \|\| ^0.3.0-rc.1`，`includePrerelease` 求值覆盖 `0.3.0-rc.2`（兼容声明，未记为实机验证） |
| 本地构建 | 2026-12-15，由 `feat/f76-global-policy` 的提交 `1bba605` 导出后 `npm pack --ignore-scripts` |
| 干净导出 | 27 个文件，路径/凭据/台账扫描 0 命中，清单摘要 `6ee0bc1c0d2c3b291d1b81a49e6319cba36bd1eaeefccd7371e423cdd0e37122` |
| npm 包 | 14 个文件，127.2 kB（tarball） |
| tarball | `lienze-dsh-subagent-model-policy-0.6.0.tgz` |
| SHA-256 | `c8cdad9dcb45acb7320671dd46e3b651a614346de3ee1c7e2de1f6d63f0c0a32` |
| SHA-1 | `37a99e31c9238e3ad3dbb3e1191a72314843d207` |
| Integrity | `sha512-yN/XTrC1GpxeEize3RtHyVHMl3lM2fG5oiQ9vZ/ZrYXQWtSJKPeXodUE54B4I/BlCZFbBvLZgmvfgbJc6SsIww==` |
| 测试 | `npm run check`、`npm run check:contract`（0 failures / 1 既有 note）、`git diff --check` 通过；host+management 229 通过；client 125 通过；全量 490 通过 + 1 跳过（Windows 符号链接） |
| 真实界面（Web 0.3.0-rc.2 实例，本版构建） | 已做：左侧全局面板列出现「子智能体模型策略」（在「代码评审」之后）；点击后中央区整屏展开三行页面；全局策略编辑器候选来自宿主授权（7 个）；保存后 `global.json` revision 15 落盘，页面显示「全局-1 · qwen3.8-flash · deepseek-v4.1-flash」；开关关闭后同一会话 `effective.source=host`，重新开启后 `effective.source=global`（preview v15）；项目已启用的工作区 `effective.source=project`（灵-1），优先于全局；会话选「固-2」后 `effective.source=session`（会话优先于项目）；`scope.effective=project` 显式交接后 `effective.source=project`（灵-1），设回 session 后回到 `session`；会话策略面板显示「当前生效 全局-1」只读提示，作用域行无「已选用」 |
| 真实委派回读 | 已做：在全局生效的会话中让模型实际调用 `delegate_with_policy` 派生子会话（回复 `OK`）。洞察页显示「全局-1 / 已释放」1 条；展开：请求模型 `opencode-go/deepseek-v4.1-flash`、判定来源「LLM 按能力卡选择」、实际模型 `opencode-go/deepseek-v4.1-flash`、证据 `assistant/message`；`runs` 记录 `strategyName=全局-1`、`version=17`、`evidenceSnapshot.actual` 同模型。观察：委派完成当场洞察列表为 0，刷新页面后才显示该条（本版行为） |
| 测试临时物 | 独立 web 实例（0.3.0-rc.2，端口由系统分配）；新增临时工作区 `dsh-f76-global-ws` 与临时会话用于全局生效验证；`$DSH_HOME/storages/lez_subagent_policy/global.json` 留有测试用全局策略（「全局-1」，revision 17，enabled）；可由负责人在界面里停用/清除 |

本节记录本地构建，不表示已发布；registry 与标签状态仍以实际回读为准。
## 0.6.0 发布记录

GitHub 侧已发布（2026-12-15）：PR #11 合并到 `main` 后，从 `1bba605` 的导出在 `release/0.6.x` 提交清洗副本并打标签；npm 侧由负责人执行，此处不写未回读的 registry 结论。

| 项 | 值 |
|---|---|
| 公开验证源码 | `main` 的 PR #11 合并提交 `664dcb5`；其后 `1bba605` 仅对三张 README 截图做脱敏处理，导出以 `1bba605` 为准 |
| 清洗提交 | `d3fc8db`（`release/0.6.x`，提交信息 `release: 0.6.0`），27 个文件与导出逐文件一致 |
| tag | `v0.6.0`（附注标签，指向 `d3fc8db`），不可移动 |
| GitHub Release | https://github.com/ChenMuDX/dsh-subagent-model-policy/releases/tag/v0.6.0 |
| 干净导出 | 27 个文件，路径/凭据/台账扫描 0 命中，清单摘要 `6ee0bc1c0d2c3b291d1b81a49e6319cba36bd1eaeefccd7371e423cdd0e37122` |
| npm 包 | 由导出副本 `npm pack --ignore-scripts` 生成，14 个文件，127.2 kB |
| tarball SHA-256 | `c8cdad9dcb45acb7320671dd46e3b651a614346de3ee1c7e2de1f6d63f0c0a32` |
| tarball SHA-1 | `37a99e31c9238e3ad3dbb3e1191a72314843d207` |
| Integrity | `sha512-yN/XTrC1GpxeEize3RtHyVHMl3lM2fG5oiQ9vZ/ZrYXQWtSJKPeXodUE54B4I/BlCZFbBvLZgmvfgbJc6SsIww==` |
| npm 侧 | 待负责人发布后回填 registry 摘要 |

## 0.5.3 发布记录

GitHub 与 npm 两侧的发布由负责人执行；本节记录本地交付物与验证范围，不写未回读的 registry 结论。

| 项 | 值 |
|---|---|
| 源码 | `main`（F‑75 适配 DSH `0.3.0-rc.1` 的本地后端声明） |
| 修复 | `index.js` `delegate_with_policy` 接受 `continuable: true` 或 `prepareContinuable()` 两种后端声明；`engines.dsh` 放宽为 `^0.2.2-rc.1 \|\| ^0.3.0-rc.1` |
| 验证 | `npm test` 455 项、454 通过、0 失败、1 跳过（Windows 符号链接）；`npm run check`、`npm run check:contract` 通过 |
| 实机验证 | DSH `0.3.0-rc.1`（desktop profile，安装包 `FileVersion` 与 asar 内 `release.version` 均为该版本）：插件加载后 `delegate_with_policy` 可用，委派成功，不再报「此本地后端缺少所需能力」 |
| 覆盖的声明范围 | DSH 的插件需求判定按 `semver.satisfies(..., { includePrerelease: true })` 求值，因此 `^0.3.0-rc.1` 同时覆盖 `0.3.1-rc.1` 及 0.3 线后续预发布；`0.3.1-rc.1` 本身未实机运行过，README 只把它写成声明范围，不写成已验证版本 |
| 干净导出 | 24 个文件，路径/凭据/台账扫描 0 命中，清单摘要 `3e07fa90d7b06388be89b2ce5b84d6f0a401c5fb87dd8ad70318653c4094e196` |
| npm 包 | 由导出副本 `npm pack --ignore-scripts` 生成，14 个文件，110.9 kB |
| tarball SHA-256 | `0c6b9cd72907563447e8d39ac02b2f799c3aec74dd2f3c0becc0ea4b6ad4bbbd` |
| tarball SHA-1 | `c8397545fe3f05df3d2d8458e5a0d379e160a52e` |
| Integrity | `sha512-OfihINa0oy++rD0vOzOW4QcAZICibkMC45FLIcqG99hSqc+5sesPRkv+VDPUD0lsfvOjKycO2IriESF06Tc+kA==` |
| 导出缺陷与修复 | 首次构建时 `scripts/export-public.mjs` 的 `HISTORY_SECTIONS` 仍停在 `0.5.1`，导出的 CHANGELOG 把刚发布的 `0.5.2` 整段丢掉（F‑77）。已补 `0.5.2` 并加行为断言：`HISTORY_SECTIONS[0]` 必须是仓库变更日志里除当前版本外最新的那一段，且列出的每段都真实存在。上表摘要来自修复后的构建 |

发布后须以 registry 回读的 tarball 摘要替换上表的本地摘要，才算完成回读。

## 0.5.3 发布记录

npm 与 GitHub 两侧均已发布（2026-12-14）。

| 项 | 值 |
|---|---|
| 公开验证源码 | `main` 的 PR #9 合并提交 `1f1d296`；其树对象 `0d398062` 与做全量回归的 `e6a41a4` 相同 |
| 清洗提交 | `9b047f3`（`release/0.5.x`，提交信息 `release: 0.5.3`），24 个文件与导出逐文件一致（0 差异） |
| tag | `v0.5.3`（附注标签，指向 `9b047f3`），不可移动 |
| GitHub Release | https://github.com/ChenMuDX/dsh-subagent-model-policy/releases/tag/v0.5.3 |
| npm 构件 | `https://registry.npmjs.org/@lienze/dsh-subagent-model-policy/-/dsh-subagent-model-policy-0.5.3.tgz` |
| registry shasum（SHA-1） | `c8397545fe3f05df3d2d8458e5a0d379e160a52e` |
| registry integrity | `sha512-OfihINa0oy++rD0vOzOW4QcAZICibkMC45FLIcqG99hSqc+5sesPRkv+VDPUD0lsfvOjKycO2IriESF06Tc+kA==` |
| 包与源码核对 | 从 registry 下载 0.5.3 并解包，14 个文件与本标签导出目录**逐字节一致**（0 差异） |
| 导出缺陷与修复 | 首次构建时 `HISTORY_SECTIONS` 仍停在 `0.5.1`，包内 CHANGELOG 缺 `0.5.2` 整段（F‑77）。已补并加断言：该列表首项必须是仓库日志里除当前版本外最新的版本 |

**发布顺序说明**：npm 先在 2026-12-14 完成发布，因此标签必须指向产出该包的那棵树（`1f1d296` 的导出），否则重新导出会与 registry 摘要不一致。README 的「0.5.3 更新要点」是在发布之后补到 `main` 的文档改动，**不在 `v0.5.3` 标签树内**；标签树里的 README 与 npm 包内 README 一致。这是刻意取舍：宁可让 README 的版本要点晚一步，也不让标签与已发布构件产生字节差异。

## 0.5.2 发布记录

GitHub 侧已于 2026-12-11 发布；npm 侧由负责人执行，本节不写未回读的 registry 结论。

| 项 | 值 |
|---|---|
| 公开验证源码 | `b4371db`（分支 `feat/strategy-default-templates`，PR #8） |
| 合并提交 | `227c01d`；其树对象 `755b4c66` 与验证提交的树相同，故全量回归结论适用于发布树 |
| 清洗提交 | `83f68a2`（`release/0.5.x`，提交信息 `release: 0.5.2`），24 个文件与导出逐文件一致（0 差异） |
| tag | `v0.5.2`（附注标签，指向 `83f68a2`），不可移动 |
| GitHub Release | https://github.com/ChenMuDX/dsh-subagent-model-policy/releases/tag/v0.5.2 |
| 干净导出 | `npm run export:public -- --out <仓库外目录>`，24 个文件，路径/凭据/台账扫描 0 命中 |
| 导出清单摘要 | `9db032e136f7cbe9ae0ee76f0507fffd68fe39a891d33795a2800a6a39a2166e` |
| npm 包 | 由导出副本 `npm pack --ignore-scripts` 生成，14 个文件，解包 403.9 kB |
| tarball | `lienze-dsh-subagent-model-policy-0.5.2.tgz`，112.7 kB |
| tarball SHA-256 | `ed0f79246cf142ce67dfca491ecf7569b2a92a92a1cf9087cd2b77290112d03a` |
| 包内版本 | `package/package.json` 为 `0.5.2` |
| 逐文件核对 | 包内 14 个文件与导出副本逐字节一致（0 差异），无 BOM、无 CRLF |
| 导出与提交对照 | 24 个文件中 22 个与提交内容字节一致；`.gitignore` 与 `package.json` 按导出脚本的既定规则改写（公开树 `.gitignore`、移除引用 `test/`、`scripts/` 的 `scripts` 字段），不是漂移 |

上面的 tarball 摘要来自本机构建，**不是 registry 回读**；npm 发布后应以 registry 下载包的摘要补记，工具链不同时归档摘要可能变化，遇差异先逐文件比对。

## 复验已发布的 0.5.1

`v0.5.1` 的正式源码来自 `release/0.5.x`；它早于这次公开主线迁移。迁移 PR 的验证提交是该版公开复验入口：运行测试后重新导出，并按仓库 Git 属性比较文本、按字节比较资源，可核对 24 个发布文件。现有 npm 包有 14 个文件；若重新打包的归档摘要因工具链或换行不同而变化，先逐文件比对，不能把它写成 registry 原包。发布时已核对的 npm 0.5.1 tarball SHA-256 为 `0f5beba5d572968366a963c20dfe8677530b46db6b92a4869305dde8da6b154d`。
