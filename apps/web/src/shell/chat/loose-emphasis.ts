/**
 * Bold and italic that strict CommonMark leaves literal but whose intent is clear: `**Note:**text`
 * and `**"quoted"**` (a closing run after punctuation and before a letter isn't right-flanking).
 *
 * A remark plugin, so it only ever sees `text` nodes: code spans and fences are `inlineCode` and
 * `code` nodes by then and are never touched. It only fixes markers inside one text node; a run
 * that spans other inline nodes, such as `` **`x`:**then ``, stays literal.
 *
 * The node types are declared here rather than imported from mdast, which isn't a direct
 * dependency.
 */

export type Inline = { type: 'text'; value: string } | { type: 'strong' | 'emphasis'; children: Inline[] };
type Parent = { type: string; children?: unknown[] };

/** `**…**` or `__…__` on one line, starting and ending on a non-space. */
const STRONG = /(\*\*|__)(?=\S)([^\n]*?\S)\1/g;
/** `*…*` on one line: not intraword at the start, so `2 * 3 * 4` and `5*3*2` stay as they are. */
const EMPHASIS = /(?<![*\p{L}\p{N}_])\*(?=[^\s*])([^*\n]*?[^\s*])\*(?!\*)/gu;
const WORD = /[\p{L}\p{N}]/u;

function splitWith(value: string, re: RegExp, type: 'strong' | 'emphasis', inner: (s: string) => Inline[], outer: (s: string) => Inline[]): Inline[] {
  const out: Inline[] = [];
  let last = 0;
  for (const m of value.matchAll(re)) {
    const start = m.index;
    const end = start + m[0].length;
    // `__` keeps CommonMark's intraword rule: snake__case__name stays literal.
    if (type === 'strong' && m[1] === '__' && (WORD.test(value[start - 1] ?? '') || WORD.test(value[end] ?? ''))) continue;
    if (start > last) out.push(...outer(value.slice(last, start)));
    out.push({ type, children: inner(m[type === 'strong' ? 2 : 1]!) });
    last = end;
  }
  if (last === 0) return outer(value);
  if (last < value.length) out.push(...outer(value.slice(last)));
  return out;
}

const text = (value: string): Inline[] => (value === '' ? [] : [{ type: 'text', value }]);
const emphasis = (value: string): Inline[] => splitWith(value, EMPHASIS, 'emphasis', text, text);

/** One text node's value as text, strong and emphasis nodes. Unchanged when nothing matches. */
export function splitLooseEmphasis(value: string): Inline[] {
  if (!value.includes('*') && !value.includes('__')) return [{ type: 'text', value }];
  const out = splitWith(value, STRONG, 'strong', emphasis, emphasis);
  return out.length === 0 ? [{ type: 'text', value }] : out;
}

function walk(node: Parent) {
  const children = node.children;
  if (!children) return;
  for (let i = 0; i < children.length; i++) {
    const child = children[i] as Parent & { value?: string };
    if (child.type === 'text' && typeof child.value === 'string') {
      const parts = splitLooseEmphasis(child.value);
      if (parts.length === 1 && parts[0]!.type === 'text') continue;
      children.splice(i, 1, ...parts);
      i += parts.length - 1;
    } else {
      walk(child);
    }
  }
}

export function remarkLooseEmphasis() {
  return (tree: Parent) => walk(tree);
}
