import type { UmlSubtype } from "@trace/shared";

export function classBoxPreviewWidth(
  outlineWidth: number,
  titleWidth: number,
  otherLabelWidth: number,
  typedWidth: number,
) {
  const padding = Math.max(
    0,
    outlineWidth - Math.max(titleWidth, otherLabelWidth),
  );
  return Math.max(1, padding + Math.max(typedWidth, otherLabelWidth));
}

export function previewUmlBoxResizing(
  container: HTMLElement,
  subtype: UmlSubtype,
) {
  const isClass = subtype === "class";
  const titleSelector = isClass
    ? '[data-mw-entity^="class:"] > .label-group [style]'
    : 'g[data-mw-entity^="participant:"] :is(text, tspan)[style]';
  let preview:
    | {
        editor: HTMLElement;
        box: SVGGraphicsElement;
        shapes: SVGGraphicsElement[];
        outlineWidth: number;
        titleWidth: number;
        otherLabelWidth: number;
      }
    | undefined;

  function reset() {
    observer.disconnect();
    for (const shape of preview?.shapes ?? [])
      shape.style.removeProperty("--uml-preview-scale");
    preview?.box.style.removeProperty("--uml-preview-offset");
    preview = undefined;
  }

  const observer = new MutationObserver(() => {
    if (preview && (!preview.editor.isConnected || !preview.box.isConnected))
      reset();
  });

  function resize(event: Event) {
    const editor = event.target;
    if (
      !(editor instanceof HTMLElement) ||
      !editor.matches(".mw-inplace-editor")
    )
      return;

    if (preview?.editor !== editor || !preview.box.isConnected) {
      reset();
      // Visimer hides the SVG title while its inline editor holds the text.
      const title = Array.from(
        container.querySelectorAll<SVGGraphicsElement>(titleSelector),
      ).find((element) => element.style.visibility === "hidden");
      const box = title?.closest<SVGGraphicsElement>("g[data-mw-entity]");
      const entity = box?.getAttribute("data-mw-entity");
      if (!title || !box || !entity) return;
      const shapes = isClass
        ? [box]
        : Array.from(
            container.querySelectorAll<SVGGraphicsElement>(
              `rect:is(.actor-top, .actor-bottom)[data-mw-entity="${CSS.escape(entity)}"]`,
            ),
          );
      const outline = isClass
        ? box.querySelector<SVGGraphicsElement>(":scope > .outer-path")
        : shapes[0];
      const outlineWidth = outline?.getBBox().width;
      if (!outlineWidth) return;
      const otherLabels = box.querySelectorAll<SVGGraphicsElement>(
        ".annotation-group > .label, .members-group > .label, .methods-group > .label",
      );
      preview = {
        editor,
        box,
        shapes,
        outlineWidth,
        titleWidth: title.getBBox().width,
        otherLabelWidth: Math.max(
          0,
          ...Array.from(otherLabels, (label) => label.getBBox().width),
        ),
      };
      observer.observe(container, { childList: true, subtree: true });
    }

    const { box, shapes, outlineWidth, titleWidth, otherLabelWidth } = preview;
    const matrix = box.getScreenCTM();
    const zoom = matrix && Math.hypot(matrix.a, matrix.b);
    if (!zoom) return;
    const range = document.createRange();
    range.selectNodeContents(editor);
    const typedWidth = range.getBoundingClientRect().width / zoom;
    const width = isClass
      ? classBoxPreviewWidth(
          outlineWidth,
          titleWidth,
          otherLabelWidth,
          typedWidth,
        )
      : Math.max(outlineWidth, typedWidth + 24);
    // shortcut: preview the box only, reflow the diagram on Mermaid's committed render.
    for (const shape of shapes)
      shape.style.setProperty(
        "--uml-preview-scale",
        `${width / outlineWidth} 1`,
      );
    if (isClass)
      box.style.setProperty(
        "--uml-preview-offset",
        `${(outlineWidth - width) / 2}px`,
      );
  }

  function cancel(event: KeyboardEvent) {
    const editor = preview?.editor;
    if (event.key !== "Escape" || !editor || event.target !== editor) return;
    // Removing the focused Visimer overlay can fire its commit-on-blur handler.
    editor.addEventListener("blur", (blur) => blur.stopImmediatePropagation(), {
      capture: true,
      once: true,
    });
  }

  container.addEventListener("input", resize);
  container.addEventListener("keydown", cancel, true);
  return () => {
    container.removeEventListener("input", resize);
    container.removeEventListener("keydown", cancel, true);
    reset();
  };
}
