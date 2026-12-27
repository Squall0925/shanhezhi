/* 山河志 离线缓存 service worker —— 由 scripts/postbuild.mjs 自动生成，请勿手改 */
const VERSION = '57983e34ac92';
const CACHE = 'shanhezhi-' + VERSION;
// 按需资源单独一个缓存：文件名带内容哈希或按地标 id 命名，核心版本更新时不必重新下载
const LAZY = 'shanhezhi-lazy-v2';
const isLazy = (p) => /\/photos\/[^/]+\.webp$/.test(p) || /\/data\/photos\.json$/.test(p) || /\/assets\/(landmark|stageScene|quiz|ancient|modern|mini|v5)[\w.]*-/.test(p) || /\/models\/[^/]+\.glb$/.test(p);
const ASSETS = ["./","assets/app-Dd5gl6eZ.js","assets/index-CeWjHwVQ.css","assets/index-CiAJmkjx.js","assets/three-BDssNy-v.js","data/china.topo.json","data/landmarks.json","data/rivers.json","data/terrain.json","data/terrain.webp","icons/apple-touch-icon.png","icons/icon-192.png","icons/icon-512.png","icons/icon-maskable-512.png","icons/icon.svg","manifest.webmanifest"];
// 实景照片、照片索引、地标 3D 近景等懒加载资源不在此列：首次用到时由下方 fetch 处理函数写入运行时缓存

self.addEventListener('install', (event) => {
  event.waitUntil(
    caches.open(CACHE).then((cache) => cache.addAll(ASSETS)).then(() => self.skipWaiting()),
  );
});

self.addEventListener('activate', (event) => {
  event.waitUntil(
    caches.keys()
      .then((keys) => Promise.all(keys.filter((k) => k.startsWith('shanhezhi-') && k !== CACHE && k !== LAZY).map((k) => caches.delete(k))))
      .then(() => self.clients.claim()),
  );
});

self.addEventListener('fetch', (event) => {
  const req = event.request;
  if (req.method !== 'GET') return;
  const url = new URL(req.url);
  if (url.origin !== self.location.origin) return;
  // 页面：网络优先（保证能拿到新版本），离线时回退缓存
  if (req.mode === 'navigate') {
    event.respondWith(
      fetch(req).then((res) => {
        const copy = res.clone();
        caches.open(CACHE).then((c) => c.put('./', copy));
        return res;
      }).catch(() => caches.match('./', { cacheName: CACHE, ignoreVary: true }).then((r) => r || Response.error())),
    );
    return;
  }
  // 照片索引：网络优先（可能随版本更新），离线回退缓存
  if (/\/data\/photos\.json$/.test(url.pathname)) {
    event.respondWith(
      fetch(req).then((res) => {
        if (res.ok) { const copy = res.clone(); caches.open(LAZY).then((c) => c.put(req, copy)); }
        return res;
      }).catch(() => caches.match(req, { cacheName: LAZY, ignoreSearch: true, ignoreVary: true }).then((r) => r || Response.error())),
    );
    return;
  }
  // 静态资源：缓存优先。核心资源在安装时已预缓存；实景照片与懒加载分包在第一次用到时才下载并写入按需缓存
  const lazy = isLazy(url.pathname);
  const name = lazy ? LAZY : CACHE;
  event.respondWith(
    caches.match(req, { cacheName: name, ignoreSearch: true, ignoreVary: true }).then((hit) => hit || fetch(req).then((res) => {
      if (res.ok && res.status === 200) {
        const copy = res.clone();
        caches.open(name).then((c) => c.put(req, copy));
      }
      return res;
    })),
  );
});
