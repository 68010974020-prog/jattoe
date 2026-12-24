import { tr } from '../../i18n'
import { lazy, Suspense, useEffect, useMemo, useRef, useState } from 'react'
import { createPortal } from 'react-dom'
import { Link } from 'react-router-dom'
import { Hand, Plus, Search, Wrench } from 'lucide-react'
import { CATEGORIES, PRODUCTS } from '../../data/catalog'
import type { Category, Product } from '../../types'
import { CategoryIcon, ItemThumb } from '../ui'
import { formatPrice } from '../../lib/items'
import { useDesigner } from '../../store/designerStore'
import { useActorId } from '../../store/authStore'
import { customEquipmentService } from '../../services/customEquipmentService'
import { toast } from '../../store/toastStore'
import { thumbKey } from '../../store/thumbStore'
import { useCarry } from '../../store/carryStore'

/** Drag-out needs a wide screen with a fine pointer (the room must be visible beside the list). */
const canCarry = () => typeof window !== 'undefined' && !!window.matchMedia?.('(min-width: 768px) and (pointer: fine)').matches

const ThumbnailRenderer = lazy(() => import('../three/ThumbnailRenderer'))

export type LibraryTab = Category | 'mine'
type Tab = LibraryTab

export default function LibraryPanel({
  onAdded, tab: tabProp, onTabChange, hideRail,
}: {
  onAdded?: () => void
  /** Controlled category (e.g. chosen from the Designer dock). */
  tab?: Tab
  onTabChange?: (t: Tab) => void
  /** Hide the built-in category rail and title (the parent provides them). */
  hideRail?: boolean
}) {
  const [tabState, setTabState] = useState<Tab>('desk')
  const tab = tabProp ?? tabState
  const setTab = (t: Tab) => {
    setTabState(t)
    onTabChange?.(t)
  }
  const [q, setQ] = useState('')
  const [mine, setMine] = useState<Product[] | null>(null)
  const actorId = useActorId()
  const addProduct = useDesigner((s) => s.addProduct)

  useEffect(() => {
    let alive = true
    customEquipmentService.list(actorId).then((l) => alive && setMine(l))
    return () => {
      alive = false
    }
  }, [actorId])

  const list = useMemo(() => {
    const term = q.trim().toLowerCase()
    if (term) return [...(mine ?? []), ...PRODUCTS].filter((p) => (p.name.toLowerCase().includes(term) || tr(p.name).toLowerCase().includes(term)))
    if (tab === 'mine') return mine ?? []
    return PRODUCTS.filter((p) => p.category === tab)
  }, [tab, q, mine])

  /** True right after a drag-out, so the click that may follow does not add a second copy. */
  const dragged = useRef(false)

  const add = (p: Product) => {
    if (dragged.current) {
      dragged.current = false
      return
    }
    addProduct(p)
    toast(tr('เพิ่ม "{0}" ลงในฉากแล้ว', p.name))
    onAdded?.()
  }

  /** Press and drag a card out of the list to carry it into the room (mouse / pen). */
  const pressCard = (e: React.PointerEvent, p: Product) => {
    // Phones / narrow screens: the sheet covers the room, and a vertical drag means "scroll".
    if (e.button !== 0 || e.pointerType === 'touch' || !canCarry()) return
    const sx = e.clientX
    const sy = e.clientY
    let carrying = false
    dragged.current = false
    const move = (ev: PointerEvent) => {
      if (!carrying) {
        if (Math.hypot(ev.clientX - sx, ev.clientY - sy) < 8) return
        carrying = true
        dragged.current = true
        useCarry.getState().start(p, ev.clientX, ev.clientY)
      }
      useCarry.getState().move(ev.clientX, ev.clientY)
    }
    const key = (ev: KeyboardEvent) => ev.key === 'Escape' && up()
    const up = () => {
      window.removeEventListener('pointermove', move)
      window.removeEventListener('pointerup', up)
      window.removeEventListener('pointercancel', up)
      window.removeEventListener('blur', up)
      window.removeEventListener('keydown', key)
      // The scene listens to the same pointerup first; end the carry just after.
      if (carrying) window.setTimeout(() => useCarry.getState().end(), 0)
      // No click follows a drop outside the card: clear the guard.
      window.setTimeout(() => (dragged.current = false), 50)
    }
    window.addEventListener('pointermove', move)
    window.addEventListener('pointerup', up)
    window.addEventListener('pointercancel', up)
    // Released outside the window / Esc: never leave the "carrying" state stuck.
    window.addEventListener('blur', up)
    window.addEventListener('keydown', key)
  }

  const all = useMemo(() => [...(mine ?? []), ...PRODUCTS], [mine])

  return (
    <div className="flex h-full flex-col">
      <Suspense fallback={null}>
        <ThumbnailRenderer products={all} />
      </Suspense>
      <div className="border-b border-white/[0.06] p-3">
        {!hideRail && <h2 className="mb-2 text-sm font-semibold">{tr('อุปกรณ์')}{' '}<span className="font-normal text-slate-400">{tr('· คลิกเพื่อเพิ่มลงฉาก')}</span></h2>}
        <label className="relative block">
          <Search className="pointer-events-none absolute left-3 top-1/2 h-4 w-4 -translate-y-1/2 text-slate-500" />
          <input className="input py-2 pl-9" placeholder={tr('ค้นหาอุปกรณ์...')} value={q} onChange={(e) => setQ(e.target.value)} aria-label={tr('ค้นหาอุปกรณ์')} />
        </label>
      </div>
      <div className="flex min-h-0 flex-1">
        {!q && !hideRail && (
          <div className="scrollbar-thin flex w-[92px] shrink-0 flex-col gap-0.5 overflow-y-auto border-r border-white/[0.06] p-1.5">
            {CATEGORIES.map((c) => (
              <button
                key={c.id}
                onClick={() => setTab(c.id)}
                className={`flex flex-col items-center gap-1 rounded-lg px-1 py-2 text-xs leading-tight transition focus-visible:outline-2 focus-visible:outline-primary ${tab === c.id ? 'bg-primary/20 text-white' : 'text-slate-400 hover:bg-white/5 hover:text-white'}`}
                title={c.en}
              >
                <CategoryIcon category={c.id} className="h-4 w-4" />
                {tr(c.label)}
              </button>
            ))}
            <button
              onClick={() => setTab('mine')}
              className={`flex flex-col items-center gap-1 rounded-lg px-1 py-2 text-xs leading-tight transition focus-visible:outline-2 focus-visible:outline-primary ${tab === 'mine' ? 'bg-secondary/25 text-white' : 'text-slate-400 hover:bg-white/5 hover:text-white'}`}
            >
              <Wrench className="h-4 w-4" />
              {tr('ของฉัน')}
            </button>
          </div>
        )}
        <div className="scrollbar-thin grid flex-1 auto-rows-min grid-cols-2 content-start gap-2 overflow-y-auto p-2">
          {tab === 'mine' && !q && mine?.length === 0 && (
            <div className="col-span-2 rounded-xl border border-dashed border-white/15 p-4 text-center text-xs text-slate-400">
              {tr('ยังไม่มีอุปกรณ์ที่สร้างเอง')}
              <Link to="/custom" className="btn-secondary mt-3 w-full py-2 text-xs"><Plus className="h-3.5 w-3.5" />{' '}{tr('สร้างอุปกรณ์')}</Link>
            </div>
          )}
          {list.length === 0 && q && <p className="col-span-2 p-4 text-center text-xs text-slate-400">{tr('ไม่พบอุปกรณ์ที่ตรงกับ “{0}”', q)}</p>}
          {list.map((p) => (
            <button
              key={p.id}
              onClick={() => add(p)}
              onPointerDown={(e) => pressCard(e, p)}
              onDragStart={(e) => e.preventDefault()}
              title={tr('{0} · คลิกเพื่อเพิ่ม หรือลากไปวางในห้อง', p.name)}
              className="group relative flex cursor-grab touch-manipulation select-none flex-col overflow-hidden rounded-2xl border border-white/[0.06] bg-white/[0.03] text-left transition duration-200 hover:-translate-y-0.5 hover:border-primary/50 hover:shadow-lg hover:shadow-primary/10 active:scale-[0.97] active:cursor-grabbing focus-visible:border-primary/60 focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-primary motion-reduce:transform-none motion-reduce:transition-none"
            >
              <span className="setup-stage relative block">
                <ItemThumb category={p.category} color={p.color} image={p.image} thumb={thumbKey(p)} className="aspect-square w-full !rounded-none !bg-transparent transition duration-300 group-hover:scale-110 motion-reduce:transform-none" iconClass="h-6 w-6" />
                <span className="absolute right-1.5 top-1.5 grid h-6 w-6 place-items-center rounded-full bg-primary text-on-primary opacity-0 shadow transition group-hover:opacity-100" aria-hidden>
                  <Plus className="h-3.5 w-3.5" />
                </span>
              </span>
              <span className="block px-2 pb-2 pt-1.5">
                <span className="line-clamp-2 text-xs font-medium leading-snug text-slate-100">{tr(p.name)}</span>
                <span className="mt-0.5 block text-xs font-semibold tabular-nums text-primary-light">{formatPrice(p.price)}</span>
              </span>
            </button>
          ))}
        </div>
      </div>
      <p className="flex items-center gap-1.5 border-t border-white/[0.06] px-3 py-2 text-xs text-slate-400"><Hand className="h-3.5 w-3.5 shrink-0 text-primary-light" /> <span className="md:hidden">{tr('แตะการ์ดเพื่อเพิ่มลงห้อง · ราคาตัวอย่าง')}</span><span className="hidden md:inline">{tr('ลากการ์ดไปวางในห้อง หรือคลิกเพื่อเพิ่ม · ราคาตัวอย่าง')}</span></p>
      <CarryGhost />
    </div>
  )
}

/** Card that follows the cursor while carrying, until the item appears in the room. */
function CarryGhost() {
  const product = useCarry((s) => s.product)
  const placed = useCarry((s) => !!s.placedUid)
  const x = useCarry((s) => s.x)
  const y = useCarry((s) => s.y)
  if (!product || placed) return null
  return createPortal(
    <div className="pointer-events-none fixed z-[400] w-24 -translate-x-1/2 -translate-y-1/2 rotate-3 rounded-2xl border border-primary/60 bg-ink-850/90 p-1.5 shadow-2xl shadow-black/60 backdrop-blur" style={{ left: x, top: y }}>
      <ItemThumb category={product.category} color={product.color} image={product.image} thumb={thumbKey(product)} className="aspect-square w-full" iconClass="h-6 w-6" />
      <span className="mt-1 block truncate text-center text-[11px] font-medium text-slate-100">{tr(product.name)}</span>
    </div>,
    document.body,
  )
}
