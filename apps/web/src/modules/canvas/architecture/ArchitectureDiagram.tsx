import { useEffect, useMemo, useState, type KeyboardEvent } from "react";
import {
  Background,
  BackgroundVariant,
  ReactFlow,
  type Node,
  type NodeProps,
  type ReactFlowInstance,
} from "@xyflow/react";
import {
  ArrowRight,
  Box,
  Focus,
  FolderPlus,
  Link2,
  Lock,
  LockOpen,
  Maximize2,
  Minimize2,
  Minus,
  Plus,
  X,
} from "lucide-react";
import type { ChangeSpec } from "@codemirror/state";
import {
  addArchitectureItem,
  architectureItems,
  architectureLabel,
  connectArchitectureServices,
} from "./architecture-source";
import {
  architectureGeometry,
  type DiagramTarget,
} from "./architecture-geometry";
import "@xyflow/react/dist/style.css";
import {
  MobileSourceOverlay,
  MobileSourceToggleButton,
} from "../MobileSourceOverlay";
import styles from "./ArchitectureCanvas.module.css";

type Item = ReturnType<typeof architectureItems>[number];
type Mode =
  | { type: "add"; kind: Item["kind"]; parent: string }
  | { type: "inspect"; id: string }
  | { type: "connect"; from?: string };

type DiagramNode = Node<
  {
    svg: string;
    targets: DiagramTarget[];
    selected?: string;
    connecting: boolean;
    disabled: boolean;
    activate: (item: Item) => void;
  },
  "architecture"
>;

function DiagramArtwork({ data }: NodeProps<DiagramNode>) {
  return (
    <div className={styles.artwork}>
      <img
        alt="Architecture diagram"
        draggable={false}
        src={`data:image/svg+xml;charset=utf-8,${encodeURIComponent(data.svg)}`}
      />
      {data.targets.map((item) => {
        const selected = item.id === data.selected;
        const ineligible = data.connecting && item.kind !== "service";
        return (
          <button
            key={item.id}
            type="button"
            className={`${styles.target} nopan`}
            data-kind={item.kind}
            data-connecting={data.connecting}
            aria-label={`${item.kind === "group" ? "Group" : "Service"}: ${item.label || item.id}`}
            aria-pressed={selected}
            title={item.label || item.id}
            disabled={data.disabled || ineligible}
            style={{
              left: item.x,
              top: item.y,
              width: item.width,
              height: item.height,
            }}
            onClick={(event) => {
              event.stopPropagation();
              data.activate(item);
            }}
          />
        );
      })}
    </div>
  );
}

const nodeTypes = { architecture: DiagramArtwork };
const fitOptions = { padding: 0.2, maxZoom: 1.25 };

export function ArchitectureDiagram({
  preview,
  source = "",
  paused,
  invalid,
  readOnly,
  locked = false,
  viewOnlyMobile = false,
  canLock = false,
  onToggleLock,
  fullscreen = false,
  onToggleFullscreen,
  error,
  applyEdit,
}: {
  preview?: { svg: string; source: string };
  source?: string;
  paused: boolean;
  invalid: boolean;
  readOnly: boolean;
  locked?: boolean;
  viewOnlyMobile?: boolean;
  canLock?: boolean;
  onToggleLock?: () => void;
  fullscreen?: boolean;
  onToggleFullscreen?: () => void;
  error?: string;
  applyEdit: (change: (source: string) => ChangeSpec) => boolean;
}) {
  const [mode, setMode] = useState<Mode>();
  const [showMobileSource, setShowMobileSource] = useState(false);
  const [message, setMessage] = useState("");
  const [actionError, setActionError] = useState("");
  const [connectionLabel, setConnectionLabel] = useState("");
  const [flow, setFlow] = useState<ReactFlowInstance<DiagramNode>>();
  const [zoom, setZoom] = useState(1);
  const items = useMemo(
    () => architectureItems(preview?.source ?? ""),
    [preview],
  );
  const geometry = useMemo(
    () => preview && architectureGeometry(preview.svg, items),
    [preview, items],
  );
  const activeMode = readOnly ? undefined : mode;
  const activeId =
    activeMode?.type === "inspect"
      ? activeMode.id
      : activeMode?.type === "connect"
        ? activeMode.from
        : undefined;
  const active = items.find(({ id }) => id === activeId);
  const connecting = activeMode?.type === "connect";
  const canEdit = !readOnly && !paused;
  const services = items.filter(({ kind }) => kind === "service");
  const groups = items.filter(({ kind }) => kind === "group");

  useEffect(() => {
    if (!fullscreen || !onToggleFullscreen) return;
    const onKeyDown = (event: globalThis.KeyboardEvent) => {
      if (event.key === "Escape" && !activeMode) {
        onToggleFullscreen();
      }
    };
    window.addEventListener("keydown", onKeyDown);
    return () => window.removeEventListener("keydown", onKeyDown);
  }, [activeMode, fullscreen, onToggleFullscreen]);

  function open(next?: Mode) {
    setActionError("");
    setMessage("");
    setConnectionLabel("");
    setMode(next);
  }

  function apply(change: (source: string) => ChangeSpec) {
    setActionError("");
    try {
      return applyEdit(change);
    } catch (cause) {
      setActionError(cause instanceof Error ? cause.message : String(cause));
      return false;
    }
  }

  function activate(item: Item) {
    if (!canEdit) return;
    if (!connecting) return open({ type: "inspect", id: item.id });
    if (item.kind !== "service") return;
    if (!active) return open({ type: "connect", from: item.id });
    if (active.id === item.id) return open({ type: "connect" });
    if (
      apply((source) =>
        connectArchitectureServices(
          source,
          active.id,
          item.id,
          connectionLabel,
        ),
      )
    ) {
      open();
      setMessage(
        `Connected ${active.label || active.id} to ${item.label || item.id}.`,
      );
    }
  }

  function add(kind: Item["kind"], parent = "") {
    open({ type: "add", kind, parent });
  }

  function navigate(event: KeyboardEvent<HTMLDivElement>) {
    if (!flow || event.target !== event.currentTarget) return;
    const { x, y, zoom } = flow.getViewport();
    const arrows: Record<string, [number, number]> = {
      ArrowLeft: [48, 0],
      ArrowRight: [-48, 0],
      ArrowUp: [0, 48],
      ArrowDown: [0, -48],
    };
    if (arrows[event.key]) {
      event.preventDefault();
      const [dx, dy] = arrows[event.key];
      void flow.setViewport({ x: x + dx, y: y + dy, zoom });
    }
    if (["+", "=", "-", "0"].includes(event.key)) {
      event.preventDefault();
      if (event.key === "0") void flow.fitView(fitOptions);
      else if (event.key === "-") void flow.zoomOut();
      else void flow.zoomIn();
    }
  }

  const nodes: DiagramNode[] =
    geometry && preview
      ? [
          {
            id: "diagram",
            type: "architecture",
            position: { x: geometry.bounds.x, y: geometry.bounds.y },
            width: geometry.bounds.width,
            height: geometry.bounds.height,
            data: {
              svg: preview.svg,
              targets: geometry.targets,
              selected: active?.id,
              connecting,
              disabled: !canEdit,
              activate,
            },
            draggable: false,
            selectable: false,
            focusable: false,
          },
        ]
      : [];

  return (
    <section
      className={`${styles.panel} ${styles.diagram} ${fullscreen ? "" : "canvas-pane"}`}
      aria-label="Diagram pane"
      onKeyDown={(event) => {
        if (event.key === "Escape" && activeMode) {
          event.preventDefault();
          open();
        }
      }}
    >
      <header className={styles.diagramHeader}>
        <div className={styles.diagramTitleGroup}>
          <h2>Architecture diagram</h2>
          {(viewOnlyMobile || locked) && (
            <span className="paper-box paper-box--sm paper-box--tan px-2 py-0.5 font-mono text-[10px] font-bold uppercase">
              {viewOnlyMobile ? "View only" : "Locked"}
            </span>
          )}
        </div>

        <div className={styles.headerControls}>
          {!readOnly && (
            <div
              className={styles.toolGroup}
              role="group"
              aria-label="Diagram editing tools"
            >
              <button
                type="button"
                className="paper-btn paper-btn--white h-7.5 px-2.5 text-xs"
                disabled={!canEdit}
                onClick={() =>
                  add("service", active?.kind === "group" ? active.id : "")
                }
              >
                <Plus size={14} aria-hidden="true" /> Service
              </button>
              <button
                type="button"
                className="paper-btn paper-btn--white h-7.5 px-2.5 text-xs"
                disabled={!canEdit}
                onClick={() =>
                  add("group", active?.kind === "group" ? active.id : "")
                }
              >
                <FolderPlus size={14} aria-hidden="true" /> Group
              </button>
              <button
                type="button"
                className={`paper-btn h-7.5 px-2.5 text-xs ${
                  connecting ? "paper-btn--lime" : "paper-btn--white"
                }`}
                disabled={!canEdit || services.length < 2}
                title={
                  services.length < 2
                    ? "Add two services to connect"
                    : "Connect two services"
                }
                aria-pressed={connecting}
                onClick={() =>
                  connecting
                    ? open()
                    : open({
                        type: "connect",
                        from:
                          active?.kind === "service" ? active.id : undefined,
                      })
                }
              >
                <Link2 size={15} aria-hidden="true" /> Connect
              </button>
            </div>
          )}

          {canLock && onToggleLock && (
            <button
              type="button"
              aria-pressed={locked}
              aria-label={
                locked ? "Unlock canvas editing" : "Lock canvas editing"
              }
              title={
                locked ? "Unlock editing" : "Lock editing in editor and diagram"
              }
              onClick={() => {
                open();
                onToggleLock();
              }}
              className={`paper-btn h-7.5 px-2.5 text-xs ${
                locked ? "paper-btn--lime" : "paper-btn--white"
              }`}
            >
              {locked ? (
                <Lock size={13} aria-hidden="true" />
              ) : (
                <LockOpen size={13} aria-hidden="true" />
              )}
              <span>{locked ? "Locked" : "Lock"}</span>
            </button>
          )}

          {viewOnlyMobile && (
            <MobileSourceToggleButton
              open={showMobileSource}
              onToggle={() => setShowMobileSource((prev) => !prev)}
            />
          )}

          {onToggleFullscreen && (
            <button
              type="button"
              aria-pressed={fullscreen}
              aria-label={
                fullscreen
                  ? "Exit diagram full screen"
                  : "Enter diagram full screen"
              }
              title={
                fullscreen
                  ? "Exit full screen (Esc)"
                  : "Full screen diagram analysis"
              }
              onClick={onToggleFullscreen}
              className={`paper-btn h-7.5 px-2.5 text-xs ${
                fullscreen ? "paper-btn--lime" : "paper-btn--white"
              }`}
            >
              {fullscreen ? (
                <Minimize2 size={13} aria-hidden="true" />
              ) : (
                <Maximize2 size={13} aria-hidden="true" />
              )}
              <span>{fullscreen ? "Exit full screen" : "Full screen"}</span>
            </button>
          )}
        </div>
      </header>
      <div
        className={styles.stage}
        tabIndex={0}
        role="group"
        aria-label="Diagram viewport. Arrow keys pan. Plus or minus zoom. Zero fits the diagram."
        onKeyDown={navigate}
      >
        <div
          aria-hidden={(viewOnlyMobile && showMobileSource) || undefined}
          className={
            viewOnlyMobile && showMobileSource
              ? "invisible h-full w-full"
              : "h-full w-full"
          }
        >
          <ReactFlow<DiagramNode>
            nodes={nodes}
            nodeTypes={nodeTypes}
            onInit={setFlow}
            onMove={(_, viewport) => setZoom(viewport.zoom)}
            onPaneClick={() => {
              if (activeMode?.type === "inspect") open();
            }}
            fitView
            fitViewOptions={fitOptions}
            minZoom={0.04}
            maxZoom={4}
            zoomOnDoubleClick={false}
            nodesConnectable={false}
            elementsSelectable={false}
            deleteKeyCode={null}
          >
            <Background
              variant={BackgroundVariant.Dots}
              gap={20}
              size={1.2}
              color="var(--diagram-dot)"
            />
          </ReactFlow>
          {!geometry && preview && (
            <div className={styles.fallback}>
              <img
                alt="Architecture diagram"
                src={`data:image/svg+xml;charset=utf-8,${encodeURIComponent(preview.svg)}`}
              />
            </div>
          )}
          {!preview && (
            <div className={styles.fallback} role="status">
              {invalid
                ? "Fix the Mermaid source to show the diagram."
                : "Rendering diagram…"}
            </div>
          )}
          <div
            className={`${styles.zoomTools} paper-box paper-box--sm paper-box--white paper-box--shadow`}
            role="group"
            aria-label="Zoom controls"
          >
            <button
              type="button"
              className={styles.iconTool}
              title="Zoom out"
              aria-label="Zoom out"
              disabled={!geometry || zoom <= 0.04}
              onClick={() => void flow?.zoomOut()}
            >
              <Minus size={16} aria-hidden="true" />
            </button>
            <output aria-label="Zoom level">{Math.round(zoom * 100)}%</output>
            <button
              type="button"
              className={styles.iconTool}
              title="Zoom in"
              aria-label="Zoom in"
              disabled={!geometry || zoom >= 4}
              onClick={() => void flow?.zoomIn()}
            >
              <Plus size={16} aria-hidden="true" />
            </button>
            <button
              type="button"
              className={styles.fitTool}
              title="Fit diagram"
              aria-label="Fit diagram"
              disabled={!geometry}
              onClick={() => void flow?.fitView(fitOptions)}
            >
              <Focus size={16} aria-hidden="true" /> <span>Fit</span>
            </button>
          </div>
        </div>
        <MobileSourceOverlay
          open={viewOnlyMobile && showMobileSource}
          label="Mermaid Architecture Source"
          source={source}
        />
      </div>
      {!viewOnlyMobile && (
        <div className={styles.dock} aria-live="polite">
          {paused && !readOnly ? (
            <p>
              {invalid
                ? "Visual editing paused. Fix the Mermaid source to continue."
                : "Updating the diagram…"}
            </p>
          ) : connecting ? (
            <>
              <div className={styles.connectPrompt}>
                <Link2 size={17} aria-hidden="true" />
                <div>
                  <strong>
                    {active
                      ? `From ${active.label || active.id}`
                      : "Connect two services"}
                  </strong>
                  <p>
                    {active
                      ? "Choose the destination service on the diagram."
                      : "Choose the starting service on the diagram."}
                  </p>
                </div>
              </div>
              {active && (
                <label className={styles.connectionLabel}>
                  <span>
                    Connection label <small>(optional)</small>
                  </span>
                  <input
                    value={connectionLabel}
                    placeholder="e.g. HTTPS"
                    onChange={(event) => {
                      setConnectionLabel(event.target.value);
                      setActionError("");
                    }}
                  />
                </label>
              )}
              <button
                type="button"
                className={styles.tool}
                onClick={() => open()}
              >
                Cancel
              </button>
            </>
          ) : canEdit && activeMode?.type === "add" ? (
            <AddItemForm
              key={`${activeMode.kind}/${activeMode.parent}`}
              mode={activeMode}
              groups={groups}
              close={() => open()}
              submit={(name, icon, parent) => {
                let added: Item | undefined;
                if (
                  apply((source) => {
                    const change = addArchitectureItem(
                      source,
                      activeMode.kind,
                      name,
                      parent,
                      icon,
                    );
                    added = architectureItems(change.insert)[0];
                    return change;
                  }) &&
                  added
                ) {
                  open({ type: "inspect", id: added.id });
                  setMessage(`${added.label} added.`);
                }
              }}
            />
          ) : canEdit && active ? (
            <div className={styles.inspect} key={active.id}>
              <div className={styles.itemType}>
                {active.kind === "group" ? (
                  <FolderPlus size={16} aria-hidden="true" />
                ) : (
                  <Box size={16} aria-hidden="true" />
                )}
                <span>{active.kind === "group" ? "Group" : "Service"}</span>
              </div>
              <form
                className={styles.fields}
                aria-label="Edit label"
                onSubmit={(event) => {
                  event.preventDefault();
                  const name = String(
                    new FormData(event.currentTarget).get("label"),
                  );
                  if (
                    apply(() => ({
                      from: active.from,
                      to: active.to,
                      insert: `[${architectureLabel(name)}]`,
                    }))
                  )
                    setMessage("Label updated.");
                }}
              >
                <label>
                  Label
                  <input
                    key={active.label}
                    name="label"
                    defaultValue={active.label}
                    placeholder={active.id}
                    required
                  />
                </label>
                <button className={styles.primary} type="submit">
                  Apply label
                </button>
              </form>
              {active.kind === "group" ? (
                <button
                  type="button"
                  className={styles.tool}
                  onClick={() => add("service", active.id)}
                >
                  <Plus size={15} aria-hidden="true" /> Add service inside
                </button>
              ) : (
                <button
                  type="button"
                  className={styles.tool}
                  disabled={services.length < 2}
                  title={
                    services.length < 2
                      ? "Add two services to connect"
                      : undefined
                  }
                  onClick={() => open({ type: "connect", from: active.id })}
                >
                  <Link2 size={15} aria-hidden="true" /> Connect from here
                </button>
              )}
              <button
                type="button"
                className={styles.iconTool}
                aria-label="Clear selection"
                title="Clear selection"
                onClick={() => open()}
              >
                <X size={16} aria-hidden="true" />
              </button>
            </div>
          ) : (
            <p>
              {message ||
                (readOnly
                  ? "Drag to pan. Scroll or pinch to zoom."
                  : items.length
                    ? "Select an item to edit its label. Drag the canvas to pan."
                    : "Add a service to start drawing.")}
            </p>
          )}
          {message && activeMode && <span className="sr-only">{message}</span>}
          {actionError && canEdit && (
            <p className={styles.actionError} role="alert">
              {actionError}
            </p>
          )}
        </div>
      )}
      {error && (
        <pre role="alert" className={styles.error}>
          {error}
        </pre>
      )}
    </section>
  );
}

function AddItemForm({
  mode,
  groups,
  close,
  submit,
}: {
  mode: Extract<Mode, { type: "add" }>;
  groups: Item[];
  close: () => void;
  submit: (name: string, icon: string, parent: string) => void;
}) {
  const heading = mode.kind === "service" ? "Add service" : "Add group";
  return (
    <form
      className={styles.fields}
      aria-label={heading}
      onSubmit={(event) => {
        event.preventDefault();
        const fields = new FormData(event.currentTarget);
        submit(
          String(fields.get("label")),
          String(fields.get("icon")),
          String(fields.get("parent") ?? ""),
        );
      }}
    >
      <label>
        {mode.kind === "service" ? "Service name" : "Group name"}
        <input
          name="label"
          placeholder={
            mode.kind === "service" ? "e.g. Payments API" : "e.g. Production"
          }
          required
          autoFocus
        />
      </label>
      <label>
        Icon
        <select
          name="icon"
          aria-label="Icon"
          defaultValue={mode.kind === "service" ? "server" : "cloud"}
        >
          <option value="server">Server</option>
          <option value="database">Database</option>
          <option value="cloud">Cloud</option>
          <option value="internet">Internet</option>
          <option value="disk">Storage</option>
        </select>
      </label>
      {groups.length > 0 && (
        <label>
          Inside
          <select
            name="parent"
            aria-label="Inside group"
            defaultValue={mode.parent}
          >
            <option value="">No group</option>
            {groups.map(({ label, id }) => (
              <option key={id} value={id}>
                {label || id}
              </option>
            ))}
          </select>
        </label>
      )}
      <button type="submit" className={styles.primary}>
        {heading}
        <ArrowRight size={15} aria-hidden="true" />
      </button>
      <button type="button" className={styles.tool} onClick={close}>
        Cancel
      </button>
    </form>
  );
}
