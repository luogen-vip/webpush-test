/**
 * Web Push 测试台 - 后端发送服务（可选）
 *
 * 作用：把手机订阅到的 endpoint 存下来，然后真正往手机推一条通知。
 * 环境：电脑 / 服务器，Node.js 18+
 *
 * 启动：
 *   npm install
 *   npm start
 *   浏览器打开 http://localhost:3000 （localhost 属于安全上下文）
 *   手机访问请使用 HTTPS 域名或内网穿透地址
 */

const http = require('http');
const fs = require('fs');
const path = require('path');
const webpush = require('web-push');

/* 与前端 index.html 中的 VAPID_PUBLIC 保持一致 */
const VAPID_PUBLIC = 'BI1ASp6N1yKfj86szERzRtBwWDgk9v2Vr1WkKeXN42QBneyZxYdcGV9UTDP-yfnkRHv5B3gdDxYB1iq1Cnkzb-E';
const VAPID_PRIVATE = 'MIGHAgEAMBMGByqGSM49AgEGCCqGSM49AwEHBG0wawIBAQQgR0e5-21f_MgNNeWRmdjtmpif3xh5OV7E1l4qMjAMJtehRANCAASNQEqejdcin4_OrMxEc0bQcFg4JPb9la9VpCnlzeNkAZ3smcWHXBlfVEwz_sn55ER7-Qd4HQ8WAdYqtQp5M2_h';

webpush.setVapidDetails('mailto:test@example.com', VAPID_PUBLIC, VAPID_PRIVATE);

const PORT = process.env.PORT || 3000;
const subs = [];
const MIME = {
  '.html': 'text/html; charset=utf-8',
  '.js': 'application/javascript; charset=utf-8',
  '.json': 'application/json; charset=utf-8',
  '.css': 'text/css; charset=utf-8'
};

function json(res, code, obj) {
  res.writeHead(code, { 'Content-Type': 'application/json; charset=utf-8' });
  res.end(JSON.stringify(obj));
}

function readBody(req) {
  return new Promise(function (resolve, reject) {
    let raw = '';
    req.on('data', function (c) { raw += c; if (raw.length > 1e6) req.destroy(); });
    req.on('end', function () {
      try { resolve(raw ? JSON.parse(raw) : {}); } catch (e) { reject(e); }
    });
    req.on('error', reject);
  });
}

const server = http.createServer(function (req, res) {
  const url = req.url.split('?')[0];

  if (url === '/api/subscribe' && req.method === 'POST') {
    readBody(req).then(function (body) {
      if (!body || !body.endpoint) { return json(res, 400, { ok: false, error: '缺少 endpoint' }); }
      const exists = subs.some(function (s) { return s.endpoint === body.endpoint; });
      if (!exists) { subs.push(body); }
      console.log('[subscribe] 当前订阅数：' + subs.length);
      json(res, 200, { ok: true, total: subs.length });
    }).catch(function (e) { json(res, 400, { ok: false, error: String(e) }); });
    return;
  }

  if (url === '/api/send' && req.method === 'POST') {
    readBody(req).then(function (body) {
      const payload = JSON.stringify({
        title: body.title || '服务器推送',
        body: body.body || '这是一条真实推送测试消息',
        url: body.url || './'
      });
      if (!subs.length) { return json(res, 400, { ok: false, error: '还没有订阅，请先在前端点订阅' }); }
      const results = [];
      const tasks = subs.map(function (sub) {
        return webpush.sendNotification(sub, payload)
          .then(function () { results.push({ ok: true }); })
          .catch(function (err) { results.push({ ok: false, status: err.statusCode, message: err.message }); });
      });
      Promise.all(tasks).then(function () {
        console.log('[send] 结果：', results);
        json(res, 200, { ok: true, results: results });
      });
    }).catch(function (e) { json(res, 400, { ok: false, error: String(e) }); });
    return;
  }

  if (url === '/api/push' && req.method === 'POST') {
    readBody(req).then(function (body) {
      if (!body.subscription) { return json(res, 400, { ok: false, error: '缺少 subscription' }); }
      const payload = JSON.stringify({
        title: body.title || '定向推送',
        body: body.body || '这是一条指定订阅的推送',
        url: body.url || './'
      });
      webpush.sendNotification(body.subscription, payload)
        .then(function () { json(res, 200, { ok: true }); })
        .catch(function (err) { json(res, 502, { ok: false, status: err.statusCode, message: err.message }); });
    }).catch(function (e) { json(res, 400, { ok: false, error: String(e) }); });
    return;
  }

  const filePath = path.join(__dirname, url === '/' ? 'index.html' : url);
  fs.readFile(filePath, function (err, data) {
    if (err) { res.writeHead(404, { 'Content-Type': 'text/plain; charset=utf-8' }); res.end('Not Found'); return; }
    res.writeHead(200, { 'Content-Type': MIME[path.extname(filePath)] || 'application/octet-stream' });
    res.end(data);
  });
});

server.listen(PORT, function () {
  console.log('服务已启动：http://localhost:' + PORT);
  console.log('手机访问请使用 HTTPS 地址或内网穿透域名');
});