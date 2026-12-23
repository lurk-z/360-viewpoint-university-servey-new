import { describe, expect, it } from 'vitest';
import { parseDescriptionBlocks } from './description-blocks';

describe('CMS description formatting', () => {
  it('keeps plain text, unmarked line breaks, and hyphens within text', () => {
    expect(parseDescriptionBlocks(' จุดให้บริการ\r\nFITM-360\n-12 องศา\n\nhttps://example.test/open-house ')).toEqual([
      { type: 'paragraph', text: 'จุดให้บริการ\nFITM-360\n-12 องศา' },
      { type: 'paragraph', text: 'https://example.test/open-house' }
    ]);
  });

  it('groups consecutive explicit bullets and preserves surrounding paragraphs', () => {
    expect(parseDescriptionBlocks('รายละเอียด\r\n  - เปิดวันจันทร์\r\n•ติดต่อสำนักงาน\r\n\r\nหมายเหตุ\n• ถามเจ้าหน้าที่')).toEqual([
      { type: 'paragraph', text: 'รายละเอียด' },
      { type: 'list', items: ['เปิดวันจันทร์', 'ติดต่อสำนักงาน'] },
      { type: 'paragraph', text: 'หมายเหตุ' },
      { type: 'list', items: ['ถามเจ้าหน้าที่'] }
    ]);
  });

  it('returns only text data and handles empty descriptions', () => {
    expect(parseDescriptionBlocks('\n\t\r\n')).toEqual([]);
    expect(parseDescriptionBlocks('- <b>Opening hours</b>')).toEqual([{ type: 'list', items: ['<b>Opening hours</b>'] }]);
  });
});
