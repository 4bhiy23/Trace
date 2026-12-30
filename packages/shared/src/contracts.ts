import { z } from "zod";
import { markdownTabSchema } from "./markdown-tabs";

export const workspaceRoleSchema = z.enum(["owner", "admin", "member"]);
export type WorkspaceRole = z.infer<typeof workspaceRoleSchema>;

export const projectAccessSchema = z.enum([
  "owner",
  "admin",
  "editor",
  "viewer",
]);
export type ProjectAccess = z.infer<typeof projectAccessSchema>;

export const inviteRoleSchema = z.enum(["admin", "member"]);
export type InviteRole = z.infer<typeof inviteRoleSchema>;

export const inviteStatusSchema = z.enum(["pending", "accepted", "revoked"]);
export type InviteStatus = z.infer<typeof inviteStatusSchema>;

export const workspaceActionSchema = z.enum([
  "workspace:read",
  "workspace:update",
  "workspace:delete",
  "workspace:transfer",
  "member:invite",
  "member:manage",
  "admin:manage",
  "project:create",
  "project:manage",
  "version:restore",
]);
export type WorkspaceAction = z.infer<typeof workspaceActionSchema>;

const workspacePermissions: Record<WorkspaceRole, readonly WorkspaceAction[]> =
  {
    owner: workspaceActionSchema.options,
    admin: [
      "workspace:read",
      "workspace:update",
      "member:invite",
      "member:manage",
      "project:create",
      "project:manage",
      "version:restore",
    ],
    member: ["workspace:read"],
  };

/**
 * Reports whether a workspace role permits the requested action.
 */
export function canWorkspace(role: WorkspaceRole, action: WorkspaceAction) {
  return workspacePermissions[role].includes(action);
}

/**
 * Reports whether a workspace role or an explicit editor grant permits project editing.
 */
export function canEditProject(role: WorkspaceRole, hasEditorGrant: boolean) {
  return role === "owner" || role === "admin" || hasEditorGrant;
}

export function getProjectAccess(
  role: WorkspaceRole,
  hasEditorGrant: boolean,
): ProjectAccess {
  if (role === "owner" || role === "admin") return role;
  return hasEditorGrant ? "editor" : "viewer";
}

export const canvasTypeSchema = z.enum([
  "markdown",
  "dbml",
  "uml",
  "architecture",
  "flow",
]);
export type CanvasType = z.infer<typeof canvasTypeSchema>;

export const umlSubtypeSchema = z.enum(["class", "sequence"]);
export type UmlSubtype = z.infer<typeof umlSubtypeSchema>;

export const canvasIdentitySchema = z
  .object({
    type: canvasTypeSchema,
    subtype: umlSubtypeSchema.nullable().default(null),
  })
  .superRefine(({ type, subtype }, context) => {
    if (type === "uml" && subtype === null) {
      context.addIssue({
        code: "custom",
        path: ["subtype"],
        message: "UML canvases require a subtype",
      });
    }

    if (type !== "uml" && subtype !== null) {
      context.addIssue({
        code: "custom",
        path: ["subtype"],
        message: "Only UML canvases can have a subtype",
      });
    }
  });

const canvasPositionSchema = z.object({ x: z.number(), y: z.number() });
export const canvasLayoutSchema = z.record(z.string(), canvasPositionSchema);

export function readCanvasLayout(entries: Iterable<[string, unknown]>) {
  const positions: [string, z.infer<typeof canvasPositionSchema>][] = [];
  for (const [key, value] of entries) {
    const position = canvasPositionSchema.safeParse(value);
    if (position.success) positions.push([key, position.data]);
  }
  return Object.fromEntries(positions);
}

export const canvasDraftSchema = z.object({
  identity: canvasIdentitySchema,
  source: z.string().optional(),
  tabs: z.array(markdownTabSchema).optional(),
  model: z.unknown().optional(),
  layout: canvasLayoutSchema.default({}),
});
export type CanvasDraft = z.infer<typeof canvasDraftSchema>;

export type Workspace = {
  id: string;
  name: string;
  ownerId: string;
  isDefault: boolean;
  role: WorkspaceRole;
  createdAt: string;
  updatedAt: string;
};

export type WorkspaceMember = {
  workspaceId: string;
  userId: string;
  name: string;
  email: string;
  role: WorkspaceRole;
  createdAt: string;
};

export type WorkspaceInvite = {
  id: string;
  workspaceId: string;
  email: string;
  role: InviteRole;
  status: InviteStatus;
  invitedBy: string;
  createdAt: string;
  updatedAt: string;
};

export type Project = {
  id: string;
  workspaceId: string;
  name: string;
  access: ProjectAccess;
  isPublic: boolean;
  canvasCount?: number;
  archivedAt: string | null;
  createdAt: string;
  updatedAt: string;
};

export type ProjectEditor = {
  projectId: string;
  userId: string;
  name: string;
  email: string;
  createdAt: string;
};

export type Canvas = {
  id: string;
  projectId: string;
  name: string;
  type: CanvasType;
  subtype: UmlSubtype | null;
  isPublic: boolean;
  draft: CanvasDraft;
  createdAt: string;
  updatedAt: string;
};

export type CanvasSummary = Omit<Canvas, "draft">;
export type CanvasDetail = Canvas & {
  revision: number;
  workspaceId: string;
  access: Extract<ProjectAccess, "editor" | "viewer">;
};

export type PublicCanvasSummary = Omit<CanvasSummary, "isPublic">;

export type PublicProjectResponse = {
  workspaceName: string;
  project: {
    id: string;
    name: string;
    createdAt: string;
    updatedAt: string;
  };
  canvases: PublicCanvasSummary[];
};

export type PublicCanvasResponse = {
  workspaceName: string;
  projectName: string;
  isProjectPublic: boolean;
  canvas: {
    id: string;
    projectId: string;
    name: string;
    type: CanvasType;
    subtype: UmlSubtype | null;
    draft: CanvasDraft;
    createdAt: string;
    updatedAt: string;
  };
};

export type CanvasVersion = {
  id: string;
  canvasId: string;
  versionNumber: number;
  snapshot: CanvasDraft;
  authorId: string;
  message: string | null;
  createdAt: string;
};

export const authProvidersResponseSchema = z.object({
  kael: z.boolean(),
});
export type AuthProvidersResponse = z.infer<typeof authProvidersResponseSchema>;

export const authUserSchema = z.object({
  id: z.string(),
  name: z.string(),
  email: z.string().email(),
  emailVerified: z.boolean(),
  image: z.string().nullable(),
});
export type AuthUserDto = z.infer<typeof authUserSchema>;

export const authSessionSchema = z.object({
  id: z.string(),
  userId: z.string(),
  expiresAt: z.string(),
});
export type AuthSessionDto = z.infer<typeof authSessionSchema>;

export const authSessionResponseSchema = z
  .object({
    user: authUserSchema,
    session: authSessionSchema,
  })
  .nullable();
export type AuthSessionResponse = z.infer<typeof authSessionResponseSchema>;

export const apiPaths = {
  health: "/health",
  openApi: "/api/openapi.json",
  docs: "/api/docs",
  authProviders: "/api/auth/providers",
  authLogin: "/api/auth/login",
  authCallback: "/api/auth/callback",
  authGetSession: "/api/auth/get-session",
  authSignOut: "/api/auth/sign-out",
  authBackchannelLogout: "/api/auth/backchannel-logout",
  workspaces: "/api/workspaces",
  workspace: "/api/workspaces/:workspaceId",
  workspaceMembers: "/api/workspaces/:workspaceId/members",
  workspaceMember: "/api/workspaces/:workspaceId/members/:userId",
  workspaceInvites: "/api/workspaces/:workspaceId/invites",
  workspaceInvite: "/api/workspaces/:workspaceId/invites/:inviteId",
  workspaceLeave: "/api/workspaces/:workspaceId/leave",
  workspaceTransfer: "/api/workspaces/:workspaceId/transfer",
  inviteAccept: "/api/workspace-invites/:token/accept",
  workspaceProjects: "/api/workspaces/:workspaceId/projects",
  project: "/api/projects/:projectId",
  projectPublic: "/api/projects/:projectId/public",
  projectUnarchive: "/api/projects/:projectId/unarchive",
  projectPermanentDelete: "/api/projects/:projectId/permanent",
  projectEditors: "/api/projects/:projectId/editors",
  projectEditor: "/api/projects/:projectId/editors/:userId",
  canvases: "/api/projects/:projectId/canvases",
  canvas: "/api/canvases/:canvasId",
  canvasName: "/api/canvases/:canvasId/name",
  canvasPublic: "/api/canvases/:canvasId/public",
  canvasCollaboration: "/api/collaboration",
  publicProject: "/api/public/projects/:projectId",
  publicCanvas: "/api/public/canvases/:canvasId",
  versions: "/api/canvases/:canvasId/versions",
  restore: "/api/canvases/:canvasId/versions/:versionId/restore",
} as const;

export const apiRoutes = {
  health: apiPaths.health,
  openApi: apiPaths.openApi,
  docs: apiPaths.docs,
  authProviders: apiPaths.authProviders,
  authLogin: apiPaths.authLogin,
  authCallback: apiPaths.authCallback,
  authGetSession: apiPaths.authGetSession,
  authSignOut: apiPaths.authSignOut,
  authBackchannelLogout: apiPaths.authBackchannelLogout,
  workspaces: apiPaths.workspaces,
  /** Builds the API path for a workspace. */
  workspace: (workspaceId: string) => `/api/workspaces/${workspaceId}`,
  /** Builds the API path for listing workspace members. */
  workspaceMembers: (workspaceId: string) =>
    `/api/workspaces/${workspaceId}/members`,
  /** Builds the API path for managing a workspace member. */
  workspaceMember: (workspaceId: string, userId: string) =>
    `/api/workspaces/${workspaceId}/members/${userId}`,
  /** Builds the API path for listing or creating workspace invitations. */
  workspaceInvites: (workspaceId: string) =>
    `/api/workspaces/${workspaceId}/invites`,
  /** Builds the API path for revoking a workspace invitation. */
  workspaceInvite: (workspaceId: string, inviteId: string) =>
    `/api/workspaces/${workspaceId}/invites/${inviteId}`,
  /** Builds the API path for leaving a workspace. */
  workspaceLeave: (workspaceId: string) =>
    `/api/workspaces/${workspaceId}/leave`,
  /** Builds the API path for transferring workspace ownership. */
  workspaceTransfer: (workspaceId: string) =>
    `/api/workspaces/${workspaceId}/transfer`,
  /** Builds the invitation acceptance path with a URL-encoded token. */
  inviteAccept: (token: string) =>
    `/api/workspace-invites/${encodeURIComponent(token)}/accept`,
  /** Builds the API path for listing or creating workspace projects. */
  workspaceProjects: (workspaceId: string) =>
    `/api/workspaces/${workspaceId}/projects`,
  project: (projectId: string) => `/api/projects/${projectId}`,
  /** Builds the API path for updating a project's public visibility. */
  projectPublic: (projectId: string) => `/api/projects/${projectId}/public`,
  /** Builds the path for unarchiving an archived project. */
  projectUnarchive: (projectId: string) =>
    `/api/projects/${projectId}/unarchive`,
  /** Builds the path for permanently deleting an archived project. */
  projectPermanentDelete: (projectId: string) =>
    `/api/projects/${projectId}/permanent`,
  /** Builds the API path for listing or adding project editors. */
  projectEditors: (projectId: string) => `/api/projects/${projectId}/editors`,
  /** Builds the API path for removing a project editor. */
  projectEditor: (projectId: string, userId: string) =>
    `/api/projects/${projectId}/editors/${userId}`,
  canvases: (projectId: string) => `/api/projects/${projectId}/canvases`,
  canvas: (canvasId: string) => `/api/canvases/${canvasId}`,
  canvasName: (canvasId: string) => `${apiRoutes.canvas(canvasId)}/name`,
  canvasPublic: (canvasId: string) => `${apiRoutes.canvas(canvasId)}/public`,
  canvasCollaboration: apiPaths.canvasCollaboration,
  /** Builds the unauthenticated API path for reading a public project. */
  publicProject: (projectId: string) => `/api/public/projects/${projectId}`,
  /** Builds the unauthenticated API path for reading a public canvas. */
  publicCanvas: (canvasId: string) => `/api/public/canvases/${canvasId}`,
  versions: (canvasId: string) => `/api/canvases/${canvasId}/versions`,
  restore: (canvasId: string, versionId: string) =>
    `/api/canvases/${canvasId}/versions/${versionId}/restore`,
} as const;

const nameSchema = z.string().trim().min(1).max(120);

export const workspaceCreateSchema = z.object({ name: nameSchema });
export const workspaceUpdateSchema = workspaceCreateSchema;

export const workspaceInviteSchema = z.object({
  email: z.string().trim().toLowerCase().email(),
  role: inviteRoleSchema.default("member"),
});

export const workspaceMemberRoleUpdateSchema = z.object({
  role: inviteRoleSchema,
});

export const workspaceTransferSchema = z.object({ userId: z.string().min(1) });

export const projectCreateSchema = z.object({ name: nameSchema });
export const projectUpdateSchema = projectCreateSchema;

export const publicVisibilitySchema = z.object({ isPublic: z.boolean() });
export type PublicVisibilityInput = z.infer<typeof publicVisibilitySchema>;

export const projectEditorCreateSchema = z.object({
  userId: z.string().min(1),
});

export const canvasCreateSchema = z
  .object({ name: nameSchema })
  .and(canvasIdentitySchema);

export const canvasUpdateSchema = z.object({
  name: nameSchema.optional(),
  draft: canvasDraftSchema.optional(),
});

export const canvasRenameSchema = canvasUpdateSchema
  .pick({ name: true })
  .required()
  .strict();

export const canvasDraftUpdateSchema = z.object({
  source: canvasDraftSchema.shape.source
    .unwrap()
    .refine(
      (source) => !source.includes("\0"),
      "Markdown cannot contain null characters",
    ),
  revision: z.number().int().nonnegative(),
  layout: canvasLayoutSchema.optional(),
});

export type CanvasCreateInput = z.input<typeof canvasCreateSchema>;
export type CanvasRenameInput = z.input<typeof canvasRenameSchema>;
export type CanvasDraftUpdateInput = z.infer<typeof canvasDraftUpdateSchema>;

export const saveVersionSchema = z.object({
  message: z.string().trim().max(280).optional(),
});

export const restoreVersionSchema = z.object({
  versionId: z.string().uuid(),
});

export const errorCodeSchema = z.enum([
  "BAD_REQUEST",
  "UNAUTHORIZED",
  "FORBIDDEN",
  "NOT_FOUND",
  "CONFLICT",
  "VALIDATION_ERROR",
  "EMAIL_DELIVERY_FAILED",
  "INTERNAL_ERROR",
]);

export const apiErrorSchema = z.object({
  code: errorCodeSchema,
  message: z.string(),
  requestId: z.string().uuid().optional(),
  fields: z.record(z.string(), z.array(z.string())).optional(),
});
export type ApiError = z.infer<typeof apiErrorSchema>;

export const canvasCollaboration = {
  text: "markdown",
  tabs: "tabs",
  tabContents: "tabContents",
  activeTab: "activeTab",
  layout: "layout",
  drag: "drag",
  accessDenied: "Canvas access denied",
  participant: "presence:self:",
  saved: "draft:saved:",
  saveFailed: "draft:save-failed",
  retrySave: "draft:retry-save",
} as const;

export const canvasDragSchema = canvasPositionSchema.extend({
  id: z.string().min(1).max(4096),
});
export type CanvasDrag = z.infer<typeof canvasDragSchema>;

export const canvasParticipantSchema = z.object({
  id: z.string(),
  name: z.string(),
  access: z.enum(["editor", "viewer"]),
  color: z.string(),
  colorLight: z.string(),
});
export type CanvasParticipant = z.infer<typeof canvasParticipantSchema>;

export const collaborationEventSchema = z.discriminatedUnion("type", [
  z.object({ type: z.literal("sync:start"), canvasId: z.string().uuid() }),
  z.object({ type: z.literal("sync:update"), update: z.string() }),
  z.object({ type: z.literal("presence:update"), userId: z.string() }),
]);
export type CollaborationEvent = z.infer<typeof collaborationEventSchema>;
