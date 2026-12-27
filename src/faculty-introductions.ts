import type { ContentSource, FacultyContent, LocalizedContent } from './content';

interface Introduction {
  readonly originalDescriptionEn: string;
  readonly description: LocalizedContent;
  readonly source: ContentSource;
}

const introductions: ReadonlyMap<string, Introduction> = new Map([
  ['industrial-technology-and-management', {
    originalDescriptionEn: 'A viewpoint in front of the Faculty of Industrial Technology and Management at KMUTNB Prachinburi Campus.',
    description: {
      th: 'คณะเทคโนโลยีและการจัดการอุตสาหกรรม (FITM) เป็นคณะแรกที่จัดตั้งขึ้นสำหรับวิทยาเขตปราจีนบุรี อาคารคณะแล้วเสร็จใน พ.ศ. 2542 และคณะได้ย้ายมาจัดการเรียนการสอนที่นี่อย่างเต็มรูปแบบ\n\n- มี 4 ภาควิชา ได้แก่ เทคโนโลยีสารสนเทศ การจัดการอุตสาหกรรม การออกแบบและบริหารงานก่อสร้าง และวิศวกรรมเกษตรเพื่ออุตสาหกรรม\n- ภาพด้านบนถ่ายจากลานด้านหน้าอาคาร FITM กด “ชมสถานที่ในคณะ” เพื่อเลือกจุดชมภายใน หรือเลือกหลักสูตรจากรายการด้านล่าง',
      en: 'The Faculty of Industrial Technology and Management (FITM) was the first faculty established for the Prachinburi campus. Its building was completed in 1999, and the faculty moved its teaching operations to the campus that year.\n\n- Its four departments cover information technology, industrial management, construction design and management, and agro-industrial engineering.\n- The photo was taken from the forecourt of the FITM building. Open the faculty destinations to explore inside, or choose a program below.'
    },
    source: { label: { th: 'FITM — ประวัติความเป็นมาของคณะ', en: 'FITM — Faculty history' }, url: 'https://fitm.kmutnb.ac.th/history.html' }
  }],
  ['faculty-of-engineering-prachinburi', {
    originalDescriptionEn: 'A viewpoint by the Faculty of Engineering building at KMUTNB Prachinburi Campus.',
    description: {
      th: 'บริเวณอาคารคณะวิศวกรรมศาสตร์ มจพ. วิทยาเขตปราจีนบุรี มีพื้นที่สำหรับการเรียนภาคปฏิบัติและการวิจัย ตัวอย่างคือห้องปฏิบัติการการวัดและเครื่องมือวัดของภาควิชาวิศวกรรมเครื่องมือวัดและพลังงานไฟฟ้า\n\n- ห้องปฏิบัติการใช้ศึกษาการวัดในงานอุตสาหกรรม เช่น การวัดความดัน อุณหภูมิ และอัตราการไหล รวมถึงการเลือกใช้เซนเซอร์และอุปกรณ์ควบคุม\n- ภาพด้านบนเป็นมุมภายนอกบริเวณคณะ กด “ไปยังคณะในทัวร์ 360” เพื่อสำรวจบริเวณด้านหน้า หรือดูหลักสูตรจากรายการด้านล่าง',
      en: 'The Faculty of Engineering area at KMUTNB Prachinburi Campus includes facilities for practical teaching and research. One example is the Measurement and Instrumentation Laboratory, run by the Department of Instrumentation and Electrical Energy Engineering.\n\n- The lab supports hands-on work with industrial measurement, including pressure, temperature, and flow, as well as sensors and control equipment.\n- The photo shows the exterior. Open the faculty in the 360° tour to explore the approach, or read about the listed programs below.'
    },
    source: {
      label: { th: 'คณะวิศวกรรมศาสตร์ — ห้องปฏิบัติการการวัดและเครื่องมือวัด', en: 'Faculty of Engineering — Measurement and Instrumentation Laboratory' },
      url: 'https://iee.eng.kmutnb.ac.th/iee/measurement-and-instrumentation-lab/'
    }
  }]
]);

/** Only enhance the original scene-only introduction, not text curated in the CMS. */
export function facultyIntroduction<T extends Pick<FacultyContent, 'slug' | 'summary' | 'description' | 'source'>>(faculty: T): T {
  const intro = introductions.get(faculty.slug);
  if (!intro || faculty.source.url || faculty.source.label.en !== 'Wikipedia'
    || faculty.description.en !== intro.originalDescriptionEn
    || faculty.description.th !== faculty.summary.th
    || faculty.description.en !== faculty.summary.en) return faculty;
  return { ...faculty, description: intro.description, source: intro.source };
}
