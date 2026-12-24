import { tr } from '../i18n'
import { useEffect, useState } from 'react'
import { Link } from 'react-router-dom'
import { Box, ChartBar, Check, CircleCheck, Minus, PiggyBank, Plus, Receipt, Trash2, TriangleAlert, Undo2, Wallet, X } from 'lucide-react'
import { DemoNotice, EmptyState, PageHeader, CategoryIcon, ShopLinks } from '../components/ui'
import { NumField } from '../components/designer/NumField'
import { useDesigner } from '../store/designerStore'
import { calcBudget, currency, formatPrice, fromShown, toShown } from '../lib/items'
import { CATEGORIES, categoryLabel } from '../data/catalog'

/** Quick budgets in baht: round numbers in the currency on screen. */
const QUICK_BUDGETS = currency().rate > 1 ? [500, 1000, 1500, 2500].map(fromShown) : [15000, 30000, 50000, 80000]

export default function Budget() {
  const items = useDesigner((s) => s.items)
  const budget = useDesigner((s) => s.budget)
  const setBudget = useDesigner((s) => s.setBudget)
  const update = useDesigner((s) => s.updateItem)
  const remove = useDesigner((s) => s.removeItem)
  const designName = useDesigner((s) => s.designName)
  const undo = useDesigner((s) => s.undo)
  const b = calcBudget(items, budget)

  // Inline "undo" snackbar after deleting a line (toastStore has no action buttons).
  // `entry` is the history snapshot pushed by the delete: undo only if it is still the latest,
  // so a change made after the delete is never undone by mistake (works even when history is capped).
  const [removed, setRemoved] = useState<{ name: string; entry: unknown } | null>(null)
  useEffect(() => {
    if (!removed) return
    const t = setTimeout(() => setRemoved(null), 6000)
    return () => clearTimeout(t)
  }, [removed])
  const removeLine = (uid: string, name: string) => {
    remove(uid)
    const { past } = useDesigner.getState()
    setRemoved({ name, entry: past[past.length - 1] })
  }
  const undoRemove = () => {
    const { past } = useDesigner.getState()
    if (removed && past.length > 0 && past[past.length - 1] === removed.entry) undo()
    setRemoved(null)
  }

  const byCat = CATEGORIES.map((c) => ({
    ...c,
    total: items.filter((i) => i.category === c.id).reduce((s, i) => s + i.price * i.qty, 0),
  })).filter((c) => c.total > 0)
  byCat.sort((a, c) => c.total - a.total)
  const barCls = b.over ? 'bg-red-500' : b.percent > 85 ? 'bg-amber-400' : 'bg-emerald-400'
  const leftPct = budget > 0 ? Math.max(0, 100 - b.percent) : 0

  return (
    <div className="section pt-10 pb-6 lg:pb-10">
      <PageHeader
        eyebrow="Budget Planner"
        title={tr('วางแผนงบประมาณ')}
        text={<>{tr('เชื่อมกับอุปกรณ์ใน 3D Designer (“{0}”) แก้จำนวนหรือราคาได้ ระบบคำนวณยอดให้อัตโนมัติ', designName)}</>}
        actions={<Link to="/designer" className="btn-primary"><Box className="h-4 w-4" />{' '}{tr('เปิด Designer')}</Link>}
      />
      <DemoNotice className="mb-6">{tr('ราคาเริ่มต้นเป็นข้อมูลตัวอย่าง ไม่ใช่ราคาจริงจากร้านค้า คุณสามารถแก้ราคาให้ตรงกับที่สำรวจมาได้เอง')}</DemoNotice>

      {/* KPI row: total (the one orange card), budget, remaining */}
      <section className="mb-6 grid grid-cols-2 gap-3 sm:gap-4 lg:grid-cols-[1.4fr_1fr_1fr]" aria-label={tr('สรุปงบประมาณ')}>
        <div className="card-accent col-span-2 flex flex-col p-5 sm:p-6 lg:col-span-1">
          <div className="flex items-center justify-between gap-3">
            <span className="flex items-center gap-2 text-sm font-semibold">
              <span className="grid h-9 w-9 place-items-center rounded-xl bg-ink-950/15"><Receipt className="h-4 w-4" /></span>
              {tr('ราคารวม')}
            </span>
            {budget > 0 && (
              <span key={b.over ? 'over' : 'ok'} className={`badge-pop ${b.over ? 'badge-down' : 'badge-up'} bg-ink-950`}>
                {b.over ? <>{tr('เกิน {0}', formatPrice(-b.remaining))}</> : <>{tr('เหลือ {0}%', leftPct.toFixed(0))}</>}
              </span>
            )}
          </div>
          <div className="stat-value mt-5 text-4xl md:text-5xl" data-testid="used">{formatPrice(b.used)}</div>
          <div className="mt-2 text-sm text-ink-950/75">{tr('{0} รายการในดีไซน์ “{1}”', items.length, designName)}</div>
        </div>
        <div className="card flex flex-col rounded-3xl p-5 sm:p-6">
          <span className="flex items-center gap-2 text-sm font-medium text-slate-300">
            <span className="icon-box"><Wallet className="h-4 w-4" /></span>{' '}{tr('งบ')}
          </span>
          <div className="stat-value mt-5 text-2xl sm:text-3xl md:text-4xl">{budget > 0 ? formatPrice(budget) : '—'}</div>
          <div className="mt-2 text-xs text-slate-400">{budget > 0 ? tr('ใช้ไป {0}%', b.percent.toFixed(1)) : tr('ยังไม่ได้ตั้งงบ')}</div>
        </div>
        <div className="card flex flex-col rounded-3xl p-5 sm:p-6">
          <span className="flex items-center gap-2 text-sm font-medium text-slate-300">
            <span className="icon-box"><PiggyBank className="h-4 w-4" /></span> {b.remaining < 0 ? tr('เกินงบ') : tr('คงเหลือ')}
          </span>
          <div className={`stat-value mt-5 text-2xl sm:text-3xl md:text-4xl ${budget <= 0 ? 'text-slate-400' : b.remaining < 0 ? 'text-red-300' : 'text-emerald-300'}`} data-testid="remaining">
            {budget > 0 ? formatPrice(Math.abs(b.remaining)) : '—'}
          </div>
          <div className="mt-2">
            {budget > 0 && (b.over ? <span className="badge-down"><TriangleAlert className="h-3 w-3" />{' '}{tr('เกินงบ')}</span> : <span className="badge-up"><CircleCheck className="h-3 w-3" />{' '}{tr('อยู่ในงบ')}</span>)}
          </div>
        </div>
      </section>

      <div className="grid gap-6 lg:grid-cols-[minmax(0,1fr)_300px] xl:grid-cols-[minmax(0,1fr)_340px]">
        <div className="space-y-3">
          {items.length === 0 ? (
            <EmptyState
              icon={<Wallet className="h-6 w-6" />}
              title={tr('ยังไม่มีอุปกรณ์ในดีไซน์')}
              text={tr('เพิ่มอุปกรณ์จาก Designer หรือคลังอุปกรณ์ แล้วกลับมาวางแผนงบที่นี่')}
              action={<div className="flex gap-2"><Link to="/equipment" className="btn-secondary">{tr('ดูคลังอุปกรณ์')}</Link><Link to="/designer" className="btn-primary">{tr('เปิด Designer')}</Link></div>}
            />
          ) : (
            <div className="@container card overflow-hidden rounded-3xl">
              <div className="hidden grid-cols-[minmax(0,1fr)_120px_124px_104px_40px] gap-3 border-b border-white/[0.06] px-4 py-3 text-xs text-slate-400 @2xl:grid">
                <span>{tr('อุปกรณ์')}</span><span>{`${tr('ราคาต่อชิ้น')} (${currency().sign})`}</span><span>{tr('จำนวน')}</span><span className="text-right">{tr('รวม')}</span><span />
              </div>
              {items.map((i) => (
                <div key={i.uid} className="grid grid-cols-2 items-center gap-3 border-b border-white/[0.04] px-4 py-3 last:border-0 @lg:grid-cols-[minmax(0,1fr)_minmax(0,1fr)_auto_auto] @2xl:grid-cols-[minmax(0,1fr)_120px_124px_104px_40px]">
                  <div className="col-span-2 flex min-w-0 items-center gap-3 @lg:col-span-4 @2xl:col-span-1">
                    <span className="grid h-9 w-9 shrink-0 place-items-center rounded-lg" style={{ background: `linear-gradient(135deg, ${i.color}88, #222222)` }}>
                      <CategoryIcon category={i.category} className="h-4 w-4 text-snow" />
                    </span>
                    <div className="min-w-0">
                      <div className="line-clamp-2 text-sm font-medium break-words" title={tr(i.name)}>{tr(i.name)}</div>
                      <div className="flex flex-wrap items-center gap-2 text-xs text-slate-400">{categoryLabel(i.category)}{i.kind !== 'window' && <ShopLinks item={i} compact />}</div>
                    </div>
                  </div>
                  <NumField label={tr('ราคาต่อชิ้น')} value={toShown(i.price)} min={0} step={currency().rate > 1 ? 5 : 100} decimals={0} onCommit={(v) => update(i.uid, { price: fromShown(v) })} className="[&>span:first-child]:@2xl:hidden" />
                  <div>
                    <span className="mb-1 block text-xs text-slate-400 @2xl:hidden">{tr('จำนวน')}</span>
                    <div className="flex items-center gap-1 rounded-lg border border-white/10 bg-ink-900/80 p-0.5">
                      <button className="btn-icon h-10 w-10 shrink-0 active:scale-95 motion-reduce:transform-none" onClick={() => update(i.uid, { qty: Math.max(1, i.qty - 1) })} disabled={i.qty <= 1} aria-label={tr('ลดจำนวน {0}', i.name)}><Minus className="h-4 w-4" /></button>
                      <span className="flex-1 text-center text-sm font-medium tabular-nums" aria-live="polite" aria-label={tr('จำนวน {0}', i.qty)}>{i.qty}</span>
                      <button className="btn-icon h-10 w-10 shrink-0 active:scale-95 motion-reduce:transform-none" onClick={() => update(i.uid, { qty: Math.min(99, i.qty + 1) })} disabled={i.qty >= 99} aria-label={tr('เพิ่มจำนวน {0}', i.name)}><Plus className="h-4 w-4" /></button>
                    </div>
                  </div>
                  <div className="text-right text-sm font-semibold tabular-nums @lg:self-end @lg:pb-3 @2xl:self-auto @2xl:pb-0" data-testid="line-total">{formatPrice(i.price * i.qty)}</div>
                  <button className="btn-icon h-10 w-10 shrink-0 justify-self-end text-red-300 @lg:self-end @2xl:self-auto hover:bg-red-500/15 hover:text-red-200" onClick={() => removeLine(i.uid, i.name)} aria-label={tr('ลบ {0}', i.name)} title={tr('ลบรายการ')}><Trash2 className="h-4 w-4" /></button>
                </div>
              ))}
            </div>
          )}
        </div>

        <aside className="space-y-4 lg:sticky lg:top-20 lg:self-start">
          <div className="card rounded-3xl p-5">
            <label className="label" htmlFor="max-budget">{tr('งบประมาณสูงสุด ({0})', currency().code)}</label>
            <input
              id="max-budget"
              type="number"
              min={0}
              step={currency().rate > 1 ? 50 : 1000}
              className="input text-lg font-semibold"
              value={toShown(budget) || ''}
              placeholder={tr('เช่น {0}', toShown(30000))}
              onChange={(e) => setBudget(fromShown(parseFloat(e.target.value) || 0))}
            />
            <div className="mt-3 grid grid-cols-2 gap-2 sm:grid-cols-4 lg:grid-cols-2" role="group" aria-label={tr('เลือกงบเร็ว')}>
              {QUICK_BUDGETS.map((v) => {
                const selected = budget > 0 && Number(budget) === v
                return (
                <button
                  key={v}
                  type="button"
                  aria-pressed={selected}
                  onClick={() => setBudget(v)}
                  className={`inline-flex min-h-11 items-center justify-center gap-1 rounded-full border px-3 py-2 text-sm font-medium tabular-nums transition duration-200 focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-primary active:scale-[0.97] motion-reduce:transform-none sm:min-h-10 ${selected ? 'border-slate-100 bg-slate-100 text-ink-950' : 'border-white/10 bg-white/5 text-slate-300 hover:border-white/20 hover:bg-white/[0.08] hover:text-white'}`}
                >
                  {selected && <Check className="h-3.5 w-3.5 shrink-0" aria-hidden />}
                  {formatPrice(v)}
                </button>
                )
              })}
            </div>
            {budget > 0 && (
              <div className="mt-5">
                <div className="mb-1.5 flex justify-between text-xs text-slate-400">
                  <span>{tr('ใช้ไป')}</span>
                  <span className="tabular-nums">{tr('{0}% ของงบ', b.percent.toFixed(1))}</span>
                </div>
                <div className="bar-track h-2.5">
                  <div className={`h-full rounded-full transition-all motion-reduce:transition-none ${barCls}`} style={{ width: `${Math.min(100, b.percent)}%` }} />
                </div>
              </div>
            )}
            {b.over && (
              <div className="mt-4 flex gap-2 rounded-xl border border-red-500/40 bg-red-500/10 p-3 text-sm text-red-200" role="alert">
                <TriangleAlert className="mt-0.5 h-4 w-4 shrink-0" />
                {tr('เกินงบไป {0} ลองลดจำนวน เปลี่ยนรุ่น หรือเพิ่มงบประมาณ', formatPrice(-b.remaining))}
              </div>
            )}
            {budget <= 0 && <p className="mt-3 text-xs text-slate-400">{tr('กรอกงบประมาณเพื่อดูยอดคงเหลือและการแจ้งเตือนเกินงบ')}</p>}
          </div>

          {byCat.length > 0 && (
            <div className="card rounded-3xl p-5">
              <h3 className="mb-4 flex items-center gap-2 text-sm font-semibold">
                <span className="icon-box"><ChartBar className="h-4 w-4" /></span>{' '}{tr('แยกตามหมวดหมู่')}
              </h3>
              <ul className="space-y-3">
                {byCat.map((c, idx) => {
                  const pct = b.used > 0 ? (c.total / b.used) * 100 : 0
                  return (
                    <li key={c.id}>
                      <div className="mb-1.5 flex items-baseline justify-between gap-2 text-xs">
                        <span className="truncate text-slate-300">{tr(c.label)}</span>
                        <span className="flex shrink-0 items-baseline gap-2 tabular-nums">
                          <span className="text-slate-400">{formatPrice(c.total)}</span>
                          <span className="w-10 text-right font-semibold text-slate-100">{pct.toFixed(0)}%</span>
                        </span>
                      </div>
                      <div className="bar-track" role="presentation">
                        <div className={`h-full rounded-full transition-all duration-500 motion-reduce:transition-none ${idx === 0 ? 'bg-primary' : 'bg-slate-400/70'}`} style={{ width: `${pct}%` }} />
                      </div>
                    </li>
                  )
                })}
              </ul>
            </div>
          )}
        </aside>
      </div>

      {/* Mobile: summary bar pinned to the bottom (sticky rather than fixed so it never covers the site footer) */}
      {(items.length > 0 || budget > 0) && (
        <div
          className="sticky bottom-0 z-30 -mx-4 mt-6 border-t border-white/10 bg-ink-900/95 px-4 pb-[max(0.75rem,env(safe-area-inset-bottom))] pt-3 backdrop-blur-xl sm:-mx-6 sm:px-6 lg:hidden"
          role="region"
          aria-label={tr('สรุปงบประมาณ')}
        >
          <div className="flex items-center justify-between gap-4 text-sm">
            <div className="min-w-0">
              <div className="text-xs text-slate-400">{tr('ใช้ไป')}</div>
              <div className="font-semibold tabular-nums text-slate-100">{formatPrice(b.used)}</div>
            </div>
            <div className="min-w-0 text-right">
              <div className={`text-xs ${b.over ? 'text-red-300' : 'text-slate-400'}`}>
                {budget <= 0 ? tr('ยังไม่ได้ตั้งงบ') : b.over ? tr('เกินงบ') : tr('คงเหลือ')}
              </div>
              <div className={`font-bold tabular-nums ${budget <= 0 ? 'text-slate-400' : b.over ? 'text-red-300' : 'text-emerald-300'}`}>
                {budget <= 0 ? '—' : formatPrice(Math.abs(b.remaining))}
              </div>
            </div>
          </div>
          {budget > 0 && (
            <div className="mt-2 h-1.5 overflow-hidden rounded-full bg-white/10">
              <div className={`h-full rounded-full transition-all motion-reduce:transition-none ${barCls}`} style={{ width: `${Math.min(100, b.percent)}%` }} />
            </div>
          )}
        </div>
      )}

      {removed && (
        <div
          role="status"
          className="fixed inset-x-3 bottom-28 z-[60] mx-auto flex max-w-md items-center gap-2 rounded-xl border border-white/10 bg-ink-800/95 p-2 pl-4 text-sm shadow-2xl shadow-black/40 backdrop-blur-xl lg:bottom-6"
        >
          <span className="min-w-0 flex-1 truncate text-slate-200">{tr('ลบ “{0}” แล้ว', removed.name)}</span>
          <button className="btn-secondary min-h-10 shrink-0 px-3 py-2 text-sm" onClick={undoRemove}>
            <Undo2 className="h-4 w-4" />{' '}{tr('เลิกทำ')}
          </button>
          <button className="btn-icon h-10 w-10 shrink-0" onClick={() => setRemoved(null)} aria-label={tr('ปิดการแจ้งเตือน')}><X className="h-4 w-4" /></button>
        </div>
      )}
    </div>
  )
}
