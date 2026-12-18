import { afterEach, beforeEach, describe, expect, it, mock } from 'bun:test';
import { PreviewManager } from '../src/content/preview';

const managers: PreviewManager[] = [];

function createManager(): PreviewManager {
  const manager = new PreviewManager();
  managers.push(manager);
  return manager;
}

afterEach(() => {
  for (const manager of managers.splice(0)) manager.destroy();
});

function mount(html: string): void {
  document.body.innerHTML = html;
}

function previews(): HTMLElement[] {
  return Array.from(document.querySelectorAll<HTMLElement>('.remarkable-preview'));
}

function toggles(): HTMLButtonElement[] {
  return Array.from(document.querySelectorAll<HTMLButtonElement>('.remarkable-toggle'));
}

/** Open note dialog with an editor combobox in a fixed overlay. */
function openNote(bodyHtml: string, editorEditable = true): string {
  return `
    <div class="overlay" style="position: fixed">
      <div class="card">
        <div class="dialog-toolbar">
          <div class="pin-wrap"><div role="button" aria-label="Pin" tabindex="0">pin</div></div>
        </div>
        <div class="title-container">
          <div contenteditable="true" role="textbox" aria-label="Title"></div>
        </div>
        <div class="body-container">
          <div class="editor-wrapper">
            <div role="combobox" contenteditable="${editorEditable}" tabindex="0">${bodyHtml}</div>
          </div>
        </div>
      </div>
    </div>
  `;
}

function gridCard(bodyHtml: string, title = ''): string {
  const titleAttrs = title
    ? 'contenteditable="false" role="textbox"'
    : 'contenteditable="false" role="textbox" aria-label="Title"';
  return `
    <div class="card">
      <div class="title-container"><div ${titleAttrs}>${title}</div></div>
      <div class="body-container"><div class="rich-body">${bodyHtml}</div></div>
    </div>
  `;
}

describe('PreviewManager', () => {
  beforeEach(() => {
    document.body.innerHTML = '';
  });

  it('leaves grid note cards completely untouched', () => {
    mount(
      gridCard('<div class="rich"><p><span># Title</span></p></div>', 'My note') +
        gridCard('<p><span>**bold**</span></p>'),
    );
    const manager = createManager();
    manager.scan();
    expect(previews()).toHaveLength(0);
    expect(toggles()).toHaveLength(0);
    expect(manager.size).toBe(0);
    expect(document.querySelectorAll('[data-remarkable-bound]')).toHaveLength(0);
  });

  it('opens in rendered preview mode even though Keep focuses the editor', () => {
    mount(openNote('<p><span># Title</span></p>'));
    const source = document.querySelector<HTMLElement>('[role="combobox"]')!;
    source.focus();
    const manager = createManager();
    manager.scan();

    expect(previews()).toHaveLength(1);
    const preview = previews()[0]!;
    expect(preview.hidden).toBe(false);
    expect(preview.innerHTML).toContain('<h1>Title</h1>');
    expect(source.hasAttribute('data-remarkable-bound')).toBe(true);
    expect(source.hasAttribute('data-remarkable-editing')).toBe(false);
    expect(toggles()[0]?.textContent).toBe('Edit');
    expect(manager.size).toBe(1);
  });

  it('places the toggle left of the pin button in the dialog header', () => {
    mount(openNote('<p><span># Title</span></p>'));
    const pin = document.querySelector<HTMLElement>('[role="button"][aria-label="Pin"]')!;
    const manager = createManager();
    manager.scan();

    const toggle = toggles()[0]!;
    expect(toggle.parentElement).toBe(pin.parentElement);
    expect(toggle.nextElementSibling).toBe(pin);
    expect(pin.previousElementSibling).toBe(toggle);
  });

  it('inserts the preview inside the editor wrapper to preserve spacing', () => {
    mount(openNote('<p><span># Title</span></p>'));
    const source = document.querySelector<HTMLElement>('[role="combobox"]')!;
    const wrapper = source.parentElement!;
    const manager = createManager();
    manager.scan();

    const preview = previews()[0]!;
    expect(preview.parentElement).toBe(wrapper);
    expect(preview.previousElementSibling).toBe(source);
  });

  it('re-attaches the toggle left of a re-rendered pin button', () => {
    mount(openNote('<p><span># Title</span></p>'));
    const manager = createManager();
    manager.scan();
    const toggle = toggles()[0]!;

    const pin = document.querySelector<HTMLElement>('[role="button"][aria-label="Pin"]')!;
    const pinWrap = pin.parentElement!;
    pin.remove();
    const newPin = document.createElement('div');
    newPin.setAttribute('role', 'button');
    newPin.setAttribute('aria-label', 'Pin');
    pinWrap.append(newPin);

    manager.scan();
    expect(toggles()).toHaveLength(1);
    expect(toggles()[0]).toBe(toggle);
    expect(newPin.previousElementSibling).toBe(toggle);
  });

  it('copies the editor box spacing onto the preview to preserve alignment', () => {
    mount(openNote('<p><span># Title</span></p>'));
    const source = document.querySelector<HTMLElement>('[role="combobox"]')!;
    source.style.paddingLeft = '16px';
    source.style.paddingRight = '16px';
    const manager = createManager();
    manager.scan();
    const preview = previews()[0]!;
    expect(preview.style.paddingLeft).toBe('16px');
    expect(preview.style.paddingRight).toBe('16px');
  });

  it('renders Keep paragraphs and line breaks as markdown lines', () => {
    mount(
      openNote(
        '<div><p><span>**bold**</span></p><p><span>second line</span></p><br><p><span>- item</span></p></div>',
      ),
    );
    const manager = createManager();
    manager.scan();
    const preview = previews()[0]!;
    expect(preview.innerHTML).toContain('<strong>bold</strong>');
    expect(preview.innerHTML).toContain('<br>');
    expect(preview.innerHTML).toContain('<li>item</li>');
  });

  it('renders Keep checklist rows as task list items', () => {
    const row = (checked: boolean, text: string) =>
      `<div class="item"><div class="row"><div class="box"><div role="checkbox" aria-checked="${checked}"></div></div><div class="text"><p><span>${text}</span></p></div></div></div>`;
    mount(openNote(`<div><div>${row(true, 'buy milk')}${row(false, 'walk dog')}</div></div>`));
    const manager = createManager();
    manager.scan();
    const preview = previews()[0]!;
    expect(preview.innerHTML).toContain('checked');
    expect(preview.textContent).toContain('buy milk');
    expect(preview.textContent).toContain('walk dog');
  });

  it('works for a read-only open note editor and renders the preview', () => {
    mount(openNote('<p><span># Read only</span></p>', false));
    const manager = createManager();
    manager.scan();
    expect(previews()).toHaveLength(1);
    expect(previews()[0]?.innerHTML).toContain('<h1>Read only</h1>');
  });

  it('does not create a preview for an empty note, and typing in it stays in edit mode', () => {
    mount(openNote('<p><br></p>'));
    const source = document.querySelector<HTMLElement>('[role="combobox"]')!;
    const manager = createManager();
    manager.scan();
    expect(previews()).toHaveLength(0);
    expect(toggles()).toHaveLength(0);
    expect(manager.size).toBe(0);

    source.focus();
    source.textContent = '# New note';
    manager.scan();

    expect(previews()).toHaveLength(1);
    expect(previews()[0]?.hidden).toBe(true);
    expect(source.hasAttribute('data-remarkable-editing')).toBe(true);
    expect(toggles()[0]?.textContent).toBe('Preview');
    expect(document.activeElement).toBe(source);
  });

  it('updates the preview when the note content changes in preview mode', () => {
    mount(openNote('<p><span>old</span></p>'));
    const source = document.querySelector<HTMLElement>('[role="combobox"]')!;
    const manager = createManager();
    manager.scan();
    expect(previews()[0]?.innerHTML).toContain('<p>old</p>');

    source.innerHTML = '<p><span>**new**</span></p>';
    manager.scan();

    expect(previews()).toHaveLength(1);
    expect(previews()[0]?.innerHTML).toContain('<strong>new</strong>');
  });

  it('reuses the preview node on subsequent scans (no duplicates)', () => {
    mount(openNote('<p><span>hello</span></p>'));
    const manager = createManager();
    manager.scan();
    const first = previews()[0]!;
    manager.scan();
    manager.scan();
    expect(previews()).toHaveLength(1);
    expect(toggles()).toHaveLength(1);
    expect(previews()[0]).toBe(first);
  });

  it('removes the preview and toggle when the dialog closes', () => {
    mount(openNote('<p><span>hello</span></p>'));
    const manager = createManager();
    manager.scan();
    expect(previews()).toHaveLength(1);
    expect(toggles()).toHaveLength(1);

    document.querySelector('.overlay')!.remove();
    manager.scan();
    expect(previews()).toHaveLength(0);
    expect(toggles()).toHaveLength(0);
    expect(manager.size).toBe(0);
  });

  it('keeps the dialog pin button intact when the dialog closes', () => {
    mount(openNote('<p><span>hello</span></p>'));
    const manager = createManager();
    manager.scan();
    expect(toggles()).toHaveLength(1);
    expect(document.querySelectorAll('[role="button"][aria-label="Pin"]')).toHaveLength(1);

    document.querySelector('.overlay')!.remove();
    manager.scan();
    expect(document.querySelectorAll('[data-remarkable-toggle]')).toHaveLength(0);
  });

  it('toggles between preview and raw editing via the toggle button', () => {
    mount(openNote('# Draft'));
    const editor = document.querySelector<HTMLElement>('[role="combobox"]')!;
    const manager = createManager();
    manager.scan();
    const preview = previews()[0]!;
    expect(preview.hidden).toBe(false);
    expect(preview.innerHTML).toContain('<h1>Draft</h1>');

    // Switch to edit mode.
    toggles()[0]!.click();
    expect(preview.hidden).toBe(true);
    expect(editor.hasAttribute('data-remarkable-editing')).toBe(true);
    expect(toggles()[0]?.textContent).toBe('Preview');
    expect(document.activeElement).toBe(editor);

    // While editing, the preview is not re-rendered on every scan.
    editor.textContent = '# Edited';
    manager.scan();
    expect(preview.innerHTML).toContain('<h1>Draft</h1>');

    // Switch back to preview mode.
    toggles()[0]!.click();
    expect(preview.hidden).toBe(false);
    expect(editor.hasAttribute('data-remarkable-editing')).toBe(false);
    expect(toggles()[0]?.textContent).toBe('Edit');
    expect(preview.innerHTML).toContain('<h1>Edited</h1>');
  });

  it('toggles modes with Ctrl/⌘+Enter', () => {
    mount(openNote('**shortcut**'));
    const manager = createManager();
    manager.scan();
    const preview = previews()[0]!;
    preview.focus();

    document.dispatchEvent(
      new KeyboardEvent('keydown', { key: 'Enter', ctrlKey: true, bubbles: true, cancelable: true }),
    );
    expect(preview.hidden).toBe(true);
    expect(toggles()[0]?.textContent).toBe('Preview');

    document.dispatchEvent(
      new KeyboardEvent('keydown', { key: 'Enter', metaKey: true, bubbles: true, cancelable: true }),
    );
    expect(preview.hidden).toBe(false);
    expect(toggles()[0]?.textContent).toBe('Edit');
  });

  it('ignores Ctrl/⌘+Enter when focus is outside the note', () => {
    mount(openNote('**shortcut**'));
    const outside = document.createElement('input');
    document.body.append(outside);
    outside.focus();
    const manager = createManager();
    manager.scan();
    const preview = previews()[0]!;

    document.dispatchEvent(
      new KeyboardEvent('keydown', { key: 'Enter', ctrlKey: true, bubbles: true, cancelable: true }),
    );
    expect(preview.hidden).toBe(false);
    expect(toggles()[0]?.textContent).toBe('Edit');
  });

  it('forwards interactions when switching a read-only editor into edit mode', () => {
    mount(openNote('<p><span>plain</span></p>', false));
    const editor = document.querySelector<HTMLElement>('[role="combobox"]')!;
    const onClick = mock();
    editor.addEventListener('click', onClick);

    const manager = createManager();
    manager.scan();
    toggles()[0]!.click();

    expect(onClick).toHaveBeenCalledTimes(1);
    expect(previews()[0]?.hidden).toBe(true);
    expect(editor.hasAttribute('data-remarkable-editing')).toBe(true);
  });

  it('keeps the toggle visible when a note is cleared during editing', () => {
    mount(openNote('# Draft'));
    const editor = document.querySelector<HTMLElement>('[role="combobox"]')!;
    const manager = createManager();
    manager.scan();
    toggles()[0]!.click();

    editor.innerHTML = '<p><br></p>';
    manager.scan();
    expect(toggles()).toHaveLength(1);
    expect(editor.hasAttribute('data-remarkable-editing')).toBe(true);

    editor.innerHTML = '<p><span># Back</span></p>';
    manager.scan();
    expect(toggles()[0]?.textContent).toBe('Preview');
    expect(previews()[0]?.hidden).toBe(true);

    toggles()[0]!.click();
    expect(previews()[0]?.hidden).toBe(false);
    expect(previews()[0]?.innerHTML).toContain('<h1>Back</h1>');
  });

  it('restores the plain editor instead of showing a stale preview when previewing a cleared note', () => {
    mount(openNote('# Draft'));
    const editor = document.querySelector<HTMLElement>('[role="combobox"]')!;
    const manager = createManager();
    manager.scan();
    toggles()[0]!.click();

    editor.innerHTML = '<p><br></p>';
    manager.scan();
    toggles()[0]!.click();

    expect(previews()).toHaveLength(0);
    expect(toggles()).toHaveLength(0);
    expect(editor.hasAttribute('data-remarkable-bound')).toBe(false);
    expect(editor.hasAttribute('data-remarkable-editing')).toBe(false);
    expect(getComputedStyle(editor).display).not.toBe('none');
  });

  it('does not re-parse note content while editing', () => {
    mount(openNote('# Draft'));
    const editor = document.querySelector<HTMLElement>('[role="combobox"]')!;
    const manager = createManager();
    manager.scan();
    toggles()[0]!.click();

    // Typing in the editor keeps the same preview content and never renders.
    editor.innerHTML = '<p><span># Draft</span></p><p><span>more text</span></p>';
    manager.scan();
    expect(toggles()[0]?.textContent).toBe('Preview');
    expect(previews()[0]?.hidden).toBe(true);
    expect(previews()[0]?.innerHTML).toContain('<h1>Draft</h1>');
    expect(previews()[0]?.innerHTML).not.toContain('more text');
  });

  it('does not intercept clicks on links inside the preview', () => {
    mount(openNote('<p><span>[site](https://example.com)</span></p>'));
    const manager = createManager();
    manager.scan();
    const link = previews()[0]!.querySelector('a')!;
    const event = new MouseEvent('click', { bubbles: true, cancelable: true });
    link.dispatchEvent(event);
    expect(event.defaultPrevented).toBe(false);
  });

  it('destroy() removes previews and toggles and restores editor attributes', () => {
    mount(openNote('<p><span>hello</span></p>'));
    const editor = document.querySelector<HTMLElement>('[role="combobox"]')!;
    const manager = createManager();
    manager.scan();
    manager.destroy();
    expect(previews()).toHaveLength(0);
    expect(toggles()).toHaveLength(0);
    expect(editor.hasAttribute('data-remarkable-bound')).toBe(false);
    expect(manager.size).toBe(0);
  });
});
