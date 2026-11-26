// agent-preset.js — the webcode-style agent protocol for the web AI brain.
//
// One web conversation per DSH session acts as the model backend:
//   • the FIRST turn carries the agent preset (system + tool list + the
//     mcp_action JSON-fence call protocol, modeled on three-water666/webcode's
//     prompts/prompt_zh.md) plus the first user message;
//   • every later turn sends ONLY the increment — new user text and tool
//     results wrapped as {"mcp_action":"result",...} JSON fences — never the
//     flattened history;
//   • the model's reply is scanned for mcp_action call fences, which the
//     adapter replays as native DSH tool-call chunks so the harness executes
//     them locally and loops results back — exactly like a real API.

import { textOfBlocks } from './flatten.js';

/** Cap one tool output inside a result block (web-side input sanity). */
const MAX_OUTPUT_CHARS = 16_000;
/** Every Nth tool result re-teaches the call format (webcode's train note). */
const TRAIN_EVERY = 5;
const TRAIN_NOTE = '[系统提示] 请保持工具调用格式：以 <tool_call> 开始、</tool_call> 结束，其内为单个 JSON 对象 {"mcp_action":"call","name":"工具名","purpose":"原因","arguments":{…}}。';
/** glm 站点的再教学提示：该网页对正文里的调用标签有原生执行器（只认
 *  search/open/click/find），标签形状会被它抢走执行并回灌 unknown tool call，
 *  只有 ```json 代码块能活到桥。与 buildPreset/serializeFirstTurn 的 glm 分支
 *  同一立场（2026-09-13 两份真机会话 cacaba8c/ab4c6dc8 实锤）。 */
const TRAIN_NOTE_GLM = '[系统提示] 请保持工具调用格式：先写一行 ```json，其内为单个 JSON 对象 {"mcp_action":"call","name":"工具名","purpose":"原因","arguments":{…}}，再以一行 ``` 结束；不要用 <tool_call> 等标签包裹（会被本网页拦截丢失）。';

/**
 * 官方 tool-call 训练模板（0.16.18 教学；**0.16.23 起是唯一协议**）。
 *
 * ## 为什么换成它（逐字依据，不是推测）
 *
 * DeepSeek 官方训练模板（HF `deepseek-ai/DeepSeek-V3.1` tokenizer_config.json 的
 * chat_template 字段，2026-09-19 逐字核对）里，assistant 的工具调用段是：
 *
 *   <｜tool▁calls▁begin｜><｜tool▁call▁begin｜>NAME<｜tool▁sep｜>{ARGS}<｜tool▁call▁end｜>…<｜tool▁calls▁end｜>
 *
 * 词间连接符是 U+2581（▁）、包裹竖线是 U+FF5C——**这正是模型被训练时见过的形状**。
 *
 * ## DSML 已退役（0.16.23，用户拍板「正式使用完全按照官方来」）
 *
 * 0.16.2–0.16.22 教过并宽容解析过网页端自带的 DSML 标记（`<｜｜DSML｜｜ invoke …>` 族，
 * 官方仓库 grep 全库 0 命中）。它对模型没有稳定先验，长跑持续漂移（夹具 15–20 +
 * run-8 四种形状 + 0.16.22 取证：40 条解析失败中 32 条为 DSML 斜杠闭家族），每追一个
 * 形状就来下一个。**退役语义**：
 *   · 教学：只教官方模板（本常量区）；
 *   · 解析：只改写官方 token（rewriteOfficialToolCalls）→ 规范 invoke 形；
 *   · DSML 词形**不再改写、不再可执行**——它们只被 PROTOCOL_ANCHORS 的两条 DSML 锚
 *     认出来扣住（防泄漏），0 calls 走 TOOL_CALL_UNPARSED 自动再教官方格式；
 *   · 备份：退役前的完整宽容实现见分支 `backup/dsml-protocol`（= 0.16.22）与 git 历史。
 *
 * 旧代官方模板（2024 V3/R1）词形用空格不用 ▁，且有 `function` 前缀（`<｜tool call begin｜>
 * function<｜tool sep｜>`）；解析侧两族都收（见 RE_OFFICIAL_CALL），教学只教 V3.1 形状。
 */
const OFFICIAL_BAR = String.fromCharCode(0xFF5C);
const OFFICIAL_SEP = String.fromCharCode(0x2581);
/**
 * 包裹竖线的**正则字符类**（0.16.30）：官方模板逐字只有一枚 U+FF5C，但真机
 * 模型会写成**两枚**。为什么要容两枚而不再是 `\s*`（0.16.18–0.16.29 的写法）：
 *
 * `\s*` 只吃空白，**吃不下第二枚竖线**，于是 `<｜｜tool▁calls▁begin｜｜>` 全部正则
 * 一条都不命中 —— 症状不是「少解析一点」，是**每条调用都归零**：
 *   · `findProtocolStart` → -1（边界探测认不出，协议原文有泄漏风险）；
 *   · `normalizeOfficialToolCalls` → 原文**逐字不变**（改不动）；
 *   · `parseAgentReply` → `calls=0` ⇒ 每轮 `TOOL_CALL_UNPARSED`、自动化流程整轮空转。
 *
 * 真机取证（`~/.dsh/logs/webcode-bridge-replies.log`，2026-09-20 08:05 读数）：
 * 双竖线形态全日志 **9,803** 处 —— DSML 时代 9,764 处（`<｜｜DSML｜｜ invoke …>`），
 * 官方 token 族 25 处（`<｜｜tool▁calls▁begin｜>`，即本次故障现场）。
 * 逐字样本（会话 session-d8e01269，`chars=245 calls=1` 那条是真机唯一成功的一轮，
 * 用的正是单竖线；其余各轮全是双竖线、`calls=0`）：
 *
 *   <｜｜tool▁calls▁begin｜>
 *   <｜｜tool▁call▁begin｜>pwsh<｜｜tool▁sep｜>{"command":"pwd"}<｜｜tool▁call▁end｜>
 *   <｜｜tool▁calls▁end｜>
 *
 * 容错宽度取 `{1,3}`，与 DSML 词形源既有的 `DSML_BAR_CLS + '{1,3}'` **同纪律**
 * （同一批字符、同一个上界，两份不各写一套）。上界 3 而不是无界 `+`：锚点与
 * 改写都要在流式途中被反复调用，无界量词会让 `<｜｜｜｜｜…` 这类噪声串被整段
 * 吞进协议判定；3 已覆盖真机全部读数，再宽只是给噪声发奖励。
 *
 * **只放宽竖线，不放宽别的**：连接符仍收 `▁` 与空格两族（OFFICIAL_SEP_SRC），
 * 单竖线的既有行为逐字不变。
 */
const OFFICIAL_BAR_CLS = OFFICIAL_BAR + '{1,3}';
const OFFICIAL_TOKEN = (words) => '<' + OFFICIAL_BAR + 'tool' + words.map((w) => OFFICIAL_SEP + w).join('') + OFFICIAL_BAR + '>';
const OFFICIAL_CALLS_BEGIN = OFFICIAL_TOKEN(['calls', 'begin']);
const OFFICIAL_CALL_BEGIN = OFFICIAL_TOKEN(['call', 'begin']);
const OFFICIAL_SEP_TOKEN = OFFICIAL_TOKEN(['sep']);
const OFFICIAL_CALL_END = OFFICIAL_TOKEN(['call', 'end']);
const OFFICIAL_CALLS_END = OFFICIAL_TOKEN(['calls', 'end']);

/** 官方格式的**单调用示例**（教学与 UNPARSED 重发指引共用同一份，两处漂移必翻车）。 */
export function officialToolCallSpecimen(name = '工具名', args = '{"参数名": "值"}') {
  return OFFICIAL_CALLS_BEGIN + OFFICIAL_CALL_BEGIN + name + OFFICIAL_SEP_TOKEN + args + OFFICIAL_CALL_END + OFFICIAL_CALLS_END;
}

/**
 * 从会话真实工具表取一个**可照抄的真实调用示例**（0.16.19）。
 *
 * 为什么不能用占位符（真机 run-9，session-897d07bb 逐字取证）：0.16.18 的教学
 * 骨架用「工具名 / 工具名二」当占位符，用户问「官方怎么做」时模型把骨架原样
 * 写进 ``` 代码块举例，桥把围栏里的占位名当真执行 → TOOL_UNKNOWN。示例里的
 * 名字必须是本会话真实存在的工具：参数样例按 schema 取（required 优先，最多
 * 两个键；number→1、boolean→false、array→[]、其余→"…"）。无工具表时退回
 * 占位符（纯测试场景），真机路径 tools 恒非空。
 */
export function officialCallExampleFor(tools) {
  const list = (Array.isArray(tools) ? tools : []).filter((t) => t && typeof t.name === 'string' && t.name.trim());
  if (!list.length) return { name: '工具名', args: '{"参数名": "值"}' };
  const t = list[0];
  const props = t.parameters && typeof t.parameters === 'object' ? t.parameters.properties : null;
  const keys = props ? Object.keys(props) : [];
  let args = '{}';
  if (keys.length) {
    const req = Array.isArray(t.parameters?.required) ? t.parameters.required : [];
    const pick = (req.length ? req : keys).slice(0, 2);
    const o = {};
    for (const k of pick) {
      const ty = props[k] && props[k].type;
      o[k] = ty === 'number' || ty === 'integer' ? 1 : ty === 'boolean' ? false : ty === 'array' ? [] : '…';
    }
    args = JSON.stringify(o);
  }
  return { name: t.name, args };
}

/** 多调用教学骨架：**真实工具名**（0.16.19 起；占位符骨架被模型照抄 → TOOL_UNKNOWN）。 */
export function officialToolCallSkeletonFor(tools) {
  const a = officialCallExampleFor(tools);
  const list = (Array.isArray(tools) ? tools : []).filter((t) => t && typeof t.name === 'string' && t.name.trim());
  const b = list[1] ? officialCallExampleFor([list[1]]) : a;
  return OFFICIAL_CALLS_BEGIN + '\n' + OFFICIAL_CALL_BEGIN + a.name + OFFICIAL_SEP_TOKEN + a.args + OFFICIAL_CALL_END
    + '\n' + OFFICIAL_CALL_BEGIN + b.name + OFFICIAL_SEP_TOKEN + b.args + OFFICIAL_CALL_END + '\n' + OFFICIAL_CALLS_END;
}
/**
 * DSML 词形源（**退役后仅剩两个用途**，0.16.23）：
 *   1. `findProtocolStart` 的两条锚点 —— 把 DSML 词形从正文**扣住**（防泄漏）；
 *   2. `partialProtocolAt` 的半截标记扣留 —— 断流轮不把写了一半的标记当正文外发。
 * 解析层**不再改写** DSML 词形（normalizeOfficialToolCalls 只做官方改写）：
 * 命中扣留 + 0 calls → TOOL_CALL_UNPARSED 自动再教官方格式，DSML 从此不可执行。
 * 证据与历史宽容实现见分支 `backup/dsml-protocol`（0.16.2–0.16.22 的词形链、
 * 063b0a99 会话 155 处 `｜｜DSH` 畸形逐码点读数、probe-marker-variants 枚举）。
 */
/** 标记的构成字符类：全角竖线（U+FF5C）或半角竖线。全角那个用 charCode 现造。 */
const DSML_BAR_CLS = '[' + String.fromCharCode(0xFF5C) + '|]';
const DSML_MARK_SRC = '(?:'
  + DSML_BAR_CLS + '{1,3}\\s*(?:DSML|DSH|DS)\\s*' + DSML_BAR_CLS + '{0,3}'
  + '|(?:DSML|DSH)\\s*' + DSML_BAR_CLS + '{1,3})';
/** 标记名白名单：与 0.15.0 那条 lookahead 同一份名单（外加 function/stories）。 */
const DSML_KNOWN_TAG_SRC = '(?:tool_calls?|toolcall|toolcalls|tool_call|calls|invoke|parameter|call|function|stories)';
/**
 * 同一份名单的**数组形态**，给 partialProtocolAt 的「这个写了一半的词是不是
 * 某个已知标记名的前缀」用。两份必须同时改——`test/parse.test.mjs` 的
 * 「前缀表宽度由实际候选集决定」那条纪律在这里再次生效。
 */
const KNOWN_MARKER_NAMES = Object.freeze([
  'tool_call', 'tool_calls', 'toolcall', 'toolcalls', 'call_call', 'calls', 'invoke', 'parameter', 'call', 'function', 'stories',
  // 0.16.4：**标记词自身的前缀**也要在这张表里（`dsml` / `dsh` / `ds`）。
  //
  // 为什么（一次真红换来的读数）：dsmlHead 分支要求尾部那个词「确实是某个已知
  // 标记名的前缀」。而标记名写到一半就断流的真机形态是 `...<｜｜D`（`DSH` 只写了
  // 一个字母），`D` **不是**任何**标签**名的前缀（标签名是 tool_call/calls/invoke/
  // parameter…），于是这一格判不出来，`test/protocol-leak.test.mjs` 的
  // 「withholds a stream cut in the MIDDLE of a marker」当场变红（断言原文：
  // half marker must be withheld: "｜｜D"）。它在真机上的后果就是**半截标记被当
  // 正文发出去**——正是用户报的「源文本出现在会话中」的一个子形态。
  //
  // 加上这三个前缀后：`D` / `DS` / `DSH` 都算「标记写到一半」，按半成品扣留；
  // `<｜｜D hello` 这类「字母后面还跟着别的词」仍不算（尾部那个词是 `hello`，
  // 不在表里），普通散文/HTML 照旧不扣。
  // 0.16.23：解析退役后它们仍然必须留在表里——DSML 词形只剩扣留一条路，
  // 半截标记漏成正文就是泄漏。
  'dsml', 'dsh', 'ds',
]);
/** 与标签名同一条纪律：这两份清单必须同时改（上面是正则源，这里是数组）。 */
/**
 * `findProtocolStart` 用的两条锚点源（**退役后仅作扣留**，见上）。逐字包含老锚点的
 * 形态，再并上宽容族：
 *   • 带 `<`：老锚点是 `<[竖线]*\s*DSML\s*[竖线]*`（竖线两侧都可缺）；
 *   • 丢 `<`：老锚点是 `[竖线]+\s*DSML\s*[竖线]+`（两侧都要有）。
 * 锚点集合只扩不收——收窄锚点会直接放大泄漏量（0.15.5 的围栏窗口取错就是这么从
 * 「扣住几百字符」变成「整段持久化」的）。解析层退役不等于锚点退役：锚的职责是
 * 「协议（含已退役协议的残骸）从这里开始」，扣住交给 UNPARSED 再教学收尾。
 */
const DSML_ANGLE_ANCHOR_SRC = '<' + DSML_BAR_CLS + '*\\s*DSML\\s*' + DSML_BAR_CLS + '*'
  + '|<\\s*' + DSML_MARK_SRC;
const DSML_BAR_ANCHOR_SRC = DSML_BAR_CLS + '+\\s*DSML\\s*' + DSML_BAR_CLS + '+'
  + '|' + DSML_MARK_SRC;
/**
 * 官方 tool-call 模板 → 规范 invoke 形的改写（0.16.18）。词形源里连接符收
 * U+2581（V3.1+ 训练模板）与空格（2024 V3/R1 旧模板）两族；旧模板的
 * `function` 前缀在 replacer 里剥掉。参数体是**裸 JSON**（官方模板如此），
 * 由主解析既有的「invoke 体即完整 JSON 对象」路径收编（jsonObjectIn），
 * 模型漂移多包的 ```json 围栏在 replacer 里剥掉。
 */
const OFFICIAL_SEP_SRC = '[' + String.fromCharCode(0x2581) + '\\s]';
/**
 * 官方调用段的**闭 token**（0.16.20 run-10 定型；0.16.32 抽成常量复用）。
 *
 * 两条硬约束（缺一吞调用，逐字依据见下方 RE_OFFICIAL_CALL 的 0.16.20 注释）：
 * ① `</?` 容忍 XML 斜杠形 `</｜tool▁call▁end｜>`；② `call(s)` 与 `end` 之间只允许
 * 一枚连接符（旧写法自由 `[\s\S]*?` 会让 begin 类 token 当端锚起点，把**下一条
 * 调用整块吃掉**——run-10：pwsh×2 只执行 1 条、全程零诊断）。
 *
 * 0.19.4（2026-09-24）**放宽词形，不放宽结构**：真机 22,375 枚协议 token 的形状普查
 * （`.tmp/token-shapes.mjs`，全量 reply-log）里，除官方 5 个标准形状外出现 36 种漂移，
 * 其中前两名是**闭 token 的词形错误**，旧端锚一条都不认：
 *   · `<｜tool▁call▁calls▁end｜>`  108 处（`call` 与 `calls` 叠写）
 *   · `<｜tool▁cend｜>` / `<｜tool▁call▁cend｜>` / `<｜tool▁calls▁calls▁cend｜>`  113 处（`end` 写成 `cend`）
 * 真机后果不是「少解析一点」而是**整条调用归零**：端锚认不出 ⇒ 可选端锚不生效 ⇒
 * 体一路吃到文末 ⇒ 不配平 ⇒ 调用被丢（fixture zero-00/02/04/05/06 逐条复核）。
 * 修法用 `(?:calls?SEP?){0,2}` + `c?end` 覆盖四类叠写/错拼，**仍然禁止** begin 类
 * token 当端锚（`c?end` 匹配不上 `begin`），所以 0.16.20 那条「begin 当端锚会吞下一条
 * 调用」的护栏逐字成立（regression.test.mjs / official-*.test.mjs 全绿即证）。
 */
const END_ANCHOR_SRC = '</?\\s*' + OFFICIAL_BAR_CLS + '\\s*tool(?:' + OFFICIAL_SEP_SRC + ')?(?:calls?(?:' + OFFICIAL_SEP_SRC + ')?){0,2}(?:c?end)(?:' + OFFICIAL_SEP_SRC + ')?' + OFFICIAL_BAR_CLS + '>';
/**
 * 参数体在**闭 token 缺位**时的右边界（0.16.32）。
 *
 * 端锚可选之后，`([\s\S]*?)` 若没有右界会一路吃到文末——下一条调用会被前一条
 * 连体吞掉（run-10 「三调用只出 2 条」在无闭 token 场景重演）。右界取最早出现者：
 *   ① **任何官方 token**（`<｜｜tool▁…` 族）——下一个 `call▁begin`（下一条调用）
 *      或 `call▁end` / `calls▁end`（本条的闭 token）。**闭 token 必须在此收手**，
 *      否则端锚可选 ⇒ 懒匹配会把 `call▁end` 吃进参数体，归一化产物变成
 *      `<invoke>{"…"}<｜｜tool▁call▁end｜｜></invoke>`（0.16.30 护栏
 *      official-double-bar.test.mjs「no double bar may survive」当场抓到）；
 *   ② 任何 DSML 开标记（`<｜｜DSML｜｜ …`）——真机闭 token 漂移成 DSML 时，
 *      参数体到 `DSML parameter` 就该结束，DSML 残骸由退役语义扣住不外发；
 *   ③ 文末（半截/截断轮）。
 * 只作**前瞻**（lookahead），不进匹配体；替换后原文仍由 RE_OFFICIAL_CALLS_BEGIN/END
 * 与 DSML 锚点各自处理。
 */
const BODY_STOP_SRC = '(?=<' + OFFICIAL_BAR_CLS + '\\s*tool'
  + '|<' + DSML_MARK_SRC + '|$)';
const RE_OFFICIAL_CALL = new RegExp(
  '<' + OFFICIAL_BAR_CLS + '\\s*tool(?:' + OFFICIAL_SEP_SRC + ')?call(?:s)?(?:' + OFFICIAL_SEP_SRC + ')?begin(?:' + OFFICIAL_SEP_SRC + ')?' + OFFICIAL_BAR_CLS + '>'
  + '\\s*(?:function)?\\s*([^<' + OFFICIAL_BAR + ']*?)\\s*'
  + '<' + OFFICIAL_BAR_CLS + '\\s*tool(?:' + OFFICIAL_SEP_SRC + ')?sep(?:' + OFFICIAL_SEP_SRC + ')?' + OFFICIAL_BAR_CLS + '>'
  + '([\\s\\S]*?)'
  + BODY_STOP_SRC
  // 端锚两条硬约束（0.16.20，run-10 session-33f37b03 逐字双修，缺一吞调用）：
  // ① `</?` 容忍模型把闭 token 写成 XML 斜杠形 `</｜tool▁call▁end｜>`（官方模板
  //    无斜杠，reference/deepseek-harness 零命中；run-10 第 1 轮起 20/20 轮如此）；
  // ② `call(s)` 与 `end` 之间只允许一枚连接符（旧写法是自由 `[\s\S]*?`）。旧写法
  //    让 **begin 类 token 也能当端锚起点**（`calls` 凑上 `calls?`、懒匹配跳到任意
  //    `end｜>`）——斜杠闭 token 不被认出时端锚跨到下一条调用的 begin token，
  //    把**下一条调用整块当端锚吃掉**（run-10：pwsh×2 只执行 1 条、三调用只出
  //    2 条，全程零诊断零通知）。
  //
  // 0.16.32：端锚由**必需**放宽为**可选**（`END_ANCHOR_SRC + '?'`）。真机取证见
  // test/official-truncated-close.test.mjs 与下方 END_ANCHOR_SRC 的注释——模型把
  // 闭 token 写成 DSML 形状或干脆不写时，旧写法**整条调用归零**（不是少解析一点）。
  + '(?:' + END_ANCHOR_SRC + ')?', 'g');
const RE_OFFICIAL_CALLS_BEGIN = new RegExp(
  '<' + OFFICIAL_BAR_CLS + '\\s*tool' + OFFICIAL_SEP_SRC + 'calls' + OFFICIAL_SEP_SRC + 'begin(?:' + OFFICIAL_SEP_SRC + ')?' + OFFICIAL_BAR_CLS + '>', 'g');
const RE_OFFICIAL_CALLS_END = new RegExp(
  '<' + OFFICIAL_BAR_CLS + '\\s*tool' + OFFICIAL_SEP_SRC + 'calls' + OFFICIAL_SEP_SRC + 'end(?:' + OFFICIAL_SEP_SRC + ')?' + OFFICIAL_BAR_CLS + '>', 'g');

/** m 以 calls▁begin 起配（漂移：模型把它直接当调用开头，漏写 call▁begin）。 */
const RE_OFFICIAL_CALLS_BEGIN_AT = new RegExp(
  '^<' + OFFICIAL_BAR_CLS + '\\s*tool(?:' + OFFICIAL_SEP_SRC + ')?calls(?:' + OFFICIAL_SEP_SRC + ')?begin');

function rewriteOfficialToolCalls(text) {
  // 全调用段优先（连同 NAME / sep / 参数体一起收编），孤立的 calls 包裹 token
  // （漂移产物）随后映射成规范外壳——这一步之后官方格式与 DSML 走同一条解析路。
  // calls▁begin 起配的 match 会把包裹**开头**吃进替换，必须补发 `<calls>`：
  // 无参调用的安全线（parseAgentReply 的 insideCalls）靠它判定，而收尾映射
  // 最多只能配出闭端（run-10：cordis_inspect_list{} 三连灭，calls=0 的根因）。
  // 规范 call▁begin 起配的 match 不补——开头留在外面，由 CALLS_BEGIN 映射配对。
  return text.replace(RE_OFFICIAL_CALL, (m, name, args) => {
    let a = args.trim();
    const fence = a.match(/^```(?:json)?\s*([\s\S]*?)\s*```$/);
    if (fence) a = fence[1].trim();
    return (RE_OFFICIAL_CALLS_BEGIN_AT.test(m) ? '<calls>' : '')
      + '<invoke name="' + name.trim() + '">' + a + '</invoke>';
  }).replace(RE_OFFICIAL_CALLS_BEGIN, '<calls>')
    .replace(RE_OFFICIAL_CALLS_END, '</calls>');
}

/**
 * deepseek 站点的再教学提示（0.16.18 起指官方模板）。与首轮教学同一条纪律：
 * 增量轮的纠偏必须指向**同一个**形状，否则模型刚被纠回来、下一个工具结果又把它
 * 教回去。0.16.2 的 DSML 版再教学保留在 git 历史与下方注释里（备案），
 * TRAIN_NOTE_DSML 常量已由官方版取代。
 *
 * 旧 DSML 版（0.16.2–0.16.17）要点存档：① 开/闭标签同名；② 每个 invoke 要有
 * 开标签；③ 参数值不加引号；④ 标记四字母写全 DSML。
 *
 * 0.16.19：示例用**真实工具名**（占位符会被模型照抄 → TOOL_UNKNOWN，run-9
 * 实证）。trainNoteFor 增加第三个可选参 tools；调用方有工具表就传（
 * serializeFirstTurn / index.js 增量轮 / prompt-variants 变体构建都有），
 * 没有时退回占位符（纯测试场景）。
 */
const TRAIN_NOTE_OFFICIAL_HEAD = '[系统提示] 请保持工具调用的官方格式：';
const TRAIN_NOTE_OFFICIAL_TAIL = '。标记必须逐字完整（含 ▁ 连接符，不要改成空格或省略）；sep 之后是完整 JSON 对象，'
  + 'required 的每个必填参数都要在，无参数的工具 arguments 写 {}；不要加 ```json 围栏；'
  + '多个调用重复 call begin / sep / call end 段。骨架与文档里的「工具名」等只是占位符，示例形状不是调用。'
  // 0.16.30：点名**真实病灶**。与 0.16.20 同一条纪律——提示要指出模型实际写错的地方，
  // 否则模型不收敛、每轮重复同一个错。本条的病灶是「包裹竖线写成两枚」：
  // 真机 25 处 `<｜｜tool▁…`，解析侧当时整族不认，每轮 calls=0 空转。
  // 措辞只陈述事实（一枚 U+FF5C），不复述内部实现名，避免模型照抄术语。
  + '包裹标记的竖线是**一枚**全角竖线（｜），左右各一枚，不要写成两枚或更多（｜｜ 是错的）。';
function trainNoteOfficialFor(tools) {
  const sample = officialCallExampleFor(tools);
  return TRAIN_NOTE_OFFICIAL_HEAD + officialToolCallSpecimen(sample.name, sample.args) + TRAIN_NOTE_OFFICIAL_TAIL;
}
/** 站点 → 再教学提示。未列出的站点保持 0.14.7 措辞逐字不变。 */
const TRAIN_NOTES = Object.freeze({ glm: TRAIN_NOTE_GLM });
/** 按站点取再教学提示——增量轮的 resultBlock 与首轮教学必须同一立场，否则
 *  模型刚被纠回一种形状，第 5 个工具结果又把它教回另一种。 */
export function trainNoteFor(siteId, extra = '', tools = null) {
  const key = String(siteId || '').trim();
  // deepseek（0.16.19）：示例用会话真实工具名（有工具表时）；glm 与未列出站点
  // 保持既有措辞逐字不变。extra 只在实验变体里非空。
  const base = key === 'deepseek' ? trainNoteOfficialFor(tools) : (TRAIN_NOTES[key] || TRAIN_NOTE);
  return extra ? base + extra : base;
}

/**
 * 「重述关键约束」后缀（**实验变体 V1 专用**；默认路径不追加）。
 *
 * 为什么值得试：ACL Findings《Improving Long Context Instruction Following》
 * 实测「周期性重述指令」（Reinstruct）显著优于「只靠一次系统提示」。而现有
 * TRAIN_NOTE 只重述**格式**，没有重述**约束**——工具错误里占比最高的是
 * 「必填字段没给」与「用 Unix 命令打 Windows」这两类，恰好都是格式之外的事。
 *
 * 为什么不直接改默认：NeurIPS 2024《On the Worst Prompt Performance of LLMs》
 * 表明提示词效果**不稳定且无法提前识别最差形态**（Llama-2-70B 最好最差差
 * 45.48%），既有技巧对最差表现的提升「impact is limited」。因此默认路径保持
 * 0.14.7 逐字不变，改进必须先有实测数据再谈转正。
 * 依据与出处：doc/research/prompt-engineering-evidence-2026-09-14.md。
 */
const REINSTRUCT_SUFFIX = Object.freeze({
  base: '\n[关键约束重述] ① 本机是 Windows：命令与路径按 PowerShell 写（用 $env:NAME，不要用 bash 的 && 链）。'
    + '② arguments 必须含 schema 里 required 的每个字段（pwsh 必须同时给 command 与 description）。'
    + '③ 不得虚构工具结果：没有真实数据就先发起调用，拿到结果再继续。',
  present: '④ 写/改完用户要拿到手的文件后，在最终答复之前必须调 present 声明它们。',
});

/** 按变体拼出 trainNote 的附加后缀。`present` 只在会话真的注册了 present 时附加。 */
export function trainExtraFor(variant, { hasPresent = false } = {}) {
  if (variant !== 'reinstruct') return '';
  return REINSTRUCT_SUFFIX.base + (hasPresent ? REINSTRUCT_SUFFIX.present : '');
}
/** 单个工具描述的保留上限。DSH 的工具描述本身就是提示词主体（最长实测约
 *  400 字符，含「路径必须绝对」「不要产出超大输出」这类硬约束），旧实现的
 *  300 字符截断会把这些约束截掉一半。 */
const MAX_TOOL_DESC_CHARS = 1_200;
/** 单个工具参数 schema 的保留上限（防止极端 schema 撑爆网页输入框）。 */
const MAX_TOOL_SCHEMA_CHARS = 4_000;

/** 本机平台一句话。DSH 的 persona 不保证带平台信息（极简模式只有一句
 *  「You are a helpful software engineer assistant.」），而真机轨迹里约
 *  一半的工具错误来自模型用 Unix 习惯命令打 Windows（`ls -la`、`&&` 链）。 */
function platformNote() {
  const os = process.platform === 'win32' ? 'Windows' : process.platform === 'darwin' ? 'macOS' : 'Linux';
  return `运行环境：${os}（Node ${process.version}）。请按该平台的原生命令与路径书写习惯调用工具（如 Windows 用 PowerShell 语法与反斜杠路径），不要照搬其它平台的命令。`;
}

/** 传输协议末尾的 present 提醒（只在本会话注册了 present 时追加）。
 *
 *  为什么要在**协议**里再说一遍：preset 的「# 交付物呈现」是解释性的，而这里
 *  紧挨着「调用后立即停止等待结果」那条行为约束——模型在收尾那一刻最容易忘掉
 *  最后一步是 present。2026-09-13 真机症状：一轮里写了 8 个文件、正文把路径
 *  列成一串，却一次 present 都没调，用户界面上全是点不动的纯文本。 */
function presentTransportNote(tools) {
  if (!Array.isArray(tools) || !tools.some((t) => t && t.name === 'present')) return '';
  return '本会话可调 present：写/改完用户要拿到手的文件后，在给出最终答复之前必须调它声明这些文件'
    + '（present 让文件以可点开的面板出现在界面上，只在正文写路径则是点不动的纯文本）。';
}

// ---- 传输协议段：按站点分立场，全桥唯一一处（0.16.25 抽取） --------------------
//
// 抽取理由：0.16.25 的「解析失败自动续跑」要把再教学提示**作为用户消息**补发进
// 同一个网页会话，那一轮模型看到的协议段必须与该站点**首轮教学逐字相同**。
// 续跑处若另写一份（或写死某一个站点的立场），deepseek 会同时收到官方模板与
// 标签形状两套互斥教学、glm 会被教回它网页会抢走的标签形状——两处文案迟早
// 漂移，而漂移方向恰好是「把模型教坏」。因此协议文本只有一处定义：
// serializeFirstTurn（首轮）与 index.js 的 autoContinueRound（续跑）都调这里。
//
// 三个立场与 buildPreset 的「# 工具调用格式」段一一对应，改一处必须同时改另一处：
//   · glm      → ```json 代码块，并明说标签会被该网页抢走执行；
//   · deepseek → 官方训练模板（DSH 原生模板，begin/end 逐字完整）；
//   · 其余站点 → <tool_call>{…}</tool_call> 标签形状。
//
// 关于「用户手写的那段文本」：那段（<tool_call> 形状）是**默认立场**，不是
// deepseek 立场——deepseek 站点实际走官方模板分支。按站点复用本生成器即可，
// 不要拿那一段去覆盖所有站点。
const GLM_TRANSPORT = '\n[本地工具传输协议]\n必须使用 ```json 代码块发起工具调用：先写一行 ```json，下一行是单个 JSON 对象 {"mcp_action":"call","name":"实际工具名","purpose":"原因","arguments":{…}}，再以一行 ``` 结束。不要使用 <tool_call> 等标签包裹——本网页会把这些标签当成它自己的内置工具抢走执行并报 unknown tool call，调用会静默丢失。工具名和参数必须严格匹配上面的 schema（arguments 必须包含 required 里的每个字段，如 pwsh 的 description）。Calling:、伪代码、描述将要读取，都不会执行工具。一旦判定需要真实数据，就立即发起调用，输出调用后立即停止，等待真实工具结果，不得虚构文件内容；拿到全部所需结果后，直接给出简洁的最终答复收束本回合，不要继续无谓思考或重复推测。';

const LABEL_TRANSPORT = '\n[本地工具传输协议]\n必须使用 <tool_call>{"mcp_action":"call","name":"实际工具名","arguments":{}}</tool_call> 发起工具调用。工具名和参数必须严格匹配上面的 schema。Calling:、伪代码、描述将要读取，都不会执行工具。一旦判定需要真实数据，就立即发起调用，输出调用后立即停止，等待真实工具结果，不得虚构文件内容；拿到全部所需结果后，直接给出简洁的最终答复收束本回合，不要继续无谓思考或重复推测。';

/** deepseek 立场：骨架逐字来自 officialToolCallSkeletonFor（与首轮/再教学同源）。 */
function deepseekTransport(tools) {
  // 0.19.3 精简（deepseek 分支专属）：删除两句与**同一份首轮提示词**逐字重复的约束。
  //
  // 依据（真机读数 + 文献）：
  //   · 实测同一份 deepseek 首轮里，本段与「# 工具调用格式」段共重复 202 字符，
  //     其中「标记必须逐字完整：竖线、词间连接符（▁）…」与「sep 之后是完整 JSON
  //     对象…不要加 ```json 围栏」两句是**逐字**重复；
  //   · arXiv 2510.05381「长上下文本身损害性能，即使检索完美」→ 首轮不是越长越好
  //     （doc/research/prompt-engineering-evidence-2026-09-14.md §2.2）；
  //   · 重复的约束不增加信息量，只增加上下文长度。
  //
  // **保留骨架**：本段是最后一个注入的（serializeFirstTurn 把它排在末尾），
  // 「临出手前再看到一次形状」是有价值的位置；且它还被自动续跑轮单独复用
  // （teachFor → transportNoteFor），那时没有 preset 在场，骨架不可省。
  // 只删重复的**句子**，不动骨架、不动独有内容（Calling:/立即发起调用 那两句）。
  return "\n[本地工具传输协议]\n用官方工具调用格式（DeepSeek 原生模板）发起工具调用，形状：" + officialToolCallSkeletonFor(tools) + "。工具名和参数必须严格匹配上面的 schema。Calling:、伪代码、描述将要读取，都不会执行工具。一旦判定需要真实数据，就立即发起调用，输出调用后立即停止，等待真实工具结果，不得虚构文件内容；拿到全部所需结果后，直接给出简洁的最终答复收束本回合，不要继续无谓思考或重复推测。";
}

/**
 * 站点声明的传输形态 → 教学文本。**这是 `transport` 声明的唯一消费者**。
 *
 * @param {'native'|'codeblock'|'label'} [transport] 站点声明；缺省按 'label'
 * @param {Array} tools
 * @returns {string}
 */
function transportNoteByShape(transport, tools) {
  if (transport === 'codeblock') return GLM_TRANSPORT + presentTransportNote(tools);
  if (transport === 'native') return deepseekTransport(tools) + presentTransportNote(tools);
  return LABEL_TRANSPORT + presentTransportNote(tools);
}

/**
 * 该站点的传输协议段（含 present 提醒）。无工具时返回空串。
 *
 * ## 0.22.5（F3）：从「按 siteId 分支」改为「按站点声明」
 *
 * 改前是两条写死的 if（`siteId === 'glm'` / `'deepseek'`）。那是「站点知识分家」
 * 的典型：声明在 `lib/sites/`，行为在这里。ROADMAP §6.3 的退出条件就是这类分支归零。
 *
 * 现在：形态由站点自己声明（`capabilities.transport`），本函数只做**文本选择**。
 * 未声明 ⇒ `'label'`，与改前逐字相同（其余 9 站零影响）。
 *
 * @param {string} [siteId] 站点 id（deepseek / glm / …；未知站点按默认立场）
 * @param {Array}  [tools]  本会话工具清单
 * @returns {string}
 */
export function transportNoteFor(siteId, tools) {
  if (!Array.isArray(tools) || !tools.length) return '';
  return transportNoteByShape(transportShapeOf(siteId), tools);
}

/**
 * 站点传输形态的**内置兜底表**（0.22.5，F3）。
 *
 * ## 为什么需要它（一条真实回归）
 *
 * 第一版让 `transportShapeOf` 在「未注入」时一律回落 `'label'`。实测立刻暴露：
 * `transportNoteFor('deepseek', tools)` 与 `'glm'` 都退化成标签形状——因为
 * `configureTransportShapes()` 只在 `apply()` 里注入，而**测试、独立启动、
 * 浏览器侧 bundle** 都不经过 `apply()`。那不是「与改前逐字相同」，那是把
 * 两个站点的协议教学生静默改掉（deepseek 从官方模板退成标签、glm 从代码块退成标签）。
 *
 * ## 纪律（重要）
 *
 * 这张表必须与 `lib/sites/<id>.js` / `providers.js` 的 `transport` 声明**逐项相等**。
 * 它存在只是因为协议层不能 import 站点表（见 `configureTransportShapes` 的注释），
 * 不是第二个真相来源。`test/transport-shape.test.mjs` 钉住两边相等。
 */
const BUILTIN_TRANSPORT_SHAPES = Object.freeze({
  deepseek: 'native',
  glm: 'codeblock',
  // ⚠ zai / zai-cn **刻意不在这里** —— 它们是 `label`。
  //
  // 改前 `transportNoteFor` 只对 `siteId === 'glm'` 特判，z.ai 与 z.ai 中国站一直走
  // 标签形状（两个不同的网页产品，执行器不同源）。把它「统一」成 codeblock 会让
  // 声明与路由侧分叉，`teach-parse-closure ①` 当场红——那是护栏该做的事。
  // 迁移纪律：**先把行为照原样声明下来，再谈改行为**。
});

/**
 * 站点的传输形态声明（`lib/sites/<id>.js` 的 `capabilities.transport`）。
 *
 * 为什么需要这个薄壳而不是直接 `getSite(siteId)?.capabilities?.transport`：
 * `agent-preset.js` 是**浏览器侧与宿主侧共用**的纯协议模块，它不 import
 * `providers.js`（那会把整张站点表拖进协议层，且浏览器 bundle 里没有它）。
 * 因此由调用方注入：`configureTransportShapes()` 在插件启动时把查询函数接进来。
 *
 * 未注入时走 `BUILTIN_TRANSPORT_SHAPES`——它与站点声明逐项相等（有护栏），
 * 因此「注入了」与「没注入」对同一次调用给出**同一个答案**。
 *
 * @type {((siteId: string) => (string|null))|null}
 */
let transportShapeLookup = null;

/**
 * 注入站点传输形态查询函数（由 `index.js` 在 apply 时调用一次）。
 *
 * @param {(siteId: string) => (string|null)} fn
 */
export function configureTransportShapes(fn) {
  transportShapeLookup = typeof fn === 'function' ? fn : null;
}

/** 读站点声明的传输形态；未注入或未声明时用内置表（与站点声明逐项相等）。 */
export function transportShapeOf(siteId) {
  if (transportShapeLookup && siteId) {
    try {
      const v = transportShapeLookup(String(siteId));
      if (v === 'native' || v === 'codeblock' || v === 'label') return v;
    } catch { /* 注入的实现抛错时按内置表，绝不让协议选择失败 */ }
  }
  // 内置表优先；表里没有的站点才是 'label'（与改前「其余站点走标签形状」等价）。
  return BUILTIN_TRANSPORT_SHAPES[String(siteId || '')] || 'label';
}

/** The agent preset: who the model is, which local tools exist, and the exact
 *  call/result protocol. Mirrors webcode's prompt_zh.md structure. */
export function buildPreset(options = {}) {
  const parts = [];
  // 0.22.5（F3）：本函数里所有「站点差异」的唯一判据。
  //
  // 取值由站点声明决定（`transportShapeOf`）：'native'（DeepSeek 官方模板）/
  // 'codeblock'（只认 json 代码块）/ 'label'（标签形状，默认）。
  // 三处原本各写一遍 `siteId === …` 的地方现在都读这一个变量——新增站点只需在
  // 站点声明里加 `transport`，不必回来改协议层。
  const shape = transportShapeOf(options.siteId);
  const system = typeof options.system === 'string' && options.system.trim() ? options.system.trim() : '';
  if (system) parts.push('[系统指令]\n' + system);
  const extraPrompt = typeof options.extraPrompt === 'string' && options.extraPrompt.trim() ? options.extraPrompt.trim() : '';
  if (extraPrompt) parts.push('[全局指令]\n' + extraPrompt);
  // 站点专属指令（0.16.38）：与全局指令**同轮注入、全局在前**。它由设置面按站点
  // 单独编辑（每个网站只能改自己那一段），因此标注里写明是哪个站点——网页那一侧
  // 多站点并行时，模型据此知道这一句只属于当前站点。
  const sitePrompt = typeof options.sitePrompt === 'string' && options.sitePrompt.trim() ? options.sitePrompt.trim() : '';
  if (sitePrompt) parts.push('[本网站指令]' + (options.siteId ? '（' + options.siteId + '）' : '') + '\n' + sitePrompt);
  const tools = Array.isArray(options.tools) ? options.tools : [];
  // 实验变体 slim（**默认关闭**）：首轮更短。依据 arXiv 2510.05381「长上下文
  // 本身有害，即使检索完美」。取值刻意用「显式传入」而不是全局开关——
  // 默认路径必须与 0.14.7 逐字相同，任何收敛都要先有配对数据。
  const descLimit = Number.isFinite(options.toolDescLimit) && options.toolDescLimit > 0
    ? options.toolDescLimit : MAX_TOOL_DESC_CHARS;
  const slim = options.slim === true;
  // present 是「交付物」的唯一声明入口：只有本会话真的注册了它，才值得教模型去调
  // ——不能让模型去调用一个不存在的工具（那会白费一轮并撞 TOOL_UNKNOWN）。
  const hasPresent = tools.some((t) => t && t.name === 'present');
  if (tools.length) {
    const lines = [];
    for (const t of tools) {
      if (!t || typeof t.name !== 'string') continue;
      const desc = typeof t.description === 'string' ? t.description.slice(0, descLimit) : '';
      let params = '';
      try { params = JSON.stringify(t.parameters ?? {}); } catch { params = '{}'; }
      if (params.length > MAX_TOOL_SCHEMA_CHARS) params = params.slice(0, MAX_TOOL_SCHEMA_CHARS) + '…(schema 已截断)';
      lines.push(`- ${t.name}: ${desc}\n  参数 schema: ${params}`);
    }
    parts.push([
      '# 可用本地工具',
      '本次会话已为你接入 DeepSeek Harness (DSH) 本地工具网关。以下工具在你的运行环境之外真实执行：',
      platformNote(),
      ...lines,
      '',
      '# 工具调用格式',
      // ## 0.22.5（F3）：教学形状同样按**站点声明**分派，不再写 siteId 判断
      //
      // 这三条分支（纯代码块 / 官方模板 / 双形状）与 `transportNoteFor()` 是**同一套
      // 语义**——都是「这个站点认哪种形状」。此前各写一遍，于是「新增一个站点」要在
      // 两处都记得改。现在统一由 `shape` 决定（值域与 `transportShapeOf` 相同）。
      //
      // 教学正文措辞**逐字未改**，只换分支条件的来源：行为零位移是迁移的硬前提。
      //
      // codeblock 那一支的由来（原文保留）：该系网页对正文调用标签有原生执行器
      // （只认 search/open/click/find），标签形状会被抢走执行并回灌 unknown tool call
      //（2026-09-13 真机会话 cacaba8c/ab4c6dc8：模型反复重试标签形状全部阵亡，
      // 唯一存活的调用是代码块裸 JSON）。
      ...(shape === 'codeblock' ? [
        '需要调用工具时，只用下面这一种格式输出：',
        '格式（```json 代码块，唯一可用）：',
        '```json',
        '{"mcp_action": "call", "name": "工具名", "purpose": "执行此操作的简要原因", "arguments": {"参数名": "值"}}',
        '```',
        '警告：不要使用 <tool_call>…</tool_call> 或任何 XML/标签包裹调用——本网页会把这类标签当成它自己的内置工具抢走执行并报 unknown tool call，调用会静默丢失；只有 ```json 代码块能到达本地工具网关。',
      ] : shape === 'native' ? [
        // 0.16.18：教**官方训练模板**（`<｜tool▁calls▁begin｜>` 家族，逐字依据见
        // 常量区 OFFICIAL_BAR 注释）。0.16.2 教的 DSML 是网页端自带格式、官方仓库
        // 零命中，模型对它无训练先验 → 长跑必然持续漂移（夹具 15–20 + run-8 四形状
        // + reply-log 21 份失败原文）；官方模板是模型被训练时见过的形状，从根上
        // 止血。0.16.23：DSML **退役**——解析层不再宽容（normalizeOfficialToolCalls
        // 只做官方改写，DSML 词形只在锚点被扣住），教学更不可能再提。
        '需要调用工具时，用下面的官方工具调用格式输出（DeepSeek 原生模板，唯一格式）：',
        officialToolCallSkeletonFor(tools),
        '标记必须逐字完整：竖线、词间连接符（▁）、begin/end 一个都不能少，不要改成空格、不要拆行、不要自创词形。',
        'sep 之后是一个完整的 JSON 对象：required 里的每个必填参数都要在（purpose 不能替代任何必填参数）；无参数的工具 arguments 写 {}；不要加 ```json 围栏。',
        '多个调用就在同一对 calls begin / calls end 里重复 call begin / sep / call end 段（见上面骨架的第二行）；一次回复可以写多个调用。',
        '带属性的老写法（string="true" 等）与 ｜｜DSML｜｜ 标记写法已废弃，不要再用。',
      ] : [
        '需要调用工具时，任选下面一种格式输出（两种都能被识别，推荐格式 A）：',
        '格式 A（推荐，以标签包裹）：',
        '<tool_call>',
        '{"mcp_action": "call", "name": "工具名", "purpose": "执行此操作的简要原因", "arguments": {"参数名": "值"}}',
        '</tool_call>',
        '格式 B（```json 代码块）：',
        '```json',
        '{"mcp_action": "call", "name": "工具名", "purpose": "执行此操作的简要原因", "arguments": {"参数名": "值"}}',
        '```',
      ]),
      // 真机 2026-09-13（cacaba8c turn3）：模型把原因写进 purpose、arguments 里
      // 却不带 pwsh 必填的 description → DSH 拒绝 missing required property
      // "description"。schema 全文有教（required 在列）但模型没守，这里点名说破。
      'arguments 必须包含对应工具 schema 里 required 列出的每一个字段（例如 pwsh 必须同时给 command 和 description——description 是 5-10 词英文主动语态的命令概述）；purpose 只是执行原因备注，不能替代任何必填参数。',
      // 0.19.3 措辞纠错（deepseek 分支）：deepseek 教的是**官方 token 形状**，不是
      // ```json 代码块——同一段里刚说完「不要加 ```json 围栏」，下一句却把它叫
      // 「工具调用代码块」，是自相矛盾的措辞。真机里模型据此产出裸 ```json 块
      // （与教学目标相反的形状）的风险不值得留着。
      //
      // **默认路径零位移**：这一句在 ZERO_DRIFT_BASELINE 里逐字存在
      //（test/prompt-variants.test.mjs），因此只对 native 换词，其余站点
      //（含 default/codeblock）**逐字不动**。
      shape === 'native'
        ? '一次回复可以包含多个工具调用，会按顺序执行；有依赖的调用请分多轮等待结果。'
        : '一次回复可以包含多个工具调用代码块，会按顺序执行；有依赖的调用请分多轮等待结果。',
      // 多调用并行教学（0.19.95 起**全站生效**）：真机症状是「一条回复只发一个调用」——
      // 彼此独立的调用被拆成多轮，每轮白等一次网页往返。上面那句只陈述能力
      //（「可以包含」），不带强制，模型不把它当约束；这里补一句强约束式教学把判据
      // 说破：**独立 ⇒ 同一条回复一起发起，有依赖 ⇒ 才分轮**。协议语法不变（仍是同一
      // 对 calls begin/end、同一份标签/代码块形状，不新增第二种调用格式），只是教模型
      // 怎么用同一种格式把多个调用并排写出来。
      //
      // 版本轨迹：0.19.94 先只对 deepseek 生效（不动 ZERO_DRIFT_BASELINE 的零位移路径）；
      // 0.19.95 按「这段教学不该只服务一个站点」提升为**公共段**，并刻意
      // 更新 test/prompt-variants.test.mjs 的基线（只改教学相关两行，其它逐字不动）。
      // 全站只出现一次：删掉 deepseek 分支的旧条件展开，避免同一句教两遍。
      '多调用并行（强约束）：无依赖、相互独立的多个工具调用，必须合并在同一条回复里一起发起；只有后一个调用需要前一个调用的结果（存在依赖）时，才分多轮等待结果。',
      '工具执行结果会作为用户消息自动回填给你，格式：{"mcp_action":"result","name":"…","status":"success","output":"…"}（失败为 "status":"error","error":"…"）。',
      '重要：如果上一次工具调用因参数无效而失败，收到了 status:"error" 的结果，请在下一轮把参数修正后重新调用，不要因为失败而放弃工具改用猜测。',
      '回填结果中的每一轮调用（含失败）都会编号出现；继续任务时请基于真实结果，不要虚构文件内容。',
      ...(hasPresent ? [
        '',
        '# 交付物呈现（present）',
        '你写文件、改文件之后，若该文件是用户要拿到手的结果，**必须**调用 present 声明它，' +
          '并且要在最终答复之前调用完——只在回复正文里写出文件路径**不算**交付：',
        '· present 让文件以**可点开的面板/窗口**形式出现在用户界面上；只在正文里写路径，用户看到的只是纯文本，点不动。',
        '· 典型该声明的：新建或修改的源码、脚本、配置、文档、报告，以及用 Bash/代码生成出来的产物。',
        '· 不需要声明的：只是读来当参考的文件、临时中间文件、用户没要的输出。',
        '· 路径要写真实存在的文件（相对工作目录或绝对路径都可以）；文件不存在就不要声明。',
        '· 总结类答复里提到"主要产物"时，只有 present 声明过的才会变成可点开的窗口——' +
          '若你已在正文列了一串路径却没调 present，那串路径对用户而言就是死文字，请补调 present。',
      ] : []),
      '# 使用准则',
      '本会话的最终目标由用户的最新消息决定。除非用户只是闲聊/要观点，否则默认应优先通过真实工具获取数据，而不是凭记忆或设想作答。',
      // 0.19.95：这句对**全站**换成不冲突的措辞。「能用一次调用覆盖就不用多次」的原意
      // 是「同一信息不要重复取」，但真机里模型把它读成「尽量少调用」，与上面的并行
      // 教学相抵；新版保留反重复原意，同时点明它**不约束**相互独立的多个调用。
      // 基线（test/prompt-variants.test.mjs）随之刻意更新，只改这一处教学文本。
      '判断是否需要调用工具，应看"这个回答是否依赖本机真实文件、目录或命令执行结果"——依赖就用，不依赖就不用；同一信息不要用多个调用重复获取，但相互独立、无依赖的多个调用要合并在同一条回复里一起发起。',
      // slim 变体只保留上面两条（判据「要不要用工具」与「用几次」），
      // 把「不要编造」「不要堆砌」两条合并进第 2 条——它们本就是同一约束的
      // 正反两面。默认路径（slim !== true）四条逐字不动。
      ...(slim ? [] : [
        '没有真实依据时不要编造文件内容、命令输出或执行结果；卡住就明确说明缺什么信息。',
        '不要为了显得勤快而堆砌无用调用，也不要为了省事而把本可使用真实工具解决的事强行用文字搪塞。',
      ]),
    ].join('\n'));
  }
  return parts.join('\n\n');
}

/**
 * 会话技能目录的**桥侧收敛**（0.19.4）——只作用于 deepseek 的首轮。
 *
 * ## 为什么是桥来做，而不是删技能
 *
 * DSH 官方（`@deepseek-ai/dsh-tool-skill`）把每个 model-invocable skill 的
 * 「名字 + 截断描述」作为一条**持久 user 角色消息**在首个请求前发下来，正文按需加载。
 * 桥把这条消息原样摊进首轮，因此**目录规模 = 本机装了多少个技能**，与桥无关也无可回避。
 *
 * ## 真实读数（本机，2026-09-24）
 *
 * · 全量会话扫描（303 份、多帧 zstd 全解，`.tmp/skill-usage-scan2.mjs`）：
 *   291 份会话带目录，每条 82–91 项；`skill` 工具全库只被调 **23 次**、加载过
 *   **6 个**技能（diagnose 11 / cordis-plugin-development 7 / miyo-parse 2 /
 *   gsd-code-review 1 / sciverse 1 / loopx 1），`/名字` 手势 6 次。
 *   目录里出现过的名字共 92 个 ⇒ **85 个（92%）从未被加载**。
 * · 落盘首轮（55 份，`.tmp/catalog-cost.mjs`，用本文件同一套 estimateTokens）：
 *   目录块 11,950–12,487 字符 ≈ **4,340–4,520 token**；典型短会话首轮 19,155 token
 *   里占 **22.6%**（中位 19.6%）。
 * · 构成（`.tmp/catalog-verdict.mjs`）：83 项中 67 项是 `gsd-*`，占 **2,300/4,335 =
 *   53.1%**，其中只有 `gsd-code-review` 被加载过 1 次 ⇒ 默认保留它、其余按前缀丢弃。
 *
 * ## 边界（这是「减少不必要技能」而不是「砍能力」）
 *
 *   · **只改桥发出去的文本**，不动 `~/.agents/skills` 里任何文件——用户明确要求
 *     「只修复 deepseek 的 webcode」，全局 frontmatter 会连带影响别的 harness。
 *   · 被省略的技能**仍然可用**：`disable-model-invocation` 语义的反面在这里成立了——
 *     我们保留 `/名字` 手势入口（手势由 `dsh-tool-skill` 独立按用户消息扫描，不经目录），
 *     只是不再把它们的名字塞进首轮。省略事实**写在目录里**（绝不静默丢内容，本仓库纪律）。
 *   · 非 deepseek 站点与不传 `skillCatalog` 时**逐字不动**（`mode:'auto'` ⇒ 只有
 *     siteId==='deepseek' 走 slim），因此既有 `ZERO_DRIFT_BASELINE` 与全部官方站点
 *     变体不受影响。
 */
const SKILL_CATALOG_RE = /<system-reminder>\s*\n?A skill is a reusable set of task-specific instructions[\s\S]*?<\/system-reminder>/;

/** 默认丢弃的前缀：gsd 集群（67 项 / 目录 53.1% / 303 份会话 0–1 次命中）。 */
const DEFAULT_SKILL_DROP_PREFIXES = Object.freeze(['gsd-']);
/** 默认强制保留：唯一有过真实加载记录的 gsd 项。 */
const DEFAULT_SKILL_KEEP = Object.freeze(['gsd-code-review']);
/** 默认描述上限：目录块里平均 52 tok/项，长尾（miyo-* 516 字符）超此线即截。 */
const DEFAULT_SKILL_DESC_CHARS = 120;

/**
 * 站点的**技能目录裁剪默认档**（`skillCatalog: 'slim' | 'full'`）。
 *
 * 与 `transportShapeOf` 同一套注入机制（协议层不能 import 站点表），但**是两个独立
 * 维度**：`transport` 说「认哪种调用形状」，这里说「上下文预算该不该裁技能目录」。
 *
 * 未注入时用内置兜底表（与站点声明逐项相等，有护栏）。未声明 ⇒ `'full'`，
 * 与改前「除 deepseek 外都是 full」逐字相同。
 *
 * @type {((siteId: string) => (string|null))|null}
 */
let skillCatalogLookup = null;

/**
 * 注入站点「技能目录默认档」的查询函数（由 `index.js` 在 apply 时调用一次）。
 *
 * @param {(siteId: string) => (string|null)} fn
 */
export function configureSkillCatalogDefaults(fn) {
  skillCatalogLookup = typeof fn === 'function' ? fn : null;
}

/**
 * 读站点的技能目录默认档。
 *
 * @param {string} [siteId]
 * @returns {'slim'|'full'}
 */
export function skillCatalogSiteDefault(siteId) {
  if (skillCatalogLookup && siteId) {
    try {
      const v = skillCatalogLookup(String(siteId));
      if (v === 'slim' || v === 'full') return v;
    } catch { /* 注入实现抛错时按内置表，绝不让预算选择失败 */ }
  }
  // 内置兜底：只有 deepseek 走 slim（改前语义逐字相同）。
  return String(siteId || '') === 'deepseek' ? 'slim' : 'full';
}

/**
 * 把 `options.skillCatalog` 归一成执行计划。
 * 取值：`'auto'`（默认；站点声明的默认档，未声明 ⇒ full）| `'slim'` | `'off'` | `'full'`，
 * 或对象 `{ mode, dropPrefixes, keep, maxDescChars }`。
 */
export function skillCatalogPlan(options = {}) {
  const raw = options.skillCatalog;
  const obj = raw && typeof raw === 'object' ? raw : {};
  const literal = typeof raw === 'string' ? raw : obj.mode;
  const mode = literal === 'off' || literal === 'slim' || literal === 'full' ? literal : 'auto';
  // 0.22.5（F3）：`auto` 的落点改为**站点声明**（`skillCatalog: 'slim' | 'full'`），
  // 不再写 `siteId === 'deepseek'`。
  //
  // 为什么这是独立字段而不是复用 `transport`：两者是**不同维度**——`transport` 说
  // 「这个站点认哪种调用形状」，`skillCatalog` 说「这个站点的上下文预算该不该裁技能
  // 目录」。硬把它们合成一个字段，就会出现「想调形状却顺手改了预算」的耦合。
  //
  // 未声明 ⇒ `'full'`，与改前「除 deepseek 外都是 full」逐字相同。
  const siteDefault = (() => {
    const v = skillCatalogSiteDefault(options.siteId);
    return v === 'slim' || v === 'full' ? v : 'full';
  })();
  const resolved = mode === 'auto' ? siteDefault : mode;
  const dropPrefixes = Array.isArray(obj.dropPrefixes) ? obj.dropPrefixes.map(String) : DEFAULT_SKILL_DROP_PREFIXES;
  const keep = new Set(Array.isArray(obj.keep) ? obj.keep.map(String) : DEFAULT_SKILL_KEEP);
  const maxDescChars = Number.isFinite(obj.maxDescChars) && obj.maxDescChars > 0
    ? Math.floor(obj.maxDescChars) : DEFAULT_SKILL_DESC_CHARS;
  return { mode: resolved, dropPrefixes, keep, maxDescChars };
}

/**
 * 收敛一条消息文本里的 `<available_skills>` 目录块。
 *
 * 只替换目录块自身；`<system-reminder>` 的其余交代（怎么加载、防双重加载那句）
 * 逐字保留。非目录文本原样返回——这个函数对普通用户消息是**恒等变换**。
 *
 * @param {string} text 已序列化的单条消息文本
 * @param {{mode:string,dropPrefixes:string[],keep:Set<string>,maxDescChars:number}} plan
 * @returns {string}
 */
export function compactSkillCatalog(text, plan) {
  const src = String(text ?? '');
  if (!plan || plan.mode === 'full' || !src.includes('<available_skills>')) return src;
  const m = SKILL_CATALOG_RE.exec(src);
  if (!m) return src;
  const block = m[0];
  if (plan.mode === 'off') {
    return src.slice(0, m.index)
      + '<system-reminder>\n本会话未投放技能目录（deepseek 站点配置）：需要某个技能时请由用户用 /名字 显式调用。\n</system-reminder>'
      + src.slice(m.index + block.length);
  }
  const lines = block.split('\n');
  const firstEntry = lines.findIndex((l) => /^- `/.test(l));
  const lastEntry = lines.findLastIndex((l) => /^- `/.test(l));
  if (firstEntry < 0) return src;
  const kept = [];
  let dropped = 0; let capped = 0;
  for (const line of lines.slice(firstEntry, lastEntry + 1)) {
    const e = /^- `([^`]+)`: (.*)$/.exec(line);
    if (!e) continue;
    const name = e[1];
    let desc = e[2];
    if (!plan.keep.has(name) && plan.dropPrefixes.some((p) => p && name.startsWith(p))) { dropped += 1; continue; }
    if (desc.length > plan.maxDescChars) { desc = desc.slice(0, plan.maxDescChars).trimEnd() + '…'; capped += 1; }
    kept.push('- `' + name + '`: ' + desc);
  }
  if (!kept.length) return src;
  // 省略事实必须写在目录里：模型据此知道「没列出来的不是不存在，是没投放」。
  const note = dropped
    ? `（本会话按站点配置省略了 ${dropped} 个长期未被加载的技能；它们仍可用 /名字 直接调用。另有 ${capped} 条描述按上限截断。）`
    : '';
  const rebuilt = [
    ...lines.slice(0, firstEntry),
    ...kept,
    ...lines.slice(lastEntry + 1),
  ].join('\n');
  const withNote = note ? rebuilt.replace('</available_skills>', note + '\n</available_skills>') : rebuilt;
  return src.slice(0, m.index) + withNote + src.slice(m.index + block.length);
}

/** First turn text: preset + the conversation's opening user message. */
/**
 * 会话**重建**时给网页模型的一句说明（0.22.5，用户「网站重连提示词」）。
 *
 * ## 为什么必须有
 *
 * 网页会话被删/过期/被风控之后，桥只能把整段首轮提示词重放进**一个全新的网页
 * 对话**（`index.js` 的 WEB_SESSION_LOST 分支）。问题在于：那段文本与**第一次**
 * 开会话时**逐字相同**——网页模型看到一个陌生的开头，会把它当成「用户刚刚开始
 * 一个新任务」，于是重复自我介绍、重问已经答过的问题、把已经完成的步骤再走一遍。
 *
 * 用户看到的症状是「重连之后它好像失忆了」，而桥这一侧的上下文（DSH 会话）其实
 * 一条都没丢——丢的是**网页那一边不知道自己在续接**这件事。
 *
 * ## 措辞的三条约束
 *
 * 1. **不谎称**「这是同一条对话」：它确实是一个新网页会话，说成同一条会让模型
 *    引用一段并不存在的上文。
 * 2. **不省略事实**：说清「上下文由桥整段重放、内容与之前相同」，于是模型知道
 *    可以放心接着做，而不必从头确认。
 * 3. **不引入第二种协议**：这句话是**普通正文**，不含角度括号、不含 JSON、不含
 *    任何调用标记——它绝不能被抓成工具调用（红线 3：协议只有 agent-preset 一处）。
 *    因此下面刻意用「[系统] 前缀 + 纯中文句子」，与既有的「早期上下文已省略」同类。
 *
 * @param {{sinceLastMs?: number, chars?: number, reason?: string}} [scene]
 * @returns {string} 作为正文首段插进重放文本的一句说明
 */
export function reconnectNote(scene = {}) {
  const since = Math.max(0, Math.round(Number(scene.sinceLastMs) || 0) / 1000);
  const chars = Math.max(0, Math.round(Number(scene.chars) || 0));
  const parts = ['[系统] 这是一次**会话重建**：网页侧的对话刚被重置（被删、过期或被站点风控拦截），'];
  parts.push('桥已把此前的完整对话内容原样重放到这段新会话里，内容与你之前看到的一致。');
  if (chars > 0) {
    parts.push(`本次重放约 ${chars} 字符${since > 0 ? `（距上次重建 ${since}s）` : ''}。`);
  }
  parts.push('请直接**接着**此处的工作继续，不要重新自我介绍、不要重复确认已完成的事项，也不要把这次重放当成新任务。');
  return parts.join('');
}

/**
 * 首轮整段提示词——**网页会话开始时实际发出去的那段文本**。
 *
 * 结构固定为：`[预设] → [重建说明] → [会话开始] → [各消息段] → [传输说明]`。
 * 其中只有「重建说明」是可选的（`reconnectScene`），其余各段在同一个站点上的
 * 措辞与顺序不随调用次数变化——上下文重放依赖这个性质：磁盘上落的那份正本
 * 与再次重建时拼出来的必须是同一份字节。
 *
 * 预算路径（`maxPromptChars`）按「保留最新后缀」挑段并插入显式省略标记，
 * 绝不从字符串中间截断（截在 JSON 中间会让模型看到坏掉的结构）。
 *
 * @param {object} options 见上方 buildPreset / transportNoteFor 的入参；
 *   另有 `reconnectScene`（仅在会话重建时传，见 reconnectNote）。
 * @returns {string} 可直接交给驱动写进网页输入框的整段文本。
 */
export function serializeFirstTurn(options = {}) {
  const messages = Array.isArray(options.messages) ? options.messages : [];
  const names = toolNames(messages);
  const skillCatalog = skillCatalogPlan(options);
  // 每条消息先序列化成独立段：默认路径 join 结果与旧实现逐字节相同；
  // 预算路径按「保留最新后缀」从中挑段，绝不改写任何一段的内容。
  const segments = messages.filter(Boolean).map(m => {
    if (m.role === 'assistant') return '[assistant] ' + textOfBlocks(m.content) + '\n' + (Array.isArray(m.content) ? m.content.filter(b => b.type === 'tool-call').map(b => JSON.stringify(b)).join('\n') : '');
    if (m.role === 'system') return '[system] ' + textOfBlocks(m.content);
    if (m.role === 'user') {
      const raw = textOfBlocks(m.content);
      const directive = normalizeHarnessDirective(raw);
      // 技能目录收敛只作用在**目录那一条消息**上（见 compactSkillCatalog 的真实读数）。
      return compactSkillCatalog(directive || serializeDelta([m], 0, 0, names, trainNoteFor(options.siteId, '', options.tools)).text, skillCatalog);
    }
    return compactSkillCatalog(serializeDelta([m], 0, 0, names, trainNoteFor(options.siteId, '', options.tools)).text, skillCatalog);
  });
  const text = segments.join('\n\n');
  const preset = buildPreset(options);
  // 传输协议按站点分立场——文本在 transportNoteFor（本文件上方的唯一一处定义）：
  // glm 网页会拦截正文里的调用标签（原生执行器只认 search/open/click/find），
  // 必须只教代码块形状并明说标签会被吃；deepseek 走官方训练模板；其余站点维持
  // 标签形状（既有文字逐字不动）。0.16.25 抽取后，自动续跑轮复用同一个函数，
  // 于是「首轮教什么」与「续跑提醒重申什么」不可能再分叉。
  const transport = transportNoteFor(options.siteId, options.tools);
  // 重建说明（0.22.5）：只在**真的重建过**时存在（`index.js` 的 WEB_SESSION_LOST
  // 分支传 `reconnectScene`）。首次开会话时它是空串，默认路径逐字不变。
  //
  // 注意：`index.js` 的重建分支走的是「读回落盘正本 / rebuild() 再拼说明」这条路
  //（因为那份正本可能来自磁盘，不是本函数产出的），因此**不要**指望每次重建都经由
  // 这里。这个参数留给「重建文本本身就是本函数产出」的调用方，两处都调同一个
  // `reconnectNote()`，措辞不会分叉。
  const reconnect = options.reconnectScene ? reconnectNote(options.reconnectScene) : '';
  const budget = Number(options.maxPromptChars);
  if (!Number.isFinite(budget) || budget <= 0) {
    return [preset, reconnect, '[会话开始]', text || '（用户未提供文字）', transport].filter(Boolean).join('\n\n');
  }
  // 预算路径（0.16.11）：PROMPT_TRUNCATED 的压缩重试。丢最旧的消息段、保留最新
  // 后缀与全部教学/协议头，插入显式省略标记——绝不静默截断字符串（截在 JSON
  // 中间会让模型看到坏掉的结构）。哪怕一个段都装不下也保底保留最后一段，
  // 装不下的部分由驱动 PROMPT_TRUNCATED 回读校验如实报错，不在这里掩盖。
  const parts = [preset, reconnect, '[会话开始]'].filter(Boolean);
  const tailParts = [transport].filter(Boolean);
  let keep = segments.length;
  let compacted = '';
  for (; keep >= 1; keep--) {
    const body = segments.slice(segments.length - keep).join('\n\n');
    const dropped = segments.length - keep;
    const marker = dropped > 0 ? `[系统] （早期上下文已省略 ${dropped} 条消息以适配网页输入上限；最新上下文完整保留）` : '';
    compacted = [...parts, marker, body, ...tailParts].filter(Boolean).join('\n\n');
    if (compacted.length <= budget) return compacted;
  }
  return compacted;
}

/** Preserve DSH slash-command intent across the web model boundary. */
export function normalizeHarnessDirective(text) {
  const raw = String(text ?? '').trim();
  if (!raw) return '';
  const goal = raw.match(/^\/goal\s*(.*)$/is);
  if (goal) return '[DSH 目标命令] ' + (goal[1].trim() || '请完成当前目标')
    + '\n请把它当作需要完成的工程目标：先使用可用本地工具获取真实依据，再持续执行直到得到可验证结果；不要只解释如何做。';
  const compact = raw.match(/^\/compact\s*(.*)$/is);
  if (compact) return '[DSH 压缩命令] ' + (compact[1].trim() || '压缩当前上下文')
    + '\n请保留当前目标、关键决定、已完成工作、待办事项和必要文件路径，删除重复过程，并以简洁状态继续工作。';
  return '';
}

function resultBlock({ name, status, output, error }, withTrain, note = TRAIN_NOTE) {
  const payload = { mcp_action: 'result', name, status };
  if (status === 'error') payload.error = clip(error ?? 'unknown error');
  else payload.output = clip(output ?? '');
  if (withTrain) payload.system_note = note;
  return '```json\n' + JSON.stringify(payload, null, 2) + '\n```';
}
function clip(s) {
  s = String(s ?? '');
  return s.length > MAX_OUTPUT_CHARS ? s.slice(0, MAX_OUTPUT_CHARS) + `\n…(已截断，原长 ${s.length} 字符)` : s;
}

/**
 * tool_call_id → 工具名 的索引，用于把 `role: 'tool'` 的结果消息对回它是谁的结果。
 *
 * 为什么需要它：DSH 的 tool 消息只带 `tool_call_id`（见下面 `serializeDelta` 里
 * `idToName.get(m.tool_call_id)`），而回传给网页的 result 信封必须写**工具名**，
 * 否则网页模型看到的是一个裸 id，无法判断那是哪个工具的结果。
 *
 * 只看 assistant 消息里的 tool-call 块：那是唯一携带 `{ id, name }` 配对的地方。
 * 取不到名字的 id 记成 `'unknown'`——宁可显式写 unknown，也不要让信封里出现
 * 一个空名字（空名字会让网页把结果当成格式错误而丢弃）。
 */
function toolNames(msgs) {
  const idToName = new Map();
  for (const m of msgs) {
    if (!m || !Array.isArray(m.content)) continue;
    for (const b of m.content) {
      if (b && b.type === 'tool-call' && b.id) idToName.set(b.id, b.name ?? 'unknown');
    }
  }
  return idToName;
}

/**
 * 增量轮的首轮之后文本：只发 `sent` 之后**新增**的部分（`sent` 是已消费的消息条数）。
 *
 * 新用户文本原样透传；工具结果变成 `mcp_action: result` 围栏；网页侧自己产出的
 * assistant 消息跳过但仍计数——不计数的话游标永远推不动，同一段会被反复发出去。
 *
 * 返回值里的 `consumed` 恒为 `messages.length`（而不是「成功发到第几条」）：
 * 只有调用方知道这一轮到底算不算数，由它决定何时推进游标。桥不替它做这个判断。
 *
 * @param {Array} messages DSH 传来的完整消息数组
 * @param {number} sent 已消费的消息条数（游标）
 * @param {number} [toolResultsSent] 已发过的工具结果条数（决定何时附训练提示）
 * @param {Map<string,string>} [knownNames] 预先算好的 id→名字索引；不传就现算
 * @param {string} [note] 附加的 system_note（训练提示 / 协议提醒）
 * @returns {{text: string, consumed: number}}
 */
export function serializeDelta(messages, sent, toolResultsSent = 0, knownNames, note) {
  const msgs = Array.isArray(messages) ? messages : [];
  const segs = [];
  const idToName = knownNames || toolNames(msgs);
  let results = toolResultsSent;
  for (const m of msgs.slice(sent)) {
    if (!m) continue;
    if (m.role === 'tool') {
      results += 1;
      segs.push(resultBlock({ name: m.name || idToName.get(m.tool_call_id) || 'unknown', status: m.isError ? 'error' : 'success', output: textOfBlocks(m.content), error: textOfBlocks(m.content) }, results % TRAIN_EVERY === 0, note));
      continue;
    }
    if (m.role === 'user') {
      if (Array.isArray(m.content)) {
        for (const b of m.content) {
          if (!b) continue;
          if (b.type === 'text' && typeof b.text === 'string' && b.text.trim()) {
            const directive = normalizeHarnessDirective(b.text);
            segs.push(directive || b.text.trim());
          }
          else if (b.type === 'tool-result') {
            const name = idToName.get(b.toolCallId ?? '') ?? (b.toolName ?? 'unknown');
            let status = 'success';
            let output = textOfBlocks(b.content);
            let error;
            if (b.isError === true || (b.result && b.result.isError)) {
              status = 'error';
              error = output || 'tool execution failed';
            }
            results += 1;
            segs.push(resultBlock({ name, status, output, error }, results % TRAIN_EVERY === 0, note));
          }
        }
      } else if (typeof m.content === 'string' && m.content.trim()) {
        const directive = normalizeHarnessDirective(m.content);
        segs.push(directive || m.content.trim());
      }
    }
    // assistant messages (text / tool-call blocks) are already on the web side
  }
  const text = segs.join('\n\n');
  return { text: text || '[系统] 上一次回复未成功接收，请重新回复。', consumed: msgs.length, toolResultsSent: results };
}

// ---- 纯网页会话（工具总闸 `toolsEnabled` 关闭时的全部序列化）--------------------
//
// 用户指令（2026-10-24）：桥接网页的**默认态**必须是「只保留网页会话」——网页模型
// 只收到用户原话，与浏览器一字不差；工具调用教学改为显式开启的能力。这两个函数就是
// 关闸后的全部发送文本：不发 preset、不发 [会话开始] 标记、不注入任何系统/全局/站点
// 指令、不改写 DSH 斜杠指令（normalizeHarnessDirective 不参与，原样透传）。
//
// 为什么放在本文件（红线 3 的另一面）：纯模式不是「第二套协议」，而是**协议的缺席**。
// 把它放在协议真源旁边，两条路（教协议 / 不教）永远在同一份文件里互相对照——将来
// 任何人给 serializeFirstTurn 加包装段时，一眼能看到纯模式刻意不带哪些东西，
// 不会「顺手补齐」把注入带回来。
//
// 残留的桥侧文本（如实声明，都不是行为注入，而是交付语义）：
//   ① 会话丢失后的**整段重放**：历史 assistant 消息带 '[assistant] ' 前缀（与
//      serializeFirstTurn 同一词形）。不加标记，新网页会话分不清哪句是谁说的，
//      上下文等于静默丢失（红线 2）。
//   ② 历史里若出现过本机工具调用/结果（开闸期间留下的），重放时以一行 [系统] 说明
//      带过——纯网页会话不回放工具协议，但也不假装那些轮次不存在。
//   ③ 增量为空时与 serializeDelta 同一句兜底文本。
//   ④ 预算重试（PROMPT_TRUNCATED）的省略标记与 serializeFirstTurn 同一措辞。

/**
 * 纯网页会话的消息分段（serializePlainTurn / serializePlainDelta 共用的唯一实现）。
 *
 * 只收两类正文：用户文本（逐字）与 assistant 正文；其余一律计数进 `toolTraffic`
 *（system 消息整条跳过——零注入是纯模式的定义）。
 * `replay` 决定 assistant 正文的去向：**整段重放**（新网页会话）必须带上——
 * 不加标记分不清谁说的，上下文等于静默丢失（红线 2）；**增量轮**必须跳过——
 * assistant 内容已经在网页会话里，重发等于翻倍（与 serializeDelta 同一游标语义：
 * 跳过但仍计数，不计数游标推不动）。
 *
 * @param {Array} msgs 消息数组
 * @param {number} [sent] 已消费的消息条数（游标）
 * @param {{replay?: boolean}} [opts] replay=true 时 assistant 正文进分段
 * @returns {{segs: string[], toolTraffic: number}}
 */
function plainSegments(msgs, sent = 0, { replay = false } = {}) {
  const segs = [];
  let toolTraffic = 0;
  for (const m of msgs.slice(sent)) {
    if (!m) continue;
    if (m.role === 'system') continue;
    if (m.role === 'tool') { toolTraffic += 1; continue; }
    if (m.role === 'assistant') {
      const content = Array.isArray(m.content) ? m.content : [];
      toolTraffic += content.filter(b => b && b.type === 'tool-call').length;
      if (replay) {
        const t = textOfBlocks(m.content);
        if (t.trim()) segs.push('[assistant] ' + t);
      }
      continue;
    }
    // user：文本块逐字透传（trim 只去首尾空白，不改内容）；内容里的 tool-result
    // 块只可能来自开闸期间的历史，计数如实带过。
    if (Array.isArray(m.content)) {
      for (const b of m.content) {
        if (!b) continue;
        if (b.type === 'tool-result') { toolTraffic += 1; continue; }
        if (b.type === 'text' && typeof b.text === 'string' && b.text.trim()) segs.push(b.text.trim());
      }
    } else if (typeof m.content === 'string' && m.content.trim()) {
      segs.push(m.content.trim());
    }
  }
  return { segs, toolTraffic };
}

/**
 * 纯网页会话的**增量**序列化（关闸时 buildTurn 增量轮的唯一路径）。
 *
 * 只发 `sent` 之后新增的用户文本；assistant 消息跳过但仍计数（与 serializeDelta
 * 同一游标语义——不计数游标推不动，同一段会被反复发出去）。
 *
 * @param {Array} messages DSH 传来的完整消息数组
 * @param {number} [sent] 已消费的消息条数（游标）
 * @returns {{text: string, consumed: number}}
 */
export function serializePlainDelta(messages, sent = 0) {
  const msgs = Array.isArray(messages) ? messages : [];
  const { segs, toolTraffic } = plainSegments(msgs, sent);
  let text = segs.join('\n\n');
  if (toolTraffic > 0) text += (text ? '\n\n' : '') + '[系统] （历史中含 ' + toolTraffic + ' 条本地工具调用/结果记录，纯网页会话不回放其协议。）';
  return { text: text.trim() || '[系统] 上一次回复未成功接收，请重新回复。', consumed: msgs.length };
}

/**
 * 纯网页会话的**首轮/整段重放**序列化（关闸时 buildTurn 的唯一首轮路径）。
 *
 * 常规首轮（messages = [user]）输出就是用户原话，一字不差；整段重放（锚点丢失/
 * 换账号/开关切换后的契约重建）时按「保留最新后缀」压缩，措辞与 serializeFirstTurn
 * 的预算路径同款——绝不静默截断字符串。`maxPromptChars` 非法（<=0/NaN）视为无预算。
 *
 * @param {object} [options] 只消费 `messages` 与 `maxPromptChars`；
 *   `system` / `extraPrompt` / `tools` / `sitePrompt` 一概**不读**——这是纯模式的定义。
 * @returns {string}
 */
export function serializePlainTurn(options = {}) {
  const messages = Array.isArray(options.messages) ? options.messages : [];
  const { segs, toolTraffic } = plainSegments(messages, 0, { replay: true });
  const tail = toolTraffic > 0
    ? ['[系统] （历史中含 ' + toolTraffic + ' 条本地工具调用/结果记录，纯网页会话不回放其协议。）']
    : [];
  const budget = Number(options.maxPromptChars);
  if (!Number.isFinite(budget) || budget <= 0) {
    return [...segs, ...tail].join('\n\n').trim() || '[系统] 上一次回复未成功接收，请重新回复。';
  }
  let keep = segs.length;
  let compacted = '';
  for (; keep >= 1; keep--) {
    const body = segs.slice(segs.length - keep).join('\n\n');
    const dropped = segs.length - keep;
    const marker = dropped > 0 ? '[系统] （早期上下文已省略 ' + dropped + ' 条消息以适配网页输入上限；最新上下文完整保留）' : '';
    compacted = [marker, body, ...tail].filter(Boolean).join('\n\n');
    if (compacted.length <= budget) return compacted;
  }
  return compacted;
}

/**
 * 参数形状纠偏：把网页模型「明显打错类型」的参数按 schema 修回来。
 *
 * 真机证据（13 份会话转录，64 次工具报错**全部**是这一类）：
 *   - `invalid arguments: "offset" must be a number; "limit" must be a number`（24 次）
 *     → 网页把数字写成字符串 `"10"`
 *   - `invalid arguments: "questions" must be an array`（6 次）
 *     → 数组被写成单个对象
 *   - `"run_in_background" must be a boolean`、`"timeoutMs" must be a number`
 *
 * 模型看不到 schema 里 `{"type":"number"}` 这种约束有多硬，而 DSH 会严格拒绝。
 * 这些形状的**正确值没有歧义**（`"10"` 就是 10，`true`/`"true"` 就是布尔真），
 * 所以按 schema 声明做定向纠偏是安全的；不做任何猜测：
 *   · 只在 schema **显式声明了该参数的类型**、且当前值类型不符时才动；
 *   · 只做无歧义的方向（字符串→数字/布尔/数组、字符串→对象、标量→数组）；
 *   · 数字/布尔解析失败就原样保留，交给 DSH 报它自己的错，桥不吞不猜。
 *
 * @param {object} args 网页解析出的参数
 * @param {object} schema 该工具的 parameters（JSON Schema）
 * @returns {{args: object, coerced: string[]}} coerced 是被改动过的参数名
 */
export function coerceArguments(args, schema) {
  const out = (args && typeof args === 'object' && !Array.isArray(args)) ? { ...args } : {};
  const coerced = [];
  const props = schema && typeof schema === 'object' && schema.properties && typeof schema.properties === 'object'
    ? schema.properties : null;
  if (!props) return { args: out, coerced };
  for (const [key, spec] of Object.entries(props)) {
    if (!(key in out)) continue;
    const want = spec && typeof spec === 'object' ? spec.type : null;
    const value = out[key];
    if (value === null || value === undefined) continue;
    const typeOf = Array.isArray(value) ? 'array' : typeof value;
    if (want === typeOf) continue;
    switch (want) {
      case 'number': case 'integer': {
        if (typeof value !== 'string') break;
        const n = Number(value.trim());
        if (Number.isFinite(n)) { out[key] = want === 'integer' ? Math.trunc(n) : n; coerced.push(key); }
        break;
      }
      case 'boolean': {
        if (typeof value === 'string') {
          const s = value.trim().toLowerCase();
          if (s === 'true' || s === 'false') { out[key] = s === 'true'; coerced.push(key); }
        } else if (typeof value === 'number' && (value === 0 || value === 1)) { out[key] = value === 1; coerced.push(key); }
        break;
      }
      case 'array': {
        if (typeof value === 'string') {
          const t = value.trim();
          if (t.startsWith('[')) {
            try { const parsed = JSON.parse(t); if (Array.isArray(parsed)) { out[key] = parsed; coerced.push(key); } } catch { /* keep */ }
          }
        } else if (typeof value === 'object') { out[key] = [value]; coerced.push(key); }
        break;
      }
      case 'object': {
        if (typeof value === 'string' && value.trim().startsWith('{')) {
          try { const parsed = JSON.parse(value); if (parsed && typeof parsed === 'object' && !Array.isArray(parsed)) { out[key] = parsed; coerced.push(key); } } catch { /* keep */ }
        }
        break;
      }
      case 'string': {
        if (typeof value === 'number' || typeof value === 'boolean') { out[key] = String(value); coerced.push(key); }
        break;
      }
      default: break;
    }
  }
  // 别名纠偏：模型（尤其是 GLM）高频把 file_path 写成 path 或 filepath（真机 session-2411bccd 实锤）
  if (props.file_path && !('file_path' in out)) {
    if ('path' in out) { out.file_path = out.path; coerced.push('file_path'); }
    else if ('filepath' in out) { out.file_path = out.filepath; coerced.push('file_path'); }
  }
  if (props.command && !('command' in out)) {
    if ('cmd' in out) { out.command = out.cmd; coerced.push('command'); }
  }
  return { args: out, coerced };
}

/**
 * 缺失必填参数补齐：DSH 按 schema 严格拒绝缺 required 的调用（真机 2026-09-13
 * 会话 cacaba8c turn3 实锤：GLM 调 pwsh 只给 command，DSH 回
 * `invalid arguments: missing required property "description"`，模型被这句错误
 * 引入重试死循环）。与 coerceArguments 同一哲学——只在**无歧义**时动手：
 *   · 只补 schema.required 声明、且类型为 string、名字是纯描述性的字段
 *     （白名单 description：pwsh / subagent / subagent_fork 三处，都是「展示在
 *     UI 上的用途概述」）；objective/file_path/pattern 等语义字段绝不猜；
 *   · 值来源两级：envelope 的 purpose（模型自述的调用原因）→ 已给参数中第一个
 *     非空字符串（pwsh→command、subagent→prompt 的前缀）；
 *   · 两级都取不到就保持缺失，交给 DSH 报它自己的错。
 *
 * @param {object} args 网页解析出的参数（已经过 coerceArguments）
 * @param {object} schema 该工具的 parameters（JSON Schema）
 * @param {string} [purpose] 调用 envelope 里的 purpose 字段（若有）
 * @returns {{args: object, filled: string[]}} filled 是被补齐的参数名
 */
const FILLABLE_REQUIRED = /^description$/;

/**
 * 按 schema 补齐缺失的**纯描述性**必填参数，避免 DSH 因缺一个 description 就整次拒绝。
 *
 * 只有 `description` 在白名单里（`FILLABLE_REQUIRED`）——它是展示在 UI 上的
 * 用途概述，补错也只是措辞不贴切；`command` / `objective` / `file_path` 这类
 * 语义字段一旦猜错就是**执行错的事**，绝不代填。
 *
 * 值来源两级：envelope 的 `purpose`（模型自述的调用原因）→ 已给参数中第一个
 * 非空字符串。两级都取不到就保持缺失，交给 DSH 报它自己的错——桥不吞不猜。
 *
 * @param {object} args 网页解析出的参数（已经过 coerceArguments）
 * @param {object} schema 该工具的 parameters（JSON Schema）
 * @param {string} [purpose] 调用 envelope 里的 purpose 字段（若有）
 * @returns {{args: object, filled: string[]}} filled 是被补齐的参数名
 */
export function fillMissingRequired(args, schema, purpose) {
  const out = (args && typeof args === 'object' && !Array.isArray(args)) ? { ...args } : {};
  const filled = [];
  if (!schema || typeof schema !== 'object' || !Array.isArray(schema.required)) return { args: out, filled };
  const props = schema.properties && typeof schema.properties === 'object' ? schema.properties : {};
  for (const key of schema.required) {
    const current = out[key];
    if (current !== undefined && current !== null && current !== '') continue;
    const spec = props[key];
    if (!spec || spec.type !== 'string' || !FILLABLE_REQUIRED.test(key)) continue;
    let value = typeof purpose === 'string' ? purpose.trim() : '';
    if (!value) {
      for (const v of Object.values(out)) {
        if (typeof v === 'string' && v.trim()) { value = v; break; }
      }
    }
    if (!value) continue;
    out[key] = value.replace(/\s+/g, ' ').trim().slice(0, 120);
    filled.push(key);
  }
  return { args: out, filled };
}

/**
 * 参数归一化：把网页常见的「转义 JSON 字符串」参数变成对象。
 *
 * DeepSeek 网页版与 OpenAI 一样，常把 `arguments` 写成 `"{\"command\":\"…\"}"`
 * （转义后的 JSON 字符串）而不是对象。不归一化的话这些参数会被当成空对象丢弃，
 * 工具拿到空参数执行失败。任何解析失败的字符串都安全回落为 `{}`
 * （宁可空参数，也不轻率执行）。
 *
 * 导出它是为了让流式侧（`lib/index.js` 的开块判定）与收尾解析用**同一份**归一化——
 * 两处形态知识一旦漂移，就会一边认出调用、另一边认不出（0.9.4/0.14.6/0.15.0 三次
 * 泄漏事故的共同教训）。
 *
 * @param {unknown} value `arguments` / `input` / `parameters` 的原始值
 * @returns {object} 参数对象；无法解析时返回 `{}`
 */
export function normCallArgs(value) {
  if (value && typeof value === 'object' && !Array.isArray(value)) return value;
  if (typeof value === 'string' && value.trim()) {
    const first = value.trim()[0];
    if (first === '{' || first === '[') {
      try {
        const parsed = JSON.parse(value);
        if (parsed && typeof parsed === 'object' && !Array.isArray(parsed)) return parsed;
      } catch { /* 非 JSON 字符串：按空参数处理 */ }
    }
  }
  return {};
}

/**
 * 按**参数形状**反推工具名——网页模型漏写 `name` 时的还原器。
 *
 * ## 为什么需要它（0.15.9 真机证据）
 *
 * 会话 `session-07907f7c` 的网页历史里，模型把调用写成
 * `<tool_call>{"mcp_action":"call","purpose":"…","arguments":{pattern,path}}`
 * ——**整整两轮都没写 name**。旧 `takeObj` 只认「有 name」的调用，于是这两个调用
 * 被静默丢弃、诊断也空，界面上只剩散文（或一条空消息），agent loop 判定本轮
 * 「无事完成」，模型在下几轮反复说「my tool calls didn't get results」。
 *
 * ## 判据（三条缺一不可，宁可返回 null 也不猜）
 *
 *   1. 提供的**每个键**都必须由该工具声明（`parameters.properties`）；
 *   2. 该工具的**必填**必须齐——`description` 例外：它按 `FILLABLE_REQUIRED`
 *      的白名单可由 `purpose` 代填（与 `fillMissingRequired` 同一份知识）；
 *   3. 候选必须**唯一**。多个工具都收得下这组参数时返回 `null`（例如两个工具的
 *      schema 完全同形），把决定权交回上层，绝不掷硬币。
 *
 * 为什么这不是「瞎猜」：判据全部来自本会话真实下发的工具表，且要求唯一解。
 * 与之相对的错误做法是「按第一个键查表」——`{file_path}` 会被读成 `write`
 * 并覆盖文件，那是**执行错的事**，比丢调用更坏。
 *
 * @param {unknown} args 归一化后的参数对象
 * @param {Array<{name?: string, parameters?: object}>} tools 本会话下发的工具表
 * @returns {string|null} 唯一可判定的工具名；判不出时 `null`
 */
export function inferToolNameFromArgs(args, tools) {
  if (!args || typeof args !== 'object' || Array.isArray(args)) return null;
  const keys = Object.keys(args);
  if (!keys.length) return null;
  const cands = [];
  for (const t of Array.isArray(tools) ? tools : []) {
    const name = typeof t?.name === 'string' ? t.name.trim() : '';
    const schema = t?.parameters;
    const props = schema && typeof schema === 'object' && schema.properties && typeof schema.properties === 'object'
      ? schema.properties
      : null;
    if (!name || !props) continue;
    if (!keys.every((k) => Object.prototype.hasOwnProperty.call(props, k))) continue;
    const required = Array.isArray(schema.required) ? schema.required : [];
    if (required.some((r) => !keys.includes(r) && !FILLABLE_REQUIRED.test(r))) continue;
    cands.push(name);
  }
  if (cands.length === 1) return cands[0];
  // 同形 schema（少见但真实：模型侧的包装工具）不掷硬币，返回 null 由上层留痕。
  return null;
}

/**
 * 修复「长字符串里的裸控制字符」这一族（2026-09-24，真机取证）。
 *
 * ## 为什么需要（这是「长文本解析不出来」的主因，不是闭 token）
 *
 * 真机 reply-log 逐条复解析（`.tmp/replylog-split.mjs` + `.tmp/fixture-probe.mjs`）：
 * 2,472 条回复里 calls=0 的 1,158 条中，1,051 条是 **thinking 流**（思考流本就不含调用，
 * 不计）；真正可疑的是 `raw reply` 流：1,363 条里 103 条 calls=0，其中 **≥4,000 字符的
 * 长回复只有 7 条，而这 7 条里有 4 条带完整协议标记却解析出 0 个调用**。
 * 逐条看它们的诊断，4 条全是同一句：
 *
 *   「invoke body is not a single balanced JSON object (unbalanced or truncated)」
 *   「invoke body has trailing content after the first JSON object」
 *
 * 打开原文一看，体是 `{"file_path":"doc/review-0.17.x.md","content":"# 审查报告…"}`
 * ——内容字段是**一整篇 markdown 报告**，模型把里面的换行**原样写成了 U+000A 真换行**，
 * 而不是 JSON 要求的 `\n` 转义。JSON.parse 必然失败，整条 write/edit 调用归零。
 *
 * 这就解释了「长文本的桥接受而不被解析」这一症状：**越长的调用越容易带长 content，
 * 越容易踩到裸换行**；短调用的参数是一行命令/一行路径，从来不会踩到。
 *
 * ## 修的边界（只做无歧义的修复）
 *
 * 只在**字符串字面量内部**把裸控制字符改写回它们的转义形式：`\n` `\r` `\t`。
 * 不改字符串外的任何字符、不补引号、不补逗号、不做「猜参数」（那会越过参数不代拼的红线）。
 * 字符串外的真换行是 JSON 的合法空白，原样保留。
 *
 * @param {unknown} text 可能是模型产出的、带裸控制字符的 JSON 文本
 * @returns {string} 同一份文本，字符串内的裸控制字符已转义
 */
function repairJsonControlCharsInStrings(text) {
  const src = String(text ?? '');
  let out = '';
  let inStr = false; let esc = false;
  for (let i = 0; i < src.length; i += 1) {
    const c = src[i];
    if (inStr) {
      if (esc) { esc = false; out += c; continue; }
      if (c === '\\') { esc = true; out += c; continue; }
      if (c === '"') { inStr = false; out += c; continue; }
      if (c === '\n') { out += '\\n'; continue; }
      if (c === '\r') { out += '\\r'; continue; }
      if (c === '\t') { out += '\\t'; continue; }
      out += c; continue;
    }
    if (c === '"') inStr = true;
    out += c;
  }
  return out;
}

/** 先按原样 parse，失败再按「修复裸控制字符」重试——两条路都只认对象。 */
function parseJsonObjectLoose(slice, quoteRepair = false) {
  try {
    const obj = JSON.parse(slice);
    if (obj && typeof obj === 'object' && !Array.isArray(obj)) return obj;
  } catch { /* 走修复路径 */ }
  try {
    const obj = JSON.parse(repairJsonControlCharsInStrings(slice));
    if (obj && typeof obj === 'object' && !Array.isArray(obj)) return obj;
  } catch { /* 控制字符修复不够 */ }
  // 0.19.11：**默认关闭**的可选修复（用户拍板「加严格模式、默认关闭」）。
  // 开启后只在「修完能完整 parse」时才接受——修不出合法对象就照旧拒收，绝不半接受。
  if (quoteRepair) {
    try {
      const obj = JSON.parse(repairUnescapedQuotesInJsonStrings(slice));
      if (obj && typeof obj === 'object' && !Array.isArray(obj)) return obj;
    } catch { /* 修不出合法对象 */ }
  }
  return null;
}

/**
 * 修复「长字符串里的**未转义引号**」（0.19.11，默认关闭的可选严格模式）。
 *
 * ## 为什么默认关闭（这是与 0.16.25 红线的边界约定）
 *
 * 真机剩下的 10 条长文本哑火与已修的「裸换行」不是同一族：它们的 `content` 里
 * 除了真换行，还夹着**裸的 `"`**（markdown 报告里引用 JSON 片段时最常见）。
 * 修它必须**猜**「这一枚引号是字符串结束还是内容里的字面引号」——而 0.16.25
 * 那条红线写着「宁可拒收 + 续跑，也不静默代拼参数」。因此：
 *   · 默认 `false`：行为与 0.19.10 逐字相同，这 10 条照旧拒收 + 诊断 + 续跑；
 *   · 显式开启（`jsonQuoteRepair: true`）才走这条启发式，**且只在结果能完整
 *     JSON.parse 成一个对象时才接受**（修不出合法对象 = 没修，照旧拒收）。
 *
 * ## 判据（只在字符串**内部**做，且只对"看起来不是结束"的引号动手）
 *
 * 一枚引号是「真结束」当且仅当它后面第一个非空白字符属于 `: , } ]` 或已到文末；
 * 否则按内容里的字面引号转义成 `\"`。同时把裸控制字符一并转义（等价于
 * repairJsonControlCharsInStrings 的超集），因此开启后不需要再叠一层。
 *
 * @param {unknown} text 可能是模型产出的、带裸引号的 JSON 文本
 * @returns {string} 同一份文本，字符串内的裸引号与裸控制字符已转义
 *
 * ⚠ **真机负结果（2026-09-24 实测，必须如实记）**：对 reply-log 里那 100 条
 * 「0 调用」样本开启本修复，**恢复 0 条**。原因经逐条取证（`.tmp/dbg-quote3.mjs`）：
 * 这些长 `content` 的病根**不是**一枚简单的未转义引号，而是**markdown 里的 ```json
 * 片段 + 该片段自身的引号转义前后不一致**（模型把每行行首那枚写成 `\"`、行内其余
 * 保留裸 `"`）。这种形状在**字符串层面无法无歧义判定**——哪一种转义才是作者的意图，
 * 只看文本答不出来。因此本函数保持**默认关闭**，并在此记明「真机 0 恢复」：
 * 任何人在启用它之前，都应先证明它真的修好了样本，而不是因为「开关存在」就以为
 * 问题已解。简单的未转义引号（单层对象、无嵌套 markdown）仍能被它正确修好，
 * 对应断言见 test/quote-repair.test.mjs。
 */
export function repairUnescapedQuotesInJsonStrings(text) {
  const src = String(text ?? '');
  let out = '';
  let inStr = false; let esc = false;
  for (let i = 0; i < src.length; i += 1) {
    const c = src[i];
    if (!inStr) {
      if (c === '"') inStr = true;
      out += c; continue;
    }
    if (esc) { esc = false; out += c; continue; }
    if (c === '\\') { esc = true; out += c; continue; }
    if (c === '\n') { out += '\\n'; continue; }
    if (c === '\r') { out += '\\r'; continue; }
    if (c === '\t') { out += '\\t'; continue; }
    if (c === '"') {
      let j = i + 1;
      while (j < src.length && /\s/.test(src[j])) j += 1;
      const next = src[j];
      const closesString = next === undefined || next === ':' || next === ',' || next === '}' || next === ']';
      if (closesString) { inStr = false; out += c; } else { out += '\\"'; }
      continue;
    }
    out += c;
  }
  return out;
}

/** 从 text[start]（应为 '{'）做花括号配对（跳过字符串内的括号），配平即试解析。 */
function jsonObjectAt(text, start) {
  const src = String(text ?? '');
  if (src[start] !== '{') return null;
  let depth = 0; let inStr = false; let esc = false;
  for (let i = start; i < src.length; i++) {
    const c = src[i];
    if (inStr) {
      if (esc) esc = false;
      else if (c === '\\') esc = true;
      else if (c === '"') inStr = false;
      continue;
    }
    if (c === '"') { inStr = true; continue; }
    if (c === '{') depth++;
    else if (c === '}') {
      depth--;
      if (depth === 0) return parseJsonObjectLoose(src.slice(start, i + 1));
    }
  }
  return null;
}

/**
 * 从一段可能夹带标签/散文的文本里取第一个完整 JSON 对象（首个 { 到末个 }）。
 *  混合形状的 <invoke> 体里既有裸 JSON 又有游离 </parameter>，直接切首尾即可。
 *
 * ⚠ **宽容度不变（这是红线，不是保守）**：2026-09-24 曾把这里改成「取第一个配平
 * 对象、忽略尾部残余」，当场打红 `test/auto-continue.test.mjs` 的两条端到端用例——
 * 该文件的红线逐字写着「解析宽容度不变（第二对象照旧拒收），只续跑、不代拼」。
 * 真机形状是模型在合法主对象后**多挂** `,{"replace_all":false}`（session cd997dd3
 * 连续三轮）：若这里收下第一个对象，那个多余的第二对象就被**静默吞掉**——参数
 * 少一半却照常执行，比解析失败危险得多。正确出口是「拒收 + 诊断留痕 +
 * UNPARSED 自动续跑让模型重发」，不是悄悄接受。故本函数只做一件事：
 * **裸控制字符修复**（见 repairJsonControlCharsInStrings），不改接纳范围。
 */
function jsonObjectIn(text, quoteRepair = false) {
  const body = String(text ?? '');
  const a = body.indexOf('{');
  const b = body.lastIndexOf('}');
  if (a < 0 || b <= a) return null;
  return parseJsonObjectLoose(body.slice(a, b + 1), quoteRepair);
}

/**
 * Parse the web reply for tool-call fences. Tolerant of prose around the
 * fences — that's the point of a fence protocol — but every fence must be a
 * valid single JSON object naming a tool. Two fence shapes are recognised so
 * the adapter keeps working regardless of which style the web model prefers:
 *   1) ```json … ``` code fences (webcode protocol),
 *   2) <tool_call> … </tool_call> (also <function>/<stories>) tag fences
 *      (opplean / web-agent style — what DeepSeek's web UI tends to emit).
 * Falls back to the strict whole-reply {"tool":...} shape for compat.
 */
/**
 * DeepSeek 网页版的 DSML 变形归一：竖线全角化成对出现（< calls>，
 * U+FF5C）、或丢开头 <。reference/deepseek-free-api 的 strip_dsml_markup 用
 * chr(0xff5c) 处理同一问题。把 DSML 前缀整体剥掉还原成裸 XML 标签。
 *
 * ⚠ 必须与 parseAgentReply 内联的那段替换保持一致——两处都认同一批形态，
 *   一旦漂移就会出现「解析认得出、边界探测认不出」的泄漏（0.9.4 修的正是
 *   这个：全角 DSML 被 parseAgentReply 收下，却被流式探测放过，协议原文
 *   已作为 text-delta 发给显示层）。test/protocol-leak.test.mjs 用真机夹具
 *   锁住两者的一致性。
 *
 * 0.15.0 修掉一个**真实形态漏网**：标记与标签名之间会夹一个空格。
 * 真机逐码点取证（会话 e5cb719c step6 / session-a6835ca1 step22 的 text 块）：
 *
 *   U+003C U+FF5C U+FF5C D S M L U+FF5C U+FF5C **U+0020** c a l l s U+003E
 *
 * 旧实现只把 `<` 换成 `<`，**不吃那个空格**，于是归一化结果是
 * `< calls>` 而不是 `<calls>`。后果分两处：
 *   • `findProtocolStart` 的锚点写作 `<\s*\/?\s*(?:…)`，容忍 `<\s`，所以**边界仍然
 *     探得到**——这也是为什么没人发现（泄漏的 21,905 字符正文里，边界其实是对的）；
 *   • `partialProtocolAt` 的前缀表是**精确字符串**（`'<tool_call'`…），`< calls`
 *     不是任何一项的前缀，于是「标记刚写一半」的尾部扣留失效。
 * 修法：只在**后面确实跟着已知标记名**时才连空格一起吃（带 lookahead 的那条），
 * 其余情况退回「只剥标记、不动空格」的旧行为——避免把 `<` 之后的普通
 * 换行也吃掉，凭空把散文接成 `<hello` 这种假标签。
 */
/**
 * 归一化：**官方 tool-call 模板 → 规范 invoke 形**（0.16.23 起这是本函数的全部）。
 *
 * ## 为什么改名叫 normalizeOfficialToolCalls（旧名 normalizeOfficialToolCalls 已废）
 *
 * 0.16.2–0.16.22 它做过两件事：官方 token 改写 + DSML 词形链改写（剥标记/补尖括号/
 * 参数简写/熔接标签……六条 replace，真机形状救了一轮又一轮）。0.16.23 用户拍板
 * 「正式使用完全按照官方来，DSML 只备份」：DSML 词形链整体退役（备份见分支
 * `backup/dsml-protocol`），本函数只剩官方改写这一层。**改名不是美化**——留着旧名
 * 会让人以为 DSML 仍在被处理；退役协议的唯一出路是锚点扣留 + UNPARSED 再教学。
 *
 * ## 为什么无名闭合修复（repairNamelessClosers）一并退役
 *
 * 它修的两个真机形态（夹具 13 无名闭合、夹具 7 缺 invoke 开标签）都是 **DSML 教学
 * 时代**的产物——模型照着 DSML 骨架写才会产出 parameter 标签；官方模板的参数体是
 * **裸 JSON**，改写产物里根本没有 parameter 标签可闭合。DSML 退役后这两个形态
 * 不再落在教学路径上，真出现了也按退役语义走扣留 + 再教学（0.16.2 的取证结论
 * 保存在 git 历史，test/dsml-native-close.test.mjs 同步退役）。
 *
 * 恢复层（recoverUnparsedCalls）与流式探测（partialProtocolAt）都走本函数，
 * 这里一改三层受益。
 */
export function normalizeOfficialToolCalls(text) {
  return rewriteOfficialToolCalls(String(text ?? ''));
}

/** 协议文本起点的锚点。命中最早的一个即为边界。 */
const PROTOCOL_ANCHORS = [
  // 半角标签。`tool_result` 必须在列（0.14.5）：真机日志 session-c710ef6e 的
  // assistant/message seq=587 里，网页模型把工具结果连同 `<tool_result>` 外壳
  // 一起吐了回来，而锚点只认 tool_call —— 于是边界落在外壳**之后**的 JSON 上，
  // `<tool_result>\n`（13 字符）与 `</tool_result>\n`（14 字符）被当作正文发出。
  // 注意它只加进「边界锚点」，**不**加进下面的 transport 判定：工具结果不是
  // 工具调用，不该被当成需要执行的调用。
  //
  // `call_call` / `call` 也必须在列（0.14.6）：真机日志 session-698700ea 的
  // assistant/message **text** 块里出现了 13 处残片——`</call>`（seq=119 一步内 3 次、
  // seq=179 `</call> <call_call> {"mcp_action…`、seq=289）、`</call_call>`
  // （seq=91/326/569/779）；session-c710ef6e 的 seq=548 也有一处。
  // 旧候选集只有复数 `calls`：`<call>` 后面跟 `>`，`calls` 匹配不上；
  // `<call_call>` / `</call_call>` 更是完全不在集合里。于是 findProtocolStart
  // 返回 -1，残片被当正文 text-delta 外发并持久化（用户看到「界面出现 <>call」）。
  // 同样只进锚点、不进 transport——残片不是待执行的调用。
  // `toolcall` / `toolcalls`（**无下划线**）也必须在列（0.15.0）：这是 0.14.6 那次修复
  // **没盖住**的一族，且发生在最新两个会话里，不是历史遗留。真机证据（会话日志逐块扫描，
  // 只认 text 块；reasoning 块不外发，不计）：
  //   session-94966bd8 seq=2798  text 块仅 34 字符，内容就是闭标签 + 开标签 + 调用 JSON 头
  //   session-94966bd8 seq=2983  text 块 1,061 字符，散文之后紧跟完整调用 JSON
  //   session-f9010b75 seq=812   text 块 29,650 字符，含整段被当文本发出的调用 JSON，
  //                              其后是数百次重复的闭合标签噪声
  // 为什么旧集合救不了它：`<` `/` 之后必须从候选词起匹配，位置落在 `t` 上，而集合里只有
  // `tool_call`（需要一个下划线），**没有无下划线的那一族**；0.14.6 追加的 `call` 也救不了
  // ——`call` 要从 `c` 开始，无下划线族的首字母是 `t`。于是 findProtocolStart 返回 -1，
  // 残片被当正文外发并持久化。与 `call` / `call_call` / `tool_result` 同纪律：**只进锚点，
  // 不进 transport**——它是不是「待执行的调用」由 parseAgentReply 按内容判定，不靠标签名猜。
  //
  // 这是 `doc/long-term-issues.md` 第 15 条方法论的第 2 次生效：
  // **检测器不能只覆盖已知形态**。扩锚点时 `test-mock/parse-session-log.mjs` 的
  // `detectProtocolLeak` 与 `test/protocol-leak.test.mjs` 的夹具必须同步，否则下次
  // 「日志没有泄漏告警」仍然是假阴性。
  //
  // 安全性：`\b` 让 `<calling>` 不命中（`call` 后跟 `i` 都是词字符，词边界不成立）。
  /<\s*\/?\s*(?:tool_call|tool_calls|toolcall|toolcalls|tool_result|tool_results|call_call|calls|call|function|stories|invoke)\b/i, // 半角标签
  // `<`（真机主形态）。0.16.5：老形态（DSML，两侧竖线都可缺）**逐字保留**，
  // 后面并上宽容族 —— 见上方 DSML_MARK_SRC 的退役说明。
  // 注意它和下面那条都**不要求**后面跟已知标记名：锚点的职责只是「协议从这里开始」，
  // 断流轮里标记后面什么都可能是（真机 seq=812 那条 29,650 字符就是成串噪声）。
  // 0.16.23：DSML 解析退役后这两条锚是 DSML 词形**唯一**的入口——只扣留、不改写、
  // 不执行；0 calls 走 TOOL_CALL_UNPARSED 自动再教官方格式。删除它们会让 DSML
  // 残骸漏成正文（泄漏 + 零诊断零再教学），退役 ≠ 撤哨。
  new RegExp(DSML_ANGLE_ANCHOR_SRC, 'i'),
  // 丢开头 `<` 的形态：老形态（两侧竖线都有）+ 宽容族（`｜｜DSH calls>` 字母后没有竖线）。
  new RegExp(DSML_BAR_ANCHOR_SRC, 'i'),
  /```/,                                                           // ```json 围栏
  /\*\*Calling:/i,                                                 // 网页 Calling 渲染
  /(?:^|\n)[ \t]*\{/,                                              // 裸 JSON 对象行
  // 官方 tool-call 训练模板 token（0.16.18）：`<｜tool▁…` 家族（U+FF5C + U+2581，
  // 逐字模板见 RE_OFFICIAL_CALL 注释）。锚点职责只是「协议从这里开始」，与
  // tool_result / 残片同纪律：**只进锚点，不进 transport**——是不是待执行的调用
  // 由 parseAgentReply 按内容判定。宽松到 `<｜tool` 后跟 ▁ 或空白即命中：
  // 断流轮的半截 token 也要扣住（findProtocolStart 命中后 normalizeOfficialToolCalls 才有机会
  // 对协议区做官方→规范改写；没有这条锚点，官方格式整段漏成正文——红基线实测
  // proseSafeEnd=全长、0 calls）。
  // 0.16.30：竖线放宽为 `{1,3}`（OFFICIAL_BAR_CLS 同源）——`\s*` 吃不下第二枚
  // 竖线，`<｜｜tool▁calls▁begin｜>` 曾整族漏过本锚点（真机 25 处，calls=0 的现场）。
  new RegExp('<' + OFFICIAL_BAR_CLS + '\\s*tool(?:' + String.fromCharCode(0x2581) + '|\\s)', 'i'),
];

/**
 * 流式协议边界探测：协议文本从哪个下标开始，以及能认出的工具名。
 *
 * 与 parseAgentReply 共用同一套形态知识，但只做定位、不做完整解析——它要在
 * 流式途中被每个 delta 反复调用，必须廉价且无副作用。调用方拿到 index 后应
 * 立即停止把该下标之后的文本当作正文外发；name 只在确实是真工具时才有意义
 * （由调用方对工具表校验）。
 *
 * @param {string} text 累积的网页回复文本
 * @param {number} [from] 只从该下标之后开始找（流式已消化的协议区间不再重复命中；
 *        不传等价于从头找，保持既有调用方语义不变）
 * @returns {{index: number, name: string, transport: boolean}}
 *          index=-1 表示尚未出现协议边界。
 */
export function findProtocolStart(text, from = 0) {
  const raw = String(text ?? '');
  const base = Math.max(0, Number(from) || 0);
  if (base >= raw.length) return { index: -1, name: '', transport: false };
  // 偏移用 slice 实现：PROTOCOL_ANCHORS 里的正则没有 g 标志，设 lastIndex 对
  // exec 完全无效（实测「从 84 开始找」仍返回 8，游标永远推不动 → 死循环）。
  const scoped = base > 0 ? raw.slice(base) : raw;
  // 0.15.5 真机缺陷修复：两条 **markdown 敏感**锚点必须后验，不能无条件当协议起点。
  //
  // 背景（用户直接报的症状）：「网页端 markdown 渲染正常，harness 这里总是莫名其妙
  // 没有渲染？# 后面没有空格？代码块包裹没有换行？导致没有闭合？」
  //
  // 根因：markdown 代码块是助手正文的常见形态（```js / ```bash / 裸 ```），而 ```
  // 同时也是本桥 webcode 协议的调用围栏开头。旧实现把**任何** ``` 都当协议边界，
  // 于是 proseSafeEnd 一到围栏就停，围栏及其之后的正文被整段丢弃。实测
  //（.tmp/fence-probe.mjs，修复前）：
  //   "下面是示例：\n\n```js\nconst a = 1;\n```\n\n结束。"  → 只外发 8/35 字符
  //   "# 标题\n\n正文段落。"（无围栏）            → 11/11 完整
  //
  // 同理「裸 JSON 对象行」锚点在围栏**内部**也会误命中：markdown 里的示例 JSON
  // 不是待执行调用。
  //
  // 两条的处理方式不同，但都遵守「宁可放过、不可错杀普通代码块；装真调用的照旧拦」：
  //   • ``` 锚点 → firstCallFenceAt：只在**围栏自身内容**（含未闭合的流式尾）里
  //     出现 "mcp_action":"call" 或 "arguments" 时才算调用围栏；
  //   • 裸 JSON 行锚点 → firstBareJsonLineAt：跳过位于围栏内部的那些行。
  // 围栏之外的既有行为**逐字不变**（那是 0.9.2 / 0.14.6 / 0.15.0 三次泄漏事故
  // 换来的安全线，不能顺手放宽）。
  let index = -1;
  // 排除两条 **markdown 敏感**锚点：``` 围栏与裸 JSON 对象行必须后验，否则普通
  // 代码块会被当成协议边界。见下方 firstCallFenceAt / firstBareJsonLineAt 两处的
  // 说明。**按 source 判断而不是下标**——锚点数组在 0.16.23 前后增删过条目，
  // 下标判断是隐形耦合（删一条 DSML 锚就会错位漏过围栏）。其余锚点（标签族 /
  // DSML 扣留 / Calling / 官方 token）逐字不变。
  for (const re of PROTOCOL_ANCHORS) {
    if (re.source === '```') continue;                                  // 见上，单独后验
    if (re.source === '(?:^|\\n)[ \\t]*\\{') continue;                  // 见上，单独后验
    const m = re.exec(scoped);
    if (m && (index < 0 || m.index < index)) index = m.index;
  }
  const fenceAt = firstCallFenceAt(scoped, 0);
  if (fenceAt >= 0 && (index < 0 || fenceAt < index)) index = fenceAt;
  const braceAt = firstBareJsonLineAt(scoped, 0);
  if (braceAt >= 0 && (index < 0 || braceAt < index)) index = braceAt;
  if (index < 0) return { index: -1, name: '', transport: false };
  index += base;

  // 名字与传输形态都在归一化后的文本上判定，才能同时覆盖全角 DSML 与半角标签。
  const suffix = normalizeOfficialToolCalls(raw.slice(index));
  const name = suffix.match(/\*\*Calling:\*\*\s*`([\w.-]+)`/)?.[1]
    || suffix.match(/<\s*(?:tool_call|tool_calls|calls|function|stories|invoke)\b[^>]*?\bname\s*=\s*"([\w.-]+)"/i)?.[1]
    || suffix.match(/"name"\s*:\s*"([\w.-]+)"/)?.[1]
    || '';
  // 围栏 + {"name","arguments"}（无 mcp_action）：2026-09-08 真机 f3fa97fd 起
  // 的第二轮高频形状，parseAgentReply 的 fenceRe 会把它当真调用执行，边界探测
  // 必须同样认得，否则协议原文先以 text-delta 泄进 UI（0.9.6 的 transport 门
  // 只认 mcp_action，漏了这一形状）。
  const fenceCallAhead = /^```/.test(suffix) && /"arguments"\s*:/.test(suffix.slice(0, 400));
  // transport（「这段可能是待执行的调用」）**刻意保持与 0.14.6 逐字相同**，不跟着锚点扩集。
  // 理由（0.15.0 的取舍，写下来免得下次有人「顺手补齐」）：transport 的唯一消费点是
  // lib/index.js 流式循环里「正文外发到哪里为止」的判据。`rest.transport === false` 时仍有
  // `tagAhead`（首字符是 `<`）兜底，一样停在锚点；`transport === true` 只是让停得更早一点点。
  // 也就是说，把无下划线族加进 transport 对**已覆盖**的路径没有任何行为增益，却会让
  // 「什么算调用」的知识在两处重复——而 0.9.4 / 0.14.6 两次事故的共同教训正是
  // 「两处形态知识一漂移就泄漏」。真正判定「这是不是调用」的始终是 parseAgentReply 按
  // 内容解析（JSON 配平 + name + 工具表校验），不是标签名。判断对不对由
  // test/protocol-leak.test.mjs 的「六种形态 probe 与 parser 必须一致」断言钉住。
  const transport = /^<\s*(?:tool_call|tool_calls|calls|function|stories|invoke)\b|^\*\*Calling:|\*\*Calling:|"mcp_action"\s*:\s*"call"|^\s*\{\s*"tool"/i.test(suffix) || fenceCallAhead;
  return { index, name, transport };
}

/**
 * 从协议起点取「一个完整调用对象的原文」——流式期间用它判断某个调用是否已经
 * 写完整，以及给它做去重签名。
 *
 * 网页把同一个调用分多次增量吐出时，边界探测每个 delta 都会在同一位置命中；
 * 只有「参数 JSON 已经配平」才算这个调用真正出现（一次），否则每来一个 delta
 * 就会重复开一个块。返回 null 表示还没写完（继续等）。
 *
 * @param {string} text 累积文本
 * @param {number} start 协议起点下标
 * @returns {{raw: string, end: number}|null}
 */
/**
 * 扫出「裸 JSON 对象行」里真正的调用行，跳过 markdown 围栏内部的示例 JSON。
 *
 * ## 为什么需要它（0.15.5 真机缺陷）
 *
 * `PROTOCOL_ANCHORS` 里的 `(?:^|\n)[ \t]*\{` 本来用来抓「网页把调用写成一个裸
 * JSON 对象行」的形态。但它对 markdown 过于宽泛：**代码块里的示例 JSON** 也被命中，
 * 于是 `proseSafeEnd` 在示例 JSON 处停下，后面的正文被丢弃。实测
 *（test/fence-prose.test.mjs「代码块内的 JSON（无 arguments 字段）→ 保留」一例）：
 *
 *   输入「配置示例：\n\n```json\n{"name": "demo", "value": 1}\n```\n\n完。」
 *     → 旧实现在下标 14（`{` 前那个换行）就判成协议边界，正文被截断
 *
 * ## 判据
 *
 * 逐个候选 `{` 检查它是否落在 markdown 代码围栏内部：在内部的一律不是调用，
 * 跳过继续找。围栏外部的行为与旧锚点**逐字相同**（返回包含前导换行的匹配起点），
 * 不改变既有调用形态的识别。
 *
 * @param {string} text 待搜文本
 * @param {number} [from] 起始下标
 * @returns {number} 裸 JSON 调用行的匹配起点；没有则 -1
 */
export function firstBareJsonLineAt(text, from = 0) {
  const src = String(text ?? '');
  const base = Math.max(0, Number(from) || 0);
  const re = /(?:^|\n)[ \t]*\{/g;
  re.lastIndex = base;
  let m;
  while ((m = re.exec(src)) !== null) {
    const braceAt = m.index + m[0].length - 1;   // `{` 自身的下标
    if (!insideCodeFence(src, braceAt)) return m.index;
    re.lastIndex = braceAt + 1;
  }
  return -1;
}

/**
 * 下标 `pos` 是否落在 markdown 代码围栏内部。
 *
 * 用「它前面出现过奇数个 ``` 」判定。未闭合的围栏（流式途中或用户没写闭合）
 * 算作「内部」——那种情况下围栏后面的内容在语义上仍属于代码块。
 *
 * 只认 ``` 围栏。行内代码（单反引号）不参与：它不是协议边界，也不影响这里。
 *
 * @param {string} src 全文
 * @param {number} pos 待判下标
 * @returns {boolean}
 */
function insideCodeFence(src, pos) {
  return fenceSpans(src).some((f) => pos >= f.open && pos < f.close);
}

/**
 * 扫出文本里所有**成对**的 ``` 围栏区间。
 *
 * ## 为什么不能用「前面有几个 ```」的奇偶判定（0.15.6 修）
 *
 * 旧 `insideCodeFence` 只数 pos 之前 ``` 的个数，奇数即在围栏内。这个判据隐含
 * 「围栏不嵌套」的前提，而**调用参数里的 markdown 正文自带围栏**是常态
 * （实测 97 个会话里 108 个 tool-call 的参数含 ```，见 .tmp/scan-fence-calls.mjs）。
 * 嵌套时奇偶会提前翻转：外层围栏里的内层围栏让计数多走一轮，于是
 * `firstBareJsonLineAt` 会把**围栏外**的裸 JSON 调用行误判成「围栏内示例」跳过
 * （放过真调用），或反过来把内层示例当调用（错杀普通代码块）。
 *
 * 配对扫描给出的是「区间」，不含任何奇偶前提，上面两种误判同时消失。
 * 未闭合的收尾围栏（流式途中）算作延伸到文本结尾——语义与旧注释一致：
 * 那种情况下围栏后面的内容在语义上仍属于代码块。
 *
 * @param {string} src 全文
 * @returns {Array<{open: number, close: number}>} 按 open 升序的围栏区间（close 为排他终点）
 */
function fenceSpans(src) {
  const spans = [];
  let at = src.indexOf('```');
  while (at >= 0) {
    const close = src.indexOf('```', at + 3);
    if (close < 0) { spans.push({ open: at, close: src.length }); break; }
    spans.push({ open: at, close: close + 3 });
    at = src.indexOf('```', close + 3);
  }
  return spans;
}

/**
 * 找一个「真的装着工具调用」的 ``` 围栏位置。
 *
 * ## 为什么需要这个函数（0.15.5 真机缺陷）
 *
 * markdown 代码块是助手正文的常见形态，而 ``` 同时也是本桥 webcode 协议的调用围栏
 * 开头。旧实现把**任何** ``` 都当协议起点，`proseSafeEnd` 一到围栏就停，围栏及其后
 * 的正文被整段丢弃。实测 `.tmp/fence-probe.mjs`：
 *
 *   输入「下面是示例：\n\n```js\nconst a = 1;\n```\n\n结束。」
 *     → findProtocolStart.index = 8，proseSafeEnd = 8，只外发 8/35 字符
 *   输入「# 标题\n\n正文段落。」（无围栏）
 *     → index = -1，proseSafeEnd = 11，11/11 完整
 *
 * 用户可见症状：harness 里代码块「没有换行、没有闭合」——围栏被吞，剩下的代码行
 * 与后续正文一起丢失。
 *
 * ## 判据（宁可放过、不可错杀）
 *
 * 围栏之后必须在有限窗口内出现一个 JSON 对象，且它带调用协议的关键字段：
 *   • `"mcp_action"` + `"call"`（本桥协议），或
 *   • `"arguments"`（围栏调用形状；真机 f3fa97fd 的高频形态）
 * 缺任一特征的普通 markdown 代码块**不是**调用围栏，跳过继续找。
 *
 * 窗口由**围栏体内的配平 JSON** 界定（0.15.6 起），不再是固定 400 字符：
 * 旧宽度假设「调用 JSON 就在围栏开头附近」，而参数里自带 markdown 时 JSON 可以
 * 长达数万字符，固定窗口会在报告中间被截断。判据本身（要有 JSON + 调用关键字段）
 * 未变，`fenceCallAhead` 的 400 字符窗口也保留——那是**流式 transport** 的判据，
 * 两者职责不同：这里问「哪个围栏是调用围栏」，那里问「这段要不要先扣住」。
 *
 * @param {string} text 待搜文本
 * @param {number} [from] 起始下标
 * @returns {number} 调用围栏的 ``` 起点下标；没有则 -1
 */
export function firstCallFenceAt(text, from = 0) {
  const src = String(text ?? '');
  const base = Math.max(0, Number(from) || 0);
  const re = /```/g;
  re.lastIndex = base;
  let m;
  while ((m = re.exec(src)) !== null) {
    // 0.15.6 真机缺陷修复：窗口必须由**围栏体内的配平 JSON**界定，不能再由
    // 「下一个 ```」界定。
    //
    // 旧写法 `closeAt = src.indexOf('```', m.index + 3)` 找的是**第一个内层**围栏：
    // 调用参数里的 markdown 正文自带围栏时（write 一份含代码块的报告——这是写
    // 文档/写代码的主路径，实测 108 例），窗口在报告的表格处就被截断，里面既
    // 没有配平 JSON 也没有 "arguments"，于是**真调用围栏被判成普通围栏**返回 -1。
    // 后果不是「少拦一个调用」，而是 findProtocolStart 返回 -1 ⇒ proseSafeEnd
    // 返回全文长度 ⇒ 整段原始协议被当正文外发并持久化（用户看到 harness 端
    // markdown 整块不见、只剩一坨原始 JSON）。A/B 实测（.tmp/probe-audit-regress.mjs）：
    //   0.15.3 withheld=313（好歹扣住）→ 0.15.5 withheld=0（全文泄漏）。
    //
    // 现在用 fenceCallBodyAt 以 readCallAt 的花括号/字符串转义感知定位 JSON，
    // 参数值里的 ``` 不再能截断窗口。判据本身（要有配平 JSON + 调用关键字段）
    // 逐字保留——放宽的只是「窗口怎么取」。
    const body = fenceCallBodyAt(src, m.index);
    // body === null：这个 ``` 是**闭合**围栏（到下一个 { 之间还有围栏），不是开头。
    // 直接前进一格继续扫——它不是候选，但后面的围栏还要看。
    if (!body) { re.lastIndex = m.index + 3; continue; }
    // 未闭合（流式途中，闭合围栏还没到）时不能要求 JSON 已配平：`` ```json `` 之后
    // 紧跟 `{"mcp_action":"call"` 的瞬间还没有闭合花括号，若在这里要求配平，
    // 这段协议原文会先作为正文外发——正是本项目三次泄漏事故（0.9.2 / 0.14.6 /
    // 0.15.0）同一形态。闭合的围栏则仍要求配平，普通代码块才不会被误判。
    const hasMcpCall = /"mcp_action"\s*:\s*"call"/.test(body.after);
    const hasArguments = /"arguments"\s*:/.test(body.after);
    if ((body.balanced || body.unclosed) && (hasMcpCall || hasArguments)) return m.index;
    // 非调用围栏：跳过这一整个围栏（含闭合），避免在内层代码里重复命中。
    // 跳过量取自配平 JSON 的结束位置（拿不到就退回找下一个 ```），并保证严格
    // 前进——否则同一位置会被反复命中，探测游标永远推不动（与 :591 记的旧坑同型）。
    const skipTo = body.balanced ? body.closeEnd : src.indexOf('```', m.index + 3);
    if (skipTo < 0) return -1;
    re.lastIndex = Math.max(skipTo, m.index + 4);
  }
  return -1;
}

/**
 * 从围栏起点取「围栏体内那个配平 JSON 调用对象」的原文。
 *
 * ## 为什么必须用 readCallAt 而不是 ``` 配对（0.15.6 修）
 *
 * `readCallAt` 逐字符扫，正确处理字符串内的 `\"` / `\\` 转义与花括号配平，
 * 所以参数值里出现 ``` 时它**不会**把那个反引号当成围栏结束。这与
 * `parseAgentReply` 判定「这是不是一个调用」用的是同一个定位器——本项目的
 * 一贯纪律：**「什么算围栏体」只该有一份知识**（0.9.4 / 0.14.6 / 0.15.0 三次
 * 泄漏事故的共同教训就是两处形态知识一漂移就漏拦）。
 *
 * @param {string} src 全文
 * @param {number} fenceStart ``` 的起点下标
 * @returns {{after: string, jsonRaw: string, jsonEnd: number, balanced: boolean, unclosed: boolean}}
 *   after     —— 用于「有没有调用关键字段」判定的窗口（配平时含整个 JSON，未配平时到结尾）
 *   jsonEnd   —— 配平 JSON 的排他终点；未配平时为 -1
 *   balanced  —— JSON 已配平且其后能找到闭合围栏
 *   unclosed  —— JSON 没配平（流式途中）或闭合围栏还没到
 */
/**
 * 一个 ``` 是不是**某个混合形状调用的收尾围栏**（0.19.41）。
 *
 * 混合形状（GLM 真机，见 `fenceCallBodyAt` 的注释）：
 *
 *     <tool_call>工具名\n{…配平调用 JSON…}\n```
 *
 * 判据三条同时成立才认，缺一不可：
 *   ① 这个 ``` **之前的文本**里，存在一个 `<tool_call>` / `<function>` 开标签；
 *   ② 该开标签后紧跟一个**裸工具名**（`[\w.$-]+`），再跟一个**配平 JSON 对象**；
 *   ③ 那个 JSON 的结束位置与本围栏之间**只有空白**（即围栏正好是它的收尾）。
 *
 * 为什么必须收窄到「紧挨着」：「收尾围栏」与「下一个调用的开围栏」在文本上
 * 一模一样（都是三个反引号）——唯一的区别就是**它前面是什么**。只有紧贴在
 * 配平 JSON 之后的那个，才是收尾。放宽到「前面某处有标签」会开始吃真的开围栏。
 *
 * @param {string} src 全文
 * @param {number} fenceStart 该 ``` 的起点下标
 * @returns {boolean} true = 它是收尾围栏，不是开启围栏
 */
function closesHybridCallFence(src, fenceStart) {
  const before = src.slice(0, fenceStart);
  const tagRe = /<\s*(?:tool_call|function)\s*>\s*([\w.$-]+)\s*/gi;
  let m;
  let last = null;
  while ((m = tagRe.exec(before)) !== null) last = m;
  if (!last) return false;
  const hit = readCallAt(before, last.index + last[0].length);
  if (!hit) return false;
  // ③ JSON 收尾与围栏之间只允许空白。
  return before.slice(hit.end).trim() === '';
}

function fenceCallBodyAt(src, fenceStart) {
  // 0.19.41：**混合形状的收尾围栏**不得当成开启围栏。
  //
  // 真机形状（`webcode-bridge-replies.glm.log` 记录[3]，一条正文里两个调用）：
  //
  //     <tool_call>pwsh\n{…pwsh 的调用 JSON…}\n```
  //     <tool_call>glob\n{…glob 的调用 JSON…}\n```
  //
  // 两个 ``` 被 fenceSpans 配成**一对**，于是第一个（其实是 pwsh 的**收尾**）
  // 成了「开启围栏」，而它后面第一个 `{` 是 **glob 的 JSON** —— 解析器把 glob
  // 提前认下，pwsh 反而排到后面，调用**顺序与原文相反**（真机复现 ['glob','pwsh']）。
  // 顺序错在派发侧就是「先跑后一个、再跑前一个」，对有依赖的连续调用是实质错误。
  //
  // 与本文件 0.19.23 修的 `closingFenceAfter` 是**同一族**缺陷：把一个已经收尾的
  // 围栏当成新围栏的开头。判据刻意收窄到「这个 ``` 前面紧挨着的、是某个
  // `<tool_call>工具名` 标签的**配平 JSON**」——只有混合形状满足：
  // 普通 ```json 围栏的开围栏之前没有标签，普通围栏后的散文也不带配平 JSON。
  if (closesHybridCallFence(src, fenceStart)) return null;
  const tail = src.slice(fenceStart + 3);      // 跳过 ``` 本身
  const open = tail.indexOf('{');
  // 这个 ``` 与它后面第一个 `{` 之间还有另一个 ``` ⇒ 它是**闭合**围栏，不是开头。
  // 少了这道门，扫描会把「闭合围栏 + 后面某个裸对象」拼成一个假围栏体。
  if (open < 0 || tail.slice(0, open).includes('```')) return null;
  const hit = readCallAt(tail, open);
  if (!hit) {
    // JSON 还没配平（流式途中）：窗口取到文本结尾，靠调用关键字段本身判定。
    // 这一段是 0.9.2 / 0.14.6 / 0.15.0 三次泄漏事故换来的放行条件，不能收紧。
    return { after: tail, jsonRaw: '', jsonEnd: -1, balanced: false, unclosed: true };
  }
  const jsonEnd = fenceStart + 3 + hit.end;
  const closeAt = src.indexOf('```', jsonEnd);
  if (closeAt < 0) {
    // JSON 配平了但闭合围栏还没到（流式途中）：窗口就是这个 JSON，
    // 调用关键字段在它里面，不需要再往后看。
    return { after: hit.raw, jsonRaw: hit.raw, jsonEnd, closeEnd: -1, balanced: false, unclosed: true };
  }
  return { after: hit.raw, jsonRaw: hit.raw, jsonEnd, closeEnd: closeAt + 3, balanced: true, unclosed: false };
}

/**
 * 从协议起点取「一个完整调用对象的原文」——流式期间用它判断某个调用是否已经
 * 写完整，以及给它做去重签名。
 *
 * 网页把同一个调用分多次增量吐出时，边界探测每个 delta 都会在同一位置命中；
 * 只有「参数 JSON 已经配平」才算这个调用真正出现（一次），否则每来一个 delta
 * 就会重复开一个块。返回 null 表示还没写完（继续等）。
 *
 * @param {string} text 累积文本
 * @param {number} start 协议起点下标
 * @returns {{raw: string, end: number}|null}
 */
export function readCallAt(text, start) {
  const src = String(text ?? '');
  const from = Math.max(0, Number(start) || 0);
  const open = src.indexOf('{', from);
  if (open < 0) return null;
  let depth = 0, inStr = false, esc = false;
  for (let i = open; i < src.length; i++) {
    const c = src[i];
    if (inStr) {
      if (esc) esc = false;
      else if (c === '\\') esc = true;
      else if (c === '"') inStr = false;
      continue;
    }
    if (c === '"') { inStr = true; continue; }
    if (c === '{') depth++;
    else if (c === '}') {
      depth--;
      if (depth === 0) {
        const raw = src.slice(open, i + 1);
        try {
          const obj = JSON.parse(raw);
          if (obj && typeof obj === 'object' && !Array.isArray(obj)) return { raw, end: i + 1 };
        } catch { /* 还没配平/还没写完 */ }
        return null; // 配平但 JSON 非法：判定为未完成，等更多增量
      }
    }
  }
  return null;
}

/**
 * 尾部「还没判定完的代码围栏」起点（0.19.17）。
 *
 * ## 为什么需要它（真机 + 离线复现，2026-09-26）
 *
 * GLM / z.ai 走 codeblock 传输（```` ```json ```` + 调用 JSON）。流式循环里
 * 「正文能外发到哪」由 `findProtocolStart` 定：它命中围栏 ⇒ 停在围栏起点。
 * 但**围栏刚开、JSON 还没把 `mcp_action` / `arguments` 吐出来**的那一小段窗口里，
 * `firstCallFenceAt` 的判据（体内要有调用关键字段）还不成立 ⇒ `findProtocolStart`
 * 返回 -1 ⇒ 外发边界只剩 `PROSE_TAIL_CHARS`（8）这个定长尾巴 ⇒ 围栏与 JSON 开头
 * 被当正文一个字符一个字符发了出去。
 *
 * 后果（离线逐字符复现，`.tmp-probe/probe-fence-decision.mjs`）：助手正文块里出现
 * ` ```json\n{"mcp_actio `；且因为 `textSent` 单调不回退，**发出去的字节收不回来**。
 * 真机会话（`session-0b292806` turn2）里用户看到的就是「正文有空白还有乱码」——
 * 正文块之间夹着一串 `\n```\n\n`。
 *
 * ## 判据：围栏「还开着」且「仍可能是调用」
 *
 * ` ``` ` 按出现次数两两配对，落单的那个就是还开着的围栏。再加一道**兼容性**
 * 判据，避免把普通正文代码块也扣住（那会毁掉流式观感）：围栏信息串之后的首个
 * 非空白字符必须是 `{`（调用 JSON 的开口），或者正文还没开始（无从判断 ⇒ 宁可
 * 先扣住）。于是：
 *
 *   ` ```js\nconst a = 1; `   → 首格是 `c`，不是调用 ⇒ 返回 -1，照旧即时外发；
 *   ` ```json\n{"mcp_actio ` → 首格是 `{` ⇒ 返回围栏起点，扣住。
 *
 * 扣住是**有界**的：围栏一旦闭合（哪怕闭合的是普通代码块）配对即抵消，本函数
 * 返回 -1，正文立刻放行；流断在半截围栏里时由收尾的 `proseSafeEnd` 决定去留，
 * 一个字节都不会永久丢掉。
 *
 * @param {string} text 累积文本
 * @param {number} [from] 只报告该下标之后的围栏（已经外发过的区域不必再扣）
 * @returns {number} 围栏起点下标；-1 表示尾部没有「还开着的调用围栏」
 */
export function unresolvedCallFenceAt(text, from = 0) {
  const src = String(text ?? '');
  const base = Math.max(0, Number(from) || 0);
  // 配对扫描：``` 成对抵消，剩下的那个 open 就是还开着的围栏。
  let open = -1;
  let i = 0;
  for (;;) {
    const at = src.indexOf('```', i);
    if (at < 0) break;
    open = open < 0 ? at : -1;
    i = at + 3;
  }
  if (open < base) return -1;
  // 信息串之后的首个非空白字符：`{` ⇒ 仍可能是调用围栏；空 ⇒ 还没开始，先扣住。
  // 其余（```js 后面跟代码）是普通正文代码块，不扣——扣了就没有流式观感。
  const body = src.slice(open + 3);
  const nl = body.indexOf('\n');
  if (nl < 0) return open;
  const head = body.slice(nl + 1).replace(/^\s+/, '');
  return head === '' || head.startsWith('{') ? open : -1;
}

/**
 * 紧跟在一个**已消费调用 JSON** 之后的闭合围栏起点（0.19.17）。
 *
 * ## 为什么它不能和 JSON 一起跳过
 *
 * 调用的 JSON 配平那一刻，它自己的 ` ``` ` **还没到**——闭合围栏是随后的增量。
 * 于是流式循环在「消费掉 JSON」时只能把游标推到 JSON 末尾，围栏留在后面。
 * 而 ` ``` ` 单独出现**不是**协议锚点（这是刻意的：普通 markdown 代码块也是它），
 * `findProtocolStart` 因此在那一小段里返回 -1，外发边界只剩 `PROSE_TAIL_CHARS`，
 * 闭合围栏被当正文发出（离线复现见 `.tmp-probe/probe-fence-leak2.mjs`：正文块里
 * 多出两块 ` ``` `）。
 *
 * ## 判据为什么是安全的
 *
 * 只看「游标之后、只隔空白、紧接着就是 ` ``` `」。`from` 是**已消费协议区间的终点**
 * （调用 JSON 的右花括号），普通散文里的代码块不可能紧贴在那里——它前面总有散文。
 * 且 `from <= 0`（还没消费过任何协议）时一律返回 -1，回复开头的代码块不受影响。
 *
 * @param {string} text 累积文本
 * @param {number} from 已消费协议区间的终点（调用 JSON 末尾的下标）
 * @returns {number} 闭合围栏起点；-1 表示没有
 */
export function closingFenceAfter(text, from) {
  const src = String(text ?? '');
  const base = Math.max(0, Number(from) || 0);
  if (base <= 0) return -1;
  let i = base;
  while (i < src.length && /\s/.test(src[i])) i += 1;
  if (!src.startsWith('```', i)) return -1;
  // ── 0.19.23：不得把**开启**的调用围栏当成闭合围栏消费 ──────────────────────
  //
  // 真机缺陷（session-53201b58 turn4 step1，用户报「正文里出现 json」）。
  //
  // 增量分支对**每个增量**都调本函数，而下一个增量的开头常常正是**下一个调用
  // 的开启围栏** `\n\n```json\n{…}`。旧判据只看「游标之后隔空白就是 ```」，于是
  // 把这枚开启围栏当闭合围栏消费掉（调用方做 `protocolFrom = cf + 3`）——
  // 只吃掉三个反引号，后面那四个字符 `json` 落在协议区间**之外**，被当正文发出去。
  //
  // 单元级实证（`.tmp/probe-json-leak-mechanism.mjs`）：
  //   acc = call1 的 JSON + "```" + "\n\n" + "```json\n" + call2 的 JSON + "```"
  //   closingFenceAfter(acc, 70) = 72 → 指向 ```` ```json ````，消费后泄漏 `json`
  // 与会话形状逐字吻合：`text:62, call, text:4("json"), call, text:4("json"), …`
  // 而那 4 个字符恰是 GLM codeblock 传输里每个调用围栏的语言标签。
  //
  // 判据**刻意收窄**（不要放宽成「后面是不是 JSON」）：
  //   只有「**带信息串**（```json 这类）**且**信息串之后首个非空白字符是 `{`」
  //   才算开启的调用围栏。真正的闭合围栏是裸 ` ``` `（信息串为空），永远照常消费。
  // 这样既不误伤「闭合围栏后紧跟一段以 { 开头的散文」，也不会漏掉唯一的真实形状。
  //
  // 另外补一条：围栏之后**没有换行**且信息串非空 ⇒ 那是刚开、还没写完的开启围栏，
  // 同样不得消费（消费它会连信息串一起漏）。
  const body = src.slice(i + 3);
  const nl = body.indexOf('\n');
  if (nl < 0) return body.trim() === '' ? i : -1;
  const info = body.slice(0, nl).trim();
  const head = body.slice(nl + 1).replace(/^\s+/, '');
  if (info !== '' && head.startsWith('{')) return -1;
  return i;
}

// 无头残片的「JSON 对象尾巴」语法（headlessCallTailAt ③ 用）：
//   完整键 `"?name" | "purpose" | "arguments"`（开引号可被吃）+ 值 + 逗号链，
//   链尾允许「逗号 + 半成品键 + 可选冒号 + 可选半成品值」——覆盖流式逐字符的
//   每个中间态（`,"`、`,"pur`、`,"purpose":`）。值 = 字符串（可未闭合）或对象
//   （`{…}` 可未闭合）。语法里没有 mcp_action：真调用/散文引用完整形状时失配放行。
const HEADLESS_TAIL_RE = (() => {
  const K = '(?:"?name"|"purpose"|"arguments")';
  const V = '(?:"(?:[^"\\\\]|\\\\.)*"?|\\{[^}]*\\}*)';
  const Kp = '"?\\s*(?:n(?:a(?:m(?:e"?)?)?)?|p(?:u(?:r(?:p(?:o(?:s(?:e"?)?)?)?)?)?)?|a(?:r(?:g(?:u(?:m(?:e(?:n(?:t(?:s"?)?)?)?)?)?)?)?)?)?';
  return new RegExp(
    '^[ \\t\\r\\n]*' + K + '\\s*:\\s*' + V
    + '(?:\\s*,\\s*' + K + '\\s*:\\s*' + V + ')*'
    + '(?:\\s*,\\s*' + Kp + '(?:\\s*:\\s*' + V + ')?)?'
    + '\\s*,?\\s*:?\\s*$',
  );
})();

/**
 * 找一个「被吃掉 JSON 头（`{"mcp_action": "call", `）的调用残片」起点。
 *
 * ## 为什么需要它（真机 2026-09-26 session-c20f43e9，reply-log 逐字）
 *
 * GLM 网页流会把「模型发起的调用」重传/续传，重传时 JSON 头被吃掉，流里出现
 * 一段**无头残片**，夹在两条完整调用之间（2026-09-26T06:27:40Z 原文）：
 *
 *     ```json
 *     {"mcp_action":"call","name":"read",…}
 *     ```
 *
 *     name":"pwsh","purpose":"…","arguments":{"command":"…","workdir":"D:\…```json
 *
 * 残片没有围栏、没有 `{` 开头、没有标签——`findProtocolStart` 对它返回 -1，
 * 于是被当正文逐字发进会话（真机会话里正是 364 字符的 `name":"pwsh",…` 文本块）。
 * 完整的 pwsh 调用随后在重传快照里照常到达并执行，所以残片只是垃圾，不是调用。
 *
 * ## 判据（全部收窄在「残片」上；散文讨论协议形状不命中）
 *
 * 两道判据，③ 是主判据、② 是流式逐字符时的前置扣留：
 *
 * ③ **JSON 对象尾巴语法**（`HEADLESS_TAIL_RE`）：区域开头（可带空白）是
 *    `"?name"` / `"purpose"` / `"arguments"` 键（「键的开引号被吃掉」是无头残片的
 *    独有指纹：`name":` 或 `"name":`），后面是值（字符串或对象，均可未闭合）+
 *    逗号键值链，链尾允许逗号/冒号/半成品键。语法里**没有** `mcp_action`——
 *    讨论完整调用形状的散文（带 `{"mcp_action"…`）到第一个键就失配放行；任何
 *    散文字符（值引号之外的汉字/字母）也让语法失配。
 * ② **键半成品前缀扣留**：`n` → `na` → `name` → `name":` 的每个中间态；前缀之后
 *    必须只跟引号/空白/冒号（键语法还没写完）——散文 `name it …` 在 `i` 到达时
 *    放行。两道判据的放行都有界：被扣住的文字在失配后随下一次增量原样发出，不会被吞。
 *
 * 只做「更保守」的收窄：调用方只把它用于**扣住/剔除**文本，绝不会因此多外发。
 * 对真实语料的误伤面由 `.tmp/scan-headless-false-positive.mjs` 全量扫描钉住
 * （对全部历史会话正文跑本函数，命中项逐条人工核验）。
 *
 * @param {string} text 累积文本
 * @param {number} [from] 已消化协议区间的终点（默认 0）
 * @param {number} [limit] 扫描上限（不含）；默认到文本结尾
 * @returns {number} 残片起点下标；-1 表示没有
 */
export function headlessCallTailAt(text, from = 0, limit = -1) {
  const src = String(text ?? '');
  const base = Math.max(0, Number(from) || 0);
  let end = Math.min(src.length, limit < 0 ? src.length : Math.max(0, Number(limit) || 0));
  // 残片就是一条调用 JSON 的尾巴，千余字符已是病理长度：封顶扫描区，把最坏回溯
  // 代价钉死（长回复的散文在锚定首字符处即失配，封顶只影响「真长残片」这一种输入）。
  end = Math.min(end, base + 2048);
  if (end <= base) return -1;
  const region = src.slice(base, end);
  // ③ 进行中/已确认的残片：一段「JSON 对象尾巴」语法——键值对（键的开引号可被吃、
  // 值可以是未闭合的字符串或未闭合的对象），尾部允许逗号/冒号/半成品键。语法里
  // **没有 mcp_action**，所以讨论完整调用形状的散文（含 `{"mcp_action"...`）到第一个
  // 键就放行；任何散文字符（值引号之外的汉字/字母）也会让语法失配 → 放行。放行
  // 有界：被扣住的文字在语法失配后随下一次增量原样发出，不会被吞。
  const m = HEADLESS_TAIL_RE.exec(region);
  if (m) return base + m.index;
  // ② 键**半成品前缀**扣留（流式逐字符到达时使用）：`n` → `na` → `name` → `name":`。
  // 前缀集 = 三个键字面量的严格前缀（长度 ≥ 2）+ `name"` 残片字面量的前缀（长度 ≥ 1，
  // 覆盖「开引号被吃」的 `n`/`na`/…）。前缀之后必须**只跟着引号/空白/冒号**
  // （= 键语法还没写完）：散文 `name it …` 在 `i` 到达的那一刻放行（i 不在允许集里），
  // 只被瞬时扣住一两个增量；真残片在 ③ 能确认之前由这里接力。
  const ws = /^[ \t\r\n]*/.exec(region)[0].length;
  const body = region.slice(ws);
  const literals = ['"?name"', '"purpose"', '"arguments"'];
  for (const lit of literals) {
    for (let len = 2; len < lit.length; len += 1) {
      if (body.startsWith(lit.slice(0, len)) && /^["\s:]*$/.test(body.slice(len))) {
        return base + ws;
      }
    }
  }
  for (let len = 1; len < 'name"'.length; len += 1) {
    if (body.startsWith('name"'.slice(0, len)) && /^["\s:]*$/.test(body.slice(len))) {
      return base + ws;
    }
  }
  return -1;
}

/**
 * 正文尾部出现「协议标记写到一半」的位置。
 *
 * 流式期间标记是一个字符一个字符到的：`<` → `<t` → `<to` → `<tool_call>`。
 * 边界探测（findProtocolStart）只认完整标记，所以这段半成品必须**扣住不发**，
 * 否则它会作为正文发给界面并写进会话（真机 0.9.2 的协议泄漏正是这个形态：
 * `<tool_cal` 被当散文发出，紧接着 `</tool_call>{"mcp_action":…` 也漏了出去）。
 *
 * 只扫尾部有限长度（标记最长约 16 字符）。返回需要扣住的起点下标，-1 表示没有。
 *
 * @param {string} text 累积文本
 * @param {number} [scope] 只看尾部多少字符（默认 24）
 * @returns {number}
 */
export function partialProtocolAt(text, scope = 24) {
  const raw = String(text ?? '');
  const s = normalizeOfficialToolCalls(raw);
  const n0 = Math.min(s.length, Math.max(2, scope));
  // 无下划线的 `toolcall` / `toolcalls`（0.15.0）与上面锚点扩集**必须同时到**：
  // 少了这里，`<toolcal` 这种流式半成品会被当散文发出去，紧接着 `l>` + 调用 JSON 也漏出
  // ——正是 0.9.2 记下的那个形态，只是换了一个标签名。前缀表的宽度由
  // findProtocolStart 里归一化后的实际候选集决定，两者漂移就是泄漏。
  //
  // 0.16.5：畸形标记（`｜｜DSH` 族）**不需要**在这里单列——normalizeOfficialToolCalls 已经把
  // 「标记 + 完整已知标记名」折叠成这里的标准前缀，所以 `<｜｜DSH invoke` 进到
  // 这张表时已经是 `<invoke`。标记名也写了一半的（`<｜｜DSH inv`）归一化不动它，
  // 由下面的 dsmlHead 判据兜住。
  // 官方 tool-call 模板家族（0.16.18）：流式半成品扣留。`<｜tool` 覆盖更短的
  // 尾部前缀；五个完整 token（▁ 词形 + 旧代空格词形）覆盖切在词中间的尾部。
  // 与上面 `<toolcall` 无下划线族同一教训：锚点/前缀表与被保护的正则共享同一个
  // 盲区时，「没有泄漏告警」是假阴性——这里在 normalizeOfficialToolCalls 收官方词形之前，
  // 流式第一道防线必须先认它。
  //
  // 0.16.30：竖线**重复族**（`<｜｜tool…`）也必须在这张精确前缀表里。与 0.15.0 空格族
  // 同一条教训的第三次生效：前缀表是**精确字符串**，`normalizeOfficialToolCalls` 在
  // 「标记不完整」时**一格都不改**，所以归一化救不了它——上面那张表只列了单竖线，
  // 双竖线的半成品直接掉到 `-1`（不扣留），半截 token 被当散文外发并写进会话。
  // 真机读数（probe，修复前）：`<｜｜to` → 2（靠 dsmlHead 兜住），
  // 但 `<｜｜tool▁calls` 与完整双竖线 token → **-1**，泄漏窗口真实存在。
  // 宽度取 1~2 枚：`{1,3}` 的第三枚留给完整 token 的正则，前缀表只需覆盖
  // 「模型正在写双竖线」这一段；两枚已覆盖真机全部 25 处读数。
  const officialPrefix = '<' + String.fromCharCode(0xFF5C) + 'tool';
  const officialBar2 = '<' + String.fromCharCode(0xFF5C) + String.fromCharCode(0xFF5C);
  const officialSep = String.fromCharCode(0x2581);
  const prefixes = ['<tool_call', '<tool_calls', '<toolcall', '<toolcalls', '<call_call', '<call', '<invoke', '<parameter', '<function', '<stories', '**Calling:',
    officialPrefix, officialBar2 + 'tool',
    officialPrefix + officialSep + 'calls' + officialSep + 'begin', officialPrefix + officialSep + 'call' + officialSep + 'begin',
    officialPrefix + officialSep + 'call' + officialSep + 'end', officialPrefix + officialSep + 'calls' + officialSep + 'end', officialPrefix + officialSep + 'sep',
    officialBar2 + 'tool' + officialSep + 'calls' + officialSep + 'begin', officialBar2 + 'tool' + officialSep + 'call' + officialSep + 'begin',
    officialBar2 + 'tool' + officialSep + 'call' + officialSep + 'end', officialBar2 + 'tool' + officialSep + 'calls' + officialSep + 'end', officialBar2 + 'tool' + officialSep + 'sep',
    officialPrefix + ' calls begin', officialPrefix + ' call begin', officialPrefix + ' call end', officialPrefix + ' calls end', officialPrefix + ' sep'];
  // 半成品标记的起点下标（归一化串上算出来的，再映射回原串）。
  const locate = (n) => {
    const tail = s.slice(s.length - n);
    const at = raw.lastIndexOf(tail);
    return at >= 0 ? at : Math.max(0, raw.length - n);
  };
  for (let n = 2; n <= n0; n++) {
    const tail = s.slice(s.length - n);
    if (/[<*]$/.test(tail)) continue;   // 纯前缀（`<` / `**`），继续看更长的
    if (prefixes.some(p => p.startsWith(tail))) return locate(n);
  }
  // DSML 标记写到一半（0.15.0 真机实锤）：流被掐断时尾部可能是 `...<｜` 或
  // `...<｜｜DSM`。**归一化救不了这一段**——normalizeOfficialToolCalls 的规则都要求标记完整
  // （或至少后面跟一个完整的已知标记名），`DSM` 不匹配任何一条，于是 s 里它原样
  // 还在，上面按 `<` 开头的 prefix 比较也一个都不命中，半成品就这样被当散文发出去。
  // 真机证据：会话 session-a6835ca1 seq=812 那条 29,650 字符的消息，正文里同时
  // 有完整调用 JSON 和成串的闭合标签噪声——断流轮次的尾部形态本来就不可控。
  // 判据：尾部以 `<` 开头、且其后只由全角/半角竖线、DS 族的字母前缀组成。
  //
  // 0.16.5 两处扩：字母族加上 `H`（真机 155 处写的都是 `DSH`），并允许标记后面
  // 再跟一个**写到一半的标记名**（`<｜｜DSH inv`）——那种尾部归一化同样不动它
  // （lookahead 要求完整标记名），只靠上面那张精确前缀表也拦不住。
  // 误扣的防线不是「别扣」而是「扣得准」：末尾那个词必须确实是某个已知标记名的
  // 前缀（`<｜｜DSH ello` 不算，普通散文/HTML 照旧不扣），且整段必须含竖线或字母族。
  const dsmlHead = new RegExp(
    '<[\\uFF5C|]*\\s*(?:D(?:S(?:M(?:L)?|H)?)?)?[\\uFF5C|]*\\s*(?:[A-Za-z_][\\w-]*)?$').exec(s.slice(-scope));
  if (dsmlHead) {
    const namePart = (/[A-Za-z_][\w-]*$/.exec(dsmlHead[0]) || [''])[0];
    const nameIsPartialTag = !namePart || KNOWN_MARKER_NAMES.some((n) => n.startsWith(namePart.toLowerCase()));
    // 至少要有「一个竖线」或「D/S/M/H 里至少一个字母」，否则 `<` 单个字符
    // 交给下面那条通用规则处理，避免把普通的 `<` 结尾也判成 DSML 半成品。
    if (nameIsPartialTag && (/[\uFF5C|]|[DSMH]/.test(dsmlHead[0]))) {
      // **位置必须定位到那个 `<`，不能用 lastIndexOf(匹配到的 head)**（0.16.4 修正）。
      //
      // 真机与护栏同时钉住的反例：尾部是 `<｜｜D`（标记名只写了一个字母就断流）。
      // 旧写法 `raw.lastIndexOf('｜｜D')` 找到的是**竖线**的位置，把前面的 `<` 留在
      // 外发区间里 —— 于是「半截标记不外发」这条判据在 `｜｜D` 这一格失效，
      // `test/protocol-leak.test.mjs`「withholds a stream cut in the MIDDLE of a
      // marker」因此变红（断言原文：half marker must be withheld）。
      //
      // 判据的更一般形态：这条分支匹配的 head **一定以 `<` 开头**（正则第一个字符
      // 就是 `<`），所以「这一段从哪里开始」= 「尾部里那个 `<` 在哪」。取不到 `<`
      // 就放弃这条分支，交给下面那条通用规则。
      const at = raw.lastIndexOf('<', raw.length - dsmlHead[0].length + 1);
      if (at >= 0) return at;
    }
  }
  // 结尾是「刚起头的标签」（`<` / `</` / `<div` 这类还可能是协议标签的前缀）
  if (/(^|[^<])(<\/?|<\/?[A-Za-z_][\w-]*)$/.test(s.slice(-scope))) {
    const m = /<\/?[A-Za-z_][\w-]*$|<\/?$/.exec(s.slice(-scope));
    if (m) {
      const at = raw.lastIndexOf(m[0]);
      if (at >= 0) return at;
    }
  }
  return -1;
}

/**
 * 切掉一段文本里的协议部分，只留散文。
 *
 * 只用于「本轮已确认存在工具调用」时的兜底：正常路径下流式边界探测已经把
 * 协议文本挡在 text-delta 之外，这里是探测漏掉未知形态时的第二道防线，
 * 保证 DSH 会话里存下来的助手文本是干净的散文。
 */
export function stripProtocolText(text) {
  const raw = String(text ?? '');
  const { index } = findProtocolStart(raw);
  return index < 0 ? raw : raw.slice(0, index).trimEnd();
}

/**
 * 一个协议区间的**终点**（排他下标）；-1 = 不能可信定位。
 *
 * ## 为什么需要它（T2-D 的用户症状：「话说到一半就没了」）
 *
 * `stripProtocolText` 在**第一个协议起点处截断**，于是「调用之后的那段正文」永远
 * 拿不回来。真实一轮里模型写的是「散文 → 调用 → 又一段散文」，而增量通道可能只送
 * 到调用前那段散文（权威全文与增量通道不必等量），块内容于是只剩前半句。
 * 护栏 `test/markdown-block-integrity.test.mjs` ③ 钉的就是这个判据
 * （权威全文 = PROSE1 + CALL + PROSE2 ⇒ 块内容必须等于 PROSE1 + PROSE2）。
 *
 * ## 判据（**宁可少救，不可错救**）
 *
 * 只在能可信定位区间闭合时返回终点：
 *   · 容器族 `<calls>` / `<tool_call>` / `<function>` / `<stories>` → 它自己的闭合标签；
 *   · `<invoke …>` → 第一个 `</invoke>`（一个 invoke 里的 parameter 不嵌套 invoke）；
 *   · ``` 围栏 → 之后的下一个 ```；
 *   · 其它（裸 JSON 对象行 / `**Calling:` / 孤立闭合残片）→ **-1**。
 * 裸 JSON 也返回 -1 的理由：它的终点要靠花括号配平（readCallAt）算，而「配平失败」
 * 与「JSON 还没写完」在断流轮里无法区分——那种情况下少救（把后续正文一起丢掉）比
 * 错救（把协议 JSON 当正文发出去）安全，这正是 0.9.2 / 0.14.6 / 0.15.0 三次泄漏
 * 事故的共同教训。
 *
 * @param {string} src **已归一化**的文本（索引才与 findProtocolStart 对齐）
 * @param {number} start 协议起点下标
 * @returns {number}
 */
function protocolRegionEnd(src, start) {
  const s = src.slice(start);
  if (/^\s*```/.test(s)) {
    const open = s.indexOf('```');
    const close = s.indexOf('```', open + 3);
    return close < 0 ? -1 : start + close + 3;
  }
  const container = /^\s*<\s*(calls|tool_calls?|toolcall|toolcalls|function|stories)\b[^>]*>/i.exec(s);
  if (container) {
    const closeRe = new RegExp('<\\s*\\/\\s*' + container[1] + '\\s*>', 'i');
    const m = closeRe.exec(s.slice(container[0].length));
    return m ? start + container[0].length + m.index + m[0].length : -1;
  }
  if (/^\s*<\s*invoke\b/i.test(s)) {
    const m = /<\s*\/\s*invoke\s*>/i.exec(s);
    return m ? start + m.index + m[0].length : -1;
  }
  return -1;
}

/**
 * 权威全文 → 权威**散文**：逐个剔除协议区间，把两侧的散文拼起来。
 *
 * 与 `stripProtocolText` 的分工：那个是「从第一个协议起点截断」的保守版（用于不
 * 关心「调用之后还有正文」的场景）；这个是「把协议区间挖掉、两侧都留下」的版本，
 * 用于**块内容必须逐字等于权威散文**的收口（lib/index.js 的文本块收口）。
 *
 * 不可信定位时**立刻返回已收集的部分**（剩下的按旧行为当协议丢掉）——因此它相对
 * `stripProtocolText` 只多救「闭合标签齐全」的那些区间，不会放宽任何一条非协议判据。
 *
 * 返回的是**归一化后**的坐标。normalizeOfficialToolCalls 只在协议区间内部缩短文本，区间**之前**
 * 的散文逐字不变，所以调用方拿它与原始流的切片做 `startsWith` 比对是成立的。
 *
 * @param {string} text 权威全文
 * @returns {string}
 */
export function stripProtocolRegions(text) {
  const s = normalizeOfficialToolCalls(String(text ?? ''));
  let out = '';
  let cursor = 0;
  // 上限刻意很小：一轮里的协议区间就是「几条调用」，64 足够；到上限即停并返回已
  // 收集的部分（同样退化成旧行为，绝不因此外发协议原文）。
  for (let guard = 0; guard < 64; guard += 1) {
    const { index } = findProtocolStart(s, cursor);
    if (index < 0) {
      // 无头调用残片（真机 session-c20f43e9）不是散文：剔掉残片及之后，
      // 两侧散文只在残片**之前**留下。
      const tailAt = headlessCallTailAt(s, cursor);
      return out + (tailAt >= 0 ? s.slice(cursor, tailAt) : s.slice(cursor));
    }
    // 两个协议区间之间也可能夹着无头残片：只保留残片之前的散文。
    const tailAt = headlessCallTailAt(s, cursor, index);
    out += s.slice(cursor, tailAt >= 0 ? tailAt : index);
    const end = protocolRegionEnd(s, index);
    if (end < 0) return out;
    cursor = Math.max(end, index + 1);
  }
  return out;
}

/**
 * 正文的**安全终点**：从 `from` 起，`text` 中最后一个可以安全当正文外发的下标。
 *
 * ## 为什么必须有这个函数（0.15.0，真机实锤，不是推测）
 *
 * `stripProtocolText` 只能在**收尾已经认出调用**时当兜底；但真机存在一条
 * 「协议边界已探到、调用却永远认不出」的路径，两处收尾都漏了：
 *
 * 会话 `e5cb719c`（子代理，step 6）与 `session-a6835ca1`（主会话，step 22）的
 * assistant/message **text 块**里，把整段协议原文持久化了。逐码点核对（不是肉眼）：
 *
 *   U+003C U+FF5C U+FF5C U+0044 U+0053 U+004D U+004C U+FF5C U+FF5C U+0020
 *   U+0063 U+0061 U+006C U+006C U+0073 U+003E
 *
 * 即 **`<` + 全角竖线×2 + `DSML` + 全角竖线×2 + 空格 + `calls` + `>`**，随后是
 * `invoke name="pwsh"` 与 `parameter name="command"`。三点关键事实：
 *
 * 1. `findProtocolStart` 对这两段返回的是 `index=99/65, transport=true` —— **边界探测
 *    没坏**，它正确地在协议起点停住了；
 * 2. 但那一轮的网页流是断的（`no_response_frames` / `stream_ended_before_finished`），
 *    invoke 的 JSON 只到一半，`parseAgentReply` 于是返回 **0 个调用**；
 * 3. 收尾分支「没有调用」时走的是把 `finalText` 整段当正文的那条路 —— 它**没有**
 *    再过一次边界，于是 `finalText.slice(textSent.length)` 把 255 字符（另一例 21,905
 *    字符）的协议原文当 text-delta 发了出去，并作为 text 块写进会话。
 *
 * 所以漏洞不在探测，而在**收尾没有复用探测的结论**。这个函数就是那条复用：
 * 「正文最远能发到哪」只该有一个判据，探测和收尾必须用同一个。
 *
 * 与 `stripProtocolText` 的分工：那个从 0 扫、用于「已确认无调用」的整段清理；
 * 这个从 `from` 扫、用于**流式已经发过一部分**之后「还能再发多少」。
 * 两者都只认 `findProtocolStart` 这一套形态知识，不另起一份。
 *
 * @param {string} text 累积的完整文本（收尾时的权威全文）
 * @param {number} [from] 已经外发到的下标（结果不会小于它，保证单调、不重复发）
 * @returns {number} 可以外发的排他终点
 */
export function proseSafeEnd(text, from = 0) {
  const raw = String(text ?? '');
  const base = Math.max(0, Math.min(Number(from) || 0, raw.length));
  const rest = findProtocolStart(raw, base);
  if (rest.index >= 0) return Math.max(base, rest.index);
  // 0.15.6 兜底（真机回归的止血带）：边界探测返回 -1 **不等于**「全文都是正文」。
  //
  // 上面那条 return raw.length 是这条链路上唯一没有第二判据的地方：探测一旦漏
  // 一个形态（0.15.5 的围栏窗口取错就是），泄漏量立刻从「扣住几百字符」放大成
  // 「整段协议进 UI 并持久化」。这里加一道与探测**同源但独立**的确认：
  // 文本里若存在「围栏体内配平、且带 mcp_action:call 或 arguments 的 JSON」，
  // 那它一定是调用围栏，无论 findProtocolStart 认不认得。
  //
  // 只做「更保守」的收窄，不做任何放宽：它只会让外发**变少**，永远不会把
  // 原本扣住的正文放出去。因此即使探测正常，这一条也不会改变既有行为。
  const fenceAt = firstCallFenceAt(raw, base);
  if (fenceAt >= base) return fenceAt;
  // 没有完整锚点，但尾部可能正卡在一个写了一半的标记上（流被掐断的典型形态：
  // 真机 seq=812 那条 29,650 字符的消息里就是「完整调用 JSON 之后跟着一串
  // 重复的闭合标签噪声」）。半成品一样不是正文，按同一个判据扣住。
  const markerAt = partialProtocolAt(raw);
  if (markerAt >= base) return markerAt;
  // 无头调用残片（真机 session-c20f43e9）同样不是正文：边界探测认不出它（没有
  // 围栏/标签/裸 `{`），它只能靠这条形状判据收窄——只让外发变少。
  const tailAt = headlessCallTailAt(raw, base);
  if (tailAt >= base) return tailAt;
  return raw.length;
}

/**
 * 找一个 `<invoke …>` 体的结束位置（**配平感知**，0.15.8 修 #19）。
 *
 * 判据：从 `from` 起扫描，维护「当前是否有参数未闭合」的状态机：
 *   - 见到 `<parameter …>` 且当前无未闭参数 → 进入「参数内」；
 *   - 见到 `</parameter>` 且当前在参数内 → 回到「参数外」；
 *   - 只有在**参数外**遇到的第一个 `</invoke>` 才是体的终点。
 *
 * 为什么不能用 lazy 正则 `([\s\S]*?)</invoke>`：参数体里若**举例引用了协议的
 * 闭合标签**（写文档说明协议形状时必然出现），lazy 会在示例里的第一个
 * `</invoke>` 处截断，截出的体没有配平参数 → 调用被静默丢弃。这正是 #19 的真根因。
 * 为什么不能用 greedy：一轮里有两个 invoke 时，会把第二个吞进第一个的体里。
 *
 * 兜底纪律：扫到结尾仍不配平时**降级为第一个 `</invoke>`**（畸形输入取旧行为），
 * 而不是返回 -1 把整条调用丢掉——后者是本修复自己引入过的真回归。
 *
 * @returns 体的结束下标（指向 `</invoke>` 的 `<`）；完全没有闭标签时返回 -1。
 *
 * 纯函数、无 IO；护栏见 `test/fence-nested-call.test.mjs` ⑬⑭⑮⑯。
 */
function invokeBodyEnd(src, from) {
  const TAG = /<\s*\/?\s*parameter\b[^>]*>|<\s*\/\s*invoke\s*>/gi;
  TAG.lastIndex = from;
  let inParam = false;
  let firstClose = -1;
  let m;
  while ((m = TAG.exec(src)) !== null) {
    const tag = m[0];
    if (/^<\s*\/\s*invoke/i.test(tag)) {
      if (!inParam) return m.index; // 参数外的闭标签才是体终点
      if (firstClose < 0) firstClose = m.index;
      continue;
    }
    // </parameter> 闭合当前参数（游离残片忽略）；<parameter …> 开一个新参数。
    inParam = !/^<\s*\//.test(tag);
  }
  return firstClose;
}

/**
 * 从「一条可执行调用都没解析出来」的扣留文本里，恢复**白名单只读工具**的调用
 * （0.16.12，无人值守长跑存活关键）。
 *
 * ## 为什么需要它
 *
 * 真机取证（长跑第 2/3 轮，session-7e16d083，见 doc/progress.md §0.16.12）：网页
 * 模型每 ~50 次调用就会出现一次 DSML 标记漂移，且每次形状不同。桥扣住后交回
 * UNPARSED 提示——但 headless 的 agent 循环把「纯文本回复」当最终答案收场，
 * 两轮长跑分别死在 13 分钟 / 8 分钟。提示让模型改正的前提是**循环还在跑**；
 * 无人值守下纯文本轮 = 提前终止。
 *
 * ## 红线（不放宽）
 *
 * 只恢复**白名单只读工具**（read/glob/grep）且「invoke 的工具名真实存在于本会话
 * 工具表 + 至少一个参数按规范形态完整配对」的调用——工具名与参数都是模型亲笔，
 * 这不是伪造意图，而是把没送达的调用送达；参数不齐时 DSH 会报自己的错回流，
 * 循环继续。白名单外（pwsh/write 等有副作用的工具）与参数不可读时返回空数组，
 * 调用方维持 UNPARSED 提示。护栏见 `test/recovered-dispatch.test.mjs`。
 *
 * @param {string} text 收尾权威全文（含被扣住的协议块）
 * @param {Array<{name?: string}>} tools 本会话下发的工具表
 * @returns {Array<{name: string, arguments: object}}>} 可恢复的调用
 */
export function recoverUnparsedCalls(text, tools) {
  // 恢复层专用预修（真机 run-6 形态，全文见 test/fixtures/dsml-real-18-*.txt）：
  // ① `<｜｜DSML｜｜ invoke>`——开形 invoke 且**无 name 属性**：规范的 invoke 开标签
  //    必有 name="…"，所以这只能是丢了 `/` 的闭标签（结构上唯一解，不是猜）；
  // ② `</｜｜DSML｜｜>`——闭标记缺标签名：本协议里闭标记缺名只能是 parameter 闭。
  // 只在恢复层生效（产物过 DSH schema 校验 + 只读白名单），主解析路径不变。
  const pre = String(text ?? '')
    .replace(/<(\uFF5C{1,2}DS(?:ML)?\uFF5C{1,2})\s*invoke\s*>/g, '</$1 invoke>')
    .replace(/<\/(\uFF5C{1,2}DS(?:ML)?\uFF5C{1,2})\s*>/g, '</$1 parameter>');
  const s = normalizeOfficialToolCalls(pre);
  const names = new Set((Array.isArray(tools) ? tools : []).map((t) => t?.name).filter(Boolean));
  const out = [];
  const openRe = /<\s*invoke\s+name\s*=\s*"([^"]*)"\s*[^>]*>/gi;
  let m;
  while ((m = openRe.exec(s)) !== null) {
    const rawName = m[1].trim();
    const bodyStart = m.index + m[0].length;
    let bodyEnd = invokeBodyEnd(s, bodyStart);
    if (bodyEnd < 0) {
      // 畸形兜底（invokeBodyEnd 找不到任何闭标签时）：体取到下一个 invoke 开标签或文末。
      const rest = s.slice(bodyStart);
      const nextOpen = rest.search(/<\s*invoke\s+name\s*=/i);
      bodyEnd = nextOpen >= 0 ? bodyStart + nextOpen : s.length;
    }
    const body = s.slice(bodyStart, bodyEnd);
    // 恢复层的参数正则比解析层（parseAgentReply 的 paramRe）**更宽容**：
    // 值到「任意闭合残片（含截断的 `</ param`）、下一个参数开标记或体尾」为止。
    // 依据：恢复产物会被 DSH 的 schema 校验再验一遍（缺必填→报错回流），且只涉及
    // 白名单只读工具——宽容的代价上限是一次无害的工具报错，收益是循环存活。
    const recParamRe = /<\s*parameter\s+name\s*=\s*"([^"]*)"[^>]*>([\s\S]*?)(?=<\s*\/|<\s*parameter\s|$)/gi;
    const args = {};
    let n = 0;
    let pm;
    while ((pm = recParamRe.exec(body)) !== null) { args[pm[1]] = pm[2].trim(); n++; }
    if (n < 1) continue;
    // 名字为空（0.16.23 退役的 repairNamelessClosers 曾给缺 invoke 开标签的参数簇
    // 补壳——该来源已随 DSML 退役断掉；但被扣留块里仍可能出现真机 run-4 形态：
    // <calls> 里直接跟 <parameter>，invoke 整个没写）时按参数
    // 形状推断工具名。严格唯一用 0.15.9/#23 同一份判据；不唯一时**只在白名单内**
    // 宽容：候选全部是只读工具才取第一个可行者并标 ambiguous（最坏代价=一次无害
    // 的错误读取 + 模型重发），候选涉及任何写类/副作用工具则整簇放弃（#23 红线
    // 不放宽：`{file_path}` → write 的危险仍在）。
    let name = rawName;
    let ambiguous = false;
    if (!names.has(name)) {
      const guess = inferToolNameFromArgs(args, tools);
      if (guess && RECOVERABLE_TOOLS.has(guess) && names.has(guess)) {
        name = guess;
      } else {
        const alt = resolveRecoverableName(args, tools);
        if (!alt) continue;
        name = alt.name;
        ambiguous = alt.ambiguous;
      }
    } else if (!RECOVERABLE_TOOLS.has(name)) continue;
    out.push({ name, arguments: args, ambiguous: rawName === '' && ambiguous });
  }
  return out;
}

/**
 * 恢复派发专用的宽容名字解析：候选必须「全部声明了调用提供的每个键」且本身在
 * 只读白名单内；按「required 被满足者优先」排序取第一个。唯一候选/多候选都返回
 * （多候选由调用方在提示里如实标注 ambiguous）；没有任何白名单可行者返回 null。
 */
function resolveRecoverableName(args, tools) {
  const keys = Object.keys(args || {});
  const cands = (Array.isArray(tools) ? tools : []).filter((t) => {
    if (!t?.name || !RECOVERABLE_TOOLS.has(t.name)) return false;
    const props = t.parameters && typeof t.parameters === 'object' ? t.parameters.properties : null;
    if (!props) return false;
    return keys.every((k) => k in props);
  });
  if (!cands.length) return null;
  const satisfied = (t) => {
    const req = Array.isArray(t.parameters?.required) ? t.parameters.required : [];
    return req.every((r) => keys.includes(r));
  };
  cands.sort((a, b) => Number(satisfied(b)) - Number(satisfied(a)));
  return { name: cands[0].name, ambiguous: cands.length > 1 };
}

/** 恢复派发的工具白名单：只读、无副作用、失败也无害。pwsh/write 一律不在列。 */
const RECOVERABLE_TOOLS = new Set(['read', 'glob', 'grep']);

/**
 * 「这一轮里丢了哪几条调用」——恢复层结果 **减去** 主解析已拿到的调用。
 *
 * ## 为什么需要这个减法（不是可有可无的去重）
 *
 * 两个恢复调用点原先的门是 `withheld > 0 && !calls.length`：**只要解析出 ≥1 条调用，
 * 恢复层就完全不跑**。后果是「部分丢失」形态：一轮回复里 3 条调用、解析出 2 条、
 * 丢了 1 条 —— 那条既不会被恢复、也不会触发 UNPARSED 提示，**静默丢步骤**
 * （离线实测 `.tmp/probe-partial-loss.mjs`：回复 3 条、派发 2 条、无任何提示）。
 *
 * 但把门放宽成 `withheld > 0` 之后，**不能直接追加**恢复层结果：`recoverUnparsedCalls`
 * 读的是 DSML `<invoke>` 骨架，它对**主解析已经成功拿到的**那些调用同样会返回一份
 * （离线实测 `.tmp/probe-dedup2.mjs` 用例 A/D：纯 DSML 文本下主解析拿到 read+glob，
 * 恢复层**也**返回 read+glob ⇒ 直接追加会重复派发同一个工具）。
 *
 * 所以修法是**减法**：按「工具名 + 参数」配对，只保留主解析没覆盖到的那些。
 *
 * ## 配对口径（为什么是名+参数，而不是只比名字）
 *
 * 同一个工具在一轮里可以被调用多次（真机一轮三个 read 是既有形态），只比名字会把
 * 第二条同名调用误判成「已覆盖」而丢掉。因此按**规范化参数**配对，并且**同名多调用
 * 按出现序一一抵消**（与上方 mismatch 修复里 nameCounters 的配对口径同源）。
 *
 * @param {Array<{name:string, arguments?:object}>} recovered 恢复层结果
 * @param {Array<{name:string, arguments?:object}>} parsed    主解析已拿到的调用
 * @returns {Array<{name:string, arguments?:object}>} 只含真正丢失的调用（保持 recovered 原序）
 */
export function callsLostFromParse(recovered, parsed) {
  const key = (c) => {
    let args = c?.arguments ?? c?.args ?? {};
    if (typeof args === 'string') {
      try { args = JSON.parse(args); } catch { args = {}; }
    }
    if (!args || typeof args !== 'object' || Array.isArray(args)) args = {};
    // 键排序后序列化：参数对象键序不影响等价性（模型产出的键序不保证稳定）。
    const norm = {};
    for (const k of Object.keys(args).sort()) norm[k] = args[k];
    return `${String(c?.name ?? '')}\u0000${JSON.stringify(norm)}`;
  };
  // 主解析那一侧做成**可消耗的多重集合**：同名同参数的每一条只能抵消一次。
  const pool = new Map();
  for (const c of Array.isArray(parsed) ? parsed : []) {
    const k = key(c);
    pool.set(k, (pool.get(k) || 0) + 1);
  }
  const out = [];
  for (const c of Array.isArray(recovered) ? recovered : []) {
    const k = key(c);
    const left = pool.get(k) || 0;
    if (left > 0) { pool.set(k, left - 1); continue; }   // 已被主解析覆盖 ⇒ 不是丢失
    out.push(c);
  }
  return out;
}

/**
 * 解析 GLM 原生调用体的 `key=value` 行（真机 2026-09-27，变体 A）。
 *
 * 输入是「`<tool_call>` 之后、工具名之后」的原文，例如：
 *
 *   \nfile_path=D:\…\README.zh-CN.md\nlimit=150\n
 *
 * 规则：按行切；行形如 `键=值` 则开一个新键；不以 `键=` 开头的行**续到上一个键的值**
 * （值本身可以多行，例如 markdown 正文）。取不出任何键值对返回 null。
 *
 * ## 为什么必须有一道「键必须在 schema 里」的闸（调用方 obligationKeys 负责）
 *
 * 真机缺陷（2026-09-27，DSH 会话 session-75d52255 的 turn3 step2）：
 * 模型写了 `file_path=D:\…\README.zh-CN.md\nlimit=150`，旧实现的兜底正则
 * `([a-zA-Z_][\w]*)\s*\n([\s\S]*?)</arg_value>` 取到的是 **`md`**（`README.md` 的行尾）
 * 与整段残文，派发出去是 `read {"md":"limit=150\n<tool_call>glob\n…"}`，
 * DSH 回 `invalid arguments: missing required property "file_path"`。
 * 也就是说：**错误不是「没解出调用」，而是「解出了一个参数全错的调用」**——
 * 后者更坏，因为它让模型以为格式已经对了，于是只微调格式反复重试，一路烧窗口。
 * 因此本函数只负责「忠实切分」，键的合法性由调用方按本会话工具表判定，
 * 判不出就**不**入账（宁可留一条诊断，也不执行一件参数错的事）。
 *
 * @param {string} raw 工具名之后的原文
 * @param {Set<string>|null} [declaredKeys] 该工具 schema 声明的参数键；给定时**每个键
 *   都必须命中**，否则整块拒绝（`null` = 不做判定，用于纯切分场景）
 * @returns {Record<string,string>|null} 键值对；切不出任何键、或键未过 schema 闸时 `null`
 */
export function parseNativeKeyValueLines(raw, declaredKeys = null) {
  const out = {};
  let last = null;
  for (const line of String(raw ?? '').split(/\r?\n/)) {
    // 收尾标签（模型自己写的 `</arg_value>` / `</tool_call>`）不是内容，先剥掉：
    // 不剥的话值里会拖一条标签，既污染参数又让同一调用的两种写法算成两条。
    const l = line.replace(/<\s*\/\s*(?:arg_value|tool_call|function)\s*>\s*$/i, '');
    if (/^\s*<\s*arg_value\s*>\s*$/.test(l)) continue;
    const m = l.match(/^\s*([A-Za-z_][\w.-]*)\s*=\s*([\s\S]*)$/);
    if (m) {
      last = m[1];
      out[last] = m[2];
      continue;
    }
    // 「键独占一行、值在下一行」的形状（真机 2026-09-17 夹具 test/glm-session-replay
    // 的 `pwsh\ncommand\nGet-ChildItem …</arg_value>\ndescription\nList …</arg_value>`）：
    // 一行只有一个标识符、且它**是本次要解的工具声明的键**，就当新键开始。
    // 为什么必须加「在 declaredKeys 里」这一条：不加的话任何英文单词行都会被当成键，
    // 而参数值本身可能是多行文本（write 的 content）——那样会把正文切成键值垃圾。
    const bare = l.trim();
    if (declaredKeys && /^[A-Za-z_][\w.-]*$/.test(bare) && declaredKeys.has(bare)) {
      last = bare;
      out[last] = '';
      continue;
    }
    if (last !== null && bare !== '') {
      out[last] = out[last] ? out[last] + '\n' + l : l;
    }
  }
  if (!Object.keys(out).length) return null;
  if (declaredKeys && Object.keys(out).some((k) => !declaredKeys.has(k))) return null;
  return out;
}

/**
 * 把网页回复解析成工具调用列表（同时原样返回归一化后的全文）。
 *
 * 宽容地接受调用围栏周围的散文——这正是围栏协议的意义——但每个围栏必须是一个
 * 合法的、点名了工具的单个 JSON 对象。识别四种围栏形状，让适配器不依赖网页模型
 * 偏爱哪一种：
 *   1) ```json … ``` 代码围栏（本桥的 webcode 协议）；
 *   2) `<tool_call> … </tool_call>`（也含 `<function>` / `<stories>`）标签围栏
 *      （opplean / web-agent 风格，DeepSeek 网页版倾向产出这个）；
 *   3) 裸 `<invoke name="…">` XML（含 `<parameter>` 与畸形属性两种形态）；
 *   4) `**Calling:** \`name\`` 的网页原生渲染。
 * 最后回落兼容形态：整条回复就是一个 `{"tool": ...}` 对象。
 *
 * **只看内容，不看标签名**：`<toolcall>`（无下划线）这类外壳与 `<tool_call>`
 * 同等对待——外壳叫什么不重要，里面是不是一个配平的、名字在工具表里的 JSON 才算数。
 *
 * 0.15.9 起可传 `options.tools`：模型漏写 `name` 时按参数形状反推
 * （`inferToolNameFromArgs`）。**不传也能用**——只是缺名调用会退化成留痕的诊断，
 * 这正是真机 `session-07907f7c` 的现场。调用方（`lib/index.js`）必须传，
 * 否则「网页有输出、harness 显示不了」会原样复现；接线由
 * `test/nameless-call.test.mjs` ⑫ 钉住。
 *
 * @param {string} text 网页累积回复全文
 * @param {{tools?: Array<{name?: string, parameters?: object}>}} [options] 本会话工具表
 * @returns {{calls: Array<{name: string, arguments: object, purpose?: string, nameInferred?: true}>, text: string, diagnostics: string[]}}
 */

export function parseAgentReply(text, options = {}) {
  if (!text) return { calls: [], text: '', diagnostics: [] };
  const tools = Array.isArray(options?.tools) ? options.tools : [];
  // 本会话工具名集合（唯一取值处）。三条「名字必须在表里」的闸共用它——
  // 闸门分散在三支里（围栏信封 / GLM 原生 key=value / 裸名+JSON），但**依据只有一份**：
  // 「同一个判据写两份必然漂移」是本仓库反复记下的教训。
  const knownToolNames = new Set(tools.map((t) => t?.name).filter(Boolean));
  // 0.19.11：可选严格模式（默认关）。关着时本函数与 0.19.10 逐字同行为。
  const jsonQuoteRepair = options?.jsonQuoteRepair === true;
  let s = String(text);
  // 网页端流式噪声：DeepSeek 网页版偶发把协议标记输出成 <…> 的变形——
  // 竖线全角化成对出现（<tool_calls>，U+FF5C）、丢开头 <。归一化与流式
  // 边界探测（findProtocolStart）共用 normalizeOfficialToolCalls，两处不再各写一份正则。
  s = normalizeOfficialToolCalls(s);
  const calls = [];
  // 0.15.6：**丢弃不再是静默的**。旧实现里 takeObj 的 `catch { return; }` 把
  // 「看起来是调用、但解析不出来」和「这段本来就不是调用」压成同一个结果，
  // 于是一次丢调用在会话、在 UI、在日志里都不留痕——真机回归（参数含围栏的
  // write 调用被丢、报告从未落盘）就是这样躲过所有既有断言的。
  // 这里只记「形态像调用但解析失败」的那些（含 mcp_action / arguments / name 特征），
  // 普通散文代码块不进，避免把诊断刷成噪音。调用方按需透出（见 lib/index.js）。
  const diagnostics = [];
  const seen = new Set();
  // 同一个调用可能被多条规则各匹配一次（fence / 标签 / 裸对象 / invoke 兜底）。
  // 原文去重（seen）挡不住「同一对象、不同书写」的重复，故再按内容签名去重。
  const seenSig = new Set();
  // DeepSeek 网页版与 OpenAI 一样，常把 arguments 设置为"转义 JSON 字符串"
  // （"{\"command\":\"...\"}"）而非对象。这里统一做一次"字符串→对象"归一化，
  // 否则这些参数会被当成空对象丢弃，工具拿到空参数执行失败。任何解析失败的
  // 字符串都安全回落为 {}（宁可空参数，也不轻率执行）。
  // 归一化与工具名反推共用 `normCallArgs` / `inferToolNameFromArgs`：流式开块侧
  // （lib/index.js）调的是同一份函数，两处形态知识不会漂移。
  const normArgs = normCallArgs;
  /** 只对「形态像调用」的体留痕：普通散文代码块不记，诊断才不会刷成噪音。 */
  const looksLikeCall = (t) => /"mcp_action"\s*:/.test(t) || /"arguments"\s*:/.test(t);
  /**
   * 包装名名单：这些名字是**外壳**不是工具（`<invoke name="tool_call">` 那种写法），
   * 与本文件 invoke 分支的 `wrapperName` 是同一份知识。命中时按「没写 name」处理。
   */
  const WRAPPER_TOOL_NAME = /^(?:tool_calls?|function|invoke|mcp_action|call)$/i;
  const takeObj = (body, tagged = false) => {
    const t = String(body ?? '').trim();
    if (!t.startsWith('{') || seen.has(t)) return;
    seen.add(t);
    let obj;
    try { obj = JSON.parse(t); } catch (e) {
      if (looksLikeCall(t)) {
        diagnostics.push(`unparsable call body (${String(e?.message || e).slice(0, 80)}): ${t.slice(0, 120)}`);
      }
      return;
    }
    // 三种合法调用形状（tag fence 历来全收；code fence 优先 mcp_action 协议，
    // 但纯 {"name","arguments"} 形状在真实第二轮里高频出现——2026-09-08 会话
    // f3fa97fd 复盘：模型把错误结果回读后省略 mcp_action 字段直接输出该形状，
    // 导致调用被静默丢弃、任务在第二轮裸奔。宁可多认，由下方 isCall 严格把关）。
    const fenceCall = tagged || obj.mcp_action === 'call';
    const rawName = typeof obj.name === 'string' ? obj.name.trim() : '';
    const nameIsWrapper = rawName !== '' && WRAPPER_TOOL_NAME.test(rawName);
    if (!fenceCall && (!rawName || nameIsWrapper)) {
      // 0.15.9 的教训：**不留痕的早退分支就是静默丢弃的唯一来源**。这一支是
      // 「有 arguments、却没有 mcp_action 也没有 name」的形状——旧实现同样一声不响。
      if (looksLikeCall(t)) diagnostics.push(`call-shaped body without mcp_action/name: ${t.slice(0, 120)}`);
      return;
    }
    const argsRaw = obj.arguments ?? obj.input ?? obj.parameters;
    const args = normArgs(argsRaw);
    // 参数写了、却归一化不出任何键（非 JSON 字符串 / 数组）：调用仍按旧语义派发
    // （`{}`，由 DSH 报它自己的必填错），但**必须留痕**——「参数没了」过去是无声的，
    // 而它正是 #17「missing required property」那一族的入口。
    if (argsRaw !== undefined && argsRaw !== null
      && !(typeof argsRaw === 'object' && !Array.isArray(argsRaw))
      && !(typeof argsRaw === 'string' && argsRaw.trim() === '')
      && Object.keys(args).length === 0) {
      diagnostics.push(`call arguments could not be normalized (${Array.isArray(argsRaw) ? 'array' : typeof argsRaw}): ${String(argsRaw).slice(0, 80)}`);
    }
    let name = nameIsWrapper ? '' : rawName;
    let inferred = false;
    // **刻意不加「名字必须在工具表里」的闸**——这是本层的一条边界，不是遗漏。
    //
    // 2026-09-27 曾试图在这里拒绝「写了名字、名字却不在本会话工具表内」的调用，
    // 动机是真实日志里模型在思考通道写教学模板
    // （`{"mcp_action":"call","name":"工具名",…}`，夹具 test/fixtures/glm-native/
    // glm-native-d-teaching-placeholder.txt）会被解析成假调用。该改动被既有护栏
    // 挡下，且挡得对：
    //   · test/nameless-call.test.mjs ⑨「未知工具名**原样保留**，交给 TOOL_UNKNOWN 判定」
    //     —— 调用带未知名字时必须**照常返回**，由 lib/index.js:1793 的 unknownNames
    //     分支把「本会话可用工具清单」交回模型（那是可行动提示，丢在这里就没了）；
    //   · test/official-tool-calls.test.mjs「教学骨架」—— 无工具表时骨架里的占位名
    //     必须仍解析出 1 条（按内容签名去重），按名字拒绝会把它变成 0 条。
    // 两条判据合起来说明：**「这个名字是占位符还是模型真写错了」在本层不可判定**
    // （同一段文本配不同工具表，答案相反）。真正的过滤层是 index.js 的工具表过滤
    // （`valid`/`unknownNames`），它按本会话真实工具表判定，且有对应的用户可见提示。
    if (fenceCall) {
      // 0.15.9：**没有 name 的调用不再静默丢弃**。真机证据（网页会话 49ab6330，
      // 夹具 test/fixtures/nameless-*.txt）里模型连着两轮把调用写成
      // <tool_call>{"mcp_action":"call","purpose":…,"arguments":{…}}——有 mcp_action、
      // 有 parameters，就是没写 name。旧实现走到下面那条 isCall 判定直接 return，
      // 连 diagnostics 都不进，于是调用消失、界面只剩散文、agent loop 判「无事完成」。
      // 现在按本会话真实下发的工具表反推（唯一解才认），并在诊断里留痕。
      if (!name) {
        const guess = inferToolNameFromArgs(args, tools);
        if (guess) {
          name = guess;
          inferred = true;
          diagnostics.push(`nameless call resolved by arguments shape → ${guess}: ${t.slice(0, 100)}`);
        } else {
          diagnostics.push(`nameless call body (无 name 字段且参数形状判不出唯一工具): ${t.slice(0, 120)}`);
          return;
        }
      }
    } else {
      // 非围栏形状保持旧判据：必须自己证明是调用（带对象型 arguments），
      // 且必须写出名字——这条路径没有 mcp_action 兜底，猜错就是执行错的事。
      const isCall = typeof obj.arguments === 'object' || typeof obj.input === 'object'
        || (typeof obj.arguments === 'string' && obj.arguments.trim().startsWith('{'));
      if (!isCall) {
        if (looksLikeCall(t)) diagnostics.push(`non-fence body with unusable arguments: ${t.slice(0, 120)}`);
        return;
      }
    }
    if (Array.isArray(args)) return;
    const sig = name + '\u0000' + JSON.stringify(args);
    if (seenSig.has(sig)) return;
    seenSig.add(sig);
    // purpose 是模型对「为什么调」的自述：派发侧用它补缺失的 description 类
    // 必填参数（fillMissingRequired），比从命令前缀派生更贴切。没有就不带键。
    const purpose = typeof obj.purpose === 'string' ? obj.purpose.trim() : '';
    calls.push({ name, arguments: args, ...(purpose ? { purpose } : {}), ...(inferred ? { nameInferred: true } : {}) });
  };
  // 0.15.6 真机缺陷修复：围栏体必须用**花括号/字符串转义感知**的定位器取，
  // 不能用非贪婪的 ``` 配对。
  //
  // 旧写法 `/```(?:json)?\s*\n?([\s\S]*?)```/gi` 在参数值自带围栏时（`write` 一份
  // 含代码块的 markdown 文档/报告——写文档的主路径，实测 108 例）会在**第一个
  // 内层 ```** 处截断体：JSON.parse 失败 → takeObj 静默 return → **调用消失，
  // 文件从未落盘，且没有任何日志**。A/B 实测（.tmp/probe-audit-regress.mjs）：
  // 0.15.3 与 0.15.5 对同一段都解析出 0 个调用，控制组（参数无围栏）两版都是 1 个。
  //
  // 现在沿用 readCallAt（与流式开块、readCallAt 去重同一个定位器）：它逐字符
  // 处理字符串内的 `\"` / `\\` 转义与花括号配平，参数值里的 ``` 不再是终止符。
  // 「什么算围栏体」至此**只有一份知识**——0.9.4 / 0.14.6 / 0.15.0 三次泄漏事故的
  // 共同教训就是两处形态知识一漂移就漏拦或漏解析。
  //
  // 与已删除的 regex 在**普通**围栏上的行为逐字相同：带 ```json 或无语言标记、
  // 体内是一个配平 JSON 对象 → 取它；体内不是 JSON（示例代码）→ 照旧跳过。
  let m;
  for (const at of fenceSpans(s).map((f) => f.open)) {
    const body = fenceCallBodyAt(s, at);
    if (!body || !body.jsonRaw) continue;
    takeObj(body.jsonRaw);
  }
  // GLM-5.3 原生形状**变体 A**（真机 2026-09-27，夹具 test/fixtures/glm-native/
  // glm-native-a-keyeq-lines.txt）：`<tool_call>` + 裸工具名 + `key=value` 行，
  // 且**没有任何 `<arg_key>` 标签**，块尾是模型自己写的 `</arg_value>`（无配对开标签）。
  //
  // 为什么必须独立成一支、且必须排在 tagRe 之前：tagRe 要求标签成对
  // （`<tool_call>…</tool_call>`），而这条回复里三个块共用收尾、开标签只有两个，
  // 于是 tagRe 一个都取不到；而 tagRe 体内的 `</arg_value>` 分支会把整段残文
  // 当键值硬解（那正是 `{"md": …}` 的来源）。这一支按「开标签逐个切块」取，
  // 切块规则与 tagRe 无关。
  //
  // 判据三道（缺一不入账）：
  //   ① 裸名必须**在本会话工具表里**——教学模板里的 `工具名` 因此被挡住（理由同下）；
  //   ② 至少切出一个 `key=value`；
  //   ③ **每个键都必须由该工具声明**（schema.properties）。第 ③ 道是真机缺陷的直接
  //      产物：模型漏写 `<arg_key>` 时旧实现会解出 `md` 这种垃圾键并派发出去。
  //      宁可丢这一条（留诊断），也不派发参数错的东西。
  const nativeRe = /<\s*(?:tool_call|function)\s*>\s*([\w.$-]+)[ \t]*\r?\n?/gi;
  const nativeSpans = [];
  while ((m = nativeRe.exec(s)) !== null) {
    nativeSpans.push({ name: m[1], start: m.index + m[0].length, tagAt: m.index });
  }
  for (let i = 0; i < nativeSpans.length; i += 1) {
    const cur = nativeSpans[i];
    // 边界：下一个开标签（可能跟在 `</arg_value></tool_call>` 之后，也可能直接跟）
    // 或闭标签或 ` ``` ` 围栏；都找不到就取到文末。
    // **顺序要紧**：先找下一个开标签（真机里三个块是连写的），再找任意终止符——
    // 反过来会把第一个块的边界切在第二个块的开标签之前，丢掉整块。
    const rest = s.slice(cur.start);
    const cands = [
      rest.search(/<\s*(?:tool_call|function)\s*>/i),
      rest.search(/<\s*\/\s*(?:tool_call|function)\s*>/i),
      rest.search(/```/),
    ].filter((v) => v >= 0);
    const body = cands.length ? rest.slice(0, Math.min(...cands)) : rest;
    if (!body.trim()) continue;
    if (knownToolNames.size && !knownToolNames.has(cur.name)) {
      diagnostics.push(`native key=value call body skipped (名字不在本会话工具表内): ${cur.name}`);
      continue;
    }
    const tool = tools.find((t) => t?.name === cur.name);
    const props = tool?.parameters && typeof tool.parameters === 'object' ? tool.parameters.properties : null;
    const declared = props && typeof props === 'object' ? new Set(Object.keys(props)) : null;
    // 判据③：每个键都必须由该工具声明。不通过就**整块**丢（`declaredKeys` 闸在
    // parseNativeKeyValueLines 里），只留一条诊断——理由见该函数的注释。
    const kv = parseNativeKeyValueLines(body, declared);
    if (!kv) {
      diagnostics.push(`native key=value call body rejected (参数键不在 ${cur.name} 的 schema 内或切不出键): `
        + JSON.stringify(body.trim().slice(0, 120)));
      continue;
    }
    const args = {};
    for (const [k, v] of Object.entries(kv)) {
      const t = String(v).trim();
      // 值按 JSON 字面量解释（`limit=150` 要变成数字 150，否则 DSH 的 schema 会拒），
      // 解不出就保留字符串——与既有 arg_value 分支逐字同一口径。
      if (/^-?\d+(\.\d+)?$/.test(t) || t === 'true' || t === 'false'
        || (t.startsWith('{') && t.endsWith('}')) || (t.startsWith('[') && t.endsWith(']'))) {
        try { args[k] = JSON.parse(t); continue; } catch { /* 非 JSON：按下面的字符串处理 */ }
      }
      args[k] = v;
    }
    takeObj(JSON.stringify({ mcp_action: 'call', name: cur.name, arguments: args }), true);
  }
  const tagRe = /<\s*(?:tool_call|function|stories|seed:tool_call)\s*>([\s\S]*?)<\s*\/\s*(?:tool_call|function|stories|seed:tool_call)\s*>/gi;
  while ((m = tagRe.exec(s)) !== null) {
    // GLM / Z.ai 原生 arg_value 形状（真机 session-2411bccd 与开源 GLM-4.5/4.6/5.1 模板）：
    // 形式 1: <arg_key>k</arg_key>\s*<arg_value>v</arg_value>
    // 形式 2: <tool_call>toolName\nk\nv</arg_value>\n...</tool_call>
    if (m[1].includes('</arg_value>')) {
      const trimmed = m[1].trim();
      const toolNameMatch = trimmed.match(/^([a-zA-Z_][a-zA-Z0-9_.-]*)/);
      const toolName = toolNameMatch ? toolNameMatch[1] : '';
      if (toolName) {
        const rest = trimmed.slice(toolName.length);
        const args = {};
        let count = 0;
        // 尝试匹配 <arg_key>...</arg_key>\s*<arg_value>...</arg_value>
        const keyValRe = /<\s*arg_key\s*>([\s\S]*?)<\s*\/\s*arg_key\s*>\s*<\s*arg_value\s*>([\s\S]*?)<\s*\/\s*arg_value\s*>/gi;
        let kvMatch;
        while ((kvMatch = keyValRe.exec(rest)) !== null) {
          const k = kvMatch[1].trim();
          let v = kvMatch[2].trim();
          if ((v.startsWith('{') && v.endsWith('}')) || (v.startsWith('[') && v.endsWith(']')) || v === 'true' || v === 'false' || /^-?\d+(\.\d+)?$/.test(v)) {
            try { v = JSON.parse(v); } catch {}
          }
          args[k] = v;
          count++;
        }
        // 若无 <arg_key>：旧实现在这里用 `([a-zA-Z_]\w*)\s*\n([\s\S]*?)</arg_value>`
        // 硬猜键名——**真机事故（2026-09-27）正是它**：模型写的是
        // `<tool_call>read\nfile_path=D:\…\README.md\nlimit=150</arg_value></tool_call>`
        // （无 arg_key），该正则把键取成 `md`（`README.md` 的行尾）、值取成整段残文，
        // 派发 `read {"md":"limit=150\n<tool_call>glob\n…"}` → DSH 回
        // `invalid arguments: missing required property "file_path"`。
        // **错参数比丢调用更坏**：模型以为格式对了，于是只微调格式反复重试。
        // 这一形状现在由下面 parseNativeKeyValueLines 那一支处理：它按 `key=value`
        // 行取键，并要求**每个键都由 schema 声明**——取不出就留诊断、不入账。
        if (count > 0) {
          takeObj(JSON.stringify({ mcp_action: 'call', name: toolName, arguments: args }), true);
          continue;
        }
      }
    }
    takeObj(m[1], true);
  }
  // GLM-5.3 原生形状（2026-09-13 真机）：工具名裸放在标签后、参数 JSON 直接
  // 跟随，没有 name 字段——<tool_call>pwsh{"command":"Get-ChildItem …"}</tool_call>。
  // tagRe 对它取到的 body 以工具名开头（不以 { 开头）而跳过，这里单独还原：
  // 裸名 + 配平 JSON + 紧跟闭标签三件齐才认，散文里的举例不会误报。
  //
  // 0.19.41 三处真机缺陷修复（GLM，证据见 test/probe 与 doc/research/
  // 2026-09-27-glm-native-tool-call.md）。三支**都只放宽终止符与入账形状**，
  // 不改「什么算调用」的判据，deepseek 官方模板路径不经此处、零位移。
  //
  // 本轮**新增的第三支是收紧**（②-前置的名字闸），它由一次对真实日志的复算逼出来：
  // `test-mock/probe-glm-parse-replay.mjs` 把 `webcode-bridge-replies.glm.log` 里
  // 41 条真实 GLM 回复逐条喂给生产解析器复算，前两支放宽后出现 **3 条假调用**
  // （记录[25] 09:07:16、[34] 09:18:53、[38] 09:19:55），名字分别是
  // `工具名` / `tool name` / `tool_name`——全部来自**思考文本里写的教学模板**，
  // 例如思考里写「调用形如 `<tool_call>工具名{"参数":…}</tool_call>`」。
  // 没有这道闸，桥会因为模型**描述**协议而真的去执行一个不存在的工具。
  const bareNameRe = /<\s*(?:tool_call|function)\s*>\s*([\w.$-]+)\s*/gi;
  while ((m = bareNameRe.exec(s)) !== null) {
    const hit = readCallAt(s, m.index + m[0].length);
    if (!hit) continue;
    // ②-前置 名字闸：本会话工具表非空时，裸名必须**真的是**表里的工具。
    //
    // 为什么这道闸只加在裸名支：裸名支的判据是「标签 + 紧随的名字 + 配平 JSON」，
    // 其中**只有名字**能证明这段是调用而不是举例——参数 JSON 在举例里同样配平
    // （模型写模板时会把真实参数写进去）。闭标签支（tagRe）另一路不受影响，
    // 因为它的体是完整信封（mcp_action/name/arguments 齐全），形状本身已自证。
    //
    // 工具表为空（纯文本解析、无会话上下文）时不做判定——缺依据就不拒绝，
    // 与 `inferToolNameFromArgs` 对空表的处理同一立场。
    if (knownToolNames.size && !knownToolNames.has(m[1])) {
      diagnostics.push(`bare-name call body skipped (名字不在本会话工具表内): ${m[1]}`);
      continue;
    }
    const bareTail = s.slice(hit.end);
    // ① 终止符放宽：闭标签 **或** 收尾的 ``` 围栏。
    //
    // 真机现场（webcode-bridge-replies.glm.log 记录[11]，2026-09-27）：GLM 把两套
    // 形状**混着写**——标签开头 + 裸工具名 + 调用 JSON + ``` 收尾。它不是任何一种
    // 已教形状，但**调用本身是完整的**（JSON 配平、name/arguments 齐全）。旧守卫
    // 只认 `</tool_call>`，于是这条被判「不是调用」静默丢弃，用户侧就是「写了调用
    // 却没执行」。同一份日志里该形状出现 5 条，其中 1 条整条丢、1 条丢了 2 个里的 1 个。
    //
    // 为什么敢认围栏收尾：`<tool_call>` 开标签本身就把「这是调用」钉死了（散文举例
    // 要触发得先写出开标签 + 紧跟裸工具名 + 配平 JSON 三件齐），围栏只是它的收尾。
    // 与既有纪律一致：**终止符形态不构成「算不算调用」的判据**。
    const closedByTag = /^\s*<\s*\/\s*(?:tool_call|function)\s*>/i.test(bareTail);
    const closedByFence = /^[ \t]*\r?\n?[ \t]*```/.test(bareTail);
    if (!closedByTag && !closedByFence) continue;
    try {
      const body = JSON.parse(hit.raw);
      if (!body || typeof body !== 'object' || Array.isArray(body)) continue;
      if (body.mcp_action === 'call' || (typeof body.name === 'string' && body.name.trim() && body.arguments !== undefined)) {
        // ② 体内已是**完整调用信封**时，把原文交给 takeObj 按信封入账。
        //
        // 旧实现一律把它当「参数对象」，于是 arguments 被多嵌一层（真机实测派发到
        // 的是 {"mcp_action":…,"name":…,"arguments":{…}}，工具拿到的是错参数）；
        // 更糟的是 bareObjRe 随后扫到**同一段原文**又收一次——两支各收一次，
        // 同一轮解析出 2 个同名调用（真机复现 calls=2），派发侧就执行两遍。
        // 交给 takeObj 后两边共用 seen 的**原文去重**，第二个自然被挡掉。
        takeObj(hit.raw);
      } else {
        // GLM-5.3 原生形状（2026-09-13 真机）：JSON 本身就是参数体，工具名在标签后。
        takeObj(JSON.stringify({ mcp_action: 'call', name: m[1], arguments: body }), true);
      }
    } catch { /* 配平但非对象：不算调用 */ }
  }
  // 裸 <invoke> XML 形状（probe-17 首跑 2026-09-09 发现：无 fence、无 mcp_action，
  // 模型把 DSH 原生 XML 调用语法直接搬进网页回复）。<parameter name="k">v</parameter>
  // 逐个收集为 arguments；至少一个 parameter 才算调用，散文举例不触发。
  // probe-17 终跑（2026-09-10）再发现的混合形状：外壳是 DSH 原生 <invoke>，
  // 参数却是本协议的裸 JSON 对象，还带一串游离的 </parameter>：
  //   <invoke name="read" purpose="…">{"path":"…"}</parameter></invoke>
  // 只在没有 <parameter> 元素时才按裸 JSON 兜底（有 parameter 的老形状不变）。
  //
  // 0.15.8（#19 真根因修复）：体**不能**用 lazy 的 `([\s\S]*?)</invoke>` 取。
  //
  // 真机现场（REPORT.md，22,366 字符，见 doc/diagnosis-2026-09-16.md §5）：
  // 参数体是一份**讲解协议形状的审计报告**，正文里举例出现了 `</invoke>` 与
  // `</parameter>`。lazy 于是在示例里的**第一个** </invoke>（偏移 10230）处截断，
  // 截出的体内没有配平的 </parameter> → n===0 → 调用被静默跳过，
  // 而真调用一直延伸到 22268 才闭合。用户侧症状就是「文件没落盘、界面没显示」。
  //
  // 为什么不用 greedy：一轮里有两个 invoke 时，greedy 会把第二个整个吞进
  // 第一个的体里，参数串到错误的块上——比丢调用更坏（护栏 ⑭ 钉住这一点）。
  //
  // 正确判据是**配平**：体本应在第一个 </invoke> 处收束，但只要该点之后
  // 还存在「已开而未闭」的 <parameter>，就继续延伸到把它配平的位置。
  // 这样示例里的孤立 </invoke>（前面没有未闭的 parameter）不会造成截断，
  // 而真正的调用边界（parameter 已配平）依然精确。
  // 0.16.19：markdown 代码围栏里的调用形状是**示例**，不是调用。真机 run-9
  // （session-897d07bb，reply-log 逐字）：模型向用户解释官方格式时把教学骨架
  // 原样写进 ``` 代码块，围栏内两个占位名「调用」被当真执行 → TOOL_UNKNOWN。
  // 只把**已完成配对**的 ``` 区当围栏（未配对的 ``` 不动——宁可漏判也不吞
  // 真调用）；判据只看 invoke **起点**是否落在围栏区内，参数体照常从原文
  // 提取，所以 write 参数值内嵌 ``` 的形状（fence-nested-call 家族）不受影响。
  // ```json + mcp_action 的 JSON 围栏是 webcode 协议的调用形状，走独立的
  // JSON 路径，不经这里的 invoke 扫描，不受本守卫影响。
  const fenceRegions = [];
  {
    const tripleRe = /```/g;
    let fm;
    const starts = [];
    while ((fm = tripleRe.exec(s)) !== null) starts.push(fm.index);
    for (let i = 0; i + 1 < starts.length; i += 2) fenceRegions.push([starts[i], starts[i + 1]]);
  }
  const inFence = (idx) => fenceRegions.some(([a, b]) => idx > a && idx < b);
  const invokeOpenRe = /<\s*invoke\s+name\s*=\s*"([^"]*)"\s*[^>]*>/gi;
  while ((m = invokeOpenRe.exec(s)) !== null) {
    if (inFence(m.index)) continue; // 围栏内的 invoke 是示例（run-9 实证），不执行
    const bodyStart = m.index + m[0].length;
    // 0.19.11：**体的配平也必须能吃到可选修复**。修法不生效时最隐蔽的一格就在这：
    // `content` 里的裸引号会让 invokeBodyEnd 的字符串感知扫描脱相 ⇒ 体判成不配平
    // ⇒ `continue` 在**到达 jsonObjectIn 之前**就把这条调用丢了。于是「明明加了
    // 引号修复却一条都没恢复」（真机实测 0/100）：修复代码在场，但根本没被执行到。
    // 修复只会在字符串内部**插入反斜杠**，因此 bodyStart 之前的偏移不受影响，
    // 修复后仍可用同一个 bodyStart 定位体。
    let bodySrc = s;
    let bodyEnd = invokeBodyEnd(s, bodyStart);
    if (bodyEnd < 0 && jsonQuoteRepair) {
      bodySrc = repairUnescapedQuotesInJsonStrings(s);
      bodyEnd = invokeBodyEnd(bodySrc, bodyStart);
    }
    if (bodyEnd < 0) continue; // 体未配平（流式半成品）：不算可执行调用
    m[2] = bodySrc.slice(bodyStart, bodyEnd);
    // **必须重建 m[0] 为「开标签 + 体 + 闭标签」整段**。
    // 下游的畸形抢救分支会扫 m[0]（含属性区）找 `"name":"x","arguments":{…}`
    // 片段——真机 2026-09-10 第 5 跑那种「JSON 漏进标签名」的形状，
    // 片段正落在属性区里。旧实现用一条 invokeRe 同时拿到 m[0] 与 m[2]，
    // 换成两次定位后若不同步重建 m[0]，抢救分支就永远扫不到东西（实测回归）。
    const closeMatch = /<\s*\/\s*invoke\s*>/i.exec(s.slice(bodyEnd));
    m[0] = closeMatch ? s.slice(m.index, bodyEnd + closeMatch.index + closeMatch[0].length) : m[0];
    invokeOpenRe.lastIndex = bodyEnd; // 从体之后继续，避免把内层当外层重复扫描
    const args = {};
    let n = 0;
    // 新版 UI（2026-09-10）的 DSML 序列化会给参数带类型属性：
    //   <parameter name="command" string="true">…</parameter>
    // 旧的「name 之后必须直接是 >」写法会整段漏掉这类调用，故允许任意其它属性。
    const paramRe = /<\s*parameter\s+name\s*=\s*"([^"]*)"[^>]*>([\s\S]*?)<\s*\/\s*parameter\s*>/gi;
    let pm;
    while ((pm = paramRe.exec(m[2])) !== null) { args[pm[1]] = pm[2].trim(); n++; }
    if (n === 0) {
      const raw = jsonObjectIn(m[2], jsonQuoteRepair);
      // 0.16.25：体里有 JSON 形状、整体却解析不出时**不再静默**。真机 cd997dd3
      // （2026-09-19）三连灭的形状：主对象完全合法、闭合后多挂 `,{"replace_all":false}`
      // 第二对象——jsonObjectIn 按「首个 { 到末个 }」切段，整段 parse 必败，旧代码
      // 一声不响地丢调用，UNPARSED 提示只能让模型往「太长/截断」上猜。诊断分两类：
      // ① 首个配平对象之后还有残余内容 → 点名「对象闭合后追加了多余内容」；
      // ② 连首个对象都配不平 → 不配平/截断。只留痕、不改宽容度：参数照旧不代拼
      //    （红线不变），诊断经 UNPARSED 提示透出，模型按真因重发。
      if (!raw && m[2].trim().startsWith('{')) {
        const first = readCallAt(m[2], 0);
        if (first) {
          const rest = m[2].slice(first.end).trim();
          if (rest) diagnostics.push(`invoke body has trailing content after the first JSON object (must be a SINGLE object): ${rest.slice(0, 80)}`);
          else diagnostics.push(`invoke body JSON failed to parse: ${m[2].slice(0, 80)}`);
        } else {
          diagnostics.push(`invoke body is not a single balanced JSON object (unbalanced or truncated): ${m[2].slice(0, 80)}`);
        }
      }
      // 壳里装的是「完整调用对象」时（真机 2026-09-10 第 3 跑：<invoke name="tool_call">
      // 里塞了整段 {"mcp_action":"call","name":"read",…}），外壳名是噪声——
      // 按内层对象本身入账，别把 read/grep 变成名为 tool_call 的工具的参数。
      if (raw && (raw.mcp_action === 'call' || (typeof raw.name === 'string' && raw.name.trim() && ('arguments' in raw || 'input' in raw)))) {
        takeObj(JSON.stringify(raw));
        continue;
      }
      if (raw) { for (const [k, v] of Object.entries(raw)) { args[k] = v; n++; } }
    }
    // 参数形态的包装壳（真机 2026-09-10 第 3 跑）：
    //   <invoke name="tool_call"><parameter name="name">shell</parameter>
    //   <parameter name="arguments" string="false">{"command":"…"}</parameter></invoke>
    // 外壳名不是工具名——按内层 name/arguments 还原成真调用。
    // mcp_action 也在此列：畸形属性形态会把 "mcp_action":"call" 截成外壳名。
    const wrapperName = /^(?:tool_calls?|function|invoke|mcp_action)$/i.test(String(m[1]).trim());
    if (wrapperName && typeof args.name === 'string' && args.name.trim() && (args.arguments !== undefined || args.input !== undefined || args.parameters !== undefined)) {
      takeObj(JSON.stringify({ mcp_action: 'call', name: args.name.trim(), arguments: normArgs(args.arguments ?? args.input ?? args.parameters) }));
      continue;
    }
    // 抢救形状（真机 2026-09-10 第 5 跑）：模型把调用对象直接拼进了标签名里——
    //   <parameter name="name": "read", "arguments": {"path": "README.md"}}
    // 标签已经畸形，但「\"name\": \"x\", \"arguments\": {…}」片段还在，逐个配对还原。
    // 扫整个 invoke 匹配（含属性区）：真机还有把调用 JSON 直接塞进 name 属性的形态——
    //   <invoke name="mcp_action":"call","name":"read","arguments":{"path":"…"}}
    // 这种畸形下 JSON 片段落在属性区，只扫 m[2] 会漏。
    const salvageRe = /(?:"name"\s*:\s*|name\s*=\s*)"([^"]+)"\s*,\s*"arguments"\s*:\s*/g;
    let sm;
    let salvaged = 0;
    while ((sm = salvageRe.exec(m[0])) !== null) {
      const obj = jsonObjectAt(m[0], salvageRe.lastIndex);
      if (obj) { salvaged++; takeObj(JSON.stringify({ mcp_action: 'call', name: sm[1], arguments: obj })); }
    }
    // 已抢救出真调用、外壳名只是 tool_call/function 包装名时，别再挂一个假调用。
    // 0.16.18：无参调用不再按「空 invoke」整条丢弃。官方模板下无参工具的
    // arguments 就是 {}（cordis_inspect_list 的 schema 是 properties:{}），DSML
    // 形态下模型也会写出空 body 的 invoke——run-8 真机里它的合法调用连续 3 次
    // 被丢成 UNPARSED（reply-log FAIL#3/4/5）。接受条件收紧到四条同时成立：
    // 名字非空、不是参数形包装壳（tool_call/function 家族仍按上面分支处理）、
    // 体为空或完整 JSON 对象（含 {}）、且 invoke 位于 `<calls>` 包裹内——最后
    // 这条是回归护栏钉出来的安全线（test/regression.test.mjs）：散文里
    // 「可以像 <invoke name="read"></invoke> 这样调用」的举例不得触发，
    // 而真机的无参调用都在 calls 包裹内。空名字的补壳 invoke（退役的
    // repairNamelessClosers 家族，name=""；来源已断，防御保留）维持丢弃——那才是「壳在等参数」。
    const before = s.slice(0, m.index);
    const insideCalls = (() => {
      const lastOpen = before.lastIndexOf('<calls>');
      return lastOpen >= 0 && lastOpen > before.lastIndexOf('</calls>');
    })();
    const emptyArgsOk = n === 0 && !wrapperName && String(m[1] || '').trim().length > 0
      && insideCalls
      && (String(m[2]).trim() === '' || jsonObjectIn(m[2]) !== null);
    if ((n > 0 || emptyArgsOk) && !(salvaged > 0 && wrapperName)) takeObj(JSON.stringify({ mcp_action: 'call', name: m[1], arguments: args }));
  }
  const bareObjRe = /(\{\s*"mcp_action"\s*:\s*"call"[\s\S]*?\})\s*(?=<|$)/gi;
  while ((m = bareObjRe.exec(s)) !== null) takeObj(m[1]);
  // DeepSeek web also renders a native-looking call as bold Calling + a
  // backticked tool name. Require the complete argument region to be JSON.
  const rendered = [...s.matchAll(/^\*\*Calling:\*\*\s*`([\w.-]+)`\s*/gm)];
  for (let i = 0; i < rendered.length; i++) {
    const start = rendered[i].index + rendered[i][0].length;
    let body = s.slice(start, rendered[i + 1]?.index ?? s.length).trim();
    if (/^```(?:json)?\s/.test(body) && body.endsWith('```')) body = body.replace(/^```(?:json)?\s*/, '').slice(0, -3).trim();
    try {
      const parsed = JSON.parse(body);
      // arguments 可能是对象，也可能是一次转义后的 JSON 字符串
      const arguments_ = normArgs(typeof parsed === 'object' && parsed && 'arguments' in parsed ? parsed.arguments : parsed);
      takeObj(JSON.stringify({ mcp_action: 'call', name: rendered[i][1], arguments: arguments_ }));
    } catch (e) {
      // 同上：解释性文字与残缺 JSON 都不是可执行调用，但**形态像调用**的要留痕
      // ——`**Calling:**` 是网页原生渲染的调用形态，这里解析失败往往意味着真丢了。
      if (looksLikeCall(body)) {
        diagnostics.push(`unparsable Calling body (${String(e?.message || e).slice(0, 80)}): ${body.slice(0, 120)}`);
      }
    }
  }
  if (calls.length) return { calls, text: s, diagnostics };
  // legacy strict fallback: whole reply is one {"tool":...} object
  const trimmed = s.trim();
  if (trimmed.startsWith('{') && trimmed.endsWith('}')) {
    try {
      const obj = JSON.parse(trimmed);
      if (obj && typeof obj.tool === 'string') return { calls: [{ name: obj.tool, arguments: normArgs(obj.arguments ?? obj.args ?? {}) }], text: s, diagnostics };
    } catch { /* fallthrough */ }
  }
  // 0.19.11：**协议在场、0 调用、却没有任何诊断**这一格必须补上（真机 25 条哑火）。
  // 见 describeUnparsedProtocolShape 的证据与形状表。
  if (!diagnostics.length) {
    const shape = describeUnparsedProtocolShape(s);
    if (shape) diagnostics.push(shape);
  }
  return { calls: [], text: s, diagnostics };
}

/**
 * 「协议标记在场、却一个调用都没解析出来」时，给这次失败**起个名字**（0.19.11）。
 *
 * ## 为什么需要（真机取证：25 条哑火，全都没有诊断）
 *
 * 逐条复解析 1,363 条真机 `raw reply`（`.tmp/classify27.mjs`）后剩下的 25 条
 * 「有协议锚、0 调用」里，**23 条 `diagnostics` 是空的**。后果不是少一条日志：
 * `TOOL_CALL_UNPARSED` 提示里那句「解析诊断 …」是**唯一把病灶点给模型看的地方**
 * （lib/index.js:2182），它空着，模型就只能看到一句泛泛的「name 别省 /
 * JSON 要配平」，于是照着原样再发一遍坏形状 —— 这正是 doc/progress.md 里
 * 「教学没打到病灶、模型连抄三轮坏形状」那条同型病。
 *
 * 真机形状表（本函数逐条覆盖，数量取自上表）：
 *   · **工具名被并进 call▁begin**（`<｜tool▁call▁job_output` 少了结束竖线，
 *     后面直接跟 sep token）—— 最常见的残骸形态；
 *   · **sep 标记残缺**（`<｜tool▁call▁begin｜>read<｜tool▁limit":28,…`：sep token
 *     被写成 `<｜tool▁` 就把参数体的开头吞了）；
 *   · **DSML 词形残留**（`<｜｜DSML｜｜ invoke …>`，该协议 0.16.23 已退役，
 *     桥只扣留不改写）；
 *   · **包裹竖线写成两枚以上**（`<｜｜tool▁…`）；
 *   · 其余（含 `<tool_call>...(cljs)...` 这类占位符原样回吐）归到兜底一句。
 *
 * ## 为什么只加诊断、不动宽容度
 *
 * 诊断是**外发给人/模型看的一句话**，不改变任何接纳判据；而给这些形状加宽容
 * 等于把「工具名和分隔符都写错」的残骸当调用执行——参数可能全是错的（0.16.25
 * 红线：宁可拒收 + 续跑，也不静默代拼）。所以这里只回答「它是什么形状」。
 *
 * @param {string} text 已归一化、且 0 调用的回复文本
 * @returns {string|null} 形状判语；协议不在场时返回 null（普通散文不该有诊断）
 */
export function describeUnparsedProtocolShape(text) {
  const src = String(text ?? '');
  if (!src) return null;
  const BAR = OFFICIAL_BAR;
  const SEQ = String.fromCharCode(0x2581);
  // 锚点判定必须**同时认归一化产物**（`<calls>` / `<invoke ` 只可能由官方 token 改写而来）：
  // 只看 `<｜…tool` 会漏掉整整一族——normalizeOfficialToolCalls 已经把
  // `<｜tool▁calls▁begin｜>` 改写成 `<calls>`，`tool` 这个词在文本里已经不存在了。
  // 真机取证：25 条哑火里有 6 条正是这样漏掉的（`.tmp/check25.mjs`）。
  //
  // **刻意不认纯退役词形**（`<｜｜DSML｜｜ …` / `<｜｜DSH …`）：那一族由 index 层
  // 的 `withheld > 0` 触发 UNPARSED（`test/marker-typo.test.mjs` ④ 明文钉着
  // 「退役轮的 diagnostics 为空是预期」）。在这里再补一句属于重复留痕，而且会
  // 把那条约定的读法改掉；混形轮（`<calls>` + DSML 残骸）仍会被 `<calls>` 这一支接住。
  const anchored = src.includes('<tool_call>') || src.includes('"mcp_action"')
    || src.includes('<calls>') || src.includes('<invoke ')
    || new RegExp('<' + BAR + '{1,3}\\s*tool').test(src);
  if (!anchored) return null;
  const bits = [];
  // ① 工具名被并进 call▁begin（结束竖线丢失）
  if (new RegExp(BAR + '\\s*tool[' + SEQ + '\\s]*calls?[' + SEQ + '\\s]*[A-Za-z_][A-Za-z0-9_]*').test(src)) {
    bits.push('工具名被并进了 call begin 标记（标记少了结束竖线）');
  }
  // ② sep 标记残缺：begin 之后有工具名，再跟一个不是 sep 的 tool 标记
  if (new RegExp(BAR + '\\s*tool[' + SEQ + '\\s]*calls?[' + SEQ + '\\s]*begin[' + BAR + ']{0,3}>\\s*[A-Za-z_][A-Za-z0-9_]*\\s*<' + BAR + '\\s*tool(?![' + SEQ + '\\s]*sep)').test(src)) {
    bits.push('sep 分隔标记残缺（参数体的开头被吞进标记里）');
  }
  // ③ DSML 词形残留（已退役协议）
  if (/DSML/i.test(src)) bits.push('用了已退役的 DSML 词形（桥只扣留、不再改写与执行）');
  // ④ 包裹竖线写成两枚以上
  if (new RegExp(BAR + '{2,}').test(src)) bits.push('包裹竖线写成了两枚以上');
  // ⑤ 占位符原样回吐 / 其它
  if (!bits.length) bits.push('协议标记在场，但没有一段能配平成调用（name 或参数体形态不对）');
  return 'protocol anchors present but no parseable call — ' + bits.join('；')
    + '。原文头：' + src.trim().slice(0, 120);
}
