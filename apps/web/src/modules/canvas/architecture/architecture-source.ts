const id = String.raw`\w(?:[-\w]*\w)?`;
const quoted = String.raw`"[^"\\]*(?:\\.[^"\\]*)*"|'[^'\\]*(?:\\.[^'\\]*)*'`;
const title = String.raw`\[(?:${quoted}|[^\[\]\r\n]+)\]`;
const declaration = new RegExp(
  String.raw`^([ \t]*(service|group)[ \t]+(${id})(?:[ \t]*(?:\([\w-:]+\)|${quoted}))?)(?:([ \t]*)(${title}))?`,
  "gm",
);

function diagramBody(source: string) {
  // Keep offsets stable while excluding frontmatter, directives and descriptions.
  return source.replace(
    /^(?:[ \t]*---[ \t]*\r?\n[\s\S]*?^---[ \t]*\r?$)|^[ \t]*%%\{[\s\S]*?\}%%|^[ \t]*accDescr\s*\{[^}]*\}|^[ \t]*%%[^\n]*/gm,
    (match) => match.replace(/[^\n]/g, " "),
  );
}

export function architectureItems(source: string) {
  return Array.from(diagramBody(source).matchAll(declaration), (match) => {
    const from = match.index + match[1].length + (match[4]?.length ?? 0);
    return {
      kind: match[2] as "service" | "group",
      id: match[3],
      label: match[5]?.slice(1, -1) ?? "",
      from,
      to: match.index + match[0].length,
    };
  });
}

function appendStatement(source: string, statement: string) {
  const newline = source.includes("\r\n") ? "\r\n" : "\n";
  return {
    from: source.length,
    insert: `${source.endsWith("\n") ? "" : newline}    ${statement}${newline}`,
  };
}

export function architectureLabel(label: string) {
  const value = label.trim();
  if (!value || /[[\]\r\n]|%%/.test(value))
    throw new Error(
      "Enter a label without brackets or Mermaid comment markers.",
    );
  return value;
}

export function addArchitectureItem(
  source: string,
  kind: "service" | "group",
  label: string,
  parent: string,
  icon = kind === "service" ? "server" : "cloud",
) {
  const labelText = architectureLabel(label);
  const used = new Set(
    Array.from(
      diagramBody(source).matchAll(
        /^[ \t]*(?:service|group|junction)[ \t]+([\w-]+)/gm,
      ),
      (match) => match[1],
    ),
  );
  const base = kind === "service" ? "svc" : "grp";
  let number = 1;
  while (used.has(`${base}${number}`)) number++;
  return appendStatement(
    source,
    `${kind} ${base}${number}(${icon})[${labelText}]${parent ? ` in ${parent}` : ""}`,
  );
}

export function connectArchitectureServices(
  source: string,
  from: string,
  to: string,
  label = "",
) {
  if (!from || !to || from === to)
    throw new Error("Select two different services.");
  const endpoint = String.raw`(${id})(?:\{group\})?[ \t]*`;
  const edges = diagramBody(source).matchAll(
    new RegExp(
      String.raw`^[ \t]*${endpoint}:[ \t]*([LTRB])[ \t]*<?(?:--|-[ \t]*${title}[ \t]*-)>?[ \t]*([LTRB])[ \t]*:[ \t]*${endpoint}`,
      "gm",
    ),
  );
  const occupied = new Set<string>();
  for (const [, left, leftSide, rightSide, right] of edges) {
    if ((left === from && right === to) || (left === to && right === from))
      throw new Error("These services are already connected.");
    occupied.add(`${left}:${leftSide}`);
    occupied.add(`${right}:${rightSide}`);
  }
  const [left, right] =
    [
      "RL",
      "BT",
      "LR",
      "TB",
      "RT",
      "RB",
      "LT",
      "LB",
      "TL",
      "TR",
      "BL",
      "BR",
    ].find(
      ([left, right]) =>
        !occupied.has(`${from}:${left}`) && !occupied.has(`${to}:${right}`),
    ) ?? "RL";
  const arrow = label.trim() ? `-[${architectureLabel(label)}]->` : "-->";
  return appendStatement(source, `${from}:${left} ${arrow} ${right}:${to}`);
}
