import { tr } from '../i18n'
import { useEffect, useState } from 'react'
import { Link, useNavigate } from 'react-router-dom'
import { Box, ImagePlus, Plus, Trash2, Wrench, X } from 'lucide-react'
import { CATEGORIES, categoryLabel } from '../data/catalog'
import type { Category, Product } from '../types'
import { customEquipmentService } from '../services/customEquipmentService'
import { DemoNotice, EmptyState, ErrorBox, ItemThumb, Modal, PageHeader, Spinner } from '../components/ui'
import { useActorId, useAuth } from '../store/authStore'
import { useDesigner } from '../store/designerStore'
import { currency, formatPrice, fromShown } from '../lib/items'
import { toast } from '../store/toastStore'

const MAX_IMAGE = 400 * 1024

/** Downscale an uploaded image so it fits comfortably in localStorage. */
function readImage(file: File): Promise<string> {
  return new Promise((resolve, reject) => {
    if (!file.type.startsWith('image/')) return reject(new Error(tr('กรุณาเลือกไฟล์รูปภาพ')))
    if (file.size > 5 * 1024 * 1024) return reject(new Error(tr('ไฟล์รูปต้องมีขนาดไม่เกิน 5 MB')))
    const reader = new FileReader()
    reader.onerror = () => reject(new Error(tr('อ่านไฟล์ไม่สำเร็จ')))
    reader.onload = () => {
      const img = new Image()
      img.onerror = () => reject(new Error(tr('ไม่สามารถเปิดรูปนี้ได้')))
      img.onload = () => {
        const scale = Math.min(1, 480 / Math.max(img.width, img.height))
        const c = document.createElement('canvas')
        c.width = Math.round(img.width * scale)
        c.height = Math.round(img.height * scale)
        c.getContext('2d')!.drawImage(img, 0, 0, c.width, c.height)
        const data = c.toDataURL('image/jpeg', 0.82)
        if (data.length > MAX_IMAGE) return reject(new Error(tr('รูปมีรายละเอียดมากเกินไป ลองใช้รูปอื่น')))
        resolve(data)
      }
      img.src = reader.result as string
    }
    reader.readAsDataURL(file)
  })
}

const empty = { name: '', category: 'decoration' as Category, price: '', w: '', h: '', d: '', color: '#f26a1b', image: '' }
type FieldKey = 'name' | 'price' | 'w' | 'h' | 'd'
const DIM_LABEL = { w: tr('กว้าง'), h: tr('สูง'), d: tr('ลึก') } as const

/** Same rules as customEquipmentService.add, checked per field so each error shows under its input. */
function validate(f: typeof empty): Partial<Record<FieldKey, string>> {
  const e: Partial<Record<FieldKey, string>> = {}
  if (!f.name.trim()) e.name = tr('กรุณาตั้งชื่ออุปกรณ์')
  if (!(parseFloat(f.price) >= 0)) e.price = tr('ราคาต้องเป็นตัวเลขตั้งแต่ 0 ขึ้นไป')
  for (const k of ['w', 'h', 'd'] as const) {
    const v = parseFloat(f[k])
    if (!(v > 0 && v <= 500)) e[k] = tr('{0} 0.1–500 ซม.', DIM_LABEL[k])
  }
  return e
}

export default function CustomEquipment() {
  const actorId = useActorId()
  const user = useAuth((s) => s.user)
  const addProduct = useDesigner((s) => s.addProduct)
  const nav = useNavigate()
  const [form, setForm] = useState(empty)
  const [list, setList] = useState<Product[] | null>(null)
  const [err, setErr] = useState('')
  const [busy, setBusy] = useState(false)
  const [fieldErr, setFieldErr] = useState<Partial<Record<FieldKey, string>>>({})
  const [toDelete, setToDelete] = useState<Product | null>(null)

  const refresh = () => customEquipmentService.list(actorId).then(setList)
  useEffect(() => {
    refresh()
  }, [actorId]) // eslint-disable-line react-hooks/exhaustive-deps

  const set = (k: keyof typeof empty, v: string) => {
    setForm((f) => ({ ...f, [k]: v }))
    if (k in fieldErr) setFieldErr((fe) => ({ ...fe, [k]: undefined }))
  }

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
    const fe = validate(form)
    setFieldErr(fe)
    const firstBad = (['name', 'price', 'w', 'h', 'd'] as const).find((k) => fe[k])
    if (firstBad) {
      document.getElementById(`ce-${firstBad}`)?.focus()
      return
    }
    setBusy(true)
    setErr('')
    try {
      const p = await customEquipmentService.add(actorId, {
        name: form.name,
        category: form.category,
        price: fromShown(parseFloat(form.price)),
        w: parseFloat(form.w),
        h: parseFloat(form.h),
        d: parseFloat(form.d),
        color: form.color,
        image: form.image || undefined,
      })
      toast(tr('บันทึก "{0}" ลงคลังส่วนตัวแล้ว', p.name))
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
    toast(tr('ลบ "{0}" แล้ว', p.name), 'info')
    setToDelete(null)
    refresh()
  }

  const errProps = (k: FieldKey) => ({
    'aria-invalid': fieldErr[k] ? true : undefined,
    'aria-describedby': fieldErr[k] ? `ce-${k}-err` : undefined,
  })
  const errText = (k: FieldKey) => fieldErr[k] && <p id={`ce-${k}-err`} className="field-error">{fieldErr[k]}</p>

  return (
    <div className="section py-10 md:py-14">
      <PageHeader
        eyebrow="Custom Equipment"
        title={tr('สร้างอุปกรณ์เอง')}
        text={tr('มีอุปกรณ์ที่ไม่อยู่ในคลัง? กรอกขนาดจริงเพื่อนำไปจัดวางใน 3D Designer (แสดงเป็นกล่องตามขนาดที่กำหนด)')}
        actions={<Link to="/designer" className="btn-secondary"><Box className="h-4 w-4" />{' '}{tr('ไปที่ Designer')}</Link>}
      />
      <div className="grid gap-6 lg:grid-cols-[420px_1fr]">
        <form onSubmit={submit} className="card space-y-4 rounded-3xl p-6" noValidate>
          <div>
            <label className="label" htmlFor="ce-name">{tr('ชื่ออุปกรณ์ *')}</label>
            <input id="ce-name" className="input" value={form.name} onChange={(e) => set('name', e.target.value)} maxLength={60} placeholder={tr('เช่น ขาตั้งจอแขนคู่')} required {...errProps('name')} />
            {errText('name')}
          </div>
          <div className="grid grid-cols-1 gap-4 sm:grid-cols-2 sm:gap-3">
            <div>
              <label className="label" htmlFor="ce-cat">{tr('หมวดหมู่')}</label>
              <select id="ce-cat" className="input" value={form.category} onChange={(e) => set('category', e.target.value)}>
                {CATEGORIES.map((c) => <option key={c.id} value={c.id}>{tr(c.label)}</option>)}
              </select>
            </div>
            <div>
              <label className="label" htmlFor="ce-price">{`${tr('ราคา')} (${currency().code}) *`}</label>
              <input id="ce-price" type="number" inputMode="decimal" min={0} className="input" value={form.price} onChange={(e) => set('price', e.target.value)} placeholder="0" {...errProps('price')} />
              {errText('price')}
            </div>
          </div>
          <div>
            <span className="label" id="ce-size-label">{tr('ขนาดจริง กว้าง × สูง × ลึก *')}</span>
            <div className="grid grid-cols-3 gap-2" role="group" aria-labelledby="ce-size-label">
              {(['w', 'h', 'd'] as const).map((k) => (
                <div key={k}>
                  <div className="relative">
                    <input
                      id={`ce-${k}`}
                      type="number"
                      inputMode="decimal"
                      min={0.1}
                      step={0.1}
                      className="input pr-10"
                      value={form[k]}
                      onChange={(e) => set(k, e.target.value)}
                      placeholder={DIM_LABEL[k]}
                      aria-label={tr('{0} (ซม.)', DIM_LABEL[k])}
                      {...errProps(k)}
                    />
                    <span className="pointer-events-none absolute right-3 top-1/2 -translate-y-1/2 text-xs text-slate-400" aria-hidden>{tr('ซม.')}</span>
                  </div>
                  {errText(k)}
                </div>
              ))}
            </div>
          </div>
          <div className="grid grid-cols-[auto_1fr] items-end gap-3">
            <div>
              <label className="label" htmlFor="ce-color">{tr('สี')}</label>
              <input id="ce-color" type="color" className="h-11 w-16 cursor-pointer rounded-xl border border-white/10 bg-ink-900 p-1" value={form.color} onChange={(e) => set('color', e.target.value)} />
            </div>
            <div>
              <span className="label">{tr('รูปภาพ (ไม่บังคับ)')}</span>
              {form.image ? (
                <div className="flex items-center gap-2">
                  <img src={form.image} alt={tr('ตัวอย่างรูป')} className="h-11 w-11 rounded-lg object-cover" />
                  <button type="button" className="btn-ghost px-3 text-sm" onClick={() => set('image', '')}><X className="h-4 w-4" />{' '}{tr('ลบรูป')}</button>
                </div>
              ) : (
                <label className="btn-secondary w-full cursor-pointer py-2.5">
                  <ImagePlus className="h-4 w-4" />{' '}{tr('เลือกรูป')}
                  <input type="file" accept="image/*" className="sr-only" onChange={(e) => onImage(e.target.files?.[0])} />
                </label>
              )}
            </div>
          </div>
          {err && <ErrorBox text={err} />}
          <button className="btn-primary w-full" disabled={busy}><Plus className="h-4 w-4" /> {busy ? tr('กำลังบันทึก...') : tr('บันทึกลงคลังส่วนตัว')}</button>
          <DemoNotice>{tr('เก็บไว้ในเบราว์เซอร์นี้เท่านั้น{0}', user ? tr(' (บัญชี {0})', user.displayName) : tr(' (ผู้เยี่ยมชม — เข้าสู่ระบบเพื่อแยกคลังตามบัญชี)'))}</DemoNotice>
        </form>

        <div>
          <h2 className="mb-3 font-semibold">{tr('คลังส่วนตัวของฉัน {0}', list && `(${list.length})`)}</h2>
          {!list && <Spinner />}
          {list?.length === 0 && <EmptyState icon={<Wrench className="h-6 w-6" />} title={tr('ยังไม่มีอุปกรณ์ที่สร้างเอง')} text={tr('กรอกฟอร์มด้านซ้ายเพื่อสร้างอุปกรณ์ชิ้นแรก แล้วใช้งานได้ในแท็บ “ของฉัน” ของ Designer')} />}
          <div className="grid gap-3 sm:grid-cols-2">
            {list?.map((p) => (
              <div key={p.id} className="card flex gap-3 p-3 transition hover:border-white/15">
                <ItemThumb category={p.category} color={p.color} image={p.image} className="h-20 w-20 shrink-0" iconClass="h-6 w-6" />
                <div className="min-w-0 flex-1">
                  <div className="truncate font-medium">{tr(p.name)}</div>
                  <div className="text-xs text-slate-400">{tr('{0} · {1}×{2}×{3} ซม.', categoryLabel(p.category), p.size.w, p.size.h, p.size.d)}</div>
                  <div className="mt-1"><span className="badge tabular-nums text-slate-100">{formatPrice(p.price)}</span></div>
                  <div className="mt-2 flex items-center gap-1.5">
                    <button className="btn-primary px-3 py-2 text-xs" onClick={() => { addProduct(p); toast(tr('เพิ่ม "{0}" ลงใน Designer แล้ว', p.name)); nav('/designer') }}>
                      <Plus className="h-3.5 w-3.5" />{' '}{tr('ใช้ใน Designer')}
                    </button>
                    <button className="btn-icon text-red-300 hover:bg-red-500/15 hover:text-red-200" onClick={() => setToDelete(p)} aria-label={tr('ลบ {0}', p.name)} title={tr('ลบ')}><Trash2 className="h-4 w-4" /></button>
                  </div>
                </div>
              </div>
            ))}
          </div>
        </div>
      </div>
      <Modal
        open={!!toDelete}
        onClose={() => setToDelete(null)}
        title={tr('ลบอุปกรณ์นี้?')}
        footer={<><button className="btn-secondary" onClick={() => setToDelete(null)}>{tr('ยกเลิก')}</button><button className="btn-danger" onClick={() => toDelete && del(toDelete)}><Trash2 className="h-4 w-4" />{' '}{tr('ลบถาวร')}</button></>}
      >
        <p className="text-sm leading-relaxed text-slate-300">{tr('ต้องการลบ “{0}” ออกจากคลังส่วนตัวใช่หรือไม่? การลบไม่สามารถย้อนกลับได้', toDelete?.name)}</p>
      </Modal>
    </div>
  )
}
