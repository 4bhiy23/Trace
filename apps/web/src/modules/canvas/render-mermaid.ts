let mermaidId = 0;

const loadMermaid = () =>
  import("mermaid").then(({ default: mermaid }) => {
    mermaid.initialize({
      startOnLoad: false,
      securityLevel: "strict",
      htmlLabels: false,
      suppressErrorRendering: true,
    });
    return mermaid;
  });

let mermaidModule: ReturnType<typeof loadMermaid> | undefined;

export async function renderMermaid(source: string, expectedType?: string) {
  mermaidModule ??= loadMermaid().catch((error: unknown) => {
    mermaidModule = undefined;
    throw error;
  });
  const mermaid = await mermaidModule;
  if (expectedType && mermaid.detectType(source) !== expectedType)
    throw new Error("Start the diagram with architecture-beta.");
  const { svg } = await mermaid.render(`trace-mermaid-${++mermaidId}`, source);
  return svg;
}
