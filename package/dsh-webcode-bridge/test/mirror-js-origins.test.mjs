// mirror-js-origins.test.mjs — 0.22.9：站点 JS 里的绝对地址必须改写成镜像同源。
//
// ## 真机症状（本轮取证）
//
// 站点 bundle 里 webpack 运行时写着 `publicPath = 'https://fe-static.deepseek.com/chat/'`。
// 二维码地址 = `publicPath + "static/qrcode.<hash>.svg"`，于是浏览器在镜像 iframe
// （源 `deepseek.localhost:8931`）里会去**真实站点**取图 —— 跨域、绕过镜像、被拦，
// 表现为「二维码不显示」。同一形态还会让所有懒加载 chunk 都绕过镜像。
//
// ## 为什么直接测 patchSiteJs（而不是起 HTTP 桩走 /__static/）
//
// `/__static/` 拒绝回环主机（既有 SSRF 防护，见 lib/loopback.js），而那条防护是
// **对的**、不该为测试放宽。判据要验的是「JS 文本里的绝对地址有没有被改写」这个
// 纯函数行为，路由层已由 mirror-charset / mirror-nonblock 覆盖。
import test from 'node:test';
import assert from 'node:assert/strict';
import { createMirror } from '../lib/mirror.js';

const quiet = { log() {}, warn() {} };

/** 造一个只用于测 patchSiteJs 的镜像实例。 */
function js(args = {}) {
  const m = createMirror({
    siteOrigin: 'https://chat.deepseek.com',
    mountPrefix: '',
    logger: quiet,
    assetOrigins: ['https://fe-static.deepseek.com', 'https://lf-flow-web-cdn.doubao.com'],
    ...args,
  });
  return m;
}

test('publicPath 与站点绝对地址被改写成镜像同源', () => {
  const m = js();
  const src = [
    'var n={};n.p="https://fe-static.deepseek.com/chat/";',
    'var SN=n.p+"static/qrcode.9cc32b1ee3.svg";',
    'var mainSite="https://chat.deepseek.com/api/v0/users/login";',
  ].join('\n');
  const out = m.patchSiteJs(src);

  assert.ok(!out.includes('"https://fe-static.deepseek.com/chat/"'),
    'publicPath 仍是真实站点绝对地址 —— 二维码与懒加载会绕过镜像去真实域取');
  assert.ok(out.includes('/__static/fe-static.deepseek.com/chat/'),
    'publicPath 未改写成镜像路径。实际：' + out.slice(0, 160));
  assert.ok(!out.includes('"https://chat.deepseek.com/api/'),
    '主站绝对地址未改写（接口会跨域）');
  assert.ok(out.includes('/__static/chat.deepseek.com/api/'),
    '主站地址未收进镜像静态前缀。实际：' + out.slice(0, 160));
});

test('协议相对形态 //host/ 也会被改写，且不产生畸形地址', () => {
  const m = js();
  const out = m.patchSiteJs('var u="//fe-static.deepseek.com/x.js";');
  assert.ok(!out.includes('"//fe-static.deepseek.com/x.js"'), '协议相对地址未改写');
  assert.ok(out.includes('/__static/fe-static.deepseek.com/x.js'),
    '协议相对地址改写结果不对：' + out);
  // 关键：改写顺序错了会得到 `https:/__static/…` 或 `https:///__static/…`。
  assert.ok(!/https:\/__static\//.test(out), '出现畸形地址 `https:/__static/…`（替换顺序错了）');
  assert.ok(!/https:\/\/\/__static\//.test(out), '出现畸形地址 `https:///__static/…`');
});

test('带协议的形态与协议相对形态同时出现时都正确', () => {
  const m = js();
  const out = m.patchSiteJs(
    'a="https://fe-static.deepseek.com/chat/";b="//fe-static.deepseek.com/x.js";');
  assert.ok(out.includes('/__static/fe-static.deepseek.com/chat/'), '带协议形态没改对');
  assert.ok(out.includes('/__static/fe-static.deepseek.com/x.js'), '协议相对形态没改对');
  assert.ok(!/https:\/__static\//.test(out), '混排时出现畸形地址');
});

test('不误伤第三方地址、普通字符串与无协议的裸主机名', () => {
  const m = js();
  const src = [
    'var s="hello world";',
    'var t="https://example.com/other";',
    'var c=1; // 注释提到 fe-static.deepseek.com 但没有协议前缀',
    'var d="api.deepseek.com/path";',
  ].join('\n');
  const out = m.patchSiteJs(src);
  assert.ok(out.includes('hello world'), '普通字符串被误改');
  assert.ok(out.includes('https://example.com/other'), '第三方绝对地址被误改（不该动）');
  assert.ok(out.includes('api.deepseek.com/path'), '无协议裸主机名被误改');
});

test('mountPrefix 非空时改写带上挂载前缀（兼容旧 /__webcode/site/<id>/ 形态）', () => {
  const m = js({ mountPrefix: '/__webcode/site/deepseek' });
  const out = m.patchSiteJs('n.p="https://fe-static.deepseek.com/chat/"');
  assert.ok(out.includes('/__webcode/site/deepseek/__static/fe-static.deepseek.com/chat/'),
    '带挂载前缀时改写路径不对：' + out);
});
