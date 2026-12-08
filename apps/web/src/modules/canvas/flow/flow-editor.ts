import type { Completion, CompletionContext } from "@codemirror/autocomplete";
import { StreamLanguage, type IndentContext } from "@codemirror/language";

const keywords = [
  "flowchart",
  "graph",
  "subgraph",
  "end",
  "direction",
  "classDef",
  "class",
  "style",
  "linkStyle",
];
const directions = ["TD", "TB", "BT", "LR", "RL"];
const keywordOptions: Completion[] = keywords.map((label) => ({
  label,
  type: "keyword",
}));
const directionOptions: Completion[] = directions.map((label) => ({
  label,
  type: "constant",
}));

export function flowCompletions(context: CompletionContext) {
  const line = context.state.doc.lineAt(context.pos);
  const before = line.text.slice(0, context.pos - line.from);
  const word = context.matchBefore(/\w*$/);
  const from = word?.from ?? context.pos;

  if (/^\s*(?:flowchart|graph|direction)\s+\w*$/.test(before)) {
    return { from, options: directionOptions, validFor: /^\w*$/ };
  }
  if (/^\s*\w*$/.test(before) && (word?.text || context.explicit)) {
    return { from, options: keywordOptions, validFor: /^\w*$/ };
  }
  return null;
}

export function flowIndent(context: IndentContext, offset: number) {
  if (context.simulatedBreak !== offset) return null;
  const line = context.state.doc.lineAt(offset);
  const before = line.text.slice(0, offset - line.from);
  const indent = context.lineIndent(line.from, -1);
  return /^\s*(?:flowchart|graph|subgraph)\s+\S/.test(before)
    ? indent + context.unit
    : indent;
}

export const flowLanguage = StreamLanguage.define({
  languageData: {
    commentTokens: { line: "%%" },
    closeBrackets: { brackets: ["(", "[", "{", '"'] },
  },
  token(stream) {
    if (stream.eatSpace()) return null;
    if (stream.match("%%")) {
      stream.skipToEnd();
      return "comment";
    }
    if (stream.match(/^(?:<[-=.]+>|[-=.]+[>ox]|[-=.]{2,})/)) return "operator";
    if (stream.match(/^(?:"[^"]*"|\[[^\]]*\]|\|[^|]*\|)/)) return "string";
    if (stream.match(/^\w+/)) {
      const word = stream.current();
      if (keywords.includes(word)) return "keyword";
      if (directions.includes(word)) return "atom";
      return null;
    }
    if (stream.match(/^[()[\]{}]/)) return "bracket";
    stream.next();
    return null;
  },
});
