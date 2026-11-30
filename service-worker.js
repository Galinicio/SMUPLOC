/* SMUPLOC PWA — não armazena respostas autenticadas da API. */
const CACHE_PREFIX = "smuploc-";
const SHELL_CACHE = "smuploc-shell-v4-1";
const RUNTIME_CACHE = "smuploc-runtime-v4-1";
const SHELL = [
  "/", "/index.html", "/offline.html", "/manifest.webmanifest",
  "/assets/pwa-icon.svg",
  "/css/styles.css", "/css/indoor-positioning.css", "/css/user-guide.css", "/css/offline-ops.css",
  "/js/api-client.js", "/js/auth-ui.js", "/js/spatial-model.js", "/js/state.js",
  "/js/environments.js", "/js/equipments.js", "/js/device-signatures.js", "/js/qr-scanner.js",
  "/js/device-panel.js", "/js/minimap.js", "/js/plan-analysis.js", "/js/scanner.js",
  "/js/indoor-positioning.js", "/js/indoor-tracker.js", "/js/spatial-anchors.js",
  "/js/indoor-routing.js", "/js/indoor-graph.js", "/js/spatial-editor.js",
  "/js/ar-capabilities.js", "/js/external-map.js", "/js/mapear.js", "/js/ui-shell.js",
  "/js/offline-core.js", "/js/offline-ops.js", "/js/pwa.js", "/js/app.js", "/js/user-guide.js"
];
const CDN_HOSTS = new Set([
  "aframe.io", "cdn.jsdelivr.net", "cdnjs.cloudflare.com", "unpkg.com",
  "fonts.googleapis.com", "fonts.gstatic.com"
]);

self.addEventListener("install", event => {
  event.waitUntil((async () => {
    const cache = await caches.open(SHELL_CACHE);
    await cache.addAll(SHELL);
    await self.skipWaiting();
  })());
});

self.addEventListener("activate", event => {
  event.waitUntil((async () => {
    const keys = await caches.keys();
    await Promise.all(keys.filter(key => key.startsWith(CACHE_PREFIX) &&
      key !== SHELL_CACHE && key !== RUNTIME_CACHE).map(key => caches.delete(key)));
    await self.clients.claim();
  })());
});

async function sameOriginRequest(request) {
  const url = new URL(request.url);
  if (url.pathname.startsWith("/api/")) return fetch(request);
  const cache = await caches.open(SHELL_CACHE);
  const cached = await cache.match(request, { ignoreSearch: true });
  if (cached) return cached;
  try {
    const response = await fetch(request);
    if (response && response.ok && request.method === "GET") {
      const runtime = await caches.open(RUNTIME_CACHE);
      await runtime.put(request, response.clone());
    }
    return response;
  } catch (error) {
    if (request.mode === "navigate") {
      return (await cache.match("/offline.html")) || new Response("Offline", { status: 503 });
    }
    throw error;
  }
}

async function externalStaticRequest(request) {
  const url = new URL(request.url);
  if (!CDN_HOSTS.has(url.hostname) ||
      !["script", "style", "font"].includes(request.destination)) return fetch(request);
  const cache = await caches.open(RUNTIME_CACHE);
  const cached = await cache.match(request);
  if (cached) {
    fetch(request).then(response => {
      if (response && (response.ok || response.type === "opaque")) cache.put(request, response.clone()).catch(() => {});
    }).catch(() => {});
    return cached;
  }
  const response = await fetch(request);
  if (response && (response.ok || response.type === "opaque")) {
    await cache.put(request, response.clone()).catch(() => {});
  }
  return response;
}

self.addEventListener("fetch", event => {
  const request = event.request;
  if (request.method !== "GET") return;
  const url = new URL(request.url);
  if (url.origin === self.location.origin) {
    event.respondWith(sameOriginRequest(request));
    return;
  }
  event.respondWith(externalStaticRequest(request));
});

self.addEventListener("message", event => {
  if (event.data && event.data.type === "SKIP_WAITING") self.skipWaiting();
});
