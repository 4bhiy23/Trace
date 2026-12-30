"use client";

import {
  memo,
  useEffect,
  useMemo,
  useRef,
  useState,
  type CSSProperties,
} from "react";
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
import { Focus, Minus, Plus } from "lucide-react";
import mermaid from "mermaid";
import type { PublicCanvasResponse, UmlSubtype } from "@trace/shared";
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

function PublicMarkdownView({ source }: { source: string }) {
  const mount = useRef<HTMLDivElement>(null);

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
      <div className={`${markdownStyles.notebook} canvas-pane`}>
        <div className={markdownStyles.sheet} ref={mount} />
      </div>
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
      <div className="flex min-h-[calc(100vh-5rem)] items-center justify-center p-6">
        <p className="paper-box paper-box--white px-5 py-3 font-mono text-xs text-[var(--ink-mute)]">
          {parseError}
        </p>
      </div>
    );
  }

  if (!nodes.length) {
    return (
      <div className="flex min-h-[calc(100vh-5rem)] items-center justify-center p-6">
        <p className="paper-box paper-box--white px-5 py-3 font-mono text-xs text-[var(--ink-mute)]">
          This DBML diagram has no tables yet.
        </p>
      </div>
    );
  }

  return (
    <div className="mx-auto h-[calc(100dvh-4.5rem)] max-w-6xl p-4 sm:p-6">
      <div
        className={`${dbmlStyles.shell} ${dbmlStyles.diagram} canvas-pane relative !h-full w-full overflow-hidden`}
        style={
          {
            background: "#ffffff",
            "--xy-background-color": "#ffffff",
          } as CSSProperties
        }
      >
        <ReactFlow
          nodes={nodes}
          edges={edges}
          nodeTypes={dbmlNodeTypes}
          fitView
          nodesDraggable={false}
          nodesConnectable={false}
          elementsSelectable={false}
          proOptions={{ hideAttribution: true }}
          style={{ background: "#ffffff" }}
        >
          <Background bgColor="#ffffff" gap={20} size={1.2} color="#d1c5b5" />
          <Controls showInteractive={false} />
        </ReactFlow>
      </div>
    </div>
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
    <div className="mx-auto h-[calc(100dvh-4.5rem)] max-w-6xl p-4 sm:p-6">
      <div
        className={`${architectureStyles.panel} ${architectureStyles.diagram} ${architectureStyles.stage} canvas-pane relative !h-full w-full overflow-hidden`}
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
    </div>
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

  return (
    <div className="mx-auto h-[calc(100dvh-4.5rem)] max-w-6xl p-4 sm:p-6">
      <div
        className={`${flowStyles.diagram} ${umlSubtype ? umlStyles.diagram : ""} canvas-pane relative h-full w-full overflow-hidden`}
      >
        <div ref={mount} className="h-full w-full" />
        {invalid && (
          <p className="paper-box paper-box--white absolute bottom-4 left-4 px-3 py-1.5 font-mono text-xs text-[var(--ink-mute)]">
            Diagram source has a syntax error and cannot be rendered yet.
          </p>
        )}
      </div>
    </div>
  );
}

export function PublicCanvasRenderer({ canvas }: { canvas: PublicCanvas }) {
  const source = canvas.draft.source ?? "";

  if (canvas.type === "markdown") {
    return <PublicMarkdownView source={source} />;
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
