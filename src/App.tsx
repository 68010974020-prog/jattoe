import { basename, tr } from './i18n'
import { lazy, Suspense, useEffect, useState } from 'react'
import { useSetupShots } from './store/setupShotStore'
import { BrowserRouter, Outlet, Route, Routes, useLocation } from 'react-router-dom'
import Navbar from './components/layout/Navbar'
import Footer from './components/layout/Footer'
import LanguageHint from './components/layout/LanguageHint'
import SeoManager from './components/SeoManager'
import { Spinner, Toaster } from './components/ui'
import Home from './pages/Home'
import Catalog from './pages/Catalog'
import Budget from './pages/Budget'
import Community from './pages/Community'
import SetupDetail from './pages/SetupDetail'
import CustomEquipment from './pages/CustomEquipment'
import { Login, Register } from './pages/Auth'
import Profile from './pages/Profile'
import { GuideDetail, Guides } from './pages/Guides'
import { About, Contact, NotFound, Privacy, Terms } from './pages/InfoPages'


// The 3D designer pulls in Three.js; load it on demand to keep the first page light.
const Designer = lazy(() => import('./pages/Designer'))
const Admin = lazy(() => import('./pages/Admin'))
const PcBuilder = lazy(() => import('./pages/PcBuilder'))
const SetupShotRenderer = lazy(() => import('./components/three/SetupShotRenderer'))

/** Loads the hidden 3D card photographer only once some card asks for a shot. */
function SetupShots() {
  const busy = useSetupShots((s) => s.queue.length > 0)
  const [on, setOn] = useState(false)
  useEffect(() => {
    if (busy) setOn(true)
  }, [busy])
  return on ? <Suspense fallback={null}><SetupShotRenderer /></Suspense> : null
}

function ScrollManager() {
  const { pathname, hash } = useLocation()
  useEffect(() => {
    window.scrollTo({ top: 0, behavior: 'instant' })
    if (!hash) return
    // Wait a moment so the target section (possibly loaded async) is in the DOM.
    let tries = 0
    const id = window.setInterval(() => {
      const el = document.getElementById(hash.slice(1))
      if (el || ++tries > 20) {
        window.clearInterval(id)
        el?.scrollIntoView({ behavior: 'smooth', block: 'start' })
      }
    }, 50)
    return () => window.clearInterval(id)
  }, [pathname, hash])
  return null
}

function SiteLayout() {
  const { pathname } = useLocation()
  return (
    <>
      <Navbar />
      <main id="main-content" tabIndex={-1} className="min-h-[60vh] outline-none">
        <div key={pathname} className="page-enter">
          <Outlet />
        </div>
      </main>
      <Footer />
      <SetupShots />
    </>
  )
}

export default function App() {
  return (
    <BrowserRouter basename={basename()}>
      <ScrollManager />
      <SeoManager />
      <Routes>
        <Route
          path="/designer"
          element={
            <Suspense fallback={<div className="grid h-screen place-items-center"><Spinner label={tr('กำลังโหลด 3D Designer...')} /></div>}>
              <Designer />
            </Suspense>
          }
        />
        <Route element={<SiteLayout />}>
          <Route path="/" element={<Home />} />
          <Route path="/equipment" element={<Catalog />} />
          <Route path="/equipment/:category" element={<Catalog />} />
          <Route path="/guides" element={<Guides />} />
          <Route path="/guides/:slug" element={<GuideDetail />} />
          <Route path="/budget" element={<Budget />} />
          <Route path="/pc-builder" element={<Suspense fallback={<div className="grid min-h-[60vh] place-items-center"><Spinner /></div>}><PcBuilder /></Suspense>} />
          <Route path="/community" element={<Community />} />
          <Route path="/community/:id" element={<SetupDetail />} />
          <Route path="/custom" element={<CustomEquipment />} />
          <Route path="/login" element={<Login />} />
          <Route path="/register" element={<Register />} />
          <Route path="/profile" element={<Profile />} />
          <Route path="/about" element={<About />} />
          <Route path="/contact" element={<Contact />} />
          <Route path="/privacy" element={<Privacy />} />
          <Route path="/terms" element={<Terms />} />
          <Route path="/admin" element={<Suspense fallback={<div className="grid min-h-[60vh] place-items-center"><Spinner /></div>}><Admin /></Suspense>} />
          <Route path="*" element={<NotFound />} />
        </Route>
      </Routes>
      <LanguageHint />
      <Toaster />
    </BrowserRouter>
  )
}
