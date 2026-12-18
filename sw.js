/* Офлайн-кэш квеста.
   Есть интернет — всегда берём свежую версию с сайта (и обновляем копию).
   Нет интернета — отдаём сохранённую копию, чтобы квест работал в холле без сети. */
const CACHE = "imi-quest-v47";
const ASSETS = [
  "./", "index.html", "css/style.css",
  "js/schools.js", "js/config.js", "js/maps.js", "js/tasks.js", "js/app.js",
  "js/vendor/katex/katex.min.js", "js/vendor/katex/auto-render.min.js", "js/vendor/katex/katex.min.css",
  "img/logo-imi.webp", "img/logo-mpgu.webp", "img/cover.webp", "img/map-archipelago.webp",
  "img/island-math.webp", "img/island-informatics.webp", "img/island-logic.webp", "img/summit.webp", "img/summit-wide.webp", "img/cover-wide.webp","img/heroes/pi.webp","img/heroes/inf.webp","img/heroes/tri.webp","img/heroes/braces.webp","img/heroes/cursor.webp","img/heroes/robot.webp","img/heroes/ask.webp","img/heroes/knight.webp","img/heroes/bulb.webp","img/avatars/mpguimi.webp","img/avatars/mathmpgu.webp","img/avatars/studsovet.webp","img/avatars/stemsemya.webp","img/avatars/mathsoccer.webp"
];
self.addEventListener("install", e => {
  e.waitUntil(caches.open(CACHE).then(c => c.addAll(ASSETS.map(u => new Request(u, {cache: "reload"})))).then(() => self.skipWaiting()));
});
self.addEventListener("activate", e => {
  e.waitUntil(caches.keys().then(ks => Promise.all(ks.filter(k => k !== CACHE).map(k => caches.delete(k)))).then(() => self.clients.claim()));
});
self.addEventListener("fetch", e => {
  if (e.request.method !== "GET" || new URL(e.request.url).origin !== location.origin) return;
  e.respondWith((async () => {
    const c = await caches.open(CACHE);
    try {
      const r = await fetch(e.request, {cache: "no-cache"});   // сверяемся с сервером (быстро, по ETag)
      if (r.ok) c.put(e.request, r.clone());
      return r;
    } catch (err) {
      return (await c.match(e.request)) || (await c.match(e.request, {ignoreSearch: true})) || (await c.match("index.html")) || Response.error();
    }
  })());
});
