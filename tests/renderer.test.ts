import { describe, expect, it } from 'bun:test';
import { createRenderer } from '../src/content/renderer';

const render = createRenderer();

describe('createRenderer', () => {
  it('renders common markdown', () => {
    const html = render('# Heading\n\n**bold** and *italic* and `code`');
    expect(html).toContain('<h1>Heading</h1>');
    expect(html).toContain('<strong>bold</strong>');
    expect(html).toContain('<em>italic</em>');
    expect(html).toContain('<code>code</code>');
  });

  it('renders single newlines as line breaks', () => {
    expect(render('one\ntwo')).toContain('<br>');
  });

  it('renders GFM tables', () => {
    const html = render('| a | b |\n| - | - |\n| 1 | 2 |');
    expect(html).toContain('<table>');
    expect(html).toContain('<td>1</td>');
  });

  it('renders GFM task lists as read-only disabled checkboxes', () => {
    const html = render('- [x] done\n- [ ] todo');
    expect(html).toContain('task-list-item');
    expect(html).toContain('checked');
    expect(html).toContain('disabled');
    expect(html).not.toContain('task-list-item enabled');
  });

  it('escapes raw HTML instead of injecting it', () => {
    const html = render('<script>alert(1)</script>\n\n<img src=x onerror=alert(1)>');
    expect(html).not.toContain('<script>');
    expect(html).not.toContain('<img');
    expect(html).toContain('&lt;script&gt;');
  });

  it('blocks javascript: links', () => {
    const html = render('[click](javascript:alert(1))');
    expect(html).not.toContain('href="javascript');
    expect(html).not.toContain('<a ');
  });

  it('opens links in a new tab safely', () => {
    const html = render('[example](https://example.com)');
    expect(html).toContain('target="_blank"');
    expect(html).toContain('rel="noopener noreferrer nofollow"');
  });

  it('autolinks bare URLs', () => {
    expect(render('see https://example.com')).toContain('href="https://example.com"');
  });
});
