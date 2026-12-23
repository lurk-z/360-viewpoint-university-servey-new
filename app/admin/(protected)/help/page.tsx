const quickSteps = [
  ['1', 'แก้เป็นฉบับร่าง', 'บันทึกได้หลายครั้งโดยหน้า Tour จริงยังไม่เปลี่ยน'],
  ['2', 'กรอกไทย–อังกฤษ', 'เติมรูปและชื่อแหล่งข้อมูล ระบบจะบอกช่องที่ยังขาด'],
  ['3', 'ตรวจตัวอย่าง', 'ตรวจข้อความ รูป ปุ่ม และฉากปลายทางก่อนเผยแพร่'],
  ['4', 'เผยแพร่', 'เฉพาะ Admin เท่านั้นที่เปลี่ยนข้อมูลซึ่งผู้ชมและ AI ใช้งาน'],
  ['5', 'เก็บเข้าคลัง', 'ซ่อนรายการโดยไม่ลบถาวรและนำกลับมาแก้ได้'],
  ['6', 'กู้คืนเวอร์ชัน', 'ข้อมูลที่กู้คืนจะเป็นฉบับร่างก่อนเสมอ']
] as const;

const adminMenus = [
  ['ภาพรวม', '/admin', 'ดูความพร้อมของระบบ งานที่ควรตรวจ และยอดเข้าชมรวม', 'Admin เท่านั้น'],
  ['คณะ', '/admin/faculties', 'แก้ข้อมูลประชาสัมพันธ์ของคณะ ไทย–อังกฤษ รูป และแหล่งอ้างอิง', 'Admin เท่านั้น'],
  ['หลักสูตร', '/admin/programs', 'แก้ระดับการศึกษา คุณสมบัติรับสมัคร ความสนใจ และแนวทางอาชีพที่ AI ใช้แนะนำ', 'Admin เท่านั้น'],
  ['กิจกรรม', '/admin/activities', 'แก้กิจกรรม วันที่ สถานที่ ฉากที่เกี่ยวข้อง และสถานะเผยแพร่', 'Admin เท่านั้น'],
  ['สถานที่สำคัญ', '/admin/places', 'แก้ข้อความ รูป และแหล่งอ้างอิงของปุ่ม Info', 'Admin เท่านั้น'],
  ['โครงสร้างทัวร์', '/admin/tour', 'จัดการฉาก Panorama มุมเริ่มต้น แผนที่ ลูกศร และตำแหน่ง Info', 'Admin เท่านั้น'],
  ['Media', '/admin/media', 'อัปโหลดและตรวจการใช้งานรูปของเนื้อหา โดยไม่ใช้แทน Panorama ของฉาก', 'Admin เท่านั้น'],
  ['สถานะระบบ', '/admin/system', 'ตรวจ Environment, Migration, Storage และโครงสร้างทัวร์', 'Admin เท่านั้น'],
  ['คู่มือ', '/admin/help', 'คู่มือ Admin และ VS Code ฉบับย่อในระบบ', 'Admin เท่านั้น'],
  ['สำรองข้อมูล', '/admin/backup', 'ส่งออก JSON/CSV และนำเข้าเป็นฉบับร่างอย่างปลอดภัย', 'Admin เท่านั้น'],
  ['ประวัติระบบ', '/admin/audit', 'ตรวจเวลา ชนิดงาน และรายการที่ถูกแก้ โดยไม่แสดง Secret', 'Admin เท่านั้น'],
  ['ผู้ใช้งาน', '/admin/users', 'อนุมัติหรือปฏิเสธคำขอ และดูรายชื่อ Admin', 'Admin เท่านั้น']
] as const;

const developerFiles = [
  ['src/tour-data.ts', 'ฉากและลูกศรสำหรับข้อมูลเริ่มต้นหรือกรณีสำรองเท่านั้น'],
  ['src/tour-supplemental-media.ts', 'Panorama ตัวอย่างและผังอาคารที่เปิดจากเมนูสื่อ ไม่ใช่ฉากเดิน'],
  ['src/tour-scene-titles.ts', 'รายการย้ายชื่อฉากเก่าเท่านั้น ฉากใหม่ที่ตั้งชื่อถูกต้องไม่ต้องเพิ่มในไฟล์นี้'],
  ['src/i18n.ts', 'ข้อความภาษาไทย–อังกฤษของส่วนติดต่อผู้ชม'],
  ['src/styles.css', 'รูปแบบหน้า Public Tour และ Viewer'],
  ['app/admin/admin.css', 'รูปแบบหน้า Admin รวมคู่มือนี้'],
  ['public/mainimages/', 'ไฟล์ Panorama และสื่อเดิมที่เก็บกับโปรเจกต์'],
  ['.env.local', 'ค่าเชื่อมต่อ Supabase/Gemini ห้าม Commit หรือส่งให้ผู้อื่น']
] as const;


export default function AdminHelpPage() {
  return (
    <section className="admin-page admin-page--help">
      <header className="admin-page__header">
        <div>
          <p>HELP CENTER</p>
          <h1>คู่มือผู้ดูแลและผู้พัฒนา</h1>
          <span>เพิ่มฉาก วางลูกศร และจัดการปุ่ม Info ผ่านหน้า Admin โดยไม่ต้องแก้โค้ด</span>
        </div>
      </header>

      <nav className="admin-help-shortcuts" aria-label="ทางลัดคู่มือ">
        <a href="#admin-overview">เมนู Admin</a>
        <a href="#info-guide">เพิ่มปุ่ม Info</a>
        <a href="#tour-guide">จัดการฉาก</a>
        <a href="#arrow-guide">จัดการลูกศร</a>
        <a href="#vscode-guide">ใช้ VS Code</a>
        <a href="/admin/system">ตรวจสถานะระบบ</a>
        <a href="/admin/backup">สำรองข้อมูล</a>
      </nav>

      <div className="admin-help-grid">
        {quickSteps.map(([number, title, description]) => (
          <article key={number}>
            <span>{number}</span>
            <h2>{title}</h2>
            <p>{description}</p>
          </article>
        ))}
      </div>

      <div className="admin-help-callout">
        <strong>จำง่าย ๆ: ปุ่ม Info มี 2 ส่วน</strong>
        <p>ตำแหน่งปุ่มจัดการใน “โครงสร้างทัวร์” ส่วนชื่อ รายละเอียด และรูปจัดการใน “สถานที่สำคัญ” ต้องเผยแพร่ทั้งสองส่วนจึงจะแสดงครบในหน้าเว็บจริง</p>
      </div>

      <section className="admin-guide-group" id="admin-overview">
        <header>
          <p>ADMIN WORKFLOW</p>
          <h2>เมนูและสถานะข้อมูลในระบบปัจจุบัน</h2>
        </header>
        <div className="admin-guide-table-wrap" role="region" tabIndex={0} aria-label="ตารางหน้าที่เมนู Admin เลื่อนแนวนอนได้">
          <table className="admin-guide-table">
            <thead><tr><th>เมนู</th><th>ใช้ทำอะไร</th><th>สิทธิ์</th></tr></thead>
            <tbody>{adminMenus.map(([label, href, description, role]) => (
              <tr key={href}><td><a href={href}>{label}</a></td><td>{description}</td><td>{role}</td></tr>
            ))}</tbody>
          </table>
        </div>
        <div className="admin-guide-status-grid">
          <article><strong>ฉบับร่าง (Draft)</strong><p>บันทึกแก้ไขได้หลายครั้ง ผู้ชมและ AI ยังไม่เห็นจนกว่าจะเผยแพร่</p></article>
          <article><strong>เผยแพร่แล้ว (Published)</strong><p>ข้อมูลที่ Public Tour และ AI ใช้งานจริง</p></article>
          <article><strong>เก็บเข้าคลัง (Archive)</strong><p>ซ่อนรายการโดยไม่ลบถาวร และยังเปิดกลับมาแก้หรือกู้คืนได้</p></article>
        </div>
      </section>

      <div className="admin-guide-sections">
        <details id="info-guide" open>
          <summary>เพิ่มปุ่ม Info ใหม่ทีละขั้นตอน</summary>
          <ol>
            <li>เปิด <a href="/admin/tour">โครงสร้างทัวร์</a> แล้วเลือกฉาก</li>
            <li>กด “เพิ่มปุ่ม Info” แล้วหมุนภาพและคลิกตำแหน่งที่ต้องการบนภาพ 360</li>
            <li>กด “บันทึกฉบับร่าง” ระบบจะสร้างรายการรอกรอกใน “สถานที่สำคัญ” ให้อัตโนมัติ</li>
            <li>เปิด <a href="/admin/places">สถานที่สำคัญ</a> ค้นด้วย Hotspot ID แล้วกรอกไทย อังกฤษ รูป และชื่อแหล่งข้อมูล</li>
            <li>บันทึกและตรวจตัวอย่าง จากนั้นให้ Admin เผยแพร่เนื้อหาสถานที่สำคัญ</li>
            <li>กลับมา “โครงสร้างทัวร์” แล้วให้ Admin กด “เผยแพร่โครงสร้างทัวร์”</li>
            <li>กด “ดูหน้าเว็บจริง” ของฉากและทดสอบปุ่มทั้งคอมพิวเตอร์และมือถือ</li>
          </ol>
          <div className="admin-guide-table-wrap" role="region" tabIndex={0} aria-label="ตารางสถานะปุ่ม Info เลื่อนแนวนอนได้">
            <table className="admin-guide-table">
              <thead><tr><th>สถานะที่เห็น</th><th>ความหมาย</th><th>สิ่งที่ต้องทำ</th></tr></thead>
              <tbody>
                <tr><td>ยังไม่บันทึก</td><td>ตำแหน่ง Info เปลี่ยนเฉพาะใน Browser</td><td>กดบันทึกฉบับร่าง</td></tr>
                <tr><td>บันทึกฉบับร่างแล้ว</td><td>Draft มีตำแหน่งนี้แล้ว แต่ Public อาจยังไม่มี</td><td>ตรวจ Draft Preview</td></tr>
                <tr><td>เผยแพร่โครงสร้างแล้ว</td><td>Public Tour มีปุ่ม Info แล้ว</td><td>ตรวจเนื้อหาในสถานที่สำคัญ</td></tr>
                <tr><td>เนื้อหาสถานที่เผยแพร่แล้ว</td><td>ชื่อ รายละเอียด รูป และอ้างอิงพร้อมให้ผู้ชมเปิด</td><td>ตรวจหน้าเว็บจริง</td></tr>
              </tbody>
            </table>
          </div>
          <p className="admin-guide-note">จัดรายละเอียดเป็นข้อได้ทั้งภาษาไทยและอังกฤษ: ขึ้นบรรทัดใหม่แล้วพิมพ์ <code>- </code> หรือ <code>•</code> นำหน้าข้อที่ต้องการ เช่น <code>- เปิดวันจันทร์–ศุกร์</code> ใช้ได้กับสถานที่สำคัญและคณะที่เชื่อมกับปุ่ม Info</p>
          <p className="admin-guide-note">ปุ่มขึ้นแต่ไม่มีข้อมูล = ตรวจการเผยแพร่ “สถานที่สำคัญ” · มีข้อมูลแต่ปุ่มไม่ขึ้น = ตรวจการเผยแพร่ “โครงสร้างทัวร์”</p>
        </details>

        <details>
          <summary>ย้ายหรือลบปุ่ม Info</summary>
          <ul>
            <li>เลือก Info ในฉาก กด “ย้ายบนภาพ” แล้วคลิกตำแหน่งใหม่ หรือปรับ yaw/pitch โดยตรง</li>
            <li>บันทึกฉบับร่างและเผยแพร่โครงสร้างทุกครั้งที่ต้องการให้หน้าเว็บจริงเปลี่ยน</li>
            <li>เมื่อลบปุ่มแล้ว เนื้อหาใน “สถานที่สำคัญ” ยังควรเก็บไว้ก่อน หากไม่ใช้แล้วให้เก็บเข้าคลังแทนการลบถาวร</li>
            <li>อย่าแก้ Info ใน <code>src/tour-data.ts</code> เป็นวิธีหลัก เพราะข้อมูลจาก Admin/Supabase มีลำดับความสำคัญกว่า</li>
          </ul>
        </details>

        <details>
          <summary>เพิ่มหรือแก้คณะ หลักสูตร กิจกรรม และสถานที่</summary>
          <ol>
            <li>เปิดหมวดที่ต้องการ แล้วเพิ่มรายการหรือเปิดรายการเดิม</li>
            <li>ทำตามขั้น ข้อมูลทั่วไป → ไทย → อังกฤษ → รูป/อ้างอิง → ตรวจและเผยแพร่</li>
            <li>หลักสูตรต้องตรวจระดับการศึกษา วุฒิที่รับสมัคร ความสนใจและแนวทางอาชีพ เพราะ AI ใช้ข้อมูลเหล่านี้จัดอันดับคำแนะนำ</li>
            <li>กิจกรรมควรใส่ช่วงวันที่และ Scene ID ที่เกี่ยวข้อง ส่วน Info ต้องใช้ Scene ID/Hotspot ID เดียวกับโครงสร้างทัวร์</li>
            <li>กดบันทึกฉบับร่างก่อน แล้วเปิดตัวอย่างเพื่อตรวจข้อความ รูป และลิงก์อ้างอิง</li>
            <li>ให้ Admin กดเผยแพร่หรืออัปเดตข้อมูลที่เผยแพร่ หากไม่ใช้แล้วให้เก็บเข้าคลังแทนการลบถาวร</li>
          </ol>
          <p className="admin-guide-note">AI ใช้เฉพาะข้อมูลที่เผยแพร่แล้ว การแก้ฉบับร่างจะยังไม่เปลี่ยนคำตอบของ AI</p>
        </details>

        <details id="tour-guide">
          <summary>เพิ่ม แก้ไข เก็บเข้าคลัง หรือลบฉาก</summary>
          <ol>
            <li>เปิด <a href="/admin/tour">โครงสร้างทัวร์</a> แล้วกด “เพิ่มฉาก” หรือสร้าง Scene JSON ด้วย <code>npm run tour:add-scene</code> แล้วกด “นำเข้า Scene JSON”</li>
            <li>ระบบสร้าง Scene ID ให้อัตโนมัติ อัปโหลด JPEG/WebP อัตราส่วน 2:1 ไปยังคลัง Panorama หรือเลือกรูปเดิม</li>
            <li>กรอกชื่อและคำอธิบายไทย–อังกฤษ ตั้ง Panorama URL, yaw, pitch, zoom และคลิกพิกัดบนแผนที่</li>
            <li>เพิ่มลูกศรเข้าและออกจากฉากตามหัวข้อถัดไป บันทึกฉบับร่าง แล้วทดลองเดินใน “ดูฉบับร่าง”</li>
            <li>ให้ Admin กด “เผยแพร่โครงสร้างทัวร์” เมื่อทดสอบแล้ว ไม่ต้องแก้โค้ดหรือ Deploy ใหม่เพื่อให้ข้อมูลขึ้นเว็บ</li>
          </ol>
          <p className="admin-guide-note">ถ้าจะนำฉากออก ให้กด “เก็บเข้าคลัง” ระบบจะแสดงฉากต้นทางหากยังมีลูกศรชี้เข้ามา ให้เปลี่ยนปลายทางหรือลบลูกศรเหล่านั้นก่อน ฉากเริ่มต้นต้องตั้งฉากอื่นแทนก่อน เมื่อกด “คืนจากคลัง” ให้ตรวจทางเข้า–ออกอีกครั้ง การเก็บเข้าคลังไม่ลบภาพหรือข้อมูลเดิม</p>
          <p>ถ้าไม่ต้องการเก็บฉากไว้ ให้ Admin เลือกฉากแล้วกด “ลบฉาก” และยืนยัน ระบบจะกันการลบฉากเริ่มต้นและฉากที่ยังมีลูกศรชี้เข้า รวมถึงลูกศรจากฉากในคลัง กด “บันทึกฉบับร่าง” เพื่อให้ฉากหายจากรายการฉบับร่าง และเผยแพร่เมื่อพร้อม ไฟล์ภาพและเนื้อหา Info ยังอยู่ หากลบผิดหลังบันทึก ให้กู้ฉบับก่อนหน้าจาก “ประวัติโครงสร้างทัวร์”</p>
        </details>

        <details id="arrow-guide">
          <summary>เพิ่ม ย้าย เปลี่ยนปลายทาง หรือลบลูกศร</summary>
          <ol>
            <li>เลือกฉากต้นทาง กด “เพิ่มลูกศร” แล้วเลือกฉากปลายทางจากรายการ</li>
            <li>หมุนภาพและคลิกตำแหน่งลูกศร จากนั้นเลือกทั่วไป ขึ้นชั้น หรือลงชั้นได้ในรายการปุ่ม</li>
            <li>เลือกลูกศรเดิมเพื่อเปลี่ยนปลายทาง กด “ย้ายบนภาพ” เพื่อวางใหม่ หรือกด “ลบลูกศร”</li>
            <li>เพิ่มลูกศรย้อนกลับจากอีกฉากเมื่อต้องการให้เดินได้ทั้งสองทิศ แล้วบันทึกและทดสอบก่อนเผยแพร่</li>
          </ol>
          <p>ตัวอย่าง: เพิ่มฉาก “ห้องปฏิบัติการ 204” จากนั้นเปิดฉาก “โถงทางเดิน” แล้ววางลูกศรไปห้อง 204 สลับมาที่ห้อง 204 เพื่อวางลูกศรกลับไปโถงทางเดิน กด “บันทึกฉบับร่าง” เปิด “ดูฉบับร่าง” แล้วลองเดินเข้า–ออก ก่อนให้ Admin กด “เผยแพร่โครงสร้างทัวร์”</p>
          <p className="admin-guide-note">ระบบไม่ให้เผยแพร่เมื่อมีฉากที่เดินไปไม่ถึง และแจ้งเตือนเมื่อลูกศรไม่มีทางย้อนกลับ</p>
        </details>

        <details id="vscode-guide">
          <summary>คู่มือ VS Code: เปิดโปรเจกต์และเลือกไฟล์ให้ถูก</summary>
          <p>ฉาก ลูกศร และปุ่ม Info จัดการใน Admin ส่วน VS Code ใช้แก้การทำงานของเว็บ สื่อประกอบ และข้อมูลสำรองฉุกเฉิน</p>
          <pre className="admin-guide-code" tabIndex={0}><code>{`npm install
npm run dev
# เปิด http://localhost:3000
# บันทึกไฟล์แล้วตรวจ Fast Refresh
npm run check`}</code></pre>
          <div className="admin-guide-table-wrap" role="region" tabIndex={0} aria-label="ตารางหน้าที่ไฟล์ VS Code เลื่อนแนวนอนได้">
            <table className="admin-guide-table">
              <thead><tr><th>ไฟล์</th><th>ใช้แก้อะไร</th></tr></thead>
              <tbody>{developerFiles.map(([file, purpose]) => (
                <tr key={file}><td><code>{file}</code></td><td>{purpose}</td></tr>
              ))}</tbody>
            </table>
          </div>
          <p className="admin-guide-note">ฉากใหม่ไม่ต้องเพิ่มใน <code>src/tour-data.ts</code> หรือ <code>src/tour-scene-titles.ts</code> คำสั่งซิงก์โครงสร้างและลูกศรจากโค้ดถูกปิดเพื่อไม่ให้เขียนทับฉบับร่างหรือเว็บจริง</p>
        </details>

        <details>
          <summary>คู่มือ VS Code: ข้อมูลสำรองและสื่อประกอบ</summary>
          <p>เมื่อฐานข้อมูลพร้อม ระบบอ่านข้อมูลที่เผยแพร่จาก Supabase ทั้งในเครื่องและบนเว็บจริง ไม่ใช้โค้ดมาทับลูกศร ฉากใหม่ไม่ต้องบันทึกซ้ำในข้อมูลสำรอง</p>
          <p>ห้องตัวอย่าง Panorama และผังอาคารไม่ใช่ฉากเดิน ให้เพิ่มรายการแบบ Typed ใน <code>src/tour-supplemental-media.ts</code> แล้วเชื่อมกลุ่มกับ Scene ID ใน <code>getTourSupplementalMediaGroups()</code> สื่อเหล่านี้จะไม่แสดงบนแผนที่ Text Tour หรือ AI Routing</p>
          <p className="admin-guide-note">Info เพิ่ม ย้าย และลบจาก Visual Tour Editor ส่วนข้อความ Info แก้ใน “สถานที่สำคัญ” ข้อมูล Info ในโค้ดเป็น Emergency Fallback ไม่ใช่แหล่งแก้หลัก</p>
        </details>

        <details>
          <summary>การสมัครและอนุมัติ Admin</summary>
          <p>ผู้สมัครยืนยันอีเมลแล้วรออนุมัติ ส่วนบัญชีที่ยืนยันแล้วสามารถเข้าสู่ระบบและยื่นคำขอโดยไม่สมัครซ้ำ</p>
          <p>Admin เปิด <a href="/admin/users">ผู้ใช้งาน</a> เพื่ออนุมัติหรือปฏิเสธ เมื่ออนุมัติแล้วจะใช้ได้ทุกเมนู บัญชี Editor เดิมต้องส่งคำขอใหม่เอง</p>
        </details>

        <details>
          <summary>Media, AI และข้อมูลที่เผยแพร่</summary>
          <ul>
            <li>เมนู Media ใช้กับรูปคณะ หลักสูตร กิจกรรม และสถานที่สำคัญ ส่วน Panorama ของฉากอัปโหลดใน Visual Tour Editor</li>
            <li>ก่อนลบรูปให้ตรวจจำนวนรายการที่ใช้งานอยู่ ระบบจะไม่ควรลบรูปที่ยังถูกอ้างอิง</li>
            <li>AI ใช้ข้อมูล Published เท่านั้น โดยเฉพาะชื่อคณะ หลักสูตร ระดับ วุฒิ ความสนใจ แนวทางอาชีพ กิจกรรม และสถานที่</li>
            <li>ถ้าข้อมูล AI ไม่เปลี่ยนหลังบันทึก ให้ตรวจว่าเผยแพร่รายการแล้ว ไม่ใช่เพียงบันทึก Draft</li>
          </ul>
        </details>

        <details>
          <summary>เมื่อระบบแจ้ง “รอรัน Migration”</summary>
          <ol>
            <li>เปิด <a href="/admin/system">สถานะระบบ</a> และกดคัดลอก Migration ที่ขาด</li>
            <li>ไป Supabase → SQL Editor → New query</li>
            <li>วางเฉพาะ SQL จากไฟล์ Migration ไม่ใช่คำสั่ง PowerShell และตรวจว่ากำลังเปิดฐานข้อมูลที่ตั้งใจ</li>
            <li>กด Run แล้วกลับมากดตรวจสอบอีกครั้ง</li>
          </ol>
        </details>

        <details>
          <summary>สำรอง กู้คืน และป้องกันข้อมูลหาย</summary>
          <ul>
            <li>ก่อนแก้ชุดใหญ่ ให้เปิด <a href="/admin/backup">สำรองข้อมูล</a> แล้วดาวน์โหลด JSON; CSV ใช้สำหรับอ่านหรือทำรายงาน ไม่ใช่ไฟล์กู้ระบบ</li>
            <li>ตรวจตัวอย่างไฟล์ JSON ก่อนนำเข้า หากเลือกแทนที่โครงสร้างทัวร์ ระบบจะนำทั้งฉากและลูกศรจากไฟล์มาแทนเฉพาะฉบับร่าง เว็บจริงยังไม่เปลี่ยน</li>
            <li>การกู้ Revision จะสร้างฉบับร่างก่อน ต้องเปิดตัวอย่างและเผยแพร่เอง จึงไม่เปลี่ยนหน้า Public ทันที</li>
            <li>เมนูประวัติระบบใช้ตรวจว่าใครทำงานชนิดใดกับรายการใด โดยไม่เก็บข้อความสนทนา Token หรือ Secret</li>
          </ul>
        </details>

        <details>
          <summary>เปิด–ปิดโปรเจกต์และแก้ EADDRINUSE</summary>
          <p>ดับเบิลคลิก <code>start-tour.bat</code> เพื่อเปิดและ <code>stop-tour.bat</code> เพื่อปิด หรือใช้ <code>npm run dev</code> และปิดด้วย <code>Ctrl+C</code> หากขึ้น EADDRINUSE แปลว่า Server เดิมยังใช้พอร์ต 3000 อยู่ ไม่ต้องเปิดซ้ำ</p>
        </details>

        <details>
          <summary>แก้ Login, Supabase และหน้าเว็บที่ยังแสดงข้อมูลเก่า</summary>
          <ul>
            <li>ถ้า Login ขึ้น <code>fetch failed</code> ให้เปิด <a href="/admin/system">สถานะระบบ</a> และตรวจอินเทอร์เน็ต, Supabase URL/Key และไฟล์ <code>.env.local</code> ก่อนสรุปว่ารหัสผ่านผิด</li>
            <li>ถ้าขึ้น “รอรัน Migration” ให้รันเฉพาะ SQL ที่หน้าสถานะระบบระบุ แล้วกดตรวจสอบอีกครั้ง ห้ามรัน Seed หรือ Bootstrap ซ้ำเพราะข้อความเครือข่ายล้มเหลว</li>
            <li>หลังเผยแพร่ให้รอ Live Update ชั่วครู่ ถ้ายังเห็นข้อมูลเก่าให้กด <code>Ctrl+F5</code>; มือถือปิดแท็บแล้วเปิดใหม่เพื่อรับ Service Worker ล่าสุด</li>
            <li>ปุ่ม Info ขึ้นแต่ Dialog ไม่มีข้อมูล ให้ตรวจ Scene ID/Hotspot ID, สถานะเนื้อหา Published และสถานะเผยแพร่โครงสร้างตามลำดับ</li>
          </ul>
        </details>
      </div>

      <footer className="admin-help-footer">
        <p>คู่มือฉบับเต็มสำหรับ Admin และ VS Code ใช้เนื้อหาเดียวกับหน้านี้ อยู่ที่ <code>docs/admin-user-guide.md</code></p>
      </footer>
    </section>
  );
}
