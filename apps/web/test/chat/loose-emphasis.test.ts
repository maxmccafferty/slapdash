import { describe, expect, it } from 'vitest';
import { splitLooseEmphasis } from '../../src/shell/chat/loose-emphasis.ts';

const text = (value: string) => ({ type: 'text', value });

describe('splitLooseEmphasis', () => {
  it('bolds a closing run after punctuation and before a letter', () => {
    expect(splitLooseEmphasis('**Note:**text')).toEqual([{ type: 'strong', children: [text('Note:')] }, text('text')]);
  });

  it('bolds quoted text', () => {
    expect(splitLooseEmphasis('**"quoted"**')).toEqual([{ type: 'strong', children: [text('"quoted"')] }]);
    expect(splitLooseEmphasis('say **"quoted"**now')).toEqual([text('say '), { type: 'strong', children: [text('"quoted"')] }, text('now')]);
  });

  it('italicises *Note:*x and emphasis inside bold', () => {
    expect(splitLooseEmphasis('*Note:*x')).toEqual([{ type: 'emphasis', children: [text('Note:')] }, text('x')]);
    expect(splitLooseEmphasis('**a *b:*c**')).toEqual([{ type: 'strong', children: [text('a '), { type: 'emphasis', children: [text('b:')] }, text('c')] }]);
  });

  it('leaves intraword underscores, arithmetic and plain text alone', () => {
    for (const s of ['snake__case__name', '2 * 3 * 4', '5*3*2', '2 ** 3 ** 4', 'Plain text.', 'a ** b', '**\nx**']) {
      expect(splitLooseEmphasis(s)).toEqual([text(s)]);
    }
  });

  it('accepts __bold__ between non-word characters', () => {
    expect(splitLooseEmphasis('("__Note:__)')).toEqual([text('("'), { type: 'strong', children: [text('Note:')] }, text(')')]);
  });
});
