import { lang, tr } from '../../i18n'
import { useEffect, useRef, useState } from 'react'
import { Link, NavLink, useLocation, useNavigate } from 'react-router-dom'
import { LogIn, LogOut, Menu, User as UserIcon, X } from 'lucide-react'
import LanguageMenu from './LanguageMenu'
import { Logo } from '../ui'
import ThemeToggle from '../ui/ThemeToggle'
import { useAuth } from '../../store/authStore'
import { useDesigner } from '../../store/designerStore'
import { toast } from '../../store/toastStore'

export const NAV_LINKS = [
  { to: '/', label: tr('หน้าแรก'), en: 'Home' },
  { to: '/designer', label: tr('ออกแบบ 3D'), en: '3D Designer' },
  { to: '/equipment', label: tr('อุปกรณ์'), en: 'Equipment' },
  { to: '/pc-builder', label: tr('จัดสเปคคอม'), en: 'PC Builder' },
  { to: '/custom', label: tr('สร้างอุปกรณ์'), en: 'Custom' },
  { to: '/budget', label: tr('งบประมาณ'), en: 'Budget' },
  { to: '/community', label: tr('ชุมชน'), en: 'Community' },
  { to: '/guides', label: tr('คู่มือ'), en: 'Guides' },
  { to: '/about', label: tr('เกี่ยวกับเรา'), en: 'About' },
]

/** Links that fit the desktop bar at 1024px; the rest live in the menu/footer. */
const FROM_1366 = new Set(['/about'])
/** Left out between 1024 and 1280px, where the bar is tight (the logo also leads home). */
const FROM_XL = new Set(lang() === 'th' ? ['/custom'] : lang() === 'es' ? ['/'] : [])
/** Other languages have longer labels, so these two stay in the footer and the phone menu only. */
const DESKTOP_HIDE = new Set(lang() === 'th' ? [] : ['/about', '/custom'])

/** Dark initials on light avatar colours (amber, light grey…), white otherwise. Unknown formats fall back to white. */
function isLight(color: string) {
  const m = /^#?([0-9a-f]{6})$/i.exec(color.trim())
  if (!m) return false
  const n = parseInt(m[1], 16)
  const [r, g, b] = [(n >> 16) & 255, (n >> 8) & 255, n & 255]
  return (r * 299 + g * 587 + b * 114) / 1000 > 150
}

function Avatar({ name, color, size = 'h-8 w-8' }: { name: string; color: string; size?: string }) {
  return (
    <span className={`${size} grid shrink-0 place-items-center rounded-full text-sm font-semibold ${isLight(color) ? 'text-[#111]' : 'text-snow'}`} style={{ background: color }}>
      {name.slice(0, 1).toUpperCase()}
    </span>
  )
}
export { Avatar }

export default function Navbar() {
  const [open, setOpen] = useState(false)
  const [menu, setMenu] = useState(false)
  const user = useAuth((s) => s.user)
  // Read-only: how many things are in the current 3D scene (shown next to the Designer link).
  const sceneCount = useDesigner((s) => s.items.length)
  const logout = useAuth((s) => s.logout)
  const nav = useNavigate()
  const loc = useLocation()
  const menuRef = useRef<HTMLDivElement>(null)
  const menuBtn = useRef<HTMLButtonElement>(null)
  const burger = useRef<HTMLButtonElement>(null)

  // Close everything when the page changes.
  useEffect(() => {
    setOpen(false)
    setMenu(false)
  }, [loc.pathname, loc.search])

  // User dropdown: close on Esc or a click outside.
  useEffect(() => {
    if (!menu) return
    const onDown = (e: PointerEvent) => {
      if (!menuRef.current?.contains(e.target as Node)) setMenu(false)
    }
    const onKey = (e: KeyboardEvent) => {
      if (e.key === 'Escape') {
        setMenu(false)
        menuBtn.current?.focus()
      }
    }
    document.addEventListener('pointerdown', onDown)
    document.addEventListener('keydown', onKey)
    return () => {
      document.removeEventListener('pointerdown', onDown)
      document.removeEventListener('keydown', onKey)
    }
  }, [menu])

  // Mobile overlay: close on Esc, lock page scroll while open.
  useEffect(() => {
    if (!open) return
    const onKey = (e: KeyboardEvent) => {
      if (e.key === 'Escape') {
        setOpen(false)
        burger.current?.focus()
      }
    }
    document.addEventListener('keydown', onKey)
    const prev = document.body.style.overflow
    document.body.style.overflow = 'hidden'
    return () => {
      document.removeEventListener('keydown', onKey)
      document.body.style.overflow = prev
    }
  }, [open])

  const doLogout = async () => {
    await logout()
    toast(tr('ออกจากระบบแล้ว'), 'info')
    nav('/')
  }

  const linkCls = ({ isActive }: { isActive: boolean }) =>
    `pill-nav gap-1 whitespace-nowrap px-2 xl:gap-1.5 ${lang() === 'th' ? 'xl:px-3.5' : 'xl:px-2.5'} ${isActive ? 'pill-nav-active' : ''}`
  const mobileLinkCls = ({ isActive }: { isActive: boolean }) =>
    `flex min-h-12 items-center justify-between gap-3 rounded-full px-5 text-base transition ${isActive ? 'bg-slate-100 font-medium text-ink-950' : 'text-slate-200 hover:bg-white/[0.06]'}`
  const menuItem = 'flex min-h-10 items-center rounded-lg px-3 py-2 text-sm text-slate-200 hover:bg-white/5 hover:text-white'

  return (
    <>
      <a
        href="#main-content"
        onClick={(e) => {
          const main = document.getElementById('main-content')
          if (!main) return
          e.preventDefault()
          main.focus()
          main.scrollIntoView()
        }}
        className="sr-only focus:not-sr-only focus:fixed focus:left-3 focus:top-3 focus:z-[300] focus:rounded-lg focus:bg-primary focus:px-4 focus:py-2.5 focus:text-sm focus:font-semibold focus:text-on-primary"
      >
        {tr('ข้ามไปยังเนื้อหาหลัก')}
      </a>
      <header className="sticky top-0 z-50 border-b border-white/[0.06] bg-ink-950/90 backdrop-blur-md">
        <div className="section flex h-16 items-center justify-between gap-3">
          <Logo />
          <nav className="hidden items-center gap-0.5 rounded-full border border-white/[0.07] bg-ink-900 p-1 lg:flex" aria-label={tr('เมนูหลัก')}>
            {NAV_LINKS.filter((l) => !DESKTOP_HIDE.has(l.to)).map((l) => (
              <NavLink key={l.to} to={l.to} end={l.to === '/'} className={(s) => `${linkCls(s)} ${FROM_1366.has(l.to) ? 'lg:hidden min-[1366px]:inline-flex' : FROM_XL.has(l.to) ? 'lg:hidden xl:inline-flex' : ''}`}>
                {l.label}
                {l.to === '/designer' && sceneCount > 0 && (
                  <span className="pill-count min-w-4 px-1 text-[10px] leading-4 xl:min-w-5 xl:px-1.5 xl:text-[11px] xl:leading-5" aria-label={tr('{0} ชิ้นในฉาก', sceneCount)}>{sceneCount > 99 ? '99+' : sceneCount}</span>
                )}
              </NavLink>
            ))}
          </nav>
          <div className="flex items-center gap-1.5">
            <LanguageMenu />
            <ThemeToggle />
            {user ? (
              <div className="relative" ref={menuRef}>
                <button
                  ref={menuBtn}
                  className="flex min-h-11 items-center gap-2 rounded-full py-1 pl-1 pr-1 transition hover:bg-white/[0.06] sm:pr-3"
                  onClick={() => setMenu((m) => !m)}
                  aria-haspopup="menu"
                  aria-expanded={menu}
                  aria-label={tr('เมนูผู้ใช้ {0}', user.displayName)}
                >
                  <Avatar name={user.displayName} color={user.avatarColor} />
                  <span className="hidden max-w-[120px] truncate text-sm sm:block">{user.displayName}</span>
                </button>
                {menu && (
                  <div className="card absolute right-0 mt-2 w-60 border-white/15 p-1.5 shadow-2xl shadow-black/50 animate-fade-up" role="menu">
                    <Link to="/profile" className={menuItem} role="menuitem">{tr('โปรไฟล์ของฉัน')}</Link>
                    <Link to="/profile?tab=designs" className={menuItem} role="menuitem">{tr('ดีไซน์ของฉัน')}</Link>
                    <Link to="/profile?tab=bookmarks" className={menuItem} role="menuitem">{tr('บุ๊กมาร์กของฉัน')}</Link>
                    <Link to="/custom" className={menuItem} role="menuitem">{tr('อุปกรณ์ที่สร้างเอง')}</Link>
                    <div className="my-1 h-px bg-white/[0.08]" />
                    <button onClick={doLogout} className="flex min-h-10 w-full items-center gap-2 rounded-lg px-3 py-2 text-left text-sm text-red-300 hover:bg-red-500/10" role="menuitem">
                      <LogOut className="h-4 w-4" />{' '}{tr('ออกจากระบบ')}
                    </button>
                  </div>
                )}
              </div>
            ) : (
              <>
                <Link to="/login" className="btn-ghost whitespace-nowrap px-3" aria-label={tr('เข้าสู่ระบบ')}>
                  <LogIn className="h-4 w-4 sm:hidden lg:inline xl:hidden" />
                  <span className="hidden sm:inline lg:hidden xl:inline">{tr('เข้าสู่ระบบ')}</span>
                </Link>
                <Link to="/register" className="btn-primary hidden whitespace-nowrap rounded-full sm:inline-flex">{tr('สมัครสมาชิก')}</Link>
              </>
            )}
            <button ref={burger} className="btn-icon h-11 w-11 lg:hidden" onClick={() => setOpen((o) => !o)} aria-label={open ? tr('ปิดเมนู') : tr('เปิดเมนู')} aria-expanded={open} aria-controls="mobile-menu">
              {open ? <X className="h-5 w-5" /> : <Menu className="h-5 w-5" />}
            </button>
          </div>
        </div>
      </header>

      {open && (
        <div className="fixed inset-0 top-16 z-40 lg:hidden" id="mobile-menu">
          <div className="absolute inset-0 bg-black/60 animate-fade-up" onClick={() => setOpen(false)} aria-hidden />
          <nav className="relative max-h-[calc(100dvh-4rem)] overflow-y-auto border-b border-white/10 bg-ink-900 px-4 pb-6 pt-3 shadow-2xl animate-fade-up" aria-label={tr('เมนูมือถือ')}>
            <div className="mx-auto grid max-w-lg gap-1">
              {NAV_LINKS.map((l) => (
                <NavLink key={l.to} to={l.to} end={l.to === '/'} className={mobileLinkCls}>
                  <span className="flex items-center gap-2">
                    {l.label}
                    {l.to === '/designer' && sceneCount > 0 && <span className="pill-count" aria-label={tr('{0} ชิ้นในฉาก', sceneCount)}>{sceneCount}</span>}
                  </span>
                  {lang() === 'th' && <span className="text-xs opacity-60">{l.en}</span>}
                </NavLink>
              ))}
              {!user && (
                <div className="mt-3 grid grid-cols-2 gap-2">
                  <Link to="/login" className="btn-secondary"><UserIcon className="h-4 w-4" />{' '}{tr('เข้าสู่ระบบ')}</Link>
                  <Link to="/register" className="btn-primary">{tr('สมัครสมาชิก')}</Link>
                </div>
              )}
            </div>
          </nav>
        </div>
      )}
    </>
  )
}
