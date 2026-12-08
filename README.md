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
- **Themes:** Light, Dark, and E-ink (pure black/white, no greys or shadows) — pick from the sidebar or cycle with the header button. Layout adapts to phones with a bottom tab bar and touch-visible entry actions.
- **Next.js dev badge:** disabled via `devIndicators: false`; the app also ships its own monochrome favicon.

## Structure

```
app/           routes (stream, reminders, tasks, journal, graph)
components/    capture bar, entry cards, inspector, heatmap, graph, shell
lib/           types, Dexie layer, pipeline, dates, tags, tokenizer, similarity
tests/         vitest coverage for pipeline and similarity
```
