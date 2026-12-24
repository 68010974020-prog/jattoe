import { tr } from '../../i18n'
import { imageUrl, isOwnImage, saveImage } from '../../lib/imageStore'
import { Link, useNavigate } from 'react-router-dom'
import { useEffect, useRef, useState } from 'react'
import { Copy, Cpu, ImagePlus, MousePointer2, Trash2, Wallet } from 'lucide-react'
import { ART_PRESETS, artThumb, fileToArt } from '../three/artPresets'
import { toast } from '../../store/toastStore'
import { resolve } from '../../lib/pcBuild'
import { usePcBuild } from '../../store/pcBuildStore'
import { useDesigner } from '../../store/designerStore'
import { calcBudget, currency, formatPrice, fromShown, toShown } from '../../lib/items'
import { categoryLabel } from '../../data/catalog'
import { CategoryIcon, ShopLinks } from '../ui'
import { NumField } from './NumField'
import type { SceneItem, Vec3 } from '../../types'
import RoomPanel from './RoomPanel'

const SWATCHES = ['#16181d', '#f1f1f1', '#2b2d35', '#5b6170', '#b08358', '#e8e4dc', '#2f7bff', '#8b5cf6', '#ec4899', '#22c55e', '#f59e0b', '#ef4444']
const DEG = 180 / Math.PI

const SCREEN_KINDS = new Set(['monitor', 'monitorUltrawide', 'laptop', 'tv', 'phone'])
const PICTURE_KINDS = new Set([...SCREEN_KINDS, 'poster', 'frame'])

/** Address an <img> can show for a stored picture (resolved from IndexedDB). */
function useImageUrl(src?: string) {
  const [url, setUrl] = useState<string | null>(null)
  useEffect(() => {
    let live = true
    setUrl(null)
    if (src) void imageUrl(src).then((u) => live && setUrl(u))
    return () => {
      live = false
    }
  }, [src])
  return url
}

/** Pick the wallpaper of a screen or the picture in a poster / photo frame. */
function PictureSection({ item, onPick }: { item: SceneItem; onPick: (image: string | undefined) => void }) {
  const file = useRef<HTMLInputElement>(null)
  const screen = SCREEN_KINDS.has(item.kind)
  const own = isOwnImage(item.image)
  const ownUrl = useImageUrl(own ? item.image : undefined)
  const tile = (active: boolean) =>
    `relative aspect-[16/10] overflow-hidden rounded-lg ring-2 transition ${active ? 'ring-primary' : 'ring-transparent hover:ring-white/30'}`
  const upload = async (f?: File) => {
    if (!f) return
    if (!f.type.startsWith('image/')) return toast(tr('เลือกไฟล์รูปภาพนะ (JPG, PNG, WebP)'), 'error')
    try {
      onPick(await saveImage(await fileToArt(f)))
      toast(tr('ใส่รูปของคุณแล้ว'), 'success')
    } catch {
      toast(tr('อ่านไฟล์รูปนี้ไม่ได้ ลองรูปอื่นดูนะ'), 'error')
    }
  }
  return (
    <section>
      <h3 className="mb-2 text-xs font-semibold text-slate-300">{screen ? tr('วอลเปเปอร์หน้าจอ') : tr('ภาพในกรอบ')}</h3>
      <div className="grid grid-cols-3 gap-1.5">
        <button className={`${tile(!item.image)} grid place-items-center bg-white/[0.05] text-[10px] text-slate-300`} onClick={() => onPick(undefined)} title={tr('ค่าเริ่มต้น')}>
          {tr('ค่าเริ่มต้น')}
        </button>
        {ART_PRESETS.map((a) => (
          <button key={a.id} className={tile(item.image === a.id)} onClick={() => onPick(a.id)} title={tr(a.label)} aria-label={tr(a.label)}>
            <img src={artThumb(a.id)} alt="" className="h-full w-full object-cover" draggable={false} />
          </button>
        ))}
        <button
          className={`${tile(!!own)} grid place-items-center bg-white/[0.05] text-slate-300`}
          onClick={() => file.current?.click()}
          title={tr('ใช้รูปของคุณเอง')}
        >
          {own && ownUrl ? <img src={ownUrl} alt="" className="h-full w-full object-cover" draggable={false} /> : <span className="flex flex-col items-center gap-0.5 text-[10px]"><ImagePlus className="h-4 w-4" />{tr('รูปของคุณ')}</span>}
        </button>
      </div>
      <input ref={file} type="file" accept="image/*" className="hidden" onChange={(e) => { void upload(e.target.files?.[0]); e.target.value = '' }} />
      <p className="mt-1.5 text-[11px] text-slate-500">{tr('รูปของคุณเก็บไว้ในเครื่องนี้เท่านั้น ไม่ได้อัปโหลดขึ้นเซิร์ฟเวอร์')}</p>
    </section>
  )
}

/** A computer made in the PC Builder: its parts, and a way back to change them. */
function PcBuildSection({ item }: { item: SceneItem }) {
  const navigate = useNavigate()
  const r = resolve(item.pcBuild!)
  const parts = [r.cpu, r.gpu, r.ram, r.mobo, ...r.storage, r.cooler, r.psu, r.case].filter(Boolean) as { id: string; name: string }[]
  const edit = () => {
    const pc = usePcBuild.getState()
    pc.load(item.pcBuild!)
    pc.setEditUid(item.uid)
    navigate('/pc-builder')
  }
  return (
    <section>
      <h3 className="mb-2 text-xs font-semibold text-slate-300">{tr('ชิ้นส่วนในเครื่อง')}</h3>
      <ul className="mb-3 space-y-1 text-xs text-slate-300">
        {parts.map((p, i) => <li key={`${p.id}-${i}`} className="truncate">{tr(p.name)}</li>)}
      </ul>
      <button className="btn-secondary w-full" onClick={edit}><Cpu className="h-4 w-4" />{tr('แก้สเปคเครื่องนี้')}</button>
      <p className="mt-1.5 text-[11px] text-slate-500">{tr('ลิงก์ร้านค้าของแต่ละชิ้นอยู่ในหน้าจัดสเปคคอม')}</p>
    </section>
  )
}

function SceneSummary() {
  const items = useDesigner((s) => s.items)
  const budget = useDesigner((s) => s.budget)
  const select = useDesigner((s) => s.select)
  const b = calcBudget(items, budget)
  return (
    <div className="flex h-full flex-col">
      <div className="border-b border-white/[0.06] p-4">
        <div className="flex items-center gap-2 text-sm text-slate-400"><MousePointer2 className="h-4 w-4" />{' '}{tr('คลิกที่อุปกรณ์ในฉากเพื่อแก้ไข')}</div>
      </div>
      <div className="border-b border-white/[0.06] p-4">
        <div className="mb-1 flex items-center justify-between text-xs text-slate-400">
          <span>{tr('ราคารวมโดยประมาณ')}</span>
          <Link to="/budget" className="flex items-center gap-1 text-primary-light hover:underline"><Wallet className="h-3.5 w-3.5" />{' '}{tr('วางแผนงบ')}</Link>
        </div>
        <div className="text-2xl font-bold">{formatPrice(b.used)}</div>
        {budget > 0 && (
          <>
            <div className="mt-2 h-1.5 overflow-hidden rounded-full bg-white/10">
              <div className={`h-full rounded-full ${b.over ? 'bg-red-500' : 'bg-gradient-to-r from-primary to-secondary'}`} style={{ width: `${Math.min(100, b.percent)}%` }} />
            </div>
            <div className={`mt-1.5 text-xs ${b.over ? 'text-red-300' : 'text-slate-400'}`}>
              {b.over ? tr('เกินงบ {0}', formatPrice(-b.remaining)) : tr('เหลือ {0} จากงบ {1}', formatPrice(b.remaining), formatPrice(budget))}
            </div>
          </>
        )}
      </div>
      <div className="px-4 pb-1 pt-3 text-xs font-medium text-slate-400">{tr('อุปกรณ์ในฉาก ({0})', items.length)}</div>
      <div className="scrollbar-thin min-h-0 flex-1 space-y-1 overflow-y-auto px-2 pb-3">
        {items.length === 0 && <p className="p-3 text-center text-xs text-slate-400">{tr('ฉากว่างเปล่า เลือกอุปกรณ์จากแผงด้านซ้ายเพื่อเริ่มออกแบบ')}</p>}
        {items.map((i) => (
          <button key={i.uid} onClick={() => select(i.uid)} className="flex w-full items-center gap-2 rounded-lg px-2 py-2 text-left text-xs transition hover:bg-white/[0.07] hover:text-white">
            <span className="h-3 w-3 shrink-0 rounded-full border border-white/20" style={{ background: i.color }} />
            <span className="flex-1 truncate">{tr(i.name)}</span>
            <span className="shrink-0 text-slate-400">{formatPrice(i.price * i.qty)}</span>
          </button>
        ))}
      </div>
    </div>
  )
}

function SideTabs() {
  const tab = useDesigner((s) => s.sideTab)
  const setTab = useDesigner((s) => s.setSideTab)
  return (
    <div className="flex h-full flex-col">
      <div className="flex gap-1 border-b border-white/[0.06] p-2" role="tablist">
        {([['summary', tr('สรุปฉาก')], ['room', tr('ห้อง & แสง')]] as const).map(([id, label]) => (
          <button
            key={id}
            role="tab"
            aria-selected={tab === id}
            onClick={() => setTab(id)}
            className={`flex-1 rounded-lg px-3 py-2 text-xs font-medium transition ${tab === id ? 'bg-primary/20 text-white ring-1 ring-primary/40' : 'text-slate-400 hover:bg-white/5 hover:text-white'}`}
          >
            {label}
          </button>
        ))}
      </div>
      <div className="min-h-0 flex-1">{tab === 'room' ? <RoomPanel /> : <SceneSummary />}</div>
    </div>
  )
}

export default function PropertiesPanel() {
  const item = useDesigner((s) => s.items.find((i) => i.uid === s.selectedId))
  const update = useDesigner((s) => s.updateItem)
  const remove = useDesigner((s) => s.removeItem)
  const duplicate = useDesigner((s) => s.duplicateItem)
  if (!item) return <SideTabs />

  const set = (patch: Partial<SceneItem>) => update(item.uid, patch)
  const setVec = (key: 'position' | 'rotation' | 'scale', idx: number, v: number) => {
    const next = [...item[key]] as Vec3
    next[idx] = v
    set({ [key]: next })
  }

  return (
    <div className="scrollbar-thin h-full space-y-5 overflow-y-auto p-4" key={item.uid}>
      <div className="flex items-start gap-3">
        <span className="grid h-10 w-10 shrink-0 place-items-center rounded-xl" style={{ background: `linear-gradient(135deg, ${item.color}88, #1a2235)` }}>
          <CategoryIcon category={item.category} className="h-5 w-5 text-snow" />
        </span>
        <div className="min-w-0 flex-1">
          <input
            className="w-full truncate rounded-md bg-transparent text-sm font-semibold outline-none focus:bg-white/5"
            defaultValue={item.name}
            onBlur={(e) => e.target.value.trim() && e.target.value !== item.name && set({ name: e.target.value.trim().slice(0, 80) })}
            aria-label={tr('ชื่ออุปกรณ์')}
          />
          <div className="text-xs text-slate-400">{categoryLabel(item.category)}{item.custom ? tr(' · สร้างเอง') : ''}</div>
        </div>
      </div>

      {PICTURE_KINDS.has(item.kind) && <PictureSection item={item} onPick={(image) => set({ image })} />}

      {item.pcBuild && <PcBuildSection item={item} />}

      {item.kind !== 'window' && !item.pcBuild && (
        <section>
          <h3 className="mb-2 text-xs font-semibold text-slate-300">{tr('ซื้อของจริง')}</h3>
          <ShopLinks item={item} />
        </section>
      )}

      <section>
        <h3 className="mb-2 text-xs font-semibold text-slate-300">{tr('ราคา (ตัวอย่าง)')}</h3>
        <div className="grid grid-cols-2 gap-2">
          <NumField label={tr('ราคาต่อชิ้น')} suffix={currency().sign} value={toShown(item.price)} min={0} step={currency().rate > 1 ? 5 : 100} decimals={0} onCommit={(v) => set({ price: fromShown(v) })} />
          <NumField label={tr('จำนวน')} value={item.qty} min={1} max={99} decimals={0} onCommit={(v) => set({ qty: Math.round(v) })} />
        </div>
        <div className="mt-1.5 text-right text-xs text-slate-400">{tr('รวม')}{' '}<span className="font-semibold text-white">{formatPrice(item.price * item.qty)}</span></div>
      </section>

      <section>
        <h3 className="mb-2 text-xs font-semibold text-slate-300">{tr('ขนาด (ซม.)')}</h3>
        <div className="grid grid-cols-3 gap-2">
          <NumField label={tr('กว้าง W')} value={item.size.w} min={0.1} max={500} onCommit={(v) => set({ size: { ...item.size, w: v } })} />
          <NumField label={tr('สูง H')} value={item.size.h} min={0.1} max={500} onCommit={(v) => set({ size: { ...item.size, h: v } })} />
          <NumField label={tr('ลึก D')} value={item.size.d} min={0.1} max={500} onCommit={(v) => set({ size: { ...item.size, d: v } })} />
        </div>
      </section>

      <section>
        <h3 className="mb-2 text-xs font-semibold text-slate-300">{tr('ตำแหน่ง (ซม.)')}</h3>
        <div className="grid grid-cols-3 gap-2">
          {(['X', 'Y', 'Z'] as const).map((a, i) => (
            <NumField key={a} label={a} value={item.position[i] * 100} min={i === 1 ? 0 : -450} max={450} onCommit={(v) => setVec('position', i, v / 100)} />
          ))}
        </div>
      </section>

      <section>
        <h3 className="mb-2 text-xs font-semibold text-slate-300">{tr('การหมุน (องศา)')}</h3>
        <div className="grid grid-cols-3 gap-2">
          {(['X', 'Y', 'Z'] as const).map((a, i) => (
            <NumField key={a} label={a} step={15} value={item.rotation[i] * DEG} decimals={0} onCommit={(v) => setVec('rotation', i, v / DEG)} />
          ))}
        </div>
        <div className="mt-2 flex gap-1.5">
          {[-90, -15, 15, 90].map((d) => (
            <button key={d} className="btn-secondary flex-1 px-0 py-1.5 text-xs" onClick={() => setVec('rotation', 1, item.rotation[1] + d / DEG)}>
              {d > 0 ? '+' : ''}{d}°
            </button>
          ))}
        </div>
      </section>

      <section>
        <h3 className="mb-2 text-xs font-semibold text-slate-300">{tr('สเกล')}</h3>
        <div className="grid grid-cols-3 gap-2">
          {(['X', 'Y', 'Z'] as const).map((a, i) => (
            <NumField key={a} label={a} step={0.1} min={0.05} max={10} decimals={2} value={item.scale[i]} onCommit={(v) => setVec('scale', i, v)} />
          ))}
        </div>
        <button className="btn-ghost mt-1 px-2 py-1.5 text-xs" onClick={() => set({ scale: [1, 1, 1] })}>{tr('รีเซ็ตสเกล')}</button>
      </section>

      <section>
        <h3 className="mb-2 text-xs font-semibold text-slate-300">{tr('สี')}</h3>
        <div className="flex flex-wrap items-center gap-1.5">
          {SWATCHES.map((c) => (
            <button
              key={c}
              onClick={() => set({ color: c })}
              className={`h-7 w-7 rounded-lg border transition hover:scale-110 ${item.color.toLowerCase() === c ? 'border-white ring-2 ring-primary' : 'border-white/20'}`}
              style={{ background: c }}
              aria-label={tr('เปลี่ยนสีเป็น {0}', c)}
            />
          ))}
          <label className="relative h-7 w-7 cursor-pointer overflow-hidden rounded-lg border border-dashed border-white/30" title={tr('เลือกสีเอง')}>
            <input type="color" value={item.color} onChange={(e) => set({ color: e.target.value })} className="absolute inset-0 h-full w-full cursor-pointer opacity-0" aria-label={tr('เลือกสีเอง')} />
            <span className="grid h-full w-full place-items-center text-xs text-slate-400">+</span>
          </label>
        </div>
      </section>

      <div className="grid grid-cols-2 gap-2 pt-1">
        <button className="btn-secondary py-2 text-xs" onClick={() => duplicate(item.uid)}><Copy className="h-3.5 w-3.5" />{' '}{tr('ทำซ้ำ')}</button>
        <button className="btn-danger py-2 text-xs" onClick={() => remove(item.uid)}><Trash2 className="h-3.5 w-3.5" />{' '}{tr('ลบ')}</button>
      </div>
    </div>
  )
}
