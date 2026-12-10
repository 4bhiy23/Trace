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

export function previewClassBoxResizing(container: HTMLElement) {
  let preview:
    | {
        editor: HTMLElement;
        box: SVGGraphicsElement;
        outlineWidth: number;
        titleWidth: number;
        otherLabelWidth: number;
      }
    | undefined;

  function reset() {
    observer.disconnect();
    preview?.box.style.removeProperty("--uml-preview-scale");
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
        container.querySelectorAll<SVGGraphicsElement>(
          '[data-mw-entity^="class:"] > .label-group [style]',
        ),
      ).find((element) => element.style.visibility === "hidden");
      const box = title?.closest<SVGGraphicsElement>(
        '[data-mw-entity^="class:"]',
      );
      const outlineWidth = box
        ?.querySelector<SVGGraphicsElement>(":scope > .outer-path")
        ?.getBBox().width;
      if (!title || !box || !outlineWidth) return;
      const otherLabels = box.querySelectorAll<SVGGraphicsElement>(
        ".annotation-group > .label, .members-group > .label, .methods-group > .label",
      );
      preview = {
        editor,
        box,
        outlineWidth,
        titleWidth: title.getBBox().width,
        otherLabelWidth: Math.max(
          0,
          ...Array.from(otherLabels, (label) => label.getBBox().width),
        ),
      };
      observer.observe(container, { childList: true, subtree: true });
    }

    const { box, outlineWidth, titleWidth, otherLabelWidth } = preview;
    const matrix = box.getScreenCTM();
    const zoom = matrix && Math.hypot(matrix.a, matrix.b);
    if (!zoom) return;
    const range = document.createRange();
    range.selectNodeContents(editor);
    const width = classBoxPreviewWidth(
      outlineWidth,
      titleWidth,
      otherLabelWidth,
      range.getBoundingClientRect().width / zoom,
    );
    // shortcut: preview the class only, reroute relationships on Mermaid's committed render.
    box.style.setProperty("--uml-preview-scale", `${width / outlineWidth} 1`);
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
