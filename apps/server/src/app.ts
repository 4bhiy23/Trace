import { randomUUID } from "node:crypto";
import cors from "cors";
import express, {
  type NextFunction,
  type Request,
  type Response,
} from "express";
import { env } from "./config/env";
import type { CanvasRooms } from "./modules/canvases/canvas-collaboration";
import { registerCanvasRoutes } from "./modules/canvases/canvas.routes";
import { registerAuthRoutes } from "./modules/auth/auth.routes";
import { registerHealthRoutes } from "./modules/health/health.routes";
import { registerProjectRoutes } from "./modules/projects/project.routes";
import { registerPublicRoutes } from "./modules/public/public.routes";
import { registerDocsRoutes } from "./modules/docs/docs.routes";
import { registerWorkspaceRoutes } from "./modules/workspaces/workspace.routes";
import { logger, requestLogger } from "./shared/logger";
import { HttpError, sendError } from "./shared/http/errors";

/**
 * Builds the Express app with API routes, middleware, and centralized error handling.
 */
export function createApp(rooms: CanvasRooms) {
  const app = express();
  app.set("trust proxy", 1);

  if (env.NODE_ENV !== "production") registerDocsRoutes(app);
  app.use(requestLogger);
  app.use(cors({ origin: env.WEB_URL, credentials: true }));
  registerAuthRoutes(app);
  app.use(express.json());
  registerWorkspaceRoutes(app);
  registerProjectRoutes(app);
  registerCanvasRoutes(app, rooms);
  registerPublicRoutes(app, rooms);
  registerHealthRoutes(app);
  app.use(
    (
      error: unknown,
      request: Request,
      response: Response,
      next: NextFunction,
    ) => {
      void next;
      if (error instanceof Error && !(error instanceof HttpError)) {
        const requestId = randomUUID();
        logger.error(
          { err: error, requestId, method: request.method },
          "Unhandled request error",
        );
        sendError(response, error, requestId);
        return;
      }
      sendError(response, error);
    },
  );

  return app;
}
