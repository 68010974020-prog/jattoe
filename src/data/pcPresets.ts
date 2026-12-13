import type { PcBuild } from '../lib/pcBuild'

export type PresetGroup = 'budget' | 'gaming' | 'pretty' | 'work' | 'small'

export const PRESET_GROUPS: { id: PresetGroup; label: string }[] = [
  { id: 'budget', label: 'สายงบน้อย' },
  { id: 'gaming', label: 'สายเกม' },
  { id: 'pretty', label: 'สายจัดสวย' },
  { id: 'work', label: 'สายทำงาน / ครีเอเตอร์' },
  { id: 'small', label: 'คอมจิ๋ว' },
]

export interface PcPreset {
  id: string
  group: PresetGroup
  name: string
  tag: string
  text: string
  build: PcBuild
}

/** Ready-made builds to browse and start from. Every preset passes the compatibility check. */
export const PC_PRESETS: PcPreset[] = [
  // ---- budget ----
  {
    id: 'study',
    group: 'budget',
    name: 'เรียน / ทำงาน',
    tag: 'ประหยัด',
    text: 'ไม่ต้องใช้การ์ดจอ ใช้กราฟิกในตัว Office เรียนออนไลน์ เกมเบาๆ',
    build: { cpu: 'r5-5600gt', mobo: 'mb-a520m-msi', ram: 'ram-kf-b-16-3200', storage: ['ssd-nv3-1'], psu: 'psu-mwe550', case: 'case-xr' },
  },
  {
    id: 'budget-esport',
    group: 'budget',
    name: 'งบน้อย สาย eSport',
    tag: 'ถูกสุดที่เล่นเกมได้',
    text: 'i5-12400F + RTX 5050 เล่น Valorant ROV LoL ลื่นเกิน 144 FPS',
    build: { cpu: 'i5-12400f', mobo: 'mb-h610m-msi', ram: 'ram-kf-b-16-3200', gpu: 'gpu-5050-zotac', storage: ['ssd-nv3-1'], psu: 'psu-csk650', case: 'case-d31' },
  },
  {
    id: 'gaming-1080',
    group: 'budget',
    name: 'เกมมิ่ง 1080p',
    tag: 'คุ้มสุด',
    text: 'RTX 5060 เล่นเกม eSport ลื่น เกม AAA ปรับสูงได้',
    build: { cpu: 'r5-5600', mobo: 'mb-b550m-ds3h', ram: 'ram-kf-b-16-3200', gpu: 'gpu-5060-windforce', storage: ['ssd-nv3-1'], psu: 'psu-a650bn', case: 'case-air903' },
  },
  {
    id: 'budget-arc',
    group: 'budget',
    name: 'การ์ดจอ 12GB งบประหยัด',
    tag: 'แรมจอเยอะ',
    text: 'Ryzen 5 5600 + Intel Arc B580 12GB เกมใหม่ๆ ไม่ติดแรมการ์ดจอ',
    build: { cpu: 'r5-5600', mobo: 'mb-b550m-asrock', ram: 'ram-kf-b-16-3200', gpu: 'gpu-b580-asrock', storage: ['ssd-p3plus-1'], psu: 'psu-a650bn', case: 'case-ch560' },
  },

  // ---- gaming ----
  {
    id: 'gaming-intel',
    group: 'gaming',
    name: 'เกมมิ่ง Intel คุ้มๆ',
    tag: 'แรม 32GB',
    text: 'i5-13400F + RTX 5060 Ti 16GB เล่น 1080p สูงสุด 1440p ได้สบาย',
    build: { cpu: 'i5-13400f', mobo: 'mb-b760m-tuf', ram: 'ram-crucial-32-5600', gpu: 'gpu-5060ti16-ventus', storage: ['ssd-sn5000-1'], psu: 'psu-a650bn', case: 'case-air903' },
  },
  {
    id: 'gaming-1440',
    group: 'gaming',
    name: 'เกมมิ่ง 1440p',
    tag: 'ยอดนิยม',
    text: 'Ryzen 5 9600X + RX 9070 XT แรม 32GB เล่นจอ 2K ลื่นๆ',
    build: { cpu: 'r5-9600x', mobo: 'mb-b850m-asrock', ram: 'ram-cor-v-32-6000', gpu: 'gpu-9070xt-pulse', storage: ['ssd-sn5000-1'], psu: 'psu-pn750m', cooler: 'cool-pa120se', case: 'case-air903' },
  },
  {
    id: 'flagship',
    group: 'gaming',
    name: 'สายท็อป 4K / สตรีม',
    tag: 'แรงมาก',
    text: 'Ryzen 7 9800X3D + RTX 5080 แรม 64GB ตัดต่อ สตรีม เล่น 4K',
    build: { cpu: 'r7-9800x3d', mobo: 'mb-x870-tomahawk', ram: 'ram-gs-z5n-64-6000', gpu: 'gpu-5080-gaming', storage: ['ssd-990pro-2'], psu: 'psu-a1000g', cooler: 'cool-lf3-360', case: 'case-o11evo' },
  },
  {
    id: 'ultimate',
    group: 'gaming',
    name: 'จัดเต็ม RTX 5090',
    tag: 'แรงสุดในร้าน',
    text: 'Ryzen 7 9850X3D + RTX 5090 32GB น้ำปิด 360 จอ LCD พาวเวอร์ 1500W',
    build: { cpu: 'r7-9850x3d', mobo: 'mb-x870e-carbon', ram: 'ram-gs-z5n-64-6000', gpu: 'gpu-5090-trio', storage: ['ssd-9100pro-2'], psu: 'psu-hx1500i', cooler: 'cool-ryujin3', case: 'case-nv7' },
  },

  // ---- pretty ----
  {
    id: 'white',
    group: 'pretty',
    name: 'ธีมขาวทั้งเครื่อง',
    tag: 'สวย',
    text: 'ทุกชิ้นสีขาว RTX 5070 Ti น้ำปิด 360 เคสกระจก',
    build: { cpu: 'r7-9700x', mobo: 'mb-b850m-ice', ram: 'ram-cor-vrgb-32-6000w', gpu: 'gpu-5070ti-aero', storage: ['ssd-990evop-2'], psu: 'psu-rm850e', cooler: 'cool-fw360', case: 'case-xr' },
  },
  {
    id: 'fishtank-white',
    group: 'pretty',
    name: 'ตู้ปลาขาว RGB',
    tag: 'โชว์รอบเครื่อง',
    text: 'O11 EVO White กระจกสองด้าน การ์ดจอขาว น้ำปิด 360 ขาว ไฟ RGB ทั้งเครื่อง',
    build: { cpu: 'r7-9800x3d', mobo: 'mb-x870-ice', ram: 'ram-gs-m5-32-6000w', gpu: 'gpu-9070-swift', storage: ['ssd-990pro-2'], psu: 'psu-gfa3-850', cooler: 'cool-galahad360', case: 'case-o11evo-w' },
  },
  {
    id: 'rgb-black',
    group: 'pretty',
    name: 'ดำล้วน ไฟ RGB',
    tag: 'เท่',
    text: 'Corsair 6500X มุมกระจก Core Ultra 7 + RTX 5070 Ti น้ำปิด ARGB',
    build: { cpu: 'cu7-265k', mobo: 'mb-z890-tomahawk', ram: 'ram-tf-delta-32-6000', gpu: 'gpu-5070ti-ventus', storage: ['ssd-sn850x-2'], psu: 'psu-a850g', cooler: 'cool-ls720se', case: 'case-6500x' },
  },
  {
    id: 'wood-minimal',
    group: 'pretty',
    name: 'มินิมอลหน้าไม้',
    tag: 'เงียบ เรียบ',
    text: 'Fractal North หน้าไม้วอลนัท ไม่มีไฟ ฮีตซิงก์ Noctua เข้ากับโต๊ะไม้',
    build: { cpu: 'r7-9700x', mobo: 'mb-b850-tuf', ram: 'ram-cor-v-32-6000', gpu: 'gpu-5070-prime', storage: ['ssd-sn850x-2'], psu: 'psu-rm750e', cooler: 'cool-u12s', case: 'case-north' },
  },

  // ---- work ----
  {
    id: 'creator',
    group: 'work',
    name: 'ตัดต่อ / ครีเอเตอร์',
    tag: '16 คอร์',
    text: 'Ryzen 9 9950X แรม 64GB RTX 5070 Ti ตัดต่อ 4K เรนเดอร์ 3D เก็บงานใน HDD 4TB',
    build: { cpu: 'r9-9950x', mobo: 'mb-x870-tuf', ram: 'ram-crucial-64-5600', gpu: 'gpu-5070ti-prime', storage: ['ssd-990pro-2', 'hdd-barracuda-4'], psu: 'psu-rm850e', cooler: 'cool-lf3-360', case: 'case-4000d' },
  },
  {
    id: 'office-pro',
    group: 'work',
    name: 'ออฟฟิศ / เขียนโค้ด',
    tag: 'เงียบ ไม่ต้องใช้การ์ดจอ',
    text: 'Ryzen 7 7700 แรม 32GB DDR5 กราฟิกในตัว ต่อจอได้ 2 จอ เปิดโปรแกรมเยอะไม่สะดุด',
    build: { cpu: 'r7-7700', mobo: 'mb-b650m-prime', ram: 'ram-crucial-32-5600', storage: ['ssd-kc3000-1'], psu: 'psu-mwe550', case: 'case-d31' },
  },

  // ---- small ----
  {
    id: 'itx',
    group: 'small',
    name: 'คอมจิ๋ว ITX',
    tag: 'ประหยัดที่',
    text: 'เคสเล็กวางบนโต๊ะได้ RTX 5070 ตัวสั้น พาวเวอร์ SFX',
    build: { cpu: 'r7-9700x', mobo: 'mb-b850i-strix', ram: 'ram-kf-b-32-6000', gpu: 'gpu-5070-zotac', storage: ['ssd-990evop-1'], psu: 'psu-sf750', cooler: 'cool-l12s', case: 'case-terra' },
  },
  {
    id: 'matx-wood',
    group: 'small',
    name: 'mATX หน้าไม้ น่ารัก',
    tag: 'เล็กแต่แรง',
    text: 'Lian Li A3 Wood ตัวเล็ก Ryzen 5 9600X + RX 9060 XT 16GB',
    build: { cpu: 'r5-9600x', mobo: 'mb-b650m-gplus', ram: 'ram-kf-b-32-6000', gpu: 'gpu-9060xt16-pulse', storage: ['ssd-nv3-2'], psu: 'psu-a650bn', cooler: 'cool-pa120se', case: 'case-a3matx' },
  },
]
