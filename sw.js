/* Офлайн-кэш: после первого открытия сайт работает даже без интернета в холле */
const CACHE = "imi-quest-v12";
const ASSETS = [
  "./", "index.html", "css/style.css",
  "js/config.js", "js/maps.js", "js/tasks.js", "js/app.js",
  "img/logo-imi.webp", "img/logo-mpgu.webp", "img/cover.webp", "img/map-archipelago.webp",
  "img/island-math.webp", "img/island-informatics.webp", "img/island-logic.webp", "img/summit.webp"
];
self.addEventListener("install", e => { e.waitUntil(caches.open(CACHE).then(c => c.addAll(ASSETS)).then(() => self.skipWaiting())); });
self.addEventListener("activate", e => {
  e.waitUntil(caches.keys().then(ks => Promise.all(ks.filter(k => k !== CACHE).map(k => caches.delete(k)))).then(() => self.clients.claim()));
});
/* Сначала отдаём из кэша (быстро), параллельно обновляем кэш из сети */
self.addEventListener("fetch", e => {
  if (e.request.method !== "GET" || new URL(e.request.url).origin !== location.origin) return;
  e.respondWith(caches.open(CACHE).then(async c => {
    const hit = await c.match(e.request);
    const net = fetch(e.request).then(r => { if (r.ok) c.put(e.request, r.clone()); return r; }).catch(() => hit);
    return hit || net;
  }));
});
