"use client";

import {
  memo,
  useEffect,
  useMemo,
  useRef,
  useState,
  type CSSProperties,
  type ReactNode,
} from "react";
import Link from "next/link";
import { markdown, markdownLanguage } from "@codemirror/lang-markdown";
import {
  defaultHighlightStyle,
  syntaxHighlighting,
} from "@codemirror/language";
import { EditorState } from "@codemirror/state";
import { EditorView, placeholder } from "@codemirror/view";
import { GFM } from "@lezer/markdown";
import { MermaidWysiwygEditor } from "@visimer/core";
import { MermaidCanvasView } from "@visimer/dom";
import {
  Background,
  BackgroundVariant,
  Controls,
  Handle,
  MarkerType,
  Position,
  ReactFlow,
  type Edge,
  type Node,
  type NodeProps,
  type ReactFlowInstance,
} from "@xyflow/react";
import {
  ArrowLeft,
  Check,
  Code2,
  Copy,
  Focus,
  Maximize2,
  Minimize2,
  Minus,
  Plus,
} from "lucide-react";
import mermaid from "mermaid";
import type { PublicCanvasResponse, UmlSubtype } from "@trace/shared";
import { cn } from "@/lib/utils";
import architectureStyles from "@/modules/canvas/architecture/ArchitectureCanvas.module.css";
import { parseDbml, type DbmlTable } from "@/modules/canvas/dbml/dbml-model";
import dbmlStyles from "@/modules/canvas/dbml/DbmlCanvas.module.css";
import flowStyles from "@/modules/canvas/flow/FlowCanvas.module.css";
import { markdownPreview } from "@/modules/canvas/markdown/markdown-preview";
import markdownStyles from "@/modules/canvas/markdown/MarkdownCanvas.module.css";
import { renderMermaid } from "@/modules/canvas/render-mermaid";
import umlStyles from "@/modules/canvas/uml/UmlCanvas.module.css";
import "@xyflow/react/dist/style.css";

type PublicCanvas = PublicCanvasResponse["canvas"];

function useCopyText() {
  const [copied, setCopied] = useState(false);

  const copy = async (text: string) => {
    try {
      await navigator.clipboard.writeText(text);
      setCopied(true);
      setTimeout(() => setCopied(false), 2000);
    } catch {
      // Clipboard API unavailable
    }
  };

  return { copied, copy };
}

function PublicDiagramFrame({
  label,
  source,
  sourceLabel,
  children,
}: {
  label: string;
  source: string;
  sourceLabel: string;
  children: ReactNode;
}) {
  const [showSource, setShowSource] = useState(false);
  const [fullscreen, setFullscreen] = useState(false);
  const { copied, copy } = useCopyText();

  useEffect(() => {
    if (!fullscreen) return;
    const onKeyDown = (e: KeyboardEvent) => {
      if (e.key === "Escape") {
        e.preventDefault();
        setFullscreen(false);
      }
    };
    window.addEventListener("keydown", onKeyDown);
    return () => window.removeEventListener("keydown", onKeyDown);
  }, [fullscreen]);

  return (
    <div
      className={cn(
        fullscreen
          ? "fixed inset-0 z-50 flex h-dvh w-full flex-col bg-[var(--paper-desk)] p-2 sm:p-3"
          : "mx-auto flex h-[calc(100dvh-4.25rem)] max-w-6xl flex-col p-2 sm:p-4 md:p-6",
      )}
    >
      <div className="canvas-pane flex min-h-0 flex-1 flex-col overflow-hidden">
        <div className="flex flex-wrap items-center justify-between gap-2 border-b border-[var(--ink)] bg-[var(--canvas-toolbar)] px-3 py-2">
          <div className="flex min-w-0 items-center gap-2">
            <span className="font-mono text-xs font-bold text-[var(--ink)]">
              {label}
            </span>
            <span className="hidden font-mono text-[11px] text-[var(--ink-mute)] sm:inline">
              · Drag to pan, scroll or pinch to zoom
            </span>
          </div>

          <div className="flex items-center gap-1.5">
            {source.trim() && (
              <button
                type="button"
                aria-pressed={showSource}
                onClick={() => setShowSource((prev) => !prev)}
                className={cn(
                  "paper-btn h-7.5 px-2.5 font-mono text-[11px] font-bold",
                  showSource ? "paper-btn--lime" : "paper-btn--white",
                )}
              >
                <Code2 className="h-3.5 w-3.5 stroke-[2.2]" />
                <span>{showSource ? "Diagram" : "Source"}</span>
              </button>
            )}

            <button
              type="button"
              onClick={() => setFullscreen((prev) => !prev)}
              aria-label={fullscreen ? "Exit fullscreen" : "Enter fullscreen"}
              title={fullscreen ? "Exit fullscreen (Esc)" : "Fullscreen"}
              className="paper-btn paper-btn--white hidden h-7.5 items-center gap-1.5 px-2.5 font-mono text-[11px] font-bold md:inline-flex"
            >
              {fullscreen ? (
                <Minimize2 className="h-3.5 w-3.5 stroke-[2.2]" />
              ) : (
                <Maximize2 className="h-3.5 w-3.5 stroke-[2.2]" />
              )}
              <span>{fullscreen ? "Exit" : "Fullscreen"}</span>
            </button>
          </div>
        </div>

        <div className="relative min-h-0 flex-1">
          <div
            aria-hidden={showSource || undefined}
            className={cn("h-full w-full", showSource && "invisible")}
          >
            {children}
          </div>

          {showSource && (
            <div className="absolute inset-0 z-20 flex flex-col bg-[var(--canvas-paper)]">
              <div className="flex items-center justify-between gap-2 border-b border-dashed border-[var(--canvas-rule)] px-3 py-2">
                <span className="font-mono text-[11px] font-bold uppercase tracking-wider text-[var(--ink-mute)]">
                  {sourceLabel}
                </span>
                <button
                  type="button"
                  onClick={() => void copy(source)}
                  className="paper-btn paper-btn--white h-7 px-2.5 font-mono text-[11px] font-bold"
                >
                  {copied ? (
                    <Check className="h-3.5 w-3.5 stroke-[2.4]" />
                  ) : (
                    <Copy className="h-3.5 w-3.5 stroke-[2.2]" />
                  )}
                  <span>{copied ? "Copied" : "Copy source"}</span>
                </button>
              </div>
              <pre className="min-h-0 flex-1 overflow-auto p-4 font-mono text-xs leading-relaxed text-[var(--ink)]">
                <code>{source}</code>
              </pre>
            </div>
          )}
        </div>
      </div>
    </div>
  );
}

function PublicMarkdownView({
  source,
  backHref,
  backLabel,
}: {
  source: string;
  backHref?: string;
  backLabel?: string;
}) {
  const mount = useRef<HTMLDivElement>(null);
  const { copied, copy } = useCopyText();

  const stats = useMemo(() => {
    const words = source.trim() ? source.trim().split(/\s+/).length : 0;
    const minutes = Math.max(1, Math.ceil(words / 220));
    return { words, minutes };
  }, [source]);

  useEffect(() => {
    if (!mount.current) return;
    const view = new EditorView({
      parent: mount.current,
      state: EditorState.create({
        doc: source,
        extensions: [
          EditorState.lineSeparator.of("\n"),
          markdown({
            base: markdownLanguage,
            extensions: [GFM],
            completeHTMLTags: false,
          }),
          syntaxHighlighting(defaultHighlightStyle),
          EditorView.lineWrapping,
          EditorState.readOnly.of(true),
          EditorView.editable.of(false),
          EditorView.contentAttributes.of({
            "aria-label": "Markdown document",
            tabindex: "0",
          }),
          placeholder("This canvas is empty."),
          markdownPreview,
        ],
      }),
    });

    return () => view.destroy();
  }, [source]);

  return (
    <div className={`${markdownStyles.desk} grid-paper`}>
      {source.trim() && (
        <div className="mb-3 flex flex-wrap items-center justify-between gap-2">
          <span className="font-mono text-[11px] text-[var(--ink-mute)]">
            {stats.words.toLocaleString()}{" "}
            {stats.words === 1 ? "word" : "words"} · {stats.minutes} min read
          </span>
          <button
            type="button"
            onClick={() => void copy(source)}
            className="paper-btn paper-btn--white paper-btn--shadow h-7.5 px-2.5 font-mono text-[11px] font-bold text-[var(--ink)]"
          >
            {copied ? (
              <Check className="h-3.5 w-3.5 stroke-[2.4]" />
            ) : (
              <Copy className="h-3.5 w-3.5 stroke-[2.2]" />
            )}
            <span>{copied ? "Copied Markdown" : "Copy Markdown"}</span>
          </button>
        </div>
      )}

      <div className={`${markdownStyles.notebook} canvas-pane`}>
        <div className={markdownStyles.sheet} ref={mount} />
      </div>

      {backHref && (
        <div className="mt-6 hidden justify-center sm:flex">
          <Link
            href={backHref}
            className="paper-btn paper-btn--white paper-btn--shadow inline-flex h-9 items-center gap-1.5 px-4 font-mono text-xs font-bold text-[var(--ink)]"
          >
            <ArrowLeft className="h-3.5 w-3.5 stroke-[2.2]" />
            <span>Back to {backLabel ?? "project"}</span>
          </Link>
        </div>
      )}
    </div>
  );
}

type ReadOnlyTableNode = Node<{ table: DbmlTable }, "dbmlTable">;

const handleId = (name: string) => encodeURIComponent(name);

const ReadOnlyDbmlTable = memo(function ReadOnlyDbmlTable({
  data,
}: NodeProps<ReadOnlyTableNode>) {
  return (
    <article className={`${dbmlStyles.table} canvas-pane`}>
      <header className={dbmlStyles.tableHeader}>
        <button type="button" tabIndex={-1}>
          {data.table.schema !== "public" && (
            <small>{data.table.schema}.</small>
          )}
          {data.table.name}
        </button>
      </header>
      {data.table.columns.map((column) => (
        <div className={dbmlStyles.column} key={column.name}>
          <Handle
            type="target"
            position={Position.Left}
            id={handleId(column.name)}
            isConnectable={false}
          />
          <button
            type="button"
            className="nodrag"
            tabIndex={-1}
            aria-label={`${data.table.name}.${column.name}`}
          >
            {column.primary && <small title="Primary key">PK</small>}
            <span>{column.name}</span>
            <code>
              {column.type}
              {column.required ? " *" : ""}
            </code>
          </button>
          <Handle
            type="source"
            position={Position.Right}
            id={handleId(column.name)}
            isConnectable={false}
          />
        </div>
      ))}
    </article>
  );
});

const dbmlNodeTypes = { dbmlTable: ReadOnlyDbmlTable };
const dbmlFitOptions = { padding: 0.18 };

function PublicDbmlView({ canvas }: { canvas: PublicCanvas }) {
  const source = canvas.draft.source ?? "";
  const layout = canvas.draft.layout ?? {};

  const { nodes, edges, parseError } = useMemo<{
    nodes: ReadOnlyTableNode[];
    edges: Edge[];
    parseError: string | null;
  }>(() => {
    if (!source.trim()) {
      return { nodes: [], edges: [], parseError: null };
    }
    try {
      const model = parseDbml(source);
      const builtNodes: ReadOnlyTableNode[] = model.tables.map(
        (table, index) => {
          const saved = layout[table.key];
          const position = saved ?? {
            x: (index % 3) * 320 + 40,
            y: Math.floor(index / 3) * 260 + 40,
          };
          return {
            id: table.key,
            type: "dbmlTable",
            position,
            draggable: false,
            selectable: false,
            data: { table },
          };
        },
      );

      const positions = new Map(
        builtNodes.map((node) => [node.id, node.position.x]),
      );
      const builtEdges: Edge[] = model.references.flatMap((reference) => {
        const [from, to] = reference.endpoints;
        if (!from || !to) return [];
        const fromX = positions.get(from.table);
        const toX = positions.get(to.table);
        if (fromX === undefined || toX === undefined) return [];
        const reversed = fromX > toX;
        return from.columns.flatMap((column, index) => {
          const target = to.columns[index];
          if (!target) return [];
          return [
            {
              id: `${reference.key}-${index}`,
              source: reversed ? to.table : from.table,
              target: reversed ? from.table : to.table,
              sourceHandle: handleId(reversed ? target : column),
              targetHandle: handleId(reversed ? column : target),
              label: reversed
                ? `${to.relation} : ${from.relation}`
                : `${from.relation} : ${to.relation}`,
              type: "smoothstep",
              ...(reversed
                ? { markerStart: { type: MarkerType.Arrow } }
                : { markerEnd: { type: MarkerType.Arrow } }),
            },
          ];
        });
      });

      return { nodes: builtNodes, edges: builtEdges, parseError: null };
    } catch {
      return {
        nodes: [],
        edges: [],
        parseError:
          "This DBML diagram has a syntax error and cannot be rendered yet.",
      };
    }
  }, [source, layout]);

  if (parseError) {
    return (
      <div className="flex min-h-[calc(100dvh-5rem)] items-center justify-center p-6">
        <p className="paper-box paper-box--white px-5 py-3 font-mono text-xs text-[var(--ink-mute)]">
          {parseError}
        </p>
      </div>
    );
  }

  if (!nodes.length) {
    return (
      <div className="flex min-h-[calc(100dvh-5rem)] items-center justify-center p-6">
        <p className="paper-box paper-box--white px-5 py-3 font-mono text-xs text-[var(--ink-mute)]">
          This DBML diagram has no tables yet.
        </p>
      </div>
    );
  }

  return (
    <PublicDiagramFrame
      label={`Schema · ${nodes.length} ${nodes.length === 1 ? "table" : "tables"}`}
      source={source}
      sourceLabel="DBML Source"
    >
      <div
        className={`${dbmlStyles.shell} ${dbmlStyles.diagram} relative !h-full w-full overflow-hidden`}
        style={
          {
            background: "var(--canvas-paper, #ffffff)",
            "--xy-background-color": "var(--canvas-paper, #ffffff)",
          } as CSSProperties
        }
      >
        <ReactFlow
          nodes={nodes}
          edges={edges}
          nodeTypes={dbmlNodeTypes}
          fitView
          fitViewOptions={dbmlFitOptions}
          minZoom={0.15}
          maxZoom={2.5}
          nodesDraggable={false}
          nodesConnectable={false}
          elementsSelectable={false}
          proOptions={{ hideAttribution: true }}
          style={{ background: "var(--canvas-paper, #ffffff)" }}
        >
          <Background
            bgColor="var(--canvas-paper, #ffffff)"
            gap={20}
            size={1.2}
            color="var(--canvas-rule, #d1c5b5)"
          />
          <Controls showInteractive={false} />
        </ReactFlow>
      </div>
    </PublicDiagramFrame>
  );
}

type ArchitectureSvgNode = Node<{ svg: string }, "architectureSvg">;

const ReadOnlyArchitectureArtwork = memo(function ReadOnlyArchitectureArtwork({
  data,
}: NodeProps<ArchitectureSvgNode>) {
  return (
    <div className={architectureStyles.artwork}>
      <img
        alt="Architecture diagram"
        draggable={false}
        src={`data:image/svg+xml;charset=utf-8,${encodeURIComponent(data.svg)}`}
      />
    </div>
  );
});

const architectureNodeTypes = { architectureSvg: ReadOnlyArchitectureArtwork };
const architectureFitOptions = { padding: 0.16 };

function PublicArchitectureView({ source }: { source: string }) {
  const [svg, setSvg] = useState<string>();
  const [error, setError] = useState<string>();
  const [flow, setFlow] =
    useState<ReactFlowInstance<ArchitectureSvgNode> | null>(null);
  const [zoom, setZoom] = useState(1);

  useEffect(() => {
    let active = true;
    setSvg(undefined);
    setError(undefined);
    if (!source.trim()) {
      setError("This diagram is empty.");
      return;
    }

    renderMermaid(source, "architecture")
      .then((rendered) => {
        if (!active) return;
        setSvg(rendered);
      })
      .catch((err: unknown) => {
        if (!active) return;
        setError(
          err instanceof Error ? err.message : "Could not render diagram.",
        );
      });

    return () => {
      active = false;
    };
  }, [source]);

  const nodes = useMemo<ArchitectureSvgNode[]>(
    () =>
      svg
        ? [
            {
              id: "architecture",
              type: "architectureSvg",
              position: { x: 0, y: 0 },
              draggable: false,
              selectable: false,
              data: { svg },
            },
          ]
        : [],
    [svg],
  );

  if (error) {
    return (
      <div className="flex min-h-[calc(100dvh-5rem)] items-center justify-center p-6">
        <p className="paper-box paper-box--white px-5 py-3 font-mono text-xs text-[var(--ink-mute)]">
          {error}
        </p>
      </div>
    );
  }

  return (
    <PublicDiagramFrame
      label="Architecture diagram"
      source={source}
      sourceLabel="Mermaid Architecture Source"
    >
      <div
        className={`${architectureStyles.panel} ${architectureStyles.diagram} ${architectureStyles.stage} relative !h-full w-full overflow-hidden`}
      >
        {svg ? (
          <>
            <ReactFlow<ArchitectureSvgNode>
              nodes={nodes}
              nodeTypes={architectureNodeTypes}
              onInit={setFlow}
              onMove={(_, viewport) => setZoom(viewport.zoom)}
              fitView
              fitViewOptions={architectureFitOptions}
              minZoom={0.04}
              maxZoom={4}
              zoomOnDoubleClick={false}
              nodesDraggable={false}
              nodesConnectable={false}
              elementsSelectable={false}
              deleteKeyCode={null}
              proOptions={{ hideAttribution: true }}
              style={{ background: "var(--diagram-ground)" }}
            >
              <Background
                variant={BackgroundVariant.Dots}
                bgColor="var(--diagram-ground)"
                gap={20}
                size={1.2}
                color="var(--diagram-dot)"
              />
            </ReactFlow>
            <div
              className={`${architectureStyles.zoomTools} paper-box paper-box--sm paper-box--white paper-box--shadow`}
              role="group"
              aria-label="Zoom controls"
            >
              <button
                type="button"
                className={architectureStyles.iconTool}
                title="Zoom out"
                aria-label="Zoom out"
                disabled={zoom <= 0.04}
                onClick={() => void flow?.zoomOut()}
              >
                <Minus size={16} aria-hidden="true" />
              </button>
              <output aria-label="Zoom level">{Math.round(zoom * 100)}%</output>
              <button
                type="button"
                className={architectureStyles.iconTool}
                title="Zoom in"
                aria-label="Zoom in"
                disabled={zoom >= 4}
                onClick={() => void flow?.zoomIn()}
              >
                <Plus size={16} aria-hidden="true" />
              </button>
              <button
                type="button"
                className={architectureStyles.fitTool}
                title="Fit diagram"
                aria-label="Fit diagram"
                onClick={() => void flow?.fitView(architectureFitOptions)}
              >
                <Focus size={16} aria-hidden="true" /> <span>Fit</span>
              </button>
            </div>
          </>
        ) : (
          <div className="flex h-full items-center justify-center">
            <p
              role="status"
              className="paper-box paper-box--white px-5 py-3 font-mono text-xs font-bold text-[var(--ink)]"
            >
              Rendering diagram…
            </p>
          </div>
        )}
      </div>
    </PublicDiagramFrame>
  );
}

function PublicVisimerView({
  source,
  umlSubtype,
}: {
  source: string;
  umlSubtype?: UmlSubtype | null;
}) {
  const mount = useRef<HTMLDivElement>(null);
  const [invalid, setInvalid] = useState(false);

  useEffect(() => {
    const container = mount.current;
    if (!container) return;

    const diagramHeader =
      umlSubtype === "class"
        ? "classDiagram"
        : umlSubtype === "sequence"
          ? "sequenceDiagram"
          : undefined;

    const engine = new MermaidWysiwygEditor({ code: source });
    const view = new MermaidCanvasView({
      editor: engine,
      container,
      readOnly: true,
      panZoom: true,
      accentColor: "#506522",
      mermaid: {
        initialize: mermaid.initialize,
        parse: mermaid.parse,
        async render(id, code) {
          if (
            umlSubtype &&
            diagramHeader &&
            code.trim() &&
            engine.result.typeInfo?.id !== umlSubtype
          ) {
            throw new Error(`Start the Mermaid source with ${diagramHeader}.`);
          }
          return mermaid.render(
            id,
            code.trim() ? code : (diagramHeader ?? code),
          );
        },
      },
      mermaidConfig: {
        securityLevel: "strict",
        htmlLabels: false,
        suppressErrorRendering: true,
      },
    });

    const offRender = view.on("render", ({ ok }) => {
      setInvalid(!ok);
    });

    return () => {
      offRender();
      view.destroy();
    };
  }, [source, umlSubtype]);

  const label =
    umlSubtype === "sequence"
      ? "Sequence diagram"
      : umlSubtype === "class"
        ? "Class diagram"
        : "Flowchart";

  return (
    <PublicDiagramFrame
      label={label}
      source={source}
      sourceLabel="Mermaid Source"
    >
      <div
        className={`${flowStyles.diagram} ${umlSubtype ? umlStyles.diagram : ""} relative h-full w-full overflow-hidden`}
      >
        <div ref={mount} className="h-full w-full" />
        {invalid && (
          <p className="paper-box paper-box--white absolute bottom-4 left-4 px-3 py-1.5 font-mono text-xs text-[var(--ink-mute)]">
            Diagram source has a syntax error and cannot be rendered yet.
          </p>
        )}
      </div>
    </PublicDiagramFrame>
  );
}

export function PublicCanvasRenderer({
  canvas,
  backHref,
  backLabel,
}: {
  canvas: PublicCanvas;
  backHref?: string;
  backLabel?: string;
}) {
  const source = canvas.draft.source ?? "";

  if (canvas.type === "markdown") {
    return (
      <PublicMarkdownView
        source={source}
        backHref={backHref}
        backLabel={backLabel}
      />
    );
  }

  if (canvas.type === "dbml") {
    return <PublicDbmlView canvas={canvas} />;
  }

  if (canvas.type === "architecture") {
    return <PublicArchitectureView source={source} />;
  }

  if (canvas.type === "uml") {
    return <PublicVisimerView source={source} umlSubtype={canvas.subtype} />;
  }

  return <PublicVisimerView source={source} />;
}
