# ฉบับร่างปรับข้อมูลปุ่ม Info — Virtual Open House KMUTNB

ตรวจจากข้อมูลที่เผยแพร่ของทัวร์วันที่ 27 ธันวาคม 2569 (`/api/content` มี 38 รายการ) และเทียบตำแหน่งด้วย Scene ID จากโครงสร้างที่เผยแพร่ ชุดนี้เป็นฉบับร่างสำหรับตรวจและกรอกใน Admin ยังไม่ได้บันทึกทับฉบับร่างใน Supabase และยังไม่ได้เผยแพร่

ภาพที่เพิ่มเป็นภาพจริงในคลังของโครงการและในฉากทัวร์ ไม่ใช้ภาพสร้างใหม่หรือภาพจากต่างวิทยาเขต ลิงก์หน่วยงานทางการใช้เป็นแหล่งอ้างอิงข้อความ ส่วนภาพจากฉากข้างเคียงจะระบุว่าเป็นเส้นทาง ไม่ใช่ภาพภายในอาคาร

## สรุปรายการเปลี่ยนแปลง

| จุด Info | Scene ID | ข้อความที่ปรับ | รูปที่เพิ่ม |
| --- | --- | --- | --- |
| โรงอาหารมหาวิทยาลัย | `universityCafeteria` | ประโยชน์ของโรงอาหารและวิธีหาทางเข้าในทัวร์ | 1 ภาพ: ทางแยกที่มีลูกศรเข้าโรงอาหาร |
| คณะวิศวกรรมศาสตร์ | `campusRoad43` | การใช้อาคารปฏิบัติการและตัวอย่างการเรียนด้านเครื่องมือวัด | 1 ภาพ: มุมหน้าอาคารจากฉากจริง |
| ลานพระบรมราชานุสาวรีย์ รัชกาลที่ 4 | `memorial` | ความสำคัญของลานและหลักฐานการจัดพิธีในวิทยาเขต | คง 2 ภาพเดิมซึ่งตรงทั้งลานและบริเวณหน้าลาน |
| ห้องผู้บริหาร FITM | `fitmFloor3Point2` | ระบุชั้นและแยกหน้าที่ผู้บริหารออกจากจุดติดต่อบริการนักศึกษา | 1 ภาพ: โถงหน้าห้องผู้บริหารชั้น 3 |
| ที่จอดรถยนต์บริเวณคณะเทคโนโลยีฯ | `campusRoad24` | แยกจุดจอดรถยนต์ออกจากฉากจอดจักรยานยนต์ใกล้เคียง | คงภาพลานจอดจริงเดิม 1 ภาพ |
| หอพักนักศึกษาชาย | `maleDormitory` | เพิ่มคำอธิบายห้องตัวอย่างและช่องทางตรวจการสมัคร | 1 ภาพ: ภายในห้องพักตัวอย่างของหอชาย |
| หอพักนักศึกษาหญิง 1 | `femaleDormitory1` | ระบุหมายเลขอาคารและอธิบายห้องตัวอย่าง | 1 ภาพ: ภายในห้องพักตัวอย่างของหอหญิง 1 |
| หอพักนักศึกษาหญิง 2 | `femaleDormitory2` | ระบุหมายเลขอาคารและอธิบายห้องตัวอย่าง | 1 ภาพ: ภายในห้องพักตัวอย่างของหอหญิง 2 |

## วิธีนำฉบับร่างไปใช้

1. เปิด **Admin → สถานที่สำคัญ** ค้นจากชื่อไทยแล้วเทียบทั้ง `Hotspot ID` และ `Scene ID` ตามรายการด้านล่าง โดยเฉพาะหอพักและลานจอดที่มีชื่อซ้ำกัน
2. ใช้ข้อความภาษาไทย/อังกฤษด้านล่างในช่องคำอธิบาย จุดที่ระบุว่าให้เติมท้ายให้เก็บข้อมูลเดิมที่ยังถูกต้องไว้ ขึ้นบรรทัดใหม่ด้วย `- ` เพื่อแสดงรายการหัวข้อย่อย
3. กด **+ เพิ่มรูป** วางลิงก์ภาพของรายการนั้นในช่อง **URL รูปภาพ** ใส่คำอธิบายรูปทั้งไทยและอังกฤษตามที่ให้ไว้ และเก็บรูปเดิมที่ตรงสถานที่ ไม่ต้องนำเข้าไฟล์สำรองหรือเปลี่ยนตำแหน่งปุ่ม Info
4. กด **บันทึกฉบับร่าง** ตรวจรูปและชื่ออีกครั้งก่อนกดเผยแพร่เนื้อหาแต่ละรายการ

## 1. โรงอาหารมหาวิทยาลัย

`Hotspot ID: university-cafeteria-info` · [เปิดฉากโรงอาหาร](https://360-viewpoint-university-servey-new.vercel.app/?scene=universityCafeteria)

**คำอธิบาย (ไทย)**

โรงอาหารภายใน มจพ. วิทยาเขตปราจีนบุรี เป็นจุดรับประทานอาหารและพักระหว่างวันสำหรับผู้ที่มาเรียนหรือทำงานในวิทยาเขต

- ภาพของฉากนี้มองจากทางเดินมีหลังคาด้านหน้า เหมาะสำหรับใช้สังเกตทางเข้าก่อนเดินไปถึง
- ในทัวร์สามารถเข้าฉากโรงอาหารได้จากทางแยกโรงอาหารและคณะวิศวกรรมศาสตร์ หรือจากจุดบริการการศึกษาชั้น 1 ของ FITM
- ร้านค้าและเวลาให้บริการอาจเปลี่ยนแปลง ควรตรวจข้อมูลจากกองงานวิทยาเขตหรือป้ายที่สถานที่จริง

**Description (English)**

The cafeteria is a place to eat and take a break at KMUTNB Prachinburi Campus.

- This tour scene looks toward the entrance from the covered walkway.
- In the tour, you can enter from the cafeteria–engineering junction or the FITM first-floor educational services area.
- Check on-site notices or the campus office for current vendors and opening hours.

**แหล่งอ้างอิง:** [กองงานวิทยาเขตปราจีนบุรี — ประกาศร้านค้าโรงอาหาร](https://prachin.op.kmutnb.ac.th/?p=1945)

**รูปเพิ่ม:** มุมทางเดินจากทางแยกที่มีลูกศรไปโรงอาหาร (ไม่ใช่ภาพในโรงอาหาร) / *Walkway at the junction leading to the university cafeteria* · [ลิงก์รูป](https://emjdgsxsvyzokqqkdyxe.supabase.co/storage/v1/object/public/tour-panoramas/bootstrap-v1/temp7-1.jpg?v=20260805-redacted)

![ทางเดินบริเวณทางแยกไปโรงอาหาร จากฉาก campusRoad38](https://emjdgsxsvyzokqqkdyxe.supabase.co/storage/v1/object/public/tour-panoramas/bootstrap-v1/temp7-1.jpg?v=20260805-redacted)

## 2. คณะวิศวกรรมศาสตร์ วิทยาเขตปราจีนบุรี

`Hotspot ID: faculty-of-engineering-info` · [เปิดฉากคณะวิศวกรรมศาสตร์](https://360-viewpoint-university-servey-new.vercel.app/?scene=campusRoad43)

**คำอธิบาย (ไทย)**

ฉากนี้แสดงบริเวณอาคารของคณะวิศวกรรมศาสตร์ มจพ. วิทยาเขตปราจีนบุรี ใช้ชมตำแหน่งอาคารจากถนนและลานด้านหน้าในทัวร์

- ตัวอย่างพื้นที่เรียนรู้ในวิทยาเขตคือห้องปฏิบัติการการวัดและเครื่องมือวัด ซึ่งใช้ประกอบการเรียนภาคปฏิบัติและการวิจัย
- ผู้เรียนได้ทดลองใช้เครื่องมือวัดและเซนเซอร์ เช่น อุปกรณ์วัดความดันและอุณหภูมิ ซึ่งนำไปประยุกต์ใช้กับระบบวัดและควบคุมในงานอุตสาหกรรมได้
- รูปเพิ่มเป็นมุมภายนอกอาคาร ไม่ใช่ภาพห้องปฏิบัติการและไม่ระบุว่าห้องดังกล่าวอยู่ส่วนใดของภาพ

**Description (English)**

This scene shows the approach to the Faculty of Engineering at KMUTNB Prachinburi Campus.

- The campus Measurement and Instrumentation Laboratory supports practical teaching and research.
- Students work with measuring instruments and sensors, such as those used for pressure and temperature, and learn how measurements support industrial control.
- The added picture is an exterior view, not a photograph of the laboratory interior.

**แหล่งอ้างอิง:** [ภาควิชาวิศวกรรมเครื่องมือวัดและพลังงานไฟฟ้า — ห้องปฏิบัติการการวัดและเครื่องมือวัด](https://iee.eng.kmutnb.ac.th/iee/measurement-and-instrumentation-lab/)

**รูปเพิ่ม:** มุมด้านหน้าบริเวณอาคารคณะวิศวกรรมศาสตร์ วิทยาเขตปราจีนบุรี / *Exterior of the Faculty of Engineering area at Prachinburi Campus* · [ลิงก์รูป](https://emjdgsxsvyzokqqkdyxe.supabase.co/storage/v1/object/public/tour-panoramas/bootstrap-v1/temp7-6.jpg?v=20260805-redacted)

![บริเวณภายนอกคณะวิศวกรรมศาสตร์ จากฉาก campusRoad43](https://emjdgsxsvyzokqqkdyxe.supabase.co/storage/v1/object/public/tour-panoramas/bootstrap-v1/temp7-6.jpg?v=20260805-redacted)

## 3. ลานพระบรมราชานุสาวรีย์ รัชกาลที่ 4

`Hotspot ID: memorial-info` · [เปิดฉากลานอนุสรณ์](https://360-viewpoint-university-servey-new.vercel.app/?scene=memorial)

**คำอธิบาย (ไทย)**

ลานนี้เป็นที่ประดิษฐานพระบรมราชานุสาวรีย์พระบาทสมเด็จพระจอมเกล้าเจ้าอยู่หัว (รัชกาลที่ 4) ของ มจพ. วิทยาเขตปราจีนบุรี

- วิทยาเขตใช้ลานเป็นสถานที่จัดพิธีวางพานพุ่มถวายราชสักการะ โดยมีผู้บริหาร บุคลากร และผู้แทนนักศึกษาเข้าร่วม
- ในทัวร์สามารถชมมุมหน้าลานและมุมใกล้พระบรมราชานุสาวรีย์ได้จากภาพจริงสองมุมที่มีอยู่แล้ว

**Description (English)**

The plaza houses the Royal Monument of King Mongkut (Rama IV) at KMUTNB Prachinburi Campus.

- The campus has held floral tribute ceremonies here with representatives from its staff and students.
- The existing tour photographs show both the approach to the plaza and a view closer to the monument.

**แหล่งอ้างอิง:** [กองงานวิทยาเขตปราจีนบุรี — ข่าวพิธีวางพานพุ่ม ณ ลานพระบรมราชานุสาวรีย์](https://prachin.op.kmutnb.ac.th/?p=1940) · **รูป:** คงภาพเดิมสองมุม

## 4. ห้องผู้บริหาร FITM ชั้น 3

`Hotspot ID: fitmFloor3Point2-info` · [เปิดฉากหน้าห้องผู้บริหาร](https://360-viewpoint-university-servey-new.vercel.app/?scene=fitmFloor3Point2)

**คำอธิบาย (ไทย)**

จุดนี้อยู่บริเวณโถงหน้าห้องผู้บริหาร ชั้น 3 อาคารคณะเทคโนโลยีและการจัดการอุตสาหกรรม (FITM) วิทยาเขตปราจีนบุรี

- คณะมีผู้บริหารดูแลหลายด้าน เช่น งานวิชาการ กิจการนักศึกษา และงานแผนและประกันคุณภาพ สามารถตรวจรายชื่อและหน้าที่จากหน้าเว็บไซต์ของคณะ
- รูปโถงหน้าห้องช่วยให้สังเกตจุดหมายเมื่อขึ้นมาถึงชั้น 3 ส่วนผู้ที่ต้องการไปจุดบริการการศึกษาให้เลือกฉากสำนักงานและหน่วยบริการการศึกษา ชั้น 1

**Description (English)**

This scene is the third-floor lobby outside the executive office in the FITM building at Prachinburi Campus.

- The faculty's management team covers areas such as academic affairs, student affairs, planning, and quality assurance. See the faculty's directory for current names and responsibilities.
- Use the lobby photo to recognize this location. For educational services, select the first-floor Office and Educational Services Unit in the tour.

**แหล่งอ้างอิง:** [FITM — ทำเนียบบุคลากรและคณะผู้บริหาร](https://www.fitm.kmutnb.ac.th/personnel.html)

**รูปเพิ่ม:** โถงหน้าห้องผู้บริหารชั้น 3 อาคาร FITM (ไม่ใช่ภาพภายในห้อง) / *Third-floor FITM lobby outside the executive office* · [ลิงก์รูป](https://emjdgsxsvyzokqqkdyxe.supabase.co/storage/v1/object/public/tour-panoramas/bootstrap-v1/temp-faculty-floor3-2.jpg?v=20260805-redacted)

![โถงหน้าห้องผู้บริหาร FITM จากฉาก fitmFloor3Point2](https://emjdgsxsvyzokqqkdyxe.supabase.co/storage/v1/object/public/tour-panoramas/bootstrap-v1/temp-faculty-floor3-2.jpg?v=20260805-redacted)

## 5. ที่จอดรถยนต์บริเวณคณะเทคโนโลยีฯ

`Hotspot ID: faculty-technology-car-parking-info` · [เปิดฉากที่จอดรถยนต์](https://360-viewpoint-university-servey-new.vercel.app/?scene=campusRoad24)

**คำอธิบาย (ไทย)**

จุดนี้เป็นลานจอดรถยนต์บริเวณคณะเทคโนโลยีและการจัดการอุตสาหกรรม วิทยาเขตปราจีนบุรี

- ฉากนี้เป็นจุดจอดรถยนต์ ส่วนจุดจอดจักรยานยนต์มีฉากแยกอยู่ใกล้กันในทัวร์
- ใช้ภาพลานจอดและบริเวณโดยรอบเป็นจุดสังเกตก่อนเดินต่อ และดูป้ายที่สถานที่จริงเพื่อยืนยันพื้นที่ที่อนุญาตให้จอด

**Description (English)**

This scene shows the car parking area near FITM at Prachinburi Campus.

- Motorcycle parking is shown in separate nearby tour scenes.
- Use the existing image as a landmark and follow the signs on site for current parking permissions.

**แหล่งอ้างอิงตำแหน่ง:** [ภาพที่จอดรถยนต์ในทัวร์](https://360-viewpoint-university-servey-new.vercel.app/?scene=campusRoad24) · **รูป:** คงภาพของจุดเดิม ไม่ใช้ภาพลานอื่น

## 6–8. หอพักนักศึกษาชาย และหอพักหญิง 1–2

ให้ **เติมท้ายคำอธิบายเดิม** ทีละอาคารเพื่อเก็บข้อมูลที่มีอยู่แล้ว และแนบภาพตัวอย่างให้ตรงกับหมายเลขอาคาร ใช้ [เว็บไซต์หอพักนักศึกษา มจพ. ปราจีนบุรี](https://dorm-pcb.kmutnb.ac.th/) เป็นลิงก์อ้างอิงการสมัคร ข่าว และกฎระเบียบของหอพัก

### 6. หอพักนักศึกษาชาย

`Hotspot ID: male-dormitory-info` · [เปิดฉากหอชาย](https://360-viewpoint-university-servey-new.vercel.app/?scene=maleDormitory)

- **ไทย:** ภาพตัวอย่างเป็นภายในห้องพักของหอพักนักศึกษาชาย ใช้ดูการจัดพื้นที่เตียง โต๊ะ และตู้เก็บของเบื้องต้น รายละเอียดห้องที่ได้รับและขั้นตอนสมัครควรตรวจจากประกาศของหอพัก
- **English:** The sample photo shows the layout of a room in the male dormitory, including beds, desks, and lockers. Check the dormitory's latest notices for room allocation and applications.
- **คำอธิบายรูป:** ภายในห้องพักตัวอย่างหอพักนักศึกษาชาย / *Inside a sample room in the Male Student Dormitory* · [ลิงก์รูป](https://emjdgsxsvyzokqqkdyxe.supabase.co/storage/v1/object/public/tour-panoramas/bootstrap-v1/temp-male-dormitory-1-ex-room-inside.jpg?v=20260805-redacted)

![ภายในห้องพักตัวอย่างหอพักนักศึกษาชาย](https://emjdgsxsvyzokqqkdyxe.supabase.co/storage/v1/object/public/tour-panoramas/bootstrap-v1/temp-male-dormitory-1-ex-room-inside.jpg?v=20260805-redacted)

### 7. หอพักนักศึกษาหญิง 1

`Hotspot ID: female-dormitory-1-info` · [เปิดฉากหอหญิง 1](https://360-viewpoint-university-servey-new.vercel.app/?scene=femaleDormitory1)

- **ไทย:** ภาพตัวอย่างถ่ายภายในหอพักนักศึกษาหญิง อาคาร 1 ช่วยให้เห็นการจัดวางเตียงและตู้ภายในห้องตัวอย่าง รูปนี้ไม่ใช่ห้องของอาคาร 2 และไม่ใช่การรับรองว่าห้องทุกห้องจัดเหมือนกัน
- **English:** This photo is of a sample room in Female Student Dormitory 1, showing how beds and lockers are arranged in that room. It does not show Dormitory 2 or guarantee an identical layout in every room.
- **คำอธิบายรูป:** เตียงและตู้ในห้องพักตัวอย่างหอพักนักศึกษาหญิง 1 / *Beds and lockers in a sample room in Female Student Dormitory 1* · **URL ใน Admin:** `/mainimages/temp-female-dormitory-1-ex-room-inside.jpg?v=20260805-redacted`

![ภายในห้องพักตัวอย่างหอพักนักศึกษาหญิง 1](../public/mainimages/temp-female-dormitory-1-ex-room-inside.jpg)

### 8. หอพักนักศึกษาหญิง 2

`Hotspot ID: female-dormitory-2-info` · [เปิดฉากหอหญิง 2](https://360-viewpoint-university-servey-new.vercel.app/?scene=femaleDormitory2)

- **ไทย:** ภาพตัวอย่างถ่ายภายในหอพักนักศึกษาหญิง อาคาร 2 แสดงการจัดพื้นที่เตียง โต๊ะ และตู้ภายในห้องที่สำรวจ ควรสอบถามหอพักโดยตรงหากต้องการรายละเอียดอุปกรณ์ของห้องที่จะเข้าพัก
- **English:** The sample from Female Student Dormitory 2 shows the bed, desk, and locker layout of the room photographed. Contact the dormitory for the equipment provided in your assigned room.
- **คำอธิบายรูป:** ภายในห้องพักตัวอย่างหอพักนักศึกษาหญิง 2 / *Inside a sample room in Female Student Dormitory 2* · **URL ใน Admin:** `/mainimages/temp-female-dormitory-2-ex-room1.jpg?v=20260805-redacted`

![ภายในห้องพักตัวอย่างหอพักนักศึกษาหญิง 2](../public/mainimages/temp-female-dormitory-2-ex-room1.jpg)

## จุดที่ยังไม่เพิ่มรูปหรือแก้ไขในรอบนี้

- จุด Info ที่จอดรถของหอพักเป็นคนละปุ่มกับปุ่มข้อมูลอาคาร จึงไม่ได้ใส่รูปห้องพักลงในปุ่มที่จอดรถ
- จุดข้อมูลชั้น 5–6 ของอาคารสิรินธรมีภาพบันไดจากฉากชั้น 4 อยู่เดิม ยังไม่ได้เพิ่มรูปแทนชั้น 5 หรือ 6 เพราะไม่พบภาพของพื้นที่ที่ยืนยันได้ในชุดที่ตรวจ
- จุดจอดรถอื่นและข้อมูลเวลาเดินรถไม่แก้ในชุดนี้ ไม่ใช้รูปจากคนละลานและไม่เพิ่มจำนวนที่จอด เวลาให้บริการ หรือเงื่อนไขที่ยังตรวจสอบไม่ได้
