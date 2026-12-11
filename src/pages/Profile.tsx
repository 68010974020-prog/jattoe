import { useCallback, useEffect, useState } from 'react'
import { Link, Navigate, useNavigate, useSearchParams } from 'react-router-dom'
import { Bookmark, Check, FolderOpen, LayoutGrid, Pencil, Save, Trash2, Upload, User as UserIcon, X } from 'lucide-react'
import type { CommunitySetup, Design } from '../types'
import { useAuth } from '../store/authStore'
import { useDesigner } from '../store/designerStore'
import { designService } from '../services/designService'
import { communityService } from '../services/communityService'
import { DemoNotice, EmptyState, ErrorBox, Modal, Spinner } from '../components/ui'
import { SetupPreview } from '../components/ui/SetupPreview'
import { Avatar } from '../components/layout/Navbar'
import { SetupCard } from './Community'
import { formatTHB } from '../lib/items'
import { toast } from '../store/toastStore'
import { trackEvent } from '../lib/analytics'

const COLORS = ['#2f7bff', '#8b5cf6', '#06b6d4', '#ec4899', '#22c55e', '#f59e0b', '#ef4444', '#64748b']
type Tab = 'profile' | 'designs' | 'bookmarks'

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
      toast('บันทึกโปรไฟล์แล้ว')
    } catch (e) {
      setErr((e as Error).message)
    } finally {
      setBusy(false)
    }
  }
  return (
    <form onSubmit={submit} className="card max-w-xl space-y-4 p-6">
      <div>
        <label className="label" htmlFor="p-name">ชื่อที่แสดง</label>
        <input id="p-name" className="input" value={name} onChange={(e) => setName(e.target.value)} maxLength={40} />
      </div>
      <div>
        <label className="label">อีเมล</label>
        <input className="input opacity-60" value={user.email} disabled />
      </div>
      <div>
        <label className="label" htmlFor="p-bio">แนะนำตัว</label>
        <textarea id="p-bio" className="input min-h-24" value={bio} onChange={(e) => setBio(e.target.value)} maxLength={200} placeholder="เช่น สายเกม ชอบโต๊ะโทนดำ" />
      </div>
      <div>
        <span className="label">สีอวาตาร์</span>
        <div className="flex flex-wrap gap-2">
          {COLORS.map((c) => (
            <button type="button" key={c} onClick={() => setColor(c)} className={`h-8 w-8 rounded-full ${color === c ? 'ring-2 ring-white ring-offset-2 ring-offset-ink-800' : ''}`} style={{ background: c }} aria-label={`สี ${c}`} />
          ))}
        </div>
      </div>
      {err && <ErrorBox text={err} />}
      <button className="btn-primary" disabled={busy}><Save className="h-4 w-4" /> {busy ? 'กำลังบันทึก...' : 'บันทึกโปรไฟล์'}</button>
    </form>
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
    if (!full) return toast('ไม่พบดีไซน์นี้', 'error')
    loadItems(full.items, { designId: full.id, designName: full.name, budget: full.budget, room: full.room })
    toast(`เปิด "${full.name}" ใน Designer แล้ว`)
    nav('/designer')
  }
  const rename = async () => {
    try {
      await designService.rename(d.id, name)
      if (useDesigner.getState().designId === d.id) useDesigner.getState().setDesignMeta({ designName: name.trim() })
      setEditing(false)
      toast('เปลี่ยนชื่อแล้ว')
      onChanged()
    } catch (e) {
      toast((e as Error).message, 'error')
    }
  }
  const del = async () => {
    await designService.remove(d.id)
    if (useDesigner.getState().designId === d.id) useDesigner.getState().setDesignMeta({ designId: null })
    toast(`ลบ "${d.name}" แล้ว`, 'info')
    setConfirmDel(false)
    onChanged()
  }
  const doPublish = async () => {
    const s = await communityService.publish(d, user.displayName, user.id, desc)
    toast('แชร์สู่ชุมชนแล้ว')
    trackEvent('publish')
    setPublish(false)
    nav(`/community/${s.id}`)
  }

  return (
    <div className="card flex flex-col gap-3 p-3 sm:flex-row sm:items-center">
      <SetupPreview items={d.items} room={d.room} className="h-28 sm:w-44 sm:shrink-0" />
      <div className="min-w-0 flex-1">
        {editing ? (
          <form className="flex gap-2" onSubmit={(e) => { e.preventDefault(); rename() }}>
            <input className="input py-1.5" value={name} onChange={(e) => setName(e.target.value)} autoFocus maxLength={60} aria-label="ชื่อใหม่" />
            <button className="btn-icon text-emerald-300" aria-label="บันทึกชื่อ"><Check className="h-4 w-4" /></button>
            <button type="button" className="btn-icon" onClick={() => { setEditing(false); setName(d.name) }} aria-label="ยกเลิก"><X className="h-4 w-4" /></button>
          </form>
        ) : (
          <div className="font-semibold">{d.name}</div>
        )}
        <div className="mt-1 text-xs text-slate-400">{d.items.length} ชิ้น · {formatTHB(d.total)}{d.budget ? ` / งบ ${formatTHB(d.budget)}` : ''}</div>
        <div className="text-xs text-slate-500">แก้ไขล่าสุด {new Date(d.updatedAt).toLocaleString('th-TH')}</div>
      </div>
      <div className="flex flex-wrap gap-1.5">
        <button className="btn-primary px-3 py-2 text-xs" onClick={open}><FolderOpen className="h-3.5 w-3.5" /> เปิด / แก้ไข</button>
        <button className="btn-secondary px-3 py-2 text-xs" onClick={() => setEditing(true)}><Pencil className="h-3.5 w-3.5" /> เปลี่ยนชื่อ</button>
        <button className="btn-secondary px-3 py-2 text-xs" onClick={() => setPublish(true)}><Upload className="h-3.5 w-3.5" /> แชร์สู่ชุมชน</button>
        <button className="btn-danger px-3 py-2 text-xs" onClick={() => setConfirmDel(true)}><Trash2 className="h-3.5 w-3.5" /> ลบ</button>
      </div>
      <Modal open={confirmDel} onClose={() => setConfirmDel(false)} title="ลบดีไซน์?" footer={<><button className="btn-secondary" onClick={() => setConfirmDel(false)}>ยกเลิก</button><button className="btn-danger" onClick={del}>ลบถาวร</button></>}>
        <p className="text-sm text-slate-400">ต้องการลบ “{d.name}” ใช่หรือไม่? การลบไม่สามารถย้อนกลับได้</p>
      </Modal>
      <Modal open={publish} onClose={() => setPublish(false)} title="แชร์สู่ชุมชน" footer={<><button className="btn-secondary" onClick={() => setPublish(false)}>ยกเลิก</button><button className="btn-primary" onClick={doPublish}><Upload className="h-4 w-4" /> แชร์</button></>}>
        <p className="mb-3 text-sm text-slate-400">“{d.name}” จะแสดงในหน้าชุมชนของเบราว์เซอร์นี้ (เดโม)</p>
        <label className="label" htmlFor="pub-desc">คำอธิบาย</label>
        <textarea id="pub-desc" className="input min-h-20" value={desc} onChange={(e) => setDesc(e.target.value)} maxLength={200} placeholder="เล่าเกี่ยวกับเซ็ตอัปนี้" />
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
    designService.list(user.id).then(setList).catch(() => setErr('โหลดดีไซน์ไม่สำเร็จ'))
  }, [user.id])
  useEffect(load, [load])
  if (err) return <ErrorBox text={err} onRetry={load} />
  if (!list) return <Spinner />
  if (!list.length)
    return <EmptyState icon={<LayoutGrid className="h-6 w-6" />} title="ยังไม่มีดีไซน์ที่บันทึกไว้" text="ออกแบบใน 3D Designer แล้วกด “บันทึก” ดีไซน์จะมาแสดงที่นี่" action={<Link to="/designer" className="btn-primary">เริ่มออกแบบ</Link>} />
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
    return <EmptyState icon={<Bookmark className="h-6 w-6" />} title="ยังไม่มีบุ๊กมาร์ก" text="กดไอคอนบุ๊กมาร์กบนเซ็ตอัปที่ชอบในหน้าชุมชน" action={<Link to="/community" className="btn-primary">ไปหน้าชุมชน</Link>} />
  return <div className="grid gap-4 sm:grid-cols-2 lg:grid-cols-3">{list.map((s) => <SetupCard key={s.id} setup={s} />)}</div>
}

export default function Profile() {
  const user = useAuth((s) => s.user)
  const [params, setParams] = useSearchParams()
  const tab = (params.get('tab') as Tab) || 'profile'
  if (!user) return <Navigate to={`/login?next=${encodeURIComponent('/profile')}`} replace />

  const tabs: { id: Tab; label: string; icon: typeof UserIcon }[] = [
    { id: 'profile', label: 'โปรไฟล์', icon: UserIcon },
    { id: 'designs', label: 'My Designs', icon: LayoutGrid },
    { id: 'bookmarks', label: 'My Bookmarks', icon: Bookmark },
  ]
  return (
    <div className="section py-10">
      <div className="mb-8 flex items-center gap-4">
        <Avatar name={user.displayName} color={user.avatarColor} size="h-16 w-16 text-2xl" />
        <div>
          <h1 className="text-2xl font-bold">{user.displayName}</h1>
          <div className="text-sm text-slate-400">{user.bio || user.email}</div>
        </div>
      </div>
      <div className="mb-6 flex gap-1 overflow-x-auto border-b border-white/10">
        {tabs.map((t) => (
          <button key={t.id} onClick={() => setParams({ tab: t.id })} className={`flex shrink-0 items-center gap-2 border-b-2 px-4 py-2.5 text-sm transition ${tab === t.id ? 'border-primary text-white' : 'border-transparent text-slate-400 hover:text-white'}`}>
            <t.icon className="h-4 w-4" /> {t.label}
          </button>
        ))}
      </div>
      {tab === 'profile' && <ProfileForm />}
      {tab === 'designs' && <MyDesigns />}
      {tab === 'bookmarks' && <MyBookmarks />}
      <DemoNotice className="mt-8 max-w-xl">บัญชีและข้อมูลทั้งหมดเป็นเดโม เก็บไว้ในเบราว์เซอร์นี้เท่านั้น การล้างข้อมูลเบราว์เซอร์จะทำให้ข้อมูลหายไป</DemoNotice>
    </div>
  )
}
