# JATTOE — Design Your Desk, Create Your Space.

แพลตฟอร์มออกแบบโต๊ะคอมพิวเตอร์และห้องแบบ 3D พร้อมจัดสเปคคอม (โปรเจกต์รายวิชา Digital Marketing & E-Commerce)

เว็บจริง: **https://jattoe.com**

> **เวอร์ชันเดโม:** บัญชีผู้ใช้และข้อมูลทั้งหมดเก็บในเบราว์เซอร์ของผู้ใช้ (`localStorage` และ IndexedDB สำหรับรูป) ไม่มีฐานข้อมูลบนเซิร์ฟเวอร์
> ราคาสินค้าทั้งหมดเป็น **ข้อมูลตัวอย่าง** ราคาจริงดูได้จากลิงก์ร้านค้า

## เริ่มใช้งาน

```bash
npm install
npm run dev      # เปิดเว็บจำลองในเครื่องที่ http://localhost:5173 (ใช้ตอนแก้โค้ด)
npm run build    # ตรวจ type + build ไปที่ dist/  ← ใช้เป็นการทดสอบหลัก
npm run preview  # เปิดดูไฟล์ที่ build แล้ว
```

Stack: React 19 + TypeScript + Vite + Tailwind CSS v4 + Three.js (React Three Fiber + Drei + postprocessing) + Zustand + React Router

## หน้าและฟังก์ชันหลัก

| หน้า | Route | สิ่งที่ทำได้ |
|---|---|---|
| หน้าแรก | `/` | แนะนำเว็บ เซ็ตอัปแนะนำ วิธีใช้งาน FAQ |
| 3D Designer | `/designer` | ลากอุปกรณ์จาก 14 หมวดลงห้อง ย้าย หมุน ปรับขนาดและสี กล้องอิสระ มุมนั่งที่โต๊ะ ผังห้องจากด้านบน ปรับขนาดห้อง หน้าต่าง แสง ห้องสำเร็จรูป Undo/Redo บันทึก/เปิดดีไซน์ แชร์ลิงก์ Export PNG |
| ↳ วอลเปเปอร์ / โปสเตอร์ | (ในแผงแก้ไขละเอียด) | เลือกภาพสำเร็จรูป 12 แบบ หรืออัปโหลดรูปเอง ให้จอ โน้ตบุ๊ก ทีวี มือถือ โปสเตอร์ กรอบรูป |
| PC Builder | `/pc-builder` | เลือกชิ้นส่วนรุ่นจริง เช็กความเข้ากันได้ (ซ็อกเก็ต แรม ขนาดเคส วัตต์) โมเดล 3D เคสใส สเปคสำเร็จรูป 16 ชุด แชร์สเปค ลิงก์ร้านไทย แล้วส่งเครื่องไปวางในห้องต่อได้ |
| แคตตาล็อก | `/equipment`, `/equipment/:category` | ค้นหา กรองหมวด เรียงราคา เพิ่มลง Designer |
| วางแผนงบ | `/budget` | ผูกกับของใน Designer ตั้งงบ แจ้งเตือนเกินงบ แยกตามหมวด |
| บทความแนะนำ | `/guides`, `/guides/:slug` | บทความจัดโต๊ะคอม เลือกจอ เซ็ตอัปเกมมิ่ง ฯลฯ |
| ชุมชน | `/community`, `/community/:id` | ดูเซ็ตอัปของคนอื่นแบบ 3D กดถูกใจ บุ๊กมาร์ก คอมเมนต์ Remix |
| อุปกรณ์ของฉัน | `/custom` | สร้างอุปกรณ์เอง (ชื่อ หมวด ราคา ขนาด สี) ใช้ใน Designer |
| บัญชีเดโม | `/register`, `/login`, `/profile` | สมัคร เข้าสู่ระบบ ดีไซน์ของฉัน บุ๊กมาร์ก |
| แอดมิน | `/admin` | สถิติผู้เข้าชมแบบไม่เก็บข้อมูลส่วนตัว (ผ่าน `public/api/*.php`) |
| อื่น ๆ | `/about`, `/contact`, `/privacy`, `/terms` | |

## โครงสร้าง

```
src/
  components/
    three/      ฉาก 3D: DeskScene, EquipmentModel (โมเดลของในห้อง), PcParts3D (ชิ้นส่วนคอม),
                artPresets (ภาพวอลเปเปอร์/โปสเตอร์), ตัวเรนเดอร์ภาพตัวอย่าง
    designer/   แผงคลังอุปกรณ์ แผงแก้ไขละเอียด แผงห้อง
    layout/     Navbar, Footer
    ui/         ปุ่ม Modal Toast และส่วนประกอบทั่วไป
  pages/        หน้าต่าง ๆ
  services/     ชั้นข้อมูล (async บน localStorage) — จุดที่จะเปลี่ยนเป็นฐานข้อมูลจริงได้
  store/        Zustand: designerStore (ฉาก + history), pcBuildStore, authStore ฯลฯ
  data/         catalog (สินค้าตัวอย่าง), setups (ห้องแนะนำ), pcParts / pcPresets (ชิ้นส่วนและสเปคสำเร็จรูป), guides, faq
  lib/          items (สร้าง/ตรวจข้อมูลฉาก, ลิงก์แชร์), pcBuild (เช็กความเข้ากันได้), imageStore (รูปใน IndexedDB) ฯลฯ
  seo.ts        ชื่อหน้า คำอธิบาย และเนื้อหาสำหรับบอทค้นหา
public/api/     PHP เล็ก ๆ สำหรับนับผู้เข้าชม (หน้าแอดมิน)
scripts/        admin-config.mjs: สร้างไฟล์รหัสแอดมิน (เก็บเฉพาะค่าแฮช) ตอน deploy
```

หน่วย: ขนาดสินค้าเป็น **ซม.**, ตำแหน่งในฉาก 3D เป็น **เมตร** (origin ที่ฐานกึ่งกลางของอุปกรณ์)

## ภาษา

เว็บมี 6 ภาษา: ไทย (ค่าเริ่มต้น URL เดิม), อังกฤษ `/en/`, จีน `/zh/`, ญี่ปุ่น `/ja/`, เกาหลี `/ko/`, สเปน `/es/`
หน้าภาษาอื่นแสดงราคาเป็น USD โดยประมาณและลิงก์ Amazon ส่วนหน้าแอดมินเป็นภาษาไทยอย่างเดียว

- ข้อความไทยในโค้ดเป็นคีย์: ครอบด้วย `tr('ข้อความ {0}', ค่า)` จาก `src/i18n.tsx` ไฟล์ใน `data/` เก็บเป็นไทยแล้วแปลตอนแสดงผล
- คำแปลอยู่ใน `src/locales/<ภาษา>.json` เพิ่มข้อความใหม่ต้องเพิ่มครบทั้ง 5 ไฟล์
- ตรวจคำแปลที่ขาด: `node scripts/i18n-check.mjs`

## คุณภาพภาพ 3D

เลือกได้ในหน้าออกแบบ (ห้อง & แสง หรือเมนู ⋯): **อัตโนมัติ** ลดเองเมื่อเครื่องช้า, **ละเอียดสูง**, **ต่ำ** ปิดเอฟเฟกต์และลายพื้นผิวสำหรับเครื่องไม่แรง ค่าเก็บในเครื่องผู้ใช้ (`src/store/qualityStore.ts`)

## SEO

ตอน `npm run build` ระบบสร้าง HTML แยกทุกหน้า มีชื่อหน้า คำอธิบาย canonical และเนื้อหาให้บอทอ่านได้ทันที พร้อม `sitemap.xml` และ `robots.txt` (ดู `vite.config.ts` และ `src/seo.ts`)

## Deploy

push ขึ้น branch `main` → GitHub Actions (`.github/workflows/deploy.yml`) build แล้วอัปโหลด `dist/` ขึ้น jattoe.com ผ่าน FTP

- รหัส FTP และรหัสแอดมินเก็บใน **GitHub Secrets** (`FTP_SERVER`, `FTP_USERNAME`, `FTP_PASSWORD`, `ADMIN_PASSWORD`) ห้ามใส่ในโค้ดหรือ README
- ทำงานบน branch `dev` ก่อน แล้วค่อยรวมเข้า `main` เมื่อพร้อมขึ้นเว็บจริง

## ต่อยอดเป็นฐานข้อมูลจริงภายหลัง

UI เรียกเฉพาะฟังก์ชันใน `src/services/*` ซึ่งเป็น async อยู่แล้ว ถ้าจะย้ายไปใช้ฐานข้อมูล (เช่น Supabase) ให้แทนที่ภายในไฟล์เหล่านี้:

- `authService` → ระบบล็อกอิน + ตาราง `profiles`
- `designService` → ตาราง `designs (id, owner_id, name, items jsonb, total, budget, created_at, updated_at)`
- `communityService` → ตาราง `setups`, `likes`, `bookmarks`, `comments`
- `customEquipmentService` → ตาราง `custom_equipment` + ที่เก็บไฟล์สำหรับรูป

`designerStore` (ฉากที่กำลังแก้ไข) ยังเก็บในเครื่องได้ต่อไปเป็นฉบับร่าง
