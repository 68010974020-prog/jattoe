/**
 * PC Builder parts list: real models on sale in Thailand (Dec 2026).
 *
 * Prices are approximate Thai street prices in baht (including VAT), checked against Thai
 * IT shops and price-comparison sites in December 2026. They change often (RAM, SSD and GPU
 * prices rose a lot in 2026), so the UI always labels them as reference prices and links to
 * live searches in the shops.
 *
 * Performance scores are relative indexes for comparing parts (not FPS):
 *  - CPU `game`: gaming at 1080p, Ryzen 7 9800X3D = 100. `multi`: multi-core work, Ryzen 9 9950X = 100.
 *  - GPU `score`: 1440p raster, GeForce RTX 5090 = 100.
 */

export const PRICE_DATE = 'ธ.ค. 2026'

export type Socket = 'AM5' | 'AM4' | 'LGA1851' | 'LGA1700'
export type MemType = 'DDR5' | 'DDR4'
export type FormFactor = 'E-ATX' | 'ATX' | 'mATX' | 'ITX'
export type PsuForm = 'ATX' | 'SFX'

interface Base {
  id: string
  brand: string
  /** Full model name, also used as the shop search keyword. */
  name: string
  price: number
  /** Short note shown under the name. */
  note?: string
}

export interface Cpu extends Base {
  socket: Socket
  cores: number
  threads: number
  boost: number
  /** Max package power under load (W), used for the PSU estimate. */
  power: number
  igpu: boolean
  mem: MemType[]
  /** Ships with a cooler in the box. */
  boxCooler: boolean
  game: number
  multi: number
}

export interface Mobo extends Base {
  socket: Socket
  chipset: string
  form: FormFactor
  mem: MemType
  ramSlots: number
  m2: number
  wifi: boolean
  white?: boolean
}

export interface Ram extends Base {
  mem: MemType
  /** Kit capacity in GB. */
  size: number
  sticks: number
  speed: number
  cl: number
  rgb: boolean
  white?: boolean
}

export interface Gpu extends Base {
  chip: 'NVIDIA' | 'AMD' | 'Intel'
  model: string
  vram: number
  length: number
  power: number
  score: number
  white?: boolean
}

export interface Storage extends Base {
  kind: 'NVMe Gen5' | 'NVMe Gen4' | 'SATA SSD' | 'HDD'
  /** Capacity in GB. */
  size: number
  /** Sequential read MB/s. */
  read: number
}

export interface Psu extends Base {
  watt: number
  rating: '80+ Bronze' | '80+ Gold' | '80+ Platinum'
  modular: 'Full' | 'Semi' | 'No'
  form: PsuForm
  /** ATX 3.x with a native 12V-2x6 cable for RTX 50 cards. */
  atx3: boolean
}

export interface Cooler extends Base {
  kind: 'air' | 'aio'
  /** Air: height in mm. AIO: radiator size in mm. */
  size: number
  /** Heat it can handle comfortably (W). */
  tdp: number
  rgb: boolean
  white?: boolean
}

export interface PcCase extends Base {
  forms: FormFactor[]
  gpuMax: number
  coolerMax: number
  /** Largest radiator that fits (mm), 0 = none. */
  radMax: number
  psu: PsuForm
  /** Outside size in cm (for the 3D model). */
  dim: { w: number; h: number; d: number }
  color: string
  glass: boolean
}

const ALL_SOCKETS: Socket[] = ['AM5', 'AM4', 'LGA1851', 'LGA1700']

/* ------------------------------- CPU ------------------------------- */

const cpu = (id: string, brand: string, name: string, socket: Socket, cores: number, threads: number, boost: number, power: number, igpu: boolean, boxCooler: boolean, game: number, multi: number, price: number, note?: string): Cpu => ({
  id, brand, name, socket, cores, threads, boost, power, igpu, boxCooler, game, multi, price, note,
  mem: socket === 'AM4' ? ['DDR4'] : socket === 'LGA1700' ? ['DDR5', 'DDR4'] : ['DDR5'],
})

export const CPUS: Cpu[] = [
  // AMD AM5 — Ryzen 9000 (Zen 5)
  cpu('r9-9950x3d2', 'AMD', 'AMD Ryzen 9 9950X3D2', 'AM5', 16, 32, 5.6, 200, true, false, 100, 104, 34900, 'X3D ทั้งสอง CCD สายทำงานหนัก'),
  cpu('r9-9950x3d', 'AMD', 'AMD Ryzen 9 9950X3D', 'AM5', 16, 32, 5.7, 200, true, false, 99, 101, 25900, 'เล่นเกมแรงสุด + ทำงานหนักได้'),
  cpu('r9-9900x3d', 'AMD', 'AMD Ryzen 9 9900X3D', 'AM5', 12, 24, 5.5, 162, true, false, 93, 80, 21500),
  cpu('r7-9850x3d', 'AMD', 'AMD Ryzen 7 9850X3D', 'AM5', 8, 16, 5.6, 162, true, false, 103, 55, 19900, 'ซีพียูเกมมิ่งที่เร็วที่สุด'),
  cpu('r7-9800x3d', 'AMD', 'AMD Ryzen 7 9800X3D', 'AM5', 8, 16, 5.2, 162, true, false, 100, 53, 17900, 'ตัวท็อปสายเกม'),
  cpu('r9-9950x', 'AMD', 'AMD Ryzen 9 9950X', 'AM5', 16, 32, 5.7, 200, true, false, 85, 100, 20900),
  cpu('r9-9900x', 'AMD', 'AMD Ryzen 9 9900X', 'AM5', 12, 24, 5.6, 162, true, false, 83, 78, 14500),
  cpu('r7-9700x', 'AMD', 'AMD Ryzen 7 9700X', 'AM5', 8, 16, 5.5, 88, true, false, 81, 52, 11500),
  cpu('r5-9600x', 'AMD', 'AMD Ryzen 5 9600X', 'AM5', 6, 12, 5.4, 88, true, false, 78, 41, 8500),
  cpu('r5-9600', 'AMD', 'AMD Ryzen 5 9600', 'AM5', 6, 12, 5.2, 88, true, false, 76, 39, 7600),
  // AMD AM5 — Ryzen 7000 / 8000G
  cpu('r7-7800x3d', 'AMD', 'AMD Ryzen 7 7800X3D', 'AM5', 8, 16, 5.0, 162, true, false, 90, 45, 15900),
  cpu('r9-7950x', 'AMD', 'AMD Ryzen 9 7950X', 'AM5', 16, 32, 5.7, 230, true, false, 80, 92, 17900),
  cpu('r7-7700', 'AMD', 'AMD Ryzen 7 7700', 'AM5', 8, 16, 5.3, 88, true, true, 75, 46, 9500, 'มีพัดลม Wraith Prism แถม'),
  cpu('r5-7600x', 'AMD', 'AMD Ryzen 5 7600X', 'AM5', 6, 12, 5.3, 142, true, false, 73, 36, 7200),
  cpu('r5-7600', 'AMD', 'AMD Ryzen 5 7600', 'AM5', 6, 12, 5.1, 88, true, true, 71, 34, 6500, 'คุ้มสุดของ AM5 มีพัดลมแถม'),
  cpu('r5-7500f', 'AMD', 'AMD Ryzen 5 7500F', 'AM5', 6, 12, 5.0, 88, false, true, 69, 33, 5400, 'ไม่มีกราฟิกในตัว ต้องใช้การ์ดจอ'),
  cpu('r5-8600g', 'AMD', 'AMD Ryzen 5 8600G', 'AM5', 6, 12, 5.0, 88, true, true, 60, 33, 7500, 'กราฟิกในตัวแรง เล่นเกมเบาๆ ได้ไม่ต้องมีการ์ดจอ'),
  cpu('r5-8500g', 'AMD', 'AMD Ryzen 5 8500G', 'AM5', 6, 12, 5.0, 88, true, true, 54, 28, 5300),
  // AMD AM4 — DDR4 budget platform
  cpu('r7-5700x3d', 'AMD', 'AMD Ryzen 7 5700X3D', 'AM4', 8, 16, 4.1, 142, false, false, 70, 32, 7900, 'X3D สายประหยัดบน AM4'),
  cpu('r7-5700x', 'AMD', 'AMD Ryzen 7 5700X', 'AM4', 8, 16, 4.6, 88, false, false, 61, 33, 5200),
  cpu('r7-5700g', 'AMD', 'AMD Ryzen 7 5700G', 'AM4', 8, 16, 4.6, 88, true, true, 55, 31, 6200),
  cpu('r5-5600', 'AMD', 'AMD Ryzen 5 5600', 'AM4', 6, 12, 4.4, 88, false, true, 56, 25, 3900, 'ราคาประหยัด มีพัดลมแถม'),
  cpu('r5-5600gt', 'AMD', 'AMD Ryzen 5 5600GT', 'AM4', 6, 12, 4.6, 88, true, true, 52, 24, 4300),
  cpu('r5-5500', 'AMD', 'AMD Ryzen 5 5500', 'AM4', 6, 12, 4.2, 88, false, true, 48, 22, 2900),
  // Intel LGA1851 — Core Ultra 200S / 200S Plus
  cpu('cu9-285k', 'Intel', 'Intel Core Ultra 9 285K', 'LGA1851', 24, 24, 5.7, 250, true, false, 86, 97, 21900),
  cpu('cu7-270kp', 'Intel', 'Intel Core Ultra 7 270K Plus', 'LGA1851', 24, 24, 5.5, 250, true, false, 87, 92, 11900, 'รุ่นปี 2026 คุ้มมากสายทำงาน'),
  cpu('cu7-265k', 'Intel', 'Intel Core Ultra 7 265K', 'LGA1851', 20, 20, 5.5, 250, true, false, 83, 82, 10900),
  cpu('cu7-265kf', 'Intel', 'Intel Core Ultra 7 265KF', 'LGA1851', 20, 20, 5.5, 250, false, false, 83, 82, 10200, 'ไม่มีกราฟิกในตัว'),
  cpu('cu5-250kp', 'Intel', 'Intel Core Ultra 5 250K Plus', 'LGA1851', 18, 18, 5.3, 159, true, false, 79, 66, 8200, 'รุ่นปี 2026'),
  cpu('cu5-245k', 'Intel', 'Intel Core Ultra 5 245K', 'LGA1851', 14, 14, 5.2, 159, true, false, 76, 57, 7900),
  cpu('cu5-225', 'Intel', 'Intel Core Ultra 5 225', 'LGA1851', 10, 10, 4.9, 121, true, false, 68, 42, 6900),
  cpu('cu5-225f', 'Intel', 'Intel Core Ultra 5 225F', 'LGA1851', 10, 10, 4.9, 121, false, false, 68, 42, 6200, 'ไม่มีกราฟิกในตัว'),
  // Intel LGA1700 — 12th–14th gen (DDR5 or DDR4 boards)
  cpu('i9-14900k', 'Intel', 'Intel Core i9-14900K', 'LGA1700', 24, 32, 6.0, 253, true, false, 89, 88, 17900),
  cpu('i7-14700k', 'Intel', 'Intel Core i7-14700K', 'LGA1700', 20, 28, 5.6, 253, true, false, 87, 80, 13900),
  cpu('i5-14600k', 'Intel', 'Intel Core i5-14600K', 'LGA1700', 14, 20, 5.3, 181, true, false, 81, 58, 9500),
  cpu('i5-14400', 'Intel', 'Intel Core i5-14400', 'LGA1700', 10, 16, 4.7, 148, true, true, 71, 42, 6700),
  cpu('i5-14400f', 'Intel', 'Intel Core i5-14400F', 'LGA1700', 10, 16, 4.7, 148, false, true, 71, 42, 5900, 'ไม่มีกราฟิกในตัว มีพัดลมแถม'),
  cpu('i5-13400f', 'Intel', 'Intel Core i5-13400F', 'LGA1700', 10, 16, 4.6, 148, false, true, 67, 40, 4900),
  cpu('i5-12400f', 'Intel', 'Intel Core i5-12400F', 'LGA1700', 6, 12, 4.4, 117, false, true, 62, 29, 3600, 'สายประหยัดยอดนิยม'),
  cpu('i3-12100f', 'Intel', 'Intel Core i3-12100F', 'LGA1700', 4, 8, 4.3, 89, false, true, 52, 17, 2500),
]

/* ---------------------------- Motherboard ---------------------------- */

const mb = (id: string, brand: string, name: string, socket: Socket, chipset: string, form: FormFactor, mem: MemType, ramSlots: number, m2: number, wifi: boolean, price: number, white?: boolean): Mobo => ({ id, brand, name, socket, chipset, form, mem, ramSlots, m2, wifi, price, white })

export const MOBOS: Mobo[] = [
  // AM5
  mb('mb-x870e-hero', 'ASUS', 'ASUS ROG CROSSHAIR X870E HERO', 'AM5', 'X870E', 'ATX', 'DDR5', 4, 5, true, 26900),
  mb('mb-x870e-strix-e', 'ASUS', 'ASUS ROG STRIX X870E-E GAMING WIFI', 'AM5', 'X870E', 'ATX', 'DDR5', 4, 5, true, 21500),
  mb('mb-x870e-carbon', 'MSI', 'MSI MPG X870E CARBON WIFI', 'AM5', 'X870E', 'ATX', 'DDR5', 4, 4, true, 18900),
  mb('mb-x870e-master', 'GIGABYTE', 'GIGABYTE X870E AORUS MASTER', 'AM5', 'X870E', 'E-ATX', 'DDR5', 4, 4, true, 19900),
  mb('mb-x870-tuf', 'ASUS', 'ASUS TUF GAMING X870-PLUS WIFI', 'AM5', 'X870', 'ATX', 'DDR5', 4, 4, true, 10900),
  mb('mb-x870-tomahawk', 'MSI', 'MSI MAG X870 TOMAHAWK WIFI', 'AM5', 'X870', 'ATX', 'DDR5', 4, 4, true, 10500),
  mb('mb-x870-elite', 'GIGABYTE', 'GIGABYTE X870 AORUS ELITE WIFI7', 'AM5', 'X870', 'ATX', 'DDR5', 4, 4, true, 9900),
  mb('mb-x870-ice', 'GIGABYTE', 'GIGABYTE X870 AORUS ELITE WIFI7 ICE', 'AM5', 'X870', 'ATX', 'DDR5', 4, 4, true, 10500, true),
  mb('mb-b850-tuf', 'ASUS', 'ASUS TUF GAMING B850-PLUS WIFI', 'AM5', 'B850', 'ATX', 'DDR5', 4, 3, true, 7500),
  mb('mb-b850-tomahawk', 'MSI', 'MSI MAG B850 TOMAHAWK MAX WIFI', 'AM5', 'B850', 'ATX', 'DDR5', 4, 3, true, 7900),
  mb('mb-b850-elite', 'GIGABYTE', 'GIGABYTE B850 AORUS ELITE WIFI7', 'AM5', 'B850', 'ATX', 'DDR5', 4, 3, true, 7400),
  mb('mb-b850m-ice', 'GIGABYTE', 'GIGABYTE B850M AORUS ELITE WIFI6E ICE', 'AM5', 'B850', 'mATX', 'DDR5', 4, 2, true, 6200, true),
  mb('mb-b850m-asrock', 'ASRock', 'ASRock B850M Pro RS WiFi', 'AM5', 'B850', 'mATX', 'DDR5', 4, 3, true, 5200),
  mb('mb-b850m-msi', 'MSI', 'MSI PRO B850M-A WIFI', 'AM5', 'B850', 'mATX', 'DDR5', 4, 2, true, 5300),
  mb('mb-b850i-strix', 'ASUS', 'ASUS ROG STRIX B850-I GAMING WIFI', 'AM5', 'B850', 'ITX', 'DDR5', 2, 2, true, 10900),
  mb('mb-b650m-prime', 'ASUS', 'ASUS PRIME B650M-A WIFI II', 'AM5', 'B650', 'mATX', 'DDR5', 4, 2, true, 4900),
  mb('mb-b650m-gplus', 'GIGABYTE', 'GIGABYTE B650M GAMING PLUS WIFI', 'AM5', 'B650', 'mATX', 'DDR5', 4, 2, true, 4600),
  mb('mb-b650m-msi', 'MSI', 'MSI PRO B650M-P', 'AM5', 'B650', 'mATX', 'DDR5', 4, 2, false, 3900),
  mb('mb-a620m-asrock', 'ASRock', 'ASRock A620M-HDV/M.2+', 'AM5', 'A620', 'mATX', 'DDR5', 2, 1, false, 2900),
  mb('mb-a620m-msi', 'MSI', 'MSI PRO A620M-E', 'AM5', 'A620', 'mATX', 'DDR5', 2, 1, false, 2700),
  // AM4
  mb('mb-b550-tomahawk', 'MSI', 'MSI MAG B550 TOMAHAWK MAX WIFI', 'AM4', 'B550', 'ATX', 'DDR4', 4, 2, true, 5200),
  mb('mb-b550m-tuf', 'ASUS', 'ASUS TUF GAMING B550M-PLUS WIFI II', 'AM4', 'B550', 'mATX', 'DDR4', 4, 2, true, 4400),
  mb('mb-b550m-ds3h', 'GIGABYTE', 'GIGABYTE B550M DS3H', 'AM4', 'B550', 'mATX', 'DDR4', 4, 2, false, 3200),
  mb('mb-b550m-asrock', 'ASRock', 'ASRock B550M Pro4', 'AM4', 'B550', 'mATX', 'DDR4', 4, 2, false, 3300),
  mb('mb-b550i-strix', 'ASUS', 'ASUS ROG STRIX B550-I GAMING', 'AM4', 'B550', 'ITX', 'DDR4', 2, 2, true, 7900),
  mb('mb-a520m-msi', 'MSI', 'MSI A520M-A PRO', 'AM4', 'A520', 'mATX', 'DDR4', 2, 1, false, 1990),
  // LGA1851
  mb('mb-z890-hero', 'ASUS', 'ASUS ROG MAXIMUS Z890 HERO', 'LGA1851', 'Z890', 'ATX', 'DDR5', 4, 6, true, 28900),
  mb('mb-z890-carbon', 'MSI', 'MSI MPG Z890 CARBON WIFI', 'LGA1851', 'Z890', 'ATX', 'DDR5', 4, 5, true, 19900),
  mb('mb-z890-tomahawk', 'MSI', 'MSI MAG Z890 TOMAHAWK WIFI', 'LGA1851', 'Z890', 'ATX', 'DDR5', 4, 4, true, 11900),
  mb('mb-z890-tuf', 'ASUS', 'ASUS TUF GAMING Z890-PLUS WIFI', 'LGA1851', 'Z890', 'ATX', 'DDR5', 4, 4, true, 11500),
  mb('mb-z890-elite', 'GIGABYTE', 'GIGABYTE Z890 AORUS ELITE WIFI7', 'LGA1851', 'Z890', 'ATX', 'DDR5', 4, 4, true, 10900),
  mb('mb-b860-tomahawk', 'MSI', 'MSI MAG B860 TOMAHAWK WIFI', 'LGA1851', 'B860', 'ATX', 'DDR5', 4, 3, true, 7600),
  mb('mb-b860m-prime', 'ASUS', 'ASUS PRIME B860M-A WIFI', 'LGA1851', 'B860', 'mATX', 'DDR5', 4, 2, true, 5600),
  mb('mb-b860m-ice', 'GIGABYTE', 'GIGABYTE B860M AORUS ELITE WIFI6E ICE', 'LGA1851', 'B860', 'mATX', 'DDR5', 4, 3, true, 6400, true),
  mb('mb-b860m-asrock', 'ASRock', 'ASRock B860M Pro RS WiFi', 'LGA1851', 'B860', 'mATX', 'DDR5', 4, 3, true, 4900),
  mb('mb-b860i-strix', 'ASUS', 'ASUS ROG STRIX B860-I GAMING WIFI', 'LGA1851', 'B860', 'ITX', 'DDR5', 2, 2, true, 9900),
  mb('mb-h810m-msi', 'MSI', 'MSI PRO H810M-B', 'LGA1851', 'H810', 'mATX', 'DDR5', 2, 1, false, 3200),
  // LGA1700
  mb('mb-z790-tomahawk', 'MSI', 'MSI MAG Z790 TOMAHAWK WIFI', 'LGA1700', 'Z790', 'ATX', 'DDR5', 4, 4, true, 10900),
  mb('mb-b760m-tuf', 'ASUS', 'ASUS TUF GAMING B760M-PLUS WIFI II', 'LGA1700', 'B760', 'mATX', 'DDR5', 4, 2, true, 5500),
  mb('mb-b760m-gx-d4', 'GIGABYTE', 'GIGABYTE B760M GAMING X AX DDR4', 'LGA1700', 'B760', 'mATX', 'DDR4', 4, 2, true, 4300),
  mb('mb-b760m-msi-d4', 'MSI', 'MSI PRO B760M-A WIFI DDR4', 'LGA1700', 'B760', 'mATX', 'DDR4', 4, 2, true, 4500),
  mb('mb-b760m-asrock-d4', 'ASRock', 'ASRock B760M Pro RS/D4', 'LGA1700', 'B760', 'mATX', 'DDR4', 4, 2, false, 3600),
  mb('mb-h610m-msi', 'MSI', 'MSI PRO H610M-E DDR4', 'LGA1700', 'H610', 'mATX', 'DDR4', 2, 1, false, 2500),
]

/* -------------------------------- RAM -------------------------------- */

const ram = (id: string, brand: string, name: string, mem: MemType, size: number, sticks: number, speed: number, cl: number, rgb: boolean, price: number, white?: boolean): Ram => ({ id, brand, name, mem, size, sticks, speed, cl, rgb, price, white })

export const RAMS: Ram[] = [
  ram('ram-kf-b-16-5600', 'Kingston', 'Kingston FURY Beast 16GB (2x8GB) DDR5-5600 CL40', 'DDR5', 16, 2, 5600, 40, false, 6500),
  ram('ram-kf-b-32-6000', 'Kingston', 'Kingston FURY Beast 32GB (2x16GB) DDR5-6000 CL36', 'DDR5', 32, 2, 6000, 36, false, 13500),
  ram('ram-kf-brgb-32-6000', 'Kingston', 'Kingston FURY Beast RGB 32GB (2x16GB) DDR5-6000 CL30', 'DDR5', 32, 2, 6000, 30, true, 14900),
  ram('ram-kf-r-32-6400', 'Kingston', 'Kingston FURY Renegade RGB 32GB (2x16GB) DDR5-6400 CL32', 'DDR5', 32, 2, 6400, 32, true, 16900),
  ram('ram-kf-b-96-6000', 'Kingston', 'Kingston FURY Beast 96GB (2x48GB) DDR5-6000 CL36', 'DDR5', 96, 2, 6000, 36, false, 42900),
  ram('ram-cor-v-32-6000', 'Corsair', 'Corsair Vengeance 32GB (2x16GB) DDR5-6000 CL30', 'DDR5', 32, 2, 6000, 30, false, 14200),
  ram('ram-cor-vrgb-32-6000', 'Corsair', 'Corsair Vengeance RGB 32GB (2x16GB) DDR5-6000 CL30', 'DDR5', 32, 2, 6000, 30, true, 14900),
  ram('ram-cor-vrgb-32-6000w', 'Corsair', 'Corsair Vengeance RGB 32GB (2x16GB) DDR5-6000 CL30 White', 'DDR5', 32, 2, 6000, 30, true, 15200, true),
  ram('ram-cor-vrgb-64-6000', 'Corsair', 'Corsair Vengeance RGB 64GB (2x32GB) DDR5-6000 CL30', 'DDR5', 64, 2, 6000, 30, true, 28900),
  ram('ram-cor-dom-32-6600', 'Corsair', 'Corsair Dominator Titanium RGB 32GB (2x16GB) DDR5-6600 CL32', 'DDR5', 32, 2, 6600, 32, true, 19900),
  ram('ram-gs-z5n-32-6000', 'G.Skill', 'G.Skill Trident Z5 Neo RGB 32GB (2x16GB) DDR5-6000 CL30', 'DDR5', 32, 2, 6000, 30, true, 15900),
  ram('ram-gs-z5n-64-6000', 'G.Skill', 'G.Skill Trident Z5 Neo RGB 64GB (2x32GB) DDR5-6000 CL30', 'DDR5', 64, 2, 6000, 30, true, 30900),
  ram('ram-gs-fx5-32-6000', 'G.Skill', 'G.Skill Flare X5 32GB (2x16GB) DDR5-6000 CL30', 'DDR5', 32, 2, 6000, 30, false, 13900),
  ram('ram-gs-m5-32-6000w', 'G.Skill', 'G.Skill Ripjaws M5 RGB 32GB (2x16GB) DDR5-6000 CL36 White', 'DDR5', 32, 2, 6000, 36, true, 13900, true),
  ram('ram-tf-delta-32-6000', 'TeamGroup', 'TeamGroup T-Force Delta RGB 32GB (2x16GB) DDR5-6000 CL30', 'DDR5', 32, 2, 6000, 30, true, 13900),
  ram('ram-tc-expert-32-6000', 'TeamGroup', 'TeamGroup T-Create Expert 32GB (2x16GB) DDR5-6000 CL30', 'DDR5', 32, 2, 6000, 30, false, 12900),
  ram('ram-xpg-lancer-32-6000', 'ADATA', 'ADATA XPG Lancer RGB 32GB (2x16GB) DDR5-6000 CL30', 'DDR5', 32, 2, 6000, 30, true, 13500),
  ram('ram-crucial-32-5600', 'Crucial', 'Crucial Pro 32GB (2x16GB) DDR5-5600 CL46', 'DDR5', 32, 2, 5600, 46, false, 11900),
  ram('ram-crucial-64-5600', 'Crucial', 'Crucial Pro 64GB (2x32GB) DDR5-5600 CL46', 'DDR5', 64, 2, 5600, 46, false, 23900),
  ram('ram-kf-b-16-3200', 'Kingston', 'Kingston FURY Beast 16GB (2x8GB) DDR4-3200 CL16', 'DDR4', 16, 2, 3200, 16, false, 3900),
  ram('ram-kf-b-32-3200', 'Kingston', 'Kingston FURY Beast 32GB (2x16GB) DDR4-3200 CL16', 'DDR4', 32, 2, 3200, 16, false, 7400),
  ram('ram-cor-lpx-16-3200', 'Corsair', 'Corsair Vengeance LPX 16GB (2x8GB) DDR4-3200 CL16', 'DDR4', 16, 2, 3200, 16, false, 3800),
  ram('ram-cor-lpx-32-3600', 'Corsair', 'Corsair Vengeance LPX 32GB (2x16GB) DDR4-3600 CL18', 'DDR4', 32, 2, 3600, 18, false, 7600),
  ram('ram-cor-rgbpro-32-3600', 'Corsair', 'Corsair Vengeance RGB Pro 32GB (2x16GB) DDR4-3600 CL18', 'DDR4', 32, 2, 3600, 18, true, 8600),
  ram('ram-gs-rv-32-3600', 'G.Skill', 'G.Skill Ripjaws V 32GB (2x16GB) DDR4-3600 CL18', 'DDR4', 32, 2, 3600, 18, false, 7500),
  ram('ram-gs-tz-32-3600', 'G.Skill', 'G.Skill Trident Z RGB 32GB (2x16GB) DDR4-3600 CL18', 'DDR4', 32, 2, 3600, 18, true, 8500),
  ram('ram-tf-vulcan-16-3200', 'TeamGroup', 'TeamGroup T-Force Vulcan Z 16GB (2x8GB) DDR4-3200 CL16', 'DDR4', 16, 2, 3200, 16, false, 3500),
]

/* -------------------------------- GPU -------------------------------- */

const gpu = (id: string, brand: string, name: string, chip: Gpu['chip'], model: string, vram: number, length: number, power: number, score: number, price: number, white?: boolean, note?: string): Gpu => ({ id, brand, name, chip, model, vram, length, power, score, price, white, note })

export const GPUS: Gpu[] = [
  // NVIDIA GeForce RTX 50
  gpu('gpu-5090-astral', 'ASUS', 'ASUS ROG Astral GeForce RTX 5090 32GB GDDR7 OC', 'NVIDIA', 'RTX 5090', 32, 358, 575, 100, 129900, false, 'แรงที่สุดในตลาด'),
  gpu('gpu-5090-trio', 'MSI', 'MSI GeForce RTX 5090 32G GAMING TRIO OC', 'NVIDIA', 'RTX 5090', 32, 359, 575, 99, 115900),
  gpu('gpu-5080-tuf', 'ASUS', 'ASUS TUF Gaming GeForce RTX 5080 16GB GDDR7 OC', 'NVIDIA', 'RTX 5080', 16, 348, 360, 78, 56900),
  gpu('gpu-5080-gaming', 'GIGABYTE', 'GIGABYTE GeForce RTX 5080 GAMING OC 16G', 'NVIDIA', 'RTX 5080', 16, 340, 360, 78, 52900),
  gpu('gpu-5070ti-ventus', 'MSI', 'MSI GeForce RTX 5070 Ti 16G VENTUS 3X OC', 'NVIDIA', 'RTX 5070 Ti', 16, 303, 300, 70, 36900),
  gpu('gpu-5070ti-prime', 'ASUS', 'ASUS PRIME GeForce RTX 5070 Ti 16GB GDDR7 OC', 'NVIDIA', 'RTX 5070 Ti', 16, 304, 300, 70, 37900),
  gpu('gpu-5070ti-aero', 'GIGABYTE', 'GIGABYTE GeForce RTX 5070 Ti AERO OC 16G', 'NVIDIA', 'RTX 5070 Ti', 16, 304, 300, 70, 39900, true),
  gpu('gpu-5070-zotac', 'ZOTAC', 'ZOTAC GAMING GeForce RTX 5070 Twin Edge OC 12GB', 'NVIDIA', 'RTX 5070', 12, 229, 250, 58, 23900, false, 'สั้น ใส่เคสเล็กได้'),
  gpu('gpu-5070-shadow', 'MSI', 'MSI GeForce RTX 5070 12G SHADOW 2X OC', 'NVIDIA', 'RTX 5070', 12, 231, 250, 58, 22900),
  gpu('gpu-5070-prime', 'ASUS', 'ASUS PRIME GeForce RTX 5070 12GB GDDR7 OC', 'NVIDIA', 'RTX 5070', 12, 304, 250, 58, 24900),
  gpu('gpu-5070-eagle', 'GIGABYTE', 'GIGABYTE GeForce RTX 5070 EAGLE OC SFF 12G', 'NVIDIA', 'RTX 5070', 12, 304, 250, 58, 24700, true),
  gpu('gpu-5060ti16-prime', 'ASUS', 'ASUS PRIME GeForce RTX 5060 Ti 16GB GDDR7 OC', 'NVIDIA', 'RTX 5060 Ti 16GB', 16, 304, 180, 45, 19900),
  gpu('gpu-5060ti16-ventus', 'MSI', 'MSI GeForce RTX 5060 Ti 16G VENTUS 2X OC PLUS', 'NVIDIA', 'RTX 5060 Ti 16GB', 16, 197, 180, 45, 19500),
  gpu('gpu-5060ti8-inno', 'INNO3D', 'INNO3D GeForce RTX 5060 Ti 8GB TWIN X2', 'NVIDIA', 'RTX 5060 Ti 8GB', 8, 225, 180, 42, 14900),
  gpu('gpu-5060-windforce', 'GIGABYTE', 'GIGABYTE GeForce RTX 5060 WINDFORCE MAX OC 8G', 'NVIDIA', 'RTX 5060', 8, 199, 145, 37, 11700),
  gpu('gpu-5060-dual', 'ASUS', 'ASUS Dual GeForce RTX 5060 8GB GDDR7 OC', 'NVIDIA', 'RTX 5060', 8, 228, 145, 37, 12500, true),
  gpu('gpu-5050-zotac', 'ZOTAC', 'ZOTAC GAMING GeForce RTX 5050 Twin Edge OC 8GB', 'NVIDIA', 'RTX 5050', 8, 209, 130, 30, 9900),
  gpu('gpu-4060-ventus', 'MSI', 'MSI GeForce RTX 4060 VENTUS 2X BLACK 8G OC', 'NVIDIA', 'RTX 4060', 8, 199, 115, 33, 10500),
  gpu('gpu-3050-windforce', 'GIGABYTE', 'GIGABYTE GeForce RTX 3050 WINDFORCE OC 6G', 'NVIDIA', 'RTX 3050 6GB', 6, 191, 70, 15, 6900, false, 'ไม่ต้องต่อไฟเลี้ยงเพิ่ม'),
  // AMD Radeon RX 9000 / 7000
  gpu('gpu-9070xt-nitro', 'SAPPHIRE', 'SAPPHIRE NITRO+ AMD Radeon RX 9070 XT 16GB', 'AMD', 'RX 9070 XT', 16, 315, 340, 69, 29900),
  gpu('gpu-9070xt-reddevil', 'PowerColor', 'PowerColor Red Devil AMD Radeon RX 9070 XT 16GB', 'AMD', 'RX 9070 XT', 16, 340, 340, 69, 28900),
  gpu('gpu-9070xt-tuf', 'ASUS', 'ASUS TUF Gaming Radeon RX 9070 XT OC 16GB', 'AMD', 'RX 9070 XT', 16, 331, 340, 69, 29500),
  gpu('gpu-9070xt-pulse', 'SAPPHIRE', 'SAPPHIRE PULSE AMD Radeon RX 9070 XT 16GB', 'AMD', 'RX 9070 XT', 16, 314, 304, 68, 24900, false, 'คุ้มสุดของระดับ 1440p'),
  gpu('gpu-9070-pulse', 'SAPPHIRE', 'SAPPHIRE PULSE AMD Radeon RX 9070 16GB', 'AMD', 'RX 9070', 16, 289, 220, 62, 22500),
  gpu('gpu-9070-swift', 'XFX', 'XFX Swift AMD Radeon RX 9070 16GB White', 'AMD', 'RX 9070', 16, 331, 220, 62, 22900, true),
  gpu('gpu-9060xt16-pulse', 'SAPPHIRE', 'SAPPHIRE PULSE AMD Radeon RX 9060 XT 16GB', 'AMD', 'RX 9060 XT 16GB', 16, 240, 160, 44, 15900),
  gpu('gpu-9060xt16-hellhound', 'PowerColor', 'PowerColor Hellhound Spectral White RX 9060 XT 16GB', 'AMD', 'RX 9060 XT 16GB', 16, 248, 160, 44, 15500, true),
  gpu('gpu-9060xt8-challenger', 'ASRock', 'ASRock Radeon RX 9060 XT Challenger 8GB', 'AMD', 'RX 9060 XT 8GB', 8, 230, 150, 41, 11900),
  gpu('gpu-7600-pulse', 'SAPPHIRE', 'SAPPHIRE PULSE AMD Radeon RX 7600 8GB', 'AMD', 'RX 7600', 8, 240, 165, 28, 8900),
  // Intel Arc
  gpu('gpu-b580-le', 'Intel', 'Intel Arc B580 Limited Edition 12GB', 'Intel', 'Arc B580', 12, 272, 190, 33, 9900, false, 'แรม 12GB ในราคาประหยัด'),
  gpu('gpu-b580-asrock', 'ASRock', 'ASRock Intel Arc B580 Challenger OC 12GB', 'Intel', 'Arc B580', 12, 270, 190, 33, 9500),
  gpu('gpu-b570-sparkle', 'Sparkle', 'Sparkle Intel Arc B570 GUARDIAN OC 10GB', 'Intel', 'Arc B570', 10, 250, 150, 29, 8500),
]

/* ------------------------------ Storage ------------------------------ */

const st = (id: string, brand: string, name: string, kind: Storage['kind'], size: number, read: number, price: number): Storage => ({ id, brand, name, kind, size, read, price })

export const STORAGE: Storage[] = [
  st('ssd-9100pro-1', 'Samsung', 'Samsung 9100 PRO 1TB PCIe 5.0 NVMe M.2', 'NVMe Gen5', 1000, 14700, 6900),
  st('ssd-9100pro-2', 'Samsung', 'Samsung 9100 PRO 2TB PCIe 5.0 NVMe M.2', 'NVMe Gen5', 2000, 14700, 11900),
  st('ssd-t705-2', 'Crucial', 'Crucial T705 2TB PCIe 5.0 NVMe M.2', 'NVMe Gen5', 2000, 14500, 11500),
  st('ssd-sn8100-2', 'WD', 'WD_BLACK SN8100 2TB PCIe 5.0 NVMe M.2', 'NVMe Gen5', 2000, 14900, 11900),
  st('ssd-990pro-1', 'Samsung', 'Samsung 990 PRO 1TB PCIe 4.0 NVMe M.2', 'NVMe Gen4', 1000, 7450, 4900),
  st('ssd-990pro-2', 'Samsung', 'Samsung 990 PRO 2TB PCIe 4.0 NVMe M.2', 'NVMe Gen4', 2000, 7450, 8900),
  st('ssd-990evop-1', 'Samsung', 'Samsung 990 EVO Plus 1TB NVMe M.2', 'NVMe Gen4', 1000, 7150, 3900),
  st('ssd-990evop-2', 'Samsung', 'Samsung 990 EVO Plus 2TB NVMe M.2', 'NVMe Gen4', 2000, 7250, 6900),
  st('ssd-sn850x-1', 'WD', 'WD_BLACK SN850X 1TB PCIe 4.0 NVMe M.2', 'NVMe Gen4', 1000, 7300, 4500),
  st('ssd-sn850x-2', 'WD', 'WD_BLACK SN850X 2TB PCIe 4.0 NVMe M.2', 'NVMe Gen4', 2000, 7300, 8200),
  st('ssd-sn5000-1', 'WD', 'WD Blue SN5000 1TB PCIe 4.0 NVMe M.2', 'NVMe Gen4', 1000, 5150, 3300),
  st('ssd-sn5000-2', 'WD', 'WD Blue SN5000 2TB PCIe 4.0 NVMe M.2', 'NVMe Gen4', 2000, 5150, 6200),
  st('ssd-kc3000-1', 'Kingston', 'Kingston KC3000 1TB PCIe 4.0 NVMe M.2', 'NVMe Gen4', 1000, 7000, 3900),
  st('ssd-nv3-1', 'Kingston', 'Kingston NV3 1TB PCIe 4.0 NVMe M.2', 'NVMe Gen4', 1000, 6000, 2700),
  st('ssd-nv3-2', 'Kingston', 'Kingston NV3 2TB PCIe 4.0 NVMe M.2', 'NVMe Gen4', 2000, 6000, 4900),
  st('ssd-p3plus-1', 'Crucial', 'Crucial P3 Plus 1TB PCIe 4.0 NVMe M.2', 'NVMe Gen4', 1000, 5000, 2800),
  st('ssd-t500-1', 'Crucial', 'Crucial T500 1TB PCIe 4.0 NVMe M.2', 'NVMe Gen4', 1000, 7300, 3600),
  st('ssd-nm790-1', 'Lexar', 'Lexar NM790 1TB PCIe 4.0 NVMe M.2', 'NVMe Gen4', 1000, 7400, 3000),
  st('ssd-nm790-2', 'Lexar', 'Lexar NM790 2TB PCIe 4.0 NVMe M.2', 'NVMe Gen4', 2000, 7400, 5600),
  st('ssd-870evo-1', 'Samsung', 'Samsung 870 EVO 1TB SATA 2.5"', 'SATA SSD', 1000, 560, 3900),
  st('ssd-mx500-1', 'Crucial', 'Crucial MX500 1TB SATA 2.5"', 'SATA SSD', 1000, 560, 3200),
  st('hdd-barracuda-2', 'Seagate', 'Seagate BarraCuda 2TB 7200RPM HDD', 'HDD', 2000, 220, 2300),
  st('hdd-barracuda-4', 'Seagate', 'Seagate BarraCuda 4TB 5400RPM HDD', 'HDD', 4000, 190, 3900),
  st('hdd-wdblue-2', 'WD', 'WD Blue 2TB 7200RPM HDD', 'HDD', 2000, 215, 2300),
]

/* -------------------------------- PSU -------------------------------- */

const psu = (id: string, brand: string, name: string, watt: number, rating: Psu['rating'], modular: Psu['modular'], form: PsuForm, atx3: boolean, price: number): Psu => ({ id, brand, name, watt, rating, modular, form, atx3, price })

export const PSUS: Psu[] = [
  psu('psu-a650bn', 'MSI', 'MSI MAG A650BN 650W 80+ Bronze', 650, '80+ Bronze', 'No', 'ATX', false, 1990),
  psu('psu-mwe550', 'Cooler Master', 'Cooler Master MWE 550 Bronze V3', 550, '80+ Bronze', 'No', 'ATX', false, 1690),
  psu('psu-csk650', 'Antec', 'Antec CSK650 650W 80+ Bronze', 650, '80+ Bronze', 'No', 'ATX', false, 1790),
  psu('psu-pn750m', 'DeepCool', 'DeepCool PN750M 750W 80+ Gold ATX 3.1', 750, '80+ Gold', 'Full', 'ATX', true, 3000),
  psu('psu-pn850m', 'DeepCool', 'DeepCool PN850M 850W 80+ Gold ATX 3.1', 850, '80+ Gold', 'Full', 'ATX', true, 3400),
  psu('psu-a750gl', 'MSI', 'MSI MAG A750GL PCIE5 750W 80+ Gold', 750, '80+ Gold', 'Full', 'ATX', true, 3300),
  psu('psu-a850g', 'MSI', 'MSI MPG A850G PCIE5 850W 80+ Gold', 850, '80+ Gold', 'Full', 'ATX', true, 4500),
  psu('psu-a1000g', 'MSI', 'MSI MPG A1000G PCIE5 1000W 80+ Gold', 1000, '80+ Gold', 'Full', 'ATX', true, 6300),
  psu('psu-rm750e', 'Corsair', 'Corsair RM750e 750W 80+ Gold ATX 3.1', 750, '80+ Gold', 'Full', 'ATX', true, 3900),
  psu('psu-rm850e', 'Corsair', 'Corsair RM850e 850W 80+ Gold ATX 3.1', 850, '80+ Gold', 'Full', 'ATX', true, 4500),
  psu('psu-rm1000x', 'Corsair', 'Corsair RM1000x 1000W 80+ Gold ATX 3.1', 1000, '80+ Gold', 'Full', 'ATX', true, 6900),
  psu('psu-hx1500i', 'Corsair', 'Corsair HX1500i 1500W 80+ Platinum', 1500, '80+ Platinum', 'Full', 'ATX', true, 13900),
  psu('psu-sf750', 'Corsair', 'Corsair SF750 750W 80+ Platinum SFX', 750, '80+ Platinum', 'Full', 'SFX', false, 6500),
  psu('psu-gx750', 'Seasonic', 'Seasonic FOCUS GX-750 ATX 3.1 80+ Gold', 750, '80+ Gold', 'Full', 'ATX', true, 4200),
  psu('psu-gx850', 'Seasonic', 'Seasonic FOCUS GX-850 ATX 3.1 80+ Gold', 850, '80+ Gold', 'Full', 'ATX', true, 4900),
  psu('psu-gx1000', 'Seasonic', 'Seasonic FOCUS GX-1000 ATX 3.1 80+ Gold', 1000, '80+ Gold', 'Full', 'ATX', true, 6500),
  psu('psu-vertex1200', 'Seasonic', 'Seasonic VERTEX GX-1200 80+ Gold', 1200, '80+ Gold', 'Full', 'ATX', true, 8900),
  psu('psu-gfa3-750', 'Thermaltake', 'Thermaltake Toughpower GF A3 750W 80+ Gold', 750, '80+ Gold', 'Full', 'ATX', true, 3500),
  psu('psu-gfa3-850', 'Thermaltake', 'Thermaltake Toughpower GF A3 850W 80+ Gold', 850, '80+ Gold', 'Full', 'ATX', true, 3990),
  psu('psu-mwe850g', 'Cooler Master', 'Cooler Master MWE Gold 850 V3 ATX 3.1', 850, '80+ Gold', 'Full', 'ATX', true, 3600),
  psu('psu-pp12m-850', 'be quiet!', 'be quiet! Pure Power 12 M 850W 80+ Gold', 850, '80+ Gold', 'Full', 'ATX', true, 4900),
  psu('psu-tuf850', 'ASUS', 'ASUS TUF Gaming 850W 80+ Gold', 850, '80+ Gold', 'Full', 'ATX', true, 4500),
  psu('psu-strix1000', 'ASUS', 'ASUS ROG STRIX 1000W 80+ Gold Aura Edition', 1000, '80+ Gold', 'Full', 'ATX', true, 8500),
  psu('psu-ne850g', 'Antec', 'Antec NE850G M ATX 3.1 80+ Gold', 850, '80+ Gold', 'Full', 'ATX', true, 3700),
  psu('psu-sx1000', 'SilverStone', 'SilverStone SX1000 Platinum SFX-L 1000W', 1000, '80+ Platinum', 'Full', 'SFX', true, 8900),
]

/* ------------------------------ Coolers ------------------------------ */

const cool = (id: string, brand: string, name: string, kind: Cooler['kind'], size: number, tdp: number, rgb: boolean, price: number, white?: boolean, note?: string): Cooler => ({ id, brand, name, kind, size, tdp, rgb, price, white, note })

export const COOLERS: Cooler[] = [
  cool('cool-ax120', 'Thermalright', 'Thermalright Assassin X 120 Refined SE', 'air', 148, 200, false, 690),
  cool('cool-se224', 'ID-COOLING', 'ID-COOLING SE-224-XTS', 'air', 154, 220, false, 690),
  cool('cool-ak400', 'DeepCool', 'DeepCool AK400', 'air', 155, 220, false, 1090),
  cool('cool-212', 'Cooler Master', 'Cooler Master Hyper 212 Black', 'air', 152, 180, false, 1190),
  cool('cool-pa120se', 'Thermalright', 'Thermalright Peerless Assassin 120 SE', 'air', 155, 245, false, 1290, false, 'ฮีตซิงก์คุ้มที่สุด'),
  cool('cool-ps120se', 'Thermalright', 'Thermalright Phantom Spirit 120 SE ARGB', 'air', 154, 260, true, 1490),
  cool('cool-ak620d', 'DeepCool', 'DeepCool AK620 Digital', 'air', 162, 260, true, 2600),
  cool('cool-u12s', 'Noctua', 'Noctua NH-U12S redux', 'air', 158, 180, false, 2300),
  cool('cool-l12s', 'Noctua', 'Noctua NH-L12S (Low Profile)', 'air', 70, 95, false, 2500, false, 'เตี้ย สำหรับเคส ITX'),
  cool('cool-drp5', 'be quiet!', 'be quiet! Dark Rock Pro 5', 'air', 168, 270, false, 4500),
  cool('cool-d15g2', 'Noctua', 'Noctua NH-D15 G2', 'air', 168, 250, false, 5900),
  cool('cool-a13-240', 'MSI', 'MSI MAG CORELIQUID A13 240', 'aio', 240, 220, true, 2600),
  cool('cool-lf3-240', 'ARCTIC', 'ARCTIC Liquid Freezer III Pro 240', 'aio', 240, 250, false, 3300),
  cool('cool-fw360', 'Thermalright', 'Thermalright Frozen Warframe 360 White', 'aio', 360, 280, true, 3300, true),
  cool('cool-ls720se', 'DeepCool', 'DeepCool LS720 SE 360 ARGB', 'aio', 360, 280, true, 3500),
  cool('cool-lf3-360', 'ARCTIC', 'ARCTIC Liquid Freezer III Pro 360', 'aio', 360, 300, false, 4200, false, 'น้ำ 360 ที่เย็นและคุ้มมาก'),
  cool('cool-kraken240', 'NZXT', 'NZXT Kraken 240 RGB', 'aio', 240, 230, true, 4500),
  cool('cool-galahad360', 'Lian Li', 'Lian Li GALAHAD II TRINITY 360 White', 'aio', 360, 300, true, 6500, true),
  cool('cool-titan360', 'Corsair', 'Corsair iCUE LINK TITAN 360 RX RGB', 'aio', 360, 300, true, 7900),
  cool('cool-kraken-elite360', 'NZXT', 'NZXT Kraken Elite 360 RGB (LCD)', 'aio', 360, 300, true, 10900),
  cool('cool-ryujin3', 'ASUS', 'ASUS ROG RYUJIN III 360 ARGB', 'aio', 360, 320, true, 11900),
]

/* ------------------------------- Cases ------------------------------- */

const ALL_FORMS: FormFactor[] = ['E-ATX', 'ATX', 'mATX', 'ITX']
const ATX_DOWN: FormFactor[] = ['ATX', 'mATX', 'ITX']
const MATX_DOWN: FormFactor[] = ['mATX', 'ITX']

const box = (id: string, brand: string, name: string, forms: FormFactor[], gpuMax: number, coolerMax: number, radMax: number, psuForm: PsuForm, dim: [number, number, number], color: string, glass: boolean, price: number, note?: string): PcCase => ({
  id, brand, name, forms, gpuMax, coolerMax, radMax, psu: psuForm, dim: { w: dim[0], h: dim[1], d: dim[2] }, color, glass, price, note,
})

export const CASES: PcCase[] = [
  box('case-o11evo', 'Lian Li', 'Lian Li O11 Dynamic EVO', ALL_FORMS, 426, 167, 360, 'ATX', [28.5, 46, 46.5], '#1b1c22', true, 5900, 'ตู้ปลากระจกสองด้าน ยอดฮิต'),
  box('case-o11evo-w', 'Lian Li', 'Lian Li O11 Dynamic EVO White', ALL_FORMS, 426, 167, 360, 'ATX', [28.5, 46, 46.5], '#eceff4', true, 6200),
  box('case-o11vc', 'Lian Li', 'Lian Li O11 Vision Compact', ATX_DOWN, 360, 167, 360, 'ATX', [30, 45, 44], '#1b1c22', true, 3990),
  box('case-lancool217', 'Lian Li', 'Lian Li LANCOOL 217', ALL_FORMS, 400, 180, 360, 'ATX', [23.8, 51.6, 48.2], '#1b1c22', true, 3800),
  box('case-a3matx', 'Lian Li', 'Lian Li A3-mATX Wood', MATX_DOWN, 415, 165, 360, 'ATX', [19.4, 30.8, 44.1], '#2b2d33', true, 2990, 'เล็กแต่ใส่การ์ดจอยาวได้ หน้าไม้'),
  box('case-h6', 'NZXT', 'NZXT H6 Flow', ATX_DOWN, 365, 163, 360, 'ATX', [28.7, 43.5, 41.5], '#1b1c22', true, 3990),
  box('case-h5', 'NZXT', 'NZXT H5 Flow (2024) White', ATX_DOWN, 365, 165, 280, 'ATX', [22.7, 46.4, 44.6], '#f4f4f5', true, 3190),
  box('case-h9', 'NZXT', 'NZXT H9 Flow (2024)', ATX_DOWN, 460, 165, 360, 'ATX', [29, 49.5, 46.6], '#1b1c22', true, 5900),
  box('case-4000d', 'Corsair', 'Corsair 4000D Airflow', ALL_FORMS, 360, 170, 360, 'ATX', [23, 46.6, 45.3], '#1b1c22', true, 3190),
  box('case-3500x', 'Corsair', 'Corsair 3500X ARGB', ATX_DOWN, 410, 170, 360, 'ATX', [24.6, 45.1, 46.5], '#f4f4f5', true, 3690),
  box('case-6500x', 'Corsair', 'Corsair 6500X', ALL_FORMS, 400, 190, 360, 'ATX', [30, 49.3, 46.6], '#1b1c22', true, 7900),
  box('case-north', 'Fractal Design', 'Fractal Design North Charcoal Black (Walnut)', ATX_DOWN, 355, 170, 360, 'ATX', [21.5, 47, 44.7], '#2b2d33', true, 5290, 'หน้าไม้วอลนัท เข้ากับห้องโทนไม้'),
  box('case-popair', 'Fractal Design', 'Fractal Design Pop Air RGB', ATX_DOWN, 405, 170, 280, 'ATX', [21.5, 47.4, 45.4], '#1b1c22', true, 2590),
  box('case-terra', 'Fractal Design', 'Fractal Design Terra (ITX)', ['ITX'], 322, 77, 0, 'SFX', [15.5, 21.7, 34], '#3a3f48', false, 5900, 'ITX ขนาด 10 ลิตร หน้าไม้'),
  box('case-nr200p', 'Cooler Master', 'Cooler Master MasterBox NR200P V2', ['ITX'], 336, 67, 280, 'SFX', [18.5, 29.2, 37.6], '#1b1c22', true, 3690),
  box('case-dan-a4', 'Lian Li', 'Lian Li DAN A4-H2O (ITX)', ['ITX'], 322, 55, 240, 'SFX', [12.6, 24.2, 37.6], '#8a8f99', true, 4300),
  box('case-air903', 'Montech', 'Montech AIR 903 MAX', ALL_FORMS, 400, 180, 360, 'ATX', [24, 48.8, 48], '#1b1c22', true, 2690, 'แถมพัดลม 4 ตัว ราคาคุ้ม'),
  box('case-king95', 'Montech', 'Montech KING 95 PRO', ALL_FORMS, 420, 175, 360, 'ATX', [28.5, 47.2, 47], '#1b1c22', true, 4290),
  box('case-xr', 'Montech', 'Montech XR White', ATX_DOWN, 420, 170, 360, 'ATX', [22.8, 47.5, 43.6], '#f4f4f5', true, 2490),
  box('case-nv7', 'Phanteks', 'Phanteks NV7', ALL_FORMS, 450, 180, 420, 'ATX', [30, 57, 54], '#1b1c22', true, 7900),
  box('case-xtpro', 'Phanteks', 'Phanteks XT PRO Ultra', ALL_FORMS, 415, 184, 360, 'ATX', [23, 47.1, 46], '#1b1c22', true, 2990),
  box('case-y60', 'HYTE', 'HYTE Y60', ATX_DOWN, 375, 160, 360, 'ATX', [28.5, 46.2, 45.6], '#f4f4f5', true, 6990),
  box('case-y70', 'HYTE', 'HYTE Y70 Touch Infinite', ALL_FORMS, 422, 180, 360, 'ATX', [32, 51, 47], '#1b1c22', true, 15900, 'มีจอสัมผัสในตัว'),
  box('case-c8', 'Antec', 'Antec C8 ARGB', ALL_FORMS, 445, 185, 360, 'ATX', [24.7, 49.5, 46], '#1b1c22', true, 3900),
  box('case-ch560', 'DeepCool', 'DeepCool CH560', ALL_FORMS, 380, 175, 360, 'ATX', [23, 47.7, 46.6], '#1b1c22', true, 2490),
  box('case-gt502', 'ASUS', 'ASUS TUF Gaming GT502', ATX_DOWN, 400, 163, 360, 'ATX', [28.5, 46.2, 45], '#1b1c22', true, 4900),
  box('case-d31', 'Jonsbo', 'Jonsbo D31 MESH (mATX)', MATX_DOWN, 400, 168, 360, 'ATX', [20.5, 44.9, 39.9], '#1b1c22', true, 2290),
]

/* ----------------------------- Slots ----------------------------- */

export type PcSlot = 'cpu' | 'mobo' | 'ram' | 'gpu' | 'storage' | 'psu' | 'cooler' | 'case'

export const SLOTS: { id: PcSlot; label: string; en: string; required: boolean; hint: string }[] = [
  { id: 'cpu', label: 'ซีพียู', en: 'CPU', required: true, hint: 'สมองของคอม เลือกก่อนเพื่อกรองเมนบอร์ดที่ใช้ได้' },
  { id: 'mobo', label: 'เมนบอร์ด', en: 'Motherboard', required: true, hint: 'ต้องซ็อกเก็ตตรงกับซีพียู และกำหนดชนิดแรม' },
  { id: 'ram', label: 'แรม', en: 'Memory', required: true, hint: 'เล่นเกมแนะนำ 32GB · ทำงานหนัก 64GB ขึ้นไป' },
  { id: 'gpu', label: 'การ์ดจอ', en: 'Graphics card', required: false, hint: 'ตัวกำหนดความแรงในการเล่นเกมมากที่สุด' },
  { id: 'storage', label: 'SSD / HDD', en: 'Storage', required: true, hint: 'แนะนำ NVMe อย่างน้อย 1TB สำหรับเกมยุคนี้' },
  { id: 'cooler', label: 'ชุดระบายความร้อน', en: 'CPU cooler', required: false, hint: 'บางซีพียูมีพัดลมแถม รุ่นแรงๆ ต้องซื้อเพิ่ม' },
  { id: 'psu', label: 'พาวเวอร์ซัพพลาย', en: 'Power supply', required: true, hint: 'ระบบคำนวณวัตต์ที่ควรใช้ให้อัตโนมัติ' },
  { id: 'case', label: 'เคส', en: 'Case', required: true, hint: 'ต้องรองรับขนาดเมนบอร์ด ความยาวการ์ดจอ และฮีตซิงก์' },
]

export type AnyPart = Cpu | Mobo | Ram | Gpu | Storage | Psu | Cooler | PcCase

export const PARTS: Record<PcSlot, AnyPart[]> = {
  cpu: CPUS,
  mobo: MOBOS,
  ram: RAMS,
  gpu: GPUS,
  storage: STORAGE,
  psu: PSUS,
  cooler: COOLERS,
  case: CASES,
}

export const partById = (slot: PcSlot, id?: string | null) => (id ? PARTS[slot].find((p) => p.id === id) : undefined)

/** All coolers in the list fit every socket here (AM4/AM5/LGA1700/LGA1851 mounts included). */
export const coolerSockets = (_c: Cooler) => ALL_SOCKETS
