/* global self, caches, fetch, URL, Response */

const pages = "trace-architecture-pages";
const assets = "trace-architecture-assets";

self.addEventListener("install", (event) => {
  event.waitUntil(self.skipWaiting());
});

self.addEventListener("activate", (event) => {
  event.waitUntil(self.clients.claim());
});

self.addEventListener("fetch", (event) => {
  const { request } = event;
  const url = new URL(request.url);
  if (url.origin !== self.location.origin || request.method !== "GET") return;

  if (request.mode === "navigate" && /^\/canvas\/[\w-]+$/.test(url.pathname)) {
    event.respondWith(
      fetch(request, { cache: "no-store" }).catch(async () => {
        const cache = await caches.open(pages);
        return (await cache.match(url.pathname)) ?? Response.error();
      }),
    );
  } else if (url.pathname.startsWith("/_next/static/")) {
    event.respondWith(
      (async () => {
        const cache = await caches.open(assets);
        let response;
        try {
          response = await fetch(request, { cache: "no-cache" });
        } catch {
          return (await cache.match(request)) ?? Response.error();
        }
        if (response.ok && request.referrer.startsWith(`${url.origin}/canvas/`))
          await cache.put(request, response.clone()).catch(() => {});
        return response;
      })(),
    );
  }
});
