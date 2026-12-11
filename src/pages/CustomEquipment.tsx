import { useEffect, useState } from 'react'
import { Link, useNavigate } from 'react-router-dom'
import { Box, ImagePlus, Plus, Trash2, Wrench, X } from 'lucide-react'
import { CATEGORIES, categoryLabel } from '../data/catalog'
import type { Category, Product } from '../types'
import { customEquipmentService } from '../services/customEquipmentService'
import { DemoNotice, EmptyState, ErrorBox, ItemThumb, PageHeader, Spinner } from '../components/ui'
import { useActorId, useAuth } from '../store/authStore'
import { useDesigner } from '../store/designerStore'
import { formatTHB } from '../lib/items'
import { toast } from '../store/toastStore'

const MAX_IMAGE = 400 * 1024

/** Downscale an uploaded image so it fits comfortably in localStorage. */
function readImage(file: File): Promise<string> {
  return new Promise((resolve, reject) => {
    if (!file.type.startsWith('image/')) return reject(new Error('กรุณาเลือกไฟล์รูปภาพ'))
    if (file.size > 5 * 1024 * 1024) return reject(new Error('ไฟล์รูปต้องมีขนาดไม่เกิน 5 MB'))
    const reader = new FileReader()
    reader.onerror = () => reject(new Error('อ่านไฟล์ไม่สำเร็จ'))
    reader.onload = () => {
      const img = new Image()
      img.onerror = () => reject(new Error('ไม่สามารถเปิดรูปนี้ได้'))
      img.onload = () => {
        const scale = Math.min(1, 480 / Math.max(img.width, img.height))
        const c = document.createElement('canvas')
        c.width = Math.round(img.width * scale)
        c.height = Math.round(img.height * scale)
        c.getContext('2d')!.drawImage(img, 0, 0, c.width, c.height)
        const data = c.toDataURL('image/jpeg', 0.82)
        if (data.length > MAX_IMAGE) return reject(new Error('รูปมีรายละเอียดมากเกินไป ลองใช้รูปอื่น'))
        resolve(data)
      }
      img.src = reader.result as string
    }
    reader.readAsDataURL(file)
  })
}

const empty = { name: '', category: 'decoration' as Category, price: '', w: '', h: '', d: '', color: '#2f7bff', image: '' }

export default function CustomEquipment() {
  const actorId = useActorId()
  const user = useAuth((s) => s.user)
  const addProduct = useDesigner((s) => s.addProduct)
  const nav = useNavigate()
  const [form, setForm] = useState(empty)
  const [list, setList] = useState<Product[] | null>(null)
  const [err, setErr] = useState('')
  const [busy, setBusy] = useState(false)

  const refresh = () => customEquipmentService.list(actorId).then(setList)
  useEffect(() => {
    refresh()
  }, [actorId]) // eslint-disable-line react-hooks/exhaustive-deps

  const set = (k: keyof typeof empty, v: string) => setForm((f) => ({ ...f, [k]: v }))

  const onImage = async (file?: File) => {
    if (!file) return
    try {
      set('image', await readImage(file))
      setErr('')
    } catch (e) {
      setErr((e as Error).message)
    }
  }

  const submit = async (e: React.FormEvent) => {
    e.preventDefault()
    setBusy(true)
    setErr('')
    try {
      const p = await customEquipmentService.add(actorId, {
        name: form.name,
        category: form.category,
        price: parseFloat(form.price),
        w: parseFloat(form.w),
        h: parseFloat(form.h),
        d: parseFloat(form.d),
        color: form.color,
        image: form.image || undefined,
      })
      toast(`บันทึก "${p.name}" ลงคลังส่วนตัวแล้ว`)
      setForm(empty)
      refresh()
    } catch (e) {
      setErr((e as Error).message)
    } finally {
      setBusy(false)
    }
  }

  const del = async (p: Product) => {
    await customEquipmentService.remove(actorId, p.id)
    toast(`ลบ "${p.name}" แล้ว`, 'info')
    refresh()
  }

  return (
    <div className="section py-10">
      <PageHeader
        eyebrow="Custom Equipment"
        title="สร้างอุปกรณ์เอง"
        text="มีอุปกรณ์ที่ไม่อยู่ในคลัง? กรอกขนาดจริงเพื่อนำไปจัดวางใน 3D Designer (แสดงเป็นกล่องตามขนาดที่กำหนด)"
        actions={<Link to="/designer" className="btn-secondary"><Box className="h-4 w-4" /> ไปที่ Designer</Link>}
      />
      <div className="grid gap-6 lg:grid-cols-[420px_1fr]">
        <form onSubmit={submit} className="card space-y-4 p-6" noValidate>
          <div>
            <label className="label" htmlFor="ce-name">ชื่ออุปกรณ์ *</label>
            <input id="ce-name" className="input" value={form.name} onChange={(e) => set('name', e.target.value)} maxLength={60} placeholder="เช่น ขาตั้งจอแขนคู่" required />
          </div>
          <div className="grid grid-cols-2 gap-3">
            <div>
              <label className="label" htmlFor="ce-cat">หมวดหมู่</label>
              <select id="ce-cat" className="input" value={form.category} onChange={(e) => set('category', e.target.value)}>
                {CATEGORIES.map((c) => <option key={c.id} value={c.id}>{c.label}</option>)}
              </select>
            </div>
            <div>
              <label className="label" htmlFor="ce-price">ราคา (บาท) *</label>
              <input id="ce-price" type="number" min={0} className="input" value={form.price} onChange={(e) => set('price', e.target.value)} placeholder="0" />
            </div>
          </div>
          <div>
            <span className="label">ขนาด (ซม.) กว้าง × สูง × ลึก *</span>
            <div className="grid grid-cols-3 gap-2">
              {(['w', 'h', 'd'] as const).map((k) => (
                <input key={k} type="number" min={0.1} step={0.1} className="input" value={form[k]} onChange={(e) => set(k, e.target.value)} placeholder={{ w: 'W', h: 'H', d: 'D' }[k]} aria-label={{ w: 'กว้าง', h: 'สูง', d: 'ลึก' }[k]} />
              ))}
            </div>
          </div>
          <div className="grid grid-cols-[auto_1fr] items-end gap-3">
            <div>
              <label className="label" htmlFor="ce-color">สี</label>
              <input id="ce-color" type="color" className="h-11 w-16 cursor-pointer rounded-xl border border-white/10 bg-ink-900 p-1" value={form.color} onChange={(e) => set('color', e.target.value)} />
            </div>
            <div>
              <span className="label">รูปภาพ (ไม่บังคับ)</span>
              {form.image ? (
                <div className="flex items-center gap-2">
                  <img src={form.image} alt="ตัวอย่างรูป" className="h-11 w-11 rounded-lg object-cover" />
                  <button type="button" className="btn-ghost px-2 py-1 text-xs" onClick={() => set('image', '')}><X className="h-3.5 w-3.5" /> ลบรูป</button>
                </div>
              ) : (
                <label className="btn-secondary w-full cursor-pointer py-2.5">
                  <ImagePlus className="h-4 w-4" /> เลือกรูป
                  <input type="file" accept="image/*" className="sr-only" onChange={(e) => onImage(e.target.files?.[0])} />
                </label>
              )}
            </div>
          </div>
          {err && <ErrorBox text={err} />}
          <button className="btn-primary w-full" disabled={busy}><Plus className="h-4 w-4" /> {busy ? 'กำลังบันทึก...' : 'บันทึกลงคลังส่วนตัว'}</button>
          <DemoNotice>เก็บไว้ในเบราว์เซอร์นี้เท่านั้น{user ? ` (บัญชี ${user.displayName})` : ' (ผู้เยี่ยมชม — เข้าสู่ระบบเพื่อแยกคลังตามบัญชี)'}</DemoNotice>
        </form>

        <div>
          <h2 className="mb-3 font-semibold">คลังส่วนตัวของฉัน {list && `(${list.length})`}</h2>
          {!list && <Spinner />}
          {list?.length === 0 && <EmptyState icon={<Wrench className="h-6 w-6" />} title="ยังไม่มีอุปกรณ์ที่สร้างเอง" text="กรอกฟอร์มด้านซ้ายเพื่อสร้างอุปกรณ์ชิ้นแรก แล้วใช้งานได้ในแท็บ “ของฉัน” ของ Designer" />}
          <div className="grid gap-3 sm:grid-cols-2">
            {list?.map((p) => (
              <div key={p.id} className="card flex gap-3 p-3">
                <ItemThumb category={p.category} color={p.color} image={p.image} className="h-20 w-20 shrink-0" iconClass="h-6 w-6" />
                <div className="min-w-0 flex-1">
                  <div className="truncate font-medium">{p.name}</div>
                  <div className="text-xs text-slate-400">{categoryLabel(p.category)} · {p.size.w}×{p.size.h}×{p.size.d} ซม.</div>
                  <div className="text-sm font-semibold">{formatTHB(p.price)}</div>
                  <div className="mt-2 flex gap-1.5">
                    <button className="btn-primary px-2.5 py-1 text-xs" onClick={() => { addProduct(p); toast(`เพิ่ม "${p.name}" ลงใน Designer แล้ว`); nav('/designer') }}>
                      <Plus className="h-3.5 w-3.5" /> ใช้ใน Designer
                    </button>
                    <button className="btn-icon h-7 w-7 text-red-300" onClick={() => del(p)} aria-label={`ลบ ${p.name}`}><Trash2 className="h-3.5 w-3.5" /></button>
                  </div>
                </div>
              </div>
            ))}
          </div>
        </div>
      </div>
    </div>
  )
}
