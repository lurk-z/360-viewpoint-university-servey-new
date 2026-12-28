# KMUTNB Prachinburi Virtual Tour

## สถานะระบบปัจจุบัน

- ทัวร์เริ่มต้น 135 ฉาก, 305 ลูกศรนำทาง และ 36 ปุ่ม Info ใช้แผนที่ `/mainimages/map/mainmap1.png` ขนาด 1096×583
- ข้อมูลเริ่มต้น 4 คณะและ 35 หลักสูตร จัดการฉบับร่าง/เผยแพร่ผ่าน Admin
- `src/tour-data.ts` เป็นแหล่งหลักของลูกศรนำทางและเป็น Emergency fallback; ฉาก รูป Info และพิกัดส่วนอื่นจัดการจาก `/admin/tour`
- Panorama เดินชม 135 ฉากที่มากับโปรเจกต์ยังอยู่ใน `public/mainimages`; ภาพใหม่หลังจากนี้อัปโหลดไป Supabase bucket `tour-panoramas`
- เมนูสื่อภายในอาคารมี Panorama ตัวอย่าง 19 รูปและผังหอพัก 13 รูป ซึ่งโหลดเมื่อเปิดดูและไม่ถูกนับเป็นฉากเดิน
- หน้า Public โหลดโครงสร้าง Published จาก `/api/tour-structure` และกลับไปใช้ข้อมูลในโค้ดอัตโนมัติเมื่อฐานข้อมูลไม่พร้อม
- Admin มีประวัติ/กู้คืน สำรอง JSON รายงาน CSV นำเข้าเป็น Draft สถานะระบบ และ Visual Tour Editor

เปิดโปรเจกต์บน Windows โดยดับเบิลคลิก `start-tour.bat` และปิดด้วย `stop-tour.bat` หรือใช้ `npm run dev` / `Ctrl+C` ตามปกติ ตรวจความพร้อมทั้งเครื่องด้วย `npm run doctor`

คู่มือสำหรับผู้ดูแลที่ไม่เขียนโค้ด รวมขั้นตอนเพิ่มปุ่ม Info อยู่ที่หน้า `/admin/help` และ [docs/admin-user-guide.md](docs/admin-user-guide.md)

เว็บไซต์ Virtual Open House แบบ 360° สำหรับมหาวิทยาลัยเทคโนโลยีพระจอมเกล้าพระนครเหนือ วิทยาเขตปราจีนบุรี

โปรเจกต์ถูก migrate จาก Vite/Vanilla TypeScript เป็น Next.js App Router เพื่อรองรับการเพิ่มหลายทัวร์, หน้า admin, API, authentication และข้อมูลจากฐานข้อมูลในอนาคต โดยยังคง Photo Sphere Viewer และข้อมูลฉากเดิมไว้

## Stack

- Next.js 16 + React 19 + TypeScript
- Tailwind CSS 4 สำหรับ utility pipeline และ design system
- Photo Sphere Viewer 5 พร้อม Virtual Tour, Markers, Autorotate และ Equirectangular Adapter สำหรับภาพต้นฉบับไฟล์เดียว
- Leaflet 1.9 แบบ `CRS.Simple` สำหรับแผนที่ภาพที่ซูม ลาก และเลือกฉากได้
- Zustand สำหรับ shared client state ของ locale, scene, loading และ viewer controls
- Vitest สำหรับ scene graph และ localization tests
- Supabase PostgreSQL, Auth, Storage และ RLS สำหรับระบบจัดการเนื้อหา
- Gemini สำหรับ AI ถามตอบจากข้อมูลที่เผยแพร่แล้วเท่านั้น
- Playwright สำหรับตรวจ responsive ของ Public, Chat และ Admin
- Next Route Handler ที่ `/api/health` เป็น backend boundary เริ่มต้น
- Custom service worker แบบ network-first สำหรับหน้าเว็บ และ cache panorama เมื่อเปิดใช้งาน
- Vercel สำหรับ deployment

Viewer ถูกแยกเป็น Client Component เพราะต้องใช้ WebGL, DOM และ browser APIs ส่วน layout และ metadata อยู่ใน App Router

## เริ่มใช้งาน

ต้องใช้ Node.js 20.19 ขึ้นไป

```bash
npm install
npm run dev
```

เปิด `http://127.0.0.1:3000`

### เปิดและปิด Development Server บน Windows

- เปิดโปรเจกต์ด้วย `npm run dev` และเปิด `http://localhost:3000`
- ปิด Server จาก Terminal เดิมด้วย `Ctrl+C` แล้วกด `Y` หาก Command Prompt ขอให้ยืนยัน
- หากปิด Terminal เดิมไปแล้ว ให้หา PID ที่ใช้พอร์ต 3000 แล้วหยุดเฉพาะ Process นั้น:

```cmd
netstat -ano | findstr :3000
taskkill /PID ใส่-PID-ที่พบ /T /F
```

- หลัง Restart Server ให้กด `Ctrl+F5` เพื่อไม่ใช้ JavaScript ของ Turbopack ที่ค้างจาก Process เดิม
- เปิดจากมือถือด้วย `http://IP-ของคอมพิวเตอร์:3000` โดยดู IP จาก `ipconfig` และให้อุปกรณ์อยู่ใน Wi-Fi เดียวกัน
- ห้ามรัน `npm run dev` ซ้ำขณะที่ Server เดิมยังทำงาน เพราะจะเกิด `EADDRINUSE`

สำหรับ production:

```bash
npm run build
npm run start
```

`start-tour.bat` จะเปิด Next.js development server หรือ production server จาก `.next/` ที่ `127.0.0.1:8360`

## คำสั่งสำคัญ

```bash
npm run dev          # Next.js development server + HMR
npm run typecheck    # TypeScript strict check
npm test             # scene graph / localization tests
npm run check:workers # ตรวจ syntax ของ service worker
npm run build        # Next.js production build
npm run start        # serve production build on port 8360
npm run check        # typecheck + tests + legacy syntax + build
```

## โครงสร้าง

```text
app/layout.tsx              metadata, viewport และ global styles
app/page.tsx                หน้าแรกของ App Router
app/api/health/route.ts     backend/API boundary สำหรับ health check
app/api/tour-assets/route.ts รายชื่อ panorama จาก media object
components/TourApp.tsx      React UI, dialogs, persistent map และ controls
components/TourViewer.tsx   Client Component ที่สร้าง Photo Sphere Viewer
components/TourMap.tsx      Client Component ที่สร้างแผนที่ Leaflet
components/ModalDialog.tsx  accessible native dialog wrapper
src/tour-data.ts            source of truth ของลูกศรนำทางและ fallback ของโครงสร้างทัวร์
src/tour-supplemental-media.ts manifest ของ Panorama ตัวอย่างและผังอาคาร
src/i18n.ts                 ข้อความ UI ภาษาไทย/อังกฤษ
src/stores/tour-store.ts    Zustand store สำหรับ shared client state
src/styles.css              Photo Sphere Viewer styles และ design system
public/mainimages/          panorama ต้นฉบับของฉากเดิน สื่อประกอบ และโฟลเดอร์ map
public/sw.js                offline cache strategy
360-tour-offline.html       legacy single-file compatibility artifact
```

## เพิ่มฉากและปุ่ม Info

งานทั่วไปทำจากหน้า Admin:

1. เพิ่มฉากที่ `/admin/tour` อัปโหลด JPEG/WebP อัตราส่วน 2:1 ตั้งชื่อ มุมเริ่มต้น และพิกัดบนแผนที่ แล้วบันทึกเป็น Draft
2. ในฉากต้นทางกด “เพิ่มลูกศร” เลือกปลายทาง แล้วคลิกตำแหน่งบนภาพ ทำทางย้อนกลับจากฉากปลายทางด้วย บันทึกและทดลองจาก “ดูฉบับร่าง” ก่อนให้ Admin เผยแพร่
3. เพิ่มปุ่ม Info โดยเลือกฉาก กด “เพิ่มปุ่ม Info” แล้วคลิกตำแหน่งบนภาพ
4. กดบันทึกโครงสร้างฉบับร่าง ระบบจะสร้างรายการรอกรอกใน `/admin/places`
5. กรอกข้อมูลไทย–อังกฤษ รูป และแหล่งข้อมูล จากนั้นเผยแพร่เนื้อหา Info และเผยแพร่โครงสร้างทัวร์

ตำแหน่ง Info มาจาก Visual Tour Editor ส่วนข้อความและรูปในหน้าต่าง Info มาจาก “สถานที่สำคัญ” จึงต้องเผยแพร่ทั้งสองส่วน ดูขั้นตอนละเอียดและวิธีตรวจเมื่อ Info ไม่แสดงได้ที่ [คู่มือผู้ดูแล](docs/admin-user-guide.md#เพิ่มปุ่ม-info-ใหม่)

## Offline และ privacy

Service worker ทำงานเฉพาะ production โดย precache หน้าเริ่มต้น, manifest, icon และแผนที่ เมื่อผู้ใช้เปิดฉาก ระบบจะ cache panorama ต้นฉบับหนึ่งไฟล์ของฉากนั้นเบื้องหลัง ฉากที่เคยเปิดจึงหมุนดูได้ครบแบบออฟไลน์ ขณะ development ระบบจะถอน service worker และล้าง cache เก่าของโปรเจกต์เพื่อให้ refresh แล้วเห็นข้อมูลมุมล่าสุดทันที การเปิดผ่าน `file://` ไม่รองรับเพราะ WebGL, ES modules และ service worker ต้องใช้ HTTP origin

เว็บไซต์ไม่มี marketing cookies หรือการติดตามรายบุคคล ระบบสถิติเก็บเพียงวันที่และยอดเข้าชมรวม โดยไม่นำ IP, user agent, session ID หรือข้อความสนทนาไปเก็บในฐานข้อมูล ภาพ panorama ถูก serve จาก repository ส่วนรูปเนื้อหาที่ Admin อัปโหลดจะมาจาก Supabase Storage

## Supabase, Admin และ AI

1. คัดลอก `.env.example` เป็น `.env.local` แล้วใส่ค่าของ Supabase และ Gemini โดยเก็บ `SUPABASE_SERVICE_ROLE_KEY` กับ `GEMINI_API_KEY` ไว้ฝั่งเซิร์ฟเวอร์เท่านั้น
2. เปิด Supabase SQL Editor แล้วรัน `supabase/migrations/202608070001_cms.sql`
3. สร้างผู้ใช้คนแรกใน Supabase Auth แล้วเพิ่ม UUID ของผู้ใช้นั้นเป็น role `admin` ตามคำสั่งตัวอย่างท้าย migration
4. รัน migration `supabase/migrations/202608070002_linked_faculty_content.sql` สำหรับโปรเจกต์ที่เคยติดตั้ง CMS รุ่นแรกแล้ว
5. สำหรับการติดตั้งฐานข้อมูลว่างครั้งแรกเท่านั้น ให้รัน `npm run seed:cms` เพื่อเติมข้อมูลเริ่มต้นแบบไม่เขียนทับข้อมูลที่มีอยู่แล้ว ไม่ต้องรันคำสั่งนี้เมื่อเพิ่ม Info หรือแก้ข้อมูลประจำวัน
6. เข้า `/admin/login` เพื่อจัดการคณะ หลักสูตร กิจกรรม สถานที่สำคัญ รูปภาพ บัญชี และสถิติ

ตัวแปรสภาพแวดล้อมที่ต้องใช้:

```dotenv
NEXT_PUBLIC_SUPABASE_URL=https://your-project.supabase.co
NEXT_PUBLIC_SUPABASE_PUBLISHABLE_KEY=your-publishable-key
SUPABASE_SERVICE_ROLE_KEY=your-service-role-key
GEMINI_API_KEY=your-gemini-api-key
GEMINI_MODEL=gemini-3.5-flash-lite
GEMINI_DAILY_LIMIT=200
GEMINI_MINUTE_LIMIT=10
```

Migration ต้องรันตามลำดับใน Supabase SQL Editor:

1. `202608070001_cms.sql`
2. `202608070002_linked_faculty_content.sql`
3. `202608240001_ai_rate_limits_and_metrics.sql`
4. `202608290001_admin_workflow_and_tour_structure.sql`
5. `202612010001_service_role_data_api_grants.sql`
6. `202612230001_admin_access_requests.sql`
7. [`202612240001_content_media_names.sql`](supabase/migrations/202612240001_content_media_names.sql) — เก็บชื่อไฟล์เดิมและชื่อแสดงผลของรูปใน Media โดยไม่เปลี่ยน URL เดิม
8. [`202612240002_admin_account_management.sql`](supabase/migrations/202612240002_admin_account_management.sql) — ถอนและคืนสิทธิ์ Admin รวมถึงลบบัญชีถาวรโดยคงเนื้อหาและประวัติ
9. [`202612240003_account_storage_inventory.sql`](supabase/migrations/202612240003_account_storage_inventory.sql) — เพิ่มรายการไฟล์และคลังที่บัญชีเป็นเจ้าของแบบอ่านอย่างเดียว
9. [`202612240003_account_storage_inventory.sql`](supabase/migrations/202612240003_account_storage_inventory.sql) — เพิ่มรายการไฟล์และคลังที่บัญชีเป็นเจ้าของแบบอ่านอย่างเดียว

หลัง Migration ลำดับที่ 4 ให้เปิด `/admin/system` แล้วกด “นำโครงสร้างเริ่มต้นเข้า Visual Tour Editor” หนึ่งครั้ง ระบบเป็น idempotent และไม่เขียนทับโครงการที่มีอยู่แล้ว

ก่อนเปิดใช้การบันทึกชื่อรูป ให้ทดสอบ Migration ลำดับที่ 7 บน Local หรือ Supabase Staging แยกก่อน หากข้อความในหน้า Media แจ้งว่ายังอ่านชื่อที่บันทึกไว้ไม่ได้ ให้ตรวจว่า Migration นี้อยู่ในโปรเจกต์ Supabase ที่เว็บกำลังเชื่อมต่อ รูปเดิมและ URL ยังใช้ได้แม้ระบบยังอ่านชื่อที่บันทึกไว้ไม่ได้

ใช้สิทธิ์ **Admin** สำหรับจัดการเนื้อหาและทัวร์ โดยมีผู้จัดการบัญชีที่กำหนดไว้เพียงหนึ่ง UUID การยืนยันอีเมลไม่ให้สิทธิ์จนกว่าผู้จัดการบัญชีอนุมัติในเมนู **ผู้ใช้งาน** Migration ไม่ลบบัญชี Supabase เจ้าของบัญชี Editor เดิมต้องเข้าสู่ระบบแล้วส่งคำขอเอง

### ขนาดไฟล์ใน Supabase Storage

ก่อนนำเวอร์ชันที่รองรับรูป 15 MB ไปใช้งาน เปิด Supabase Dashboard ของโปรเจกต์ที่เว็บไซต์เชื่อมอยู่ ไปที่ **Storage → Buckets → content-media → Edit bucket** แล้วตั้งขนาดสูงสุดเป็น **15 MB (15,728,640 ไบต์)** โดยคงสถานะการเข้าถึงและชนิดไฟล์เดิมไว้ การตั้งค่านี้ไม่ต้องสร้าง Bucket ใหม่

ตรวจ **Storage Settings → Global file size limit** ให้รองรับทั้งสอง Bucket (อย่างน้อย **20 MB** หากใช้ Panorama) และคงขีดจำกัดของ `tour-panoramas` ไว้ที่ 20 MB หากขีดจำกัดรวมเดิมเพียงพอแล้วไม่ต้องเปลี่ยน [เอกสาร Supabase เรื่องขีดจำกัดการอัปโหลด](https://supabase.com/docs/guides/storage/uploads/file-limits)

### เปิดระบบสมัคร Admin

1. ใช้ Supabase แยกสำหรับทดสอบก่อน สำรองข้อมูลสิทธิ์ ตรวจว่าบัญชี Admin เดิมเข้าได้ แล้วรัน Migration ลำดับที่ 5 หากยังไม่ได้ใช้ และลำดับที่ 6 บนฐานที่ตั้งใจ
2. ใน Supabase Authentication เปิด Email Signups และ **Confirm email** เปลี่ยนเทมเพลต **Confirm signup** ให้แสดงรหัส `{{ .Token }}` แทนลิงก์ยืนยัน เช่น `<p>รหัสยืนยัน: {{ .Token }}</p>` และกำหนด SMTP สำหรับส่งถึงผู้สมัครนอกทีม ห้ามปิด Confirm email เพื่อข้ามการตรวจ
3. ตั้ง URL จริงผ่าน HTTPS เช่น `ADMIN_REGISTRATION_ORIGIN=https://tour.example.ac.th` จากนั้นตั้ง `ADMIN_REGISTRATION_ENABLED=true` ระบบอนุญาต HTTP เฉพาะ loopback ในโหมด development เช่น `http://localhost:3000` ถ้าใช้ Apache ให้ส่ง Host และโปรโตคอลจริงไปยังแอป และเขียนทับ forwarded headers ที่ผู้ใช้ส่งเอง
4. ทดสอบบน Staging ด้วย Gmail หรืออีเมลมหาวิทยาลัยที่ควบคุมเอง: รับรหัส → ยืนยัน → เห็นสถานะรอ → เข้า CMS หรืออัปโหลดไฟล์ไม่ได้ → ผู้จัดการบัญชีอนุมัติ → จัดการเนื้อหาและทัวร์ได้ ตรวจผลใน **ประวัติระบบ** หากต้องปิดรับชั่วคราวให้ใช้ `ADMIN_REGISTRATION_ENABLED=false` โดย Admin ที่อนุมัติแล้วเข้าสู่ระบบได้ตามเดิม

บน Vercel ให้ตรวจ branch และ commit ที่ Production ใช้งานจริง ตั้งค่าใน Environment **Production** โดยใช้โดเมน HTTPS ที่ผู้สมัครเปิดเป็น `ADMIN_REGISTRATION_ORIGIN` (ไม่ใช่ URL Preview) แล้วสร้าง Deployment ใหม่เพื่อให้รับค่าใหม่ เมื่อใช้เวอร์ชันนี้ หน้า `/admin/login` จะเห็นลิงก์ **สมัครเป็นผู้ดูแล** แม้ปิดรับ หากเปิด `/admin/register` แล้วขึ้นว่าไม่เปิดรับ ให้ตรวจ Production Environment, โดเมน และ Migration ก่อนลองส่งรหัส ไม่ต้องลดการตรวจสิทธิ์เพื่อเปิดฟอร์ม

สำหรับ ITI Server ให้ใช้ [ขั้นตอนเปิดหน้าสมัครผ่าน HTTPS บน Apache](docs/iti-admin-registration.md) และแม่แบบ Virtual Host เฉพาะ Viewpoint ไม่ต้องแก้ค่า Vercel

### กู้รหัสผ่านและจัดการบัญชี

- ทั้ง `/admin/forgot-password` และ `/admin/change-password` ใช้รหัส 6 หลักจากเทมเพลต **Reset password** ดู [เทมเพลตอีเมลและวิธีตั้งค่า](docs/admin-password-email.md) ไม่ต้องแก้ **Confirm signup** เดิม ตรวจ SMTP และทดสอบอีเมลที่ควบคุมเองใน Staging ก่อนใช้จริง
- ใช้ `ADMIN_REGISTRATION_ORIGIN` เป็นโดเมนที่อนุญาตสำหรับกู้รหัส เปลี่ยนรหัส และจัดการบัญชีด้วย การปิด `ADMIN_REGISTRATION_ENABLED` ปิดเฉพาะการสมัครและยื่นคำขอใหม่ ไม่ปิดการกู้รหัสหรือการอนุมัติคำขอที่มีอยู่
- ทดสอบ Migration ลำดับที่ 8 ในฐานแยกก่อนเปิดจัดการบัญชี การลบถาวรทำได้กับบัญชีใน CMS ที่ไม่มีสิทธิ์ Admin และไม่ได้เป็นเจ้าของไฟล์หรือ bucket ใน Supabase Storage เท่านั้น ระบบตรวจสิทธิ์ รหัสผ่านผู้ดำเนินการและอีเมลเป้าหมายก่อนลบ โดยไม่ย้ายหรือลบรูป
- หลัง Migration ลำดับที่ 9 เปิด **ผู้ใช้งาน → ตรวจไฟล์ที่บัญชีเป็นเจ้าของ** เพื่อตรวจรายการที่ขวางการลบ การอัปโหลดใหม่ใช้สิทธิ์ที่เซิร์ฟเวอร์ออกให้และเก็บผู้ดำเนินการแยก ไม่เปลี่ยนเจ้าของไฟล์เก่า ดู [แนวทางตรวจ Storage ก่อนลบบัญชี](docs/admin-storage-ownership.md)
- Migration `202612240004` จำกัดการอนุมัติ ปฏิเสธ ถอน/คืนสิทธิ์ และลบบัญชีให้กับ UUID ผู้จัดการบัญชีคนเดียว ดู [วิธีตั้งสิทธิ์และโอนไฟล์บน ITI](docs/iti-account-manager-and-handover.md) ก่อนเปลี่ยนโดเมนที่อนุญาต
- หลัง Migration ลำดับที่ 9 เปิด **ผู้ใช้งาน → ตรวจไฟล์ที่บัญชีเป็นเจ้าของ** เพื่อตรวจรายการที่ขวางการลบ การอัปโหลดใหม่ใช้สิทธิ์ที่เซิร์ฟเวอร์ออกให้และเก็บผู้ดำเนินการแยก ไม่เปลี่ยนเจ้าของไฟล์เก่า ดู [แนวทางตรวจ Storage ก่อนลบบัญชี](docs/admin-storage-ownership.md)

### แก้ตำแหน่งลูกศรและนำฉากออกใน Admin

เลือกปุ่มบนภาพหรือจากรายการใน `/admin/tour` แล้วเปลี่ยนปลายทาง ทิศทาง หรือตำแหน่งได้จากปุ่ม “ย้ายบนภาพ” หากจะเก็บฉากเข้าคลัง ให้แก้หรือลบลูกศรที่ชี้เข้าฉากนั้นก่อน แล้วตรวจว่าฉากที่เหลือยังเดินไปถึง

Supabase เป็นแหล่งข้อมูลหลักของฉากและลูกศรทั้งใน localhost และเว็บจริง `src/tour-data.ts` ใช้เฉพาะข้อมูลเริ่มต้นและสำรองเมื่อฐานไม่พร้อม ฉากใหม่ไม่ต้องเพิ่มในโค้ด คำสั่งซิงก์โครงสร้าง ลูกศร และชื่อจากโค้ดถูกนำออกแล้ว ให้จัดการและเผยแพร่ผ่านหน้า Admin

ดู [การโหลดหน้า Virtual Tour และภาพพาโนรามาสำหรับมือถือ](docs/tour-performance.md) สำหรับการสร้างภาพขนาดเล็กและการทดสอบบนเครื่อง

Public page อ่านข้อมูลผ่าน `/api/content` และยังใช้ข้อมูลเดิมในโค้ดได้เมื่อ Supabase ไม่พร้อม Service worker ใช้ network-first และเก็บ snapshot ล่าสุดสำหรับ offline ส่วน AI และ Admin ต้องเชื่อมต่ออินเทอร์เน็ต

คำสั่งทดสอบ responsive แบบ browser:

```bash
npx playwright install chromium
npm run test:e2e
```

## ห้องพวงแสดและห้องตัวอย่างชั้น 4

- จากฉาก `fitmInterior1` (`temp-faculty-1.jpg`) กดลูกศรที่ประตูเพื่อเข้าห้องพวงแสด (`temp-puang-saed.jpg`) และกดลูกศรในห้องเพื่อกลับทางเดิม
- ในแผงข้อมูลฉากภายใน FITM เปิด **ห้องเรียนตัวอย่าง** เพื่อเลือกห้องเรียน **4-20 (120 ที่นั่ง)** หรือ **ห้องปฏิบัติการ 4-01A และ 4-01B** ซึ่งใช้ภาพตัวอย่างร่วมกันตามข้อมูลโครงการ
- เมื่ออยู่ชั้น 4 เมนูเลือกห้อง 4-20 ให้ก่อน รูปตัวอย่างโหลดเมื่อเปิดเมนูและไม่เพิ่มลงในเส้นทางเดิน

หากต้องเพิ่มห้องนี้ในอีกสภาพแวดล้อม ให้เพิ่มฉากและลูกศรไป–กลับผ่าน Admin แล้วตรวจในฉบับร่างก่อนเผยแพร่

## Legacy

`360-tour-offline.html` เก็บไว้เพื่อ compatibility เท่านั้น ไม่ใช่ source หลักของ Next.js และไม่ถูกใช้เป็นหน้า deploy หลัก

ก่อนส่งงานให้รัน:

```bash
npm run check
```
