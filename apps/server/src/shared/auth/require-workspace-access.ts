import type { RequestHandler, Response } from "express";
import {
  canEditProject,
  canWorkspace,
  getProjectAccess,
  type ProjectAccess,
  type WorkspaceRole,
} from "@trace/shared";
import { and, eq } from "drizzle-orm";
import { db } from "../../db/client";
import {
  project,
  projectEditor,
  workspace,
  workspaceMember,
} from "../../db/schema";
import { HttpError } from "../http/errors";
import { getCurrentUser, getUuidParam } from "./require-auth";

type WorkspaceContext = {
  id: string;
  name: string;
  ownerId: string;
  isDefault: boolean;
  role: WorkspaceRole;
  createdAt: Date;
  updatedAt: Date;
};

/**
 * Returns the workspace context set by access middleware, or throws 403 when absent.
 */
export function getWorkspaceContext(response: Response) {
  const context = response.locals.workspace as WorkspaceContext | undefined;
  if (!context)
    throw new HttpError(403, "FORBIDDEN", "Workspace access denied");
  return context;
}

/**
 * Returns the project context set by access middleware, or throws 403 when absent.
 */
export function getProjectContext(response: Response) {
  const context = response.locals.project as
    | {
        id: string;
        workspaceId: string;
        name: string;
        isPublic: boolean;
        archivedAt: Date | null;
        createdAt: Date;
        updatedAt: Date;
        access: ProjectAccess;
      }
    | undefined;
  if (!context) throw new HttpError(403, "FORBIDDEN", "Project access denied");
  return context;
}

/**
 * Creates middleware that requires one of the supplied workspace roles for the authenticated user.
 * Stores workspace context in response locals; missing membership or a disallowed role yields 404.
 */
export function requireWorkspaceRole(
  ...roles: WorkspaceRole[]
): RequestHandler {
  return async (request, response, next) => {
    const currentUser = getCurrentUser(response);
    const [result] = await db
      .select({
        id: workspace.id,
        name: workspace.name,
        ownerId: workspace.ownerId,
        isDefault: workspace.isDefault,
        role: workspaceMember.role,
        createdAt: workspace.createdAt,
        updatedAt: workspace.updatedAt,
      })
      .from(workspaceMember)
      .innerJoin(workspace, eq(workspace.id, workspaceMember.workspaceId))
      .where(
        and(
          eq(workspace.id, getUuidParam(request, "workspaceId")),
          eq(workspaceMember.userId, currentUser.id),
        ),
      );

    if (!result || !roles.includes(result.role)) {
      throw new HttpError(404, "NOT_FOUND", "Workspace not found");
    }

    response.locals.workspace = result;
    next();
  };
}

/**
 * Creates middleware enforcing project read, edit, or management access for the authenticated user.
 * Stores project and workspace contexts in response locals; missing or denied access yields 404.
 */
export function requireProjectAccess(
  access: "read" | "edit" | "manage",
): RequestHandler {
  return async (request, response, next) => {
    await authorizeProject(
      response,
      getUuidParam(request, "projectId"),
      access,
    );
    next();
  };
}

export async function authorizeProject(
  response: Response,
  projectId: string,
  access: "read" | "edit" | "manage",
) {
  const result = await findProjectMembership(
    getCurrentUser(response).id,
    projectId,
  );

  const allowed =
    result &&
    (access === "read" ||
      (access === "edit" &&
        canEditProject(result.role, result.editorId != null)) ||
      (access === "manage" && canWorkspace(result.role, "project:manage")));
  if (!allowed) throw new HttpError(404, "NOT_FOUND", "Project not found");

  response.locals.workspace = {
    id: result.workspaceId,
    name: result.workspaceName,
    ownerId: result.workspaceOwnerId,
    isDefault: result.workspaceIsDefault,
    role: result.role,
    createdAt: result.workspaceCreatedAt,
    updatedAt: result.workspaceUpdatedAt,
  };
  response.locals.project = {
    id: result.id,
    workspaceId: result.workspaceId,
    name: result.name,
    isPublic: result.isPublic,
    archivedAt: result.archivedAt,
    createdAt: result.createdAt,
    updatedAt: result.updatedAt,
    access: getProjectAccess(result.role, result.editorId != null),
  };
  return getProjectContext(response);
}

export async function findProjectMembership(userId: string, projectId: string) {
  const [result] = await db
    .select({
      id: project.id,
      workspaceId: project.workspaceId,
      name: project.name,
      isPublic: project.isPublic,
      archivedAt: project.archivedAt,
      createdAt: project.createdAt,
      updatedAt: project.updatedAt,
      role: workspaceMember.role,
      editorId: projectEditor.userId,
      workspaceName: workspace.name,
      workspaceOwnerId: workspace.ownerId,
      workspaceIsDefault: workspace.isDefault,
      workspaceCreatedAt: workspace.createdAt,
      workspaceUpdatedAt: workspace.updatedAt,
    })
    .from(project)
    .innerJoin(workspace, eq(workspace.id, project.workspaceId))
    .innerJoin(
      workspaceMember,
      and(
        eq(workspaceMember.workspaceId, project.workspaceId),
        eq(workspaceMember.userId, userId),
      ),
    )
    .leftJoin(
      projectEditor,
      and(
        eq(projectEditor.projectId, project.id),
        eq(projectEditor.userId, userId),
      ),
    )
    .where(eq(project.id, projectId));

  return result;
}
