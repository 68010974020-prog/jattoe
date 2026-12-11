import { lazy, Suspense, useEffect, useMemo, useState } from 'react'
import { Link, useNavigate, useParams } from 'react-router-dom'
import { Plus, Search, Wrench, Box } from 'lucide-react'
import { CATEGORIES, PRODUCTS, categoryLabel } from '../data/catalog'
import type { Category, Product } from '../types'
import { DemoNotice, EmptyState, ItemThumb, PageHeader, ShopLinks } from '../components/ui'
import { formatTHB } from '../lib/items'
import { useDesigner } from '../store/designerStore'
import { useActorId } from '../store/authStore'
import { customEquipmentService } from '../services/customEquipmentService'
import { toast } from '../store/toastStore'
import { thumbKey } from '../store/thumbStore'
import { trackEvent } from '../lib/analytics'

const ThumbnailRenderer = lazy(() => import('../components/three/ThumbnailRenderer'))

type Sort = 'popular' | 'price-asc' | 'price-desc' | 'name'

export default function Catalog() {
  const [q, setQ] = useState('')
  const { category } = useParams()
  const urlCat = CATEGORIES.some((c) => c.id === category) ? (category as Category) : 'all'
  const [cat, setCatState] = useState<Category | 'all' | 'mine'>(urlCat)
  useEffect(() => setCatState(urlCat), [urlCat])
  // Categories have their own address (/equipment/monitor) so each can be found in search.
  const setCat = (c: Category | 'all' | 'mine') => {
    setCatState(c)
    if (c === 'all') nav('/equipment')
    else if (c !== 'mine') nav(`/equipment/${c}`)
  }
  const catInfo = CATEGORIES.find((c) => c.id === cat)
  const [sort, setSort] = useState<Sort>('popular')
  const [mine, setMine] = useState<Product[]>([])
  const actorId = useActorId()
  const addProduct = useDesigner((s) => s.addProduct)
  const countInScene = useDesigner((s) => s.items)
  const nav = useNavigate()

  useEffect(() => {
    customEquipmentService.list(actorId).then(setMine)
  }, [actorId])

  const list = useMemo(() => {
    const term = q.trim().toLowerCase()
    let l = cat === 'mine' ? mine : [...mine, ...PRODUCTS]
    if (cat !== 'all' && cat !== 'mine') l = l.filter((p) => p.category === cat)
    if (term) l = l.filter((p) => p.name.toLowerCase().includes(term) || categoryLabel(p.category).includes(term))
    const sorted = [...l]
    if (sort === 'price-asc') sorted.sort((a, b) => a.price - b.price)
    if (sort === 'price-desc') sorted.sort((a, b) => b.price - a.price)
    if (sort === 'name') sorted.sort((a, b) => a.name.localeCompare(b.name, 'th'))
    return sorted
  }, [q, cat, sort, mine])

  const add = (p: Product) => {
    addProduct(p)
    toast(`เพิ่ม "${p.name}" ลงใน Designer แล้ว`)
    trackEvent('add_item', p.name)
  }
  const inScene = (id: string) => countInScene.filter((i) => i.productId === id).length
  const allProducts = useMemo(() => [...mine, ...PRODUCTS], [mine])

  return (
    <div className="section py-10">
      <Suspense fallback={null}>
        <ThumbnailRenderer products={allProducts} />
      </Suspense>
      <PageHeader
        eyebrow="Equipment Catalog"
        title={catInfo ? `${catInfo.label} สำหรับจัดโต๊ะคอม` : 'คลังอุปกรณ์จัดโต๊ะคอม'}
        text="ค้นหาและเพิ่มอุปกรณ์ลงใน 3D Designer ได้ทันที"
        actions={
          <>
            <Link to="/custom" className="btn-secondary"><Wrench className="h-4 w-4" /> สร้างอุปกรณ์เอง</Link>
            <Link to="/designer" className="btn-primary"><Box className="h-4 w-4" /> ไปที่ Designer ({countInScene.length})</Link>
          </>
        }
      />
      <DemoNotice className="mb-6">ราคาทั้งหมดเป็นข้อมูลตัวอย่างสำหรับการสาธิต ไม่ใช่ราคาจริงจากร้านค้า · ขนาดแสดงเป็น กว้าง×สูง×ลึก (ซม.)</DemoNotice>

      <div className="mb-4 flex flex-col gap-3 md:flex-row">
        <label className="relative flex-1">
          <Search className="pointer-events-none absolute left-3.5 top-1/2 h-4 w-4 -translate-y-1/2 text-slate-500" />
          <input className="input pl-10" placeholder="ค้นหาชื่ออุปกรณ์ หรือหมวดหมู่..." value={q} onChange={(e) => setQ(e.target.value)} aria-label="ค้นหา" />
        </label>
        <select className="input md:w-56" value={sort} onChange={(e) => setSort(e.target.value as Sort)} aria-label="เรียงลำดับ">
          <option value="popular">เรียง: แนะนำ</option>
          <option value="price-asc">ราคา: ต่ำ → สูง</option>
          <option value="price-desc">ราคา: สูง → ต่ำ</option>
          <option value="name">ชื่อ: ก → ฮ / A → Z</option>
        </select>
      </div>
      <div className="scrollbar-thin -mx-1 mb-6 flex gap-2 overflow-x-auto px-1 pb-2">
        {[{ id: 'all', label: 'ทั้งหมด' }, ...CATEGORIES, { id: 'mine', label: `ของฉัน (${mine.length})` }].map((c) => (
          <button
            key={c.id}
            onClick={() => setCat(c.id as typeof cat)}
            className={`shrink-0 rounded-full border px-4 py-1.5 text-sm transition ${cat === c.id ? 'border-primary/60 bg-primary/20 text-white' : 'border-white/10 bg-white/5 text-slate-300 hover:border-white/25'}`}
          >
            {c.label}
          </button>
        ))}
      </div>

      <div className="mb-3 text-sm text-slate-400">พบ {list.length} รายการ</div>
      {list.length === 0 ? (
        <EmptyState
          icon={<Search className="h-6 w-6" />}
          title={cat === 'mine' && !q ? 'ยังไม่มีอุปกรณ์ที่สร้างเอง' : 'ไม่พบอุปกรณ์'}
          text={cat === 'mine' && !q ? 'สร้างอุปกรณ์ตามขนาดจริงของคุณ แล้วนำไปใช้ใน Designer ได้' : 'ลองเปลี่ยนคำค้นหาหรือหมวดหมู่'}
          action={cat === 'mine' ? <Link to="/custom" className="btn-primary"><Plus className="h-4 w-4" /> สร้างอุปกรณ์</Link> : <button className="btn-secondary" onClick={() => { setQ(''); setCat('all') }}>ล้างตัวกรอง</button>}
        />
      ) : (
        <div className="grid gap-4 sm:grid-cols-2 lg:grid-cols-3 xl:grid-cols-4">
          {list.map((p) => (
            <article key={p.id} className="card flex flex-col p-3 transition hover:border-white/20">
              <ItemThumb category={p.category} color={p.color} image={p.image} thumb={thumbKey(p)} className="h-44" />
              <div className="flex flex-1 flex-col p-2 pt-3">
                <div className="mb-1 flex items-center gap-2">
                  <span className="chip py-0.5">{categoryLabel(p.category)}</span>
                  {p.custom && <span className="chip border-secondary/40 py-0.5 text-violet-200">สร้างเอง</span>}
                </div>
                <h3 className="font-medium leading-snug">{p.name}</h3>
                <div className="mt-1 text-xs text-slate-400">ขนาด {p.size.w}×{p.size.h}×{p.size.d} ซม.</div>
                {p.shop && <div className="mt-1 truncate text-[11px] text-slate-500" title={p.shop}>ใกล้เคียง: <span className="text-slate-300">{p.shop}</span></div>}
                <div className="mt-auto flex items-end justify-between pt-4">
                  <div>
                    <div className="text-lg font-bold">{formatTHB(p.price)}</div>
                    <div className="text-[10px] text-slate-500">ราคาตัวอย่าง</div>
                  </div>
                  <div className="flex flex-col items-end gap-1">
                    {inScene(p.id) > 0 && <span className="text-xs text-emerald-300">ในฉาก ×{inScene(p.id)}</span>}
                    {p.kind !== 'window' && <ShopLinks item={p} compact />}
                  </div>
                </div>
                <div className="mt-3 grid grid-cols-[1fr_auto] gap-2">
                  <button className="btn-primary py-2" onClick={() => add(p)}><Plus className="h-4 w-4" /> Add to Designer</button>
                  <button className="btn-secondary px-3 py-2" title="เพิ่มแล้วเปิด Designer" onClick={() => { add(p); nav('/designer') }}><Box className="h-4 w-4" /></button>
                </div>
              </div>
            </article>
          ))}
        </div>
      )}
    </div>
  )
}
