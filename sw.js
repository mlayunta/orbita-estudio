const CACHE = "orbita-studio-v9";
const ASSETS = ["./", "index.html", "manifest.json", "icon.svg"];

self.addEventListener("install", (e) => {
  e.waitUntil((async () => {
    const c = await caches.open(CACHE);
    for (const u of ASSETS) {
      try { await c.add(new Request(u, { cache: "reload" })); } catch (err) { /* falta algún archivo: no aborta */ }
    }
    self.skipWaiting();
  })());
});

self.addEventListener("activate", (e) => {
  e.waitUntil((async () => {
    const keys = await caches.keys();
    await Promise.all(keys.filter((k) => k !== CACHE).map((k) => caches.delete(k)));
    self.clients.claim();
  })());
});

/* solo peticiones GET http/https del propio origen: nada de chrome-extension:// ni data: */
function cacheable(req) {
  if (!req || req.method !== "GET") return false;
  try {
    const u = new URL(req.url);
    return (u.protocol === "http:" || u.protocol === "https:") && u.origin === self.location.origin;
  } catch (e) { return false; }
}

self.addEventListener("fetch", (e) => {
  const req = e.request;
  if (!cacheable(req)) return;                 /* la extensión queda fuera: adiós al error */
  e.respondWith(
    fetch(req).then((res) => {
      if (res && res.status === 200 && res.type === "basic") {
        const copy = res.clone();
        caches.open(CACHE).then((c) => c.put(req, copy)).catch(() => {});
      }
      return res;
    }).catch(async () => {                       /* sin conexión: usamos la copia guardada */
      const c = await caches.open(CACHE);
      const hit = await c.match(req);
      if (hit) return hit;
      const isNav = req.mode === "navigate" || req.destination === "document";
      return isNav ? (await c.match("index.html")) || Response.error() : Response.error();
    })
  );
});
