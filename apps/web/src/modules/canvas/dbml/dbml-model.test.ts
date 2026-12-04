import assert from "node:assert/strict";
import test from "node:test";
import { EditorState } from "@codemirror/state";
import {
  dbmlChanges,
  parseDbml,
  tableKey,
  type DbmlAction,
} from "./dbml-model";

const users = tableKey("sales", "users");
const orders = tableKey("public", "orders");
const source = `// Keep this comment for users.
Table "sales"."users" as U {
  "id" int [pk]
}
Table orders {
  purchase_id int [pk]
  user_id int [ref: > U.id]
}
Ref buyer: orders.purchase_id > "sales"."users"."id"
`;

function edit(text: string, action: DbmlAction) {
  const state = EditorState.create({ doc: text });
  const updated = state
    .update({ changes: dbmlChanges(text, action) })
    .state.doc.toString();
  parseDbml(updated);
  return updated;
}

test("diagram renames preserve comments and update inline and standalone references", () => {
  const updated = edit(source, {
    kind: "rename-column",
    table: users,
    column: "id",
    name: "account_id",
  });
  assert.match(updated, /\/\/ Keep this comment for users\./);
  assert.match(updated, /U\.account_id/);
  assert.match(updated, /"sales"\."users"\.account_id/);
  const renamed = edit(updated, {
    kind: "rename-table",
    table: users,
    name: "customers",
  });
  assert.match(renamed, /U\.account_id/);
  const model = parseDbml(renamed);
  const customers = tableKey("sales", "customers");
  assert.ok(model.tables.some(({ key }) => key === customers));
  assert.ok(
    model.references.every(({ endpoints }) =>
      endpoints.some(({ table }) => table === customers),
    ),
  );
});

test("diagram column and relationship edits preserve unrelated source", () => {
  const added = edit(source, {
    kind: "add-column",
    table: orders,
    name: "manager_id",
    dataType: "int",
  });
  const linked = edit(added, {
    kind: "connect",
    table: orders,
    column: "manager_id",
    target: users,
    targetColumn: "id",
  });
  const createdReference = parseDbml(linked).references.find(({ range }) =>
    linked.slice(range.from, range.to).startsWith("Ref: orders.manager_id"),
  );
  assert.ok(createdReference);
  const removed = edit(linked, {
    kind: "remove-reference",
    reference: createdReference.key,
  });
  assert.doesNotMatch(removed, /Ref: orders\.manager_id/);
  assert.match(removed, /Ref buyer/);
  assert.match(removed, /user_id int \[ref: > U\.id\]/);
});
