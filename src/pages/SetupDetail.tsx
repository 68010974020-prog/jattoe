import { locale, tr } from '../i18n'
import { lazy, Suspense, useEffect, useState } from 'react'
import { Link, useParams } from 'react-router-dom'
import { ArrowLeft, Bookmark, Heart, Send, Shuffle, Trash2 } from 'lucide-react'
import type { Comment, CommunitySetup } from '../types'
import { communityService } from '../services/communityService'
import { CategoryIcon, DemoNotice, EmptyState, ErrorBox, ShopLinks, Spinner } from '../components/ui'
import { useSetupActions } from '../lib/useSetupActions'
import { formatPrice, itemsTotal } from '../lib/items'
import { categoryLabel } from '../data/catalog'
import { useActorId, useAuth } from '../store/authStore'
import { toast } from '../store/toastStore'

const DeskScene = lazy(() => import('../components/three/DeskScene'))

function Comments({ setupId }: { setupId: string }) {
  const [list, setList] = useState<Comment[]>(() => communityService.comments(setupId))
  const [text, setText] = useState('')
  const [busy, setBusy] = useState(false)
  const [err, setErr] = useState('')
  const user = useAuth((s) => s.user)
  const actorId = useActorId()

  const submit = async (e: React.FormEvent) => {
    e.preventDefault()
    setBusy(true)
    setErr('')
    try {
      await communityService.addComment(setupId, actorId, user?.displayName ?? tr('ผู้เยี่ยมชม'), text)
      setText('')
      setList(communityService.comments(setupId))
    } catch (e) {
      setErr((e as Error).message)
    } finally {
      setBusy(false)
    }
  }
  const del = async (id: string) => {
    await communityService.deleteComment(id, actorId)
    setList(communityService.comments(setupId))
    toast(tr('ลบความคิดเห็นแล้ว'), 'info')
  }

  return (
    <section id="comments" className="card scroll-mt-24 p-5">
      <h2 className="mb-4 font-semibold">{tr('ความคิดเห็น ({0})', list.length)}</h2>
      <div className="space-y-3">
        {list.length === 0 && <p className="text-sm text-slate-400">{tr('ยังไม่มีความคิดเห็น เป็นคนแรกที่แสดงความคิดเห็น')}</p>}
        {list.map((c) => (
          <div key={c.id} className="rounded-xl bg-white/[0.03] p-3">
            <div className="flex items-center justify-between gap-2 text-xs text-slate-400">
              <span><span className="font-medium text-slate-200">{c.authorName}</span> · {new Date(c.createdAt).toLocaleString(locale())}</span>
              {c.authorId === actorId && (
                <button className="inline-flex h-9 w-9 shrink-0 items-center justify-center rounded-lg text-slate-400 transition hover:bg-red-500/15 hover:text-red-300 focus-visible:outline-2 focus-visible:outline-primary" onClick={() => del(c.id)} aria-label={tr('ลบความคิดเห็น')}><Trash2 className="h-4 w-4" /></button>
              )}
            </div>
            <p className="mt-1 whitespace-pre-wrap text-sm">{c.text}</p>
          </div>
        ))}
      </div>
      <form onSubmit={submit} className="mt-4 flex gap-2">
        <input className="input" placeholder={user ? tr('เขียนความคิดเห็น...') : tr('เขียนความคิดเห็นในชื่อ “ผู้เยี่ยมชม”...')} value={text} onChange={(e) => setText(e.target.value)} maxLength={500} aria-label={tr('ความคิดเห็น')} />
        <button className="btn-primary shrink-0" disabled={busy || !text.trim()}><Send className="h-4 w-4" />{' '}{tr('ส่ง')}</button>
      </form>
      {err && <div className="mt-2"><ErrorBox text={err} /></div>}
      <p className="mt-2 text-xs text-slate-400">{tr('ความคิดเห็นเก็บไว้ในเบราว์เซอร์นี้เท่านั้น (เดโม)')}</p>
    </section>
  )
}

export default function SetupDetail() {
  const { id = '' } = useParams()
  const [setup, setSetup] = useState<CommunitySetup | null | undefined>(undefined)
  const a = useSetupActions(setup ?? null)

  useEffect(() => {
    setSetup(undefined)
    communityService.get(id).then(setSetup).catch(() => setSetup(null))
  }, [id])

  if (setup === undefined) return <Spinner label={tr('กำลังโหลดเซ็ตอัป...')} />
  if (!setup || !a)
    return (
      <div className="section py-16">
        <EmptyState title={tr('ไม่พบเซ็ตอัปนี้')} text={tr('อาจถูกลบไปแล้ว หรือลิงก์ไม่ถูกต้อง')} action={<Link to="/community" className="btn-primary">{tr('กลับไปหน้าชุมชน')}</Link>} />
      </div>
    )

  const total = itemsTotal(setup.items)
  return (
    <div className="section py-8">
      <Link to="/community" className="btn-ghost mb-4 px-2"><ArrowLeft className="h-4 w-4" />{' '}{tr('กลับไปหน้าชุมชน')}</Link>
      {/* DOM order = mobile order: 3D → details/items → comments. On lg the aside moves to the right column. */}
      <div className="grid grid-cols-1 gap-6 lg:grid-cols-[1fr_380px] lg:grid-rows-[auto_1fr]">
        <div className="lg:col-start-1 lg:row-start-1">
          <div className="card overflow-hidden p-0">
            <div className="h-[340px] sm:h-[440px]">
              <Suspense fallback={<Spinner label={tr('กำลังโหลดฉาก 3D...')} />}>
                <DeskScene items={setup.items} room={setup.room} autoRotate />
              </Suspense>
            </div>
          </div>
        </div>
        <aside className="space-y-4 lg:col-start-2 lg:row-span-2 lg:row-start-1 lg:self-start">
          <div className="card p-5">
            <span className="badge mb-2">{tr(setup.style)}</span>
            <h1 className="text-2xl font-bold">{tr(setup.title)}</h1>
            <div className="text-sm text-slate-400">{tr('โดย {0}', setup.creator)}</div>
            <p className="mt-3 text-sm text-slate-300">{tr(setup.description)}</p>
            <div className="mt-4 flex flex-wrap gap-2">
              <button onClick={a.toggleLike} className={`btn-secondary min-h-11 py-2 ${a.liked ? 'border-pink-500/50 text-pink-300' : ''}`} aria-pressed={a.liked} aria-label={tr('ถูกใจ ({0})', a.likes)}>
                <Heart className={`h-4 w-4 ${a.liked ? 'fill-current' : ''}`} /> {a.likes}
              </button>
              <button onClick={a.toggleBookmark} className={`btn-secondary min-h-11 py-2 ${a.bookmarked ? 'border-amber-400/50 text-amber-200' : ''}`} aria-pressed={a.bookmarked}>
                <Bookmark className={`h-4 w-4 ${a.bookmarked ? 'fill-current' : ''}`} /> {a.bookmarked ? tr('บุ๊กมาร์กแล้ว') : tr('บุ๊กมาร์ก')}
              </button>
              <button onClick={a.remix} className="btn-primary min-h-11 flex-1 whitespace-nowrap py-2"><Shuffle className="h-4 w-4" />{' '}{tr('Remix ไปที่ Designer')}</button>
            </div>
          </div>
          <div className="card p-5">
            <h2 className="mb-3 font-semibold">{tr('รายการอุปกรณ์ ({0})', setup.items.length)}</h2>
            <ul className="space-y-2">
              {setup.items.map((i) => (
                <li key={i.uid} className="flex items-center gap-3 text-sm">
                  <span className="grid h-8 w-8 shrink-0 place-items-center rounded-lg" style={{ background: `linear-gradient(135deg, ${i.color}88, #222222)` }}>
                    <CategoryIcon category={i.category} className="h-4 w-4 text-snow" />
                  </span>
                  <span className="min-w-0 flex-1">
                    <span className="block truncate">{tr(i.name)}{i.qty > 1 ? ` ×${i.qty}` : ''}</span>
                    <span className="flex flex-wrap items-center gap-2 text-xs text-slate-400">{categoryLabel(i.category)}{i.kind !== 'window' && <ShopLinks item={i} compact />}</span>
                  </span>
                  <span className="tabular-nums text-slate-300">{formatPrice(i.price * i.qty)}</span>
                </li>
              ))}
            </ul>
            <div className="mt-4 flex items-end justify-between border-t border-white/10 pt-3">
              <span className="text-slate-400">{tr('ราคารวมโดยประมาณ')}</span>
              <span className="font-display text-2xl font-bold tabular-nums">{formatPrice(total)}</span>
            </div>
            <DemoNotice className="mt-3">{tr('ราคาเป็นข้อมูลตัวอย่าง ไม่ใช่ราคาจริงจากร้านค้า')}</DemoNotice>
          </div>
        </aside>
        <div className="lg:col-start-1 lg:row-start-2 lg:self-start">
          <Comments setupId={setup.id} />
        </div>
      </div>
    </div>
  )
}
