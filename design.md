# Trace Design System — Torn-Edge Ruled Notebook

Trace's interface is crafted to feel like **physical pages, cardstock cutouts, and taped sticky notes inside an engineer's working notebook**. Every surface, control, badge, and modal rejects smooth SaaS pill geometry in favor of fibrous deckled edges, college-ruled paper lines, typewriter metadata, editorial book titles, and tactile ink shadows.

---

## 1. Core Principles

1. **Every Box Is Cut or Torn From Paper**: Outer sheets use seeded single-stroke deckled SVG outlines (`<RoughBox />`); inner controls, icon tiles, badges, keycaps, menus, and inputs use global SVG turbulence displacement filters (`.paper-box`, `.paper-btn`, `.paper-input-wrap`). Never introduce clean CSS `rounded-lg`, `rounded-xl`, or `rounded-full` boxes on rectangular UI surfaces.
2. **Pages Feel Written In, Not Rendered**: Major sheets carry subtle horizontal college-ruled lines (`30px` rhythm) and, when ring-bound, a double vertical red-sepia margin line clipped cleanly inside the torn paper silhouette. Inputs highlight with a soft highlighter-lime wash (`#F6FFD6`) when focused, like running a marker across a notebook line.
3. **Physical Fasteners Over Floating Chrome**: Sheets are anchored to the desk with punched left binder rings, top wire spiral coils (`<SpiralBinding />`), jagged masking tape, or stacked tan cardstock under-sheets (`underSheet`). Primary and secondary buttons carry a folded bottom-right dog-ear crease (`.paper-btn--fold`) and press down toward their ink shadow on click.
4. **Single-Source Primitives (Ponytail Rule)**: All SVG displacement filters live once in `apps/web/src/app/layout.tsx` (`#paper-tear-sm`, `#paper-tear-md`, `#paper-tear-shadow`) and all paper utility classes live once in `apps/web/src/app/globals.css`. Never duplicate `<svg><filter>` or scoped `.rough-*` `<style>` blocks inside individual components.

---

## 2. Color Palette & Tokens

Trace preserves its warm cream, tan, highlighter-lime, and deep ink palette across light and dark modes.

### Paper Surfaces & Fasteners

| Token               | Light Value                 | Dark Value                  | Role                                                                     |
| :------------------ | :-------------------------- | :-------------------------- | :----------------------------------------------------------------------- |
| `--paper-desk`      | `#FFFEFC`                   | `#0C0D0E`                   | Main workspace canvas & `48px` graph-paper desk background               |
| `--paper-cream`     | `#FAF7F2`                   | `#141416`                   | Sidebar, top header chrome, secondary buttons, subtle tiles              |
| `--paper-notepad`   | `#FAF5EC`                   | `#18191C`                   | Spiral-bound modal sheets, popover menus, auth sheet                     |
| `--paper-sheet`     | `#FFFFFF`                   | `#18191C`                   | Binder directory sheets, write-in input backgrounds, white cards         |
| `--paper-tan`       | `#ECE7E0`                   | `#22242A`                   | Table column header bands, neutral metadata badges (`PRIVATE`, `VIEWER`) |
| `--paper-stack`     | `#E6D6A2`                   | `#2C2920`                   | Offset cardstock under-sheet peeking behind spiral notepad modals        |
| `--paper-rule`      | `#E4DCCF`                   | `rgba(255,255,255,0.09)`    | Horizontal college-ruled lines inside sheets                             |
| `--paper-grid`      | `#ECE7E0`                   | `rgba(255,255,255,0.055)`   | `48px` engineering graph grid lines on desk and sidebar                  |
| `--notebook-margin` | `rgba(209, 75, 58, 0.28)`   | `rgba(237, 111, 92, 0.32)`  | Double vertical notebook margin rule beside punched binder rings         |
| `--washi-tape`      | `rgba(230, 207, 166, 0.92)` | `rgba(230, 207, 166, 0.92)` | Semi-translucent torn masking tape strips                                |

### Ink, Highlighter & Semantic Accents

| Token                 | Light Value | Dark Value | Role                                                                                                                              |
| :-------------------- | :---------- | :--------- | :-------------------------------------------------------------------------------------------------------------------------------- |
| `--ink`               | `#111111`   | `#FAF7F2`  | Primary text, hand-inked borders, strokes, and doodle marks                                                                       |
| `--ink-mute`          | `#524F46`   | `#A39E93`  | Subtitles, timestamps, descriptions, and helper notes                                                                             |
| `--ink-faint`         | `#78736A`   | `#78736A`  | Input placeholders and subtle captions                                                                                            |
| `--brand-lime`        | `#E9FFA3`   | `#E9FFA3`  | Primary highlighter accent (active nav, sticky CTA card, primary buttons, `ADMIN`/`OWNER` tags). Always paired with `#111111` ink |
| `--brand-lime-strong` | `#DDFC78`   | `#DDFC78`  | Hover/pressed state for highlighter-lime controls                                                                                 |
| `--brand-purple`      | `#D3B8FC`   | `#D3B8FC`  | `ARCHITECTURE` canvas format badge fill (`#111111` ink)                                                                           |
| `--brand-peach`       | `#FFC4A3`   | `#FFC4A3`  | `DBML` database schema badge fill (`#111111` ink)                                                                                 |
| `--danger-ink`        | `#A11B1B`   | `#FF8A80`  | Destructive labels, validation errors, and archive/delete actions                                                                 |
| `--danger-fill`       | `#FFF1F0`   | `#2C1616`  | Torn error alert & danger badge surface                                                                                           |
| `--danger-strong`     | `#D92D20`   | `#E5484D`  | Destructive border and solid danger button fill (`#C92A2A`)                                                                       |

---

## 3. Typography — Notebook Editorial + Typewriter

Fonts are configured in `apps/web/src/app/layout.tsx` (`Playfair Display`, `Inter`, `JetBrains Mono`) and `apps/web/src/app/globals.css` (`Roboto Mono`, `Caveat`, local `brandSans`) so pages combine book-grade editorial titles with crisp typewriter specs and handwritten margin annotations.

| Role                            | Font Family                      | CSS Variable / Utility                  | Usage & Scale                                                                                                                                                                                                                                                                                             |
| :------------------------------ | :------------------------------- | :-------------------------------------- | :-------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------- |
| **Editorial Titles**            | `Playfair Display` (`600`–`800`) | `--font-serif` / `.font-notebook-title` | Page headings (`24px–32px`), modal titles (`24px`), drafting bar headings (`18px–20px`), project & canvas titles (`16px–17px`), member names (`14px–16px`). Always set `font-variant-numeric: lining-nums tabular-nums` so filenames with digits (`Test1`, `Project1`) render crisp full-height numerals. |
| **Typewriter Specs & Controls** | `Roboto Mono` (`400`–`700`)      | `--font-mono` / `font-mono`             | Section eyebrows (`11px–12px`, uppercase, `0.05em–0.18em` tracking), table headers, badges (`10px–12px`), keycaps, dates, form labels, write-in inputs (`12px–14px`), and all buttons (`12px` bold uppercase).                                                                                            |
| **Handwritten Margin Notes**    | `Caveat` (`600`–`700`)           | `--font-handwriting`                    | Margin annotations (`22px–23px`, rotated `-12deg` to `-16deg`) paired with hand-drawn curved SVG arrows (`<HandNote />`).                                                                                                                                                                                 |
| **Workspace Prose**             | `brandSans` / `Inter`            | `--font-sans` / `font-sans`             | Long-form editor or fallback body copy where neutral prose density is required.                                                                                                                                                                                                                           |

---

## 4. Dual-Tier Rugged Edge Architecture

### Tier 1: Torn Notebook Sheets (`<RoughBox />`)

Used for major paper sheets: sticky hero cards, ring-bound project/file/collaborator directories, project banners, spiral-bound modals, and the authentication card.

- **Geometry (`roughEdge`)**: Seeded deterministic PRNG combining a coarse paper wave (`coarseWave: 78`, `amp: 1.75`), medium harmonic (`0.39x` wavelength), and fine fibrous edge deckle (`step: 6`, `fineAmp: 0.58`).
- **Single Hand-Inked Outline**: One crisp outer border path `d1` (`1.85px` stroke, or `1.65px` dashed for skeleton slots) with no inner secondary ghost stroke.
- **Clipped Ruled Lines (`ruled={true}`)**: Horizontal rules (`30px` interval) and optional double vertical binder margin lines (`marginRule`) are masked via an SVG `<clipPath>` matching `d1`, terminating cleanly at the torn edge.
- **Physical Attachments**:
  - `rings="full" | number | "none"` — Left repeating wire loops & punched holes (`42px × 58px` pitch; leave `ml-[52px] sm:ml-[58px]` content clearance).
  - `tape="tl" | "tr" | "both" | "none"` — Jagged masking tape strip (`74px–78px × 26px–27px`) tilted `-6deg` or `+7deg`.
  - `underSheet={true | color}` — Offset, slightly rotated (`+0.65deg`) cardstock under-sheet (`--paper-stack`) rendered behind spiral notepad modals.

### Tier 2: Cut-Paper Controls, Tiles, Badges, Inputs & Canvas Panes

Used for all interactive controls, micro-containers, and split-pane canvas cards so no element ever reverts to a raster-jagged filter or a dead-straight digital rectangle.

- **Unified Vector Border Engine (`<PaperBorderEngine />` in `paper-border-engine.tsx`)**:
  - Observes every `.paper-box`, `.paper-btn`, and `.paper-input-wrap` element via `ResizeObserver` + `MutationObserver` and generates quadratic-Bézier vector SVG masks/strokes using the exact `roughEdge(w, h, seed)` algorithm from `<RoughBox />` (`coarseAmp: 1.35`, `coarseWave: 78`, `fineAmp: 0.52`, single outer `1.85px` `--ink` stroke; `1.6px` on `.paper-box--sm`).
  - `::before` masks `background-color: var(--paper-fill)` to the exact vector path so `:hover`, `:focus-within`, `group-hover:`, and dark-mode color transitions animate in pure CSS.
  - `::after` renders the crisp single outer vector ink stroke (`#111111` light / `rgba(250,247,242,0.88)` dark) plus, on `.paper-box--shadow` and `.paper-btn--shadow`, a soft translucent vector drop-shadow (`3px 4px 0 rgba(21,20,15,0.12)` light / `rgba(0,0,0,0.48)` dark) masked cleanly outside the fill.
  - Never use `feTurbulence` / `feDisplacementMap` CSS border filters, inner double lines, peeking stacked under-sheets, or heavy solid `#111111` Neo-Brutalist block shadows.

---

## 5. Surfaces & Structural Dividers

- **Desk Grid (`.grid-paper`)**: `48px × 48px` graph-paper grid (`1px` `--paper-grid` over `--paper-desk`), overlaid globally with subtle fractal paper grain (`body::before`).
- **Structural Chrome Borders (`.ink-divider-right`, `.ink-divider-bottom`)**: Sidebar and top header boundaries use repeating hand-drawn SVG ink paths (`1.9px` organic bezier stroke) instead of straight `border-2` CSS lines.
- **Internal Section & Row Dividers**: Use penciled/perforated dashed rules (`border-dashed border-[var(--ink)]/25` or `/35`) rather than solid digital hairlines.

---

## 6. Component Specifications

### Buttons (`.paper-btn` & `<Button />`)

- **Typography**: `Roboto Mono`, `12px`, `700` weight, uppercase, `0.05em` tracking.
- **Dog-Ear Fold (`.paper-btn--fold`)**: Diagonal `11px` corner crease in the bottom-right corner on primary, outline, secondary, and destructive buttons.
- **Tactile Press**: Hover lifts `(-0.5px, -0.5px)`; `:active` presses `(1.75px, 2px)` into the displaced shadow.
- **Variants**:
  - Primary (`default` / `.paper-btn--lime`): `#E9FFA3` fill (`#DDFC78` hover), `#111111` ink, shadow + fold.
  - Secondary / Outline (`.paper-btn--white` / `.paper-btn--paper`): `--paper-sheet` or `--paper-cream` fill, shadow + fold.
  - Destructive (`.paper-btn--danger`): `#C92A2A` fill, `#FFFFFF` text, `#111111` border, shadow + fold.
  - Ghost (`.paper-btn--ghost`): Transparent at rest; reveals a torn `--paper-tan` cutout on hover.

### Inputs & Selects (`.paper-input-wrap`, `<Input />`, `<Select />`)

- **Rest State**: Torn `--paper-sheet` fill (`1.85px` `--ink` border via `.paper-input-wrap::before`), `Roboto Mono` bold/semibold text.
- **Focus State**: Fill shifts to soft highlighter lime (`#F6FFD6` light / `#232818` dark) via `:focus-within`.

### Dashboard Quick-Create Bar (`<CreateBlankCard />`)

- `<RoughBox fill="var(--paper-notepad)" amp={1.35} tape="none" tilt={0} rings="none" />`.
- Used only on the Workspace Dashboard for creating a new project folder (`New project`), pairing a factual editorial heading and concise mono subtitle with a single `.paper-btn--lime.paper-btn--fold` CTA. No separate drafting bar is rendered above project canvases.

### Editorial Section Headers & Inline Sort Rules

- Section headers pair a bold `.font-notebook-title` label (`Canvases`, `Projects`, `Members`) with a single understated `Roboto Mono` count in parentheses (`(6)`), a thin `1px` ink hairline, and functional right-aligned controls (such as inline `Edited`, `Created`, `Name`, `Type` sort toggles).
- Never duplicate counts on the same line (e.g., avoid `[06] PROJECT FILES • 6 ITEMS`) and never append decorative spark rays or pseudo-system filler (`ACTIVE REPOSITORY`).

### Studio Sketch Cards Grid & Skeleton New-Canvas Slot (`<FilesTable />`)

- Project canvases render as a responsive 3-column pinboard grid (`grid-cols-1 sm:grid-cols-2 lg:grid-cols-3`) of untaped (`tape="none"`), uniquely seeded (`seed={11 + idx * 7}`) `<RoughBox fill="var(--paper-sheet)" />` cards that lift slightly on hover.
- **Skeleton New-Canvas Card**: When the user has edit permission, the first grid slot renders a penciled dashed torn-paper skeleton card (`<RoughBox dashed={true} />`) with a ghosted wireframe well, centered torn-paper `+` tile (highlighting to `--brand-lime` on hover), `New canvas` heading, and `⌘N` footer hint — replacing any separate top "Draft a new canvas" banner.
- Each existing canvas card contains:
  - A recessed `--paper-cream` schematic well (`border-dashed`, `pr-20` clearance) displaying a hand-inked SVG diagram tailored to the canvas format (`markdown`, `flow`, `architecture`, `dbml`, `uml` class, or `uml` sequence) and a top-right single-line `.paper-box--sm` format stamp (`SEQUENCE`, `UML`, `FLOW`, `ARCHITECTURE`, `DBML`, `MARKDOWN`).
  - A `.font-notebook-title` stretched-link heading (`lining-nums`) and a dashed typewriter footer with `Edited DD/MM/YYYY` metadata and ghost rename/delete icon controls.

### Project Cards Grid (`<ProjectsTable />`)

- Projects render in the same responsive 3-column card grid as canvases. When the user can create projects, the first slot is a dashed skeleton `New project` card (no separate quick-create bar on the dashboard).
- Each card has a recessed `--paper-cream` well with a folder tile, a canvas-count badge, and a top-right access stamp (`ADMIN` / `EDITOR` / `VIEWER` / `ARCHIVED`), then a stretched-button title and a dashed footer showing `Updated …` with a ghost `…` actions menu.

### Ring-Bound Directory Sheets (`CollaboratorsDirectory`)

- `<RoughBox fill="var(--paper-sheet)" rings="full" tape="none" ruled={false} marginRule={true} />`.
- Ring count is quantized to whole `58px` increments (`Math.floor((h - 32) / 58)`) and vertically centered so the bottom ring never clips in half, and background `30px` ruled lines are omitted when `72px` row dividers are present so horizontal grids never collide.
- Content inset `ml-[52px] sm:ml-[58px]` clears the left wire rings and double vertical margin line.
- Header band uses `.paper-box.paper-box--sm.paper-box--tan` with `Roboto Mono` uppercase column labels; rows use dashed bottom dividers, `.paper-box--sm.paper-box--cream` icon tiles, `.font-notebook-title` names, and `.paper-box--sm` metadata badges.

### Spiral-Bound Notepad Modals (`<DialogContent />` & Workspace Modals)

- Top `<SpiralBinding />` wire coils (`44px` pitch, seeded micro-rotation) straddling the top edge (`pt-5` wrapper, `top-0 left-6 right-6`).
- `<RoughBox fill="var(--paper-notepad)" rings="none" ruled={true} marginRule={false} underSheet={true} />`.
- Header includes a `44px–48px` torn `.paper-box--lime.paper-box--shadow` icon badge, `Roboto Mono` uppercase eyebrow, `.font-notebook-title` `24px` title with a hand-drawn slash accent, and a torn `36px` `X` close button.
- Footer separates actions with a dashed rule and right-aligned `.paper-btn--fold` buttons.

### Canvas Panes & Diagram Header Controls (`.canvas-pane`, Lock & Full screen)

- Editor, diagram, and schema surfaces inside canvas routes use crisp straight-bordered `.canvas-pane` frames (`1.85px solid var(--ink)`, `border-radius: 2px`, `3px 4px 0 var(--paper-drop-shadow)`) so technical rulers, code gutters, and pan/zoom stages stay geometrically clean while buttons and stamps retain hand-inked `.paper-btn` / `.paper-box` edges.
- Every canvas diagram/preview header (`UmlCanvas`, `FlowCanvas`, `ArchitectureDiagram`, `DbmlCanvas`, `MarkdownCanvas`) exposes right-aligned `.paper-btn` controls (`h-7.5 px-2.5 text-[11px] font-mono`) for **Lock** (`Lock` / `Locked`) and **Full screen** (`Full screen` / `Exit full screen`, with `Esc` to exit).
- Toggling **Lock** switches the button to `.paper-btn--lime` (`aria-pressed="true"`) and blocks local edits in both the CodeMirror source pane (reconfigured via `Compartment`, including `yUndoManagerKeymap`) and the interactive diagram renderer while preserving pan, zoom, and incoming Yjs collaborator updates.
- Toggling **Full screen** elevates the diagram/preview pane to `position: fixed; inset: 0; z-index: 50` (`100vw × 100dvh`) and hides the code editor (`hidden`) without unmounting CodeMirror or tearing down the Yjs room.

### Landing Desk & Authentication Studio (`LandingPage`, `AuthPageLayout`, `AuthCard`)

- **Landing Page (`/`)**: Asymmetric drafting-desk layout on `.grid-paper` pairing an editorial `Playfair Display` hero and clickable `checkout-core` project sheet index with an interactive 5-format split `.canvas-pane` workbench (clicking nodes or lines highlights the synced DSL source across Sequence UML, DBML, Architecture, Flow, and Markdown), three schematic architectural cards, and a ring-bound permissions ledger.
- **Sign In & Sign Up (`/login`, `/signup`)**: Unified `.grid-paper` studio layout with a top breadcrumb bar (`← Overview`, `<ThemeToggle />`, mode switch), a left live DBML split-pane specimen brief (replacing generic stock illustrations), and a right spiral-bound untaped `<RoughBox ruled={true} />` authentication sheet (`AuthCard`) with in-place tab switching that syncs `/login` and `/signup` URLs while preserving `?callbackUrl`.

---

## 7. Do's and Don'ts

- **DO** use `.paper-box paper-box--sm` for every badge, keycap, role pill, and small icon tile.
- **DO** use `<RoughBox ruled={true} underSheet={true} />` + `<SpiralBinding />` for every modal and confirmation dialog.
- **DO** keep avatars circular (`rounded-full border-2 border-[#111111]`) — circular ink stamps and avatars provide intentional geometric contrast against torn rectangular paper cutouts.
- **DON'T** use smooth `rounded-md`, `rounded-lg`, `rounded-xl`, or `rounded-full` borders on buttons, cards, badges, menus, or dialogs.
- **DON'T** re-introduce coral/SaaS drop-shadows (`shadow-md`, `ring-1`) — use torn displaced shadows (`.paper-box--shadow`) or warm paper SVG drop-shadows.
- **DON'T** leave straight `1px`/`2px` full-bleed layout borders between chrome panes; use `.ink-divider-right`, `.ink-divider-bottom`, or dashed rules.
- **DON'T** add AI-slop decorative clichés: no masking-tape spam on repeating grid cards, no comic spark ticks/rays on section dividers, no redundant double counts (`[06] ... 6 ITEMS`), and no marketing buzzword copy inside workspace controls.
