/* 山河志 离线缓存 service worker —— 由 scripts/postbuild.mjs 自动生成，请勿手改 */
const VERSION = 'a42f2e5b1f34';
const CACHE = 'shanhezhi-' + VERSION;
// 按需资源单独一个缓存：文件名带内容哈希或按地标 id 命名，核心版本更新时不必重新下载
const LAZY = 'shanhezhi-lazy-v2';
const isLazy = (p) => /\/photos\/[^/]+\.webp$/.test(p) || /\/data\/photos\.json$/.test(p) || /\/assets\/(landmark|stageScene|quiz|ancient|modern|mini|v5)[\w.]*-/.test(p) || /\/models\/[^/]+\.glb$/.test(p);
const ASSETS = ["./","assets/app-t1V5HsWJ.js","assets/index-CkR5h0et.js","assets/index-SSWOhM2d.css","assets/three-BDssNy-v.js","data/china.topo.json","data/landmarks.json","data/rivers.json","data/terrain.json","data/terrain.webp","icons/apple-touch-icon.png","icons/icon-192.png","icons/icon-512.png","icons/icon-maskable-512.png","icons/icon.svg","manifest.webmanifest"];
// 实景照片、照片索引、地标 3D 近景等懒加载资源不在此列：首次用到时由下方 fetch 处理函数写入运行时缓存

// —— 以下三项只是清单，不会预先下载任何东西：升级时用来识别还在跑旧代码的页面、清理按需缓存里的过期文件 ——
// 本版本首页引用的入口脚本
const ENTRY = "assets/index-CkR5h0et.js";
// 本版本的懒加载分包（文件名带内容哈希）
const LAZY_ASSETS = ["assets/landmarkStage-CAHCes0T.js","assets/landmarkStage-utdaXwfm.css","assets/quiz-BBD3riHD.js","assets/v52Ancient-CVBJEEIZ.js","assets/v52Heritage-jSsR51Fs.js","assets/v52Modern-1aOarOAJ.js","assets/v52Nature-RppFwMg3.js","assets/v53CentralSouthHeritage-Ba_WKhzF.js","assets/v53EastHeritage-CwrD8iPo.js","assets/v53IslandTaiwan-CGe8cvSq.js","assets/v53NorthEastNature-TOXR7fnV.js","assets/v53NorthHeritage-4nyFypXj.js","assets/v53PlateauLakes-BTth33P-.js","assets/v53SacredMountains-D4dryjQy.js","assets/v53SouthwestNature-oPKVVHM4.js","assets/v53WestSilkRoad-BaixEbkM.js","assets/v5Gltf-DawtfQ16.js","assets/v5Grottoes-CcxAX_-S.js","assets/v5Heritage-CBiHX630.js","assets/v5Imperial-BB6LlUKW.js","assets/v5Kit-DStQOzF1.js","assets/v5Modern-CHK6-QFt.js"];
// 高精石雕模型（文件名不带哈希）→ 内容 SHA-256 的前 16 位
const MODELS = {"models/dazu-buddha.glb":"cd4c393efe6f855f","models/emeishan-puxian.glb":"3f5531351cbf13b5","models/leshan-buddha.glb":"de2cc8eae5719b0d","models/longmen-buddha.glb":"4cb1690f2dfbbf17","models/putuoshan-guanyin.glb":"89588529f37f4f0d","models/tiantan-dafo.glb":"f80575bb6ffd1d8f","models/yungang-buddha.glb":"54376cbf96b760f3"};
const BASE = new URL('./', self.location).pathname;
const shell = () => caches.match('./', { cacheName: CACHE, ignoreVary: true });

self.addEventListener('install', (event) => {
  event.waitUntil(
    caches.open(CACHE)
      // cache: 'no-cache' = 跳过浏览器 HTTP 缓存向服务器重新验证（没变只回 304，不重复下载）。
      // 否则首页、data/*.json 这些文件名不带哈希的资源可能从 HTTP 缓存里拿到旧内容，并被固化进新版本的缓存
      .then((cache) => cache.addAll(ASSETS.map((u) => new Request(u, { cache: 'no-cache' }))))
      .then(() => self.skipWaiting()),
  );
});

// 清理按需缓存：旧版本留下的懒加载分包（新页面不会再引用）、内容已变或已下线的 GLB。实景照片不动
async function pruneLazy() {
  const cache = await caches.open(LAZY);
  for (const req of await cache.keys()) {
    const rel = new URL(req.url).pathname.slice(BASE.length);
    if (rel.startsWith('assets/')) {
      if (!LAZY_ASSETS.includes(rel)) await cache.delete(req);
      continue;
    }
    if (!/^models\/[^/]+\.glb$/.test(rel)) continue;
    let keep = false;
    try {
      const res = MODELS[rel] && (await cache.match(req));
      if (res) {
        const digest = new Uint8Array(await crypto.subtle.digest('SHA-256', await res.arrayBuffer()));
        keep = Array.from(digest.subarray(0, 8), (b) => b.toString(16).padStart(2, '0')).join('') === MODELS[rel];
      }
    } catch (err) {
      keep = !!MODELS[rel]; // 算不了哈希（极旧的浏览器）就保留仍在使用的模型
    }
    if (!keep) await cache.delete(req);
  }
}

self.addEventListener('activate', (event) => {
  event.waitUntil((async () => {
    const old = (await caches.keys()).filter((k) => k.startsWith('shanhezhi-') && k !== CACHE && k !== LAZY);
    // 旧版本缓存里的 './' 是页面最近一次拿到的首页。它引用的入口脚本不是本版本的，说明打开着的页面还在跑旧代码
    //（长期挂在后台的主屏幕应用 / 浏览器 HTTP 缓存给出的旧首页）：旧代码要的懒加载分包在服务器上已经不存在，必须刷新
    let stale = false;
    for (const k of old) {
      try {
        const res = await caches.match('./', { cacheName: k, ignoreVary: true });
        if (res && !(await res.text()).includes(ENTRY)) stale = true;
      } catch (err) { /* 读不到就当作不是旧页面 */ }
    }
    await Promise.all(old.map((k) => caches.delete(k)));
    await pruneLazy().catch(() => {});
    await self.clients.claim();
    if (stale) {
      for (const client of await self.clients.matchAll({ type: 'window' })) {
        // 不等待 navigate() 完成：这次导航要经过本 service worker，而它要等 activate 结束才开始处理请求，等待会互相卡死。
        // 去掉 # 片段，避免被当成页内跳转而不刷新；不支持 navigate() 的浏览器改为通知页面自己刷新（见 src/main.ts）
        const ask = () => client.postMessage('shanhezhi-reload');
        try { client.navigate(client.url.split('#')[0]).catch(ask); } catch (err) { ask(); }
      }
    }
  })());
});

self.addEventListener('fetch', (event) => {
  const req = event.request;
  if (req.method !== 'GET') return;
  const url = new URL(req.url);
  if (url.origin !== self.location.origin) return;
  // 首页：网络优先，并跳过浏览器 HTTP 缓存向服务器重新验证（保证发布后马上拿到新版本）；离线或服务器出错时回退缓存。
  // 只有成功拿到的首页才写入缓存（错误页、其他页面的导航都不能覆盖离线首页）
  if (req.mode === 'navigate' && (url.pathname === BASE || url.pathname === BASE + 'index.html')) {
    event.respondWith(
      fetch(req, { cache: 'no-cache' }).catch(() => fetch(req)).then((res) => {
        if (res.ok) {
          const copy = res.clone();
          caches.open(CACHE).then((c) => c.put('./', copy));
          return res;
        }
        return res.status >= 500 ? shell().then((r) => r || res) : res;
      }, () => shell().then((r) => r || Response.error())),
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
  // GLB 的文件名不带内容哈希：下载时跳过浏览器 HTTP 缓存向服务器重新验证，否则内容更新后（旧文件已被 pruneLazy 清出按需缓存）
  // 又会从 HTTP 缓存里拿回旧文件并再次存下来
  const net = () => (/\.glb$/.test(url.pathname) ? fetch(req, { cache: 'no-cache' }) : fetch(req));
  event.respondWith(
    caches.match(req, { cacheName: name, ignoreSearch: true, ignoreVary: true }).then((hit) => hit || net().then((res) => {
      if (res.ok && res.status === 200) {
        const copy = res.clone();
        caches.open(name).then((c) => c.put(req, copy));
      }
      return res;
    })),
  );
});
