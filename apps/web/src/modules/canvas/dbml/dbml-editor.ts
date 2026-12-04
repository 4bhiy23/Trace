import {
  snippetCompletion,
  type Completion,
  type CompletionContext,
} from "@codemirror/autocomplete";
import {
  StreamLanguage,
  syntaxTree,
  type IndentContext,
} from "@codemirror/language";
import type { DbmlModel } from "./dbml-model";

const types = [
  "int",
  "bigint",
  "smallint",
  "serial",
  "bigserial",
  "uuid",
  "varchar",
  "char",
  "text",
  "boolean",
  "decimal",
  "numeric",
  "float",
  "double",
  "date",
  "timestamp",
  "timestamptz",
  "time",
  "json",
  "jsonb",
  "bytea",
];
const settings = [
  "pk",
  "not null",
  "null",
  "unique",
  "increment",
  "default:",
  "note:",
  "ref:",
];
const snippets = [
  snippetCompletion("Table ${name} {\n\t${column} int [pk]\n}", {
    label: "Table",
    detail: "table block",
    type: "keyword",
  }),
  snippetCompletion("Ref: ${foreign_key} > ${primary_key}", {
    label: "Ref",
    detail: "relationship",
    type: "keyword",
  }),
  snippetCompletion("Enum ${name} {\n\t${value}\n}", {
    label: "Enum",
    detail: "enum block",
    type: "keyword",
  }),
  snippetCompletion("indexes {\n\t${column} [unique]\n}", {
    label: "indexes",
    detail: "index block",
    type: "keyword",
  }),
  snippetCompletion("Note: '${description}'", {
    label: "Note",
    detail: "description",
    type: "keyword",
  }),
];
const keywords =
  /^(?:Table|Ref|Enum|Project|TableGroup|TablePartial|Note|indexes|checks|as)\b/i;
const modifiers =
  /^(?:pk|primary key|not null|null|unique|default|increment)\b/i;

export function dbmlIndent(context: IndentContext, offset: number) {
  const doc = context.state.doc;
  const line = doc.lineAt(offset);
  if (context.simulatedBreak === offset) {
    const before = doc.sliceString(line.from, offset);
    const base = context.lineIndent(line.from, -1);
    return /[{[]\s*$/.test(before) ? base + context.unit : base;
  }
  if (line.number === 1) return 0;
  const previous = doc.line(line.number - 1);
  const indent =
    context.lineIndent(previous.from) +
    (/[{[]\s*$/.test(previous.text) ? context.unit : 0);
  return /^\s*[}\]]/.test(line.text)
    ? Math.max(0, indent - context.unit)
    : indent;
}

export const dbmlLanguage = StreamLanguage.define({
  startState: () => ({ comment: false }),
  token(stream, state) {
    if (state.comment || stream.match("/*")) {
      state.comment = !stream.skipTo("*");
      while (!state.comment && !stream.match("*/")) {
        stream.next();
        state.comment = !stream.skipTo("*");
      }
      if (state.comment) stream.skipToEnd();
      return "comment";
    }
    if (stream.eatSpace()) return null;
    if (stream.match(/\/\/.*/)) return "comment";
    if (stream.match(/"(?:\\.|[^"\\])*"/)) return "variableName";
    if (stream.match(/'(?:\\.|[^'\\])*'|`[^`]*`/)) return "string";
    if (stream.match(keywords)) return "keyword";
    if (stream.match(modifiers)) return "atom";
    if (stream.match(/\d+(?:\.\d+)?/)) return "number";
    if (stream.match(/[{}()[\]]/)) return "bracket";
    if (stream.match(/[<>-]+/)) return "operator";
    if (stream.match(/[a-z_][\w$]*/i)) {
      if (types.includes(stream.current().toLowerCase())) return "typeName";
    } else stream.next();
    return null;
  },
});

const token =
  /(?:"(?:\\.|[^"\\])*"|[\w$]+)(?:\.(?:"(?:\\.|[^"\\])*"|[\w$]+)?)*$/;
const namePart = (name: string) =>
  /^[a-z_][\w$]*$/i.test(name) ? name : JSON.stringify(name);
const option = (label: string, type: string, detail?: string): Completion => ({
  label,
  type,
  detail,
});

export function dbmlCompletions(context: CompletionContext, model: DbmlModel) {
  const syntax = syntaxTree(context.state).resolveInner(context.pos, -1).name;
  if (syntax === "comment" || syntax === "string") return null;

  const line = context.state.doc.lineAt(context.pos);
  const before = line.text.slice(0, context.pos - line.from);
  const property = context.matchBefore(token);
  const word = context.matchBefore(/[\w$]*$/);
  const from = word?.from ?? context.pos;
  if (!word?.text && !context.explicit && !before.endsWith(".")) return null;

  if (
    /\bref\b[^\n]*[:{]/i.test(before) ||
    /[<>-]\s*(?:"[^"]*"|[\w$.])*$/.test(before)
  ) {
    const options = new Map<string, Completion>();
    for (const table of model.tables) {
      const qualified =
        table.schema === "public"
          ? namePart(table.name)
          : `${namePart(table.schema)}.${namePart(table.name)}`;
      for (const reference of [
        qualified,
        table.alias && namePart(table.alias),
      ]) {
        if (!reference) continue;
        options.set(reference, option(reference, "class", "table"));
        for (const column of table.columns) {
          const label = `${reference}.${namePart(column.name)}`;
          options.set(label, option(label, "property", column.type));
        }
      }
    }
    return {
      from: property?.from ?? context.pos,
      options: Array.from(options.values()),
      validFor: token,
    };
  }

  if (before.lastIndexOf("[") > before.lastIndexOf("]")) {
    const setting = before
      .slice(before.lastIndexOf("[") + 1)
      .match(/(?:^|,)\s*([a-z ]*)$/i)?.[1];
    return {
      from: setting ? context.pos - setting.length : from,
      options: settings.map((label) => option(label, "property")),
      validFor: /^[\w ]*$/,
    };
  }

  if (
    /^\s*(?:"(?:\\.|[^"\\])*"|[a-z_]\w*)\s+[\w.]*$/i.test(before) &&
    !/^\s*(?:Table|Ref|Enum|TableGroup|Note|Project|TablePartial)\b/i.test(
      before,
    )
  ) {
    return {
      from,
      options: types.map((label) => option(label, "type")),
      validFor: /^\w*$/,
    };
  }

  return { from, options: snippets, validFor: /^\w*$/ };
}
