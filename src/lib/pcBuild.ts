import { tr } from '../i18n'
import { pcShops, type Shop } from './shop'
import { partById, type Cooler, type Cpu, type Gpu, type Mobo, type PcCase, type PcSlot, type Psu, type Ram, type Storage, type AnyPart } from '../data/pcParts'

/** A build: one part id per slot, several drives for storage. */
export interface PcBuild {
  cpu?: string
  mobo?: string
  ram?: string
  gpu?: string
  storage: string[]
  psu?: string
  cooler?: string
  case?: string
}

export const EMPTY_BUILD: PcBuild = { storage: [] }

export interface Resolved {
  cpu?: Cpu
  mobo?: Mobo
  ram?: Ram
  gpu?: Gpu
  storage: Storage[]
  psu?: Psu
  cooler?: Cooler
  case?: PcCase
}

export function resolve(b: PcBuild): Resolved {
  return {
    cpu: partById('cpu', b.cpu) as Cpu | undefined,
    mobo: partById('mobo', b.mobo) as Mobo | undefined,
    ram: partById('ram', b.ram) as Ram | undefined,
    gpu: partById('gpu', b.gpu) as Gpu | undefined,
    storage: b.storage.map((id) => partById('storage', id) as Storage | undefined).filter((s): s is Storage => !!s),
    psu: partById('psu', b.psu) as Psu | undefined,
    cooler: partById('cooler', b.cooler) as Cooler | undefined,
    case: partById('case', b.case) as PcCase | undefined,
  }
}

/** Fans, drives, board, RGB: the rest of the system under load (W). */
const REST_W = 75

export function powerDraw(r: Resolved) {
  const cpu = r.cpu?.power ?? 0
  const gpu = r.gpu?.power ?? 0
  const drives = r.storage.reduce((s, d) => s + (d.kind === 'HDD' ? 8 : 6), 0)
  const peak = cpu + gpu + REST_W + drives
  // Leave ~30% headroom for spikes and to run the PSU in its efficient range; round up to 50 W.
  const recommended = Math.max(450, Math.ceil((peak * 1.3) / 50) * 50)
  return { peak, recommended }
}

export type Issue = { level: 'error' | 'warn' | 'ok'; slot?: PcSlot; text: string }

/**
 * Why `part` does not fit the rest of the build (null = fits). Used both to grey out
 * choices in the picker and for the issues list.
 */
export function incompatibility(slot: PcSlot, part: AnyPart, r: Resolved): string | null {
  switch (slot) {
    case 'cpu': {
      const c = part as Cpu
      if (r.mobo && r.mobo.socket !== c.socket) return tr('ซ็อกเก็ต {0} ไม่ตรงกับเมนบอร์ด ({1})', c.socket, r.mobo.socket)
      if (r.ram && !c.mem.includes(r.ram.mem)) return tr('ซีพียูนี้ไม่รองรับแรม {0}', r.ram.mem)
      return null
    }
    case 'mobo': {
      const m = part as Mobo
      if (r.cpu && r.cpu.socket !== m.socket) return tr('ซ็อกเก็ต {0} ไม่ตรงกับซีพียู ({1})', m.socket, r.cpu.socket)
      if (r.ram && r.ram.mem !== m.mem) return tr('บอร์ดนี้ใช้แรม {0} แต่เลือกแรม {1} ไว้', m.mem, r.ram.mem)
      if (r.ram && r.ram.sticks > m.ramSlots) return tr('บอร์ดมีช่องแรม {0} ช่อง แต่ชุดแรมมี {1} แถว', m.ramSlots, r.ram.sticks)
      if (r.case && !r.case.forms.includes(m.form)) return tr('บอร์ดขนาด {0} ใส่เคสนี้ไม่ได้', m.form)
      const nvme = r.storage.filter((s) => s.kind.startsWith('NVMe')).length
      if (nvme > m.m2) return tr('บอร์ดมีช่อง M.2 {0} ช่อง แต่เลือก SSD NVMe {1} ตัว', m.m2, nvme)
      return null
    }
    case 'ram': {
      const x = part as Ram
      if (r.mobo && r.mobo.mem !== x.mem) return tr('เมนบอร์ดใช้แรม {0}', r.mobo.mem)
      if (!r.mobo && r.cpu && !r.cpu.mem.includes(x.mem)) return tr('ซีพียูนี้ใช้แรม {0}', r.cpu.mem.join(' / '))
      if (r.mobo && x.sticks > r.mobo.ramSlots) return tr('บอร์ดมีช่องแรม {0} ช่อง', r.mobo.ramSlots)
      return null
    }
    case 'gpu': {
      const g = part as Gpu
      if (r.case && g.length > r.case.gpuMax) return tr('ยาว {0} มม. เกินที่เคสรับได้ ({1} มม.)', g.length, r.case.gpuMax)
      return null
    }
    case 'cooler': {
      const c = part as Cooler
      if (r.case) {
        if (c.kind === 'air' && c.size > r.case.coolerMax) return tr('สูง {0} มม. เกินที่เคสรับได้ ({1} มม.)', c.size, r.case.coolerMax)
        if (c.kind === 'aio' && c.size > r.case.radMax) return r.case.radMax ? tr('หม้อน้ำ {0} มม. ใหญ่เกินเคส (สูงสุด {1} มม.)', c.size, r.case.radMax) : tr('เคสนี้ใส่หม้อน้ำไม่ได้')
      }
      return null
    }
    case 'psu': {
      const p = part as Psu
      if (r.case && r.case.psu === 'SFX' && p.form === 'ATX') return tr('เคสนี้ใส่ได้เฉพาะพาวเวอร์ขนาด SFX')
      const { peak } = powerDraw(r)
      if ((r.cpu || r.gpu) && p.watt < peak) return tr('{0}W ไม่พอ ระบบกินไฟสูงสุดราว {1}W', p.watt, peak)
      return null
    }
    case 'case': {
      const k = part as PcCase
      if (r.mobo && !k.forms.includes(r.mobo.form)) return tr('ไม่รองรับบอร์ด {0}', r.mobo.form)
      if (r.gpu && r.gpu.length > k.gpuMax) return tr('การ์ดจอยาว {0} มม. แต่เคสรับได้ {1} มม.', r.gpu.length, k.gpuMax)
      if (r.cooler?.kind === 'air' && r.cooler.size > k.coolerMax) return tr('ฮีตซิงก์สูง {0} มม. แต่เคสรับได้ {1} มม.', r.cooler.size, k.coolerMax)
      if (r.cooler?.kind === 'aio' && r.cooler.size > k.radMax) return k.radMax ? tr('หม้อน้ำ {0} มม. แต่เคสรับได้ {1} มม.', r.cooler.size, k.radMax) : tr('เคสนี้ใส่หม้อน้ำไม่ได้')
      if (r.psu && k.psu === 'SFX' && r.psu.form === 'ATX') return tr('เคสใส่ได้เฉพาะพาวเวอร์ SFX')
      return null
    }
    case 'storage': {
      const s = part as Storage
      if (r.mobo && s.kind.startsWith('NVMe')) {
        const used = r.storage.filter((d) => d.kind.startsWith('NVMe')).length
        if (used >= r.mobo.m2) return tr('ช่อง M.2 บนบอร์ดเต็มแล้ว ({0} ช่อง)', r.mobo.m2)
      }
      return null
    }
  }
}

export interface Analysis {
  r: Resolved
  total: number
  peak: number
  recommended: number
  issues: Issue[]
  complete: boolean
  /** Estimated gaming level, by resolution. */
  levels: { label: string; ok: boolean; note: string }[]
  bottleneck: string | null
  /** Electricity per month (baht): 4 h gaming + 4 h light use a day. */
  monthlyCost: number
}

export const ELECTRIC_RATE = 4.2 // baht per kWh (MEA/PEA residential average incl. Ft)

export function analyze(b: PcBuild): Analysis {
  const r = resolve(b)
  const parts = [r.cpu, r.mobo, r.ram, r.gpu, ...r.storage, r.psu, r.cooler, r.case].filter(Boolean) as AnyPart[]
  const total = parts.reduce((s, p) => s + p.price, 0)
  const { peak, recommended } = powerDraw(r)
  const issues: Issue[] = []

  // Hard incompatibilities, checked once per pair (from the later slot's point of view).
  const check = (slot: PcSlot, p?: AnyPart) => {
    if (!p) return
    const why = incompatibility(slot, p, r)
    if (why) issues.push({ level: 'error', slot, text: `${p.name}: ${why}` })
  }
  check('mobo', r.mobo)
  check('ram', r.ram)
  check('gpu', r.gpu)
  check('cooler', r.cooler)
  check('psu', r.psu)
  if (r.case && r.mobo && !r.case.forms.includes(r.mobo.form)) {
    /* reported via the motherboard already */
  } else check('case', r.case)

  // No picture: no graphics card and no graphics in the CPU.
  if (r.cpu && !r.gpu && !r.cpu.igpu) issues.push({ level: 'error', slot: 'gpu', text: tr('{0} ไม่มีกราฟิกในตัว ต้องเลือกการ์ดจอ ไม่งั้นจะไม่มีภาพออกจอ', r.cpu.name) })
  // Cooling.
  if (r.cpu && !r.cooler && !r.cpu.boxCooler) issues.push({ level: 'error', slot: 'cooler', text: tr('{0} ไม่มีพัดลมแถมในกล่อง ต้องเลือกชุดระบายความร้อน', r.cpu.name) })
  if (r.cpu && r.cooler && r.cooler.tdp < r.cpu.power * 0.8) issues.push({ level: 'warn', slot: 'cooler', text: tr('{0} อาจระบายความร้อนไม่ทันซีพียูที่กินไฟ {1}W (เครื่องจะร้อนและลดความเร็วตัวเอง)', r.cooler.name, r.cpu.power) })
  // Power.
  if (r.psu && r.psu.watt >= peak && r.psu.watt < recommended) issues.push({ level: 'warn', slot: 'psu', text: tr('พาวเวอร์ {0}W พอใช้ แต่แนะนำ {1}W เผื่อไฟกระชากและอัปเกรดในอนาคต', r.psu.watt, recommended) })
  if (r.psu && r.gpu && r.gpu.chip === 'NVIDIA' && r.gpu.power > 250 && !r.psu.atx3) issues.push({ level: 'warn', slot: 'psu', text: tr('การ์ดจอรุ่นนี้ใช้หัวไฟ 12V-2x6 แนะนำพาวเวอร์ ATX 3.x ที่มีสายนี้มาให้ (ไม่ต้องใช้หัวแปลง)') })
  if (r.psu && r.case && r.case.psu === 'ATX' && r.psu.form === 'SFX') issues.push({ level: 'warn', slot: 'psu', text: tr('พาวเวอร์ SFX ใส่เคส ATX ได้ แต่ต้องใช้ขาแปลง (บางรุ่นแถมมา)') })
  // Memory.
  if (r.ram && r.ram.size < 16) issues.push({ level: 'warn', slot: 'ram', text: tr('แรมน้อยกว่า 16GB เกมสมัยนี้จะกระตุก') })
  if (r.ram && r.ram.size === 16 && r.gpu && r.gpu.score >= 55) issues.push({ level: 'warn', slot: 'ram', text: tr('การ์ดจอระดับนี้แนะนำแรม 32GB เพื่อไม่ให้แรมเป็นคอขวด') })
  if (r.cpu && r.ram && r.cpu.socket === 'AM5' && r.ram.speed > 6400) issues.push({ level: 'warn', slot: 'ram', text: tr('แรมเร็วเกิน 6000–6400 บน AM5 มักไม่ได้ประโยชน์เพิ่ม') })
  // Storage.
  if (r.storage.length && r.storage.every((s) => s.kind === 'HDD')) issues.push({ level: 'warn', slot: 'storage', text: tr('ใช้ HDD อย่างเดียวจะเปิดเครื่องและโหลดเกมช้ามาก แนะนำเพิ่ม SSD สำหรับลงวินโดวส์') })
  if (r.cpu && r.cpu.socket === 'LGA1700' && r.mobo && /B760|H610/.test(r.mobo.chipset) && /^i[579]-14/.test(r.cpu.name.split(' ').pop() ?? '')) {
    issues.push({ level: 'warn', slot: 'mobo', text: tr('บอร์ด B760/H610 บางล็อตต้องอัปเดต BIOS ก่อนใช้ซีพียู Gen 14 (สอบถามร้านให้อัปเดตให้)') })
  }

  // Balance between CPU and GPU.
  let bottleneck: string | null = null
  if (r.cpu && r.gpu) {
    // A GPU score needs roughly this much CPU (gaming index) to be fed at 1440p.
    const need = 45 + r.gpu.score * 0.5
    if (r.cpu.game < need - 8) bottleneck = tr('ซีพียูอาจเป็นคอขวดให้ {0} (เกมที่ใช้ซีพียูหนัก เช่น eSport เฟรมเรตสูงๆ จะได้ไม่เต็มที่)', r.gpu.model)
    else if (r.gpu.score < 30 && r.cpu.game > 85) bottleneck = tr('ซีพียูแรงกว่าการ์ดจอมาก ลองย้ายงบไปที่การ์ดจอจะคุ้มกว่าสำหรับเล่นเกม')
  }
  if (bottleneck) issues.push({ level: 'warn', text: bottleneck })

  // Gaming level estimate from the GPU (or the CPU's graphics).
  const g = r.gpu?.score ?? (r.cpu?.igpu ? (r.cpu.name.includes('8600G') || r.cpu.name.includes('8500G') ? 10 : 4) : 0)
  const levels = [
    { label: '1080p eSport', ok: g >= 8, note: 'Valorant / LoL / CS2' },
    { label: '1080p High', ok: g >= 28, note: tr('เกม AAA 60fps+') },
    { label: '1440p High', ok: g >= 44, note: tr('เกม AAA 60–100fps') },
    { label: '4K High', ok: g >= 68, note: tr('เกม AAA 60fps (ใช้ upscaling)') },
    { label: '4K Ultra + RT', ok: g >= 90, note: tr('เปิดทุกอย่างสุด') },
  ]

  const required: (keyof Resolved)[] = ['cpu', 'mobo', 'ram', 'psu', 'case']
  const complete = required.every((k) => !!r[k]) && r.storage.length > 0 && (!!r.gpu || !!r.cpu?.igpu) && (!!r.cooler || !!r.cpu?.boxCooler)
  if (complete && !issues.some((i) => i.level === 'error')) issues.unshift({ level: 'ok', text: tr('ทุกชิ้นเข้ากันได้ พร้อมประกอบ') })

  const gamingW = peak * 0.75
  const idleW = 70
  const kwh = ((gamingW * 4 + idleW * 4) * 30) / 1000
  const monthlyCost = Math.round(kwh * ELECTRIC_RATE)

  return { r, total, peak, recommended, issues, complete, levels, bottleneck, monthlyCost }
}

/* ------------------------------ Shops ------------------------------ */

export const SHOPS: Shop[] = pcShops([
  { id: 'jib', label: 'JIB', color: '#e11d2a', url: (q) => `https://www.jib.co.th/web/product/product_search/0?str_search=${encodeURIComponent(q)}` },
  { id: 'advice', label: 'Advice', color: '#00539b', url: (q) => `https://www.advice.co.th/product/search?keyword=${encodeURIComponent(q)}` },
  { id: 'banana', label: 'Banana', color: '#d9a400', url: (q) => `https://www.bnn.in.th/th/p?q=${encodeURIComponent(q)}` },
  { id: 'ihavecpu', label: 'iHAVECPU', color: '#b91c1c', url: (q) => `https://ihavecpu.com/product/search/${encodeURIComponent(q)}` },
])

/** Search keyword for shops: model name without long suffixes that make searches miss. */
export const shopQuery = (name: string) => name.replace(/\s*\((?:LCD|Walnut|ITX|mATX|Low Profile)\)\s*/g, ' ').replace(/\s+/g, ' ').trim()

/* --------------------------- Share links --------------------------- */

const ORDER: PcSlot[] = ['cpu', 'mobo', 'ram', 'gpu', 'psu', 'cooler', 'case']

export function encodeBuild(b: PcBuild) {
  const p = new URLSearchParams()
  for (const k of ORDER) {
    const v = b[k as Exclude<PcSlot, 'storage'>]
    if (v) p.set(k, v)
  }
  if (b.storage.length) p.set('storage', b.storage.join(','))
  return p.toString()
}

export function decodeBuild(qs: string): PcBuild | null {
  const p = new URLSearchParams(qs)
  if (![...ORDER, 'storage'].some((k) => p.has(k))) return null
  const b: PcBuild = { storage: [] }
  for (const k of ORDER) {
    const v = p.get(k)
    if (v && partById(k, v)) (b as unknown as Record<string, string>)[k] = v
  }
  b.storage = (p.get('storage') ?? '').split(',').filter((id) => partById('storage', id)).slice(0, 4)
  return b
}
