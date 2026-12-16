import { describe, expect, it } from 'bun:test';
import { extractText } from '../src/content/text';

function el(html: string): HTMLElement {
  const div = document.createElement('div');
  div.innerHTML = html;
  return div;
}

describe('extractText', () => {
  it('extracts plain text', () => {
    expect(extractText(el('hello world'))).toBe('hello world');
  });

  it('turns <br> into a newline', () => {
    expect(extractText(el('line one<br>line two'))).toBe('line one\nline two');
  });

  it('treats contenteditable <div> lines as newlines', () => {
    expect(extractText(el('<div># Title</div><div>**bold**</div>'))).toBe('# Title\n**bold**');
  });

  it('keeps blank lines between paragraphs', () => {
    expect(extractText(el('<div>first</div><div><br></div><div>second</div>'))).toBe(
      'first\n\nsecond',
    );
  });

  it('decodes entities instead of double-escaping them', () => {
    // Keep stores "<button>" as &lt;button&gt; in innerHTML.
    expect(extractText(el('&lt;button&gt; and &amp;'))).toBe('<button> and &');
  });

  it('normalizes non-breaking spaces to regular spaces', () => {
    expect(extractText(el('a&nbsp;&nbsp;b'))).toBe('a  b');
  });

  it('handles nested blocks without extra blank lines', () => {
    expect(extractText(el('<div><div>a</div><div>b</div></div>'))).toBe('a\nb');
  });

  it('ignores script and style elements', () => {
    expect(extractText(el('a<script>evil()</script><style>b{}</style>b'))).toBe('ab');
  });

  it('skips standalone empty Keep checkbox glyphs', () => {
    expect(extractText(el('<div role="checkbox" aria-checked="true"></div>'))).toBe('');
  });

  it('turns Keep checklist rows into markdown task items', () => {
    const row = (checked: boolean, text: string) =>
      `<div class="item"><div class="row"><div class="box"><div role="checkbox" aria-checked="${checked}"></div></div><div class="text"><p><span>${text}</span></p></div></div></div>`;
    const html = `<div><div>${row(true, 'buy milk')}${row(false, 'walk dog')}${row(true, 'clear <br>fence')}</div></div>`;
    expect(extractText(el(html))).toBe('- [x] buy milk\n- [ ] walk dog\n- [x] clear fence');
  });

  it('trims leading and trailing whitespace', () => {
    expect(extractText(el('<div><br></div><div>  note  </div><div><br></div>'))).toBe('note');
  });
});
