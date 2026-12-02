# 子智能体模型策略 · Subagent Model Policy

简体中文 · [English](https://github.com/ChenMuDX/dsh-subagent-model-policy/blob/main/README_en.md)

[![npm](https://img.shields.io/npm/v/%40lienze%2Fdsh-subagent-model-policy.svg?style=flat-square)](https://www.npmjs.com/package/@lienze/dsh-subagent-model-policy) [![npm downloads](https://img.shields.io/npm/dm/%40lienze%2Fdsh-subagent-model-policy.svg?style=flat-square)](https://www.npmjs.com/package/@lienze/dsh-subagent-model-policy) [![GitHub](https://img.shields.io/badge/GitHub-ChenMuDX%2Fdsh--subagent--model--policy-blue.svg?style=flat-square&logo=github)](https://github.com/ChenMuDX/dsh-subagent-model-policy) [![GitHub stars](https://img.shields.io/github/stars/ChenMuDX/dsh-subagent-model-policy.svg?style=flat-square)](https://github.com/ChenMuDX/dsh-subagent-model-policy) [![License](https://img.shields.io/badge/license-MIT-blue.svg?style=flat-square)](LICENSE) [![Listed on dsh-plugin.org](https://dsh-plugin.org/badges/listed.svg)](https://dsh-plugin.org/plugins/chenmudx/dsh-subagent-model-policy)

作者：lez · 版本 `0.5.0` · 目标宿主 DeepSeek Harness `>=0.2.2-rc.1`（最低支持标准）· Node `>=24.12.0`。

> **0.5.0 关键变更**（2026-11-27 实施，2026-12-02 补充直接点选）：
> - **共享策略库**：策略与模型池、能力卡同属工作区一份，会话与项目各选一条。在某一层的列表里点策略即由该层生效；两层指向同一条策略时，在另一层的列表里点同一条就把决定权交给那一层，另一层的选用保留。右侧「编辑」只改内容，不改变选用。
> - **模型池是唯一来源**：移出模型会在保存时同时从引用它的策略中移除，不再有「需调整」的失效引用；固定策略目标丢失后需重新指定，重新指定前不可用，生效自动落到下一层。
> - **插件开关**：策略页新增会话级开关，关闭即「DSH默认」（本会话交由宿主决定），再打开回到跟随项目。
> - **面板重排**：首页只回答「本会话下一次委派用什么」，只保留两个范围入口与插件开关；选用与切换都在目标范围的列表里完成，没有单独的「使用」按钮，也不会清除另一层的选用。生效层高亮，策略名直达编辑；模型池勾选先入草稿并实时预览影响；使能范围、新会话默认与限制区块从面板移除（后端能力保留）。
> - **选中指示器**：选用圆圈放大为 20px 外圈 + 10px 内点，与原型一致。
> - **从 0.3.x 升级**：首次进入工作区时，旧会话库中的策略、模型池与能力卡自动合并进共享库，已启用策略转为会话指针；工作区外会话行为不变。

在当前会话中管理子智能体的模型选择策略、候选模型池与执行证据：工作区内一份共享策略库，会话与项目各选一条，模型池是唯一来源。默认关闭；安装不会改变主模型、其他会话的模型选择或宿主授权。

## 安装

在 DeepSeek Harness 的插件管理器中安装：

```text
@lienze/dsh-subagent-model-policy@0.5.0
```

安装后按当前 Harness 的方式重载插件与页面；源码修改不等于运行实例已更新。若当前 Harness 使用 CLI 管理 profile，按该版本文档把同一包说明符加入对应 profile。

包名中的 `@lienze` 是发布账号的 scope；插件内部的存储域、命令与工具名沿用历史前缀 `lez-`，不影响安装、升级或已保存数据。

## 首次使用

按下面顺序即可完成一次完整设置；各项语义以后面对应小节为准。

1. **安装并启用插件**：在宿主左侧「插件」面板完成 `@lienze/dsh-subagent-model-policy@0.5.0` 的安装与启用，并按当前 Harness 的方式重载插件与页面。

![宿主「插件」面板：安装、启用和配置插件](https://raw.githubusercontent.com/ChenMuDX/dsh-subagent-model-policy/main/docs/images/host-plugin-manager.png)

2. **确认宿主子智能体授权**：宿主内置「子智能体」配置决定最大递归深度、并行数量上限，以及允许 Agent 为子智能体选择的模型；本插件只在这些宿主已启用的候选中选择，不会扩大宿主授权。首次使用先在宿主侧确认这两组设置。

![宿主「子智能体」配置：运行限制与模型选择](https://raw.githubusercontent.com/ChenMuDX/dsh-subagent-model-policy/main/docs/images/host-subagent-config.png)

3. **建立模型池**：点会话标题栏的「子智能体模型策略」按钮打开面板。在「模型池」页勾选候选模型，按需查看或编辑能力卡，再保存模型池。保存前会预览对已有策略的影响；同一工作区的会话共享模型池和能力卡。

![模型池：勾选候选模型并查看能力卡](https://raw.githubusercontent.com/ChenMuDX/dsh-subagent-model-policy/main/docs/images/modelPool-v0.5.0.png)

4. **新建策略**：在「策略」页进入「本会话」或「项目」的选用列表，点「新建策略」。填写名称并选择选型方式：固定模型从池里单选一个；按能力卡自选从池里勾选候选并填写路由规则。保存新策略只将其存入共享策略库，不会自动选用。

![新建策略：选择固定模型或按能力卡自选](https://raw.githubusercontent.com/ChenMuDX/dsh-subagent-model-policy/main/docs/images/stEdit-v0.5.0.png)

5. **选用策略**：回到目标范围的列表，直接点策略条目即可选用，无需另点「使用」；右侧「编辑」只修改策略，不负责选用。会话和项目可以各选一条；即使两层选的是同一条，也可在另一层的列表中点它，将决定权切换到该层并保留另一层的选用。

![本会话选用策略：直接点选策略条目，编辑入口独立](https://raw.githubusercontent.com/ChenMuDX/dsh-subagent-model-policy/main/docs/images/stSelect-v0.5.0.png)

6. **委派并看证据**：是否委派仍由任务决定。委派发生后在「执行洞察」页查看创建时的策略与实际响应路由；`assistant/message` 是实际响应证据，`request/header` 只代表拟请求路由。

### 首次常见问题

- **保存后没有变化**：只保存未开启的策略只更新策略库，不生效；开启中策略的新内容在下一次主 Agent 模型调用时生效，已创建的子智能体不追溯改变。
- **模型池里没有期望的模型**：模型池只显示宿主当前允许的候选；先在宿主侧启用该模型，插件不管理 API Key 与授权。
- **委派时报模型不匹配**：固定模式下与策略不符会报错而不是静默替换；原生入口不能指定目标模型被拒时，改用 `delegate_with_policy`。
- **想换策略或停用**：在「本会话」或「项目」的列表里点另一条即改选；两层用同一条时，在另一层的列表点同一条就把决定权切过去，另一层仍保留。或把插件开关关到「DSH默认」——不删除策略、不改主模型、不终止已创建的子智能体；关闭会同时放弃本会话自选，再打开即回到跟随项目。启用中的策略需先关闭才能删除。

## 入口

会话标题栏的「子智能体模型策略」按钮，或右侧栏页签中的同名入口。面板包含三个页面：

- **策略**：当前生效的策略（点名称直达编辑）、「本会话」与「项目」两个范围入口（进入后在该范围的策略列表里点选即完成选用）、插件开关。
- **模型池**：候选勾选（先入草稿、保存前预览影响）与能力卡。
- **洞察**：本插件记录的真实创建与响应证据。

## 策略语义

- **固定模型**：委派只使用选中的模型；不匹配时报错，不静默替换。
- **Agent 自选**：从池内候选子集中选择，并在委派时显式填写精确 provider/model。
- **一份共享策略库**：工作区内所有会话与项目共用；会话与项目各持一个选用指针，另有一处「决定层」标记当前由哪一层说了算。在某一层的列表里点选即由该层生效；两层都指向同一条策略时，在另一层的列表点同一条即改由那一层决定，另一层的选用保留。两层都不可用时由宿主决定。
- **项目默认不被重复写**：在「项目」列表点选已经是项目默认的策略，只改变本会话的决定来源，不重写共享库版本；在「本会话」列表点选不会改动项目默认。
- **插件开关关闭＝「DSH默认」**：本会话交由宿主决定，两个指针都不生效；关闭会同时放弃会话自选，再打开即回到跟随项目。
- 保存启用中的策略后，新内容在下一次主 Agent 发起模型调用时生效；保存非启用策略只更新策略库，选用后才生效。已创建的子智能体不追溯。
- 无改动重复保存不制造新版本。
- 本会话或项目仍选用的策略不可删除；请先在对应列表改选其他策略。仅把决定权交给另一层不会清除该层的选用。

## 模型池与限制

- 模型池只列出当前宿主允许的候选；勾选不会扩大宿主授权，也不管理 API Key、连接或官方授权。
- **模型池是唯一来源**：移出模型会在保存时同时从引用它的策略中移除（含默认模型与固定目标），不留失效引用；固定策略目标丢失后留在库中，重新指定前不可用，生效自动落到下一层。
- 模型行显示宿主提供的思考等级与能力卡；未提供时不猜测等级名。内置预设能力卡会填充命中预设的空白条目并标记「预设」，已保存的用户内容（包括留空）不被覆盖；任何候选都可查看、编辑或恢复预设，不会因此自动入池。
- **限制跟随宿主**：并发与递归由宿主上限约束，本版本不在面板管理限制细节；无法读取宿主并发容量时，选用会被拒绝并说明原因。

## Agent 工具

- `subagent_policy`：读取策略、模型说明、注入预览与运行回读。
- `delegate_with_policy`：创建本地 fresh/fork 子智能体，返回子会话 id；自选模式必须显式提供精确 provider/model 和一句选择依据。完成后由原生 subagent 运行时投递结果。

策略保存不自动创建子任务；是否委派仍由用户任务与 Agent 决定。

## 原生入口边界

原生 `subagent`、`subagent_fork`、`workflow`、`spawn_teammate` 的本地创建只做准入校验，不代填或改写模型参数。固定/自选模式下，原生入口不能指定目标模型时可能被拒绝，此时应改用 `delegate_with_policy`。插件不 monkey-patch、不替换官方工具，也不保证外部后端或非本地创建。

## 证据语义

- `assistant/message`：从子会话自身后缀的模型消息读取实际响应路由。
- `request/header`：只说明拟请求路由，不显示为实际响应。
- `pending`：尚无证据。
- 子 Agent 自述、模型说明和请求配置不能替代实际响应证据。执行洞察保留创建时的策略名，不随之后重命名或删除改写。

## 范围与暂缓

- 覆盖当前会话内的共享策略库、模型池与默认内容；同一注册工作区内的会话共享策略库、模型池、能力卡与项目指针。不修改宿主授权、主模型、官方 profile 配置或原生工具参数。
- 宿主撤销授权后，已绑定子 Agent 的后续请求由宿主拒绝，插件不静默回退。
- 0.5.0 已于 2026-12-02 重装到 Web profile 并逐文件校验一致；真实 Web 的外观与交互验收、桌面安装与验收仍待用户完成。深度/存活真实超限等场景仍暂缓；合成测试通过不等于这些场景已实测。从 0.3.x 的旧存储会在首次进入工作区时自动迁移，工作区外会话行为不变。

## 卸载

通过 Harness 插件管理器禁用或移除 bundle。插件保存的会话策略与执行记录保留在宿主 storageDomain；重新启用后仍可读取。不要手动编辑 profile 生成的 `package.json`、`cordis.patch.yml` 或 `cordis.yml`。

## 许可证

MIT。见 [LICENSE](LICENSE)。
