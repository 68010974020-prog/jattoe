import { Link } from 'react-router-dom'
import { Box, Minus, Plus, Trash2, TriangleAlert, Wallet } from 'lucide-react'
import { DemoNotice, EmptyState, PageHeader, CategoryIcon, ShopLinks } from '../components/ui'
import { NumField } from '../components/designer/NumField'
import { useDesigner } from '../store/designerStore'
import { calcBudget, formatTHB } from '../lib/items'
import { CATEGORIES, categoryLabel } from '../data/catalog'

export default function Budget() {
  const items = useDesigner((s) => s.items)
  const budget = useDesigner((s) => s.budget)
  const setBudget = useDesigner((s) => s.setBudget)
  const update = useDesigner((s) => s.updateItem)
  const remove = useDesigner((s) => s.removeItem)
  const designName = useDesigner((s) => s.designName)
  const b = calcBudget(items, budget)

  const byCat = CATEGORIES.map((c) => ({
    ...c,
    total: items.filter((i) => i.category === c.id).reduce((s, i) => s + i.price * i.qty, 0),
  })).filter((c) => c.total > 0)

  return (
    <div className="section py-10">
      <PageHeader
        eyebrow="Budget Planner"
        title="วางแผนงบประมาณ"
        text={<>เชื่อมกับอุปกรณ์ใน 3D Designer (“{designName}”) แก้จำนวนหรือราคาได้ ระบบคำนวณยอดให้อัตโนมัติ</>}
        actions={<Link to="/designer" className="btn-primary"><Box className="h-4 w-4" /> เปิด Designer</Link>}
      />
      <DemoNotice className="mb-6">ราคาเริ่มต้นเป็นข้อมูลตัวอย่าง ไม่ใช่ราคาจริงจากร้านค้า คุณสามารถแก้ราคาให้ตรงกับที่สำรวจมาได้เอง</DemoNotice>

      <div className="grid gap-6 lg:grid-cols-[1fr_340px]">
        <div className="space-y-3">
          {items.length === 0 ? (
            <EmptyState
              icon={<Wallet className="h-6 w-6" />}
              title="ยังไม่มีอุปกรณ์ในดีไซน์"
              text="เพิ่มอุปกรณ์จาก Designer หรือคลังอุปกรณ์ แล้วกลับมาวางแผนงบที่นี่"
              action={<div className="flex gap-2"><Link to="/equipment" className="btn-secondary">ดูคลังอุปกรณ์</Link><Link to="/designer" className="btn-primary">เปิด Designer</Link></div>}
            />
          ) : (
            <div className="card overflow-hidden">
              <div className="hidden grid-cols-[1fr_130px_120px_110px_40px] gap-3 border-b border-white/[0.06] px-4 py-3 text-xs text-slate-400 md:grid">
                <span>อุปกรณ์</span><span>ราคาต่อชิ้น (฿)</span><span>จำนวน</span><span className="text-right">รวม</span><span />
              </div>
              {items.map((i) => (
                <div key={i.uid} className="grid grid-cols-2 items-center gap-3 border-b border-white/[0.04] px-4 py-3 last:border-0 md:grid-cols-[1fr_130px_120px_110px_40px]">
                  <div className="col-span-2 flex min-w-0 items-center gap-3 md:col-span-1">
                    <span className="grid h-9 w-9 shrink-0 place-items-center rounded-lg" style={{ background: `linear-gradient(135deg, ${i.color}88, #1a2235)` }}>
                      <CategoryIcon category={i.category} className="h-4 w-4 text-white" />
                    </span>
                    <div className="min-w-0">
                      <div className="truncate text-sm font-medium">{i.name}</div>
                      <div className="flex flex-wrap items-center gap-2 text-xs text-slate-500">{categoryLabel(i.category)}{i.kind !== 'window' && <ShopLinks item={i} compact />}</div>
                    </div>
                  </div>
                  <NumField label="ราคาต่อชิ้น" value={i.price} min={0} step={100} decimals={0} onCommit={(v) => update(i.uid, { price: v })} className="[&>span:first-child]:md:hidden" />
                  <div>
                    <span className="mb-1 block text-[11px] text-slate-500 md:hidden">จำนวน</span>
                    <div className="flex items-center rounded-lg border border-white/10 bg-ink-900/80">
                      <button className="btn-icon h-8 w-8" onClick={() => update(i.uid, { qty: Math.max(1, i.qty - 1) })} disabled={i.qty <= 1} aria-label="ลดจำนวน"><Minus className="h-3.5 w-3.5" /></button>
                      <span className="flex-1 text-center text-sm tabular-nums" aria-label="จำนวน">{i.qty}</span>
                      <button className="btn-icon h-8 w-8" onClick={() => update(i.uid, { qty: Math.min(99, i.qty + 1) })} aria-label="เพิ่มจำนวน"><Plus className="h-3.5 w-3.5" /></button>
                    </div>
                  </div>
                  <div className="text-right text-sm font-semibold tabular-nums" data-testid="line-total">{formatTHB(i.price * i.qty)}</div>
                  <button className="btn-icon justify-self-end text-red-300" onClick={() => remove(i.uid)} aria-label={`ลบ ${i.name}`}><Trash2 className="h-4 w-4" /></button>
                </div>
              ))}
            </div>
          )}
        </div>

        <aside className="space-y-4 lg:sticky lg:top-20 lg:self-start">
          <div className="card p-5">
            <label className="label" htmlFor="max-budget">งบประมาณสูงสุด (บาท)</label>
            <input
              id="max-budget"
              type="number"
              min={0}
              step={1000}
              className="input text-lg font-semibold"
              value={budget || ''}
              placeholder="เช่น 30000"
              onChange={(e) => setBudget(parseFloat(e.target.value) || 0)}
            />
            <div className="mt-2 flex flex-wrap gap-1.5">
              {[15000, 30000, 50000, 80000].map((v) => (
                <button key={v} className="chip hover:border-primary/50" onClick={() => setBudget(v)}>{formatTHB(v)}</button>
              ))}
            </div>
            <dl className="mt-5 space-y-2 text-sm">
              <div className="flex justify-between"><dt className="text-slate-400">ใช้ไป</dt><dd className="font-semibold tabular-nums" data-testid="used">{formatTHB(b.used)}</dd></div>
              <div className="flex justify-between"><dt className="text-slate-400">งบทั้งหมด</dt><dd className="tabular-nums">{formatTHB(budget)}</dd></div>
              <div className="flex justify-between border-t border-white/10 pt-2">
                <dt className="text-slate-400">{b.remaining < 0 ? 'เกินงบ' : 'คงเหลือ'}</dt>
                <dd className={`text-lg font-bold tabular-nums ${b.remaining < 0 ? 'text-red-300' : 'text-emerald-300'}`} data-testid="remaining">{formatTHB(Math.abs(b.remaining))}</dd>
              </div>
            </dl>
            {budget > 0 && (
              <div className="mt-3">
                <div className="h-2.5 overflow-hidden rounded-full bg-white/10">
                  <div className={`h-full rounded-full transition-all ${b.over ? 'bg-red-500' : b.percent > 85 ? 'bg-amber-400' : 'bg-gradient-to-r from-primary to-secondary'}`} style={{ width: `${Math.min(100, b.percent)}%` }} />
                </div>
                <div className="mt-1 text-right text-xs text-slate-400">{b.percent.toFixed(1)}% ของงบ</div>
              </div>
            )}
            {b.over && (
              <div className="mt-4 flex gap-2 rounded-xl border border-red-500/40 bg-red-500/10 p-3 text-sm text-red-200" role="alert">
                <TriangleAlert className="mt-0.5 h-4 w-4 shrink-0" />
                เกินงบไป {formatTHB(-b.remaining)} ลองลดจำนวน เปลี่ยนรุ่น หรือเพิ่มงบประมาณ
              </div>
            )}
            {budget <= 0 && <p className="mt-3 text-xs text-slate-500">กรอกงบประมาณเพื่อดูยอดคงเหลือและการแจ้งเตือนเกินงบ</p>}
          </div>

          {byCat.length > 0 && (
            <div className="card p-5">
              <h3 className="mb-3 text-sm font-semibold">แยกตามหมวดหมู่</h3>
              <div className="space-y-2.5">
                {byCat.sort((a, c) => c.total - a.total).map((c) => (
                  <div key={c.id}>
                    <div className="mb-1 flex justify-between text-xs"><span className="text-slate-300">{c.label}</span><span className="tabular-nums text-slate-400">{formatTHB(c.total)}</span></div>
                    <div className="h-1.5 overflow-hidden rounded-full bg-white/10"><div className="h-full rounded-full bg-primary/70" style={{ width: `${(c.total / b.used) * 100}%` }} /></div>
                  </div>
                ))}
              </div>
            </div>
          )}
        </aside>
      </div>
    </div>
  )
}
