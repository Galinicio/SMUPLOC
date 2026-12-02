/* SMUPLOC PWA — não armazena respostas autenticadas da API. */
const CACHE_PREFIX = "smuploc-";
const SHELL_CACHE = "smuploc-shell-v4-13";
const RUNTIME_CACHE = "smuploc-runtime-v4-13";
const SHELL = [
  ".", "index.html", "offline.html", "manifest.webmanifest",
  "assets/pwa-icon.svg",
  "css/styles.css", "css/interface-refresh.css", "css/auth-polish.css", "css/gta-navigation.css", "css/indoor-positioning.css", "css/user-guide.css", "css/offline-ops.css", "css/test-walkthrough.css", "css/camera-access.css",
  "js/dependency-loader.js", "js/api-client.js", "js/auth-ui.js", "js/spatial-model.js", "js/state.js",
  "js/environments.js", "js/equipments.js", "js/device-signatures.js", "js/qr-scanner.js",
  "js/device-panel.js", "js/minimap.js", "js/plan-analysis.js", "js/scanner.js",
  "js/indoor-positioning.js", "js/indoor-tracker.js", "js/spatial-anchors.js",
  "js/indoor-routing.js", "js/indoor-graph.js", "js/spatial-editor.js",
  "js/ar-capabilities.js", "js/camera-access.js", "js/external-map.js", "js/mapear.js", "js/ui-shell.js",
  "js/offline-core.js", "js/offline-ops.js", "js/pwa.js", "js/app.js", "js/user-guide.js", "js/interface-refresh.js", "js/gta-navigation.js", "js/tutorial-testes-guiados.js"
];
const APP_SCOPE = new URL(self.registration.scope);
const APP_BASE_PATH = APP_SCOPE.pathname;
const appUrl = path => new URL(path, APP_SCOPE).href;
const CDN_HOSTS = new Set([
  "aframe.io", "cdn.jsdelivr.net", "cdnjs.cloudflare.com", "unpkg.com",
  "fonts.googleapis.com", "fonts.gstatic.com"
]);
const EXTERNAL_PRELOAD_URLS = [
  "https://aframe.io/releases/1.4.0/aframe.min.js",
  "https://cdn.jsdelivr.net/npm/mind-ar@1.2.2/dist/mindar-image-aframe.prod.js",
  "https://cdn.jsdelivr.net/npm/jsqr@1.4.0/dist/jsQR.js",
  "https://cdnjs.cloudflare.com/ajax/libs/qrcodejs/1.0.0/qrcode.min.js",
  "https://cdnjs.cloudflare.com/ajax/libs/pdf.js/3.11.174/pdf.min.js"
];

self.addEventListener("install", event => {
  event.waitUntil((async () => {
    const cache = await caches.open(SHELL_CACHE);
    await cache.addAll(SHELL.map(appUrl));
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
  const appRelativePath = url.pathname.startsWith(APP_BASE_PATH)
    ? url.pathname.slice(APP_BASE_PATH.length)
    : url.pathname;
  if (url.pathname === "/api" || url.pathname.startsWith("/api/") ||
      appRelativePath === "api" || appRelativePath.startsWith("api/")) return fetch(request);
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
      return (await cache.match(appUrl("offline.html"))) || new Response("Offline", { status: 503 });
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
  if (event.data && event.data.type === "CACHE_EXTERNAL_RESOURCES") {
    const replyTo = event.source;
    event.waitUntil((async () => {
      const cache = await caches.open(RUNTIME_CACHE);
      let saved = 0;
      let failed = 0;
      for (const url of EXTERNAL_PRELOAD_URLS) {
        try {
          const request = new Request(url, { method: "GET", mode: "no-cors", credentials: "omit" });
          if (await cache.match(request)) continue;
          const response = await fetch(request);
          if (response && (response.ok || response.type === "opaque")) {
            await cache.put(request, response.clone());
            saved += 1;
          } else failed += 1;
        } catch (_) { failed += 1; }
      }
      if (replyTo) replyTo.postMessage({ type: "EXTERNAL_CACHE_COMPLETE", saved, failed });
    })());
  }
});
