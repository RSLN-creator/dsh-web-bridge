// panel-i18n.js — 原生面板（client.cjs）的双语层（0.22.5，F4 / long-term-issues #85）。
//
// ## 为什么单独一个模块
//
// `client.cjs` 是**注入宿主 UI 的单文件 bundle**：它不能 import `lib/` 下的任何
// ESM 模块（`__ModuleLoader__` 的 require 只认平台种子），所以词典与运行时都得
// 内联在里面。但**词条本身**是数据，放这里能被离线测试直接读——
// `test/panel-i18n.test.mjs` 用它钉住「zh/en 键集相等」这条总判据。
//
// 这与独立设置页（`settings-page.js`）的分工一致：那边是**服务端渲染的 HTML**
// （i18n 靠成对 span + CSS 切换），这边是**React 渲染的原生面板**（i18n 靠一张
// 词典 + 一个 t() 函数）。两种机制不能互换，但**语言判定规则必须同源**：
// 都读 `localStorage('webcode-settings-lang')`，没存过按 `navigator.language` 判。
//
// ## 纪律（照 #85 的三步走）
//
// 1. **先立护栏**：zh / en 键集必须**完全相等**（多一条少一条都红）；
// 2. **词典唯一**：不许在渲染函数里散落第二份字典；
// 3. **红线不动**：错误码本体（`error-codes.js`）与教学文本（`agent-preset.js`）
//    **不翻译**——前者是机读契约，后者是协议真源。
//
// ## 现状（如实）
//
// 本文件是「基础设施 + 已迁移的那批词条」。原生面板**尚未全量迁移**（约 96 处
// `h()` 里的中文串）：#85 记过的推迟理由是「没有真机渲染验证手段，不盲改 300+ 串」。
// 本轮先把机制与护栏立起来，后续每轮迁移一批、每批都有护栏兜住——而不是等
// 「一次性全改完」才第一次验证。

/**
 * 词条表。**zh 是正本，en 是覆盖**；两边键集必须相等（护栏钉住）。
 *
 * 键名规范：`<区域>.<用途>`（如 `toolbar.retry`），便于按界面分区排查。
 * 值可以是字符串，也可以是**函数**（带参数拼接的句子）——函数值两边签名必须一致。
 */
export const PANEL_MSG = Object.freeze({
  // —— 通用动作 ——
  'common.retry': { zh: '重试', en: 'Retry' },
  'common.refresh': { zh: '刷新', en: 'Refresh' },
  'common.unknown': { zh: '未知', en: 'Unknown' },
  'common.detect': { zh: '检测', en: 'Detect' },

  // —— 连接态（0.22.5 新增的四态，与 client.cjs 的 connectState 一一对应）——
  'conn.connecting': { zh: '未连接', en: 'Not connected' },
  'conn.loading': { zh: '加载中', en: 'Loading' },
  'conn.down': { zh: '网络不可达', en: 'Network unreachable' },
  'conn.blocked': { zh: '被拦截', en: 'Blocked by site' },

  // —— 登录态 ——
  'login.uncertain': { zh: '待确认', en: 'Unconfirmed' },
  'login.out': { zh: '未登录', en: 'Signed out' },
  'login.in': { zh: '已登录', en: 'Signed in' },
  'login.inCached': { zh: '已登录(缓存)', en: 'Signed in (cached)' },
  'login.inUnverified': { zh: '已登录(未核验)', en: 'Signed in (unverified)' },

  // —— 工具栏 / 面板 ——
  'toolbar.refreshPage': { zh: '刷新当前站点网页（重新加载镜像页面）', en: 'Reload this site\u2019s page (reload the mirror)' },
  'toolbar.openWindow': { zh: '在独立窗口中打开真实网页', en: 'Open the real page in a separate window' },
  'toolbar.closeWindow': { zh: '收起独立窗口（回到无头运行）', en: 'Close the separate window (back to headless)' },
  'toolbar.switching': { zh: '切换中', en: 'Switching' },

  // —— 浏览器就绪度（F1）——
  'browser.needTitle': { zh: '需要先准备浏览器', en: 'A browser is required first' },
  'browser.download': { zh: '下载浏览器', en: 'Download browser' },
  'browser.downloading': { zh: '下载中…（约 150 MB，请勿关闭）', en: 'Downloading… (~150 MB, keep this page open)' },
  'browser.recheck': { zh: '重新检测', en: 'Check again' },

  // —— 等待统计 ——
  'wait.loading': { zh: '等待统计加载中…', en: 'Loading wait statistics…' },
  'wait.unreadable': { zh: '等待统计读不到：', en: 'Cannot read wait statistics: ' },
  'wait.unreadableNote': { zh: '（这行不代表「没有等待」，只是读不到）', en: '(this line means cannot read, not no waits)' },
  'wait.scope': { zh: '口径：只统计发送前的主动等待，不含模型思考与生成耗时（与输入框底下的药丸同源）。', en: 'Scope: only the active wait before sending; model thinking and generation are excluded (same source as the pill under the composer).' },
  'wait.firstCall': { zh: '首次网页调用完成后显示实测数据', en: 'Measured data appears after the first web call' },
  'wait.noneShort': { zh: '暂无记录', en: 'No records' },
  'net.notJson': { zh: "：响应不是 JSON（", en: ": the response is not JSON (" },
  'gap.target': { zh: "目标", en: "target" },
  'stats.approxTps': { zh: " 约 token/s", en: " ~token/s" },
  'stats.firstToken': { zh: "首字延迟", en: "First token" },
  'stats.output': { zh: "正文输出", en: "Output" },
  'stats.speed': { zh: "正文速度", en: "Output speed" },
  'stats.total': { zh: "总耗时", en: "Total time" },
  'promptFile.openedBare': { zh: "已用系统默认程序打开", en: "Opened with the system default app" },
  'promptFile.missingShort': { zh: "提示词文件还没生成——发送第一条消息后自动落盘。", en: "The prompt file is not written yet — it lands after the first message is sent." },
  'update.stillOldCode': { zh: "正在跑的进程里仍是旧代码（本项目最常见的「装了却没生效」）。", en: "The running process is still on the old code (the most common \"installed but not applied\" case in this project)." },
  'panel.notOpen': { zh: "面板尚未打开", en: "The panel is not open yet" },
  'account.openFailed': { zh: "打开登录窗口失败：", en: "Failed to open the sign-in window: " },
  'account.windowFront': { zh: "窗口已在，已置前", en: "The window was already open; brought to the front" },
  'account.countSuffix': { zh: " 个账号", en: " accounts" },
  'account.new': { zh: "新账号", en: "New account" },
  'account.suffix': { zh: " 账号", en: " account" },
  'account.loginHint': { zh: "登录会打开浏览器窗口，请在窗口内完成一次性登录，成功后自动切回无头运行。", en: "Signing in opens a browser window; complete the one-time sign-in there and it switches back to headless automatically." },
  'setup.uiPrefs': { zh: "界面偏好", en: "Interface preferences" },
  'setup.buttonSize': { zh: "按钮大小", en: "Button size" },
  'setup.sizeSmall': { zh: "小", en: "Small" },
  'setup.sizeMedium': { zh: "中（默认）", en: "Medium (default)" },
  'setup.sizeLarge': { zh: "大", en: "Large" },
  'setup.leftPanel': { zh: "左侧网页入口", en: "Left sidebar web entry" },
  'setup.leftPanelHint': { zh: "开启后左栏出现 Web Bridge 入口，与右侧栏互不影响", en: "When on, a Web Bridge entry appears in the left sidebar; independent of the right sidebar" },
  'toolbar.newChat': { zh: "新开网页对话（清空本会话的网页会话绑定，下一次发送开新对话）", en: "Start a new web conversation (clears this session's web binding; next send starts fresh)" },
  'toolbar.newChatAria': { zh: "新开网页对话", en: "Start a new web conversation" },
  'setup.restoredGap': { zh: " 已恢复为跟随全局间隔。", en: " restored to follow the global send gap." },
  'setup.restoredTransport': { zh: " 已恢复为跟随全局投递形态。", en: " restored to follow the global delivery mode." },
  'setup.deepThink': { zh: "深度思考", en: "Deep thinking" },
  'update.checkFailed': { zh: "检查失败", en: "Check failed" },
  'account.importTitle': { zh: "把本机已安装浏览器里该站点的登录态导入桥 profile（读取其 cookies；无需在桥里再登录一次）", en: "Import this site's sign-in from your local browser into the bridge profile (reads its cookies; no second sign-in needed)" },
  'account.openWindowTitle': { zh: "在独立窗口中打开该站点真实网页（可登录、可聊天，与桥共用登录态）", en: "Open this site's real page in a separate window (sign in, chat; shares the bridge's sign-in)" },
  'account.deleteConfirmTitle': { zh: "确认删除该账户在本机的登录态、网页会话记录与身份缓存（不可撤销）", en: "Confirm deleting this account's local sign-in, web conversation records and identity cache (cannot be undone)" },
  'account.deleteTitle': { zh: "删除该账户在本机的登录态、网页会话记录与身份缓存（不可撤销）", en: "Delete this account's local sign-in, web conversation records and identity cache (cannot be undone)" },
  'account.current': { zh: "（当前账户）", en: " (current account)" },
  'detect.notYet': { zh: "检测完成：待检查（该站点尚未打开过——点「独立窗口」打开一次后再检测）", en: "Detection done: nothing to check yet (open the site once via the separate window, then detect again)" },
  'import.failed': { zh: "导入失败：", en: "Import failed: " },
  'import.ok': { zh: "已导入本机登录态", en: "Local sign-in imported" },
  'import.stillOut': { zh: "已导入，但该站点仍未登录（本机 Edge 里可能也没登录；", en: "Imported, but the site is still signed out (you may not be signed in on your local Edge either; " },
  'import.appBound': { zh: "Edge 128+ 的 app-bound 加密 cookie 无法跨 profile 使用，这不是桥的 bug）", en: "Edge 128+ app-bound encrypted cookies cannot be used across profiles — this is not a bug in the bridge)" },
  'import.source': { zh: "；来源 ", en: "; source " },
  'window.alreadyOpen': { zh: "窗口已存在——已聚焦弹到最前", en: "The window already exists — focused and brought to the front" },
  'window.closed': { zh: "独立窗口已收起，回到无头运行", en: "The separate window is closed; back to headless" },
  'window.opened': { zh: "独立窗口已打开（与桥共用登录态）", en: "Separate window opened (shares the bridge's sign-in)" },
  'account.deleteFailed': { zh: "删除失败：", en: "Delete failed: " },
  'account.deletedFull': { zh: "已删除该账户：槽设置、本机 profile 与会话记录都已清掉", en: "Account deleted: slot settings, local profile and conversation records all cleared" },
  'account.deletedPartial': { zh: "已清空该账户的本机数据（默认槽保留，不会从列表里消失）", en: "The account's local data was cleared (the default slot stays and remains in the list)" },
  'site.loading': { zh: "站点状态加载中…（中继未启动时不可用）", en: "Loading site status… (unavailable while the relay is not running)" },
  'health.ok': { zh: "正常", en: "Healthy" },
  'health.sessionLostPrefix': { zh: "会话已失效 ", en: "Session lost " },
  'health.sessionLostSuffix': { zh: " 次", en: " times" },
  'health.loginDead': { zh: "登录已失效", en: "Sign-in expired" },
  'login.checking': { zh: "待检查", en: "Not checked" },
  'conn.error': { zh: "连接失败", en: "Connection failed" },
  'account.selected': { zh: "已选中该账户，后续会话将使用它", en: "Account selected; subsequent conversations will use it" },
  'sub.sessionSection': { zh: "会话与子代理", en: "Sessions and subagents" },
  'sub.webSession': { zh: "子代理网页会话", en: "Subagent web session" },
  'sub.own': { zh: "独立（推荐）：每个子代理一个新对话", en: "Separate (recommended): one new conversation per subagent" },
  'sub.share': { zh: "共用：与主会话同一对话", en: "Shared: the same conversation as the main session" },
  'sub.site': { zh: "子代理站点", en: "Subagent site" },
  'sub.followMain': { zh: "跟随主线站点（默认）", en: "Follow the main-line site (default)" },
  'sub.mainToSub': { zh: "把子代理站点设为主线默认模型的站点", en: "Make the main-line default model's site the subagent site" },
  'sub.subToMain': { zh: "把主线默认模型设为子代理站点的模型", en: "Make the subagent site's model the main-line default" },
  'sub.account': { zh: "子代理账户", en: "Subagent account" },
  'sub.followMainNote': { zh: "跟随主线站点：与主线共用账户，无需单独登录。", en: "Following the main-line site: shares its account, no separate sign-in needed." },
  'sub.isolation': { zh: "会话隔离", en: "Session isolation" },
  'sub.slotSuffix': { zh: " 个网页会话槽", en: " web session slots" },
  'prompt.globalSection': { zh: "全局指令", en: "Global instructions" },
  'prompt.globalNote': { zh: "追加一段 [全局指令] 注入每个新网页会话的首条消息。", en: "Appends a [global instruction] block to the first message of every new web conversation." },
  'prompt.firstReadonly': { zh: "首轮提示词（只读）", en: "First-turn prompt (read-only)" },
  'prompt.firstReadonlyNote': { zh: "只读：模板按本会话工具清单生成；可编辑的是全局指令与各站点自己的那一段。", en: "Read-only: the template is generated from this session's tool list; the editable parts are the global instruction and each site's own section." },
  'relay.lastError': { zh: "最近错误: ", en: "Last error: " },
  'tools.rowLabel': { zh: "工具调用", en: "Tool calling" },
  'tools.onHint': { zh: "已开启：点击关闭，回到纯网页会话（下一次发送起生效）", en: "On: click to turn off and return to a pure web session (takes effect on the next send)" },
  'tools.offHint': { zh: "已关闭（默认）：点击开启本地工具调用——会先弹出确认", en: "Off (default): click to enable local tool calling — a confirmation appears first" },
  'tools.stateOn': { zh: "已开启", en: "On" },
  'tools.stateOff': { zh: "已关闭（默认）", en: "Off (default)" },
  'common.off': { zh: "关闭", en: "Off" },
  'tools.summaryOn': { zh: "网页会话注入了工具调用教学：网页模型可提议调用本机工具，执行与审批仍在 DSH。", en: "Tool-calling instructions are injected into the web conversation: the web model may propose local tool calls; execution and approval stay in DSH." },
  'tools.summaryOff': { zh: "纯网页会话：网页模型只收到你的原话，与浏览器一致；不注入任何提示词，不回放任何调用。", en: "Pure web session: the web model receives exactly your words, matching the browser; no prompt injection and no call replay." },
  'setup.sendGapGlobal': { zh: "发送间隔（全局）", en: "Send gap (global)" },
  'setup.secondsSuffix': { zh: " 秒", en: " s" },
  'setup.savedNextSend': { zh: "已保存。下一次发送起生效。", en: "Saved. Takes effect on the next send." },
  'setup.gapBasis': { zh: "间隔基准", en: "Gap basis" },
  'setup.promptDelivery': { zh: "提示词投递", en: "Prompt delivery" },
  'setup.savedNextTurn': { zh: "已保存。下一轮起生效。", en: "Saved. Takes effect from the next turn." },
  'setup.speedAndWait': { zh: "速度与等待", en: "Speed and waiting" },
  'update.onGithub': { zh: "GitHub Releases 上也是", en: "GitHub Releases also has" },
  'site.accountSection': { zh: " 的账户与登录", en: " — accounts and sign-in" },
  'site.accountStatus': { zh: " 账户状态：", en: " account status: " },
  'site.gapSection': { zh: " 的排队间隔", en: " — send pacing" },
  'site.transportSection': { zh: " 的投递形态", en: " — delivery mode" },
  'site.modelSection': { zh: " 的模型", en: " — models" },
  'site.useAsMain': { zh: "用本站点作为主线默认", en: "Use this site as the main line" },
  'site.firstPromptSection': { zh: " 的首轮提示词", en: " — first-turn prompt" },
  'site.thinkOverride': { zh: "深度思考（本站覆盖）", en: "Deep thinking (site override)" },
  'site.thinkOverrideNote': { zh: "本站档优先；与上方全局设置是两条独立配置", en: "The site value wins; it is a separate setting from the global one above" },
  'site.taskMode': { zh: "任务模式", en: "Task mode" },
  'tools.onTitle': { zh: "本地工具调用已开启：网页模型可提议调用本机工具，执行与逐次审批仍由 DSH 完成。选择「关闭」回到纯网页会话（下一次发送起生效）", en: "Local tool calling is on: the web model may propose calls to your machine's tools; execution and per-call approval still go through DSH. Choose Off to return to a pure web session (takes effect on the next send)." },
  'tools.labelShort': { zh: "本地工具", en: "Local tools" },
  'tools.confirmBody': { zh: "开启后，桥会在网页会话的首条消息里注入本地工具调用教学：网页模型将能提议调用你本机的工具（真正的执行与逐次审批仍由 DSH 的权限系统完成）；注入内容对站点可见，被站点识别为自动化的面会变宽。", en: "When on, the bridge injects local tool-calling instructions into the first message of the web conversation: the web model may propose calls to tools on your machine (execution and per-call approval still go through DSH's permission system); the injected text is visible to the site, widening the surface for being flagged as automation." },
  'prompt.templateFail': { zh: "模板加载失败：", en: "Failed to load the template: " },
  'common.loading': { zh: "加载中…", en: "Loading…" },
  'prompt.inUse': { zh: "实际使用：", en: "In use: " },
  'prompt.firstFail': { zh: "首轮提示词加载失败：", en: "Failed to load the first-turn prompt: " },
  'prompt.toolPlaceholder': { zh: "当前工具清单是占位示例——发送第一条消息后换成该会话的真实清单。", en: "The tool list shown is a placeholder — it becomes this session's real list after the first message is sent." },
  'prompt.sessionTools': { zh: "本会话工具：", en: "Tools in this session: " },
  'models.aliasSuffix': { zh: " · 兼容别名", en: " · compatible alias" },
  'detect.failed': { zh: "检测失败：", en: "Detection failed: " },
  'detect.in': { zh: "检测完成：已检测到登录态", en: "Detection done: signed-in state found" },
  'detect.out': { zh: "检测完成：仍未登录（请在独立窗口完成登录后再检测）", en: "Detection done: still signed out (sign in via the separate window, then detect again)" },
  'tools.dialogLead': { zh: '开启后，桥会在网页会话的首条消息里注入本地工具调用教学（提示词注入）：网页模型将能够', en: 'When on, the bridge injects local tool-calling instructions into the first message of the web conversation (prompt injection): the web model will be able to' },
  'tools.propose': { zh: '提议', en: 'propose' },
  'tools.dialogLeadTail': { zh: '调用你本机的工具——真正的执行与逐次审批仍由 DSH 的权限系统完成。', en: "calls to tools on your machine — the actual execution and per-call approval still go through DSH's permission system." },
  'tools.dialogKeepOff': { zh: '保持关闭（默认）时，桥只做纯网页会话：网页模型收到你的原话，与浏览器一字不差。', en: 'Left off (the default), the bridge is a pure web session: the web model receives exactly your words, identical to the browser.' },
  'tools.enabling': { zh: '开启中…', en: 'Enabling…' },
  'tools.stillEnable': { zh: '仍要开启', en: 'Enable anyway' },
  'tools.reading': { zh: '读取中', en: 'Reading' },
  'tools.onShort': { zh: '开', en: 'On' },
  'tools.offShort': { zh: '关', en: 'Off' },
  'tools.label': { zh: '本地工具调用', en: 'Local tool calling' },
  'tools.readingTitle': { zh: '正在读取当前状态…', en: 'Reading current state…' },
  'tools.offTitle': { zh: '本地工具调用已关闭（默认，纯网页会话）。开启会先弹出安全确认', en: 'Local tool calling is off (default: pure web session). Turning it on asks for a safety confirmation first' },
  'wait.title': { zh: "等待发送统计", en: "Wait statistics" },
  'wait.none': { zh: "本会话尚无等待记录。", en: "No waits recorded in this session yet." },
  'wait.titleAria': { zh: "等待发送统计", en: "Wait statistics" },
  'common.saveFailed': { zh: "保存失败", en: "Save failed" },
  'search.label': { zh: "联网搜索", en: "Web search" },
  'search.confirmBody': { zh: "开启后，桥会在下一次发送前点击网页的联网搜索开关并回读确认。你的问题与搜索内容会经站点与搜索引擎处理——比纯网页对话多一份外发。", en: "When on, the bridge clicks the site's web-search toggle before the next send and reads it back. Your question and the search terms are processed by the site and a search engine — one extra outbound path compared with plain web chat." },
  'tools.dialogRisk': { zh: "注入内容对站点可见；与浏览器原样对话相比，被站点识别为自动化的面会变宽。", en: "The injected text is visible to the site; compared with a plain browser conversation this widens the surface for being flagged as automation." },
  'net.emptyResponse': { zh: "响应为空", en: "Empty response" },
  'source.service': { zh: "来源：AgentTeams 服务", en: "Source: AgentTeams service" },
  'source.ledger': { zh: "来源：桥自有任务台账（.webcode-tasks/ledger.json）", en: "Source: the bridge's own task ledger (.webcode-tasks/ledger.json)" },
  'source.disk': { zh: "来源：磁盘状态（AgentTeams 未提供实时数据）", en: "Source: on-disk state (AgentTeams provided no live data)" },
  'common.unreadable': { zh: "读不到", en: "Unreadable" },
  'basis.probeBad': { zh: "命中站点未登录特征", en: "Matched the site's signed-out marker" },
  'basis.probeOk': { zh: "命中站点登录特征", en: "Matched the site's signed-in marker" },
  'basis.probeFallback': { zh: "站点登录特征未命中，回退输入框判定", en: "No login marker matched; fell back to the composer check" },
  'basis.inputFallback': { zh: "按输入框存在与否推断（该站点未声明登录特征）", en: "Inferred from composer presence (the site declares no login marker)" },
  'basis.stale': { zh: "旧版本结论，已被忽略", en: "Verdict from an older version; ignored" },
  'basis.unverified': { zh: "尚未核验", en: "Not verified yet" },
  'basis.cached': { zh: "（来自重启前的核验缓存，登录态实际存在 profile 里）", en: " (cached from before the restart; the session lives in the profile)" },
  'wait.noCalls': { zh: "尚无调用记录（完成一次生成后此处显示实测速度）", en: "No calls yet (measured speed appears after one generation)" },
  'stats.sendWait': { zh: "发送前等待", en: "Pre-send wait" },
  'setup.followGlobalTitle': { zh: "跟随全局页那一档（未覆盖时就是这个）", en: "Follow the global setting (this is what applies when not overridden)" },
  'setup.attachTitle': { zh: "超过阈值的正文改为附件上传；任何一步失败都自动回落纯文本", en: "Over-threshold bodies are delivered as a file attachment; any failing step falls back to plain text automatically" },
  'setup.inlineTitle': { zh: "正文逐字写进网页输入框（旧行为）", en: "Write the body verbatim into the page composer (previous behaviour)" },
  'setup.transportInherited': { zh: "未覆盖：跟随全局投递形态。", en: "Not overridden: follows the global delivery mode." },
  'setup.siteDefaultModel': { zh: "本网站默认模型", en: "This site's default model" },
  'setup.followMain': { zh: "跟随主线", en: "Follow main line" },
  'setup.mainLine': { zh: "主线落点", en: "Main line" },
  'setup.notSet': { zh: "（未设置）", en: "(not set)" },
  'setup.noModels': { zh: "本站点没有可用模型，无法设为主线默认。", en: "This site has no available model, so it cannot become the main-line default." },
  'setup.mainSet': { zh: "主线默认已设为 ", en: "Main-line default set to " },
  'setup.period': { zh: "。", en: "." },
  'update.failed': { zh: "更新失败：", en: "Update failed: " },
  'update.check': { zh: "到 GitHub Releases 查一次有没有新版本", en: "Check GitHub Releases once for a newer version" },
  'setup.buildHash': { zh: "构建指纹：", en: "Build fingerprint: " },
  'setup.lead': { zh: "右侧是可操作的真实网页，模型与工具都走网页原生流程。", en: "The right pane is the real, operable web page; both the model and tools run through the site's native flow." },
  'setup.scopeAria': { zh: "设置范围", en: "Settings scope" },
  'setup.global': { zh: "全局", en: "Global" },
  'setup.sendGap': { zh: "发送间隔", en: "Send gap" },
  'setup.custom': { zh: "自定义…", en: "Custom…" },
  'common.save': { zh: "保存", en: "Save" },
  'setup.followGlobal': { zh: "跟随全局", en: "Follow global" },
  'setup.transport': { zh: "投递形态", en: "Delivery mode" },
  'setup.deliverAttach': { zh: "附件投递", en: "Attachment" },
  'setup.deliverText': { zh: "纯文本", en: "Plain text" },
  'sitePrompt.clearTitle': { zh: "清空本网站的指令（该站点只剩全局指令）", en: "Clear this site's instruction (only the global one remains)" },
  'sitePrompt.clear': { zh: "清空", en: "Clear" },
  'sitePrompt.viewTemplate': { zh: "查看该站点此刻的只读模板", en: "View this site's current read-only template" },
  'sitePrompt.retrain': { zh: "增量轮再教学", en: "Re-instruct on follow-up turns" },
  'common.saved': { zh: "已保存。", en: "Saved." },
  'prompt.globalPlaceholder': { zh: "例如：始终保持工具调用格式；回答简洁；先读文件再下结论。", en: "e.g. Always keep the tool-call format; answer concisely; read files before concluding." },
  'models.loading': { zh: "加载模型目录…", en: "Loading model catalog…" },
  'prompt.loadingFirst': { zh: "加载首轮提示词…", en: "Loading the first-turn prompt…" },
  'promptFile.missing': { zh: "该站点的提示词文件还没生成——发送第一条消息后自动落盘。", en: "This site's prompt file is not written yet — it lands after the first message is sent." },
  'promptFile.storeOff': { zh: "提示词落盘已被显式关闭（WEBCODE_PROMPT_STORE_DIR=off）。", en: "Prompt persistence is explicitly disabled (WEBCODE_PROMPT_STORE_DIR=off)." },
  'promptFile.openUnavailable': { zh: "宿主没有提供「用默认程序打开」的能力。", en: "The host does not expose an open-with-default-app capability." },
  'promptFile.openFailed': { zh: "系统默认程序没有打开成功。", en: "The system default app did not open it." },
  'tools.confirmTitle': { zh: "确认开启本地工具调用？", en: "Turn on local tool calling?" },
  'tools.confirm': { zh: "开启本地工具", en: "Turn on local tools" },
  'promptFile.opened': { zh: "已用系统默认程序打开：", en: "Opened with the system default app: " },
  'promptFile.label': { zh: "提示词文件", en: "Prompt file" },
  'common.view': { zh: "查看", en: "View" },
  'sitePrompt.scope': { zh: "本网站指令：只对本站点生效。", en: "Site instruction: applies to this site only." },
  'sitePrompt.placeholder': { zh: "例如：本网站回答保持中文，先给结论再给依据。", en: "e.g. Answer in Chinese on this site; conclusion first, then the evidence." },
  'mode.auto': { zh: "自动", en: "Auto" },
  'mode.on': { zh: "开启", en: "On" },
  'mode.off': { zh: "关闭", en: "Off" },
  'search.confirmTitle': { zh: "确认开启联网搜索？", en: "Turn on web search?" },
  'search.ack': { zh: "我已了解风险，并愿意继续", en: "I understand the risk and want to continue" },
  'common.cancel': { zh: "取消", en: "Cancel" },
  'common.close': { zh: "关闭", en: "Close" },
  'search.confirm': { zh: "开启联网搜索", en: "Turn on web search" },
  'search.autoDesc': { zh: "不动网页开关，跟随网页当前状态", en: "Leave the site toggle alone; follow whatever the page has" },
  'search.onDesc': { zh: "下一次发送前点击网页的联网搜索开关并回读确认", en: "Click the site's web-search toggle before the next send and read it back" },
  'search.offDesc': { zh: "下一次发送前确保网页的联网搜索开关是关的", en: "Make sure the site's web-search toggle is off before the next send" },
  'toolbar.refreshAria': { zh: "刷新右侧网页", en: "Reload the page on the right" },
  'toolbar.openInBridgeAria': { zh: "在桥自带的浏览器窗口打开并登录", en: "Open and sign in inside the bridge's own window" },
  'toolbar.splitAria': { zh: "在新面板中打开", en: "Open in a new pane" },
  'toolbar.floatAria': { zh: "打开为浮动面板", en: "Open as a floating panel" },
  'toolbar.closeWindowShort': { zh: "收起独立窗口", en: "Close separate window" },
  'toolbar.openWindowShort': { zh: "打开独立窗口", en: "Open separate window" },
  'toolbar.split': { zh: "在新面板中打开（可同时看两个不同站点）", en: "Open in a new pane (two sites side by side)" },
  'toolbar.float': { zh: "打开为浮动面板（可拖拽、可同时开多个）", en: "Open as a floating panel (draggable, multiple allowed)" },
  'browser.needBody': { zh: "未找到可用的浏览器。插件自带 Chromium 需要下载一次。", en: "No usable browser found. The bundled Chromium must be downloaded once." },
  'conn.unreachableTitle': { zh: "本机网络不可达", en: "Network unreachable from this machine" },
  'conn.reprobe': { zh: "重新探活", en: "Probe again" },
  'conn.useWindow': { zh: "改用独立窗口打开", en: "Open in a separate window" },
  'conn.viewNotConnected': { zh: "浏览器视图未能连接：", en: "Browser view could not connect: " },
  'conn.unreachableHint': { zh: "这是本机网络/代理或站点地区策略的问题，镜像与独立窗口都会受影响。", en: "This is a local network/proxy or site region policy issue; both the mirror and the separate window are affected." },
  'conn.tryWindow': { zh: "仍要尝试独立窗口", en: "Try the separate window anyway" },
  'conn.blockedInline': { zh: " 拦截了内嵌镜像（HTTP ", en: " blocked the embedded mirror (HTTP " },
  'conn.blockedTitle': { zh: "站点把这层内嵌镜像拦成了 HTTP ", en: "The site blocked this embedded mirror with HTTP " },
  'conn.blockedTail': { zh: "（与登录态无关）——请改用「独立窗口」打开", en: " (unrelated to sign-in) — open it in a separate window instead" },
  'conn.blockedInlineTail': { zh: "），与登录态无关——请用「独立窗口」打开；若仍未登录，请先在上方完成登录。", en: " — unrelated to sign-in; open it in a separate window. If you are still signed out, sign in above first." },
  'conn.webChat': { zh: " 网页对话", en: " web chat" },
  'conn.proxyFailed': { zh: "网页代理加载失败，请确认中继服务已启动", en: "Failed to load the page proxy; make sure the relay service is running" },
  'conn.loadingFrame': { zh: "正在加载 ", en: "Loading " },
  'conn.loadingFrameSuffix': { zh: " 网页…", en: " page…" },
  'toolbar.openInBridge': { zh: "在桥自带的浏览器窗口中打开此站点（这里的登录会被保存并用于自动化；官方内置浏览器是独立 iframe，在那里登录桥不会知道）", en: "Open this site in the bridge's own window (its sign-in is saved for automation; the built-in browser is a separate iframe and the bridge cannot see sign-ins there)" },
  'browser.downloadFailed': { zh: "浏览器下载未成功", en: "Browser download did not succeed" },
  'account.import': { zh: "导入", en: "Import" },
  'account.window': { zh: "独立窗口", en: "Window" },
  'account.confirmDelete': { zh: "确认删除", en: "Confirm delete" },
  'account.delete': { zh: "删除", en: "Delete" },
  'tools.savedOn': { zh: "已开启。下一次发送起，网页会话将注入工具调用教学。", en: "On. From the next send, tool-calling instructions are injected into the web conversation." },
  'tools.savedOff': { zh: "已关闭。下一次发送起按纯网页会话整段重建。", en: "Off. From the next send the conversation is rebuilt as a pure web session." },
  'loginTitle.uncertain': { zh: "登录特征未命中、无法确认（≠未登录）；可点「检测」按站点特征重新核验", en: "No login marker matched, so this cannot be confirmed (≠ signed out); click Detect to re-check against the site's markers" },
  'loginTitle.inputFallback': { zh: "该站点未声明未登录特征，按输入框存在与否判定——游客页自带输入框时可能误报，请以「检测」为准", en: "This site declares no signed-out marker, so it is inferred from the composer's presence — a guest page with a composer can false-positive; trust Detect instead" },
  'loginTitle.stale': { zh: "此结论来自旧版本判定，已被忽略；点「检测」按站点特征重新核验", en: "This verdict came from an older version and is ignored; click Detect to re-check against the site's markers" },
  'panel.title': { zh: "网页桥接", en: "Web bridge" },
  'panel.webSites': { zh: "Web 站点", en: "Web sites" },
  'panel.description': { zh: "按站点打开网页，一个站点一个标签，可并列多个", en: "Open a page per site, one tab each, several side by side" },
  'panel.reload': { zh: "刷新网页", en: "Reload page" },
  'panel.toggleWindow': { zh: "切换独立窗口", en: "Toggle separate window" },
  'session.recentPrefix': { zh: "（最近：", en: " (latest: " },
  'session.recentCharsPrefix': { zh: "，", en: ", " },
  'session.recentCharsSuffix': { zh: " 字）", en: " chars)" },
  'session.endReasonPrefix': { zh: "；本轮收束方式：", en: "; this turn ended by: " },
  'session.webTimeout': { zh: "本轮网页侧超时", en: "the web side timed out this turn" },
  'session.noSessionId': { zh: "；该站点的地址栏里没有会话 id，桥无法导航回既有对话，只能整段重开", en: "this site's address bar carries no conversation id, so the bridge cannot navigate back to the existing conversation and must reopen it whole" },
  'conn.downTitle': { zh: "桥无法从本机连到", en: "The bridge cannot reach" },
  'conn.downTail': { zh: "）——这是本机网络/代理或站点地区策略，与登录态无关", en: ") — this is a local network/proxy or site region policy issue, unrelated to sign-in" },
  'setup.openGithub': { zh: "在 GitHub 打开项目主页（新标签）", en: "Open the project home page on GitHub (new tab)" },
  'setup.siteGapTitle': { zh: "该站点两次发送之间的最小间隔（毫秒）", en: "Minimum gap between two sends to this site (ms)" },
  'setup.clearSiteGap': { zh: "删除该站点的覆盖，回落到上面的全局间隔", en: "Remove this site's override and fall back to the global gap above" },
  'setup.followMainModel': { zh: "跟随主线默认模型", en: "Follow the main-line default model" },
  'setup.clearSiteModel': { zh: "删除本网站的覆盖，回落到上面的主线默认模型", en: "Remove this site's override and fall back to the main-line default model above" },
  'setup.pinMainModel': { zh: "把主线默认模型设为本站点的默认模型", en: "Make the main-line default model this site's default" },
  'setup.siteThinkTitle': { zh: "本站点专用：优先于上方全局「深度思考」；「跟随全局」= 不覆盖（删除本站键）", en: "Site-specific: overrides the global Deep thinking above; follow-global means no override (the site key is deleted)" },
  'setup.glmModeTitle': { zh: "GLM 工具选择器的任务模式（真机读数：任务/研究报告/PPT制作/数据分析）；默认不改变网页", en: "Task mode for GLM's tool picker (measured: task/report/PPT/data analysis); the page is left untouched by default" },
  'setup.msUnit': { zh: "毫秒", en: "ms" },
});

/** 支持的语言标签。与独立设置页同一套（`webcode-settings-lang` 存的就是这两个值）。 */
export const PANEL_LANGS = Object.freeze(['zh', 'en']);

/**
 * 判定当前语言：显式选择优先，其次浏览器语言，最后 zh。
 *
 * **与独立设置页的规则逐字相同**（那边 `settings-page.js` 也是这一套）：
 * 两处判据分叉会表现为「设置页是英文、面板还是中文」，而用户改的是同一个偏好。
 *
 * @param {{getItem?: (k: string) => (string|null), language?: string}} [env]
 *   可注入的宿主（测试用）：`{ getItem, language }`。缺省读真实 localStorage / navigator。
 * @returns {'zh'|'en'}
 */
export function pickLang(env) {
  // 注入了 env 就**完全用它**，不再回退读全局——否则测试里传 `language: ''`
  // 会静默读到本机真实的 navigator.language（本机是 en 环境），用例就变成
  // 「测了宿主环境」而不是「测了这段逻辑」。这个坑在跨机器 CI 上会翻。
  const injected = env && typeof env === 'object';
  const store = injected
    ? { getItem: typeof env.getItem === 'function' ? env.getItem : () => null }
    : (() => {
      try { return typeof localStorage !== 'undefined' ? localStorage : { getItem: () => null }; } catch { return { getItem: () => null }; }
    })();
  let saved = null;
  try { saved = store.getItem('webcode-settings-lang'); } catch { saved = null; }
  if (saved === 'en' || saved === 'zh') return saved;
  let nav = '';
  if (injected) {
    nav = typeof env.language === 'string' ? env.language : '';
  } else {
    try { nav = (typeof navigator !== 'undefined' && navigator.language) || ''; } catch { nav = ''; }
  }
  // 只看前缀：en-US / en-GB / zh-CN / zh-TW 都归到所属大语言（与设置页一致）。
  return String(nav).toLowerCase().startsWith('en') ? 'en' : 'zh';
}

/**
 * 取一条词条。**缺键时回落中文原文并留可识别标记**，不抛错——面板不能因为少一条
 * 翻译就白屏（那是本仓库反复记的「一块坏拖垮整块」）。
 *
 * @param {string} key PANEL_MSG 的键
 * @param {'zh'|'en'} lang
 * @param {object} [vars] 供函数值词条使用
 * @returns {string}
 */
export function panelText(key, lang, vars) {
  const entry = PANEL_MSG[key];
  if (!entry) return '⟨' + key + '⟩';         // 缺键：可见的占位，便于一眼发现漏翻
  const v = lang === 'en' ? entry.en : entry.zh;
  if (typeof v === 'function') { try { return v(vars || {}); } catch { return ''; } }
  return v;
}

/**
 * 自检：zh / en 键集必须完全相等，且函数值两侧签名一致（要么都函数、要么都不）。
 *
 * 供 `test/panel-i18n.test.mjs` 与面板启动时的 dev 断言共用——**唯一判据只写一处**。
 *
 * @returns {{ok: boolean, problems: string[]}}
 */
export function auditPanelMsg() {
  const problems = [];
  for (const [k, e] of Object.entries(PANEL_MSG)) {
    if (!e || typeof e !== 'object') { problems.push(k + '：词条必须是 { zh, en } 对象'); continue; }
    const hasZh = Object.prototype.hasOwnProperty.call(e, 'zh');
    const hasEn = Object.prototype.hasOwnProperty.call(e, 'en');
    if (!hasZh) problems.push(k + '：缺 zh');
    if (!hasEn) problems.push(k + '：缺 en');
    if (hasZh && hasEn && (typeof e.zh === 'function') !== (typeof e.en === 'function')) {
      problems.push(k + '：zh/en 一侧是函数、另一侧不是（签名必须一致）');
    }
    for (const side of ['zh', 'en']) {
      const v = e[side];
      if (v === undefined) continue;
      if (typeof v !== 'string' && typeof v !== 'function') problems.push(k + '.' + side + '：只能是字符串或函数');
      if (typeof v === 'string' && !v.trim()) problems.push(k + '.' + side + '：空串');
    }
  }
  return { ok: problems.length === 0, problems };
}
