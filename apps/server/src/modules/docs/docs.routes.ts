import type { Express } from "express";
import swaggerUi from "swagger-ui-express";
import { apiPaths } from "@trace/shared";
import { getOpenApiDocument } from "./openapi";

/**
 * Serves the OpenAPI document and Swagger UI at the shared documentation paths.
 */
export function registerDocsRoutes(app: Express) {
  app.get(apiPaths.openApi, async (_request, response) => {
    response.json(await getOpenApiDocument());
  });
  app.use(
    apiPaths.docs,
    swaggerUi.serve,
    swaggerUi.setup(undefined, { swaggerOptions: { url: apiPaths.openApi } }),
  );
}
