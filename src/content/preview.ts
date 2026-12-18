import { findNoteBodies, isEditable } from './keep-adapter';
import { createRenderer, type RenderMarkdown } from './renderer';
import { extractText } from './text';

export const PREVIEW_CLASS = 'remarkable-preview';
const BOUND_ATTR = 'data-remarkable-bound';
const EDITING_ATTR = 'data-remarkable-editing';
const PIN_SELECTOR = '[role="button"][aria-label="Pin"], [role="button"][aria-label="Unpin"]';

type Mode = 'preview' | 'edit';

interface Entry {
  preview: HTMLElement;
  toggle: HTMLButtonElement;
  mode: Mode;
  renderedSource: string;
}

export interface PreviewManagerOptions {
  doc?: Document;
  render?: RenderMarkdown;
}

/**
 * Keeps one rendered preview in sync with the open note's editor.
 *
 * The open note defaults to rendered preview mode with an explicit
 * "Edit" / "Preview" toggle placed left of the note dialog's pin button
 * (Ctrl/⌘+Enter also toggles). Raw editing is never entered or left
 * implicitly by focus/blur.
 *
 * The manager is framework-free and synchronous: call `scan()` whenever the
 * page may have changed. The content-script entry point drives it from a
 * debounced MutationObserver and focus/route events.
 */
export class PreviewManager {
  private readonly doc: Document;
  private readonly render: RenderMarkdown;
  private readonly entries = new Map<HTMLElement, Entry>();
  /** Editors first seen while empty (new note); typing in them stays in edit mode. */
  private readonly startedEmpty = new WeakSet<HTMLElement>();
  private listening = false;

  constructor(options: PreviewManagerOptions = {}) {
    this.doc = options.doc ?? document;
    this.render = options.render ?? createRenderer();
    this.attachKeyDown();
  }

  /** Number of note editors currently showing a preview. */
  get size(): number {
    return this.entries.size;
  }

  scan(): void {
    this.attachKeyDown();
    const seen = new Set<HTMLElement>();

    for (const source of findNoteBodies(this.doc)) {
      seen.add(source);
      this.update(source);
    }

    for (const [source, entry] of Array.from(this.entries)) {
      if (!seen.has(source) || !source.isConnected) {
        this.removeEntry(source, entry);
      }
    }
  }

  /** Remove every preview and restore Keep's original markup. */
  destroy(): void {
    for (const [source, entry] of Array.from(this.entries)) {
      this.removeEntry(source, entry);
    }
    this.entries.clear();
    this.detachKeyDown();
  }

  private update(source: HTMLElement): void {
    let entry = this.entries.get(source);

    // Fast path while editing: Keep mutates the editor on every keystroke, so
    // avoid walking the whole note and skip preview rendering entirely until
    // the user switches back to Preview mode.
    if (entry?.mode === 'edit') {
      this.ensureToggleAttached(source, entry);
      if (!source.hasAttribute(EDITING_ATTR)) source.setAttribute(EDITING_ATTR, '');
      entry.preview.hidden = true;
      return;
    }

    const text = extractText(source);

    if (!text.trim()) {
      if (entry) this.removeEntry(source, entry);
      this.startedEmpty.add(source);
      return;
    }

    if (!entry) {
      // A note that started empty and is now being typed into should stay in
      // edit mode instead of hiding the editor under the user's cursor.
      const typingNewNote = this.startedEmpty.has(source) && this.hasFocus(source);
      entry = this.createEntry(source, typingNewNote ? 'edit' : 'preview');
      if (typingNewNote) {
        if (isEditable(source)) this.focusEditor(source);
        return;
      }
    }

    this.ensureToggleAttached(source, entry);
    source.removeAttribute(EDITING_ATTR);
    entry.preview.hidden = false;

    if (entry.renderedSource !== text) {
      entry.preview.innerHTML = this.render(text);
      entry.renderedSource = text;
    }
  }

  private createEntry(source: HTMLElement, initialMode: Mode): Entry {
    const preview = this.doc.createElement('div');
    preview.className = PREVIEW_CLASS;
    preview.setAttribute('data-remarkable-preview', '');
    preview.tabIndex = 0;
    preview.setAttribute('role', 'group');
    preview.setAttribute('aria-label', 'Markdown preview');

    // Match the editor's own box spacing so the preview lines up with Keep's
    // normal note body inset instead of sitting flush against the dialog edge.
    const view = this.doc.defaultView;
    const computed = view ? view.getComputedStyle(source) : null;
    if (computed) {
      const props = [
        'paddingTop',
        'paddingRight',
        'paddingBottom',
        'paddingLeft',
        'marginTop',
        'marginRight',
        'marginBottom',
        'marginLeft',
      ] as const;
      for (const prop of props) {
        const value = computed[prop];
        if (value) preview.style[prop] = value;
      }
    }

    const toggle = this.doc.createElement('button');
    toggle.type = 'button';
    toggle.className = 'remarkable-toggle';
    toggle.setAttribute('data-remarkable-toggle', '');
    toggle.title = 'Toggle Markdown preview (Ctrl/⌘+Enter)';

    const entry: Entry = {
      preview,
      toggle,
      mode: initialMode,
      renderedSource: '',
    };

    toggle.addEventListener('click', (event: MouseEvent) => {
      event.preventDefault();
      event.stopPropagation();
      this.toggle(source, entry);
    });

    preview.addEventListener('keydown', (event: KeyboardEvent) => {
      const target = event.target as Element | null;
      if (target?.closest('a')) return;
      if (event.key === 'Enter' || event.key === ' ') {
        event.preventDefault();
        this.toggle(source, entry);
      }
    });

    this.entries.set(source, entry);

    // Preview right after the editor inside its wrapper, so Keep's own
    // padding and spacing around the note body stay intact.
    source.insertAdjacentElement('afterend', preview);
    source.setAttribute(BOUND_ATTR, '');

    this.ensureToggleAttached(source, entry);
    this.applyMode(source, entry);
    return entry;
  }

  /** Place the toggle left of the open note's pin icon, re-attaching if Keep re-rendered. */
  private ensureToggleAttached(source: HTMLElement, entry: Entry): void {
    const pin = this.findPinButton(source);
    if (pin?.parentElement) {
      if (entry.toggle.parentElement !== pin.parentElement || entry.toggle.nextElementSibling !== pin) {
        pin.parentElement.insertBefore(entry.toggle, pin);
      }
      return;
    }

    // Fallback if the dialog header structure changes: keep the toggle usable
    // just before the editor.
    if (!entry.toggle.isConnected) {
      source.insertAdjacentElement('beforebegin', entry.toggle);
    }
  }

  private findPinButton(source: HTMLElement): HTMLElement | null {
    let node: HTMLElement | null = source.parentElement;
    while (node && node !== this.doc.body && node !== this.doc.documentElement) {
      const pin = node.querySelector<HTMLElement>(PIN_SELECTOR);
      if (pin) return pin;
      node = node.parentElement;
    }
    return null;
  }

  private toggle(source: HTMLElement, entry: Entry): void {
    entry.mode = entry.mode === 'preview' ? 'edit' : 'preview';
    this.applyMode(source, entry);
  }

  private applyMode(source: HTMLElement, entry: Entry): void {
    if (entry.mode === 'edit') {
      source.setAttribute(EDITING_ATTR, '');
      entry.preview.hidden = true;
      entry.toggle.textContent = 'Preview';
      entry.toggle.setAttribute('aria-pressed', 'true');

      if (!isEditable(source)) {
        // Keep rendered the note read-only; forward an interaction so Keep
        // switches the editor on before we focus it.
        const opts = { bubbles: true, cancelable: true, view: this.doc.defaultView };
        source.dispatchEvent(new MouseEvent('mousedown', opts));
        this.focusEditor(source);
        source.dispatchEvent(new MouseEvent('mouseup', opts));
        source.dispatchEvent(new MouseEvent('click', opts));
      } else {
        this.focusEditor(source);
      }
      return;
    }

    source.removeAttribute(EDITING_ATTR);
    entry.preview.hidden = false;
    entry.toggle.textContent = 'Edit';
    entry.toggle.setAttribute('aria-pressed', 'false');

    const text = extractText(source);
    if (!text.trim()) {
      // Empty note: restore the plain editor so there is no stale preview.
      this.removeEntry(source, entry);
      this.startedEmpty.add(source);
      return;
    }

    if (entry.renderedSource !== text) {
      entry.preview.innerHTML = this.render(text);
      entry.renderedSource = text;
    }
  }

  /** Focus without scrolling Keep's note dialog, so the title and header stay in view. */
  private focusEditor(source: HTMLElement): void {
    try {
      source.focus({ preventScroll: true });
    } catch {
      source.focus();
    }
  }

  private removeEntry(source: HTMLElement, entry: Entry): void {
    entry.toggle.remove();
    entry.preview.remove();
    source.removeAttribute(BOUND_ATTR);
    source.removeAttribute(EDITING_ATTR);
    this.entries.delete(source);
  }

  private hasFocus(source: HTMLElement): boolean {
    const active = this.doc.activeElement;
    return active !== null && (active === source || source.contains(active));
  }

  private attachKeyDown(): void {
    if (this.listening) return;
    this.doc.addEventListener('keydown', this.handleKeyDown, true);
    this.listening = true;
  }

  private detachKeyDown(): void {
    if (!this.listening) return;
    this.doc.removeEventListener('keydown', this.handleKeyDown, true);
    this.listening = false;
  }

  private readonly handleKeyDown = (event: KeyboardEvent): void => {
    if (!(event.metaKey || event.ctrlKey) || event.key !== 'Enter') return;
    const active = this.doc.activeElement;
    if (!active) return;

    for (const [source, entry] of this.entries) {
      if (
        active === source ||
        source.contains(active) ||
        active === entry.preview ||
        entry.preview.contains(active) ||
        active === entry.toggle ||
        entry.toggle.contains(active)
      ) {
        event.preventDefault();
        event.stopPropagation();
        this.toggle(source, entry);
        return;
      }
    }
  };
}
