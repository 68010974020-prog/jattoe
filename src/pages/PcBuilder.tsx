import { lang, langPath, locale, tr, trx } from '../i18n'
import { lazy, Suspense, useEffect, useMemo, useState, type ReactNode } from 'react'
import { Link, useLocation, useNavigate } from 'react-router-dom'
import {
  Check, CircleAlert, CircleCheck, CircuitBoard, Cpu as CpuIcon, ExternalLink, Fan, Gpu as GpuIcon, HardDrive, MemoryStick, Monitor,
  ArrowRight, PcCase as CaseIcon, Plus, PlugZap, RotateCcw, Search, Share2, ShoppingCart, Sparkles, TriangleAlert, X, Zap,
} from 'lucide-react'
import { DemoNotice, Modal, PageHeader } from '../components/ui'
import {
  PARTS, PRICE_DATE, SLOTS,
  type AnyPart, type Cooler, type Cpu, type Gpu, type Mobo, type PcCase, type PcSlot, type Psu, type Ram, type Storage,
} from '../data/pcParts'
import { PC_PRESETS, PRESET_GROUPS, type PcPreset, type PresetGroup } from '../data/pcPresets'
import { analyze, decodeBuild, encodeBuild, incompatibility, resolve, SHOPS, shopQuery, type Resolved } from '../lib/pcBuild'
import { formatPrice } from '../lib/items'
import { MAX_DRIVES, usePcBuild } from '../store/pcBuildStore'
import { useDesigner } from '../store/designerStore'
import { toast } from '../store/toastStore'
import { trackEvent } from '../lib/analytics'
import type { Product } from '../types'
import { usePcThumbs, type ThumbJob } from '../store/pcThumbStore'
import type { PartHit } from '../components/three/PcParts3D'

// Three.js parts load on demand so the list shows up first.
const PcBuildPreview = lazy(() => import('../components/three/PcBuildPreview'))
const PcThumbRenderer = lazy(() => import('../components/three/PcThumbRenderer'))

let webgl: boolean | null = null
function hasWebGL() {
  if (webgl === null) {
    try {
      const c = document.createElement('canvas')
      webgl = !!(c.getContext('webgl2') || c.getContext('webgl'))
    } catch {
      webgl = false
    }
  }
  return webgl
}

const SLOT_ICON: Record<PcSlot, typeof CpuIcon> = {
  cpu: CpuIcon,
  mobo: CircuitBoard,
  ram: MemoryStick,
  gpu: GpuIcon,
  storage: HardDrive,
  cooler: Fan,
  psu: PlugZap,
  case: CaseIcon,
}

const gb = (n: number) => (n >= 1000 ? `${n / 1000}TB` : `${n}GB`)

/** One-line spec summary for a part. */
function specs(slot: PcSlot, p: AnyPart): string[] {
  switch (slot) {
    case 'cpu': {
      const c = p as Cpu
      return [tr('{0} คอร์ / {1} เธรด', c.cores, c.threads), `${c.boost} GHz`, c.socket, `${c.power}W`, ...(c.igpu ? [tr('มีกราฟิกในตัว')] : []), ...(c.boxCooler ? [tr('มีพัดลมแถม')] : [])]
    }
    case 'mobo': {
      const m = p as Mobo
      return [m.socket, m.chipset, m.form, m.mem, `M.2 ×${m.m2}`, ...(m.wifi ? ['Wi-Fi'] : []), ...(m.white ? [tr('สีขาว')] : [])]
    }
    case 'ram': {
      const r = p as Ram
      return [`${r.mem}-${r.speed}`, `CL${r.cl}`, `${r.sticks}×${r.size / r.sticks}GB`, ...(r.rgb ? ['RGB'] : []), ...(r.white ? [tr('สีขาว')] : [])]
    }
    case 'gpu': {
      const g = p as Gpu
      return [g.model, `${g.vram}GB`, tr('ยาว {0} มม.', g.length), `${g.power}W`, ...(g.white ? [tr('สีขาว')] : [])]
    }
    case 'storage': {
      const s = p as Storage
      return [s.kind, gb(s.size), tr('อ่าน {0} MB/s', s.read.toLocaleString(locale()))]
    }
    case 'psu': {
      const s = p as Psu
      return [`${s.watt}W`, s.rating, s.form, s.modular === 'Full' ? 'Full Modular' : s.modular === 'Semi' ? 'Semi Modular' : 'Non-Modular', ...(s.atx3 ? ['ATX 3.1'] : [])]
    }
    case 'cooler': {
      const c = p as Cooler
      return [c.kind === 'air' ? tr('ฮีตซิงก์ สูง {0} มม.', c.size) : tr('น้ำปิด {0} มม.', c.size), tr('รับได้ ~{0}W', c.tdp), ...(c.rgb ? ['RGB'] : []), ...(c.white ? [tr('สีขาว')] : [])]
    }
    case 'case': {
      const k = p as PcCase
      return [k.forms.filter((f) => f !== 'E-ATX').join(' / ') + (k.forms.includes('E-ATX') ? ' / E-ATX' : ''), tr('การ์ดจอ ≤{0} มม.', k.gpuMax), tr('ฮีตซิงก์ ≤{0} มม.', k.coolerMax), k.radMax ? tr('หม้อน้ำ ≤{0}', k.radMax) : tr('ไม่รองรับหม้อน้ำ'), tr('พาวเวอร์ {0}', k.psu)]
    }
  }
}

/** Score used to sort by performance. */
function perf(slot: PcSlot, p: AnyPart) {
  if (slot === 'cpu') return (p as Cpu).game + (p as Cpu).multi * 0.5
  if (slot === 'gpu') return (p as Gpu).score
  if (slot === 'ram') return (p as Ram).size * 1000 + (p as Ram).speed
  if (slot === 'storage') return (p as Storage).read + (p as Storage).size / 10
  if (slot === 'psu') return (p as Psu).watt
  if (slot === 'cooler') return (p as Cooler).tdp
  if (slot === 'case') return (p as PcCase).gpuMax
  return p.price
}

function ShopRow({ name, compact = false }: { name: string; compact?: boolean }) {
  const q = shopQuery(name)
  return (
    <div className={`flex flex-wrap gap-1 ${compact ? '' : 'mt-2'}`}>
      {SHOPS.map((s) => (
        <a
          key={s.id}
          href={s.url(q)}
          target="_blank"
          rel="noopener noreferrer"
          onClick={() => trackEvent('shop_click', `${s.label}: ${q}`)}
          title={tr('ค้นหา "{0}" ที่ {1}', q, s.label)}
          className="inline-flex min-h-7 items-center rounded-md px-2 py-1 text-[11px] font-semibold text-snow ring-1 ring-white/10 transition hover:brightness-125"
          style={{ background: s.color }}
        >
          {tr(s.label)}
        </a>
      ))}
    </div>
  )
}

/** 3D picture of a part (rendered in the background), with the slot icon until it is ready. */
function PartThumb({ slot, id, size = 'h-14 w-14' }: { slot: PcSlot; id: string; size?: string }) {
  const url = usePcThumbs((s) => s.map[id])
  const Icon = SLOT_ICON[slot]
  return (
    <div className={`${size} grid shrink-0 place-items-center overflow-hidden rounded-lg bg-gradient-to-br from-white/[0.06] to-white/[0.01]`}>
      {url ? <img src={url} alt="" className="h-full w-full object-contain p-0.5" draggable={false} /> : <Icon className="h-5 w-5 text-slate-600" />}
    </div>
  )
}

/* ------------------------------ Presets ------------------------------ */

const shortCpu = (n: string) => n.replace(/^(AMD|Intel)\s+/, '').replace(/^Core\s+/, '')

function PresetCard({ p, onLoad }: { p: PcPreset; onLoad: (p: PcPreset) => void }) {
  const r = useMemo(() => resolve(p.build), [p.build])
  const total = useMemo(() => analyze(p.build).total, [p.build])
  const url = usePcThumbs((s) => s.map[`build:${p.id}`])
  const specs = [r.cpu && shortCpu(r.cpu.name), r.gpu ? r.gpu.model : tr('กราฟิกในตัว'), r.ram && `${r.ram.size}GB ${r.ram.mem}`].filter(Boolean) as string[]
  return (
    <button
      onClick={() => onLoad(p)}
      className="card card-hover group flex w-64 shrink-0 snap-start flex-col overflow-hidden text-left sm:w-auto"
    >
      <div className="relative aspect-[4/3] bg-[radial-gradient(ellipse_at_center,rgba(139,92,246,0.14),transparent_70%)]">
        {url ? (
          <img src={url} alt={tr('คอมสเปค {0}', p.name)} className="h-full w-full object-contain p-2 transition duration-300 group-hover:scale-105" draggable={false} />
        ) : (
          <div className="grid h-full place-items-center"><CaseIcon className="h-8 w-8 text-slate-700" /></div>
        )}
        <span className="absolute left-2.5 top-2.5 rounded-full bg-ink-950/70 px-2 py-0.5 text-[10px] font-semibold text-primary-light backdrop-blur">{tr(p.tag)}</span>
      </div>
      <div className="flex flex-1 flex-col p-3 pt-2">
        <div className="text-sm font-semibold text-slate-100">{tr(p.name)}</div>
        <p className="mt-0.5 line-clamp-2 text-xs text-slate-400">{tr(p.text)}</p>
        <div className="mt-2 flex flex-wrap gap-1">
          {specs.map((x) => <span key={x} className="rounded-md bg-white/[0.05] px-1.5 py-0.5 text-[10px] text-slate-300">{x}</span>)}
        </div>
        <div className="mt-auto flex items-center justify-between pt-3">
          <span className="text-sm font-semibold tabular-nums text-slate-100">≈ {formatPrice(total)}</span>
          <span className="flex items-center gap-1 text-xs font-medium text-primary-light">{tr('ใช้สเปคนี้')}{' '}<ArrowRight className="h-3.5 w-3.5 transition group-hover:translate-x-0.5" /></span>
        </div>
      </div>
    </button>
  )
}

function PresetGallery({ group, setGroup, onLoad }: { group: PresetGroup | 'all'; setGroup: (g: PresetGroup | 'all') => void; onLoad: (p: PcPreset) => void }) {
  const list = group === 'all' ? PC_PRESETS : PC_PRESETS.filter((p) => p.group === group)
  const chip = (id: PresetGroup | 'all', label: string, n: number) => (
    <button
      key={id}
      onClick={() => setGroup(id)}
      aria-pressed={group === id}
      className={`shrink-0 rounded-full px-3 py-1.5 text-xs font-medium transition ${group === id ? 'bg-primary text-white' : 'bg-white/[0.05] text-slate-300 hover:bg-white/10'}`}
    >
      {tr(label)} <span className={group === id ? 'text-white/70' : 'text-slate-500'}>{n}</span>
    </button>
  )
  return (
    <section className="mb-8" aria-label={tr('สเปคคอมสำเร็จรูป')}>
      <div className="mb-3 flex flex-wrap items-end justify-between gap-2">
        <div>
          <h2 className="flex items-center gap-2 text-base font-semibold text-slate-100"><Sparkles className="h-4 w-4 text-primary-light" />{tr('สเปคสำเร็จรูป')}</h2>
          <p className="text-xs text-slate-400">{tr('จัดมาให้แล้ว เข้ากันได้ทุกชิ้น กดเลือกแล้วปรับต่อเองได้')}</p>
        </div>
      </div>
      <div className="-mx-4 mb-3 flex gap-1.5 overflow-x-auto px-4 pb-1 sm:mx-0 sm:flex-wrap sm:px-0">
        {chip('all', 'ทั้งหมด', PC_PRESETS.length)}
        {PRESET_GROUPS.map((g) => chip(g.id, g.label, PC_PRESETS.filter((p) => p.group === g.id).length))}
      </div>
      <div className="-mx-4 flex snap-x gap-3 overflow-x-auto px-4 pb-2 sm:mx-0 sm:grid sm:grid-cols-3 sm:overflow-visible sm:px-0 xl:grid-cols-4">
        {list.map((p) => <PresetCard key={p.id} p={p} onLoad={onLoad} />)}
      </div>
    </section>
  )
}

/* ------------------------------ Picker ------------------------------ */

function Picker({ slot, r, current, onPick, onClose }: { slot: PcSlot; r: Resolved; current?: string; onPick: (id: string) => void; onClose: () => void }) {
  const meta = SLOTS.find((s) => s.id === slot)!
  const [q, setQ] = useState('')
  const [brand, setBrand] = useState('ทั้งหมด')
  const [sort, setSort] = useState<'price' | 'price-desc' | 'perf'>('price')
  const [onlyFit, setOnlyFit] = useState(true)

  // When replacing a part, judge the others without the part being replaced.
  const ctx: Resolved = useMemo(() => (slot === 'storage' ? r : { ...r, [slot]: undefined }), [r, slot])
  const all = PARTS[slot]
  const brands = useMemo(() => ['ทั้งหมด', ...Array.from(new Set(all.map((p) => p.brand))).sort()], [all])

  const rows = useMemo(() => {
    const words = q.toLowerCase().split(/\s+/).filter(Boolean)
    const list = all
      .map((p) => ({ p, why: incompatibility(slot, p, ctx) }))
      .filter(({ p, why }) => {
        if (brand !== 'ทั้งหมด' && p.brand !== brand) return false
        if (onlyFit && why) return false
        const hay = `${p.name} ${specs(slot, p).join(' ')}`.toLowerCase()
        return words.every((w) => hay.includes(w))
      })
    list.sort((a, b) => (sort === 'price' ? a.p.price - b.p.price : sort === 'price-desc' ? b.p.price - a.p.price : perf(slot, b.p) - perf(slot, a.p)))
    return list
  }, [all, q, brand, onlyFit, sort, slot, ctx])

  const hidden = all.length - all.filter((p) => !incompatibility(slot, p, ctx)).length

  return (
    <Modal open onClose={onClose} title={lang() === 'th' ? `เลือก${meta.label} (${meta.en})` : tr('เลือก {0}', meta.label)} wide>
      <div className="space-y-3">
        <div className="flex flex-col gap-2 sm:flex-row">
          <label className="relative flex-1">
            <span className="sr-only">{tr('ค้นหา')}</span>
            <Search className="pointer-events-none absolute top-1/2 left-3 h-4 w-4 -translate-y-1/2 text-slate-500" />
            <input autoFocus className="input pl-9" placeholder={tr('ค้นหารุ่น เช่น 9800X3D, 5070, DDR5 6000…')} value={q} onChange={(e) => setQ(e.target.value)} />
          </label>
          <select className="input sm:w-40" value={brand} onChange={(e) => setBrand(e.target.value)} aria-label={tr('ยี่ห้อ')}>
            {brands.map((b) => <option key={b} value={b}>{tr(b)}</option>)}
          </select>
          <select className="input sm:w-44" value={sort} onChange={(e) => setSort(e.target.value as typeof sort)} aria-label={tr('เรียงตาม')}>
            <option value="price">{tr('ราคา ต่ำ → สูง')}</option>
            <option value="price-desc">{tr('ราคา สูง → ต่ำ')}</option>
            <option value="perf">{slot === 'cpu' || slot === 'gpu' ? tr('แรงที่สุดก่อน') : tr('สเปคสูงก่อน')}</option>
          </select>
        </div>
        <div className="flex flex-wrap items-center justify-between gap-2 text-xs text-slate-400">
          <label className="inline-flex cursor-pointer items-center gap-2">
            <input type="checkbox" className="accent-[var(--color-primary)]" checked={onlyFit} onChange={(e) => setOnlyFit(e.target.checked)} />
            {tr('แสดงเฉพาะรุ่นที่เข้ากับชิ้นอื่นได้')}{' '}{hidden > 0 && onlyFit && <span className="text-slate-500">{tr('(ซ่อน {0} รุ่น)', hidden)}</span>}
          </label>
          <span>{tr('{0} รุ่น · ราคาอ้างอิง {1}', rows.length, PRICE_DATE)}</span>
        </div>

        <ul className="max-h-[58vh] space-y-2 overflow-y-auto pr-1">
          {rows.map(({ p, why }) => {
            const active = p.id === current
            return (
              <li key={p.id} className={`rounded-xl border p-3 transition ${active ? 'border-primary/60 bg-primary/[0.07]' : 'border-white/[0.07] bg-white/[0.02] hover:border-white/15'}`}>
                <div className="flex items-start gap-3">
                  <PartThumb slot={slot} id={p.id} size="h-16 w-16 sm:h-20 sm:w-20" />
                  <div className="min-w-0 flex-1">
                    <div className="font-medium text-slate-100">{tr(p.name)}</div>
                    <div className="mt-1 flex flex-wrap gap-1">
                      {specs(slot, p).map((s) => <span key={s} className="rounded-md bg-white/5 px-1.5 py-0.5 text-[11px] text-slate-300">{s}</span>)}
                    </div>
                    {p.note && <div className="mt-1 text-xs text-primary-light">{tr(p.note)}</div>}
                    {why && <div className="mt-1 flex items-center gap-1 text-xs text-red-300"><CircleAlert className="h-3.5 w-3.5" />{why}</div>}
                    <ShopRow name={p.name} />
                  </div>
                  <div className="flex shrink-0 flex-col items-end gap-2">
                    <div className="text-right font-semibold tabular-nums">{formatPrice(p.price)}</div>
                    <button className={active ? 'btn-secondary !min-h-9 !px-3' : 'btn-primary !min-h-9 !px-3'} onClick={() => onPick(p.id)}>
                      {active ? <><Check className="h-4 w-4" />{tr('เลือกอยู่')}</> : tr('เลือก')}
                    </button>
                  </div>
                </div>
              </li>
            )
          })}
          {!rows.length && <li className="py-10 text-center text-sm text-slate-400">{tr('ไม่พบรุ่นที่ตรงเงื่อนไข ลองปิด “แสดงเฉพาะรุ่นที่เข้ากันได้” หรือเปลี่ยนคำค้น')}</li>}
        </ul>
      </div>
    </Modal>
  )
}

/* ------------------------------- Page ------------------------------- */

export default function PcBuilder() {
  const build = usePcBuild((s) => s.build)
  const setPart = usePcBuild((s) => s.setPart)
  const addDrive = usePcBuild((s) => s.addDrive)
  const removeDrive = usePcBuild((s) => s.removeDrive)
  const load = usePcBuild((s) => s.load)
  const clear = usePcBuild((s) => s.clear)
  const editUid = usePcBuild((s) => s.editUid)
  const setEditUid = usePcBuild((s) => s.setEditUid)
  const addProduct = useDesigner((s) => s.addProduct)
  const updateItem = useDesigner((s) => s.updateItem)
  const editing = useDesigner((s) => (editUid ? s.items.find((i) => i.uid === editUid) : undefined))
  const [group, setGroup] = useState<PresetGroup | 'all'>('all')
  const navigate = useNavigate()
  const { search } = useLocation()
  const [picking, setPicking] = useState<PcSlot | null>(null)
  const [hover, setHover] = useState<PartHit>(null)
  const gl = useMemo(() => hasWebGL(), [])

  // Opening a shared link loads that build; `?preset=<id>` (from the home page) loads a ready-made one.
  useEffect(() => {
    const preset = PC_PRESETS.find((p) => p.id === new URLSearchParams(search).get('preset'))
    if (preset) {
      load(preset.build)
      toast(tr('โหลดสเปค “{0}” แล้ว ปรับต่อได้เลย', preset.name), 'success')
      trackEvent('pc_preset', `home:${preset.id}`)
      navigate('/pc-builder', { replace: true })
      requestAnimationFrame(() => document.getElementById('pc-build')?.scrollIntoView({ block: 'start' }))
      return
    }
    const shared = decodeBuild(search)
    if (shared) {
      load(shared)
      toast(tr('โหลดสเปคจากลิงก์ที่แชร์แล้ว'), 'success')
      navigate('/pc-builder', { replace: true })
    }
  }, [search, load, navigate])

  const a = useMemo(() => analyze(build), [build])
  const r = a.r
  const errors = a.issues.filter((i) => i.level === 'error')
  const chosen: { slot: PcSlot; part: AnyPart }[] = [
    ...(['cpu', 'mobo', 'ram', 'gpu'] as const).flatMap((s) => (r[s] ? [{ slot: s as PcSlot, part: r[s] as AnyPart }] : [])),
    ...r.storage.map((d) => ({ slot: 'storage' as PcSlot, part: d as AnyPart })),
    ...(['cooler', 'psu', 'case'] as const).flatMap((s) => (r[s] ? [{ slot: s as PcSlot, part: r[s] as AnyPart }] : [])),
  ]

  // Pictures for what is on screen: chosen parts first, then the ready-made builds, then the open list.
  const thumbQueue = useMemo<ThumbJob[]>(
    () => [
      ...chosen,
      ...(group === 'all' ? PC_PRESETS : PC_PRESETS.filter((p) => p.group === group)).map((p) => ({ key: p.id, build: p.build })),
      ...PC_PRESETS.map((p) => ({ key: p.id, build: p.build })),
      ...(picking ? PARTS[picking].map((part) => ({ slot: picking, part })) : []),
    ],
    // eslint-disable-next-line react-hooks/exhaustive-deps
    [build, picking, group],
  )

  const loadPreset = (p: PcPreset) => {
    load(p.build)
    toast(tr('โหลดสเปค “{0}” แล้ว ปรับต่อได้เลย', p.name), 'success')
    trackEvent('pc_preset', p.id)
    document.getElementById('pc-build')?.scrollIntoView({ behavior: 'smooth', block: 'start' })
  }

  const pick = (id: string) => {
    if (!picking) return
    if (picking === 'storage') addDrive(id)
    else setPart(picking, id)
    setPicking(null)
  }

  const share = async () => {
    const url = `${window.location.origin}${langPath(lang(), '/pc-builder')}?${encodeBuild(build)}`
    try {
      await navigator.clipboard.writeText(url)
      toast(tr('คัดลอกลิงก์สเปคแล้ว ส่งให้เพื่อนหรือร้านได้เลย'), 'success')
    } catch {
      window.prompt(tr('คัดลอกลิงก์นี้'), url)
    }
    trackEvent('pc_share', `${chosen.length} parts`)
  }

  const copyList = async () => {
    const lines = chosen.map(({ slot, part }) => `${SLOTS.find((s) => s.id === slot)!.en}: ${part.name} — ${formatPrice(part.price)}`)
    const text = tr('สเปคคอม (JATTOE PC Builder)\n{0}\nรวม {1} · ราคาอ้างอิง {2}', lines.join('\n'), formatPrice(a.total), PRICE_DATE)
    try {
      await navigator.clipboard.writeText(text)
      toast(tr('คัดลอกรายการสเปคแล้ว'), 'success')
    } catch {
      window.prompt(tr('คัดลอกรายการนี้'), text)
    }
  }

  // Saves the computer into the room: updates the one being edited, otherwise adds a new one.
  const toDesk = () => {
    if (!r.case) return
    const k = r.case
    const snapshot = { ...build, storage: [...build.storage] }
    const name = tr('คอมประกอบ {0} · {1}', r.gpu ? r.gpu.model : r.cpu ? shortCpu(r.cpu.name) : '', k.name).replace(/\s+·\s+$/, '')
    const size = { w: k.dim.w, h: k.dim.h, d: k.dim.d }
    if (editing) {
      updateItem(editing.uid, { name, price: a.total, size, color: k.color, pcBuild: snapshot })
      toast(tr('อัปเดตคอมในห้องแล้ว'), 'success')
    } else {
      const product: Product = {
        id: `pcb-${k.id}`,
        name,
        category: 'pccase',
        kind: 'pccase',
        price: a.total,
        size,
        color: k.color,
        shop: k.name,
        description: chosen.map(({ part }) => part.name).join(' · '),
        pcBuild: snapshot,
      }
      addProduct(product)
      toast(tr('วางคอมลงในห้องแล้ว ลากย้ายตำแหน่งได้เลย'), 'success')
    }
    setEditUid(null)
    trackEvent('pc_to_designer', k.name)
    navigate('/designer')
  }
  const complete = !!(r.cpu && r.mobo && r.ram && r.storage.length && r.psu && r.case) && errors.length === 0

  return (
    <div className="section pt-10 pb-16">
      <PageHeader
        eyebrow="PC Builder"
        title={tr('จัดสเปคคอม')}
        text={tr('เลือกชิ้นส่วนรุ่นจริงที่ขายในไทย ระบบเช็กให้ว่าเข้ากันได้ไหม (ซ็อกเก็ต แรม ขนาดเคส วัตต์) คำนวณราคารวม และมีลิงก์ไปค้นหาในร้านค้าทุกชิ้น')}
        actions={
          <>
            <button className="btn-secondary" onClick={share} disabled={!chosen.length}><Share2 className="h-4 w-4" />{tr('แชร์สเปค')}</button>
            <button className="btn-ghost" onClick={() => { clear(); toast(tr('ล้างสเปคแล้ว')) }} disabled={!chosen.length}><RotateCcw className="h-4 w-4" />{tr('เริ่มใหม่')}</button>
          </>
        }
      />

      {editing && (
        <div className="mb-6 flex flex-wrap items-center gap-3 rounded-xl border border-primary/30 bg-primary/10 px-4 py-3 text-sm">
          <CaseIcon className="h-4 w-4 shrink-0 text-primary-light" />
          <span className="text-slate-200">{trx('กำลังแก้สเปค {0} ที่อยู่ในห้อง', <b className="text-white">{tr(editing.name)}</b>)}</span>
          <button className="ml-auto text-xs text-slate-400 underline-offset-2 hover:text-white hover:underline" onClick={() => setEditUid(null)}>{tr('เลิกแก้ (จัดเป็นเครื่องใหม่)')}</button>
        </div>
      )}

      <PresetGallery group={group} setGroup={setGroup} onLoad={loadPreset} />

      <h2 id="pc-build" className="mb-3 flex scroll-mt-24 items-center gap-2 text-base font-semibold text-slate-100"><CpuIcon className="h-4 w-4 text-primary-light" />{tr('จัดสเปคของคุณ')}</h2>
      <div className="grid gap-6 lg:grid-cols-[minmax(0,1fr)_380px]">
        {/* Slots */}
        <div className="space-y-3">
          {gl && (
            <div className="card relative overflow-hidden">
              <div className="h-[320px] bg-[radial-gradient(ellipse_at_center,rgba(139,92,246,0.10),transparent_70%)] sm:h-[420px]">
                <Suspense fallback={<div className="grid h-full place-items-center text-sm text-slate-500">{tr('กำลังโหลดโมเดล 3D…')}</div>}>
                  <PcBuildPreview r={r} hover={hover} setHover={setHover} onSlot={(s) => setPicking(s)} />
                </Suspense>
              </div>
              <div className="pointer-events-none absolute inset-x-0 top-0 flex items-start justify-between gap-2 p-3">
                <div className="rounded-lg bg-ink-950/70 px-2.5 py-1.5 text-xs text-slate-300 backdrop-blur">
                  {hover ? (
                    <><span className="text-slate-500">{tr(SLOTS.find((x) => x.id === hover.slot)?.label ?? '')} · </span><span className="text-slate-100">{hover.label}</span><span className="text-primary-light">{' '}{tr('· คลิกเพื่อเปลี่ยน')}</span></>
                  ) : r.case ? (
                    <>{r.case.name}{!r.case.glass && <span className="text-slate-500">{' '}{tr('(แผงข้างทึบ โชว์โปร่งเพื่อให้เห็นภายใน)')}</span>}</>
                  ) : (
                    tr('ยังไม่ได้เลือกเคส แสดงเคสตัวอย่าง')
                  )}
                </div>
              </div>
              <div className="pointer-events-none absolute inset-x-0 bottom-0 p-3 text-center text-[11px] text-slate-500">{tr('ลากเพื่อหมุน · เลื่อนเพื่อซูม · คลิกชิ้นส่วนเพื่อเปลี่ยนรุ่น · ขนาดทุกชิ้นตามสเปคจริง ชิ้นที่ใส่ไม่ได้จะเป็นสีแดง')}</div>
            </div>
          )}
          {SLOTS.map((s) => {
            const Icon = SLOT_ICON[s.id]
            const slotIssues = a.issues.filter((i) => i.slot === s.id && i.level !== 'ok')
            const bad = slotIssues.some((i) => i.level === 'error')
            const optional = (s.id === 'gpu' && r.cpu?.igpu) || (s.id === 'cooler' && r.cpu?.boxCooler)
            const parts: AnyPart[] = s.id === 'storage' ? r.storage : r[s.id] ? [r[s.id] as AnyPart] : []
            return (
              <section key={s.id} className={`card p-4 ${bad ? 'border-red-400/40' : ''}`} aria-label={tr(s.label)}>
                <div className="flex items-center gap-3">
                  <div className={`grid h-10 w-10 shrink-0 place-items-center rounded-xl ${parts.length ? 'bg-primary/15 text-primary-light' : 'bg-white/5 text-slate-400'}`}>
                    <Icon className="h-5 w-5" />
                  </div>
                  <div className="min-w-0 flex-1">
                    <div className="flex flex-wrap items-center gap-x-2">
                      <h2 className="font-semibold">{tr(s.label)}</h2>
                      {lang() === 'th' && <span className="text-xs text-slate-500">{s.en}</span>}
                      {s.required && !parts.length && !optional && <span className="text-[11px] text-amber-300/90">{tr('จำเป็น')}</span>}
                      {optional && !parts.length && <span className="text-[11px] text-slate-500">{s.id === 'gpu' ? tr('ไม่ใส่ก็ได้ ใช้กราฟิกในตัว') : tr('ไม่ใส่ก็ได้ ใช้พัดลมแถม')}</span>}
                      {s.id === 'psu' && (r.cpu || r.gpu) && <span className="text-[11px] text-slate-400">{tr('แนะนำ {0}W ขึ้นไป', a.recommended)}</span>}
                    </div>
                    {!parts.length && <p className="mt-0.5 text-xs text-slate-400">{tr(s.hint)}</p>}
                  </div>
                  <div className="shrink-0">
                    {s.id === 'storage' ? (
                      parts.length < MAX_DRIVES && (
                        <button className={parts.length ? 'btn-secondary !min-h-9 !px-3' : 'btn-primary !min-h-9 !px-3'} onClick={() => setPicking('storage')}>
                          <Plus className="h-4 w-4" />{parts.length ? tr('เพิ่มไดรฟ์') : tr('เลือก')}
                        </button>
                      )
                    ) : (
                      <button className={parts.length ? 'btn-secondary !min-h-9 !px-3' : 'btn-primary !min-h-9 !px-3'} onClick={() => setPicking(s.id)}>
                        {parts.length ? tr('เปลี่ยน') : <><Plus className="h-4 w-4" />{tr('เลือก')}</>}
                      </button>
                    )}
                  </div>
                </div>

                {parts.map((p, i) => (
                  <div key={`${p.id}-${i}`} className="mt-3 rounded-xl bg-white/[0.03] p-3 sm:ml-[52px]">
                    <div className="flex flex-col gap-2 sm:flex-row sm:items-start sm:gap-3">
                      <div className="flex min-w-0 flex-1 gap-3">
                      <PartThumb slot={s.id} id={p.id} />
                      <div className="min-w-0 flex-1">
                        <div className="font-medium text-slate-100">{tr(p.name)}</div>
                        <div className="mt-1 flex flex-wrap gap-1">
                          {specs(s.id, p).map((t) => <span key={t} className="rounded-md bg-white/5 px-1.5 py-0.5 text-[11px] text-slate-300">{t}</span>)}
                        </div>
                      </div>
                      </div>
                      <div className="flex shrink-0 items-center justify-between gap-1">
                        <span className="font-semibold tabular-nums">{formatPrice(p.price)}</span>
                        <button className="btn-icon !h-8 !w-8" aria-label={tr('เอา {0} ออก', p.name)} onClick={() => (s.id === 'storage' ? removeDrive(i) : setPart(s.id as Exclude<PcSlot, 'storage'>, undefined))}>
                          <X className="h-4 w-4" />
                        </button>
                      </div>
                    </div>
                    <ShopRow name={p.name} />
                  </div>
                ))}

                {slotIssues.map((i) => (
                  <div key={i.text} className={`mt-2 flex items-start gap-1.5 text-xs sm:ml-[52px] ${i.level === 'error' ? 'text-red-300' : 'text-amber-200/90'}`}>
                    {i.level === 'error' ? <CircleAlert className="mt-0.5 h-3.5 w-3.5 shrink-0" /> : <TriangleAlert className="mt-0.5 h-3.5 w-3.5 shrink-0" />}
                    {tr(i.text)}
                  </div>
                ))}
              </section>
            )
          })}
          <DemoNotice>
            {tr('ราคาเป็นราคาอ้างอิงโดยประมาณ ({0}) จากร้านไอทีในไทย ราคาจริงขึ้นลงทุกสัปดาห์ (ช่วงนี้แรมและ SSD ราคาสูงขึ้นมาก) กดชื่อร้านเพื่อดูราคาล่าสุด ลิงก์ร้านเป็นลิงก์ค้นหาธรรมดา ไม่ใช่ลิงก์ค่าคอมมิชชัน · ผลการเช็กความเข้ากันได้ครอบคลุมเรื่องหลัก ควรยืนยันกับร้านอีกครั้งก่อนสั่งซื้อ', PRICE_DATE)}
          </DemoNotice>
        </div>

        {/* Summary */}
        <aside className="space-y-4 lg:sticky lg:top-20 lg:self-start">
          <div className="card p-5">
            <div className="text-xs text-slate-400">{tr('ราคารวมโดยประมาณ')}</div>
            <div className="mt-1 text-3xl font-bold tabular-nums">{formatPrice(a.total)}</div>
            <div className="mt-1 text-xs text-slate-500">{tr('{0} ชิ้น · ราคาอ้างอิง {1}', chosen.length, PRICE_DATE)}</div>

            <div className="mt-4 grid grid-cols-2 gap-2 text-sm">
              <Stat icon={<Zap className="h-4 w-4" />} label={tr('กินไฟสูงสุด')} value={a.peak > 75 ? `~${a.peak}W` : '–'} />
              <Stat icon={<PlugZap className="h-4 w-4" />} label={tr('พาวเวอร์แนะนำ')} value={r.cpu || r.gpu ? `${a.recommended}W` : '–'} />
              <Stat icon={<Monitor className="h-4 w-4" />} label={tr('ค่าไฟ/เดือน')} value={r.cpu ? `~${formatPrice(a.monthlyCost)}` : '–'} hint={tr('เล่นเกมวันละ 4 ชม. + ใช้งานทั่วไป 4 ชม. ค่าไฟ 4.2 บาท/หน่วย')} />
              <Stat icon={errors.length ? <CircleAlert className="h-4 w-4" /> : <CircleCheck className="h-4 w-4" />} label={tr('ความเข้ากันได้')} value={!chosen.length ? '–' : errors.length ? tr('{0} ปัญหา', errors.length) : tr('ผ่าน')} tone={!chosen.length ? undefined : errors.length ? 'bad' : 'good'} />
            </div>
          </div>

          {/* Issues */}
          {chosen.length > 0 && (
            <div className="card p-5">
              <h2 className="mb-3 text-sm font-semibold">{tr('ผลการตรวจสเปค')}</h2>
              <ul className="space-y-2 text-sm">
                {a.issues.map((i) => (
                  <li key={i.text} className={`flex items-start gap-2 ${i.level === 'error' ? 'text-red-300' : i.level === 'warn' ? 'text-amber-200/90' : 'text-emerald-300'}`}>
                    {i.level === 'error' ? <CircleAlert className="mt-0.5 h-4 w-4 shrink-0" /> : i.level === 'warn' ? <TriangleAlert className="mt-0.5 h-4 w-4 shrink-0" /> : <CircleCheck className="mt-0.5 h-4 w-4 shrink-0" />}
                    <span>{tr(i.text)}</span>
                  </li>
                ))}
                {!a.issues.length && <li className="text-slate-400">{tr('ยังเลือกไม่ครบ เลือกต่อได้เลย ระบบจะเตือนถ้ามีชิ้นที่ไม่เข้ากัน')}</li>}
                {!a.complete && a.issues.length > 0 && !errors.length && <li className="text-xs text-slate-500">{tr('ยังขาดชิ้นที่จำเป็น เลือกให้ครบเพื่อพร้อมประกอบ')}</li>}
              </ul>
            </div>
          )}

          {/* Gaming level */}
          {(r.gpu || r.cpu) && (
            <div className="card p-5">
              <h2 className="mb-3 text-sm font-semibold">{tr('เล่นเกมได้ระดับไหน')}{' '}<span className="font-normal text-slate-500">{tr('(ประมาณการ)')}</span></h2>
              <ul className="space-y-1.5 text-sm">
                {a.levels.map((l) => (
                  <li key={l.label} className="flex items-center gap-2">
                    <span className={`grid h-5 w-5 place-items-center rounded-full ${l.ok ? 'bg-emerald-400/15 text-emerald-300' : 'bg-white/5 text-slate-600'}`}>{l.ok ? <Check className="h-3 w-3" /> : <X className="h-3 w-3" />}</span>
                    <span className={l.ok ? 'text-slate-100' : 'text-slate-500'}>{tr(l.label)}</span>
                    <span className="ml-auto text-xs text-slate-500">{tr(l.note)}</span>
                  </li>
                ))}
              </ul>
            </div>
          )}

          {/* Actions */}
          <div className="card space-y-2 p-5">
            {complete && (
              <div className="mb-1 flex items-start gap-2 rounded-lg bg-emerald-400/10 p-3 text-xs text-emerald-200">
                <CircleCheck className="mt-0.5 h-4 w-4 shrink-0" />
                <span>{tr('สเปคครบและเข้ากันได้แล้ว บันทึกไว้ในเครื่องอัตโนมัติ วางลงในห้องแล้วไปจัดโต๊ะต่อได้เลย')}</span>
              </div>
            )}
            <button className="btn-primary w-full" onClick={toDesk} disabled={!r.case}>
              <CaseIcon className="h-4 w-4" />{editing ? tr('อัปเดตคอมในห้อง แล้วไปจัดห้องต่อ') : tr('บันทึก แล้วไปจัดห้องต่อ')}
            </button>
            {!r.case ? (
              <p className="text-center text-xs text-slate-500">{tr('เลือกเคสก่อน แล้ววางลงในห้อง 3D ได้')}</p>
            ) : (
              <p className="text-center text-xs text-slate-500">{tr('คอมจะไปอยู่ในห้อง 3D พร้อมชิ้นส่วนข้างในตามสเปคนี้')}</p>
            )}
            <div className="grid grid-cols-2 gap-2">
              <button className="btn-secondary" onClick={copyList} disabled={!chosen.length}><ShoppingCart className="h-4 w-4" />{tr('คัดลอกรายการ')}</button>
              <button className="btn-secondary" onClick={share} disabled={!chosen.length}><Share2 className="h-4 w-4" />{tr('แชร์ลิงก์')}</button>
            </div>
            <Link to="/designer" className="btn-ghost w-full">{tr('ไปหน้าออกแบบห้อง')}{' '}<ExternalLink className="h-3.5 w-3.5" /></Link>
          </div>

          {/* Buy list */}
          {chosen.length > 0 && (
            <div className="card p-5">
              <h2 className="mb-1 text-sm font-semibold">{tr('ช่องทางสั่งซื้อทุกชิ้น')}</h2>
              <p className="mb-3 text-xs text-slate-500">{SHOPS.map((s) => s.label).join(' · ')}</p>
              <ul className="space-y-3">
                {chosen.map(({ slot, part }, i) => (
                  <li key={`${part.id}-${i}`} className="border-t border-white/5 pt-3 first:border-0 first:pt-0">
                    <div className="flex items-baseline justify-between gap-2 text-xs">
                      <span className="text-slate-500">{tr(SLOTS.find((s) => s.id === slot)!.label)}</span>
                      <span className="tabular-nums text-slate-300">{formatPrice(part.price)}</span>
                    </div>
                    <div className="text-sm text-slate-100">{tr(part.name)}</div>
                    <ShopRow name={part.name} compact />
                  </li>
                ))}
              </ul>
            </div>
          )}
        </aside>
      </div>

      {gl && thumbQueue.length > 0 && (
        <Suspense fallback={null}>
          <PcThumbRenderer queue={thumbQueue} />
        </Suspense>
      )}
      {picking && <Picker slot={picking} r={resolve(build)} current={picking === 'storage' ? undefined : build[picking]} onPick={pick} onClose={() => setPicking(null)} />}
    </div>
  )
}

function Stat({ icon, label, value, hint, tone }: { icon: ReactNode; label: string; value: string; hint?: string; tone?: 'good' | 'bad' }) {
  return (
    <div className="rounded-xl bg-white/[0.03] p-3" title={hint}>
      <div className="flex items-center gap-1.5 text-xs text-slate-400">{icon}{label}</div>
      <div className={`mt-1 font-semibold tabular-nums ${tone === 'good' ? 'text-emerald-300' : tone === 'bad' ? 'text-red-300' : 'text-slate-100'}`}>{value}</div>
    </div>
  )
}

