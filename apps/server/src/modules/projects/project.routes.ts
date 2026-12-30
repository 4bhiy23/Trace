import type { Express } from "express";
import {
  apiPaths,
  getProjectAccess,
  projectCreateSchema,
  projectEditorCreateSchema,
  projectUpdateSchema,
  publicVisibilitySchema,
} from "@trace/shared";
import {
  getCurrentUser,
  getRouteParam,
  requireAuth,
} from "../../shared/auth/require-auth";
import {
  getProjectContext,
  getWorkspaceContext,
  requireProjectAccess,
  requireWorkspaceRole,
} from "../../shared/auth/require-workspace-access";
import {
  addProjectEditor,
  archiveProject,
  createProject,
  listProjectEditors,
  permanentlyDeleteArchivedProject,
  listProjects,
  removeProjectEditor,
  setProjectPublic,
  unarchiveProject,
  updateProject,
} from "./project.service";

/**
 * Registers project and editor endpoints with authentication, access checks, and input validation.
 */
export function registerProjectRoutes(app: Express) {
  app.get(
    apiPaths.workspaceProjects,
    requireAuth,
    requireWorkspaceRole("owner", "admin", "member"),
    async (_request, response) => {
      const context = getWorkspaceContext(response);
      response.json(
        await listProjects(
          context.id,
          getCurrentUser(response).id,
          context.role,
        ),
      );
    },
  );

  app.post(
    apiPaths.workspaceProjects,
    requireAuth,
    requireWorkspaceRole("owner", "admin"),
    async (request, response) => {
      const input = projectCreateSchema.parse(request.body);
      const workspace = getWorkspaceContext(response);
      response
        .status(201)
        .json(
          await createProject(
            workspace.id,
            input.name,
            getCurrentUser(response).id,
            getProjectAccess(workspace.role, false),
          ),
        );
    },
  );

  app.get(
    apiPaths.project,
    requireAuth,
    requireProjectAccess("read"),
    (_request, response) => response.json(getProjectContext(response)),
  );

  app.patch(
    apiPaths.project,
    requireAuth,
    requireProjectAccess("manage"),
    async (request, response) => {
      const input = projectUpdateSchema.parse(request.body);
      const project = getProjectContext(response);
      response.json(
        await updateProject(
          project.id,
          project.workspaceId,
          input.name,
          getCurrentUser(response).id,
          project.access,
        ),
      );
    },
  );

  app.patch(
    apiPaths.projectPublic,
    requireAuth,
    requireProjectAccess("manage"),
    async (request, response) => {
      const input = publicVisibilitySchema.parse(request.body);
      const project = getProjectContext(response);
      response.json(
        await setProjectPublic(
          project.id,
          project.workspaceId,
          input.isPublic,
          getCurrentUser(response).id,
          project.access,
        ),
      );
    },
  );

  app.delete(
    apiPaths.project,
    requireAuth,
    requireProjectAccess("manage"),
    async (_request, response) => {
      const project = getProjectContext(response);
      await archiveProject(
        project.id,
        project.workspaceId,
        getCurrentUser(response).id,
      );
      response.status(204).send();
    },
  );

  app.post(
    apiPaths.projectUnarchive,
    requireAuth,
    requireProjectAccess("manage"),
    async (_request, response) => {
      const project = getProjectContext(response);
      response.json(
        await unarchiveProject(
          project.id,
          project.workspaceId,
          getCurrentUser(response).id,
          project.access,
        ),
      );
    },
  );

  app.delete(
    apiPaths.projectPermanentDelete,
    requireAuth,
    requireProjectAccess("manage"),
    async (_request, response) => {
      const project = getProjectContext(response);
      await permanentlyDeleteArchivedProject(
        project.id,
        project.workspaceId,
        getCurrentUser(response).id,
      );
      response.status(204).send();
    },
  );

  app.get(
    apiPaths.projectEditors,
    requireAuth,
    requireProjectAccess("manage"),
    async (_request, response) => {
      response.json(await listProjectEditors(getProjectContext(response).id));
    },
  );

  app.post(
    apiPaths.projectEditors,
    requireAuth,
    requireProjectAccess("manage"),
    async (request, response) => {
      const input = projectEditorCreateSchema.parse(request.body);
      const project = getProjectContext(response);
      response
        .status(201)
        .json(
          await addProjectEditor(
            project.id,
            project.workspaceId,
            input.userId,
            getCurrentUser(response).id,
          ),
        );
    },
  );

  app.delete(
    apiPaths.projectEditor,
    requireAuth,
    requireProjectAccess("manage"),
    async (request, response) => {
      const project = getProjectContext(response);
      await removeProjectEditor(
        project.id,
        project.workspaceId,
        getRouteParam(request, "userId"),
        getCurrentUser(response).id,
      );
      response.status(204).send();
    },
  );
}
