import { render } from '@testing-library/react';
import { describe, expect, it } from 'vitest';
import { emptyClaudeItem, NOTHING_CHANGED, type ClaudeItem } from '../../src/agent/chat-types.ts';
import { ClaudeMessage } from '../../src/shell/chat/ClaudeMessage.tsx';
import { FIXTURE } from './markdown-fixture.ts';

const item = (text: string, extra: Partial<ClaudeItem> = {}): ClaudeItem => ({ ...emptyClaudeItem('c1'), streaming: false, text, ...extra });
const markdown = (container: HTMLElement) => container.querySelector('.markdown')!;

describe('ClaudeMessage markdown', () => {
  it('renders every construct with no markers left', () => {
    const { container } = render(<ClaudeMessage item={item(FIXTURE)} />);
    const md = markdown(container);
    for (const selector of ['strong', 'em', 'p > code', 'pre code', 'ul ul', 'ol', 'blockquote', 'del', 'table th', '.md-heading']) {
      expect(md.querySelector(selector), selector).not.toBeNull();
    }
    expect(md.querySelector('h1, h2, h3, h4, h5, h6')).toBeNull();
    expect(md.querySelector('.md-heading')).toHaveTextContent('Heading');
    const link = md.querySelector('a')!;
    expect(link).toHaveAttribute('href', 'https://example.com');
    expect(link).toHaveAttribute('target', '_blank');
    expect(link).toHaveAttribute('rel', 'noopener noreferrer');
    const shown = md.textContent!;
    for (const marker of ['**', '__', '`', '#', '~~', '*']) expect(shown).not.toContain(marker);
    expect(shown).not.toMatch(/\[site\]|\(https:/);
  });

  it.each([
    ['**Note:**text', 'Note:'],
    ['**"quoted"**', '"quoted"'],
    ['Say **"quoted"**now', '"quoted"'],
  ])('bolds %j', (text, bold) => {
    const { container } = render(<ClaudeMessage item={item(text)} />);
    expect(markdown(container).querySelector('strong')).toHaveTextContent(bold);
    expect(markdown(container).textContent).not.toContain('*');
  });

  it('keeps code spans and fences literal', () => {
    const { container } = render(<ClaudeMessage item={item('Run `**Note:**x` then\n\n```\n**Note:**x\n```')} />);
    expect(markdown(container).querySelector('strong')).toBeNull();
    expect(markdown(container).querySelector('p code')).toHaveTextContent('**Note:**x');
    expect(markdown(container).querySelector('pre code')).toHaveTextContent('**Note:**x');
  });

  it('renders raw HTML and unsafe links inert', () => {
    const text = '<script>alert(1)</script> and [x](javascript:alert(1)) and [y](data:text/html,hi) and ![pic](https://example.com/a.png)';
    const { container } = render(<ClaudeMessage item={item(text)} />);
    expect(container.querySelector('script')).toBeNull();
    expect(container.querySelector('img')).toBeNull();
    expect(container.querySelector('a')).toBeNull();
    for (const el of container.querySelectorAll('[href], [src]')) {
      expect(el.getAttribute('href') ?? el.getAttribute('src')).not.toMatch(/^(javascript|data):/i);
    }
    expect(markdown(container).textContent).toContain('<script>alert(1)</script>');
    expect(markdown(container).textContent).toContain('pic');
  });

  it('never shows a dangling marker while streaming, and ends as the non-streamed render', () => {
    const { container, rerender } = render(<ClaudeMessage item={item('', { streaming: true })} />);
    for (let i = 1; i <= FIXTURE.length; i++) {
      rerender(<ClaudeMessage item={item(FIXTURE.slice(0, i), { streaming: true })} />);
      const shown = (markdown(container)?.textContent ?? '').trimEnd();
      expect(shown, JSON.stringify(FIXTURE.slice(0, i))).not.toMatch(/[*`]$/);
      expect(shown, JSON.stringify(FIXTURE.slice(0, i))).not.toMatch(/(^|\s)(#+|>)$/);
    }
    rerender(<ClaudeMessage item={item(FIXTURE)} />);
    const fresh = render(<ClaudeMessage item={item(FIXTURE)} />);
    expect(container.innerHTML).toBe(fresh.container.innerHTML);
  });

  it('renders nothing for empty streaming text', () => {
    const { container } = render(<ClaudeMessage item={item('', { streaming: true })} />);
    expect(markdown(container)).toBeNull();
  });

  it('keeps the "nothing changed" marker out of the text, and notes as notes', () => {
    const { container } = render(<ClaudeMessage item={item(`Needs a beam. ${NOTHING_CHANGED}`, { nothingChanged: true, notes: ['A note.'] })} />);
    expect(markdown(container)).toHaveTextContent('Needs a beam.');
    expect(markdown(container).textContent).not.toContain(NOTHING_CHANGED);
    expect(container.querySelector('.note')).toHaveTextContent('A note.');
  });
});
