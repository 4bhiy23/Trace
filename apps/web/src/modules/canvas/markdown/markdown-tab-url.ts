const TAB_QUERY_PARAM = "tab";

export function readTabUrlParam(): string | null {
  if (typeof window === "undefined") return null;
  const value = new URLSearchParams(window.location.search).get(
    TAB_QUERY_PARAM,
  );
  return value && value.trim().length > 0 ? value.trim() : null;
}

export function writeTabUrlParam(tabId: string) {
  if (typeof window === "undefined" || !tabId) return;
  const url = new URL(window.location.href);
  if (url.searchParams.get(TAB_QUERY_PARAM) === tabId) return;
  url.searchParams.set(TAB_QUERY_PARAM, tabId);
  window.history.replaceState(window.history.state, "", url.toString());
}
