# JATTOE — Design Your Desk, Create Your Space.

แพลตฟอร์มออกแบบโต๊ะคอมพิวเตอร์และ Workspace แบบ 3D (โปรเจกต์รายวิชา Digital Marketing & E-Commerce)

> **เวอร์ชันเดโม:** บัญชีผู้ใช้และข้อมูลทั้งหมดเก็บใน `localStorage` ของเบราว์เซอร์นี้เท่านั้น
> ราคาสินค้าทั้งหมดเป็น **ข้อมูลตัวอย่าง** ไม่ใช่ราคาจริงจากร้านค้า

## เริ่มใช้งาน

```bash
npm install
npm run dev      # เปิด http://localhost:5173
npm run build    # ตรวจ type + build ไปที่ dist/
npm run preview  # เปิดดูไฟล์ที่ build แล้ว
```

Stack: React 19 + TypeScript + Vite + Tailwind CSS v4 + Three.js (React Three Fiber + Drei) + Zustand + React Router (BrowserRouter — URL สะอาดเพื่อ SEO; มีไฟล์ rewrite สำหรับ Netlify / Vercel / Cloudflare Pages ให้แล้ว)

## ฟังก์ชันหลัก

| หน้า | Route | สิ่งที่ทำได้ |
|---|---|---|
| Landing | `#/` | Hero, 4 feature cards, Featured Setups, How It Works |
| 3D Desk Designer | `#/designer` | เพิ่มอุปกรณ์จาก 11 หมวด, คลิกเลือก, ลากย้ายบนพื้นราบ (ตกลงพื้นเมื่อลากออกนอกโต๊ะ), gizmo ย้าย/หมุน/ปรับขนาด (W/E/R), แก้ X/Y/Z หมุน สเกล ขนาด สี ราคา จำนวน, ลบ (Delete), ทำซ้ำ (Ctrl+D), Undo/Redo (Ctrl+Z/Y), Reset, Save (Ctrl+S) / Load, Preview, Share (ลิงก์ที่เก็บ JSON ใน URL + ดาวน์โหลด .json), Export PNG |
| Equipment Catalog | `#/equipment` | ค้นหา กรองหมวด เรียงตามราคา/ชื่อ, Add to Designer |
| Budget Planner | `#/budget` | ผูกกับของใน Designer, แก้ราคา/จำนวน, ลบ, งบสูงสุด, ใช้ไป/คงเหลือ, แจ้งเตือนเกินงบ, แยกตามหมวด |
| Community | `#/community`, `#/community/:id` | Like, Bookmark, Comment, หน้า detail พร้อมฉาก 3D และราคารวม, Remix (คัดลอกไป Designer โดยไม่แก้ต้นฉบับ) |
| Custom Equipment | `#/custom` | สร้างอุปกรณ์เอง (ชื่อ หมวด ราคา W/H/D สี รูป) → แท็บ “ของฉัน” ใน Designer, แสดงเป็นกล่องตามขนาด |
| บัญชีเดโม | `#/register`, `#/login`, `#/profile` | สมัคร/เข้าสู่ระบบ/ออก, แก้โปรไฟล์, My Designs (เปิด/เปลี่ยนชื่อ/ลบ/แชร์สู่ชุมชน), My Bookmarks |
| อื่น ๆ | `#/about`, `#/contact`, `#/privacy`, `#/terms` | ลิงก์ footer ทุกตัวไปหน้าจริง (social → `#/contact#social`) |

## โครงสร้าง

```
src/
  components/
    three/      DeskScene (Canvas, เลือก/ลาก/gizmo), EquipmentModel (โมเดลจาก primitive geometry)
    designer/   LibraryPanel, PropertiesPanel, NumField
    layout/     Navbar, Footer
    ui/         ปุ่ม/Modal/Toast/Empty/Error, SetupPreview (ภาพมุมบนแบบ SVG)
  pages/        หน้าต่าง ๆ
  services/     ชั้นข้อมูล (async API บน localStorage) — จุดที่จะเปลี่ยนเป็น Supabase
  store/        Zustand: designerStore (ฉาก + history + งบ), authStore, toastStore
  data/         catalog.ts (สินค้าตัวอย่าง), setups.ts (เซ็ตอัปตัวอย่าง)
  lib/          items.ts (สร้าง/คำนวณ/ตรวจข้อมูลฉาก, encode share link)
```

หน่วย: ขนาดสินค้าเป็น **ซม.**, ตำแหน่งในฉาก 3D เป็น **เมตร** (origin ที่ฐานกึ่งกลางของอุปกรณ์)

## ย้ายไป Supabase ภายหลัง

UI เรียกเฉพาะฟังก์ชันใน `src/services/*` ซึ่งเป็น async อยู่แล้ว ให้แทนที่ภายในไฟล์เหล่านี้:

- `authService` → `supabase.auth.signUp / signInWithPassword / signOut / updateUser` + ตาราง `profiles`
- `designService` → ตาราง `designs (id, owner_id, name, items jsonb, total, budget, created_at, updated_at)`
- `communityService` → ตาราง `setups`, `likes`, `bookmarks`, `comments`
- `customEquipmentService` → ตาราง `custom_equipment` + Storage bucket สำหรับรูป

`designerStore` (ฉากที่กำลังแก้ไข) ยังเก็บใน localStorage ได้ต่อไปเป็น draft ฝั่งเครื่อง
