import { tr, trx } from '../../i18n'
import type { ReactNode } from 'react'
import { Gamepad2, Moon, Sun } from 'lucide-react'
import { useDesigner } from '../../store/designerStore'
import { DEFAULT_ROOM, FLOOR_STYLES, LIGHT_PRESETS, WALL_COLORS } from '../../lib/room'
import { useQuality, type Quality } from '../../store/qualityStore'
import type { LightPreset } from '../../types'

/** Ready-made room sizes (metres) so a big room is one tap away. */
const ROOM_SIZES: { label: string; w: number; d: number; h: number }[] = [
  { label: tr('คอนโด 3×4'), w: 3, d: 4, h: 2.6 },
  { label: tr('ห้องนอน 4×4'), w: 4, d: 4, h: 2.7 },
  { label: tr('ห้องทำงาน 5×4'), w: 5, d: 4, h: 2.8 },
  { label: tr('ลอฟต์ 7×6'), w: 7, d: 6, h: 3.4 },
  { label: tr('ห้องโถง 9×8'), w: 9, d: 8, h: 3.6 },
]

const LIGHT_ICONS: Record<LightPreset, ReactNode> = {
  day: <Sun className="h-4 w-4" />,
  night: <Moon className="h-4 w-4" />,
  gaming: <Gamepad2 className="h-4 w-4" />,
}

const QUALITIES: { id: Quality; label: string }[] = [
  { id: 'auto', label: tr('อัตโนมัติ') },
  { id: 'high', label: tr('ละเอียดสูง') },
  { id: 'low', label: tr('ต่ำ (ลื่น)') },
]

function Slider({ label, value, min, max, step, onChange }: { label: string; value: number; min: number; max: number; step: number; onChange: (v: number) => void }) {
  return (
    <label className="block">
      <span className="mb-1 flex justify-between text-xs text-slate-400">
        <span>{label}</span>
        <span className="font-medium text-slate-200">{tr('{0} ม.', value.toFixed(1))}</span>
      </span>
      <input type="range" min={min} max={max} step={step} value={value} onChange={(e) => onChange(+e.target.value)} className="w-full accent-primary" />
    </label>
  )
}

function Swatches({ colors, value, onChange, label }: { colors: string[]; value: string; onChange: (c: string) => void; label: string }) {
  return (
    <div className="flex flex-wrap items-center gap-1.5">
      {colors.map((c) => (
        <button
          key={c}
          onClick={() => onChange(c)}
          className={`h-7 w-7 rounded-lg border transition hover:scale-110 ${value.toLowerCase() === c ? 'border-white ring-2 ring-primary' : 'border-white/20'}`}
          style={{ background: c }}
          aria-label={`${label} ${c}`}
        />
      ))}
      <label className="relative h-7 w-7 cursor-pointer overflow-hidden rounded-lg border border-dashed border-white/30" title={tr('เลือกสีเอง')}>
        <input type="color" value={value} onChange={(e) => onChange(e.target.value)} className="absolute inset-0 h-full w-full cursor-pointer opacity-0" aria-label={tr('{0} (เลือกเอง)', label)} />
        <span className="grid h-full w-full place-items-center text-xs text-slate-400">+</span>
      </label>
    </div>
  )
}

/** Room shell (size, wall colour, floor) and lighting preset. */
export default function RoomPanel() {
  const room = useDesigner((s) => s.room)
  const setRoom = useDesigner((s) => s.setRoom)
  const { mode, setMode } = useQuality()

  return (
    <div className="scrollbar-thin h-full space-y-5 overflow-y-auto p-4">
      <section>
        <h3 className="mb-2 text-xs font-semibold text-slate-300">{tr('บรรยากาศแสง')}</h3>
        <div className="grid grid-cols-3 gap-1.5">
          {LIGHT_PRESETS.map((l) => (
            <button
              key={l.id}
              onClick={() => setRoom({ light: l.id })}
              aria-pressed={room.light === l.id}
              className={`flex flex-col items-center gap-1 rounded-xl border px-1 py-2 text-xs transition ${room.light === l.id ? 'border-primary/60 bg-primary/15 text-white' : 'border-white/10 text-slate-400 hover:bg-white/5 hover:text-white'}`}
            >
              {LIGHT_ICONS[l.id]}
              {tr(l.label)}
            </button>
          ))}
        </div>
        <p className="mt-1.5 text-xs text-slate-400">{tr('กลางคืนและ RGB จะเห็นแสงโคมไฟ จอ และไฟ LED ชัดขึ้น · ปุ่มพระอาทิตย์/พระจันทร์ด้านบนเปลี่ยนแค่สีเว็บและฉากหลัง')}</p>
      </section>

      <section>
        <h3 className="mb-2 text-xs font-semibold text-slate-300">{tr('คุณภาพภาพ 3D')}</h3>
        <div className="grid grid-cols-3 gap-1.5">
          {QUALITIES.map((q) => (
            <button
              key={q.id}
              onClick={() => setMode(q.id)}
              aria-pressed={mode === q.id}
              className={`rounded-xl border px-1 py-2.5 text-xs transition ${mode === q.id ? 'border-primary/60 bg-primary/15 text-white' : 'border-white/10 text-slate-400 hover:bg-white/5 hover:text-white'}`}
            >
              {q.label}
            </button>
          ))}
        </div>
        <p className="mt-1.5 text-xs text-slate-400">{tr('ถ้าเครื่องกระตุกให้เลือก “ต่ำ” ระบบจำค่านี้ไว้ในเครื่องนี้')}</p>
      </section>

      <section className="flex items-center justify-between rounded-xl border border-white/10 bg-white/[0.03] p-3">
        <div>
          <div className="text-sm font-medium">{tr('แสดงห้อง')}</div>
          <div className="text-xs text-slate-400">{tr('พื้นและผนัง 4 ด้านรอบโต๊ะ')}</div>
        </div>
        <button
          role="switch"
          aria-checked={room.enabled}
          aria-label={tr('แสดงห้อง')}
          onClick={() => setRoom({ enabled: !room.enabled })}
          className={`relative h-6 w-11 shrink-0 rounded-full transition ${room.enabled ? 'bg-primary' : 'bg-white/15'}`}
        >
          <span className={`absolute top-0.5 h-5 w-5 rounded-full bg-white transition-all ${room.enabled ? 'left-[22px]' : 'left-0.5'}`} />
        </button>
      </section>

      {room.enabled && (
        <>
          <section className="space-y-3">
            <h3 className="text-xs font-semibold text-slate-300">{tr('ขนาดห้อง')}</h3>
            <div className="flex flex-wrap gap-1.5">
              {ROOM_SIZES.map((z) => {
                const on = room.w === z.w && room.d === z.d
                return (
                  <button key={z.label} onClick={() => setRoom({ w: z.w, d: z.d, h: z.h })} aria-pressed={on} className={`rounded-full border px-2.5 py-1 text-xs transition ${on ? 'border-primary/60 bg-primary/15 text-white' : 'border-white/10 text-slate-400 hover:bg-white/5 hover:text-white'}`}>
                    {tr(z.label)}
                  </button>
                )
              })}
            </div>
            <Slider label={tr('กว้าง')} value={room.w} min={2.5} max={10} step={0.1} onChange={(w) => setRoom({ w })} />
            <Slider label={tr('ลึก')} value={room.d} min={2.5} max={10} step={0.1} onChange={(d) => setRoom({ d })} />
            <Slider label={tr('สูง (เพดาน)')} value={room.h} min={2.3} max={4} step={0.1} onChange={(h) => setRoom({ h })} />
          </section>

          <section>
            <h3 className="mb-2 text-xs font-semibold text-slate-300">{tr('สีผนัง')}</h3>
            <Swatches colors={WALL_COLORS} value={room.wallColor} onChange={(wallColor) => setRoom({ wallColor })} label={tr('สีผนัง')} />
          </section>

          <section>
            <h3 className="mb-2 text-xs font-semibold text-slate-300">{tr('พื้นห้อง')}</h3>
            <div className="grid grid-cols-3 gap-1.5">
              {FLOOR_STYLES.map((f) => (
                <button
                  key={f.id}
                  onClick={() => setRoom({ floor: f.id, floorColor: f.color })}
                  className={`rounded-xl border px-1 py-2 text-xs transition ${room.floor === f.id ? 'border-primary/60 bg-primary/15 text-white' : 'border-white/10 text-slate-400 hover:bg-white/5 hover:text-white'}`}
                >
                  <span className="mx-auto mb-1 block h-4 w-8 rounded" style={{ background: f.color }} />
                  {tr(f.label)}
                </button>
              ))}
            </div>
            <div className="mt-2">
              <Swatches
                colors={['#a87a52', '#5a3c2a', '#c9ccd3', '#3b4054', '#7d8088', '#e8e4dc']}
                value={room.floorColor}
                onChange={(floorColor) => setRoom({ floorColor })}
                label={tr('สีพื้น')}
              />
            </div>
          </section>

          <label className="flex cursor-pointer items-start gap-2 text-xs text-slate-300">
            <input type="checkbox" className="mt-0.5 accent-primary" checked={room.showAllWalls} onChange={(e) => setRoom({ showAllWalls: e.target.checked })} />
            <span>
              {tr('แสดงผนังทุกด้าน')}
              <span className="block text-xs text-slate-400">{tr('ปกติผนังด้านที่หันเข้าหากล้องจะโปร่งใส เพื่อให้มองเห็นภายในห้อง')}</span>
            </span>
          </label>

          <button className="btn-ghost w-full py-1.5 text-xs" onClick={() => setRoom({ ...DEFAULT_ROOM })}>{tr('คืนค่าห้องเริ่มต้น')}</button>
        </>
      )}

      <p className="rounded-xl border border-white/10 bg-white/[0.03] p-3 text-xs text-slate-400">
        {trx('เพิ่มเตียง โซฟา ชั้นหนังสือ พรม โปสเตอร์ หน้าต่าง ผ้าม่าน และไฟตกแต่งได้จากหมวด {0} ในแผงซ้าย ของติดผนังลากเลื่อนไปตามผนังได้', <b className="text-slate-200">“{tr('ตกแต่งห้อง')}”</b>)}
      </p>
    </div>
  )
}
