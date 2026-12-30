import {
  apiRoutes,
  type PublicCanvasResponse,
  type PublicProjectResponse,
} from "@trace/shared";
import { apiClient } from "@/lib/api-client";

export const publicApi = {
  getProject: (projectId: string, signal?: AbortSignal) =>
    apiClient<PublicProjectResponse>(apiRoutes.publicProject(projectId), {
      cache: "no-store",
      credentials: "omit",
      signal,
    }),

  getCanvas: (canvasId: string, signal?: AbortSignal) =>
    apiClient<PublicCanvasResponse>(apiRoutes.publicCanvas(canvasId), {
      cache: "no-store",
      credentials: "omit",
      signal,
    }),
};
