import { architectureItems } from "./architecture-source";

type Item = ReturnType<typeof architectureItems>[number];
type Bounds = { x: number; y: number; width: number; height: number };
export type DiagramTarget = Item & Bounds;

const numbers = (value: string) =>
  value
    .trim()
    .split(/[\s,]+/)
    .map(Number);

export function architectureGeometry(svg: string, items: Item[]) {
  // Read coordinates from the SVG without inserting its markup into the page.
  const document = new DOMParser().parseFromString(svg, "image/svg+xml");
  const root = document.documentElement;
  const [x, y, width, height] = numbers(root.getAttribute("viewBox") ?? "");
  if (
    ![x, y, width, height].every(Number.isFinite) ||
    width <= 0 ||
    height <= 0
  )
    return null;

  const bounds = { x, y, width, height };
  const targets = items.flatMap((item): DiagramTarget[] => {
    const node = document.getElementById(`${root.id}-${item.kind}-${item.id}`);
    if (!node) return [];
    const attribute = (name: string) => Number(node.getAttribute(name));
    if (item.kind === "group") {
      return [
        {
          ...item,
          x: attribute("x") - x,
          y: attribute("y") - y,
          width: Math.max(36, attribute("width")),
          height: Math.min(32, Math.max(24, attribute("height"))),
        },
      ];
    }

    const [left, top] = numbers(
      node.getAttribute("transform")?.slice(10, -1) ?? "",
    );
    if (!Number.isFinite(left) || !Number.isFinite(top)) return [];
    const icon = node.querySelector("svg, foreignObject");
    const label = node.querySelector("g[dominant-baseline]");
    const iconSize =
      Number(icon?.getAttribute("width")) ||
      numbers(icon?.getAttribute("viewBox") ?? "")[2] ||
      numbers(label?.getAttribute("transform")?.slice(10, -1) ?? "")[1] ||
      Number(
        node
          .querySelector(".node-bkg")
          ?.getAttribute("d")
          ?.match(/^M0,([\d.]+)/)?.[1],
      ) ||
      80;

    return [
      {
        ...item,
        x: left - x - (label ? iconSize / 4 : 0),
        y: top - y,
        width: label ? iconSize * 1.5 : iconSize,
        height: iconSize + (label ? 24 : 0),
      },
    ];
  });

  return { bounds, targets };
}
