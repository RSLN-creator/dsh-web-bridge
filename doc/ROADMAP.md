# 路线图：从「能跑」到「敢长期放手跑」

本文件回答一个问题：**接下来按什么顺序做什么、做到什么算完。**
它只写**未来框架与退出条件**；已经发生了什么在 [`progress.md`](progress.md)，
为什么要做在 [`PROJECT-INTENT.md`](PROJECT-INTENT.md)，缺陷欠账在
[`long-term-issues.md`](long-term-issues.md)，任务面板的需求在
[`REQUIREMENTS-TASKBOARD.md`](REQUIREMENTS-TASKBOARD.md)。

建立时间：2026-09-17（0.16.4 轮）。**版本推进不改本文件**：一轮做完就把它的
「当前坐标」换成新读数、把做完的阶段标上日期。

---

## 〇、站点差异外移：`lib/sites/<siteId>.js`（P2）

> **本节是 [`CODE-STRUCTURE.md`](CODE-STRUCTURE.md) 与 [`diagnosis-2026-09-16.md`](diagnosis-2026-09-16.md) §6.1
> 所引用的「站点差异外移」的落点。**
> 2026-09-30 补写：此前那两处引用写的是「`ROADMAP.md` 第 2 节」，
> 而本文件的分节里**没有**对应内容——那是死引用。补节而不是删引用，因为要做的事是真的。

**要解决的问题**：站点知识散落在 **4 个文件**（`providers.js` / `contract.js` / `decoder.js` /
`browser-driver.js`），于是「新增一个站点要改 4 处」、「网页改版要跨文件找」、
以及最贵的一种——「改一个站点，影响到所有人」。后者**已经真实发生过**：
`git log -S` 取证显示 `e828f20`（GLM/z.ai 会话身份）同时改了上下文预算闸与限流截断帧识别。

**目标形态**（每站点一个文件，导出**同一形状**的对象）：

```
lib/sites/<siteId>.js
  { meta,          // origin / 选择器 / 模型目录（现 providers.js 的 site() 载荷）
    decoder,       // 解码器族选择（现 decoder.js 的按站点注册项）
    modelSelect,   // 选模型（现 model-picker.js 的站点分支）
    teaching,      // 教学立场与传输形状（现 agent-preset.js 的 2 个特例）
    nav,           // 会话地址三态（现 contract.js 的 navContractFor）
    capabilities } // antiBot / rootPathForSpa / staticOrigins / experimental
```

**为什么是这个形态，而不是按站点复制隔离**——三条实测理由
（完整论证见 [`research/2026-09-26-dwb-site-modularity-audit.md`](research/2026-09-26-dwb-site-modularity-audit.md) §五）：

1. **复制在本仓库产生过漂移，而不是隔离。** `lib/browser-driver.js` 里曾有三份**逐字相同**的
   `ANSWER_SELECTOR` 字面量，代价是「修一处、忘两处」：判据用的节点与兜底交出去的节点
   不是同一个，读数自相矛盾且看不出来。
2. **复制会让公共缺陷的修复成本乘以站点数。** 0.19.16 的 `finish()`「失败分支丢弃已解内容」
   缺陷**一次修了 4 个解码器族**（`JsonLinesDecoder` / `OpenAiSseDecoder` / `ChatGptDecoder` /
   `ClaudeSseDecoder`）；若按站点复制，那一次要改 4 份且必然漏修。
3. **真正提供隔离的是「文件边界」，不是代码副本。** 前者改一个站点只动一个文件；
   后者改一个公共判据要动 N 个文件。

**风险与做法**：**风险中**。迁移期两套路径并存，必须靠护栏钉住行为不变。
**逐站点迁移，DeepSeek 先行**（它特例最多、收益最大）；其余 9 站继续走 `genericContract`
兜底，**一行不动**；每迁一个站点跑一次全量单测。

**判据（每步都要满足）**：迁移前后 `providers.js` 的 `SITES`、`providerIdsForRegistration()`、
`listAllModels()` 的输出**逐字相同**——写成护栏断言，不是肉眼比对。

**明确不动的三处**（本轮与以后都不要顺手改）：

| 位置 | 为什么不动 |
| --- | --- |
| `agent-preset.js` 的站点 if 链 | [`CODE-STRUCTURE.md`](CODE-STRUCTURE.md) §四明确：它**不该拆**——5 代分支服务同一个协议，拆开会制造两套协议漂移（本仓库三次泄漏事故的老路） |
| `index.js` 的 `siteId === 'deepseek'` ×5 | 它是**测试注入契约**而非站点特例（`driverFor('deepseek')` 必须仍返回注入的 driver）。只抽具名谓词，不改行为 |
| `decoder.js` 的族内继承 | 这是**正向**耦合（共用基类 + 按站点子类），正是「既不复制、又隔离」的形态。保持并推广 |

**工作量未知（如实）**：`diagnosis-2026-09-16.md` 说「不是大重构」，但**没给行数/文件数读数**，
本文件也没有。**以 DeepSeek 的实际改动量作为估算基线**，再决定其余 9 站的排期。

---

## 一、当前坐标（2026-09-30 实测读数）

| 项 | 读数 | 取法 |
| --- | --- | --- |
| 工作树 | **0.19.49** | `package/dsh-webcode-bridge/package.json` |
| 已装（web profile） | **0.19.48**（profile 钉 `dsh-webcode-bridge-0.19.48.tgz`） | `~/.dsh/profiles/web/package.json` |
| 运行中的进程 | **0.19.48**，`hash=605d7d3b1297` | `GET http://127.0.0.1:3080/__webcode/status` |
| 宿主 DSH（实装） | **0.1.7-alpha.2** | `npm ls -g --depth=0` |
| 宿主 DSH（npm 标签） | `latest = next = 0.2.0-rc.2`，`alpha = 0.1.7-alpha.2` | `npm view @deepseek-ai/dsh dist-tags --json` |
| 未提交改动 | **0 项**（干净） | `git status --short` |
| `lib/` 规模 | **48 个模块 / 34,570 行** | 同 `wiki/tools/gen-index.mjs` 口径 |
| 单测文件 | **116 个**（台账 `单测基线` 必须与它逐字相等） | `node scripts/check-ledger.mjs` |

> **本表最重要的一行已从「未提交改动」换成「已装 ≠ 工作树」**（0.19.48 vs 0.19.49）：
> 0.16.x 那次「59 项未提交」的欠账已经还清，而**装机漂移**是现在真实存在的那一个——
> 它会让「改完看着好了」与「用户实际跑的还是旧的」同时成立。
> 消掉它的完整流程见 [`../wiki/tasks.md`](../wiki/tasks.md) 的 R7 与 R8。

---

## 二、阶段划分（P0 → P5）

排序原则来自用户原话：「**team 最后实现，优先解决前面问题**」
（`doc/progress.md:1233`）。即：**先把已有的路修到能用，再往上加新面板**。

### P0 · 装机与提交（收口，最高优先）

**做什么**：把 0.16.4 打包 → 校验 → 装进两个 profile → 重启 → 重新核对运行版本；
并把 0.16.x 五轮的改动**分刀提交**进 git。

**为什么排第一**：现在「工作树 0.16.4 / 已装与运行 0.16.3」这一行本身就是风险——
交付物与工作树不一致，而它与「59 项未提交」叠在一起，等于**没有任何可回滚的基线**。

**判据 / 退出条件**（每条都能自己跑一遍）：

1. `pnpm pack` + `node scripts/verify-pack.mjs` → 逐文件 sha256 与工作树相同、接线完好，退出 0；
2. 两个 profile 的 `node_modules/dsh-webcode-bridge/package.json` 均读到 **0.16.4**；
3. 重启后 `GET /__webcode/status` → `version=0.16.4`（哈希与本轮 build 一致）；
4. `git log origin/main..HEAD` 非空且每一刀都能独立 `git revert`；提交前逐刀跑
   `check-ledger` / `lint-comments` / `check-repo-hygiene` + 相关单测文件。

### P1 · 三条根因的真机验收（0.16.4 的判据必须在真机上读一次）

**做什么**：把本轮三条修复的真机读数取回来，逐条贴进 `progress.md`：

| 要验证的 | 真机判据（可核对） |
| --- | --- |
| 会话连续性 | 连续三轮的 `navTrace`：`requestedFresh` 全为 `false`、`messageChars` 只有首轮是四十万级；`GET /__webcode/session-slot` 与落盘文件一致 |
| 标记畸变 | 出现畸形标记的那一轮，会话里**不再有协议原文**（`POST /__webcode/history` 的 assistant 消息里搜不到标记字符） |
| 附件形态 | `POST /__webcode/attach-probe` 的 `{ ok, evidence, selector, cleaned }`；`/status.driver.attachTransport` 不再恒 `ATTACH_NOT_CONFIRMED` |

**纪律**：站点风控节制——探针间隔 ≥20s、单站点 ≤3 次，命中风控页立即停
（`doc/PROJECT-INTENT.md` §3.5）。**不做成 CI 门禁**：真机验收是人工矩阵，
由维护者按发版节奏跑（`doc/ci-cd.md` §9）。

**退出条件**：三条各有一段「读数 + 取法 + 时间」写进 `progress.md` 的 0.16.4 段；
凡没有读数的，明确写成「未验证」而不是「已修好」。

### P2 · 任务面板项目化：骨架 + 只读图 + 手工填单 + 审批态

**做什么**：按 [`REQUIREMENTS-TASKBOARD.md`](REQUIREMENTS-TASKBOARD.md) 的 R1–R6
落地数据层与读写面：插件自有存储域（`webcode-tasks/projects.json` +
`tasks-<projectId>.json`）、只读图诊断（复用 `lib/task-graph.js` / `lib/task-plan.js`）、
左侧入口与右侧标签收口、手工填单 → `awaiting-approval` → 审批后 `ready`。

**这一阶段刻意不做**：图编辑器、cron 自动派发、自动开子代理闭环。理由：
三者都依赖「调度触发者」这个还没定的问题（见 P3），先做会把一个未定的语义钉死。

**判据 / 退出条件**：

1. 同一份任务的存储 → 读回 → 审批 → `ready` 全链路有测试；删会话不丢任务；
2. 就绪（依赖满足）与可执行（资源/授权可用）**在数据结构上分开**，面板分别呈现；
3. 拿不到官方 `ctx.subagents` 时**抛可识别错误**（`TASK_DISPATCH_UNAVAILABLE`），
   绝不伪造「已派发」——这是从 0.15.x 那几族「说做了其实没做」换来的纪律；
4. 右侧标签的移除必须与左侧入口同时验证（`sidebar.panellist` 与同名 `main` 座位成对，
   上一轮已经因为「只注册一半」踩过一次，见 `doc/progress.md` 0.16.0 §二）。

### P3 · 调度与自动推进（先把语义定下来，再写代码）

**做什么**：回答 `doc/research/task-board-vs-agentteams-graph.md` §3 的五个**必须项**，
并把答案写进文档（不是先写调度器）：

| # | 必须定的语义 | 为什么必须先定 |
| --- | --- | --- |
| ① | 边是「完成即释放」还是「成功才释放」（`after-success` / `after-settle` / `after-attempt`） | 两个参考实现都只有一种，而「失败也要跑」（清理/回滚）表达不出来 |
| ② | 派发是 push（调度器唤醒）还是 pull（owner 取） | 决定「谁来叫醒一个就绪节点」；cron 的「拒绝就滚到下一次」在图上是**不可恢复的丢就绪** |
| ③ | 写边时跑**全图**环检测，自环给独立错误码 | 自环是手滑（单点错误），真环是结构错误，两者的修复路径完全不同 |
| ④ | 就绪 ≠ 资源可用（拆成两个读数） | 混在一起时「依赖全满足但没人空闲」看起来就是卡死 |
| ⑤ | 重试 ≠ 重放；「失败」与「没跑成」分开记 | 超时/取消/环境不可用都不该算任务失败，否则重试策略会误伤 |

**退出条件**：`nextRunAt` 一类的纯函数（manual / at / cron，时区 `Asia/Shanghai`）
有独立测试且覆盖非法输入；五个语义各有**一处**权威定义（文档 + 代码注释指向它），
并且面板能回答「这张图为什么没动、在等谁、还剩几个没有终态」。

### P4 · 与官方 AgentTeams 的边界收口

**做什么**：把「桥只做只读消费 + 磁盘回落」这条边界写成一条可核对的判据，
并明确**不重造**官方词汇（`blockedBy`、`ready`、`ownerName`、`writeScopes`）。

**为什么单独一阶段**：官方三件套已在两个 profile 里（0.1.5-alpha.2），桥的
`lib/roster.js` 从 0.15.0 起读 `ctx.agentTeams`、0.16.1 起在服务不可用时回落到
`.agent-teams/<teamId>/team.json` 并如实标注 `teamSource: 'service' | 'disk'`。
这条链的价值在于「卸载第三方实现之后面板仍然活着」，而它的风险是**两边各算一份真相**。

**退出条件**：`teamSource` / `tasksSource` 在任何降级路径上都不为 `null` 而撒谎；
官方服务在时仍是首选（有测试桩固定这个优先级）；磁盘解析只认官方公开的落盘格式。

### P5 · 长期质量（持续，不设终点）

- **提交欠账**：P0 之后每一次改动都当场提交；「59 项未提交」这种状态不再出现；
- **注释闸门**：`lint-comments.mjs` error 0 / warn 0 是合并前的常态（当前 104 个文件）；
- **测试基数**：台账 `单测基线` 与实际文件数由 `check-ledger.mjs` 逐字比对，**不靠人抄**；
- **God file**：`lib/index.js` / `lib/browser-driver.js` / `lib/client.cjs` 三个大文件的
  继续膨胀要有理由（见 [`CODE-STRUCTURE.md`](CODE-STRUCTURE.md) §四/§七）。

---

## 三、与官方 AgentTeams / 外部调度插件的关系

| | 位置 | 桥的关系 | 判据（可核对） |
| --- | --- | --- | --- |
| **官方 AgentTeams**（`@deepseek-ai/dsh-experimental-agent-team*`） | 已装在两个 profile（0.1.5-alpha.2） | **只读消费**：`ctx.agentTeams.listMembers/listTasks`；服务不可用时回落磁盘并标注来源 | `lib/roster.js` 的 `projectTeam` / `projectTasks`；`test/roster.test.mjs` |
| **第三方 `@nanmicoder/dsh-agent-teams`** | **已从 web profile 摘除**（0.16.1） | 不依赖、也不提供面板数据 | `~/.dsh/profiles/web/package.json` 的 `dependencies` 与 `dsh.profile.bundles` 里都已没有它 |
| **`dsh-schedule`**（外部同名插件族） | **本仓库没有它的副本**（`reference/` 下只有 `dsh-task-board` 与 `dsh-task-graph`） | **只作对照，不引入依赖**：参照它「严格时间校验」的风格写 `nextRunAt`；调度触发语义由本项目自己定（P3） | `reference/README.md` 的来源表；`doc/research/awesome-deepseek-harness-README.zh-CN.md:268,706,2983` 记录了三个同名外部项目 |
| **`reference/dsh-task-board`**（0.3.23 解包） | 只读参考 | 抄它的**幂等指纹 + 单写者锁 + 崩溃恢复**；**不抄**它「拒绝即滚到下一次」的 cron 语义 | 对照结论见 [`REQUIREMENTS-TASKBOARD.md`](REQUIREMENTS-TASKBOARD.md) §5 与 `doc/research/task-board-vs-agentteams-graph.md` §1.4/§1.5 |
| **`reference/dsh-task-graph`**（HEAD `7c230e0`） | 只读参考 | 只读其图诊断的可视化思路 | 同上 §6「两个副本不在运行链路里」 |

**一条纪律**：`reference/` 下的克隆与解包副本**都不在运行链路里**
（`doc/research/task-board-vs-agentteams-graph.md` §6）。任何「桥依赖 reference 里的某个文件」
的说法都必须先推翻这一条。

---

## 四、依赖与前置条件（不满足就别开下一阶段）

| 阶段 | 前置 |
| --- | --- |
| P1 | P0 完成（否则验的是旧装机版本——进度台账已经因为「装了没重启」返工过至少两次） |

> **2026-11-25 修订：P2 / P3 / P4 已作废，不再有前置。**
> 0.22.0 把「任务板」与「并发会话」两块**整块删除**（`git show 2cf5f12`，lib 53→44 模块、
> `client.cjs` −3,053 行），用户原话是「team 最后实现，优先解决前面问题」之后的重新定夺。
> 那三阶段的全部内容（任务面板项目化、调度语义、与官方 AgentTeams 的边界）**都是围绕
> 任务板设计的**，任务板没了，它们的对象也没了。留着原表会让下一个会话照它排期，
> 去做一块不存在的面板——这正是本轮要清理的那类「文档说还在、代码说没了」。
>
> 下面 §六 是**替代它的功能计划**，判据按「这条改动消灭了多少次用户的临时协调」排序
> （出处见 §六 开头）。

---

## 五、这份文档怎么维护

- **只写未来**：已完成的阶段保留标题与退出条件（它是判据的来源），把日期补在标题后；
- **读数必须可复现**：任何数字都写取法；写「实测」的必须有命令；
- **不复制别处的结论**：意图在 `PROJECT-INTENT.md`、状态在 `progress.md`、
  缺陷在 `long-term-issues.md`——这里只写顺序与退出条件；
- **阶段可以合并，判据不能删**：退出条件是「这一阶段有没有做完」的唯一依据。

---

## 六、功能计划（2026-11-25 起；替代作废的 P2–P4）

### 6.0 排序判据

用户 2026-11-25 指定的判据：**「和架构上的全局最优，不要局部最优」**。它的来源是
OpenLess `README.zh.md:118`「从工具到基础设施」那一节：

> 真正高级的系统都在做同一件事：**把今天的沟通，变成明天的默认规则。**
> … 衡量 OpenLess 的价值，不在于它快了多少，而在于它替你**消灭了多少协调**。

把它落到本插件就是一句话：**每一条改动都要能回答「它消灭了用户与桥之间的哪一次
重复协商」**。答不出来的不做，哪怕它看起来漂亮。

按这条判据排出来的四条，从「协调最多」到「最少」：

### 6.1 F1 · 让「装完即可用」真正成立（最高优先，协调对象=每一步环境配置）

**要消灭的协调**：新用户装完插件后仍要自己判断「浏览器装了没、登录了没、模型选对了没」。
现在这三件事都要去 `GET /__webcode/status` 或设置页里逐项看。

**现状取证（2026-11-25）**：`lib/browser-runtime.js` 已实现「自带 Chromium 优先、
系统兜底、缺了就下」（0.18.0），但**触发安装的动作在设置页最深处**，用户不看文档
不会知道有这个按钮。

**判据**：首屏（Web Bridge 站点目录为空 / 无可用浏览器时）直接给一条「开始使用」
的动作，一步走完「装浏览器 → 开登录窗 → 确认登录态」；失败时任一步的错误码直接可读
（沿用 `error-codes.js`，不新造码）。**退出条件**：新 profile + 空 `ms-playwright`
的机器上，从零到「发得出第一句话」不需要打开设置页。

### 6.2 F2 · 长跑不中断（协调对象=每次卡住后的「要不要重发」）

**要消灭的协调**：`doc/long-run-acceptance.md` 与 `reference/rsln-creator/` 下都记着
用户原话「希望 DeepSeek 网页桥接会话能长期无人值守跑下去，不因工具调用解析异常或
审批弹窗中断」。现在中断后用户要自己判断「是桥坏了还是网页坏了」。

**现状**：0.22.x 有 `zero-progress.js` / `continue-budget.js` / `repeat-detect.js`
三层，但**它们各自把结论写进 status，没有一个统一的「这一轮为什么停了」**。

**判据**：任何非正常结束都必须落一条可读的停机原因（含 `errorCodes` 与最后一步的
`delivery-trace` 阶段），并在下次打开会话时直接显示出来。**退出条件**：
`doc/long-run-acceptance.md` 的判据里「原因可归因」一项从「人工排查」变成「界面直读」。

### 6.3 F3 · 站点漂移自愈（协调对象=每次网页改版后的手工改选择器）

**要消灭的协调**：`ROADMAP.md` §〇（站点差异外移）已经论证了「站点知识分家」的代价。
0.22.0 的 DeepSeek 试点证明了「if 站点名 → 能力声明」这条路可行，但只走了两步。

**判据**：站点漂移时，`/__webcode/status` 的 `siteHealth` 从「三色圆点」升级为
「哪个契约位失配」（`answerSelector` / `composerSelector` / `decoder`），并且**不自愈**
（纪律：绝不猜选择器，见 `doc/review-guide.md` 三条红线）。**退出条件**：十个站点
全部走能力声明，`providers.js` 里 `siteId ===` 硬分支归零。

### 6.4 F4 · 面板双语的收尾（协调对象=英文用户的每一次「这是什么」）

`doc/long-term-issues.md` #85 已登记：`client.cjs` 约 348 行中文用户可见串未双语，
独立设置页已双语。**判据与顺序按 #85 的三步走，不在这里复制**。

> **本轮（0.22.4）只做 UI 层**：上面四条都是功能逻辑，未开工。已做的是
> 同一判据下最便宜的那部分——**删掉 121 行不会有人命中的 CSS、把 23 处写死字号
> 收进官方 token、修正一个错了九个版本的「官方 15px」**。它们消灭的协调是
> 「下一个改样式的人要不要先考古」。

