# ผู้จัดการบัญชีและการโอนไฟล์เดิมบน ITI

เป้าหมาย Production: `s6706021410401@email.kmutnb.ac.th` เป็นผู้จัดการบัญชีคนเดียว, `supakornit01@gmail.com` ยังเป็น Admin ทั่วไป และลบเฉพาะ `supakorniti@gmail.com` หลังโอนไฟล์ของสองบัญชีต้นทางและตรวจครบแล้ว ข้อมูลและประวัติเดิมไม่ถูกเปลี่ยนผู้สร้าง การลบ Auth อาจทำให้ช่องผู้สร้างเดิมว่าง แต่ไม่ลบรายการเนื้อหาหรือประวัติ

สำหรับการเปลี่ยนผู้จัดการที่ตั้งไว้แล้ว ใช้ [วิธีส่งมอบหรือกู้คืนฉุกเฉิน](admin-manager-succession.md) ไม่รัน SQL ตั้งผู้จัดการครั้งแรกเพื่อเปลี่ยนคน

## 1. ตั้งผู้จัดการบัญชี

1. ใช้ Supabase Local หรือ Staging ที่แยกจาก Production และบัญชีทดสอบก่อน ตรวจว่าโปรเจกต์และ Storage ไม่อ้างเว็บจริง ใช้ Migration `202612240003` สำหรับอ่านรายการไฟล์ และ `202612240004` สำหรับสิทธิ์ผู้จัดการ รัน Migration ใหม่ตามลำดับ อย่านำ Migration เก่าที่แก้ฟังก์ชันจัดการบัญชีกลับมารันทับหลัง `202612240004`
2. บน Staging เปิด SQL Editor ด้วยสิทธิ์ผู้ดูแลฐานข้อมูลและใช้ตัวอย่างด้านล่าง โดยแทน UUID และอีเมลปลายทางเป็นบัญชีทดสอบที่ตรงกับ `Authentication → Users` หลังทดสอบแล้ว สำหรับโปรเจกต์ ITI Production `emjdgsxsvyzokqqkdyxe` ใช้ [SQL ตั้งผู้จัดการบัญชี ITI](../supabase/ops/bind-iti-account-manager.sql) ได้เลย ไฟล์จะหา UUID จากอีเมลมหาวิทยาลัยเฉพาะเมื่อตรงกับ Admin ที่ยังใช้งานได้และยืนยันอีเมลแล้ว และหยุดหากฐานผูกผู้จัดการกับบัญชีอื่นอยู่ ควรได้ `is_account_manager = true` ก่อนโหลด `/admin/users` ใหม่

```sql
begin;
select pg_advisory_xact_lock(hashtext('fitm-admin-account-management'));
do $$
declare
  expected_id constant uuid := '00000000-0000-0000-0000-000000000000';
  expected_email constant text := 's6706021410401@email.kmutnb.ac.th';
begin
  if not exists (select 1 from auth.users u join public.admin_profiles p on p.user_id = u.id
    where u.id = expected_id and lower(u.email) = lower(expected_email) and u.email_confirmed_at is not null
      and u.deleted_at is null and (u.banned_until is null or u.banned_until <= now()) and p.role = 'admin') then
    raise exception 'Account does not match an active, verified Admin';
  end if;
  if exists (select 1 from cms_private.account_manager where user_id <> expected_id) then
    raise exception 'A different account manager is already configured';
  end if;
  insert into cms_private.account_manager(user_id) values (expected_id) on conflict (singleton) do nothing;
end $$;
commit;
```

3. ทดสอบว่า Admin ทั่วไปยังแก้ไขทัวร์ได้ แต่กดอนุมัติ/ปฏิเสธ/ถอน/คืน/ลบไม่ได้ ผู้จัดการเห็นปุ่มแต่จัดการบัญชีตัวเองไม่ได้ เมื่อผ่านแล้วจึงลง Migration บน Supabase ของ ITI, ตั้ง UUID จริง, Deploy แอป แล้วเปลี่ยน `.env.local` บน ITI เป็น `ADMIN_REGISTRATION_ORIGIN=https://viewpoint.202.44.47.45.nip.io` และรีสตาร์ต `viewpoint-tour.service` เท่านั้น คงการจำกัดเครือข่ายที่ Apache และไม่เปลี่ยนค่า Vercel ถ้าใช้ฐานเดียวกัน กติกาฐานข้อมูลชุดนี้จะมีผลกับทั้งสองเว็บ

## 2. สำรองและทดสอบโอนไฟล์ โดยยังไม่ลบบัญชี

เครื่องมือโอนมีสามคำสั่ง `backup`, `transfer`, `verify` ไม่สร้าง URL ใหม่ ไม่ลบไฟล์ และไม่ลบบัญชี `backup` กับ `verify` อ่านจาก Supabase อย่างเดียว ผลสำรองให้เก็บในโฟลเดอร์ส่วนตัวที่เข้ารหัสหรือจำกัดสิทธิ์และอยู่นอก Git ห้ามส่งคีย์ รหัสผ่าน หรือไฟล์ `.env` ในแชต

ตั้ง Environment ของเทอร์มินัลส่วนตัวหรือใช้ `node --env-file=<ไฟล์ส่วนตัว>` โดยระบุ `NEXT_PUBLIC_SUPABASE_URL`, `NEXT_PUBLIC_SUPABASE_PUBLISHABLE_KEY`, `SUPABASE_SERVICE_ROLE_KEY`, `HANDOVER_EXPECTED_ORIGIN` (Supabase URL แบบไม่ปิดท้ายด้วย `/`), `HANDOVER_ENVIRONMENT=staging` หรือ `production`, `HANDOVER_MANAGER_ID` และ `HANDOVER_SOURCE_IDS` (UUID ต้นทางสองรายการคั่นด้วยจุลภาค) เครื่องมือ Production จะเช็กทั้งสามอีเมลตรงกับเป้าหมาย และอนุญาต `transfer` หลังผู้ดำเนินการทดสอบ Staging ทั้งรูปเนื้อหาและ Panorama แล้วจึงตั้ง `HANDOVER_STAGING_VERIFIED=yes`

```bash
node scripts/handover-account-storage.mjs backup /absolute/private-backups
node scripts/handover-account-storage.mjs transfer /absolute/private-backups/fitm-handover-XXXXXX/manifest.json <object-uuid>
node scripts/handover-account-storage.mjs verify /absolute/private-backups/fitm-handover-XXXXXX/manifest.json
```

- ใช้ UUID และ path จาก manifest เท่านั้น `transfer` ทำทีละไฟล์และถามรหัสผ่านของผู้รับแบบไม่แสดงตัวอักษร ทดสอบการโอนรูปเก่าที่ต้นทางเป็นเจ้าของจริงทั้งสอง bucket ก่อน และใช้ข้อมูลทดสอบที่ไม่ซ้ำชื่อบน Staging
- Panorama ต้องเปิดสิทธิ์ชั่วคราวสำหรับ **path เดียว** ก่อน `transfer` (รูป `content-media` ใช้สิทธิ์อัปเดตเดิม) ใช้ SQL Editor ของโปรเจกต์ที่กำลังทดสอบ ใส่ path จาก manifest และตรวจให้ตรงทุกตัวอักษร

```sql
insert into cms_private.panorama_handover(path, manager_id, expires_at)
select 'EXACT-PATH-FROM-MANIFEST', user_id, now() + interval '10 minutes'
from cms_private.account_manager where singleton
on conflict (path) do update set manager_id = excluded.manager_id, expires_at = excluded.expires_at;
```

ปิดสิทธิ์ path เดิมทันทีทั้งเมื่อสำเร็จและเมื่อเกิดข้อผิดพลาด:

```sql
delete from cms_private.panorama_handover where path = 'EXACT-PATH-FROM-MANIFEST';
```

- หยุดแก้ไฟล์ชุดนี้ระหว่างโอน เครื่องมือจะหยุดเมื่อเจอ bucket ที่บัญชีเป็นเจ้าของ, ไฟล์มีหลายเวอร์ชันหรือเกินขอบเขตที่ตรวจได้, หรือไฟล์เปลี่ยนหลังสำรอง การอัปเดตผ่าน Storage API อาจเปลี่ยนเวลาปรับปรุงหรือเวอร์ชันภายใน; เครื่องมือไม่ยอมให้ Object ID, URL, ไบต์, ค่าแคช, MIME หรือชื่อที่แสดงเปลี่ยน หากตรวจไม่ผ่าน ห้ามลบบัญชีหรือทำซ้ำโดยไม่ตรวจสภาพปัจจุบัน ใช้สำเนาเดิมเพื่อกู้ไฟล์ผ่าน Storage API เท่านั้น
- หลัง `verify` ยืนยันว่าไม่เหลือไฟล์หรือ bucket ในชื่อบัญชีต้นทางทั้งสอง ให้เปิดหน้าทัวร์ Public และ Draft Preview และตรวจไฟล์เดิมใน Revision ที่ทดสอบ ตรวจด้วยว่าการอัปโหลดใหม่จาก Admin ทั่วไปไม่ได้สร้างความเป็นเจ้าของในชื่อบัญชีนั้น

## 3. ลบเฉพาะบัญชีทดลอง

ผ่านเงื่อนไขข้างต้นแล้ว ให้ล็อกอินด้วยบัญชีมหาวิทยาลัย เปิด `/admin/users` และยืนยันว่า `supakorniti@gmail.com` อยู่ในกลุ่มถูกถอนสิทธิ์และไม่เหลือไฟล์ จากนั้นใช้ปุ่ม **ลบบัญชีถาวร** พิมพ์อีเมลนี้ให้ตรงและกรอกรหัสผ่านบัญชีมหาวิทยาลัย ห้ามกดลบ `supakornit01@gmail.com` ตรวจว่าบัญชีทดลองหายจาก Auth บัญชี Admin ทั่วไปยังทำงาน และไฟล์ตัวอย่างยังเปิดได้ ถ้าพบปัญหาก่อนกดลบ ให้คงสถานะถอนสิทธิ์และเก็บสำเนาไว้ การลบ Auth ถาวรไม่ใช่ขั้นตอนย้อนกลับได้

อ้างอิง: [Storage update](https://supabase.com/docs/reference/javascript/storage-from-update) · [Storage ownership](https://supabase.com/docs/guides/storage/security/ownership) · [Storage schema](https://supabase.com/docs/guides/storage/schema/design)
