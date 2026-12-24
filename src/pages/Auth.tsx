import { tr } from '../i18n'
import { useState } from 'react'
import { Link, Navigate, useNavigate, useSearchParams } from 'react-router-dom'
import { Eye, EyeOff, Info, LogIn, UserPlus } from 'lucide-react'
import { DemoNotice, ErrorBox, Logo } from '../components/ui'
import { useAuth } from '../store/authStore'
import { toast } from '../store/toastStore'
import { trackEvent } from '../lib/analytics'

function AuthShell({ title, sub, notice, children }: { title: string; sub: string; notice?: string; children: React.ReactNode }) {
  return (
    <div className="section grid place-items-center py-12 md:py-20">
      <div className="card w-full max-w-md rounded-3xl p-6 animate-fade-up sm:p-8">
        <div className="mb-6 flex flex-col items-center text-center">
          <Logo />
          <h1 className="mt-5 text-2xl font-bold tracking-tight">{title}</h1>
          <p className="mt-1.5 text-sm text-slate-400">{sub}</p>
        </div>
        {notice && (
          <div className="mb-5 flex items-center gap-2 rounded-xl border border-primary/30 bg-primary/10 px-3.5 py-2.5 text-sm text-slate-100" role="status">
            <Info className="h-4 w-4 shrink-0 text-primary-light" /> {notice}
          </div>
        )}
        {children}
        <DemoNotice className="mt-6">{tr('บัญชีเดโม: ข้อมูลเก็บในเบราว์เซอร์นี้เท่านั้น อย่าใช้รหัสผ่านจริง')}</DemoNotice>
      </div>
    </div>
  )
}

/** Password field with a show/hide toggle. */
function PasswordInput({ id, value, onChange, autoComplete, minLength }: { id: string; value: string; onChange: (v: string) => void; autoComplete: string; minLength?: number }) {
  const [show, setShow] = useState(false)
  return (
    <div className="relative">
      <input id={id} type={show ? 'text' : 'password'} autoComplete={autoComplete} className="input pr-12" value={value} onChange={(e) => onChange(e.target.value)} required minLength={minLength} />
      <button
        type="button"
        className="btn-icon absolute right-0.5 top-1/2 -translate-y-1/2 text-slate-400"
        onClick={() => setShow((s) => !s)}
        aria-label={show ? tr('ซ่อนรหัสผ่าน') : tr('แสดงรหัสผ่าน')}
        aria-pressed={show}
      >
        {show ? <EyeOff className="h-4 w-4" /> : <Eye className="h-4 w-4" />}
      </button>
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
      toast(tr('ยินดีต้อนรับกลับ {0}', u.displayName))
      nav(params.get('next') ?? '/profile')
    } catch (e) {
      setErr((e as Error).message)
      setBusy(false)
    }
  }
  return (
    <AuthShell title={tr('เข้าสู่ระบบ')} sub={tr('เข้าสู่ระบบเพื่อจัดการดีไซน์และบุ๊กมาร์กของคุณ')} notice={params.get('next') ? tr('กรุณาเข้าสู่ระบบเพื่อไปต่อ') : undefined}>
      <form onSubmit={submit} className="space-y-4">
        <div>
          <label className="label" htmlFor="email">{tr('อีเมล')}</label>
          <input id="email" type="email" autoComplete="email" className="input" value={email} onChange={(e) => setEmail(e.target.value)} required />
        </div>
        <div>
          <label className="label" htmlFor="pw">{tr('รหัสผ่าน')}</label>
          <PasswordInput id="pw" autoComplete="current-password" value={pw} onChange={setPw} />
        </div>
        {err && <ErrorBox text={err} />}
        <button className="btn-primary w-full" disabled={busy}><LogIn className="h-4 w-4" /> {busy ? tr('กำลังเข้าสู่ระบบ...') : tr('เข้าสู่ระบบ')}</button>
      </form>
      <p className="mt-5 text-center text-sm text-slate-400">{tr('ยังไม่มีบัญชี?')}{' '}<Link to="/register" className="inline-block py-1 font-medium text-primary-light hover:underline">{tr('สมัครสมาชิก')}</Link></p>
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
    if (pw !== pw2) return setErr(tr('รหัสผ่านทั้งสองช่องไม่ตรงกัน'))
    setBusy(true)
    setErr('')
    try {
      const u = await register(email, pw, name)
      toast(tr('สมัครสมาชิกสำเร็จ ยินดีต้อนรับ {0}', u.displayName))
      trackEvent('register')
      nav('/profile')
    } catch (e) {
      setErr((e as Error).message)
      setBusy(false)
    }
  }
  return (
    <AuthShell title={tr('สมัครสมาชิก')} sub={tr('สร้างบัญชีเพื่อบันทึกดีไซน์ บุ๊กมาร์ก และคลังอุปกรณ์ของคุณ')}>
      <form onSubmit={submit} className="space-y-4">
        <div>
          <label className="label" htmlFor="name">{tr('ชื่อที่แสดง')}</label>
          <input id="name" className="input" value={name} onChange={(e) => setName(e.target.value)} maxLength={40} required />
        </div>
        <div>
          <label className="label" htmlFor="remail">{tr('อีเมล')}</label>
          <input id="remail" type="email" autoComplete="email" className="input" value={email} onChange={(e) => setEmail(e.target.value)} required />
        </div>
        <div className="grid grid-cols-1 gap-4 sm:grid-cols-2 sm:gap-3">
          <div>
            <label className="label" htmlFor="rpw">{tr('รหัสผ่าน (6+ ตัว)')}</label>
            <PasswordInput id="rpw" autoComplete="new-password" value={pw} onChange={setPw} minLength={6} />
          </div>
          <div>
            <label className="label" htmlFor="rpw2">{tr('ยืนยันรหัสผ่าน')}</label>
            <PasswordInput id="rpw2" autoComplete="new-password" value={pw2} onChange={setPw2} />
          </div>
        </div>
        {err && <ErrorBox text={err} />}
        <button className="btn-primary w-full" disabled={busy}><UserPlus className="h-4 w-4" /> {busy ? tr('กำลังสมัคร...') : tr('สมัครสมาชิก')}</button>
      </form>
      <p className="mt-5 text-center text-sm text-slate-400">{tr('มีบัญชีแล้ว?')}{' '}<Link to="/login" className="inline-block py-1 font-medium text-primary-light hover:underline">{tr('เข้าสู่ระบบ')}</Link></p>
    </AuthShell>
  )
}
