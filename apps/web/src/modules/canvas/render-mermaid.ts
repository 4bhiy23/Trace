let mermaidId = 0;
let initializedTheme: "dark" | "default" | null = null;

const loadMermaid = () =>
  import("mermaid").then(({ default: mermaid }) => mermaid);

let mermaidModule: ReturnType<typeof loadMermaid> | undefined;

function getMermaidTheme(): "dark" | "default" {
  if (
    typeof document !== "undefined" &&
    document.documentElement.classList.contains("dark")
  ) {
    return "dark";
  }
  return "default";
}

export async function renderMermaid(source: string, expectedType?: string) {
  mermaidModule ??= loadMermaid().catch((error: unknown) => {
    mermaidModule = undefined;
    throw error;
  });
  const mermaid = await mermaidModule;
  const theme = getMermaidTheme();
  if (initializedTheme !== theme) {
    mermaid.initialize({
      startOnLoad: false,
      theme,
      securityLevel: "strict",
      htmlLabels: false,
      suppressErrorRendering: true,
    });
    initializedTheme = theme;
  }
  if (expectedType && mermaid.detectType(source) !== expectedType)
    throw new Error("Start the diagram with architecture-beta.");
  const { svg } = await mermaid.render(`trace-mermaid-${++mermaidId}`, source);
  return svg;
}
