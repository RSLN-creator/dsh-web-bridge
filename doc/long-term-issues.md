# 长期问题与已知欠账

本文件收录 **dsh-webcode-bridge 结构性、已知、本次不修**的问题。

它不是 bug 列表：其中的每一条都已经过真机取证或被写进代码注释，且当前**有意**保持现状。
目的是让后续维护者（以及未来的会话）不必把同一件事重新发现一遍。

版本口径：本文件随 **0.14.0** 建立。

## 一览表

| # | 条目 | 严重度 | 阻塞 0.14.0 发布 | 关联文件 |
| --- | --- | --- | --- | --- |
| 1 | 上下文窗口声明口径 | 中 | 否 | `lib/index.js`、`lib/providers.js`、`lib/browser-driver.js` |
| 2 | 会话槽 LRU 上限与淘汰 | 中 | 否 | `lib/index.js` |
| 3 | 网页 UI 漂移 | 高 | 否 | `lib/providers.js`、`lib/contract.js`、`lib/decoder.js`、`lib/browser-driver.js` |
| 4 | 模型选择契约覆盖率 | 中 | 否 | `lib/providers.js`、`lib/browser-driver.js`、`lib/model-picker.js` |
| 5 | 单槽吞吐（**多账号真并发已实现，0.19.4 车道；上限可配 0.19.52**；同账号串行是网页会话的物理约束） | 中 | 否 | `lib/relay.js`、`lib/index.js`、`lib/settings-page.js` |
| 6 | 超时口径三者关系 | 中 | 否 | `lib/index.js`、`lib/browser-driver.js`、`lib/metrics.js` |
| 7 | profile 锁与孤儿 Edge | 中 | 否 | `lib/browser-driver.js` |
| 8 | 发送间隔的基准语义 | 低 | 否 | `lib/index.js`、`lib/metrics.js` |
| 9 | 三项既有假失败（**2026-09-30 实证收口：m2b/m2c 双门全绿——真因三处已修；run-m2.js 已于 0.15.8 删除，登记漂移一并更正**） | 低 | 否 | `doc/review-guide.md`、`test-mock/run-m2b-driver.js`、`test-mock/run-m2c-webapi.js` |
| 10 | 测试脚本的收集口径与环境限制 | 低 | 否 | `package.json` |
| 11 | 大 prompt 的性能提示（可选节） | 低 | 否 | `lib/browser-driver.js` |
| 12 | 图片预算（可选节） | 低 | 否 | `lib/index.js` |
| 13 | 网页端「部分流」自愈（可选节） | 低 | 否 | `lib/browser-driver.js` |
| 14 | Z.ai 无会话地址形状（**0.19.52 landedUrl 会话锚已落地：`/c/<uuid>` 实锤、原地续聊 + 锚回导航；「每轮新开对话」形态就此关闭**；交错会话边界见正文） | 中 | 否 | `lib/providers.js`、`lib/browser-driver.js`、`lib/contract.js` |
| 15 | `<call>` / `</call_call>` 残片漏进正文（**已修，0.14.6**；无下划线族 **0.15.0**） | 中 | 否 | `lib/agent-preset.js`、`test-mock/parse-session-log.mjs` |
| 16 | 同站多账户（**已实现，0.14.7**）+ Team 面板（**已实现，0.15.0**） | — | 否 | `lib/accounts.js`、`lib/providers.js`、`lib/browser-driver.js`、`lib/client.cjs`、`lib/roster.js` |
| 17 | 工具调用参数缺失族（**0.16.16 归因落定**：熔接形吃参；熔接形**已修**，`command` 原样本无法确证同形） | 中 | 否 | `lib/agent-preset.js`（⚠ 当前无 `normalizeDsml` 符号——需重定位实现；0.16.18 起教学切官方模板、宽容解析保留为备案）、`lib/index.js` |
| 18 | **协议原文被持久化进助手正文**（新，0.15.0，**已修**） | 高 | 否 | `lib/agent-preset.js`（`proseSafeEnd`/`normalizeDsml`）、`lib/index.js` |
| 19 | **0.15.6 修复不完整：边界命中但不可执行**（2026-09-16 **已归因 / 0.15.8 已修**） | 高 | 否 | `lib/agent-preset.js`（`invokeBodyEnd`）、`test/fence-nested-call.test.mjs` |
| 20 | `doc/security-review.md` 带 BOM（2026-09-16，低优先） | 低 | 否 | `doc/security-review.md` |
| 21 | **SET 重发吞掉流式增量**（新，0.15.7，**已修**） | 高 | — | `lib/decoder.js`（`emitFragmentDiff`） |
| 22 | DeepSeek 只出思考不出正文（**已重新定性**，2026-09-16 复核） | 高 | 否 | `lib/metrics.js`、`lib/index.js`（`thinkingOnlyNotice`） |
| 23 | **缺 `name` 字段的调用被静默丢弃**（0.15.9 新发现，**已修**） | 高 | 否 | `lib/agent-preset.js`（`inferToolNameFromArgs`）、`lib/index.js`、`test/nameless-call.test.mjs` |
| 10b | 本机 `%TEMP%` 受限导致 3 个测试文件假失败（2026-09-16 实测）——**#10 的子条目**，正文见 §10 的「10b」小节 | 低 | 否 | `package.json`、`test/*.test.mjs`、`doc/progress.md` |
| 24 | **网页侧回复被时间窗判死 / 超长纯文本投递**（0.16.3 部分解决：首字节相位已分） | 高 | 否 | `lib/idle-window.js`、`lib/index.js`、`lib/browser-driver.js`、`test/watchdog-first-byte.test.mjs` |
| 25 | **TOOL_CALL_UNPARSED 两类残根：缺 `name` 的流式块 / 断流截断的参数**（0.16.10 定性；0.16.11–0.16.16 **大幅收口**，残余形态未修，见正文 §25） | 高 | 否 | `lib/agent-preset.js`、`lib/index.js`、`test/fixtures/unparsed-notice-*.txt` |
| 26 | **`empty response from web AI`：思考-only 流走硬失败**（2026-09-19 新登记，**0.16.11 已修**） | 高 | 否 | `lib/index.js`、`lib/browser-driver.js`；与 #22 同族 |
| 27 | **站点品牌图标的来源无法在本机复核**（0.16.36 新登记，**0.16.37 已解决**） | 低 | 否 | `lib/client.cjs`（`SITE_ICON_PATHS`） |
| 28 | **思维链退化重复（同段内容原地打转）**（2026-09-26 新登记，**已修 0.19.26**）——#22 的一个可判定子形态 | 中 | 否 | `lib/repeat-detect.js`、`lib/index.js`（`thinkingOnlyNotice`）、`test/repeat-detect.test.mjs` |
| 29 | **Z.ai 自带风控闸门（验证通过前不发请求）**（2026-09-27 新登记；2026-09-30 实时复现 + 新读数：**滑块弹在无头浏览器里，用户看不见**——「人工打开没见过验证」与「桥轮次被拦」同时为真）——**代码无法解决**，已改为提前如实报错 | 高 | 否 | `lib/providers.js`（`captchaSelector`）、`lib/browser-driver.js`（`WEB_CAPTCHA_REQUIRED`）、`test/captcha-gate.test.mjs` |
| 30 | ✅ **Z.ai 真实流帧已录制 + 专属 decoder 已落地**（2026-09-27 登记；**2026-10-14 关闭**；关闭依据=离线真机帧夹具+解码判据——**端到端真机对话未验**，不得写「真机通过」）——真机帧逐字存于 `test/fixtures/zai-real-frames/zai-chat-2026-10-14.txt`；真实形状是 `{type:'chat:completion',data:{delta_content,phase,done}}`（正文/思考都在 `delta_content`、靠 `phase` 分流、收尾认 `data.done`）。新增 `ZaiDecoder`（注册名 `zai`），`providers.js` 的 `decoder` 由 `openai-sse` 改为 `zai`；顺带改正 `completionPaths` **缺 `/api/v2/…`**（真机实际打 v2，旧声明导致捕获层一个块都接不到而页面照常渲染）。护栏 `test/zai-decoder.test.mjs` 7 项 + 变异 M1–M3 全被抓。**仍未做**：未经真站点端到端验证（只用离线帧夹具） | 高 | 否 | `lib/decoder.js`（`ZaiDecoder`）、`lib/providers.js`（ZAI 的 `decoder` / `completionPaths`）、`test/zai-decoder.test.mjs`、`test/fixtures/zai-real-frames/`、`test-mock/zai-capture-frames.mjs` |
| 31 | **四站的「思考等级」没有真机读数 ⇒ 刻意不声明**（2026-09-28 新登记；**0.19.52 五站已声明 `defaultEffort`——「Default」行消失**；四站缺口维持）——kimi 的 `标准` 档亦未取证 | 中 | 否 | `lib/think-effort.js`、`lib/providers.js`、`test-mock/probe-think-control.mjs` |
| 32 | **kimi 的登录态在 localStorage 而非 cookie ⇒ 「拷 profile 副本」式探针拿到的是游客页**（2026-09-28 新登记，**已给出替代取证法**）——会让真机读数与线上现场错位 | 中 | 否 | `lib/providers.js`（kimi 的 `storageState` 相关注释）、`test-mock/probe-think-effort-live.mjs`、`test-mock/probe-think-control.mjs` |
| 33 | **需要人才能过的验收环节没有「提醒人手动过」的回路**（2026-09-29 新登记）——桥不会自己起浏览器、也不会在取不到读数时明确提示「请手动过一下 z.ai」 | 中 | 否 | `test-mock/probe-think-effort-live.mjs`、`test-mock/probe-think-control.mjs`、`doc/verify.md` |
| 34 | **zai / doubao 的思考等级回读只有静态复算，没有真机读数**（2026-09-29 新登记；**2026-09-30 补上：zai 实时只读 CDP 读数在案（pill「深度思考 最高」）、doubao fresh dump ×4（「豆包 快速」）**） | 中 | 否 | `lib/think-effort.js`、`test-mock/probe-think-effort-live.mjs`、`doc/research/2026-09-28-think-effort-readback.md` |
| 35 | **并列三列的「列级沙箱」是约定而非拦截**（2026-09-29 新登记）——provider 通路会真改文件、控制面通路只回文本；两列今天对工作区没有文件效果，且本插件**结构上**不拥有权限层 | 中 | 否 | `lib/column-context.js`、`lib/column-fs.js`、`doc/research/2026-09-26-column-sandbox-round1-thinking.md` |
| 36 | **`ref-index` 既有红**（2026-09-29 复核：**已解决**）——登记的是「曾被记为欠账、实测已不在」这次更正本身 | 低 | 否 | `reference/README.md`、`scripts/gen-reference-index.mjs` |
| 37 | **两条既有常红是同一条行为：网页会话丢失 → 整段重放**（2026-09-30 复核归因：**已修——根因是测试隔离缺陷，不是重放分支**；2026-09-30 晚登记）——`regression` 53/1 与 `aux-delta-compact` 4/1 的 60s 压线来自裸测试读到真实 profile 的发送间隔与基准 | 高 | 否 | `lib/index.js`（profile 落盘守卫）、`test/profile-isolation.test.mjs`、`doc/progress.md`（2026-09-30 段） |
| 38 | **`NODE_TEST_CONTEXT` 守卫在裸跑形态的残余洞：prompt store 读写通道**（2026-10-02 登记；regression 用例本轮已补隔离；**生产缺陷候选·红线 2 形状·未修**）——同族于 #37 的第二条通道；且由此暴露**生产缺陷候选：真实轮重放读回首轮正本会丢后续增量（红线二形状）**，见正文 §38 | 高 | 否 | `lib/index.js`（`readSessionPrompt`、executor 重建分支）、`lib/prompt-store.js`、`test/regression.test.mjs` |
| 39 | 错误码在 harness 边界全部退化成 UNKNOWN（2026-10-02 登记；同轮，0.19.54） —— 本插件给普通 Error 挂 .code，而官方 normalizeLlmFailure 只认 inst… | 高 | 否 | `lib/error-codes.js`（新增，错误码真源）、`lib/index.js`、`lib/browser-driver.js`、`lib/think-effort.js`、`lib/upstream.js`、`lib/zero-progress.js`、`test/error-codes.test.mjs`、`scripts/scan-error-codes.mjs`、`doc/research/2026-10-02-dsh-official-error-and-repair.md` |
| 40 | 并发会话的「一组一行」：三轮结论反转，终局 = 不自建工作区（2026-10-03 登记；10-06 反转一次「为每组建 git worktree」；2026-10-08 再反转并删除该机制） —— 10-06 的「反转… | 低 | 否 | `lib/client.cjs`、`lib/web-control.js`、`test/team-compare.test.mjs`、`doc/progress.md`（2026-10-08 轮 §二/§三） |
| 41 | CI 在 main 上长期恒红（2026-09-26 起）（2026-10-03 登记，同轮） —— 每条都是判据/环境问题、与产品行为无关：① site-prompt-transport.test.mjs 把 prof… | 中 | 否 | `test/site-prompt-transport.test.mjs`、`test/column-fs.test.mjs`、`test/pre-deliver-window.test.mjs`、`test/site-mount.test.mjs`、`doc/progress.md`（2026-10-03） |
| 43 | **deepseek 与 z.ai 的账号昵称在驱动页面上读不到**（2026-10-03 登记，本轮**不修**）——deepseek 昵称候选 **0 条**（账号区不可见；但头像照样读到，因为读取不判可见性）；z.ai 头像候选 `rect.x = -12`（侧栏在视口外，同为折叠态）且是 Svelte 哈希类名。两站**没有昵称节点的真机读数 ⇒ 不声明选择器**；出路见正文（展开侧栏后取证 / 改成以头像为锚的结构感知读取） | 中 | 否 | `lib/providers.js`（`accountProbe`）、`lib/browser-driver.js`（`readAccountIdentity`）、`test-mock/probe-account-identity-live.mjs`、`lib/account-candidates.js` |
| 44 | 「检查更新」恒报「已是最新」：仓库没跟上 package.json 的 tag（2026-10-04 登记；2026-10-06 并复核） —— 最新 tag 是 v0.19.55 而 package.json 已是 0… | 低 | 否 | `package/dsh-webcode-bridge/package.json`、`.github/workflows/release.yml`、`lib/update.js` |
| 42 | **「网页桥接」设置分区的导航图标不可自定义**（2026-10-03 登记）——用户报「仍然是默认齿轮」；真因在**官方壳**里：`settings.section` 的注册契约只有 `id/order/label`（**没有 icon**），导航字形由官方 `dsh-client-ui-settings-general` 的 `navIcon(id)` **硬编码**（只认 `account` / `models` / `agent-presets` / `plugins` / `archived-sessions`，其余一律回落齿轮）。插件侧**结构上无解**，除非改官方包或占用一个 shipped id | 低 | 否 | `lib/client.cjs`（`settings.section` 注册处）、官方 `@deepseek-ai/dsh-client-ui-settings-general/lib/client.js`（`navIcon`）、`doc/progress.md`（2026-10-03） |
| 45 | **桌面 profile 的声明与磁盘分叉：声明仍钉 0.19.61，磁盘已是 0.19.64**（2026-10-05 登记）——本轮靠官方 `client-hmr` 通道**原地热换** `lib/client.cjs` 让桌面端立刻用上修复（不改进程、不重启应用），但**没改 profile 声明**。风险：任何一次 pnpm 通道（装别的插件、启动期 reconcile）都可能把客户端静默换回声明里的旧版 ⇒ 缺陷复发。恢复「声明 == 磁盘」必须**完全退出桌面端**后走官方通道装一次（`dsh` CLI 拒绝管理 desktop profile，须用桌面端自己的 carrier），且宿主半边本来就要重启才换 | 中 | 否 | `~/.dsh/profiles/desktop/package.json`、`~/.dsh/profiles/desktop/node_modules/dsh-webcode-bridge/lib/client.cjs`、`doc/progress.md`（2026-10-05 §八）、`doc/research/2026-10-05-dsh-multi-session-and-client-hot-swap.md` §5 |
| 46 | **npm 发布被账号安全策略挡在「staged 待批」**（2026-10-05 登记，**同日已解决**）——`npm publish` 报成功但 registry 上 `latest` 仍是 0.19.51（`E409 Cannot publish over previously staged version "0.19.64"`）；根因是 npm 收紧「绕过 2FA 的 token 直接发布」，本机 token 属该类 ⇒ 发布被暂存，需账号主人 2FA 批准。**用户本人批准后已上线**：`latest = 0.19.64`、61 files、shasum `8a7aa56f…` 与本地打包 tarball **逐字节相同**（`published 2026-10-05T15:56:43Z`）。留档价值 = 「命令行打印 `+ pkg@ver` 不等于 registry 上线」这条判据（必须直连 registry 读 `dist-tags`） | 中 | 否 | `~/.npmrc`（token）、npm registry `dsh-webcode-bridge`、`package/dsh-webcode-bridge/dsh-webcode-bridge-0.19.64.tgz` |
| 55 | **「检查更新 → 立即更新」按钮没有真实效果：它走的 pnpm 通道在本机是坏的**（2026-10-14 登记，**同日第二轮定位并修复**）——更新链路的最后一步是 `lib/update.js` 的 `installLocalTarball()` → `spawn('dsh plugin --profile web add <tgz>')`。2026-10-14 实测该命令 **exit `-1073740791`**（进程 `Assertion failed: !(handle->flags & UV_HANDLE_CLOSING)` 崩掉），因为 pnpm 解析 **web profile 的依赖树**时失败：`ERR_PNPM_FETCH_404 dsh-webview-clipboard`（不在 npm 上）。⇒ **与待装的那个 tarball 无关**，于是「点更新 → 什么也没发生」。**根因（已更正）**：不在 npm 上的只有 `dsh-webview-clipboard` / `dsh-vscode-file-links` **两个**（`dshmarket` **在** npm 上，`UND_ERR_DESTROYED` 是进程崩溃的连带现象）；它们**不是 npm 包**，而是 VS Code 扩展在激活时**直接写进 `node_modules`** 的内置插件，扩展源码里 `ensureProfileDeclaration(dir, name, null)` 的 `null` 就是「**只登记 bundles、不写 dependencies**」（注释原文：「dependencies 不写入该包（npm 注册表上没有）」）。本机 profile 丢了这个区分 ⇒ pnpm 去解析本不该受它管的包 ⇒ 撞 404 ⇒ 整装中止。**修法**：删掉 `dependencies` 里那两行、**保留 `bundles` 里那两项**（不是「换成可达来源」）。实测：改前 `-1073740791`（隔离目录逐字复现）→ 改后本机 **EXIT=0**，且走**插件自身代码路径**调 `installLocalTarball()` 得 `ok:true`/`needsRestart:true`、两个内置插件与 bundles 均完好；`pnpm install`/`pnpm add` 都**不 prune** 未声明目录（两轮实测），故落盘字节归扩展、声明归 pnpm，两边不再打架。**⚠ 写入者未定位（03:32–07:06 之间，扩展传 `null` 不是它；`dshmarket` 有嫌疑未证实）⇒ 可能复发**，复发判据：`dependencies` 里再出现这两个名字。**未改 `update.js` 去绕 pnpm**（绕开会让「装上了但下次被换回」成为常态，§0.16.10 七）。⚠ **干净环境不受影响**：隔离 `DSH_HOME` 模拟新电脑实测 **EXIT=0** ⇒ 「别人新电脑装不上」根因在那台机器的 profile 而非插件 | 中 | **是**（本机） | `~/.dsh/profiles/web/package.json`（删两行 `dependencies`）、`lib/update.js`（`installLocalTarball`，**未改**）、`scripts/install-profiles.mjs`、`doc/progress.md`（2026-10-14 §安装） |
| 57 | **`strictModelType` 是死声明，真正的严格模型核验是一行硬编码 `siteId === 'deepseek'`**（2026-10-14 登记；**2026-10-19 本轮部分修**——消费者已接+定向测试/变异；全量「契约字段必须有消费者」闸门留后续）——契约 `lib/contract.js:23/:51` 为各站点声明了 `strictModelType` 真/假，但全 `lib/` **零消费**；实际闸门（2026-10-14 时）是 `lib/browser-driver.js` 的一行硬编码（旧行号已漂移，现为 :4186）：`if (siteId === 'deepseek' && …)`。⚠ 它正是 `AGENTS.md` §4 第 1 条点名的红线字段「绝不静默降级模型」 ⇒ **改契约上那个布尔值会得到一个静默无效的改动**（看着像开了闸，其实什么都没变）。同族还有 6 个契约字段生产零消费（`requestMetadataKeys` / `siteOrigin` / `decoder` / `experimental` / `expectedModelType` / `completionPath(s)`），真源都是 `site.*`。**若要继续**：把 `:4186` 的判据改成读契约字段，并加一条「契约字段必须有消费者」的闸门（否则字段会继续长成装饰品）。 | 高 | 否 | `lib/contract.js`、`lib/browser-driver.js:4186`、`test/answer-selector.test.mjs`（判据 7/8） |
| 58 | **思考档位下发：三个站点在真机上走不通（2026-10-14 登记，同日全部修复）**——本轮「三项前置全绿才允许真实操作」的纪律当场救场：四个已登录站点里**三个**的 cot 前置真机失败（若先发真消息，会被误记成「站点风控/网页不稳定」）。① **glm**：三层根因——入口「思考强度」在**尚未打开的**模型弹层里（旧实现直接 `fail`）；档位是裸 `div.think-mode-item`（无 role/data-state）⇒ 不在 `CLICKABLE` 白名单；补 `optionSelector` 后 `.think-mode-item` 又同时命中**左列模型行**（`…回复速度快` 含子串）⇒ `filter({hasText})` 严格模式 `isVisible()` **抛错**被 `catch` 吞成 false ⇒ 误报 `UNAVAILABLE`；且重试只重开模型弹层、没重新展开子菜单。② **doubao**：`aria-checked`/`data-state` 真机**恒 null**；⚠ 第一版改法（新增 `menuitem-svg` 读对勾 svg）**经实测证伪**——菜单**点完即关**，回读那一刻 `menuitem` 已不在 DOM ⇒「读弹层选中项」这类口径**读的时机窗口不存在**（不是判据不对）。最终走 `effort-text`（触发钮文本从 `豆包 快速` 变 `豆包 专家`）。③ **kimi**：二级菜单被判为不需要。**读数**：glm 1/3→**3/3**、doubao 0/2→**2/2**、kimi **2/2**、zai **3/3**（连跑三次稳定），护栏 **27/27**；两条反向变异（doubao 回读退回 `aria-checked` ⇒ 26 pass/1 fail；删 glm `optionSelector` 真机复跑 ⇒ 3/3→1/3）。**⚠ 沉淀教训两条**：(a) **口径对不对必须连「读的时机」一起证**，只证判据能区分选中态不够；(b) 变异测试**写回必须用无 BOM UTF-8**——第一版用 `Set-Content` 还原**破坏了文件编码**（中文全丢、1087 行变 778 行），已 `git checkout` 恢复。**仍未做**：修复后**未做端到端真实发送**（本轮真机发送次数 = 0）。 | 高 | 否 | `lib/think-effort.js`（glm `optionSelector`、doubao `readback`、`CLICK_EFFORT_OPTION`）、`test/think-effort.test.mjs`（④b 判据改写）、`doc/research/2026-10-14-site-adaptation-matrix.md` |
| 59 | **doubao `loginProbe.ok` 与同文件 `accountProbe.avatar` 口径不一致 ⇒ 已登录被判「不确定」**（2026-10-14 登记；**2026-10-19 本轮已修**：loginProbe.ok 与 accountProbe.avatar 同源常量 + 护栏⑨/⑨c + login-state 15/0 + 变异 12/2→15/0；**Wave2 doubao 真机 `login.basis=probe-ok` 终证已得**）——用户当场指出「我看头像没有吗？……**aaa 账户头像都有了**」，Lead 开有头窗口复核证实**用户正确**：头像在（`passport.byteacctimg.com/img/user-avatar/…`，`36x36@17,850`）、昵称逐字 **`aaa`**。但 `lib/providers.js:431-434` 的 `loginProbe.ok = '[class*="avatar"], .user-avatar, img[class*="avatar"]'` 真机命中 **0**——真实头像 class 是 `rounded-full object-cover select-none mr-8 h-36 w-36`（**不含 "avatar"**，词只在 `src` 的 `/img/user-avatar/` 里）；而**同一份声明**的 `accountProbe.avatar`（`:451-454`）早就有正确选择器且命中 **1**。⇒ 生产 `judgeLoggedIn` 落 `probe-fallback` ⇒ 按 #53 三态 = `uncertain`，**面板不显示「已登录」**。**V1 复核官补充**：判据**双向都不可靠**（21:44 `bad.count=1` 假阴 / 22:00 `probe-fallback` 假阳）。**同现场另一条事实**：屏幕上有一个全屏广告遮罩（`fixed inset-0 backdrop-blur`，「下载电脑版」带 ×）**遮挡点击** ⇒ 任何「选择器点不到」的结论都必须先排除遮罩（site-glm 独立发现同型的 `el-overlay-dialog`）。**若要继续**：把 `loginProbe.ok` 改成与 `accountProbe.avatar` 同源，并补「已登录 doubao」的正向护栏。 | 高 | 否 | `lib/providers.js`（`DOUBAO_AVATAR_SELECTORS`）、`lib/browser-driver.js`（`judgeLoggedIn`）、`test/login-state.test.mjs` |
| 60 | **`#53` 的三态是死代码：`loginState` 被同名简写覆盖**（2026-10-14 登记；**2026-10-19 本轮已修（API+面板可见）**：loginPhase 改名 + index/web-control/bin 转发 + client.cjs 三态渲染（uncertain→「待确认」）+ 白名单归一；护栏 ⑦/⑧/⑧b（五处）/⑧c + client-render ★#60；login-state 15/0、client-render 72/0；变异 14 组逐项红→绿）——`lib/browser-driver.js:1548-1555` 精心算出三态 `verified-in` / `verified-out` / `uncertain`，`:1557-1561` 算出 `loginVerified`，**但 `:1586` 又写了简写 `loginState,`** ——那是 `:925` 的登录**进度**变量（`idle`/`launching`/…）。JS 对象字面量**后写者胜** ⇒ 三态 IIFE 的结果被整个丢弃，**0.19.75 的三态从未到达面板**。**活体反证（决定性）**：全部 10 行的 `loginState` **恒为 `idle`**，而三态 IIFE 只可能返回那三个值之一（`idle` 不在其中）⇒ 逻辑闭环。另 `lib/index.js:4008` **没有转发 `loginVerified`**（实测 qwen 行无该属性）。**影响**：面板显示不出「确定未登录」，用户看到的是「待确认」——正是 #53 想修但没修成的那个状态。**若要继续**：删 `:1586` 的简写（或改名 `loginPhase`），并补一条「状态字段不得同名覆盖」的护栏。 | 高 | 否 | `lib/browser-driver.js:1673-1715`、`lib/index.js:3985/:4017`、`lib/web-control.js:1624/:1646`、`bin/bridge-standalone.js:69/:71`、`lib/client.cjs:6136-6164`、`test/login-state.test.mjs`、`test/client-render.test.mjs` |
| 61 | **qwen 登录：不是站点弹验证码，是登录循环 300s 墙钟 + 从不检测验证码**（2026-10-14 登记，**待用户手动一步**）——用户原话「qwen 不是我不想登录：是你的验证出了问题：rsyhnhln@qq.com 账号名这个：需要验证码向我提问，你得一并解决」。**根因【实证】**：`email_otp_cooldown` 显示用户 **2026-09-30 01:42:18** 请求了 `rsyhnhln@qq.com` 的邮箱验证码，而桥在 **01:46:58** 落盘 `login wait timed out` —— 相差 **279.8s**，登录窗只等 **300s**（`index.js:297` / `browser-driver.js:870`），且那个循环（`browser-driver.js:4655-4679`）只有「URL 含 sign/login → continue」与 `judgeLoggedIn` 两个判据、**从不调用 `detectChallenge`** ⇒ 结构上分不清「人正在输码」与「人放弃了」= **本文件 #33 的缺口现场**。且失败落盘（`:4693`）**不写 `basis`** ⇒ 原因下次读出来降级成 `stale`（原因下沉）。**外加两条同族缺陷**：`detectChallenge` 的正则（`:1113`）匹配不到 qwen 的阿里系风控指纹（`waf_nc_block` / `WAF_NC_WRAPPER` / `baxiaCommon.js` / `fireyejs.js` / `AWSC/awsc.js` / `sufei_data` **逐条实测 False**，而页面确实预置了 `#waf_nc_block`）；qwen **无 `captchaSelector`**（只有 zai 有）⇒ `WEB_CAPTCHA_REQUIRED` 对其永不触发。**处置**：交回用户一步——GUI「设置 → 网页桥接 → Qwen → **打开窗口**」（`POST /__webcode/window`，**无 300s 超时**）→ 填 `rsyhnhln@qq.com` → 收邮箱验证码填入。⚠ **不要点设置页的「登录」按钮**，那条路就是 300s 墙钟。 | 中 | 否 | `lib/browser-driver.js:4655-4679`、`:4693`、`:1113`、`lib/providers.js`（qwen `captchaSelector` 缺失）、`lib/web-control.js:542` |
| 62 | **`site-verify` 把「站点侧限流」归成 FAIL**（2026-10-14 第二轮登记；**2026-10-19 本轮已修**：纯函数 isBlockedSendError/isNeedLoginError + site-verify 三处接线 + 边界护栏；verdict 31/0，变异 29/2、30/1→31/0；**Wave2 kimi 真机 `resource_exhausted` 被正确归 BLOCKED**）——kimi 真机返回站点自己的码 `resource_exhausted`（原文「zh-CN@和Kimi聊天的人太多了，订阅会员可进入优先队列」，流首段 `{"heartbeat":{}}` + `{"error":{"code":"resource_e…`），而 `test-mock/site-verify.mjs:232` 的分类正则只认 `CAPTCHA\|RATE_LIMIT\|NEED_LOGIN` ⇒ 落进 `send.text` 的 **FAIL** 分支。**这与仓库四态纪律冲突**：`FAIL` 是「真实页面复现了失败」（产品结论），`BLOCKED` 是「外部条件挡住」（**不是**产品结论）——站点太忙属于后者。⇒ 后果是把「站点忙」记成「桥坏了」，误导排障方向。**若要继续**：把站点自有资源类错误码（`resource_exhausted` / `rate_limit` / `overloaded` 等）纳入 BLOCKED 判据，并补一条「BLOCKED 与 FAIL 的边界」护栏。 | 中 | 否 | `test-mock/site-verify-verdict.mjs`（`isBlockedSendError` 等）、`test-mock/site-verify.mjs:319/:323/:381/:428`、`test/site-verify-verdict.test.mjs` ⑧/⑧b/⑧c/⑧d/⑧e/⑨ |
| 63 | **doubao 的图片式人机验证桥识别不到**（2026-10-14 第二轮登记；2026-10-16 **代码已修 0.19.83**；**2026-10-17 状态更正：真机未复现 —— 那次「复验未通过」的真因是 #76，不是本缺陷**）——真机截图铁证（`.tmp/site-probes/doubao/doubao-answer2-*.png`）：消息**发送成功**后 doubao 弹出「常见于森林的生态元素 / 请选择所有符合上文描述的图片，并拖拽到下方」+ 提交按钮，网页在验证通过前**不生成回复** ⇒ 桥等 110s 后报 `turn timeout scene {captureAlive:true, replyChars:0, selectorHit:false}`。**根因**：① doubao **未声明 `captchaSelector`**（全仓只有 zai 有）；② `detectChallenge` 的 body 正则只有「请点击下方图形」「请依次点击」，**没有**图片选择式；③ **更根本**——`detectChallenge` 只在**导航时**跑，而 doubao 的验证是在**发送之后**才弹出的，发送后那次采样又**以站点声明为前提** ⇒ 两条路都不通。**已改的代码（0.19.83）**：在整轮超时点加归因，命中即抛 `WEB_CAPTCHA_REQUIRED`；判据两条：① 站点声明位命中可见节点；② **文案指纹**（唯一真源 `lib/challenge-heuristics.js`），**不依赖站点声明**。⚠ 文案指纹只**归因**、不代替站点声明 ⇒ **没有**顺手给 doubao 加 `captchaSelector`（无真实读数）。**★ 真机复验结果：没有命中**——重跑 doubao（1 次发送）读数仍是 `web turn timed out after 110000ms`，**不是** `WEB_CAPTCHA_REQUIRED`。**从负面读数得到的两条新线索**：① **`page.evaluate` 只跑主框架**，而风控验证**普遍渲染在 iframe 里** ⇒ 已加固成**逐 frame 查**（`page.frames()`，跨域 frame 抛错则跳过并记入 probe；护栏 + 反向变异：只查主框架 ⇒ `captcha-gate` 5/6 红）——**但这条加固同样尚无真机验证**；② 没命中时必须能说清**为什么没命中** ⇒ 已加 `probe` 诊断（只落关键词与长度，**不落整页正文**），下一个动作是读 `captcha probe at timeout (no hit)` 那一行的 `frames`。**纪律**：**不许把「代码改了」写成「缺陷修好了」**。#63 当前状态 = 离线护栏全绿 + 真机复验未通过。`test-mock/doubao-frames-probe.mjs`（只读、零发送）已建成；静止态实测 **2 个 frame**（主框架 + `drive-iframe`）、**无**验证 ⇒「弹验证时」的 frame 结构**仍未取到**。 | 高 | 否 | `lib/browser-driver.js`（超时点归因）、`lib/challenge-heuristics.js`、`test/captcha-gate.test.mjs`、 ⚠ **2026-10-17 更正**：本轮真机复跑 doubao，**根本没有弹人机验证**（只读导航读到的标题是「**不文明用语提醒**」= 站点内容审核提示）；#75 修好之后 `probe` 行第一次真的打出来、`basis:null`，即**归因「未命中」是正确的**。那次「修复没生效」的表象，真因是 **#76（助手回复选择器选不中）**——桥读不到网页的回复，只能等超时。⇒ #63 记为**未复现**，2026-10-14 的截图证据仍在但不构成本轮读数。`test-mock/doubao-frames-probe.mjs` |
| 64 | **zai 第二轮切模型 `no-options`**（2026-10-14 登记；2026-10-15 补七条排除清单；**0.19.81 已修主体**——真因=发送后模型按钮被禁用，幂等快路+trigger-disabled；真机复跑未做）——稳定失败：`MODEL_UNAVAILABLE: 未能切换到 GLM-5.3-Flash（no-options）`。抛点 `browser-driver.js:4421`，由 `lib/model-picker.js:314` 的 `ok:false, reason:'no-options'` 触发。**两次独立运行读数一致** ⇒ 可复现。**2026-10-15 已排除七条候选**（每条有真机读数，见 `.tmp/image-verify/ZAI-NOOPTIONS-INVESTIGATION.md`）：① 选项名带 ` NEW` 徽章致匹配失败（`pickExactOption` 对真机名 `["GLM-5.3-Flash NEW","GLM-5.3","GLM-5.2"]` **HIT idx=0**）；② 菜单打不开（连 3 轮 `optionVisible=3 @300ms`）；③ 菜单已开再点会关（仍 3 项）；④ 生产函数 `selectWebModel` 自身缺陷（连调 **3/3 ok**）；⑤ 「会话页」URL 形态（深链 `/c/<id>` 被重定向回首页，那里菜单正常）；⑥ **覆盖层遮挡**（`elementFromPoint` 命中触发器内部、8 个全屏层都是 `pointer-events-none`）；⑦ **actionability 被挡**（JS 直接 `el.click()` 仍 `optionVisible=0`）。**已复现的确切条件**：只在「**实发一条消息之后的活 SPA 状态**」上出现（`zai-phase2-exact.mjs` + `zai-clue-overlay.mjs` 两次独立复现，两条不同会话 id），新开页面/深链都不复现。⇒ 剩余方向是**发送后站点自身 UI 状态变化**（换绑定/禁用），不是匹配逻辑、不是打不开、不是遮挡。**若要继续**：dump 活页面与首页的完整 DOM 差异（重点：是否出现第二个 `modelSelectorButton`、按钮 `disabled`/`aria-disabled`、菜单是否改挂到别的容器）。 | 中 | 否 | `lib/model-picker.js:314`、`lib/browser-driver.js:4421`、`.tmp/image-verify/zai-phase2-exact.mjs` |
| 67 | ★ **`readbackConfirms` 的双向包含 ⇒ 红线 1「绝不静默降级模型」的洞**（2026-10-15 登记；**2026-10-16 已修，0.19.82**）——真机场景：用户选 `zai:glm-5.3-flash`，切换**没生效**、页面仍停在 `GLM-5.3` ⇒ `readbackConfirms('GLM-5.3', 'GLM-5.3-Flash', 'GLM-5.3-Flash')` 返回 **true**（判「已确认」）⇒ 上层不报「没生效」，**界面完全看不出来**。根因：判据是 `a.includes(base) \|\| base.includes(a)`（**双向**包含），而 `normalizeModelName` 只做小写/去空白 ⇒ 页面名更短（是目标的前缀）时也放行。**这正是本文件开头钉住的「前缀陷阱」的同一类错误**（`GLM-5.3` ⊂ `GLM-5.3-Flash`，真机两档共存）。**已修（0.19.82）**：判据收成**单方向** `a.includes(w)`（回读必须覆盖目标名）——装饰（`… ▾`）与营销后缀（`GLM-5.3-Flash NEW …`）只会让回读**更长**，所以这一条同时够用；并**删掉第二个入口**「被点中项比目标短时取它当基准」（生产数据下 `wanted` 恒取 `labels[0]`、从来自带后缀 ⇒ 那个宽容从不是正义形态，而是「网页给了更笼统的档位」）。⚠ 误判方向是**刻意**选的：判 false 只降级成 `readback-mismatch` + warn（切换本身仍发生），判 true 则是静默降级——两者不对称，宁少放行。**反向变异已验证**：把 `|| w.includes(a)` 加回去 ⇒ `test/model-picker.test.mjs` 当场红（13/14）。**护栏**：`#67` 三条断言 + 「收窄不是变严」对照两条（回读更完整必须 true、装饰必须 true）。 | 高 | 否 | `lib/model-picker.js`（`readbackConfirms`）、`test/model-picker.test.mjs` |
| 68 | ★ **`site-verify` 的槽目录与产品分叉 ⇒ 对全部非 deepseek 站点读空目录**（2026-10-16 登记，**已修**）——`test-mock/site-verify.mjs` 旧实现手写 `path.join(PROFILE, siteId)`，而产品（`lib/index.js:1212/:3125/:3964`、`lib/web-control.js:1271`）一律经 `accounts.slotProfileDir()`，非 primary 站点的默认槽落在 **`<root>/sites/<siteId>`**（多一层 `sites/`）。⇒ 两者对**除 deepseek 外的全部站点**都不同（deepseek `mountAtRelayRoot=true`，恰好相同）⇒ 验收工具指向一个**不存在的空目录**，每个非 deepseek 站点都只会得到 `BLOCKED 未登录`。**为什么难发现**：错误只在非 deepseek 站点上显形，而「一跑就全是未登录」既像外部条件（profile 没登录）又不像工具缺陷；`.tmp/real-lane/PHASE2-RUNBOOK.md` 还专门提醒「必须显式传 `--profile-root`，否则读到过期 profile」——那条提醒恰好把注意力引向「传对根目录」而不是「根目录下怎么拼」。**已修**：改用产品那一个真源 `slotProfileDir()`。**反向变异已验证**：换回手写公式 ⇒ `test/site-verify-verdict.test.mjs` 的 ⑥ 当场红。 | 高 | 否 | `test-mock/site-verify.mjs`、`lib/accounts.js`、`test/site-verify-verdict.test.mjs` |
| 69 | ★ **`site-verify` 三轮发送**零间隔**（文档比实现多一条护栏）⇒ 自造风控**（2026-10-16 登记，**已修**）——`.tmp/real-lane/PHASE2-RUNBOOK.md` §3 写着「本脚本内部三轮间隔由 `sendGapMs` 控制」，而修前的 `site-verify.mjs` **一处 `setTimeout`/`sleep` 都没有**（可 grep 证伪）⇒ 三轮**背靠背连发**。这不是文案问题：`sendGapMs` 是产品里**唯一**一档发送节流（`lib/index.js:3783` 的 `computeSendGap`，用户设 `30000` / `end-to-start`），验收脚本绕开它 = 用比产品严苛得多的节奏打站点 ⇒ **自造风控** ⇒ 四态记成 `BLOCKED`，**外部原因与工具自己的违规在读数上无法区分**。**已修**：新增 `test-mock/site-verify-pacing.mjs`（**复用** `accounts.sendGapForSlot` 与 `metrics.computeSendGap` 两个真源，不另写一份判定），每轮发送前过闸门，并另设**独立于设置的 ≥20s 地板**（设置 0 时也不许零等待——产品里 0 是用户在自控节奏下的合法选择，但验收脚本是**人为制造负载**）。**反向变异已验证**：删掉三处闸门调用 ⇒ `test/site-verify-pacing.test.mjs` 的 ④ 当场红。 | 高 | 否 | `test-mock/site-verify.mjs`、`test-mock/site-verify-pacing.mjs`、`test/site-verify-pacing.test.mjs` |
| 70 | ★ **kimi `SEND_NOT_CONFIRMED`：长正文（1549 字）下发不出去**（2026-10-16 登记，**未修，待根因**）——真机 `site-verify-multiturn --site kimi` 第 1 轮回 `SEND_NOT_CONFIRMED`（「正文已写入输入框，但按站点契约发出后网页没有收下」）。驱动日志逐字：`send path: sel=.send-button-container ready=true composerChars=1549 url=https://www.kimi.com/`。**三条只读取证已排除低层原因**（零发送、零写入）：① **登录没问题**——只读截图左下昵称 `TYZ0712`、composer 可见可编辑（**不是**未登录）；② **发送键可点**——`locator.click({trial:true})` **通过全部可点性检查**（attached/visible/**stable**/receives-events/enabled 全绿）、`pointer-events:auto`、`opacity:1`、无 `disabled` 类、祖先链 6 层无遮挡、`elementFromPoint` 命中其内部 `svg>path`；③ **无弹层吃点击**——可见 `[role=dialog]`/modal/mask 列表为空。⇒ 剩余方向是**内容状态 / 长度相关**：仓库既有成功读数那次 `composerChars=65` 而本轮 **1549 字**失败，**「长度相关」是一个具体假设但本轮未证**（需配对实验：同一会话先短发一条、再长发一条）。**为什么记 FAIL 不记 BLOCKED**：这是真实页面复现的失败（产品结论侧），不是外部条件挡住。 | 高 | 否 | `test-mock/site-verify-multiturn.mjs`、`lib/browser-driver.js:3848-3952`、`.tmp/real-lane/out/kimi-debug-20261016-0158.log` |
| 71 | **`site-verify-multiturn` 的 `session.same` 对无地址形状站点一度记 UNVERIFIED**（2026-10-16 登记；multiturn 主条目已修；site-verify.mjs 同族判据在本轮工作树补——尚未发版）——zai 真机三轮**全程同一会话**、工具闭环成立，但**三个 `sessionId` 全是 `null`**（`conversationIdFromUrl` 对 zai/doubao/qwen 无形状表）⇒ 只看 `sessionId` 就会把「明明停在同一个网页会话上」记成 UNVERIFIED（**上一轮 Phase 2 里 qwen 的 `tool.resultRoundTrip` 记 UNVERIFIED 正是同型成因**）。**已修**：判定抽成纯函数 `sameSessionVerdict`（`test-mock/site-verify-verdict.mjs`），**两个判据取其一成立即算成立**（① `sessionId` 逐字相同；② 驱动 0.19.52 起维护的**落地地址锚** `landedUrl` 逐字相同——`conversationStay` 认的就是它，换会话会判 `WEB_SESSION_LOST`）；**两者都拿不到时仍记 UNVERIFIED**（确实没有证据时不许猜成通过）。**反向护栏**：`test/site-verify-verdict.test.mjs` ⑦/⑦b/⑦c/⑦d/⑦e（含「把判成立写宽」的变异对照）。⚠ **不使用「同一个 key 复用」当证据**：key 是 DSH 侧的槽名，网页会话是否真停在那一个正是要验的东西。 | 中 | 否 | `test-mock/site-verify-verdict.mjs`、`test/site-verify-verdict.test.mjs`、`test-mock/site-verify-multiturn.mjs` |
| 76 | ★★ **doubao 的「助手回复选择器」选不中 ⇒ `replyChars:0 / selectorHit:false` 是假读数**（2026-10-17 登记，**已修，0.19.89**）——驱动在 doubao 上**恒定**报 `turn timeout scene {"captureAlive":true,"replyChars":0,"selectorHit":false}`，而**只读**导航到同一会话页（零发送）证明**页面上确有一段完整模型回复**（截图 + DOM 双证据）。**根因【实证】**：驱动实际用的是 `answerSelectorFor('doubao')` 的**兜底串** `.markdown, [data-message-author-role="assistant"], .ds-markdown`（DeepSeek 形状兜底；doubao **没有**声明 `answerSelector`，而 0.19.19 的承诺是「未声明站点零位移」）⇒ 该串在 doubao 会话页命中 **0 个可见节点**；而真实助手容器类名含 **`receiveMessage`**（只读实测：`[class*="receiveMessage"]` 命中 **3 个可见**、最内层 **150 字**）。**⇒ 后果**：`replyChars:0` 与 `selectorHit:false` **与页面实际内容无关**，是**选择器形状错配**造成的恒假读数——而 `browser-driver.js:3637-3640` 的注释把 `selectorHit:false` 定义为「我们的选择器对这个站点是瞎的」，即**它本来就是设计用来暴露这种现场的**，只是没人看 doubao 的读数。⚠ 这同时解释了**第 ③ 项 doubao FAIL**：即使网页正常回复，桥也**读不到**，只能等到超时。**也改写了 #63 的结论**：所谓「doubao 图片式验证」在**本次真机复跑中根本没有出现**（标题是「**不文明用语提醒**」= 站点**内容审核**提示，正文含「安全」「图片」等词但**不是人机验证**）⇒ #63 的超时归因**未命中是正确的**（当时确实没有验证码），真正挡路的是本缺陷。**若要继续**：① 按只读读数给 doubao 声明 `answerSelector`（含 `[class*="receiveMessage"]`）；② 同法逐站取 zai/kimi/qwen 的**真实**助手容器（引擎是兜底串、都不该盲信）；③ 加护栏：`answerSelectorFor(site)` 对**每个真机跑过的站点**必须能命中该站会话页的助手节点。 | 高 | 否 | `lib/providers.js`（doubao 段）、`lib/browser-driver.js:315-318/:922`、`test-mock/doubao-answer-selector-candidates.mjs` |
| 77 | ★ **`update.js` 的 `profile` 参数未经校验拼进 `shell:true` 命令 ⇒ 命令注入面**（2026-10-17 结构审查登记，**已修，0.19.92**）——`installLocalTarball` 在 Windows 上走 `spawn('dsh ' + args.slice(0,-1).join(' ') + ' "' + spec + '"', { shell:true })`，其中 `args` 含 `--profile <profile>`；`profile` 来自 `POST /__webcode/update` 的 body（`web-control.js:1570` 只 `String().trim()`，**未做任何白名单校验**）。而 `shell:true` 下 Node 不替参数加引号，含 `;`/`&`/`$(...)` 的 profile 值会**以当前用户身份执行任意命令**。⚠ 攻击者面 = 「本机进程可直连 127.0.0.1」（`doc/security-review.md` §6.3.1 已知边界）。**已修**：新增纯函数 `isSafeProfileName`（`/^[a-z][a-z0-9_-]{0,31}$/`，拒绝大写/空格/元字符/超长/`-` 开头），`installLocalTarball` 在拼命令前先拒。护栏 `test/update.test.mjs`（18 项，含合法/非法各 13 例）。 | 高 | 否 | `lib/update.js`（`installLocalTarball` / `isSafeProfileName`）、`lib/web-control.js:1570`、`test/update.test.mjs` |
| 78 | ★ **`comparison-view.js` 把账号 label 裸拼进 `innerHTML` ⇒ 存储型 XSS 面**（2026-10-17 结构审查登记，**已修，0.19.92**）——`renderComparisonView` 产出的页内 `createColumn()` 把账号 `label`（用户可影响的站点昵称）与 `key` **直接**拼进 `<option>` 的 `innerHTML` 模板，未做 HTML 转义 ⇒ 含 `<img onerror>` 的昵称会被浏览器当标签解析。⚠ 该 HTML 经 `/__webcode/comparison` 原样返回，而昵称来源是账号缓存（`account-cache.js`），非本机用户输入，但仍属「外部数据进 DOM」的注入面。**已修**：模板里 `a.label`/`a.key` 均套 `escapeHtml(...)`。护栏 `test/comparison-view.test.mjs`（3 项，源码级：断言 `escapeHtml(a.key)`/`escapeHtml(a.label)` 在场 + 裸拼旧形态不在场）。⚠ 与 #75 同款边界：源码级护栏只证「转义在场」，不证「浏览器里真执行」——本仓库一贯承认，不冒充。 | 中 | 否 | `lib/comparison-view.js`（`createColumn`）、`test/comparison-view.test.mjs` |
| 75 | ★★ **`page.evaluate` 传 4 个实参 ⇒ Playwright 同步抛 ⇒ 被 `.catch` 吞掉 ⇒ 那段判据「从来没跑过」**（2026-10-16 登记，**已修，0.19.87**）——**这是 0.19.83 #63 修复真机复验失败的真正原因**。契约（`playwright-core` 的 `evaluate(pageFunction, arg)`）：**pageFunction 之外只许再有一个 arg**，传多了它**同步抛** `Too many arguments. If you need to pass more than 1 argument to the function wrap them in an object.`（离线实证：仓库自带 chromium，原文见 `.tmp/audit-adaptation/verify-evaluate-argc.mjs`）。**危险在于它抛得早、又几乎总带 `.catch`**：`f.evaluate(fn, a, b, c).catch(() => null)` ⇒ 表达式**抛**，异常变成 `null`，调用方看到的是「没命中 / 没读到」，而真相是**那段判据从未执行**。**真机后果（#63/#75 串联）**：0.19.83 给 doubao 加的**超时点验证归因**写成 `f.evaluate((sel, patBody, patTitle) => …, sel, PAT.body, PAT.title)`（4 个顶层实参）⇒ 每次都在第一行之前抛 ⇒ 被 `.catch` 吞 ⇒ 复验读数**既没命中验证码、也没打出 probe 诊断行**。⚠ **最刺眼的一点**：当时**源码级护栏全绿**（`captcha-gate` ④b 只断言「源码里有 `page.frames?.()`」这个字符串）——**护栏只证明「字符串在场」，不证明「跑得起来」**。**全仓普查**：`lib/` + `test-mock/` 里 `X.evaluate(...)` 传 ≥3 顶层实参的调用 = **恰好 1 处，就是这一处**（⚠ 首版扫描器阈值写成「>1」，把 32 处**正确**的 `fn, arg` 全报成缺陷 ⇒ 一次**假读数**；阈值正确值是 **3**，因为 pageFunction 自己占第一个位置）。**已修**：参数收进**一个对象**（Playwright 契约内唯一的多值形态）。**护栏**：`test/evaluate-argc.test.mjs` **双判据**——① 源码级（`lib/`+`test-mock/` 里 `evaluate` 顶层实参不得 ≥3）；② **行为级**（真的起浏览器，钉住「传 3 个实参必抛」+「单对象正常」+「#63 的 doubao 真机原文在正确传参下必须命中」）。**另一个产物**：把逐 frame 扫描的**编排**抽成纯函数 `lib/captcha-gate-scan.js`（`scanFramesForChallenge`），并用**假 frame** 离线驱动（`test/captcha-gate-scan.test.mjs` **7/7**：命中即停 / probe 汇总 / frameError 如实记 / 跨域抛错不挡真命中 / 空列表不抛）。**反向变异**：① 静默吞 frameError ⇒ **5/7 红**；② 命中不即停 ⇒ **5/7 红**；③ 未命中不汇总 probe ⇒ **3/7 红**。 | 高 | 否 | `lib/browser-driver.js:3698`、`lib/captcha-gate-scan.js`、`test/evaluate-argc.test.mjs`、`test/captcha-gate-scan.test.mjs` |
| 74 | ★ **兼容别名 `deepseek-web` 的目录条目漏了 `acceptsImages` ⇒ 同一个模型两条路径给出相反答案**（2026-10-16 登记，**已修，0.19.86**）——同一个模型有两条取数路径：**目录路径** `listAllModels()` 的条目被 `web-control.js` 的 `GET models`（`:968`）与 `GET context-windows`（`:999`）**原样返回**；**解析路径** `resolveWebModel(id)` 喂 `index.js:1270` 的 `inputModalities`。后者是**护栏**（`index.js:1263-1266` 注释逐字写明：宿主只在它不含 `'image'` 时把图片换成文字占位）。**冲突实例**：别名条目 `providers.js:963` **手写**、**漏了 `acceptsImages`**（显式为 undefined ⇒ 假），而 `resolveWebModel('deepseek-web')` 解析到**同一个** DeepSeek 模型是 `true`；⚠ `deepseek-web` 还是 **`DEFAULT_MODEL_ID`**（`providers.js:1024`）⇒ 那条护栏在**默认模型**上静默失效。**代价方向**：声明错方向时 **harness 截图在到达桥之前就被剥离**，症状是「网页端说没图」而**桥这边看不到任何异常**。**已修**：别名条目与真条目**同源取值**（照抄 `DEEPSEEK.models[0]` 的字段，不再手写第二份）⇒ 新增字段不会再漏。**实测**：修前 `listAllModels()` 17 条里 **1 条不一致**，修后 **0**。**护栏**：`test/provider-surface.test.mjs` 判据 8（逐条比对两条路径）；**反向变异**：把 `acceptsImages` 再删掉 ⇒ **7/8 红**。⚠ 本判据只查「两条路径同值」，**不查**「该值是否符合真机事实」——后者要真机读数（见第 ① 项四态）。 | 高 | 否 | `lib/providers.js:963`、`lib/index.js:1270`、`lib/web-control.js:968/:999`、`test/provider-surface.test.mjs` |
| 73 | ★ **真实取证日志被测试合成回复污染**（`~/.dsh/logs/`）：守卫只认 `NODE_TEST_CONTEXT`，而本机**文档化要求逐文件跑**（`spawnSync` EPERM）⇒ 那种跑法**不设该变量**，守卫不生效（2026-10-16 登记，**已修**）——**实测读数**（逐条可复核）：① 跑一次 `node test/auto-continue.test.mjs` ⇒ 真实日志 `webcode-bridge-replies.deepseek.log` 里 `session=auto-cont-1` 条目 **34 → 36（+2）**；② 全量 **3644 条里 2065 条来自非真机会话**（`auto-*` / `fence-tail` / `headless-tail`…），**真机会话（`session-<uuid>`）只有 1579 条**。**它真的误导过一次**：本轮做第 ④ 项时，审计把一条**测试合成形状**（`D:/x.js` 占位值、9 个 `auto-*` 会话、201 条里只有 4 个逐字片段、30s 等间隔）当成「deepseek 真机反复失败形态」，差点照它改解析器 ⇒ **假读数比没有读数更贵**。**已修**：新判据三条任一命中即拒写 —— ① `NODE_TEST_CONTEXT`（原判据）；② **调用栈里出现本仓库 `test/` 或 `test-mock/` 的 .mjs**（**与跑法无关**，逐文件跑同样命中）；③ 显式传 `opts.dir` 的写入照常放行（测试自己的用例不受影响）。**验证**：修前 delta **+2** → 修后 **0**；护栏 `test/reply-log.test.mjs` 新增「逐文件跑也必须返回 null」；反向变异：禁用栈判据 ⇒ **7/8 红**。**已知边界**：栈判据依赖 `Error().stack` 里出现测试文件路径，若将来测试改从别的入口调用（不经 `test/` 文件）则回落为原行为 ⇒ 因此**显式 `opts.dir` 才是测试写入的正路**（文件头注已写明）。 | 高 | 否 | `lib/reply-log.js`、`test/reply-log.test.mjs` |
| 72 | **`driver-scope` 的扫描器不收集箭头函数形参**（2026-10-16 登记，**未修，刻意不改**）——`test/driver-scope.test.mjs` 的绑定表只收 `runTurn` 自身的形参与**文件级**声明（`function X(`/`const X =`），**不收**箭头函数的形参。实测：0.19.83 把词表判据写成 `page.evaluate((sel, PAT) => { … PAT.body … })` 时，扫描器把这个 `PAT` 报成「跨作用域的自由标识符」（真缺陷报告格式，但归因是**建模失真**）。**处置：改代码形状，不改扫描器**——两个 `source` 改用**独立裸形参**传入（`sel, patBody, patTitle`），裸形参本来就是本作用域绑定，既干净又不触发扫描器。**为什么刻意不放宽扫描器**：它当前能抓 `nav`（0.15.2–0.19.26 的真实缺陷）与 `sleep`（模板串作用域）两个真实家族；为「箭头形参」放宽就要动它的收集逻辑，风险大于收益。**代价**：写 `page.evaluate(() => X.foo)` 这类共享受限——已由 `test/challenge-heuristics.test.mjs` ④b 明文记录该边界（并断言调用点按裸形参传）。**若要继续**：给扫描器补箭头形参收集（须同时保留 ⑤/⑥ 两条回归钉），并在 `driver-scope.test.mjs` 的 ⓪ 自检里加一条箭头形参正例。 | 低 | 否 | `test/driver-scope.test.mjs`、`lib/challenge-heuristics.js`、`lib/browser-driver.js:3672` |
| 66 | **无站点化「工具调用 + 思维链」适配：8 站共用一条 default 变体**（2026-10-15 登记；**2026-10-16 口径更新：已有两站真机读数**，其余站仍缺）——用户原话「**另外你的思维工具调用不同厂家模型适配没做啊！**」**属实**。现算读数：`prompt-variants` 只有 **3 条**变体（`official`←deepseek / `glm`←glm / `default`←**其余 8 站**），而厂家有 5+ 个。**★ 2026-10-16 新增真机读数**（`~/.dsh/logs/` 的 `session-<uuid>` 条目、**现算** `parseAgentReply`、**已排除测试合成会话**——见 #73）：**deepseek** 正文 818 / 思维链 649，含痕 782，**PARSED 755（96.5%）**，原生形状 = **官方 `▁` token**（711 条）；**glm** 正文 65 / 思维链 45，含痕 49，**PARSED 43（87.8%）**，原生形状 = **```json 代码块**（24 条）⇒ **这两站的适配在工作，且与 `transportNoteFor` 的教学立场一致**。**剩余 8 站（含真机 5 站）**：日志里**零条真机会话调用痕迹**；根因**不是「没跑过」**（item ③ 已在 glm/zai 跑出完整闭环），而是 **`appendReplyLog` 的调用点只在 `lib/index.js`（产品适配器路径），而取证脚本走 driver 直连 ⇒ 不经过该路径**（glm 最后真机条目停在 2026-09-28、kimi 09-27、zai 零条）。**为什么仍未修**：按纪律「**没有真机读数就不声明选择器**」——GLM 那三次猜错的代价（把图传成用户头像）正说明猜不得；且本轮先被**测试合成数据**误导过一次（#73），更须先拿到**干净的**真机读数。**若要继续**：① 给 `site-verify-multiturn.mjs` 增可选 reply-log 落盘（写 `.tmp/real-lane/out/`，**不碰 `~/.dsh/logs/`**）；② 逐站取 zai/qwen/doubao 的**真机调用形状**；③ 有读数后才谈按厂家加变体。 | 中 | 否 | `lib/prompt-variants.js`、`lib/agent-preset.js`、`lib/providers.js`、`.tmp/audit-adaptation/SITE-ADAPTATION-AUDIT.md` |
| 65 | **kimi / doubao 声明了 `loginProbe` 但真机 ok 特征命中 0**（2026-10-14 第二轮登记；**2026-10-19 本轮已修声明 + 修水合时机**：kimi loginProbe.ok 取 accountProbe 证据**精确子集**；另修 judgeLoggedIn「ok 水合晚于判定」时机缺陷（真机观测 1.6–4.2s 才出现）；护栏⑨b/⑨c；login-state 15/0，变异 12/2→15/0）——Phase 2 两站的 `login.basis` 都是 `probe-fallback`（= **猜测**，按 #53 三态 = `uncertain`），但两站**副本确实已登录**（Lead 独立核对：kimi `TYZ0712` + `access_token`；doubao `aaa` + `flow_web_has_login`）。⇒ 与 **#59**（doubao `loginProbe.ok` 与 `accountProbe.avatar` 口径不一致）、**#53**（靠输入框兜底）**同族**：声明与真机元素名不符。**若要继续**：按 `probe-account-identity.mjs` 的真机读数逐站补 `loginProbe.ok`，并加一条「`loginProbe.ok` 必须与 `accountProbe.avatar` 同源」的护栏。 | 中 | 否 | `lib/providers.js`（`KIMI_*_SELECTORS` 分层常量）、`lib/browser-driver.js`（`judgeLoggedIn` 的 ok 水合窗口）、`test/login-state.test.mjs`（⑨b/⑨c/水合窗口） |
| 56 | **本轮新加的闸门/工具自身连出三个缺陷，三次都把 CI 打红**（2026-10-14 登记，**同日全部修复**）——值得单独登记：这是一类**系统性**失败，**「判据/工具自身的缺陷」比被测代码的缺陷更贵**（它一红，所有真问题都被淹掉）。三次逐条：<br>① **captcha 可见性判据把零尺寸节点算可见**（产品缺陷）：`el.offsetWidth \|\| el.offsetHeight \|\| el.getClientRects?.().length` 里最后那个兜底对**零尺寸但仍在布局里**的节点恒为真（z.ai 的 `#chat-captcha-element` 常驻 DOM、`0x0`、`rects=1`；发送中密集采样 **20/20 拍全中**）⇒ 闸门在空壳上开火，正常轮次被判 `WEB_CAPTCHA_REQUIRED`。已改成「必须有真实像素且非 `display:none` / `visibility:hidden`」；真弹窗（332×329）仍被判可见。<br>② **`gen-progress-index.mjs --check` 对行尾敏感**（工具缺陷）：`core.autocrlf=true` 且仓库**无** `.gitattributes` ⇒ CI 干净 clone 出的是 **CRLF**，而本机工作树是 **LF**；重建块由 `join('\n')` 生成恒为 LF ⇒ 与 CRLF 块**永不相等** ⇒ **本机绿、CI 红**。已改为比较前归一化、写回时用文件原行尾。顺带修掉一句**自相矛盾的读数**：旧文案用 `parseSections(cur)` 数「块里的小节」，而该函数**跳过整个索引块** ⇒ 对块本身恒为 0 节 ⇒ 打成「文档 99 节，索引 0 节」（索引明明在却说 0 节）。<br>③ **新 EOL 闸门收了「依赖本机留档」的检查**（工具缺陷）：`doc-rewrite-audit.mjs check` 需要 `.tmp/doc-audit/` 的**改前快照**，而 `.tmp/` 被 gitignore ⇒ 干净 clone 上必然 exit 2 ⇒ 该闸门在 CI **恒红**。已把范围纪律写进脚本头：**只收能在干净 clone 上独立跑通的检查**。<br>**沉淀出的两条纪律**：<br>（a）**新增/修改闸门后，必须先把「CI 的形态」在本机复现一遍**——落点是 `scripts/check-eol-portability.mjs`（把 CRLF 形态搬到本机，对每个受检文件跑两种行尾）；<br>（b）**推送前跑全量单测**（本机 `spawn EPERM` ⇒ 逐文件跑 127 个）。本轮漏了这一步，让 `driver-scope` 的红灯进了 CI。 | 高 | 否 | `lib/browser-driver.js`（captcha 判据）、`scripts/gen-progress-index.mjs`、`scripts/check-eol-portability.mjs`、`scripts/ci-local.mjs`、`test/driver-scope.test.mjs`、`test/captcha-gate.test.mjs` |
| 47 | 官方会话 chrome 在第三方面板内不可达：列顶栏按官方 DOM+官方 CSS module 复刻、右侧 tab 靠官方页签承载（2026-10-06 登记；10-07 两处更新；2026-10-08 复刻落地并升级判… | 中 | 否 | `package/dsh-webcode-bridge/lib/client.cjs`、`test-mock/probe-concurrent-live.mjs`、`scripts/check-official-drift.mjs`、`doc/progress.md`（2026-10-08 轮 §四） |
| 48 | 「提示词投递 = 纯文本」档在长会话上必然发不完整（PROMPT_TRUNCATED）（2026-10-06 登记；2026-10-11 归因更正 + 真机实证） —— 真机造 jobs 时撞到：用户设置 promptT… | 中 | 部分 | `lib/browser-driver.js`（`composerEchoVerdict` / `fillComposer` / `writeFieldNative` / `readComposer`）、`test/composer-write.test.mjs`（回读判据 ①–⑦）、`doc/progress.md`（2026-10-11 节）、`.tmp/evidence/crlf-chromium.json`（真机读数；⚠ 本路径被 gitignore，读数已逐字回写在 `lib/browser-driver.js` 的 `composerEchoVerdict` 注释里） |
| 48b | **（#48 的追加节，不是独立条目）** 归因更正：不是通道丢段，是**换行规范化误报**（2026-10-11 追加）——`\r\n` 被 `textarea.value` 按 HTML 规范规范化为 `\n`，**正文内容零丢失**；判据已从「比长度」改为「比内容等价」（`composerEchoVerdict`）。真因、五项断言读数、护栏与变异见正文 §48b。**更正原因**：2026-10-11 追加时误用了第二个 `## 48.` 标题，导致本文件有两个不同的 `## 48.`（`check-long-term-issues.mjs` 用集合比对**看不见重号**）；2026-10-14 改为 `48b.` 并在 `check-long-term-issues.mjs` 里补上**重号判据** | 中 | 部分 | `lib/browser-driver.js`（`composerEchoVerdict`）、`test/composer-write.test.mjs`、`scripts/check-long-term-issues.mjs`（重号判据） |
| 50 | 账号锁接管路径非原子：陈旧锁可被多个进程同时「接管」（2026-10-11 登记，同日完全修复 0.19.71） —— acquireBridgeLock 的接管分支是「读 → 判 → 非独占 writeFileSync… | 高 | 是 | `lib/bridge-lock.js`（`decideBridgeLock` / `acquireBridgeLock` / `acquireTransitionGuard` / `recoverStaleGuard` / `releaseTransitionGuard`）、`test/bridge-lock.test.mjs`（①e2–①e6、⑤b、⑧、⑧b、⑨–⑨g）、`doc/progress.md`（2026-10-11 节） |
| 49 | 0.19.69 的 profile 安装与「重启 dsh web」在本机沙箱内无法执行（2026-10-08 登记；2026-10-14 复核本机沙箱前提已推翻；仍欠重启 dsh web + 桌面端接入） —— 本轮发布链其余各步全部完成并已复核：git 提交 2b63492 + 1a… | 中 | 否 | `~/.dsh/profiles/web/package.json`、`doc/progress.md`（0.19.69 节 §四） |
| 51 | 适配器看门狗的两个既有缺陷（2026-10-11 登记，同日修复 0.19.74） —— 回应 GitHub Issue #1 报错原文的自相矛盾（「驱动不在忙」+「最近驱动活动 2s 前」+「页面已有 2172 字回复… | 高 | 否 | `lib/index.js`（`nextWithIdle` / `idleDeadline` / `idleTimeoutError` / `driverForRead`）、`lib/idle-window.js`、`test/watchdog-first-byte.test.mjs` ⑧⑨⑨b⑩、`.tmp/probe-deadline-origin.mjs`、`.tmp/mutation-watchdog.mjs` |
| 52 | TOOL_CALL_UNPARSED 残余：部分丢失的调用被静默丢弃（2026-10-11 登记，同日修复 0.19.74） —— #25「若要修」第 2 条点名的形态（现有 mismatch 配对不覆盖「流式丢块」）。… | 高 | 否 | `lib/index.js`（`valid` 后的 `callsLostFromParse` 调用点）、`lib/agent-preset.js`（`callsLostFromParse`）、`test/partial-call-loss.test.mjs`、`.tmp/probe-partial-loss.mjs`、`.tmp/probe-dedup2.mjs`、`.tmp/mutation-partial-loss.mjs` |
| 53 | 登录判定对已声明特征的站点会「靠输入框兜底」谎报已登录（2026-10-11 登记；同日加三态收窄：probe-fallback → uncertain；**2026-10-19 #60 修好暴露链路后面板已能显示三态**；判定准确性仍缺已登录站点成对真机读数） —— 用 0.19.74 新增的按站点验收入口跑全新空 prof… | 高 | 否 | `lib/browser-driver.js`（`judgeLoggedIn` / `loginState` / `loginVerified`）、`lib/providers.js`（`loginProbe` / `accountProbe`）、`test/login-state.test.mjs`、`test-mock/site-verify.mjs` |
| 54 | Issue #1 的「内容交付」那一半仍未闭环：缺少可定位到层的证据（2026-10-11 登记；同日交付取证工具，未做真机定位） —— 复审明确指出：0.19.74 修的是看门狗计时（相位冻结 + deadline 锚… | 高 | 否 | `lib/delivery-trace.js`、`lib/browser-driver.js`（`active.trace` / `status().deliveryTrace`）、`lib/index.js`（relay/adapter 两层 + 报错文本）、`test/delivery-trace.test.mjs`（12 项）、`test/delivery-trace-wiring.test.mjs`（5 项） |
| 79 | ★ **doubao resume 轮分段模型切换 `no-options`**（2026-10-19 Wave2 真机登记；**本轮已修 F15，变体 2 真机复跑已验证**）—— Wave2 doubao 第 3 轮（resume 同一会话、回填工具结果）FAIL：`MODEL_UNAVAILABLE: 未能切换到 对话（no-options）`；同轮前两轮投递正常（33/201 字）。**根因（live 只读双证，probe-report-2 §3）**：doubao 的「对话/工作」分段控件**只在新会话页渲染**——`div.bg-dbx-fill-trans-20.rounded-full > button` 在首页 c2/v2、在既有会话页 **c0/v0（两次独立加载一致）**；而驱动每轮都调 `selectModel` ⇒ resume 轮必然 0 选项。与 #64 **同码不同触发面**（#64 是按钮被禁用，本条是控件根本不在 DOM）。**修法（F15）**：segmented 站点在 resume 轮：读到当前选中=目标→幂等跳过；控件不在 DOM→`segmented-control-absent-on-resume`（`ok:true, confirmed:false`，驱动 warn 出声，不静默）；fresh 轮行为逐字不变、仍报 no-options。护栏 `test/model-picker.test.mjs` F15①–⑤；变异 16/3、18/1→19/0。 | 高 | 否 | `lib/model-picker.js`、`lib/browser-driver.js`、`test/model-picker.test.mjs`、`.tmp/live-2026-10-19/wave2/doubao-20261019-220613.log` |
| 80 | ★ **doubao 捕获链收不到流式增量：两轮全靠 DOM 兜底（`dom-rescue-capture-stall`）**（2026-10-19 Wave2 真机登记，**未修，根因未定位**）—— Wave2 doubao 第 1、2 轮均触发驱动 warn：`capture stalled while page still writing — rescuing turn from page DOM 33/201 chars (reason=dom-rescue-capture-stall); stream images are not recoverable this way` ⇒ `stream.deltaReceived / stream.consistency = UNVERIFIED`（只有全文、增量为 0）。**为什么登记**：与 #54 同族（交付链缺口）——内容靠 DOM 兜底保住，但**流式增量没进适配器流**；warn 明说 **images are not recoverable this way** ⇒ 带图轮会丢图；长回复可能截断。**下一步（先取读数不改代码）**：① `WEBCODE_DELIVERY_TRACE=1` 跑 doubao 一轮，看 `firstLossAt` 落在 capture→decoder→driver→relay→adapter 哪层；② 核对 doubao `completionPaths`/decoder 与真机实际请求是否匹配（同轮 deepseek 正常 ⇒ 非全局）；③ 若 capture 层未绑定 ⇒ 查 completion path/协议；若 decoder 丢弃 ⇒ 查 decoder。**纪律**：不得因「DOM 兜底保住了」当成可接受。 | 高 | 否 | `lib/browser-driver.js`（capture/stall rescue）、`lib/decoder.js`（doubao）、`lib/providers.js`（doubao completionPaths）、`lib/delivery-trace.js`、`.tmp/live-2026-10-19/wave2/doubao-20261019-220613.log` |
| 81 | ★ **zai 第 2 轮 `SEND_NOT_CONFIRMED`**（2026-10-19 Wave2 真机登记；**本轮保守处置 F16：遮罩检测+可读错误码；变体 2 真机复跑已验证**）—— Wave2 zai 第 1 轮 text+stream 全 PASS；第 2 轮（新会话）`tool.loop=FAIL`：`SEND_NOT_CONFIRMED: 正文已写入输入框，但按站点契约发出后网页没有收下（输入框未清空、地址栏也未切到会话）`。**强候选根因（live 只读 headed/headless 双证，probe-report-2 §4）**：z.ai **产品导览（driver.js）遮罩**拦截点击——既有会话页 `body.className="driver-active driver-fade"`、`.driver-overlay` 1 个、`.driver-popover` 文案「将任务结果保存到文件夹 … 1/2 下一页」；`elementFromPoint` 在发送键中心 (1209,849) 与输入框中心 (852,799) 命中的都是 `.driver-overlay` 内的 `<path>`（pointer-events:auto），`hitInsideSelf=false`。机制吻合：`fill` 不需点击命中（正文进框）→ click 发送键被遮罩拦 → catch 改 Enter（zai 对程序化 Enter 不响应）→ 再 click 仍被拦 → 抛 SEND_NOT_CONFIRMED。⚠ **未回证**「第 2 轮当时遮罩在场」（没有当时 DOM 快照）⇒ 记强候选而非已确证。**F16 处置**：发送前 `elementFromPoint` 检测目标点是否被 `driver-overlay`/`_modal-overlay` 覆盖；导览先 Escape+400ms 重测；仍被盖住抛可读 `WEB_UI_OVERLAY_BLOCKED`（地区弹窗不自动处理、直接抛）；无遮罩零行为变化。护栏 `test/send-confirmed.test.mjs` F16①–③；变异 4/1、3/2、4/1→5/0。与 #70 同码不同站/现场。 | 高 | 否 | `lib/browser-driver.js`（发送前遮罩检测 / `overlayBlocksPoint`）、`lib/error-codes.js`（`WEB_UI_OVERLAY_BLOCKED`）、`test/send-confirmed.test.mjs`、`.tmp/live-2026-10-19/probe-report-2.md`、`.tmp/live-2026-10-19/wave2/zai-20261019-220957.log` |
| 82 | ★ **kimi 登录 `loginProbe.ok` 水合前命中 0 ⇒ `probe-fallback`（时机缺陷）**（2026-10-19 Wave2 真机登记；**本轮已修 F14，变体 2 真机复跑已验证**）—— Wave2 kimi `login.basis=UNVERIFIED(probe-fallback)`。**Decisive 读数（live 只读时间序列，probe-report-2 §2）**：composer 在 DCL+~70ms 可见；`span.user-name`/`img.user-avatar` 到 **DCL+0.9s（快轮）/ +0.7~1.9s（慢轮）** 才水合；`loginProbe.bad` 在已登录页全程 0。代码旧实现 **ok 只读一次**，随后 2s 水合窗口**只重探 bad、从不重读 ok** ⇒ 已登录 kimi 的 bad 永不出现 ⇒ 2s 纯空等 ⇒ **ok 水合再快也读不到**。与 #53/#58/#65 同族（**口径对、读的时机错**）。**修法（F14）**：ok 分支 count 快速路径不变；count==0 且 composer 可见 → 有界等 `visible`（5s）→ probe-ok；窗口耗尽走原 fallback、**不写 probe-bad**。护栏 `test/login-state.test.mjs` ⑩；变异 15/1×3→16/0。**终证**：Wave2b kimi `login.basis=probe-ok`。 | 中 | 否 | `lib/browser-driver.js`（`judgeLoggedIn` ok 水合窗口）、`test/login-state.test.mjs`、`.tmp/live-2026-10-19/wave2/kimi-20261019-220925.log`、`.tmp/live-2026-10-19/probe-report-2.md` |
| 83 | **z.ai 国内站与地区弹窗：headed 跳 `zchat.z.ai`、headless root 新会话有「请切换至中国站点」全屏弹窗**（2026-10-19 登记，**未修**）—— 用户本轮澄清「**zchat.z.ai，国内网站是这个z.ai**」。真机只读读数（probe-report-2 §4 附带）：① **headed** 下打开 `chat.z.ai` 会**自动跳到 `https://zchat.z.ai/`**（中国站，origin 不同；页面显示「登录」入口），既有会话页 `/c/…` 不跳；② **headless** 下 root 新会话页会挂「**请切换至中国站点**…zchat.z.ai」**全屏弹窗遮罩**（`_modal-overlay`，+2~12s 持久，最上层命中该 overlay）。⇒ 两点影响：驱动 `providers.ZAI.origin` 固定 `chat.z.ai` 与国内实际使用站点的差异；地区弹窗会拦截点击（与 #81 同族遮罩）。本轮**不改 origin/路由**（零位移纪律）。**若要继续**：① 取 headed/headless 两种形态下跳转判定与登录态是否共享；② 评估 `providers.ZAI.origin` 改为国内站或加地区声明；③ 地区弹窗纳入 `WEB_UI_OVERLAY_BLOCKED` 的 kind 文案细分。 | 中 | 否 | `lib/providers.js`（ZAI origin）、`lib/browser-driver.js`（`overlayBlocksPoint`）、`.tmp/live-2026-10-19/probe-report-2.md`、`.tmp/live-2026-10-19/probe-wave2c.mjs` |
| 84 | **kimi 站点忙提示是可关闭弹窗，但桥无 dismiss+重试路径**（2026-10-19 用户现场情报登记，**未修**）—— 用户经 live-verify 转达（2026-10-19 22:26）：「**kimi 的 `resource_exhausted` 弹窗『叉掉就能发送』！**」。当前行为：kimi 发送时站点返回 `resource_exhausted`（「和Kimi聊天的人太多了，订阅会员可进入优先队列」），解码器把原话交回驱动 ⇒ `site-verify` 记 **BLOCKED**（#62 口径正确）；但桥**没有**「检测可关闭弹窗 → 关闭 → 单次重试」的恢复路径（本轮协议也是零重试）。⇒ 这不是「站点硬性拒绝」的唯一形态，而是**可恢复的 UI 遮挡**（与 #81/#83 遮罩同族，区别是这个弹窗出现在发送后、且有 × 可关）。**若要做（下一轮，先取证再改）**：① 在有头窗口里让 kimi 复现该弹窗，采 DOM（弹窗容器/关闭按钮的真实选择器/文案）；② 设计「仅当可见弹窗文案命中 `聊天的人太多了|优先队列|resource_exhausted` 且存在可识别关闭控件」时才执行「记日志 → 关闭 → 单次重试」，其余一律不重试（保持风控红线）；③ 护栏：无弹窗/文案不命中/关闭控件不可辨识时**必须**维持原 BLOCKED，不得静默重试。**为什么本轮不做**：无弹窗 DOM 读数（不猜选择器）+ 时间盒 + 不为它单开变体消耗站点额度。 | 中 | 否 | `lib/browser-driver.js`（发送失败/弹窗检测）、`lib/challenge-heuristics.js`、`test-mock/site-verify.mjs`、用户原话见 `doc/progress.md` 2026-10-19 节 |
| 85 | **原生面板（client.cjs）的 i18n 未做 —— 设置页双语只覆盖独立页**（2026-10-24 登记，**未修**）—— Issue #2「No english translation」的主交付落在独立设置页（0.22.2：zh 正本 + en 覆盖 + MSG 字典护栏）；但原生面板 `lib/client.cjs` 约 348 行用户可见中文串（卡片标签、药丸、统计条、确认弹窗、错误提示）未双语化。**为什么本轮不做**：client.cjs 经 `dsh.bundle.patch` 注入宿主 UI，本机没有 DSH web 真机渲染验证手段，盲改 300+ 串违反「没有真机读数就不写选择器」纪律 ⇒ 先独立页（可离线验证），面板后行。**若要做（先搭验证再改）**：① 先给 `client-render.test.mjs` 加「zh/en 字典键集相等」总判据（同 `settings-page-i18n` 的 MSG 平衡判据）；② 词典沿用设置页方案（唯一 `MSG` 字典，不许散落第二份），语言源优先宿主本地化信号；③ 顺序先低风险读数区后交互区，每步真机截图对读；④ **红线不动**：错误码本体（机读契约）与教学文本（协议真源，红线 3）不翻译，翻译只在展示层。 | 中 | 否 | `lib/client.cjs`、`test/client-render.test.mjs`、`lib/settings-page.js`（词典形状参照） |
| 86 | **`webcode-preset` 与 shipped standard 漂移：官方新增 `tool-office` 行，本模式未跟随**（2026-11-25 登记，**同日已修**）—— **修法见正文 #86 的「已修」段**：补 `tool-office`（按本模式「新行无读数照抄 standard」的口径保留）、删 `list-agents`（上游已并进主包，exports 无该子路径），并让 `KEPT_ROWS` 与差集清单一起跟随。挪回此前 `test/webcode-preset.test.mjs` 当前红，两条断言：① 官方 standard 有 `tool-office` 行，本模式三份清单（有意删/随之删/本就 disabled）都不含它；② `@deepseek-ai/dsh-tool-subagent-control/list-agents` 不在官方三预设里。**与本轮改动无关**：`git show HEAD:...client.cjs` 复跑同样失败。**为什么这条值得单独登记**：它是「官方新增行、本模式没跟」的守卫报出来的，不登记就会看起来像又一个红了几天的老问题。**若要修**：① 读 `reference/deepseek-harness` 的 shipped standard 确认 `tool-office` 是什么（**未读其作用，不猜**）；② 二选一并落成声明（跟随 / 加进「有意删」清单并写理由）；③ `list-agents` 同理确认子路径是否改了名；④ 修完先反向验证（回滚 → 必须变红）。与 `doc/ROADMAP.md` §六 F1「装完即可用」同族，但修复成本更低可先做。 | 中 | 否 | `test/webcode-preset.test.mjs`、`cordis.patch.yml`、`reference/deepseek-harness/packages/bundle` |
| 87 | **右侧栏 iframe 与 DSH 会话的完整双向历史同步做不到（0.22.6 登记）**：0.22.6 已让 iframe 指向该会话的网页会话地址（`POST session-view`）、加了「新开网页对话」（`POST session-new`），但 iframe 内**手动**发的消息不会自动写进 DSH 会话历史——宿主没有给第三方插件写会话历史的 API（client 的 inject 只有 slots/sidebarRight*），iframe 与驱动页也不是同一个 CDP page、注入脚本不共享。同类插件（hadome 用浏览器扩展 + WebSocket + 无障碍树）靠装扩展绕开，本插件的产品边界是「不依赖浏览器扩展」，因此不采用。**若要真做**：需要宿主提供会话历史写入 API，或接受引入浏览器扩展——两者都超出「只改插件」的范围，须先做产品决策。 | 中 | 否 | `lib/client.cjs`（`Conversation` / `session-view` / `session-new`）、`lib/web-control.js`、本文件正文 #87 |

> **一览表完整性（2026-09-16 修正；2026-09-26 补上闸门）**：本表此前**漏登记 #19 与 #20**（正文有、表里没有）。
> 这两条都是可机检的登记错误，而当时没有任何闸门覆盖「正文条目 ↔ 表格条目」的一致性。
> 补登记的同时，这条缺口已写进 [`diagnosis-2026-09-16.md`](diagnosis-2026-09-16.md) §6.2 的 P1 排期。
>
> **那条闸门当时并没有被建出来，于是同一族缺陷在 2026-09-26 复发**：#26 的正文标题已写
> 「0.16.11 已修」而表里仍是「未修」；#27 有正文条目、表里根本没有这一行。现已补齐
> [`scripts/check-long-term-issues.mjs`](../../scripts/check-long-term-issues.mjs)（三条判据：
> 正文→表缺行 / 表→正文孤儿行 / 状态矛盾）并接进 `ci-local` 与 `ci.yml`。它自带
> `--self-test`——措辞判据最典型的失效形态不是报错，而是**悄悄不再匹配任何东西**，
> 那时它会一路 PASS、看起来比谁都干净。

错误码视角的横向台账（已做哪些适配 / 残留风险）见 [`bridge-failure-ledger.md`](bridge-failure-ledger.md)。

> **第 16 条状态更新（2026-09-15）**：**Team 面板已实现（0.15.0）**。
> 0.14.9 只做到了「子代理与 Team 分两区渲染」，数据源却是**写死的空数组**——
> 面板永远显示「当前没有正在运行的子代理或 Team 成员」。
> 0.15.0 通过新增 `lib/roster.js` 接上真实数据源：Team 成员走官方
> `agentTeams` 服务的 `listMembers(agent)`，子代理走当前会话的
> `subagentCatalog` 持久化投影。两个分区独立降级，读不到时给空数组
> **并带上原因**（`teamError` / `subAgentsError`），面板据此把「确实没有」
> 与「读不到」分开说。负向断言见 `test/roster.test.mjs`。

## 18. 协议原文被持久化进助手正文（0.15.0 新增，**已修**）
>
> **现象**：assistant/message 的 **text 块**里带着整段 DSML 协议原文被写进会话。
> 真机逐码点取证（不是肉眼）：
>   - 会话 `e5cb719c`（子代理）step 6：354 字符的 text 块，散文之后是
>     `<` + U+FF5C×2 + `DSML` + U+FF5C×2 + **U+0020** + `calls` + `>`，
>     随后 `invoke name="pwsh"`、`parameter name="command"`；
>   - 会话 `session-a6835ca1` step 22：同一形态，**21,905 字符**被写进会话。
>
> **为什么边界探测没拦住它**：`findProtocolStart` 在这两段上返回的是
> `{index: 99/65, transport: true}`——**探测是对的**。但那一轮网页流是断的
> （`no_response_frames` / `stream_ended_before_finished`），invoke 的 JSON
> 只到一半，`parseAgentReply` 返回 **0 个调用**，收尾于是走「没有调用 ⇒ 整段
> 都是正文」的分支，把 `finalText` 全量当 text-delta 发了出去。**漏洞在收尾，
> 不在探测**。
>
> **两个叠加的成因**：
> 1. **`normalizeDsml` 不吃标记后的空格**。旧实现只把 `<` 换成 `<`，
>    空格留在原地，归一化结果是 `< calls>` 而不是 `<calls>`。锚点写作
>    `<\s*\/?\s*(?:…)` 容忍了 `<\s`，所以**边界照样探得到**（这就是它一直没被
>    发现的原因）；但 `partialProtocolAt` 的前缀表是**精确字符串**，`< calls`
>    不是任何一项的前缀，流式半成品防线因此整条失效。
> 2. **收尾不复用探测结论**。「没有可执行调用」被当成了「整段都是正文」，
>    而不是「正文最多到边界为止」。流式期间开过文本块的那条分支更直接：
>    `finalText.slice(textSent.length)` 里的 `textSent` 记的是「已发到哪」，
>    不是「最多能发到哪」——两者在断流轮里不相等。
>
> **修法**：
> - `normalizeDsml` 在标记后**确实跟着已知标记名**时连空格一起吃（带 lookahead，
>   避免把普通换行也吃掉、凭空接出假标签）；
> - 新增 `proseSafeEnd(text, from)`：正文的安全终点只有一个判据，探测与收尾
>   共用（完整锚点优先，否则扣住半成品标记）；
> - `lib/index.js` 的**两条**收尾分支都改用它，并给被扣住的字符数打 `warn` 留痕
>   ——静默丢弃会让「模型什么都没干」与「模型调用了但流断了」在日志里长得一样。
>
> **护栏**：`test/protocol-leak.test.mjs` 的 `proseSafeEnd` 用例组（含
> 「标记后带空格」「截断在标记中间」两个真机形态）+
> `test/protocol-leak.test.mjs` 的锚点/检测器一致性断言。
>
> **与第 15 条的关系**：同一族问题的第 3 次。第 15 条留下的方法论
> 「检测器不能只覆盖已知形态」在本条上第 2 次生效——这次是**归一化**与
> **收尾**两处各自漏了一种形态，而它们都共享同一个假阴性外观
> （「日志没有泄漏告警」）。

---

## 1. 上下文窗口声明口径：**已改为实测下界**（0.14.2 部分解决）

> **0.14.2 更新**：本条的一大部分已经落地，阅读时请以下面为准。
>
> - **「composer 真实上限未知」这个前提被推翻了**。真机探针
>   （`test-mock/real-probe-23-glm-budget.mjs` + `real-probe-24-glm-ceiling.mjs`，
>   2026-09-14，有头 Edge + 真实登录态）把输入框逐档灌满并回读：GLM 到
>   **1,200,000 字符**、Z.ai 到 **1,000,000 字符**，**全部逐字回读、没有一档被截断**。
>   即输入框容量比原先假设的大得多，**从来不是瓶颈**。
> - 声明值因此收口为 `providers.js` 的 `GLM_CONTEXT_WINDOW = 1_000_000`（glm 3 条 +
>   zai 4 条共用），并有**实测下界**支撑，不再是随手写的占位。
> - **仍然未知、也测不到的是「模型注意力窗口的规格」**——那要看站点服务端的截断
>   行为，探针测不出来，且会随网页改版变化。所以声明值的真实语义是
>   「本桥愿意让 transcript 长到多大」，**不是**模型规格。这一点已写进代码注释。
> - **越界现在有专门的闸**：`metrics.checkContextBudget` + `CONTEXT_WINDOW_EXCEEDED`
>   （在 `buildTurn` 之后、`attach` 之前拦下，网页端完全未被写入），
>   配合既有的 `PROMPT_TRUNCATED` 回读校验形成「发前拦、发后核」两道。
> - **声明值现在可见**：`GET /__webcode/context-windows` 列出每站点的声明值与来源。
>
> 下面保留原文，因为「为什么当初选择保守声明」的推理与
> 「未校准站点仍取 64_000 兜底」这两点**依然有效**。

### 现状

DSH 的 LLM provider 必须通过 `resolveModel` 声明一个 `contextWindow`，宿主据此决定何时压缩
transcript。但**网页 composer 的真实上限未知**——它是网页端的实现细节，没有对外契约。

代码位置：`lib/index.js` 的 `resolveModel`，`lib/index.js:434-441`。取值优先级是：

1. 模型自带 `m.context`（`lib/providers.js` 各站点的 `models[].context`，如 `deepseek` 为
   `1_000_000`，见 `lib/providers.js:42`）；
2. 配置项 `cfg.contextWindowBySite[siteId]`（默认只有 `{ deepseek: 1_000_000 }`，
   见 `lib/index.js:49-52`）；
3. 兜底：`deepseek` 取 `1_000_000`，**其余站点取 `64_000`**（`lib/index.js:439-441`）。

越界不靠截断兜底，而靠**回读校验**：驱动填入输入框后会 `readComposer` 回读一次，
长度短于原文超过 8 个字符即抛 `PROMPT_TRUNCATED`，且此时还没按发送键，网页端未被污染
（`lib/browser-driver.js:1081-1089`）。

### 影响

- 声明值偏小时，DSH 的上下文压缩会比网页真实能力**更早**触发——多花几轮压缩，但不会丢内容。
- 声明值偏大时，压缩可能永不触发，transcript 只增不减，最终撞上 `PROMPT_TRUNCATED`
  或网页端性能下降（见第 11 节）。
- 用户在 GUI 上看到的上下文占用百分比，是相对一个**估计值**的比例，不是网页真实用量。

### 为什么现在不修

真实上限只能靠真机二分探测得出，且**会随网页改版变化**——今天测出的数字明天就可能失效。
把它写成"精确值"反而制造一种不存在的确定性。当前选择是「保守声明 + 越界明确报错」：
失败是可见的、可解释的，而不是静默截断成半截提示词（后者表现为「越到后面越答非所问」，
正是 `lib/browser-driver.js:1081-1083` 注释里记录的历史症状）。

### 若要修，从哪下手

做一次可重复的真机探测（`test-mock/` 下新增探针：逐档递增字符数，直到 `PROMPT_TRUNCATED`），
把结果按站点写进 `cfg.contextWindowBySite`，并在设置页暴露「按真机校准」按钮。
但探测结果必须有失效日期与复检入口，否则只是把漂移问题推迟。

---

## 2. 会话槽 LRU：上限 512，超出丢弃最老条目

### 现状

`sessionState` 是 `apply()` 作用域内的一个 `Map`，键是会话路径，值是「已经发到第几条消息」
的游标（`lib/index.js:362`）。

- 淘汰阈值写死在提交路径里：`lib/index.js:1476`——`if (sessionState.size > 512) sessionState.delete(sessionState.keys().next().value);`
- 策略是 **LRU**，靠「先删后插」把键移到 `Map` 尾部实现（`lib/index.js:1470-1475`）。
  注释明确记录了旧写法的错误：对已存在的键 `set` 不改变插入序，淘汰会先丢掉**最老的热会话**。

### 影响

被淘汰的会话在下一轮会被判为「无游标」→ 走 `serializeFirstTurn` **整段重发**。
表现为：一个长期挂着的会话，忽然在某一轮把全部历史重新发一遍（网页侧也会因此变慢）。
用户看到的是「上下文像重置了」，但实际是游标丢失导致的重复发送，不是内容丢失。

### 为什么现在不修

512 个并发活跃会话远超单机实际用量（本插件的瓶颈是单槽吞吐，见第 5 节），
调大上限只是把内存压力往后推。真正的修复方向不是「更大的 Map」，而是
「把游标持久化到会话存储」——那是一次数据结构变更，不该在 0.14.0 的收尾里做。

### 若要修，从哪下手

把 `sessionState` 从内存 `Map` 改为经 `ctx.get('sessionPersistence')`（或 profile 目录下的
小 JSON）持久化的键值存储，并对 `commit()` 的写入做原子化处理（参考 `lib/index.js:1055-1063`
的 `rememberSend` 写法）。上限可保留，但淘汰应只发生在冷会话上。

---

## 3. 网页 UI 漂移：契约是手工维护的，改版即失效

### 现状

每个站点的网页契约（输入框/发送按钮/停止按钮/附件选择器/完成路径/解码器）集中声明在
`lib/providers.js` 的 `SITES` 数组里，严格模型校验与期望元数据在 `lib/contract.js`，
各站点流解码器在 `lib/decoder.js`。**这三处是站点知识的唯一定义处**，其余模块只面向
`{site, model}` 二元组（`lib/providers.js:1-8` 的注释即此约定）。

发现漂移的手段：

- **错误码**：`MODEL_UI_CHANGED`（未捕获到请求体，或实际元数据与期望不符，
  `lib/browser-driver.js:1120-1144`）、`MODEL_UNAVAILABLE`（模型切换失败，
  `lib/browser-driver.js:1295-1300`）、`PROMPT_TRUNCATED`（`lib/browser-driver.js:1086-1088`）、
  `WEB_SESSION_LOST`、`RATE_LIMITED` 等。
- **探针**：`test-mock/real-verify.mjs`（`pnpm doctor`）、`real-probe-17` ~ `real-probe-20`，
  以及站点级的 `probe-model-dropdown.mjs` / `verify-model-switch.mjs`。清单见
  `doc/review-guide.md:41-50`。
- **只读诊断端点**：`GET /__webcode/diagnostics` → `driver.diagnostics()`
  （`lib/web-control.js:201`，实现见 `lib/browser-driver.js:1496-1531`），返回当前 URL 路径、
  检测到的 UI 代际、`selectedModel`、`requestMetadata`、composer 附近的可点元素列表等。

### 影响

任意一家站点改版，都可能让该站点的选择器或解码器失效。故障形态从「完全不能用」
（输入框定位不到）到「静默降级」（能对话但模型没切过去）不等。

### 为什么现在不修

**不能自动适配**，因为网页 DOM 与 SSE 形状没有稳定契约，任何「自适应选择器」都只能靠启发式猜，
而猜错的代价正是历史上最严重的一类事故——0.12.9 的 `getByText(labels[0], {exact:true})`
启发式会选错模型（`lib/browser-driver.js:1263-1273`、`lib/providers.js:307-308` 记的
`GLM-5.3` 是 `GLM-5.3-Flash` 前缀这一具体陷阱）。当前立场是：**宁可不切，也不猜着切**。

### 若要修，从哪下手

把「发现漂移」做成例行而非事后：定期跑 `pnpm doctor` + `real-verify.mjs`，
把每次真机 dump 落进 `test-mock/out/` 并纳入版本控制（现在已经是这个模式，
见 `lib/providers.js` 各站点注释里引用的 dump 文件名），使选择器变更可 diff、可回溯。
进一步的自动化只能做到「改版后立刻报警」，做不到「自动修好」。

---

## 4. 模型选择契约覆盖率：部分站点有，其余如实报 unverified

### 现状

`lib/model-picker.js` 执行「精确名匹配 + 点击后回读确认」。是否可用由
`pickerUsable(picker)` 判定（`lib/model-picker.js:355-357`）——`segmented: true` 的契约
**故意不声明 trigger**（选项常驻页面，点触发等于先把模式切走）。

**当前有 `modelPicker` 契约的站点**（从 `lib/providers.js` 读出，非推测）：

| 站点 | 形态 | 位置 |
| --- | --- | --- |
| `glm`（智谱清言） | 弹层式，`.think-mode-trigger` → `.think-mode-item` | `lib/providers.js:73-88` |
| `kimi` | 弹层式，触发只显示思考强度，回读需开菜单（`readbackInMenu: true`） | `lib/providers.js:147-158` |
| `doubao`（豆包） | **分段式**，`segmented: true`，无 trigger、无 `aria-selected` | `lib/providers.js:218-224` |
| `zai`（Z.ai） | 弹层式，`button.modelSelectorButton` → `button[aria-label='model-item']` | `lib/providers.js:309-314` |

**当前没有 `modelPicker` 契约的站点**：`deepseek`（走独立的 `selectModelDeepSeek` 路径，
不使用通用契约，见 `lib/browser-driver.js:1259`）、`chatgpt`、`qwen`、`grok`、`claude`、`gemini`。

没有契约时的行为：先试一次原生 `<select>`（读回值相等才算成功），否则
`selectedModel = null`，返回 `{ strict: false, fallback: 'unverified' }` 并 `warn`
（`lib/browser-driver.js:1275-1292`）。**不假装切换成功**——这一点是 0.13.0 的
核心修正，旧实现在没有契约时猜着点、点不到就 `return { strict:false, fallback:'default-model' }`，
而调用方把它当成功继续走，于是模型选择在多数站点上是静默的空操作
（`lib/browser-driver.js:1266-1273`）。

另外两类「点了但无法确认」也如实标注：
`readback-mismatch`（点了也回读到名字，但不是目标名）与 `unverified-click`
（站点没声明回读选择器），见 `lib/browser-driver.js:1303-1312`。

### 影响

对无契约站点，用户在选择器里选「Qwen」「Grok」等具体条目时，**桥不做任何模型 UI 操作**，
实际对话用的是网页当前选中的模型。选择器里能选 ≠ 网页上真的切了。

### 为什么现在不修

契约必须逐站真机 dump 才能写（`test-mock/probe-model-dropdown.mjs`），而
`chatgpt` / `claude` 在本机网络层返回 403（WAF / 地区限制，见 `lib/providers.js:107-111`
与 `:255-259`），**根本进不去页面**，无从 dump。这是网络级障碍，不是代码问题。

### 若要修，从哪下手

对可达但未校准的站点（`qwen` / `grok` / `gemini`）逐个跑 `probe-model-dropdown.mjs`，
按 dump 结果往 `lib/providers.js` 补 `modelPicker`；每补一个，在
`test-mock/verify-model-switch.mjs` 里加一条真机断言。`chatgpt` / `claude` 需要先解决网络可达性。

---

## 5. 单槽吞吐：网页一次只能跑一轮，并行子代理只能排队

> ### 2026-09-30 结账（0.19.52）：「多 profile 真并发」的可调面已落地
>
> 车道模型（同账号串行、跨账号真并发、每车道独立浏览器实例）0.19.4 起就在
> `relay.js`；本轮（用户指令「真并发 = 多 profile，我需要实现」）把**上限**从常量
> 提升为设置项：`maxConcurrentLanes`（默认 2 = 保守起点逐字保留，夹取 1..8，
> 设置页「速度与排队保护」分组，**保存即生效**——`configManager.set()` 经
> `laneCapSink` 直写 `relay.config`）。用法：设置页「网站账号」给站点配多个账号
> （每账号独立 profile/浏览器），再调大上限即真并发。护栏 `settings-transport` ⑨。
> **仍不解决的**：同一账号内的并发（一个网页会话只有一个输入框，多发互相污染——
> 被操作对象决定的物理约束，与实现无关）。
>
> 下面保留原文（「为什么当时不做」的推理仍有效：单账号场景的串行是约束不是缺陷）。

### 现状

`lib/relay.js` 是一个**单槽执行器 + FIFO 队列**：`busy` 标志保证同一时刻只有一个请求在跑
（`lib/relay.js:88-91`、`lib/relay.js:208-211`）。原因写在文件头注释里——
「the web page only ever automates one message at a time (low-frequency)」
（`lib/relay.js:10-12`）。

- **队列上限 32**：超出直接拒绝，错误文本是
  `queue full (32) — the web page is a low-throughput backend`（`lib/relay.js:216-219`）。
- **排队超时 `queueTimeoutMs`**：`lib/relay.js:26` 的默认值是 `300_000`（5 分钟），
  但插件通过 `DEFAULTS` 传入 **`900_000`（15 分钟）**（`lib/index.js:42-45`）。
  该默认值的注释明确写了为什么必须显著大于单轮上限：旧值 300s 只比单轮的 240s 多 60s，
  排在第二位的请求几乎必然「刚开始跑就超时」，长任务里的并行分支会成片失败。
- 排队中的请求可以被取消：`item.signal` 的 abort 会把它从队列里摘掉（`lib/relay.js:237-247`）。

### 影响

并行子代理（DSH 侧同时发起多个分支）在本插件上是**串行**的。第 N 个分支的端到端延迟
≈ N × 单轮耗时。队列满 32 或排队超过 15 分钟的分支会直接失败。

### 为什么现在不修

不能并发是**被操作对象**决定的，不是实现偷懒：一个 Edge profile 对应一个网页会话，
网页 composer 一次只接受一条消息，多发会互相污染输入框与流捕获。要做真并发，
需要多 profile / 多账号 / 多 Edge 实例，那是产品级决策（登录态、风控、资源占用），
不属于当前插件的范围。

### 若要修，从哪下手

若真要提升吞吐，方向是「按站点开多槽」（每个站点已有独立 profileDir 与独立 driver，
见 `lib/index.js:931-956`），把 `busy` 从全局改为**按站点**。但同一站点内的并发仍然无解。
队列上限与超时值可改为可配置项（当前 32 与 900s 都是常量）。

---

## 6. 超时口径：三个超时各管一段，不要混为一谈

### 现状

0.14.0 之后有三个独立的超时概念，作用域完全不同：

| 名称 | 默认值 | 配置项 | 作用域 | 位置 |
| --- | --- | --- | --- | --- |
| `requestTimeoutMs` | `240_000`（240s） | `cfg.requestTimeoutMs` | **单轮**总上限：从发出到本轮结束 | `lib/index.js:41`、`lib/relay.js:25`、`lib/browser-driver.js:177`、定时器在 `lib/browser-driver.js:1046-1067` |
| `WIP_IDLE_MS` | `2500`（2.5s） | `cfg.wipIdleMs` | **稳态窗口**：流停且 DOM 停止增长持续这么久 → 按已有正文收束 | 常量 `lib/browser-driver.js:217`、`lib/index.js:1072`；判定 `lib/metrics.js:106-111`；巡检 `lib/browser-driver.js:531-578` |
| `IDLE_TIMEOUT_MS` | `120_000`（120s） | `cfg.idleTimeoutMs` | **适配器侧看门狗**：自上次 delta/think/image 起无任何事件 | `lib/index.js:1073`、消费点 `lib/index.js:503-514` |

三者的关系：

- `WIP_IDLE_MS` 是**救援**机制，把「网页写完了但没送 FINISHED」的轮次在秒级救回来，
  避免用户看到无限「思考中」。它的判定是**双条件**（流停 **且** DOM 助手消息长度停止增长），
  任一条不满足就不收束——只看流停会把仍在生成的长回复判死（`lib/metrics.js:93-95`）。
- `IDLE_TIMEOUT_MS` 是**护栏**，管的是 WIP 收束救不了的那一类：捕获链从未建立、页面僵死、
  或整个 relay 卡在别处。它必须在 `WIP_IDLE_MS` **之后**才开火，否则会把本可救回的回复判死——
  代码里用 `Math.max(WIP_IDLE_MS + 1000, ...)` 强制保证这个顺序（`lib/index.js:1071-1073`）。
- `requestTimeoutMs` 是**兜底**，只在驱动自己还在跑时有效。

`endReason` 会在 relay metrics 里透出收束原因：`finished` / `partial-wip-settled` /
`timeout`（`lib/relay.js:181-183`）。

### 影响

三者都可在真机上表现为「等很久然后失败」，但修法完全不同：
调 `wipIdleMs` 治「回复写完了却卡住」，调 `idleTimeoutMs` 治「桥这边没有事件」，
调 `requestTimeoutMs` 才是真的在改单轮预算。混用会互相掩盖。

### 为什么现在不修

这不是缺陷，而是三层的分工。但三者**只存在于代码与配置项里**，设置页没有暴露——
用户遇到「卡住」时只能看到一个笼统的失败，无法自己调。

### 若要修，从哪下手

在设置页暴露三个值（带「必须满足 idleTimeoutMs > wipIdleMs + 1s」的校验提示），
并在右栏统计里显示本轮实际的 `endReason`。`endReason` 已经在 metrics 里了
（`lib/relay.js:181-183`），只差展示。

---

## 7. profile 锁与孤儿 Edge：只能按命令行匹配杀

### 现状

Windows 上 Chromium 的持久 profile 有单实例锁，锁文件是
`SingletonLock` / `SingletonCookie` / `SingletonSocket` / `lockfile`
（`SINGLETON_FILES`，`lib/browser-driver.js:596`）。浏览器被强杀或启动中途失败时这些文件会留下，
下一次 `launchPersistentContext` 直接抛 `ProcessSingleton` 类错误——
用户看到的是「退出过一次之后不管哪里都无法登录」（`lib/browser-driver.js:592-595`）。

处理分三层：

1. **清陈旧锁文件**：`clearStaleProfileLocks()` 只在本次进程确认没有活着的 `ctx` 时才清
   （有 `ctx` 说明锁是真被持有的），`lib/browser-driver.js:597-616`。
2. **清不掉时杀孤儿进程**：Windows 上 `fs.rmSync` 抛 `EPERM` 意味着锁被一个**活着的** Edge
   持有，于是调用 `killOrphanEdgeForProfile()`（`lib/browser-driver.js:611`）。
3. **WMI Terminate**：用 `Get-CimInstance Win32_Process -Filter "Name='msedge.exe'"`
   过滤出命令行包含本 `profileDir` 的进程，逐个 `Invoke-CimMethod ... Terminate`，
   `lib/browser-driver.js:621-636`。必须走 WMI，因为 `Stop-Process` / `taskkill` 对 Chromium
   子进程的受限 DACL 会拒绝访问（真机 2026-09-12 实测）。

另有一条更温和的路：`releaseOrphanByCDP()`（`lib/browser-driver.js:638-649`）经
profile 里的 `DevToolsActivePort` 连上调试端口后 `browser.close()`，让孤儿进程优雅退出。

### 影响

**局限很明确：只能杀掉命令行里含本 `profileDir` 的进程。** 如果 Edge 的启动方式让
`CommandLine` 里不含该路径（例如由别的启动器拉起、路径被改写、或用户手动开的 Edge
恰好用了同一个 profile），孤儿进程就杀不掉，锁也清不掉，该站点会一直无法启动。
此时唯一的恢复手段是用户手工关闭那个 Edge。

另外，杀进程是**有副作用**的：若那个 Edge 窗口里还有用户自己的标签页，它们会一起被终结。

### 为什么现在不修

没有更精确的判据可用：Windows 上无法从进程反查「它是否持有这个 profile 的锁」。
命令行匹配是在「不误杀用户自己的 Edge」与「能救回卡住的场景」之间的折中——
宁可漏杀（用户手工处理），也不误杀。

### 若要修，从哪下手

优先走 `releaseOrphanByCDP()`（优雅、无副作用），把 WMI 强杀降级为最后手段；
并在失败时把「请手动关闭任务管理器里的 msedge.exe」写进面向用户的报错文本
（目前只有 `warn('orphan edge kill failed:', ...)`）。

---

## 8. 发送间隔的基准：已改为 send-to-send，**切换项已于 0.16.31 落地**

> ### 2026-09-20 结账（0.16.31）：本节「待定项」已实现，不再挂账
>
> 用户指令（逐字）：「我需要的是 web 思考后调用时间后不立即回复而是间隔多少秒回复，
> 不是现在好像是的那个距离上传里面回复时间？注意是为了隔开和他发消息我立马回复的规避点！」
>
> 即本节下面预告的 `basis` 开关**按原计划落地**（`'send-to-send' | 'end-to-start'`，
> 命名沿用「若要修，从哪下手」里的写法）：
>
> - `computeSendGap({ lastSendAt, lastEndAt, basis, now, gapMs })`，返回值新增 `basis` 回显；
> - `webcode-send-state.json` 的值从裸数字升成 `{ send, end }`，**旧格式照样读**
>   （裸数字即 send、end 缺失），升级不丢基准；
> - 设置页两个面（HTML 页 + 右栏 React 面板）都有口径下拉，`POST/GET settings` 双向归一化；
> - 读数 `gapBasis` 进 metrics 与面板明细行（「距上次发出」/「距上次回复完成」文案随口径切换）；
> - 默认**仍是 send-to-send**：改默认值等于静默改掉所有既有用户的行为，因此只新增选项。
>
> 护栏 `test/send-gap-basis.test.mjs`（纯函数 + 源码结构两段）；既有
> `test/send-gap.test.mjs` 八条逐字未改、全部仍绿。
>
> 顺带修掉本节下方「判定与透出」没提到的一个真缺陷：药丸的**跳动**。
> 旧实现把 `clearLiveWait` 放在等待 sleep 的 `finally` 里，于是等待一结束在途读数就
> 消失，而账本要等整轮生成跑完才吸收——中间那几十秒药丸掉回上一轮的旧值、收束时
> 再跳上去。现在正常路径保留在途读数（`endsAt` 已把它冻结），只有 abort 才清。

### 现状

设置页的「发送间隔」= 两次向同一站点**发送**之间的最小毫秒数，也是 `RATE_LIMITED`
退避的基数（`lib/index.js:65-72`）。

0.14.0 做了两处语义修正：

- **基准从「上一轮结束」改为「上一轮发出」**（send-to-send）。旧实现在长回复下会把等待
  吃掉——真机实测一轮跑 20918ms 时，10000ms 的间隔只剩 7609ms 可见
  （`lib/index.js:68-71`，现场记录见 `.local-plans/PLAN-0.14.0-HANDOFF.md:28-29`）。
- **基准落盘**：`<profileDir>/webcode-send-state.json`，原子写 + `0o600`，启动读回时丢弃
  24h 以上的陈旧条目并拒绝未来时间戳（时钟回拨）（`lib/index.js:1031-1063`，
  判定函数 `lib/metrics.js:68-80`）。旧实现只在进程内存里，DSH 每次重启就清空，
  于是**重启后第一轮零等待**。

判定与透出：`computeSendGap()` 返回 `{ waitMs, sincePrevSendMs, skewed }`，
metrics 里对应 `sendWaitMs` / `gapTargetMs` / `sincePrevSendMs`
（`lib/relay.js:173-183`、`lib/index.js:1121-1136`）。

### 待定项：基准是否应该做成可切换项

`.local-plans/PLAN-0.14.0-HANDOFF.md:181` 把 `sendGapBasis` 的**切换项**列为待办，
而 0.14.0 只实现了单一语义（send-to-send）。两种语义各有适用场景：

- **send-to-send**（当前实现）：防止**发送频率**过高触发站点滑窗限流。
  间隔从发出那一刻起算，长回复期间时钟一直在走，因此下一轮可能**不需要等待**——
  这正是「设了 10s 却看不到等待」的另一半来源，而这是正确的行为。
- **end-to-start**（旧语义）：保证两轮之间有固定的**冷却期**，给站点侧的处理留出喘息。
  对「回复越长、服务端越累」的站点更安全，代价是整体吞吐更低。

两者不是对错之分，是防护目标不同。

### 影响

当前固定为 send-to-send。如果某个站点实际是被「轮次间冷却」而非「发送频率」限流的，
当前实现会在长回复后立刻再发，可能撞上限流（表现为 `RATE_LIMITED` 退避重试）。

### 为什么现在不修

两种语义都需要真机数据才能判断哪家站点适用哪种，而 0.14.0 已经有更紧急的
「卡住」问题要收尾（见 `.local-plans/PLAN-0.14.0-HANDOFF.md` 的 P1-3）。先在单一语义上把
**可见性**做对（设置值与实际间隔都透出，没等待时也有数字可核对），
比再加一个开关更重要。

### 若要修，从哪下手

在 `computeSendGap` 之上加一个 `basis` 参数（`'send-to-send' | 'end-to-start'`），
设置页加对应选项，`webcode-send-state.json` 需要同时记「上次发出」与「上次结束」两个时刻。
`lib/metrics.js` 的 `computeSendGap` 是纯函数，两种语义都可以离线断言。

---

## 9. 三项「既有假失败」：**归因错误**（2026-09-16 复核推翻；**2026-09-30 实证收口**）

> ### 2026-09-30 实证收口：m2b/m2c 双门全绿，「UNTESTABLE」的旧判作废
>
> 本会话的沙箱不再挡子进程派生（danger-full-access），两门**真跑**后的实锤——
> 2026-09-16 那条「断言从未被执行」的环境结论在本机已不成立，且真跑暴露了
> 三处真因（全部已修，读数见 `doc/progress.md` 2026-09-30 第二轮 §六）：
>
> 1. `bin/bridge-standalone.js` 的 `driverFor` 条件**反了**：mock 形态
>    （`WEBCODE_SITE` 已设）的 deepseek 请求被派去指向**真实站点**的懒驱动
>    ⇒ NEED_LOGIN ⇒ `completion via driver` 恒失败——这正是被记为「恒 FAIL」的
>    那一条，**它是真缺陷，不是环境假失败**。
> 2. m2b 断言停在两处旧语义：consent 0.19.31 起默认开（关闸的正确形态 = 落盘
>    `accepted:false`；`WEBCODE_NO_CONSENT` 是「无闸」不是「关闸」）；非流式
>    content 0.16.x 起是 parts 数组（图片支持）。
> 3. mock-server 停在旧版 UI 形态（模型 select），现行契约是统一 UI 的
>    「深度思考」pill + `model_type/thinking_enabled` 请求体——mock 已升级。
>
> **收口读数**：`run-m2b-driver.js` PASS；`run-m2c-webapi.js` **10/10 PASS**。
> 另更正一处登记漂移：`run-m2.js` 已于 0.15.8 随归档**删除**（git 实查），
> 本条标题里的「三项」实际只剩两门。
>
> 下面两段保留原文（历史归因链，含 2026-09-16 的复核）。

> ### 2026-09-16 复核推翻（本条的归因是错的）
>
> **这三项既不是「假失败」，也不该被记成「干净树上同样失败的既有欠账」。**
>
> 实跑（已设好 `TMPDIR`/`TEMP`/`TMP`，排除上一节 `%TEMP%` 的干扰）：
>
> ```
> node test-mock/run-m2.js          → ❌ M2  harness failure: spawn EPERM   EXIT=1
> node test-mock/run-m2b-driver.js  → ❌ M2b harness failure: spawn EPERM   EXIT=1
> node test-mock/run-m2c-webapi.js  → ❌ M2c harness failure: spawn EPERM   EXIT=1
> ```
>
> 三者**没有一个跑到自己的断言**。死在进程派生的位置：
> `run-m2.js` 的 `spawn(process.execPath, [ …build-test-extension.js ])`、
> `run-m2b-driver.js` 与 `run-m2c-webapi.js` 各自 `start()` 里的 `spawn(process.execPath, [ … ])`。
>
> 根因与本节下一段记录的**完全同源**：Node 在本机创建子进程被沙箱挡住
> （`doc/progress.md` 的「已知环境约束」里已写「`spawnSync` 四种写法全部 EPERM」）。
>
> **三条推论**：
>
> 1. 原结论「走的是已废弃的扩展链路 / mock 响应形状脱节」**没有被任何实测支持**——
>    因为脚本在触及那些逻辑**之前**就死了。它是从历史推测写成的，不是测得的事实。
> 2. `run-m2c` 的真正断言（`completion via driver`）**本次根本没被执行**。
>    说它「恒 FAIL」属于**未经执行的结论**。
> 3. 「干净树上同样失败」这句**不可验证**：本机无法在干净树上跑到断言层。
>
> **改为**：这三项在本机（沙箱）**无法运行**，状态是 **UNTESTABLE**，不是 FAIL。
> 真正的验证要么在 CI 上做（CI 里 `spawn` 可用），要么先用真的 Node 子进程能力复核。
> 在拿到 CI 读数之前，**不得**再把它们当成「已知既有失败」来解释红色项。
>
> 另：上一节新增的「`%TEMP%` 受限致 3 个测试文件假失败」是**另一类**环境假阳性，
> 特征不同（那个是 `mkdtemp` EPERM，可用 `TMPDIR` 绕过；本节这个是 `spawn` EPERM，
> 无法用环境变量绕过）。两者都记在 #10 的收集口径下。

### 现状（原文，保留以供对照）

来自 `doc/review-guide.md:52-59`，原文收录：

- `test-mock/run-m2.js`：走的是已废弃的浏览器扩展链路（`extension/`），
  当前架构不再使用，**M2 恒 FAIL**。
- `run-m2b-driver.js` / `run-m2c-webapi.js`：mock 站点的响应形状已与驱动期望脱节，
  `completion via driver` 一项**恒 FAIL**。其余断言仍有效。

这三项在改动前的干净树上同样失败。

### 影响

跑真机/mock 套件时会有固定的红色项。任何「全绿」的说法都必须把这四项排除在外，
否则会被误判为回归。

### 为什么保留它们（而不是删掉）

- `run-m2.js` 对应的 `extension/` 链路**代码仍在仓库里**（虽然不在运行链路，
  `doc/review-guide.md:27-28` 明确说审查时可跳过）。删脚本而不删链路，等于把
  「这条链路已废弃」这一事实的唯一记录也删掉。
- `run-m2b` / `run-m2c` 的其余断言**仍然有效**——它们覆盖的是驱动与 webapi 的其它行为，
  只因 mock 响应形状脱节而挂掉一项。删掉整个文件会连带丢掉那些覆盖。
- 把假失败记录在案，比让每个新维护者重新发现一次要便宜得多。这正是本文件存在的理由。

### 若要修，从哪下手

- `run-m2.js`：要么随 `extension/` 一起删除（需先确认无人依赖），要么改成显式 skip 并打印原因。
- `run-m2b` / `run-m2c`：更新 mock 站点的响应形状，使 `completion via driver` 这一项能真跑通；
  或者把该项从断言改为「已知不适用」的标注。

---

## 10. 测试脚本的收集口径与环境限制

### 现状

`package/dsh-webcode-bridge/package.json:12` 的 test 脚本：

```
node --test "test/*.test.mjs" && node test/parse.test.mjs && node test/run-m1.js
```

即用 **glob 收 `test/*.test.mjs`**，后面再用 `&&` 串上两个显式脚本
（`test/parse.test.mjs` 与 `test/run-m1.js`）。前者本来就落在 glob 模式内，
属于重复列出（无害）；后者是 `.js` 后缀的 M1 契约脚本，glob 收不到，必须显式写。

`doc/review-guide.md:38-39` 的告诫：「glob 收全 `test/*.test.mjs`，别再把新测试文件漏在脚本外」。

**环境限制（本机沙箱）**：`node --test "test/*.test.mjs"` 可能以 `spawn EPERM` 失败
（`.local-plans/PLAN-0.14.0-HANDOFF.md:35-36`）。规避方式是**逐文件**跑：

```
node test/<file>.mjs
```

### 影响

- 新增测试文件时，若文件名不匹配 `test/*.test.mjs`（例如放在子目录、或后缀不同），
  它不会进入 `npm test` 的收集范围，**永远不跑**——这是静默的覆盖率漏洞。
- 在本机沙箱下，`npm test` 会因为 `spawn EPERM` 直接失败，看起来像测试挂了，
  实际是环境限制。误判方向是「以为是回归」。

### 10b. 本机 `%TEMP%` 受限导致 3 个测试文件假失败（2026-09-16 实测）

> 2026-09-16 补充：本机还有**第二类** EPERM，特征不同，别混为一谈
>
> | | 触发点 | 表现 | 能否绕过 |
> | --- | --- | --- | --- |
> | 甲（上段，已记录） | `spawn` 子进程 | `node --test glob` / `npm test` / `run-m2*` 整体 EPERM | **不能**（需真子进程能力，只能逐文件跑或上 CI） |
> | **乙（本次新记）** | `fs.mkdtempSync(os.tmpdir())` | **3 个测试文件假失败**，其余 36 个正常 | **能**：把 `TMPDIR`/`TEMP`/`TMP` 指到工作区 `.tmp` |
>
> 乙类实测：沙箱把 `%TEMP%` 设为 ACL 受限目录，`mkdtempSync` 一律
> `EPERM: operation not permitted, mkdtemp 'C:\Users\…\Temp\dsh-XXXX\…'`。
> 命中 `regression.test.mjs`、`tool-loop.test.mjs`、`wiring-roster.test.mjs`
> （三者都用 `mkdtempSync(path.join(os.tmpdir(), …))` 建临时 profileDir）。
>
> **同一台机器、同一 Node 进程的对照实验**：
>
> | 目标目录 | `mkdtempSync` |
> | --- | --- |
> | `os.tmpdir()`（= 受限 `%TEMP%`） | **EPERM** |
> | 工作区内 `.tmp` | **OK** |
>
> **反向验证**：设好三个环境变量后逐文件重跑 →
> **`ok=39 fail=0`**。即台账「39/39 全绿」是对的，前提是绕过乙类 EPERM。
>
> **收尾纪律**：本机复核测试时，先设 `TMPDIR`/`TEMP`/`TMP` 指向工作区 `.tmp`，
> 再逐文件跑。**不设而看到 3 个红色，是环境，不是回归**——
> 这一条已写进 `doc/progress.md` 的「当前状态」段。
> （同理：`artifacts-check.mjs` 在本机走 SKIP 分支、`ci-local.mjs` 四步都不会真跑，
> 都属甲类，见 `doc/progress.md` 的「已知环境约束」。）

### 为什么现在不修

`spawn EPERM` 是**本机沙箱**的限制，不是仓库的问题——在正常环境下 `node --test` 的
进程派生是允许的。改脚本去迎合一个特定沙箱，会让正常环境失去并行执行的好处。
逐文件跑的代价只是慢，不是不准。

### 若要修，从哪下手

- 在 CI 或文档里固化「逐文件跑」的清单（`.local-plans/PLAN-0.14.0-HANDOFF.md:150-164` 已有一份）。
- 加一条护栏测试：断言 `test/` 下所有 `*.test.mjs` 都能被 `package.json` 的 test 脚本匹配到。
  这能结构性地消灭「新测试漏在脚本外」。

---

## 11. 大 prompt 的性能提示（可选节）

### 现状

驱动在填写输入框之前检查长度，超过 **400,000 字符**时 `warn` 一行
`large prompt:${len} chars — the web composer may become slow; consider trimming context`
（`lib/browser-driver.js:1071-1073`）。

这是一个**纯警告**，不改变行为：消息照发。真正的硬拦截在回读校验那里
（`PROMPT_TRUNCATED`，`lib/browser-driver.js:1084-1089`）。

### 影响

超大 prompt 会让网页 composer 变卡（前端编辑器处理大文本），端到端延迟上升，
但不会失败。用户侧只在宿主控制台能看到这条 warn。

### 为什么现在不修

阈值 400k 是经验值，没有真机校准数据支撑一个更精确的数字；而在警告之外做任何事
（例如拒绝发送）都会在「长上下文任务」这个本插件的核心用例上误伤用户。

### 若要修，从哪下手

把这条 warn 提升为 metrics 里可见的字段（例如 `promptChars` + 一个超限标记），
让右栏能提示「本轮提示词偏长，网页端可能变慢」。真机采集几轮大 prompt 的
`durationMs` / `sendWaitMs` 后，再决定是否需要更早触发压缩。

---

## 12. 图片预算（可选节）

### 现状

`lib/index.js` 定义了两个与图片相关的上限：

- `REQUEST_IMAGE_POLICY = Object.freeze({ maxPixels: 640_000, maxBytes: 1_048_576 })`
  （`lib/index.js:140-142`）。这是传给 `attachments.readImageRequest(ref, policy, signal)`
  的投影预算，注释说明是与 `dsh-llm-deepseek` 的默认档对齐，让桥取到的版本和原生
  DeepSeek 路由同档。
- `RAW_IMAGE_MAX_BYTES = 8 * 1024 * 1024`（`lib/index.js:143-144`）。这是
  attachments 服务不支持 request 投影时的**兜底**上限——直接读原始字节，超限即跳过。

durable 图片块的读取按优先级降级，每一档失败都**记名不静默**
（`lib/index.js:162-171` 的注释与 `resolveImages` 实现）：

1. `readImageRequest(ref, policy)` —— 宿主归一化 + 按预算投影后的请求版本；
2. `readImage(ref)` —— 原始归一化字节，超过 `RAW_IMAGE_MAX_BYTES` 即拒；
3. 都失败 → 记进 `skipped` 并 `warn`，返回给调用方明确报错，
   而不是让模型说「没看到图」（`lib/index.js:207-209`、`lib/index.js:1415`）。

另有远程图片抓取上限：`resolveRemoteImages` 里 `RAW_IMAGE_MAX_BYTES` 也用于拦远程图
（`lib/index.js:146-160`），单张抓取有 10s 超时。

### 影响

- 超过 `maxPixels` / `maxBytes` 的图会被宿主投影（缩放/重编码），不是原图。
- attachments 服务不可用时降级到原始字节，8MB 以上的图会被跳过并报错。
- 网页端的图片**张数**上限由驱动侧另行拦截：`setImageLimitsProvider` 把宿主的
  `attachments.imageLimits` 交给每个驱动，「上传前据此拦下必然被拒绝的输入（张数/字节），
  而不是发出去再猜为什么『模型说没图』」（`lib/index.js:934-937`）。

### 为什么现在不修

这是一组**对齐**而非**欠账**：预算值刻意与原生 DeepSeek 路由保持一致，
避免同一个 harness 截图在两条路径上得到不同清晰度。改动它需要同步上游口径，
不属于本插件能单方面决定的参数。

### 若要修，从哪下手

若 `dsh-llm-deepseek` 的默认档变化，此处必须同步（`lib/index.js:140-141` 的注释即此约定）。
建议加一条测试断言两处数值一致，或在注释里记录上游文件路径与版本。

---

## 13. 网页端「部分流」自愈（可选节）

### 现状

网页流可能不送 `FINISHED`/`close` 就结束（`status: 'WIP'`）。驱动的处理是：
**把已拿到的正文/思考/图片当作本轮结果交出去**，而不是抛错
（`lib/browser-driver.js:1160-1170`）。

- 每次自愈计数 `recoveredTurns += 1`，并记下 `lastRecovered = { at, reason, status, chars }`。
- 注释明确记录旧行为：直接抛错会「把模型已输出的正文与完整工具调用整段丢弃，
  界面上就是『跑到一半突然停止』，且工具循环再也不会继续」。
- 0.14.0 的 WIP 稳态收束（`startWipWatch`）刻意与这条既有 partial 路径**同形**，
  因此上层的工具协议解析、部分流自愈、空回复判定全部照旧，不新增第二条收尾通路
  （`lib/browser-driver.js:528-529`）。
- `recoveredTurns` / `lastRecovered` 会透出到 `/__webcode/status` 与右栏。

### 影响

自愈是**有代价**的：被交出去的内容可能不完整（模型还没写完）。上层会解析工具协议、
执行、回填，下一轮让模型续写。因此用户可能在长回复中看到「分段」的形态。
但它保住的是「已经产出的内容」与「工具循环不中断」，代价明显小于整段丢弃。

### 为什么现在不修

这是**故意的设计**，不是缺陷。它把「网页不稳定」这个外部事实转化为可控的降级，
而不是让桥把它变成硬失败。真正的修法在网页端（让它稳定送 FINISHED），不在桥这边。

### 若要修，从哪下手

不需要修。需要的是**可观测**：右栏在 `recoveredTurns > 0` 时显示一行说明
（`.local-plans/PLAN-0.14.0-HANDOFF.md:128-129` 已列为待做项），让用户知道「这一轮的结束是桥救回来的」，
而不是以为模型自己停了。

---

## 14. Z.ai 没有会话地址形状：只能整段重建（0.14.2 新发现）

> ### 2026-09-30 结账（0.19.52）：landedUrl 会话锚落地，「每轮新开对话」形态关闭
>
> **新证据（本轮两轮一致）**：发送后页面导航到 `/c/<uuid>`（`/c/ac06aeb0` 与
> `/c/fb527fa1`，2026-09-30 实测）——SPA 确实以 `/c/<uuid>` 承载会话；但 goto 深链
> 仍被弹回根地址（0.19.41 的旧读数维持），因此**继续不声明形状**（编形状的代价
> 见下方原文）。
>
> **修法（`landedUrl` 会话锚，`test/session-stay.test.mjs` 6 项护栏）**：
> 会话槽记录扩展为双身份（`webSessionId` + `landedUrl`）；`conversationStay`
> 纯判据（同源 + 同 pathname + 非站点根）判定「页面还停在本会话上」⇒ **原地
> 续聊**（不导航、不重放、不新开）；页面不在锚上时先 `goto(锚)` 再验证（锚回
> 导航——重启后新页停在根的恢复路径；z.ai 弹回根则验证失败、照旧整段重建，
> 零额外风险）。七站「每轮 WEB_SESSION_LOST → 整段重放 → 每轮新开对话」的形态
> 就此关闭（真机实锤：`webcode-sessions-zai.json` / `-doubao.json` 此前恒为
> 2 字节空对象——从未存下过映射）。
>
> **仍不解决的（如实记）**：同账号**交错**的多 DSH 会话（主会话与子代理同站
> 同槽交替）换手时仍会重建/导航重载——彻底解法是「每会话一个标签页」
> （`sessionPages` Map + 参数化 `installPage` + LRU），本轮不做（驱动最敏感区
> 的风险控制），作为后续项。另：右栏面板卸载 = iframe 销毁（浏览器事实），
> 切回必然整页重载——「跨卸载常驻」需要 DOM holder 叠加方案，同记于此。
>
> 下面保留原文（「为什么不能编形状」的推理依然有效）。

### 现状

0.14.2 把「会话 id ↔ 地址」的知识从驱动里抽成**按站点声明**
（`lib/providers.js` 的 `CONVERSATION_URL_SHAPES` / `CONVERSATION_URL_BUILDERS`），
导航判定收成三态（`lib/contract.js` 的 `conversationNav`）：`fresh` / `resume` /
`unsupported`。

- **glm**：形状已取证并声明 —— `?cid=<24 位十六进制>`，且与 SSE 首帧的
  `conversation_id` 逐字相同（真机 2026-09-14 实录
  `https://chatglm.cn/main/alltoolsdetail?lang=zh&cid=6aa6f08454b3a5a4e4f64a77`）。
- **deepseek**：两种历史形状（`?chat_session_id=` 与 `/a/chat/s/`）原样保留。
- **zai**：**故意不声明**。两个探针都没拿到证据：
  - `real-probe-25-zai-url.mjs`：`page.url()` 是裸根 `https://chat.z.ai/`，
    query 键为空，页面里只有两条法务链接，**没有任何会话链接**；
  - `real-probe-23-glm-budget.mjs`（`PROBE_SITE=zai`）：整轮 120s 超时，
    超时现场 `{captureAlive: true, replyChars: 0}`。

### 影响

zai 的每一轮都会走 `unsupported` 分支 → 抛 `WEB_SESSION_LOST` → 上层以
`fresh: true` 重放首轮整段。也就是说 **zai 的会话上下文只能靠「整段重放」维持，
每次都是新开的网页对话**：功能上不丢内容（首轮全文 = 完整上下文 + 工具协议），
但网页侧的对话列表会越堆越多，且每轮都要重发全文（长会话下更慢）。

对比旧实现：那时 zai 也一样拿不到 id，但是**静默**的——用户只看到「每轮新开对话」，
面板上没有任何线索。现在 `sessionLostCount` / `lastSessionLost` 会透出到
`/__webcode/status` 与右栏（`lib/client.cjs`），原因逐字可读。

### 为什么现在不修

**没有证据可以拿来声明形状。** 按本项目一贯立场（0.12.9 的教训：`getByText`
启发式选错模型；`lib/providers.js:307-308` 记的 `GLM-5.3` 是 `GLM-5.3-Flash`
前缀陷阱）——**宁可不切，也不猜着切**。给 zai 编一个形状（哪怕是「照抄 GLM 的
`?cid=`」）会让驱动导航到一个不存在的地址：页面可能停在首页或报错，而驱动会以为
自己在续聊，于是**静默丢掉上下文**——比现在的「明确整段重建」更糟。

另外 zai 那条 120s 超时本身是**独立问题**（`replyChars: 0`，捕获链在但页面没吐
正文），它属于第 3 条「网页 UI 漂移」，不属于本条。

### 若要修，从哪下手

1. **先解决 zai 的轮次超时**（第 3 条的路子）：跑一次带 `WEBCODE_SSE_DEBUG` 的
   zai 轮次，看 `/api/chat/completions` 是否真的被捕获、解码器 `openai-sse`
   是否对得上形状。轮次能正常收尾之后，`conversation_id` 才可能出现在流里。
2. **再取地址形状**：zai 轮次成功后再跑 `real-probe-25-zai-url.mjs`，这回要看
   **历史会话**页面（先手动开一个有历史的对话），确认地址形态后再往
   `CONVERSATION_URL_SHAPES` / `CONVERSATION_URL_BUILDERS` 各加一条。
3. 若最终确认 zai **只**把 id 放在流里、地址栏确实不带，则给
   `CONVERSATION_URL_BUILDERS` 之外补一条「只能靠流 id 续聊」的路径——但那需要
   站点支持「用 API 打开某个会话」，属于新机制，不能靠现有两张表表达。

## 15. `<call>` / `</call_call>` 残片漏进正文（**已修，0.14.6**）

> **状态更新（2026-09-14 晚间）**：本条**已修并已验证**。修法即下方「若要修，从哪下手」的五步，
> 0.14.6 已全部落地：锚点候选集补 `call_call|call`（只进锚点、不进 transport）、
> `partialProtocolAt` 前缀表补 `<call` / `<call_call`、`detectProtocolLeak` 同步扩集、
> 护栏 4 项（含 `<calling>` 反向断言），`protocol-leak` **15/15 通过**。
> 重启后正面证据：`session-ec60921d` / `session-abaa2740` 零 `protocol-leak` 命中，
> 而修复前 `session-b01554c3` 有 4 处。
> 下面保留原文，因为「检测器不能只覆盖已知形态」这条方法论依然有效。

### 现状

`lib/agent-preset.js` 的 `PROTOCOL_ANCHORS[0]` 候选集是
`(?:tool_call|tool_calls|tool_result|tool_results|calls|function|stories|invoke)`。
网页模型偶发产出的 `<call>` / `</call>` / `<call_call>` / `</call_call>` **不在集合里**，
于是 `findProtocolStart` 返回 `index = -1`，这些残片被当正文外发并持久化。

真机证据（`session-698700ea` 的 assistant/message text 块）见
`doc/bridge-failure-ledger.md` §2：`seq=91/119/179/289/326/569/779` 共 13 处。
（原先这里还指向 `doc/session-log-review.md`，那份归因报告已于 2026-09-16 删除；
上面这串 `seq` 号是**证据本身**，它不依赖任何文档。）

用户可见症状：界面上出现 `<>call` 一类碎片。

### 为什么值得优先修

1. **用户直接可见**——与 0.14.5 已修的 `</</` 同族，属「协议文本泄漏」这一类。
2. **现有护栏够不着**——`detectProtocolLeak` 与被保护的正则**共享同一个盲区**，
   所以「日志没告警」是假阴性。这是本轮最有价值的发现：**检测器不能只覆盖已知形态**。

### 为什么现在不修

用户明确要求「team 这个最后实现，优先解决前面问题」，而本轮已把优先级放在
①二维码定位 ②参考归档 ③会话归因 ④失败台账。这条已**完整取证并给出修法**，
留给下一轮作为 0.14.6 的第一项——修法很小（一处正则 + 一处检测器 + 一条夹具），
但必须**连带修检测器**，否则下次还是测不出来。

### 若要修，从哪下手

1. `PROTOCOL_ANCHORS[0]` 加 `call_call|call`（放在 `calls` 之后即可）。
2. **只加进边界锚点，不加进 transport 判定**——残片不是待执行调用。
   与 0.14.5 对 `tool_result` 的处理立场一致（见 `lib/agent-preset.js:438-443` 的注释）。
3. `test-mock/parse-session-log.mjs` 的 `detectProtocolLeak` 同步补这两条。
4. 护栏夹具直接用本文件里的**真实残片字符串**（`seq=91/119/179/289/326/569/779`）。
   （原先写「用本文件与 `session-log-review.md` 里的残片」，后者已于 2026-09-16 删除；
   夹具要的是**字符串本身**，不是它曾经出现在哪份报告里。）
5. 安全边界：`\b` 之后 `call` 只在标签形（`<call>`、`</call>`、`<call `）命中；
   `<calling>` 里 `call` 后跟 `i`（都是词字符）→ `\b` 不成立，**不会误伤正文**。

## 16. 同站多账户 + Team 面板（**均已实现**）

> **状态（2026-09-15 补齐标题）**：本条此前只写在开头的引用块里，**正文没有 `## 16`
> 标题**，导致一览表有 15/16/17 而正文只有 `## 15` 与 `## 17`——跳号会让按编号
> 检索的人以为这条被删了。现补上正标题，内容与开头引用块一致。

- **同站多账户**：0.14.7 落地（`lib/accounts.js` 纯函数身份层 + `lib/providers.js`
  展开槽 + 槽级 `profileDir`）。默认槽与 0.14.6 逐字相同（零位移纪律），
  未配置 `accounts` 时行为完全不变。
- **Team 面板**：0.15.0 落地。0.14.9 只做到「子代理与 Team 分两区渲染」，
  数据源却是**写死的空数组**——面板永远显示「当前没有正在运行的子代理或 Team 成员」。
  0.15.0 通过新增 `lib/roster.js` 接上真实数据源：Team 成员走官方 `agentTeams`
  服务的 `listMembers(agent)`，子代理走当前会话的 `subagentCatalog` 持久化投影。
  两个分区独立降级，读不到时给空数组**并带上原因**（`teamError` /
  `subAgentsError`），面板据此把「确实没有」与「读不到」分开说。
  负向断言见 `test/roster.test.mjs`。

## 17. 工具调用参数缺失族：`missing required property "command"`（本轮新发现；0.16.16 **归因落定**）

> **归因补记（2026-09-19，0.16.16）**：真机长跑第 7 轮的同族样本（`session-6541b055` grep ×4、
> `session-489b0093` read ×1）取到了被污染的**参数值全文**——模型把闭/开参数标记熔接成
> `</ parameter name="X" string="Y">`，残片粘进前一参数值、后参数整体丢失（夹具 19/20，
> 0.16.15 代码上逐字复现）。熔接形已修（`normalizeDsml` 改写，护栏 7 条）。
> 下方三可能里实锤的是第三种的近亲——**不是流式截断、不是漏产，是标记畸形吃掉参数**；
> `command` 原始样本 raw 未落盘，不能确证同形，但机制已实锤存在。

### 现状

`session-ec60921d-08c5-4906-9c1c-d5ab670661c1`（0.14.6 重启后、本轮之前的会话）里有一条：

```
✖ [tool/result] turn=1 isError: Error: invalid arguments: missing required property "command"
```

用 `node test-mock/parse-session-log.mjs --recent 3 --errors-only` 复现得到。

### 为什么值得记

1. 它与 composer / 协议残片**都无关**——不是同一族，因此 0.14.5/0.14.6 的修复覆盖不到它。
2. 它是**本轮之前**最后一条未归因的 `tool/result isError`，若不记账，下一轮会话会以为「都修完了」。

### 为什么现在不归因（而不是不修）

单条样本不足以判定根因。至少三种可能，且需要**不同**的修法：

| 可能 | 判据 | 修法方向 |
| --- | --- | --- |
| 网页模型漏产 `command` 参数 | 该 `tool/call` 的 raw JSON 里确实没有该键 | `fillMissingRequired` 已有的补全逻辑是否覆盖这一层？ |
| 补全逻辑存在但未覆盖该工具 | `fillMissingRequired` 的必填表里缺这条 | 补表 + 护栏 |
| 流式分块导致参数被截断 | 该 `tool/call` 的 raw 与非流式权威调用不一致 | 走 `TOOL_PROTOCOL_INVALID` 的既有修复路径 |

### 若要归因，从哪下手

1. 用 `parse-session-log.mjs --json` 取出该 `tool/call` 的**原始 raw 参数**与工具名（本轮只拿到了 `tool/result` 的报错文本）。
2. 对照 `lib/agent-preset.js` 的 `fillMissingRequired` / `coerceArguments`：该工具名是否在必填表里。
3. 若 raw 里确实没有该键 → 属**模型行为**，修法是补全而非报错；若 raw 里有而 result 报缺 → 属**解析链路**缺陷。
4. 无论如何先加一条护栏：构造「必填参数缺失」的 raw，断言系统要么补全、要么给出**带工具名与缺失键**的可诊断错误码（现状是宿主原生报错，桥接层没有自己的错误码）。

### 安全边界

本轮**不新增真机探针**（风控纪律）。这条只能靠离线日志与单测推进。

---

## 19. **0.15.6 的修复不完整**：参数含围栏的调用仍会被「边界探测命中但不可执行」（2026-09-16 **已归因 / 已在 0.15.8 修复**）

> ### 2026-09-16 修复落地（0.15.8）
>
> 真根因见下节。**修法已实现并验证**：
>
> - `lib/agent-preset.js` 新增 `invokeBodyEnd(src, from)`——**配平感知状态机**，
>   只在「参数外」遇到的第一个 `</invoke>` 才算体的终点。
> - `invokeRe` 那条 lazy 正则已删除；改为「先定位开标签 → 用状态机定界体」。
> - **同时重建 `m[0]` 为整段**（开标签+体+闭标签）：换成两次定位后若不重建，
>   下游「畸形标签抢救」分支（扫 `m[0]` 找 `"name"/"arguments"` 片段）会失效。
>   这是修法**自己引入过的真回归**，实测 `regression.test.mjs` 由 53/53 掉到 49/53。
> - **降级兜底**：状态机扫到结尾仍不配平时退回第一个 `</invoke>`（畸形输入取旧行为），
>   而不是返回 -1 把整条调用丢掉。
>
> **验证读数**（真机样本 `REPORT.md`，22,366 字符）：
>
> | | 修复前 | 修复后 |
> | --- | --- | --- |
> | `boundary` | `{index:67, transport:true}` | 同左（探测一直是对的） |
> | `proseSafeEnd` | 67（扣留正确） | 67（保持） |
> | **`calls`** | **0（静默丢调用）** | **1，`name=write`，`content=10,121` 字符** |
>
> **护栏**：`test/fence-nested-call.test.mjs` 新增 ⑬（正向必须救活）、
> ⑬b（已知限制：参数值里**未被转义**的字面 `</parameter>` 仍会截断该值——诚实钉住，
> 不是期望行为）、⑭（两调用不得吞并）、⑮（散文不得误报）、⑯（未配平不得抛异常）。
> ⑬ 在修复前**实测为红**（`pass 17 / fail 1`），修复后该文件 **19/19 全绿**；
> 全量 **39/39 测试文件通过**。

> ### 2026-09-16 真根因已定位（本条从「未归因」改为「已归因，待修」）
>
> **先做排除法**：本条原来猜的形状是「表格？行内代码？嵌套引号？`edit` 双参数？」。
> 用 8 个候选形状直接打纯函数（`.tmp/probe-issue19.mjs`），**8/8 全部健康**：
> 都能解析出 1 个调用、`findProtocolStart` 命中、`proseSafeEnd` 正确扣留。
> → **0.15.6 怀疑的「围栏形状」可以整体排除。**
>
> **再用真机样本质证**。仓库根有一份**活的泄漏现场** `REPORT.md`
> （22,366 字符，2026-09-15 落盘，未入库；见 §4.3/§5 诊断报告）。喂给当前代码：
>
> ```
> 样本长度            : 22366
> findProtocolStart   : {"index":67,"name":"write","transport":true}
> proseSafeEnd        : 67          ← 扣留正确：99.7% 的协议被拦下
> 可执行调用数          : 0           ← 但调用仍不执行
> ```
>
> 两条读数：**0.15.6/0.15.7 的护栏是有效的**（这份样本今天不会再泄漏协议原文，
> 本条当初担心的「整段泄漏」已关闭）；**但该轮 `write` 依然静默不执行**。
>
> **真根因**：`lib/agent-preset.js` 的 `invokeRe` 用 **lazy** 的体捕获：
>
> ```js
> const invokeRe = /<\s*invoke\s+name\s*=\s*"([^"]+)"\s*[^>]*>([\s\S]*?)<\s*\/\s*invoke\s*>/gi;
> ```
>
> 实测（`.tmp/analyze3.mjs`，输入已 `normalizeDsml`）：
>
> ```
> </invoke> 出现位置: [10230, 22268]
> <invoke 起: 76   第一个 </invoke> 止: 10230   => lazy 体长度 10154
> 该体内含 </parameter> 吗: false
> ```
>
> 参数体是一份**审计报告正文**，里面**举例引用了协议自身的闭合标签**
> （`` ``` `` 围栏里写着 `</invoke>`、`</function_calls>`、`</parameter>`）。
> lazy 的 `([\s\S]*?)` 于是在**示例里的第一个 `</invoke>`（偏移 10230）**处截断，
> 截出的体内没有配平的 `</parameter>` → `n===0` → 该调用被跳过。
> 而真调用一直延伸到 **22268** 才闭合——**跨过了那 12,000 字符的示例文本**。
>
> **修法假设已用可falsify实验验证**（`.tmp/verify-fix19.mjs`）：
>
> | 取体方式 | 体长 | 参数 |
> | --- | --- | --- |
> | lazy（现状） | 10133 | **NO** |
> | greedy（取最后 `</invoke>`） | 22171 | **YES**，`name=content`，`valLen=10125` |
>
> ⚠️ **greedy 只是验证假设的手段，不是最终修法**：同一轮有两个 `invoke` 调用时，
> greedy 会把第二个吞进第一个的体里。正确修法应是**按 `<parameter>` 配平来定界**，
> 或 greedy 取体后再按 `</parameter>` 计数做配平校验。
>
> **必须同时补的两条反向用例**（`doc/comment-style.md §9.3`：先红后绿）：
> ① 一轮两个 `invoke` 调用不得互相吞并；② 体里引用闭合标签必须能被还原。
>
> **留痕缺口仍在**（本条自认的第一步，**尚未做**）：`lib/index.js` 的两处
> `withheld` 只报字符数，不带形状指纹。本次之所以能定位，靠的是**运气**——
> 现场恰好被当成 `REPORT.md` 落了盘。若没有那份样本，本条仍然查不动。
> 因此「把 withheld 现场落盘到 `.tmp/` 一份脱敏样本」应当与上面的修法**一起**做。
>
> **已落护栏**：`test/fence-nested-call.test.mjs` 新增 ⓪a/⓪b 两项真机形态用例
> （全角竖线 DSML 的边界/扣留判据 + 「不可执行的真因在体不在标记」的正面能力判据），
> 该文件由 12 项增至 **14 项，14/14 通过**。
>
> 完整推导见 [`diagnosis-2026-09-16.md`](diagnosis-2026-09-16.md) §5。

### 现状（原文，保留以供对照）

0.15.6 针对「参数里含 ``` 的 `write`/`edit` 调用被丢弃并整段泄漏」做了一次修复，
A/B 表（`doc/verify.md` §0.15.6）证明它修好了**被测的那一种形状**：
`boundary` 从 `-1` 回到 `53`、`proseSafeEnd` 从全文回到 `53`、`parsedCalls` 从 `0` 变 `1`。

**但重启到 0.15.6 之后，同一族缺陷又复现了一次，并吃掉了本轮的一次改动：**

```
一次 edit（把 §7.1.1 写进 doc/ci-cd.md，新文本含 markdown 表格与行内代码）
  → [webcode-bridge] withheld 390 chars of protocol text from assistant prose
  →（边界探测已命中但没有可执行的完整调用：本轮按断流处理，未把协议原文外发）
  → 该次 edit **未落盘**
同一编辑改成不含围栏的小文本重试 → 落盘成功
```

用户侧观感是「harness 端一点显示都没有」——**与本条最初那份 bug 报告的原话完全一致**。

### 为什么值得记

这是**第 5 次**同一族问题的记录，而且它是**修复自己**出的一次：
`doc/status-audit-2026-09-16.md` §6（该报告已按用户指示于 2026-09-16 删除）当时已经把
0.15.5→0.15.6 这次回归写成了「修 A 引入 B」，现在证明 0.15.6 只是**收窄**而没有根除。

更要紧的是一条方法论教训：

> **A/B 表与护栏只覆盖了「被测的那一种形状」，而修复的覆盖面被那张表高估了。**
> 12 项护栏全绿、A/B 三行读数全对，仍然存在一个能让主路径（写文档/写代码）静默失效的输入。

这与本条 #17（工具调用参数缺失族）是**同一族**：都是「工具调用在链路中途消失，
而系统既不执行也不给出可诊断的错误」。

### 为什么现在不归因（而不是不修）

复现是**概率性**的（本轮 2 次编辑中 1 次命中），且现场只留下了一条 `withheld` 提示行，
没有留下判成「不可执行」的那段原文——**当前的日志不足以定位是哪种形状**
（表格？行内代码？嵌套引号？还是 `edit` 的 `old_string`/`new_string` 双参数组合）。
在没有拿到那个形状之前改代码，等于把 0.15.5→0.15.6 那次「修 A 引入 B」再赌一次。

### 若要归因，从哪下手

1. **先补留痕**：那条 `withheld` 提示目前只报字符数（`390 chars`），
   不带被扣留原文的形状指纹。第一步应让它**落盘到 `.tmp/` 一份脱敏后的样本**
   （或至少报出「第一个可能围栏的位置 + 前后 40 字符」），否则复现一次也还是查不了。
2. 用 `.tmp/probe-audit-regress.mjs` 的形状逐个试：markdown 表格、行内单反引号、
   行内三反引号、`\`\`\`` 紧邻 `}`、参数值里同时含 `{`/`}` 与围栏。
   目标是找到**判定分叉点**：`readCallAt` 在哪里返回了「无完整调用」。
3. 找到形状后**先写成反向用例**（`test/fence-nested-call.test.mjs` 追加），
   **确认它变红**，再动修复代码——这是 `doc/comment-style.md` §9.3 的要求，
   也是 0.15.5/0.15.6 两次都做过的那一步。
4. 顺带审 `edit` 与 `write` 的差别：`edit` 有两个长参数（`old_string`/`new_string`），
   本轮命中的正是 `edit`，而 0.15.6 的 A/B 用的是 `write`——**这是一个可疑的差异**。

### 安全边界

纯离线可查（会话日志 + 单测），**不需要新增真机探针**。

---

## 20. `doc/security-review.md` 带 BOM（2026-09-16 新发现，低优先）

### 现状

全仓库已跟踪文件里**只剩这一个**带 UTF-8 BOM（实测前 3 字节 `239,187,191`）。
0.15.5 做过「去 BOM」，但当时只去了 `package.json`，**没有做全量核对**——
所以「去 BOM」这件事在台账上是绿的，在磁盘上只做了一半。

同轮还发现 `.github/CODEOWNERS` **在未提交的改动里被加上了 BOM**（HEAD 里没有），
即一边在去 BOM、一边在加 BOM。CODEOWNERS 那处已于 2026-09-16 修掉（并附上 owner 核对）。

### 为什么值得记

它本身无害（BOM 在 UTF-8 里合法），但它是**「修复没有覆盖面」这一族**的最小样本：
一次修复如果不带一个「全量核对」的判据，它的完成度就只能靠人猜。
本条的代价接近零，所以优先级低；记下来是为了给那一族留一个便宜的标本。

### 若要修，从哪下手

去掉那 3 个字节即可（`security-review.md` 本轮未被改动，所以它**不是**本轮的回归）。
若要防复发，判据应加进 `scripts/lint-comments.mjs` 或另立一条：
**扫描范围内任何文件首 3 字节为 `EF BB BF` 即报错**——这比「记得去 BOM」可靠。

---

## 21. **SET 重发吞掉流式增量**：网页有输出、harness 收不到（0.15.7 新发现，**已修**）

### 现象（用户原话）

> **「？怎么回事》明明有输出：`<tool_call>{…}</tool_call>` 却提示
> THINKING_ONLY_NO_ANSWER」**

用户的观感是「网页明明答了、桥却说它没答」。**这个观感是对的**——问题不在收尾
判定，而在**接收层的流式增量**。

### 根因

DeepSeek 会把**整份 response 对象**反复重发，`fragments` 每次都比上一次长。
两种写法在真机都出现过：

- `{o:'SET', p:'',            v:{response:{message_id, role, status, fragments}}}`
- `{o:'SET', p:'response/fragments', v:[…]}`

旧实现在这两个入口都**整份替换** `response.fragments`，且只在
`consumeResponse` 的 `isFirst`（第一次见到该 response）时外发增量。于是：

```
onDelta 累计 acc = 第一帧的内容      ← 界面正文停在半路
finish().text    = 完整正文          ← 权威全文（所以「明明有输出」）
```

后果链条（与用户现象逐条对应）：

1. 界面正文停在半路（只有第一批增量被发出）；
2. `index.js` 的协议边界探测只看 `acc`，后段里的 `<tool_call>` **探不到** →
   一个 tool-call 块都不开、**工具从未执行**；
3. 收尾 `finalText`（来自 `finish()`）与 `textSent` 分叉 → 该轮被判成
   「正文空 + 只有思考」→ 交回 `THINKING_ONLY_NO_ANSWER`，或抛 `STREAM_REWRITE`。

### 离线复现（修前 / 修后）

```js
// 整份 response 连发三次，内容递增
d.push(SET([{type:'RESPONSE',content:'Hello'}]))
d.push(SET([{type:'RESPONSE',content:'Hello world'}]))
d.push(SET([{type:'RESPONSE',content:'Hello world!'}]))
d.finish()
```

| | 流式外发 | `finish().text` | 差值 |
| --- | --- | --- | --- |
| 修前 | `"Hello"` | `"Hello world!"` | **漏发 12 字符** |
| 修后 | `"Hello world!"` | `"Hello world!"` | 一致 |

同理确认的两个附带缺陷：**新增片段**整段漏发（`AAA` vs `AAABBB`）、
**新增图片**在流式期间不触发 `onImage`（轮次进行中界面无图，只能靠
`finish()` 事后捞回）。

### 修法

抽出 `DeepSeekStreamDecoder.emitFragmentDiff(next, prev)`，**两个入口共用**，
按**下标**逐位对比，只发真正新增的部分。三条边界（缺一不可）：

| 情形 | 处置 |
| --- | --- |
| 同下标**变长**且以旧内容为前缀 | 只发增长的后缀 |
| 同下标**被改写**（不以旧内容为前缀） | **不发**，交给收尾的权威比对（补发会变成重复正文） |
| **新增下标** | 整段当增量发 |

### 护栏

`test/decoder-fragment-diff.test.mjs`（9 项 = 5 判据 + 3 反向安全线 + 1 接线）。
**反向验证已做**：把 `consumeResponse` 的 diff 外发改回「只在首次」，
**pass 4 / fail 5**；恢复后 9/9 全绿。

### 为什么值得单独记一条

这是「**修复的覆盖面被高估**」这一族的第 6 个样本（承 #19 的方法论教训）：
`onDelta`/`finish()` 两条通道**同时存在**，测试却历来只 assert `finish()`
（它总是对的）而不 assert「流式外发与权威全文逐字一致」，于是这个洞活到了真机。
**任何「增量通道 + 权威快照」双通道的解码器，都必须有一条把两者钉在一起的断言。**

---

## 22. DeepSeek「只出思考、不出正文」：**未归因**（2026-09-16 新发现）

### 现状

真机会话 `session-fcbb5bf8`（RoboCup / 本地 ssh orangepi-5）step 7：网页**正常
收尾**（`turn/end reason: completed`、驱动侧 `lastEndReason: finished`、
`thinkingOnlyTurns: 0`），但该 step 的 `assistant/message` 的 content 只有
`[reasoning]`（1947 字符，停在 `"Let me test camera over SSH."`），
**没有 text 块、没有 tool-call 块**。桥按设计交回 `THINKING_ONLY_NO_ANSWER`。

**已核验不是接收层丢内容**：同会话 step 3 的 content 是
`[reasoning, text("SSH 已通。先摸清…"), tool-call(pwsh)]`——正文通道工作正常；
且 #21 修复的 SET 增量洞在该轮不适用（该轮零正文增量，非「有增量被吞」）。

### 为什么现在不归因

要区分两种可能，需要拿到**该轮的 SSE 原始帧**：

1. 网页**确实只生成了思考**（模型自身在思考后停止）——则这是模型侧行为；
2. 网页**生成了正文但没有走捕获链**（SSE 未捕获 / 捕获链未建立）——则是桥的洞。

当前证据只能排除 #21（增量被吞），**不能**在 1 与 2 之间判定。

> ### 2026-09-16 复核推翻（本条前提有错，且已可定性）
>
> **上面前提「content 只有 `[reasoning]`、没有 text 块」是错的。**
>
> 独立解码 `session-fcbb5bf8` 的 `session.v3.jsonl.zstd`（52 事件）后实测，
> step 7 的 `assistant/message` 是：
>
> ```
> block types: ["reasoning","text"]
>   - reasoning len=1947  "Now I have a good picture. Let me read the local vision-README.md …"
>   - text      len=357   "THINKING_ONLY_NO_ANSWER: 网页只产出了思考内容、正文一个字符都没有…"
> ```
>
> **那个 357 字符的 text 块就是桥自己写进去的诊断文本**，来源
> `lib/index.js` 的 `thinkingOnlyNotice()`，经 `emitText(notice, turn, nextIndex)` 落库。
>
> 复核命令（可复现）：解压该会话 → 取 `step===7` 的 `assistant/message` →
> 打印 `content[].type`。判据是 `["reasoning","text"]`，不是 `["reasoning"]`。
>
> **两条结论**：
>
> 1. **可能性 2（捕获链丢正文）已被排除**：该轮 chunk 序列是
>    `block-start#0(reasoning) → block-end#0 → block-start#1(text) → block-end#1 → usage → finish{kind:'stop'}`，
>    `finish.reason` 是正常 `stop` 而非 WIP 兜底（`thinkingOnlyTurns` 只在
>    `browser-driver.js` 的 stall 路径自增，故为 0，与提示文本「累计 0 次」自洽）。
>    没有文本通道被吞的证据。→ **只剩可能性 1：模型自身在思考后停止。**
> 2. **升级出本条真正的缺陷（原报告漏掉的那个）**：桥把**自己的诊断文本写进了助手正文并持久化**。
>    这污染会话与后续上下文轮——用户看到的是「模型说了 THINKING_ONLY_NO_ANSWER」，
>    而实际上模型什么都没说。**严重度由「中」上调为「高」。**
>
> 修法方向：`thinkingOnlyNotice` 的文本不应经 `emitText` 进正文通道，
> 而应只进日志 + `/__webcode/status`（与 `TOOL_UNKNOWN` 的处理分离评估；
> `TOOL_UNKNOWN` 需要模型看见，本条不需要）。
> 护栏应断言「该提示不得出现在 `assistant/message` 的 text 块里」。
>
> 完整证据见 [`diagnosis-2026-09-16.md`](diagnosis-2026-09-16.md) §5.5。

### 若要归因，从哪下手

1. **先补留痕**：`WEBCODE_SSE_DEBUG=<dir>` 已能落盘原始 SSE 帧
   （`browser-driver.js` 的 `SSE_DEBUG_DIR` 分支）。复现时开着它，
   拿到该轮真实帧即可一句话定性。
2. 对照驱动侧现场：`/__webcode/status` 的 `lastStalledSettle`
   （`thinkingChars` / `answerChars` / `domTimerOnly`）与
   `lastEndReason`。`domTimerOnly: true` 说明页面只剩计时文案，
   偏支持可能性 1。
3. 若判定为可能性 2，判据应加进 `lib/browser-driver.js` 的捕获链建立处
   （`onPageCapture` 的 `phase==='start'`），而不是收尾分支。

### 安全边界

**不需要新增真机探针**（风控纪律）。`WEBCODE_SSE_DEBUG` 只在复现时临时开启。

---

### 状态（2026-09-26，0.19.26）：**其中一个子形态已拆出、可判定、已修**

上面「可能性 1（模型自身在思考后停止）」其实混着**两种完全不同的形态**，此前没有分开：

- **形态 A — 想完就停**：思考是一段正常的推理，走到尽头后模型没有落笔；
- **形态 B — 原地打转**：思考**卡在一个周期里自我复制**，重复多少遍都不会产生新结论。

**形态 B 已拆成独立条目 #28 并已修**（判据、收窄、读数与漏报面全部记在那里）。

**形态 A 仍未归因**，本条其余部分——含上面那条「桥把自己的诊断文本写进助手正文」的升级缺陷
——**保持原状，未因这次修复被降级**。

---

## 23. **缺 `name` 字段的调用被静默丢弃**：网页有输出、harness 显示不了（0.15.9 新发现，**已修**）

### 现象（用户原话）

> **「现在返回 web 的内容会在 harness 端显示异常/显示不了？有些可以有些不行？」**

「有些可以」= 同一会话里带 `name` 的调用一直正常；「有些不行」= 不带 `name` 的那些
**整条消失**，界面上只剩散文，或干脆一条空消息，任务停在那里不动。
用户在同一现场的另一句原话更直接：**「一道这个就停了？harness 识别不了？」**

### 真机留痕（唯一一次拿到「网页实际发出的字节」）

会话 `session-07907f7c`（DeepSeek 网页模型，2026-09-16 15:33）→ 网页会话
`49ab6330-0fbd-4842-a7b7-e9ce5d57031b`。取证方式（**可复现**）：

```powershell
# 桥的只读控制面：把网页会话历史整段取回来（不改网页状态）
Invoke-WebRequest -Uri 'http://127.0.0.1:8931/__webcode/history' -Method POST `
  -ContentType 'application/json' -Body '{"sessionId":"49ab6330-…"}' | Out-File .tmp/hist.json utf8
# 逐字落成夹具（脚本化，避免手抄把缺字段补齐）
node .tmp/extract-nameless-fixtures.mjs
```

四份夹具（`package/dsh-webcode-bridge/test/fixtures/`，未经手改）：

| 网页消息 | 形状 | 旧行为 |
| --- | --- | --- |
| `id=20` | 两个 `{"mcp_action":"call","purpose":…,"arguments":{pattern,path}/{command,description}}`，**都无 name** | `calls=0`、`diagnostics=[]`、扣留 664/664 字符 |
| `id=24` | 「Let me verify the actual file state…」+ 同上两个无名调用 | `calls=0`、扣留 598 字符，界面上只剩那 59 字符散文 |
| `id=26` | `{"mcp_action":"call","name":"read",…}` | `calls=1`，正常执行（对照组） |
| `id=30` | 无名 `{"file_path","offset","limit"}` | `calls=0`、扣留 226/226 |

harness 侧同一时刻的读数（`node scripts/session-read.mjs 07907f7c`）：
`turn 4 step 1 = reasoning(739) + text(59)`，`turn 4 end reason=completed`；
随后 4 个 turn 模型反复说 **「my tool calls didn't get results」**——它**以为**自己调了。

### 根因

`parseAgentReply` 的 `takeObj` 对围栏调用只认「JSON 能解析 **且** 有 `name`」：

```js
const isCall = fenceCall ? (typeof obj.name === 'string' && obj.name.trim()) : …;
if (!isCall) return;      // ← JSON 合法、只是没写 name ⇒ 静默丢，连 diagnostics 都没有
```

诊断只在 `JSON.parse` 失败时才写（0.15.6 的「丢弃不再静默」漏了这一支）。
丢掉调用之后：`proseSafeEnd` 把协议整段扣住 → 只有散文外发；正文全是协议时
整轮落到 `zeroProgressDecision` 的 `thinking-only` 分支，交回一句
**「网页只产出了思考内容、正文一个字符都没有」——与事实相反**（网页明明发了调用）。

### 修法（三处，缺一不可）

| 处 | 内容 |
| --- | --- |
| `inferToolNameFromArgs(args, tools)` | 按**本会话真实下发的工具表**反推名字。三条判据：提供的每个键都必须由该工具声明；必填必须齐（`description` 按 `FILLABLE_REQUIRED` 白名单可由 `purpose` 代填）；候选必须**唯一**，不唯一返回 `null` |
| `parseAgentReply(text, { tools })` | 缺名/包装名（`tool_call`/`function`/`invoke`/`call`）时用上它；猜不出时**必须**写 diagnostics；还原成功的调用带 `nameInferred: true` 供日志留痕 |
| `lib/index.js` | 两处解析都传 `tools`；流式开块也用同一份判据；新增 `TOOL_CALL_UNPARSED` 提示——「探测到协议但解析不出可执行调用」时如实说明并给出重发格式，**替代**那句与事实相反的 thinking-only 文案与空白消息 |

为什么不做「按第一个键查表」：`{file_path}` 会被读成 `write` 并**覆盖文件**——
那是执行错的事，比丢调用更坏。唯一解要求把这类误判挡在门外（护栏 ⑦）。

### 护栏

`test/nameless-call.test.mjs`（14 项）：①②③⑤⑦⑫⑬⑭ 修复前**实测为红**
（夹具在旧代码上 `calls=0`，红基线存于 `.tmp/red-baseline-nameless.txt`）；
④⑥⑧⑨⑩⑪ 是反向安全线（带名字的调用不得被改写、证据不足不许猜、
散文里的 JSON 示例不得误判、`{file_path}` 不得被认成 `write`）。

### 教训（本族第 7 个样本）

`takeObj` 有**两条**出口会丢调用（JSON 解析失败、结构不合法），0.15.6 只给前者
装了留痕。**「不留痕的早退分支」是静默丢弃的唯一来源**：给一条路加日志时，
必须把同一个函数里所有 `return` 一起数一遍。

---

## 24. **网页侧回复被时间窗判死 / 超长纯文本投递**（0.16.3 新登记，**部分解决**）

### 现象（用户原话）

> 「用 bridegege 怎么总是现在返回真实工具调用说正文没有返回？之前让你看了你说是没有返回，
> 但是我看 web 是真实有的啊！你可以去看网页端真实对话回复」……「然后是发送的纯文本太长了！」

本轮报错（用户逐字贴出）：

```
本轮运行失败 WEB_NO_PROGRESS: 网页侧超过 120s 没有任何新内容（页面在，本轮收束原因 finished） — 本轮已中止，可重试
```

### 真机证据（2026-09-17，全部是读数）

| 读数 | 取法 | 数字 |
| --- | --- | --- |
| 网页原话能不能解出调用 | `POST /__webcode/history {"sessionId":"971db3e8-7ea6-4f63-ad41-c14bb44a6d27"}` 取 assistant 消息 → 逐字落成 `test/fixtures/dsml-real-14-step5-grep-pwsh.txt` → `parseAgentReply(text, {tools})` | **1204 字符 → calls=3（grep / pwsh / pwsh）、diagnostics=[]** |
| 失败那一步等了多久 | 解 `.dsh/sessions/…session-dff3edf7…/session.v3.jsonl.zstd`（29 帧） | turn1 **step5：18:41:59 → 18:43:51，跨度 112s，零事件** |
| 同一轮其它步骤 | 同一份会话 | step1-4 **每一步都有事件**（工具调用 2-4 条）⇒ 捕获链是活的，不是链路坏 |
| 发进网页的纯文本 | `POST /__webcode/history` 的 user 消息 | **127,888 字符**（工具教学 38,279 + 会话 transcript 89,609） |
| 首轮提示词总量 | `GET /__webcode/preset` | **409,555 字符**（其中 transcript 370,985，含 DSH 系统指令 279,223） |

两件事是**同一个根因的两端**：输入端一次贴进 12.8 万字符，网页要 prefill 完整个上下文才吐
第一个 token；而看门狗从「上一次事件」起算 120s，**把「网页还没开口」与「网页不说了」
量成了同一件事**——于是正常的慢启动被当成卡死。

### 当前对策（0.16.3）

| 对策 | 位置 | 护栏 |
| --- | --- | --- |
| 看门狗窗口**按相位**选 | `lib/idle-window.js`（`idleWindowDecision`）；接线 `lib/index.js` 的 `nextWithIdle()` | `test/idle-window.test.mjs`（纯函数 17 项）+ `test/watchdog-first-byte.test.mjs`（接线级 9 项） |
| 相位窗口给**整轮预算**留余量 | `idleWindowDecision({…, totalBudgetMs})`：窗口 ≤ `budget − max(1s, 10%)`，被压过置 `capped:true`（否则宽限后的 240s 与驱动整轮 240s 同值赛跑，报错退化成没有页面现场的 `web turn timed out`） | `test/idle-window.test.mjs` ⑧ 系列 + `test/timeout-order.test.mjs`（三层超时顺序） |
| 首字节相位的倍数可配 | 配置 `idleFirstByteMultiplier`，默认 **2**（120s → 240s）；设 **1** 即逐字恢复旧行为 | 非法值由纯函数回落成 1，不重复 clamp |
| 超时报错带现场 | 驱动 `status()` 的 `lastActivityAt`、`domReplyChars`；报错文本追加「最近驱动活动」「页面已有 N 字回复未回传」 | `test/watchdog-first-byte.test.mjs` ⑤ |
| 超长文本改走附件（**0.16.3 起默认开，阈值 60,000**） | `promptTransportPlan`（`attachInlineLimitChars` 默认 **60,000**，`0` = 关闭）、`uploadTextAttachment`、上限 `attachMaxChars` 默认 **1_500_000** | `test/prompt-transport.test.mjs`、`test/prompt-transport-attach.test.mjs`、`test/upload-attachment-structure.test.mjs`、`test/attach-callsite.test.mjs` |
| 真机回复回归 | 夹具 14（网页原话 1204 字符） | `test/dsml-real-reply-regression.test.mjs`（11 项） |

### 仍未被证实的部分（写清楚，别让下一个人以为已经量过）

1. **「12.8 万字符输入 ⇒ prefill 超过 120s」是推断，不是直接读数。** 直接量到的只有「该步
   112s 零事件 + 页面 `busy` + 同一轮 step1-4 事件正常」。**首字节到底第几秒到达，没有任何
   读数记录过**——报错文本新带的 `最近驱动活动` / `页面已有 N 字回复未回传` 就是为了让
   *下一次*事故能直接量到它。
2. **「网页那侧在 18:43 之后是否真的产出了完整答复」未被证实。** 能证实它的只有那一刻的
   **页面 DOM 读数**（`driver.status().domReplyChars`、页面截图、或网页会话里那条 assistant
   消息），而这次事故没有把这些落盘。桥侧「零事件」只证明**捕获链没收到东西**，不能证明
   网页没生成——这正是用户那句「web 是真实有的」在这条链路上仍然成立的原因。
3. **「走附件会更快/更稳」未被证实。** 0.16.3 起 `attachInlineLimitChars` 默认 **60,000**
   （超阈值即走附件，`0` = 关闭），这是**基于读数做的取舍**，不是已验证的结论：要证明它有效，
   需要同一站点、同一会话、同一 prompt 的 inline / attach 两次配对读数（首字节耗时、
   `attachTransport`、模型是否读到附件）。在这之前，附件投递失败一律**回落 inline**。
4. **附件计划在 inline 分支的读数歧义——0.16.3 已修。** 修前：inline 且 `chars > maxChars` 时
   `promptTransportPlan` 给出 `truncate:true` / `payloadChars=maxChars`，而调用点在 inline
   分支**并不截断**文本（2,000,000 字符原样写进输入框）。现在 inline 一律
   `truncate:false` / `payloadChars = total` / `kept:null`，「若走附件会上传多少」只在
   `mode:'attach'` 时表达；护栏 `test/attach-callsite.test.mjs` ⑦。

### 若要继续，从哪下手

1. **先补读数再改判据**：下一次 `WEB_NO_PROGRESS` 的报错文本应带 `最近驱动活动`（距今秒数）
   与 `页面已有 N 字回复未回传`。若出现 `domReplyChars > 0` 而事件仍为 0，就同时证实了
   「网页在产出、链路没接住」——那才是真的链路缺陷，与相位无关，届时该查解码器/捕获链而
   不是继续放宽窗口。
2. **拿配对数据验证（而不是「决定是否默认开」——0.16.3 已默认开）**：同一站点、同一会话、
   同一 prompt，attach 一次 / inline 一次，比首字节耗时与 `attachTransport` 读数
   （字段在 `/__webcode/status`）。若真机发现附件路径更差，把 `attachInlineLimitChars` 写 0
   即逐字回到旧行为（这条退路必须保留）。
3. **夹具 14 的红色基线是 `normalizeDsml` 的 DSML 标记剥除，不是 `dsml-repair.js`**：
   回滚 `dsml-repair.js` 时 `dsml-real-reply-regression.test.mjs` 仍全绿，
   `dsml-native-close.test.mjs` 才会红（13 份夹具里的无名闭合/缺外壳两族）。
   两条防线各管一族形态，别把它们的红色基线搞混。
4. **别把窗口继续调大当修法**：`idleFirstByteMultiplier` 的作用域只有「首个事件之前 + 驱动
   仍在忙」这一格（`test/idle-window.test.mjs` ②③ 就是为此设的反向安全线：已经开流的静默、
   驱动不忙的静默都必须照旧快报）。

---

## 24-ter. **GLM 第 N 步返回空流（`empty response from web AI`）**（2026-09-28 定性；**未修主体，只修了报错取证**）

用户原话（2026-09-28）：「本轮运行失败 empty response from web AI（收束原因 finished）| 流首段:
data: {"id":"6ab9fff5a0610b1da4035fd6","conversation_id":"6ab9fe16a0610b1da4035b49",…"parts":[],
"created_at":"2026-09-28 13:49:41","status":"init","last_error…」+「你看下：现在是桥的问题吗？
1.正文回复明显不对？2.调用一半我不返回了却提醒这样！」+「请你查看已有会话中 ghatglm 完整跑了
几个小时的，我记得是 40 之前的版本都能够正常使用！glm！」

### 定性：**这一轮不是桥丢了内容**（会话存档逐条解帧）

`session-ee3a8650` 的 `session.v4.jsonl.zstd`（74 行）：turn 1 正常 `completed`；
**turn 2 的前 9 个 assistant 步骤全部正常带 tool-call**（05:44:09 → 05:49:11），
**第 10 步**才返回空流。`/__webcode/status` 的 `relay.lastError` 同时给出
`durationMs: 8620` / `firstTokenMs: 7674` / `responseMs: 946` —— 网页侧开了流
（`status:"init"`）但 `parts:[]`，随后流结束。

⇒ GLM 在失败前**连续正常工作约 6 分钟 / 9 个工具步骤**。

### 0.19.45 已修的是**报错的取证缺陷**（两处，都不是空流本身）

1. **收束原因是假陈述**：`noteEndReason(… || 'finished')` 兜底无条件写 `finished`，
   不看解码器给的是 `complete` 还是 `incomplete`。GLM 解码器只在 `status === 'finish'`
   帧置 done ⇒ 那一轮报「收束原因 finished」而**流根本没 finish**。已改为与
   `result.complete` 同源（`partial:incomplete` 等）。
2. **只截流首段**：`status:"init"` + `parts:[]` 是 GLM **每一轮**的正常开帧，首段按构造
   永远看不出真因；真因（限流原话 / 审核 / `last_error`）在后面的帧里。已新增
   `rawTail`（最后一帧）随首段一起进现场。

### 仍未修 / 未取证（不猜）

1. **空流本身为什么会发生**：未取证。`status:"init"` + `parts:[]` 后流即结束，可能是
   站点限流、内容审核、或该轮请求未被受理。**0.19.45 之后**再遇到这个问题，报错会带上
   **流尾段**（含 `last_error` 真值），届时可直接判定——这是本轮修复的全部目的。
2. **不是风控**：GLM 未声明 `captchaSelector`（该字段只声明在 z.ai，`lib/providers.js`），
   且前 9 步都成功，可排除「消息根本没发出去」这一支。
3. **`last_error` 字段的语义**：全仓库此前**零命中**（`grep last_error` 无任何结果）——
   0.19.45 之后它才会第一次出现在报错里，因此**至今没有它的真值读数**。
   下一次事故的尾段就是它的第一手取证。
4. **「0.19.40 之前 GLM 能跑几小时」**：**未取证，且现有数据不支持**。全部工作区会话存档里
   GLM 驱动步骤共 80 个（占 30,464 步的 0.26%）、47 个会话、**最长连续 0.79 小时 / 8 步**；
   找不到任何「数小时」的 GLM 运行。回复日志的 `site=` 字段是 0.19.30 才加的，更早的
   `webcode-bridge-replies.log.1`（4276 条）**无法归因到 GLM**；0.19.30–0.19.39 十版在 git 里
   是一次性合并提交、版本级不可分辨 ⇒ 现有材料**既不能证实也不能否定**这个记忆。
5. **观察到的相关事实（不是结论）**：桥设置 `"subAgentSite":"glm"` —— GLM 主要承担
   **子代理短调用**，而非主会话长跑；这与「80 步 / 47 会话 / 最长 47 分钟」的读数自洽。

### 若要继续，从哪下手

1. **等下一次复现**：0.19.45 的报错会带流尾段。若尾段里 `last_error` 是限流原话
   （如「当前访问人数过多」），则应把 GLM 也接进 `RATE_HINT_TEXT` 的限流判定，让它走
   `RATE_LIMITED` 退避重试，而不是报一个无从下手的空回复错。
2. **对照 GLM 网页端**：在 chatglm.cn 直接看那条对话（`cid=6ab9fe16a0610b1da4035b49`）
   第 10 步的位置——若网页上显示「当前访问人数过多 / 内容不合规」，则站点侧原因即可证实。
   这是**唯一**能直接回答「空流是什么」的取证路径（本机无法复现：桥持有 GLM 账号锁，
   同一账号不能同时桥接，见 `lib/bridge-lock.js`）。
3. **不要**因为空回复就把 `WEB_NO_PROGRESS` 或空回复判据放宽——本轮已证明前 9 步是好的，
   空流是**真实的空**，放宽只会把故障藏起来。

---

## 24-bis. **GLM「近两分钟才开始思考」+ `WEB_NO_PROGRESS…驱动不在忙`**（2026-09-28 定性；**0.19.44 已修主体**）

用户原话（2026-09-28）：「请你查看下现在的 chatglm 怎么回事：1.超长时间刚开始加载--40 前面版本
我记得都是马上就接着思考而不是现在等近两分钟！才开始有 2. 本轮运行失败 WEB_NO_PROGRESS: 网页侧
超过 120s 没有任何新内容（页面在，上一轮收束原因（120s 前） finished，判定相位=网页还没开口且
驱动不在忙（按常规窗口未宽限）） — 本轮已中止，可重试」+「这个是不是叠加1的问题引起的？」

### 结论（答用户第 2 问）

**是，第 2 条是第 1 条的直接后果**，但其中还夹着一格**独立的判据缺陷**。三条机制各自有据：

1. **`end-to-start` 的发送间隔等待落在看门狗窗口之内（决定性，已实测）。**
   `relay.submit()` 在 `lib/index.js:1192` 调用，`nextWithIdle()` 紧随其后在 `1261` 进入循环，
   看门狗计时器**当场开跑**；而 `computeSendGap` 的 `sleepSignal` 在
   `lib/index.js:3194-3225`——**executor 内部**，即 120s 之内。真机 `webcode-settings.json`
   写着 `sendGapMs: 30000` + `sendGapBasis: "end-to-start"`（旧版本是 `10000` + 默认
   `send-to-send`，见 `webcode-settings.json.bak-0140`）⇒ **每轮开场先白扣 30s**。
   实测（注入式脚本驱动，`idleTimeoutMs=1000`/`mult=2` 压到毫秒尺度，首字节延迟固定 800ms，
   只改 gap）：`gap=0`→OK(992ms)、`gap=1000`→OK(1819ms)、**`gap=2000`→`WEB_NO_PROGRESS`(2607ms)**、
   `gap=3000/5000/8000`→同样约 2609ms 开火且**驱动调用次数只有 1（第二轮根本没送到驱动）**。
   ⇒ 看门狗在**间隔等待期间**就把这一轮判死了。
2. **GLM 长提示词走附件，附件路径另有几十秒。** `SITE_ATTACH_INLINE_LIMIT.glm = 8_000`
   （`lib/browser-driver.js:619`，0.19.41 新增）+ 用户设置 `promptTransportBySite.glm = "attach"`
   ⇒ 任何 >8k 的一轮都走 `uploadTextAttachment`；该函数自己的注释写着真机 **85k 附件实测 53s**
   （`lib/browser-driver.js:2593-2596`）。且附件投递后**正文被换成「请先读取该附件全文」的指针文本**
   （`lib/browser-driver.js:3296-3298`）⇒ 模型先读附件再开始想，首字节必然更晚。
3. **`busy:false` 这一格不给宽限**，而 GLM 驱动是**懒创建**的（`lib/index.js:2606-2652`，
   非 deepseek 默认槽走 `!drivers.has(key)` 分支；创建点在 `attempt()` 内的 `3069`，在 gap 之后）
   ⇒ gap 期间 `driverFor('glm')?.status?.()?.busy` 读到 `false` ⇒
   `lib/idle-window.js:98` 返回 `{windowMs: base, phase:'mid-stream', firstEventSeen:false}`
   ⇒ **宽限（×2）不可达**，窗口停在 120s。报错文本 `lib/index.js:573` 于是印出
   「判定相位=网页还没开口且驱动不在忙（按常规窗口未宽限）」——与用户报错逐字吻合。

### 数值预算（默认值实算）

```
IDLE_TIMEOUT_MS = max(WIP_IDLE_MS+1000, 120000) = max(3500, 120000) = 120000
驱动忙时的倍数窗口 = 120000×2 = 240000，但被整轮预算压到 216000（capped，见 idle-window.js:104-110）
本次实际窗口 = 120000（驱动不忙 ⇒ 未宽限）
真机一轮 = 1790570415877 − 1790570317884 = 97,993ms ≈ 98s
生成前已消耗 ≈ 30s(gap) + 附件上传(几十秒) ⇒ 留给「网页开口」的余量不足 40s
```
即：**用户等的「近两分钟」= 30s 强制间隔 + 附件上传 + 网页 prefill**，而看门狗只给 120s、
且其中约 2/3 被生成前开销吃掉。

### 仍未取证（不猜）

- 那次 GLM 失败**当刻**的 `driverCreated` / 判据时刻的 `busy`：当前代码不落这两个读数，
  `/__webcode/status` 的 `lastError` 已被后续轮次覆盖（读到时为空、`sessionCursorInvalidations:0`）。
- GLM **首字节的直接读数**（第几秒到达）：与 §24 第 1 条同一个空白，至今没有任何记录。
- 当轮是否真的走了附件（无 `attachTransport` 快照可读）。
- GLM 是否命中风控：`captchaSelector` **只声明在 z.ai**（`lib/providers.js:574`），GLM 没有
  ⇒ 这一支可排除。

### 若要继续，从哪下手

0. **0.19.44 已修第 (1)(3) 两条机制**：executor 与适配器共享的 `meta` 上新增
   `delivering`（活标记）与 `preDeliverMs`（累计时长），看门狗的**有效 deadline** 改为
   「真正交给网页之后 windowMs」——间隔等待 / 排队 / 退避被扣出窗口，窗口本身逐字不变。
   护栏 `test/pre-deliver-window.test.mjs` 6 项，已反向变异确认红灯基线。
   **仍未修的是第 (2) 条**（GLM 附件路径本身那几十秒），它需要下面的实测数据才能决定怎么动。
1. **先做零改动的决定性实验**：把 `sendGapMs` 设 **0** 重跑同一 prompt，首字节应前移约 30s。
   `preDeliverMs` 修好之后这一格的意义变小了（等待已不计入窗口），但仍能回答「用户感知的慢
   有多少来自间隔」。
2. **配对实验（§24 第 2 条一直挂着的那条）**：同一 prompt，`promptTransportBySite.glm`
   `attach` / `inline` 各一次，比首字节耗时——这是唯一能证实/推翻「附件路径更慢」的读数，
   也是 0.19.44 之后**唯一还剩的提速方向**。
3. **补读数**：在 `idleScene()` 里加只读字段 `driverCreated`（`drivers.has(key)`）与判据时刻的
   `busy`。0.19.44 已让「投放前」可被扣出，但**报错文本仍无法区分**「驱动还没建」与
   「驱动建了但没在忙」——两者产生逐字相同的文案。
4. **不要**把 `idleFirstByteMultiplier` 调大当修法：它只作用于「首字节之前 + 驱动忙」，
   而本次恰恰是「驱动不忙」那一格，调它对这个 case **完全无效**（`test/idle-window.test.mjs`
   ②③ 是为此设的反向安全线）。

---

本文件是维护台账，不是发布阻塞清单。
## 25. **TOOL_CALL_UNPARSED 两类残根：缺 `name` 的流式块 / 断流截断的参数**（0.16.10 定性；0.16.11–0.16.15 **大幅收口**）

### 现象

用户在多轮里反复收到 `TOOL_CALL_UNPARSED: …（已扣留 N 字符协议原文）`，并直接质疑
「你到底什么问题？还是规则设置错误？？」。0.16.10 节六已收 15 份真夹具
（`test/fixtures/unparsed-notice-*.txt`，逐字摘自会话 `9e00e0b7`/`d795cf0f`/`8e8b7eae`，
扣留量 99–1022 字符）证明提示**不是误报**：网页发了调用、桥没认出。

### 定性（0.16.10 六 + 2026-09-19 会话取证）

两类根因各有独立成因（见 [`diagnosis-2026-09-19.md`](diagnosis-2026-09-19.md) §二问题 1）：

1. **缺 `name` 的流式块**：#23 的 `inferToolNameFromArgs` 已修 parse 层
   （`parseAgentReply`），但流式路径仍有漏网——推断需要参数 JSON 可解析；
   候选不唯一时按设计返回 `null`（不许猜），这类调用落到 UNPARSED。
2. **断流截断的参数**：网页流把调用 JSON 切在半截，收束后全文重parse 也配不平；
   这类调用**不可修复地丢**，只能靠提示让模型重发。

### 2026-09-18 晚新增实测

会话 `d5fd2e11`（0.16.10 运行中）单会话复发 4 次（扣留 868/2193/245/541 字符），
最后一次嵌进最终助手正文，导致「CI 四条腿 + CodeQL」核实步骤被吞。

### 影响

长跑会话的高频阻断项：每次命中都要多花一轮重发，命中在收尾时还可能静默丢步骤。

### 为什么 0.16.10 没修

该轮只修孤立 `<`（同族「字符被静默吃掉」的一条），两类残根各有独立成因，
需要单独的修法与护栏（见 `progress.md` §0.16.10 六的原话）。

### 若要修，从哪下手

1. 流式开块/收口路径复用 #23 的同一份判据：参数可解析且候选唯一时补 `name`
   再派发，推断成功带 `nameInferred: true` 留痕；
2. 断流截断类：收束后用权威 `end.text` 全文重parse 一遍（现有 mismatch 配对只覆盖
   「流式块 ↔ 权威调用」同名配对，不覆盖「流式丢块」）；仍不可救时，UNPARSED 提示
   带上被扣块的**头部片段**（工具名可辨的前 N 字符），让模型精确重发哪一条；
3. 护栏用 15 份真夹具 + `d5fd2e11` 新形状，先红后绿。

### 安全边界

「不许猜名字」的红线**分两层收口**（0.16.14）：严格推断不唯一时，若候选**全部**落在
只读白名单（read/glob/grep）内，允许取第一个可行者并标 `ambiguous`（最坏代价=一次
无害错误读取 + 模型按 RECOVERED_CALL 提示重发）；候选涉及任何写类/副作用工具仍整簇
放弃（`{file_path}` → write 的危险不放宽）。

### 状态（2026-09-19，0.16.16）

- 简写参数漂移（run-2 形态）：`normalizeDsml` 宽容已修（0.16.12，夹具 15）；
- 缺 invoke 开标签 / 闭标记残缺（run-4/6 形态）：恢复派发 + 恢复层预修已修
  （0.16.13–0.16.15，夹具 17/18 全文）；
- 闭/开参数标记**熔接**形（run-7 形态，`</ parameter name="X" string="Y">`）：
  `normalizeDsml` 熔接改写已修（0.16.16，夹具 19/20；红基线污染值与真机 `tool/call`
  存档逐字复现）。本形解析**成功**、参数脏，不走 UNPARSED——后果是
  `missing required property` / `not found` 类 isError 回流（台账同族归因落定）；
- **0.16.18（战略实验，用户拍板）**：教学切**官方 tool-call 训练模板**（HF DeepSeek-V3.1
  chat_template 逐字：`<｜tool▁calls▁begin｜>…<｜tool▁sep｜>{ARGS}…`，模型被训练时见过的
  形状）；DSML 全套解析宽容**保留为备案不删**、只是不再教。同轮修复无参调用整条丢弃
  （run-8 FAIL#3/4/5 根因：cordis_inspect_list 空参数 invoke 被丢）。验收判据：官方模板下
  UNPARSED/isError 显著下降；
- **残余风险**：漂移形状持续翻新（run-8 一轮 4 种：693/1003/1470/1474 字符，
  `session-0fd32761` 2026-09-19 04:24–04:56，含简写+参数名拼错 `olds_string`、
  参数名写成工具名 `parameter name="pwsh"` 等；畸形全部在提示头 200 字符之外，
  全文当时未落盘、形状待取证）；0.16.17 起每轮原始回复全文落
  `~/.dsh/logs/webcode-bridge-replies.log`（`lib/reply-log.js`），复现后即可逐字入夹具；
  `｜｜DSML｜｜` 残片入参数值形未修（保守原则：不剥参数值内部标记）；
  0.16.14 起 long-run 实测 **0 UNPARSED 的窗口已被 run-8 打破**（4 次，全部收束
  原因 finished、循环存活但 edit/pwsh 步骤丢失需重发）；
- 无人值守循环把纯文本提示轮当最终答案的终止问题，靠恢复派发使循环存活，
  DSH 侧循环语义未动（不属于本仓库）。

---

## 26. **`empty response from web AI`：思考-only 流走硬失败**（2026-09-19 新登记，**0.16.11 已修**）

### 现象（取证）

会话 `d5fd2e11` turn 8（22:46:59–22:48:00）整轮失败：

```
turn/end reason = {"kind":"error","error":{"message":"empty response from web AI","code":"UNKNOWN"}}
```

该轮 `assistant/attempt` 的 stream：`block-start (reasoning)` + `reasoning-chunks` +
`finish`——**只有思维链，没有正文块、没有调用块**。取证全文见
[`diagnosis-2026-09-19.md`](diagnosis-2026-09-19.md) §二问题 2。

### 定性

与 #22「只出思考不出正文」同族（网页只产出了思考就收束），但**没走**
`thinkingOnlyNotice` 软提示路径，而是以 UNKNOWN 硬错误终局。两条路径为何分岔
（哪个分支漏接）未归因。

### 影响

硬失败打断长跑（该轮之后用户必须手动补一句才能继续）；
且报错不带任何现场（思考长度、finish 相位），与「报错必须自带取证」的纪律不符。

### 若要修，从哪下手

1. 找到 `empty response from web AI` 的抛出点（先 grep 桥与驱动，
   区分是桥自己抛还是宿主 DSH 报的），确认它为什么绕过了 thinking-only 判定；
2. 思考-only 且 `finished` 收束的轮次应交回 `thinkingOnlyNotice` 同型的
   软提示（把现场与下一步交给模型），不整轮作废；
3. 报错文本带现场：思考字符数、`lastEndReason`、`domReplyChars`；
4. 护栏：构造 reasoning-only 流夹具，断言「不抛 UNKNOWN、交回提示正文」。

### 状态（2026-09-19，0.16.11 已修）

判定抽成纯函数 `emptyWebResponseError`（`lib/zero-progress.js`）：正文/思考/图片全空才
判空，报错带收束原因与流首段；思考-only 轮交回适配器走 `thinkingOnlyNotice`。
护栏 `test/empty-response.test.mjs`（5 条）。**披露**：驱动接线 2 行无自动化红线
（既有测试桩全部绕过真驱动），靠代码评审与真机 run-5/7 连续零 empty-response 佐证。

---

## 27. **站点品牌图标的来源无法在本机复核**（0.16.36 新登记，**0.16.37 已解决**）

### 现象（取证）

`lib/client.cjs` 的 `SITE_ICON_PATHS` 里八条品牌矢量（`openai` / `anthropic` /
`googlegemini` / `x` / `qwen` / `moonshotai` / `bytedance`）声明取自 simple-icons
（CC0-1.0），取件日期 2026-09-20。**当时本机沙箱下 `web_fetch` 对这些 URL 一律返回
`TypeError: fetch failed`**（外网被挡），因此这八条路径**无法在机内与上游文件逐字比对**。

当时做的形状审计（`.tmp/icon-path-audit.mjs`）**已被判定不可采信并作废**：它的数字抽取是
朴素正则，会把 SVG 路径的**标志位**（`a` 命令的 `large-arc-flag` / `sweep-flag`）与
**相对坐标**混进同一串数字里，于是报出的 `min/max` 是解析产物而不是几何事实
（例如 `max=7948` 来自多个 token 首尾相接，不是任何真实坐标）。它**连证伪都做不到**。

### 为什么不能靠「官方也用 simple-icons」绕过

官方 `dsh-client-ui-primitives` 的 `siteGlyph` 确实用同一图集（本机在 `lib/index.js` 实读到
`SITE_HOSTS` 与注释「simple-icons artwork set (CC0-1.0)」）——这解释了**为什么选它**，
但不证明**我们抄的那几条字节**与上游一致。两件事不能混。

### 解决（2026-09-21，0.16.37）

外网恢复后，改用「**取回上游 SVG → 原样贴进复核脚本 → 逐字符比对**」的做法，
脚本 `.tmp/icon-source-verify.mjs` 一次跑通，**九条全部 `IDENTICAL`**：

| 站点 | 上游 | 路径长度 |
| --- | --- | --- |
| chatgpt | `simple-icons@14.5.0/icons/openai.svg` | 1460 |
| claude | `simple-icons@16.32.0/icons/anthropic.svg` | 168 |
| gemini | `simple-icons@16.32.0/icons/googlegemini.svg` | 284 |
| grok | `simple-icons@16.32.0/icons/x.svg` | 194 |
| qwen | `simple-icons@16.32.0/icons/qwen.svg` | 697 |
| kimi | `simple-icons@16.32.0/icons/moonshotai.svg` | 537 |
| doubao | `simple-icons@16.32.0/icons/bytedance.svg` | 218 |
| zai | `@lobehub/icons-static-svg@1.95.0/icons/zai.svg` | 119 |
| glm | `@lobehub/icons-static-svg@1.95.0/icons/chatglm.svg` | 2040 |

**复核过程本身查出一条事实，必须记下来**：`openai` 在 simple-icons **latest 里已经是 404**，
只在 14.5.0 还能取到——即该图标后来被图集移除（simple-icons 的商标移除流程）。因此
「我们的 openai 路径来自哪个版本」必须写在复核脚本里；下一个人若拿 `@latest` 去核，
会得到 404 并误判成「路径是编造的」。

### 仍然要分开的一件事（本条目解除的是「来源」，不是「官方性」）

zai / glm 两条来自 **lobehub 社区图集**，**不是品牌方发布的资产**，与 simple-icons（CC0）
也不同许可。脚本证明的是「字节与上游一致」，**不是「它属于官方发布」**。这一点由
`SITE_ICON_TIER` 的 `vector` 档承载（见 `doc/progress.md` §0.16.37 一），两侧不要互相冒充。

### 若要重跑

```
node .tmp/icon-source-verify.mjs    # 退出码 0 = 九条逐字相同
```

该脚本是**一次性取证留痕**（`.tmp/` 不入库）。若要长期保留，应移进 `scripts/` 并接进 CI——
那样图集升级导致的静默漂移才会变成红灯。当前未做，如实记。

---

## 28. **思维链退化重复：同段内容原地打转**（2026-09-26 新登记，**已修 0.19.26**）

### 现象（用户原话）

> 「出现反复一样字段 20 次以上在思维链时候自动打断重发？然后单纯词语对比度可以做到吗？
> **不是具体词语而是通用适配**」

真机形态：模型在思考里反复催自己（「Let me output. / OK. / Writing. / Go.」循环上百字），
正文一个字符都不落，于是收尾交回一条 `THINKING_ONLY_NO_ANSWER`，下一轮续跑又撞同一个循环。

### 为什么不能写成词表

用户特意排除的那条路（「不是具体词语」）正是本仓库栽过至少三次的坑——真机里模型每次卡住时
唠叨的那句话都**不一样**，写词表就是把「已见过的形态」当成「全部形态」。

### 判据（通用：无词表、无语言假设）

`lib/repeat-detect.js` 的 `findDegenerateRepeat` 做纯统计：把文本切成 token，找**最小周期**，
数它**连续重复了几遍**。默认阈值 20 次（用户指定）、周期上限 40、只看尾部 6000 字符。
「Go. Go. Go.…」与「继续继续继续…」在这个判据下是同一件事。

**一条必要的收窄**：周期内必须含**实词字符**（字母/数字/CJK）。没有它，探针实测出两类
**正常**写法会被误判——尾部长横线 `-`×40（markdown 分隔线）与重复的表格骨架
`| --- | --- |`（模型在思考里画表）。两者都是「装饰在重复」而非「内容在自我复制」。

**代价如实记**：纯符号退化（`[[[[[[…`）不再被本判据抓到。那是有意的取舍——纯符号长串更常见的
成因是协议/JSON 被截断，由协议层与既有整轮续跑兜底；在这里抓它会把「一行长分隔线」一起抓进来，
代价是**打断一个正常回复**。漏报只是回到既有兜底，误报更贵。

### 处置（打断 + 重发，不是仅告警）

命中即 `break` 出流式循环，改走既有 `autoContinueRound` 补发通道把提示送进**同一个网页会话**
（与 thinking-only / UNPARSED 同型），归因换成 `THINKING_REPEAT_DETECTED`，带
`repeats` / `period` / `sample` 读数——只说「检测到循环」而不说循环的是什么，下一个人无法复核。

### 护栏

`test/repeat-detect.test.mjs` **11 项**：9 项判据（**反例多于正例**：正常中英文散文 / markdown 列表 /
代码块 / 两个探针实测误报 / 中间重复但尾部已恢复）+ 2 项**接线断言**（两个流式循环各一处探测、
各一处 `break`、提示函数必须收读数）。接线用例已用**反向变异确认**：删 `break` ⇒ 变红，还原 ⇒ 11/11。

### 两个读数都要看清（不要只挑好听的那个）

- **误报面**：历史回复日志 **4477 段 / 821,766 字符，命中 0（0.00%）** ⇒ 真实语料上没有误报面。
- **漏报面**：同一份日志里也**没有**足够长的退化样本 ⇒ 上面那个 0 **不构成**「判据有效」的证据，
  它只证明「不误伤」。本条目**不声称已量化真阳性率**。

### 本轮自己踩的坑（与判据无关，但它说明了为什么要跑全量）

接线时漏掉纯聊天轮 think 分支的 `continue`，think 事件于是掉到循环末尾的
`end = ev.end; break`（think 事件没有 `ev.end`）⇒ 流被当场截断。它由**与本功能毫无关系**的
`test/watchdog-first-byte.test.mjs` 第 ① 项抓出（期望 `'网页答复'`、实际 `THINKING_ONLY_NO_ANSWER`）；
`git stash` 对照 **HEAD = 9/9 通过**、带本轮改动 = **8/9** ⇒ 确认是本轮引入的回归。修法即补回
`continue`，教训写进代码注释。

---

## 29. **Z.ai 自带风控闸门：验证通过前根本不发请求**（2026-09-27 新登记）

> ### ⚠ 2026-10-14 部分推翻：那一次**没有**滑块，completion 正常发出
>
> 本轮为取 #30 的真机帧，在有头窗口里跑了一次同口径发送（`请只回复三个字：你好呀`），
> 读数与上面 0.09-30 的结论**不一致**：
>
> | 项 | 2026-09-30 读数 | **2026-10-14 读数** |
> | --- | --- | --- |
> | completion 请求 | **零发出** | **发出**：`RES 200 text/event-stream … /api/v2/chat/completions?…` |
> | 页面正文 | 0 字 | **2419 字**（真机渲染出完整回答） |
> | 滑块窗口 | 全窗弹出 | **未弹**（用户原话：「没有任何验证界面」） |
> | captcha 节点 | 可见 | **仍可见**（`#chat-captcha-element` / `-trigger`，`shown:true`） |
>
> **据此能下的结论**：① 「验证通过前根本不发请求」**不是每次都成立**——至少存在
> 「节点在、滑块不弹、请求照发」的形态；② 那两个 captcha 节点**不能单独当「本轮被拦」的
> 判据**（它们显示着，而轮次正常跑完）——这一点**早就写在 `providers.js` 的注释里**
> （「不能只认 `#aliyunCaptcha-window-popup`」「必须带可见性判定」），本轮给了它一条正面读数；
> ③ 用户「人为打开从未见过验证」的报告**在这一次得到支持**。
>
> **据此不能下的结论（不许过度推断）**：本轮只有**一次**观测，**不能**说风控闸已关闭或
> 已失效——无头 vs 有头、UA、频率、账号/IP 打分、时间都可能影响它；0.09-30 那次「无头里
> 拦截」的读数同样是真的（两次的条件不同）。**是否稳定复现，需要多轮读数**，本轮没做。
>
> **对代码的影响：无。** `WEB_CAPTCHA_REQUIRED` 的如实报错**维持不变**——它本来就在
> 「命中可见 captcha」时才抛（宁可早报真因），本轮不构成放宽它的理由。
> **对本条定性的影响**：条目仍开放（仍可能拦），但「**每次**发送都要过闸」这个强表述
> 已被推翻。
>
> ### 2026-09-30 复核：闸门仍在，且拿到一条解释「用户看不见」的新读数
>
> 在**实时浏览器**（桥自己的实例，`DevToolsActivePort` 2070）驱动一次无害发送
>（`请只回复三个字：你好呀`，与既有探针同一口径）：**阿里云滑块全窗弹出、
> completion 请求零发出**（页面内 fetch tee 零命中）；无头副本探针同形（0.19.41
> 以来第四次复现）。同时用户报告「人为打开从未见过验证」——两者同时为真的原因
> 实锤：**弹窗发生在无头浏览器里，用户看不见**；用户手工（有头窗口）发送时
> 风控打分不同（或曾静默通过）。桥按纪律不绕过风控；现场已恢复干净（重载清掉
> 悬置滑块）。`WEB_CAPTCHA_REQUIRED` 的如实报错维持。
>
> **待办（一条）**：z.ai 自动化轮次要可用，需要一次**有人能看到的**滑块配合
>（有头探针 `$env:PROBE_HEADED='1'; node package/dsh-webcode-bridge/test-mock/zai-capture-frames.mjs`，
> 或实时版 `live-zai-send-tee.mjs`）——它同时补 #30 的帧取证。用户本轮选择跳过。

### 现象（用户原话）

> 「然后z.ai:本轮运行失败WEB_NO_PROGRESS: 网页侧超过 120s 没有任何新内容（页面在，判定相位=
> 网页还没开口且驱动不在忙（按常规窗口未宽限），最近驱动活动时间 1s 前，**页面已有 7 字回复未回传**）」

### 两件事，都不是报错里说的那件

**① 那 7 个字不是回复。** 旧 `answerSelector` 是宽特征串
`div.markdown-body, .markdown-body, [class*="prose"], [class*="message"], main`，
而驱动读的是 `[...querySelectorAll(sel)].pop()`（文档序最后一个）。尾部那条
`[class*="message"]` 命中的是**输入框容器** `div.messageInputContainer`，它的 innerText
恰好是「深度思考\n最高」= **7 字**。三处独立读数逐字吻合：293 元素真机夹具复算 / 落地页实测 /
事故现场 `replyChars:7`。（**已修 0.19.41**：`answerSelector` 改为语义特征
`div.chat-assistant, #response-content-container`，护栏 `test/zai-answer-selector.test.mjs`。）

**② 真因不在解码器，也不在超时：请求根本没发出去。** 站点自带前端
（`z-cdn.chatglm.cn/z-ai/frontend/prod-fe-1.1.96/assets/index-p_7VciLU.js`）逐字写着：

```js
if (l()?.features?.enable_captcha) { try { lc = await HN() } catch { …return } }
const bu = await bhe(localStorage.token, {stream, model, messages, params, files, mcp_servers, features}, …, lc)
```

`bhe` 就是 `fetch(`${base}/api/chat/completions?…`)`。`GET /api/config` 的唯一命中读数是
`features.enable_captcha = true`；自动化环境下 `await HN()`（阿里云滑块验证）**不返回**，
于是 `bhe` 永不执行 ⇒ wire 上**零帧**。四轮真机复现（headless×3 含一轮完整 `driver.sendTurn`、
headed×1）**全部 0 帧**；把 UA 从 `HeadlessChrome` 换成正常 Chrome 也**没过闸**。

### 为什么不修它（这是有意的现状）

**绕站点风控属破解行为，本项目不做。** 因此本轮只做两件事：

1. 把真因如实暴露出来：新增站点声明位 `captchaSelector`
   （`#chat-captcha-element, #aliyunCaptcha-window-popup.window-show`），驱动在
   **发送确认之后**做一次采样，命中可见节点即抛 `WEB_CAPTCHA_REQUIRED`，文案说明
   「消息未被网页受理」「wire 上零帧」、要求「在弹出的浏览器窗口里手动完成验证后重试」，
   并**明确否掉**「解码器 / 网页没回传」这两个误导方向；有头时把窗口带到前台。
   护栏 `test/captcha-gate.test.mjs`（5 项，含「必须晚于发送确认与回读校验」
   「不得按站点名硬编码」「必须是一次采样而不是轮询等超时」）。
2. 把「换掉 decoder 就能好」这条错误方向钉死在档案里（见 #30）。

### 未取证（不猜）

人肉过一次验证之后 `enable_captcha` 是否仍每次触发：`lc` 是每次发送的局部变量、
`await HN()` 每次发送重跑，但 `HN()` 内部是阿里云无痕验证语义（分低静默通过、分高弹滑块），
而**我们一次 `HN()` 成功返回都没观测到** ⇒ 答不了。决定性下一步：
`$env:PROBE_HEADED='1'; node package/dsh-webcode-bridge/test-mock/zai-capture-frames.mjs`（有头窗停在页面 150s，
人肉拖过滑块后 fetch tee 自动落盘真机帧）。这条同时能回答 #30。完整步骤见
[`runbooks/zai-capture-frames.md`](runbooks/zai-capture-frames.md)。

---

## 30. ✅ **Z.ai 真实流帧已录制，专属 decoder 已落地**（2026-09-27 登记；**2026-10-14 关闭**；关闭依据=离线真机帧夹具+解码判据——**端到端真机对话未验**，不得写「真机通过」）

> ### 2026-10-14 收口：真机帧取得 ⇒ 本条关闭
>
> **真机帧已取得**（用户人工跑一次，无滑块阻碍）：原始流逐字存为
> [`../package/dsh-webcode-bridge/test/fixtures/zai-real-frames/zai-chat-2026-10-14.txt`](../package/dsh-webcode-bridge/test/fixtures/zai-real-frames/zai-chat-2026-10-14.txt)
> （1496 B / 11 帧）。线上形状**逐字**如下（**不是** OpenAI 的 `choices`）：
>
> ```
> data: {"type":"chat:completion","data":{"delta_content":"…","phase":"thinking"}}
> data: {"type":"chat:completion","data":{"phase":"other","usage":{…}}}
> data: {"type":"chat:completion","data":{"delta_content":"你好呀","phase":"answer"}}
> data: {"type":"chat:completion","data":{"phase":"done","done":true}}
> ```
>
> ⇒ 正文与思考**都在 `delta_content`**、靠 `phase` 分流（`thinking` / `answer`），
> 收尾认 `data.done`（**本流里没有 `[DONE]`**）。2026-09-27 由站点 bundle 推断出的
> 形状**方向正确**，现由 wire 证据确认。
>
> **落地**：`lib/decoder.js` 新增 `ZaiDecoder`（注册名 `zai`），`providers.js` 的
> `decoder` 从 `'openai-sse'` 改为 `'zai'`。护栏
> `test/zai-decoder.test.mjs` **7 项**（解得出 / **不重复播**（含合成累积快照帧）/ phase 不混 /
> 任意切分点 / 认 `data.done` / 注册表接线 / `completionPaths` 覆盖 v2）。
> **变异 M1–M3 全部被抓**，三次逐字节还原后复跑 7/7。
>
> **同时改正两处被真机推翻的声明**：
> ① **`completionPaths` 缺 `/api/v2/…`** —— 真机实际打到 `/api/v2/chat/completions`，
> 旧声明只有 v1 与无版本 ⇒ 捕获层按声明匹配时**一个块都接不到**而页面照常渲染（静默）。
> 本会话第一次抓帧就是被它坑的（tee 命中 0，一度被读成「风控挡在发送前」）。
> ② 「现有 9 个 kind 没有一个能解它」⇒ 现在有。
>
> **仍未做（如实）**：decoder 只经**离线真机帧夹具**验证，**没有**让桥在真站点上跑一轮
> 完整端到端对话。那需要再跑一次真机（可做，本轮未做）——所以本条标「关闭」依据的是
> **帧与解码判据**，不是端到端真机通过。
>
> ### 2026-09-30 进展：取证工具链就绪，缺一次人肉滑块配合
>
> 新增实时版探针（在桥自己的浏览器里装 fetch tee + 无害发送，避开「拷副本丢上下文」的形态）
> 与只读检查（档位控件/验证码/地址的实时读数，2026-09-30 已跑：
> pill「深度思考 最高」、零验证码节点、发送后地址 `/c/<uuid>`）。帧仍为零——
> 闸门（#29）挡在发送之前。**拿帧只差一步**：有头窗里人肉拖一次滑块（两脚本任一），
> 帧会自动落盘；届时按下方字段形状写 decoder 并存逐字夹具。用户本轮选择跳过，维持登记。
>
> ### 2026-10-14 进展：取证入口**入库**（工具搬家，不是策略变化）
>
> 上面那些探针当时只存在于 `.tmp-probe/zai/`，而该目录被 `.gitignore:61` 覆盖 ⇒
> **对克隆仓库的人不存在**；同时 `lib/providers.js`（ZAI 条目）与本条正文都在叫读者去那里取
> **确切步骤**。那是 `wiki/protocol.md` §5 明令禁止的形态（「外面没有它就理解不了」的信息
> 必须入库）。本轮把入口搬进入库处：
>
> | 原位置（gitignore） | 现位置（入库） |
> | --- | --- |
> | `.tmp-probe/zai/probe-zai-chat-frames.mjs` | `test-mock/zai-capture-frames.mjs` |
> | `.tmp-probe/zai/RESULT.md` 的「重新抓帧的确切步骤」 | [`runbooks/zai-capture-frames.md`](runbooks/zai-capture-frames.md) |
>
> 并修掉 `providers.js` 里一处**指错条号**的引用（原文写「第 14 条」，而第 14 条是会话地址
> 形状、0.19.52 已收口；帧格式是本条 §30）。
>
> **如实说明：本轮没有取得真机帧**，工具的搬家不改变「需要人工过一次滑块」这个前提。
> 现状仍是「工具就绪、缺人的一次操作」。

### 结论来自站点 bundle 的逐字片段（**不是**一次真实响应）

站点自带前端里 `"parts"` 出现 **0** 次、`choices` **0** 次、`reasoning_content` **0** 次
⇒ z.ai **既不是** GLM 的 `parts[].content[].type`（`GlmDecoder`），
**也不是** OpenAI 的 `choices[].delta.content`（`OpenAiSseDecoder`）。
真实帧是扁平字段（帧处理器 `di` 的解构，逐字）：

```
{id, done, content, delta_content, edit_content, sources, …, phase="other", …,
 tool_name, delta_arguments, status, metadata, content_blocks}
```

其中 **`delta_content` 是增量、`content` 是全量快照**——混用必须做前缀差分，
否则整段播两遍（与 #21「SET 重发吞掉流式增量」同一族坑）。

### 为什么 `decoder` 字段**刻意没改**

现有 9 个 decoder kind 没有一个读 `delta_content`。把 ZAI 的 `decoder` 换成 `'glm'`
就是「猜着解不出」——比维持现状更糟：现状至少报的是「零帧」，换错会报出一堆错读数。
因此 0.19.41 只改了 `answerSelector`（那是**已被真机证伪的假读数**，不修会继续误导排查）
与本条登记，**decoder 留待有真机帧的那一次**。

### 取帧的方法（已备好，缺一次人肉过验证）

**完整 runbook：[`runbooks/zai-capture-frames.md`](runbooks/zai-capture-frames.md)**
（含副本 profile 的两个硬要求、判读口诀、拿到帧之后的五步）。一句话版本：

```powershell
$env:PROBE_HEADED='1'
node package/dsh-webcode-bridge/test-mock/zai-capture-frames.mjs
```

有头窗停在页面等 **150s**，人肉拖过滑块后，页面侧 fetch tee 自动把真机帧落盘到
`test-mock/out/zai-capture/<时间戳>/raw-stream.log`。拿到帧后按上面字段形状写 decoder，
并把帧样本存成 `test/fixtures/` 的夹具（**逐字**，会话 id 可脱敏）。

> 「帧为零」不等于脚本坏了：探针会在 `summary.json` 的 `verdict` 里写 `NO_FRAMES`，
> 并让 `network` 里**有没有** `/api/chat/completions` 回答「是风控挡在发送前，
> 还是捕获层没绑上」——前者重跑并过闸，后者才值得查 tee。

### 与此条同时被推翻的一条假设

「z.ai 用 GLM 的 `parts` 帧，所以只是 `decoder` 选错了」——**证伪**。
`completionPaths`（`/api/chat/completions`）是**对的**；会话地址形状 `/c/<uuid>`
虽然**观察到**了但 `goto` 被打回根地址、标记 0 次命中 ⇒ 与 kimi 的 `/chat/<uuid>`
（goto 后地址逐字不变、读回上轮标记）形成对照，z.ai **继续维持 `unsupported`**。

## 31. **四站的「思考等级」没有真机读数 ⇒ 刻意不声明**（2026-09-28 新登记）

> ### 2026-09-30 结账（0.19.52）：五站 `defaultEffort` 已声明——「Default」行消失
>
> 用户指令「去除没有的 auto 挡位」推翻了 0.19.48 的「刻意不声明 defaultEffort」
> 决策：不声明时宿主选择器恒显示「Default」行——网页上没有这档，它就是那枚
> 「没有的 auto」。五站现声明默认档（kimi 标准 / glm 极致 / zai 最高 / qwen 自动 /
> doubao 快速，逐条取证写在 `think-effort.js` 条目注释，zai 侧含 2026-09-30
> 实时 CDP 读数）；声明后 Default 行消失、选模型即携带该档。代价如实记：每轮
> 下发并核对档位，站点改版让回读失效时症状从「选档才报错」变成「每轮
> THINK_EFFORT_UI_CHANGED」——用户明确选择的确定性。
> **四站缺口（chatgpt/gemini/grok/claude）维持**：网络不可达，无读数不声明
>（正文表格不变）。

### 现状（这是有意的，不是漏做）

0.19.48 把 DSH 的推理等级通道接上了（`lib/think-effort.js`），但**只对拿得到真机读数的站点声明**：

| 站点 | 状态 | 为什么 |
| --- | --- | --- |
| kimi / glm / zai / qwen / doubao | 已声明 | 逐个在落盘 profile 副本上采到了控件与档位文本（证据 `test-mock/out/think-control-*.json`） |
| chatgpt / gemini / grok / claude | **未声明** | 本机网络 `ERR_CONNECTION_CLOSED`（三站）/ 停在验证页（claude），拿不到任何 composer 读数 |
| deepseek | **未声明** | 用户原话即「除了 deepseek 是只有深度思考开关没有思考等级开关」；它的开/关由既有的 `syncThinkPill` 链承担 |

### 为什么宁可不声明

`applyEffort` 对「用户选了档、而站点没有可点控件」是**抛错**（绝不静默降级）。声明一个没读数的站点
⇒ 该站点**每一轮**都抛 `THINK_EFFORT_UI_CHANGED`，等于把站点弄成不可用；而少一栏的代价只是少一栏。
两种代价不对称，所以缺口只能等读数。

### 补齐需要什么

1. 一条能到达该站点的网络（chatgpt / gemini / grok 本机全被拒；claude 停在人工验证页）；
2. 一次 `node test-mock/probe-think-control.mjs <site> --dump` 采到 composer 附近的控件与档位文本；
3. 把读到的**逐字文本**写进 `lib/think-effort.js`（等级 id 就是菜单文本，不许翻译）；
4. 跑 `node test-mock/probe-think-effort-live.mjs <site>` 确认下发 + 回读成立。

### 另有两条与「档位」相邻、本轮**没有**动的缺口

* **kimi 的 `标准` 档未取证**（**0.19.49 已解决**）：当时本机那份 kimi profile 掉了登录
  （页面明写「登录以同步历史会话」），只验到 `进阶`。0.19.49 改用**只读 CDP** 在线上已登录页面上
  补到了读数：触发文本 `K3 标准`、`span.current-effort` 的文本是 `标准`，
  且用生产判据复算，目标「标准」判 `match`、目标「进阶」判 `mismatch`（脚本 `.tmp-probe/cdp-verify-fix.mjs`）。
  取证方法本身见 #32。
* **z.ai 的总开关与档位是两条链**：菜单里除三档外还有一个 `role="switch"`（要不要思考）。
  本轮只动档位、不动总开关（它属于 `thinkMode` / `model.thinking` 那条既有链）。已知后果：
  网页端把总开关关掉时，选档位不会把它打开——桥不替用户猜「关掉是不是误操作」。

## 32. **kimi 的登录态在 localStorage 而非 cookie ⇒ 「拷 profile 副本」式探针拿到的是游客页**（2026-09-28 新登记）

### 现象（这一条差点让整轮取证得出错误结论）

`test-mock/probe-think-effort-live.mjs` 与 `probe-think-control.mjs` 的取证方式是
「把落盘 profile **拷一份副本**、在副本上开浏览器」（这个设计本身是对的：杀进程不会污染登录态）。
它在 glm / zai / qwen / doubao 上都工作，**唯独 kimi 拿到的是游客页**：

```
test-mock/out/think-effort-live-kimi-2026-09-28T11-19-23.json：
  "title": "Kimi AI 官网 - K3 上线，专为智能体编程与知识工作打造"
  "url":   "https://www.kimi.com/"
  scene.clickables 里有 "登录"、"登录以同步历史会话"
  overlayCount: 0        ← 模型菜单从未打开
  → THINK_EFFORT_UNAVAILABLE: 档位菜单里没有「标准」（当前读数：快速 进阶）
```

### 根因

kimi（Kimi Agent，`www.kimi.com/agent`）的登录凭据**不在 cookie 里** —— 实测 9 枚 cookie
全是统计/偏好类，真正的 `access_token` 在 **localStorage**。而 profile 副本这条路的登录态
承载在 cookie 库（`Network/Cookies`）上，localStorage（`Local Storage/leveldb`）虽然也拷了，
但 kimi 的 `access_token` 是**短时效**的（15 分钟级），副本里那份往往已经过期 ——
于是站点按未登录渲染。

**为什么这条很危险**：游客页上「模型菜单点不开、档位条目找不到」会稳定产生
`THINK_EFFORT_UNAVAILABLE` / `THINK_EFFORT_UI_CHANGED`，与**真缺陷的症状逐字相同**。
拿这份读数去解释线上报错，就是本仓库记过多次的「拿另一种现场的证据下结论」——
差一点就把 kimi 的真实缺陷（模型名当锚点）记成「站点改版」或「本来就是游客页」。

### 替代取证法（本次采用，可复用）

顺 profile 里的 `DevToolsActivePort`（桥用 `--remote-debugging-port=0` 启动，端口号写在这个文件里）
连上**线上那个浏览器**做**只读** `Runtime.evaluate`：不点击、不填框、不发消息、不改状态。
本机实测端口：kimi 1170 / glm 6353 / zai 11632 / qwen 11419 / doubao 7155。

脚本：`.tmp-probe/cdp-effort-inspect.mjs`（读控件现状）、`.tmp-probe/cdp-effort-models.mjs`
（读模型菜单，仅点一次开菜单后立刻 Esc）、`.tmp-probe/cdp-effort-all.mjs`（逐站点）、
`.tmp-probe/cdp-verify-fix.mjs`（把真机读数喂给生产判据复算）。

⚠ 两条使用边界：

1. 端口文件只在该站点浏览器**正在运行时**有效（浏览器关掉后端口连不上）——
   `cdp-effort-all.mjs` 运行时 glm/kimi 可达而 zai/qwen/doubao 报 「CDP 不可达」，就是这个原因；
2. 它读的是**用户正在用的那个浏览器**，因此脚本必须坚持只读。
   唯一一次点击（`cdp-effort-models.mjs` 点开模型菜单读模型名）之后立即按 Esc 关闭并复读原状，
   已核对菜单开启前后触发文本逐字不变。

### 补齐需要什么

若要让「拷 profile 副本」这条路对 kimi 也成立，需要把 localStorage 里的 `access_token`
一并带过去（或改走 CDP）。**未做**：access_token 是 15 分钟级的短时效凭据，
把它复制进另一个 profile 目录会多出一份可用的凭据副本，收益（少一次 CDP 连接）
不抵代价。因此记在这里，等真的需要「不依赖线上浏览器」的 kimi 探针时再决定。

## 34. **zai / doubao 的思考等级回读只有静态复算，没有真机读数**（2026-09-29 新登记）

> ### 2026-09-30 读数补齐（0.19.52 轮）
>
> - **zai**：实时只读 CDP（`.tmp-probe/zai/live-zai-readonly.mjs`，桥自己的无头
>   浏览器）：pill 文本「深度思考 最高」可见、当前档 = **最高**——档位控件在、
>   形态与声明一致（triggerText「深度思考」+ 后缀档位）。回读判据的**下发-回读
>   循环**仍未跑（受 #29 闸门挡住真实轮次），但「控件在、形态对」已从静态复算
>   升级为实时读数。
> - **doubao**：fresh 页 think-control dump ×4（2026-09-28）：模型下拉
>   「豆包 快速 / 豆包 2.1 Turbo专家」——徽章即档位，fresh 状态 = **快速**，
>   与 `defaultEffort: '快速'` 的声明互证。
>
> 「每轮 THINK_EFFORT_UI_CHANGED」的风险因此收窄为「站点改版」一档
>（0.19.48 起的既有边界），「控件根本不在」一档已被读数排除。

### 现象

0.19.49 修完 kimi / glm / qwen 三处回读缺陷后，收口记录写的是「zai / doubao 复算后未发现缺陷」。
**「复算」不是真机**：那是把**已知的**真机形状喂给生产判据（`.tmp-probe/zai-sim.mjs`），
验的是「判据在这些输入上算得对」，不是「这两个站点的回读今天真的读得到档位」。

### 为什么不能就此算过

本仓库对「没真机读数就声明」有成文纪律（`think-effort.js` 的文件头：#31 四站不声明档位，
理由正是「没有真机读数」）。同一条纪律在这里被放松了一次——不是有意，是**取证条件不允许**：
2026-09-29 复跑时五个站点的 `DevToolsActivePort` 端口文件都在，但 `127.0.0.1:<port>`
**全部积极拒绝**，`Get-Process msedge,chrome` 无输出，即浏览器根本没在跑。

### 影响

`applyEffort` 对「用户选了档、而回读不到」是**抛错**（绝不静默降级）。因此若 zai / doubao
的回读**实际**已坏，症状不是「档位不准」，而是该站点**每一轮**抛 `THINK_EFFORT_UI_CHANGED`
（与用户 2026-09-28 报的那条逐字相同）。这一条正是「其余都是类似原因」在 zai / doubao 上
**尚未排除**的那一半。

### 若要补，从哪下手

1. 先把浏览器跑起来（桥里打开该站点、保持登录），确认 `DevToolsActivePort` 可连；
2. 只读 CDP：`.tmp-probe/cdp-effort-inspect.mjs`（读控件现状，不点击不填框）；
3. 真机下发 + 回读：`node test-mock/probe-think-effort-live.mjs <site>`；
4. 把读数喂给生产判据复算：`.tmp-probe/cdp-verify-fix.mjs`；
5. 读数与结论按 #32 的纪律落进 `doc/research/`（附日期与原始片段）。

**不要**因为「复算过了」就把 #31 里 zai / doubao 的行改成已取证——那正是本条要防的事。

---

## 35. **并列三列的「列级沙箱」是约定而非拦截**（2026-09-29 新登记）

> **2026-10-21 状态更新（0.22.0）**：本条描述的两个模块 `lib/column-context.js` 与
> `lib/column-fs.js` 已随「并发会话」界面一并删除（用户明令「左侧面板自己设计的并发会话去除」）。
> **本条的结论不因此失效，反而被它印证**：当时论证的就是「本插件结构上不拥有权限层，
> 所以按列拦截做不到」——既然做不到，那么承载这套约定的界面与模块就没有存在理由。
> 下面正文保留原样，作为那次论证的存档；其中的路径与行号已不再可解析。
> **若将来重启并列多列，先重读本条**：先答「并列列是否应该有能力改工作区」，
> 再决定要不要重建这两块——**不要先造机器再想问题**。

### 现象（这是一个**被有意保留**的现状，不是漏做）

`lib/column-context.js` 与 `lib/column-fs.js` 一起构成「并列多会话的列身份 + 产物围栏」。
但实测（`doc/research/2026-09-26-column-sandbox-round1-thinking.md`）指出同一件事：
**同一个模型有两条路径**——

| 路径 | 入口 | 能否真改文件 |
| --- | --- | --- |
| provider 通路 | `lib/index.js` 注册的 adapter | **能**（工具由 DSH 执行器落地） |
| 控制面通路 | `web-control.js` 的 `POST chat` | **不能**，只回文本 |

结论：**并列三列今天对工作区没有任何文件效果**，因此「按列改写 workdir」是为一个
**不存在的问题**造机器（第一轮思考的原话）。

### 为什么结构上做不到（这是产品边界，不是能力缺口）

本插件**只增加**一条 `llm` 路由与一个本地服务，**从不替换** DSH 的 `fs` / `shell` / `skills` /
`MCP` 注册表（`wiki/architecture.md` §7）。推论：工具调用的权限、沙箱、审批**全在 DSH 侧**。
因此「按列拦截文件写入」这件事**在本插件里没有落点**——模型发起的 `edit` / `pwsh`
由 DSH 工具执行器执行，那条链路上没有本插件的插槽。

### 现有的诚实做法（保留，不要美化）

- `columnGuidance` 只做**约定**：告诉列它「应该」把产物写进哪；
- `column-fs.js` 做**自持写入围栏**（照抄官方 `dsh-fs-sandbox` 的 canonicalize-then-contain，
  Windows 8.3 短名与大小写别名必须被认成同一路径），口径是「本插件自己落盘时不许越界」；
- 第二轮思考的结论 B/C（桥侧产物围栏 + 让产出目录真的存在）**已采用**，D（每列独立 DSH 会话）
  **明确不做**——那要改产品且跨层改造。

### 若要继续，从哪下手

**先回答一个问题**：并列三列是否**应该**有能力改工作区？若答案是「应该」，那要动的是
**DSH 侧的会话/沙箱模型**（每列一个真会话），不是本插件再套一层拦截；若答案是「不该」，
那本条应当从「未修」改成「边界声明」，并在 `doc/permissions-and-boundaries.md` 里显式写清。
**当前不做**：这是一个产品决定，不是一个缺陷。

---

## 36. **`ref-index` 既有红**（2026-09-29 复核：**已解决**）

> 本条登记的是**一次更正**：它曾被当成欠账，实测已经不在。

### 曾经的读数（2026-09-23，`compliance-audit-0.19.1.md` §4.1）

`node scripts/gen-reference-index.mjs --check` **退 1**，`ci-local --fast` 因此只有 6/7 步通过。
差异两项：① `deepseek-harness` HEAD 表里写 `ddefc45…`、磁盘是 `00102833…`；
② 表里**没有** `dsh-official-plugins` 这一行，但目录在磁盘上。
根因是**生成物漂移**：表由脚本生成，磁盘变了而没人重跑生成器。

### 本轮实测（2026-09-29）

```
node scripts/gen-reference-index.mjs --check   →  exit 0（PASS）
node scripts/ci-local.mjs --fast               →  10/10 步通过
```

即那张来源表**已经与磁盘一致**（`reference/deepseek-harness` HEAD 现为
`00102833dfaee1da9f48a3a8eae9d34005a75218`，tag `dsh-v0.1.7-alpha.2`）。

### 为什么仍要留一条正文（而不是删掉）

因为**「曾被记为未修复」这件事本身**是本仓库的一手教训：
`compliance-audit-0.19.1.md` §0 与 `diagnosis-2026-09-23-dsh-0.1.7-alpha.2.md` §0
都记过同一族错误——**把当时的读数当成长期事实**。本条的更正与它们是同一族，
所以保留正文、把结论改成「已解决」，而不是让它悄悄消失。

**护栏**：`check-plugin-contract.mjs` 之外的 `ci-local` 第 8 步 `ref-index` 就是这条的
常驻守卫；它自带 `--check` 形状，生成物一漂就会红。

---

## 33. **需要人才能过的验收环节没有「提醒人手动过」的回路**（2026-09-29 新登记）

### 现象（用户 2026-09-29 的原话就是这一条）

> 顺带解决 z.ai 验证问题——如果需要验证能够提醒人手动过吗？

起因是 0.19.49 收口时的实况：z.ai **本轮未发现缺陷**，但取证停在
「真机形状 + 当前代码」的复算（`.tmp-probe/zai-sim.mjs`），因为 2026-09-28 那次
z.ai 浏览器「端口文件在、连不上」；2026-09-29 复跑时**五个站点全部连不上**
（`DevToolsActivePort` 端口文件都在，`127.0.0.1:<port>` 全部 `积极拒绝`，
`Get-Process msedge,chrome` 无输出）。

也就是说：**有些验收环节必须有人**（登录态、风控验证页、真实轮次），
而当前工具链对这条的处置是**静默**的——探针会在「CDP 不可达」处停下，
但**没有任何一处提示「这一步需要你去点一下」**。人不主动找，就只会看到缺口一直挂着。

### 这不是「没做」，是「做成了另一副样子」

本仓库对「取不到读数」的既有姿态是**正确的**：不假装验过，把缺口如实记进 `doc/`（#31 / #32 即此）。
缺的是**最后一段**：缺口记下来了，却**没有转成一条给人看的、可执行的提醒**——
它躺在 2000 行的台账里，而不是出现在「这一轮该你了」的位置上。

### 补齐需要什么（未做，列在此处备查）

1. **探针侧的显式人因出口**：`probe-think-effort-live.mjs` / `probe-think-control.mjs`
   在 CDP 不可达时，不只打印技术错误，而是给出一句**面向人的动作**
   （「请先在桥里打开 <站点> 并保持登录，然后重跑本命令」），并**退出码可区分**
   （「取不到读数」≠ 「跑出来是坏的」——现在这两种在某些路径上不易分辨）；
2. **`doc/verify.md` 的待人工项**：把「需要人过」的条目单列一节，而不是散在长期问题里；
3. **可选的自动化**（本轮**明确不做**）：桥自己起浏览器 + 检测到需人工时提示。
   它要动驱动生命周期（`launchPersistentContext` / 锁 / 孤儿回收），
   代价明显大于收益——**先做前两条**。

---

## 37. **两条既有常红是同一条行为：网页会话丢失 → 整段重放**（2026-09-30 登记当晚**已修**）

### 二次复核（2026-09-30 晚，**推翻本条最初的归因**）

> **原归因「60s 超时说明用例在等一个永不到来的事件」是错的。** 用例在等一个**真实存在的**
> 事件——用户的真实限流窗口。

**真因：测试隔离缺陷，不是重放分支。** 完整根因链（每步实测）：

1. 裸测试 `apply(ctx, {port:0, driver})` **不传 `profileDir`** ⇒ `cfg.profileDir` 回落
   DEFAULTS 的**真实** `~/.dsh/webcode-edge-profile`（`lib/index.js` DEFAULTS）。
2. settings / send-state / wait-stats 三个落盘路径**没有任何测试守卫**（同文件里
   reply-log / prompt-store / continue-budget 都有 `NODE_TEST_CONTEXT` 守卫，
   唯独这三处漏了）⇒ 测试读到真实 `webcode-settings.json` 的 `sendGapMs: 30000`
   与真实 `webcode-send-state.json` 里 24h 内的发送基准。
3. 重放用例 = 同一账号 3 次发送 ⇒ 2 段 30s 真实等待 = **60.02s**，压线撞 node:test
   默认 60s 用例超时 ⇒ **红**。基准只在 24h 内有效 ⇒ **红绿随本机状态漂移**：
   「干净树同样红」为真，「过一天自己变绿」也为真——两条都是同一个缺陷的表现。
4. `regression` 那条 90s（54 用例中最慢）与 `aux-delta-compact` 那条 60s 同源。
5. **反向污染（比假红更糟的一半）**：`rememberSend` 把测试的假发送时间戳写回真实
   send-state（实测：跑一遍 regression 后 deepseek 条目 `send=1790715108997` =
   2026-09-30 04:51:49，正是测试运行时刻）——用户的下一轮真实请求被测试凭空压上
   30s 发送间隔。

### 修法（一处判据，六个落盘点）

`lib/index.js` 新增统一判据（与 reply-log / prompt-store / continue-budget 守卫同族）：

```js
const profilePersistenceUsable = () => Boolean(config && config.profileDir) || !process.env.NODE_TEST_CONTEXT;
```

- 裸测试形态：settings 读/写、send-state 读/写、wait-stats 读/写全部跳过真实 profile。
- **对称修复（顺带解决的生产死链）**：cursor-state 的旧判据 `Boolean(config.profileDir)`
  前提「生产必传 profileDir」是错的——**DSH bundle 形态（cordis.patch.yml）不传它** ⇒
  0.21.1 的游标持久化在生产从未生效（真实 profile 里没有 `webcode-cursor-state.json`，
  修前实测）。新判据的「非测试进程」分支放行生产；standalone（显式传）不变。

### 护栏与读数

- `test/profile-isolation.test.mjs` **4 项**（判据形状 + 裸 apply 零污染 + 零等待 +
  显式形态不回归）；反向验证：判据改坏 ⇒ 红、删 send-state 读守卫 ⇒ 红。
- 修后同机同命令：`aux-delta-compact` 重放用例 **60.02s → 1.02s**（5/5）；
  `regression` **571.4s → 9.9s**（54/54）；`cursor-persistence` 5/5、
  `session-anchor` 7/7、`settings-transport` 8/8 均不回归。
- 完整根因链与闸门读数见 `doc/progress.md` 的「profile 落盘测试隔离」段（2026-09-30）。

### 原始登记（2026-09-30 早，保留供对照）

### 现象（本轮全量实测）

2026-09-30 跑全量单测（118 文件逐文件跑），**115 通过 / 3 失败**。逐条归因后：

| 测试文件 | 读数 | 归因 |
| --- | --- | --- |
| `prompt-store.test.mjs` | 11/11 **通过**（设 `NODE_TEST_CONTEXT`） | **调用方式产物**，不是缺陷：该用例显式要求 `node --test` 环境（断言原文「node --test 进程不许写真实 `~/.dsh/webcode/`」）。逐文件跑时该变量不存在 ⇒ 假红 |
| `regression.test.mjs` | **53 / 1** | **既有常红**，见上 |
| `aux-delta-compact.test.mjs` | **4 / 1** | **既有常红**，见上 |

### 关键读数：两条红都与本轮改动无关（干净树复跑取证）

```
git stash push -u            # 撤掉本轮全部改动
node test/aux-delta-compact.test.mjs   →  4 pass / 1 fail（同一条、同样 60s 超时）
node test/regression.test.mjs          → 53 pass / 1 fail（同一条、同样 60s 超时）
git stash pop                # 恢复
```

**逐字同样的红**。因此这两条**不是本轮引入的回归**。（复核注：这个取证本身是对的，
但「干净树同样红」恰恰说明红与代码无关——真正该测的是**为什么**会等 60s，见上。）

### 为什么仍要单列成一条长期问题（而不是继续当脚注）

三条理由：

1. **它们是同一条行为**。两条失败都在**「网页会话丢失（`WEB_SESSION_LOST`）→ 整段重放」**
   这条路径上，且都卡在 **60s 超时**——不是两个独立缺陷，是一个。
   `regression` 那条断言「应该整段重放而不是把增量丢进空会话」；
   `aux-delta-compact` 那条断言「重放必须含本轮压缩指令（不能用落盘的真实首轮正本代替）」。
   两者问的是同一件事的**两个面**。
2. **它落在本仓库的红线区**。`doc/review-guide.md` 的第二条不可越界约束正是
   **「绝不静默丢上下文」**——网页会话丢了只能重放整段或抛错。**这条路径的护栏是红的**，
   意味着红线上那道防线**当前没有在保护任何东西**：它可以被改坏而无人察觉，
   与「空转的闸门比没有闸门更坏」是同一个形状。
3. **记录位置不对**。此前它只作为**脚注**存在于 `doc/progress.md` 的「单测基线」格子里
   （「regression 53/1 的那 1 条红…与本轮改动无关」）。**一份 5000 行的台账里的脚注，
   不是一条欠账**——下一个人看到的只会是「全量测试是绿的」这个汇总印象。

### 修后补记

「重放必须含本轮压缩指令」这条断言本身仍然有效（5/5 绿）；护栏现在**真的在保护**那条路径，
而不是靠 60s 超时偶发地通过。红线（绝不静默丢上下文）上的这道防线恢复常绿。



---

## 38. **`NODE_TEST_CONTEXT` 守卫在裸跑形态的残余洞：prompt store 读写通道**（2026-10-02 登记；测试隔离已补；**生产缺陷候选（重放源不含增量）·未修**）

### 现象（0.19.53 提交前抽查实测）

- `node test/regression.test.mjs`（**裸跑**——本机 spawnSync EPERM，逐文件裸跑是唯一可行形态）
  稳定红一条：「网页会话丢失时用整段首轮提示词重放」60.03s 失败于 `重放带完整上下文`。
- 断言序列里 `turns.length==3` 与两条 `fresh` 标志**全过**——重放**发生了**，但重放文本
  **缺「第二句」**。这是内容错，不是超时错（60s 是两次 30s 发送间隔的累计，与内容无关）。
- 根因链（实读）：
  1. `readSessionPrompt`（`lib/index.js:72`）的隔离判据是「无 `WEBCODE_PROMPT_STORE_DIR`
     **且**有 `NODE_TEST_CONTEXT` 时返回 null」。`node --test` 会设 `NODE_TEST_CONTEXT`，
     **裸跑不设** ⇒ 守卫失效 ⇒ 重放优先读回真实目录的落盘正本。
  2. 落盘正本 `~/.dsh/webcode/sessions/lost__deepseek.md` 由**测试自己首轮写入**
     （写入端守卫同样只认 `NODE_TEST_CONTEXT`），内容只有首轮文本——
     **增量轮刻意不落盘**（`prompt-store.js` 的 `writePromptFiles` 注释明言）。
  3. 重放读回「只有第一句」的正本 ⇒ 断言缺「第二句」。测试用固定 sessionKey `lost`，
     所以从第二次裸跑起**必红**。
- 同族：#37（2026-09-30）修的是 cursor/profile 通道的同一类缺口；本条是**漏掉的
  第二条通道**（prompt store 写 + 读回）。

### 本轮处置（已做，随 0.19.53 入库）

- `test/regression.test.mjs` 顶部显式 `WEBCODE_PROMPT_STORE_DIR='off'`：该文件的重放
  断言目标就是**内存 rebuild 路径**，落盘读回是另一条（生产）行为，本文件不需要它。
- 删除真实目录里的测试残留 `lost__deepseek.md`。

### ⚠ 生产缺陷候选（更重要，本轮**不修**）

`lib/index.js:3457`：

```js
const rebuildText = (m?.purpose ? null : readSessionPrompt(m.sessionKey)) ?? m.rebuild();
```

- 落盘正本 = 最近一次首轮/整段重建全文，**增量不落盘** ⇒ 真实会话在第 2 轮以后
  丢会话（`WEB_SESSION_LOST`）时，重放读回的是**不含后续增量**的首轮文本；
  而 `commit()` 把游标推到全部消息 ⇒ **增量在网页侧永久缺失**——
  这正是红线二（绝不静默丢上下文）要防的形状。
- 0.19.14 的注释**自己写明了这个失败形态**（对 purpose 轮）：「读回来重放会丢掉
  指令本身（摘要对着错误上文产出），必须走本轮自己的 rebuild()」。purpose 轮已
  绕开读回，**真实轮的同一形状没有绕**。
- 测试为何没抓住：`NODE_TEST_CONTEXT` 守卫让测试环境里 `readSessionPrompt` 恒 null
  ⇒ 护栏永远只测 fallback 分支，**生产首选分支零覆盖**。裸跑撞红反而是它第一次
  被真实执行。
- 修法方向（需要设计轮，未做）：重放源必须含增量——要么恒走 `m.rebuild()`，
  要么读回后拼接 `serializeDelta` 增量段，要么增量轮也落盘。三个候选都要与
  0.16.29「文件投递字节保真」的初衷对表（读回存在的理由就是「发出去什么与重建
  用什么恒为同一份字节」），并配真机验证。同型断言参考
  `test/aux-delta-compact.test.mjs`（purpose 轮不许用落盘正本代替）。

## 39. **错误码在 harness 边界全部退化成 `UNKNOWN`**（2026-10-02 登记，**同轮已修 0.19.54**）

**完整机制、官方对位与证据见**
[`research/2026-10-02-dsh-official-error-and-repair.md`](research/2026-10-02-dsh-official-error-and-repair.md)。
本节记「缺陷是什么 / 怎么修的 / 为什么这么修」。

### 修复（0.19.54，同轮实施）

新增 [`lib/error-codes.js`](../package/dsh-webcode-bridge/lib/error-codes.js) 作为**错误码真源**：

- `webcodeError(message, code, extra)` / `withWebcodeCode(err, code)` —— **不可分割地**
  同时写 `code` 与一个**自洽的** `failure` 快照（`Object.freeze({message, code})`）。
  官方 `ownFailureSnapshot` 的采信条件正是 `failure.code === error.code`，
  两者不一致仍会退化成 `UNKNOWN`（已实测），故把它做成一步、调用方没有机会只改一半。
- **为什么不用 `new LlmError(...)`**（官方推荐路径）：`@deepseek-ai/dsh-llm`
  **不在本仓库工作区**（实测 `ERR_MODULE_NOT_FOUND`），静态 import 会让全部测试文件
  加载失败；且桌面版把宿主打进 `app.asar`，插件解析到的 `dsh-llm` 与宿主内部那份
  **可能不是同一模块实例** ⇒ `instanceof` 跨副本不成立。官方实现自己就为这件事
  留了口子（`adapter-failure.js:17-21` 逐字注释 *Cross-package copies preserve own
  data but not class identity*），自洽快照走的就是这条路，**零新依赖、同步可用**。
- **24 处抛点全部改走真源**（`browser-driver.js` 22 / `index.js` 2 / `think-effort.js` 1 /
  `upstream.js` 3），另把两处「空回复」的**无码**错误对齐成官方的 `EMPTY_RESPONSE`
  （`lib/index.js` 的 `assertNonEmpty`、`lib/zero-progress.js` 的 `emptyWebResponseError`）
  ——该码在官方默认可重试集里，其文档逐字写着「没有产出任何耐久内容，重试安全」。

**`providerRetryPolicy` 从 `undefined` 改为显式策略**（`WEBCODE_RETRY_POLICY`）：
`maxRetries: 1`、`initialDelayMs: 2000`。理由：返回 `undefined` 会用官方 **HTTP** 默认
（5 次 / 500ms 起），而本插件**重试一次 = 再驱动一次浏览器**，代价完全不同。

⚠ **`CONTEXT_WINDOW_EXCEEDED` 刻意不进 `retryableCodes`**（`test/error-codes.test.mjs` ④ 钉死）：
`dsh-base/cordis.patch.yml` 里 `llm-retry`（:91）注册在 `compaction-basic`（:341）**之前**，
waterfall 按注册顺序调用 ⇒ `llm-retry` 一旦命中就**不再 `next()`**
（`dsh-llm-retry/lib/index.js:160`）。把它放进可重试集，超限请求会被**原样重发** N 次，
而**官方的压缩修复永远不会跑**——静默毁掉它。

### 验证（反向变异 + 端到端）

- **端到端**：走**真实** `adapter.stream()` 抛错 → 交给**真实**官方
  `normalizeLlmFailure`，读数 `{"message":"webcode relay: empty response from web AI",
  "code":"EMPTY_RESPONSE"}`（修复前是 `"code":"UNKNOWN"`）。
- **反向变异**（改坏了必须变红）：删掉 `failure` 快照 ⇒ 护栏 **3 条红**；
  把 `CONTEXT_WINDOW_EXCEEDED` 混进 `retryableCodes` ⇒ **1 条红**。逐字还原后 10/10 绿。
- **全量**：121 个测试文件逐文件 exit 0（含新增 `test/error-codes.test.mjs` 10/10）。
- **三个既有护栏初版变红**（`captcha-gate` / `context-budget` / `glm-conversation`）：
  它们是**结构断言停在旧形态**（钉 `err.code = 'X'`）。已改为「断言
  `withWebcodeCode(err, 'X')` **且否定**裸赋值」——判据**收紧**而非放宽。
- **基线可复现**：`node scripts/scan-error-codes.mjs` 输出「本插件错误码存活率」。
  ⚠ **该读数要等新会话产生后才变**（历史会话的 `UNKNOWN` 是既成事实，不会被追溯修复），
  故本次**未**声称基线数字已改善——**只声称机制已接通**（端到端 + 变异验证）。

### 刻意没做（下一轮的候选）

- **码名未对齐官方**：`RATE_LIMITED` 仍是自定名（官方是 `RATE_LIMIT`）。理由写在
  `error-codes.js`：官方退避 500ms 起，而本站限流滑窗以**十秒**计，改过去会让每次重试
  都变成一次真实浏览器投递。`NEED_LOGIN` 同理不映射到 `AUTH`（会让 UI 显示
  「API 密钥无效」，把人引向错误的排查方向）。
- **自建重试未删**：`RATE_LIMITED` 的 10s 下限退避与 `PROMPT_TRUNCATED` 的一次性压缩
  重试都保留。契约要求「不要自己写退避循环」，但**在观察官方 `llm-retry` 真接住之前
  不能删**——那会变成「两条都没有」。
- **未把 `WEB_SESSION_LOST` 的整段重建搬到 `agent/request-error` 扩展点**（结构性改动，
  需单独设计轮）。

### 原始缺陷记录（保留，供对照）

DSH 的 `HarnessError.code` 是**唯一**的机器路由判据
（`dsh-llm/lib/types/error.d.ts:13` 逐字 *route on this, never by parsing `message`*）。
而它的归一化只对 `instanceof HarnessError` 保留码
（`dsh-llm/lib/types/adapter-failure.js:104-107`）：

```js
/** Trust only Harness-owned codes; third-party SDK codes are not our taxonomy. */
function harnessErrorCode(error) {
    return error instanceof HarnessError ? error.code : 'UNKNOWN';
}
```

本插件**从不 import `dsh-llm`**、**从不构造 `LlmError`**，而是给普通 `Error`
挂 `.code`（**24 处**，分布在 `browser-driver.js` / `index.js` / `think-effort.js` /
`upstream.js`）⇒ 全部退化成 `UNKNOWN`。

**实测（2026-10-02，284 份会话全量扫描，`node scripts/scan-error-codes.mjs`）**：

```
终止失败合计 171；code=UNKNOWN 137（80.1%）
  137 条全部归因本插件   ← 137/137，存活率 0.0%
  官方 provider 丢码 0 条  ← 不是 DSH 的问题，是本插件单方面的接口错配
```

**同码对照（最干净的一组证据）**：`CONTEXT_WINDOW_EXCEEDED` 两边都在用，
本插件的落盘成 `UNKNOWN`、官方适配器的**原样保留**——
同一个码名、同一个语义、同一个 harness，只差异常类型。

一条真实会话的原始 JSONL 是决定性证据：消息里写着 `WEB_NO_PROGRESS`，
而 `code` 字段是 `UNKNOWN`：

```json
{"type":"turn/end","seq":278,"data":{"turn":1,"reason":{"kind":"error","error":{
  "message":"WEB_NO_PROGRESS: 网页侧超过 120s 没有任何新内容…","code":"UNKNOWN"}}}}
```

### 影响

1. **官方自动重试从未生效**：`DEFAULT_RETRYABLE_CODES` 只有
   `[EMPTY_RESPONSE, RATE_LIMIT, SERVER, TIMEOUT, TRANSPORT]`，本插件没有任何码能进
   ⇒ `llm-retry` 的 `retryableCodes.includes(failure.code)` 恒为假 ⇒ 直接放弃。
2. **官方超限自动压缩修复从未触发**：`compaction-basic` 的订阅判据是
   `failure.code !== CONTEXT_WINDOW_EXCEEDED_CODE`。本插件**确实设了**这个码
   （`lib/index.js:1038`），但到那里已经变成 `UNKNOWN` ⇒ 不匹配 ⇒ 不压缩。
   ⚠ 而 `dsh-base` **已经挂载了** `compaction-basic` / `tool-result-pruner` /
   `image-offload`（`dsh-base/cordis.patch.yml:341,418,427`）——**机制在，只是接不上**。
3. **UI 一律显示 `UNKNOWN`**：`dsh-client-ui-chat/lib/client.js:1302-1305` 把
   `node.code` 渲染成 `<code>` 徽章；`failureMessage()`（`:1219-1224`）只对
   `AUTH` / `QUOTA` / `ACCOUNT_QUOTA` / `ACCOUNT_SIGNED_OUT` / `ACCOUNT_SIGN_IN_REQUIRED`
   做特殊文案，其余原样显示消息 ⇒ 用户看到的是「失败 + 文案 + `UNKNOWN`」。
4. **静默性**：以上三件事**都不会报错**。没有任何日志、没有任何提示，
   只是「本该发生的自动修复没有发生」。

### 为什么现在不修

- **这是行为变更，不是 bug 修复**：让码活下来之后，官方 `llm-retry` 会开始
  **真的重试**，而网页桥的一次重发代价是「再驱动一次浏览器、再等网页吐一轮」，
  **远高于 HTTP 重试**。当前自建的两套重试（`RATE_LIMITED` 站点退避
  `max(发送间隔,10s)×次数`、`WEB_SESSION_LOST` 整段重建）与官方
  `localDelay` 的指数+抖动**语义不同**，切换会改变实际等待时长。
- **码名还没对齐**：`RATE_LIMITED`（本插件）≠ `RATE_LIMIT`（官方默认可重试集）。
  只修异常类型而不改名，`RATE_LIMITED` 仍不会被重试。两步必须一起设计。
- **`NEED_LOGIN` / `MODEL_UI_CHANGED` 该映射到哪仍未定**：映射到 `AUTH` 会让 UI 显示
  「API 密钥无效」，而用户真正要做的是「打开网页登录一次」——**可能比保留自定名更糟**。
  需要先定「这个码要驱动什么行为」，再决定码名。
- 本轮任务是**研究并记录**（用户原话是「需要先学习和记录文档」），不是实施。

### 若要修，从哪下手

**顺序不能颠倒**（先删自建重试 = 两条都没有）：

1. **让码活下来**（收益最大、风险最低）。两条路：
   - 用 `LlmError`：需 `import { LlmError } from '@deepseek-ai/dsh-llm'`，
     并确认它作为 peer 还是 dependency（官方适配器都是 peer）。
   - **零新依赖的逃生口**：挂一个**自洽**的 `failure` 快照
     （`err.failure = {message, code}` **且** `err.code === code`）——
     已实测可通过 `ownFailureSnapshot` 校验。⚠ 两者不一致仍会退化成 `UNKNOWN`。
2. **码名对齐官方词汇表**：`RATE_LIMITED` → `RATE_LIMIT`；
   `empty response from web AI` → `EMPTY_RESPONSE`（官方就是为这个场景定义的码）；
   `WEB_NO_PROGRESS` 是否改报 `TIMEOUT` 待定（进默认重试集 vs 语义精确性）。
3. **观察官方 `llm-retry` 是否真的接住**，再决定自建重试删哪一段。
4. （可选，需单独设计轮）把 `WEB_SESSION_LOST` 的整段重建搬到官方
   `agent/request-error` 扩展点上。

**验收判据（唯一可证伪的）**：`node scripts/scan-error-codes.mjs` 的
「本插件错误码存活率」从 **0.0%** 上升。改前改后各跑一次对照。

### 一览表登记原文（2026-10-14 自一览表迁入，**逐字保留**）

> 这一段原先挤在**一览表的标题格**里（表格行最长 2375 字，读者先看到的那份反而最难读）。
> 搬迁时**一个字都没有改**：内容只是从表格挪到本条正文。原先为什么不直接删——它是一份
> **独立措辞的第二记录**，与本节正文的重合度实测只有 0～16%。

**错误码在 harness 边界全部退化成 `UNKNOWN`**（2026-10-02 登记；**同轮已修，0.19.54**）——本插件给普通 `Error` 挂 `.code`，而官方 `normalizeLlmFailure` 只认 `instanceof HarnessError`；实测 284 份会话里归因本插件的 **137/137** 条 error finishes 全是 `code:"UNKNOWN"`（官方 provider 丢码 0 条）。后果：官方 `llm-retry` 自动重试与 `compaction-basic` 超限自动压缩修复**对本插件从未生效且不报错**；UI 一律显示 `UNKNOWN`。另含 `RATE_LIMITED` ≠ 官方 `RATE_LIMIT` 的码名不符

## 40. **并发会话的「一组一行」：三轮结论反转，终局 = 不自建工作区**（2026-10-03 登记）

### 终局（2026-10-08 轮，读这一段就够；下面是历史）

**并发列就在当前工作区里普通新建会话**（`sessions.create({ workspaceId: currentWorkspaceId() })`），
与官方「新会话」完全同路径 ⇒ 官方左栏天然呈现用户要的形态：**一个文件夹内一条会话一行**。
10-06 那套「为每组 `git worktree add` 一个专属工作区」的机制**整体删除**：
`lib/concurrent-workspace.js` 模块、服务端两条路由（`POST concurrent-workspace` /
`GET concurrent-worktrees`）、客户端 `provisionGroupWorkspace`、`inject` 的 `'workspaces'`、
以及配套的「⧉ 开工」指令按钮与摊开面板。

**为什么把一次「用户拍板过的方案」撤掉**（这是本条真正的教训）：10-06 用户选 B（git worktree）
是在「做不到你就自己新建不行吗？？」的语境下拍的板，选的是**分组的技术路径**；跑了两轮之后真机副作用
与用户的**根本意图**正面冲突——

| 副作用 | 读数 |
| --- | --- |
| 磁盘上重复检出堆积 | **41 个** `<repo>-hwb-<组id>` worktree 目录（37 个 dsh-webcode-bridge + 4 个 A0-Robocup），每个都是一份完整项目副本 |
| 官方左栏反而更乱 | 这些 worktree 被官方当成**独立工作区**各占一行（正是用户第 1 条骂的形状：「不是每个会话一个文件夹！」） |
| 会话标题被污染 | 真机读数 `A0-Robocup-hwb-muym5osw00v6`——worktree 目录名进了标题 |

⇒ 用户 10-08 原话「请你看好官方怎么管理工作区的！！文件夹内一个会话一行！！不是每个会话一个文件夹！」
把这件事彻底钉死。**教训写在这里**：一个机制即使用户拍过板，若真机副作用与用户的根本意图相反就该撤，
而不是继续往上叠东西；「技术上能做到」从来不是「该做」的充分条件。

**清理留痕（不可逆动作的取证口径）**：删之前每个 worktree 都跑 `git status --porcelain` 确认无未提交改动、
每条分支都跑 `git rev-list --count main..<branch>` 确认 `ahead=0`（无独有提交）⇒ 删除不丢任何提交；
删完三处 `-Depth 2` 复核 `*-hwb-*` 残留 0。**没有**动宿主账本 `~/.dsh/storages/workspace.json`：
实读发现「并发会话组 N」**从来不在里面**（10 个工作区全是用户自己的目录）⇒ 那些行是插件在浏览器里
现算的，删代码即消失。

### 历史：三轮结论

1. **10-03 原判**：「官方清单条目是 shell 私有代码（`SessionNodeItem`），插件只能装饰既有行、不能分组」
   —— 只对了一半（缺的不是分组渲染器，见下）；
2. **10-06 反转**：官方左栏**本来就**按工作区一行、折叠时不投影会话行
   （`ui-workspace:661` `groupBy:"workspace"`；`:492/:502` `sessions: expanded ? … : []`），
   而会话归属是宿主硬判据 `SessionHeader.cwd` realpath 后逐字等于 `workspace.path`
   （`dsh-workspace:122`）⇒ 「一组一行」只能靠**真目录**，于是建了 worktree 那套；
3. **10-08 再反转（终局）**：真目录这个前置**代价大于收益**（上表三条副作用），而用户根本要的
   「一行」在官方默认形态下**本来就有**——同一个工作区里的多条会话就是同一个文件夹下的多行，
   用户要的是**这个**，不是「把三条会话藏成一行」。⇒ 撤机制。

### 现象（10-03 原始记录，保留）

用户 2026-10-02 原话（逐字）：

> 「然后是显示会话，明显的一行是3个重叠标签页形状一行区分与普通会话」

意思是：并发会话那几条真会话，在左侧会话清单里希望**表现为一行**（一行里三个重叠的标签页），
而不是三条各自独立的普通会话行。

### 为什么做不到（官方契约，不是能力不足）

0.19.55 起每列是一条**真官方会话**（`ctx.sessions.create()`），它们必然进入官方会话清单。
而清单条目由 **shell 私有代码**渲染（`dsh-client-ui-workspace` 的 `SessionNodeItem`），
插件能用的只有 4 个**装饰既有行**的槽（`sidebar.session.row.leading` / `sidebar.session.row.hover` /
`sidebar.workspaces.session.menu.item` / `sidebar.workspaces.session.row.action`），
**没有**「新增一行」「把多行合并成一行」「自定义分组」的入口。
唯一能减少行数的杠杆是 `ctx.workspaces.archiveSession()`（归档行默认不显示），
但它 ① 改变会话语义（归档 ≠ 分组）、② 在轮次进行中会被拒。

### 这不是「没做」，是「做成了另一副样子」

在**左栏面板行**（`sidebar.panellist` 的「并发会话」）上画了「三个重叠的标签页」图标，
让这一行一眼区别于普通会话行——它代表的确实是一个**会话组**而不是一条会话。
清单**内部**的分组未做，也不假装做了。

### 若要继续，从哪下手

1. ~~先确认 `ctx.workspaces.archiveSession()` 是不是唯一杠杆~~ —— 10-08 定案：**不再继续**。
   归档会把「能够查看」变成「只能从面板查看」，与用户「并发必须能够保留真实会话！能够查看！」冲突；
2. ~~给每组一个真目录（worktree）~~ —— 10-06 做过、10-08 删了，理由见上「终局」；
3. 若将来官方给出「会话分组」的公开入口，直接用它；**不要**再造第四种自造机制。

### 一览表登记原文（2026-10-14 自一览表迁入，**逐字保留**）

> 这一段原先挤在**一览表的标题格**里（表格行最长 2375 字，读者先看到的那份反而最难读）。
> 搬迁时**一个字都没有改**：内容只是从表格挪到本条正文。原先为什么不直接删——它是一份
> **独立措辞的第二记录**，与本节正文的重合度实测只有 0～16%。

**并发会话的「一组一行」：三轮结论反转，终局 = 不自建工作区**（2026-10-03 登记；10-06 反转一次「为每组建 git worktree」；**2026-10-08 再反转并删除该机制**）——10-06 的「反转」当时以为找到了正解（官方左栏按工作区一行、折叠时不投影会话行 `ui-workspace:661`/`:492/:502`，会话归属是宿主硬判据 `SessionHeader.cwd === workspace.path` `dsh-workspace:122` ⇒ 给每组一个真目录就能「一行」）。**真机否掉了它**：每组一个 `<repo>-hwb-<组id>` 完整检出，跑几轮就在磁盘上堆出 **41 个**重复 worktree 目录（本轮清理：37 个 `dsh-webcode-bridge-hwb-*` + 4 个 `A0-Robocup-hwb-*` + 51 个孤儿会话目录），官方左栏把它们当**独立工作区**各占一行，会话标题还被目录名污染成 `A0-Robocup-hwb-muym5osw00v6`——与用户要的恰好相反（原话「看好官方怎么管理工作区的！！文件夹内一个会话一行！！不是每个会话一个文件夹！」）。⇒ **终局**：并发列就在**当前工作区**里普通新建会话（`sessions.create({ workspaceId: currentWorkspaceId() })`，与官方「新会话」同路径），官方左栏天然呈现「一个文件夹内一条会话一行」；`lib/concurrent-workspace.js`、两条服务端路由、`provisionGroupWorkspace`、`inject` 的 `'workspaces'` 全部删除。**教训**：「能做到」不等于「该做」——一个机制即使用户拍过板，若真机副作用与用户的根本意图相反，就该撤，而不是继续在上面加东西


## 41. **CI 在 `main` 上长期恒红**（2026-09-26 起；2026-10-03 登记，**同轮已修**）

### 现象

`CI / test (windows-latest, node 22|24)` 自 2026-09-26 的 `chore(release): 0.19.27` 之后**每轮都红**，
且每次失败的是**同一组**用例。最近一次绿是 `36244903186 chore(release): 0.19.27 对外文案英文化`。

### 五条都是**判据/环境**问题，不是产品行为

> 修的过程中分**两批**发现：第一批是 CI 日志直接点出的三条（①②③），修完推上去之后
> CI 又红，才暴露出第二批两条（④⑤）——它们此前**被前三条的噪声盖住了**：整套 `pnpm test`
> 在同一个进程里跑，前面红了后面的读数就不再被人细看。这也是「一次只修一条、修完再看」
> 比「一次性猜完」更可靠的原因。

1. **profile 建在被 gitignore 的目录里**（`site-prompt-transport.test.mjs`）。
   它把 profile 建在 `package/dsh-webcode-bridge/.tmp/` 下，而 `.tmp/` 在 `.gitignore` 里、
   **干净 clone 根本不存在** ⇒ `mkdtempSync` 直接
   `ENOENT: ...\.tmp\siteprompt-cp-XXXXXX`，把 ④ / ⑥a / ⑥b / session-import 四条一起判红。
   开发机上一直绿，只是因为包目录里恰好堆着历史 `.tmp/**`。
2. **拿两种规范化程度的路径互比**（`column-fs.test.mjs`）。
   断言是 `isPathUnder(writeColumnArtifact(...), columnRootOf(...))`：左边是**规范化后**的路径
   （`canonicalWithMissingTail` 会解析符号链接、把 Windows 的 8.3 短名展开成长名），右边只做词法拼接。
   CI 的临时目录是 `C:\Users\RUNNER~1\AppData\Local\Temp`（带 8.3 短名）⇒ 必然为假；
   本机 temp 没有短名 ⇒ 不复现。**这条只在 CI 红、本机永远绿**，最难自己发现。
3. **量了一个与问题无关的量**（`pre-deliver-window.test.mjs` ①b）。
   它用「两轮**整轮墙钟**之差」证明「发送间隔真的生效」，但默认基准 `end-to-start` 是从上一轮
   **生成结束**起算的，而「生成结束 → 本轮提交」之间还夹着驱动的稳态收尾（实测约 1.2s），
   那段时间先吃掉一部分间隔 ⇒ 墙钟之差 ≈ gap − 1.2s，**且差多少取决于机器**。
   CI 实测 `4302ms vs 1514ms`（差 2788 < 断言的 3000）。
4. **把 POSIX 路径削成了相对路径**（`column-fs.test.mjs` 的另一条用例「三跳齐全：POST chat
   必须落盘…」）。它用 `new URL(import.meta.url).pathname.slice(1)` 拼源码路径——那个
   `.slice(1)` 是「Windows 上削掉盘符前多出来的斜杠」的补丁，在 POSIX 上却把
   `/home/runner/...` 削成 `home/runner/...`（**相对路径**）⇒ ubuntu 腿直接
   `ENOENT: open 'home/runner/work/.../lib/web-control.js'`；Windows 腿恰好正确，
   所以这条也是**只在 CI 红、本机永远绿**。
5. **断言依赖「装了 DSH 的机器」才有的目录**（`site-mount.test.mjs` 的
   「白名单内 + 存在 ⇒ 放行」那条）。它用 `path.join(os.homedir(), '.dsh')`，
   而 CI runner 上**没有** `~/.dsh` ⇒ 先撞「源 profile 目录不存在」分支，`ok` 变 false。
   （这条在**两条腿上都红**——ubuntu 与 windows runner 都没装 DSH。）

### 修法（五步各一处，产品代码零改动）

1. 先 `fs.mkdirSync(tmpRoot, { recursive: true })` 建父目录——保留「profile 落在包内 `.tmp`」的原语义，
   只补上缺的前置条件（**不**改用 `os.tmpdir()`，免得把语义一起改掉）。
2. 两边都先 `canonicalWithMissingTail()` 再比。`columnRootOf()` 的契约本来就只做词法拼接，产品无需改。
3. ①b 改用 `send-to-send` 基准 + **两次投递的时刻差**（`driver.calls`）：`send-to-send` 从上一轮
   **发出**起算（`rememberSend` 就在投递前一刻），所以 `calls[1] − calls[0] ≥ gap` 恒成立、
   与机器快慢无关；gap=0 时该差值只剩驱动自身耗时。基准语义本身由 `test/send-gap-basis.test.mjs` 钉住。
4. 改用 `fileURLToPath(import.meta.url)`——Node 的跨平台正解（本文件其它用例早就这么写）。
5. 把源目录换成**本包树**（`permittedImportRoots` 的第三个根，见 `lib/web-control.js:81`）：
   断言含义一字未变（白名单内 + 真实存在 ⇒ 放行且原样透传站点 id），但不再要求机器上装过 DSH。

### 反向验证（证明判据不是空转）

- ① 还原旧写法 + 把 `.tmp` 挪走 ⇒ **3 红**，报错逐字与 CI 日志相同；
- ② 还原「未规范化比较」+ 把 `TEMP` 指到 8.3 短名目录 ⇒ 精确复现那条红（另用真实短名探针亦复现）；
- ③ 把 large 轮次的 `gapMs` 改成 0（= 间隔没生效）⇒ ①b **1 红**；
- ④ 逐字演示旧表达式在 POSIX URL 上的读数：`new URL('file:///home/runner/…').pathname.slice(1)`
  → `home/runner/…`（相对路径，丢掉了前导斜杠）——这就是 ubuntu 腿那条 `ENOENT` 的成因；
- ⑤ 该条断言的「before」就是 CI 日志本身（两台 runner 都红、本机绿），修后本机 7/7；
- 全量：121 个测试文件逐文件 exit 0；三条修好后逐字还原，各自回到绿。

### 为什么值得单列成一条

「假红的闸门比没有闸门更坏」是本仓库写进 `doc/comment-style.md` 的立场，而这次红的是**全量单测**
这一步——它对任何人都恒红，于是所有人都学会了忽略它。修它不是在「让 CI 变绿」，
而是**把这一步的信号重新接通**。

### 一览表登记原文（2026-10-14 自一览表迁入，**逐字保留**）

> 这一段原先挤在**一览表的标题格**里（表格行最长 2375 字，读者先看到的那份反而最难读）。
> 搬迁时**一个字都没有改**：内容只是从表格挪到本条正文。原先为什么不直接删——它是一份
> **独立措辞的第二记录**，与本节正文的重合度实测只有 0～16%。

**CI 在 `main` 上长期恒红（2026-09-26 起）**（2026-10-03 登记，**同轮已修**）——每条都是**判据/环境**问题、与产品行为无关：① `site-prompt-transport.test.mjs` 把 profile 建在**被 gitignore 的** `.tmp/` 下，干净 clone 里不存在 ⇒ `ENOENT ...\.tmp\siteprompt-cp-XXXXXX`（④/⑥a/⑥b/session-import 四条一起红）；② `column-fs.test.mjs` 拿**未规范化**的 `columnRootOf()` 去比**已规范化**的写入返回值，在「临时目录带 8.3 短名」的机器（CI `C:\Users\RUNNER~1\…`）必然为假；③ `pre-deliver-window.test.mjs` ①b 用「两轮墙钟之差」量间隔，而 `end-to-start` 基准下该差值恒 = gap − 上一轮稳态收尾（CI 实测 `4302 vs 1514`）；④ `column-fs.test.mjs` 另一条用例用 `new URL(import.meta.url).pathname.slice(1)` 拼源码路径，在 POSIX 上把 `/home/…` 削成 `home/…`（相对路径）⇒ ubuntu 腿 `ENOENT: open 'home/runner/…'`；⑤ `site-mount.test.mjs` 那条「白名单内 + 存在」的断言用 `path.join(os.homedir(),'.dsh')`，而 CI runner 上**没装 DSH** ⇒ 先撞「目录不存在」（两条腿都红）。修完前三条推上去 CI 又红，才暴露出④⑤——被前三条的噪声盖住了

## 42. **「网页桥接」设置分区的导航图标不可自定义**（2026-10-03 登记，本轮**不修**）

### 现象（用户原话）

用户 2026-10-03：「设置界面左侧：『账号与余额 / 通用设置 / 模型 / 内置插件 / Agent 预设 /
通知 / Jet Hub / 网页桥接 / 壁纸引擎』栏目中，**没有设置好网页桥接的图标，仍然是默认齿轮**」。

### 真因：字形表在官方壳里，且注册契约里没有 icon

取证（本机 app.asar 内 `@deepseek-ai/dsh-client-ui-settings-general/lib/client.js`）：

```
/** Nav glyph by section id; unknown ids fall back to the settings gear. */
function navIcon(id) {
  if (id === "account") ...
  if (id === "models") ...
  if (id === "agent-presets") ...
  if (id === "plugins") ...
  if (id === "archived-sessions") ...
  return <IconSettingsOutlineMedium/>;   // ← 其余一律齿轮
}
...
children: [navIcon(row.id), <span>{row.label}</span>]
```

也就是：导航行的图标**只由 `id` 决定**，而 `id` 是我们注册分区时给的字符串（本插件给的是
`webcode`）。同时 `settings.section` 的**注册契约**只有三个字段：

| 字段 | 类型 | 必需 |
| --- | --- | --- |
| `id` | string | 是 |
| `order` | number | 否 |
| `label` | string \| (() => string) | 否 |

（由本机 client Slot 检查器现读：`Slots/listSubTree(root: "settings.section")`。）

因此插件**没有任何合法途径**给这个分区挂图标。注意：**这不是本插件漏做**——
`general`（通用设置）、`notifications`（通知）、`jet-hub`、`wallpaper-engine` 这些 id
同样不在那张表里，它们**也**是齿轮。

### 为什么不在本轮「想办法」修

- 改官方包（`app.asar` 里的 `client.js`）会在下一次 DSH 更新后被整体覆盖，
  且属于修改宿主，不在本插件的产品边界内（本插件只增加路由与界面插槽）；
- 占用一个 shipped 的 id（如 `plugins`）会**替换**官方那一个分区，代价远大于一个图标；
- 在客户端半用 DOM/CSS 观察把那一颗齿轮换成 dwb 标记属于**非官方补丁**：
  它依赖官方壳的类名与渲染时序，DSH 一改版就会静默失效或错位——本仓库对
  「静默失效」的立场是宁可如实不做。

### 若官方以后支持，从哪下手

1. 先查 `settings.section` 的注册契约是否新增了 `icon`（官方包与 Slot 检查器都能现读）；
2. 若新增，在 `lib/client.cjs` 的 `settings.section` 注册处补 `icon: DwbMark`
   （标记组件已存在，就是右栏 guide 与标签标题在用的那一个）；
3. 补一条 `test/client-render.test.mjs` 断言，把「分区注册带图标」钉住。

## 43. **deepseek 与 z.ai 的账号昵称在驱动页面上读不到**（2026-10-03 登记，本轮**不修**）

### 真机读数（证据文件在 `test-mock/out/`）

同一批活页面取证（`node test-mock/probe-account-identity-live.mjs`）：

| 站点 | 昵称读数 | 昵称候选 | 头像读数 | 头像候选 |
| --- | --- | --- | --- | --- |
| deepseek | null | **0 条** | 有（`static.deepseek.com/user-avatar/…`） | **0 条** |
| zai | null | 1 条（`span.svelte-rfjy4c` = "API"） | 有（`avatars.githubusercontent.com/…`） | 3 条（最优那条 `rect.x = -12`） |

### 两条**不同**的成因（不要合成一条）

- **deepseek**：语义子树里没有任何合格叶子 ⇒ 账号区存在但**不可见/未展开**
  （`getBoundingClientRect` 为 0 或侧栏折叠）。注意 `readAccountIdentity` 的 `srcOf`
  **不判可见性**，所以它照样读到了头像 URL —— 这解释了「头像有、昵称没有」的不对称。
- **z.ai**：侧面证据是**负坐标**（`rect.x = -12`，侧栏在视口外）⇒ 同样是折叠态；
  且它是 Svelte 生成的哈希类名（`svelte-*`），选择器天然脆。

### 为什么本轮不修

本站纪律是「**没有真机读数不许编选择器**」。这两站此刻**读不到昵称节点本身**
（不是「读到了但选错」），凭印象补一个 CSS 等于把猜测写进真源。两条可行出路（择一，都要先有读数）：

1. **先让账号区可见**再取证：探针按站点加一个「展开侧栏」的只读前置动作（当前探针严格只读、不点击，
   所以这条要先改纪律边界并取证「点这一下确实只是展开」）；
2. **把读取改成结构感知**：以**头像为锚**（头像总是读得到），读它所在那一行的文本作为昵称——
   这要把 `accountProbe` 从「一串 CSS」升级成「锚 + 取文本策略」，属于契约变更，需要单独的护栏与反例。

### 边界

本条目**只**覆盖 deepseek 与 z.ai。glm（`p.sidebar-user-name`）、kimi（`span.user-name`）、
doubao（`span.min-w-0.overflow-hidden.text-left`）三站已有真机读数并已声明 `accountProbe`。

---

## 44. **「检查更新」恒报「已是最新」：仓库没有跟上 `package.json` 的 tag**（2026-10-04 登记）

### 现象与读数

设置页点「检查更新」永远显示「已是最新」，**不是**因为它检查错了，而是因为
**GitHub Releases 上确实没有比当前更新的版本**：

| 事实来源 | 读数（2026-10-04） |
| --- | --- |
| `package/dsh-webcode-bridge/package.json` 的 `version` | **0.19.60**（本轮改到 0.19.61） |
| 本机 `git tag --sort=-v:refname` 最新 | **v0.19.55** |

于是 `updateDecision` 的比较是 `latest(0.19.55) < current(0.19.60)` ⇒ 判据给出
「已是最新」。**这个判据本身是对的**（`lib/update.js` 用真 semver 比较，优于
`dsh-store` 那种字符串不等判定——后者在本机已把 0.19.60 判成「可更新到 0.19.51」，是**降级**）。

### 真因

`release.yml` 的触发条件是**打 tag**（`on: push: tags: v*`），流程里还会校验
`tag == v + package.json.version`。而 0.19.56–0.19.61 这几轮**只改了 `package.json`
没有打 tag** ⇒ Releases 上最后一个是 0.19.55，中间 5 个版本从未产出 tarball。

### 为什么本轮不修

发版是**不可逆的对外动作**（会在 GitHub 上产生公开 Release 与 tag），且本轮尚未
由用户确认要发。按本项目「交付动作要用户点头」的惯例，登记而不代做。

### 出路（用户点头后一条命令）

```powershell
git tag v0.19.61 && git push origin v0.19.61
```

推上去后 `release.yml` 会产出 tarball 挂到 Release，更新检查随即能报出真实的新版本
并装上。**注意顺序**：tag 必须打在 `package.json` 已是 0.19.61 的 commit 上，
否则工作流第二步的「tag 与 version 一致」校验会直接失败。

### 边界

本条目只讲「Releases 上没有新版本可装」。它与 0.19.61 修掉的两件事**不是**同一件事：
① 缓存里存判据且缺 `current` ⇒ 版本位渲染成空「v」（**已修**）；
② `profile` 名取成了浏览器数据目录名 ⇒ 安装命令指向不存在的 profile（**已修**）。
本条是第三个、**纯仓库流程**的缺口。

---

### 一览表登记原文（2026-10-14 自一览表迁入，**逐字保留**）

> 这一段原先挤在**一览表的标题格**里（表格行最长 2375 字，读者先看到的那份反而最难读）。
> 搬迁时**一个字都没有改**：内容只是从表格挪到本条正文。原先为什么不直接删——它是一份
> **独立措辞的第二记录**，与本节正文的重合度实测只有 0～16%。

**「检查更新」恒报「已是最新」：仓库没跟上 `package.json` 的 tag**（2026-10-04 登记；**2026-10-06 已解决并复核**）——最新 tag 是 **v0.19.55** 而 `package.json` 已是 0.19.60/0.19.61 ⇒ `latest < current` ⇒ 判据如实给出「已是最新」。真因是 `release.yml` 只在**打 tag** 时产出 tarball，而 0.19.56–0.19.61 几轮只改版本号没打 tag ⇒ Releases 上最后一个是 0.19.55。发版是对外不可逆动作，登记不代做；出路 = `git tag v0.19.x && git push origin v0.19.x`，且 tag 必须打在 `package.json` 已是同版本的 commit 上。**2026-10-06 复核收口**：tag `v0.19.67` 已存在且指向的 `package.json` 就是 `"version": "0.19.67"`（`git show v0.19.67:package/dsh-webcode-bridge/package.json` 实读），Release 带 tarball 资产 905,459 字节；`fetchReleases` → `updateDecision` 以 0.19.61 为 current 的实跑读数 = `{status:"outdated", latest:"0.19.67", asset:{…releases/download/v0.19.67/…tgz}}` ⇒ 「恒报已是最新」不再成立。**留档判据**：只有 `updateDecision` 返回 `outdated` 才算修好，「命令行打印 +pkg@ver」不算（见 #46）

## 45. **桌面 profile 的声明与磁盘分叉（0.19.63 客户端已热换，声明仍钉 0.19.61）**

（2026-10-05 登记。与本文件其余「有意不修」的条目不同：**这一条是必须收口的欠账**，
只是收口动作需要用户给一个「完全退出桌面端」的窗口，本轮不擅自触发。）

### 现状与读数

| 层 | 值 | 取证 |
| --- | --- | --- |
| 桌面 profile 声明 | `file:D:/9_Code_Workspace/dsh-webcode-bridge/package/dsh-webcode-bridge/dsh-webcode-bridge-0.19.61.tgz` | `~/.dsh/profiles/desktop/package.json` |
| 桌面端磁盘上的客户端产物 | 0.19.63 的 `lib/client.cjs`（483,339 B / `B5ADC88A…`） | 文件实读 |
| 桌面端磁盘上的宿主产物 | **仍是 0.19.61 的 `lib/index.js`**（本轮没换，也不需要换：修的是客户端） | 同上 |
| 运行中宿主实读 | `build.version = 0.19.61`（`GET :8932/__webcode/status`） | 客户端热换不改宿主 |

### 本轮为什么这样处理（而不是直接装）

1. `dsh`（npm 全局 0.2.0-rc.2）**拒绝管理 desktop profile**：
   `error: profile "desktop" is managed exclusively by the Electron application`；
   官方说明要求**先把应用完全退出**再 `dsh plugin --profile desktop add <spec>`。
2. 用户本轮明令「不要影响桌面端」——退出应用属于影响，故**不擅自做**。
3. 客户端产物可以经官方 `client-hmr` 通道**原地覆盖热换**（§5.1 的姿势），
   于是「立刻可用」与「不打扰用户」两件事可以同时成立。

### 风险（不是理论，本仓库记过同族事故）

声明与内容分叉时，**判据永远是声明**：任何一次走 pnpm 的通道
（应用内插件管理器装/卸别的插件、启动期 reconcile）都会按声明重建 `node_modules`，
把客户端**静默换回 0.19.61** ⇒ 用户重新看到「面板一片空白」，而磁盘上「明明是新版」。

### 收口动作（等用户给窗口，一条命令 + 重开应用）

```powershell
# ① 用户完全退出 DeepSeek Harness（含托盘）；确认进程表里没有它
Get-Process -Name 'DeepSeek Harness' -ErrorAction SilentlyContinue

# ② 用**桌面端自己的 carrier** 装（它带 manageDesktopProfile=true 与自带 pnpm）
$asar = 'D:\2_Download_Main\4_DeepSeek Harness_code\resources\app.asar'
$env:ELECTRON_RUN_AS_NODE = '1'
& 'D:\2_Download_Main\4_DeepSeek Harness_code\DeepSeek Harness.exe' --expose-internals `
  "$asar\dsh\node_modules\@deepseek-ai\dsh-desktop-host\lib\cli.js" `
  plugin --profile desktop add 'D:\9_Code_Workspace\dsh-webcode-bridge\package\dsh-webcode-bridge\dsh-webcode-bridge-0.19.63.tgz'

# ③ 核对三层一致（声明 / lockfile / 磁盘版本）
Select-String -Path "$env:USERPROFILE\.dsh\profiles\desktop\package.json" -Pattern 'dsh-webcode-bridge'
(Get-Content "$env:USERPROFILE\.dsh\profiles\desktop\node_modules\dsh-webcode-bridge\package.json" | ConvertFrom-Json).version

# ④ 重开应用，核对：/plugins/events 的图 rev 已变，且 /__webcode/status 的
#    build.version 也应变成 0.19.63（这次换了宿主半边所在的包目录，重启即生效）
```

### 边界

- 只换客户端产物**不会**改 `build.version`——它**不是**「没生效」的判据；
  判据是图 rev + 按该 rev 取回的字节与磁盘逐字节相同（见
  [`research/2026-10-05-dsh-multi-session-and-client-hot-swap.md`](research/2026-10-05-dsh-multi-session-and-client-hot-swap.md) §5.1）。
- 热换只许**原地覆盖**：`Move-Item -Force`（删除+改名）会让 `clientModules` 拒绝为新内容
  重建响应（该 rev 及之后全部 404，实测）。恢复 = 把旧字节原地写回。

---

## 46. **npm 发布被账号安全策略挡在「staged 待批」**（2026-10-05 登记，同日已解决）

### 结果（先写结论）

用户本人完成 2FA 批准后，**0.19.64 已正式上线**：

| 读数 | 值 |
| --- | --- |
| `dist-tags.latest` | **0.19.64** |
| `versions` | 0.19.26 / 0.19.27 / 0.19.51 / **0.19.64** |
| `versions.0.19.64.dist.shasum` | `8a7aa56ffaea9caec5396ffeab0b1baf9289904a` |
| 本地打包 tarball 的 sha1 | `8a7aa56ffaea9caec5396ffeab0b1baf9289904a`（**逐字节相同**） |
| `fileCount` / 发布时间 | 61 / `2026-10-05T15:56:43Z` |

⇒ 发布物与我 `pnpm pack` → `verify-pack` 逐字相同 61/61 的那一份**完全一致**。

### 过程中的真读数（留档价值在这里）

```
$ npm publish dsh-webcode-bridge-0.19.64.tgz --access public
npm notice Publishing to https://registry.npmjs.org/ with tag latest and public access
npm notice Your package is being processed and may take a few minutes to become available.
+ dsh-webcode-bridge@0.19.64          ← 看起来成功，退出码 0
```
但直连 registry 实读：`dist-tags.latest = 0.19.51`、`versions` 里**没有** 0.19.64。
再发同版本得到决定性读数：`E409 Conflict … Cannot publish over previously staged version "0.19.64"`。

**真因**：npm 收紧「绕过 2FA 的 token 用于直接发布」（命令自己打印了那条通知），
本机 `~/.npmrc` 的 token 属该类 ⇒ 发布被**暂存**；同一 token 连读都读不到暂存记录
（`npm profile get` → 403；`npm stage list` → 空；直连 `/-/stage` API 也是空）。
**账号安全策略不该被绕过**，所以正确处置就是交给账号主人 2FA 一下。

### 判据（写给下一次发版的人）

- **命令行打印 `+ pkg@ver` 不等于上线**。上线判据只有直连 registry 读 `dist-tags`：
  ```powershell
  (Invoke-RestMethod 'https://registry.npmjs.org/dsh-webcode-bridge').'dist-tags'.latest
  ```
- 以及 `shasum` 必须等于本地 `pnpm pack` 产物（SHA1）——本次两者相同。

### 其它发布面（同一轮，均已核对）

- **git**：`main` 推到 `77399d1`（`090adf6..77399d1`），标签 **`v0.19.64`** 已推
  （`release.yml` 在 tag 上产出 GitHub Release 资产 ⇒ 顺带修掉 #44 的「Releases 没跟上」）。
- **桌面端**：客户端产物经官方 `client-hmr` **原地热换**（rev `4447ff0c7431`，
  按该 rev 取回 499,303 B = 磁盘 499,228 + 75 B trailer，逐字节相同），**未重启应用**。

---

## 47. **官方会话 chrome 在第三方面板内不可达：列顶栏按官方 DOM+官方 CSS module 复刻、右侧 tab 靠官方页签承载**（2026-10-06 登记；2026-10-08 复刻落地）

**现象**：并发列没有官方那一行 header（标题 / 子智能体 / 团队 / 标准模式 / 后台任务）；
面板开着时右侧 tab 打不开。

**根因（逐条取证，非推测）**：

1. 三块 chip 由三个官方包注册进 `conversation.header` 槽，该槽**只由官方会话视图渲染**
   （0.2.1-alpha.1：`dsh-client-ui-conversation:21191-21210`）。
2. slots 包公开投影**不含组件**——`dsh-client-ui-slots/lib/index.js:313` 原文
   *Export the current declaration topology **without components or executable hooks***。
3. 右栏可见性写死在 `activePanelId === null`（`dsh-client-ui-sidebar-right:5874`、`:9062`），
   官方未留钩子；第三方也不能在自有面板里渲染官方右栏内容（`renderer:330-333` 的
   `SlotOwnershipError` 授权只属声明者）。

**出路（10-08 终局：`ColumnHeader` 按官方复刻，不是「自绘一套看着像的」）**：

用户 10-08 原话「将并列会话里面非官方UI都去除！！…应该改为和官方一致顶部…只应该在比官方多隔开3列！！」。
既然两道闸（见下「残留⑤」）决定了**不能 renderSlot 官方那一份**，出路就只能是**按官方复刻**，
而复刻的四条口径每一条都对应一个可核对维度（不是「看着像」）：

| 口径 | 做法 | 真机判据（`probe-concurrent-live`） |
| --- | --- | --- |
| ① 结构逐字照官方 | `header > (headerLeading, titleRow > (titleCluster > (crumbs, headerActions), headerUtilities), headerCorner) + tabs`，同组 `role`/`aria` | 9 个结构位全 true |
| ② 样式不自己写 | 直接挂**官方 CSS module 的哈希类名**（`wSkVaW_header`…）；前缀由 `officialCssPrefix` **运行时**从 `<style data-plugin-css>` 反解，解不出才用 `fallback` | `headerUsesOfficialClass=true class=wSkVaW_header` |
| ③ 数据与文案照官方 | 模式 `projectionValues.agentPreset`、团队 `projectionsBySession[lead].values.agentTeam`、子智能体 `subagentCatalog`+`sessionStatus`、后台任务 `jobs.rows[sessionId]`(running/stopping)；文案逐字抄官方 zh 词典；**拿不到就不渲染那块** | `chipsSeen:["标准模式","智能体团队"]` |
| ④ 能点的都是真功能 | 「用 X 打开/更多打开方式」走官方 `open-in-app` 路由；「下载 Session 日志」走官方 `api/session.export`（HEAD 探路）；菜单用官方 `primitives.Menu` | `moreMenu` 三项、`removeCol 3→2`、`openOffic allow:leave` |

**「对话 / 轨迹」页签真的切官方视图**：读官方 `conversation.view` 注册表（`hwbSlots.entries`）取 id+label，
并照抄官方那条「开发者工具关闭时隐藏 trajectory」（`ui-conversation:22803`，为此 `inject` 新增 `'configForms'`）。
点击经 `renderSlot(slotName, { hwbView })` owner prop 传进会话作用域，`ConcurrentColumn` 交给
`conversation.content` 的 `views` 局部槽 ⇒ `renderSlot('conversation.session', { view })` ⇒ 官方
`DefaultConversationViews` 的 `viewId = view ?? active?.id` ⇒ 官方 `renderSlot('conversation.view', …, { only })`。
**切的是官方视图注册表里的条目，不是另画一份**。`views` 组件按 viewId 缓存身份（`SESSION_VIEWS_BY_ID`），
否则每次渲染新建函数会让 React 视作不同组件类型 ⇒ 整棵会话子树重挂载（滚动/焦点全丢）。

**「标准模式」刻意只读**：官方那块本来就是只读标签——`AgentPresetLabel` 渲染 `<span>` 而非按钮，
源码注释原文 *Read-only by construction*（`ui-agent-preset:1001-1021`）；官方 zh `headerHint`
「本任务的 Agent 预设，在任务开始时确定」。复刻成只读正是照官方。

**哈希前缀运行时发现为什么是硬要求（不是洁癖）**：本会话中 npm `dsh` 升到 0.2.1-alpha.1，而桌面 asar
仍是 0.2.0-rc.2——**两版 CSS module 前缀不同**（`wSkVaW`/`VoX2oq` 只在 0.2.1 里有）。写死前缀等于
「官方一升级，复刻顶栏立刻掉样式」。`fallback` 只兜「style 标签还没注入」的瞬时，由漂移闸门盯着。

**右栏（10-06 落地，10-08 保留）**：改用**官方页签**承载并发列——`ctx.sidebarRightTabs.register({id,kind,title,keepMounted})`
+ `ctx.slots.inject('sidebar.right.pane.tab', …)` 并声明自有 session 子槽
（照官方在产范例 `dsh-client-ui-sidebar-documentpreview:6811/6822`）；真机读数 `window.__hwbRail = {registered:true}`。

**残留**：

- ④ ~~「↗ 官方视图」两轮实测未生效~~ → **0.19.68（10-07 轮）已修通**。真根因：
  放行标记 `probe.allowLeave` 由按钮的 **onClick** 置位，而 onClick 发生在 pointerdown
  **之后**——守卫在 pointerdown 捕获期的那个消费点永远读到 false；真正做拉回决策的
  `layout.panelInfo` 订阅回调又不看标记 ⇒ 每次都被 `selectPanel(面板id)` 拉回
  （修前真机读数 `lastDecision:"pull:inside", panelGone:false`）。修法 = 订阅回调在
  决策前**同样消费**放行标记（`lib/client.cjs` `createPanelGuard`）。修后真机：
  `panelGone:true`、`officialHeaders:1`、`pulls:0`、`lastDecision:"allow:leave"`。
  **10-08 轮**：那颗按钮本身被用户点名为「非官方 UI」删除，入口挪进官方同款「更多操作」菜单，
  **放行时序一字未改**，判据仍钉「两个消费点缺一不可」。
- ⑤ **「列内渲染官方 session header」定案为做不到**（10-07 真机取证，**10-08 在 0.2.1-alpha.1 复核仍成立**）：
  ① 授权闸——`renderSlot` 只允许渲染本条目 children 里声明的槽（`renderer:332`）；
  ② 声明唯一闸——children 声明遇已声明槽名必抛（`slots:193`），而
  `conversation.session.header` 已被官方 `registerHeader` 声明为 `conversation.header`
  的 child（`ui-conversation:23073-23086`）。真机逐字报错：
  `slot "conversation.session.header" is already declared (by an entry in "conversation.header" (mf))`
  ⇒ **列条目注册整体失败、列体全空**（children 声明失败 = 注册事务失败，不是局部降级）。
  **10-08 更新**：0.19.66 的「自绘 chips」不再是定案——它被 `ColumnHeader` 的**官方复刻**取代
  （用户不接受任何自绘 chrome）；两道闸的反向判据仍在（`team-compare` ⑩ 段第 ⑦ 组），
  新增的复刻判据钉的是「结构/类名/数据/文案四条口径逐项成立」。
- ⑥ 右栏受官方布局所限（常态 300px～45%、中列保底 400px）⇒ 3–4 列并排只在全屏下实用。

### 一览表登记原文（2026-10-14 自一览表迁入，**逐字保留**）

> 这一段原先挤在**一览表的标题格**里（表格行最长 2375 字，读者先看到的那份反而最难读）。
> 搬迁时**一个字都没有改**：内容只是从表格挪到本条正文。原先为什么不直接删——它是一份
> **独立措辞的第二记录**，与本节正文的重合度实测只有 0～16%。

**官方会话 chrome 在第三方面板内不可达：列顶栏按官方 DOM+官方 CSS module 复刻、右侧 tab 靠官方页签承载**（2026-10-06 登记；10-07 两处更新；**2026-10-08 复刻落地并升级判据**）——① 官方 header 三块 chip 注册进 `conversation.session.header` 的子槽，该槽只由官方会话视图渲染（0.2.1-alpha.1：`ui-conversation:21191-21210`），且 slots 公开投影**不含组件**（`dsh-client-ui-slots/lib/index.js:313` 原文 without components or executable hooks）⇒ 受支持路径下无法原样挂载；② 官方右栏可见性写死 `activePanelId === null`（`ui-sidebar-right:5874`/`:9062`）⇒ 面板开着必无右栏，第三方也不能在自有面板里渲染官方右栏内容（`renderer:330-333` 归属校验）；③ **出路已落地**：右栏改用官方**页签**承载并发列（`sidebarRightTabs.register` + `sidebar.right.pane.tab`，真机 `window.__hwbRail={registered:true}`）；④ **「在官方视图打开」已修通（10-07 轮）**：放行标记由按钮 onClick 置位、而守卫只在 pointerdown 捕获期消费 ⇒ 订阅回调决策时读不到；修法 = `createPanelGuard` 的 panelInfo 订阅回调**同样消费**放行标记，真机 `panelGone:true + headers:4 + lastDecision:"allow:leave"`（10-08 轮该入口从列头按钮挪进官方同款「更多操作」菜单，放行时序一字未改，判据仍钉两个消费点）；⑤ **「列内渲染官方 session header」定案为做不到（10-07 真机取证，10-08 在 0.2.1-alpha.1 复核仍成立）**：两道官方闸——授权（renderSlot 只认本条目 children 声明，`renderer:332`）+ 声明唯一（children 声明遇已声明槽名必抛，`slots:193`；该槽已被官方 registerHeader 声明为 conversation.header 的 child，`ui-conversation:23073-23086`）⇒ 真机逐字 `slot "conversation.session.header" is already declared (by an entry in "conversation.header" (mf))`，**列条目注册整体失败、列体全空**。⇒ 出路不是「自绘一套看着像的」，而是**按官方复刻**（10-08 轮 `ColumnHeader`）：结构逐字照官方 `ConversationHeader`/`ConversationSessionHeader` 那棵树（9 个结构位 + 同组 role/aria）、**样式不自己写**（直接挂官方 CSS module 的哈希类名，前缀由 `officialCssPrefix` 运行时从 `<style data-plugin-css>` 反解 ⇒ 官方改哈希自动跟上；桌面 asar 0.2.0-rc.2 与 web 0.2.1-alpha.1 **前缀不同**，这条设计让两版都拿得到正确样式）、数据与文案照官方投影键与 zh 词典（拿不到就不渲染那块）、「对话/轨迹」页签**真的切官方视图**（读官方 `conversation.view` 注册表 + 经 `conversation.session` 的 `view` owner prop，组件身份按 viewId 缓存防重挂）；⑥ 右栏受官方布局所限（常态 300px～45%、中列保底 400px），3–4 列并排只在全屏下实用


## 48. **「提示词投递 = 纯文本」档发不完整：L1 判据已修，L2 待做**（2026-10-06 登记；2026-10-11 归因更正 + L1 修复）

### 现象（真机，非推测）

0.19.68 验收轮要「造一条真的 live job」来验 jobs chip。在真页面（web profile，deepseek）上
往列里的官方 composer 发一条指令，模型**始终没有起来** —— 轮次在**投递阶段**就失败了：

```
[webcode-driver:deepseek] prompt transport forced inline by settings (promptTransport=inline), chars=44202
[webcode-driver:deepseek] native composer write returned 44076/44202 chars — falling back to chunked write
[webcode-bridge] PROMPT_TRUNCATED — 一次性压缩重试（44202 → 36253 字符，目标 ≤ 42028）
[webcode-driver:deepseek] prompt transport forced inline by settings (promptTransport=inline), chars=36253
[webcode-driver:deepseek] native composer write returned 36127/36253 chars — falling back to chunked write
[webcode-bridge] turn failed with PROMPT_TRUNCATED — 保留发送游标，下一轮继续发增量
```

### 关键读数：丢的字符数是**常量 126**，不是长度上限

| 尝试 | 应写 | 回读 | 丢失 |
| --- | --- | --- | --- |
| 第一次 | 44,202 | 44,076 | **126** |
| 压缩重试后 | 36,253 | 36,127 | **126** |

两次的**差值逐字相同（126）** ⇒ 形状更像「写入通道恒丢一段固定长度」，
而不是「输入框到某个长度就截断」。`native composer write` 两次都如实报了
`falling back to chunked write`（说明原生单次写入没写全、走了分块），分块后仍丢同样的 126。

### 为什么 `inline` 档在 deepseek 上没有兜底

`SITE_COMPOSER_HARD_LIMIT` 目前**只有 kimi**：

```js
export const SITE_COMPOSER_HARD_LIMIT = Object.freeze({ kimi: 200_000 });
```

该表的设计意图正是「**即便用户选了纯文本，超过它也必须改走附件**」（因为纯文本在这一长度上
已被证明发不完整）。但 deepseek **不在表里** ⇒ `composerHardLimitFor('deepseek')` 返回 `null`
⇒ 不设底线 ⇒ 用户一旦选 `inline`，长会话就**没有任何机制**把它推向附件，只能在
`PROMPT_TRUNCATED` 上撞墙。全局 `promptTransport: inline` 下，**每一轮**都撞。

### 反证（同一轮，只改了这一个变量）

把投递形态临时切到 `attach`（插件默认值，`POST /__webcode/settings {promptTransport:'attach'}`）后
**同一轮立刻成功**：读数变成

```
attachTransport: {transport:'attach', reason:'over-limit', chars:44202, truncated:false, evidence:'text:webcode-context.md'}
```

模型随后真的回了 `mcp_action`、真的起了后台任务（独立旁证：任务管理器里的
`node -e setTimeout(()=>{},180000)` 进程），jobs chip 也如实报出
`1 个后台任务运行中`。⇒ **不是模型/协议的问题，是投递通道在 `inline` 档的问题**。

### 【历史记录】当时未修的理由（2026-10-06 的决策，**结论已在上文更新**）

> 📌 这一节记的是**当时**为什么没动手，保留用于追溯。**当前状态见本条目上方的
> 「当前状态」行**：候选 ② 已被真机实证采用（换行规范化误报），判据 L1 已修。
> 候选 ① 仍然**不做**（理由不变：会推翻用户的显式选择、且缺实测上限读数）。

两个修法方向，都动到**用户设置的语义**，不是纯内部重构：

1. **把 deepseek 写进 `SITE_COMPOSER_HARD_LIMIT`**（例如取实测能用的那一档）⇒ 用户选
   `inline` 也会被强制改走附件。代价：**用户的显式选择被推翻**，而这条表当初就是为「宁可
   可预期地改道、也不静默丢字符」而存在的——但要先有 deepseek 的**实测上限读数**才能填数，
   「没有读数的余量就是猜」（本仓库对 kimi 那条的同一纪律）。
2. **查清这 126 字符为何恒定丢失** ⇒ 更可能是 `fillComposer` 分块写入的真缺陷，修它比加阈值
   更治本，但需要额外取证（写不同长度、看丢的是头部还是尾部）。
   ⇒ **2026-10-11 已查清**：不是分块写入缺陷，而是 `textarea.value` 的换行规范化 + 判据比长度。

本轮**只做验收、不改行为**：临时切换的设置已逐字还原
（`promptTransport=inline`、`promptTransportBySite={"glm":"inline"}`，与验收前快照一致）。

### 一览表登记原文（2026-10-14 自一览表迁入，**逐字保留**）

> 这一段原先挤在**一览表的标题格**里（表格行最长 2375 字，读者先看到的那份反而最难读）。
> 搬迁时**一个字都没有改**：内容只是从表格挪到本条正文。原先为什么不直接删——它是一份
> **独立措辞的第二记录**，与本节正文的重合度实测只有 0～16%。

**「提示词投递 = 纯文本」档在长会话上必然发不完整（`PROMPT_TRUNCATED`）**（2026-10-06 登记；**2026-10-11 归因更正 + 真机实证**）——真机造 jobs 时撞到：用户设置 `promptTransport: inline`（全局），44,202 字符提示词灌进 deepseek 输入框，**两次尝试都恰好丢 126 个字符**（44,202→44,076；压缩重试后 36,253→36,127），`PROMPT_TRUNCATED` 回读校验如实拦下、**该轮直接失败**；同一轮把投递形态切到 `attach`（插件默认值）后立刻成功。⚠ **原登记把归因写成「更像写入通道丢一段固定前缀/后缀」——该归因已证伪**：2026-10-11 用真机 Chromium（HeadlessChrome/151）跑离线 textarea 探针，五项断言全部成立 —— CRLF 输入回读差值 **252 = 252**（等于 CRLF 对数）、LF 对照**零差**、CRLF→LF 规范化后**内容逐字相等**、**尾部保留**、且生产判据 `echoed.length < sent.length - 8` 确实会触发。**结论：丢的 126 个「字符」是 126 个 `\r\n` 被 `textarea.value` 按 HTML 规范规范化为 `\n`，正文内容零丢失；这是桥的判据误报，不是网页截断。** 旁证：本机 prompt-store 与事故同日的 4 个会话提示词文件 `CRLF` 计数**恰为 126**（`session-19e2fa47-…__deepseek.md`，2026/10/6 10:12:56），其 CRLF 区段起点前文正是 `Instructions from: AGENTS.md`，而本机 `AGENTS.md` 恰好 **126 行**（`core.autocrlf=true`）。**本轮已修（L1 编辑器层）**：新增纯函数 `composerEchoVerdict`，判据从「比长度」改成比**内容等价**，规范化白名单刻意极窄（只允许 `\r\n`→`\n`、**行尾**空白、NFC），**不允许**泛化 trim / 折叠中间空白；真正的截断（中间丢字 / 尾部截断 / **等长内容被替换**）依然被拦住。⑦ 条护栏 + 变异 M8–M10 全被抓（M8「退回只比长度」让 ①③④ 一起红）。**L2 提交层仍待做**：`composerCleared()` / `navigatedAway()` 只证明「消息已离开输入框」，**不证明**「提交的正文与输入等价」；证据不足时应记**不确定**。`SITE_COMPOSER_HARD_LIMIT` 仍只有 kimi: 200,000

## 49. **0.19.69 的 profile 安装与「重启 dsh web」在本机沙箱内无法执行**（2026-10-08 登记；2026-10-14 复核：本机「`~/.dsh` 整树只读」前提已不成立，仍欠重启 dsh web + 桌面端接入）

### 现象与读数

本轮发布链的每一步都跑了、也都复核了，**只有最后两步在本机做不了**：

| 步骤 | 结果 |
| --- | --- |
| git 提交 | ✅ `2b63492`（上一轮 10-08 首轮）+ `1ab845f`（本轮） |
| push GitHub | ✅ `05967a1..1ab845f  main -> main` |
| tag + Release | ✅ `v0.19.69`，资产 `dsh-webcode-bridge-0.19.69.tgz`（930,799 B） |
| CI / CodeQL | ✅ `1ab845f` 上两条都 success |
| npm registry | ✅ `latest = 0.19.69`（直连 registry 复核，非命令行打印） |
| **profile 安装** | ❌ `EPERM: operation not permitted, open '…\profiles\web\package.json.lock'` |
| **重启 dsh web** | ❌ 依赖上一步 |

### 根因（已取证，不是猜）

本沙箱把 `C:\Users\rsyhn\.dsh` **整棵树挂成只读**。写探针逐级实测：
`~/.dsh`、`~/.dsh/profiles`、`~/.dsh/profiles/web`、`…/web/node_modules`、`…/node_modules/dsh-webcode-bridge`
**全部 `Access denied`**（连建一个空文件都不行）。因此不是「插件装错了」，而是**这一层根本不可写**。

### 出路（用户侧，一条命令）

```powershell
cd D:\9_Code_Workspace\dsh-webcode-bridge\package\dsh-webcode-bridge
dsh plugin --profile web add .\dsh-webcode-bridge-0.19.69.tgz
# 然后**重启 dsh web**（装完不重启 = 等于没装）
```

### 顺带记下的两条本机环境事实（同族，会让下一个 AI 少踩）

1. **`sh.exe` / `bash.exe` 起不来**（msys `couldn't create signal pipe, Win32 error 5`，与 `ssh.exe` 同族）
   ⇒ **任何 git 钩子都无法执行**、`git commit` 直接失败。处理 = 手动跑钩子的脚本 + `git -c core.hooksPath=<空目录> commit`；**不是** `--no-verify`。
2. **`git push` 的 SSH 通道也坏**（同一故障）⇒ 改走 HTTPS + `http.sslBackend=openssl` + `gh auth token`
   （`schannel` 那条路报 `SEC_E_NO_CREDENTIALS`）。

### 为什么不在本轮「想办法绕过」

`~/.dsh` 只读是**环境边界**，不是本插件的缺陷；在只读层里强写（例如改 ACL、换 profile 根）会
制造「装上了但其实装在别处」的假象——那比「如实报告这一步没做」坏得多（本仓库对「不造假状态」
有成文纪律）。安装本身是可逆、幂等的一条命令，交给用户在正常环境执行即可。

### 2026-10-14 复核：**「沙箱只读」这个前提在本轮不成立**，但安装仍未全部完成

同族纪律照旧先写读数，再写结论：

| 项 | 读数 |
| --- | --- |
| `~/.dsh` 可写？ | **可写**。写探针文件成功；`~/.dsh/profiles/web/package.json.lock` 能创建 ⇒ **上文「整棵树只读」的现场已不存在** |
| `dsh plugin --profile web add` | ❌ 失败，但**原因与本插件无关**：`ERR_PNPM_FETCH_404 GET https://registry.npmjs.org/dsh-webview-clipboard: Not Found`（另 `dshmarket` 报 `UND_ERR_DESTROYED`），随后 dsh 进程 `Assertion failed: !(handle->flags & UV_HANDLE_CLOSING)` 退出（`-1073740791`）。⇒ **web profile 的依赖树里有不在 npm 上的包，这条通道目前跑不通**。⚠ **同日第二轮已定位并修复**：`dshmarket` **在** npm 上（`UND_ERR_DESTROYED` 是进程崩溃的连带现象，不是 404），真正不在 npm 上的只有 `dsh-webview-clipboard` / `dsh-vscode-file-links` **两个**；它们按设计只该在 `bundles` 里。删掉 `dependencies` 里那两行后同一条命令 **EXIT=0**。详见下方 §「根因更正」 |
| 失败是否损坏了 web profile？ | **没有**。逐项核对：声明仍 `0.19.75`、bundles 仍含本插件、`node_modules` 完整、`pnpm-lock.yaml` 与 `.modules.yaml` 都在、22 个已装插件都在、运行中进程 `ok=true`。失败发生在**解析依赖阶段** |
| `dsh plugin --profile headless add` | ✅ 一次通过：0.19.61 → **0.19.75**，声明 + `node_modules` + bundles 三处一致，逐字比对 **54/54** |
| web 的 `node_modules` | 本轮重打 tarball（为带上 `providers.js` 的注释）后，用 `install-profiles.mjs --profiles web` 刷到与工作树 **54/54** 逐字相同 |
| **重启 `dsh web`** | ❌ **仍未做**。运行中进程 `hash=7533ebdac0a8`，加载的是上一次构建 |
| **桌面端** | ❌ **仍完全未接**：`bundles` 里没有本插件；磁盘上只有一个被改名的目录 `dsh-webcode-bridge.bak-0.19.51`（版本 0.19.51）。⚠ **更正**：本条目上文与旧行曾写「desktop 声明与磁盘都没有」——**声明确实没有，但磁盘有一个改名目录**。将来接桌面时**重新装当前版本**，不要就地复活那个 0.19.51 目录 |

**仍欠的两步（都很具体）**：① **让 `dsh web` 跑起来**（「装完不重启 = 等于没装」）。
⚠ **2026-10-14 第二轮末尾复核：`dsh web` 实例当时已不存在**（3080 无监听、无 `node.exe` 进程），
所以这一步从「重启」变成「**重新启动**」；确定不是本轮改动造成的（`install-profiles.mjs`
不含任何 kill；安装只写 `node_modules`），但**原因未查明，不猜**。
装的内容已就位且**逐字校验过**：`web` 与 `headless` 两个 profile 的 `lib/`+`bin/` 与工作树
**54/54 逐字相同**（sha256 逐个比对）。
② 若要让 web 的 **pnpm 通道**恢复可用，得先处理 `dsh-webview-clipboard` / `dsh-vscode-file-links`
这两个不在 npm 上的依赖（它们不是本插件的依赖，但与它同装在一个 profile 里）。
⚠ **同日第二轮已处理**：这两项按设计只该在 `bundles`、不该在 `dependencies`，
删掉两行后 `dsh plugin --profile web add` **EXIT=0**（详见 §55「根因更正」）。
⚠ 上文曾把 `dshmarket` 也算进「不在 npm 上」——**读错了**，它在 npm 上。

**一条装机纪律（本轮实测新增）**：**同一个 tarball 路径被重新打包后，`node_modules` 会与它脱节。**
本轮为带上注释重打了 `dsh-webcode-bridge-0.19.75.tgz`，而 web 的声明指向的**正是这个路径**
⇒ 声明没变、内容变了、`node_modules` 里还是旧字节（`verify-pack` 报 `62/62`，但逐文件比对报
`providers.js` 不同）。修法是 `node scripts/install-profiles.mjs --profiles web`。
⚠ 该脚本**只写 `node_modules`、不改声明**（见其文件头），所以两个动作都要做：
**声明走 pnpm 通道，内容走它**。

### 一览表登记原文（2026-10-14 自一览表迁入，**逐字保留**）

> 这一段原先挤在**一览表的标题格**里（表格行最长 2375 字，读者先看到的那份反而最难读）。
> 搬迁时**一个字都没有改**：内容只是从表格挪到本条正文。原先为什么不直接删——它是一份
> **独立措辞的第二记录**，与本节正文的重合度实测只有 0～16%。

**0.19.69 的 profile 安装与「重启 dsh web」在本机沙箱内无法执行**（2026-10-08 登记，**等用户在正常环境补做**）——本轮发布链其余各步全部完成并已复核：git 提交 `2b63492` + `1ab845f`、push（`05967a1..1ab845f`，走 HTTPS + `http.sslBackend=openssl`）、tag `v0.19.69`、GitHub Release 带资产 `dsh-webcode-bridge-0.19.69.tgz`（930,799 B）、CI 与 CodeQL success、npm `latest = 0.19.69`（`dist.shasum a6f8b8459dff…` 与本地 tarball 逐字节同源）。**卡住的是最后一步**：`~/.dsh` 整棵树在本沙箱内**只读**（写探针文件即 `Access denied`），`dsh plugin --profile web add <tgz>` 报 `EPERM: operation not permitted, open …\profiles\web\package.json.lock`。⇒ 用户须在正常环境里 `dsh plugin --profile web add .\dsh-webcode-bridge-0.19.69.tgz` 并**重启 dsh web**（「装完不重启 = 等于没装」）。⚠ 注意 #45 同族风险：桌面端是**另一条**通道（`dsh` CLI 拒绝管理 desktop profile），声明与磁盘一致要完全退出桌面端后用桌面端自己的 carrier。

## 48b. **「提示词投递 = 纯文本」档发不完整：归因已更正为「换行规范化误报」**（2026-10-11 更新）

> 原登记（2026-10-06）的标题与归因是「像写入通道丢一段固定前缀/后缀」。**该归因已证伪。**
> 本条目保留原始读数，只更正归因与状态。
>
> 📌 **两节的关系**：上面 `## 48.` 是 2026-10-06 的原登记（当时的现象、读数与两个候选修法），
> 本节是 2026-10-11 的**归因更正与判据修复**。**结论以本节为准。**
> 编号说明：2026-10-11 追加时误写成第二个 `## 48.`，于是本文件曾有两个不同的 `## 48.` 标题；
> 2026-10-14 改为 `48b.`，并给 `check-long-term-issues.mjs` 补上**重号判据**
> （此前它用集合比对，看不见重号：实测报「正文条目 55 个」而不同号只有 54 个）。

### 现象（真机，非推测）——读数不变

0.19.68 验收轮在真页面（web profile，deepseek）发一条指令，轮次在**投递阶段**失败：

```
[webcode-driver:deepseek] native composer write returned 44076/44202 chars — falling back to chunked write
[webcode-bridge] PROMPT_TRUNCATED — 一次性压缩重试（44202 → 36253 字符，目标 ≤ 42028）
[webcode-driver:deepseek] native composer write returned 36127/36253 chars — falling back to chunked write
```

| 尝试 | 应写 | 回读 | 丢失 |
| --- | --- | --- | --- |
| 第一次 | 44,202 | 44,076 | **126** |
| 压缩重试后 | 36,253 | 36,127 | **126** |

### 归因更正：丢的是 126 个 `\r\n`，正文零丢失（2026-10-11 真机实证）

**离线 textarea 探针在真实 Chromium（HeadlessChrome/151）上跑通**，五项断言全部成立：

| 断言 | 读数 |
| --- | --- |
| CRLF 输入的回读差值 = CRLF 对数 | **252 = 252** |
| LF 对照 | **差值 0** |
| CRLF→LF 规范化后内容 | **逐字相等** |
| 尾部标记 | **保留** |
| 生产判据 `echoed.length < sent.length - 8` | **会触发**（即误报） |

⇒ **`textarea.value` 按 HTML 规范把 `\r\n` 规范化为 `\n`**。桥拿**长度**当**内容完整性**的
代理，而长度在不同换行口径下本就不可比 ⇒ 报 `PROMPT_TRUNCATED`。

**旁证（本机落盘，与事故同日）**：4 个 `~/.dsh/webcode/sessions/session-*__deepseek.md`
的 `CRLF` 计数**恰为 126**（`session-19e2fa47-…`，2026/10/6 10:12:56）；其 CRLF 区段起点
前文正是 `Instructions from: AGENTS.md`；本机 `AGENTS.md` 恰好 **126 行**（`core.autocrlf=true`）。

**为什么「126 是常量」这个观察本身就指向换行**：`AGENTS.md` 的行数是常量，
所以它贡献的 CRLF 数也是常量——与「写入通道丢固定段」在读数上无法区分，
这正是原归因走偏的原因。

> ⚠ **当前状态（以本行为准，此前段落的「仍未修」是历史记录）**：
> 归因**已实证**（真机 Chromium + 落盘旁证）；判据的 **L1 编辑器层已在 0.19.71 修复**；
> **L2 提交层仍待做**（见下）。若本条目其余段落与本行冲突，以本行为准。

### 判据修复状态

- ~~`browser-driver.js:3528` 仍按**长度**比较~~ ⇒ **已修（L1，见下）**。
- ~~修法分两层~~ ⇒ **L1 已落地；L2 仍待做**。

> 📌 **历史记录说明**：本节以下内容按「先写当时结论、再写后续修复」的顺序保留，
> 便于追溯判断过程。**判断当前状态请看上面的「当前状态」行**，不要只看某一段的
> 局部措辞——曾有审查者因为旧段落的「仍未修」与后文的「已修」并存而难以判断结论。

#### L1 编辑器层：已修（0.19.71）

新增纯函数 **`composerEchoVerdict`**（`lib/browser-driver.js`），把判据从「比长度」
改成比**内容等价**。规范化白名单**刻意极窄**：

| 允许 | 理由 |
| --- | --- |
| `\r\n` → `\n`（含孤立 `\r`） | 浏览器对 textarea 的既定行为，就是本次误报的根因 |
| **行尾**空白差异 | 富文本编辑器会吞掉 |
| NFC 归一化 | 某些编辑器会重排组合字符 |

**不允许**：泛化 trim / 折叠中间空白 / 忽略缩进 / 忽略大小写 —— 那些会掩盖真正
的正文损坏，而这条判据存在的全部理由就是不让半截正文被当成成功。

**七类用例（`test/composer-write.test.mjs` ①–⑦）**：CRLF 通过 / LF 对照零差 /
中间丢字失败 / 尾部截断失败 / **等长内容被替换失败**（这条专门证明只比长度不够）/
只允许行尾空白差异（中间空白差异必须失败）/ 读不到回读时不断言截断。

**变异测试 M8–M10 全部被抓**：M8「退回只比长度」让 ①（126 误报本身）与 ③④
一起变红 —— 这正是修复前那个真实缺陷会复发的形式。

#### L2 提交层：**仍待做**（本条**不因 L1 通过而关闭**）

L1 验证的是「输入框**回读内容**与预期内容等价」。它**不等价于**「网页**最终提交的
消息正文**与预期内容等价」——两者是不同层次的断言。因此本条必须**继续留在待办**里。

复审要求的状态划分（**采纳**）：

| 状态 | 含义 | 当前能否判定 |
| --- | --- | --- |
| 输入框回读等价 | 编辑器层校验通过 | **能**（L1，`composerEchoVerdict`） |
| 观察到提交相关页面状态变化 | 提交有证据（输入框清空 / 地址栏变化） | 能观察到**现象**，但需结合具体页面行为判断 |
| 缺乏提交内容证据 | **提交内容等价性未知** | **不能**记成「已确认成功」——必须记**不确定** |

发送确认（`browser-driver.js` 的 `composerCleared()` / `navigatedAway()`）只覆盖
第二行（「消息已离开输入框」），**不覆盖**第三行。需与运行控制（取消/暂停）一起设计，
因为「已提交但状态未知」正是中断路径必须能表达的东西。

### 判据材料存放

`.tmp/evidence/crlf-chromium.json`（真机读数）、`textarea-crlf-probe.html`（离线探针，
可直接用浏览器打开；其断言曾把期望值写成 `N` 而非 `inputCRLF`，导致 `allAssertionsPass`
恒假——**已修**，见该文件内注释）。

## 50. **账号锁接管路径非原子**（2026-10-11 登记；**同日已完全修复**）

### 缺陷（实测，非推测）

`acquireBridgeLock` 的接管分支（`bridge-lock.js:298-312`）是
「**读 → 判 → 非独占 `writeFileSync` 覆写**」，而正常首建路径用的是 `flag:'wx'`
（**那条是对的**）。⇒ 盘上留有**陈旧锁**时（强杀/崩溃/重启的常见后果，正是 0.19.22
要解决的场景），多个进程可全部判定「可接管」并**全部返回 `ok:true`** —— 破坏
用户准则「同一账号不能同时桥接运行」（文件头已记该失败形态：互相杀浏览器、
两条用户消息交错污染同一网页会话）。

### 实测读数

| 场景 | 进程 | 轮数 | 多持轮数 |
| --- | --- | --- | --- |
| `fresh`（盘上无锁文件） | 2 | 20 | **0** ← `wx` 正确 |
| `stale`（盘上有死锁） | 2 | 20 | **20** |
| `stale`，屏障同步 | 4 | 8 | **8**（每轮 4 个进程**全部** `ok`） |

### 触发窗口须如实标定（不得夸大成高频）

| 条件 | 多持 |
| --- | --- |
| 屏障同步（等同一时刻发令） | 8/8、8/8、20/20 |
| **无屏障**（自然调度，错峰 0–1000ms） | **0/84** |

单次接管全程实测：min **2.041ms** / median **2.538ms** / max **4.159ms**。

⇒ **定性**：真实竞态缺陷、破坏核心互斥不变量，**应优先修**；
但**当前证据不支持**称其为高频故障，**触发率也尚未从生产数据估计**
（上述试验不是生产启动事件的随机抽样，启动时序/锁残留比例/热重载/进程数都会改变结果）。

### 同日修复：判据层（0.19.71）

`decideBridgeLock` 原实现有个与注释**不符**的分支：`safeAlive` 已明确返回 `true`
之后，代码**仍继续往下走**并在锁过期时放行 —— 于是「真跑了 12 小时以上的桥」会被
第二个实例抢走锁。修法：

1. **明确存活 ⇒ 一律 `held`**，锁龄**不再**构成放行理由；
2. 时间上限**降级为**「仅当存活判据缺席时的有界兜底」（保住 0.19.22 修掉的
   「自己的死锁把自己挡 12 小时」不复发）；
3. PID 复用（原持有者已消失、pid 被无关活进程占用）的出口显式标为
   **`recoverable: true`** —— 不永久锁死，也**不**无声放行。

**护栏**：新增 ①e2–①e6（含「isAlive 抛异常 ≠ 持有者已死」「无 isAlive + 过期仍有界放行」）。
**变异测试 M1–M4 全部被抓**（退回活进程被锁龄放行 / 异常当死亡 / 去掉 `recoverable` /
去掉无判据兜底 ⇒ 各 `fail 2–3`）。回归：`bridge-lock.test.mjs` **25/25**。

### 原子层修复（同日完成）

用**同一个固定交错**（t1 A 读到陈旧锁并判定可接管 → t2 B 完成接管装上活锁 → t3 A 恢复并执行接管）
评测五个协议，结果：

| 协议 | 双持 | 说明 |
| --- | --- | --- |
| P1 原实现（非独占写） | **是** | B 被静默覆盖 |
| P2 `rename` aside + `wx` | **是** | **A 移走 B 的活锁**（rename 按**路径**而非**身份**操作，是 ABA，不是 CAS） |
| P3 天真 `mkdir` 目录锁（回收 = rmdir + mkdir） | **是** | **只修首次获取；回收仍删掉新持有者** |
| P4b `rename` + 移动后校验身份 + 非覆盖还原 | 否 | `final_on_disk: "B"` |
| **P5 `mkdir` 过渡互斥 + 临界区内重检** | 否 | **← 已落地为生产实现** |

> ⚠ **教训（写给下一个改锁的人）**：把 `rename aside` 换成 `mkdir` **并不能**自动解决
> 陈旧锁回收的竞态 —— P3 与 P2 同样双持。修复必须让接管动作**绑定被检查的那一份锁**
> （身份校验或临界区重检），而不是只换一个"看似原子"的原语。
> 另：「原型 0/N 多持」**不构成安全证明**，只说明**该交错**未触发。

**落地形态（P5）**：

1. 新增**过渡互斥** `webcode-bridge.lock.guard.d`（`mkdir` 原子原语，与锁文件同级）；
2. **所有对锁文件的改动**（建立 / 回收 / 释放）都在该临界区内发生；
3. 临界区内**重读锁文件并重新裁决** —— 外面那次 `decideBridgeLock` 只作**快速路径**，
   **不作权威判据**（从它到临界区之间，别的进程可能已经把陈旧锁接管走了）；
4. 守卫本身**只删自己的**（按 `owner.json` 的 pid 核验），被别人回收过又重建时**绝不删**；
5. 拿不到守卫时**绝不改动锁文件**：acquire 返回 `transition-guard-busy` 明确拒绝
   （误拒可接受，误放不可接受），release 放弃本次释放（锁留给「持有者已死」判据收拾）。

**守卫的过期界为什么可以远紧于 12 小时**：临界区内只有几次同步文件操作
（无网络 / 无浏览器 / 无等待），实测**毫秒级**；因此 15 秒是三个数量级以上的余量，
「持有者真跑了 15 秒」在物理上不可能 ⇒ 回收判据成立。这正是它与锁文件那条 12 小时
本质不同之处（12 小时无法区分「真跑了很久」与「pid 被复用」，见 §3.6）。

回收守卫用 `rename` 原子认领 + **认领后复核年龄**（认领到的若是**新的**守卫就原样放回，
按竞争处理）—— 这是 P2 那条 ABA 教训在守卫这一层的应用。

**修复前后多进程实测对比**：

| 场景 | 修复前 | 修复后 |
| --- | --- | --- |
| `stale`，2 进程 × 12 轮 | **20/20 多持** | **0 多持**（每轮恰好 1 个赢家） |
| `stale`，4 进程 × 8 轮 | **8/8 多持**（每轮 4 个全 `ok`） | **0 多持**（每轮恰好 1 个赢家） |
| `fresh`，2 进程 × 12 轮 | 0 多持 | 0 多持（无退化） |

**护栏**：⑧/⑧b 是**真多进程**竞争测试（子进程拿到锁后**保持存活**，排除「赢家已死」
造成的人为假象）；⑨ 钉守卫的陈旧回收与「只删自己的」。`bridge-lock.test.mjs` **29/29**。
**变异测试 M1–M7 全部被抓**，其中 **M5「摘掉过渡互斥」直接让 ⑧ 变红** ⇒ 该护栏真实承载修复
（不是装饰）。

**平台语义（Windows 实测，实现时必须区分）**：

| 操作 | 结果 |
| --- | --- |
| `rename` 覆盖**已存在**目标 | **成功并静默覆盖** |
| `rename` 源不存在 | `ENOENT` |
| `rename` 目标**被打开读取** | **`EPERM`** |
| `wx` 落到已存在文件 | `EEXIST` |

⇒ `EPERM`（目标被占用 = 进程性失败）与 `ENOENT`（输了竞争）**必须分开处置**，
不能一并当「拿到锁」。

**验收条件（采纳审阅措辞，已满足）**：PID 复用不得导致永久拒绝；过期锁恢复必须有界；
**任何恢复路径都不得让两个进程同时成功取得同一账号的锁**；无法可靠证明旧持有者已停止时，
应**显式呈现不确定状态**，而不是用身份猜测代替互斥保证。

### 0.19.72：守卫回收的存活判据（复审指出的真漏洞）

**复审指出的问题**：0.19.71 的守卫回收**只看 `mtime` 超过 15 秒**。设计理由
「临界区只有毫秒级同步文件操作」是**概率论证，不是不变量**——进程可以被暂停
（调试器断点、系统休眠、GC 停顿、文件系统异常）超过 15 秒而**仍然活着**。

**故障注入已复现**（`.tmp/lockrace/guard-pause-injection.mjs`）：把守卫目录的 mtime
改老、`owner.json` 里保留一个**确定存活**的 pid，然后让 B 走完整 acquire ——
读数 `acquiredGuardWhileAAlive: true` ⇒ **B 抢走了活持有者的守卫**，两个进程都认为
自己持有。这与我在**判据层刚修完**的「活进程不得被锁龄放行」是**同一个错误**，
我在守卫层又犯了一遍。

**修法（与锁文件判据同构的三态）**：

| 持有者存活判定 | 行为 |
| --- | --- |
| 明确**存活** | **绝不回收**，无论多老（宁可超时拒绝）—— 它可能只是被暂停了 |
| 明确**死亡** | 回收（这是唯一能证明安全的情形） |
| 标记缺失 / 损坏 / 判据给不出结论 | 仅用**显著放宽**的年龄兜底（`max(4×stale, stale+60s)`），且**留痕写明「这是猜测」+ 后果** |

**同时加固释放判据（复审第 2 点）**：原实现只比 `owner.pid`，而 pid 会被复用 ⇒
旧持有者在「守卫已被回收、新持有者已重建」后恢复执行，可能**误删新持有者的守卫**。
现在判据是 **pid + `startedAt`**（与 `decideBridgeLock` 的 `previous-incarnation` 同一套
身份语义）；标记**缺失/损坏**时按「可能是自己写坏的」删除并留痕——因为
**一个不可删除的空守卫会挡住所有人**，那比误删更糟，且它不可能是「别人的守卫」
（别人建立时会写自己的标记）。

**护栏**：⑨b（活持有者再老也不回收）、⑨c（已死可回收）、⑨d（判据失效只用放宽兜底
且留痕）、⑨e（标记损坏可删且留痕）、⑨f（同 pid 不同化身不得删）、⑨g（回收重建后
旧持有者不得删新守卫）。**变异测试 M11–M14 全部被抓**（退回只认 mtime / 把活当死 /
去掉身份校验 / 去掉放宽兜底）。`bridge-lock.test.mjs` **35/35**。

**已知边界（未验，不声称已覆盖）**：
- 非 Windows 平台未实测（`mkdir` 的原子语义在两平台都成立，但错误码分支未逐条验证）。
- 真实「两个桥互相杀浏览器」的**端到端**复现未做 —— 已证明的是**协议不再允许**该状态。
- 放宽兜底仍是**猜测**：极端情况下（标记坏 + 持有者恰好暂停超过 `4×stale`）
  双持仍可能。此路径已尽量收窄（需标记缺失/损坏/判据失效**三者之一**）并强制留痕，
  但**不是数学意义上的无条件互斥**。

### 判据材料存放

`.tmp/lockrace/protocol-aba.mjs`（P1–P4）、`.tmp/lockrace/protocol-aba2.mjs`（P4b/P5）、
`.tmp/lockrace/aba2.mjs`（ABA 确定性交错）、`.tmp/lockrace/rename-semantics.mjs`（平台语义）、
`.tmp/lockrace/mutation-lock.mjs`（判据层变异）、`.tmp/lockrace/mutation-guard.mjs`（守卫层变异）、
`.tmp/lockrace/verify-fix.mjs`（修复后多进程对比）。

---

### 一览表登记原文（2026-10-14 自一览表迁入，**逐字保留**）

> 这一段原先挤在**一览表的标题格**里（表格行最长 2375 字，读者先看到的那份反而最难读）。
> 搬迁时**一个字都没有改**：内容只是从表格挪到本条正文。原先为什么不直接删——它是一份
> **独立措辞的第二记录**，与本节正文的重合度实测只有 0～16%。

**账号锁接管路径非原子：陈旧锁可被多个进程同时「接管」**（2026-10-11 登记，**同日完全修复 0.19.71**）——`acquireBridgeLock` 的接管分支是「读 → 判 → **非独占** `writeFileSync` 覆写」，而正常首建路径用的是 `flag:'wx'`（那条是对的）。⇒ 盘上留有陈旧锁时（强杀/崩溃/重启的常见后果，正是 0.19.22 要解决的场景），多个进程可全部判定可接管并**全部返回 `ok:true`**，破坏「同一账号不得同时桥接」这条用户准则。**实测**：`fresh`（无锁文件）**0/20** 多持；`stale`（盘上有死锁）**20/20** 多持；屏障同步 4 进程 ×8 轮**每轮 4 个进程全 `ok`**。**触发窗口须如实标定**：无屏障自然调度 **0/84**、单次接管全程仅 **2.0–4.2ms** ⇒ 真实竞态缺陷，但**不是高频故障**，且触发率**尚未**从生产数据估计（该试验不是生产启动事件的随机抽样）。**修复（同日完成，两层）**：① **判据层** —— `decideBridgeLock` 加「明确存活 ⇒ 一律 `held`，锁龄不再构成放行理由」，时间上限**降级为仅当存活判据缺席时的有界兜底**，并把 PID 复用出口显式标为 `recoverable`；② **原子层** —— 新增**过渡互斥**（`webcode-bridge.lock.guard.d`，`mkdir` 原子原语），**所有对锁文件的改动（建立/回收/释放）都在临界区内**，且临界区内**重读并重新裁决**（外面那次读只作快速路径，不作权威判据）。**修复后多进程实测：`stale` 2×12 轮与 4×8 轮均 0 多持、每轮恰好 1 个赢家**；`fresh` 无退化。**护栏**：新增 ①e2–①e6、⑤b、**⑧/⑧b（真多进程竞争）**、⑨（守卫回收与只删自己的）⇒ `bridge-lock.test.mjs` **29/29**；**变异测试 M1–M7 全部被抓**（其中 M5「摘掉过渡互斥」直接让 ⑧ 变红 ⇒ 该护栏真实承载修复）。**三个被证伪的候选协议（教训，写给下一个改锁的人）**：`rename` aside 是**按路径**而非**按身份**操作 ⇒ 会移走别人刚建立的**活锁**（ABA；实测 A 移走 `B-LIVE`，两进程同时认为自己持有）；天真的「`mkdir` 当锁 + `rmdir` 回收」**只修首次获取、回收仍删掉新持有者**；非独占覆写则直接静默覆盖。⇒ **「原型 0/N 多持」不构成安全证明**，只说明**该交错**未触发。**平台语义（Windows 实测）**：`rename` 覆盖已存在目标**成功且静默覆盖**、源不存在 `ENOENT`、**目标被打开读取 `EPERM`**、`wx` 落已存在 `EEXIST` ⇒ `EPERM`（进程性失败）与 `ENOENT`（输竞争）**不能一并当「拿到锁」**。**0.19.73（复审三进程窗口，已修复）**：0.19.72 的顺序是**先 rename 移走、后查存活** —— 移走期间路径不存在，第三个进程 C 可趁空档 mkdir 成功，而 A **仍活着、仍在临界区**。确定性注入：guardPathExistsAfterRename:false → C_acquiredInWindow:true → B_putBackSucceeded:false ⇒ A 与 C 同时持有、A 的守卫被永久遗弃。**这不是年龄兜底那类风险**（B 的判断本身正确）。修法 = **先验证后动手**：存活判定排在任何移走之前；认领后复核身份防 ABA；放不回也不继续。护栏 ⑨b2/⑨c2/⑨c3 + 变异 M15–M17 全被抓。**\n\n**已知边界（0.19.72 更新）**：初版（0.19.71）的守卫回收**只看 mtime**，复审指出「通常几毫秒」是概率论证而非不变量——进程可被暂停（调试器/休眠/GC 停顿）超过 15 秒而**仍然活着**。**故障注入已复现**：mtime 改老 + `owner.json` 保留**确定存活**的 pid ⇒ 调用方照样回收成功（`acquiredGuardWhileAAlive: true`），两个进程都认为自己持有守卫。**0.19.72 已修**：回收改成与锁文件同构的三态（明确存活 ⇒ **绝不回收**；明确死亡 ⇒ 回收；判据给不出结论 ⇒ 仅用**显著放宽**的年龄兜底且**留痕说明是猜测**）；释放判据也从「只认 pid」加固为「pid + `startedAt`」（防 pid 复用误删别人的守卫），并明确「标记缺失/损坏 ⇒ 按可能是自己写坏的删除」（不可删除的空守卫会挡住所有人）。护栏 ⑨b–⑨g + 变异 M11–M14 全被抓。**未验**：非 Windows；真实「两个桥互相杀浏览器」的端到端复现（已证明的是**协议不再允许**该状态）

## 51. **适配器看门狗的两个既有缺陷：相位被冻结 + deadline 锚错起点**（2026-10-11 登记，**同日修复 0.19.74**）

> 本条回应的是 GitHub [Issue #1](https://github.com/RSLN-creator/dsh-web-bridge/issues/1)
> 报错原文里的**自相矛盾**：「判定相位=网页还没开口且驱动不在忙」+「最近驱动活动时间
> 2s 前」+「页面已有 2172 字回复未回传」。三者并排读起来不可能同时成立——本条把
> 「为什么它们能同时被印出来」追到了两个**独立的**既有缺陷。

### 缺陷 A：相位在**第一次**判完就冻结整轮 ⇒ 首字节宽限在生产路径上从未生效

`nextWithIdle()` 第一次执行发生在 executor 微任务**之前**（`relay.submit` 只入队，
executor 由 `lib/relay.js` 的 `Promise.resolve().then(cfg.executor)` 异步起跑），
而驱动的 `busy = true` 写在 `runTurn` **内部**——**晚于**第一次判相位。旧实现把
`idleDecision()` 的结果一次性算死（`arm(reject, windowMs, phase)`），于是：

- 第一次（也是唯一一次，因为全程无事件）读到的 `busy` 恒为 `false`
  ⇒ 相位恒判成「网页还没开口且驱动不在忙」⇒ `idleFirstByteMultiplier` 这一档
  **永远轮不到**；
- 而 `idleScene()` 在开火那一刻又去读**新鲜**的 `lastActivityAt` / `domReplyChars`
  ⇒ 报错里出现「冻结的相位」与「新鲜的现场」并排。

**既有护栏 ① 为什么没抓到**：它用静态桩，驱动**从未被调用**就报 `busy:true`——
复现不出生产时序。这是本项目记过多次的「判据在、接线没接上」的又一例。

### 缺陷 B：`idleDeadline` 锚在 `submitAtReal` ⇒ 总时长上限冒充静默上限

函数文档与 `index.js` 上方注释一直承诺「自上次收到任何 delta/think/image 起超过
N 秒」，而实现是 `submitAtReal + pre + windowMs`（**整轮固定、与事件无关**）。
后果：**任何一轮只要墙钟超过窗口，即使每一拍都在正常交付增量，下一拍也当场判死**。

**实测读数**（`.tmp/probe-deadline-origin.mjs`，窗口压到 1300ms、每 150ms 一个 delta）：
修前 **1315ms 处判死**，而那时已收到 `chunk0…chunk7`，报错却写「超过 1s 没有任何新内容」。
真机尺度 = 单个模型调用超过 120s 即被腰斩，**哪怕正文一直在流**——与 README 宣称的
「DeepSeek 可整天长跑」直接冲突。**该缺陷在 `471efcd` 上同样复现**（先 stash 复核过）。

### 修法（0.19.74）

1. 相位与窗口**每一拍重算**（`arm(reject)` 内调 `idleDecision()`），不再冻结；
2. `idleDeadline` 起点取 `max(投放时刻, 上一次事件时刻)`——**静默**上限，
   真卡死时 `lastEventAt` 停在最后一次事件，与旧实现同源，安全线不失守；
3. 文案改「桥侧已 Ns 没有从网页收到任何新事件」（旧文案替网页侧下了结论，
   而本看门狗量的是适配器流）；相位文案改「驱动**自报**不在忙」。

### 护栏与变异

`test/watchdog-first-byte.test.mjs` ⑧（生产时序相位）、⑨（持续事件不得判死）、
⑨b（**反向安全线**：事件真停了仍须在一个窗口内判死 ⇒ 改起点 ≠ 取消看门狗）、
⑩（文案不得替网页侧断言）。**变异 M1/M2/M3 全部被抓**，且各自被对应护栏抓住
（M1→⑧、M2→⑨、M3→⑩）。变异脚本 `.tmp/mutation-watchdog.mjs`。

⚠ 诚实记录：该脚本 v1 在 CRLF 仓库里用 `\n` 做字面替换，**0/3 命中**却把结果记成
「ESCAPED」——那是 harness 自己的假结论。v2 改为「先统一行尾 + 断言真的改动了 N 处 +
变异体必须过 `--check`」，不容许把「没改成功」读成「护栏逃逸」。

### 仍未做

- 真实网页端的长轮次（>120s 单轮）复现未做——本条已用离线注入证明判据与起点，未跑真机长轮。
- `idleFirstByteMultiplier` 生效后的真机首字节耗时分布未采集。

---

### 一览表登记原文（2026-10-14 自一览表迁入，**逐字保留**）

> 这一段原先挤在**一览表的标题格**里（表格行最长 2375 字，读者先看到的那份反而最难读）。
> 搬迁时**一个字都没有改**：内容只是从表格挪到本条正文。原先为什么不直接删——它是一份
> **独立措辞的第二记录**，与本节正文的重合度实测只有 0～16%。

**适配器看门狗的两个既有缺陷**（2026-10-11 登记，**同日修复 0.19.74**）——回应 GitHub Issue #1 报错原文的自相矛盾（「驱动不在忙」+「最近驱动活动 2s 前」+「页面已有 2172 字回复未回传」）。**A：相位被冻结整轮** —— `nextWithIdle()` 首次执行在 executor 微任务**之前**，而驱动的 `busy = true` 在 `runTurn` 内部（更晚）⇒ 第一次读到的 `busy` 恒 false，相位恒判「网页还没开口且驱动不在忙」，`idleFirstByteMultiplier` **在生产路径上从未生效**；而 `idleScene()` 开火时读的是**新鲜**读数 ⇒ 冻结相位与新鲜现场被并排印出。既有护栏 ① 用静态桩（驱动从未被调用就报 busy）复现不出该时序。**B：`idleDeadline` 锚在 `submitAtReal`** —— 文档承诺「自上次事件起 N 秒」，实现却是整轮固定 ⇒ 是**总时长上限**冒充静默上限。实测（窗口 1300ms、每 150ms 一个 delta）：修前 **1315ms 处判死**，而那时已收到 `chunk0…chunk7`；该缺陷在 `471efcd` 上同样复现（stash 复核过）。**修法**：相位每拍重算 + 起点取 `max(投放时刻, 上次事件)` + 文案改「桥侧已 Ns 没有从网页收到任何新事件」/「驱动**自报**不在忙」。护栏 ⑧/⑨/⑨b（反向安全线：事件真停了仍须判死）/⑩；变异 M1/M2/M3 全部被抓且各被对应护栏抓住。**未做**：真机长轮次（>120s 单轮）复现、首字节耗时分布采集。

## 52. **`TOOL_CALL_UNPARSED` 残余：部分丢失的调用被静默丢弃**（2026-10-11 登记，**同日修复 0.19.74**）

> 这是 #25 台账里「若要修」第 2 条点名的形态：*「现有 mismatch 配对只覆盖
> 「流式块 ↔ 权威调用」同名配对，**不覆盖「流式丢块」**」*。本条把它量出来并收口。

### 缺陷（实测，非推测）

两个恢复调用点（`lib/index.js` 的 `withheld > 0 && !calls.length`）只在
「**一条调用都没解析出来**」时运行。于是：

> 一轮回复里有 **3 条调用** → 主解析拿到 2 条、丢 1 条
> ⇒ 恢复层不跑（`calls.length > 0`）、UNPARSED 提示不发（同上）
> ⇒ **那条调用凭空消失，用户与模型都收不到任何提示**（静默丢步骤）

**实测**（`.tmp/probe-partial-loss.mjs`）：修前派发 **2/3** 且正文零提示；修后 3/3。

### 修法：**减法**，不是追加

把门放宽成 `valid.length` 后**不能直接追加** `recoverUnparsedCalls` 的结果：它读的是
DSML `<invoke>` 骨架，对主解析**已经拿到**的调用同样会返回一份。实测
（`.tmp/probe-dedup2.mjs` 用例 A/D）：纯 DSML 文本下主解析得到 `read+glob`，
恢复层**也**返回 `read+glob` ⇒ 直接追加会**重复派发同一个工具**。

因此新增纯函数 `callsLostFromParse(recovered, parsed)`：按「**工具名 + 规范化参数**」
做**可消耗**配对（同名多调用按出现序一一抵消，与既有 `nameCounters` 配对口径同源），
只留下主解析没覆盖到的。

### 红线不放宽

只走既有白名单只读工具（`read`/`glob`/`grep`）——**副作用类工具一条都进不来**，
与 0.16.12 逐字相同；护栏 ④ 钉住「缺 name 且参数指向写类 ⇒ 不得恢复派发」。

### 护栏与变异

`test/partial-call-loss.test.mjs` 9 项：① 部分丢失被找回、② **反向安全线**（纯 DSML
两条完整调用必须**恰好各派发一次**，不得被恢复层复制）、③ 零调用不得凭空造、
④ 写类红线、⑤/⑤b/⑤c/⑤d/⑤e 纯函数配对口径。
**变异 P1（门退回旧行为）/P2（减法破坏成直接追加）/P3（只比名字）全部被抓**。

⚠ 诚实记录两个自己踩的坑：
- 首版把 `withheld` 用在了**声明之前**（它是本块之后的 `const`）⇒ 直接抛 TDZ
  `Cannot access 'withheld' before initialization`，由探针当场抓到；
- 首版 ⑤ 写的是 `parsed=[a.md]`、`recovered=[a.md, b.md]`——该形态下「只比名字」
  **恰好也得到 1 条**，分辨不出两种判据，**P3 因此逃逸**；改写 ⑤ 为
  `parsed=[a.md]`、`recovered=[b.md]` 后 P3 才变红。

### 仍未做

- 真机长跑里该形态的**发生率**未从生产数据估计。
- 断流**真截断**（参数 JSON 半截、不可恢复）仍只能靠提示让模型重发——本条不动它。

---

### 一览表登记原文（2026-10-14 自一览表迁入，**逐字保留**）

> 这一段原先挤在**一览表的标题格**里（表格行最长 2375 字，读者先看到的那份反而最难读）。
> 搬迁时**一个字都没有改**：内容只是从表格挪到本条正文。原先为什么不直接删——它是一份
> **独立措辞的第二记录**，与本节正文的重合度实测只有 0～16%。

**`TOOL_CALL_UNPARSED` 残余：部分丢失的调用被静默丢弃**（2026-10-11 登记，**同日修复 0.19.74**）——#25「若要修」第 2 条点名的形态（现有 mismatch 配对不覆盖「流式丢块」）。两个恢复点的门是 `withheld > 0 && !calls.length`，只在**一条都没解析出来**时跑 ⇒ 一轮 3 条调用、解析出 2 条、丢 1 条时，既不复恢复也不发 UNPARSED 提示，**静默丢步骤**。实测（`.tmp/probe-partial-loss.mjs`）：修前派发 **2/3** 且正文零提示；修后 3/3。**修法是减法不是追加**：`recoverUnparsedCalls` 读 DSML `<invoke>` 骨架，对主解析已拿到的调用**也会**返回一份（实测纯 DSML 下主解析 `read+glob`、恢复层同样 `read+glob`）⇒ 直接追加会**重复派发**。新增纯函数 `callsLostFromParse`，按「名+规范化参数」可消耗配对，只留真丢的。红线不放宽：只走 `read`/`glob`/`grep`。护栏 `test/partial-call-loss.test.mjs` 9 项（含 ② 不得重复派发、④ 写类红线）；变异 P1/P2/P3 全部被抓。⚠ 自曝两坑：首版把 `withheld` 用在**声明之前**（TDZ 当场抛）；首版 ⑤ 的形态下「只比名字」恰好也得到 1 条 ⇒ **P3 逃逸**，改写后 P3 才红。**未做**：该形态在生产日志里的发生率未估计；真截断仍只能靠提示重发。

## 53. **登录判定对已声明特征的站点会「靠输入框兜底」谎报已登录**（2026-10-11 登记；三态判定层 0.19.75 已修并有 ①–⑥ 护栏；2026-10-19 #60 修好暴露链路后面板可见三态；**判定准确性仍缺已登录站点成对真机读数**）

### 现象（真机实测，空 profile）

用 0.19.74 新增的按站点验收入口跑全新空 profile：

```
node test-mock/site-verify.mjs --site kimi
  PASS       login.loggedIn  — <全新空目录>
  PASS       login.needLogin — basis=probe-fallback
  BLOCKED    send.text       — NEED_LOGIN: Kimi 会话缺失 — 打开 Web AI 面板登录一次
```

即 **登录判定说「已登录」、真实发送路径说「需要登录」**——面板会把一个**没登录**的
站点显示成「已登录」。

### 根因（真机 DOM 读数）

`test-mock/probe-kimi-login2.mjs`（Playwright locator，`--site kimi`、全新空 profile）：

| 读数 | 值 |
| --- | --- |
| 地址 | `https://www.kimi.com/` |
| 声明的 `loginProbe.bad` 命中的可见节点数 | **0** |
| 页面里「登录」二字（exact）可见数 | **0** |
| 输入框可见数 | **1（可见）** |
| 页面可见文本头部 | 「新建会话 Ctrl K 我的 Kimi 插件 定时任务 灵感库 PPT …」 |

`judgeLoggedIn` 的兜底是 `visibleComposerCount(p) > 0`，而 kimi 的**游客页自带完整
输入框**（同理还有 qwen 的 `message-input-textarea`、gemini 的 `ql-editor`、
doubao 的 `tiptap`、z.ai 的 `#chat-input`——providers.js 的注释早已记过这一族）。
声明了 `bad` 特征却一个都不命中时，旧实现标 `probe-fallback` 然后**照样回 true**。

### 0.19.75 的处置（**加第三态**，不是收紧判定）

复审指出不必在「强行判未登录」与「错误显示已登录」之间二选一。于是改为**三态**：

| basis | 三态 | 理由 |
| --- | --- | --- |
| `probe-ok` / `probe-bad` | `verified-in` / `verified-out` | 站点特征命中 = 核验结果 |
| `input-fallback` | 按 `loggedIn` 照旧 | **DeepSeek 的路径**：它没有 `loginProbe`，靠输入框回退是设计如此 |
| `probe-fallback` | **`uncertain`** | 声明了特征却一个都没命中 ⇒ 猜测 |
| `stale` / `null` / 未知值 | **`uncertain`** | 未核验；未知值绝不得落进「已验证」 |

**为什么不确定时不把 `loggedIn` 改成 `false`**：那会把「站点改版导致特征失效」的
**已登录用户**判成未登录——用误报换谎报。第三态的意义正是**两边都不说**，
由面板如实显示「待确认」。护栏 `test/login-state.test.mjs` ⑤ 钉住
`needLogin` 仍只看 `loggedIn === false`。

**口径刻意收窄（只动 `probe-fallback`）**：若连 `input-fallback` 也降为不确定，
主站点（DeepSeek）面板会长期显示「不确定」——那是可见的行为退化，且与
「DeepSeek 是唯一可整天长跑的站点」这一既有结论冲突。护栏同文件 ③。

### 仍未做（诚实边界）

- **没有采到「已登录 kimi」的对照读数**，因此没有为任何站点补 `loginProbe.ok`。
  三态只是把「猜测」如实标出来，**并没有**让登录判定变得更准。
- qwen / gemini / doubao / zai 的成对读数同样未采。

### 若要继续，从哪下手

1. 采一次**已登录 kimi** 的 DOM：确认登录后 `button/a:has-text("登录")` 是否真的消失、
   以及已登录页是否有稳定正向特征（`accountProbe.name` 的 `span.user-name` 已声明，
   可候选为 `ok` 特征）；
2. 有了成对读数再决定：补 `loginProbe.ok`（正向特征优先于「输入框兜底」），
   而不是收紧 `bad` 的缺失语义；
3. 同一族站点（qwen / gemini / doubao / zai）逐个补成对读数——它们的游客页同样自带输入框。

### 可复核入口

`node test-mock/site-verify.mjs --site <站点>`（0.19.74 新增；0.19.75 收紧判定为四态），
`--list` 看全部站点；四态口径见该文件头注释。

---

### 一览表登记原文（2026-10-14 自一览表迁入，**逐字保留**）

> 这一段原先挤在**一览表的标题格**里（表格行最长 2375 字，读者先看到的那份反而最难读）。
> 搬迁时**一个字都没有改**：内容只是从表格挪到本条正文。原先为什么不直接删——它是一份
> **独立措辞的第二记录**，与本节正文的重合度实测只有 0～16%。

**登录判定对已声明特征的站点会「靠输入框兜底」谎报已登录**（2026-10-11 登记；**同日加三态收窄：probe-fallback → uncertain**）——用 0.19.74 新增的按站点验收入口跑**全新空 profile**：`PASS login.loggedIn`（`basis=probe-fallback`）＋`BLOCKED send.text — NEED_LOGIN` ⇒ **登录判定说已登录、真实发送路径说要登录**，面板会把未登录站点显示成「已登录」。**真机 DOM 读数**（`test-mock/probe-kimi-login2.mjs`，Playwright locator）：声明的 `loginProbe.bad` 命中**0** 个可见节点、页面「登录」二字（exact）可见数 **0**、输入框**可见 1**。根因：`judgeLoggedIn` 的兜底是 `visibleComposerCount(p) > 0`，而 kimi 游客页**自带完整输入框**（同族还有 qwen/gemini/doubao/zai）。**0.19.75 处置**：加**第三态**而不是收紧判定——`probe-ok`/`probe-bad`=已验证、`input-fallback`=按 `loggedIn` 照旧（**DeepSeek 路径，降级会让主站点长期显示「不确定」**）、`probe-fallback`/`stale`/未知=**`uncertain`**；不确定时**不改写** `loggedIn`（改了会把站点改版导致的已登录用户判成未登录 = 用误报换谎报），护栏 `test/login-state.test.mjs` 6 项钉住。**仍未做**：没有「已登录 kimi」对照读数，故**未**为任何站点补 `loginProbe.ok`——三态只是把猜测如实标出，**并没有让判定更准**；qwen/gemini/doubao/zai 成对读数同样未采。

## 54. **Issue #1 的「内容交付」那一半未闭环：取证工具已交付，真机定位未做**（2026-10-11 登记）

### 复审的判断（本轮据此实施）

> *「本轮证明了两件事：首字节宽限之前可能由于生产时序而失效；持续有增量的轮次
> 之前可能由于固定 deadline 被误杀。这两项都值得修……但是，原始现场还有一条独立
> 线索：页面 DOM 已经有 2172 字，驱动活动时间也很近，却没有正确回传。」*
>
> *「适配器的 `lastEventAt` 是消费流事件时更新的；单纯读取 `lastActivityAt` 或
> `domReplyChars` 作为诊断信息，并不会把 DOM 正文重新送入流中。因此，即使看门狗
> 计时已经正确，若正文仍卡在网页 DOM、没有通过驱动捕获与 relay 进入适配器流，
> 现有改动也不会自动补回这 2172 字。」*

这个区分是对的，也是本轮不再宣称「Issue #1 已解决」的原因：
**「看门狗不再误杀」与「内容是否完整交付」是两件事。**

### 处置：交付链逐层取证（`lib/delivery-trace.js`，0.19.75 新增）

沿链路五层各记**事件数 / 字符数 / 首末时刻 / 内容哈希**：

```
capture（原始上线帧）→ decoder（正文）→ driver → relay → adapter
```

读数出现在两处：`status().deliveryTrace`，以及 `WEB_NO_PROGRESS` 报错文本里的
`交付链首个分叉层=…`。

### 判据的关键区分（`compareStages()`）

| 形态 | 结论 | 下一步 |
| --- | --- | --- |
| 上游有事件、**本层零事件** | 丢在「上游→本层」这一段 | 查上游的发送/绑定 |
| 上游有事件、**本层有事件但更短** | 丢在**本层** | 查本层的解析/过滤 |

只报「适配器零事件」是**末梢症状**，分不出这两者——而 Issue #1 的排查正卡在这里。

### 两条刻意的设计（各自都有护栏）

1. **`capture` 不与 `decoder` 比长度。** 原始帧含字段名/转义/分帧头，必然比正文长；
   若逐字比，**每一轮正常生成都会被报成分叉**（工具天天喊狼来了就没人看了）。
   这一段只判「有没有解出正文」（`TEXT_STAGES` 只含 decoder→driver→relay→adapter）。
2. **默认不留原文**，只记长度与哈希——用户对话不该为排障默认落盘；
   `WEBCODE_DELIVERY_TRACE_SAMPLE=N` 才保留每层前 N 字符。

### 开关

```powershell
$env:WEBCODE_DELIVERY_TRACE = '1'
# 或在插件配置里 deliveryTrace: true
```

默认**关闭**：取证器每帧做一次 sha256 更新，长会话下是真实开销。

### 仍未做（本条的实质结论）

- **没有真机复现「页面 2172 字未回传」并据此定位到具体层。** 那需要真实 DeepSeek
  长会话与登录态，只能由用户在正常环境执行。本轮交付的是**工具**，不是定位结论。
- 因此**不要**把 Issue #1 标记为已解决；正确表述是「两个确定的看门狗缺陷已修，
  原始内容缺失故障仍待真实链路确认」。

### 若要继续，从哪下手

1. `WEBCODE_DELIVERY_TRACE=1` 跑一轮长会话，复现后再看 `firstLossAt`；
2. 若**驱动回读完整、增量也完整**而 DSH 收到的正文不完整 ⇒ 重点查**适配器**；
   若**驱动本身就已经丢了** ⇒ 从 **capture / decoder** 查起；
3. 补两种回归形态：**持续增量**（不得被腰斩）与**真正静默**（必须超时）——
   0.19.74 的 ⑨/⑨b 已钉住计时器边界，勿在取证改动中破坏它们。

### 判据材料存放

`.tmp/probe-trace-readings.mjs`（两种交付形状的实测）、
`.tmp/probe-trace-live.mjs`、`test/delivery-trace.test.mjs`（12 项）、
`test/delivery-trace-wiring.test.mjs`（5 项接线级）。

### 一览表登记原文（2026-10-14 自一览表迁入，**逐字保留**）

> 这一段原先挤在**一览表的标题格**里（表格行最长 2375 字，读者先看到的那份反而最难读）。
> 搬迁时**一个字都没有改**：内容只是从表格挪到本条正文。原先为什么不直接删——它是一份
> **独立措辞的第二记录**，与本节正文的重合度实测只有 0～16%。

**Issue #1 的「内容交付」那一半仍未闭环：缺少可定位到层的证据**（2026-10-11 登记；**同日交付取证工具，未做真机定位**）——复审明确指出：0.19.74 修的是**看门狗计时**（相位冻结 + deadline 锚点），而 `lastEventAt` 只在**适配器收到流事件**时推进、`domReplyChars` 只是诊断读数，**都不会**把页面 DOM 里的正文送回流里 ⇒ 「不再误杀」≠「内容完整交付」，那 2172 字仍可能卡在 DOM 且本轮改动不会补回。**处置（工具已交付）**：新增 `lib/delivery-trace.js`，沿 `capture → decoder → driver → relay → adapter` 五层各记**事件数/字符数/首末时刻/内容哈希**（默认**不留原文**；`WEBCODE_DELIVERY_TRACE=1` 开启，`WEBCODE_DELIVERY_TRACE_SAMPLE=N` 才留前 N 字符）。`compareStages()` 给出**首个分叉层**并区分两件下一步完全不同的事：某层**零事件**（丢在「上游→本层」，查上游发送/绑定）vs 某层**有事件但更短**（丢在**本层**，查本层解析/过滤）。⚠ `capture` 是**原始上线帧**（含字段名/转义），与正文长度**不可比**，只判「有没有解出正文」——否则每轮正常生成都报分叉。读数出现在 `status().deliveryTrace` 与 `WEB_NO_PROGRESS` 报错文本里。**仍未做**：**没有**真机复现「页面 2172 字未回传」并据此定位到具体层（需真实 DeepSeek 长会话 + 登录态，只能由用户执行）。**下一步**：`WEBCODE_DELIVERY_TRACE=1` 跑一轮，看 `firstLossAt`；若驱动回读完整、增量也完整而 DSH 收到的正文不完整 ⇒ 查适配器；若驱动本身就丢 ⇒ 从 capture/decoder 查起。

## 55. **「检查更新 → 立即更新」按钮点下去没有真实效果：它走的 pnpm 通道在本机是坏的**（2026-10-14 登记）

### 现象与根因（都是实测读数，不是推测）

更新链路的最后一步是 `lib/update.js` 的 `installLocalTarball()`：

```js
spawn('dsh plugin --profile ' + profile + ' add <tgz>')   // Windows 下 shell:true
```

2026-10-14 在本机跑同一条命令，**exit `-1073740791`**（进程崩）：

```
[ERR_PNPM_FETCH_404] GET https://registry.npmjs.org/dsh-webview-clipboard: Not Found - 404
[WARN] GET https://registry.npmjs.org/dsh-vscode-file-links error (UND_ERR_DESTROYED)
[WARN] GET https://registry.npmjs.org/dshmarket error (UND_ERR_DESTROYED)
Assertion failed: !(handle->flags & UV_HANDLE_CLOSING), file src\win\async.c, line 94
```

⇒ pnpm 在解析 **web profile 的其它依赖**时失败（那三个包不在 npm 上），安装整体中止，
于是用户看到的现象是「点了更新，什么也没发生」。
**与待装的那个 tarball 无关**——同一个 tarball 用 `install-profiles.mjs` 能装成功。

### 为什么**不**改 update.js 去绕开 pnpm（这一条是决定，不是遗漏）

pnpm 通道是「**声明与内容一起动**」的唯一正路。`install-profiles.mjs` 绕开它的代价是
**只写 `node_modules`、不改声明** ⇒ 下一次任何 pnpm 通道（装别的插件、dshmarket、
启动期 reconcile）都会按 lockfile 重建，把装好的版本**静默回退**成声明里那个版本。
这条坑本仓库记过（`doc/progress.md` §0.16.10 七：22:16 装好 0.16.10，22:21 一趟 pnpm
换回 0.16.5）。⇒ 绕开它会把「装上了但下次会被换回」变成常态，比现在更坏。

### 正解（2026-10-14 第二轮已定位并修好，见下节）

修 **web profile 的依赖树**：把不在 npm 上的包从 `dependencies` 里拿掉。
之后 `dsh plugin add` 就会恢复可用，更新按钮也就真的有效果。

#### 根因更正：是**两个**包，不是三个；而且它们**本来就不该**出现在 `dependencies` 里

上文（以及 §3277 / §3910）写的「三个包不在 npm 上」**有一处是错的**，逐条核实：

| 包 | npm 上有吗 | 证据 |
| --- | --- | --- |
| `dsh-webview-clipboard` | ❌ **没有** | `registry.npmjs.org` 直连 **HTTP 404** |
| `dsh-vscode-file-links` | ❌ **没有** | `registry.npmjs.org` 直连 **HTTP 404** |
| `dshmarket` | ✅ **有** | `latest = 1.66.21`，本机装的是 1.66.8 |

`dshmarket` 日志里的 `UND_ERR_DESTROYED` 是**进程正在崩**时的连带现象（同批日志里
`@deepseek-ai/dsh-subagent-claude-code`、`dsh-drop-caret` 也一起报这个），**不是 404**。
把它算进「不在 npm 上」是读日志读错了——**已更正**。

**那两个包不是 npm 包，而是 VS Code 扩展（`vithrive.deepseek-harness-vscode`）在激活时
直接写进 `node_modules` 的内置兼容插件。** 扩展源码里写得非常明确
（`extension.js` 的 `ensureClipboardPlugin` / `ensureFileLinkPlugin`）：

```js
// dependencies 不写入该包（npm 注册表上没有），只登记 bundles 供 DSH 加载。
await ensureProfileDeclaration(profileDir, CLIPBOARD_PLUGIN_NAME, null);
//                                                                      ↑ versionSpec = null
```

`ensureProfileDeclaration(dir, plugin, versionSpec)` 里 `versionSpec === null` 时
**只写 `bundles`、不写 `dependencies`**。⇒ 扩展**故意的**：这两个包靠「文件落盘 + bundles 登记」
加载，**从不经过 pnpm**。

**本机 profile 丢了这个区分**：两个名字同时出现在 `dependencies` 和 `bundles` 里。
pnpm 要解析 `dependencies` 的每一项 ⇒ 撞上 404 ⇒ **整个 install 中止**（那正是更新按钮的最后一步）。
⇒ **`dependencies` 里那两项从来不是「载重」的**，删掉它们不损失任何功能。

#### 修法：删两行（实测通过）

`~/.dsh/profiles/web/package.json` 的 `dependencies` 里删掉：

```diff
     "dsh-webcode-bridge": "file:…dsh-webcode-bridge-0.19.75.tgz",
-    "dsh-webview-clipboard": "^0.2.1",
-    "dsh-vscode-file-links": "^0.1.0",
     "dsh-whale-widget": "0.3.18",
```

**`dsh.profile.bundles` 里的那两项必须保留**（DSH 靠它加载；删了插件就不加载了）。

实测（每一步都跑真命令，不是推断）：

| 步骤 | 读数 |
| --- | --- |
| 改动前 `dsh plugin --profile web add <tgz>` | ❌ `EXIT=-1073740791` + `ERR_PNPM_FETCH_404 dsh-vscode-file-links`（在隔离目录里**逐字复现**） |
| 同一目录、只把这两项从 `dependencies` 拿掉 | ✅ `EXIT=0`，`Packages: +1 … Done in 2.4s` |
| **本机 web profile 实改后**跑同一条命令 | ✅ `EXIT=0`，`Done in 1.6s` |
| 走**插件自己的代码路径**（`.tmp/` 脚本直接 `import { installLocalTarball }`） | ✅ `ok: true`、`needsRestart: true`、`error: (none)` ⇒ **更新按钮真的有效果了** |
| 两个内置插件改后还在吗 | ✅ 仍在：`dsh-webview-clipboard@0.2.1`、`dsh-vscode-file-links@0.1.0`，各 4 个文件齐全 |
| bundles 还在吗 | ✅ 两项都在，`dsh-webcode-bridge` 仍在 |

**为什么删 `dependencies` 不会被 pnpm 顺手删掉文件**（这是这个修法唯一需要证明的地方）：
`pnpm install` / `pnpm add` 都**不 prune** 未声明的目录——实测两轮（`pnpm install` 与
`pnpm add` 各一次）之后两个目录都在。它们不在 `pnpm-lock.yaml`，也不在
`node_modules/.modules.yaml` 的 `hoistedLocations` 里 ⇒ pnpm 根本不认它们，也就不会动它们。
⇒ **落盘的字节归扩展管，声明归 pnpm 管**，两边不再打架。

#### 仍未查明：是谁把这两项写进 `dependencies` 的

**不猜。** 现有证据：`package.json.bak-broken-20261014-033253`（10-14 03:32）
是 **bundles-only**（正是扩展的形态），而 07:06 的现行文件里 `dependencies` 已经有两项。
⇒ 写入发生在 **03:32–07:06** 之间，**写入者未定位**（扩展自己传 `null`，不是它）。
**嫌疑但未证实**：`dshmarket` 有写 `dependencies` 的代码路径（`lib/profile.js`
的 `restoreProfileManifest` 会改这两处），但**没有抓到它写的现场**。
⇒ **该修法可能复发**；复发判据一句话：
`dependencies` 里再出现 `dsh-webview-clipboard` 或 `dsh-vscode-file-links` 就是复发了。

#### 备份与回滚

改动前已备份（含 lockfile）：

```
~/.dsh/profiles/web/package.json.bak-phantom-2026-10-14-10-43-25
~/.dsh/profiles/web/pnpm-lock.yaml.bak-phantom-2026-10-14-10-43-25
```

回滚 = 把备份拷回原名。⚠ 这一步是**本机 profile 的运维操作，不是插件代码改动**，
所以 `CHANGELOG.md` **不记**（对外发布的插件没有任何变化），只在台账记。

### 同一根因解释了「别人新电脑上装不上」这个报告 —— **实测：干净环境是通的**

用隔离的 `DSH_HOME` 模拟新电脑（空 profile + 只装本插件）：

```
dsh: initialized profile web at <tmp>\profiles\web
+ dsh-webcode-bridge file:…/dsh-webcode-bridge-0.19.75.tgz
Packages: +2 … Done in 19.5s using pnpm v11.25.0
EXIT=0
```

核对：声明指向该 tgz ✔、`dsh.profile.bundles` 含本插件 ✔、磁盘版本 0.19.75 ✔
（测试目录已清理）。

⇒ **新电脑路径没问题**；「装不上」的报告根因在**那台机器的 profile 依赖树**，
不在插件本身。**若别的新电脑也装不上**，排查顺序应是：
① 该 profile 里有没有不在 npm 上的第三方插件（同一条 404）；
② `dsh` 是否在 PATH；③ 网络能否到 registry。

### 判据与边界

- 复现命令：`dsh plugin --profile web add <tgz>`（本机 exit `-1073740791`）；
  干净环境同一条命令 exit 0。
- **未做**：没有修那三个依赖，也没改 `update.js`。两件都要用户先决定（前者动 profile 依赖树，
  后者会把静默回退变成常态）。

## 62. **`site-verify` 把「站点侧限流」归成 FAIL**（2026-10-14 第二轮登记；**2026-10-19 本轮已修**——纯函数 BLOCKED 判据 + 三处接线 + 边界护栏，读数见正文；Wave2 kimi 真机 `resource_exhausted` 归 BLOCKED 已实证）

### 现象

`node test-mock/site-verify.mjs --site kimi` 报：

```
FAIL  send.text  — (no code): web capture ended incomplete: resource_exhausted：
     zh-CN@和Kimi聊天的人太多了，订阅会员可进入优先队列
     流首段: {"heartbeat":{}} {"eventOffset":1,"done":{}} {"error":{"code":"resource_e…
```

**这是站点自己返回的资源类错误**（kimi 太忙/限流），不是桥的缺陷。

### 为什么这是缺陷

`test-mock/site-verify.mjs:232` 的分类正则只认三种码：

```js
if (/CAPTCHA|RATE_LIMIT|NEED_LOGIN/.test(code)) { add('send.text', 'BLOCKED', …); … }
```

kimi 的 `resource_exhausted` 不在这三个里 ⇒ 落进 `send.text` 的 **FAIL** 分支。

**这与本仓库的四态纪律直接冲突**（该文件头自己写着）：

| 态 | 含义 |
| --- | --- |
| `FAIL` | 真实页面复现了失败（**产品结论**） |
| `BLOCKED` | 外部条件挡住（未登录 / 验证码 / **站点风控**）——**不是产品结论** |

「站点太忙」明确属于后者。⇒ 后果：把「站点忙」记成「桥坏了」，误导排障方向。

### 修复状态（2026-10-19 本轮，工作树未发版）

`test-mock/site-verify-verdict.mjs` 新增纯函数：`isBlockedErrorCode`（码：CAPTCHA/NEED_LOGIN/RATE_LIMIT*/RESOURCE_EXHAUSTED/OVERLOADED/SERVER_BUSY）、`isBlockedErrorMessage`（站点原话：`resource_exhausted`/`rate_limit(ed)`/`overloaded`/`server_busy`/too many…/「请求过于频繁」「聊天的人太多了」）、`isBlockedSendError`（码与原文取一）、`isNeedLoginError`（**只有 NEED_LOGIN** 才构成「登录判定 vs 发送路径矛盾」，避免 CAPTCHA/限流也把整站拉成 FAIL）。
`site-verify.mjs` 三处分类点（send.text :319、tool.loop :381、tool.resultRoundTrip :428）全部改走 `isBlockedSendError`；`:323` 的矛盾判定只对 `isNeedLoginError` 记 FAIL。
护栏：`test/site-verify-verdict.test.mjs` ⑧/⑧b/⑧c/⑧d/⑧e + ⑨（源码级接线）。测试 **31/0**；变异「原话判据恒 false」**29/2**、「回退手写正则」**30/1**，均还原绿。
✅ **真机实证（2026-10-19 Wave2）**：kimi 首轮返回站点资源限制 `resource_exhausted`（「聊天的人太多了」），site-verify 正确记 **BLOCKED** 而非 FAIL（日志 `wave2/kimi-20261019-220925.log`、GATE-LEDGER #3）。

### 若要继续

1. 把站点自有资源类错误码（`resource_exhausted` / `rate_limit` / `overloaded` / `too_many_requests` 等）
   纳入 BLOCKED 判据；
2. 补一条护栏钉住「BLOCKED 与 FAIL 的边界」（什么形状必须归 BLOCKED）。

## 63. **doubao 的图片式人机验证桥识别不到**（2026-10-14 第二轮登记；2026-10-16 代码已加固 0.19.83；**2026-10-17 状态更正：真机未复现——那次复验失败真因是 #76；真机复验仍欠一次**）

### 现象（截图铁证）

`.tmp/site-probes/doubao/doubao-answer2-*.png`：消息**发送成功**（气泡可见），
随后 doubao 弹出**图片选择式验证**：

> 「常见于森林的生态元素 / 请选择所有符合上文描述的图片，并拖拽到下方」+ 提交按钮

网页在验证通过前**不生成回复** ⇒ 桥等 110s，报：

```
turn timeout scene: {"captureAlive":true,"replyChars":0,"selectorHit":false}
FAIL send.text — web turn timed out after 110000ms（捕获链在，页面无回复文本）
```

（2026-10-16 第 ③ 项真机复跑，**同一形态再次出现**：
`.tmp/real-lane/out/doubao-multiturn-20261016-0150.log` —— `turn timeout scene:
{"captureAlive":true,"replyChars":0,"selectorHit":false}`，逐字一致。）

### 根因（三条，第三条是上一版漏掉的）

1. **doubao 未声明 `captchaSelector`** —— 全仓只有 zai 有（`lib/providers.js:640`）。
2. **`detectChallenge` 认不出这一形态**（`lib/browser-driver.js:1168-1183`）：它的三条判据是
   「title 命中滑块/验证」「body 文案命中」（含「请点击下方图形」「请依次点击」等）
   「WAF/极验/腾讯脚本指纹」——**「请选择所有…图片」这一图片选择式形态不在其中**。
3. ★ **`detectChallenge` 只在导航时跑**（`:3424`），而发送后的那次采样
   （`:3967`，判据是站点声明的 `captchaSelector`）**以声明为前提**；doubao 两条路都走不通。
   ⇒ 这是「检查点选错了位置」：doubao 的验证**在发送之后才弹出**。

### 为什么这是**高**severity

报错方向**误导**：用户看到的是「超时/网页没回传」，会去查解码器、查网络、查桥，
而真实下一步是「**需要人去过验证**」。
本仓库对此有明确立场（`WEB_CAPTCHA_REQUIRED` 的报错文案就是为了「宁可早报真因」）——
这里的失败正是「早报真因」没做到。

### 修法（0.19.83）

在**整轮超时点**加一条归因（`lib/browser-driver.js:3664-3697`）：两条独立判据任一命中即抛
`WEB_CAPTCHA_REQUIRED`，**不再是** `web turn timed out`：

1. 站点声明位 `captchaSelector` 命中**可见**节点（复用发送后那段的「真实像素」判据：
   宽高都 > 0 且非 `display:none` / `visibility:hidden`）；
2. **可见文案指纹**（`请选择所有符合｜请选择符合｜并拖拽到下方｜请按顺序点击｜请依次点击｜
   请点击下方图形｜请完成下方验证｜请按住滑块｜拖动滑块完成验证｜完成验证后继续`）
   ——**不依赖站点声明**，这一条才是 doubao 的缺口所在。

⚠ **文案指纹只用于归因，不代替站点声明**：站点知识仍收口在 `providers.js`。
因此**没有顺手给 doubao 加** `captchaSelector` —— 本轮并未取得该站点验证节点的真实选择器读数，
按纪律「没有读数就不声明」。

### 验证

- **反向变异**（决定性）：删掉整个超时点归因块（1919 字符）⇒
  `test/captcha-gate.test.mjs` 当场红（**4/6**）；恢复后 **6/6**。
- 顺带记一条**护栏自身的假绿**：首版 ③/④b 的锚点写成「在 `web turn timed out after` 之前
  6000 字符内找 `WEB_CAPTCHA_REQUIRED`」⇒ **把整块删掉后仍然 PASS**（窗口落到了
  「发送后闸门」的码上）。已改用**只属于超时块**的字符串 `captcha gate hit at timeout`。
  与 #68 那条同型：**护栏若只匹配「名字出现过」，它判的是文本，不是实现。**

### 真机复验（**待做，不许写成通过**）

doubao 本轮（2026-10-16）仍是超时读数——那是**发现缺陷之前**跑的，
故它**不算本修的验证**。下一步：重跑 doubao，确认报错变成
`WEB_CAPTCHA_REQUIRED`（那才是「早报真因」成立）。⚠ 重跑需向用户报备
（该站本轮已用 1 次发送额度）。

## 64. **zai 第二轮切模型 `no-options`**（2026-10-14 第二轮登记；**2026-10-15 0.19.81 已修主体**，真机复跑未做）

### 现象

```
FAIL  tool.resultRoundTrip  — 第二轮（回填结果）失败：
      MODEL_UNAVAILABLE: 未能切换到 GLM-5.3-Flash（no-options）
```

- 抛点：`lib/browser-driver.js:4421`
- 触发：`lib/model-picker.js:314` 的 `{ ok:false, reason:'no-options', requested: wanted, triggerText }`
- **两次独立运行读数完全一致** ⇒ **可复现**，不是时序抖动
- 同一次运行其余 **9 项全 PASS**（含 `tool.callParsed` 解析出 1 条 `read`、流式三项一致）

### 已排除的七条候选（2026-10-15 补，每条都有真机读数）

| # | 候选原因 | 检验方式 | 读数 | 结论 |
| --- | --- | --- | --- | --- |
| 1 | 选项名带 ` NEW` 徽章导致精确匹配失败 | 用真机候选名离线驱动 `pickExactOption` | `["GLM-5.3-Flash NEW","GLM-5.3","GLM-5.2"]` → **idx=0 HIT** | **排除** |
| 2 | 菜单本身打不开 | 点触发器 + 轮询，连做 3 轮 | 3 轮全 `optionVisible=3 @300ms` | **排除** |
| 3 | 菜单已开着时再点会关掉 | 开着菜单再点一次触发器 | 仍 `optionVisible=3` | **排除** |
| 4 | 生产函数 `selectWebModel` 自身有缺陷 | 直接调生产函数连做 3 次 | **3/3 `ok=true`**，`applied="GLM-5.3-Flash"` | **排除** |
| 5 | 「会话页」URL 形态本身导致 | 深链 `/c/<id>` 再点触发器 | 深链**被重定向回首页** ⇒ `optionVisible=3` | **排除** |
| 6 | **覆盖层遮住触发器** | 发送后 `elementFromPoint(中心)` + 全屏 fixed/z-index 扫描 | 命中**触发器内部**；8 个 `z-10000` 全屏层都是 `pointer-events-none` | **排除** |
| 7 | Playwright actionability 被挡 | **JS 直接 `el.click()`** 绕过 actionability | `optionVisible=0`（**JS 点也开不了**） | **排除** |

### 已复现的确切条件

```
$ node .tmp/image-verify/zai-phase2-exact.mjs          # 真发 1 条短句
发送前: url=https://chat.z.ai/                     triggerVisible=1  optionVisible=0
发送后: url=https://chat.z.ai/c/97d33039-5df1-…    triggerVisible=1  optionVisible=0
发送后选模型: { ok:false, reason:"no-options", options:null }      ← 复现

$ node .tmp/image-verify/zai-clue-overlay.mjs          # 独立复现（另一条会话 id）
发送后: url=https://chat.z.ai/c/48d98f2b-9e4f-…    选模型 { ok:false, reason:"no-options" }
JS 直接 click 后 optionVisible=0
```

⇒ **`no-options` 只在「实发一条消息之后的那个活的 SPA 状态」上出现**（两次独立复现）；
   **新开页面 / 深链都复现不出来**（菜单都正常）。

### 剩余方向（不猜，留给下一轮）

**发送后站点自身 UI 状态变化**（例如进入新的「已完成」布局、模型按钮换了事件绑定或被禁用）。
**不是**：匹配逻辑、菜单打不开、覆盖层遮挡、actionability。

**下一步该做**：dump 那个活页面与首页的**完整 DOM 差异**，重点三项：
1. 是否出现**第二个** `button.modelSelectorButton`（站点/会话两套触发器）；
2. 触发器是否被加上 `disabled` / `aria-disabled` / `pointer-events:none`；
3. 菜单是否**改挂到别的容器**（不再渲染成 `button[aria-label='model-item']`）。

### 修复状态（2026-10-15 晚 0.19.81 更新）

本条在登记当日晚些的 0.19.81 轮**已修主体**：真机 60/60 采样把真因定位到「发送后模型按钮 `disabled=true` 持续 ≥47s」，修法=幂等快路 + `trigger-disabled` 与 `no-options` 区分（见 `doc/progress.md` §0.19.81 第一节，含 3 支离线 e2e 与 4 条护栏）。
**真机复跑未做** ⇒ 只写「已修主体」，不写「已真机验证通过」。

## 67. ★ **`readbackConfirms` 的双向包含 ⇒ 红线 1 的洞**（2026-10-15 登记；**2026-10-16 已修，0.19.82**）

### 现象（纯计算即可复现，零真机）

```
readbackConfirms('GLM-5.3', 'GLM-5.3-Flash', 'GLM-5.3-Flash')  →  true   ← ★ 错（修前）
```

真机场景：用户选 `zai:glm-5.3-flash`，**切换没生效**、页面仍停在 `GLM-5.3`
⇒ 判据说「已确认」⇒ 上层**不报**「没生效」⇒ **用户选了 Flash、网页停在 5.3，界面完全看不出来**。

这正是本仓库**红线 1「绝不静默降级模型」**要拦的那一类。

### 根因（两处入口，不是一处）

`lib/model-picker.js` 的 `readbackConfirms` 修前有**两处**会让「比目标更短」的回读被放行：

```js
let base = w;
// 入口 ②：被点中项比目标短时，拿它当基准
if (c && c.length < w.length && w.startsWith(c)) base = c;
// 入口 ①：双向包含
return a.includes(base) || base.includes(a);
```

`normalizeModelName` 只做「小写 + 去空白」⇒ **页面名更短（是目标的前缀）时也放行**。
`GLM-5.3` 是 `GLM-5.3-Flash` 的前缀，而这两档在 z.ai 真机上**共存**
（`test/model-picker.test.mjs` 开头钉住的「前缀陷阱」就是这件事）。

**登记时只看见了入口 ①。** 0.19.82 动手时踩到入口 ②：断言
`readbackConfirms('GLM-5.3', 'GLM-5.3', 'GLM-5.3-Flash')` 期望 `false`，
修掉 `|| base.includes(a)` 后**仍然为 true** —— 因为 `base` 已被缩成 `GLM-5.3`。
这恰好演示了本仓库的一条老纪律：**同一个判据的两个宽容方向，往往不是「一半好一半坏」，
而是同一个洞的两个入口**。`pickExactOption` 的规则 ③ 会真的挑中那个更笼统的项，
所以入口 ② 在真机上是**可达**的，不是理论情形。

### 修法（0.19.82）：收成单方向 `a.includes(w)`，并删掉入口 ②

装饰（`GLM-5.3-Flash ▾`）与营销后缀（`GLM-5.3-Flash NEW 轻量旗舰模型…`）
**只会让回读更长** ⇒ 单方向包含同时覆盖两种真实形态，不需要第二个方向。

关于入口 ② 为什么可以**直接删**（而不是再加「分隔符前缀」的放宽）：`wanted` 取的是
`providers.js` 的 `labels[0]`（`GLM-5.3` / `GLM-Flash` / `K3`…），**从来自带后缀**，
所以「选项名比目标短」从来不是缩写的正义形态，而正是「网页只提供了更笼统的档位」。
原文注释举的例子（目标写成 `GLM-5.3-Flash NEW`）在模型目录里**不存在**。

⚠ **误判方向是刻意选的（不对称代价）**：判 `false` 只降级成 `strict:false` ⇒
`readback-mismatch` + warn（切换本身仍然发生，见 `browser-driver.js:4440`）；
判 `true` 则是**静默降级**。两者不对称，所以宁可少放行。
⇒ 本判据与 `currentModelIsTarget` 现在**同方向**（候选 ≥ 目标），只是用途不同：
后者问「要不要动手」，前者问「动完手有没有生效」。

### 验证（改了必须验）

- **正向**：`test/model-picker.test.mjs` 14/14 pass（含 `#67` 三条 + 「收窄不是变严」对照两条，
  `todo` 已转正式断言 ⇒ 文件里不再有 todo）。
- **反向变异**：把 `|| w.includes(a)` 加回去 ⇒ 该文件 **13/14**，`#67` 那条当场红；
  恢复后 **14/14**。⇒ 护栏是真护栏。
- **真机回归**：`site-verify --site zai` 需在风控节奏下重跑（用户纪律：每站 ≤3 次、
  间隔 ≥20s、有头）。**本轮未跑**（见 `doc/progress.md` 0.19.82 一节）⇒
  「真机确认 zai 的模型切换读数」仍是 `待验`，**不许写成通过**。

## 68. ★ **`site-verify` 的槽目录与产品分叉 ⇒ 对全部非 deepseek 站点读空目录**（2026-10-16 登记，**已修，0.19.82**）

### 现象与根因

`test-mock/site-verify.mjs` 修前手写：

```js
const profileDir = path.join(PROFILE, siteId === 'deepseek' ? '.' : siteId);
```

而**产品**（`lib/index.js:1212` / `:3125` / `:3964`、`lib/web-control.js:1271`）
一律经 `accounts.slotProfileDir()`，非 primary 站点的默认槽落在
**`<root>/sites/<siteId>`**（多一层 `sites/`）。

⇒ 两者对**除 deepseek 外的全部站点**都不同（deepseek `mountAtRelayRoot=true`，恰好相同）。
验证脚本因此指向一个**不存在的空目录**，每个非 deepseek 站点都只会得到
`BLOCKED 未登录` —— 与「profile 真的没登录」在读数上**完全不可区分**。

### 为什么这条特别容易漏

- 错误**只在非 deepseek 站点上显形**（deepseek 恰好相同）⇒ 「deepseek 能跑」会让人
  以为路径逻辑是对的；
- `.tmp/real-lane/PHASE2-RUNBOOK.md` 还专门提醒「**必须显式传 `--profile-root`**，
  否则读到过期 profile」——那条提醒把注意力引向「传对**根目录**」，而不是
  「根目录下**怎么拼站点目录**」；
- 上一轮的真机验收用的是 `lead-profile-copy.mjs` 生成的副本，**副本布局恰好迁就了**
  手写公式（`profile-copies.json` 里 `dst = <root>/<siteId>`）⇒ 两处错误**互相掩盖**。

### 修法与验证

改用产品那一个真源：

```js
const profileDir = slotProfileDir(PROFILE, siteId, DEFAULT_SLOT, { primary: site.mountAtRelayRoot === true });
```

- **护栏**：`test/site-verify-verdict.test.mjs` 的 ⑥ —— 不只是比对字面路径，而是断言
  「**工具算出来的路径 == 产品算出来的路径**」（手写第二份公式必红），并钉住
  「`mountAtRelayRoot` 的站点只允许 deepseek 一个」。
- **反向变异**：换回手写公式 ⇒ ⑥ 当场红（16/17）；恢复后 17/17。
  ⚠ 这里还抓到一个**护栏自身的假绿**：首版 ⑥ 写成 `assert.match(src, /slotProfileDir\s*\(/)`，
  它匹配到的是 **import 行与注释**里提到的 `slotProfileDir(...)` ⇒ 实现换回手写后**仍然 PASS**。
  已改成「先剥掉 `//` 注释行、再要求行首是那条赋值语句」。
  **这条本身值得记：护栏若只匹配「名字出现过」，它判的是文本，不是实现。**

## 69. ★ **`site-verify` 三轮发送零间隔（文档比实现多一条护栏）⇒ 自造风控**（2026-10-16 登记，**已修，0.19.82**）

### 现象与根因

`.tmp/real-lane/PHASE2-RUNBOOK.md` §3 逐字写着：

> 同站点两次运行之间 ≥ 20s（**本脚本内部三轮间隔由 `sendGapMs` 控制**）。

而修前的 `site-verify.mjs` **一处 `setTimeout` / `sleep` 都没有**（`grep` 可证伪）
⇒ 三轮真实发送是**背靠背连发**。

这不是文案问题：

- `sendGapMs` 是产品里**唯一**一档发送节流（`lib/index.js:3783` 调 `metrics.computeSendGap`），
  用户设为 `30000` / 基准 `end-to-start`；
- 验收脚本绕开它 = 用**比产品严苛得多**的节奏打站点 ⇒ **自造风控**；
- 而风控一旦触发，四态会记成 `BLOCKED` ⇒ **外部原因与工具自己的违规在读数上无法区分**。

⇒ 与 #68 同族：**验收工具的缺陷会把自己的违规伪装成「外部条件」。**

### 修法

新增 `test-mock/site-verify-pacing.mjs`：

- **复用产品两个真源**（`accounts.sendGapForSlot` 的回落链 + `metrics.computeSendGap`
  的基准判定），不另写第二份判定；
- 每轮真实发送前过闸门，并**另设独立于设置的 ≥20s 地板**：设置写 0 时产品零等待是
  用户在**自控节奏**下的合法选择，但验收脚本是**人为制造负载**，必须有地板。

### 验证

- **正向**：`test/site-verify-pacing.test.mjs` 9/9（含「设置 0 也必须等满地板」
  与「三轮各过一次闸门」的源码级判据）。
- **反向变异**：删掉三处闸门调用 ⇒ ④ 当场红（8/9）；恢复后 9/9。

## 70. ★ **kimi `SEND_NOT_CONFIRMED`：长正文（1549 字）下发不出去**（2026-10-16 登记，**未修，待根因**）

### 现象（真机逐字）

```
[log] [webcode-driver:kimi] send path: sel=.send-button-container ready=true composerChars=1549 url=https://www.kimi.com/
FAIL  send — SEND_NOT_CONFIRMED: 正文已写入输入框，但按站点契约发出后网页没有收下
      （输入框未清空、地址栏也未切到会话）——附件在场时发送键可能变了或被禁用
```

日志文件：`.tmp/real-lane/out/kimi-debug-20261016-0158.log`。

⚠ **注意那句报错文案本身是有害的**：「附件在场时发送键可能变了或被禁用」——本轮
**一个附件都没有**，而按钮的可点性也已被证明是好的（见下）。这句话会把排障方向
引到附件与禁用上，两条都不成立。

### 三条只读取证（**零发送、零写入**）已排除的低层原因

| 假设 | 读数（证据文件）| 结论 |
| --- | --- | --- |
| 未登录（页面停在登录墙）| 截图左下昵称 `TYZ0712`、composer 可见可编辑（`.tmp/real-lane/out/kimi-readonly-20261016.jpg`）| **排除** |
| 发送键不可点（动画/遮挡/禁用）| `locator.click({ trial: true })` **通过全部可点性检查**（attached / visible / **stable** / receives-events / enabled 全绿）；`pointer-events:auto`、`opacity:1`、无 `disabled` 类、祖先链 6 层无遮挡、`elementFromPoint` 命中其内部 `svg>path`（`.tmp/real-lane/out/kimi-click-actionability.json`）| **排除** |
| 弹层吃点击 | 可见 `[role=dialog]` / modal / mask 列表为**空**（`.tmp/real-lane/out/kimi-send-block.json`）| **排除** |

⇒ **前两个假设各自都有一个变成「技术的结论」的诱惑**：若只看截图会以为未登录
（(#53 那种三态问题），若只看按钮会以为契约过期。两条都被**读数**否掉了。

### 剩余方向（**具体假设，本轮未证**）

仓库既有的成功读数（`doc/research/2026-09-27-kimi-zai-glm-real-machine.md`）那一轮
`composerChars=65` —— **短**正文发送成功；本轮 **1549 字**失败。
⇒「长度相关」是**最具体的假设**，但**本轮没有配对实验**（同一会话先短发一条、再长发一条），
所以它仍然只是假设，**不许写成结论**。

### 为什么要记 FAIL 而不是 BLOCKED

`FAIL` 的定义是「真实页面复现了失败」（产品结论侧），`BLOCKED` 是「外部条件挡住」。
kimi 这次是**真实页面自己复现的失败**（页面拒收已写入的正文），不是站点风控/未登录/
限流 ⇒ 按四态纪律记 **FAIL**。

### 发送额度如实记

kimi 本轮共发起 **2 次**发送尝试（**均未送达**，页面从未收下消息），加 4 次只读探针
（**零发送**）⇒ **未超过「每变体 ≤3 次」的纪律**。#58/#63 那类「命中验证码即停」
的规则未被触发（无验证码）。

### 若要继续（下一步）

1. **配对实验**：同一会话内先发一条短正文（如 20 字）确认发送路径本身完好，
   再发一条等长（1549 字）正文 ⇒ 若短成功、长失败，「长度相关」即被证实；
2. 若确认长度相关：查 kimi 网页的**真实输入上限**与桥的 `composerChunkChars`
   （`lib/index.js:220`）是否不匹配 —— 但**先取读数，不先改代码**；
3. 顺手修**报错文案**：它把「附件/禁用」当成解释，在无附件轮次上是误导。

## 71. **`site-verify-multiturn` 的 `session.same` 对无地址形状站点一度记 UNVERIFIED**（2026-10-16 登记；multiturn 主条目已修（sameSessionVerdict 双判据）；site-verify.mjs 的同族 sessionId-only 判据在本轮工作树一并补——尚未发版）

### 现象

zai 真机第三轮闭环全绿（工具真的执行、第 3 轮回复里出现真实标记），但
`session.same.1-2` 与 `session.same.2-3` 都是 **UNVERIFIED** —— 因为**三个 `sessionId`
全是 `null`**：`conversationIdFromUrl` 对 zai/doubao/qwen 这类**没有地址形状**的站点
没有形状表，`sendTurn` 返回的 `sessionId` 因此恒为 `null`。

⇒ 只看 `sessionId`，就会把「明明停在同一个网页会话上」记成「不确定」。
**上一轮 Phase 2 里 qwen 的 `tool.resultRoundTrip` 记 UNVERIFIED 正是同型成因** ——
同一个缺口第二次显形，只是换了个站点。

### 修法

判定抽成纯函数 `sameSessionVerdict`（放 `test-mock/site-verify-verdict.mjs`，
与 `verdictOf` / `streamDeliveryVerdict` 同一处，便于离线反向验证）；
**两个判据取其一成立即算成立**：

1. `sessionId` 两侧都非空且逐字相同（有地址形状站点的主路径，如 glm）；
2. **落地地址锚**（槽里的 `landedUrl`）两侧都非空且逐字相同（无形状站点）——
   这是驱动 0.19.52 起维护的第二身份，`conversationStay` 认的就是它，
   且**换会话会判 `WEB_SESSION_LOST`**（红线 2）。

**两者都拿不到时仍记 UNVERIFIED** —— 确实没有证据时不许猜成通过。

⚠ **刻意不使用「同一个 key 复用」当证据**：key 是 DSH 侧的槽名，
「网页会话是否真停在那一个」**正是要验的东西**，用 key 当证据等于把假设当结论。

### 验证

`test/site-verify-verdict.test.mjs` **22/22**：⑦（sessionId 主路径）、
⑦b（zai 真机形态：两个 sessionId 都 null 但槽锚相同 ⇒ 必须成立）、
⑦c（两者都拿不到 ⇒ 必须 UNVERIFIED）、⑦d（sessionId 不同 / 槽锚不同 ⇒ 必须不成立）、
⑦e（把「判成立」写宽成「任一侧非空即成立」的变异对照）。
⑦d 是**反恒真**那一半：丢了它，判据就变成「总是成立」。

## 72. **`driver-scope` 的扫描器不收集箭头函数形参**（2026-10-16 登记，**未修，刻意不改**）

### 现象（0.19.83 实测）

`test/driver-scope.test.mjs` 的判据②要在 `runTurn` 的函数体里找「跨作用域的自由标识符」。
本轮把词表判据写成：

```js
await page.evaluate((sel, PAT) => { … new RegExp(PAT.body) … })
```

它当场报红：`runTurn 体内出现跨作用域的自由标识符：PAT`。
**报错格式对**（那确实是「不在绑定表里的名字被当属性基对象用了」），
但**归因是建模失真**：`PAT` 就在**同一行的形参位**上，它是本作用域绑定。

### 根因

扫描器的绑定表（`driver-scope.test.mjs:276-311`）只收三处：

1. `runTurn` 自身签名里的形参（`functionBodyOf` + 签名正则）；
2. **文件级**（行首无缩进）的 `import` / `function` / `const` / `let` / `class`；
3. 全文件任意位置的 `function X(` 形参（粗粒度补一批）。

⇒ **箭头函数的形参不在其中**。而 `freeBaseRefs` 只收 `X.` / `X[` / `X(` 三种形态，
所以「形参被当属性基对象」这一类必然命中。

### 处置：改代码形状，**不放宽扫描器**

两个 `source` 改用**独立裸形参**传入：`(sel, patBody, patTitle)`，
体内用 `new RegExp(patBody)`。裸形参本来就是本作用域绑定，既干净又不触发扫描器。

**为什么刻意不放宽扫描器**：它当前能抓两个**真实**缺陷家族——
`nav`（0.15.2–0.19.26 真机 `nav is not defined`）与 `sleep`（模板串作用域）；
为「箭头形参」放宽就要动它的收集逻辑，而 ⑤/⑥ 两条回归钉正是靠这套逻辑站住的。
**风险大于收益** ⇒ 记下边界，不改。

### 代价（如实记）

写 `page.evaluate(() => X.foo)` 这类**共享受限**：页面侧回调只能用形参与内建全局。
已由 `test/challenge-heuristics.test.mjs` ④b 明文记录该边界，
并断言调用点确实按裸形参传（含「先剥注释再判代码」的说明——注释里会逐字提到 `PAT.body`）。

### 若要继续

给扫描器补**箭头形参收集**（须同时保留 ⑤/⑥ 两条回归钉与 ⓪ 自检的既有断言），
并在 ⓪ 里加一条「箭头形参不得被误报」的正例。**改之前先跑 ⓪**——那是判据自身的护栏。

## 78. ★ **`comparison-view.js` 把账号 label 裸拼进 `innerHTML` ⇒ 存储型 XSS 面**（2026-10-17 登记，**已修，0.19.92**）

> **2026-10-21 状态更新（0.22.0）**：`lib/comparison-view.js` 与其路由 `/__webcode/comparison`
> 已随「并发会话」一并删除（它是并发面板 0.17 时代的静态页前身，0.19.55 之后**界面上无入口**）。
> **因此这条缺陷在结构上不再复现的路径已经不存在**——不是「修好了」，是「被修的那段代码没了」。
> **但结论仍然有用**：`escapeHtml` 缺位的判据与「源码级护栏只证转义在场、不证浏览器里真执行」这条
> 边界声明，是本仓库处理「外部数据进 DOM」的通用立场。**若将来再有任何 `innerHTML` 模板，照这条立场办。**
> 下面正文保留原样（`test/comparison-view.test.mjs` 已随模块删除）。

### 缺陷现场

`renderComparisonView({ allSlots })` 把账号槽投影成 `siteOptions`（`{key, label}`），
`label` 是**账号昵称**（来源 `account-cache.js` 落盘缓存，非本机用户即时输入），
经 `JSON.stringify(siteOptions)` 嵌入页内 JS，再由页内 `createColumn()` 拼 `<option>`：

```js
// 修前（危险）：label/key 裸拼进 innerHTML
\${allAccounts.map(a => \`<option value="\${a.key}">\${a.label}</option>\`).join('')}
```

含 `<img src=x onerror=...>` 的昵称会被浏览器当标签解析 ⇒ 存储型 XSS。
HTML 经 `/__webcode/comparison`（`index.js:4799`）原样返回，受 `csrfSafe` 三道闸保护，
但「本机进程可直连 127.0.0.1」是已知边界（`security-review.md` §6.3.1），
故仍是可被本机恶意进程触发的注入面。

### 修复

```js
// 修后：label/key 均经 escapeHtml（页内函数，textContent 反读实现）
\${allAccounts.map(a => \`<option value="\${escapeHtml(a.key)}">\${escapeHtml(a.label)}</option>\`).join('')}
```

### 护栏与边界

`test/comparison-view.test.mjs` 3 项，**源码级**（与 `captcha-gate` ④b 同款）：
断言模板里 `escapeHtml(a.key)`/`escapeHtml(a.label)` 在场、裸拼旧形态不在场。
⚠ 与 #75 同一诚实边界：源码级护栏只证「转义在场」，不证「浏览器里真执行」——
不在此冒充。

## 77. ★ **`update.js` 的 `profile` 参数未经校验拼进 `shell:true` 命令 ⇒ 命令注入面**（2026-10-17 登记，**已修，0.19.92**）

### 缺陷现场

`installLocalTarball`（`update.js:288`）在 Windows 上：

```js
child = process.platform === 'win32'
  ? spawn('dsh ' + args.slice(0, -1).join(' ') + ' "' + spec + '"', { shell: true, windowsHide: true })
  : spawn('dsh', args, { windowsHide: true });
```

其中 `args = ['plugin', '--profile', <profile>, 'add', spec]`，`profile` 来自
`POST /__webcode/update` 的 body（`web-control.js:1570` 只 `String().trim()`）。
`shell:true` 下 Node **不替参数加引号**，含 `;`/`&`/`$(...)` 的 profile 值会
以当前用户身份执行任意命令。攻击者面 = 「本机进程可直连 127.0.0.1」。

### 修复

新增纯函数 `isSafeProfileName`（`/^[a-z][a-z0-9_-]{0,31}$/`），
`installLocalTarball` 在拼命令前先拒，非法值返回
`{ ok:false, error:'profile 名不合法：…' }`。拒绝大写（profile 名事实全是小写）、
空格、shell 元字符、超长、`-` 开头（防 `--xxx` 注入额外参数）。

### 护栏

`test/update.test.mjs` 新增用例（合法 4 例 + 非法 13 例），共 18 项。

## 76. ★★ **doubao 的「助手回复选择器」选不中 ⇒ `replyChars:0 / selectorHit:false` 是假读数**（2026-10-17 登记；**2026-10-17 0.19.89 已修**——零发送真机复验 `replyChars 0→150 / selectorHit false→true`；逐站真机验证见 0.19.91）

### 现象（两条独立只读取证，零发送）

**读数 A（驱动侧，真机）**：doubao 上**恒定**报

    turn timeout scene: {"captureAlive":true,"replyChars":0,"selectorHit":false}

**读数 B（只读导航到同一会话页，零发送）**：页面上**确有一段完整的模型回复**——
截图可见（`.tmp/real-lane/out/doubao-moderation-20261016.jpg`），
DOM 也能数出来。

**读数 C（候选选择器逐条试，零发送）**（`test-mock/doubao-answer-selector-candidates.mjs`）：

| 选择器 | 可见命中 | 最内层文本 |
| --- | --- | --- |
| **驱动现在用的兜底串** `.markdown, [data-message-author-role="assistant"], .ds-markdown` | **0** | 0 字 |
| `.receiveMessage` | 0 | 0 字 |
| **`[class*="receiveMessage"]`** | **3** | **150 字**（正是那段回复）|
| `[class*="message-list"]` | 2 | 35 字 |
| `[class*="markdown"]` / `.ds-markdown` | 0 / 0 | 0 字 |

⇒ **驱动的选择器在 doubao 会话页命中 0 个节点**，而页面有内容。

### 根因

驱动实际用的是 `answerSelectorFor('doubao')`（`lib/browser-driver.js:315-318`）：
站点声明优先，**未声明则逐字返回兜底串**。doubao **没有声明** `answerSelector`
⇒ 落在兜底串上，而**兜底串只服务 DeepSeek 形状**
（`browser-driver.js:305-306` 的契约第 3 条逐字写着：
「新增站点若形状不同，正确做法是去 `providers.js` 声明，**不是**改这里」）。
doubao 的真实助手容器类名含 **`receiveMessage`**。

### 为什么这是**高**severity（且它解释了两件既有结论）

1. **`replyChars:0` 与 `selectorHit:false` 与页面实际内容无关**，是**恒假读数**。
   而 `browser-driver.js:3637-3640` 的注释把 `selectorHit:false` 定义为
   「我们的选择器对这个站点是瞎的」——**它本来就是设计用来暴露这种现场的**，
   只是没人去看 doubao 的读数。
2. **它解释了第 ③ 项 doubao 的 FAIL**：即使网页正常回复，桥也**读不到**，只能等到超时。
   ⇒ 那次 FAIL 的归因（超时）**方向没错，但真因不是「网页没回」**。

### ★ 它同时改写了 #63 的结论

在 #75 修好、那段判据**第一次真的跑起来**之后重跑 doubao，
**`probe` 行第一次打出来了**（这本身证明 #75 的修复生效）：

    captcha probe at timeout (no hit):
      frames:[{url:…/chat/38447511625363202, basis:null,
               probe:{bodyLen:2355, kws:["图片","安全"], titleLen:12}}, …]

但**只读**导航过去读到的标题是 **「不文明用语提醒 - 豆包」**——
那是站点的**内容审核**提示，**不是人机验证**；正文里的「安全」「图片」是**普通回复用词**。
⇒ **#63 在那次复跑里根本没有出现**，归因「未命中」是**正确的**（当时确实没有验证码）。
⇒ **#63 的状态应改成**：**未复现**（本轮真机没弹验证；此前 2026-10-14 的截图证据仍在，
但**不能**再说「修完仍失败」——那次失败的真因是本缺陷 #76）。

### ★ 复验（2026-10-17，**零发送**：只读导航到同一会话页 + 逐字复刻驱动那段读数）

修法：给 doubao 声明 `answerSelector: '[class*="receiveMessage"]'`（读数依据见上表）。

```
修前（旧兜底串 · 同一页面）：{"replyChars":0,  "selectorHit":false}   ← 真机超时读数就是这个
修后（新声明   · 同一页面）：{"replyChars":150,"selectorHit":true}
```

⇒ **`selectorHit` false → true、`replyChars` 0 → 150**，在**同一页面**上用**同一段读数代码**得到。
判据脚本：`test-mock/verify-doubao-answer-read.mjs`（**零发送**，且**逐字复刻**
`browser-driver.js` 超时现场那段 `[...querySelectorAll(sel)].pop()` —— 验的必须是同一件事）。

**护栏**：`test/answer-selector.test.mjs` **判据 6**——真机名单里的站点必须声明
`answerSelector`，且**逐字等于**记录的真机读数（换选择器必须先重取读数）。


### ★ 2026-10-17 追加：**已声明的选择器逐站真机验证**（零发送，`test-mock/verify-answer-selector-live.mjs`）

判据 6 只能钉「声明值 == 记录的真机读数」，**不能**证明「声明真的能命中」——
那一步已补测（只 `goto` 各站已有会话地址 + 与驱动同源的 `[...querySelectorAll(sel)].pop()`）：

| 站点 | 四态 | 读数 |
| --- | --- | --- |
| **zai** | **PASS** | `visible=6`、`replyChars=202`（文本正是 item ③ 那条工具闭环，含标记 `SV-MARK-SLWMNS26`）|
| **doubao** | **PASS** | `visible=3`、`replyChars=150` |
| **glm** | **BLOCKED** | 页面标题「**滑动验证页面**」⇒ 阿里云 WAF 页，页面上没有回复节点 ⇒ 命中 0 是**必然**的，**不是**选择器缺陷 |

⚠ **首版脚本把 glm 的「命中 0」记成 FAIL，是错的**（本轮第 4 次「读数对、解释错」）：
WAF 页上没有 composer/回复节点，命中 0 是**外部条件**的必然结果。
已按四态纪律改为 **BLOCKED**，并复用 `challenge-heuristics` 的**唯一真源**判「是不是风控页」，
**不另写词表**（与 #62「站点侧限流被误记成 FAIL」同族）。

### 若要继续（原计划，现已被上面的修法覆盖大半）

1. 按只读读数给 **doubao** 声明 `answerSelector`（含 `[class*="receiveMessage"]`）；
2. 同法逐站取 **zai / kimi / qwen** 的**真实**助手容器——**引擎的兜底串都不该盲信**
   （zai 与 glm 各自声明了，其余 8 站全落在 DeepSeek 兜底串上）；
3. 加护栏：`answerSelectorFor(site)` 对**每个真机跑过的站点**必须能命中该站会话页的助手节点。

⚠ **本条与「#63 到底修好没有」是两件事**：先把「读得到回复」修好，
才谈得上判断验证码归因是否正确。

## 75. ★★ **`page.evaluate` 传 4 个实参 ⇒ 那段判据「从来没跑过」**（2026-10-16 登记，**已修，0.19.87**）

### 一句话

**这是 0.19.83 的 #63 修复「真机复验失败」的真正原因**——
那段验证归因代码**从未执行过**，因为它每次都在**第一行之前**被 Playwright 同步抛掉，
而异常被紧随其后的 `.catch` 吞成了「没命中」。

### 契约（离线实证，原文照抄）

`playwright-core` 的签名是 `evaluate(pageFunction, arg)`——
**pageFunction 之外只许再有一个 arg**。传多了它**同步抛**：

```
Error: Too many arguments. If you need to pass more than 1 argument to the function
wrap them in an object.
```

实证脚本：`.tmp/audit-adaptation/verify-evaluate-argc.mjs`（用**仓库自带 chromium**，
不依赖 headless shell），逐条打印「3 个实参 → 回调收到几个」「`new RegExp(undefined)` 抛什么」。

### 为什么它是**高危**形状（不是「参数写错」这么轻）

它**抛得早、又几乎总带 `.catch`**：

```js
f.evaluate(fn, a, b, c).catch(() => null)   // 表达式抛 ⇒ 异常变 null
```

调用方看到的是「没命中 / 没读到」，而**真相是那段判据从未运行**。
⇒ 与 #63 完全同型：**「工具自己制造假结论」**。

**真机后果（#63 / #75 串联）**：0.19.83 给 doubao 加的**超时点验证归因**写成
`f.evaluate((sel, patBody, patTitle) => …, sel, PAT.body, PAT.title)`（**4 个顶层实参**）
⇒ 复验读数是 `web turn timed out`，**既没命中验证码、也没打出 probe 诊断行**
——那正是「代码没跑」的指纹。

### ★ 最刺眼的一点：当时**源码级护栏全绿**

`test/captcha-gate.test.mjs` ④b 只断言「源码里有 `page.frames?.()` 这个字符串」。
**护栏只证明「字符串在场」，不证明「跑得起来」。**
⇒ 本仓库记过的「护栏逃逸 / 判据是装饰品」，这一次付了真机代价。

### 全仓普查（读数）

`lib/` + `test-mock/` 里 `X.evaluate(...)` 传 **≥3** 顶层实参的调用 = **恰好 1 处**，
就是这一处。

⚠ **普查首版把阈值写成「>1」**，于是把 **32 处正确**的 `fn, arg` 全报成缺陷
——**一次假读数**（与「#73 把测试合成数据当真机形状」同族的错误）。
阈值正确值是 **3**：`pageFunction` 自己占第一个位置；`fn + 1 arg` 是契约内的**正确**用法。
另外，接收者正则首版写成 `(\w*(?:page|frame))\.evaluate`，
**漏掉了 `f.evaluate`**（frame 存在变量 `f` 里）——而那正是缺陷点本身。两处都已改正。

### 修法

参数收进**一个对象**（Playwright 契约内唯一的多值形态）：

```js
f.evaluate((o) => { … o.patBody … }, { sel, patBody, patTitle })
```

### 护栏（双判据，缺一不可）

`test/evaluate-argc.test.mjs`：

1. **源码级**：`lib/` + `test-mock/` 里 `evaluate` 顶层实参不得 ≥3（防回归的网）；
2. **行为级**：真的起浏览器，断言「传 3 个实参**确实抛** `Too many arguments`」、
   「单对象正常」、且 **#63 的 doubao 真机原文在正确传参下必须命中**
   （最后一条同时证明「修完之后那段判据真的跑得起来了」）。

⚠ 两条都需要：只有 ①，判据可能基于一条**过时的**契约；只有 ②，新写的违规调用不会被抓。

### 另一个产物：把「逐 frame 扫描」的编排抽成纯函数

`lib/captcha-gate-scan.js` 的 `scanFramesForChallenge`（遍历 / 命中即停 / probe 汇总 /
`frameError` 如实记）。抽它的**理由就是 #75**：编排逻辑原先写在超时回调里、依赖真实 `page`
⇒ 只能写源码级护栏。抽出来后用**假 frame** 离线驱动
（`test/captcha-gate-scan.test.mjs` **7/7**：命中即停 / probe 汇总 / frameError 如实记 /
跨域抛错不挡真命中 / 空列表不抛）。

**反向变异**（三条，全部变红）：① 静默吞 `frameError` ⇒ **5/7**；
② 命中不即停 ⇒ **5/7**；③ 未命中不汇总 `probe` ⇒ **3/7**。

### 边界（如实记）

- **doubao 真机仍未复验**：本修让那段代码**第一次真的跑得起来**，
  但「跑起来之后能否命中 doubao 的验证码」仍需真机读数；
- 本轮**零真机发送**（glm/zai 额度已尽）。

## 74. ★ **兼容别名 `deepseek-web` 的目录条目漏了 `acceptsImages`**（2026-10-16 登记，**已修，0.19.86**）

### 现象（两个口径给出**相反**答案）

同一个模型有**两条取数路径**：

| 路径 | 取数 | 谁消费 |
| --- | --- | --- |
| **目录路径** | `listAllModels()` 的条目 | `web-control.js` 的 `GET models`（`:968`）与 `GET context-windows`（`:999`）**原样返回** |
| **解析路径** | `resolveWebModel(id)` | `index.js:1270` 的 `inputModalities` —— **护栏** |

实测（修前）：

```
listAllModels() 找到 17 条，其中 1 条两条路径不一致：
  ★ 不一致 deepseek-web: catalog=false resolve=true
```

根因：别名条目在 `lib/providers.js:963` 是**手写**的，**漏了 `acceptsImages` 字段**
（显式为 `undefined` ⇒ 按假处理），而 `resolveWebModel('deepseek-web')` 解析到
**同一个** DeepSeek 模型是 `true`。

⚠ **为什么不是「差一个字段」这种小事**：`deepseek-web` 正是 **`DEFAULT_MODEL_ID`**
（`providers.js:1024`）⇒ 这条不一致落在**默认模型**上。

### 为什么危险（代价方向与 `index.js:1263-1266` 的注释同源）

`inputModalities` 是**护栏**，不是可选元数据：宿主**只在它明确不含 `'image'` 时**
调 `projectImagesForTextModel()` 把图片换成文字占位
（`dsh-llm/lib/index.js` 的那处判定）。声明错方向时
**harness 截图会在到达桥之前就被剥离**，症状是「网页端说没图」——
而**桥这边看不到任何异常**。

⇒ 一个漏掉的字段，足以让那条护栏在**默认模型**上静默失效。

### 修法

别名条目与真条目**同源取值**，不再手写第二份：

```js
const dsMain = DEEPSEEK.models[0];
out.push({ … , acceptsImages: dsMain.acceptsImages === true, … });
```

⇒ 将来给模型表新增字段时，别名条目不会再漏（两者从同一处投影）。

### 验证

- **实测**：`listAllModels()` 17 条里不一致数 **1 → 0**；
- **护栏**：`test/provider-surface.test.mjs` **判据 8**——逐条比对
  「目录条目」与「`resolveWebModel` 解析值」，并额外盯住 `deepseek-web`（默认模型）；
- **反向变异**：把 `acceptsImages` 再从别名条目删掉 ⇒ **7/8 红**；恢复 ⇒ **8/8**。

### 边界（如实记）

本判据只查「两条路径**同值**」，**不查**「该值是否符合**真机**事实」——
后者要真机读数（见 `.tmp/image-verify/IMAGE-VERIFY-RESULTS.md` 的四态：
zai PASS / doubao UNVERIFIED / kimi·glm BLOCKED）。
⇒ **#74 的修复是「消除自相矛盾」，不是「证明图片能力」**，两件事不能混。

## 73. ★ **真实取证日志被测试合成回复污染**（2026-10-16 登记，**已修，0.19.83**）

### 现象（两条独立实测读数，逐条可复核）

`~/.dsh/logs/webcode-bridge-replies*.log` 是**真机取证的唯一原始记录**
（`reply-log.js`：未归一化、未截断、逐字）。但它里面混着**测试写进去的合成回复**：

| 读数 | 方法 | 结果 |
| --- | --- | --- |
| ① 单次污染 | 跑一次 `node test/auto-continue.test.mjs` 前后数 `session=auto-cont-1` | **34 → 36（+2）** |
| ② 全量污染 | 按会话 id 形状分类 3644 条 | **非真机会话 2065 条**（`auto-*` / `fence-tail` / `headless-tail`…），**真机会话（`session-<uuid>`）只 1579 条** |

### 根因

守卫只认 `process.env.NODE_TEST_CONTEXT`，而它**只在 `node --test` 下由 runner 设置**。
本仓库因「本机 `spawnSync` 调外部程序 EPERM」而**文档化要求逐文件跑**
（`node test/xxx.test.mjs`）——**那种跑法根本不设这个变量** ⇒ 守卫失效。

### 它造成的实际误导（这一轮**真的发生了**，因此值得单独登记）

本轮做第 ④ 项（按厂家适配工具调用）时，先跑了一版 `audit-reply-shapes.mjs`，
读出「deepseek 321 条 UNPARSED」，其中一条形状占 **88 条**。
按照那条读数去改解析器**几乎必然是错的**——因为：

- 那段文本带 **`D:/x.js` / `old_string:"a"` / `new_string:"b"` 这种占位值**；
- 201 条只落在 **4 个逐字片段**上，横跨 **9 个 `auto-*` 会话**；
- 会话名是测试里写死的（已用 `grep` 在 `test/auto-continue*.test.mjs` 逐条对上）；
- 同一会话内间隔是**工整的 20s / 30s**（探针节奏，不是人的节奏）。

⇒ **真机会话 0 条**。也就是说：**它是一条「真实模型从不这么吐」的形态**。
**假读数比没有读数更贵**：照它改代码，会为测试合成样本增加解析宽容度，
而真实链路上什么也没修好。

### 修法

新判据三条，**任一命中即拒写**（宁可少写，也不污染）：

1. `NODE_TEST_CONTEXT`（原判据，`node --test` 下由 runner 设置）；
2. ★ **调用栈里出现本仓库 `test/` 或 `test-mock/` 的 `.mjs`**——**与跑法无关**，
   逐文件跑同样命中（这是本条修复的关键）；
3. 显式传 `opts.dir` 的写入**照常放行**（测试自己的用例不受影响，文件头注已写明
   「全部用例显式传 `opts.dir`」）。

### 验证

- **修前/修后**：同一条命令（`node test/auto-continue.test.mjs`）的污染 delta
  **+2 → 0**；
- **护栏**：`test/reply-log.test.mjs` 新增 ★ 两条——① 测试上下文里不传 `opts.dir`
  必须返回 `null`（**两种跑法都断言**）；② 显式 `opts.dir` 仍必须落盘（守卫不能宽到
  把测试自己的用例也拦掉）；
- **反向变异**：禁用栈判据 ⇒ **7/8 红**；恢复 ⇒ **8/8**。

### 已知边界（如实记）

栈判据依赖 `Error().stack` 里出现测试文件路径；若将来测试**改从别的入口**调用
（不经 `test/` 目录的文件），该判据回落为原行为。因此**显式 `opts.dir` 才是测试写入的正路**，
栈判据只是「逐文件跑」这一常见跑法的兜底。

### 若要继续

- 清理既有污染：日志里 2065 条非真机条目**仍在**（本修只阻止新增，**不删旧数据**——
  删真机取证目录属于用户数据，须先向用户报备）；
- 审计脚本已改为**只统计 `session-<uuid>` 真机会话**（`.tmp/audit-adaptation/audit-real-shapes.mjs`），
  避免同类误导再发生。

## 66. **无站点化「工具调用 + 思维链」适配：8 站共用一条 default 变体**（2026-10-15 登记，**未修，缺真机读数**）

### 用户原话（逐字）

> 「另外你的思维工具调用不同厂家模型适配没做啊！」

**属实。** 本轮审计（`.tmp/audit-adaptation/SITE-ADAPTATION-AUDIT.md`）给出精确读数。

### 现算读数：变体粒度 vs 厂家数量

`variantIdForSite` 现算（不照抄注释）：

| 变体 | 命中站点 | 教学形状 |
| --- | --- | --- |
| `official` | deepseek | DeepSeek 官方训练模板 |
| `glm` | glm | ````json` 代码块（因网页有内置执行器抢标签）|
| **`default`** | **chatgpt, kimi, qwen, doubao, grok, claude, gemini, zai（8 站）** | `<tool_call>{…}</tool_call>` 标签 |

⇒ **只有 3 条变体，而厂家有 5+ 个**：除 GLM / DeepSeek 外，**8 站的工具调用教学逐字相同**。
`transportNoteFor('kimi'|'doubao'|'zai'|'qwen'|'chatgpt')` 的输出经核对**逐字一致**。

### GLM 的先例证明「站点差异是真实的」

GLM 单独用代码块变体，不是审美选择：它的网页**对正文里的调用标签有原生执行器**
（只认它内置的 search/open/click/find）⇒ 标签形状会被**抢走执行**并回灌 unknown tool call。
`prompt-variants.js` 的 glm 条目与 `agent-preset.js` 的 `GLM_TRANSPORT` 都逐字记着这条。
⇒ **既然一站需要专属变体，就不能假定另外 8 站都不需要**。

### 已知的站点特有风险（但**都没有真机读数**）

| 站点 | 风险 | 证据状态 |
| --- | --- | --- |
| **doubao** | 网页原生标签是 `<seed:tool_call>{"name":…}</seed:tool_call>`。**解析器认它**（`agent-preset.js:2712` 的宽容外壳）、**设置页曾教它**、而**教学侧零出现** ⇒ 网页是否接受桥发的默认形状、是否像 GLM 那样抢标签 | **【待验】** |
| gemini | `dom` 解码器（无 SSE）⇒ 工具调用靠 DOM 抄文本，时序与前 8 站不同 | 【码证】 |
| 其余 6 站 | 无已知特有风险 | 本审计 |

### 为什么**未修**

按本仓库纪律「**没有真机读数就不声明选择器/不声明变体**」。
**同一晚的代价就摆在眼前**：Lead 在 GLM 发图上连猜三次全错（第二次把图**传成了用户的账号头像**），
全部因为「没有读数就猜 DOM」。⇒ 给 8 个站点凭空加变体，是把同一个错误放大 8 倍。

### 若要继续（下一步）

1. 逐站在真机上发一条「请调用 read 工具读 README.md」，观察两点：
   - ① 网页是否**抢走** `<tool_call>` 标签（像 GLM）；
   - ② 网页是否**接受**桥发的默认形状（能否解析出调用）。
2. **有读数才谈得上按厂家适配**；每条新变体必须挂一条真机证据（照 GLM 的先例）。
3. 落点：`lib/prompt-variants.js` 的 `VARIANT_SPECS` + `lib/agent-preset.js` 的对应教学常量
   （教学侧仍只能有一处定义）。

### 顺带确认：设置页与真源不一致的那条**已修**（同轮）

`settings-page.js` 原先手写第二份协议文本（含教 `seed:tool_call`、kimi/qwen 段缺 `mcp_action`），
已改为**运行时从 `agent-preset.js` 取真源**（红线 3），并加护栏
`test/settings-transport.test.mjs` ⑦（正向 + 反向 + 缺省不回落），反向变异已验证变红。

## 65. **kimi / doubao 声明了 `loginProbe` 但真机 ok 特征命中 0**（2026-10-14 第二轮登记；**2026-10-19 本轮已修声明 + 修水合时机**——精确子集 + judgeLoggedIn 有界等 ok 可见见正文）

### 现象

Phase 2 两站的 `login.basis` 都是 **`probe-fallback`**（= 按 #53 三态是 `uncertain`，**猜的**），
但两站的副本**确实已登录** —— Lead 独立核对（只读开同一副本）：

| 站点 | 语义证据 |
| --- | --- |
| kimi | 昵称 `TYZ0712`（`button.user-profile-trigger`）、`access_token` / `refresh_token` 在 localStorage、**无**可见「登录」字样 |
| doubao | 昵称 `aaa`、`flow_web_has_login` 在 localStorage、**无**可见「登录」字样 |

⇒ **声明与真机元素名不符**，与 **#59**（doubao `loginProbe.ok` 与同文件 `accountProbe.avatar`
口径不一致）、**#53**（靠输入框兜底谎报）**同族**。

### 修复状态（2026-10-19 本轮，工作树未发版）

`lib/providers.js` 分层常量：`KIMI_ACCOUNT_NAME_SELECTORS=['span.user-name']`、`KIMI_LOGIN_AVATAR_SELECTORS=['img.user-avatar']`、`KIMI_ACCOUNT_AVATAR_SELECTORS=[...精确子集, 'img[src*="avatar.moonshot.cn"]']`；`loginProbe.ok` = 精确子集拼接（live c1v1），宽串 moonshot（live c3v3，会命中侧栏插件图标）**只进 accountProbe.avatar**（身份打分），不得用于登录判定。
护栏：`test/login-state.test.mjs` ⑨b（精确子集逐字 + 禁止宽串进 ok + accountProbe 保留宽集合）+ ⑨c（字面量唯一）。测试 **15/0**；变异「宽串塞回 ok」**12/2 → 还原 15/0**。
**2026-10-19 追加真机新现场（修的是「时机」不是「声明」）**：Wave2 kimi 的 `login.basis=UNVERIFIED(probe-fallback)`；live 只读取证显示登录特征**水合晚于判定**——domcontentloaded 后 +1.16s/+1.58s/+1.61s 采样 `span.user-name`/`img.user-avatar` 均 0，到 **+4.2s** 才 1/1（`.tmp/live-2026-10-19/raw/wave2probe-2026-10-19T14-12-39.json`）。修法：`judgeLoggedIn` 的 ok 分支在「composer 可见但 ok 未命中」时有界等可见（5s），窗口耗尽才回落；fresh 行为与 bad 分支不变。

### 若要继续

1. 按 `test-mock/probe-account-identity.mjs` 的真机读数**逐站**补 `loginProbe.ok`
   （kimi 的候选：`img.user-avatar`；**不要**用 `img[src*="avatar.moonshot.cn"]`——
   游客页会命中 3 个工具图标，site-kimi 已实测）；
2. 加一条护栏：**`loginProbe.ok` 必须与 `accountProbe.avatar` 同源**（两条口径不一致就是这个缺陷的成因）。

## 57. **`strictModelType` 是死声明，真正的严格模型核验是一行硬编码 `siteId === 'deepseek'`**（2026-10-14 登记；**2026-10-19 本轮部分修**：消费者已接 `contract.strictModelType`，全量闸门留后续）

### 现象（【码证】）

`lib/contract.js:23` 与 `:51` 为各站点声明了 `strictModelType: true/false`，
（2026-10-14 时）全 `lib/` 零消费；2026-10-19 本轮已接消费者（`browser-driver.js:4186` 读 `contract.strictModelType`）。修复前的「严格模型核验」是
`lib/browser-driver.js:3907` 的一行硬编码：

```js
if (siteId === 'deepseek' && …)
```

### 为什么这是**高**severity 而不是「代码整洁问题」

它正是 `AGENTS.md` §4 第 1 条点名的**红线字段**：

> 1. **绝不静默降级模型** —— `strictModelType` 站点实际请求的元数据与所选模式不符时必须报错。

⇒ **改契约上那个布尔值会得到一个静默无效的改动**：看着像给某站点开了严格核验，
实际什么都没变（因为没人读它）。这与本仓库反复记过的「声明层与实现层分叉」同源。

### 同族：另外 6 个契约字段也零消费

`requestMetadataKeys` / `siteOrigin` / `decoder` / `experimental` / `expectedModelType` /
`completionPath(s)` —— 真源都在 `site.*`（`providers.js` 的站点声明）上，
契约里那份只是**影子副本**。

### 修复状态（2026-10-19 本轮，工作树未发版）

消费者已接：`lib/browser-driver.js:4186` 改为 `if (contract.strictModelType === true && …)`，语义与旧硬编码 `siteId === 'deepseek'` 等价（deepseek=true、其余=false，不新增行为）。护栏 `test/answer-selector.test.mjs` 判据 7（逐站点值）+ 判据 8（源码级读取、禁止回退）；测试 **8/0**；反向变异「回退硬编码」**7/1 → 还原 8/0**。
⚠ 按 Lead 口径：**全量「契约字段必须有消费者」闸门不在本轮**，本条只算**部分修**，闸门留下一步。

### 若要继续

1. 把 `browser-driver.js:3907` 的判据改成**读契约字段**（站点差异收口回声明层）；
2. 加一条闸门：**契约里声明的每个字段都必须有生产消费者**（否则字段会继续长成装饰品）；
3. 反向验证：把某站点的 `strictModelType` 从 `false` 改成 `true`，
   该站点在元数据不符时**必须真的报错** —— 这条现在会**静默通过**，就是缺陷的判据。

## 58. **思考档位下发：三个站点在真机上走不通**（2026-10-14 登记，**同日全部修复**）

### 背景：为什么这条值得单独登记

本轮用户纪律是「**三项前置（提示词 / 思维链 / 工具调用）全部做完，才能进行真实操作**」。
这条纪律**当场救场**：四个已登录站点里**三个**的 cot 前置在真机上根本走不通。
若先发真消息，这些缺陷会被误记成「站点风控」或「网页不稳定」——
而它们**都是桥的缺陷**。

### ① glm：三层根因（每层都由真机 trace 取出）

| 层 | 事实 | 真机读数 |
| --- | --- | --- |
| 1 | 子菜单入口「思考强度」在**尚未打开的**模型弹层里，旧实现在此直接 `fail` | 弹层未开时 `getByText` 命中 **0**；先点一次 `.think-mode-trigger` 后立刻 `count=1 / visible=true` |
| 2 | 档位条目是**裸 `div.think-mode-item`**（无 `role`、无 `data-state`）⇒ 不在 `CLICKABLE` 白名单 ⇒ 候选池空 | `poolSize=0`，三档全 false |
| 3 | 补 `optionSelector` 后仍失败：`.think-mode-item` 同时命中**左列模型行**（`GLM-Flashnew5.3-Flash，回复速度快`）与**右列档位条目** | `filter({hasText:'快速'})` 匹配 **2** 个 ⇒ 严格模式 `isVisible()` **抛错** ⇒ 被 `catch` 吞成 `false` |
| 4 | 重试时只重开模型弹层、**没重新展开子菜单** | 同一轮里 `快速` 成功后 `深度` 必失败 |

**为什么能长期存活**：`极致` 恰好走**幂等快路**（网页已是该档 ⇒ 一眼判定成功、一次 DOM 都不碰），
所以「三档里有一档能过」这个假象让真机复跑看起来是绿的。

**修法**：补 `optionSelector`；`CLICK_EFFORT_OPTION` 支持 `{want, selector}` 且**限池后**才启用
**前缀**判据（GLM 真实条目是 `深度处理复杂任务` 这类前缀形态，旧的 `endsWith` 恒 false）；
`click-option` 改为 **locator 优先 + 页面侧兜底**；重试时重新展开子菜单。

### ② doubao：★ 一次**自己改法被真机证伪**（方法论教训）

**真机读数**：两条目 `aria-checked` / `data-state` **皆为 null**（全页 TRUE 计数 = 0）。

**第一版改法（新增 `menuitem-svg` 口径：读弹层里带对勾 svg 的那条）经实测证伪**：
豆包的 radix 菜单**点完条目后立刻关闭**，回读那一刻 `role="menuitem"` 条目**已不在 DOM**
（trace：`afterClick_*` 各采样点 menuitem 数 = 0）。

> **⇒「读弹层选中项」这一类口径（`aria-checked` / `menuitem-svg`）对豆包结构性不可用：
> 不是判据不对，是读的时机窗口不存在。**

**教训**：**口径对不对，必须连「读的时机」一起证**；只证「判据能区分选中/未选中」是不够的。

**最终修法**：`effort-text` —— 真机 trace 显示点完后触发钮文本
**从 `豆包 快速` 变成 `豆包 专家`**；该段已声明 `triggerText:'豆包'`，
`effortFromTriggerLabel` 剥掉锚点即得档位（**无需新增页面侧函数**；第一版那个已整体撤掉，不留死代码）。

### ③ kimi：二级菜单被判为不需要

与 glm 同一条链，修复后真机复跑 **2/2 PASS**。

### 判据与反向验证

```
node test/think-effort.test.mjs → 27/27 pass exit 0
真机零发送回归：glm 1/3→3/3、doubao 0/2→2/2、kimi 2/2、zai 3/3（连跑三次稳定）
```

| 反向变异 | 读数 |
| --- | --- |
| doubao 回读退回旧 `aria-checked` | **26 pass / 1 fail（exit 1）** ✔ |
| 删掉 glm `optionSelector`（真机复跑） | **3/3 → 1/3**，错误与修复前逐字同形 ✔ |

**⚠ 次生事故（如实记）**：第一版反向验证用 `Set-Content` 写回**破坏了文件编码**
（中文全丢、1087 行变 778 行）。已 `git checkout` 恢复，改用
`[System.IO.File]::WriteAllText(path, text, UTF8Encoding($false))` 重做。
> **教训**：变异测试前先备份；**写回必须指定无 BOM UTF-8**；否则「还原」本身变成一次事故。

### 仍未做（诚实边界）

**修复后未做端到端真实发送**。本轮真机发送次数 = **0**（全部真机操作只读）。

## 59. **doubao `loginProbe.ok` 与同文件 `accountProbe.avatar` 口径不一致 ⇒ 已登录被判「不确定」**（2026-10-14 登记；**2026-10-19 本轮已修**——同源常量+护栏；Wave2 doubao 真机 `login.basis=probe-ok` 终证）

### 用户是对的，我和子智能体都读错了一次

用户原话（逐字）：

> 「不是，你自己看左下角的登录啦啊，我看头像没有吗？只是每次都有一个广告界面要先固定点×先，**aaa 账户头像都有了**」

**Lead 开有头窗口复核**（用户指令「你自己看」）：

| 判据 | 声明 | 真机命中 |
| --- | --- | --- |
| `loginProbe.bad` | `button:has-text("登录"), a:has-text("登录"), …` | **0**（已登录 ⇒ 按钮消失，**正确**） |
| `loginProbe.ok` | `[class*="avatar"], .user-avatar, img[class*="avatar"]` | **0** ❌ |
| `accountProbe.avatar`（**同一文件** `:451-454`） | `img[src*="passport.byteacctimg.com/img/user-avatar"]` | **1**（`36x36@17,850`） |
| `accountProbe.name` | `span.min-w-0.overflow-hidden.text-left` | **`aaa`**（逐字） |
| 生产 `judgeLoggedIn` 复刻 | — | **`probe-fallback`** ⇒ 按 #53 三态 = `uncertain` |

**根因**：真实头像的 class 是 `rounded-full object-cover select-none mr-8 h-36 w-36`，
**不含 "avatar" 字样**（那个词只出现在 `src` 的 `/img/user-avatar/` 里）；
而**同一份声明里**的 `accountProbe.avatar` 早就有正确选择器。

⇒ **两处口径不一致，导致已登录的 doubao 被判成不确定**（面板不显示「已登录」）。

### V1 复核官补充：判据**双向都不可靠**

21:44 那次 `bad.count=1`（**假阴**）→ 22:00 那次 `bad.count=0` + 头像在（**假阳** `probe-fallback`）。
报告 §5.3 曾写「该站当前实为未登录」，**已被推翻**；正确结论是「判据双向不可靠」，
与 #53 同型且**更严重**。

### 同现场另一条事实：全屏广告遮罩遮挡点击

屏幕上有一个 `fixed inset-0 backdrop-blur-[4px]` 的广告遮罩（「下载电脑版」带 ×）。
⇒ **任何「选择器点不到」的结论都必须先排除遮罩**。
site-glm 独立发现同型现象：首轮点击失败是因为 `el-overlay-dialog`（全屏遮罩）拦了 actionability，
关掉后同一选择器立即成功。

### 修复状态（2026-10-19 本轮，工作树未发版）

`lib/providers.js` 抽出 `DOUBAO_AVATAR_SELECTORS` 单一真源：`loginProbe.ok = DOUBAO_AVATAR_SELECTORS.join(', ')`、`accountProbe.avatar = DOUBAO_AVATAR_SELECTORS`（同引用）。护栏 `test/login-state.test.mjs` ⑨（运行时逐字同源 + 源码级同常量）+ ⑨c（选择器字面量全仓唯一）；测试 **15/0**；反向变异「ok 回退旧串」「avatar 换回手写字面量」各 **12/2 → 还原 15/0**。
✅ **真机终证（2026-10-19 Wave2）**：`site-verify --site doubao` 的 `login.basis=probe-ok` PASS（日志 `.tmp/live-2026-10-19/wave2/doubao-20261019-220613.log`、GATE-LEDGER #2）⇒ 新 `ok` 在已登录页按新声明实测命中。

### 若要继续

把 `loginProbe.ok` 改成与 `accountProbe.avatar` 同源（或直接复用后者），
并补一条「已登录 doubao」的正向护栏。

## 60. **`#53` 的三态是死代码：`loginState` 被同名简写覆盖**（2026-10-14 登记；**2026-10-19 本轮已修（API+面板可见）**——loginPhase 改名+三层转发+client 三态渲染+白名单归一，见 `doc/progress.md` 当轮；旧行号 :1548/:1586 已漂移）

### 现象（【码证】+ 活体反证）

`lib/browser-driver.js:1548-1555` 精心算出三态：

```js
loginState: (() => {
  const basis = …;
  if (basis === 'probe-ok') return 'verified-in';
  if (basis === 'probe-bad') return 'verified-out';
  if (basis === 'input-fallback') return effectiveLoggedIn === true ? 'verified-in' : 'verified-out';
  return 'uncertain';
})(),
loginVerified: (() => { … })(),
…
loginState,          // ← :1586（这是 :925 的登录**进度**变量：idle | launching | …）
```

JS 对象字面量**后写者胜** ⇒ `:1548` 的三态被 `:1586` 的简写**整个覆盖**，
**0.19.75 的三态从未到达面板**。

**活体反证（决定性）**：全部 10 行的 `loginState` **恒为 `idle`**，
而三态 IIFE 只可能返回 `verified-in` / `verified-out` / `uncertain` ——
`idle` **不在其中** ⇒ 逻辑闭环，不依赖推断。

另：`lib/index.js:4008` **没有转发 `loginVerified`**（实测 qwen 行无该属性）。

### 影响

面板显示不出「确定未登录」，用户看到的是「待确认」—— 正是 #53 想修但**没修成**的那个状态。

### 修复状态（2026-10-19 本轮，工作树未发版）

根因修法：`lib/browser-driver.js` 的登录**进度**变量改名 `let loginPhase`（`:1006`、`:1715` 透出、`:4909` 写入），三态 IIFE 的 `loginState` 不再被同名简写覆盖。集成收尾（F10-F13）：`lib/index.js:3985/:4017`、`lib/web-control.js:1624/:1646`、`bin/bridge-standalone.js:69/:71` 四组站点状态行全部转发 `loginState/loginVerified/loginPhase` 并经 `normalizeLoginState` 归一（`lib/accounts.js`，非法值/旧语义 idle·ready→`uncertain`）；`lib/client.cjs:6136-6164` 的 `statusLabel/statusClass/statusTitle` 消费三态（uncertain→「待确认」、灰色非红、title 写「无法确认（≠未登录）」并提示检测）。
护栏：`test/login-state.test.mjs` ⑦/⑦b/⑦c/⑧/⑧b（五处状态行 + 禁止 `?? 'idle'`）/⑧c（白名单正反例）；`test/client-render.test.mjs` ★#60（取 client.cjs 真实函数体求值）。
读数：login-state **15/0**、client-render **72/0**；变异 14 组（⑦b 13/1、⑧ 13/1、⑧b 14/1、⑧+⑧b 13/2、⑧c 14/1、★#60 71/1）全部还原绿。
⚠ 已知边界：① `loginPhase` 目前只有 API 透出、仓内无消费者（API 预留，不是 #57 式违规）；② 未初始化行（`loggedIn=null`+`uncertain`）面板显示「待检查」（旧行为）。

### 若要继续

1. 删掉 `:1586` 的简写（或把它改名 `loginPhase`，与三态字段分开）；
2. 补一条护栏：**同一个对象里不得有同名键覆盖**（这是可机检的形状）；
3. `index.js:4008` 补转发 `loginVerified`。

## 61. **qwen 登录：不是站点弹验证码，是登录循环 300s 墙钟 + 从不检测验证码**（2026-10-14 登记，**待用户手动一步**）

### 用户原话（逐字）

> 「qwen 不是我不想登录：是你的验证出了问题：rsyhnhln@qq.com 账号名这个：需要验证码向我提问，你得一并解决」

### 根因：桥的登录循环等不了人输码

| 时刻 | 事件 | 来源 |
| --- | --- | --- |
| 2026-09-30 01:42:18 | 用户请求 `rsyhnhln@qq.com` 的邮箱验证码 | 【实证】localStorage `email_otp_cooldown` |
| 2026-09-30 01:46:58 | 桥落盘 `login wait timed out` | 【实证】状态文件 |

⇒ 相差 **279.8 秒**，而登录窗只等 **300 秒**。
且那个循环（`browser-driver.js:4655-4679`）只有两个判据：

```js
if (/sign|login/i.test(u.pathname)) continue;   // :4674
if (await judgeLoggedIn(page)) break;           // :4675
```

**从不调用 `detectChallenge`**（那个函数只在发送路径 `:3296` 才被调用）
⇒ **结构上分不清「人正在输码」与「人放弃了」** = 本文件 **#33** 的缺口现场。

**失败落盘也不写 `basis`**（`:4693`）⇒ 原因下次读出来降级成 `stale`（原因下沉）。

### 今天 qwen 确实没登录（不是谎报）

15 个 cookie 无一承载登录态、localStorage 只有 `qwen_token_logged_out_marker`、
页面上「登录」「注册」可见 ⇒ `probe-bad` 是**真命中**。

**且今天没有任何可见窗口**：8213 上那个浏览器 `--headless`、UA `HeadlessChrome/151`、
`MainWindowHandle` 全为空 ⇒ 用户**想登也没有地方点**。

### 两条同族缺陷

1. `detectChallenge` 的正则（`:1113`）**匹配不到 qwen 的阿里系风控指纹**：
   `waf_nc_block` / `WAF_NC_WRAPPER` / `waf-nc-wrapper` / `baxiaCommon.js` /
   `fireyejs.js` / `AWSC/awsc.js` / `sufei_data` **逐条实测 False**
   （而 qwen 页面确实预置了 `#waf_nc_block`，当前 `display:none`）⇒
   **若将来真弹滑块，桥会认不出来**。
2. qwen **无 `captchaSelector`**（只有 zai 有）⇒ 发送侧 `WEB_CAPTCHA_REQUIRED` 对其**永不触发**。

### 处置（需要用户一步，代码不绕风控）

1. GUI「设置 → 网页桥接 → Qwen → **打开窗口**」
   （走 `POST /__webcode/window` → `openWindow` → `launch({headless:false})`，
   **立刻返回、无 300s 超时**）。
   ⚠ **不要点设置页的「登录」按钮** —— 那条路就是 300s 墙钟。
   ⚠ 这一步会**关掉再重启**那个无头浏览器（`browser-driver.js:4735-4739` 的设计如此），
   页面会重新加载一次，**不是故障**。
2. 在窗口里填 `rsyhnhln@qq.com` → 「继续」→ 去 QQ 邮箱取 6 位验证码 → 填入 → 继续。
3. 完成后 Lead 读三处确认（**不需要用户把验证码发给 Lead**）：
   `sites/qwen/webcode-login-state.json` 期望 `loggedIn:true` + `basis:probe-ok`；
   `/__webcode/status` 的 qwen 行期望 `needLogin:false`；
   再只读附着 8213 看「登录/注册」是否消失。
   ⚠ **别看 `loginState`，它恒为 `idle`** —— 那是 #60 的缺陷，不代表失败。
4. **两个账号请先确认用哪个**：`rsyhnhln@qq.com`（邮箱验证码，用户本次指名）与
   `3316399314@qq.com` / GitHub `RSLN-creator`（历史上成功的那次）是**两个身份**。

## 56. **本轮新加的闸门/工具自身连出三个缺陷，三次都把 CI 打红**（2026-10-14 登记，**同日全部修复**）

### 为什么值得单独登记

这是一类**系统性**失败，而且比被测代码的缺陷更贵：**闸门一红，所有真问题都被淹掉**。
本轮三次 CI 红，红点全在「我刚加的判据/工具」上，没有一次是产品代码有问题。

### 三次逐条（都附真机/真 CI 读数）

**① captcha 可见性判据把零尺寸节点算可见**（**产品缺陷**）

判据原文：`el.offsetWidth || el.offsetHeight || el.getClientRects?.().length`。
最后那个兜底对**零尺寸但仍在布局里**的节点**恒为真**：z.ai 的 `#chat-captcha-element`
常驻 DOM、`offsetWidth/Height = 0`，而 `getClientRects()` 仍返回 1 个 0×0 矩形。
真机实测（发送中密集采样 20 拍，逐拍读数）：

```
chat-captcha-element[0x0 rects=1 driver=true strict=false]   ← 20/20 拍全中
```

⇒ 闸门**在空壳上开火**，正常轮次被判 `WEB_CAPTCHA_REQUIRED`。
修后判据：必须有**真实像素**（宽高都 > 0）且非 `display:none` / `visibility:hidden`。
两向复算：只有空壳 → 旧 `visible=1`（误报）/ 新 `visible=0`（正确）；
真弹滑块 → 旧 `visible=2` / 新 `visible=1`（**仍然报，没漏**）。

**② `gen-progress-index.mjs --check` 对行尾敏感**（**工具缺陷**）

`core.autocrlf=true`（本机默认）且仓库**没有** `.gitattributes` ⇒
CI 干净 clone 出来的 `doc/progress.md` 是 **CRLF**，而本机工作树是 **LF**（两种都合法）；
重建块由 `join('\n')` 生成 ⇒ 恒为 LF ⇒ 与文件里的 CRLF 块**永不相等**
⇒ **本机绿、CI 红**（CI run 38532045550，两条腿都红）。

修法：比较与解析前把全文归一化成 `\n`；**写回时用文件原有行尾**（否则一次生成就产生整文件 diff）。

顺带修掉一句**自相矛盾的读数**：旧文案用 `parseSections(cur)` 数「块里的小节」，
而 `parseSections` 会**跳过整个索引块**（`insideIndex`）⇒ 对块本身解析**恒为 0 节**，
于是打成「文档 99 节，索引 0 节」——索引明明在，却说 0 节，把「块内容不一致」
误导成「索引不见了」。现在如实报：块内行数 vs 重建行数 + 首个差异行号。

**③ 新 EOL 闸门收了「依赖本机留档」的检查**（**工具缺陷**）

`doc-rewrite-audit.mjs check` 需要 `.tmp/doc-audit/` 里的**改前留档快照**，
而 `.tmp/` 被 `.gitignore:61` 覆盖 ⇒ 干净 clone 上**没有**那个快照，
该命令必然 exit 2（`没有改前留档，无法核对`）。本机有快照所以本机绿
⇒ 闸门在 CI **恒红**（CI run 38532815623 之前那一次）。
本机复现：把 `.tmp/doc-audit` 挪走 ⇒ exit 2 ⇒ FAIL；放回 ⇒ PASS。**与 CRLF 无关**。

修法：EOL 闸门**只收能在干净 clone 上独立跑通的检查**，并把这条范围纪律写进脚本头。

### 沉淀出的两条纪律（写给下一个加闸门的人）

1. **新增/修改闸门后，必须先把「CI 的形态」在本机复现一遍。**
   落点：`scripts/check-eol-portability.mjs` —— 把 CI 才有的 CRLF 形态搬到本机，
   对每个受检文件跑两种行尾，都须 exit 0。**变异已验证**：去掉归一化 ⇒ 它在 CRLF 形态下变红
   （本机 LF 仍绿，与 CI 特征一致）。
2. **推送前跑全量单测。** 本机 `spawn EPERM` ⇒ 逐文件跑 127 个文件。
   本轮我漏了这一步，让 `driver-scope` 的红灯进了 CI（那条护栏本身是**对的**：
   我写在 `page.evaluate` 回调里的裸 `getComputedStyle` 物理上位于 `runTurn` 体内，
   在 Node 作用域里没有绑定——正是 `nav is not defined` 那一族）。

### 判据

`node scripts/ci-local.mjs --fast` **12/12 PASS**（本地复现 CI 那一步）；
CI run 38532815623 **success**（CI + CodeQL）；全量单测 **126/127**
（唯一失败 `webcode-preset.test.mjs` ②e 是**机器状态依赖**：它读本机安装的官方
`standard.patch.yml`，在改动前的 2368b4a 上同样红，CI 干净跑器上不红）。

### 2026-10-17 精确读数（0.19.92 发版轮补记）：那条「机器状态依赖」红的具体形状

上面那句只说了「依赖本机状态」。本轮把它**测成了可修的形状**：

- 本机全局 `@deepseek-ai/dsh` = **0.2.1-alpha.2**；其 `standard.patch.yml`
  （`%APPDATA%\npm\node_modules\@deepseek-ai\dsh\node_modules\@deepseek-ai\dsh-web-app\presets\`，
  mtime **2026-10-13T19:20:25Z**，7090 B）里**已不存在**这三项：
  `tool-subagent-codex` ❌ / `tool-subagent-claude-code` ❌ / `tool-ralph` ❌；
  而 `tool-plugin-manager` ✔ / `workflow-ptc` ✔ / `tool-subagent-fork` ✔ / `tool-workflow` ✔ 仍在。
  官方该文件还**新增**了 `planning` / `compaction` / `delegation` 三个 id。
- 断言原文（`test/webcode-preset.test.mjs:237`）：
  `清单称 tool-subagent-codex「在 standard 里本就 disabled」，但官方 standard 里没有这一项`。
- **决定性验证（本轮实做）**：`git stash` 把 0.19.92 的改动全部撤掉后重跑该文件 ——
  **同样 11 pass / 1 fail**（mtime 与断言逐字相同）⇒ 与本轮改动无关；CI 上该路径不存在 ⇒ 该用例 **skip**，CI 不红。
- **本轮为何不修**：修它 = 跟随官方 0.2.1-alpha.2 把三份清单改写一遍，是**独立的一刀**；
  且它**不影响随包交付物**（`test/` 不在 `package.json` 的 `files` 白名单里，tarball 实测 64 项、零 `test/`）。
  真要修时按上面读数走：删清单里那三个已消失的 id，并把官方新增的三个 id 交代进 ②c 的差集面。



## 79. **doubao resume 轮分段模型切换 `no-options`**（2026-10-19 Wave2 真机登记；本轮已修 F15，变体 2 真机复跑已验证）

### 现场（Wave2，修复后冻结变体）

```
FAIL  tool.resultRoundTrip  — 第二轮（回填结果）失败：
      MODEL_UNAVAILABLE: MODEL_UNAVAILABLE: 未能切换到 对话（no-options）
```

第 3 轮（resume 同一会话 + 回填工具结果）报错；前两轮投递正常（33 字 / 201 字），发送间隔按设置等满 30s。日志：`.tmp/live-2026-10-19/wave2/doubao-20261019-220613.log`。

### 根因（live 只读双证，`probe-report-2.md` §3）

- **新会话首页** `www.doubao.com/chat/`：`div.bg-dbx-fill-trans-20.rounded-full > button` **c2/v2**；「对话」class 含 `text-dbx-text-primary`（选中态）、「工作」secondary；坐标 @700,396 / @860,396，160×48。
- **既有会话页** `/chat/<id>`（**两次独立加载读数一致**）：同名选择器 **c0/v0**；30 个可见按钮里没有任何「对话/工作」文本 ⇒ **分段控件不在 DOM（不是隐藏/禁用）**。
- `[class*="text-dbx-text-primary"]` 全页 c26/v25（其它控件大量带该 class）⇒ **不能**把它当全页选中态判据，必须限定在分段容器内。
- 驱动**每轮**都调 `selectModel`（不分 fresh/resume）⇒ resume 轮 OPEN_AND_READ 读到 0 选项 ⇒ 报 `no-options`。

⇒ 与 **#64 同码不同触发面**：`no-options` 在 #64 的真因是「按钮禁用」，本条真因是「控件根本不在 DOM」。两者都说明 **`no-options` 这个错误码会误导排障方向**。

### 修复状态（2026-10-19 本轮 F15，工作树变体 2，未发版）

`lib/model-picker.js` 的 `selectWebModel(page, model, picker, { resume })`：segmented + resume 时——① 先 `READ_SELECTED_BY_CLASS` 读选中项，已是目标 ⇒ `already-current` 幂等跳过；② 读不到（控件不在 DOM）⇒ 返回 `{ok:true, reason:'segmented-control-absent-on-resume', applied:null, confirmed:false}` 且驱动 `warn('[model] segmented control absent on resume; keeping conversation mode')`（**出声**，不静默）；③ 读到但不是目标 ⇒ 照常点击（**红线 1：绝不静默降级模型**）。**fresh 轮行为逐字不变**（控件必须在；读到 0 选项仍报 `no-options`）；非 segmented 站点零位移。
护栏：`test/model-picker.test.mjs` F15①–⑤；变异「resume 分支写反」16/3、「fresh 也放行」18/1，还原 19/0。
**真机终证**：变体 2 复跑 doubao 第 3 轮不再出现 `MODEL_UNAVAILABLE`（读数见 `doc/progress.md` 2026-10-19 §四 Wave2b）。

## 80. **doubao 捕获链收不到流式增量：两轮全靠 DOM 兜底（`dom-rescue-capture-stall`）**（2026-10-19 Wave2 真机登记，未修，根因未定位）

### 现场

Wave2 doubao 第 1、2 轮均触发驱动 warn（逐字）：

```
[webcode-driver:doubao] capture stalled while page still writing — rescuing turn from page DOM 33 chars (reason=dom-rescue-capture-stall); stream images are not recoverable this way
[webcode-driver:doubao] partial web stream accepted (dom-rescue-capture-stall, status=n/a, 33 chars, 0 image(s)) — content preserved; the next turn will continue from here
```

⇒ `site-verify` 的 `stream.deltaReceived / stream.consistency = UNVERIFIED`（只有全文、增量为 0）；第 2 轮同形（201 字）。

### 为什么必须登记（不许当可接受）

- 与 **#54** 同族：**内容交付链缺口**。正文靠 DOM 兜底保住了，但**流式增量没进适配器流**；
- warn 明说 **images are not recoverable this way** ⇒ **带图轮会丢图**；长回复场景 DOM 兜底也可能截断（Wave2 两轮只是短回复，不能据此说没问题）；
- 当前只在 doubao 观察（2/2 轮），同轮 deepseek 捕获正常 ⇒ 不是全局链路。

### 若要继续（先取读数不改代码）

1. `WEBCODE_DELIVERY_TRACE=1` 跑 doubao 一轮，看 `firstLossAt` 落在 capture→decoder→driver→relay→adapter 哪一层（#54 的 `lib/delivery-trace.js` 已交付）；
2. 核对 doubao `completionPaths` 与真实请求是否匹配（同一轮 deepseek 正常 ⇒ 先怀疑站点声明/捕获绑定，不先怀疑 decoder）；
3. 若 capture 层未绑定 ⇒ 查 completion path / 界面协议；若 decoder 层丢弃 ⇒ 查 `DoubaoDecoder`；
4. 修好后以「`stream.deltaReceived=PASS` 且 `stream.consistency=PASS`」为判据，不以「DOM 兜底有字」为通过。

## 81. **zai 第 2 轮 `SEND_NOT_CONFIRMED`**（2026-10-19 Wave2 真机登记；本轮保守处置 F16，变体 2 复跑待读）

### 现场（Wave2）

```
PASS  send.text / stream.*（第 1 轮，3 字逐字一致）
FAIL  tool.loop — SEND_NOT_CONFIRMED: 正文已写入输入框，但按站点契约发出后网页没有收下
      （输入框未清空、地址栏也未切到会话）
```

第 1 轮全 PASS；第 2 轮**新会话**发送未确认；第 3 轮未到（提前返回）。日志：`.tmp/live-2026-10-19/wave2/zai-20261019-220957.log`。

### 强候选根因（live 只读 headed/headless 双证，`probe-report-2.md` §4）

- 既有会话页：`#send-message-button` c1v1 `disabled=true`（空 composer 正常态）、`textarea#chat-input` c1v1 enabled；无 stop/mask/captcha。
- **新发现**：`body.className="driver-active driver-fade"`，`.driver-overlay` SVG 1 个、`.driver-popover` 文案「将任务结果保存到文件夹 … 1/2 下一页」；`elementFromPoint` 在**发送键中心 (1209,849)** 与**输入框中心 (852,799)** 命中的都是 `.driver-overlay` 内的 `<path>`（`pointer-events:auto`），`hitInsideSelf=false`。
- 机制与症状逐字吻合：`fill` 不需要点击命中（正文进框）→ click 发送键被遮罩拦 → catch 改 Enter（zai 对程序化 Enter 不响应）→ 再 click 仍被拦 → 抛 `SEND_NOT_CONFIRMED`；「轮 1 成功、之后导览弹出」的时序也与现场一致。
- ⚠ **边界**：没有第 2 轮当时的 DOM 快照，不能 100% 回证遮罩当时在场 ⇒ 记**强候选根因**，不记已确证。未点关闭、未绕过。

### 本轮处置（F16，工作树变体 2）

发送点击前做「UI 遮罩检测」：在页内 `elementFromPoint(发送键中心/输入框中心)`，若命中 `driver-overlay`/`driver-popover`/`_modal-overlay` 祖先 ⇒ 判为被遮罩；**导览**类先 `Escape` 一次 + 400ms 后重测，仍被盖住则抛**可读错误码** `WEB_UI_OVERLAY_BLOCKED`（`lib/error-codes.js` 已登记，文案指向「网页上有导览/地区弹窗遮罩，请人工关闭后重试」）；**地区弹窗不自动处理**，直接抛错。无遮罩时零行为变化。护栏 `test/send-confirmed.test.mjs` F16①–③；变异「去掉首次检测」4/1、「hasToken 恒 true」3/2、「去掉 Escape 重试」4/1，还原 5/0。
**这不是根因修复**：它把「含糊的 SEND_NOT_CONFIRMED」变成「可读的 UI 遮挡归因」；若用户侧导览遮罩确实挡住，仍需人工关闭（当前刻意不自动点站点导览）。

### 真机复跑（变体 2，2026-10-19 22:27）

zai 首轮即命中 `_modal-overlay`（**地区/公告弹窗**，headed 有头运行）盖住发送键/输入框中心 ⇒ **0 次发送**，驱动抛可读 `WEB_UI_OVERLAY_BLOCKED`（原文见 `.tmp/live-2026-10-19/wave2b/zai-20261019-222705.log`）⇒ **F16 生效**。
⚠ 工具口径缺口：`site-verify.mjs` 当时只把 `CAPTCHA|RATE_LIMIT|NEED_LOGIN` 归 BLOCKED，新码落进 FAIL ⇒ 工具汇总为 FAIL（4/1/0/7）。按四态定义应记 **BLOCKED（外部 UI 遮挡）**；F18 已在 `test-mock/site-verify-verdict.mjs` 的 `BLOCKED_CODE_MARKERS` 加入 `UI_OVERLAY_BLOCKED` 并补正反例，**但不为它重跑同变体**（读数并列保留）。
**未走到 #64 现场**（第 2/3 轮未执行）⇒ `#64` 仍欠真机复跑。

### 若要继续

1. 复跑若仍抛 `WEB_UI_OVERLAY_BLOCKED` ⇒ 记录遮罩种类与提示，交用户关闭后重试；评估「自动关闭产品导览」是否可接受（当前刻意不做）；
2. 若复跑在第 2 轮 PASS，则第 3 轮会撞 #64 现场（模型按钮禁用，幂等快路应处理），用该读数顺带收 #64；
3. 与 #70 的关系：#70 是 kimi 长正文的 SEND_NOT_CONFIRMED（根因未定）；本条是 zai 普通轮、被 UI 遮罩拦——**同码不同站/现场，不能套用长度假设**。

## 82. **kimi 登录 `loginProbe.ok` 水合前命中 0 ⇒ `probe-fallback`（时机缺陷）**（2026-10-19 Wave2 真机登记；本轮已修 F14，变体 2 复跑待读）

### 现场（Wave2）

```
UNVERIFIED  login.basis — 登录特征一个都没命中，退回「有输入框」兜底 ⇒ 登录状态不确定
```

kimi 第 1 轮即被站点资源限制 BLOCKED 提前返回 ⇒ 无法区分「ok 选择器不对」与「读的时机太早」。

### Decisive 读数（live 只读时间序列，`probe-report-2.md` §2）

- composer（`div.chat-input-editor`）在 DCL+~70ms 即可见；
- `span.user-name` / `img.user-avatar` 到 **DCL+0.9s（快轮）** / **+0.7~1.9s（慢轮，+1.5s 仍 c0、+2.5s 才 c1/v1="TYZ0712"）** 才水合；
- `loginProbe.bad` 在已登录页全程 0。
- 代码（`lib/browser-driver.js` `judgeLoggedIn`）旧实现：`probe.ok` **只读一次**（composer 可见后立刻），随后唯一的 2s 水合窗口 `waitFor(bad, visible)` **只重探 bad、从不重读 ok**，窗口耗尽直接 `probe-fallback`。已登录 kimi 的 bad 永不出现 ⇒ 2s 纯空等 ⇒ **ok 水合再快也读不到**。

⇒ 与 **#53 / #58 / #65** 同族：**口径对、读的时机错**（#58 的原话：「口径对不对必须连『读的时机』一起证」）。

### 修复状态（2026-10-19 本轮 F14，工作树变体 2）

`judgeLoggedIn` 的 `probe.ok` 分支：`count()>0` 快速路径不变（零等待）；`count()==0` **且 composer 可见** ⇒ 有界等 `visible`（`timeout:5_000`），命中则 `lastLoginBasis='probe-ok'`；窗口耗尽维持原 fallback，**不得**写 `probe-bad`。窗口 5s 的依据：真机水合落在 1.6–4.2s，覆盖下界留余量（注释写入）。bad 分支与选择器声明**均未动**。
护栏：`test/login-state.test.mjs` ⑩（源码级：有界等待 + composer 前置 + 不收窄成 probe-bad）；变异「timeout 改 0」15/1、「改 count-only」15/1、「去掉 composer 前置」15/1，还原 16/0。
**真机终证**：变体 2 kimi 复跑 `login.basis=probe-ok`（读数见 `doc/progress.md` 2026-10-19 §四 Wave2b）。

## 83. **z.ai 国内站与地区弹窗：headed 跳 `zchat.z.ai`、headless root 新会话有「请切换至中国站点」全屏弹窗**（2026-10-19 登记，未修）

### 用户澄清与真机读数

用户本轮补充（逐字）：「**zchat.z.ai，国内网站是这个z.ai**」。真机只读读数（`probe-report-2.md` §4 附带）：

1. **headed** 下打开 `https://chat.z.ai` 会**自动跳到 `https://zchat.z.ai/`**（中国站，origin 不同；页面显示「登录」入口）；既有会话页 `/c/…` 不跳。
2. **headless** 下 root 新会话页会挂「**请切换至中国站点**…zchat.z.ai」**全屏弹窗遮罩**（`_modal-overlay`，+2~12s 持久，最上层命中该 overlay）。

⇒ 两点影响：① 驱动 `providers.ZAI.origin` 固定 `chat.z.ai`，与国内实际使用站点的差异（登录态/会话槽是否共享未验）；② 地区弹窗会拦截点击（与 #81 同族遮罩，F16 的 `WEB_UI_OVERLAY_BLOCKED` 会归因，但提示语可更精确）。

### 为什么本轮不改 origin

零位移纪律：改 `origin` 会牵动登录态/profile 槽/会话地址形状/镜像静态域（`staticOrigins` 已含 `z-cdn.chatglm.cn` / `api.z.ai`），必须单独一轮 + 真机矩阵（headed/headless 两种形态）才能改；本轮只登记。

### 变体 2 真机复核（2026-10-19 22:27，headed）

有头运行 zai 时，驱动在**发送前**就命中 `_modal-overlay`（地区/公告弹窗）并抛 `WEB_UI_OVERLAY_BLOCKED`（0 发送）⇒ 说明该弹窗在**真实有头驱动**下同样会出现并拦点击（与 headless 只读读数一致）。
⇒ 本条从「只读旁证」升级为「真机现场」；仍未改 origin/路由，下一步不变。

### 若要继续

1. 取 `chat.z.ai → zchat.z.ai` 跳转在 headed/headless 的判定与登录态是否共享（只读：同 profile 两形态各读一次 cookie/localStorage 与登录特征）；
2. 评估 `providers.ZAI.origin` 改为国内站，或加「按地区/跳转结果选择 origin」的声明（需契约层设计）；
3. 地区弹窗纳入 `WEB_UI_OVERLAY_BLOCKED` 的 kind 文案（当前统一按 modal-overlay 报，可细分「地区切换」）。

## 84. **kimi 站点忙提示是可关闭弹窗，但桥无 dismiss+重试路径**（2026-10-19 用户现场情报登记，未修）

### 用户原话（经 live-verify 转达）

> 「**kimi 的 `resource_exhausted` 弹窗『叉掉就能发送』！**」（2026-10-19 22:26）

### 现场与当前行为

- Wave2/Wave2b kimi 发送均返回站点侧 `resource_exhausted`（原文「zh-CN@和Kimi聊天的人太多了，订阅会员可进入优先队列」）。
- 解码器把服务端原话交回驱动 ⇒ `site-verify` 记 **BLOCKED**（#62 口径正确，未误记 FAIL）。
- 用户现场观察：该提示是**可关闭的弹窗**，点 × 关闭后可以正常发送 ⇒ 它不是「站点硬性配额用完」的唯一形态，而是**可恢复的 UI 遮挡**（与 #81/#83 遮罩同族；区别：此弹窗出现在发送后、且有可点的关闭控件）。
- 当前桥**没有**「检测可关闭弹窗 → 关闭 → 单次重试」的恢复路径（本轮真机协议也是零重试）⇒ 用户看到的是 BLOCKED 而不是「自动恢复后继续」。

### 为什么本轮不做（如实）

1. **没有该弹窗的 DOM 读数**：容器、关闭按钮的真实选择器/层级未知；按仓库纪律「没有真机读数就不写选择器」，猜着点 X 可能点到站点别的控件（甚至误触发送/切换）；
2. **时间盒**：本轮收尾窗口不足以再做「取证 → 实现 → 护栏 → 真机复跑」一整轮；
3. **额度**：不为该恢复路径单开新代码变体再消耗站点发送次数（kimi 今晚已用 variant1 1 次 + variant2 1 次）；
4. **产品口径**：自动关闭站点弹窗/自动重试属于产品行为决定，应与「零重试」风控纪律一起评审，不能顺手加。

### 若要继续（下一轮，先取证再改）

1. **取 DOM**：在有头窗口里复现 kimi 忙时弹窗（可让用户配合点一次发送，或用探针在发送后采样），记录：弹窗容器选择器、关闭控件（× / 关闭 / aria-label）真实节点、文案逐字；
2. **设计恢复路径**（建议形状）：
   - 触发条件：发送失败的错误码/原话命中 `resource_exhausted|聊天的人太多了|优先队列` **且** 页面上存在**可见**的、文案命中同一词表的弹窗；
   - 动作：记日志（弹窗文案 + 关闭控件选择器/坐标）→ 点击关闭 → **至多一次**重发（不是循环重试）；
   - 兜底：弹窗不可辨识/关闭控件不可点/关闭后仍失败 ⇒ **保持原 BLOCKED**，绝不静默重试或改写结论；
3. **护栏**：无弹窗 / 文案不命中 / 关闭控件不可辨识 / 关闭失败 四个反例必须维持 BLOCKED；并做反向变异（删掉文案门槛 ⇒ 红）；
4. **真机判据**：kimi 在「站点忙」窗口内能恢复发送一次并拿到回复 ⇒ 记 PASS；若窗口内仍忙 ⇒ 如实 BLOCKED（外部条件）。

### 与其它条目的关系

- 与 #62 不冲突：#62 修的是**归类**（BLOCKED 而非 FAIL），本条要的是**恢复**；
- 与 #70 不同：#70 是 kimi **长正文** `SEND_NOT_CONFIRMED`（根因未定）；本条是站点忙弹窗（普通轮、发送后、可关闭）；
- 与 #81/#83 同族：#81 是 z.ai 产品导览遮罩、#83 是 z.ai 地区弹窗，三者都是「UI 遮挡/弹窗拦截发送」，长期应收成一套**受控的「可识别遮挡 → 可读归因（/受控恢复）」**机制（当前 #81 的 F16 只做了 z.ai 的检测与 Escape 重试，不含 kimi 这种发送后弹窗）。

---

## 85. **原生面板（client.cjs）的 i18n 未做 —— 设置页双语只覆盖独立页**（2026-10-24 登记，未修）

### 现状与边界

- 0.22.2 把**独立设置页**（`/__webcode/settings-page`，`lib/settings-page.js`）全量双语
  （zh 正本 + en 覆盖，GitHub Issue #2 的主交付）；但**原生面板** `lib/client.cjs` 的
  用户可见文案仍是纯中文——实测约 348 行含中文的用户可见串（卡片标签、药丸、统计条、
  确认弹窗、错误提示），它在 Issue #2 的报告者眼前同样是中文。
- 为什么本轮不做（如实）：client.cjs 经 `dsh.bundle.patch` 注入宿主 UI，本机没有
  DSH web 真机的渲染验证手段；一次 300+ 串的盲改正是「没有真机读数就不写选择器」
  纪律要拦的那类改动。先独立页（可离线测试、可完整验证），面板后行。

### 若要继续（下一轮，先搭验证再改）

1. **先立渲染级护栏**：`client-render.test.mjs` 已能离线渲染面板组件——先给双语加
   一条「zh/en 字典键集相等」的总判据（同 settings-page-i18n 的 MSG 平衡判据），再动文案；
2. **词典形状**：沿用设置页方案——静态 h() 文案收进唯一 `MSG` 字典（zh/en 双值，
   组合句用函数值），语言源用宿主提供的本地化信号（若无，退 `navigator.language`）；
   不许在渲染函数里散落第二份字典；
3. **顺序**：先低风险读数区（统计条、状态行），后交互区（弹窗、确认文案）；每步真机
   截图对读（需用户配合开 `dsh web`）；
4. **红线不动**：错误码本体（`error-codes.js`）与教学文本（`agent-preset.js`）**不翻译**
   ——前者是机读契约，后者是协议真源（红线 3）；翻译只发生在「给人看的展示层」。

### 与其它条目的关系

- 与 #62（错误码归因）互补：错误码保持英文机读，展示层翻译时**不得**改写 code 本体；
- Issue #2 的关闭口径：独立页双语已交付即为「有英语可用」的最小闭环；本条是
  面板侧的后续欠账，不阻塞 #2 关闭。

---

## 86. **`webcode-preset` 与 shipped standard 漂移：官方新增 `tool-office` 行，本模式未跟随**（2026-11-25 登记，**同日已修**）

### 已修（2026-11-25，0.22.5）

两处漂移都按**实读装机包**修掉，`test/webcode-preset.test.mjs` **12/12 全绿**：

1. **补 `tool-office`**。官方 0.2.2 起 standard 新增 `@deepseek-ai/dsh-tool-office`
   （渲染/转换/重算文档）。按本模式已立的第二条口径——「减法要有读数背书，新行没有读数
   就按 standard 原样保留」——原样保留，并写进 `KEPT_ROWS`。
2. **删 `tool-subagent-list-agents`**。DSH 0.2.2-rc.5 的
   `@deepseek-ai/dsh-tool-subagent-control/package.json` 的 exports 只有
   `.` / `./src/*` / `./package.json` / `./locale/*.json`——**没有 `./list-agents`
   子路径**，且官方 standard / ptc 都已不再引用它（上游并进了主包）。

**这一条最值得记的不是结论，是它的形态**：`webcode-preset.test.mjs` 里 ③（`KEPT_ROWS`
必须留在本模式里）与 ④（引用的包名必须出现在官方预设里）**互相矛盾**——同一个包名
被 ③ 钉成「必须留下」、又被 ④ 点名「很可能拼错」。哪条先修都会让另一条红。修法不是
改判据去迁就，而是让两份清单一起跟随事实（`cordis.patch.yml` 与 `KEPT_ROWS` 同改）。

### 原登记内容（保留）

### 现状与取证

### 现状与取证

`test/webcode-preset.test.mjs` 当前**红**，两条断言：

1. `官方 standard 有这些行，而它们既不在本模式里、也不在「有意删/随之删/本就 disabled」三份清单的任何一份里 ⇒ 本模式与 shipped standard 静默漂移了：tool-office`
2. `这些插件名不在官方三个预设里，包名很可能拼错：@deepseek-ai/dsh-tool-subagent-control/list-agents`

**与本轮改动无关**：`git show HEAD:package/dsh-webcode-bridge/lib/client.cjs` 复跑同样失败；
本轮只动 `client.cjs` 的 CSS 与文案。

### 为什么这是「文档说没事、闸门说有事」

`doc/ci-cd.md` 把这条闸门写作「本模式与官方 standard 的一致性守卫」，它的存在意义正是
**发现官方新增了行而本模式没跟**。现在它发现了，而台账里没有对应条目——于是它看起来
像是「又一个红了几天的老问题」。登记在此，让它有名有姓。

### 若要修（下一步）

1. 读 `reference/deepseek-harness` 的 shipped standard 预设，确认 `tool-office` 是什么
   （本轮只读到名字，**未读它的作用**，不猜）；
2. 二选一并在 `cordis.patch.yml` / 预设清单里落成声明：跟随（加进本模式）或有意删
   （加进「有意删」清单并写理由）；
3. `list-agents` 那条同理：确认 `dsh-tool-subagent-control` 是否改了子路径名；
4. 修完跑 `node test/webcode-preset.test.mjs` 应转绿，并**先反向验证**（把修复回滚 → 必须变红）。

### 与功能计划的关系

`doc/ROADMAP.md` §六 F1「装完即可用」依赖本模式与官方一致——预设漂移会让新用户
拿到的工具集与官方不同，属于同一族问题。但本条的修复成本低于 F1，可先做。

### 顺带记录：三个测试文件需要 `node --test` 或 `NODE_TEST_CONTEXT=1`

`aux-delta-compact` / `profile-isolation` / `prompt-store` 三个文件在**逐文件 `node x.mjs`
直跑时主动拒跑**（守卫会打印「本文件必须在 NODE_TEST_CONTEXT=1 下跑」）。这不是失败，
但让「逐文件跑全量」的手法（见 `AGENTS.md` §5，本机 `node --test` glob + 子进程会 EPERM）
看起来像 3 个红。**不要把它们当缺陷修**——那个守卫是在保护真实 profile 不被测试写坏。

---

## #87 右侧栏 iframe 与 DSH 会话的完整双向历史同步（0.22.6 登记）

**状态**：结构性缺口，**有意不修**（超出「只改插件」范围）。

### 已做到（0.22.6）
- 新增 `POST session-view`：按该 DSH 会话的 `webSessionId`（有形状站点）或 `landedUrl`
  （无形状站点的落地锚）算出网页会话地址，右侧 iframe 把 path 挂到镜像源上。
- 新增 `POST session-new` + 工具栏「新开网页对话」按钮：清掉本会话的网页会话绑定，
  下一轮 `fresh=true` 走 `gotoFreshChat`，iframe 回站点根。
- 两侧现在**指向同一条网页会话**（此前 iframe 恒指站点根，与 DSH 会话所在网页会话无关）。

### 做不到的部分与原因（代码事实）
1. **宿主无写入 API**：`client.cjs` 的 `inject` 只有 `slots` / `sidebarRightTabs` /
   `sidebarRight`（`:514`）。插件能读会话身份（`useSessions`），但没有任何 API 把一条消息
   **写进当前 DSH 会话的历史**。iframe 里手发的内容只能停留在网页/站点服务端。
2. **不是同一个 page**：驱动的真实会话在无头 Playwright 持久 context 的 `page` 上
   （`browser-driver.js` 的 `ensure()`），iframe 是 `<site>.localhost` 镜像源上的另一个
   页面，只从 driver profile 借 cookie（`index.js` 的 `mirrorFor`）。驱动的捕获链
   （`exposeBinding('__webcodeChunk')` + `addInitScript(captureInit)`）只装在 driver page
   上，镜像注入脚本没有这个 binding ⇒ iframe 的操作不会进入驱动的事件流。
3. **同类插件的绕法是装扩展**：hadome 用「编辑器扩展 + 浏览器扩展 + localhost WebSocket +
   无障碍树」做到双向；three-water666/webcode 用浏览器扩展拦截工具调用。本插件的产品
   边界是**不依赖浏览器扩展**（登录一次长期有效），故不采用。
4. **官方侧栏浏览器也无能力**：`ISidebarRight` 只有 `openTab('browser',{url})`，第三方拿不到
   CDP/注入；桌面端 webview 由主进程租约提供，不向插件开放。

### 若将来要做（需先做产品决策，二选一）
- 宿主提供「写会话历史 / 追加一条用户消息」的官方 API；或
- 接受引入浏览器扩展（改变「零扩展」产品边界）。

两者都超出本轮「只改插件」的范围。**在决策之前，不要把「两侧指向同一网页会话」
宣传成「完整双向同步」**——这是 0.22.6 交付时如实标注的边界。
