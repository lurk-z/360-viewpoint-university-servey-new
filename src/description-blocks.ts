export type DescriptionBlock =
  | { readonly type: 'paragraph'; readonly text: string }
  | { readonly type: 'list'; readonly items: readonly string[] };

// CMS descriptions stay plain text. Only an explicit marker starts a list item.
export function parseDescriptionBlocks(text: string): DescriptionBlock[] {
  const blocks: DescriptionBlock[] = [];
  let paragraph: string[] = [];
  let items: string[] = [];

  function endParagraph() {
    if (paragraph.length) blocks.push({ type: 'paragraph', text: paragraph.join('\n') });
    paragraph = [];
  }

  function endList() {
    if (items.length) blocks.push({ type: 'list', items });
    items = [];
  }

  for (const rawLine of text.split(/\r\n?|\n/)) {
    const line = rawLine.trim();
    if (!line) {
      endParagraph();
      endList();
      continue;
    }

    const bullet = /^(?:-[ \t]+|•[ \t]*)(\S.*)$/u.exec(line)?.[1];
    if (bullet) {
      endParagraph();
      items.push(bullet);
    } else {
      endList();
      paragraph.push(line);
    }
  }

  endParagraph();
  endList();
  return blocks;
}
