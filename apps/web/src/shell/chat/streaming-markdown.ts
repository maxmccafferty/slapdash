/**
 * A reply that is still streaming, made safe to parse: an unclosed fence, code span, `**`, `*`,
 * `__` or `~~` at the end is closed, and a marker with nothing after it yet is hidden. It only
 * appends closers or drops trailing markers, so the finished (raw) text renders the same way.
 *
 * Only the last block can be open: CommonMark inline constructs don't cross blank lines.
 * Half-written links and tables aren't handled: `[text](htt` shows as text for a moment.
 */

const FENCE = /^ {0,3}(`{3,}|~{3,})(.*)$/;
/** A last line that is only a marker so far: a heading, quote, bullet, number or setext line. */
const MARKER_LINE = /^[ \t]*(?:#{1,6}|>|[-+*=]+|\d{1,9}[.)]|`{1,2}|~{1,2})[ \t]*$/;

type Token = { kind: string; at: number };

export function closeOpenMarkdown(text: string): string {
  const lines = text.split('\n');
  let fence: string | null = null;
  let blockStart = 0;
  for (let i = 0; i < lines.length; i++) {
    const line = lines[i]!;
    const m = FENCE.exec(line);
    const last = i === lines.length - 1;
    if (fence) {
      if (m && m[1]![0] === fence[0] && m[1]!.length >= fence.length && m[2]!.trim() === '') {
        fence = null;
        blockStart = i + 1;
      } else if (last && new RegExp(`^ {0,3}\\${fence[0]}+$`).test(line)) {
        lines.pop(); // a closer still being typed
      }
    } else if (m && !(m[1]![0] === '`' && m[2]!.includes('`'))) {
      if (last) lines.pop(); // an opener whose info string or newline hasn't arrived
      else fence = m[1]!;
    } else if (last && MARKER_LINE.test(line)) {
      lines.pop();
    } else if (line.trim() === '') {
      blockStart = i + 1;
    }
  }
  if (fence) {
    const body = lines.join('\n');
    return `${body}${body.endsWith('\n') ? '' : '\n'}${fence}`;
  }
  if (blockStart >= lines.length) return lines.join('\n');
  const before = lines.slice(0, blockStart).join('\n') + (blockStart > 0 ? '\n' : '');
  let block = lines.slice(blockStart).join('\n');

  // Code spans: a backtick run closes the open run of the same length.
  const code: [number, number][] = [];
  let open: { at: number; len: number } | null = null;
  for (const m of block.matchAll(/`+/g)) {
    if (!open) open = { at: m.index, len: m[0].length };
    else if (m[0].length === open.len) {
      code.push([open.at, m.index + m[0].length]);
      open = null;
    }
  }
  if (open) {
    if (open.at + open.len === block.length) block = block.slice(0, open.at).trimEnd();
    else {
      block += '`'.repeat(open.len);
      code.push([open.at, block.length]);
    }
  }
  const inCode = (i: number) => code.some(([a, b]) => i >= a && i < b);

  // Emphasis runs outside code. A run with whitespace on both sides (a `* ` bullet, `2 * 3`) isn't one.
  const stack: Token[] = [];
  let trailing = 0;
  for (const m of block.matchAll(/(?<!\\)(\*+|_+|~+)/g)) {
    if (inCode(m.index)) continue;
    const run = m[0];
    const end = m.index + run.length;
    const prev = block[m.index - 1] ?? ' ';
    const next = block[end];
    if (/\s/.test(prev) && next !== undefined && /\s/.test(next)) continue;
    if (run[0] !== '*' && /[\p{L}\p{N}]/u.test(prev) && next !== undefined && /[\p{L}\p{N}]/u.test(next)) continue;
    if (run[0] === '*' && /\d/.test(prev) && next !== undefined && /\d/.test(next)) continue;
    const c = run[0]!;
    const kinds = [...Array<string>(Math.floor(run.length / 2)).fill(c + c), ...(run.length % 2 ? [c] : [])];
    for (const kind of kinds) {
      const at = stack.findIndex((t) => t.kind === kind);
      if (at >= 0) stack.splice(at, 1);
      else if (end === block.length) trailing += kind.length; // nothing after it yet: hide it
      else if (kind !== '_' && kind !== '~') stack.push({ kind, at: m.index });
    }
  }
  if (trailing === 0 && stack.length === 0) return before + block;
  block = block.slice(0, block.length - trailing).trimEnd();
  return before + block + stack.map((t) => t.kind).reverse().join('');
}
