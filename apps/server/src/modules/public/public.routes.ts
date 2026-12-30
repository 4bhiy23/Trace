import type { Express } from "express";
import { apiPaths } from "@trace/shared";
import { and, desc, eq, isNull, or } from "drizzle-orm";
import { db } from "../../db/client";
import { canvas, project, workspace } from "../../db/schema";
import { getUuidParam } from "../../shared/auth/require-auth";
import { HttpError } from "../../shared/http/errors";
import {
  readLiveCanvasDraft,
  type CanvasRooms,
} from "../canvases/canvas-collaboration";

/**
 * Registers unauthenticated read-only endpoints for publicly shared projects and canvases.
 */
export function registerPublicRoutes(app: Express, rooms: CanvasRooms) {
  app.get(apiPaths.publicProject, async (request, response) => {
    const projectId = getUuidParam(request, "projectId");
    const [row] = await db
      .select({
        id: project.id,
        name: project.name,
        createdAt: project.createdAt,
        updatedAt: project.updatedAt,
        workspaceName: workspace.name,
      })
      .from(project)
      .innerJoin(workspace, eq(workspace.id, project.workspaceId))
      .where(
        and(
          eq(project.id, projectId),
          eq(project.isPublic, true),
          isNull(project.archivedAt),
        ),
      );

    if (!row) throw new HttpError(404, "NOT_FOUND", "Public project not found");

    const canvases = await db
      .select({
        id: canvas.id,
        projectId: canvas.projectId,
        name: canvas.name,
        type: canvas.type,
        subtype: canvas.subtype,
        createdAt: canvas.createdAt,
        updatedAt: canvas.updatedAt,
      })
      .from(canvas)
      .where(eq(canvas.projectId, row.id))
      .orderBy(desc(canvas.updatedAt));

    response.setHeader("Cache-Control", "no-store");
    response.json({
      workspaceName: row.workspaceName,
      project: {
        id: row.id,
        name: row.name,
        createdAt: row.createdAt,
        updatedAt: row.updatedAt,
      },
      canvases,
    });
  });

  app.get(apiPaths.publicCanvas, async (request, response) => {
    const canvasId = getUuidParam(request, "canvasId");
    const [row] = await db
      .select({
        id: canvas.id,
        projectId: canvas.projectId,
        name: canvas.name,
        type: canvas.type,
        subtype: canvas.subtype,
        draft: canvas.draft,
        createdAt: canvas.createdAt,
        updatedAt: canvas.updatedAt,
        projectName: project.name,
        isProjectPublic: project.isPublic,
        workspaceName: workspace.name,
      })
      .from(canvas)
      .innerJoin(project, eq(project.id, canvas.projectId))
      .innerJoin(workspace, eq(workspace.id, project.workspaceId))
      .where(
        and(
          eq(canvas.id, canvasId),
          isNull(project.archivedAt),
          or(eq(canvas.isPublic, true), eq(project.isPublic, true)),
        ),
      );

    if (!row) throw new HttpError(404, "NOT_FOUND", "Public file not found");

    const draft = readLiveCanvasDraft(rooms, row.id, row.draft, row.type);

    response.setHeader("Cache-Control", "no-store");
    response.json({
      workspaceName: row.workspaceName,
      projectName: row.projectName,
      isProjectPublic: row.isProjectPublic,
      canvas: {
        id: row.id,
        projectId: row.projectId,
        name: row.name,
        type: row.type,
        subtype: row.subtype,
        draft,
        createdAt: row.createdAt,
        updatedAt: row.updatedAt,
      },
    });
  });
}
