import {
  apiPaths,
  canvasTypeSchema,
  umlSubtypeSchema,
  inviteRoleSchema,
  inviteStatusSchema,
  projectAccessSchema,
  workspaceRoleSchema,
} from "@trace/shared";
import { env } from "../../config/env";
import { SESSION_COOKIE_NAME } from "../auth/session";

const openApiPath = (path: string) => path.replace(/:([^/]+)/g, "{$1}");
/**
 * Builds an OpenAPI reference to a named component schema.
 */
const ref = (name: string) => ({ $ref: `#/components/schemas/${name}` });
const errorResponse = {
  description: "Error",
  content: { "application/json": { schema: ref("ApiError") } },
};
const securedErrors = {
  "400": errorResponse,
  "401": errorResponse,
  "403": errorResponse,
  "404": errorResponse,
  "409": errorResponse,
};
const projectNameRequest = {
  type: "object",
  required: ["name"],
  properties: { name: { type: "string", minLength: 1, maxLength: 120 } },
};
/**
 * Describes a required JSON request body using a named component schema.
 */
const jsonBody = (schema: string) => ({
  required: true,
  content: { "application/json": { schema: ref(schema) } },
});
/**
 * Describes a JSON response using a named component schema.
 */
const jsonResponse = (description: string, schema: string) => ({
  description,
  content: { "application/json": { schema: ref(schema) } },
});
/**
 * Describes a JSON array response whose items use a named component schema.
 */
const arrayResponse = (description: string, schema: string) => ({
  description,
  content: {
    "application/json": {
      schema: { type: "array", items: ref(schema) },
    },
  },
});

const openApiDocument = {
  openapi: "3.1.1",
  info: {
    title: "Trace API",
    version: "0.2.0",
    description: "API for Trace collaborative engineering workspaces.",
  },
  servers: [{ url: env.API_URL }],
  tags: [
    { name: "Operations" },
    { name: "Authentication" },
    { name: "Workspaces" },
    { name: "Members" },
    { name: "Invitations" },
    { name: "Projects" },
    { name: "Canvases" },
    { name: "Public" },
  ],
  paths: {
    [apiPaths.health]: {
      get: {
        tags: ["Operations"],
        summary: "Check API and database health",
        responses: {
          "200": jsonResponse("API and database are healthy", "HealthResponse"),
          "503": jsonResponse("A dependency is unavailable", "HealthResponse"),
        },
      },
    },
    [apiPaths.openApi]: {
      get: {
        tags: ["Operations"],
        summary: "Get the OpenAPI specification",
        description: "Available outside production.",
        responses: {
          "200": {
            description: "OpenAPI document",
            content: { "application/json": { schema: { type: "object" } } },
          },
        },
      },
    },
    [apiPaths.docs]: {
      get: {
        tags: ["Operations"],
        summary: "Open Swagger UI",
        description: "Available outside production.",
        responses: {
          "200": { description: "Swagger UI", content: { "text/html": {} } },
          "301": { description: "Redirect to the Swagger UI directory" },
        },
      },
    },
    [apiPaths.workspaces]: {
      get: {
        tags: ["Workspaces"],
        summary: "List the current user's workspaces",
        security: [{ cookieAuth: [] }],
        responses: {
          "200": arrayResponse("Workspaces", "Workspace"),
          "401": errorResponse,
        },
      },
      post: {
        tags: ["Workspaces"],
        summary: "Create a non-default workspace",
        security: [{ cookieAuth: [] }],
        requestBody: jsonBody("WorkspaceCreate"),
        responses: {
          "201": jsonResponse("Workspace created", "Workspace"),
          "400": errorResponse,
          "401": errorResponse,
        },
      },
    },
    [openApiPath(apiPaths.workspace)]: {
      parameters: [{ $ref: "#/components/parameters/WorkspaceId" }],
      get: {
        tags: ["Workspaces"],
        summary: "Get a workspace",
        description: "Available to every workspace member.",
        security: [{ cookieAuth: [] }],
        responses: {
          "200": jsonResponse("Workspace", "Workspace"),
          ...securedErrors,
        },
      },
      patch: {
        tags: ["Workspaces"],
        summary: "Rename a non-default workspace",
        description: "Owner or admin. Default workspaces cannot be renamed.",
        security: [{ cookieAuth: [] }],
        requestBody: jsonBody("WorkspaceCreate"),
        responses: {
          "200": jsonResponse("Workspace updated", "Workspace"),
          ...securedErrors,
        },
      },
      delete: {
        tags: ["Workspaces"],
        summary: "Permanently delete a non-default workspace",
        description: "Owner only. Cascades to projects and related data.",
        security: [{ cookieAuth: [] }],
        responses: {
          "204": { description: "Workspace deleted" },
          ...securedErrors,
        },
      },
    },
    [openApiPath(apiPaths.workspaceMembers)]: {
      parameters: [{ $ref: "#/components/parameters/WorkspaceId" }],
      get: {
        tags: ["Members"],
        summary: "List workspace members",
        description: "Available to every workspace member.",
        security: [{ cookieAuth: [] }],
        responses: {
          "200": arrayResponse("Members", "WorkspaceMember"),
          ...securedErrors,
        },
      },
    },
    [openApiPath(apiPaths.workspaceMember)]: {
      parameters: [
        { $ref: "#/components/parameters/WorkspaceId" },
        { $ref: "#/components/parameters/UserId" },
      ],
      patch: {
        tags: ["Members"],
        summary: "Promote or demote a member",
        description: "Owner only.",
        security: [{ cookieAuth: [] }],
        requestBody: jsonBody("WorkspaceMemberRoleUpdate"),
        responses: {
          "200": jsonResponse("Member updated", "WorkspaceMember"),
          ...securedErrors,
        },
      },
      delete: {
        tags: ["Members"],
        summary: "Remove a workspace member",
        description: "Owner or admin. Only the owner can remove an admin.",
        security: [{ cookieAuth: [] }],
        responses: {
          "204": { description: "Member removed" },
          ...securedErrors,
        },
      },
    },
    [openApiPath(apiPaths.workspaceInvites)]: {
      parameters: [{ $ref: "#/components/parameters/WorkspaceId" }],
      get: {
        tags: ["Invitations"],
        summary: "List workspace invitations",
        description: "Owner or admin.",
        security: [{ cookieAuth: [] }],
        responses: {
          "200": arrayResponse("Invitations", "WorkspaceInvite"),
          ...securedErrors,
        },
      },
      post: {
        tags: ["Invitations"],
        summary: "Invite a workspace member by email",
        description: "Owner or admin. Only the owner can invite an admin.",
        security: [{ cookieAuth: [] }],
        requestBody: jsonBody("WorkspaceInviteCreate"),
        responses: {
          "201": jsonResponse("Invitation created", "WorkspaceInvite"),
          "502": errorResponse,
          "503": errorResponse,
          ...securedErrors,
        },
      },
    },
    [openApiPath(apiPaths.workspaceInvite)]: {
      parameters: [
        { $ref: "#/components/parameters/WorkspaceId" },
        { $ref: "#/components/parameters/InviteId" },
      ],
      delete: {
        tags: ["Invitations"],
        summary: "Revoke a pending invitation",
        description:
          "Owner or admin. Only the owner can revoke an admin invite.",
        security: [{ cookieAuth: [] }],
        responses: {
          "204": { description: "Invitation revoked" },
          ...securedErrors,
        },
      },
    },
    [openApiPath(apiPaths.workspaceLeave)]: {
      parameters: [{ $ref: "#/components/parameters/WorkspaceId" }],
      post: {
        tags: ["Members"],
        summary: "Leave a workspace",
        description:
          "Members and admins may leave. Owners must transfer first.",
        security: [{ cookieAuth: [] }],
        responses: {
          "204": { description: "Workspace left" },
          ...securedErrors,
        },
      },
    },
    [openApiPath(apiPaths.workspaceTransfer)]: {
      parameters: [{ $ref: "#/components/parameters/WorkspaceId" }],
      post: {
        tags: ["Workspaces"],
        summary: "Transfer ownership",
        description: "Owner only. Default workspace ownership cannot transfer.",
        security: [{ cookieAuth: [] }],
        requestBody: jsonBody("WorkspaceTransfer"),
        responses: {
          "204": { description: "Ownership transferred" },
          ...securedErrors,
        },
      },
    },
    [openApiPath(apiPaths.inviteAccept)]: {
      parameters: [{ $ref: "#/components/parameters/InviteToken" }],
      post: {
        tags: ["Invitations"],
        summary: "Accept a workspace invitation",
        description: "The signed-in email must match the invitation.",
        security: [{ cookieAuth: [] }],
        responses: {
          "200": jsonResponse("Invitation accepted", "WorkspaceInvite"),
          ...securedErrors,
        },
      },
    },
    [openApiPath(apiPaths.workspaceProjects)]: {
      parameters: [{ $ref: "#/components/parameters/WorkspaceId" }],
      get: {
        tags: ["Projects"],
        summary: "List all projects in a workspace",
        description: "Available to every workspace member.",
        security: [{ cookieAuth: [] }],
        responses: {
          "200": arrayResponse("Projects", "Project"),
          ...securedErrors,
        },
      },
      post: {
        tags: ["Projects"],
        summary: "Create a project",
        description: "Owner or admin.",
        security: [{ cookieAuth: [] }],
        requestBody: jsonBody("ProjectCreate"),
        responses: {
          "201": jsonResponse("Project created", "Project"),
          ...securedErrors,
        },
      },
    },
    [openApiPath(apiPaths.project)]: {
      parameters: [{ $ref: "#/components/parameters/ProjectId" }],
      get: {
        tags: ["Projects"],
        summary: "Get a project",
        description: "Available to every member of its workspace.",
        security: [{ cookieAuth: [] }],
        responses: {
          "200": jsonResponse("Project", "Project"),
          ...securedErrors,
        },
      },
      patch: {
        tags: ["Projects"],
        summary: "Rename a project",
        description: "Workspace owner or admin.",
        security: [{ cookieAuth: [] }],
        requestBody: jsonBody("ProjectCreate"),
        responses: {
          "200": jsonResponse("Project updated", "Project"),
          ...securedErrors,
        },
      },
      delete: {
        tags: ["Projects"],
        summary: "Archive a project",
        description: "Workspace owner or admin.",
        security: [{ cookieAuth: [] }],
        responses: {
          "204": { description: "Project archived" },
          ...securedErrors,
        },
      },
    },
    [openApiPath(apiPaths.projectPermanentDelete)]: {
      parameters: [{ $ref: "#/components/parameters/ProjectId" }],
      delete: {
        tags: ["Projects"],
        summary: "Permanently delete an archived project",
        description:
          "Workspace owner only. The project must already be archived.",
        security: [{ cookieAuth: [] }],
        responses: {
          "204": { description: "Project permanently deleted" },
          ...securedErrors,
        },
      },
    },
    [openApiPath(apiPaths.projectUnarchive)]: {
      parameters: [{ $ref: "#/components/parameters/ProjectId" }],
      post: {
        tags: ["Projects"],
        summary: "Unarchive a project",
        description:
          "Workspace owner or admin. Restores an archived project to active status.",
        security: [{ cookieAuth: [] }],
        responses: {
          "200": jsonResponse("Project unarchived", "Project"),
          ...securedErrors,
        },
      },
    },
    [openApiPath(apiPaths.projectEditors)]: {
      parameters: [{ $ref: "#/components/parameters/ProjectId" }],
      get: {
        tags: ["Projects"],
        summary: "List project editors",
        description:
          "Workspace owner or admin. Includes inherited admin access and explicit member grants; excludes the workspace owner.",
        security: [{ cookieAuth: [] }],
        responses: {
          "200": arrayResponse("Project editors", "ProjectEditor"),
          ...securedErrors,
        },
      },
      post: {
        tags: ["Projects"],
        summary: "Grant project editor access",
        description: "Workspace owner or admin. The target must be a member.",
        security: [{ cookieAuth: [] }],
        requestBody: jsonBody("ProjectEditorCreate"),
        responses: {
          "201": jsonResponse("Editor granted", "ProjectEditor"),
          ...securedErrors,
        },
      },
    },
    [openApiPath(apiPaths.projectEditor)]: {
      parameters: [
        { $ref: "#/components/parameters/ProjectId" },
        { $ref: "#/components/parameters/UserId" },
      ],
      delete: {
        tags: ["Projects"],
        summary: "Revoke project editor access",
        description: "Workspace owner or admin.",
        security: [{ cookieAuth: [] }],
        responses: {
          "204": { description: "Editor revoked" },
          ...securedErrors,
        },
      },
    },
    [openApiPath(apiPaths.canvases)]: {
      parameters: [{ $ref: "#/components/parameters/ProjectId" }],
      get: {
        tags: ["Canvases"],
        summary: "List project canvas metadata",
        security: [{ cookieAuth: [] }],
        responses: {
          "200": arrayResponse("Canvases", "CanvasSummary"),
          ...securedErrors,
        },
      },
      post: {
        tags: ["Canvases"],
        summary: "Create a canvas",
        description:
          "Requires project edit access and an active project. Architecture, Flow, UML Class, and UML Sequence canvases start with a Mermaid diagram of their respective type.",
        security: [{ cookieAuth: [] }],
        requestBody: jsonBody("CanvasCreate"),
        responses: {
          "201": jsonResponse("Canvas created", "CanvasDetail"),
          ...securedErrors,
        },
      },
    },
    [apiPaths.canvasCollaboration]: {
      get: {
        tags: ["Canvases"],
        summary: "Upgrade to a canvas collaboration WebSocket",
        description:
          "Use the Hocuspocus protocol over WebSocket with a Better Auth session cookie and a trusted Origin. The room name is the canvas UUID for Markdown, DBML, Architecture, Flow, UML Class, and UML Sequence canvases. Viewers receive a read-only room. In DBML rooms, editors can share a table drag preview through awareness until they drop the table.",
        security: [{ cookieAuth: [] }],
        responses: {
          "101": {
            description:
              "WebSocket upgrade accepted; canvas access is checked on room authentication.",
          },
          "403": { description: "WebSocket upgrade rejected." },
        },
      },
    },
    [openApiPath(apiPaths.canvas)]: {
      parameters: [{ $ref: "#/components/parameters/CanvasId" }],
      get: {
        tags: ["Canvases"],
        summary: "Get a canvas and its current draft",
        security: [{ cookieAuth: [] }],
        responses: {
          "200": jsonResponse("Canvas and current draft", "CanvasDetail"),
          ...securedErrors,
        },
      },
      patch: {
        tags: ["Canvases"],
        summary: "Update the canvas draft",
        description:
          "Requires project edit access and an active project. Markdown, DBML, Architecture, Flow, UML Class, and UML Sequence draft replacements go through the collaboration room. DBML can also save table positions. A stale revision or a pending collaborative edit returns 409. Draft edits do not create versions.",
        security: [{ cookieAuth: [] }],
        requestBody: jsonBody("CanvasDraftUpdate"),
        responses: {
          "200": jsonResponse(
            "Draft updated with a new revision",
            "CanvasDetail",
          ),
          ...securedErrors,
        },
      },
      delete: {
        tags: ["Canvases"],
        summary: "Permanently delete a canvas",
        description:
          "Requires a workspace owner or admin and an active project. Closes the canvas collaboration room.",
        security: [{ cookieAuth: [] }],
        responses: {
          "204": { description: "Canvas deleted" },
          ...securedErrors,
        },
      },
    },
    [openApiPath(apiPaths.canvasName)]: {
      parameters: [{ $ref: "#/components/parameters/CanvasId" }],
      patch: {
        tags: ["Canvases"],
        summary: "Rename a canvas",
        description:
          "Requires a workspace owner or admin and an active project. Changes only the canvas name and update timestamp.",
        security: [{ cookieAuth: [] }],
        requestBody: jsonBody("CanvasRename"),
        responses: {
          "200": jsonResponse("Renamed canvas", "CanvasSummary"),
          ...securedErrors,
        },
      },
    },
    [openApiPath(apiPaths.projectPublic)]: {
      parameters: [{ $ref: "#/components/parameters/ProjectId" }],
      patch: {
        tags: ["Projects"],
        summary: "Update a project's public visibility",
        description:
          "Requires a workspace owner or admin and an active project. Making a project public exposes its canvases on public share links.",
        security: [{ cookieAuth: [] }],
        requestBody: jsonBody("PublicVisibility"),
        responses: {
          "200": jsonResponse("Updated project", "Project"),
          ...securedErrors,
        },
      },
    },
    [openApiPath(apiPaths.canvasPublic)]: {
      parameters: [{ $ref: "#/components/parameters/CanvasId" }],
      patch: {
        tags: ["Canvases"],
        summary: "Update a canvas's public visibility",
        description:
          "Requires a workspace owner or admin and an active project. Does not make the parent project public.",
        security: [{ cookieAuth: [] }],
        requestBody: jsonBody("PublicVisibility"),
        responses: {
          "200": jsonResponse("Updated canvas", "CanvasSummary"),
          ...securedErrors,
        },
      },
    },
    [openApiPath(apiPaths.publicProject)]: {
      parameters: [{ $ref: "#/components/parameters/ProjectId" }],
      get: {
        tags: ["Public"],
        summary: "Get a publicly shared project and its canvases",
        description:
          "Unauthenticated read-only endpoint. Returns 404 when the project is private, archived, or missing.",
        security: [],
        responses: {
          "200": jsonResponse("Public project and canvases", "PublicProject"),
          "400": errorResponse,
          "404": errorResponse,
        },
      },
    },
    [openApiPath(apiPaths.publicCanvas)]: {
      parameters: [{ $ref: "#/components/parameters/CanvasId" }],
      get: {
        tags: ["Public"],
        summary: "Get a publicly shared canvas and its latest draft",
        description:
          "Unauthenticated read-only endpoint. Accessible when the canvas or its active parent project is public.",
        security: [],
        responses: {
          "200": jsonResponse("Public canvas and draft", "PublicCanvas"),
          "400": errorResponse,
          "404": errorResponse,
        },
      },
    },
  },
  components: {
    parameters: {
      WorkspaceId: {
        name: "workspaceId",
        in: "path",
        required: true,
        schema: { type: "string", format: "uuid" },
      },
      ProjectId: {
        name: "projectId",
        in: "path",
        required: true,
        schema: { type: "string", format: "uuid" },
      },
      CanvasId: {
        name: "canvasId",
        in: "path",
        required: true,
        schema: { type: "string", format: "uuid" },
      },
      InviteId: {
        name: "inviteId",
        in: "path",
        required: true,
        schema: { type: "string", format: "uuid" },
      },
      InviteToken: {
        name: "token",
        in: "path",
        required: true,
        schema: { type: "string", minLength: 32 },
      },
      UserId: {
        name: "userId",
        in: "path",
        required: true,
        schema: { type: "string" },
      },
    },
    schemas: {
      ApiError: {
        type: "object",
        required: ["code", "message"],
        properties: {
          code: { type: "string" },
          message: { type: "string" },
          requestId: { type: "string", format: "uuid" },
          fields: {
            type: "object",
            additionalProperties: { type: "array", items: { type: "string" } },
          },
        },
      },
      HealthResponse: {
        type: "object",
        required: ["status", "service", "timestamp", "checks"],
        properties: {
          status: { type: "string", enum: ["ok", "degraded"] },
          service: { type: "string" },
          timestamp: { type: "string", format: "date-time" },
          uptimeSeconds: { type: "integer", minimum: 0 },
          environment: { type: "string" },
          checks: { type: "object", additionalProperties: true },
        },
      },
      Workspace: {
        type: "object",
        required: [
          "id",
          "name",
          "ownerId",
          "isDefault",
          "role",
          "createdAt",
          "updatedAt",
        ],
        properties: {
          id: { type: "string", format: "uuid" },
          name: { type: "string" },
          ownerId: { type: "string" },
          isDefault: { type: "boolean" },
          role: { type: "string", enum: workspaceRoleSchema.options },
          createdAt: { type: "string", format: "date-time" },
          updatedAt: { type: "string", format: "date-time" },
        },
      },
      WorkspaceCreate: {
        type: "object",
        required: ["name"],
        properties: { name: { type: "string", minLength: 1, maxLength: 120 } },
      },
      WorkspaceMember: {
        type: "object",
        required: [
          "workspaceId",
          "userId",
          "name",
          "email",
          "role",
          "createdAt",
        ],
        properties: {
          workspaceId: { type: "string", format: "uuid" },
          userId: { type: "string" },
          name: { type: "string" },
          email: { type: "string", format: "email" },
          role: { type: "string", enum: workspaceRoleSchema.options },
          createdAt: { type: "string", format: "date-time" },
        },
      },
      WorkspaceMemberRoleUpdate: {
        type: "object",
        required: ["role"],
        properties: {
          role: { type: "string", enum: inviteRoleSchema.options },
        },
      },
      WorkspaceInviteCreate: {
        type: "object",
        required: ["email"],
        properties: {
          email: { type: "string", format: "email" },
          role: {
            type: "string",
            enum: inviteRoleSchema.options,
            default: "member",
          },
        },
      },
      WorkspaceInvite: {
        type: "object",
        required: [
          "id",
          "workspaceId",
          "email",
          "role",
          "status",
          "invitedBy",
          "createdAt",
          "updatedAt",
        ],
        properties: {
          id: { type: "string", format: "uuid" },
          workspaceId: { type: "string", format: "uuid" },
          email: { type: "string", format: "email" },
          role: { type: "string", enum: inviteRoleSchema.options },
          status: { type: "string", enum: inviteStatusSchema.options },
          invitedBy: { type: "string" },
          createdAt: { type: "string", format: "date-time" },
          updatedAt: { type: "string", format: "date-time" },
        },
      },
      WorkspaceTransfer: {
        type: "object",
        required: ["userId"],
        properties: { userId: { type: "string" } },
      },
      Project: {
        type: "object",
        required: [
          "id",
          "workspaceId",
          "name",
          "access",
          "isPublic",
          "createdAt",
          "updatedAt",
        ],
        properties: {
          id: { type: "string", format: "uuid" },
          workspaceId: { type: "string", format: "uuid" },
          name: { type: "string" },
          access: { type: "string", enum: projectAccessSchema.options },
          isPublic: { type: "boolean" },
          canvasCount: { type: "integer", minimum: 0 },
          archivedAt: { type: ["string", "null"], format: "date-time" },
          createdAt: { type: "string", format: "date-time" },
          updatedAt: { type: "string", format: "date-time" },
        },
      },
      PublicVisibility: {
        type: "object",
        required: ["isPublic"],
        properties: {
          isPublic: { type: "boolean" },
        },
      },
      ProjectCreate: projectNameRequest,
      CanvasIdentity: {
        type: "object",
        required: ["type"],
        properties: {
          type: { type: "string", enum: canvasTypeSchema.options },
          subtype: {
            type: ["string", "null"],
            enum: [...umlSubtypeSchema.options, null],
            default: null,
            description:
              "Required for UML canvases. Null for other canvas types.",
          },
        },
      },
      CanvasCreate: {
        allOf: [ref("ProjectCreate"), ref("CanvasIdentity")],
      },
      CanvasRename: {
        ...projectNameRequest,
        additionalProperties: false,
      },
      CanvasSummary: {
        allOf: [
          ref("CanvasIdentity"),
          {
            type: "object",
            required: [
              "id",
              "projectId",
              "name",
              "subtype",
              "isPublic",
              "createdAt",
              "updatedAt",
            ],
            properties: {
              id: { type: "string", format: "uuid" },
              projectId: { type: "string", format: "uuid" },
              name: { type: "string" },
              isPublic: { type: "boolean" },
              createdAt: { type: "string", format: "date-time" },
              updatedAt: { type: "string", format: "date-time" },
            },
          },
        ],
      },
      PublicCanvasSummary: {
        allOf: [
          ref("CanvasIdentity"),
          {
            type: "object",
            required: [
              "id",
              "projectId",
              "name",
              "subtype",
              "createdAt",
              "updatedAt",
            ],
            properties: {
              id: { type: "string", format: "uuid" },
              projectId: { type: "string", format: "uuid" },
              name: { type: "string" },
              createdAt: { type: "string", format: "date-time" },
              updatedAt: { type: "string", format: "date-time" },
            },
          },
        ],
      },
      PublicProject: {
        type: "object",
        required: ["workspaceName", "project", "canvases"],
        properties: {
          workspaceName: { type: "string" },
          project: {
            type: "object",
            required: ["id", "name", "createdAt", "updatedAt"],
            properties: {
              id: { type: "string", format: "uuid" },
              name: { type: "string" },
              createdAt: { type: "string", format: "date-time" },
              updatedAt: { type: "string", format: "date-time" },
            },
          },
          canvases: {
            type: "array",
            items: ref("PublicCanvasSummary"),
          },
        },
      },
      PublicCanvas: {
        type: "object",
        required: ["workspaceName", "projectName", "isProjectPublic", "canvas"],
        properties: {
          workspaceName: { type: "string" },
          projectName: { type: "string" },
          isProjectPublic: { type: "boolean" },
          canvas: {
            allOf: [
              ref("PublicCanvasSummary"),
              {
                type: "object",
                required: ["draft"],
                properties: {
                  draft: {
                    type: "object",
                    required: ["identity", "layout"],
                    properties: {
                      identity: ref("CanvasIdentity"),
                      source: { type: "string" },
                      model: {},
                      layout: {
                        type: "object",
                        additionalProperties: {
                          type: "object",
                          required: ["x", "y"],
                          properties: {
                            x: { type: "number" },
                            y: { type: "number" },
                          },
                        },
                      },
                    },
                  },
                },
              },
            ],
          },
        },
      },
      CanvasDetail: {
        allOf: [
          ref("CanvasSummary"),
          {
            type: "object",
            required: ["workspaceId", "access", "revision", "draft"],
            properties: {
              workspaceId: { type: "string", format: "uuid" },
              access: { type: "string", enum: ["editor", "viewer"] },
              revision: { type: "integer", minimum: 0 },
              draft: {
                type: "object",
                required: ["identity", "layout"],
                properties: {
                  identity: ref("CanvasIdentity"),
                  source: { type: "string" },
                  model: {},
                  layout: {
                    type: "object",
                    additionalProperties: {
                      type: "object",
                      required: ["x", "y"],
                      properties: {
                        x: { type: "number" },
                        y: { type: "number" },
                      },
                    },
                  },
                },
              },
            },
          },
        ],
      },
      CanvasDraftUpdate: {
        type: "object",
        required: ["source", "revision"],
        properties: {
          source: { type: "string" },
          layout: {
            type: "object",
            description: "DBML table positions keyed by table identifier.",
            additionalProperties: {
              type: "object",
              required: ["x", "y"],
              properties: { x: { type: "number" }, y: { type: "number" } },
            },
          },
          revision: {
            type: "integer",
            minimum: 0,
            description:
              "Revision received when opening or last saving the draft.",
          },
        },
      },
      ProjectEditorCreate: {
        type: "object",
        required: ["userId"],
        properties: { userId: { type: "string" } },
      },
      ProjectEditor: {
        type: "object",
        required: ["projectId", "userId", "name", "email", "createdAt"],
        properties: {
          projectId: { type: "string", format: "uuid" },
          userId: { type: "string" },
          name: { type: "string" },
          email: { type: "string", format: "email" },
          createdAt: { type: "string", format: "date-time" },
        },
      },
    },
  },
} as const;

export async function getOpenApiDocument() {
  const authPaths = {
    [apiPaths.authProviders]: {
      get: {
        tags: ["Authentication"],
        summary: "Check Kael OIDC configuration status",
        security: [],
        responses: {
          "200": jsonResponse(
            "Authentication provider status",
            "AuthProviders",
          ),
        },
      },
    },
    [apiPaths.authLogin]: {
      get: {
        tags: ["Authentication"],
        summary: "Start Kael OIDC login flow",
        security: [],
        parameters: [
          {
            name: "callbackUrl",
            in: "query",
            required: false,
            schema: { type: "string" },
          },
        ],
        responses: {
          "302": {
            description: "Redirect to Kael OIDC authorization endpoint",
          },
        },
      },
    },
    [apiPaths.authCallback]: {
      get: {
        tags: ["Authentication"],
        summary: "Complete Kael OIDC login callback",
        security: [],
        parameters: [
          {
            name: "code",
            in: "query",
            required: false,
            schema: { type: "string" },
          },
          {
            name: "state",
            in: "query",
            required: false,
            schema: { type: "string" },
          },
          {
            name: "error",
            in: "query",
            required: false,
            schema: { type: "string" },
          },
        ],
        responses: {
          "302": {
            description: "Redirect back to Trace web app with session cookie",
          },
        },
      },
    },
    [apiPaths.authGetSession]: {
      get: {
        tags: ["Authentication"],
        summary: "Get the current session",
        security: [{}, { cookieAuth: [] }],
        responses: {
          "200": {
            description: "Current session or null when signed out",
            content: {
              "application/json": {
                schema: {
                  anyOf: [
                    {
                      type: "object",
                      required: ["user", "session"],
                      properties: {
                        user: ref("User"),
                        session: ref("Session"),
                      },
                    },
                    { type: "null" },
                  ],
                },
              },
            },
          },
        },
      },
    },
    [apiPaths.authSignOut]: {
      post: {
        tags: ["Authentication"],
        summary: "Sign out and clear the current session",
        security: [{}, { cookieAuth: [] }],
        responses: {
          "200": {
            description: "Session cleared",
            content: {
              "application/json": {
                schema: {
                  type: "object",
                  required: ["ok"],
                  properties: {
                    ok: { type: "boolean" },
                    logoutUrl: { type: ["string", "null"] },
                  },
                },
              },
            },
          },
        },
      },
    },
    [apiPaths.authBackchannelLogout]: {
      post: {
        tags: ["Authentication"],
        summary: "Receive OIDC back-channel logout notification from Kael",
        security: [],
        requestBody: {
          required: true,
          content: {
            "application/x-www-form-urlencoded": {
              schema: {
                type: "object",
                required: ["logout_token"],
                properties: {
                  logout_token: { type: "string" },
                },
              },
            },
          },
        },
        responses: {
          "200": { description: "Sessions revoked" },
          "400": errorResponse,
          "401": errorResponse,
        },
      },
    },
  };

  const authSchemas = {
    AuthProviders: {
      type: "object",
      required: ["kael"],
      properties: {
        kael: { type: "boolean" },
      },
    },
    User: {
      type: "object",
      required: ["id", "name", "email", "emailVerified", "image"],
      properties: {
        id: { type: "string" },
        name: { type: "string" },
        email: { type: "string", format: "email" },
        emailVerified: { type: "boolean" },
        image: { type: ["string", "null"] },
      },
    },
    Session: {
      type: "object",
      required: ["id", "userId", "expiresAt"],
      properties: {
        id: { type: "string" },
        userId: { type: "string" },
        expiresAt: { type: "string", format: "date-time" },
      },
    },
  };

  return {
    ...openApiDocument,
    paths: { ...openApiDocument.paths, ...authPaths },
    components: {
      ...openApiDocument.components,
      schemas: {
        ...authSchemas,
        ...openApiDocument.components.schemas,
      },
      securitySchemes: {
        cookieAuth: {
          type: "apiKey",
          in: "cookie",
          name: SESSION_COOKIE_NAME,
        },
      },
    },
  };
}
