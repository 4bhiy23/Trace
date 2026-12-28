export function getSessionCookie(cookies: {
  get(name: string): { value: string } | undefined;
}) {
  return cookies.get("trace_session")?.value;
}
