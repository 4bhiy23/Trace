import { CompilerDiagnostics, Parser, renameTableEdit } from "@dbml/core";
import type { ChangeSpec } from "@codemirror/state";

const identifier = /^[a-z_][a-z0-9_]*$/i;
const columnType = /^[a-z_][a-z0-9_.]*(?:\(\d+(?:,\s*\d+)?\))?$/i;
const identifierToken = /"(?:\\.|[^"\\])*"|[a-z_][a-z0-9_$]*/gi;
const quote = (name: string) =>
  identifier.test(name) ? name : JSON.stringify(name);

type Range = { from: number; to: number };
type Token = { start: { offset: number }; end: { offset: number } };
const range = (token: Token): Range => ({
  from: token.start.offset,
  to: token.end.offset,
});

export const tableKey = (schema: string, name: string) =>
  encodeURIComponent(JSON.stringify([schema, name]));
const tableName = (schema: string, name: string) =>
  schema === "public" ? quote(name) : `${quote(schema)}.${quote(name)}`;

export function parseDbml(source: string) {
  const database = Parser.parse(source, "dbmlv2");
  const tables = database.schemas.flatMap((schema) =>
    schema.tables.map((table) => ({
      key: tableKey(schema.name, table.name),
      schema: schema.name,
      name: table.name,
      alias: table.alias,
      range: range(table.token),
      columns: table.fields.map((field) => ({
        name: field.name,
        type:
          field.type.type_name +
          (field.type.args?.length ? `(${String(field.type.args)})` : ""),
        primary: field.pk,
        required: field.not_null,
        range: range(field.token),
        inherited: Boolean(field.injectedPartial),
      })),
      complexColumns: Boolean(
        table.indexes.length ||
        table.checks.length ||
        table.fields.some((field) => field.checks?.length) ||
        table.records?.length ||
        table.partials?.length,
      ),
    })),
  );
  const references = database.schemas.flatMap((schema) =>
    schema.refs.map((reference) => {
      const span = range(reference.token);
      return {
        key: String(span.from),
        range: span,
        standalone: /^Ref\b/i.test(source.slice(span.from, span.to)),
        endpoints: reference.endpoints.map((endpoint) => ({
          table: tableKey(endpoint.schemaName ?? "public", endpoint.tableName),
          columns: endpoint.fieldNames,
          range: range(endpoint.token),
          relation: endpoint.relation,
        })),
      };
    }),
  );
  return { tables, references };
}

export type DbmlModel = ReturnType<typeof parseDbml>;
export type DbmlTable = DbmlModel["tables"][number];

export function dbmlErrors(error: unknown) {
  if (error instanceof CompilerDiagnostics) {
    return error.diags.map(({ location, message }) => ({
      line: location.start.line,
      column: location.start.column,
      message,
    }));
  }
  return [
    {
      line: 1,
      column: 1,
      message: error instanceof Error ? error.message : "Could not parse DBML.",
    },
  ];
}

export type DbmlAction =
  | { kind: "add-table"; name: string }
  | { kind: "add-column"; table: string; name: string; dataType: string }
  | { kind: "rename-table"; table: string; name: string }
  | { kind: "rename-column"; table: string; column: string; name: string }
  | {
      kind: "connect";
      table: string;
      column: string;
      target: string;
      targetColumn: string;
    }
  | { kind: "remove-reference"; reference: string };

export function dbmlChanges(source: string, action: DbmlAction): ChangeSpec[] {
  const model = parseDbml(source);
  if ("name" in action && !identifier.test(action.name))
    throw new Error(
      "Use letters, numbers, and underscores. Start with a letter or underscore.",
    );

  const append = (statement: string) => ({
    from: source.length,
    insert: `${source.length ? (source.endsWith("\n") ? "\n" : "\n\n") : ""}${statement}\n`,
  });
  if (action.kind === "add-table")
    return [append(`Table ${action.name} {\n  id int [pk]\n}`)];

  if (action.kind === "remove-reference") {
    const reference = model.references.find(
      ({ key }) => key === action.reference,
    );
    if (
      !reference?.standalone ||
      reference.endpoints.some(({ columns }) => columns.length !== 1)
    )
      throw new Error(
        "Edit inline or composite relationships in the DBML source.",
      );
    return [reference.range];
  }

  const table = model.tables.find(({ key }) => key === action.table);
  if (!table) throw new Error("This table no longer exists.");
  if (action.kind === "add-column") {
    if (!columnType.test(action.dataType))
      throw new Error(
        "Enter a DBML type such as int, varchar(255), or decimal(10, 2).",
      );
    const brace = table.range.to - 1;
    const lineStart = source.lastIndexOf("\n", brace - 1) + 1;
    const ownLine = !source.slice(lineStart, brace).trim();
    return [
      {
        from: ownLine ? lineStart : brace,
        insert: `${ownLine ? "" : "\n"}  ${action.name} ${action.dataType}\n`,
      },
    ];
  }

  if (action.kind === "rename-table") {
    if (table.name === action.name) return [];
    const changes = renameTableEdit(
      source,
      tableName(table.schema, table.name),
      tableName(table.schema, action.name),
    );
    if (!changes.length)
      throw new Error("This table name must be edited in the DBML source.");
    return changes.map(({ start, end, newText }) => ({
      from: start,
      to: end,
      insert: newText,
    }));
  }

  const field = table.columns.find(({ name }) => name === action.column);
  if (!field) throw new Error("This column no longer exists.");
  if (action.kind === "connect") {
    const target = model.tables.find(({ key }) => key === action.target);
    if (!target?.columns.some(({ name }) => name === action.targetColumn))
      throw new Error("The target column no longer exists.");
    return [
      append(
        `Ref: ${tableName(table.schema, table.name)}.${quote(field.name)} > ${tableName(target.schema, target.name)}.${quote(action.targetColumn)}`,
      ),
    ];
  }

  if (field.name === action.name) return [];
  if (field.inherited || table.complexColumns)
    throw new Error(
      "Rename columns used by partials, indexes, checks, or records in the DBML source.",
    );

  const edits = new Map<number, ChangeSpec>();
  const declaration = source
    .slice(field.range.from, field.range.to)
    .match(identifierToken)?.[0];
  if (!declaration) throw new Error("Could not locate the column declaration.");
  edits.set(field.range.from, {
    from: field.range.from,
    to: field.range.from + declaration.length,
    insert: action.name,
  });

  for (const reference of model.references) {
    for (const endpoint of reference.endpoints) {
      if (
        endpoint.table !== table.key ||
        !endpoint.columns.includes(field.name)
      )
        continue;
      if (endpoint.columns.length !== 1)
        throw new Error(
          "Rename columns in composite relationships in the DBML source.",
        );
      // The local endpoint of an inline reference points to the declaration we already changed.
      if (
        endpoint.range.from === field.range.from &&
        endpoint.range.to === field.range.to
      )
        continue;
      const endpointText = source.slice(endpoint.range.from, endpoint.range.to);
      const column = [...endpointText.matchAll(identifierToken)].at(-1);
      if (
        column?.index === undefined ||
        !/\.\s*$/.test(endpointText.slice(0, column.index)) ||
        endpointText.slice(column.index + column[0].length).trim()
      )
        throw new Error(
          "Could not locate a reference to this column. Rename it in the DBML source.",
        );
      const from = endpoint.range.from + column.index;
      edits.set(from, {
        from,
        to: from + column[0].length,
        insert: action.name,
      });
    }
  }

  return [...edits.values()];
}
