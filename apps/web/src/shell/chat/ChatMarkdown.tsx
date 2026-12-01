import Markdown, { type Components } from 'react-markdown';
import remarkGfm from 'remark-gfm';
import { remarkLooseEmphasis } from './loose-emphasis.ts';
import { closeOpenMarkdown } from './streaming-markdown.ts';
import styles from './Chat.module.css';

const SAFE_URL = /^(https?:|mailto:)/i;

/** Only web and mail links survive; `javascript:`, `data:`, relative and the rest are dropped. */
export const safeUrl = (url: string): string => (SAFE_URL.test(url.trim()) ? url : '');

/** Module-level so react-markdown sees the same plugins and components every render. */
const REMARK = [remarkGfm, remarkLooseEmphasis];

/** Headings are chat-sized emphasis, not page headings: they stay out of the document outline. */
const heading: Components['h1'] = ({ node: _node, ...props }) => <p className={styles['md-heading']} {...props} />;

const COMPONENTS: Components = {
  p: ({ node: _node, ...props }) => <p className={styles.text} {...props} />,
  h1: heading,
  h2: heading,
  h3: heading,
  h4: heading,
  h5: heading,
  h6: heading,
  a: ({ href, children }) =>
    href ? (
      <a href={href} target="_blank" rel="noopener noreferrer">
        {children}
      </a>
    ) : (
      <span>{children}</span>
    ),
  // Remote images from a reply are a privacy and CSP risk: show the alt text only.
  img: ({ alt }) => <>{alt ?? ''}</>,
  table: ({ node: _node, ...props }) => (
    <div className={styles['md-table']}>
      <table {...props} />
    </div>
  ),
};

/**
 * Claude's text as markdown. Raw HTML stays escaped text (no rehype-raw). While streaming, an
 * unclosed marker at the end is closed or hidden first so it never flashes.
 */
export function ChatMarkdown({ text, streaming }: { text: string; streaming: boolean }) {
  const source = streaming ? closeOpenMarkdown(text) : text;
  return (
    <div className={styles.markdown}>
      <Markdown remarkPlugins={REMARK} components={COMPONENTS} urlTransform={safeUrl}>
        {source}
      </Markdown>
    </div>
  );
}
