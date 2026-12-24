import { tr } from '../i18n'
import { useState, type ReactNode } from 'react'
import { Link } from 'react-router-dom'
import { ArrowRight, Box, Home as HomeIcon, Layers, Mail, MessageCircle, Send, Users, Wallet } from 'lucide-react'
import { DemoNotice, ErrorBox, PageHeader } from '../components/ui'
import { read, write } from '../services/storage'
import { toast } from '../store/toastStore'

export const ABOUT_TEXT =
  tr('JATTOE คือแพลตฟอร์มที่ช่วยให้การออกแบบโต๊ะคอมพิวเตอร์เป็นเรื่องง่าย ทุกคนสามารถสร้าง Workspace ในแบบของตัวเอง ทดลองจัดวางอุปกรณ์ และวางแผนงบประมาณก่อนซื้อจริง')

export function About() {
  const pillars = [
    { icon: Box, title: tr('ออกแบบแบบ 3D'), text: tr('เห็นภาพโต๊ะจริงก่อนตัดสินใจ') },
    { icon: Wallet, title: tr('คุมงบได้'), text: tr('รู้ราคารวมทุกครั้งที่เปลี่ยนอุปกรณ์') },
    { icon: Users, title: tr('แบ่งปันไอเดีย'), text: tr('เรียนรู้จากเซ็ตอัปของคนอื่น') },
  ]
  return (
    <div className="section py-12">
      <PageHeader eyebrow="About Us" title={tr('เกี่ยวกับ JATTOE')} />
      <div className="card rounded-3xl p-8 md:p-12">
        <p className="text-xl leading-relaxed text-slate-100 md:text-2xl" data-testid="about-text">{ABOUT_TEXT}</p>
      </div>
      <div className="mt-8 grid gap-4 md:grid-cols-3">
        {pillars.map((p) => (
          <div key={p.title} className="card p-6">
            <span className="icon-tile mb-4"><p.icon className="h-5 w-5" /></span>
            <h3 className="font-semibold">{p.title}</h3>
            <p className="mt-1 text-sm text-slate-400">{p.text}</p>
          </div>
        ))}
      </div>
      <div className="card mt-8 p-6">
        <h2 className="font-semibold">{tr('ฟังก์ชันหลักของ JATTOE')}</h2>
        <ul className="mt-3 grid list-disc gap-x-6 gap-y-1 pl-5 text-slate-300 marker:text-primary-light sm:grid-cols-2">
          <li><Link className="inline-block py-1.5 hover:text-white" to="/designer">3D Desk Setup Designer</Link></li>
          <li><Link className="inline-block py-1.5 hover:text-white" to="/equipment">Equipment Catalog</Link></li>
          <li><Link className="inline-block py-1.5 hover:text-white" to="/budget">Budget Planner</Link></li>
          <li><Link className="inline-block py-1.5 hover:text-white" to="/community">Setup Community</Link></li>
          <li><Link className="inline-block py-1.5 hover:text-white" to="/custom">Custom Equipment</Link></li>
        </ul>
        <p className="mt-4 text-xs leading-relaxed text-slate-400">{tr('โปรเจกต์นี้จัดทำขึ้นสำหรับรายวิชา Digital Marketing & E-Commerce · เวอร์ชันปัจจุบันเป็นเดโม ราคาสินค้าทั้งหมดเป็นข้อมูลตัวอย่าง')}</p>
      </div>
      <div className="mt-8 flex flex-wrap gap-3">
        <Link to="/designer" className="btn-primary">{tr('เริ่มจัดโต๊ะ')}{' '}<ArrowRight className="h-4 w-4" /></Link>
        <Link to="/contact" className="btn-secondary">{tr('ติดต่อทีมงาน')}</Link>
      </div>
    </div>
  )
}

export function Contact() {
  const [form, setForm] = useState({ name: '', email: '', message: '' })
  const [err, setErr] = useState('')
  const [sent, setSent] = useState(false)
  const submit = (e: React.FormEvent) => {
    e.preventDefault()
    if (!form.name.trim() || !form.message.trim()) return setErr(tr('กรุณากรอกชื่อและข้อความ'))
    if (!/^[^\s@]+@[^\s@]+\.[^\s@]+$/.test(form.email)) return setErr(tr('รูปแบบอีเมลไม่ถูกต้อง'))
    try {
      write('contactMessages', [...read<unknown[]>('contactMessages', []), { ...form, at: Date.now() }])
      setSent(true)
      setErr('')
      toast(tr('บันทึกข้อความแล้ว (เดโม)'))
    } catch (e) {
      setErr((e as Error).message)
    }
  }
  return (
    <div className="section py-12">
      <PageHeader eyebrow="Contact" title={tr('ติดต่อเรา')} text={tr('มีคำถาม ข้อเสนอแนะ หรืออยากร่วมงานกับ JATTOE ส่งข้อความถึงทีมงานได้เลย')} />
      <div className="grid gap-6 lg:grid-cols-[1fr_360px]">
        <form className="card space-y-4 p-6" onSubmit={submit}>
          {sent ? (
            <div className="py-10 text-center">
              <Send className="mx-auto mb-3 h-8 w-8 text-primary-light" />
              <h2 className="text-lg font-semibold">{tr('ขอบคุณสำหรับข้อความ')}</h2>
              <p className="mt-1 text-sm text-slate-400">{tr('ในเวอร์ชันเดโม ข้อความถูกเก็บไว้ในเบราว์เซอร์นี้เท่านั้น ยังไม่ได้ส่งถึงทีมงานจริง')}</p>
              <button type="button" className="btn-secondary mt-5" onClick={() => { setSent(false); setForm({ name: '', email: '', message: '' }) }}>{tr('ส่งข้อความอื่น')}</button>
            </div>
          ) : (
            <>
              <div className="grid gap-4 sm:grid-cols-2">
                <div>
                  <label className="label" htmlFor="c-name">{tr('ชื่อ')}</label>
                  <input id="c-name" className="input" value={form.name} onChange={(e) => setForm({ ...form, name: e.target.value })} />
                </div>
                <div>
                  <label className="label" htmlFor="c-email">{tr('อีเมล')}</label>
                  <input id="c-email" type="email" className="input" value={form.email} onChange={(e) => setForm({ ...form, email: e.target.value })} />
                </div>
              </div>
              <div>
                <label className="label" htmlFor="c-msg">{tr('ข้อความ')}</label>
                <textarea id="c-msg" className="input min-h-32" value={form.message} onChange={(e) => setForm({ ...form, message: e.target.value })} maxLength={1000} />
              </div>
              {err && <ErrorBox text={err} />}
              <button className="btn-primary"><Send className="h-4 w-4" />{' '}{tr('ส่งข้อความ')}</button>
              <DemoNotice>{tr('แบบฟอร์มนี้เป็นเดโม ข้อความจะถูกเก็บไว้ในเบราว์เซอร์นี้ ยังไม่มีระบบส่งอีเมลจริง')}</DemoNotice>
            </>
          )}
        </form>
        <aside className="space-y-4">
          <div className="card p-6">
            <Mail className="mb-2 h-5 w-5 text-primary-light" />
            <h3 className="font-semibold">{tr('ช่องทางติดต่อ')}</h3>
            <p className="mt-1 text-sm text-slate-400">{tr('ทีมงานโปรเจกต์ JATTOE (รายวิชา Digital Marketing & E-Commerce) ใช้แบบฟอร์มด้านซ้ายเพื่อฝากข้อความ')}</p>
          </div>
          <div id="social" className="card scroll-mt-24 p-6">
            <MessageCircle className="mb-2 h-5 w-5 text-primary-light" />
            <h3 className="font-semibold">{tr('โซเชียลมีเดีย')}</h3>
            <p className="mt-1 text-sm text-slate-400">{tr('ช่องทาง Facebook, Instagram, TikTok และ YouTube ของ JATTOE กำลังจะเปิดตัว ติดตามประกาศได้ที่หน้านี้')}</p>
            <div className="mt-3 flex flex-wrap gap-2">
              {['Facebook', 'Instagram', 'TikTok', 'YouTube'].map((s) => <span key={s} className="chip">{tr('{0} · เร็ว ๆ นี้', s)}</span>)}
            </div>
          </div>
        </aside>
      </div>
    </div>
  )
}

function Legal({ eyebrow, title, sections }: { eyebrow: string; title: string; sections: [string, ReactNode][] }) {
  return (
    <div className="section max-w-3xl py-12">
      <PageHeader eyebrow={eyebrow} title={title} text={tr('ฉบับเดโมสำหรับโปรเจกต์รายวิชา · ปรับปรุงล่าสุด ธันวาคม 2569')} />
      <div className="card space-y-8 p-6 md:p-10">
        {sections.map(([h, body], i) => (
          <section key={h}>
            <h2 className="mb-2 text-lg font-semibold">{i + 1}. {h}</h2>
            <div className="text-base leading-7 text-slate-300">{body}</div>
          </section>
        ))}
      </div>
    </div>
  )
}

export function Privacy() {
  return (
    <Legal
      eyebrow="Privacy Policy"
      title={tr('นโยบายความเป็นส่วนตัว')}
      sections={[
        [tr('ข้อมูลที่เราเก็บ'), tr('เวอร์ชันเดโมนี้เก็บข้อมูลบัญชี (ชื่อ อีเมล รหัสผ่านที่ถูกแฮช) ดีไซน์ บุ๊กมาร์ก ความคิดเห็น และอุปกรณ์ที่คุณสร้าง ไว้ใน localStorage ของเบราว์เซอร์คุณเท่านั้น')],
        [tr('การส่งข้อมูลออกไปภายนอก'), tr('ไม่มีการส่งข้อมูลของคุณไปยังเซิร์ฟเวอร์ใด ๆ ลิงก์แชร์จะบรรจุข้อมูลดีไซน์ไว้ใน URL ซึ่งผู้ที่ได้รับลิงก์สามารถเห็นได้')],
        [tr('สถิติการเข้าชม'), tr('เรานับจำนวนการเข้าชมหน้าเว็บ ช่องทางที่เข้ามา ประเภทอุปกรณ์/เบราว์เซอร์ และการกดปุ่มสำคัญ (เช่น ปุ่มไปร้านค้า) เพื่อปรับปรุงเว็บไซต์ ไม่เก็บ IP ชื่อ อีเมล หรือเนื้อหาดีไซน์ของคุณ และไม่ใช้คุกกี้ติดตาม ผู้เข้าชมนับจากรหัสแบบทางเดียวที่เปลี่ยนใหม่ทุกวัน จึงระบุตัวบุคคลไม่ได้')],
        [tr('การลบข้อมูล'), tr('คุณลบข้อมูลทั้งหมดได้ทันทีด้วยการล้างข้อมูลเว็บไซต์ (Site data) ในการตั้งค่าเบราว์เซอร์')],
        [tr('การเปลี่ยนแปลงในอนาคต'), tr('หากเชื่อมต่อฐานข้อมูลจริงในอนาคต เราจะแจ้งนโยบายฉบับปรับปรุงก่อนเก็บข้อมูลบนเซิร์ฟเวอร์')],
      ]}
    />
  )
}

export function Terms() {
  return (
    <Legal
      eyebrow="Terms of Service"
      title={tr('ข้อกำหนดการใช้งาน')}
      sections={[
        [tr('ลักษณะของบริการ'), tr('JATTOE เวอร์ชันนี้เป็นต้นแบบเพื่อการศึกษา ใช้สำหรับทดลองออกแบบโต๊ะคอมพิวเตอร์และวางแผนงบประมาณเท่านั้น')],
        [tr('ราคาและข้อมูลสินค้า'), tr('ชื่อสินค้าและราคาทั้งหมดเป็นข้อมูลตัวอย่าง ไม่ใช่ราคาจริงจากร้านค้า และไม่ใช่ข้อเสนอขาย กรุณาตรวจสอบราคาจริงกับผู้ขายก่อนซื้อ')],
        [tr('บัญชีผู้ใช้'), tr('ระบบบัญชีเป็นเดโมที่เก็บข้อมูลในเบราว์เซอร์ ไม่ควรใช้รหัสผ่านเดียวกับบริการอื่น')],
        [tr('เนื้อหาของผู้ใช้'), tr('ความคิดเห็นและดีไซน์ที่คุณสร้างเป็นของคุณ กรุณาใช้ถ้อยคำสุภาพและไม่ละเมิดสิทธิ์ผู้อื่น')],
      ]}
    />
  )
}

export function NotFound() {
  return (
    <div className="section grid place-items-center py-24 text-center">
      <div className="font-display text-7xl font-extrabold text-gradient">404</div>
      <h1 className="mt-3 text-2xl font-bold">{tr('ไม่พบหน้าที่คุณต้องการ')}</h1>
      <p className="mt-2 text-slate-400">{tr('ลิงก์อาจไม่ถูกต้อง หรือหน้านี้ถูกย้ายไปแล้ว')}</p>
      <div className="mt-8 flex w-full max-w-md flex-col justify-center gap-3 sm:w-auto sm:max-w-none sm:flex-row">
        <Link to="/" className="btn-primary"><HomeIcon className="h-4 w-4" />{' '}{tr('กลับหน้าแรก')}</Link>
        <Link to="/equipment" className="btn-secondary"><Layers className="h-4 w-4" />{' '}{tr('ดูคลังอุปกรณ์')}</Link>
        <Link to="/community" className="btn-secondary"><Users className="h-4 w-4" />{' '}{tr('ดูเซ็ตอัปจากชุมชน')}</Link>
      </div>
    </div>
  )
}
