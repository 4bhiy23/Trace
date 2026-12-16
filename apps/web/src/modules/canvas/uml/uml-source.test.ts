import assert from "node:assert/strict";
import test from "node:test";
import { classBoxPreviewWidth } from "./uml-box-preview";

test("class box previews grow and shrink while keeping room for members", () => {
  assert.equal(classBoxPreviewWidth(120, 60, 96, 140), 164);
  assert.equal(classBoxPreviewWidth(120, 96, 60, 70), 94);
  assert.equal(classBoxPreviewWidth(120, 96, 60, 12), 84);
});

test("UML class source and visual edits share the same Visimer document", async () => {
  const { MermaidWysiwygEditor } = await import("@visimer/core");
  const source = "classDiagram\n    %% keep this comment\n    class User\n";
  const engine = new MermaidWysiwygEditor({ code: source });
  engine.setCode(`${source}    class Account\n    User <|-- Account\n`, "code");
  assert.ok(engine.result.classGraph?.classById.has("Account"));

  assert.ok(
    engine.dispatch({
      type: "cl.renameClass",
      id: "Account",
      name: "Customer",
    }),
  );
  assert.match(engine.code, /class Customer/);
  assert.match(engine.code, /User <\|-- Customer/);
  assert.match(engine.code, /%% keep this comment/);
  assert.ok(engine.undo());
  assert.match(engine.code, /User <\|-- Account/);
});

test("sequence visual edits preserve Mermaid messages, ordering, and comments", async () => {
  const { MermaidWysiwygEditor } = await import("@visimer/core");
  const engine = new MermaidWysiwygEditor({
    code: "sequenceDiagram\n    %% keep this comment\n    participant Client\n    participant API\n    Client->>API: Request\n    API-->>Client: Response\n",
  });
  assert.ok(engine.dispatch({ type: "seq.addParticipant", name: "Store" }));
  assert.ok(
    engine.dispatch({
      type: "seq.renameParticipant",
      id: "API",
      name: "Service",
    }),
  );
  assert.ok(
    engine.dispatch({
      type: "seq.addMessage",
      source: "Service",
      target: "Store",
      text: "Fetch",
    }),
  );
  const fetch = engine.result.sequence?.events.at(-1);
  assert.ok(fetch);
  assert.ok(
    engine.dispatch({
      type: "seq.setEventText",
      eventId: fetch.entityId,
      text: "Load",
    }),
  );
  const request = engine.result.sequence?.events[0];
  assert.ok(request);
  assert.ok(
    engine.dispatch({
      type: "seq.moveEvent",
      eventId: fetch.entityId,
      afterEvent: request.entityId,
    }),
  );
  assert.match(engine.code, /%% keep this comment/);
  assert.match(
    engine.code,
    /Client->>Service: Request\s+Service->>Store: Load\s+Service-->>Client: Response/,
  );
});
