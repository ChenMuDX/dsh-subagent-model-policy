# 测试路书

本路书用于公开源码的自动化回归，不要求 DSH、模型账号、发布凭据或私有仓库。测试使用合成策略、Host 和发布夹具。以下命令默认从公开 GitHub 工作副本根目录运行。

## 1. 从干净工作副本运行

准备 Node.js（至少满足 [package.json](../package.json) 中的 `engines.node`）、pnpm 和 Git。发布流程的动态模拟还需要 Bash：Linux/macOS 使用系统 Bash，Windows 使用 Git for Windows 的 Git Bash（如未被检测到，可用 `GIT_BASH` 指定可执行文件）。不要链接另一项目的 `node_modules`。

```sh
git clone https://github.com/ChenMuDX/dsh-subagent-model-policy.git
cd dsh-subagent-model-policy
pnpm install --frozen-lockfile --ignore-scripts
npm run check
npm run check:contract
npm test
git diff --check
```

以本次输出的通过、失败和跳过为准，不把测试总数写死。Windows 下创建符号链接可能需要开发人员模式或相应权限；缺 Bash 会跳过动态发布模拟。跳过不是通过：影响合入范围时，在具备前置条件的环境补测。不要仅为了跑测试而修改生产 profile 或扩大模型授权。

`npm run check` 只做语法门禁；`npm run check:contract` 是零依赖的契约自查，只覆盖无法用行为断言表达的那几项：用户可见失败文案必须是中文、上限只能有一个来源、注入的服务必须被使用、版本与文档一致，以及编码行尾等卫生规则。改动这些契约时一并更新脚本，并确认脚本仍能抓到故意的破坏（例如把一条失败文案改成英文、让一个上限被写死两遍、注入一个不用的服务、插一个死 i18n 键）。`npm run verify` 会依次执行语法检查、契约自查、测试与打包预检。

其余契约由行为测试负责，格式检查不重复断言它们：

| 契约 | 行为测试入口 |
| --- | --- |
| 命令动作集合、分派分支与字段白名单 | `test/host.test.js` 逐个驱动每个声明的动作 |
| 宿主快照与面板守卫 | `test/host.test.js` 把宿主产出的快照喂给面板自己的守卫 |
| 中英字典键集合与占位符 | `test/client.test.js` 读取两个字典后比较 |

改动上表里的契约时改对应的测试，并确认测试仍能抓到故意的破坏（例如删掉一个宿主快照字段、给某个动作换掉白名单、把一个字典键的占位符改名）。

## 2. 按改动定位测试

| 模块 | 用例入口 | 重点 |
|---|---|---|
| 策略与存储 | [policy](../test/policy.test.js)、[management](../test/management.test.js) | 精确路由、模型池与能力卡、旧记录兼容、越权或非法输入被拒绝。 |
| Host 与生命周期 | [host](../test/host.test.js)、[lifecycle](../test/lifecycle.test.js) | 用户写入门槛、会话和项目版本、撤销授权、并发约束、卸载和证据语义。 |
| 面板与清单 | [client](../test/client.test.js)、[panel](../test/panel.test.js)、[manifest](../test/manifest.test.js) | 首页/选用状态、停用、双语、过期响应、声明的入口与资源。 |
| 导出与发布 | [export](../test/export.test.js)、[verify](../test/release-verify.test.js)、[prepare](../test/release-prepare.test.js)、[hardening](../test/release-hardening.test.js)、[workflow](../test/release-workflow.test.js) | 白名单、清洗、发布前置条件、归档内容及摘要、线上流程的离线模拟。 |

定向例子：`node --test --test-isolation=none test/host.test.js test/panel.test.js`；加 `--test-name-pattern` 可按用例名筛选。定向通过后仍需在合入前跑全量。涉及发布门禁的改动不能以缺 Bash 跳过来放行。发布门禁的动态测试从不可部署的[夹具](../test/fixtures/publish-npm.yml.fixture)读取步骤，在临时目录用 stub 替代 npm、gh 和 git；找不到预期 stub 时中止。不要把夹具放进 `.github/workflows/`，不要在真实 shell 中复制执行夹具的发布步骤。

## 3. 核对正式标签的发布内容

先检出 Release 说明中记录的公开验证源码 SHA（不要用后来演进的 `main` 验证旧版），执行上述回归。然后从该源码用 `npm run export:public -- --out <新目录>` 导出。与正式标签的源码逐文件核对：文本按 Git 属性规范化，图像按字节比对。对导出目录执行 `npm pack --dry-run --ignore-scripts` 查看 npm 清单；必要时实际打包、解包和比对摘要。**这些步骤不执行 `npm publish`。** 版本与仓库分工见 [发布规范](RELEASE.md)。

## 4. 真实宿主验收单独记录

Host 或 UI 行为改变时，在获授权的独立测试环境验证真实装载和 Desktop 操作。需要真实委派时用专用测试工作区和已授权的小任务，核对实际响应的 `assistant/message` 来源；请求头、原型截图和合成测试都不能替代它。对外只记录测试范围、通过/失败/未验证项；不要附上私有会话、路径或凭据。

已有一次采集记录在[目视基线](../test/VISUAL-BASELINE.md)：它给出采集时的插件与宿主版本、实测对比度，以及「改了哪段代码 → 需要复验哪一项」的对应表。改动后据此判断需要复验或补测哪些项；未列出的改动不默认要求复验。
