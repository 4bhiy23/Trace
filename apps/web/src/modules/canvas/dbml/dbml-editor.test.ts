import assert from "node:assert/strict";
import test from "node:test";
import { CompletionContext } from "@codemirror/autocomplete";
import { IndentContext, indentUnit } from "@codemirror/language";
import { EditorState } from "@codemirror/state";
import { dbmlCompletions, dbmlIndent, dbmlLanguage } from "./dbml-editor";
import { parseDbml } from "./dbml-model";

const schema = parseDbml(`Table sales.users as U {
  id uuid [pk]
}
`);

function complete(source: string, explicit = false) {
  const state = EditorState.create({ doc: source, extensions: [dbmlLanguage] });
  return dbmlCompletions(
    new CompletionContext(state, source.length, explicit),
    schema,
  );
}

test("provides snippets, types, and settings where they are relevant", () => {
  assert.ok(
    complete("Ta")?.options.some(
      ({ label, apply }) => label === "Table" && typeof apply === "function",
    ),
  );
  assert.ok(
    complete("Table test {\n  id va")?.options.some(
      ({ label }) => label === "varchar",
    ),
  );
  const result = complete("Table test {\n  id int [not n");
  assert.equal(result?.from, "Table test {\n  id int [".length);
  assert.ok(result?.options.some(({ label }) => label === "not null"));
  assert.equal(complete("// Ta", true), null);
});

test("completes qualified and aliased foreign-key targets from the last parsed schema", () => {
  const result = complete("Ref: orders.user_id > sales.users.");
  assert.equal(result?.from, "Ref: orders.user_id > ".length);
  assert.ok(result?.options.some(({ label }) => label === "sales.users.id"));
  assert.ok(
    complete("  user_id uuid [ref: > U.")?.options.some(
      ({ label }) => label === "U.id",
    ),
  );
});

test("indents between an automatically paired brace", () => {
  const doc = "Table products {}";
  const state = EditorState.create({ doc, extensions: [indentUnit.of("  ")] });
  const offset = doc.indexOf("}");
  const context = new IndentContext(state, {
    simulateBreak: offset,
    simulateDoubleBreak: true,
  });
  assert.equal(dbmlIndent(context, offset), 2);
});
