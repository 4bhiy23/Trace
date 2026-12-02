import assert from "node:assert/strict";
import test from "node:test";
import {
  addArchitectureItem,
  architectureItems,
  connectArchitectureServices,
} from "./architecture-source";

test("visual edits preserve comments, existing edges and neighboring declarations", () => {
  const source = [
    "architecture-beta",
    "    %% service ignored(server)[Ignored]",
    "    group prod(cloud)[Production]",
    "    service app(server)[App] in prod",
    "    service db(database)[Database] in prod",
    "    junction svc1 in prod",
    "    app:R -- L:svc1",
    "",
  ].join("\n");
  const items = architectureItems(source);
  assert.deepEqual(
    items.map(({ id }) => id),
    ["prod", "app", "db"],
  );
  assert.equal(source.slice(items[1].from, items[1].to), "[App]");
  assert.equal(
    addArchitectureItem(source, "service", "Cache", "prod").insert,
    "    service svc2(server)[Cache] in prod\n",
  );
  const edge = connectArchitectureServices(source, "app", "db");
  assert.equal(edge.from, source.length);
  assert.equal(edge.insert, "    app:B --> T:db\n");
  assert.throws(
    () => connectArchitectureServices(source + edge.insert, "db", "app"),
    /already connected/,
  );
  assert.equal(
    connectArchitectureServices(source, "app", "db", "HTTPS").insert,
    "    app:B -[HTTPS]-> T:db\n",
  );
});
