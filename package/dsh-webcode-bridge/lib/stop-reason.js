// stop-reason.js — 把「这一轮为什么停了」收敛成一条可读结论（0.22.5，F2）。
//
// ## 要解决的问题（用户：「长跑不中断」）
//
// 桥已经有四层「发现不对」的判据：
//
//   · `zero-progress.js`   —— 本轮没有可交付正文（只有思考 / 全文是协议）
//   · `repeat-detect.js`   —— 模型在退化复读
//   · `continue-budget.js` —— 自动续跑的次数预算用完了
//   · `idle-window.js`     —— 看门狗判死（网页长时间没有新事件）
//
// 它们**各自把结论写进 status 的不同格**，但没有任何一处回答用户真正的那个问题：
// **「这一轮到底为什么停了，是桥坏了还是网页坏了，我该重发还是该等？」**
//
// 于是长跑被打断后，用户只能去读日志、或者干脆重发一遍碰运气。这就是要消灭的那次
// 协商（判据见 doc/ROADMAP.md §6.0）。
//
// ## 这个模块做什么、不做什么
//
// **做**：把上述读数的**已有字段**映射成一条 `{ code, kind, headline, hint, retryable }`。
// **不做**：不新增判据、不改任何既有决策、不猜原因。所有输入都来自调用方已经算好的
// 事实；本模块是**纯函数**（无 IO、无随机、无时间依赖），因此可以离线断言每一条映射。
//
// ## 诚实边界（照本仓库纪律写清楚）
//
// 1. `retryable` 是**建议**不是保证：它回答「重发一遍有没有意义」，不回答「重发一定成功」。
//    `WEB_SESSION_LOST` 这类确实是「重发即可恢复」；`NEED_LOGIN` 重发一百次也不会好。
// 2. 无法归因时**如实返回 `unknown`**，并把原始 `code` 带出来——绝不回落成
//    「未知错误」四个字（那等于把归因成本又推回给用户）。
// 3. 这个模块**不读** `deliveryTrace` 的内容，只透传它的 `firstLossAt` 结论——
//    逐层取证仍是 `delivery-trace.js` 的职责，两处各算一份必然漂移。

/** 停机类别：回答「该找谁」。 */
export const STOP_KINDS = Object.freeze({
  bridge: 'bridge',       // 桥这一侧的问题（会话、登录、协议解析、预算）
  web: 'web',             // 网页/站点这一侧（看门狗超时、风控、页面崩溃）
  config: 'config',       // 配置/环境（缺浏览器、缺登录、模型不可用）
  ok: 'ok',               // 正常收束，不是停机
  unknown: 'unknown',     // 读不到或归因不到
});

/**
 * 错误码 → 停机归因。**只映射「本轮为什么停」有意义的那一批**；其余落到 unknown。
 *
 * 每条给三个字段：
 *   kind       —— 该找谁（bridge / web / config）
 *   headline   —— 一句话说清「发生了什么」（给用户读，不是给日志读）
 *   hint       —— 下一步动作（必须可执行；空串表示「没有更好的建议」）
 *   retryable  —— 重发一遍有没有意义（**建议**，见文件头诚实边界 1）
 */
const CODE_TABLE = Object.freeze({
  // —— 网页/站点侧 ——
  WEB_NO_PROGRESS: {
    kind: 'web', retryable: true,
    headline: '网页长时间没有新内容',
    hint: '可重试。若反复出现，先看 /__webcode/status 的 deliveryTrace 判断内容丢在哪一层',
  },
  WEB_SESSION_LOST: {
    kind: 'web', retryable: true,
    headline: '网页会话已被删除或过期，需要整段重建',
    hint: '直接重发即可——桥会把完整上下文重放到一个新的网页对话',
  },
  WEB_PAGE_CRASHED: {
    kind: 'web', retryable: true,
    headline: '网页进程崩溃',
    hint: '下一轮会自动重开页面；持续崩溃请重启 DSH',
  },
  WEB_BROWSER_CLOSED: {
    kind: 'web', retryable: true,
    headline: '浏览器被关闭',
    hint: '下一轮会自动重启浏览器',
  },
  WEB_CAPTCHA_REQUIRED: {
    kind: 'config', retryable: false,
    headline: '站点要求人机验证',
    hint: '在桥自己的浏览器窗口里手动完成验证后再发',
  },
  WEB_RATE_LIMITED: {
    kind: 'web', retryable: true,
    headline: '站点限流',
    hint: '等一段时间再试；调大「发送间隔」可降低触发概率',
  },
  // —— 配置/环境 ——
  NEED_LOGIN: {
    kind: 'config', retryable: false,
    headline: '该站点未登录',
    hint: '在桥的浏览器窗口里登录一次（登录态会持久保存）',
  },
  MODEL_UNAVAILABLE: {
    kind: 'config', retryable: false,
    headline: '所选模型在当前页面不可用',
    hint: '换一个模型，或在设置页确认该站点的模型目录',
  },
  SITE_MODE_UNAVAILABLE: {
    kind: 'config', retryable: false,
    headline: '任务模式切换未被网页确认',
    hint: '网页可能改版；先在设置页关掉该站点的任务模式',
  },
  ATTACH_UNAVAILABLE: {
    kind: 'config', retryable: false,
    headline: '页面没有可用的文件上传入口',
    hint: '把该站点的投递方式改成「输入框」',
  },
  // —— 桥这一侧 ——
  PROMPT_TRUNCATED: {
    kind: 'bridge', retryable: false,
    headline: '提示词超出网页输入上限且压缩后仍装不下',
    hint: '压缩上下文（/compact）后再发',
  },
  PROMPT_WRITE_STALLED: {
    kind: 'bridge', retryable: true,
    headline: '写输入框时网页没有响应',
    hint: '重试一次；仍失败请检查网页是否卡死',
  },
  TOOL_CALL_UNPARSED: {
    kind: 'bridge', retryable: true,
    headline: '网页发了调用，但桥没认出来',
    hint: '原文已落 reply-log；重发一次通常能让模型换个形状',
  },
  MODEL_UI_CHANGED: {
    kind: 'bridge', retryable: false,
    headline: '网页模型契约失配（请求元数据不可信）',
    hint: '网页可能改版，需要更新插件的站点契约',
  },
  CONTEXT_WINDOW_EXCEEDED: {
    kind: 'bridge', retryable: false,
    headline: '上下文超出该站点的窗口',
    hint: '压缩上下文后再发',
  },
});

/**
 * 从一次运行的现场里归纳出「为什么停了」。
 *
 * @param {object} scene
 * @param {string|null} [scene.code]        错误码（`withWebcodeCode` 打上的那个）
 * @param {string} [scene.endReason]        收束原因（`finished` / `aborted` / `error` / …）
 * @param {number} [scene.withheld]         被扣留的协议文本长度（>0 表示协议被识别但没解析出调用）
 * @param {number} [scene.continueRounds]   本轮自动续跑用掉的轮数
 * @param {number} [scene.continueMax]      续跑预算上限
 * @param {boolean} [scene.repeated]        是否命中退化复读
 * @param {string|null} [scene.firstLossAt] deliveryTrace 的首个分叉层
 * @param {boolean} [scene.aborted]         是否被用户/宿主主动中止
 * @param {string|null} [scene.thinkingOnly] 只有思考时的收束原因
 * @returns {{code: string|null, kind: string, headline: string, hint: string,
 *            retryable: boolean|null, detail: string}}
 */
export function summarizeStop(scene = {}) {
  const code = typeof scene.code === 'string' && scene.code ? scene.code : null;

  // ① 主动中止不是「停机」，也不该给重试建议——用户自己叫停的。
  if (scene.aborted === true || scene.endReason === 'aborted') {
    return {
      code, kind: STOP_KINDS.ok, headline: '本轮被主动中止', hint: '', retryable: null, detail: '',
    };
  }

  // ② 有明确错误码：查表；查不到也**如实带出 code**，不回落成「未知错误」。
  if (code) {
    const hit = CODE_TABLE[code];
    const detail = traceDetail(scene);
    if (hit) return { code, ...hit, detail };
    return {
      code, kind: STOP_KINDS.unknown,
      headline: '本轮因错误码 ' + code + ' 结束（该码尚未登记归因）',
      hint: '把完整的本轮报错贴到仓库 issue——未登记的错误码正是最该补的那一类',
      retryable: null, detail,
    };
  }

  // ③ 没有错误码，但现场有可归因的形态（按「越具体越优先」排）。
  if (scene.repeated === true) {
    return {
      code: null, kind: STOP_KINDS.bridge, retryable: true,
      headline: '模型在退化复读（同一段内容反复出现）',
      hint: '重发通常会跳出；反复出现说明该轮的上下文过长，先压缩',
      detail: traceDetail(scene),
    };
  }
  if (Number(scene.withheld) > 0) {
    return {
      code: null, kind: STOP_KINDS.bridge, retryable: true,
      headline: '网页发了工具调用，但桥没能解析出来',
      hint: '原文已落 reply-log；重发一次通常能让模型换个形状',
      detail: traceDetail(scene),
    };
  }
  if (scene.thinkingOnly) {
    return {
      code: null, kind: STOP_KINDS.bridge, retryable: true,
      headline: '网页只产出了思考内容，正文为空（原因：' + scene.thinkingOnly + '）',
      hint: '重发一次；反复出现请把本轮报错贴上 issue',
      detail: traceDetail(scene),
    };
  }
  const rounds = Number(scene.continueRounds);
  const max = Number(scene.continueMax);
  if (Number.isFinite(rounds) && Number.isFinite(max) && max > 0 && rounds >= max) {
    return {
      code: null, kind: STOP_KINDS.bridge, retryable: true,
      headline: `自动续跑用完了 ${max} 轮预算`,
      hint: '这是一次保护性收束（防止无限循环），不是故障；重发即可继续',
      detail: traceDetail(scene),
    };
  }

  // ④ 正常收束。
  if (scene.endReason === 'finished' || scene.endReason == null) {
    return {
      code, kind: STOP_KINDS.ok, headline: '本轮正常结束', hint: '', retryable: null,
      detail: traceDetail(scene),
    };
  }

  // ⑤ 兜底：有收束原因但归不到上面任何一类——如实说出来。
  return {
    code, kind: STOP_KINDS.unknown,
    headline: '本轮以「' + String(scene.endReason) + '」结束（未能归因）',
    hint: '把 /__webcode/status 的 lastEndReason 与最近一份 reply-log 一并提供',
    retryable: null, detail: traceDetail(scene),
  };
}

/** deliveryTrace 的结论只透传，不重算（见文件头诚实边界 3）。 */
function traceDetail(scene) {
  const at = scene?.firstLossAt;
  if (!at) return '';
  return '交付链首个分叉层：' + at;
}
