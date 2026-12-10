/* Web Push 测试台 - Service Worker */

self.addEventListener('install', function(event){
  self.skipWaiting();
});

self.addEventListener('activate', function(event){
  event.waitUntil(self.clients.claim());
});

/* 收到服务器推送 */
self.addEventListener('push', function(event){
  var data = { title: '收到推送', body: '这是一条来自服务器的推送消息' };

  if (event.data) {
    try {
      var parsed = event.data.json();
      data.title = parsed.title || data.title;
      data.body = parsed.body || data.body;
      if (parsed.url) { data.url = parsed.url; }
    } catch (e) {
      data.body = event.data.text();
    }
  }

  event.waitUntil(
    self.registration.showNotification(data.title, {
      body: data.body,
      tag: 'push-' + Date.now(),
      renotify: true,
      data: { url: data.url || './' }
    })
  );
});

/* 点击通知：优先聚焦已打开的页面，否则新开 */
self.addEventListener('notificationclick', function(event){
  event.notification.close();
  var target = (event.notification.data && event.notification.data.url) || './';

  event.waitUntil(
    self.clients.matchAll({ type: 'window', includeUncontrolled: true }).then(function(list){
      for (var i = 0; i < list.length; i++) {
        var client = list[i];
        if (client.url.indexOf(self.location.origin) === 0 && 'focus' in client) {
          return client.focus();
        }
      }
      if (self.clients.openWindow) {
        return self.clients.openWindow(target);
      }
    })
  );
});

/* 页面通过 postMessage 让 SW 弹一条本地通知（模拟推送） */
self.addEventListener('message', function(event){
  var d = event.data || {};
  if (d.type === 'show-notification') {
    self.registration.showNotification(d.title || '本地模拟通知', {
      body: d.body || '这是由 Service Worker 弹出的通知',
      tag: 'local-' + Date.now(),
      renotify: true,
      data: { url: './' }
    });
  }
});