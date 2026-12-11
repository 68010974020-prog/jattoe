import { useCallback, useEffect, useRef, useState, type ReactNode } from 'react'
import { Link, useNavigate, useSearchParams } from 'react-router-dom'
import type * as THREE from 'three'
import {
  Download, Eye, EyeOff, FolderOpen, Layers, Move, PanelLeft, Redo2, RotateCcw, Rotate3d, Save, Scale3d,
  Share2, SlidersHorizontal, Trash2, Undo2, Wallet, X, Check, Copy, House,
} from 'lucide-react'
import DeskScene from '../components/three/DeskScene'
import LibraryPanel from '../components/designer/LibraryPanel'
import PropertiesPanel from '../components/designer/PropertiesPanel'
import { DemoNotice, ErrorBox, Logo, Modal, Spinner } from '../components/ui'
import { useDesigner, type GizmoMode } from '../store/designerStore'
import { useActorId, useAuth } from '../store/authStore'
import { designService } from '../services/designService'
import { calcBudget, decodeShare, encodeShare, formatTHB, sanitizeItems } from '../lib/items'
import { sanitizeRoom } from '../lib/room'
import { toast } from '../store/toastStore'
import type { Design } from '../types'
import { trackEvent } from '../lib/analytics'

function ToolBtn({ onClick, title, disabled, active, children }: { onClick: () => void; title: string; disabled?: boolean; active?: boolean; children: ReactNode }) {
  return (
    <button
      onClick={onClick}
      disabled={disabled}
      title={title}
      aria-label={title}
      className={`btn-icon ${active ? 'bg-primary/25 text-white ring-1 ring-primary/50' : ''}`}
    >
      {children}
    </button>
  )
}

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
      toast(`บันทึก "${d.name}" แล้ว`)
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
      title="บันทึกดีไซน์"
      footer={
        <>
          {designId && (
            <button className="btn-secondary" disabled={busy} onClick={() => save(true)}>บันทึกเป็นดีไซน์ใหม่</button>
          )}
          <button className="btn-primary" disabled={busy} onClick={() => save(false)}>
            <Save className="h-4 w-4" /> {busy ? 'กำลังบันทึก...' : designId ? 'บันทึกทับ' : 'บันทึก'}
          </button>
        </>
      }
    >
      <form onSubmit={(e) => { e.preventDefault(); save(false) }}>
        <label className="label" htmlFor="design-name">ชื่อดีไซน์</label>
        <input id="design-name" className="input" value={name} onChange={(e) => setName(e.target.value)} maxLength={60} autoFocus />
      </form>
      <div className="mt-3 text-sm text-slate-400">อุปกรณ์ {items.length} ชิ้น · ราคารวม {formatTHB(calcBudget(items, budget).used)}</div>
      {err && <ErrorBox text={err} />}
      <DemoNotice className="mt-4">
        ดีไซน์จะถูกบันทึกไว้ในเบราว์เซอร์นี้เท่านั้น (เดโม){!user && ' · คุณยังไม่ได้เข้าสู่ระบบ ดีไซน์จะถูกย้ายเข้าบัญชีอัตโนมัติเมื่อเข้าสู่ระบบ'}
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
    if (!d) return toast('ไม่พบดีไซน์นี้', 'error')
    loadItems(d.items, { designId: d.id, designName: d.name, budget: d.budget, room: d.room })
    toast(`เปิด "${d.name}" แล้ว`)
    onClose()
  }
  const del = async (d: Design) => {
    await designService.remove(d.id)
    toast(`ลบ "${d.name}" แล้ว`, 'info')
    refresh()
  }

  return (
    <Modal open={open} onClose={onClose} title="เปิดดีไซน์ที่บันทึกไว้" wide>
      {err && <ErrorBox text={err} onRetry={refresh} />}
      {!list && !err && <Spinner />}
      {list?.length === 0 && <p className="py-10 text-center text-sm text-slate-400">ยังไม่มีดีไซน์ที่บันทึกไว้ กด “บันทึก” ที่แถบเครื่องมือเพื่อเก็บดีไซน์แรก</p>}
      <div className="space-y-2">
        {list?.map((d) => (
          <div key={d.id} className="flex items-center gap-3 rounded-xl border border-white/10 bg-white/[0.03] p-3">
            <div className="min-w-0 flex-1">
              <div className="truncate font-medium">{d.name}</div>
              <div className="text-xs text-slate-400">{d.items.length} ชิ้น · {formatTHB(d.total)} · แก้ไขล่าสุด {new Date(d.updatedAt).toLocaleString('th-TH')}</div>
            </div>
            <button className="btn-primary px-3 py-2 text-xs" onClick={() => openDesign(d.id)}><FolderOpen className="h-3.5 w-3.5" /> เปิด</button>
            <button className="btn-icon text-red-300" onClick={() => del(d)} aria-label={`ลบ ${d.name}`}><Trash2 className="h-4 w-4" /></button>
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
  const url = `${location.origin}/designer?share=${encodeShare(payload)}`
  const json = JSON.stringify(payload, null, 2)
  const copy = async (text: string, kind: 'link' | 'json') => {
    try {
      await navigator.clipboard.writeText(text)
      if (kind === 'link') trackEvent('share_link')
      setCopied(kind)
      setTimeout(() => setCopied(''), 1500)
    } catch {
      toast('คัดลอกไม่สำเร็จ กรุณาเลือกข้อความแล้วคัดลอกเอง', 'error')
    }
  }
  const downloadJson = () => {
    const a = document.createElement('a')
    a.href = URL.createObjectURL(new Blob([json], { type: 'application/json' }))
    a.download = `jattoe-${designName.replace(/\s+/g, '-')}.json`
    a.click()
    URL.revokeObjectURL(a.href)
  }
  return (
    <Modal open={open} onClose={onClose} title="แชร์ดีไซน์" wide>
      <p className="mb-3 text-sm text-slate-400">ลิงก์นี้เก็บข้อมูลดีไซน์ทั้งหมดไว้ใน URL ใครเปิดลิงก์ก็จะเห็นฉากเดียวกันใน 3D Designer (ไม่ต้องมีเซิร์ฟเวอร์)</p>
      <label className="label" htmlFor="share-url">ลิงก์แชร์</label>
      <div className="flex gap-2">
        <input id="share-url" readOnly className="input font-mono text-xs" value={url} onFocus={(e) => e.target.select()} />
        <button className="btn-primary shrink-0" onClick={() => copy(url, 'link')}>
          {copied === 'link' ? <Check className="h-4 w-4" /> : <Copy className="h-4 w-4" />} {copied === 'link' ? 'คัดลอกแล้ว' : 'คัดลอก'}
        </button>
      </div>
      <div className="mt-5 flex items-center justify-between">
        <span className="label mb-0">JSON ({items.length} ชิ้น)</span>
        <div className="flex gap-1">
          <button className="btn-ghost px-2 py-1 text-xs" onClick={() => copy(json, 'json')}>{copied === 'json' ? 'คัดลอกแล้ว' : 'คัดลอก JSON'}</button>
          <button className="btn-ghost px-2 py-1 text-xs" onClick={downloadJson}><Download className="h-3.5 w-3.5" /> ดาวน์โหลด .json</button>
        </div>
      </div>
      <pre className="scrollbar-thin mt-2 max-h-48 overflow-auto rounded-xl bg-ink-950 p-3 text-[11px] text-slate-400">{json}</pre>
    </Modal>
  )
}

function ResetModal({ open, onClose }: { open: boolean; onClose: () => void }) {
  const reset = useDesigner((s) => s.reset)
  const clearAll = useDesigner((s) => s.clearAll)
  const setDesignMeta = useDesigner((s) => s.setDesignMeta)
  const done = (fn: () => void, msg: string) => {
    fn()
    setDesignMeta({ designId: null, designName: 'ดีไซน์ใหม่ของฉัน' })
    toast(msg, 'info')
    onClose()
  }
  return (
    <Modal
      open={open}
      onClose={onClose}
      title="รีเซ็ตฉาก"
      footer={
        <>
          <button className="btn-danger" onClick={() => done(clearAll, 'ล้างฉากแล้ว')}>ล้างฉากทั้งหมด</button>
          <button className="btn-primary" onClick={() => done(reset, 'โหลดเซ็ตอัปตัวอย่างแล้ว')}>กลับไปเซ็ตอัปตัวอย่าง</button>
        </>
      }
    >
      <p className="text-sm text-slate-400">เลือกว่าจะเริ่มจากฉากว่าง หรือกลับไปที่เซ็ตอัปตัวอย่าง (กด Undo เพื่อย้อนกลับได้)</p>
    </Modal>
  )
}

export default function Designer() {
  const nav = useNavigate()
  const [params, setParams] = useSearchParams()
  const glRef = useRef<THREE.WebGLRenderer | null>(null)
  const [preview, setPreview] = useState(false)
  const [modal, setModal] = useState<'' | 'save' | 'load' | 'share' | 'reset'>('')
  const [mobilePanel, setMobilePanel] = useState<'' | 'library' | 'props'>('')
  const s = useDesigner()
  const b = calcBudget(s.items, s.budget)

  // Import a shared design from the URL (?share=...)
  useEffect(() => {
    const share = params.get('share')
    if (!share) return
    try {
      const data = decodeShare<{ name?: string; items?: unknown; room?: unknown }>(share)
      const items = sanitizeItems(data.items)
      if (!items.length) throw new Error('empty')
      useDesigner.getState().loadItems(items, { designId: null, designName: `${String(data.name ?? 'ดีไซน์ที่แชร์').slice(0, 50)} (แชร์)`, room: sanitizeRoom(data.room) })
      toast(`เปิดดีไซน์ที่แชร์มาแล้ว (${items.length} ชิ้น)`)
    } catch {
      toast('ลิงก์แชร์ไม่ถูกต้องหรือข้อมูลเสียหาย', 'error')
    }
    setParams({}, { replace: true })
  }, [params, setParams])

  // Keyboard shortcuts
  useEffect(() => {
    const onKey = (e: KeyboardEvent) => {
      const t = e.target as HTMLElement
      if (t.closest('input, textarea, select, [contenteditable]') || modal) return
      const st = useDesigner.getState()
      const mod = e.ctrlKey || e.metaKey
      if (mod && e.key.toLowerCase() === 'z') {
        e.preventDefault()
        if (e.shiftKey) st.redo()
        else st.undo()
      } else if (mod && e.key.toLowerCase() === 'y') {
        e.preventDefault()
        st.redo()
      } else if (mod && e.key.toLowerCase() === 's') {
        e.preventDefault()
        setModal('save')
      } else if (mod && e.key.toLowerCase() === 'd' && st.selectedId) {
        e.preventDefault()
        st.duplicateItem(st.selectedId)
      } else if ((e.key === 'Delete' || e.key === 'Backspace') && st.selectedId) {
        e.preventDefault()
        st.removeItem(st.selectedId)
      } else if (e.key === 'Escape') {
        if (preview) setPreview(false)
        else st.select(null)
      } else if (!mod && e.key.toLowerCase() === 'w') st.setGizmo('translate')
      else if (!mod && e.key.toLowerCase() === 'e') st.setGizmo('rotate')
      else if (!mod && e.key.toLowerCase() === 'r') st.setGizmo('scale')
    }
    window.addEventListener('keydown', onKey)
    return () => window.removeEventListener('keydown', onKey)
  }, [modal, preview])

  const exportPng = () => {
    const gl = glRef.current
    if (!gl) return toast('ฉาก 3D ยังโหลดไม่เสร็จ', 'error')
    const prevSel = useDesigner.getState().selectedId
    useDesigner.getState().select(null) // hide gizmo & outline in the image
    requestAnimationFrame(() =>
      requestAnimationFrame(() => {
        try {
          const url = gl.domElement.toDataURL('image/png')
          const a = document.createElement('a')
          a.href = url
          a.download = `jattoe-${s.designName.replace(/\s+/g, '-')}.png`
          a.click()
          toast('ส่งออกภาพ PNG แล้ว')
          trackEvent('export_png')
        } catch {
          toast('ส่งออกภาพไม่สำเร็จ', 'error')
        }
        useDesigner.getState().select(prevSel)
      }),
    )
  }

  const gizmos: { m: GizmoMode; icon: ReactNode; t: string }[] = [
    { m: 'translate', icon: <Move className="h-4 w-4" />, t: 'ย้าย (W)' },
    { m: 'rotate', icon: <Rotate3d className="h-4 w-4" />, t: 'หมุน (E)' },
    { m: 'scale', icon: <Scale3d className="h-4 w-4" />, t: 'ปรับขนาด (R)' },
  ]

  return (
    <div className="flex h-[100dvh] flex-col overflow-hidden bg-ink-950">
      <h1 className="sr-only">ออกแบบโต๊ะคอม 3D ออนไลน์ — JATTOE Designer</h1>
      {!preview && (
        <header className="z-20 flex h-14 shrink-0 items-center gap-2 border-b border-white/[0.06] bg-ink-900/90 px-2 backdrop-blur-xl sm:px-3">
          <div className="hidden sm:block"><Logo size="sm" /></div>
          <div className="mx-1 hidden h-6 w-px bg-white/10 sm:block" />
          <input
            className="w-28 min-w-0 rounded-lg bg-transparent px-2 py-1 text-sm font-medium outline-none hover:bg-white/5 focus:bg-white/5 sm:w-44 md:w-56"
            value={s.designName}
            onChange={(e) => s.setDesignMeta({ designName: e.target.value.slice(0, 60) })}
            aria-label="ชื่อดีไซน์"
          />
          {s.dirty && <span className="hidden text-[11px] text-amber-300/80 md:inline">● ยังไม่ได้บันทึก</span>}
          <div className="scrollbar-thin ml-auto flex items-center gap-0.5 overflow-x-auto">
            <ToolBtn title="เลิกทำ (Ctrl+Z)" onClick={s.undo} disabled={!s.past.length}><Undo2 className="h-4 w-4" /></ToolBtn>
            <ToolBtn title="ทำซ้ำ (Ctrl+Y)" onClick={s.redo} disabled={!s.future.length}><Redo2 className="h-4 w-4" /></ToolBtn>
            <div className="mx-1 h-6 w-px bg-white/10" />
            {gizmos.map((g) => (
              <ToolBtn key={g.m} title={g.t} active={s.gizmo === g.m} onClick={() => s.setGizmo(g.m)}>{g.icon}</ToolBtn>
            ))}
            <ToolBtn title="ลบอุปกรณ์ที่เลือก (Delete)" disabled={!s.selectedId} onClick={() => s.selectedId && s.removeItem(s.selectedId)}><Trash2 className="h-4 w-4" /></ToolBtn>
            <div className="mx-1 h-6 w-px bg-white/10" />
            <ToolBtn
              title="ตกแต่งห้อง & แสง"
              active={!s.selectedId && s.sideTab === 'room'}
              onClick={() => {
                s.select(null)
                s.setSideTab('room')
                if (window.innerWidth < 1024) setMobilePanel('props')
              }}
            >
              <House className="h-4 w-4" />
            </ToolBtn>
            <ToolBtn title="รีเซ็ตฉาก" onClick={() => setModal('reset')}><RotateCcw className="h-4 w-4" /></ToolBtn>
            <ToolBtn title="เปิดดีไซน์ที่บันทึกไว้" onClick={() => setModal('load')}><FolderOpen className="h-4 w-4" /></ToolBtn>
            <ToolBtn title="บันทึก (Ctrl+S)" onClick={() => setModal('save')}><Save className="h-4 w-4" /></ToolBtn>
            <ToolBtn title="โหมดพรีวิว (ซ่อนแผง)" onClick={() => { setPreview(true); s.select(null) }}><Eye className="h-4 w-4" /></ToolBtn>
            <ToolBtn title="แชร์ลิงก์ / JSON" onClick={() => setModal('share')}><Share2 className="h-4 w-4" /></ToolBtn>
            <ToolBtn title="ส่งออกภาพ PNG" onClick={exportPng}><Download className="h-4 w-4" /></ToolBtn>
          </div>
          <button className="btn-secondary ml-1 hidden px-3 py-1.5 text-xs md:inline-flex" onClick={() => nav('/budget')}>
            <Wallet className="h-3.5 w-3.5" /> <span className={b.over ? 'text-red-300' : ''}>{formatTHB(b.used)}</span>
          </button>
          <Link to="/" className="btn-icon" title="ออกจาก Designer" aria-label="ออกจาก Designer"><X className="h-4 w-4" /></Link>
        </header>
      )}

      <div className="relative flex min-h-0 flex-1">
        {!preview && mobilePanel && (
          <button className="absolute inset-0 z-[5] bg-black/50 backdrop-blur-[1px] lg:hidden" onClick={() => setMobilePanel('')} aria-label="ปิดแผง" />
        )}
        {!preview && (
          <aside
            className={`absolute inset-y-0 left-0 z-10 w-[300px] max-w-[88vw] border-r border-white/[0.06] bg-ink-900/95 backdrop-blur-xl transition-transform lg:static lg:translate-x-0 ${mobilePanel === 'library' ? 'translate-x-0' : '-translate-x-full'}`}
            aria-label="คลังอุปกรณ์"
          >
            <LibraryPanel onAdded={() => window.innerWidth < 1024 && setMobilePanel('')} />
          </aside>
        )}

        <div className="relative min-w-0 flex-1" data-testid="designer-canvas">
          <DeskScene editable onReady={(gl) => (glRef.current = gl)} />
          {!preview && (
            <>
              <div className="pointer-events-none absolute left-3 top-3 hidden rounded-lg bg-black/40 px-2.5 py-1.5 text-[11px] text-slate-300 backdrop-blur md:block">
                ลากเมาส์ซ้าย = หมุนมุมมอง · ขวา = เลื่อน · ล้อ = ซูม · ลากอุปกรณ์เพื่อย้าย (ของติดผนังเลื่อนไปตามผนัง)
              </div>
              <div className="absolute bottom-3 left-3 right-3 flex justify-between gap-2 lg:hidden">
                <button className="btn-secondary bg-ink-900/90 py-2 text-xs backdrop-blur" onClick={() => setMobilePanel(mobilePanel === 'library' ? '' : 'library')}>
                  <PanelLeft className="h-4 w-4" /> อุปกรณ์
                </button>
                <button className="btn-secondary bg-ink-900/90 py-2 text-xs backdrop-blur" onClick={() => setMobilePanel(mobilePanel === 'props' ? '' : 'props')}>
                  <SlidersHorizontal className="h-4 w-4" /> {s.selectedId ? 'คุณสมบัติ' : 'สรุปฉาก'}
                </button>
              </div>
              {s.items.length === 0 && (
                <div className="pointer-events-none absolute inset-0 grid place-items-center">
                  <div className="glass rounded-2xl px-6 py-5 text-center">
                    <Layers className="mx-auto mb-2 h-6 w-6 text-primary-light" />
                    <div className="font-medium">ฉากว่างเปล่า</div>
                    <div className="text-sm text-slate-400">เลือกอุปกรณ์จากแผงซ้ายเพื่อเริ่มจัดโต๊ะ</div>
                  </div>
                </div>
              )}
            </>
          )}
          {preview && (
            <button className="btn-secondary absolute right-4 top-4 bg-ink-900/80 backdrop-blur" onClick={() => setPreview(false)}>
              <EyeOff className="h-4 w-4" /> ออกจากพรีวิว (Esc)
            </button>
          )}
        </div>

        {!preview && (
          <aside
            className={`absolute inset-y-0 right-0 z-10 w-[300px] max-w-[88vw] border-l border-white/[0.06] bg-ink-900/95 backdrop-blur-xl transition-transform lg:static lg:translate-x-0 ${mobilePanel === 'props' ? 'translate-x-0' : 'translate-x-full'}`}
            aria-label="คุณสมบัติ"
          >
            <PropertiesPanel />
          </aside>
        )}
      </div>

      <SaveModal open={modal === 'save'} onClose={() => setModal('')} />
      <LoadModal open={modal === 'load'} onClose={() => setModal('')} />
      <ShareModal open={modal === 'share'} onClose={() => setModal('')} />
      <ResetModal open={modal === 'reset'} onClose={() => setModal('')} />
    </div>
  )
}
