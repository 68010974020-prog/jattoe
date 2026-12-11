import { lazy, Suspense, useEffect, useMemo, useState } from 'react'
import { Link } from 'react-router-dom'
import { ChevronRight, Plus, Search, Wrench } from 'lucide-react'
import { CATEGORIES, PRODUCTS } from '../../data/catalog'
import type { Category, Product } from '../../types'
import { CategoryIcon, ItemThumb } from '../ui'
import { formatTHB } from '../../lib/items'
import { useDesigner } from '../../store/designerStore'
import { useActorId } from '../../store/authStore'
import { customEquipmentService } from '../../services/customEquipmentService'
import { toast } from '../../store/toastStore'
import { thumbKey } from '../../store/thumbStore'

const ThumbnailRenderer = lazy(() => import('../three/ThumbnailRenderer'))

type Tab = Category | 'mine'

export default function LibraryPanel({ onAdded }: { onAdded?: () => void }) {
  const [tab, setTab] = useState<Tab>('desk')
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
    if (term) return [...(mine ?? []), ...PRODUCTS].filter((p) => p.name.toLowerCase().includes(term))
    if (tab === 'mine') return mine ?? []
    return PRODUCTS.filter((p) => p.category === tab)
  }, [tab, q, mine])

  const add = (p: Product) => {
    addProduct(p)
    toast(`เพิ่ม "${p.name}" ลงในฉากแล้ว`)
    onAdded?.()
  }

  const all = useMemo(() => [...(mine ?? []), ...PRODUCTS], [mine])

  return (
    <div className="flex h-full flex-col">
      <Suspense fallback={null}>
        <ThumbnailRenderer products={all} />
      </Suspense>
      <div className="border-b border-white/[0.06] p-3">
        <h2 className="mb-2 text-sm font-semibold">อุปกรณ์ <span className="font-normal text-slate-500">· คลิกเพื่อเพิ่มลงฉาก</span></h2>
        <label className="relative block">
          <Search className="pointer-events-none absolute left-3 top-1/2 h-4 w-4 -translate-y-1/2 text-slate-500" />
          <input className="input py-2 pl-9" placeholder="ค้นหาอุปกรณ์..." value={q} onChange={(e) => setQ(e.target.value)} aria-label="ค้นหาอุปกรณ์" />
        </label>
      </div>
      <div className="flex min-h-0 flex-1">
        {!q && (
          <div className="scrollbar-thin flex w-[92px] shrink-0 flex-col gap-0.5 overflow-y-auto border-r border-white/[0.06] p-1.5">
            {CATEGORIES.map((c) => (
              <button
                key={c.id}
                onClick={() => setTab(c.id)}
                className={`flex flex-col items-center gap-1 rounded-lg px-1 py-2 text-[11px] leading-tight transition ${tab === c.id ? 'bg-primary/20 text-white' : 'text-slate-400 hover:bg-white/5 hover:text-white'}`}
                title={c.en}
              >
                <CategoryIcon category={c.id} className="h-4 w-4" />
                {c.label}
              </button>
            ))}
            <button
              onClick={() => setTab('mine')}
              className={`flex flex-col items-center gap-1 rounded-lg px-1 py-2 text-[11px] leading-tight transition ${tab === 'mine' ? 'bg-secondary/25 text-white' : 'text-slate-400 hover:bg-white/5 hover:text-white'}`}
            >
              <Wrench className="h-4 w-4" />
              ของฉัน
            </button>
          </div>
        )}
        <div className="scrollbar-thin flex-1 space-y-1.5 overflow-y-auto p-2">
          {tab === 'mine' && !q && mine?.length === 0 && (
            <div className="rounded-xl border border-dashed border-white/15 p-4 text-center text-xs text-slate-400">
              ยังไม่มีอุปกรณ์ที่สร้างเอง
              <Link to="/custom" className="btn-secondary mt-3 w-full py-2 text-xs"><Plus className="h-3.5 w-3.5" /> สร้างอุปกรณ์</Link>
            </div>
          )}
          {list.length === 0 && q && <p className="p-4 text-center text-xs text-slate-500">ไม่พบอุปกรณ์ที่ตรงกับ “{q}”</p>}
          {list.map((p) => (
            <button
              key={p.id}
              onClick={() => add(p)}
              className="group flex w-full items-center gap-2.5 rounded-xl border border-white/[0.06] bg-white/[0.03] p-2 text-left transition hover:border-primary/40 hover:bg-primary/10"
            >
              <ItemThumb category={p.category} color={p.color} image={p.image} thumb={thumbKey(p)} className="h-12 w-12 shrink-0" iconClass="h-4 w-4" />
              <span className="min-w-0 flex-1">
                <span className="block truncate text-xs font-medium">{p.name}</span>
                <span className="text-[11px] text-slate-400">{formatTHB(p.price)} · {p.size.w}×{p.size.h}×{p.size.d}</span>
              </span>
              <ChevronRight className="h-4 w-4 text-slate-600 transition group-hover:translate-x-0.5 group-hover:text-primary-light" />
            </button>
          ))}
        </div>
      </div>
      <p className="border-t border-white/[0.06] px-3 py-2 text-[10px] text-slate-500">ราคาเป็นข้อมูลตัวอย่าง ไม่ใช่ราคาจริงจากร้านค้า · ขนาดเป็น ซม.</p>
    </div>
  )
}
