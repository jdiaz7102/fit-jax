/* JaxFit service worker: offline app shell + notifications. No data leaves the device. */
const VERSION = "fitjax-v26";
// Works at the domain root or under a sub-path (e.g. GitHub Pages /fit-jax/):
// the base comes from the scope the app registered this worker with.
const BASE = new URL(self.registration.scope).pathname.replace(/\/+$/, "");
// Progress photos and the goal physique photo live in IndexedDB, not at a URL, so they are never cached here.
const SHELL = ["/", "/day/", "/workouts/", "/progress/", "/settings/", "/more/", "/measures/", "/streak/", "/water/", "/word/", "/night/", "/pray/", "/posture/", "/checkin/", "/manifest.webmanifest", "/icons/icon-192.png", "/icons/apple-touch-icon.png", "/icons/logo.svg"].map((p) => BASE + p);

self.addEventListener("install", (event) => {
  event.waitUntil(
    caches
      .open(VERSION)
      .then((c) => Promise.allSettled(SHELL.map((u) => c.add(new Request(u, { cache: "reload" })))))
      .then(() => self.skipWaiting()),
  );
});

self.addEventListener("activate", (event) => {
  event.waitUntil(
    caches
      .keys()
      .then((keys) => Promise.all(keys.filter((k) => k !== VERSION).map((k) => caches.delete(k))))
      .then(() => self.clients.claim()),
  );
});

self.addEventListener("fetch", (event) => {
  const req = event.request;
  if (req.method !== "GET") return;
  const url = new URL(req.url);
  if (url.origin !== self.location.origin) return; // never cache third-party (e.g. video embeds)

  if (req.mode === "navigate") {
    // Network first for pages, fall back to the cached page or app shell offline.
    event.respondWith(
      fetch(req)
        .then((res) => {
          const copy = res.clone();
          caches.open(VERSION).then((c) => c.put(req, copy));
          return res;
        })
        .catch(async () => (await caches.match(req, { ignoreSearch: true })) || (await caches.match(BASE + "/"))),
    );
    return;
  }
  if (url.pathname.startsWith(BASE + "/_next/static/") || url.pathname.startsWith(BASE + "/icons/")) {
    // Immutable build assets: cache first.
    event.respondWith(
      caches.match(req).then(
        (hit) =>
          hit ||
          fetch(req).then((res) => {
            const copy = res.clone();
            caches.open(VERSION).then((c) => c.put(req, copy));
            return res;
          }),
      ),
    );
    return;
  }
  event.respondWith(
    fetch(req)
      .then((res) => {
        const copy = res.clone();
        caches.open(VERSION).then((c) => c.put(req, copy));
        return res;
      })
      .catch(() => caches.match(req)),
  );
});

self.addEventListener("message", (event) => {
  const msg = event.data || {};
  if (msg.type === "notify") {
    self.registration.showNotification(msg.title || "JaxFit", {
      body: msg.body || "",
      icon: BASE + "/icons/icon-192.png",
      badge: BASE + "/icons/icon-192.png",
      tag: msg.tag,
      data: { url: msg.url || BASE + "/" },
    });
  }
});

self.addEventListener("notificationclick", (event) => {
  event.notification.close();
  const url = (event.notification.data && event.notification.data.url) || BASE + "/";
  event.waitUntil(
    self.clients.matchAll({ type: "window", includeUncontrolled: true }).then((list) => {
      for (const c of list) {
        if ("focus" in c) {
          c.navigate(url);
          return c.focus();
        }
      }
      return self.clients.openWindow(url);
    }),
  );
});
