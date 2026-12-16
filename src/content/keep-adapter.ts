/**
 * Locating the open note body in Google Keep.
 *
 * Keep's class names are obfuscated and rotate between deploys, so this
 * adapter avoids class selectors. It relies on stable, semantic signals:
 *
 *   - the body of the open note is the `[role="combobox"][contenteditable]`
 *     editor inside the fixed-position note dialog overlay;
 *   - grid note cards are read-only rich text and are never touched;
 *   - the "Take a note…" composer is not in a fixed overlay and is skipped;
 *   - the title field uses `role="textbox"`, so it is never matched.
 *
 * If Keep changes its DOM, this is the only file that needs updating
 * (see tests/keep-adapter.test.ts).
 */

const EDITOR_SELECTOR = '[role="combobox"][contenteditable]';

function isInFixedOverlay(el: Element, doc: Document): boolean {
  let node = el.parentElement;
  while (node && node !== doc.body && node !== doc.documentElement) {
    const view = doc.defaultView;
    if (view && view.getComputedStyle(node).position === 'fixed') return true;
    node = node.parentElement;
  }
  return false;
}

/**
 * Find the editor element of the currently open note, if any.
 * Only notes open in the dialog overlay are returned; note cards in the
 * grid and the composer are deliberately ignored.
 */
export function findNoteBodies(root: ParentNode = document): HTMLElement[] {
  if (!root.querySelectorAll) return [];

  const doc = root instanceof Document ? root : root.ownerDocument ?? document;
  const editors = root.querySelectorAll<HTMLElement>(EDITOR_SELECTOR);

  return Array.from(editors).filter(
    (editor) =>
      !editor.closest('[data-remarkable-preview]') && isInFixedOverlay(editor, doc),
  );
}

/** Whether a note editor can currently receive focus and be typed into. */
export function isEditable(source: HTMLElement): boolean {
  return source.getAttribute('contenteditable') !== 'false';
}
