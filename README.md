# Second Brain

A deterministic, offline-first capture app for notes, tasks, reminders, and journal entries. No AI, no external APIs — all parsing, tagging, and connection logic runs locally in the browser.

## Run

```bash
npm install
npm run dev      # http://localhost:3000
npm run build    # production build
npm test         # deterministic pipeline + similarity tests
```

## How it works

- **Capture:** press `Cmd/Ctrl + K` or `/` to focus the top bar. `Enter` submits; `Shift + Enter` adds a line; `Cmd/Ctrl + Enter` also submits. Use **Tag**, **Link**, and **Attach** under the input to add `#tags`/`@mentions`, web URLs, and files before capturing. Works for notes and journal entries alike.
- **Classification:** `chrono-node` extracts future dates into reminders; leading imperatives and `[ ]` checkboxes become tasks; long first-person reflections become journal entries; everything else is a note. Any type can be overridden from the inspector.
- **Tagging:** explicit `#tags` and `@mentions` are stored in `manualTags`; `compromise` extracts significant nouns/entities into `autoTags`. Text is normalized, stopword-filtered, and Porter-stemmed into precomputed `tokens`.
- **Connections:** TF-IDF + cosine similarity, boosted by Jaccard overlap of manual and auto tags. Entries scoring ≥ 22% appear in the inspector with shared terms highlighted. Exact phrase matches of other entries' first lines surface as wiki-style *unlinked mentions*; linking is always bidirectional.
- **Storage:** IndexedDB via Dexie (entries + file attachments). JSON export/import lives in the **Data** menu and includes attachments as base64. Nothing leaves the device.
- **Reminders:** browser notifications (permission required) fire once per due reminder and are deduplicated via `localStorage`.
- **Themes:** Light, Dark, E-ink (white ink on black-free paper) and E-Dark (inverted e-ink, white on pure black) — pick from the sidebar or cycle with the header button. Selected controls stay legible in every theme. Layout adapts to phones with a bottom tab bar and touch-visible entry actions.
- **Note backgrounds:** Google Keep-style color swatches in the capture bar and inspector. Colors are stored per entry and work in light and dark modes; E-ink intentionally renders all cards black/white.
- **Graph:** interactive SVG — drag nodes, drag the background to pan, scroll/buttons to zoom, hover to highlight neighbors, and click a node to inspect it.
- **Search:** built into the **All** tab — instant local search with modifiers (`type:journal`, `#tag`, `has:file`, `has:link`, `is:pinned`, `after:`, `before:`) and saved views that appear in the sidebar.
- **Recurring reminders:** phrases like *"every weekday at 9am"* produce an RRULE-like rule; completing a recurring reminder advances its due date instead of finishing it.
- **Pin / Archive / Trash:** pin entries to the top of the stream, archive them, or move them to a restorable trash. Bulk/per-entry actions are on cards and in the inspector.
- **Markdown preview:** toggle an entry between raw text and rendered headings, bold/italic, code, lists, quotes, and links. Rendering produces React nodes — no injected HTML.
- **Notion-style views:** `/views` offers Board (drag a card between type columns), Calendar (month grid with per-day entries), Table (sortable columns), and Gallery (color-coded cards).
- **Brand & UX:** stacked-cards monochrome mark and matching favicon, visible focus rings, keyboard-help panel (`?`), contextual empty states, a compact "today" overview on the All tab, and keyboard-accessible entry cards. The Next.js dev badge is disabled via `devIndicators: false`.

## Structure

```
app/           routes (stream, reminders, tasks, journal, graph)
components/    capture bar, entry cards, inspector, heatmap, graph, shell
lib/           types, Dexie layer, pipeline, dates, tags, tokenizer, similarity
tests/         vitest coverage for pipeline and similarity
```
