import LanguageMenu from '../components/layout/LanguageMenu'
import { lang, langPath, locale, tr } from '../i18n'
import { imageDataUrl, isOwnImage, tidyImages } from '../lib/imageStore'
import { useCallback, useEffect, useRef, useState, type ReactNode } from 'react'
import { Link, useSearchParams } from 'react-router-dom'
import type * as THREE from 'three'
import {
  Download, Eye, EyeOff, FolderOpen, Layers, Move, Redo2, RotateCcw, RotateCw, Rotate3d, Save, Scale3d,
  Share2, Trash2, Undo2, X, Check, Copy, Gauge, House, MoreHorizontal, CircleHelp, Wrench, ZoomIn, ZoomOut,
  Maximize, Box, Crosshair, Wallet, ListChecks, LayoutGrid, Armchair,
} from 'lucide-react'
import DeskScene, { type CameraApi, type ViewMode } from '../components/three/DeskScene'
import LibraryPanel, { type LibraryTab } from '../components/designer/LibraryPanel'
import PropertiesPanel from '../components/designer/PropertiesPanel'
import RoomPanel from '../components/designer/RoomPanel'
import { CategoryIcon, DemoNotice, ErrorBox, Logo, Modal, Spinner } from '../components/ui'
import { isLow, useQuality } from '../store/qualityStore'
import { useDesigner, type GizmoMode } from '../store/designerStore'
import { useActorId, useAuth } from '../store/authStore'
import { designService } from '../services/designService'
import { calcBudget, decodeShare, encodeShare, formatPrice, sanitizeItems } from '../lib/items'
import { sanitizeRoom } from '../lib/room'
import { CATEGORIES } from '../data/catalog'
import { toast } from '../store/toastStore'
import type { Design, SceneItem } from '../types'
import { trackEvent } from '../lib/analytics'

/* ------------------------------------------------------------------ */
/* Small helpers                                                       */
/* ------------------------------------------------------------------ */

const prefersReducedMotion = () => typeof window !== 'undefined' && !!window.matchMedia?.('(prefers-reduced-motion: reduce)').matches
const isNarrow = () => typeof window !== 'undefined' && window.innerWidth < 768

function readLS(key: string) {
  try {
    return localStorage.getItem(key)
  } catch {
    return null
  }
}
function writeLS(key: string, v: string) {
  try {
    localStorage.setItem(key, v)
  } catch {
    /* storage unavailable: keep for this session only */
  }
}

/** Number that counts toward its new value (requestAnimationFrame, ease-out). */
function useCountUp(value: number, duration = 520) {
  const [shown, setShown] = useState(value)
  const cur = useRef(value)
  useEffect(() => {
    const from = cur.current
    if (from === value || prefersReducedMotion()) {
      cur.current = value
      setShown(value)
      return
    }
    let raf = 0
    const t0 = performance.now()
    const step = (t: number) => {
      const k = Math.min(1, (t - t0) / duration)
      const e = 1 - Math.pow(1 - k, 3)
      cur.current = from + (value - from) * e
      setShown(cur.current)
      if (k < 1) raf = requestAnimationFrame(step)
    }
    raf = requestAnimationFrame(step)
    return () => cancelAnimationFrame(raf)
  }, [value, duration])
  return Math.round(shown)
}

/** Shared look for round floating buttons. */
const FAB =
  'inline-flex h-10 w-10 shrink-0 items-center justify-center rounded-xl text-slate-300 transition hover:bg-white/10 hover:text-white active:scale-95 disabled:cursor-not-allowed disabled:opacity-30 disabled:hover:bg-transparent focus-visible:outline-2 focus-visible:outline-offset-1 focus-visible:outline-primary motion-reduce:transform-none'
/** Opaque floating surface used by every overlay. */
const FLOAT = 'rounded-2xl border border-white/10 bg-ink-900 shadow-xl shadow-black/40'

function IconBtn({
  onClick, label, disabled, active, children, className = '',
}: {
  onClick: () => void
  label: string
  disabled?: boolean
  active?: boolean
  children: ReactNode
  className?: string
}) {
  return (
    <button
      onClick={onClick}
      disabled={disabled}
      title={label}
      aria-label={label}
      aria-pressed={active}
      className={`${FAB} ${active ? 'bg-primary/20 text-white ring-1 ring-primary/50' : ''} ${className}`}
    >
      {children}
    </button>
  )
}

const VDivider = () => <span className="mx-0.5 h-6 w-px shrink-0 bg-white/10" aria-hidden />
const HDivider = () => <span className="my-0.5 h-px w-6 shrink-0 bg-white/10" aria-hidden />

type MenuAction = { key: string; label: string; icon: ReactNode; onClick: () => void; active?: boolean }

/** "More" overflow menu for secondary tools. Closes on Esc, outside click, or selection. */
function MoreMenu({ actions, className = '' }: { actions: MenuAction[]; className?: string }) {
  const [open, setOpen] = useState(false)
  const wrapRef = useRef<HTMLDivElement>(null)
  const btnRef = useRef<HTMLButtonElement>(null)
  const menuRef = useRef<HTMLDivElement>(null)

  useEffect(() => {
    if (!open) return
    menuRef.current?.querySelector<HTMLButtonElement>('[role^="menuitem"]')?.focus()
    const onDown = (e: PointerEvent) => {
      if (!wrapRef.current?.contains(e.target as Node)) setOpen(false)
    }
    const onKey = (e: KeyboardEvent) => {
      if (e.key === 'Escape') {
        e.stopPropagation()
        setOpen(false)
        btnRef.current?.focus()
      } else if (e.key === 'ArrowDown' || e.key === 'ArrowUp') {
        e.preventDefault()
        const items = Array.from(menuRef.current?.querySelectorAll<HTMLButtonElement>('[role^="menuitem"]') ?? [])
        const i = items.indexOf(document.activeElement as HTMLButtonElement)
        const next = e.key === 'ArrowDown' ? (i + 1) % items.length : (i - 1 + items.length) % items.length
        items[next]?.focus()
      }
    }
    document.addEventListener('pointerdown', onDown)
    document.addEventListener('keydown', onKey, true)
    return () => {
      document.removeEventListener('pointerdown', onDown)
      document.removeEventListener('keydown', onKey, true)
    }
  }, [open])

  return (
    <div ref={wrapRef} className={`relative shrink-0 ${className}`}>
      <button
        ref={btnRef}
        className={`btn-icon h-10 w-10 shrink-0 active:scale-95 motion-reduce:transform-none ${open ? 'bg-white/10 text-white' : ''}`}
        onClick={() => setOpen((o) => !o)}
        aria-haspopup="menu"
        aria-expanded={open}
        aria-label={tr('เครื่องมือเพิ่มเติม')}
        title={tr('เครื่องมือเพิ่มเติม')}
      >
        <MoreHorizontal className="h-5 w-5" />
      </button>
      {open && (
        <div
          ref={menuRef}
          role="menu"
          aria-label={tr('เครื่องมือเพิ่มเติม')}
          className="absolute right-0 top-full z-50 mt-2 w-64 origin-top-right animate-[fade-up_0.15s_ease-out] rounded-xl border border-white/10 bg-ink-800 p-1.5 shadow-2xl shadow-black/50 motion-reduce:animate-none"
        >
          {actions.map((a) => (
            <button
              key={a.key}
              role={a.active === undefined ? 'menuitem' : 'menuitemcheckbox'}
              aria-checked={a.active === undefined ? undefined : a.active}
              className={`flex min-h-11 w-full items-center gap-3 rounded-lg px-3 text-left text-sm transition hover:bg-white/10 hover:text-white focus-visible:bg-white/10 focus-visible:outline-none ${a.active ? 'text-white' : 'text-slate-300'}`}
              onClick={() => {
                setOpen(false)
                a.onClick()
              }}
            >
              <span className={a.active ? 'text-primary-light' : 'text-slate-400'}>{a.icon}</span>
              <span className="flex-1">{tr(a.label)}</span>
              {a.active !== undefined && (
                <span className={`h-5 w-9 shrink-0 rounded-full p-0.5 transition ${a.active ? 'bg-primary' : 'bg-white/15'}`} aria-hidden>
                  <span className={`block h-4 w-4 rounded-full bg-white transition-transform motion-reduce:transition-none ${a.active ? 'translate-x-4' : ''}`} />
                </span>
              )}
            </button>
          ))}
        </div>
      )}
    </div>
  )
}

const HINT_KEY = 'jattoe:designer-touch-hint-dismissed'
const VIEW_KEY = 'jattoe:designer-view'
const ADV_KEY = 'jattoe:designer-advanced'

function SaveModal({ open, onClose }: { open: boolean; onClose: () => void }) {
  const { designId, designName, items, room, budget, setDesignMeta, markSaved } = useDesigner()
  const user = useAuth((s) => s.user)
  const actorId = useActorId()
  const [name, setName] = useState(designName)
  const [busy, setBusy] = useState(false)
  const [err, setErr] = useState('')
  useEffect(() => {
    if (open) {
      setName(designName)
      setErr('')
    }
  }, [open, designName])

  const save = async (asNew: boolean) => {
    setBusy(true)
    setErr('')
    try {
      const d = await designService.save({ id: asNew ? undefined : designId ?? undefined, ownerId: actorId, name, items, room, budget })
      setDesignMeta({ designId: d.id, designName: d.name })
      markSaved()
      toast(tr('บันทึก "{0}" แล้ว', d.name))
      trackEvent('design_save')
      onClose()
    } catch (e) {
      setErr((e as Error).message)
    } finally {
      setBusy(false)
    }
  }

  return (
    <Modal
      open={open}
      onClose={onClose}
      title={tr('บันทึกดีไซน์')}
      footer={
        <>
          {designId && (
            <button className="btn-secondary" disabled={busy} onClick={() => save(true)}>{tr('บันทึกเป็นดีไซน์ใหม่')}</button>
          )}
          <button className="btn-primary" disabled={busy} onClick={() => save(false)}>
            <Save className="h-4 w-4" /> {busy ? tr('กำลังบันทึก...') : designId ? tr('บันทึกทับ') : tr('บันทึก')}
          </button>
        </>
      }
    >
      <form onSubmit={(e) => { e.preventDefault(); save(false) }}>
        <label className="label" htmlFor="design-name">{tr('ชื่อดีไซน์')}</label>
        <input id="design-name" className="input" value={name} onChange={(e) => setName(e.target.value)} maxLength={60} autoFocus />
      </form>
      <div className="mt-3 text-sm text-slate-400">{tr('อุปกรณ์ {0} ชิ้น · ราคารวม {1}', items.length, formatPrice(calcBudget(items, budget).used))}</div>
      {err && <ErrorBox text={err} />}
      <DemoNotice className="mt-4">
        {tr('ดีไซน์จะถูกบันทึกไว้ในเบราว์เซอร์นี้เท่านั้น (เดโม){0}', !user && tr(' · คุณยังไม่ได้เข้าสู่ระบบ ดีไซน์จะถูกย้ายเข้าบัญชีอัตโนมัติเมื่อเข้าสู่ระบบ'))}
      </DemoNotice>
    </Modal>
  )
}

function LoadModal({ open, onClose }: { open: boolean; onClose: () => void }) {
  const actorId = useActorId()
  const loadItems = useDesigner((s) => s.loadItems)
  const [list, setList] = useState<Design[] | null>(null)
  const [err, setErr] = useState('')
  const refresh = useCallback(() => {
    setList(null)
    setErr('')
    designService.list(actorId).then(setList).catch((e) => setErr((e as Error).message))
  }, [actorId])
  useEffect(() => {
    if (open) refresh()
  }, [open, refresh])

  const openDesign = async (id: string) => {
    const d = await designService.get(id)
    if (!d) return toast(tr('ไม่พบดีไซน์นี้'), 'error')
    loadItems(d.items, { designId: d.id, designName: d.name, budget: d.budget, room: d.room })
    toast(tr('เปิด "{0}" แล้ว', d.name))
    onClose()
  }
  const del = async (d: Design) => {
    await designService.remove(d.id)
    toast(tr('ลบ "{0}" แล้ว', d.name), 'info')
    refresh()
  }

  return (
    <Modal open={open} onClose={onClose} title={tr('เปิดดีไซน์ที่บันทึกไว้')} wide>
      {err && <ErrorBox text={err} onRetry={refresh} />}
      {!list && !err && <Spinner />}
      {list?.length === 0 && <p className="py-10 text-center text-sm text-slate-400">{tr('ยังไม่มีดีไซน์ที่บันทึกไว้ กด “บันทึก” ที่แถบเครื่องมือเพื่อเก็บดีไซน์แรก')}</p>}
      <div className="space-y-2">
        {list?.map((d) => (
          <div key={d.id} className="flex items-center gap-3 rounded-xl border border-white/10 bg-white/[0.03] p-3">
            <div className="min-w-0 flex-1">
              <div className="truncate font-medium">{tr(d.name)}</div>
              <div className="text-xs text-slate-400">{tr('{0} ชิ้น · {1} · แก้ไขล่าสุด {2}', d.items.length, formatPrice(d.total), new Date(d.updatedAt).toLocaleString(locale()))}</div>
            </div>
            <button className="btn-primary px-3 py-2 text-xs" onClick={() => openDesign(d.id)}><FolderOpen className="h-3.5 w-3.5" />{' '}{tr('เปิด')}</button>
            <button className="btn-icon text-red-300" onClick={() => del(d)} aria-label={tr('ลบ {0}', d.name)}><Trash2 className="h-4 w-4" /></button>
          </div>
        ))}
      </div>
    </Modal>
  )
}

function ShareModal({ open, onClose }: { open: boolean; onClose: () => void }) {
  const items = useDesigner((s) => s.items)
  const designName = useDesigner((s) => s.designName)
  const room = useDesigner((s) => s.room)
  const [copied, setCopied] = useState<'' | 'link' | 'json'>('')
  const payload = { v: 2, name: designName, items, room }
  // Your own pictures are too big for a link: the link keeps preset pictures only (the JSON keeps everything).
  const own = items.filter((i) => isOwnImage(i.image)).length
  const linkItems = own ? items.map((i) => (isOwnImage(i.image) ? { ...i, image: undefined } : i)) : items
  const url = `${location.origin}${langPath(lang(), '/designer')}?share=${encodeShare({ ...payload, items: linkItems })}`
  const jsonShown = JSON.stringify(payload, (k, v) => (k === 'image' && isOwnImage(v) ? tr('(รูปของคุณ)') : v), 2)
  // The file carries your own pictures in full (as data URLs), so it works as a complete backup.
  const fullJson = async () => {
    if (!own) return JSON.stringify(payload, null, 2)
    const withImages = await Promise.all(items.map(async (i) => (isOwnImage(i.image) ? { ...i, image: (await imageDataUrl(i.image)) ?? undefined } : i)))
    return JSON.stringify({ ...payload, items: withImages }, null, 2)
  }
  const copy = async (text: string, kind: 'link' | 'json') => {
    try {
      await navigator.clipboard.writeText(text)
      if (kind === 'link') trackEvent('share_link')
      setCopied(kind)
      setTimeout(() => setCopied(''), 1500)
    } catch {
      toast(tr('คัดลอกไม่สำเร็จ กรุณาเลือกข้อความแล้วคัดลอกเอง'), 'error')
    }
  }
  const downloadJson = async () => {
    const a = document.createElement('a')
    a.href = URL.createObjectURL(new Blob([await fullJson()], { type: 'application/json' }))
    a.download = `jattoe-${designName.replace(/\s+/g, '-')}.json`
    a.click()
    URL.revokeObjectURL(a.href)
  }
  return (
    <Modal open={open} onClose={onClose} title={tr('แชร์ดีไซน์')} wide>
      <p className="mb-3 text-sm text-slate-400">{tr('ลิงก์นี้เก็บข้อมูลดีไซน์ทั้งหมดไว้ใน URL ใครเปิดลิงก์ก็จะเห็นฉากเดียวกันใน 3D Designer (ไม่ต้องมีเซิร์ฟเวอร์)')}</p>
      <label className="label" htmlFor="share-url">{tr('ลิงก์แชร์')}</label>
      <div className="flex gap-2">
        <input id="share-url" readOnly className="input font-mono text-xs" value={url} onFocus={(e) => e.target.select()} />
        <button className="btn-primary shrink-0" onClick={() => copy(url, 'link')}>
          {copied === 'link' ? <Check className="h-4 w-4" /> : <Copy className="h-4 w-4" />} {copied === 'link' ? tr('คัดลอกแล้ว') : tr('คัดลอก')}
        </button>
      </div>
      {own > 0 && (
        <p className="mt-2 text-xs text-amber-300/90">
          {tr('รูปที่คุณอัปโหลดเอง ({0} ชิ้น) ไม่ได้ไปกับลิงก์ เพราะรูปเก็บอยู่ในเครื่องนี้ คนที่เปิดลิงก์จะเห็นภาพเริ่มต้นแทน (ภาพสำเร็จรูปและคอมจาก PC Builder ไปกับลิงก์ครบ)', own)}
        </p>
      )}
      <div className="mt-5 flex items-center justify-between">
        <span className="label mb-0">{tr('JSON ({0} ชิ้น)', items.length)}</span>
        <div className="flex gap-1">
          <button className="btn-ghost px-2 py-1 text-xs" onClick={async () => copy(await fullJson(), 'json')}>{copied === 'json' ? tr('คัดลอกแล้ว') : tr('คัดลอก JSON')}</button>
          <button className="btn-ghost px-2 py-1 text-xs" onClick={downloadJson}><Download className="h-3.5 w-3.5" />{' '}{tr('ดาวน์โหลด .json')}</button>
        </div>
      </div>
      <pre className="scrollbar-thin mt-2 max-h-48 overflow-auto rounded-xl bg-ink-950 p-3 text-xs text-slate-400">{jsonShown}</pre>
    </Modal>
  )
}

function ResetModal({ open, onClose }: { open: boolean; onClose: () => void }) {
  const reset = useDesigner((s) => s.reset)
  const clearAll = useDesigner((s) => s.clearAll)
  const setDesignMeta = useDesigner((s) => s.setDesignMeta)
  const done = (fn: () => void, msg: string) => {
    fn()
    setDesignMeta({ designId: null, designName: tr('ดีไซน์ใหม่ของฉัน') })
    toast(msg, 'info')
    onClose()
  }
  return (
    <Modal
      open={open}
      onClose={onClose}
      title={tr('รีเซ็ตฉาก')}
      footer={
        <>
          <button className="btn-danger" onClick={() => done(clearAll, tr('ล้างฉากแล้ว'))}>{tr('ล้างฉากทั้งหมด')}</button>
          <button className="btn-primary" onClick={() => done(reset, tr('โหลดเซ็ตอัปตัวอย่างแล้ว'))}>{tr('กลับไปเซ็ตอัปตัวอย่าง')}</button>
        </>
      }
    >
      <p className="text-sm text-slate-400">{tr('เลือกว่าจะเริ่มจากฉากว่าง หรือกลับไปที่เซ็ตอัปตัวอย่าง (กด Undo เพื่อย้อนกลับได้)')}</p>
    </Modal>
  )
}

/* ------------------------------------------------------------------ */
/* Floating UI pieces                                                  */
/* ------------------------------------------------------------------ */

type DockKey = LibraryTab | 'roomset'

const DOCK: { key: DockKey; label: string; icon: ReactNode }[] = [
  ...CATEGORIES.map((c) => ({ key: c.id as DockKey, label: tr(c.label), icon: <CategoryIcon category={c.id} className="h-5 w-5" /> })),
  { key: 'mine', label: tr('ของฉัน (อุปกรณ์ที่สร้างเอง)'), icon: <Wrench className="h-5 w-5" /> },
  { key: 'roomset', label: tr('ห้อง & แสง'), icon: <House className="h-5 w-5" /> },
]
const dockLabel = (k: DockKey) => DOCK.find((d) => d.key === k)?.label ?? ''

/** Left dock (desktop, vertical) / bottom bar (mobile, horizontal scroll). */
function Dock({ open, onPick }: { open: DockKey | ''; onPick: (k: DockKey) => void }) {
  const btn = (d: (typeof DOCK)[number]) => (
    <button
      key={d.key}
      onClick={() => onPick(d.key)}
      aria-label={tr(d.label)}
      title={tr(d.label)}
      aria-pressed={open === d.key}
      aria-controls="designer-flyout"
      className={`${FAB} h-11 w-11 rounded-xl ${open === d.key ? 'bg-primary text-on-primary shadow-md shadow-primary/30 hover:bg-primary-light hover:text-on-primary' : ''}`}
    >
      {d.icon}
    </button>
  )
  const cats = DOCK.slice(0, CATEGORIES.length)
  const extra = DOCK.slice(CATEGORIES.length)
  return (
    <nav
      aria-label={tr('คลังอุปกรณ์และห้อง')}
      data-scene-obstacle
      className="scrollbar-thin absolute inset-x-0 bottom-0 z-30 flex items-center gap-1 overflow-x-auto border-t border-white/10 bg-ink-900 px-2 pt-1.5 pb-[max(0.375rem,env(safe-area-inset-bottom))] md:inset-x-auto md:bottom-auto md:left-3 md:top-3 md:max-h-[calc(100%-1.5rem)] md:flex-col md:overflow-x-visible md:overflow-y-auto md:rounded-2xl md:border md:p-1.5 md:shadow-xl md:shadow-black/40"
    >
      {/* Room & "mine" first on mobile so they are visible without scrolling. */}
      <div className="flex shrink-0 items-center gap-1 md:hidden">
        {extra.map(btn)}
        <VDivider />
      </div>
      {cats.map(btn)}
      <div className="hidden shrink-0 flex-col items-center gap-1 md:flex">
        <HDivider />
        {extra.map(btn)}
      </div>
    </nav>
  )
}

/** Floating "total price · n items" pill. Counts up and pops when items are added. */
function BudgetCapsule({ onClick, hidden }: { onClick: () => void; hidden?: boolean }) {
  const total = useDesigner((s) => calcBudget(s.items, s.budget).used)
  const over = useDesigner((s) => calcBudget(s.items, s.budget).over)
  const count = useDesigner((s) => s.items.length)
  const shown = useCountUp(total)
  const ref = useRef<HTMLButtonElement>(null)
  const prevCount = useRef(count)
  useEffect(() => {
    if (count > prevCount.current && !prefersReducedMotion()) {
      ref.current?.animate(
        [{ transform: 'scale(1)' }, { transform: 'scale(1.09)' }, { transform: 'scale(0.98)' }, { transform: 'scale(1)' }],
        { duration: 380, easing: 'cubic-bezier(.3,1.4,.5,1)' },
      )
    }
    prevCount.current = count
  }, [count])
  return (
    <div
      className={`pointer-events-none absolute bottom-[calc(68px+env(safe-area-inset-bottom))] left-1/2 z-20 -translate-x-1/2 md:bottom-4 md:left-[86px] md:translate-x-0 xl:left-1/2 xl:-translate-x-1/2 ${hidden ? 'hidden' : ''}`}
    >
      <button
        ref={ref}
        onClick={onClick}
        data-scene-obstacle
        className={`pointer-events-auto inline-flex min-h-11 items-center gap-2 whitespace-nowrap rounded-full px-4 py-2 text-sm font-semibold tabular-nums shadow-lg transition hover:brightness-110 active:scale-95 focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-primary-light motion-reduce:transform-none ${over ? 'bg-red-500 text-snow shadow-red-900/40' : 'bg-primary text-on-primary shadow-primary/30'}`}
        aria-label={tr('ราคารวม {0} จำนวน {1} ชิ้น{2} — เปิดสรุปฉาก', formatPrice(total), count, over ? tr(' (เกินงบ)') : '')}
        title={tr('ดูสรุปฉากและงบประมาณ')}
      >
        <Wallet className="h-4 w-4 shrink-0" aria-hidden />
        <span className="font-medium opacity-80">{tr('ราคารวม')}</span>
        <span>{formatPrice(shown)}</span>
        <span className="opacity-60" aria-hidden>·</span>
        <span className="font-medium">{tr('{0} ชิ้น', count)}</span>
      </button>
    </div>
  )
}

let tidied = false

/** Panel shell shared by the left flyout and the right details panel. */
function FloatPanel({
  id, title, onClose, side, children,
}: {
  id?: string
  title: ReactNode
  onClose: () => void
  side: 'left' | 'right'
  children: ReactNode
}) {
  const pos =
    side === 'left'
      ? 'md:left-[78px] md:right-auto md:w-[340px]'
      : 'md:right-3 md:left-auto md:w-[330px] md:bottom-[68px]'
  return (
    <section
      id={id}
      aria-label={typeof title === 'string' ? title : undefined}
      data-scene-obstacle
      className={`${FLOAT} absolute inset-x-2 bottom-[calc(64px+env(safe-area-inset-bottom))] z-30 flex h-[58%] animate-[fade-up_0.18s_ease-out] flex-col overflow-hidden motion-reduce:animate-none md:top-3 md:h-auto md:max-w-[calc(100%-96px)] ${side === 'left' ? 'md:bottom-3' : ''} ${pos}`}
    >
      <div className="flex h-12 shrink-0 items-center gap-2 border-b border-white/[0.06] pl-4 pr-1.5">
        <h2 className="min-w-0 flex-1 truncate text-sm font-semibold">{title}</h2>
        <button className={FAB} onClick={onClose} aria-label={tr('ปิดแผง (Esc)')} title={tr('ปิด (Esc)')}><X className="h-4 w-4" /></button>
      </div>
      <div className="min-h-0 flex-1">{children}</div>
    </section>
  )
}

/* ------------------------------------------------------------------ */
/* Page                                                                */
/* ------------------------------------------------------------------ */

export default function Designer() {
  const [params, setParams] = useSearchParams()
  const glRef = useRef<THREE.WebGLRenderer | null>(null)
  const camRef = useRef<CameraApi | null>(null)
  const [preview, setPreview] = useState(false)
  const [modal, setModal] = useState<'' | 'save' | 'load' | 'share' | 'reset'>('')
  const [left, setLeft] = useState<DockKey | ''>('')
  const [rightOpen, setRightOpen] = useState(false)
  const [view, setViewState] = useState<ViewMode>(() => (readLS(VIEW_KEY) === 'iso' ? 'iso' : 'free'))
  /** Seated first-person view ("นั่งที่โต๊ะ"). */
  const [seated, setSeated] = useState(false)
  const [advanced, setAdvancedState] = useState(() => readLS(ADV_KEY) === '1')
  const [hintOpen, setHintOpen] = useState(() => readLS(HINT_KEY) !== '1')

  const designName = useDesigner((s) => s.designName)
  const dirty = useDesigner((s) => s.dirty)
  const canUndo = useDesigner((s) => s.past.length > 0)
  const canRedo = useDesigner((s) => s.future.length > 0)
  const selectedId = useDesigner((s) => s.selectedId)
  const gizmo = useDesigner((s) => s.gizmo)
  const isEmpty = useDesigner((s) => s.items.length === 0)
  const { undo, redo, setDesignMeta, setGizmo, select, setSideTab } = useDesigner.getState()

  const setView = (v: ViewMode) => {
    setViewState(v)
    writeLS(VIEW_KEY, v)
  }
  const setAdvanced = (on: boolean) => {
    setAdvancedState(on)
    writeLS(ADV_KEY, on ? '1' : '0')
    toast(on ? tr('เปิดโหมดขั้นสูง: ใช้ลูกศร W/E/R กับของที่เลือก') : tr('ปิดโหมดขั้นสูงแล้ว'), 'info')
  }
  const closeHint = () => {
    setHintOpen(false)
    writeLS(HINT_KEY, '1')
  }

  /** Dock button: open that panel, or close it when pressed again. On phones only one sheet at a time. */
  const pickDock = (k: DockKey) => {
    setLeft((cur) => (cur === k ? '' : k))
    if (isNarrow()) setRightOpen(false)
  }
  const openRight = () => {
    setRightOpen(true)
    if (isNarrow()) setLeft('')
  }
  const openSummary = () => {
    select(null)
    setSideTab('summary')
    openRight()
  }

  // Toasts (top-anchored, shared Toaster) sit below the header and the top hint row of the editor,
  // away from the budget capsule at the bottom. Uses the Toaster's --toast-top hook.
  useEffect(() => {
    const root = document.documentElement
    const prev = root.style.getPropertyValue('--toast-top')
    root.style.setProperty('--toast-top', preview ? 'calc(4.5rem + env(safe-area-inset-top, 0px))' : 'calc(6.5rem + env(safe-area-inset-top, 0px))')
    return () => {
      if (prev) root.style.setProperty('--toast-top', prev)
      else root.style.removeProperty('--toast-top')
    }
  }, [preview])

  // Opening another saved design: frame it.
  const designId = useDesigner((s) => s.designId)
  const firstDesign = useRef(true)
  useEffect(() => {
    if (firstDesign.current) {
      firstDesign.current = false
      return
    }
    if (designId) requestAnimationFrame(() => camRef.current?.fit())
  }, [designId])

  // Once per visit: move pictures saved by older versions into IndexedDB and drop unused ones.
  useEffect(() => {
    if (tidied) return
    tidied = true
    void tidyImages().then((moved) => {
      if (!moved.size) return
      const fix = (i: SceneItem) => (i.image && moved.has(i.image) ? { ...i, image: moved.get(i.image) } : i)
      useDesigner.setState((s) => ({ items: s.items.map(fix) }))
    })
  }, [])

  // Import a shared design from the URL (?share=...)
  useEffect(() => {
    const share = params.get('share')
    if (!share) return
    try {
      const data = decodeShare<{ name?: string; items?: unknown; room?: unknown }>(share)
      const items = sanitizeItems(data.items)
      if (!items.length) throw new Error('empty')
      useDesigner.getState().loadItems(items, { designId: null, designName: tr('{0} (แชร์)', String(data.name ?? tr('ดีไซน์ที่แชร์')).slice(0, 50)), room: sanitizeRoom(data.room) })
      toast(tr('เปิดดีไซน์ที่แชร์มาแล้ว ({0} ชิ้น)', items.length))
      requestAnimationFrame(() => camRef.current?.fit())
    } catch {
      toast(tr('ลิงก์แชร์ไม่ถูกต้องหรือข้อมูลเสียหาย'), 'error')
    }
    setParams({}, { replace: true })
  }, [params, setParams])

  // Keyboard shortcuts
  useEffect(() => {
    const onKey = (e: KeyboardEvent) => {
      if (modal) return
      const t = e.target as HTMLElement
      const st = useDesigner.getState()
      // Esc closes the top-most overlay, even from inside a panel's input.
      if (e.key === 'Escape') {
        if (seated) camRef.current?.fit()
        else if (preview) setPreview(false)
        else if (left) setLeft('')
        else if (rightOpen) setRightOpen(false)
        else st.select(null)
        return
      }
      if (t.closest('input, textarea, select, [contenteditable]')) return
      const mod = e.ctrlKey || e.metaKey
      const key = e.key.toLowerCase()
      if (mod && key === 'z') {
        e.preventDefault()
        if (e.shiftKey) st.redo()
        else st.undo()
      } else if (mod && key === 'y') {
        e.preventDefault()
        st.redo()
      } else if (mod && key === 's') {
        e.preventDefault()
        setModal('save')
      } else if (mod && key === 'd' && st.selectedId) {
        e.preventDefault()
        st.duplicateItem(st.selectedId)
      } else if ((e.key === 'Delete' || e.key === 'Backspace') && st.selectedId) {
        e.preventDefault()
        st.removeItem(st.selectedId)
      } else if (advanced && !mod && key === 'w') st.setGizmo('translate')
      else if (advanced && !mod && key === 'e') st.setGizmo('rotate')
      else if (advanced && !mod && key === 'r') st.setGizmo('scale')
    }
    window.addEventListener('keydown', onKey)
    return () => window.removeEventListener('keydown', onKey)
  }, [modal, preview, left, rightOpen, advanced, seated])

  const low = useQuality(isLow)
  const setQuality = useQuality((s) => s.setMode)
  const exportPng = () => {
    const gl = glRef.current
    if (!gl) return toast(tr('ฉาก 3D ยังโหลดไม่เสร็จ'), 'error')
    const prevSel = useDesigner.getState().selectedId
    useDesigner.getState().select(null) // hide gizmo & highlight in the image
    requestAnimationFrame(() =>
      requestAnimationFrame(() => {
        try {
          const url = gl.domElement.toDataURL('image/png')
          const a = document.createElement('a')
          a.href = url
          a.download = `jattoe-${useDesigner.getState().designName.replace(/\s+/g, '-')}.png`
          a.click()
          toast(tr('ส่งออกภาพ PNG แล้ว'))
          trackEvent('export_png')
        } catch {
          toast(tr('ส่งออกภาพไม่สำเร็จ'), 'error')
        }
        useDesigner.getState().select(prevSel)
      }),
    )
  }

  const gizmos: { m: GizmoMode; icon: ReactNode; t: string }[] = [
    { m: 'translate', icon: <Move className="h-4 w-4" />, t: tr('ลูกศรย้าย (W)') },
    { m: 'rotate', icon: <Rotate3d className="h-4 w-4" />, t: tr('ลูกศรหมุน (E)') },
    { m: 'scale', icon: <Scale3d className="h-4 w-4" />, t: tr('ลูกศรปรับขนาด (R)') },
  ]

  const moreActions: MenuAction[] = [
    { key: 'quality', label: tr('โหมดภาพเบา (เครื่องไม่แรง)'), icon: <Gauge className="h-4 w-4" />, onClick: () => setQuality(!low ? 'low' : useQuality.getState().mode === 'low' ? 'auto' : 'high'), active: low },
    { key: 'load', label: tr('เปิดดีไซน์ที่บันทึกไว้'), icon: <FolderOpen className="h-4 w-4" />, onClick: () => setModal('load') },
    { key: 'export', label: tr('ส่งออกภาพ PNG'), icon: <Download className="h-4 w-4" />, onClick: exportPng },
    { key: 'preview', label: tr('โหมดพรีวิว (ซ่อนแผง)'), icon: <Eye className="h-4 w-4" />, onClick: () => { setPreview(true); setLeft(''); setRightOpen(false); select(null) } },
    { key: 'room', label: tr('ห้อง & แสง'), icon: <House className="h-4 w-4" />, onClick: () => pickDock('roomset') },
    { key: 'summary', label: tr('สรุปฉาก & งบประมาณ'), icon: <ListChecks className="h-4 w-4" />, onClick: openSummary },
    { key: 'free', label: tr('ล็อกมุมไอโซ'), icon: <Box className="h-4 w-4" />, onClick: () => setView(view === 'free' ? 'iso' : 'free'), active: view === 'iso' },
    { key: 'seat', label: tr('นั่งที่โต๊ะ (มุมคนนั่ง)'), icon: <Armchair className="h-4 w-4" />, onClick: () => camRef.current?.seat(), active: seated },
    { key: 'advanced', label: tr('โหมดขั้นสูง (ลูกศร W/E/R)'), icon: <Crosshair className="h-4 w-4" />, onClick: () => setAdvanced(!advanced), active: advanced },
    { key: 'reset', label: tr('รีเซ็ตฉาก'), icon: <RotateCcw className="h-4 w-4" />, onClick: () => setModal('reset') },
  ]

  const isFree = view === 'free'

  return (
    <div className="flex h-[100dvh] flex-col overflow-hidden bg-ink-950">
      <h1 className="sr-only">{tr('ออกแบบโต๊ะคอม 3D ออนไลน์ — JATTOE Designer')}</h1>
      {!preview && (
        <header className="relative z-40 flex h-14 shrink-0 items-center gap-1.5 border-b border-white/[0.06] bg-ink-900 px-2 sm:gap-2 sm:px-3">
          <div className="hidden shrink-0 sm:block"><Logo size="sm" /></div>
          <div className="mx-1 hidden h-6 w-px shrink-0 bg-white/10 sm:block" aria-hidden />
          <input
            className="min-w-0 flex-1 rounded-lg bg-transparent px-2 py-1.5 text-sm font-medium outline-none transition hover:bg-white/5 focus:bg-white/5 focus:ring-2 focus:ring-primary/30 sm:max-w-64"
            value={designName}
            onChange={(e) => setDesignMeta({ designName: e.target.value.slice(0, 60) })}
            aria-label={tr('ชื่อดีไซน์')}
          />
          {dirty && <span className="hidden shrink-0 text-xs text-amber-300/90 lg:inline">{tr('● ยังไม่ได้บันทึก')}</span>}
          <div className="ml-auto flex shrink-0 items-center gap-1">
            <button
              onClick={() => setModal('save')}
              className="relative inline-flex h-10 min-w-10 items-center justify-center gap-1.5 rounded-xl bg-primary px-2.5 text-sm font-semibold text-on-primary shadow-md shadow-primary/30 transition hover:bg-primary-light active:scale-95 motion-reduce:transform-none sm:px-3.5"
              title={dirty ? tr('บันทึก (Ctrl+S) · มีการแก้ไขที่ยังไม่ได้บันทึก') : tr('บันทึก (Ctrl+S)')}
              aria-label={dirty ? tr('บันทึก (มีการแก้ไขที่ยังไม่ได้บันทึก)') : tr('บันทึก')}
            >
              <Save className="h-4 w-4" />
              <span className="hidden sm:inline">{tr('บันทึก')}</span>
              {dirty && <span className="absolute -right-0.5 -top-0.5 h-2.5 w-2.5 rounded-full bg-amber-300 ring-2 ring-ink-900" aria-hidden />}
            </button>
            <button onClick={() => setModal('share')} className="btn-icon h-10 w-auto min-w-10 gap-1.5 px-2.5" title={tr('แชร์ลิงก์ / JSON')} aria-label={tr('แชร์ลิงก์ / JSON')}>
              <Share2 className="h-4 w-4" />
              <span className="hidden text-sm font-medium md:inline">{tr('แชร์')}</span>
            </button>
            <MoreMenu actions={moreActions} />
            <LanguageMenu className="h-10" />
            <Link to="/" className="btn-icon h-10 w-10 shrink-0" title={tr('ออกจาก Designer')} aria-label={tr('ออกจาก Designer')}><X className="h-4 w-4" /></Link>
          </div>
        </header>
      )}

      <main className="relative min-h-0 flex-1">
        <div className="absolute inset-0 z-0" data-testid="designer-canvas">
          <DeskScene
            editable
            view={view}
            advanced={advanced && !preview}
            hideUi={preview}
            cameraApi={camRef}
            onEditDetails={openRight}
            onReady={(gl) => (glRef.current = gl)}
            onLook={setSeated}
          />
        </div>

        {!preview && (
          <>
            <Dock open={left} onPick={pickDock} />

            {left && (
              <FloatPanel id="designer-flyout" side="left" title={left === 'roomset' ? tr('ห้อง & แสง') : dockLabel(left)} onClose={() => setLeft('')}>
                {left === 'roomset' ? (
                  <RoomPanel />
                ) : (
                  <LibraryPanel
                    hideRail
                    tab={left}
                    onTabChange={(t) => setLeft(t)}
                    onAdded={() => isNarrow() && setLeft('')}
                  />
                )}
              </FloatPanel>
            )}

            {rightOpen && (
              <FloatPanel side="right" title={selectedId ? tr('แก้ไขละเอียด') : tr('สรุปฉาก & ห้อง')} onClose={() => setRightOpen(false)}>
                <PropertiesPanel />
              </FloatPanel>
            )}

            <BudgetCapsule onClick={openSummary} />

            {/* View & history controls: right column on phones, bottom-right row on desktop */}
            <div
              role="toolbar"
              aria-label={tr('มุมมองและประวัติการแก้ไข')}
              data-scene-obstacle
              className={`${FLOAT} absolute right-2 top-2 z-20 flex flex-col items-center gap-0.5 p-1 md:bottom-3 md:right-3 md:top-auto md:flex-row`}
            >
              <IconBtn label={tr('เลิกทำ (Ctrl+Z)')} onClick={undo} disabled={!canUndo}><Undo2 className="h-4 w-4" /></IconBtn>
              <IconBtn label={tr('ทำซ้ำ (Ctrl+Y)')} onClick={redo} disabled={!canRedo}><Redo2 className="h-4 w-4" /></IconBtn>
              <span className="hidden md:inline-flex"><VDivider /></span>
              <span className="md:hidden"><HDivider /></span>
              <IconBtn label={tr('หมุนฉากทวนเข็ม 90°')} onClick={() => camRef.current?.rotate(-1)}><RotateCcw className="h-4 w-4" /></IconBtn>
              <IconBtn label={tr('หมุนฉากตามเข็ม 90°')} onClick={() => camRef.current?.rotate(1)}><RotateCw className="h-4 w-4" /></IconBtn>
              <span className="hidden md:inline-flex"><VDivider /></span>
              <IconBtn label={tr('ซูมออก')} onClick={() => camRef.current?.zoom(-1)} className="hidden lg:inline-flex"><ZoomOut className="h-4 w-4" /></IconBtn>
              <IconBtn label={tr('ซูมเข้า')} onClick={() => camRef.current?.zoom(1)} className="hidden lg:inline-flex"><ZoomIn className="h-4 w-4" /></IconBtn>
              <IconBtn label={tr('พอดีจอ (เห็นทุกชิ้น)')} onClick={() => camRef.current?.fit()}><Maximize className="h-4 w-4" /></IconBtn>
              <IconBtn label={tr('มองจากด้านบน (ผังห้อง)')} onClick={() => camRef.current?.top()}><LayoutGrid className="h-4 w-4" /></IconBtn>
              <IconBtn label={seated ? tr('ลุกจากโต๊ะ (Esc)') : tr('นั่งที่โต๊ะ: ดูเซ็ตอัปจากมุมคนนั่ง')} active={seated} onClick={() => (seated ? camRef.current?.fit() : camRef.current?.seat())}><Armchair className="h-4 w-4" /></IconBtn>
              <span className="hidden md:inline-flex"><VDivider /></span>
              <span className="md:hidden"><HDivider /></span>
              <IconBtn label={isFree ? tr('ล็อกมุมแบบไอโซเมตริก (หมุนทีละ 90°)') : tr('ล็อกมุมไอโซอยู่: กดเพื่อหมุนอิสระ 360°')} active={!isFree} onClick={() => setView(isFree ? 'iso' : 'free')}>
                <Box className="h-4 w-4" />
              </IconBtn>
              {advanced && (
                <>
                  <span className="hidden md:inline-flex"><VDivider /></span>
                  <span className="md:hidden"><HDivider /></span>
                  {gizmos.map((g) => (
                    <IconBtn key={g.m} label={g.t} active={gizmo === g.m} onClick={() => setGizmo(g.m)}>{g.icon}</IconBtn>
                  ))}
                </>
              )}
            </div>

            {/* Desktop: one-line control hint */}
            <div data-scene-obstacle className="pointer-events-none absolute left-1/2 top-3 z-10 hidden -translate-x-1/2 whitespace-nowrap rounded-full border border-white/10 bg-ink-900/80 px-3.5 py-1.5 text-xs text-slate-300 xl:block">
              {seated
                ? tr('นั่งที่โต๊ะ · ลากเพื่อหันมองรอบห้อง · WASD / ลูกศร = เดิน · Q E = หัน · Esc = ลุก')
                : tr('ลากของ = ย้าย · {0}คลิกขวาลาก = เลื่อน · ล้อเมาส์ = ซูม · {1} = เลื่อนกล้อง{2}', isFree ? tr('ลากพื้นที่ว่าง = หมุน 360° · ') : '', advanced ? tr('ลูกศร') : 'WASD', advanced ? '' : tr(' · Q E = หมุน · R F = ก้ม-เงย'))}
            </div>

            {/* Phones/tablets: touch-control hint, shown once then reachable via "?" */}
            {hintOpen ? (
              <div className="absolute left-2 right-16 top-2 z-20 flex animate-[fade-up_0.2s_ease-out] items-start gap-2 rounded-xl border border-white/10 bg-ink-900 p-3 pr-1.5 text-xs text-slate-300 shadow-lg md:left-[86px] md:right-auto md:max-w-sm xl:hidden motion-reduce:animate-none" role="note" data-scene-obstacle>
                <CircleHelp className="mt-0.5 h-4 w-4 shrink-0 text-primary-light" />
                <p className="flex-1 leading-relaxed">
                  <b className="text-slate-100">{tr('วิธีควบคุม:')}</b>{' '}{tr('แตะของเพื่อเลือก แล้วลากเพื่อย้าย · {0} · 2 นิ้ว = ซูม · ปุ่ม', isFree ? tr('1 นิ้วบนพื้นที่ว่าง = หมุนมุมมอง') : tr('1 นิ้วบนพื้นที่ว่าง = เลื่อนฉาก'))}{' '}<RotateCcw className="inline h-3 w-3" /> <RotateCw className="inline h-3 w-3" />{' '}{tr('= หมุนฉาก')}
                </p>
                <button className="btn-icon -my-1 h-10 w-10 shrink-0" onClick={closeHint} aria-label={tr('ปิดคำแนะนำการควบคุม')}><X className="h-4 w-4" /></button>
              </div>
            ) : (
              <button
                className={`${FLOAT} absolute left-2 top-2 z-20 inline-flex h-10 w-10 items-center justify-center text-slate-300 transition hover:bg-ink-800 hover:text-white active:scale-95 motion-reduce:transform-none md:left-[86px] xl:hidden`}
                data-scene-obstacle
                onClick={() => setHintOpen(true)}
                aria-label={tr('แสดงวิธีควบคุมฉาก 3D')}
                title={tr('วิธีควบคุม')}
              >
                <CircleHelp className="h-5 w-5" />
              </button>
            )}

            {isEmpty && (
              <div className="pointer-events-none absolute inset-0 z-10 grid place-items-center px-6">
                <div className={`${FLOAT} px-6 py-5 text-center`}>
                  <Layers className="mx-auto mb-2 h-6 w-6 text-primary-light" />
                  <div className="font-medium">{tr('ฉากว่างเปล่า')}</div>
                  <div className="text-sm text-slate-400">{tr('เลือกหมวดอุปกรณ์จากแถบเครื่องมือเพื่อเริ่มจัดโต๊ะ')}</div>
                </div>
              </div>
            )}
          </>
        )}

        {preview && (
          <button className="btn-secondary absolute right-4 top-4 z-20 bg-ink-900" data-scene-obstacle onClick={() => setPreview(false)}>
            <EyeOff className="h-4 w-4" />{' '}{tr('ออกจากพรีวิว (Esc)')}
          </button>
        )}
      </main>

      <SaveModal open={modal === 'save'} onClose={() => setModal('')} />
      <LoadModal open={modal === 'load'} onClose={() => setModal('')} />
      <ShareModal open={modal === 'share'} onClose={() => setModal('')} />
      <ResetModal open={modal === 'reset'} onClose={() => setModal('')} />
    </div>
  )
}
