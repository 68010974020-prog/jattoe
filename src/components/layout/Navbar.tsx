import { useEffect, useState } from 'react'
import { Link, NavLink, useLocation, useNavigate } from 'react-router-dom'
import { LogOut, Menu, User as UserIcon, X } from 'lucide-react'
import { Logo } from '../ui'
import { useAuth } from '../../store/authStore'
import { toast } from '../../store/toastStore'

export const NAV_LINKS = [
  { to: '/', label: 'หน้าแรก', en: 'Home' },
  { to: '/designer', label: 'ออกแบบ 3D', en: '3D Designer' },
  { to: '/equipment', label: 'อุปกรณ์', en: 'Equipment' },
  { to: '/budget', label: 'งบประมาณ', en: 'Budget' },
  { to: '/community', label: 'ชุมชน', en: 'Community' },
  { to: '/guides', label: 'คู่มือ', en: 'Guides' },
  { to: '/about', label: 'เกี่ยวกับเรา', en: 'About' },
]

function Avatar({ name, color, size = 'h-8 w-8' }: { name: string; color: string; size?: string }) {
  return (
    <span className={`${size} grid place-items-center rounded-full text-sm font-semibold text-white`} style={{ background: color }}>
      {name.slice(0, 1).toUpperCase()}
    </span>
  )
}
export { Avatar }

export default function Navbar() {
  const [open, setOpen] = useState(false)
  const [menu, setMenu] = useState(false)
  const user = useAuth((s) => s.user)
  const logout = useAuth((s) => s.logout)
  const nav = useNavigate()
  const loc = useLocation()

  useEffect(() => {
    setOpen(false)
    setMenu(false)
  }, [loc.pathname])

  const doLogout = async () => {
    await logout()
    toast('ออกจากระบบแล้ว', 'info')
    nav('/')
  }

  const linkCls = ({ isActive }: { isActive: boolean }) =>
    `rounded-lg px-3 py-2 text-sm transition ${isActive ? 'bg-white/10 text-white' : 'text-slate-300 hover:bg-white/5 hover:text-white'}`

  return (
    <header className="sticky top-0 z-50 border-b border-white/[0.06] bg-ink-950/70 backdrop-blur-xl">
      <div className="section flex h-16 items-center justify-between gap-4">
        <Logo />
        <nav className="hidden items-center gap-1 lg:flex" aria-label="เมนูหลัก">
          {NAV_LINKS.map((l) => (
            <NavLink key={l.to} to={l.to} end={l.to === '/'} className={linkCls}>
              {l.label}
            </NavLink>
          ))}
        </nav>
        <div className="flex items-center gap-2">
          {user ? (
            <div className="relative">
              <button className="flex items-center gap-2 rounded-xl py-1 pl-1 pr-3 hover:bg-white/5" onClick={() => setMenu((m) => !m)} aria-haspopup="menu" aria-expanded={menu}>
                <Avatar name={user.displayName} color={user.avatarColor} />
                <span className="hidden max-w-[120px] truncate text-sm sm:block">{user.displayName}</span>
              </button>
              {menu && (
                <div className="card absolute right-0 mt-2 w-56 border-white/15 bg-ink-850/95 p-1.5 shadow-2xl animate-fade-up" role="menu">
                  <Link to="/profile" className="block rounded-lg px-3 py-2 text-sm hover:bg-white/5" role="menuitem">โปรไฟล์ของฉัน</Link>
                  <Link to="/profile?tab=designs" className="block rounded-lg px-3 py-2 text-sm hover:bg-white/5" role="menuitem">ดีไซน์ของฉัน (My Designs)</Link>
                  <Link to="/profile?tab=bookmarks" className="block rounded-lg px-3 py-2 text-sm hover:bg-white/5" role="menuitem">บุ๊กมาร์กของฉัน</Link>
                  <Link to="/custom" className="block rounded-lg px-3 py-2 text-sm hover:bg-white/5" role="menuitem">อุปกรณ์ที่สร้างเอง</Link>
                  <button onClick={doLogout} className="flex w-full items-center gap-2 rounded-lg px-3 py-2 text-left text-sm text-red-300 hover:bg-red-500/10" role="menuitem">
                    <LogOut className="h-4 w-4" /> ออกจากระบบ
                  </button>
                </div>
              )}
            </div>
          ) : (
            <>
              <Link to="/login" className="btn-ghost hidden sm:inline-flex">เข้าสู่ระบบ</Link>
              <Link to="/register" className="btn-primary hidden px-4 py-2 sm:inline-flex">สมัครสมาชิก</Link>
            </>
          )}
          <button className="btn-icon lg:hidden" onClick={() => setOpen((o) => !o)} aria-label="เปิดเมนู" aria-expanded={open}>
            {open ? <X className="h-5 w-5" /> : <Menu className="h-5 w-5" />}
          </button>
        </div>
      </div>
      {open && (
        <nav className="section border-t border-white/[0.06] pb-4 pt-2 lg:hidden animate-fade-up" aria-label="เมนูมือถือ">
          <div className="grid gap-1">
            {NAV_LINKS.map((l) => (
              <NavLink key={l.to} to={l.to} end={l.to === '/'} className={linkCls}>
                {l.label} <span className="text-xs text-slate-500">· {l.en}</span>
              </NavLink>
            ))}
            <NavLink to="/custom" className={linkCls}>สร้างอุปกรณ์เอง</NavLink>
            {!user && (
              <div className="mt-2 grid grid-cols-2 gap-2">
                <Link to="/login" className="btn-secondary"><UserIcon className="h-4 w-4" /> เข้าสู่ระบบ</Link>
                <Link to="/register" className="btn-primary">สมัครสมาชิก</Link>
              </div>
            )}
          </div>
        </nav>
      )}
    </header>
  )
}
