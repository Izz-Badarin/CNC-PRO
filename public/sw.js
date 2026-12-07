/* CNC Cabinet Designer Pro — offline service worker v18
   v18: keeps the application tab row visible while the project toolbar auto-hides.
   v12: small nesting groups explore remnant-focused randomized layouts.
   v11: Nesting candidates include the largest verified rectangular remnant.
   v10: long panels fit without consuming part clearance at the sheet edge.
   v9: quantity controls edit existing nesting parts using cut-list overrides.
   v8: refreshes the Nesting tab with visible quantity controls for saved panels.
   v7: refreshes cached application code so legacy default-material nesting
       groups are merged with the active project plywood.
   v6: refreshes cached application code so offline installs pick up current fixes.
   v5: cache cleanup is scoped to CNC-PRO caches only (never deletes other
       apps' caches on a shared origin). Previous notes:
   v4: cache-name bump (BOM hinge double-count fix + kitchen drawer settings).
   Robust offline for plane mode: cache-first, navigation fallback, background sync safe.
   Works when served via http(s) — file:// can't use SW, but single-file build works there without SW.
*/
const CACHE = "cnc-cabinet-designer-v18";
const PRECACHE = ["./", "./index.html", "./manifest.webmanifest", "./icon.svg"];

self.addEventListener("install", (event) => {
  event.waitUntil(
    caches
      .open(CACHE)
      .then((cache) => cache.addAll(PRECACHE).catch(() => cache.addAll(["./", "./index.html"])))
      .then(() => self.skipWaiting())
  );
});

self.addEventListener("activate", (event) => {
  event.waitUntil(
    caches
      .keys()
      .then((keys) =>
        Promise.all(
          // delete ONLY this app's obsolete caches — a shared origin (e.g. a
          // shop server hosting several tools) must keep its other caches
          keys.filter((k) => k !== CACHE && k.startsWith("cnc-")).map((k) => caches.delete(k))
        )
      )
      .then(() => self.clients.claim())
  );
});

self.addEventListener("fetch", (event) => {
  const req = event.request;
  if (req.method !== "GET") return;
  const url = new URL(req.url);
  // Only handle same-origin
  if (url.origin !== location.origin) return;

  // Navigation: try network first, fallback to cache index.html (SPA)
  if (req.mode === "navigate") {
    event.respondWith(
      fetch(req)
        .then((res) => {
          const copy = res.clone();
          caches.open(CACHE).then((c) => c.put(req, copy)).catch(() => {});
          return res;
        })
        .catch(() => caches.match("./index.html").then((c) => c || caches.match("./")))
    );
    return;
  }

  // Assets: cache-first, then network, then cache put
  event.respondWith(
    caches.match(req).then((cached) => {
      if (cached) {
        // stale-while-revalidate
        event.waitUntil(
          fetch(req)
            .then((res) => {
              if (res.ok) caches.open(CACHE).then((c) => c.put(req, res.clone())).catch(() => {});
            })
            .catch(() => {})
        );
        return cached;
      }
      return fetch(req)
        .then((res) => {
          if (res.ok) {
            const copy = res.clone();
            caches.open(CACHE).then((cache) => cache.put(req, copy)).catch(() => {});
          }
          return res;
        })
        .catch(() => {
          // offline fallback for images etc
          if (req.destination === "image") return caches.match("./icon.svg");
          return Response.error();
        });
    })
  );
});

// Allow client to trigger skipWaiting
self.addEventListener("message", (event) => {
  if (event.data && event.data.type === "SKIP_WAITING") self.skipWaiting();
});
