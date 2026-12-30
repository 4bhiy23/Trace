"use client";

import { memo, useCallback, useEffect, useMemo, useRef, useState } from "react";
import Link from "next/link";
import { defaultKeymap, indentWithTab } from "@codemirror/commands";
import {
  defaultHighlightStyle,
  bracketMatching,
  foldGutter,
  foldKeymap,
  foldService,
  indentService,
  indentUnit,
  syntaxHighlighting,
} from "@codemirror/language";
import {
  acceptCompletion,
  autocompletion,
  closeBrackets,
  closeBracketsKeymap,
  startCompletion,
} from "@codemirror/autocomplete";
import {
  lintGutter,
  setDiagnostics,
  setDiagnosticsEffect,
} from "@codemirror/lint";
import {
  highlightSelectionMatches,
  openSearchPanel,
  searchKeymap,
} from "@codemirror/search";
import {
  Compartment,
  EditorState,
  Transaction,
  type Text,
} from "@codemirror/state";
import {
  EditorView,
  highlightActiveLine,
  highlightActiveLineGutter,
  keymap,
  lineNumbers,
  placeholder,
} from "@codemirror/view";
import {
  Background,
  Handle,
  MarkerType,
  Position,
  ReactFlow,
  useUpdateNodeInternals,
  type Connection,
  type Node,
  type NodeChangeset,
  type NodeProps,
  type ReactFlowInstance,
} from "@xyflow/react";
import { CanvasZoomControls } from "../CanvasZoomControls";
import {
  ArrowLeft,
  Check,
  Database,
  Lock,
  LockOpen,
  Maximize2,
  Minimize2,
  Plus,
  Search,
  WandSparkles,
  X,
} from "lucide-react";
import {
  canvasCollaboration,
  readCanvasLayout,
  type CanvasDetail,
  type CanvasParticipant,
} from "@trace/shared";
import * as Y from "yjs";
import { yCollab, yUndoManagerKeymap } from "y-codemirror.next";
import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";
import { CanvasParticipants } from "../CanvasParticipants";
import { useDbmlRoom } from "./use-dbml-room";
import type { OfflineCanvas, OfflineDraft } from "../offline-drafts";
import {
  dbmlChanges,
  dbmlErrors,
  parseDbml,
  tableKey,
  type DbmlAction,
  type DbmlModel,
  type DbmlTable,
} from "./dbml-model";
import { analyzeDbml, type DbmlAnalysis } from "./dbml-analysis";
import { dbmlCompletions, dbmlIndent, dbmlLanguage } from "./dbml-editor";
import { useIsMobile } from "@/lib/use-is-mobile";
import { ThemeToggle } from "@/components/ui/theme-toggle";
import {
  MobileSourceOverlay,
  MobileSourceToggleButton,
} from "../MobileSourceOverlay";
import "@xyflow/react/dist/style.css";
import canvasStyles from "../CanvasView.module.css";
import styles from "./DbmlCanvas.module.css";

type Layout = CanvasDetail["draft"]["layout"];
type Draft = { source: string; layout: Layout };
type Span = { from: number; to: number };
type Selection = {
  table?: DbmlTable;
  column?: DbmlTable["columns"][number];
  reference?: DbmlModel["references"][number];
};
type FormKind =
  "add-table" | "add-column" | "rename-table" | "rename-column" | "connect";
type EditForm = {
  kind: FormKind;
  table?: string;
  column?: string;
  source: string;
  name: string;
};
type InlineEdit = {
  tableKey: string;
  columnName: string;
  name: string;
  type: string;
};
type TableNode = Node<
  {
    table: DbmlTable;
    column?: string;
    editable: boolean;
    movedBy?: CanvasParticipant;
    select: (span: Span) => void;
    onColumnDoubleClick?: (
      tableKey: string,
      column: DbmlTable["columns"][number],
    ) => void;
    inlineEdit?: InlineEdit;
    onInlineEditChange?: (edit: InlineEdit) => void;
    onInlineEditCommit?: () => void;
    onInlineEditCancel?: () => void;
  },
  "dbmlTable"
>;

const inSpan = ({ from, to }: Span, position: number) =>
  position >= from && position < to;
const handle = (column: string) => encodeURIComponent(column);
const formLabels = {
  "add-table": "Add table",
  "add-column": "Add column",
  "rename-table": "Rename table",
  "rename-column": "Rename column",
  connect: "Add relationship",
};

function InlineColumnEditor({
  edit,
  onChange,
  onCommit,
  onCancel,
}: {
  edit: InlineEdit;
  onChange: (edit: InlineEdit) => void;
  onCommit: () => void;
  onCancel: () => void;
}) {
  const nameRef = useRef<HTMLInputElement>(null);
  useEffect(() => nameRef.current?.select(), []);

  return (
    <div
      className={`${styles.columnEditor} nodrag`}
      onClick={(e) => e.stopPropagation()}
      onKeyDown={(e) => {
        if (e.key === "Enter") onCommit();
        if (e.key === "Escape") onCancel();
      }}
    >
      <input
        ref={nameRef}
        value={edit.name}
        onChange={(e) => onChange({ ...edit, name: e.target.value })}
        aria-label="Column name"
        autoFocus
      />
      <input
        className={styles.columnEditorType}
        value={edit.type}
        onChange={(e) => onChange({ ...edit, type: e.target.value })}
        aria-label="Column type"
      />
      <span className={styles.columnEditorActions}>
        <button type="button" onClick={onCommit} title="Apply">
          <Check size={11} />
        </button>
        <button type="button" onClick={onCancel} title="Cancel">
          <X size={11} />
        </button>
      </span>
    </div>
  );
}

function DiagramTable({ data, id, selected }: NodeProps<TableNode>) {
  const updateNode = useUpdateNodeInternals();
  const handles = data.table.columns.map(({ name }) => handle(name)).join(",");
  useEffect(() => updateNode(id), [id, handles, updateNode]);

  return (
    <article
      className={`${styles.table} canvas-pane`}
      data-selected={selected}
      data-moving={Boolean(data.movedBy)}
      style={{ outlineColor: data.movedBy?.color }}
    >
      {data.movedBy && (
        <span
          className={styles.mover}
          style={{ backgroundColor: data.movedBy.color }}
        >
          Moving by {data.movedBy.name}
        </span>
      )}
      <header className={styles.tableHeader}>
        <button
          type="button"
          onClick={(event) => {
            event.stopPropagation();
            data.select(data.table.range);
          }}
        >
          {data.table.schema !== "public" && (
            <small>{data.table.schema}.</small>
          )}
          {data.table.name}
        </button>
      </header>
      {data.table.columns.map((column) => {
        const editing =
          data.inlineEdit?.tableKey === id &&
          data.inlineEdit?.columnName === column.name;

        return (
          <div
            className={styles.column}
            data-selected={data.column === column.name}
            key={column.name}
          >
            <Handle
              type="target"
              position={Position.Left}
              id={handle(column.name)}
              isConnectable={data.editable}
            />
            {editing && data.inlineEdit ? (
              <InlineColumnEditor
                edit={data.inlineEdit}
                onChange={data.onInlineEditChange!}
                onCommit={data.onInlineEditCommit!}
                onCancel={data.onInlineEditCancel!}
              />
            ) : (
              <button
                type="button"
                className="nodrag"
                aria-label={`${data.table.name}.${column.name}`}
                onClick={(event) => {
                  event.stopPropagation();
                  data.select(column.range);
                }}
                onDoubleClick={(event) => {
                  event.stopPropagation();
                  data.onColumnDoubleClick?.(id, column);
                }}
              >
                {column.primary && <small title="Primary key">PK</small>}
                <span>{column.name}</span>
                <code>
                  {column.type}
                  {column.required ? " *" : ""}
                </code>
              </button>
            )}
            <Handle
              type="source"
              position={Position.Right}
              id={handle(column.name)}
              isConnectable={data.editable}
            />
          </div>
        );
      })}
    </article>
  );
}

const nodeTypes = {
  dbmlTable: memo(
    DiagramTable,
    (previous, next) =>
      previous.id === next.id &&
      previous.selected === next.selected &&
      previous.data.table === next.data.table &&
      previous.data.column === next.data.column &&
      previous.data.editable === next.data.editable &&
      previous.data.movedBy?.name === next.data.movedBy?.name &&
      previous.data.movedBy?.color === next.data.movedBy?.color &&
      previous.data.select === next.data.select &&
      previous.data.inlineEdit === next.data.inlineEdit &&
      previous.data.onColumnDoubleClick === next.data.onColumnDoubleClick &&
      previous.data.onInlineEditChange === next.data.onInlineEditChange &&
      previous.data.onInlineEditCommit === next.data.onInlineEditCommit &&
      previous.data.onInlineEditCancel === next.data.onInlineEditCancel,
  ),
};
const emptyModel: DbmlModel = { tables: [], references: [] };

export function DbmlCanvas({
  canvas,
  local,
}: {
  canvas: OfflineCanvas;
  local?: OfflineDraft;
}) {
  const { room, status, people, selfId, drags, unprotected } = useDbmlRoom(
    canvas,
    local,
  );
  const self = people.find(({ id }) => id === selfId);
  const accessReadOnly = room?.readOnly ?? true;
  const [locked, setLocked] = useState(false);
  const isMobile = useIsMobile();
  const [showMobileSource, setShowMobileSource] = useState(false);
  const [flow, setFlow] = useState<Pick<
    ReactFlowInstance<TableNode>,
    "zoomIn" | "zoomOut" | "fitView"
  > | null>(null);
  const [zoom, setZoom] = useState(1);
  const [fullscreen, setFullscreen] = useState(false);
  const readOnly = accessReadOnly || locked || isMobile;
  const [draft, setDraft] = useState<Draft>({ source: "", layout: {} });
  const [preview, setPreview] = useState<{
    source: string | null;
    model: DbmlModel;
    errors: DbmlAnalysis["errors"];
  }>({
    source: null,
    model: emptyModel,
    errors: [],
  });
  const [cursor, setCursor] = useState({ offset: 0, line: 1, column: 1 });
  const [dragLayout, setDragLayout] = useState<Layout>({});
  const [measurements, setMeasurements] = useState<
    Record<string, TableNode["measured"]>
  >({});
  const [form, setForm] = useState<EditForm | null>(null);
  const [actionError, setActionError] = useState("");
  const [inlineEdit, setInlineEdit] = useState<InlineEdit | null>(null);
  const editorElement = useRef<HTMLDivElement>(null);
  const editor = useRef<EditorView | null>(null);
  const editCompartment = useRef(new Compartment());
  const readOnlyRef = useRef(readOnly);
  readOnlyRef.current = readOnly;
  const initialSource = useRef(draft.source);
  const worker = useRef<Worker | null>(null);
  const completionModel = useRef(emptyModel);
  const parsedSource = useRef<string | null>(null);
  const parsedDoc = useRef<Text | null>(null);
  const undoManager = useRef<Y.UndoManager | null>(null);

  const publishPreview = useCallback((analysis: DbmlAnalysis) => {
    if (analysis.source !== initialSource.current) return;
    if (analysis.model) completionModel.current = analysis.model;
    parsedSource.current = analysis.model ? analysis.source : null;
    parsedDoc.current = analysis.model
      ? (editor.current?.state.doc ?? null)
      : null;
    setPreview((previous) => ({
      ...analysis,
      model: analysis.model ?? previous.model,
    }));
  }, []);

  useEffect(() => {
    try {
      const previewWorker = new Worker(
        new URL("./dbml-worker.ts", import.meta.url),
        { type: "module" },
      );
      worker.current = previewWorker;
      previewWorker.onmessage = (event: MessageEvent<DbmlAnalysis>) =>
        publishPreview(event.data);
      previewWorker.onerror = () => {
        previewWorker.terminate();
        worker.current = null;
        publishPreview(analyzeDbml(initialSource.current));
      };
      return () => {
        previewWorker.terminate();
        worker.current = null;
      };
    } catch {
      worker.current = null;
    }
  }, [publishPreview]);

  useEffect(() => {
    if (!room || preview.source === draft.source) return;
    const timer = setTimeout(
      () => {
        if (worker.current) worker.current.postMessage(draft.source);
        else publishPreview(analyzeDbml(draft.source));
      },
      preview.source === null ? 0 : 120,
    );
    return () => clearTimeout(timer);
  }, [draft.source, preview.source, publishPreview, room]);

  useEffect(() => {
    const view = editor.current;
    if (!view || view.state.doc.toString() !== preview.source) return;
    const doc = view.state.doc;
    view.dispatch(
      setDiagnostics(
        view.state,
        preview.errors.map(({ line, column, message }) => {
          const row = doc.line(Math.max(1, Math.min(line, doc.lines)));
          const from = Math.max(
            row.from,
            Math.min(row.from + column - 1, row.to),
          );
          return {
            from,
            to: Math.min(from + 1, row.to),
            severity: "error",
            message,
          };
        }),
      ),
    );
  }, [preview]);

  const buildEditExtensions = useCallback(
    (isReadOnly: boolean) => [
      EditorState.readOnly.of(isReadOnly),
      EditorView.editable.of(!isReadOnly),
      EditorView.contentAttributes.of({
        "aria-label": "DBML source",
        ...(isReadOnly ? { tabindex: "0" } : {}),
      }),
      ...(isReadOnly
        ? []
        : [
            closeBrackets(),
            autocompletion({
              override: [
                (context) => dbmlCompletions(context, completionModel.current),
              ],
              maxRenderedOptions: 12,
              interactionDelay: 0,
            }),
            keymap.of([
              { key: "Tab", run: acceptCompletion },
              ...closeBracketsKeymap,
              indentWithTab,
              ...yUndoManagerKeymap,
            ]),
          ]),
    ],
    [],
  );

  useEffect(() => {
    if (!room || !editorElement.current) return;
    const text = room.document.getText(canvasCollaboration.text);
    const positions = room.document.getMap(canvasCollaboration.layout);
    const undo = new Y.UndoManager(text);
    undoManager.current = undo;
    initialSource.current = text.toString();
    function updateLayout() {
      setDraft((current) => ({
        ...current,
        layout: readCanvasLayout(positions),
      }));
    }
    setDraft({
      source: initialSource.current,
      layout: readCanvasLayout(positions),
    });
    positions.observe(updateLayout);
    const view = new EditorView({
      parent: editorElement.current,
      state: EditorState.create({
        doc: initialSource.current,
        extensions: [
          dbmlLanguage,
          syntaxHighlighting(defaultHighlightStyle),
          lineNumbers(),
          EditorView.lineWrapping,
          editCompartment.current.of(buildEditExtensions(readOnlyRef.current)),
          placeholder("Table users {\n  id int [pk]\n}"),
          EditorState.lineSeparator.of("\n"),
          yCollab(text, room.provider.awareness, { undoManager: undo }),
          bracketMatching(),
          highlightActiveLine(),
          highlightActiveLineGutter(),
          highlightSelectionMatches(),
          lintGutter(),
          foldGutter({
            foldingChanged: ({ transactions }) =>
              transactions.some(({ effects }) =>
                effects.some((effect) => effect.is(setDiagnosticsEffect)),
              ),
          }),
          foldService.of((state, start, end) => {
            if (parsedDoc.current !== state.doc) return null;
            const range = completionModel.current.tables.find(
              ({ range }) => range.from >= start && range.from <= end,
            )?.range;
            if (!range) return null;
            const opening = state.doc.sliceString(start, end).lastIndexOf("{");
            return opening >= 0 && range.to - 1 > end
              ? { from: start + opening + 1, to: range.to - 1 }
              : null;
          }),
          indentUnit.of("  "),
          indentService.of(dbmlIndent),
          keymap.of([...searchKeymap, ...foldKeymap, ...defaultKeymap]),
          EditorView.updateListener.of((update) => {
            if (update.docChanged) {
              const source = update.state.doc.toString();
              initialSource.current = source;
              setDraft((current) => ({ ...current, source }));
            }
            if (update.selectionSet || update.docChanged) {
              const offset = update.state.selection.main.head;
              const line = update.state.doc.lineAt(offset);
              setCursor({
                offset,
                line: line.number,
                column: offset - line.from + 1,
              });
            }
          }),
        ],
      }),
    });
    editor.current = view;
    return () => {
      editor.current = null;
      undoManager.current = null;
      positions.unobserve(updateLayout);
      view.destroy();
      undo.destroy();
    };
  }, [accessReadOnly, buildEditExtensions, room]);

  useEffect(() => {
    editor.current?.dispatch({
      effects: editCompartment.current.reconfigure(
        buildEditExtensions(readOnly),
      ),
    });
  }, [buildEditExtensions, readOnly]);

  useEffect(() => {
    if (!fullscreen) return;
    const onKeyDown = (event: KeyboardEvent) => {
      if (event.key === "Escape" && !form && !inlineEdit) {
        setFullscreen(false);
      }
    };
    window.addEventListener("keydown", onKeyDown);
    return () => window.removeEventListener("keydown", onKeyDown);
  }, [form, fullscreen, inlineEdit]);

  useEffect(() => {
    const id = requestAnimationFrame(() => {
      window.dispatchEvent(new Event("resize"));
    });
    return () => cancelAnimationFrame(id);
  }, [fullscreen]);

  const fresh = preview.source === draft.source && preview.errors.length === 0;
  const editable = !readOnly && fresh;
  const { tables, references } = preview.model;
  const selection: Selection = {};
  if (fresh) {
    selection.table = tables.find(({ range }) => inSpan(range, cursor.offset));
    selection.column = selection.table?.columns.find(
      ({ range, inherited }) => !inherited && inSpan(range, cursor.offset),
    );
    selection.reference = references.find(({ range }) =>
      inSpan(range, cursor.offset),
    );
  }

  const reveal = useCallback((span: Span) => {
    const view = editor.current;
    if (view && parsedSource.current === initialSource.current)
      view.dispatch({ selection: { anchor: span.from }, scrollIntoView: true });
  }, []);

  const apply = useCallback(
    (action: DbmlAction, expectedSource = preview.source) => {
      const view = editor.current;
      if (
        !editable ||
        !view ||
        expectedSource === null ||
        view.state.doc.toString() !== expectedSource
      ) {
        setActionError("The DBML changed. Reopen the action and try again.");
        return false;
      }
      try {
        const spec = dbmlChanges(expectedSource, action);
        if (!spec.length) return false;
        const changes = view.state.changes(spec);
        const nextSource = changes.apply(view.state.doc).toString();
        const nextModel = parseDbml(nextSource);
        if (action.kind === "rename-table") {
          const table = tables.find(({ key }) => key === action.table);
          if (table) {
            const newKey = tableKey(table.schema, action.name);
            if (!nextModel.tables.some(({ key }) => key === newKey))
              throw new Error(
                "Could not rename this table in the DBML source.",
              );
            const layout = room?.document.getMap<Layout[string]>(
              canvasCollaboration.layout,
            );
            const position = layout?.get(table.key);
            if (position) layout?.set(newKey, position);
          }
        }
        let selectionOffset = 0;
        changes.iterChanges((_from, _to, _newFrom, newTo) => {
          selectionOffset = newTo;
        });
        undoManager.current?.stopCapturing();
        view.dispatch({
          changes,
          selection: { anchor: Math.max(0, selectionOffset - 1) },
          annotations: Transaction.userEvent.of("input"),
          scrollIntoView: true,
        });
        undoManager.current?.stopCapturing();
        setActionError("");
        return true;
      } catch (cause) {
        setActionError(
          dbmlErrors(cause)[0]?.message ?? "Could not apply this edit.",
        );
        return false;
      }
    },
    [editable, preview.source, room, tables],
  );

  const connect = useCallback(
    (conn: Connection) => {
      if (!conn.sourceHandle || !conn.targetHandle) return;
      apply({
        kind: "connect",
        table: conn.source,
        column: decodeURIComponent(conn.sourceHandle),
        target: conn.target,
        targetColumn: decodeURIComponent(conn.targetHandle),
      });
    },
    [apply],
  );

  function openForm(kind: FormKind) {
    setActionError("");
    setForm({
      kind,
      table: selection.table?.key,
      column: selection.column?.name,
      name:
        kind === "rename-table"
          ? (selection.table?.name ?? "")
          : kind === "rename-column"
            ? (selection.column?.name ?? "")
            : "",
      source: draft.source,
    });
  }

  // ── Inline column editing ──
  const handleColumnDoubleClick = useCallback(
    (tblKey: string, column: DbmlTable["columns"][number]) => {
      if (!editable || column.inherited) return;
      setInlineEdit({
        tableKey: tblKey,
        columnName: column.name,
        name: column.name,
        type: column.type,
      });
    },
    [editable],
  );

  const handleInlineEditChange = useCallback((edit: InlineEdit) => {
    setInlineEdit(edit);
  }, []);

  const handleInlineEditCommit = useCallback(() => {
    if (!inlineEdit) return;
    const nameChanged = inlineEdit.name !== inlineEdit.columnName;
    if (nameChanged) {
      apply({
        kind: "rename-column",
        table: inlineEdit.tableKey,
        column: inlineEdit.columnName,
        name: inlineEdit.name.trim(),
      });
    }
    setInlineEdit(null);
  }, [inlineEdit, apply]);

  const handleInlineEditCancel = useCallback(() => {
    setInlineEdit(null);
  }, []);

  const endpoints = useMemo(
    () =>
      tables.flatMap((table) =>
        table.columns.map((column) => ({
          value: JSON.stringify([table.key, column.name]),
          label: `${table.name}.${column.name}`,
        })),
      ),
    [tables],
  );

  const selectedTable = selection.table?.key;
  const selectedColumn = selection.column?.name;
  const selectedRef = selection.reference?.key;
  const updateNodes = useCallback(
    (changes: NodeChangeset<TableNode>) => {
      const dimensionChanges = changes.getByType("dimensions");
      if (dimensionChanges.length) {
        setMeasurements((current) => {
          let next = current;
          for (const { id, dimensions } of dimensionChanges) {
            if (
              !dimensions ||
              (dimensions.width === next[id]?.width &&
                dimensions.height === next[id]?.height)
            )
              continue;
            if (next === current) next = { ...current };
            next[id] = dimensions;
          }
          return next;
        });
      }
      if (readOnly) return;
      const moving: Layout = {};
      const dropped: Layout = {};
      for (const change of changes.getByType("position")) {
        if (!change.position) continue;
        const positions = change.dragging ? moving : dropped;
        positions[change.id] = change.position;
      }
      const finished = Object.keys(dropped);
      const active = Object.entries(moving)[0];
      if (finished.length || active) {
        setDragLayout((current) => {
          const next = { ...current, ...moving };
          for (const id of finished) delete next[id];
          return next;
        });
      }
      if (finished.length && room) {
        const layout = room.document.getMap<Layout[string]>(
          canvasCollaboration.layout,
        );
        room.document.transact(() => {
          for (const [id, position] of Object.entries(dropped))
            layout.set(id, position);
        });
        room.publishDrag();
      }
      if (active && room) room.publishDrag({ id: active[0], ...active[1] });
    },
    [readOnly, room],
  );
  const nodes = useMemo<TableNode[]>(() => {
    let rowTop = 30;
    let rowHeight = 0;
    return tables.map((table, index) => {
      if (index > 0 && index % 3 === 0) {
        rowTop += rowHeight + 44;
        rowHeight = 0;
      }
      rowHeight = Math.max(rowHeight, 44 + table.columns.length * 30);
      const moving = dragLayout[table.key];
      const remote = drags.get(table.key);
      return {
        id: table.key,
        type: "dbmlTable",
        position: moving ??
          remote ??
          draft.layout[table.key] ?? { x: 25 + (index % 3) * 300, y: rowTop },
        dragging: Boolean(moving),
        draggable: remote && !moving ? false : undefined,
        measured: measurements[table.key],
        dragHandle: `.${styles.tableHeader}`,
        selected: selectedTable === table.key,
        data: {
          table,
          select: reveal,
          editable,
          movedBy: moving ? self : remote?.person,
          column: selectedTable === table.key ? selectedColumn : undefined,
          onColumnDoubleClick: handleColumnDoubleClick,
          inlineEdit:
            inlineEdit?.tableKey === table.key ? inlineEdit : undefined,
          onInlineEditChange: handleInlineEditChange,
          onInlineEditCommit: handleInlineEditCommit,
          onInlineEditCancel: handleInlineEditCancel,
        },
      };
    });
  }, [
    tables,
    dragLayout,
    drags,
    self,
    measurements,
    draft.layout,
    selectedTable,
    selectedColumn,
    reveal,
    editable,
    handleColumnDoubleClick,
    inlineEdit,
    handleInlineEditChange,
    handleInlineEditCommit,
    handleInlineEditCancel,
  ]);
  const edges = useMemo(() => {
    const xByTable = new Map(nodes.map(({ id, position }) => [id, position.x]));
    return references.flatMap((reference) => {
      const [from, to] = reference.endpoints;
      if (!from || !to) return [];
      const fromX = xByTable.get(from.table);
      const toX = xByTable.get(to.table);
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
            sourceHandle: handle(reversed ? target : column),
            targetHandle: handle(reversed ? column : target),
            label: reversed
              ? `${to.relation} : ${from.relation}`
              : `${from.relation} : ${to.relation}`,
            type: "smoothstep",
            ...(reversed
              ? { markerStart: { type: MarkerType.Arrow } }
              : { markerEnd: { type: MarkerType.Arrow } }),
            selected: selectedRef === reference.key,
            data: { span: reference.range },
          },
        ];
      });
    });
  }, [nodes, references, selectedRef]);

  return (
    <section className={styles.shell} data-fullscreen={fullscreen}>
      <header className={canvasStyles.toolbar} hidden={fullscreen}>
        <Link
          href={`/workspace/${canvas.workspaceId}/project/${canvas.projectId}`}
          onNavigate={(event) => {
            if (
              unprotected.current &&
              !window.confirm("Leave with unsaved draft changes?")
            )
              event.preventDefault();
          }}
          className={`${canvasStyles.back} paper-btn paper-btn--white paper-btn--shadow`}
          aria-label="Back to project"
        >
          <ArrowLeft size={16} aria-hidden="true" />
          <span className="hidden sm:inline">Project</span>
        </Link>
        <h1 className={canvasStyles.title}>
          <Database size={18} aria-hidden="true" />
          <span>{canvas.name}</span>
        </h1>
        <div className={canvasStyles.activity}>
          {people.length > 0 && (
            <CanvasParticipants people={people} selfId={selfId} />
          )}
          {!isMobile && (
            <span className={canvasStyles.status} role="status">
              {status}
            </span>
          )}
          <ThemeToggle
            aria-label="Toggle color theme"
            className="paper-btn paper-btn--white paper-btn--shadow flex h-9 w-9 shrink-0 items-center justify-center p-0 sm:h-8 sm:w-8"
          />
        </div>
      </header>

      {status === "Draft unsaved" && (
        <div className={styles.error} role="alert">
          <span>Your changes are still in the editor.</span>
          <Button
            type="button"
            variant="outline"
            onClick={() => room?.retrySave()}
          >
            Retry save
          </Button>
        </div>
      )}
      {status === "Offline" && (
        <p className={styles.error} role="status">
          Reconnecting to sync your draft.
        </p>
      )}
      {!room ? (
        <p
          className={styles.empty}
          role={status === "Access denied" ? "alert" : "status"}
        >
          {status === "Access denied"
            ? "Canvas access changed. Reload to check your permissions."
            : "Connecting to the DBML canvas…"}
        </p>
      ) : (
        <div
          className={styles.panes}
          data-editor-open={!fullscreen && !isMobile}
        >
          <section
            id="dbml-source-pane"
            className={`${styles.panel} ${fullscreen ? "" : "canvas-pane"}`}
            hidden={fullscreen || isMobile}
            aria-label="DBML source pane"
          >
            <div className={styles.paneHeading}>
              <h2>DBML source</h2>
              <div className={styles.editorTools}>
                <Button
                  type="button"
                  variant="ghost"
                  size="sm"
                  onClick={() => {
                    if (editor.current) openSearchPanel(editor.current);
                  }}
                >
                  <Search aria-hidden="true" /> Find
                </Button>
                {!readOnly && (
                  <Button
                    type="button"
                    variant="ghost"
                    size="sm"
                    title="Show suggestions (Ctrl+Space)"
                    onClick={() => {
                      if (editor.current) {
                        editor.current.focus();
                        startCompletion(editor.current);
                      }
                    }}
                  >
                    <WandSparkles aria-hidden="true" /> Suggest
                  </Button>
                )}
              </div>
            </div>
            <div ref={editorElement} className={styles.editor} />
            <div className={styles.editorStatus}>
              <span>
                Ln {cursor.line}, Col {cursor.column}
              </span>
              {!readOnly && <span>Ctrl+Space for suggestions</span>}
            </div>
            {preview.errors.length > 0 && (
              <p
                className={`${styles.error} ${styles.sourceError}`}
                role="status"
              >
                Line {preview.errors[0].line}. {preview.errors[0].message}
              </p>
            )}
          </section>
          <section
            className={`${styles.diagram} ${fullscreen ? "" : "canvas-pane"}`}
            aria-label="Entity relationship diagram"
          >
            {/* ── Diagram header & actions toolbar ── */}
            <div className={styles.diagramHeader}>
              <div className={styles.diagramTitleGroup}>
                <h2>Schema diagram</h2>
                {(isMobile || locked) && (
                  <span className="paper-box paper-box--sm paper-box--tan px-2 py-0.5 font-mono text-[10px] font-bold uppercase">
                    {isMobile ? "View only" : "Locked"}
                  </span>
                )}

                {!readOnly && (
                  <div className={styles.tools} aria-label="Diagram actions">
                    <Button
                      type="button"
                      variant="outline"
                      size="xs"
                      disabled={!editable}
                      onClick={() => openForm("add-table")}
                    >
                      <Plus aria-hidden="true" /> Add table
                    </Button>
                    {selection.table && (
                      <Button
                        type="button"
                        variant="outline"
                        size="xs"
                        onClick={() => openForm("rename-table")}
                      >
                        Rename table
                      </Button>
                    )}
                    {selection.table && (
                      <Button
                        type="button"
                        variant="outline"
                        size="xs"
                        onClick={() => openForm("add-column")}
                      >
                        Add column
                      </Button>
                    )}
                    {selection.column && (
                      <Button
                        type="button"
                        variant="outline"
                        size="xs"
                        onClick={() => openForm("rename-column")}
                      >
                        Rename column
                      </Button>
                    )}
                    <Button
                      type="button"
                      variant="outline"
                      size="xs"
                      disabled={!editable || endpoints.length < 2}
                      onClick={() => openForm("connect")}
                    >
                      Add relationship
                    </Button>
                    {selection.reference?.standalone &&
                      selection.reference.endpoints.every(
                        ({ columns }) => columns.length === 1,
                      ) && (
                        <Button
                          type="button"
                          variant="outline"
                          size="xs"
                          onClick={() => {
                            if (selection.reference)
                              apply({
                                kind: "remove-reference",
                                reference: selection.reference.key,
                              });
                          }}
                        >
                          Remove relationship
                        </Button>
                      )}
                  </div>
                )}
              </div>

              {isMobile ? (
                <div className={styles.diagramControls}>
                  <MobileSourceToggleButton
                    open={showMobileSource}
                    onToggle={() => setShowMobileSource((prev) => !prev)}
                  />
                </div>
              ) : (
                <div className={styles.diagramControls}>
                  {!accessReadOnly && (
                    <button
                      type="button"
                      aria-pressed={locked}
                      aria-label={
                        locked ? "Unlock canvas editing" : "Lock canvas editing"
                      }
                      title={
                        locked
                          ? "Unlock editing"
                          : "Lock editing in editor and diagram"
                      }
                      onClick={() => {
                        setForm(null);
                        setInlineEdit(null);
                        setActionError("");
                        setLocked((prev) => !prev);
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
                    onClick={() => setFullscreen((prev) => !prev)}
                    className={`paper-btn h-7.5 px-2.5 text-xs ${
                      fullscreen ? "paper-btn--lime" : "paper-btn--white"
                    }`}
                  >
                    {fullscreen ? (
                      <Minimize2 size={13} aria-hidden="true" />
                    ) : (
                      <Maximize2 size={13} aria-hidden="true" />
                    )}
                    <span>
                      {fullscreen ? "Exit full screen" : "Full screen"}
                    </span>
                  </button>
                </div>
              )}
            </div>

            {/* ── Action form ── */}
            {!readOnly && form && (
              <form
                key={`${form.kind}/${form.table}/${form.column}`}
                className={styles.form}
                onSubmit={(event) => {
                  event.preventDefault();
                  const fields = new FormData(event.currentTarget);
                  const name = String(fields.get("name") ?? "").trim();
                  let action: DbmlAction;
                  if (form.kind === "connect") {
                    const [table, column] = JSON.parse(
                      String(fields.get("from")),
                    ) as [string, string];
                    const [target, targetColumn] = JSON.parse(
                      String(fields.get("to")),
                    ) as [string, string];
                    action = {
                      kind: "connect",
                      table,
                      column,
                      target,
                      targetColumn,
                    };
                  } else if (form.kind === "add-table")
                    action = { kind: form.kind, name };
                  else if (form.kind === "add-column")
                    action = {
                      kind: form.kind,
                      table: form.table ?? "",
                      name,
                      dataType: String(fields.get("type")).trim(),
                    };
                  else if (form.kind === "rename-column")
                    action = {
                      kind: form.kind,
                      table: form.table ?? "",
                      column: form.column ?? "",
                      name,
                    };
                  else
                    action = { kind: form.kind, table: form.table ?? "", name };
                  if (apply(action, form.source)) setForm(null);
                }}
              >
                <strong>{formLabels[form.kind]}</strong>
                <div className={styles.fields}>
                  {form.kind === "connect" ? (
                    <>
                      <label>
                        Foreign key
                        <select
                          defaultValue={JSON.stringify([
                            form.table,
                            form.column,
                          ])}
                          name="from"
                          required
                        >
                          <option value="">Choose a column</option>
                          {endpoints.map(({ value, label }) => (
                            <option key={value} value={value}>
                              {label}
                            </option>
                          ))}
                        </select>
                      </label>
                      <label>
                        Referenced column
                        <select name="to" required>
                          <option value="">Choose a column</option>
                          {endpoints.map(({ value, label }) => (
                            <option key={value} value={value}>
                              {label}
                            </option>
                          ))}
                        </select>
                      </label>
                    </>
                  ) : (
                    <label>
                      Name
                      <Input
                        name="name"
                        defaultValue={form.name}
                        autoFocus
                        required
                      />
                    </label>
                  )}
                  {form.kind === "add-column" && (
                    <label>
                      Type
                      <Input name="type" defaultValue="int" required />
                    </label>
                  )}
                </div>
                <div className={styles.formActions}>
                  <Button
                    type="button"
                    size="sm"
                    variant="ghost"
                    onClick={() => {
                      setForm(null);
                      setActionError("");
                    }}
                  >
                    Cancel
                  </Button>
                  <Button
                    type="submit"
                    size="sm"
                    disabled={!editable}
                    className={styles.primary}
                  >
                    Apply
                  </Button>
                </div>
              </form>
            )}

            {/* ── Action error ── */}
            {actionError && (
              <div className={styles.error} role="alert">
                {actionError}
              </div>
            )}
            <div className={styles.canvas}>
              <div
                aria-hidden={(isMobile && showMobileSource) || undefined}
                className={
                  isMobile && showMobileSource
                    ? "invisible h-full w-full"
                    : "h-full w-full"
                }
              >
                {tables.length === 0 ? (
                  <p className={styles.empty}>
                    {preview.errors.length
                      ? "Fix the DBML to see its diagram."
                      : readOnly
                        ? "This schema has no tables yet."
                        : "Add a table here or write one in the DBML editor."}
                  </p>
                ) : (
                  <ReactFlow
                    nodes={nodes}
                    edges={edges}
                    nodeTypes={nodeTypes}
                    onInit={(instance) => {
                      setFlow(instance);
                      setZoom(instance.getZoom());
                    }}
                    onMove={(_, viewport) => setZoom(viewport.zoom)}
                    fitView
                    onlyRenderVisibleElements={tables.length >= 100}
                    nodesDraggable={!readOnly}
                    nodesConnectable={editable}
                    edgesReconnectable={false}
                    deleteKeyCode={null}
                    minZoom={0.2}
                    maxZoom={2.5}
                    onNodeClick={(_event, node) =>
                      reveal(node.data.table.range)
                    }
                    onEdgeClick={(_event, edge) => reveal(edge.data.span)}
                    onEdgesChange={(updates) => {
                      for (const update of updates) {
                        if (update.type === "select" && update.selected) {
                          const span = edges.find(({ id }) => id === update.id)
                            ?.data.span;
                          if (span) reveal(span);
                        }
                      }
                    }}
                    onConnect={connect}
                    onNodesChange={updateNodes}
                  >
                    <Background
                      bgColor="var(--sheet)"
                      color="var(--line)"
                      gap={20}
                      size={1.2}
                    />
                  </ReactFlow>
                )}
                {tables.length > 0 && !(isMobile && showMobileSource) && (
                  <CanvasZoomControls
                    zoom={zoom}
                    minZoom={0.2}
                    maxZoom={2.5}
                    onZoomOut={() => void flow?.zoomOut()}
                    onZoomIn={() => void flow?.zoomIn()}
                    onFit={() => void flow?.fitView({ padding: 0.18 })}
                  />
                )}
              </div>
              <MobileSourceOverlay
                open={isMobile && showMobileSource}
                label="DBML Source"
                source={draft.source}
              />
            </div>
          </section>
        </div>
      )}
    </section>
  );
}
