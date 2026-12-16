![](screenshot.gif)

# Remarkable Google Keep

Write your [Google Keep](https://keep.google.com) notes in Markdown. When you open a note, its body is rendered as Markdown in place; note cards in the grid and the composer are left untouched.

Works with CommonMark and GitHub Flavoured Markdown (tables, task lists, strikethrough,
autolinks). Everything runs locally in your browser — no note content leaves the page.

## Install (development / unpacked)

The extension is Manifest V3 and is not currently published on the Chrome Web Store.

```sh
bun install
bun run build
```

1. Open `chrome://extensions` in Chrome (or `edge://extensions` in Edge).
2. Enable **Developer mode**.
3. Click **Load unpacked** and select the `dist/` folder.
4. Open [keep.google.com](https://keep.google.com) and write a note in Markdown.

When a note is open it shows the rendered preview with an **Edit** button next to the dialog's
pin icon; click **Preview** (or press Ctrl/⌘+Enter) to return to the rendered view. Empty/new notes stay in edit mode.
Use the toolbar icon to turn previews on or off; the setting syncs across your browser profile.

> **Note:** the old `remarkable-googlekeep.crx` download is gone. Chrome no longer allows
> installing `.crx` files by drag and drop from outside the Web Store.

## What changed from 0.1.0

- **Manifest V3** (Manifest V2 extensions no longer run in Chrome).
- Replaced the removed `DOMSubtreeModified` mutation event with a debounced `MutationObserver`.
- Find the open note editor by semantic signals (`role="combobox"` inside Keep's fixed note
  dialog overlay) instead of obfuscated class names. Grid cards and the composer are never
  modified, so their layout and spacing are untouched.
- Plain-text extraction that understands `<br>`, contenteditable `<div>` lines, entities and
  non-breaking spaces, so code blocks like `<button>` render correctly.
- `markdown-it` 15 with raw HTML disabled (`html: false`) so note content cannot inject markup,
  and links open with `noopener noreferrer nofollow`.
- The open note defaults to rendered preview mode with an explicit Edit/Preview toggle placed
  left of the dialog's pin icon (and Ctrl/⌘+Enter shortcut) instead of implicit focus/blur switching.
- Preview nodes are inserted inside the editor's own wrapper and copy the editor's box spacing
  to preserve Keep's layout, cached per note, and only re-rendered when the note's text changes.
- Scoped, theme-aware CSS limited to the preview itself, working with Keep's light and dark
  themes.
- Popup toggle for enabling/disabling previews, persisted in `chrome.storage.sync`.
- TypeScript, esbuild, Bun test (`bun test` + happy-dom) unit tests and a GitHub Actions build/package workflow.

## Development

```sh
bun run dev        # rebuild on change (then reload the unpacked extension)
bun run typecheck
bun test
bun run build      # outputs dist/
bun run zip        # outputs releases/remarkable-googlekeep-<version>.zip
```

### Project layout

| Path | Purpose |
| --- | --- |
| `src/content/index.ts` | Content-script lifecycle: observer, focus/route events, storage toggle |
| `src/content/keep-adapter.ts` | Locates the open note editor in Google Keep's DOM (the only Keep-specific file) |
| `src/content/text.ts` | Converts a note body's DOM into Markdown source text |
| `src/content/renderer.ts` | `markdown-it` configuration |
| `src/content/preview.ts` | Keeps the open note's preview in sync and handles edit/preview switching |
| `src/content/content.css` | Scoped preview styles |
| `src/popup/` | Toolbar popup with the on/off toggle |
| `tests/` | Bun unit tests (`bun test`, DOM via happy-dom) |

### If Keep changes its DOM

Google Keep uses obfuscated class names that change between deploys, so the adapter never relies
on them. If previews stop appearing, open Keep's DevTools and inspect a note body, then adjust the
label/role rules in `src/content/keep-adapter.ts` and add a case to
`tests/keep-adapter.test.ts`.

## Credits

- [markdown-it](https://github.com/markdown-it/markdown-it)
- [markdown-it-task-lists](https://github.com/revin/markdown-it-task-lists)

## License

[MIT](LICENSE)
