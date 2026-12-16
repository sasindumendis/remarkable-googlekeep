import { beforeEach, describe, expect, it } from 'bun:test';
import { findNoteBodies, isEditable } from '../src/content/keep-adapter';

function mount(html: string): void {
  document.body.innerHTML = html;
}

/** Open note dialog: a fixed-position overlay with an editable body combobox. */
function openNote(editorEditable = true, body = '# Note'): string {
  return `
    <div class="overlay" style="position: fixed">
      <div class="card">
        <div class="title-container">
          <div contenteditable="true" role="textbox" aria-label="Title"></div>
        </div>
        <div class="body-container">
          <div class="editor-wrapper">
            <div role="combobox" contenteditable="${editorEditable}" aria-autocomplete="list">${body}</div>
          </div>
        </div>
      </div>
    </div>
  `;
}

/** Read-only note card in the grid: rich HTML, no editor. */
function gridCard(bodyHtml = '<p><span>note body</span></p>', title = ''): string {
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

describe('findNoteBodies', () => {
  beforeEach(() => {
    document.body.innerHTML = '';
  });

  it('finds the open note editor inside the fixed overlay', () => {
    mount(openNote(true));
    const bodies = findNoteBodies(document);
    expect(bodies).toHaveLength(1);
    expect(bodies[0]?.getAttribute('role')).toBe('combobox');
    expect(isEditable(bodies[0]!)).toBe(true);
  });

  it('finds a read-only open note editor and reports it as not editable', () => {
    mount(openNote(false));
    const bodies = findNoteBodies(document);
    expect(bodies).toHaveLength(1);
    expect(isEditable(bodies[0]!)).toBe(false);
  });

  it('ignores read-only note cards in the grid, even with rich content', () => {
    mount(gridCard('<p><span># Heading</span></p>', 'My title') + gridCard());
    expect(findNoteBodies(document)).toHaveLength(0);
  });

  it('ignores the "Take a note…" composer outside the overlay', () => {
    mount(`
      <div class="composer">
        <div class="title-container">
          <div contenteditable="true" role="textbox" aria-label="Title"></div>
        </div>
        <div class="body-container">
          <div class="editor-wrapper">
            <div role="combobox" contenteditable="true">draft text</div>
          </div>
        </div>
      </div>
    `);
    expect(findNoteBodies(document)).toHaveLength(0);
  });

  it('ignores title fields and the search box', () => {
    mount(`
      <header>
        <div role="textbox" contenteditable="true" aria-label="Search">query</div>
      </header>
      <div class="overlay" style="position: fixed">
        <div contenteditable="true" role="textbox" aria-label="Title">Title</div>
        <div role="combobox" contenteditable="true">note body</div>
      </div>
    `);
    const bodies = findNoteBodies(document);
    expect(bodies.map((b) => b.textContent)).toEqual(['note body']);
  });

  it('ignores elements inside our own preview', () => {
    mount(`
      <div data-remarkable-preview style="position: fixed">
        <div role="combobox" contenteditable="true">preview content</div>
      </div>
    `);
    expect(findNoteBodies(document)).toHaveLength(0);
  });
});
