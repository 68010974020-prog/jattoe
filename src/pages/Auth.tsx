import { useState } from 'react'
import { Link, Navigate, useNavigate, useSearchParams } from 'react-router-dom'
import { LogIn, UserPlus } from 'lucide-react'
import { DemoNotice, ErrorBox, Logo } from '../components/ui'
import { useAuth } from '../store/authStore'
import { toast } from '../store/toastStore'
import { trackEvent } from '../lib/analytics'

function AuthShell({ title, sub, children }: { title: string; sub: string; children: React.ReactNode }) {
  return (
    <div className="section grid place-items-center py-16">
      <div className="card w-full max-w-md p-8 animate-fade-up">
        <div className="mb-6 flex flex-col items-center text-center">
          <Logo />
          <h1 className="mt-5 text-2xl font-bold">{title}</h1>
          <p className="mt-1 text-sm text-slate-400">{sub}</p>
        </div>
        {children}
        <DemoNotice className="mt-6">
          ระบบบัญชีนี้เป็นเดโม ข้อมูลเก็บไว้ในเบราว์เซอร์นี้เท่านั้น (localStorage) ไม่ได้ส่งไปเซิร์ฟเวอร์ กรุณาอย่าใช้รหัสผ่านจริงที่ใช้กับบริการอื่น
        </DemoNotice>
      </div>
    </div>
  )
}

export function Login() {
  const login = useAuth((s) => s.login)
  const user = useAuth((s) => s.user)
  const nav = useNavigate()
  const [params] = useSearchParams()
  const [email, setEmail] = useState('')
  const [pw, setPw] = useState('')
  const [err, setErr] = useState('')
  const [busy, setBusy] = useState(false)
  if (user && !busy) return <Navigate to="/profile" replace />

  const submit = async (e: React.FormEvent) => {
    e.preventDefault()
    setBusy(true)
    setErr('')
    try {
      const u = await login(email, pw)
      toast(`ยินดีต้อนรับกลับ ${u.displayName}`)
      nav(params.get('next') ?? '/profile')
    } catch (e) {
      setErr((e as Error).message)
      setBusy(false)
    }
  }
  return (
    <AuthShell title="เข้าสู่ระบบ" sub="เข้าสู่ระบบเพื่อจัดการดีไซน์และบุ๊กมาร์กของคุณ">
      <form onSubmit={submit} className="space-y-4">
        <div>
          <label className="label" htmlFor="email">อีเมล</label>
          <input id="email" type="email" autoComplete="email" className="input" value={email} onChange={(e) => setEmail(e.target.value)} required />
        </div>
        <div>
          <label className="label" htmlFor="pw">รหัสผ่าน</label>
          <input id="pw" type="password" autoComplete="current-password" className="input" value={pw} onChange={(e) => setPw(e.target.value)} required />
        </div>
        {err && <ErrorBox text={err} />}
        <button className="btn-primary w-full" disabled={busy}><LogIn className="h-4 w-4" /> {busy ? 'กำลังเข้าสู่ระบบ...' : 'เข้าสู่ระบบ'}</button>
      </form>
      <p className="mt-5 text-center text-sm text-slate-400">ยังไม่มีบัญชี? <Link to="/register" className="text-primary-light hover:underline">สมัครสมาชิก</Link></p>
    </AuthShell>
  )
}

export function Register() {
  const register = useAuth((s) => s.register)
  const user = useAuth((s) => s.user)
  const nav = useNavigate()
  const [name, setName] = useState('')
  const [email, setEmail] = useState('')
  const [pw, setPw] = useState('')
  const [pw2, setPw2] = useState('')
  const [err, setErr] = useState('')
  const [busy, setBusy] = useState(false)
  if (user && !busy) return <Navigate to="/profile" replace />

  const submit = async (e: React.FormEvent) => {
    e.preventDefault()
    if (pw !== pw2) return setErr('รหัสผ่านทั้งสองช่องไม่ตรงกัน')
    setBusy(true)
    setErr('')
    try {
      const u = await register(email, pw, name)
      toast(`สมัครสมาชิกสำเร็จ ยินดีต้อนรับ ${u.displayName}`)
      trackEvent('register')
      nav('/profile')
    } catch (e) {
      setErr((e as Error).message)
      setBusy(false)
    }
  }
  return (
    <AuthShell title="สมัครสมาชิก" sub="สร้างบัญชีเพื่อบันทึกดีไซน์ บุ๊กมาร์ก และคลังอุปกรณ์ของคุณ">
      <form onSubmit={submit} className="space-y-4">
        <div>
          <label className="label" htmlFor="name">ชื่อที่แสดง</label>
          <input id="name" className="input" value={name} onChange={(e) => setName(e.target.value)} maxLength={40} required />
        </div>
        <div>
          <label className="label" htmlFor="remail">อีเมล</label>
          <input id="remail" type="email" autoComplete="email" className="input" value={email} onChange={(e) => setEmail(e.target.value)} required />
        </div>
        <div className="grid grid-cols-2 gap-3">
          <div>
            <label className="label" htmlFor="rpw">รหัสผ่าน (6+ ตัว)</label>
            <input id="rpw" type="password" autoComplete="new-password" className="input" value={pw} onChange={(e) => setPw(e.target.value)} required minLength={6} />
          </div>
          <div>
            <label className="label" htmlFor="rpw2">ยืนยันรหัสผ่าน</label>
            <input id="rpw2" type="password" autoComplete="new-password" className="input" value={pw2} onChange={(e) => setPw2(e.target.value)} required />
          </div>
        </div>
        {err && <ErrorBox text={err} />}
        <button className="btn-primary w-full" disabled={busy}><UserPlus className="h-4 w-4" /> {busy ? 'กำลังสมัคร...' : 'สมัครสมาชิก'}</button>
      </form>
      <p className="mt-5 text-center text-sm text-slate-400">มีบัญชีแล้ว? <Link to="/login" className="text-primary-light hover:underline">เข้าสู่ระบบ</Link></p>
    </AuthShell>
  )
}
