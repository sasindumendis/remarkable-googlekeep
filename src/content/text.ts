const BLOCK_TAGS = new Set([
  'ADDRESS',
  'ARTICLE',
  'ASIDE',
  'BLOCKQUOTE',
  'DD',
  'DIV',
  'DL',
  'DT',
  'FIGCAPTION',
  'FIGURE',
  'FOOTER',
  'H1',
  'H2',
  'H3',
  'H4',
  'H5',
  'H6',
  'HEADER',
  'HR',
  'LI',
  'MAIN',
  'NAV',
  'OL',
  'P',
  'PRE',
  'SECTION',
  'TABLE',
  'TR',
  'UL',
]);

const SKIPPED_TAGS = new Set(['SCRIPT', 'STYLE', 'NOSCRIPT', 'TEMPLATE']);

interface ChecklistRow {
  checked: boolean;
  textChild: Element;
}

/**
 * Detect the innermost container of a single Keep checklist item: it holds
 * exactly one checkbox element, some item text, and no child that already
 * qualifies on its own.
 */
function findChecklistRow(el: Element): ChecklistRow | null {
  if (el.children.length < 2) return null;
  const boxes = el.querySelectorAll('[role="checkbox"]');
  if (boxes.length !== 1) return null;

  const box = boxes[0]!;
  const textChild = Array.from(el.children).find(
    (child) => !child.contains(box) && !child.matches('[role="checkbox"]'),
  );
  if (!textChild || !(textChild.textContent ?? '').trim()) return null;

  const childQualifies = Array.from(el.children).some(
    (child) =>
      child.querySelectorAll('[role="checkbox"]').length === 1 &&
      Boolean((child.textContent ?? '').trim()),
  );
  if (childQualifies) return null;

  return {
    checked: box.getAttribute('aria-checked') === 'true',
    textChild,
  };
}

/**
 * Convert the HTML that Google Keep stores inside a note body into plain
 * Markdown source text.
 *
 * Reading `innerHTML` is not enough: Keep and contenteditable wrap lines in
 * `<div>` elements, use `<br>` for soft breaks and encode characters as HTML
 * entities. This walks the live DOM instead, so entities are decoded and
 * every block boundary becomes a newline.
 */
export function extractText(root: Node): string {
  let out = '';
  const rootElement = root.nodeType === 1 ? (root as Element) : null;
  const hasCheckboxes = rootElement?.querySelector('[role="checkbox"]') != null;

  const appendNewline = () => {
    if (out.length > 0 && !out.endsWith('\n')) out += '\n';
  };

  const walk = (node: Node): void => {
    if (node.nodeType === 3 /* Node.TEXT_NODE */) {
      out += (node.textContent ?? '').replace(/\u00a0/g, ' ');
      return;
    }

    if (node.nodeType !== 1 /* Node.ELEMENT_NODE */) return;

    const el = node as Element;
    const tag = el.tagName.toUpperCase();

    if (SKIPPED_TAGS.has(tag)) return;

    if (tag === 'BR') {
      out += '\n';
      return;
    }

    // Keep checklist item: a row containing one checkbox glyph and its text.
    if (hasCheckboxes) {
      const row = findChecklistRow(el);
      if (row) {
        appendNewline();
        const itemText = extractText(row.textChild).replace(/\n+/g, ' ');
        out += `${row.checked ? '- [x]' : '- [ ]'} ${itemText}\n`;
        return;
      }
    }

    // Standalone Keep checkbox glyph (empty element); skip it so it does
    // not show up as a stray character in the rendered note.
    if (el.getAttribute('role') === 'checkbox' && !(el.textContent ?? '').trim()) {
      return;
    }

    const isBlock = BLOCK_TAGS.has(tag);
    if (isBlock) appendNewline();

    for (const child of Array.from(el.childNodes)) walk(child);

    if (isBlock) appendNewline();
  };

  walk(root);

  return out
    .replace(/\r\n?/g, '\n')
    .replace(/[ \t]+\n/g, '\n')
    .trim()
    .replace(/\n{3,}/g, '\n\n');
}
