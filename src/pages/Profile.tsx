import { locale, tr } from '../i18n'
import { useCallback, useEffect, useState } from 'react'
import { Link, Navigate, useNavigate, useSearchParams } from 'react-router-dom'
import { ArrowRight, Bookmark, Box, Check, FolderOpen, LayoutGrid, Pencil, Save, Trash2, Upload, User as UserIcon, X } from 'lucide-react'
import type { CommunitySetup, Design } from '../types'
import { useAuth } from '../store/authStore'
import { useDesigner } from '../store/designerStore'
import { designService } from '../services/designService'
import { communityService } from '../services/communityService'
import { AVATAR_COLORS } from '../services/authService'
import { DemoNotice, EmptyState, ErrorBox, Modal, Spinner } from '../components/ui'
import { SetupPreview } from '../components/ui/SetupPreview'
import { Avatar } from '../components/layout/Navbar'
import { SetupCard } from './Community'
import { formatPrice, itemsTotal } from '../lib/items'
import { toast } from '../store/toastStore'
import { trackEvent } from '../lib/analytics'

const COLORS = AVATAR_COLORS
type Tab = 'profile' | 'designs' | 'bookmarks'

function greeting(d = new Date()) {
  const h = d.getHours()
  return h < 12 ? tr('สวัสดีตอนเช้า') : h < 17 ? tr('สวัสดีตอนบ่าย') : tr('สวัสดีตอนเย็น')
}

function ProfileForm() {
  const user = useAuth((s) => s.user)!
  const update = useAuth((s) => s.update)
  const [name, setName] = useState(user.displayName)
  const [bio, setBio] = useState(user.bio)
  const [color, setColor] = useState(user.avatarColor)
  const [err, setErr] = useState('')
  const [busy, setBusy] = useState(false)
  const submit = async (e: React.FormEvent) => {
    e.preventDefault()
    setBusy(true)
    setErr('')
    try {
      await update({ displayName: name, bio, avatarColor: color })
      toast(tr('บันทึกโปรไฟล์แล้ว'))
    } catch (e) {
      setErr((e as Error).message)
    } finally {
      setBusy(false)
    }
  }
  return (
    <div className="grid items-start gap-6 lg:grid-cols-[minmax(0,36rem)_minmax(0,1fr)]">
    <form onSubmit={submit} className="card space-y-4 rounded-3xl p-6">
      <div>
        <label className="label" htmlFor="p-name">{tr('ชื่อที่แสดง')}</label>
        <input id="p-name" className="input" value={name} onChange={(e) => setName(e.target.value)} maxLength={40} />
      </div>
      <div>
        <label className="label">{tr('อีเมล')}</label>
        <input className="input opacity-60" value={user.email} disabled />
      </div>
      <div>
        <label className="label" htmlFor="p-bio">{tr('แนะนำตัว')}</label>
        <textarea id="p-bio" className="input min-h-24" value={bio} onChange={(e) => setBio(e.target.value)} maxLength={200} placeholder={tr('เช่น สายเกม ชอบโต๊ะโทนดำ')} />
      </div>
      <div>
        <span className="label">{tr('สีอวาตาร์')}</span>
        <div className="flex flex-wrap gap-2">
          {(COLORS.includes(user.avatarColor) ? COLORS : [user.avatarColor, ...COLORS]).map((c) => (
            <button type="button" key={c} onClick={() => setColor(c)} className={`h-10 w-10 rounded-full transition active:scale-95 ${color === c ? 'ring-2 ring-white ring-offset-2 ring-offset-ink-850' : ''}`} style={{ background: c }} aria-label={tr('สี {0}', c)} aria-pressed={color === c} />
          ))}
        </div>
      </div>
      {err && <ErrorBox text={err} />}
      <button className="btn-primary" disabled={busy}><Save className="h-4 w-4" /> {busy ? tr('กำลังบันทึก...') : tr('บันทึกโปรไฟล์')}</button>
    </form>
    <aside className="card hidden rounded-3xl p-6 lg:block" aria-label={tr('ตัวอย่างโปรไฟล์')}>
      <p className="eyebrow">Preview</p>
      <p className="mt-1 text-sm text-slate-400">{tr('คนอื่นจะเห็นโปรไฟล์ของคุณแบบนี้ในชุมชน')}</p>
      <div className="mt-6 flex items-center gap-4">
        <Avatar name={name || user.displayName} color={color} size="h-16 w-16 text-2xl" />
        <div className="min-w-0">
          <p className="truncate text-lg font-semibold text-white">{name || user.displayName}</p>
          <p className="truncate text-sm text-slate-400">{user.email}</p>
        </div>
      </div>
      <p className="mt-5 whitespace-pre-line text-sm leading-6 text-slate-300">{bio || <span className="text-slate-400">{tr('ยังไม่มีคำแนะนำตัว')}</span>}</p>
    </aside>
    </div>
  )
}

function DesignRow({ d, onChanged }: { d: Design; onChanged: () => void }) {
  const user = useAuth((s) => s.user)!
  const loadItems = useDesigner((s) => s.loadItems)
  const nav = useNavigate()
  const [editing, setEditing] = useState(false)
  const [name, setName] = useState(d.name)
  const [confirmDel, setConfirmDel] = useState(false)
  const [publish, setPublish] = useState(false)
  const [desc, setDesc] = useState('')

  const open = async () => {
    const full = await designService.get(d.id)
    if (!full) return toast(tr('ไม่พบดีไซน์นี้'), 'error')
    loadItems(full.items, { designId: full.id, designName: full.name, budget: full.budget, room: full.room })
    toast(tr('เปิด "{0}" ใน Designer แล้ว', full.name))
    nav('/designer')
  }
  const rename = async () => {
    try {
      await designService.rename(d.id, name)
      if (useDesigner.getState().designId === d.id) useDesigner.getState().setDesignMeta({ designName: name.trim() })
      setEditing(false)
      toast(tr('เปลี่ยนชื่อแล้ว'))
      onChanged()
    } catch (e) {
      toast((e as Error).message, 'error')
    }
  }
  const del = async () => {
    await designService.remove(d.id)
    if (useDesigner.getState().designId === d.id) useDesigner.getState().setDesignMeta({ designId: null })
    toast(tr('ลบ "{0}" แล้ว', d.name), 'info')
    setConfirmDel(false)
    onChanged()
  }
  const doPublish = async () => {
    const s = await communityService.publish(d, user.displayName, user.id, desc)
    toast(tr('แชร์สู่ชุมชนแล้ว'))
    trackEvent('publish')
    setPublish(false)
    nav(`/community/${s.id}`)
  }

  return (
    <div className="card flex flex-col gap-3 rounded-3xl p-3 sm:flex-row sm:items-center">
      <SetupPreview items={d.items} room={d.room} className="h-28 sm:w-44 sm:shrink-0" />
      <div className="min-w-0 flex-1">
        {editing ? (
          <form className="flex gap-2" onSubmit={(e) => { e.preventDefault(); rename() }}>
            <input className="input py-1.5" value={name} onChange={(e) => setName(e.target.value)} autoFocus maxLength={60} aria-label={tr('ชื่อใหม่')} />
            <button className="btn-icon text-emerald-300" aria-label={tr('บันทึกชื่อ')}><Check className="h-4 w-4" /></button>
            <button type="button" className="btn-icon" onClick={() => { setEditing(false); setName(d.name) }} aria-label={tr('ยกเลิก')}><X className="h-4 w-4" /></button>
          </form>
        ) : (
          <div className="font-semibold">{tr(d.name)}</div>
        )}
        <div className="mt-1.5 flex flex-wrap items-center gap-1.5 text-xs text-slate-400">
          <span className="badge">{tr('{0} ชิ้น', d.items.length)}</span>
          <span className="font-semibold tabular-nums text-slate-200">{formatPrice(d.total)}</span>
          {(d.budget ?? 0) > 0 && (d.total > (d.budget ?? 0) ? <span className="badge-down">{tr('เกินงบ')}</span> : <span className="badge-up">{tr('ในงบ')}</span>)}
          {d.budget ? <span className="tabular-nums">{tr('/ งบ {0}', formatPrice(d.budget))}</span> : null}
        </div>
        <div className="text-xs text-slate-400">{tr('แก้ไขล่าสุด {0}', new Date(d.updatedAt).toLocaleString(locale()))}</div>
      </div>
      <div className="flex flex-wrap gap-1.5">
        <button className="btn-primary px-3 py-2 text-xs" onClick={open}><FolderOpen className="h-3.5 w-3.5" />{' '}{tr('เปิด / แก้ไข')}</button>
        <button className="btn-secondary px-3 py-2 text-xs" onClick={() => setEditing(true)}><Pencil className="h-3.5 w-3.5" />{' '}{tr('เปลี่ยนชื่อ')}</button>
        <button className="btn-secondary px-3 py-2 text-xs" onClick={() => setPublish(true)}><Upload className="h-3.5 w-3.5" />{' '}{tr('แชร์สู่ชุมชน')}</button>
        <button className="btn-danger px-3 py-2 text-xs" onClick={() => setConfirmDel(true)}><Trash2 className="h-3.5 w-3.5" />{' '}{tr('ลบ')}</button>
      </div>
      <Modal open={confirmDel} onClose={() => setConfirmDel(false)} title={tr('ลบดีไซน์?')} footer={<><button className="btn-secondary" onClick={() => setConfirmDel(false)}>{tr('ยกเลิก')}</button><button className="btn-danger" onClick={del}>{tr('ลบถาวร')}</button></>}>
        <p className="text-sm text-slate-400">{tr('ต้องการลบ “{0}” ใช่หรือไม่? การลบไม่สามารถย้อนกลับได้', d.name)}</p>
      </Modal>
      <Modal open={publish} onClose={() => setPublish(false)} title={tr('แชร์สู่ชุมชน')} footer={<><button className="btn-secondary" onClick={() => setPublish(false)}>{tr('ยกเลิก')}</button><button className="btn-primary" onClick={doPublish}><Upload className="h-4 w-4" />{' '}{tr('แชร์')}</button></>}>
        <p className="mb-3 text-sm text-slate-400">{tr('“{0}” จะแสดงในหน้าชุมชนของเบราว์เซอร์นี้ (เดโม)', d.name)}</p>
        <label className="label" htmlFor="pub-desc">{tr('คำอธิบาย')}</label>
        <textarea id="pub-desc" className="input min-h-20" value={desc} onChange={(e) => setDesc(e.target.value)} maxLength={200} placeholder={tr('เล่าเกี่ยวกับเซ็ตอัปนี้')} />
      </Modal>
    </div>
  )
}

function MyDesigns() {
  const user = useAuth((s) => s.user)!
  const [list, setList] = useState<Design[] | null>(null)
  const [err, setErr] = useState('')
  const load = useCallback(() => {
    setErr('')
    designService.list(user.id).then(setList).catch(() => setErr(tr('โหลดดีไซน์ไม่สำเร็จ')))
  }, [user.id])
  useEffect(load, [load])
  if (err) return <ErrorBox text={err} onRetry={load} />
  if (!list) return <Spinner />
  if (!list.length)
    return <EmptyState icon={<LayoutGrid className="h-6 w-6" />} title={tr('ยังไม่มีดีไซน์ที่บันทึกไว้')} text={tr('ออกแบบใน 3D Designer แล้วกด “บันทึก” ดีไซน์จะมาแสดงที่นี่')} action={<Link to="/designer" className="btn-primary">{tr('เริ่มจัดโต๊ะ')}</Link>} />
  return <div className="space-y-3">{list.map((d) => <DesignRow key={d.id} d={d} onChanged={load} />)}</div>
}

function MyBookmarks() {
  const user = useAuth((s) => s.user)!
  const [list, setList] = useState<CommunitySetup[] | null>(null)
  useEffect(() => {
    const ids = communityService.bookmarkedIds(user.id)
    communityService.list().then((all) => setList(all.filter((s) => ids.includes(s.id))))
  }, [user.id])
  if (!list) return <Spinner />
  if (!list.length)
    return <EmptyState icon={<Bookmark className="h-6 w-6" />} title={tr('ยังไม่มีบุ๊กมาร์ก')} text={tr('กดไอคอนบุ๊กมาร์กบนเซ็ตอัปที่ชอบในหน้าชุมชน')} action={<Link to="/community" className="btn-primary">{tr('ไปหน้าชุมชน')}</Link>} />
  return <div className="grid gap-4 sm:grid-cols-2 lg:grid-cols-3">{list.map((s) => <SetupCard key={s.id} setup={s} />)}</div>
}

export default function Profile() {
  const user = useAuth((s) => s.user)
  const [params, setParams] = useSearchParams()
  const tab = (params.get('tab') as Tab) || 'profile'
  const sceneItems = useDesigner((s) => s.items)
  const sceneTotal = itemsTotal(sceneItems)
  const userId = user?.id
  const [designCount, setDesignCount] = useState<number | null>(null)
  const [bookmarkCount, setBookmarkCount] = useState(0)
  // Read-only counts for the KPI cards; refreshed when the tab changes (e.g. after deleting a design).
  useEffect(() => {
    if (!userId) return
    let alive = true
    designService.list(userId).then((l) => alive && setDesignCount(l.length)).catch(() => alive && setDesignCount(null))
    setBookmarkCount(communityService.bookmarkedIds(userId).length)
    return () => {
      alive = false
    }
  }, [userId, tab])
  if (!user) return <Navigate to={`/login?next=${encodeURIComponent('/profile')}`} replace />

  const tabs: { id: Tab; label: string; icon: typeof UserIcon }[] = [
    { id: 'profile', label: tr('โปรไฟล์'), icon: UserIcon },
    { id: 'designs', label: tr('ดีไซน์ของฉัน'), icon: LayoutGrid },
    { id: 'bookmarks', label: tr('บุ๊กมาร์ก'), icon: Bookmark },
  ]
  return (
    <div className="section py-10 md:py-14">
      <div className="mb-8 flex items-center gap-4">
        <Avatar name={user.displayName} color={user.avatarColor} size="h-16 w-16 text-2xl" />
        <div className="min-w-0">
          <p className="text-sm text-slate-400">{greeting()},</p>
          <h1 className="truncate font-display text-2xl font-bold tracking-tight md:text-3xl">{user.displayName}</h1>
          {user.bio && <div className="truncate text-sm text-slate-400">{user.bio}</div>}
        </div>
      </div>

      {/* KPI cards */}
      <section className="mb-8 grid grid-cols-3 gap-2 sm:gap-4" aria-label={tr('ภาพรวมบัญชี')}>
        <button type="button" onClick={() => setParams({ tab: 'designs' })} className="card card-hover group flex min-w-0 flex-col rounded-2xl p-3 text-left sm:rounded-3xl sm:p-5">
          <span className="flex flex-col items-start gap-1.5 text-xs font-medium text-slate-300 sm:flex-row sm:items-center sm:gap-2 sm:text-sm"><span className="icon-box h-8 w-8 sm:h-9 sm:w-9"><LayoutGrid className="h-4 w-4" /></span> <span className="truncate max-w-full">{tr('ดีไซน์ที่บันทึก')}</span></span>
          <span className="stat-value mt-3 text-xl sm:mt-4 sm:text-3xl md:text-4xl">{designCount ?? '—'}</span>
          <span className="card-footer-link mt-4 hidden sm:flex">{tr('ดูรายละเอียด')}{' '}<ArrowRight className="h-4 w-4 transition group-hover:translate-x-1 motion-reduce:transition-none" /></span>
        </button>
        <button type="button" onClick={() => setParams({ tab: 'bookmarks' })} className="card card-hover group flex min-w-0 flex-col rounded-2xl p-3 text-left sm:rounded-3xl sm:p-5">
          <span className="flex flex-col items-start gap-1.5 text-xs font-medium text-slate-300 sm:flex-row sm:items-center sm:gap-2 sm:text-sm"><span className="icon-box h-8 w-8 sm:h-9 sm:w-9"><Bookmark className="h-4 w-4" /></span> <span className="truncate max-w-full">{tr('บุ๊กมาร์ก')}</span></span>
          <span className="stat-value mt-3 text-xl sm:mt-4 sm:text-3xl md:text-4xl">{bookmarkCount}</span>
          <span className="card-footer-link mt-4 hidden sm:flex">{tr('ดูรายละเอียด')}{' '}<ArrowRight className="h-4 w-4 transition group-hover:translate-x-1 motion-reduce:transition-none" /></span>
        </button>
        <Link to="/designer" className="card-accent group flex min-w-0 flex-col rounded-2xl p-3 transition duration-300 hover:-translate-y-1 hover:shadow-xl hover:shadow-primary/20 motion-reduce:transition-none motion-reduce:hover:translate-y-0 sm:rounded-3xl sm:p-5">
          <span className="flex flex-col items-start justify-between gap-1.5 text-xs font-semibold sm:flex-row sm:items-center sm:gap-2 sm:text-sm">
            <span className="flex min-w-0 max-w-full flex-col items-start gap-1.5 sm:flex-row sm:items-center sm:gap-2"><span className="grid h-8 w-8 shrink-0 place-items-center rounded-xl bg-ink-950/15 sm:h-9 sm:w-9"><Box className="h-4 w-4" /></span> <span className="truncate max-w-full">{tr('ฉากปัจจุบัน')}</span></span>
            <span className="badge hidden bg-ink-950 text-slate-100 sm:inline-flex">{tr('{0} ชิ้น', sceneItems.length)}</span>
          </span>
          <span className="stat-value mt-3 truncate text-base sm:mt-4 sm:text-3xl md:text-4xl">{formatPrice(sceneTotal)}</span>
          <span className="mt-1 text-[11px] font-medium opacity-80 sm:hidden">{tr('{0} ชิ้น', sceneItems.length)}</span>
          <span className="mt-4 hidden min-h-11 items-center justify-between border-t border-ink-950/15 pt-4 text-sm font-semibold sm:flex">
            {tr('เปิด Designer')}{' '}<ArrowRight className="h-4 w-4 transition group-hover:translate-x-1 motion-reduce:transition-none" />
          </span>
        </Link>
      </section>

      <div className="no-scrollbar mb-6 flex w-full gap-1 overflow-x-auto rounded-full border border-white/[0.07] bg-ink-900 p-1 sm:w-fit" role="group" aria-label={tr('ส่วนของโปรไฟล์')}>
        {tabs.map((t) => (
          <button key={t.id} aria-current={tab === t.id ? 'page' : undefined} onClick={() => setParams({ tab: t.id })} className={`pill-nav min-h-11 shrink-0 px-4 sm:min-h-10 ${tab === t.id ? 'pill-nav-active' : ''}`}>
            <t.icon className="h-4 w-4" /> {tr(t.label)}
          </button>
        ))}
      </div>
      {tab === 'profile' && <ProfileForm />}
      {tab === 'designs' && <MyDesigns />}
      {tab === 'bookmarks' && <MyBookmarks />}
      <DemoNotice className="mt-8 max-w-xl">{tr('บัญชีและข้อมูลทั้งหมดเป็นเดโม เก็บไว้ในเบราว์เซอร์นี้เท่านั้น การล้างข้อมูลเบราว์เซอร์จะทำให้ข้อมูลหายไป')}</DemoNotice>
    </div>
  )
}
