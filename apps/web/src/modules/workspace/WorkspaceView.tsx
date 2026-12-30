"use client";

import React, {
  useState,
  useMemo,
  useEffect,
  useCallback,
  useRef,
} from "react";
import {
  AlertCircle,
  Check,
  HelpCircle,
  ArchiveRestore,
  Globe,
  Link2,
  Lock,
  MoreHorizontal,
  Pencil,
  Trash2,
  X,
} from "lucide-react";
import { WorkspaceSidebar } from "./WorkspaceSidebar";
import { WorkspaceFilterTabs, WorkspaceHeader } from "./WorkspaceHeader";
import { FilesTable } from "./FilesTable";
import { ProjectsTable } from "./ProjectsTable";
import { RoughBox } from "./RoughBox";
import { NewFileModal } from "./NewFileModal";
import { CreateProjectModal } from "./CreateProjectModal";
import { InviteModal } from "./InviteModal";
import { ShortcutsModal } from "./ShortcutsModal";
import { CreateWorkspaceModal } from "./CreateWorkspaceModal";
import { DeleteWorkspaceModal } from "./DeleteWorkspaceModal";
import { CollaboratorsDirectory } from "./CollaboratorsDirectory";
import { Button } from "@/components/ui/button";
import {
  Dialog,
  DialogContent,
  DialogDescription,
  DialogTitle,
} from "@/components/ui/dialog";
import { Input } from "@/components/ui/input";
import { useAuth } from "@/modules/auth/AuthGuard";
import { useIsMobile } from "@/lib/use-is-mobile";
import {
  WorkspaceProject,
  WorkspaceItem,
  FilterTab,
  SortField,
  SortDirection,
  AccessPermission,
  ProjectMemberAssignment,
} from "./types";
import { useMutation, useQuery, useQueryClient } from "@tanstack/react-query";
import {
  canvasApi,
  canvasHref,
  publicFileHref,
  publicProjectHref,
} from "@/modules/canvas/canvas-api";
import { forgetOfflineDraft } from "@/modules/canvas/offline-drafts";
import {
  canEditProject,
  canWorkspace,
  canvasRenameSchema,
  projectUpdateSchema,
  type CanvasCreateInput,
  type CanvasSummary,
} from "@trace/shared";
import { useParams, useRouter, usePathname } from "next/navigation";
import { workspaceQueries } from "@/features/workspaces/queries/workspace.options";
import { projectQueries } from "@/features/projects/queries/project.options";
import {
  useUpdateProject,
  useSetProjectPublic,
  useArchiveProject,
  useUnarchiveProject,
  usePermanentlyDeleteArchivedProject,
} from "@/features/projects/queries/project.mutations";
import {
  toSlug,
  findWorkspaceBySlugOrId,
  findProjectBySlugOrId,
  getSavedWorkspaceId,
  saveActiveWorkspace,
} from "./workspace-routing";
import {
  focusActiveGridCard,
  isDirectionKey,
  isEditableEventTarget,
  matchesOptionShortcut,
} from "./keyboard-navigation";

function normalizePathname(value: string): string {
  try {
    return decodeURIComponent(value).replace(/\/+$/, "") || "/";
  } catch {
    return value.replace(/\/+$/, "") || "/";
  }
}

function viewFromRoute(
  section?: string,
  projectSlug?: string,
  projects: WorkspaceProject[] = [],
): string {
  if (section === "collaborators") return "collaborators";
  if (section === "archived") return "archived";
  if (section === "project") {
    if (projectSlug) {
      const matched = findProjectBySlugOrId(projects, projectSlug);
      if (matched) return `project:${matched.id}`;
    }
    return "project";
  }
  return "dashboard";
}

export function WorkspaceView() {
  const { user } = useAuth();
  const isMobile = useIsMobile();
  const queryClient = useQueryClient();
  const params = useParams();
  const router = useRouter();
  const pathname = usePathname();

  const slug = useMemo(() => {
    if (pathname?.startsWith("/workspace/")) {
      return pathname.slice("/workspace/".length).split("/").filter(Boolean);
    }
    if (pathname === "/workspace") {
      return [];
    }
    return (params?.slug as string[] | undefined) || [];
  }, [pathname, params?.slug]);
  const workspaceSlugParam = slug[0];
  const sectionParam = slug[1]; // "project" | "archived" | "collaborators"
  const projectSlugParam = slug[2]; // e.g. "asdfg"

  const [activeWorkspaceId, setActiveWorkspaceId] = useState<string>(() => {
    return getSavedWorkspaceId() || "";
  });
  const [currentView, setCurrentView] = useState<string>(() =>
    viewFromRoute(sectionParam, projectSlugParam),
  );
  const [currentTab, setCurrentTab] = useState<FilterTab>("all");
  const [searchQuery, setSearchQuery] = useState("");
  const [sortField, setSortField] = useState<SortField>("edited");
  const [sortDirection, setSortDirection] = useState<SortDirection>("desc");

  // Modals state
  const [isNewFileModalOpen, setIsNewFileModalOpen] = useState(false);
  const [isCreateProjectModalOpen, setIsCreateProjectModalOpen] =
    useState(false);
  const [isCreateWorkspaceModalOpen, setIsCreateWorkspaceModalOpen] =
    useState(false);
  const [workspaceToDelete, setWorkspaceToDelete] =
    useState<WorkspaceItem | null>(null);
  const [projectToArchive, setProjectToArchive] =
    useState<WorkspaceProject | null>(null);
  const [isInviteModalOpen, setIsInviteModalOpen] = useState(false);
  const [isShortcutsModalOpen, setIsShortcutsModalOpen] = useState(false);
  const [isWorkspaceMenuOpen, setIsWorkspaceMenuOpen] = useState(false);
  const [isMobileNavOpen, setIsMobileNavOpen] = useState(false);
  const [isProjectHeaderMenuOpen, setIsProjectHeaderMenuOpen] = useState(false);
  const [renameTarget, setRenameTarget] = useState<{
    kind: "project" | "canvas";
    id: string;
    name: string;
  } | null>(null);
  const [newName, setNewName] = useState("");
  const [toast, setToast] = useState<{
    id: number;
    message: string;
    tone: "success" | "error";
  } | null>(null);
  const toastTimerRef = useRef<number | null>(null);

  // Live Workspaces Query
  const { data: workspacesData = [] } = useQuery(workspaceQueries.list());

  const workspaces: WorkspaceItem[] = useMemo(() => {
    return workspacesData.map((ws) => ({
      id: ws.id,
      name: ws.name,
      ownerId: ws.ownerId,
      isDefault: ws.isDefault,
      role: ws.role,
      createdAt: ws.createdAt,
      updatedAt: ws.updatedAt,
    }));
  }, [workspacesData]);

  // Robust active workspace resolution: URL slug > active state > localStorage > default > first
  const activeWorkspace = useMemo(() => {
    if (!workspaces.length) return null;

    if (workspaceSlugParam) {
      const matched = findWorkspaceBySlugOrId(workspaces, workspaceSlugParam);
      if (matched) return matched;
    }

    if (activeWorkspaceId) {
      const matched = workspaces.find((w) => w.id === activeWorkspaceId);
      if (matched) return matched;
    }

    const savedId = getSavedWorkspaceId();
    if (savedId) {
      const matched = workspaces.find((w) => w.id === savedId);
      if (matched) return matched;
    }

    return (
      workspaces.find((w) => w.isDefault && w.ownerId === user?.id) ||
      workspaces[0]
    );
  }, [workspaces, workspaceSlugParam, activeWorkspaceId, user?.id]);

  const effectiveWorkspaceId = activeWorkspace?.id || "";

  // Live Projects Query
  const projectsQuery = useQuery(
    projectQueries.listByWorkspace(effectiveWorkspaceId),
  );
  const projectsData = projectsQuery.data;

  const allProjects: WorkspaceProject[] = useMemo(() => {
    return (projectsData ?? []).map((p) => {
      const dateObj = new Date(p.updatedAt);
      const day = String(dateObj.getDate()).padStart(2, "0");
      const month = String(dateObj.getMonth() + 1).padStart(2, "0");
      const year = dateObj.getFullYear();
      const formattedDate = `${day}/${month}/${year}`;
      return {
        id: p.id,
        name: p.name,
        count: p.canvasCount ?? 0,
        access: p.access,
        isPublic: p.isPublic,
        archivedAt: p.archivedAt,
        createdAt: formattedDate,
        updatedAt: formattedDate,
        updatedTimestamp: dateObj.getTime(),
      };
    });
  }, [projectsData]);

  // Active (unarchived) projects only
  const activeProjects = useMemo(() => {
    return allProjects.filter((p) => !p.archivedAt);
  }, [allProjects]);

  // Archived projects only
  const archivedProjects = useMemo(() => {
    return allProjects.filter((p) => Boolean(p.archivedAt));
  }, [allProjects]);

  const updateProjectMutation = useUpdateProject(effectiveWorkspaceId);
  const setProjectPublicMutation = useSetProjectPublic(effectiveWorkspaceId);
  const archiveProjectMutation = useArchiveProject(effectiveWorkspaceId);
  const unarchiveProjectMutation = useUnarchiveProject(effectiveWorkspaceId);
  const permanentlyDeleteProjectMutation =
    usePermanentlyDeleteArchivedProject(effectiveWorkspaceId);

  const navigateWorkspaceUrl = useCallback(
    (nextPath: string, replace = false) => {
      if (
        typeof window === "undefined" ||
        !window.location.pathname.startsWith("/workspace")
      ) {
        if (replace) router.replace(nextPath);
        else router.push(nextPath);
        return;
      }

      if (
        normalizePathname(window.location.pathname) ===
        normalizePathname(nextPath)
      ) {
        return;
      }

      if (replace) {
        window.history.replaceState(null, "", nextPath);
      } else {
        window.history.pushState(null, "", nextPath);
      }
    },
    [router],
  );

  // Sync active workspace ID and maintain URL when on /workspace or /dashboard
  useEffect(() => {
    if (!activeWorkspace) return;
    if (activeWorkspace.id !== activeWorkspaceId) {
      setActiveWorkspaceId(activeWorkspace.id);
    }
    saveActiveWorkspace(activeWorkspace);

    // If on /workspace or /dashboard without a workspace in the URL, redirect to /workspace/:workspacename
    if (
      !workspaceSlugParam &&
      (pathname?.startsWith("/workspace") || pathname?.startsWith("/dashboard"))
    ) {
      navigateWorkspaceUrl(`/workspace/${toSlug(activeWorkspace.name)}`, true);
    }
  }, [
    activeWorkspace,
    activeWorkspaceId,
    workspaceSlugParam,
    pathname,
    navigateWorkspaceUrl,
  ]);

  const dismissToast = useCallback(() => {
    if (toastTimerRef.current !== null) {
      window.clearTimeout(toastTimerRef.current);
      toastTimerRef.current = null;
    }
    setToast(null);
  }, []);

  const showToast = useCallback(
    (msg: string, tone: "success" | "error" = "success") => {
      if (toastTimerRef.current !== null) {
        window.clearTimeout(toastTimerRef.current);
      }
      setToast({ id: Date.now(), message: msg, tone });
      toastTimerRef.current = window.setTimeout(
        () => {
          setToast(null);
          toastTimerRef.current = null;
        },
        tone === "error" ? 4500 : 3200,
      );
    },
    [],
  );

  useEffect(() => {
    return () => {
      if (toastTimerRef.current !== null) {
        window.clearTimeout(toastTimerRef.current);
      }
    };
  }, []);

  const handleWorkspaceDeleted = useCallback(
    (deletedId: string) => {
      showToast(
        workspaceToDelete
          ? `Workspace "${workspaceToDelete.name}" deleted.`
          : "Workspace deleted.",
      );

      // If the deleted workspace was currently active, switch back to the default workspace
      if (deletedId === activeWorkspaceId) {
        const fallback =
          workspaces.find((w) => w.isDefault && w.ownerId === user?.id) ||
          workspaces[0];
        if (fallback) {
          setActiveWorkspaceId(fallback.id);
          saveActiveWorkspace(fallback);
          navigateWorkspaceUrl(`/workspace/${toSlug(fallback.name)}`, true);
        }
      }
      setWorkspaceToDelete(null);
    },
    [
      activeWorkspaceId,
      workspaces,
      workspaceToDelete,
      showToast,
      navigateWorkspaceUrl,
      user?.id,
    ],
  );

  const workspaceRole = activeWorkspace?.role ?? "member";
  const editableProjects = useMemo(
    () =>
      activeProjects.filter((project) =>
        canEditProject(workspaceRole, project.access === "editor"),
      ),
    [activeProjects, workspaceRole],
  );

  const hasOpenModal =
    isNewFileModalOpen ||
    isCreateProjectModalOpen ||
    isCreateWorkspaceModalOpen ||
    Boolean(workspaceToDelete) ||
    Boolean(projectToArchive) ||
    isInviteModalOpen ||
    isShortcutsModalOpen ||
    Boolean(renameTarget);

  // Synchronize view state from route segments
  useEffect(() => {
    if (
      typeof window !== "undefined" &&
      pathname &&
      normalizePathname(window.location.pathname) !==
        normalizePathname(pathname)
    ) {
      return;
    }

    if (sectionParam === "collaborators") {
      setCurrentView("collaborators");
      return;
    }

    if (sectionParam === "archived") {
      setCurrentView("archived");
      return;
    }

    if (sectionParam === "project") {
      if (projectSlugParam) {
        const matched = findProjectBySlugOrId(allProjects, projectSlugParam);
        if (matched) {
          setCurrentView(`project:${matched.id}`);
        }
      } else {
        setCurrentView("project");
      }
      return;
    }

    if (!sectionParam) {
      setCurrentView("dashboard");
    }
  }, [pathname, sectionParam, projectSlugParam, allProjects]);

  const isOwnerOrAdmin = canWorkspace(workspaceRole, "project:manage");
  const canInviteMembers = Boolean(
    effectiveWorkspaceId && canWorkspace(workspaceRole, "member:invite"),
  );

  // Active chosen project
  const selectedProject = useMemo(() => {
    if (currentView.startsWith("project:")) {
      const pId = currentView.replace("project:", "");
      return allProjects.find((p) => p.id === pId) || null;
    }
    if (
      currentView === "project" &&
      sectionParam === "project" &&
      projectSlugParam &&
      allProjects.length > 0
    ) {
      return findProjectBySlugOrId(allProjects, projectSlugParam);
    }
    return null;
  }, [currentView, sectionParam, projectSlugParam, allProjects]);

  const effectiveSidebarView = selectedProject
    ? `project:${selectedProject.id}`
    : currentView;

  const isArchivedView = currentView === "archived";

  const selectedProjectId = selectedProject?.id ?? "";
  const canCreateInProject =
    selectedProject &&
    !selectedProject.archivedAt &&
    canEditProject(workspaceRole, selectedProject.access === "editor");
  const canManageCanvases =
    selectedProject && !selectedProject.archivedAt && isOwnerOrAdmin;
  const canvasList = useQuery({
    queryKey: ["canvases", selectedProjectId],
    queryFn: () => canvasApi.list(selectedProjectId),
    enabled: Boolean(selectedProjectId),
  });

  const filteredAndSortedFiles = useMemo(() => {
    const query = searchQuery.trim().toLowerCase();
    return (canvasList.data ?? [])
      .filter(
        (file) =>
          file.name.toLowerCase().includes(query) || file.type.includes(query),
      )
      .sort((a, b) => {
        const difference = {
          name: () => a.name.localeCompare(b.name),
          type: () => a.type.localeCompare(b.type),
          created: () => Date.parse(a.createdAt) - Date.parse(b.createdAt),
          edited: () => Date.parse(a.updatedAt) - Date.parse(b.updatedAt),
        }[sortField]();
        return sortDirection === "asc" ? difference : -difference;
      });
  }, [canvasList.data, searchQuery, sortField, sortDirection]);

  // Handlers
  const handleSort = (field: SortField) => {
    if (sortField === field) {
      setSortDirection((prev) => (prev === "asc" ? "desc" : "asc"));
    } else {
      setSortField(field);
      setSortDirection("desc");
    }
  };

  const handleSelectWorkspace = useCallback(
    (wsId: string) => {
      const target = workspaces.find((w) => w.id === wsId);
      if (!target) return;
      setActiveWorkspaceId(wsId);
      saveActiveWorkspace(target);
      setCurrentView("dashboard");
      navigateWorkspaceUrl(`/workspace/${toSlug(target.name)}`);
    },
    [workspaces, navigateWorkspaceUrl],
  );

  const handleSelectView = useCallback(
    (view: string) => {
      setCurrentView(view);
      if (!activeWorkspace) return;
      const wsSlug = toSlug(activeWorkspace.name);

      if (view === "dashboard") {
        navigateWorkspaceUrl(`/workspace/${wsSlug}`);
      } else if (view === "collaborators") {
        navigateWorkspaceUrl(`/workspace/${wsSlug}/collaborators`);
      } else if (view === "project") {
        navigateWorkspaceUrl(`/workspace/${wsSlug}/project`);
      } else if (view === "archived") {
        navigateWorkspaceUrl(`/workspace/${wsSlug}/archived`);
      } else if (view.startsWith("project:")) {
        const pId = view.replace("project:", "");
        const target = allProjects.find((p) => p.id === pId);
        const pSlug = target ? toSlug(target.name) : pId;
        navigateWorkspaceUrl(`/workspace/${wsSlug}/project/${pSlug}`);
      }
    },
    [activeWorkspace, allProjects, navigateWorkspaceUrl],
  );

  const handleSelectProject = useCallback(
    (projectId: string) => {
      setCurrentView(`project:${projectId}`);
      if (!activeWorkspace) return;
      const wsSlug = toSlug(activeWorkspace.name);
      const target = allProjects.find((p) => p.id === projectId);
      const pSlug = target ? toSlug(target.name) : projectId;
      navigateWorkspaceUrl(`/workspace/${wsSlug}/project/${pSlug}`);
    },
    [activeWorkspace, allProjects, navigateWorkspaceUrl],
  );

  // Global Workspace Keyboard Shortcuts & Navigation (Mac-friendly & browser-safe)
  useEffect(() => {
    const handleKeyDown = (e: KeyboardEvent) => {
      if (e.defaultPrevented || e.repeat) return;

      if (e.key === "Escape" && isMobileNavOpen) {
        e.preventDefault();
        setIsMobileNavOpen(false);
        return;
      }

      if (e.key === "Escape" && isProjectHeaderMenuOpen) {
        e.preventDefault();
        setIsProjectHeaderMenuOpen(false);
        return;
      }

      if (isMobile || isEditableEventTarget(e)) return;

      const triggerNewShortcut = () => {
        if (selectedProject) {
          if (!isMobile && canCreateInProject) {
            e.preventDefault();
            setIsNewFileModalOpen(true);
          }
        } else if (
          currentView === "dashboard" ||
          currentView === "all" ||
          currentView === "project"
        ) {
          if (isOwnerOrAdmin) {
            e.preventDefault();
            setIsCreateProjectModalOpen(true);
          }
        }
      };

      // Never intercept ⌘N / Ctrl+N (new browser window); allow ⌥N or plain N
      if (!hasOpenModal && matchesOptionShortcut(e, "KeyN")) {
        triggerNewShortcut();
        return;
      }

      if (
        (e.key === "/" || e.key === "?") &&
        !e.ctrlKey &&
        !e.metaKey &&
        !e.altKey
      ) {
        e.preventDefault();
        setIsShortcutsModalOpen((prev) => !prev);
        return;
      }

      if (hasOpenModal) return;
      if (document.activeElement?.closest('[role="menu"]')) return;
      if (e.ctrlKey || e.metaKey || e.altKey) return;

      // Pressing any arrow key when focus is not yet inside an interactive widget jumps directly onto the cards grid
      if (!e.shiftKey && isDirectionKey(e.key)) {
        const active = document.activeElement as HTMLElement | null;
        const isUnfocusedPage =
          !active ||
          active === document.body ||
          active === document.documentElement ||
          active.id === "workspace-main-content";
        if (isUnfocusedPage && focusActiveGridCard()) {
          e.preventDefault();
          return;
        }
      }

      if (
        !e.shiftKey &&
        isWorkspaceMenuOpen &&
        e.key !== "w" &&
        e.key !== "W"
      ) {
        return;
      }

      if (!e.shiftKey && (e.key === "w" || e.key === "W")) {
        e.preventDefault();
        setIsWorkspaceMenuOpen((prev) => !prev);
      } else if (!e.shiftKey && (e.key === "d" || e.key === "D")) {
        e.preventDefault();
        setCurrentTab("all");
        handleSelectView("dashboard");
      } else if (!e.shiftKey && (e.key === "c" || e.key === "C")) {
        e.preventDefault();
        handleSelectView("collaborators");
      } else if (!e.shiftKey && (e.key === "a" || e.key === "A")) {
        e.preventDefault();
        handleSelectView("archived");
      } else if (!e.shiftKey && (e.key === "p" || e.key === "P")) {
        e.preventDefault();
        handleSelectView("project");
      } else if (!e.shiftKey && (e.key === "n" || e.key === "N")) {
        triggerNewShortcut();
      } else if (
        e.shiftKey &&
        (e.key === "p" || e.key === "P" || e.key === "n" || e.key === "N")
      ) {
        if (isOwnerOrAdmin) {
          e.preventDefault();
          setIsCreateProjectModalOpen(true);
        }
      } else if (
        currentView === "collaborators" &&
        canInviteMembers &&
        e.shiftKey &&
        (e.key === "+" || e.code === "Equal" || e.code === "NumpadAdd")
      ) {
        e.preventDefault();
        setIsInviteModalOpen(true);
      } else if (!e.shiftKey && e.key === "1") {
        e.preventDefault();
        setCurrentTab("all");
      } else if (!e.shiftKey && e.key === "2") {
        e.preventDefault();
        setCurrentTab("recents");
      } else if (!e.shiftKey && e.key === "3") {
        e.preventDefault();
        setCurrentTab("created-by-me");
      } else if (!e.shiftKey && (e.key === "[" || e.key === "Escape")) {
        if (selectedProject) {
          e.preventDefault();
          handleSelectView("dashboard");
        }
      }
    };

    window.addEventListener("keydown", handleKeyDown);
    return () => window.removeEventListener("keydown", handleKeyDown);
  }, [
    canCreateInProject,
    canInviteMembers,
    currentView,
    handleSelectView,
    hasOpenModal,
    isMobile,
    isMobileNavOpen,
    isOwnerOrAdmin,
    isProjectHeaderMenuOpen,
    isWorkspaceMenuOpen,
    selectedProject,
  ]);

  const handleCreateFile = async ({
    projectId,
    ...input
  }: CanvasCreateInput & { projectId: string }) => {
    const created = await canvasApi.create(projectId, input);
    void queryClient.invalidateQueries({ queryKey: ["canvases", projectId] });
    void queryClient.invalidateQueries(
      projectQueries.listByWorkspace(effectiveWorkspaceId),
    );
    router.push(canvasHref(created.id));
  };

  const handleCanvasDeleted = (file: CanvasSummary) => {
    const queryKey = ["canvases", file.projectId];
    queryClient.setQueryData<CanvasSummary[]>(queryKey, (files) =>
      files?.filter(({ id }) => id !== file.id),
    );
    void queryClient.invalidateQueries({ queryKey });
    void queryClient.invalidateQueries(
      projectQueries.listByWorkspace(effectiveWorkspaceId),
    );
    if (user?.id) void forgetOfflineDraft(user.id, file.id).catch(() => {});
    showToast(`Deleted canvas "${file.name}"`);
  };

  const copyPublicPath = useCallback(
    async (path: string, label: string) => {
      const fullUrl =
        typeof window !== "undefined"
          ? `${window.location.origin}${path}`
          : path;
      try {
        await navigator.clipboard.writeText(fullUrl);
        showToast(`${label} copied: ${path}`);
      } catch {
        showToast(`${label}: ${path}`);
      }
    },
    [showToast],
  );

  const handleToggleProjectPublic = useCallback(
    async (projectId: string, isPublic: boolean) => {
      try {
        await setProjectPublicMutation.mutateAsync({ projectId, isPublic });
        if (isPublic) {
          await copyPublicPath(
            publicProjectHref(projectId),
            "Public project link",
          );
        } else {
          showToast("Project is now private");
        }
      } catch (err: unknown) {
        showToast(
          err instanceof Error
            ? err.message
            : "Could not update project visibility",
          "error",
        );
      }
    },
    [setProjectPublicMutation, copyPublicPath, showToast],
  );

  const handleToggleCanvasPublic = useCallback(
    async (file: CanvasSummary, isPublic: boolean) => {
      try {
        const updated = await canvasApi.setPublic(file.id, isPublic);
        const queryKey = ["canvases", updated.projectId];
        queryClient.setQueryData<CanvasSummary[]>(queryKey, (files) =>
          files?.map((item) => (item.id === updated.id ? updated : item)),
        );
        void queryClient.invalidateQueries({ queryKey });
        if (isPublic) {
          await copyPublicPath(publicFileHref(updated.id), "Public file link");
        } else {
          showToast(`"${updated.name}" is now private`);
        }
      } catch (err: unknown) {
        showToast(
          err instanceof Error
            ? err.message
            : "Could not update canvas visibility",
          "error",
        );
      }
    },
    [queryClient, copyPublicPath, showToast],
  );

  const handleCanvasRenamed = async (file: CanvasSummary, nextName: string) => {
    const parsed = canvasRenameSchema.safeParse({ name: nextName });
    if (!parsed.success || parsed.data.name === file.name) return;
    try {
      const updated = await canvasApi.rename(file.id, {
        name: parsed.data.name,
      });
      const queryKey = ["canvases", updated.projectId];
      queryClient.setQueryData<CanvasSummary[]>(queryKey, (files) =>
        files?.map((item) => (item.id === updated.id ? updated : item)),
      );
      void queryClient.invalidateQueries({ queryKey });
      showToast(`Renamed canvas to "${updated.name}"`);
    } catch (err: unknown) {
      showToast(
        err instanceof Error ? err.message : "Could not rename canvas",
        "error",
      );
      throw err;
    }
  };

  const handleCreateProject = ({
    name,
  }: {
    name: string;
    access?: AccessPermission;
    members?: ProjectMemberAssignment[];
  }) => {
    showToast(`Created project "${name}"`);
  };

  const handleCreateWorkspace = (newWorkspace: WorkspaceItem) => {
    setActiveWorkspaceId(newWorkspace.id);
    showToast(`Workspace "${newWorkspace.name}" created`);
  };

  // Filtered projects for dashboard or archived directory
  const filteredProjects = useMemo(() => {
    const targetList = isArchivedView ? archivedProjects : activeProjects;
    if (!searchQuery.trim()) return targetList;
    const q = searchQuery.toLowerCase();
    return targetList.filter((p) => p.name.toLowerCase().includes(q));
  }, [isArchivedView, archivedProjects, activeProjects, searchQuery]);

  const rename = useMutation({
    mutationFn: async ({
      kind,
      id,
      name,
    }: NonNullable<typeof renameTarget>) => {
      if (kind === "project") {
        await updateProjectMutation.mutateAsync({
          projectId: id,
          input: { name },
        });
        if (
          sectionParam === "project" &&
          id === selectedProjectId &&
          activeWorkspace
        ) {
          navigateWorkspaceUrl(
            `/workspace/${toSlug(activeWorkspace.name)}/project/${id}`,
            true,
          );
        }
      } else {
        const updated = await canvasApi.rename(id, { name });
        const queryKey = ["canvases", updated.projectId];
        queryClient.setQueryData<CanvasSummary[]>(queryKey, (files) =>
          files?.map((file) => (file.id === updated.id ? updated : file)),
        );
        void queryClient.invalidateQueries({ queryKey });
      }
    },
    onSuccess: (_result, { kind, name }) => {
      setRenameTarget(null);
      showToast(`Renamed ${kind} to "${name}"`);
    },
  });

  const openRename = (target: NonNullable<typeof renameTarget>) => {
    rename.reset();
    setNewName(target.name);
    setRenameTarget(target);
  };
  const canRename =
    isOwnerOrAdmin &&
    (renameTarget?.kind === "project" ||
      (renameTarget?.kind === "canvas" && canManageCanvases));
  const validName = projectUpdateSchema.safeParse({ name: newName });

  const requestArchiveProject = (projectId: string) => {
    const proj = allProjects.find((p) => p.id === projectId);
    if (proj) setProjectToArchive(proj);
  };

  const confirmArchiveProject = async () => {
    if (!projectToArchive || archiveProjectMutation.isPending) return;
    const target = projectToArchive;
    try {
      await archiveProjectMutation.mutateAsync(target.id);
      setProjectToArchive(null);
      if (currentView === `project:${target.id}`) {
        handleSelectView("dashboard");
      }
      showToast(`Archived project "${target.name}"`);
    } catch (err: unknown) {
      showToast(
        err instanceof Error ? err.message : "Failed to archive project",
        "error",
      );
    }
  };

  const handleUnarchiveProject = async (projectId: string) => {
    const proj = allProjects.find((p) => p.id === projectId);
    try {
      await unarchiveProjectMutation.mutateAsync(projectId);
      showToast(`Unarchived project "${proj?.name || ""}"`);
    } catch (err: unknown) {
      showToast(
        err instanceof Error ? err.message : "Failed to unarchive project",
        "error",
      );
    }
  };

  const handlePermanentlyDeleteProject = async (projectId: string) => {
    const proj = allProjects.find((p) => p.id === projectId);
    try {
      await permanentlyDeleteProjectMutation.mutateAsync(projectId);
      queryClient.removeQueries({ queryKey: ["canvases", projectId] });
      if (currentView === `project:${projectId}`) {
        setCurrentView("dashboard");
      }
      showToast(`Permanently deleted project "${proj?.name || ""}"`);
    } catch (err: unknown) {
      const message =
        err instanceof Error
          ? err.message
          : "Failed to permanently delete project";
      showToast(message, "error");
      throw err;
    }
  };

  return (
    <div className="flex h-dvh w-full overflow-hidden bg-[var(--paper-desk)] text-[var(--ink)] transition-colors duration-200 font-brand-sans">
      <a
        href="#workspace-main-content"
        className="sr-only focus:not-sr-only focus:fixed focus:top-3 focus:left-3 focus:z-[100] focus:border-2 focus:border-[#111111] focus:bg-[#e9ffa3] focus:px-3.5 focus:py-2 focus:font-mono focus:text-xs focus:font-bold focus:text-[#111111] focus:shadow-lg focus:outline-none"
      >
        Skip to main content
      </a>

      {/* Left Sidebar (fixed drawer on mobile/tablet, static column on desktop) */}
      <WorkspaceSidebar
        currentView={effectiveSidebarView}
        onSelectView={(view) => {
          handleSelectView(view);
          setIsMobileNavOpen(false);
        }}
        projects={activeProjects}
        onOpenNewProjectModal={
          !isMobile && isOwnerOrAdmin
            ? () => {
                setIsMobileNavOpen(false);
                setIsCreateProjectModalOpen(true);
              }
            : undefined
        }
        workspaces={workspaces}
        activeWorkspaceId={activeWorkspaceId}
        onSelectWorkspace={(wsId) => {
          handleSelectWorkspace(wsId);
          setIsMobileNavOpen(false);
        }}
        onOpenNewWorkspaceModal={() => {
          setIsMobileNavOpen(false);
          setIsCreateWorkspaceModalOpen(true);
        }}
        onDeleteWorkspace={(ws) => {
          setIsMobileNavOpen(false);
          setWorkspaceToDelete(ws);
        }}
        onLeaveWorkspace={() => {
          setIsMobileNavOpen(false);
          router.replace("/workspace");
        }}
        workspaceMenuOpen={isWorkspaceMenuOpen}
        onWorkspaceMenuOpenChange={setIsWorkspaceMenuOpen}
        mobileOpen={isMobileNavOpen}
        onCloseMobile={() => setIsMobileNavOpen(false)}
      />

      {/* Main Content Area */}
      <div className="flex h-dvh min-w-0 flex-1 flex-col overflow-hidden">
        {/* Top Header Bar */}
        <WorkspaceHeader
          searchQuery={searchQuery}
          onSearchChange={setSearchQuery}
          onOpenMobileNav={() => setIsMobileNavOpen(true)}
          onLogoClick={() => handleSelectView("dashboard")}
        />

        {/* Content Body with Technical Grid Paper */}
        <main
          id="workspace-main-content"
          tabIndex={-1}
          className="grid-paper relative min-h-0 flex-1 overflow-y-auto p-4 outline-none sm:p-6 md:p-8 animate-in fade-in-0 duration-200 ease-out"
        >
          <div className="mx-auto max-w-6xl space-y-4 pb-16 sm:space-y-6 sm:pb-20">
            {currentView === "collaborators" ? (
              <CollaboratorsDirectory
                workspaceId={effectiveWorkspaceId}
                workspaceName={activeWorkspace?.name}
                workspaceRole={activeWorkspace?.role}
                isDefaultWorkspace={activeWorkspace?.isDefault}
                onOpenInvite={
                  canInviteMembers
                    ? () => setIsInviteModalOpen(true)
                    : undefined
                }
              />
            ) : (
              <>
                {/* Project Header when a project is chosen */}
                {selectedProject && (
                  <div className="relative pt-2">
                    <RoughBox
                      seed={9}
                      fill="var(--paper-sheet)"
                      amp={1.35}
                      rings="none"
                      tape="none"
                      ruled={false}
                      shadow="drop-shadow(3px 4px 0 rgba(21,20,15,0.12))"
                      className="w-full"
                    >
                      {selectedProject.isPublic &&
                        !selectedProject.archivedAt && (
                          <svg
                            viewBox="0 0 96 96"
                            width="104"
                            height="104"
                            role="img"
                            aria-label="Public project"
                            className="pointer-events-none absolute -top-[13px] -right-[13px] z-20 overflow-visible select-none drop-shadow-[0_2px_0_rgba(17,17,17,0.16)]"
                          >
                            {/* Folded back flaps wrapping behind the top and right card edges */}
                            <path
                              d="M 14 7 L 14 16 L 23 16 Z"
                              fill="#9b77e0"
                              stroke="#111111"
                              strokeWidth="1.75"
                              strokeLinejoin="round"
                            />
                            <path
                              d="M 89 82 L 80 82 L 80 73 Z"
                              fill="#9b77e0"
                              stroke="#111111"
                              strokeWidth="1.75"
                              strokeLinejoin="round"
                            />
                            {/* Main diagonal corner ribbon */}
                            <path
                              d="M 14 7 L 44 7 L 89 52 L 89 82 Z"
                              fill="#d3b8fc"
                              stroke="#111111"
                              strokeWidth="1.8"
                              strokeLinejoin="round"
                            />
                            <text
                              x="59"
                              y="37"
                              textAnchor="middle"
                              dominantBaseline="central"
                              transform="rotate(45 59 37)"
                              fill="#111111"
                              className="font-mono text-[10.5px] font-bold uppercase tracking-[0.14em]"
                            >
                              PUBLIC
                            </text>
                          </svg>
                        )}
                      <div className="px-5 py-6 sm:px-7 sm:py-7">
                        <div className="flex items-center justify-between gap-3">
                          <div className="min-w-0 flex-1">
                            <h1 className="font-notebook-title truncate text-3xl leading-[1.08] font-bold tracking-tight text-[var(--ink)] sm:text-4xl md:text-[2.75rem]">
                              {selectedProject.name}
                            </h1>
                            {selectedProject.description && (
                              <p className="mt-1 truncate font-mono text-xs text-[var(--ink-mute)]">
                                {selectedProject.description}
                              </p>
                            )}
                          </div>

                          <div className="flex shrink-0 items-center gap-2">
                            {isOwnerOrAdmin && selectedProject.archivedAt && (
                              <Button
                                type="button"
                                size="sm"
                                disabled={unarchiveProjectMutation.isPending}
                                onClick={() =>
                                  void handleUnarchiveProject(
                                    selectedProject.id,
                                  )
                                }
                              >
                                <ArchiveRestore aria-hidden="true" />
                                Unarchive
                              </Button>
                            )}
                            {isOwnerOrAdmin && (
                              <div className="relative">
                                <button
                                  type="button"
                                  aria-label="Project actions"
                                  onClick={() =>
                                    setIsProjectHeaderMenuOpen(
                                      !isProjectHeaderMenuOpen,
                                    )
                                  }
                                  className="paper-btn paper-btn--white paper-btn--shadow flex h-9 w-9 cursor-pointer items-center justify-center p-0 select-none sm:h-8 sm:w-8"
                                >
                                  <MoreHorizontal className="h-4 w-4 stroke-[2.2]" />
                                </button>

                                {isProjectHeaderMenuOpen && (
                                  <>
                                    <div
                                      className="fixed inset-0 z-40"
                                      onClick={() =>
                                        setIsProjectHeaderMenuOpen(false)
                                      }
                                    />
                                    <div
                                      className="paper-box paper-box--notepad paper-box--shadow absolute top-full right-0 z-50 mt-2 w-48 p-1.5 text-xs animate-in fade-in-50 duration-150"
                                      onClick={(e) => e.stopPropagation()}
                                    >
                                      <button
                                        type="button"
                                        onClick={() => {
                                          setIsProjectHeaderMenuOpen(false);
                                          openRename({
                                            kind: "project",
                                            id: selectedProject.id,
                                            name: selectedProject.name,
                                          });
                                        }}
                                        className="flex w-full cursor-pointer items-center gap-2 px-2.5 py-1.5 text-left font-mono font-bold text-[var(--ink)] hover:bg-[#E9FFA3] hover:text-[#111111]"
                                      >
                                        <Pencil className="h-3.5 w-3.5 stroke-[2]" />
                                        <span>Rename Project</span>
                                      </button>
                                      {!selectedProject.archivedAt &&
                                        (selectedProject.isPublic ? (
                                          <>
                                            <button
                                              type="button"
                                              onClick={() => {
                                                setIsProjectHeaderMenuOpen(
                                                  false,
                                                );
                                                void copyPublicPath(
                                                  publicProjectHref(
                                                    selectedProject.id,
                                                  ),
                                                  "Public project link",
                                                );
                                              }}
                                              className="flex w-full cursor-pointer items-center gap-2 px-2.5 py-1.5 text-left font-mono font-bold text-[var(--ink)] hover:bg-[#E9FFA3] hover:text-[#111111]"
                                            >
                                              <Link2 className="h-3.5 w-3.5 stroke-[2]" />
                                              <span>Copy Public Link</span>
                                            </button>
                                            <button
                                              type="button"
                                              onClick={() => {
                                                setIsProjectHeaderMenuOpen(
                                                  false,
                                                );
                                                void handleToggleProjectPublic(
                                                  selectedProject.id,
                                                  false,
                                                );
                                              }}
                                              className="flex w-full cursor-pointer items-center gap-2 px-2.5 py-1.5 text-left font-mono font-bold text-[var(--ink)] hover:bg-[#E9FFA3] hover:text-[#111111]"
                                            >
                                              <Lock className="h-3.5 w-3.5 stroke-[2]" />
                                              <span>Make Private</span>
                                            </button>
                                          </>
                                        ) : (
                                          <button
                                            type="button"
                                            onClick={() => {
                                              setIsProjectHeaderMenuOpen(false);
                                              void handleToggleProjectPublic(
                                                selectedProject.id,
                                                true,
                                              );
                                            }}
                                            className="flex w-full cursor-pointer items-center gap-2 px-2.5 py-1.5 text-left font-mono font-bold text-[var(--ink)] hover:bg-[#E9FFA3] hover:text-[#111111]"
                                          >
                                            <Globe className="h-3.5 w-3.5 stroke-[2]" />
                                            <span>Make Public</span>
                                          </button>
                                        ))}
                                      {!selectedProject.archivedAt && (
                                        <button
                                          type="button"
                                          onClick={() => {
                                            setIsProjectHeaderMenuOpen(false);
                                            requestArchiveProject(
                                              selectedProject.id,
                                            );
                                          }}
                                          className="flex w-full cursor-pointer items-center gap-2 px-2.5 py-1.5 text-left font-mono font-bold text-[var(--danger-ink)] hover:bg-[var(--danger-fill)]"
                                        >
                                          <Trash2 className="h-3.5 w-3.5 stroke-[2]" />
                                          <span>Archive Project</span>
                                        </button>
                                      )}
                                    </div>
                                  </>
                                )}
                              </div>
                            )}
                          </div>
                        </div>
                      </div>
                    </RoughBox>
                  </div>
                )}

                {/* Clean Editorial Section Header, Filter Pills & Sort Controls */}
                <div className="space-y-3 pt-1">
                  <div className="flex flex-wrap items-center justify-between gap-3">
                    <div className="flex shrink-0 items-baseline gap-2">
                      <h2 className="font-notebook-title text-lg font-bold text-[var(--ink)]">
                        {selectedProject
                          ? "Canvases"
                          : isArchivedView
                            ? "Archived projects"
                            : "Projects"}
                      </h2>
                      <span className="font-mono text-xs text-[var(--ink-mute)] tabular-nums">
                        (
                        {selectedProject
                          ? filteredAndSortedFiles.length
                          : filteredProjects.length}
                        )
                      </span>
                    </div>

                    <div className="hidden min-w-6 flex-1 border-t border-[var(--ink)]/15 sm:block" />

                    {selectedProject && filteredAndSortedFiles.length > 1 && (
                      <>
                        {/* Compact sort select on mobile */}
                        <div className="paper-box paper-box--sm paper-box--white flex items-center px-2 py-0.5 sm:hidden">
                          <select
                            aria-label="Sort canvases"
                            value={sortField}
                            onChange={(e) => {
                              const next = e.target.value as SortField;
                              setSortField(next);
                              setSortDirection(
                                next === "name" || next === "type"
                                  ? "asc"
                                  : "desc",
                              );
                            }}
                            className="cursor-pointer bg-transparent font-mono text-[11px] font-bold text-[var(--ink)] outline-none"
                          >
                            <option value="edited">Sort: Edited</option>
                            <option value="created">Sort: Created</option>
                            <option value="name">Sort: Name</option>
                            <option value="type">Sort: Type</option>
                          </select>
                        </div>

                        {/* Inline sort controls on sm+ */}
                        <div
                          className="hidden items-center gap-1 font-mono text-[11px] sm:flex"
                          role="group"
                          aria-label="Sort canvases"
                        >
                          <span className="mr-1 text-[var(--ink-faint)]">
                            Sort:
                          </span>
                          {(
                            [
                              { id: "edited", label: "Edited" },
                              { id: "created", label: "Created" },
                              { id: "name", label: "Name" },
                              { id: "type", label: "Type" },
                            ] as { id: SortField; label: string }[]
                          ).map((opt) => {
                            const active = sortField === opt.id;
                            return (
                              <button
                                key={opt.id}
                                type="button"
                                onClick={() => handleSort(opt.id)}
                                className={
                                  active
                                    ? "paper-box paper-box--sm paper-box--cream cursor-pointer px-2 py-0.5 font-bold text-[var(--ink)]"
                                    : "cursor-pointer px-1.5 py-0.5 text-[var(--ink-mute)] hover:text-[var(--ink)]"
                                }
                              >
                                {opt.label}
                                {active && (
                                  <span className="ml-1">
                                    {sortDirection === "asc" ? "↑" : "↓"}
                                  </span>
                                )}
                              </button>
                            );
                          })}
                        </div>
                      </>
                    )}

                    {!selectedProject && searchQuery.trim() !== "" && (
                      <span className="shrink-0 font-mono text-xs text-[var(--ink-mute)] tabular-nums">
                        Showing {filteredProjects.length} of{" "}
                        {isArchivedView
                          ? archivedProjects.length
                          : activeProjects.length}
                      </span>
                    )}
                  </div>

                  {!isArchivedView && (
                    <WorkspaceFilterTabs
                      currentTab={currentTab}
                      onSelectTab={setCurrentTab}
                    />
                  )}
                </div>

                {/* If viewing a project, render FilesTable. If on Dashboard, render ProjectsTable */}
                {selectedProject ? (
                  canvasList.isPending ? (
                    <p role="status">Loading canvases…</p>
                  ) : canvasList.isError ? (
                    <p role="alert">
                      Could not load canvases.{" "}
                      <button
                        type="button"
                        className="underline"
                        onClick={() => void canvasList.refetch()}
                      >
                        Retry
                      </button>
                    </p>
                  ) : (
                    <FilesTable
                      key={selectedProjectId}
                      files={filteredAndSortedFiles}
                      sortField={sortField}
                      sortDirection={sortDirection}
                      onSort={handleSort}
                      isProjectPublic={Boolean(selectedProject.isPublic)}
                      onCanvasDeleted={
                        canManageCanvases ? handleCanvasDeleted : undefined
                      }
                      onRenameCanvas={
                        canManageCanvases ? handleCanvasRenamed : undefined
                      }
                      onToggleCanvasPublic={
                        canManageCanvases ? handleToggleCanvasPublic : undefined
                      }
                      onCopyCanvasPublicLink={
                        canManageCanvases
                          ? (fileId) =>
                              void copyPublicPath(
                                publicFileHref(fileId),
                                "Public file link",
                              )
                          : undefined
                      }
                      onCopyProjectPublicLink={
                        canManageCanvases && selectedProject.isPublic
                          ? () =>
                              void copyPublicPath(
                                publicProjectHref(selectedProject.id),
                                "Public project link",
                              )
                          : undefined
                      }
                      onOpenNewFileModal={
                        !isMobile && canCreateInProject
                          ? () => setIsNewFileModalOpen(true)
                          : undefined
                      }
                    />
                  )
                ) : effectiveWorkspaceId && projectsQuery.isPending ? (
                  <p role="status">Loading projects…</p>
                ) : projectsQuery.isError && !projectsData ? (
                  <p role="alert">
                    Could not load projects.{" "}
                    <button
                      type="button"
                      className="underline"
                      onClick={() => void projectsQuery.refetch()}
                    >
                      Retry
                    </button>
                  </p>
                ) : (
                  <ProjectsTable
                    projects={filteredProjects}
                    isArchived={isArchivedView}
                    currentUserRole={activeWorkspace?.role || "member"}
                    onSelectProject={handleSelectProject}
                    onRenameProject={
                      isOwnerOrAdmin
                        ? (id, name) =>
                            openRename({ kind: "project", id, name })
                        : undefined
                    }
                    onToggleProjectPublic={
                      isOwnerOrAdmin
                        ? (id, isPublic) =>
                            void handleToggleProjectPublic(id, isPublic)
                        : undefined
                    }
                    onCopyProjectPublicLink={
                      isOwnerOrAdmin
                        ? (id) =>
                            void copyPublicPath(
                              publicProjectHref(id),
                              "Public project link",
                            )
                        : undefined
                    }
                    onArchiveProject={
                      isOwnerOrAdmin ? requestArchiveProject : undefined
                    }
                    onUnarchiveProject={
                      isOwnerOrAdmin ? handleUnarchiveProject : undefined
                    }
                    onPermanentlyDeleteProject={
                      activeWorkspace?.role === "owner"
                        ? handlePermanentlyDeleteProject
                        : undefined
                    }
                    onOpenNewProjectModal={
                      !isMobile && isOwnerOrAdmin
                        ? () => setIsCreateProjectModalOpen(true)
                        : undefined
                    }
                    workspaceId={effectiveWorkspaceId}
                  />
                )}
              </>
            )}
          </div>
        </main>
      </div>

      {/* Floating Help / Shortcuts Button in bottom-right corner */}
      <div className="fixed right-5 bottom-5 z-30 hidden md:block">
        <button
          type="button"
          aria-label="Keyboard shortcuts and help"
          onClick={() => setIsShortcutsModalOpen(true)}
          className="w-9 h-9 paper-btn paper-btn--help paper-btn--shadow cursor-pointer"
          title="Keyboard shortcuts (/)"
        >
          <HelpCircle className="w-4 h-4 stroke-[2.2]" />
        </button>
      </div>

      {/* Modals */}
      {!isMobile && isNewFileModalOpen && editableProjects.length > 0 && (
        <NewFileModal
          onClose={() => setIsNewFileModalOpen(false)}
          projects={editableProjects}
          defaultProjectId={
            canCreateInProject ? selectedProjectId : editableProjects[0].id
          }
          onCreateFile={handleCreateFile}
        />
      )}

      <CreateProjectModal
        isOpen={!isMobile && isCreateProjectModalOpen}
        onClose={() => setIsCreateProjectModalOpen(false)}
        workspaceId={effectiveWorkspaceId}
        onCreateProject={handleCreateProject}
      />

      <CreateWorkspaceModal
        isOpen={isCreateWorkspaceModalOpen}
        onClose={() => setIsCreateWorkspaceModalOpen(false)}
        onCreateWorkspace={handleCreateWorkspace}
      />

      <DeleteWorkspaceModal
        isOpen={Boolean(workspaceToDelete)}
        onClose={() => setWorkspaceToDelete(null)}
        workspace={workspaceToDelete}
        onDeleted={handleWorkspaceDeleted}
      />

      <Dialog
        open={Boolean(projectToArchive)}
        onOpenChange={(open) => {
          if (!open && !archiveProjectMutation.isPending) {
            setProjectToArchive(null);
          }
        }}
      >
        <DialogContent showCloseButton={false}>
          <DialogTitle>Archive project?</DialogTitle>
          <DialogDescription className="wrap-anywhere">
            “{projectToArchive?.name}” will be moved to Archived. Any public
            links for this project or its canvases will stop working until it is
            unarchived.
          </DialogDescription>
          <div className="flex flex-col-reverse gap-2.5 border-t border-dashed border-[var(--ink)]/25 pt-3 sm:flex-row sm:justify-end">
            <Button
              type="button"
              variant="outline"
              disabled={archiveProjectMutation.isPending}
              onClick={() => setProjectToArchive(null)}
            >
              Cancel
            </Button>
            <Button
              type="button"
              variant="destructive"
              disabled={archiveProjectMutation.isPending}
              onClick={() => void confirmArchiveProject()}
            >
              {archiveProjectMutation.isPending
                ? "Archiving…"
                : "Archive project"}
            </Button>
          </div>
        </DialogContent>
      </Dialog>

      <Dialog
        open={Boolean(canRename && renameTarget)}
        onOpenChange={(open) => {
          if (!open && !rename.isPending) setRenameTarget(null);
        }}
      >
        <DialogContent showCloseButton={false}>
          <DialogTitle>Rename {renameTarget?.kind}</DialogTitle>
          <form
            className="space-y-4"
            onSubmit={(event) => {
              event.preventDefault();
              if (
                canRename &&
                renameTarget &&
                validName.success &&
                validName.data.name !== renameTarget.name &&
                !rename.isPending
              ) {
                rename.mutate({ ...renameTarget, name: validName.data.name });
              }
            }}
          >
            <label className="grid gap-1.5 font-mono text-xs font-bold uppercase tracking-wider text-[var(--ink)]">
              New name
              <Input
                value={newName}
                maxLength={
                  projectUpdateSchema.shape.name.maxLength ?? undefined
                }
                onChange={(event) => setNewName(event.target.value)}
                disabled={rename.isPending}
                required
              />
            </label>
            {rename.isError && (
              <p
                role="alert"
                className="paper-box paper-box--sm paper-box--danger px-3 py-2 font-mono text-xs font-bold"
              >
                {rename.error.message}
              </p>
            )}
            <div className="flex flex-wrap justify-end gap-2.5 border-t border-dashed border-[var(--ink)]/25 pt-3">
              <Button
                type="button"
                variant="outline"
                disabled={rename.isPending}
                onClick={() => setRenameTarget(null)}
              >
                Cancel
              </Button>
              <Button
                type="submit"
                disabled={
                  !validName.success ||
                  validName.data.name === renameTarget?.name ||
                  rename.isPending
                }
              >
                {rename.isPending ? "Saving…" : "Save name"}
              </Button>
            </div>
          </form>
        </DialogContent>
      </Dialog>

      <InviteModal
        key={effectiveWorkspaceId}
        isOpen={isInviteModalOpen}
        onClose={() => setIsInviteModalOpen(false)}
        workspaceId={effectiveWorkspaceId}
        workspaceName={activeWorkspace?.name}
        currentUserId={user?.id}
        canChangeMemberRoles={canWorkspace(
          activeWorkspace?.role ?? "member",
          "admin:manage",
        )}
        canInviteMembers={canWorkspace(
          activeWorkspace?.role ?? "member",
          "member:invite",
        )}
      />

      <ShortcutsModal
        isOpen={!isMobile && isShortcutsModalOpen}
        onClose={() => setIsShortcutsModalOpen(false)}
      />

      {/* Action Toast */}
      {toast && (
        <div
          key={toast.id}
          role={toast.tone === "error" ? "alert" : "status"}
          aria-live={toast.tone === "error" ? "assertive" : "polite"}
          className="pointer-events-none fixed inset-x-4 bottom-4 z-50 flex justify-center sm:inset-x-auto sm:right-6 sm:bottom-6 sm:justify-end"
        >
          <div
            className={`paper-box paper-box--shadow pointer-events-auto flex w-full max-w-sm items-center gap-3 px-3.5 py-2.5 drop-shadow-[0_6px_14px_rgba(17,17,17,0.22)] sm:w-auto sm:min-w-[260px] sm:max-w-md animate-in fade-in-0 slide-in-from-bottom-2 duration-200 ${
              toast.tone === "error"
                ? "paper-box--danger-solid text-white"
                : "paper-box--ink text-[#faf7f2] dark:text-[#111111]"
            }`}
          >
            <span
              aria-hidden="true"
              className={`flex h-6 w-6 shrink-0 items-center justify-center border-[1.5px] ${
                toast.tone === "error"
                  ? "border-white/80 bg-white text-[#c92a2a]"
                  : "border-[#E9FFA3] bg-[#E9FFA3] text-[#111111] dark:border-[#111111]"
              }`}
            >
              {toast.tone === "error" ? (
                <AlertCircle className="h-3.5 w-3.5 stroke-[2.4]" />
              ) : (
                <Check className="h-3.5 w-3.5 stroke-[2.8]" />
              )}
            </span>
            <p className="min-w-0 flex-1 font-mono text-xs leading-snug font-semibold break-words">
              {toast.message}
            </p>
            <button
              type="button"
              onClick={dismissToast}
              aria-label="Dismiss notification"
              className="flex h-6 w-6 shrink-0 cursor-pointer items-center justify-center opacity-70 transition-opacity hover:opacity-100"
            >
              <X className="h-3.5 w-3.5 stroke-[2.4]" />
            </button>
          </div>
        </div>
      )}
    </div>
  );
}
