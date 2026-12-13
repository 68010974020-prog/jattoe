import { useCallback, useEffect, useMemo, useRef, useState } from 'react'
import { BarChart3, Download, Lock, LogOut, RefreshCw, Table2 } from 'lucide-react'

/** Admin dashboard: anonymous visit statistics collected by /api/collect.php on jattoe.com. */

interface Stats {
  ok: true
  days: number
  today: string
  online: number
  totals: { pv: number; uv: number; ev: number }
  series: { date: string; pv: number; uv: number; ev: number }[]
  lists: Record<'paths' | 'sources' | 'devices' | 'browsers' | 'os' | 'events' | 'shop', Record<string, number>>
}

const KEY = 'jatto:admin-key'
const PV_COLOR = '#338ced'
const UV_COLOR = '#e76624'

const EVENT_LABEL: Record<string, string> = {
  shop_click: 'กดไปดูสินค้า Shopee / Lazada',
  add_item: 'เพิ่มอุปกรณ์จากคลัง',
  design_save: 'บันทึกดีไซน์',
  share_link: 'คัดลอกลิงก์แชร์',
  export_png: 'ส่งออกภาพ PNG',
  remix: 'Remix เซ็ตอัปชุมชน',
  publish: 'แชร์สู่ชุมชน',
  register: 'สมัครสมาชิก',
  pc_share: 'แชร์สเปคคอม (PC Builder)',
  pc_preset: 'โหลดสเปคแนะนำ (PC Builder)',
  pc_to_designer: 'วางคอมที่จัดสเปคบนโต๊ะ 3D',
}

const PAGE_LABEL = (p: string) =>
  ({ '/': 'หน้าแรก', '/designer': 'ออกแบบ 3D', '/equipment': 'อุปกรณ์', '/budget': 'งบประมาณ', '/pc-builder': 'จัดสเปคคอม', '/community': 'ชุมชน', '/guides': 'คู่มือ', '/about': 'เกี่ยวกับเรา', '/contact': 'ติดต่อ' } as Record<string, string>)[p]

const ERRORS: Record<string, string> = {
  wrong_password: 'รหัสผ่านไม่ถูกต้อง',
  too_many: 'ใส่รหัสผิดหลายครั้งเกินไป กรุณารอ 15 นาทีแล้วลองใหม่',
  not_configured: 'ยังไม่ได้ตั้งรหัสผ่านผู้ดูแล: เพิ่ม Secret ชื่อ ADMIN_PASSWORD ใน GitHub แล้วรัน Deploy ใหม่',
  network: 'เชื่อมต่อระบบสถิติไม่ได้ (ใช้งานได้บน jattoe.com เท่านั้น ไม่ทำงานตอนรันในเครื่อง)',
}

const fmt = (n: number) => n.toLocaleString('th-TH')
const shortDate = (d: string) => new Date(d + 'T00:00:00').toLocaleDateString('th-TH', { day: 'numeric', month: 'short' })

async function fetchStats(key: string, days: number): Promise<Stats> {
  let res: Response
  try {
    res = await fetch(`/api/stats.php?days=${days}`, { headers: { 'X-Admin-Key': key }, cache: 'no-store' })
  } catch {
    throw new Error('network')
  }
  const json = await res.json().catch(() => null)
  if (!json) throw new Error('network')
  if (!json.ok) throw new Error(json.error || 'network')
  return json as Stats
}

export default function Admin() {
  const [key, setKey] = useState(() => sessionStorage.getItem(KEY) || '')
  const [stats, setStats] = useState<Stats | null>(null)
  const [days, setDays] = useState(30)
  const [err, setErr] = useState('')
  const [busy, setBusy] = useState(false)

  const load = useCallback(
    async (k: string, d: number) => {
      setBusy(true)
      setErr('')
      try {
        const s = await fetchStats(k, d)
        setStats(s)
        sessionStorage.setItem(KEY, k)
        setKey(k)
      } catch (e) {
        const code = (e as Error).message
        setErr(ERRORS[code] || 'เกิดข้อผิดพลาด')
        if (code === 'wrong_password' || code === 'not_configured') {
          sessionStorage.removeItem(KEY)
          setStats(null)
        }
      } finally {
        setBusy(false)
      }
    },
    [],
  )

  useEffect(() => {
    if (key) load(key, days)
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [days])

  // Refresh every minute while the page is open
  useEffect(() => {
    if (!stats) return
    const t = setInterval(() => load(key, days), 60000)
    return () => clearInterval(t)
  }, [stats, key, days, load])

  const logout = () => {
    sessionStorage.removeItem(KEY)
    setKey('')
    setStats(null)
  }

  if (!stats) return <Login busy={busy} err={err} onSubmit={(k) => load(k, days)} />

  return (
    <div className="section py-10">
      <div className="mb-6 flex flex-wrap items-end justify-between gap-4">
        <div>
          <div className="text-xs font-semibold uppercase tracking-widest text-primary-light">Admin</div>
          <h1 className="text-3xl font-bold">สถิติการเข้าชมเว็บไซต์</h1>
          <p className="mt-1 text-sm text-slate-400">ข้อมูลจริงจาก jattoe.com · อัปเดตอัตโนมัติทุก 1 นาที · เวลาประเทศไทย</p>
        </div>
        <div className="flex flex-wrap items-center gap-2">
          <select className="input w-auto py-2" value={days} onChange={(e) => setDays(Number(e.target.value))} aria-label="ช่วงเวลา">
            <option value={7}>7 วันล่าสุด</option>
            <option value={30}>30 วันล่าสุด</option>
            <option value={90}>90 วันล่าสุด</option>
          </select>
          <button className="btn-secondary py-2" onClick={() => load(key, days)} disabled={busy}>
            <RefreshCw className={`h-4 w-4 ${busy ? 'animate-spin' : ''}`} /> รีเฟรช
          </button>
          <button className="btn-secondary py-2" onClick={() => downloadCsv(stats)}>
            <Download className="h-4 w-4" /> CSV
          </button>
          <button className="btn-ghost py-2" onClick={logout}>
            <LogOut className="h-4 w-4" /> ออก
          </button>
        </div>
      </div>
      {err && <div className="mb-4 rounded-xl border border-amber-500/30 bg-amber-500/10 px-4 py-2 text-sm text-amber-200">{err}</div>}

      <Kpis stats={stats} />

      <div className="card mt-6 p-5">
        <TrendChart series={stats.series} />
      </div>

      <div className="mt-6 grid gap-6 lg:grid-cols-2">
        <BarList title="หน้าที่คนเข้าชมมากที่สุด" data={stats.lists.paths} unit="ครั้ง" label={(p) => (PAGE_LABEL(p) ? `${PAGE_LABEL(p)} (${p})` : p)} />
        <BarList title="ช่องทางที่คนเข้ามา" data={stats.lists.sources} unit="ครั้ง" note="นับจากหน้าแรกของแต่ละการเข้าชม" />
        <BarList title="การใช้งานในเว็บ" data={stats.lists.events} unit="ครั้ง" label={(e) => EVENT_LABEL[e] || e} />
        <BarList title="สินค้าที่คนกดไปดูในร้านค้า" data={stats.lists.shop} unit="คลิก" note="ใช้ดูว่าสินค้าไหนคนสนใจซื้อจริง" />
        <BarList title="อุปกรณ์" data={stats.lists.devices} unit="คน" />
        <BarList title="เบราว์เซอร์" data={stats.lists.browsers} unit="คน" />
        <BarList title="ระบบปฏิบัติการ" data={stats.lists.os} unit="คน" />
      </div>

      <p className="mt-8 text-xs leading-relaxed text-slate-500">
        ระบบไม่เก็บ IP ชื่อ อีเมล หรือข้อมูลส่วนตัว ผู้เข้าชมนับจากรหัสสุ่มที่เปลี่ยนทุกวัน (คนเดิมเข้าคนละวันนับเป็นคนใหม่) ·
        ไม่นับบอตของเครื่องมือค้นหา และไม่นับตอนเปิดหน้า Admin · "ผู้เข้าชม" ในตารางรวมคือผลรวมรายวัน
      </p>
    </div>
  )
}

function Login({ busy, err, onSubmit }: { busy: boolean; err: string; onSubmit: (k: string) => void }) {
  const [pw, setPw] = useState('')
  return (
    <div className="section grid min-h-[70vh] place-items-center py-10">
      <form
        className="card w-full max-w-sm p-6"
        onSubmit={(e) => {
          e.preventDefault()
          if (pw) onSubmit(pw)
        }}
      >
        <span className="mb-4 grid h-11 w-11 place-items-center rounded-xl border border-primary/30 bg-primary/10 text-primary-light">
          <Lock className="h-5 w-5" />
        </span>
        <h1 className="text-xl font-bold">หลังบ้าน JATTOE</h1>
        <p className="mt-1 text-sm text-slate-400">สถิติการเข้าชมเว็บไซต์ สำหรับผู้ดูแลเท่านั้น</p>
        <label className="mt-5 block text-sm">
          รหัสผ่านผู้ดูแล
          <input type="password" className="input mt-1.5" value={pw} onChange={(e) => setPw(e.target.value)} autoComplete="current-password" autoFocus />
        </label>
        {err && <p className="mt-3 text-sm text-red-300">{err}</p>}
        <button className="btn-primary mt-5 w-full" disabled={busy || !pw}>
          {busy ? 'กำลังตรวจสอบ...' : 'เข้าสู่หลังบ้าน'}
        </button>
      </form>
    </div>
  )
}

function Kpis({ stats }: { stats: Stats }) {
  const today = stats.series[stats.series.length - 1] ?? { pv: 0, uv: 0 }
  const shop = Object.values(stats.lists.shop).reduce((a, b) => a + b, 0)
  const tiles = [
    { label: 'ออนไลน์ตอนนี้', value: stats.online, sub: 'ใน 5 นาทีล่าสุด', live: true },
    { label: 'เข้าชมวันนี้', value: today.pv, sub: `${fmt(today.uv)} คน` },
    { label: `เข้าชม ${stats.days} วัน`, value: stats.totals.pv, sub: 'ครั้ง (page views)' },
    { label: `ผู้เข้าชม ${stats.days} วัน`, value: stats.totals.uv, sub: 'คน (รวมรายวัน)' },
    { label: 'คลิกไปร้านค้า', value: shop, sub: `ใน ${stats.days} วัน` },
  ]
  return (
    <div className="grid grid-cols-2 gap-3 md:grid-cols-5">
      {tiles.map((t) => (
        <div key={t.label} className="card p-4">
          <div className="flex items-center gap-1.5 text-xs text-slate-400">
            {t.live && <span className="h-2 w-2 animate-pulse rounded-full bg-emerald-400" aria-hidden />}
            {t.label}
          </div>
          <div className="mt-1 font-display text-3xl font-bold tabular-nums">{fmt(t.value)}</div>
          <div className="text-xs text-slate-500">{t.sub}</div>
        </div>
      ))}
    </div>
  )
}

function TrendChart({ series }: { series: Stats['series'] }) {
  const [table, setTable] = useState(false)
  const [hover, setHover] = useState<number | null>(null)
  const svgRef = useRef<SVGSVGElement>(null)
  const W = 900
  const H = 260
  const pad = { l: 44, r: 16, t: 16, b: 28 }
  const max = Math.max(4, ...series.map((s) => s.pv))
  const nice = useMemo(() => {
    // Whole-number ticks (1, 2, 5, 10, 20, 25, 50... per step)
    const raw = max / 4
    const mag = Math.pow(10, Math.floor(Math.log10(raw)))
    const step = Math.max(1, [1, 2, 2.5, 5, 10].map((m) => m * mag).find((v) => v >= raw && Number.isInteger(v)) ?? Math.ceil(raw))
    const top = step * 4
    return { top, ticks: [0, step, step * 2, step * 3, top] }
  }, [max])
  const x = (i: number) => pad.l + (series.length <= 1 ? 0 : (i * (W - pad.l - pad.r)) / (series.length - 1))
  const y = (v: number) => H - pad.b - (v / nice.top) * (H - pad.t - pad.b)
  const line = (k: 'pv' | 'uv') => series.map((s, i) => `${i ? 'L' : 'M'}${x(i).toFixed(1)},${y(s[k]).toFixed(1)}`).join('')
  const area = `${line('pv')}L${x(series.length - 1)},${y(0)}L${x(0)},${y(0)}Z`
  const labelEvery = Math.ceil(series.length / 8)

  const onMove = (e: React.PointerEvent) => {
    const r = svgRef.current?.getBoundingClientRect()
    if (!r) return
    const px = ((e.clientX - r.left) / r.width) * W
    const i = Math.round(((px - pad.l) / (W - pad.l - pad.r)) * (series.length - 1))
    setHover(Math.max(0, Math.min(series.length - 1, i)))
  }
  const h = hover != null ? series[hover] : null

  return (
    <div>
      <div className="mb-3 flex flex-wrap items-center justify-between gap-3">
        <h2 className="font-semibold">การเข้าชมรายวัน</h2>
        <div className="flex items-center gap-4 text-xs text-slate-300">
          <span className="flex items-center gap-1.5"><span className="h-0.5 w-4 rounded" style={{ background: PV_COLOR }} /> เข้าชม (ครั้ง)</span>
          <span className="flex items-center gap-1.5"><span className="h-0.5 w-4 rounded" style={{ background: UV_COLOR }} /> ผู้เข้าชม (คน)</span>
          <button className="btn-ghost px-2 py-1 text-xs" onClick={() => setTable((t) => !t)}>
            {table ? <BarChart3 className="h-3.5 w-3.5" /> : <Table2 className="h-3.5 w-3.5" />} {table ? 'กราฟ' : 'ตาราง'}
          </button>
        </div>
      </div>
      {table ? (
        <div className="scrollbar-thin max-h-72 overflow-auto">
          <table className="w-full text-sm">
            <thead className="sticky top-0 bg-ink-900 text-left text-xs text-slate-400">
              <tr><th className="py-2">วันที่</th><th className="text-right">เข้าชม</th><th className="text-right">ผู้เข้าชม</th><th className="text-right">การใช้งาน</th></tr>
            </thead>
            <tbody>
              {[...series].reverse().map((s) => (
                <tr key={s.date} className="border-t border-white/5 tabular-nums">
                  <td className="py-1.5">{shortDate(s.date)}</td><td className="text-right">{fmt(s.pv)}</td><td className="text-right">{fmt(s.uv)}</td><td className="text-right">{fmt(s.ev)}</td>
                </tr>
              ))}
            </tbody>
          </table>
        </div>
      ) : (
        <div className="relative">
          <svg ref={svgRef} viewBox={`0 0 ${W} ${H}`} className="w-full touch-none" onPointerMove={onMove} onPointerLeave={() => setHover(null)} role="img" aria-label="กราฟการเข้าชมรายวัน">
            {nice.ticks.map((t) => (
              <g key={t}>
                <line x1={pad.l} x2={W - pad.r} y1={y(t)} y2={y(t)} stroke="rgba(255,255,255,0.06)" />
                <text x={pad.l - 8} y={y(t) + 4} textAnchor="end" fontSize="11" fill="#94a3b8">{fmt(t)}</text>
              </g>
            ))}
            {series.map((s, i) =>
              (i % labelEvery === 0 && series.length - 1 - i >= labelEvery / 2) || i === series.length - 1 ? (
                <text key={s.date} x={x(i)} y={H - 8} textAnchor="middle" fontSize="11" fill="#94a3b8">{shortDate(s.date)}</text>
              ) : null,
            )}
            <path d={area} fill={PV_COLOR} opacity={0.12} />
            <path d={line('pv')} fill="none" stroke={PV_COLOR} strokeWidth={2} strokeLinejoin="round" />
            <path d={line('uv')} fill="none" stroke={UV_COLOR} strokeWidth={2} strokeLinejoin="round" />
            {h && hover != null && (
              <g>
                <line x1={x(hover)} x2={x(hover)} y1={pad.t} y2={H - pad.b} stroke="rgba(255,255,255,0.25)" />
                <circle cx={x(hover)} cy={y(h.pv)} r={4.5} fill={PV_COLOR} stroke="#0b1020" strokeWidth={2} />
                <circle cx={x(hover)} cy={y(h.uv)} r={4.5} fill={UV_COLOR} stroke="#0b1020" strokeWidth={2} />
              </g>
            )}
          </svg>
          {h && hover != null && (
            <div
              className="pointer-events-none absolute top-2 rounded-lg border border-white/10 bg-ink-900/95 px-3 py-2 text-xs shadow-xl"
              style={{ left: `${(x(hover) / W) * 100}%`, transform: `translateX(${hover > series.length / 2 ? '-110%' : '10%'})` }}
            >
              <div className="mb-1 font-semibold">{shortDate(h.date)}</div>
              <div className="flex items-center gap-1.5"><span className="h-2 w-2 rounded-full" style={{ background: PV_COLOR }} /> เข้าชม {fmt(h.pv)} ครั้ง</div>
              <div className="flex items-center gap-1.5"><span className="h-2 w-2 rounded-full" style={{ background: UV_COLOR }} /> ผู้เข้าชม {fmt(h.uv)} คน</div>
            </div>
          )}
        </div>
      )}
    </div>
  )
}

function BarList({ title, data, unit, label = (s) => s, note }: { title: string; data: Record<string, number>; unit: string; label?: (s: string) => string; note?: string }) {
  const rows = Object.entries(data).slice(0, 10)
  const max = Math.max(1, ...rows.map(([, n]) => n))
  const total = Object.values(data).reduce((a, b) => a + b, 0)
  return (
    <div className="card p-5">
      <h2 className="font-semibold">{title}</h2>
      {note && <p className="text-xs text-slate-500">{note}</p>}
      {rows.length === 0 ? (
        <p className="mt-4 text-sm text-slate-500">ยังไม่มีข้อมูลในช่วงนี้</p>
      ) : (
        <ul className="mt-4 space-y-2.5">
          {rows.map(([k, n]) => (
            <li key={k} title={`${label(k)}: ${fmt(n)} ${unit}`}>
              <div className="mb-1 flex justify-between gap-3 text-sm">
                <span className="truncate text-slate-200">{label(k)}</span>
                <span className="shrink-0 tabular-nums text-slate-400">
                  {fmt(n)} <span className="text-xs">({Math.round((n / total) * 100)}%)</span>
                </span>
              </div>
              <div className="h-1.5 rounded-full bg-white/5">
                <div className="h-1.5 rounded-full" style={{ width: `${(n / max) * 100}%`, background: PV_COLOR }} />
              </div>
            </li>
          ))}
        </ul>
      )}
    </div>
  )
}

function downloadCsv(s: Stats) {
  const q = (v: string | number) => `"${String(v).replace(/"/g, '""')}"`
  const lines = [['วันที่', 'เข้าชม (ครั้ง)', 'ผู้เข้าชม (คน)', 'การใช้งาน'].map(q).join(',')]
  for (const r of s.series) lines.push([r.date, r.pv, r.uv, r.ev].map(q).join(','))
  const sections: [string, Record<string, number>][] = [
    ['หน้า', s.lists.paths], ['ช่องทาง', s.lists.sources], ['การใช้งาน', s.lists.events], ['สินค้าที่คลิก', s.lists.shop],
    ['อุปกรณ์', s.lists.devices], ['เบราว์เซอร์', s.lists.browsers], ['ระบบปฏิบัติการ', s.lists.os],
  ]
  for (const [name, m] of sections) {
    lines.push('', [name, 'จำนวน'].map(q).join(','))
    for (const [k, n] of Object.entries(m)) lines.push([name === 'การใช้งาน' ? EVENT_LABEL[k] || k : k, n].map(q).join(','))
  }
  const blob = new Blob(['﻿' + lines.join('\n')], { type: 'text/csv;charset=utf-8' })
  const a = document.createElement('a')
  a.href = URL.createObjectURL(blob)
  a.download = `jattoe-stats-${s.today}-${s.days}d.csv`
  a.click()
  URL.revokeObjectURL(a.href)
}
