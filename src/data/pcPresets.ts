import type { PcBuild } from '../lib/pcBuild'

/** Ready-made builds to start from. Every preset passes the compatibility check. */
export const PC_PRESETS: { id: string; name: string; tag: string; text: string; build: PcBuild }[] = [
  {
    id: 'study',
    name: 'เรียน / ทำงาน',
    tag: 'ประหยัด',
    text: 'ไม่ต้องใช้การ์ดจอ ใช้กราฟิกในตัว Office เรียนออนไลน์ เกมเบาๆ',
    build: { cpu: 'r5-5600gt', mobo: 'mb-a520m-msi', ram: 'ram-kf-b-16-3200', storage: ['ssd-nv3-1'], psu: 'psu-mwe550', case: 'case-xr' },
  },
  {
    id: 'gaming-1080',
    name: 'เกมมิ่ง 1080p',
    tag: 'คุ้มสุด',
    text: 'RTX 5060 เล่นเกม eSport ลื่น เกม AAA ปรับสูงได้',
    build: { cpu: 'r5-5600', mobo: 'mb-b550m-ds3h', ram: 'ram-kf-b-16-3200', gpu: 'gpu-5060-windforce', storage: ['ssd-nv3-1'], psu: 'psu-a650bn', case: 'case-air903' },
  },
  {
    id: 'gaming-1440',
    name: 'เกมมิ่ง 1440p',
    tag: 'ยอดนิยม',
    text: 'Ryzen 5 9600X + RX 9070 XT แรม 32GB เล่นจอ 2K ลื่นๆ',
    build: { cpu: 'r5-9600x', mobo: 'mb-b850m-asrock', ram: 'ram-cor-v-32-6000', gpu: 'gpu-9070xt-pulse', storage: ['ssd-sn5000-1'], psu: 'psu-pn750m', cooler: 'cool-pa120se', case: 'case-air903' },
  },
  {
    id: 'white',
    name: 'ธีมขาวทั้งเครื่อง',
    tag: 'สวย',
    text: 'ทุกชิ้นสีขาว RTX 5070 Ti น้ำปิด 360 เคสกระจก',
    build: { cpu: 'r7-9700x', mobo: 'mb-b850m-ice', ram: 'ram-cor-vrgb-32-6000w', gpu: 'gpu-5070ti-aero', storage: ['ssd-990evop-2'], psu: 'psu-rm850e', cooler: 'cool-fw360', case: 'case-xr' },
  },
  {
    id: 'flagship',
    name: 'สายท็อป 4K / สตรีม',
    tag: 'แรงสุด',
    text: 'Ryzen 7 9800X3D + RTX 5080 แรม 64GB ตัดต่อ สตรีม เล่น 4K',
    build: { cpu: 'r7-9800x3d', mobo: 'mb-x870-tomahawk', ram: 'ram-gs-z5n-64-6000', gpu: 'gpu-5080-gaming', storage: ['ssd-990pro-2'], psu: 'psu-a1000g', cooler: 'cool-lf3-360', case: 'case-o11evo' },
  },
  {
    id: 'itx',
    name: 'คอมจิ๋ว ITX',
    tag: 'ประหยัดที่',
    text: 'เคสเล็กวางบนโต๊ะได้ RTX 5070 ตัวสั้น พาวเวอร์ SFX',
    build: { cpu: 'r7-9700x', mobo: 'mb-b850i-strix', ram: 'ram-kf-b-32-6000', gpu: 'gpu-5070-zotac', storage: ['ssd-990evop-1'], psu: 'psu-sf750', cooler: 'cool-l12s', case: 'case-terra' },
  },
]
