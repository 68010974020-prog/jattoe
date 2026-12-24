import { locale, tr, trx } from '../i18n'
import { lazy, Suspense, useEffect, useMemo, useState } from 'react'
import { Link, useNavigate, useParams } from 'react-router-dom'
import { Plus, Search, Wrench, Box, X, ChevronDown } from 'lucide-react'
import { CATEGORIES, PRODUCTS, categoryLabel, similarProduct } from '../data/catalog'
import type { Category, Product } from '../types'
import { DemoNotice, EmptyState, ItemThumb, PageHeader, ShopLinks } from '../components/ui'
import { formatPrice } from '../lib/items'
import { useDesigner } from '../store/designerStore'
import { useActorId } from '../store/authStore'
import { customEquipmentService } from '../services/customEquipmentService'
import { toast } from '../store/toastStore'
import { thumbKey } from '../store/thumbStore'
import { trackEvent } from '../lib/analytics'

const ThumbnailRenderer = lazy(() => import('../components/three/ThumbnailRenderer'))

type Sort = 'popular' | 'price-asc' | 'price-desc' | 'name'

const PAGE_SIZE = 24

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
    if (term) l = l.filter((p) => p.name.toLowerCase().includes(term) || tr(p.name).toLowerCase().includes(term) || categoryLabel(p.category).toLowerCase().includes(term))
    const sorted = [...l]
    if (sort === 'price-asc') sorted.sort((a, b) => a.price - b.price)
    if (sort === 'price-desc') sorted.sort((a, b) => b.price - a.price)
    if (sort === 'name') sorted.sort((a, b) => tr(a.name).localeCompare(tr(b.name), locale()))
    return sorted
  }, [q, cat, sort, mine])

  // Show PAGE_SIZE items at a time; the count resets whenever the filter/search/sort changes.
  const filterKey = `${q}|${cat}|${sort}`
  const [page, setPage] = useState({ key: filterKey, n: PAGE_SIZE })
  const shownCount = page.key === filterKey ? page.n : PAGE_SIZE
  const visible = list.slice(0, shownCount)
  const loadMore = () => setPage({ key: filterKey, n: shownCount + PAGE_SIZE })

  const add = (p: Product) => {
    addProduct(p)
    toast(tr('เพิ่ม "{0}" ลงใน Designer แล้ว', p.name))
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
        title={catInfo ? tr('{0} สำหรับจัดโต๊ะคอม', catInfo.label) : tr('คลังอุปกรณ์จัดโต๊ะคอม')}
        text={tr('ค้นหาและเพิ่มอุปกรณ์ลงใน 3D Designer ได้ทันที')}
        actions={
          <>
            <Link to="/custom" className="btn-secondary"><Wrench className="h-4 w-4" />{' '}{tr('สร้างอุปกรณ์เอง')}</Link>
            <Link to="/designer" className="btn-primary"><Box className="h-4 w-4" />{' '}{tr('ไปที่ Designer ({0})', countInScene.length)}</Link>
          </>
        }
      />
      <DemoNotice className="mb-6">{tr('ราคาทั้งหมดเป็นข้อมูลตัวอย่างสำหรับการสาธิต ไม่ใช่ราคาจริงจากร้านค้า · ขนาดแสดงเป็น กว้าง×สูง×ลึก (ซม.)')}</DemoNotice>

      <div className="z-20 -mx-4 md:sticky md:top-16 mb-6 border-b border-white/[0.06] bg-ink-950/[0.97] px-4 py-3 backdrop-blur-xl sm:-mx-6 sm:px-6 lg:-mx-8 lg:px-8">
        <div className="mb-3 flex flex-col gap-2 sm:flex-row sm:gap-3">
          <label className="relative flex-1">
            <Search className="pointer-events-none absolute left-3.5 top-1/2 h-4 w-4 -translate-y-1/2 text-slate-400" />
            <input
              type="search"
              className="input pl-10 pr-11 [&::-webkit-search-cancel-button]:hidden"
              placeholder={tr('ค้นหาชื่ออุปกรณ์ หรือหมวดหมู่...')}
              value={q}
              onChange={(e) => setQ(e.target.value)}
              onKeyDown={(e) => e.key === 'Escape' && q && setQ('')}
              aria-label={tr('ค้นหาอุปกรณ์')}
            />
            {q && (
              <button
                type="button"
                onClick={() => setQ('')}
                className="absolute right-1 top-1/2 inline-flex h-9 w-9 -translate-y-1/2 items-center justify-center rounded-lg text-slate-400 transition hover:bg-white/10 hover:text-white focus-visible:outline-2 focus-visible:outline-primary"
                aria-label={tr('ล้างคำค้นหา')}
              >
                <X className="h-4 w-4" />
              </button>
            )}
          </label>
          <select className="input sm:w-56" value={sort} onChange={(e) => setSort(e.target.value as Sort)} aria-label={tr('เรียงลำดับ')}>
            <option value="popular">{tr('เรียง: แนะนำ')}</option>
            <option value="price-asc">{tr('ราคา: ต่ำ → สูง')}</option>
            <option value="price-desc">{tr('ราคา: สูง → ต่ำ')}</option>
            <option value="name">{tr('ชื่อ: ก → ฮ / A → Z')}</option>
          </select>
        </div>
        <div className="no-scrollbar -mx-1 flex gap-2 overflow-x-auto px-1 pb-1 md:flex-wrap md:overflow-visible" role="group" aria-label={tr('หมวดหมู่อุปกรณ์')}>
          {[{ id: 'all', label: 'ทั้งหมด' }, ...CATEGORIES, { id: 'mine', label: tr('ของฉัน ({0})', mine.length) }].map((c) => (
            <button
              key={c.id}
              onClick={() => setCat(c.id as typeof cat)}
              aria-pressed={cat === c.id}
              className={`shrink-0 rounded-full border px-4 py-2 text-sm transition duration-200 focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-primary active:scale-95 motion-reduce:transform-none ${cat === c.id ? 'border-slate-100 bg-slate-100 font-medium text-ink-950' : 'border-white/10 bg-white/5 text-slate-300 hover:border-white/25 hover:bg-white/10 hover:text-white'}`}
            >
              {tr(c.label)}
            </button>
          ))}
        </div>
      </div>

      <div className="mb-3 text-sm text-slate-400" aria-live="polite">
        {list.length > 0 ? trx('แสดง {0} จาก {1} รายการ', <span className="font-medium text-slate-200">{visible.length}</span>, list.length) : tr('พบ 0 รายการ')}
      </div>
      {list.length === 0 ? (
        <EmptyState
          icon={<Search className="h-6 w-6" />}
          title={cat === 'mine' && !q ? tr('ยังไม่มีอุปกรณ์ที่สร้างเอง') : tr('ไม่พบอุปกรณ์')}
          text={cat === 'mine' && !q ? tr('สร้างอุปกรณ์ตามขนาดจริงของคุณ แล้วนำไปใช้ใน Designer ได้') : tr('ลองเปลี่ยนคำค้นหาหรือหมวดหมู่')}
          action={cat === 'mine' ? <Link to="/custom" className="btn-primary"><Plus className="h-4 w-4" />{' '}{tr('สร้างอุปกรณ์')}</Link> : <button className="btn-secondary" onClick={() => { setQ(''); setCat('all') }}>{tr('ล้างตัวกรอง')}</button>}
        />
      ) : (
        <>
          <div className="grid gap-4 sm:grid-cols-2 lg:grid-cols-3 xl:grid-cols-4">
            {visible.map((p) => {
              const n = inScene(p.id)
              return (
                <article
                  key={p.id}
                  className="card group flex flex-col rounded-3xl p-3 transition duration-200 hover:-translate-y-1 hover:border-white/15 hover:shadow-xl hover:shadow-black/30 motion-reduce:transform-none motion-reduce:transition-none"
                >
                  <div className="relative">
                    <ItemThumb category={p.category} color={p.color} image={p.image} thumb={thumbKey(p)} className="h-44" />
                    {n > 0 && (
                      <span key={n} className="badge-up badge-pop absolute right-2 top-2 bg-ink-950/85 ring-1 ring-emerald-400/40 backdrop-blur">
                        {tr('ในฉาก ×{0}', n)}
                      </span>
                    )}
                  </div>
                  <div className="flex flex-1 flex-col p-2 pt-3">
                    <div className="mb-1.5 flex flex-wrap items-center gap-1.5">
                      <span className="badge">{categoryLabel(p.category)}</span>
                      {p.custom && <span className="badge-accent">{tr('สร้างเอง')}</span>}
                    </div>
                    <h3 className="font-medium leading-snug text-slate-100">{tr(p.name)}</h3>
                    <div className="mt-1 text-xs text-slate-400">{tr('ขนาด {0}×{1}×{2} ซม.', p.size.w, p.size.h, p.size.d)}</div>
                    {similarProduct(p) && (
                      <div className="mt-1 truncate text-xs text-slate-400" title={similarProduct(p)}>
                        {tr('ใกล้เคียง:')}{' '}<span className="text-slate-300">{similarProduct(p)}</span>
                      </div>
                    )}
                    <div className="mt-auto flex items-end justify-between gap-2 pt-4">
                      <div>
                        <div className="font-display text-xl font-bold leading-tight tabular-nums">{formatPrice(p.price)}</div>
                        <div className="text-xs text-slate-400">{tr('ราคาตัวอย่าง')}</div>
                      </div>
                      {p.kind !== 'window' && <ShopLinks item={p} compact />}
                    </div>
                    <div className="mt-3 grid grid-cols-[1fr_auto] gap-2">
                      <button className="btn-primary min-h-11 py-2" onClick={() => add(p)} aria-label={tr('เพิ่ม {0} ลงใน Designer', p.name)}>
                        <Plus className="h-4 w-4" />{' '}{tr('เพิ่มลงดีไซน์')}
                      </button>
                      <button
                        className="btn-secondary min-h-11 min-w-11 px-3 py-2"
                        title={tr('เพิ่มแล้วเปิด Designer')}
                        aria-label={tr('เพิ่ม {0} แล้วเปิด Designer', p.name)}
                        onClick={() => { add(p); nav('/designer') }}
                      >
                        <Box className="h-4 w-4" />
                      </button>
                    </div>
                  </div>
                </article>
              )
            })}
          </div>
          {visible.length < list.length && (
            <div className="mt-8 flex flex-col items-center gap-2">
              <button className="btn-secondary min-h-11 px-6" onClick={loadMore}>
                <ChevronDown className="h-4 w-4" />{' '}{tr('โหลดเพิ่ม ({0} รายการ)', Math.min(PAGE_SIZE, list.length - visible.length))}
              </button>
              <span className="text-xs text-slate-400">{tr('แสดง {0} จาก {1} รายการ', visible.length, list.length)}</span>
            </div>
          )}
        </>
      )}
    </div>
  )
}
