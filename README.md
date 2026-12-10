# Web Push 测试台

用来验证一件事：**你的浏览器 / WebView 到底支不支持 Web Push，通知能不能弹出来，点通知能不能回到网页。**

## 目录说明

| 文件 | 作用 |
| --- | --- |
| `index.html` | 前端测试页：能力自检、申请权限、订阅、弹本地通知 |
| `sw.js` | Service Worker：接收推送、点击通知后唤起页面 |
| `manifest.json` | 站点清单，让系统识别成一个可安装网页应用 |
| `server.js` | 可选后端：真正从服务器往手机推一条通知 |
| `package.json` | 后端依赖（web-push） |

## 一、只测前端能力（最省事）

把 `index.html`、`sw.js`、`manifest.json` 三个文件放到**任意 HTTPS 静态托管**上（GitHub Pages、Cloudflare Pages、自己的服务器都行），用手机浏览器或你的 WebView 打开。

注意：`file://` 本地文件打开不行，Service Worker 必须 https 或 localhost。

测试步骤：

1. 看「能力自检」，Service Worker / PushManager / Notification 三项是否都支持。
2. 点 ① 申请通知权限，选允许。
3. 点 ② 订阅，成功会打印 endpoint，说明内核真的连上了推送服务。
4. 点「弹一条本地通知」，退到后台，看通知栏是否出现。
5. **点那条通知**，看能否拉起本页面 —— 这一步就是你要验证的「点通知打开网页」。

只做这五步，不需要后端。

## 二、要收真实服务器推送（需要后端）

```bash
npm install
npm start
```

然后：

- 电脑打开 `http://localhost:3000`，订阅一次；
- 手机用 HTTPS 地址打开同一个站点，也订阅一次；
- 发送推送：

```bash
curl -X POST http://localhost:3000/api/send \
  -H "Content-Type: application/json" \
  -d '{"title":"测试推送","body":"这条是真的从服务器发出来的"}'
```

接口说明：

- `POST /api/subscribe`：上报订阅，body 直接传订阅 JSON
- `POST /api/send`：给所有已保存订阅群发
- `POST /api/push`：给指定 `subscription` 单发

## 三、VAPID 密钥

前后端共用同一对密钥，已经写在代码里：

- 公钥（前端 `index.html` 与后端 `server.js` 都要一致）
- 私钥只在 `server.js` 使用

如果要换新的一对：

```bash
node -e "const {generateKeyPairSync}=require('crypto');const k=generateKeyPairSync('ec',{namedCurve:'prime256v1'});console.log(k)"
```

或直接 `npx web-push generate-vapid-keys`。

## 四、常见的坑

- **必须是 HTTPS**，`file://` 和普通 `http://` 都不行（`localhost` 例外）。
- 安卓 Chrome 不允许 `new Notification()`，必须通过 **Service Worker 的 `showNotification`** 才弹得出来，本页已经按这个方式写。
- 通知权限一旦选了「拒绝」，页面无法再弹框，只能去系统设置里手动改。
- 各厂商的电池优化、后台限制会拦截后台推送，代码正确也可能收不到，属于系统管控。
- 自制 WebView 往往默认不启用 Service Worker 与 Push，前端自检里会直接显示「不支持」。