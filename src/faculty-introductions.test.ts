import { describe, expect, it } from 'vitest';
import { facultyIntroduction } from './faculty-introductions';

const wikipedia = { label: { th: 'วิกิพีเดีย', en: 'Wikipedia' } };
const placeholders = [
  ['industrial-technology-and-management', 'A viewpoint in front of the Faculty of Industrial Technology and Management at KMUTNB Prachinburi Campus.', 'https://fitm.kmutnb.ac.th/history.html'],
  ['faculty-of-engineering-prachinburi', 'A viewpoint by the Faculty of Engineering building at KMUTNB Prachinburi Campus.', 'https://iee.eng.kmutnb.ac.th/iee/measurement-and-instrumentation-lab/']
] as const;

describe('faculty introductions', () => {
  it.each(placeholders)('adds a bilingual introduction and official source for %s', (slug, en, sourceUrl) => {
    const summary = { th: 'จุดชมหน้าอาคาร', en };
    const faculty = { slug, summary, description: summary, source: wikipedia, images: [{ src: '/existing.jpg' }] };
    const result = facultyIntroduction(faculty);
    expect(result.description.th).toContain('\n- ');
    expect(result.description.en).toContain('\n- ');
    expect(result.source).toHaveProperty('url', sourceUrl);
    expect(result.images).toBe(faculty.images);
    expect(result.summary).toBe(summary);
  });

  it('keeps other faculties and any manually edited text or source unchanged', () => {
    const [slug, en] = placeholders[0];
    const summary = { th: 'จุดชมหน้าอาคาร', en };
    const base = { slug, summary, description: summary, source: wikipedia };
    for (const record of [
      { ...base, description: { ...summary, th: 'รายละเอียดที่ Admin เขียน' } },
      { ...base, source: { ...wikipedia, url: 'https://example.edu/' } },
      { ...base, slug: 'digital-agro-industry' }
    ]) expect(facultyIntroduction(record)).toBe(record);
  });
});
