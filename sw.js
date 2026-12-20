// Cache-first service worker: lets the app open and show saved games with no internet.
const CACHE = "chess-analyzer-v3";
const KEEP = [CACHE, "stockfish-js"]; // "stockfish-js" is the engine cache used by index.html
const CORE = ["./", "./index.html", "https://cdn.jsdelivr.net/npm/chess.js@1.0.0/+esm"];
const LIVE = ["lichess.org", "api.chess.com"]; // live game data is never cached

self.addEventListener("install", (e) => {
  e.waitUntil(caches.open(CACHE).then((c) => Promise.all(CORE.map((u) => c.add(u).catch(() => {})))).then(() => self.skipWaiting()));
});

self.addEventListener("activate", (e) => {
  e.waitUntil(caches.keys().then((ks) => Promise.all(ks.filter((k) => !KEEP.includes(k)).map((k) => caches.delete(k)))).then(() => self.clients.claim()));
});

self.addEventListener("fetch", (e) => {
  const req = e.request, url = new URL(req.url);
  if (req.method !== "GET" || LIVE.includes(url.hostname) || url.href.includes("stockfish")) return;
  e.respondWith((async () => {
    const c = await caches.open(CACHE);
    const hit = await c.match(req, { ignoreSearch: true });
    const net = fetch(req).then((res) => { if (res.ok || res.type === "opaque") c.put(req, res.clone()); return res; }).catch(() => null);
    if (hit) { e.waitUntil(net); return hit; }           // cache first, refreshed quietly in the background
    const res = await net; if (res) return res;
    if (req.mode === "navigate") return (await c.match("./index.html")) || (await c.match("./")) || Response.error();
    return Response.error();
  })());
});
