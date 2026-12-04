// mirror-nonblock.test.mjs — 0.22.9：镜像出画面不得被驱动阻塞。
//
// ## 真机症状（本轮取证）
//
// `glm.localhost:8931` 连接建立、请求已发出，**15 秒 0 字节响应**（curl 直接超时）；
// 同一时刻 deepseek（挂在 127.0.0.1 根上、已有缓存）能出画面。9 个站点里只有 1 个
// 能打开——用户报的「网页打不开」就是它。
//
// ## 根因
//
// 主镜像分支在转发前 `await cachedProfileCookies()` 与 `await getUserAgent()`，
// 两者都落到驱动上。驱动没为该站点起过浏览器时触发 Chromium 冷启动（1.5–4s，
// 卡住时更久）。而这两个值只决定「能否以登录态访问」，**不决定页面能不能打开**。
//
// ## 判据
//
// 桩一个 10 秒才回的驱动，页面首字节必须在 3 秒内返回，且正文完整。
import test from 'node:test';
import assert from 'node:assert/strict';
import http from 'node:http';
import { performance } from 'node:perf_hooks';
import { createMirror } from '../lib/mirror.js';

/** 起一个桩上游，返回 { origin, close }。 */
async function stub(handler) {
  const s = http.createServer(handler);
  await new Promise(r => s.listen(0, '127.0.0.1', r));
  return { origin: `http://127.0.0.1:${s.address().port}`, close: () => new Promise(r => s.close(r)) };
}

test('镜像：慢驱动（10s）不得阻塞页面出画面', async () => {
  const PAGE = '<!doctype html><html><head><title>t</title></head><body><h1>OPENED</h1></body></html>';
  const up = await stub((_q, res) => {
    res.writeHead(200, { 'content-type': 'text/html; charset=utf-8' });
    res.end(PAGE);
  });
  const SLOW = 10_000;
  const quiet = { log() {}, warn() {} };
  const mirror = createMirror({
    siteOrigin: up.origin, mountPrefix: '', logger: quiet,
    getCookies: () => new Promise(r => setTimeout(() => r([{ name: 'sid', value: 'x' }]), SLOW)),
    getUserAgent: () => new Promise(r => setTimeout(() => r('slow-ua'), SLOW)),
  });
  const front = http.createServer((req, res) => {
    const u = new URL(req.url, 'http://x');
    mirror.handle(req, res, u.pathname, u.search).catch(() => { try { res.end(); } catch {} });
  });
  await new Promise(r => front.listen(0, '127.0.0.1', r));
  const base = `http://127.0.0.1:${front.address().port}`;

  try {
    const t0 = performance.now();
    const r = await fetch(base + '/');
    const ttfb = performance.now() - t0;
    const body = await r.text();

    assert.equal(r.status, 200, '页面未打开（HTTP ' + r.status + '）');
    assert.ok(body.includes('OPENED'), '页面正文不完整');
    assert.ok(ttfb < 3000,
      `页面首字节被慢驱动拖住（实测 ${Math.round(ttfb)}ms）—— 修复前这里会等满 ${SLOW}ms，`
      + '真机表现就是「网页打不开」');
  } finally {
    await new Promise(r => front.close(r));
    await up.close();
  }
});

test('镜像：驱动正常时 cookie 与 UA 仍然照常带上（修慢不能改行为）', async () => {
  let seen = null;
  const up = await stub((req, res) => {
    seen = { cookie: req.headers.cookie || '', ua: req.headers['user-agent'] || '' };
    res.writeHead(200, { 'content-type': 'text/html; charset=utf-8' });
    res.end('<html><body>ok</body></html>');
  });
  const quiet = { log() {}, warn() {} };
  const mirror = createMirror({
    siteOrigin: up.origin, mountPrefix: '', logger: quiet,
    getCookies: async () => [{ name: 'sid', value: 'abc' }],
    getUserAgent: async () => 'Mozilla/5.0 (fast-ua)',
  });
  const front = http.createServer((req, res) => {
    const u = new URL(req.url, 'http://x');
    mirror.handle(req, res, u.pathname, u.search).catch(() => { try { res.end(); } catch {} });
  });
  await new Promise(r => front.listen(0, '127.0.0.1', r));
  const base = `http://127.0.0.1:${front.address().port}`;

  try {
    await fetch(base + '/');
    assert.ok((seen?.cookie || '').includes('sid=abc'),
      '驱动正常时 profile cookie 未带上（合并链被改坏了）');
    assert.ok((seen?.ua || '').includes('fast-ua'),
      '驱动正常时驱动 UA 未带上');
  } finally {
    await new Promise(r => front.close(r));
    await up.close();
  }
});
