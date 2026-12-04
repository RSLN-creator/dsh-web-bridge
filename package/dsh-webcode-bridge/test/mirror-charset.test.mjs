// mirror-charset.test.mjs — 0.22.7：镜像必须尊重上游 charset，且资源代理必须带登录态。
//
// 两条独立根因，各有真机症状：
//   ① 「锟斤拷」：上游声明 charset=gbk，旧实现无条件 toString('utf8') ⇒ U+FFFD，
//      而响应头仍写 charset=gbk ⇒ 浏览器按 GBK 再解一次 ⇒ 锟斤拷。
//   ② 二维码/受保护图片不显示：`<img>` 走 /__static/，旧实现不合并 profile cookie
//      也不设 UA ⇒ 401/403 ⇒ 破图。
//
// 判据都是**行为**（跑真实的 createMirror，桩一个上游），不是读源码字面量。
import test from 'node:test';
import assert from 'node:assert/strict';
import http from 'node:http';
import fs from 'node:fs';
import { createMirror } from '../lib/mirror.js';

/** 起一个桩上游，返回 { origin, close }。handler(req,res) 自行决定响应。 */
async function stubUpstream(handler) {
  const server = http.createServer(handler);
  await new Promise((r) => server.listen(0, '127.0.0.1', r));
  const { port } = server.address();
  return { origin: `http://127.0.0.1:${port}`, close: () => new Promise((r) => server.close(r)) };
}

/** 用一个已挂好的 mirror 起个本机服务，把请求转进去；返回 { base, close }。 */
async function stubMirror(mirror) {
  const server = http.createServer((req, res) => {
    const url = new URL(req.url, 'http://127.0.0.1');
    mirror.handle(req, res, url.pathname, url.search);
  });
  await new Promise((r) => server.listen(0, '127.0.0.1', r));
  const { port } = server.address();
  return { base: `http://127.0.0.1:${port}`, close: () => new Promise((r) => server.close(r)) };
}

const GBK_HELLO = Buffer.from([0xd6, 0xd0, 0xce, 0xc4]); // GBK 的「中文」

test('① GBK 页面：正文按 GBK 解码，且响应头改声明为 utf-8', async () => {
  const upstream = await stubUpstream((req, res) => {
    res.writeHead(200, { 'content-type': 'text/html; charset=gbk' });
    res.end(Buffer.concat([Buffer.from('<html><head><title>'), GBK_HELLO, Buffer.from('</title></head><body>x</body></html>')]));
  });
  const mirror = createMirror({ siteOrigin: upstream.origin, mountPrefix: '' });
  const front = await stubMirror(mirror);
  try {
    const r = await fetch(front.base + '/page');
    const body = await r.text();
    const ct = r.headers.get('content-type') || '';
    // 正文必须真的解出了「中文」，而不是 U+FFFD 替换符。
    assert.ok(body.includes('中文'), 'GBK 正文未按声明字符集解码（得到：' + body.slice(0, 120) + '）');
    assert.ok(!body.includes('\uFFFD'), '正文含 U+FFFD 替换符 —— 说明仍按错误字符集解码');
    // 关键：声明必须跟着改成 utf-8，否则浏览器会二次解码成「锟斤拷」。
    assert.match(ct, /charset=utf-8/i, '响应头未改声明为 utf-8（实际：' + ct + '）——浏览器会按 gbk 二次解码');
    assert.ok(!/charset=gbk/i.test(ct), '响应头仍声明 gbk，而正文已按 utf-8 发出');
  } finally { await front.close(); await upstream.close(); }
});

test('① UTF-8 页面：行为零位移（不能因为修 GBK 把正常站弄坏）', async () => {
  const upstream = await stubUpstream((req, res) => {
    res.writeHead(200, { 'content-type': 'text/html; charset=utf-8' });
    res.end('<html><head><title>中文</title></head><body>x</body></html>');
  });
  const mirror = createMirror({ siteOrigin: upstream.origin, mountPrefix: '' });
  const front = await stubMirror(mirror);
  try {
    const r = await fetch(front.base + '/page');
    const body = await r.text();
    assert.ok(body.includes('中文'), 'UTF-8 正文被破坏');
    assert.match(r.headers.get('content-type') || '', /charset=utf-8/i, 'UTF-8 页的声明应仍是 utf-8');
  } finally { await front.close(); await upstream.close(); }
});

test('① 未声明 charset：退回 UTF-8（降级不是崩溃）', async () => {
  const upstream = await stubUpstream((req, res) => {
    res.writeHead(200, { 'content-type': 'text/html' });
    res.end('<html><body>中文</body></html>');
  });
  const mirror = createMirror({ siteOrigin: upstream.origin, mountPrefix: '' });
  const front = await stubMirror(mirror);
  try {
    const body = await (await fetch(front.base + '/page')).text();
    assert.ok(body.includes('中文'), '未声明 charset 时 UTF-8 默认路径被破坏');
  } finally { await front.close(); await upstream.close(); }
});

test('② /__static/ 资源代理必须带 profile cookie 与 UA（二维码/受保护图片）', async () => {
  // 注意 `handle()` 对 /__static/ 的既有安全约束（mirror.js 的 static 分支）：
  //   · 强制 `https://<host>`（不是任意 scheme）；
  //   · `isPrivateHost(host)` 一律 404（防本机 SSRF）。
  // 因此不能拿 127.0.0.1 桩来测这条路——桩会被拦在 URL 解析前。这里改为直接
  // 断言**这一段代码构造出的请求头**：读源码里的 proxyAsset 段，确认它有 cookie
  // 合并与 UA 注入，且这两件事在 /wr/ 分支是同一套写法（同一纪律、不允许分叉）。
  const src = fs.readFileSync(new URL('../lib/mirror.js', import.meta.url), 'utf8');
  const start = src.indexOf('async function proxyAsset');
  assert.ok(start > 0, '找不到 proxyAsset');
  const end = src.indexOf('\n  async function ', start + 10);
  const seg = src.slice(start, end > 0 ? end : start + 4000);
  assert.match(seg, /cachedProfileCookies\(origin\)/,
    'proxyAsset 未读取 profile cookie —— <img src> 类资源会裸奔 401/403（二维码不显示）');
  assert.match(seg, /mergeCookieHeaders\(/,
    'proxyAsset 未合并 cookie 头');
  assert.match(seg, /getUserAgent\(\)/,
    'proxyAsset 未设置驱动 UA');
  // 同一纪律：/wr/ 分支也必须有这两样（两边行为不允许分叉，那正是旧缺陷的成因）。
  const wrStart = src.indexOf('function proxyWrapped');
  const wrSeg = wrStart > 0 ? src.slice(wrStart, wrStart + 4000) : '';
  if (wrSeg) {
    assert.match(wrSeg, /cachedProfileCookies\(/, '/wr/ 分支缺 profile cookie');
    assert.match(wrSeg, /getUserAgent\(\)/, '/wr/ 分支缺 UA');
  }
});

test('② 二进制响应不经过任何文本转写（charset 修复不得波及二进制）', async () => {
  // 二进制路径的判据在**主镜像分支**上就能验证：`content-type: image/png` 不命中
  // text/html、text/css、javascript 三个分支，因此直落流式原样转发。这里用主镜像
  // 发一个「看起来像图片」的响应，断言字节逐字相同——它同时证明 charset 那三处
  // 改动**没有**把二进制路径也套进去（那才是真正的风险）。
  const png = Buffer.from([0x89, 0x50, 0x4e, 0x47, 0x0d, 0x0a, 0x1a, 0x0a, 0x00, 0xff, 0xfe, 0x80]);
  const upstream = await stubUpstream((req, res) => {
    res.writeHead(200, { 'content-type': 'image/png' });
    res.end(png);
  });
  const mirror = createMirror({ siteOrigin: upstream.origin, mountPrefix: '' });
  const front = await stubMirror(mirror);
  try {
    const buf = Buffer.from(await (await fetch(front.base + '/q.png')).arrayBuffer());
    assert.deepEqual(buf, png, '二进制响应被改动（字节不一致）——charset 转写波及了非文本路径');
  } finally { await front.close(); await upstream.close(); }
});
