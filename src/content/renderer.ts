import MarkdownIt from 'markdown-it';
import taskLists from 'markdown-it-task-lists';

export type RenderMarkdown = (source: string) => string;

export function createMarkdown() {
  const md = new MarkdownIt({
    // Raw HTML in notes is escaped, never injected into Keep's page.
    html: false,
    // GFM-style autolinks (https://example.com).
    linkify: true,
    // Keep users write one line per line; treat single newlines as <br>.
    breaks: true,
    typographer: false,
  });

  // Strictly render-only: checkboxes stay disabled and never write back to the note.
  md.use(taskLists, { enabled: false, label: true, labelAfter: true });

  // Open links in a new tab without giving the destination access to the tab.
  const defaultLinkOpen =
    md.renderer.rules.link_open ??
    ((tokens, idx, options, _env, self) => self.renderToken(tokens, idx, options));

  md.renderer.rules.link_open = (tokens, idx, options, env, self) => {
    const token = tokens[idx];
    if (token) {
      token.attrSet('target', '_blank');
      token.attrSet('rel', 'noopener noreferrer nofollow');
    }
    return defaultLinkOpen(tokens, idx, options, env, self);
  };

  return md;
}

export function createRenderer(): RenderMarkdown {
  const md = createMarkdown();
  return (source) => md.render(source);
}
