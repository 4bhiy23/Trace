export async function cacheArchitecturePage(path: string) {
  if (!navigator.onLine || !("serviceWorker" in navigator)) return;
  await navigator.serviceWorker.register("/architecture-offline.js", {
    updateViaCache: "none",
  });
  await navigator.serviceWorker.ready;

  // A client-side Next navigation doesn't download the full document.
  const response = await fetch(path, { cache: "reload" });
  if (
    !response.ok ||
    response.redirected ||
    !response.headers.get("content-type")?.includes("text/html")
  )
    return;
  const html = new DOMParser().parseFromString(
    await response.clone().text(),
    "text/html",
  );
  const urls = new Set([
    ...Array.from(
      html.querySelectorAll("script[src], link[href]"),
      (asset) => asset.getAttribute("src") ?? asset.getAttribute("href") ?? "",
    ),
    ...performance.getEntriesByType("resource").map((asset) => asset.name),
  ]);
  const assets = await caches.open("trace-architecture-assets");
  await Promise.all(
    Array.from(urls, async (value) => {
      const url = new URL(value, location.origin);
      if (
        url.origin === location.origin &&
        url.pathname.startsWith("/_next/static/") &&
        !(await assets.match(url.href))
      )
        await assets.add(url.href);
    }),
  );
  const pages = await caches.open("trace-architecture-pages");
  await pages.put(path, response);
}
