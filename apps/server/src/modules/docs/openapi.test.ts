import assert from "node:assert/strict";
import test from "node:test";
import { apiPaths, projectAccessSchema } from "@trace/shared";

process.env.NODE_ENV = "test";
process.env.RESEND_API_KEY ??= "test-key";
process.env.RESEND_FROM_EMAIL ??= "noreply@example.com";
process.env.DATABASE_URL ??= "postgres://trace:trace@localhost:55432/trace";
process.env.AUTH_SESSION_SECRET ??=
  "test-secret-that-is-at-least-32-characters";
process.env.API_URL ??= "http://localhost:4000";
process.env.WEB_URL ??= "http://localhost:3000";

test("OpenAPI documents Trace routes and Kael OIDC / OAuth operations", async () => {
  const { Hocuspocus } = await import("@hocuspocus/server");
  const { createApp } = await import("../../app");
  const { usesCanvasRoom } = await import("../canvases/canvas-collaboration");
  const { getOpenApiDocument } = await import("./openapi");
  const openApiDocument = await getOpenApiDocument();
  const app = createApp(new Hocuspocus());
  const documentedPaths = openApiDocument.paths as Record<
    string,
    Record<string, unknown>
  >;
  const assertOperation = (path: string, method: string) => {
    const openApiPath = path.replace(/:([^/]+)/g, "{$1}");
    assert.ok(
      documentedPaths[openApiPath]?.[method.toLowerCase()],
      `${method} ${openApiPath} is undocumented`,
    );
  };

  const layers = app.router.stack as {
    route?: { path: string; methods: Record<string, boolean> };
  }[];
  for (const { route } of layers) {
    if (!route) continue;
    for (const method of Object.keys(route.methods)) {
      assertOperation(route.path, method);
    }
  }

  assertOperation(apiPaths.openApi, "GET");
  assertOperation(apiPaths.docs, "GET");
  assertOperation(apiPaths.canvasCollaboration, "GET");
  assert.equal(usesCanvasRoom("uml", "class"), true);
  assert.equal(usesCanvasRoom("uml", "sequence"), true);
  assert.equal(usesCanvasRoom("uml", null), false);
  assert.match(
    openApiDocument.paths[apiPaths.canvasCollaboration].get.description,
    /UML Class, and UML Sequence/,
  );

  const authOperations = Object.entries(documentedPaths)
    .filter(([path]) => path.startsWith("/api/auth/"))
    .map(([path, operations]) => [path, Object.keys(operations)]);
  assert.deepEqual(Object.fromEntries(authOperations), {
    [apiPaths.authProviders]: ["get"],
    [apiPaths.authLogin]: ["get"],
    [apiPaths.authCallback]: ["get"],
    [apiPaths.authGetSession]: ["get"],
    [apiPaths.authSignOut]: ["post"],
    [apiPaths.authBackchannelLogout]: ["post"],
  });

  const { ApiError, Project } = openApiDocument.components.schemas;
  assert.equal(ApiError.properties.requestId.type, "string");
  assert.deepEqual(Project.properties.access.enum, projectAccessSchema.options);
});
