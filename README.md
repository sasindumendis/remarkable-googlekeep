![](screenshot.gif)

# Remarkable Google Keep

Write your [Google Keep](https://keep.google.com) notes in Markdown. When you open a note, its body is rendered as Markdown in place; note cards in the grid/list views and the composer are left untouched.

Works with CommonMark and GitHub Flavoured Markdown (tables, task lists, strikethrough,
autolinks). Everything runs locally in your browser — no note content leaves the page.

## Install

The extension is Manifest V3 and is not currently published on the Chrome Web Store.

Download the latest prebuilt package from the
[latest build release](https://github.com/sasindumendis/remarkable-googlekeep/releases/tag/latest)
([direct zip](https://github.com/sasindumendis/remarkable-googlekeep/releases/download/latest/remarkable-googlekeep-latest.zip)),
unzip it, and load the unzipped folder as an unpacked extension.

Or build from source:

```sh
bun install
bun run build
```

1. Open `chrome://extensions` in Chrome (or `edge://extensions` in Edge).
2. Enable **Developer mode**.
3. Click **Load unpacked** and select the `dist/` folder.
4. Open [keep.google.com](https://keep.google.com) and write a note in Markdown.

## How to use

- When a note is open it shows the rendered preview with an **Edit** button next to the dialog's
pin icon; click **Preview** (or press Ctrl/⌘+Enter) to return to the rendered view.
- Empty/new notes stay in edit mode.
- Use the extension pop-up to turn previews on or off; the setting syncs across your browser profile.

## Development

```sh
bun run dev        # rebuild on change (then reload the unpacked extension)
bun run typecheck
bun test
bun run build      # outputs dist/
bun run zip        # outputs releases/remarkable-googlekeep-<version>.zip
```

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
