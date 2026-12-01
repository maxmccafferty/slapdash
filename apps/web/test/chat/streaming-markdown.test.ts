import { describe, expect, it } from 'vitest';
import { closeOpenMarkdown } from '../../src/shell/chat/streaming-markdown.ts';
import { FIXTURE } from './markdown-fixture.ts';

describe('closeOpenMarkdown', () => {
  it.each([
    ['Hello **wor', 'Hello **wor**'],
    ['Hello **', 'Hello'],
    ['Hello *', 'Hello'],
    ['Hello *wor', 'Hello *wor*'],
    ['**bold *it', '**bold *it***'],
    ['**bold*', '**bold**'],
    ['**bold *', '**bold**'],
    ['~~old', '~~old~~'],
    ['~~old~', '~~old~~'],
    ['about ~', 'about'],
    ['__init', '__init__'],
    ['use `npm', 'use `npm`'],
    ['use `', 'use'],
    ['use ``a ` b', 'use ``a ` b``'],
    ['```ts\nconst a', '```ts\nconst a\n```'],
    ['```ts\n', '```ts\n```'],
    ['```ts\nconst a\n``', '```ts\nconst a\n```'],
    ['text\n``', 'text'],
    ['text\n```ts', 'text'],
    ['- item **b', '- item **b**'],
    ['* item *b', '* item *b*'],
    ['List:\n-', 'List:'],
    ['Done.\n\n###', 'Done.\n'],
    ['> ', ''],
    ['a\n\nb **c', 'a\n\nb **c**'],
  ])('%j → %j', (input, output) => {
    expect(closeOpenMarkdown(input)).toBe(output);
  });

  it('ignores markers inside a closed fence or code span', () => {
    expect(closeOpenMarkdown('```\na ** b `\n```\nok')).toBe('```\na ** b `\n```\nok');
    expect(closeOpenMarkdown('see `**` and `*`')).toBe('see `**` and `*`');
    expect(closeOpenMarkdown('see `a **b')).toBe('see `a **b`');
  });

  it('leaves earlier blocks alone', () => {
    expect(closeOpenMarkdown('Stray ** here.\n\nAll good.')).toBe('Stray ** here.\n\nAll good.');
  });

  it('returns well-formed text unchanged', () => {
    expect(closeOpenMarkdown(FIXTURE)).toBe(FIXTURE);
    for (const s of ['2 * 3 * 4', 'snake_case_name', 'a\n\n', '5*3*2 = 30']) expect(closeOpenMarkdown(s)).toBe(s);
  });
});
