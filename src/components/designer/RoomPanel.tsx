import type { ReactNode } from 'react'
import { Gamepad2, Moon, Sun } from 'lucide-react'
import { useDesigner } from '../../store/designerStore'
import { DEFAULT_ROOM, FLOOR_STYLES, LIGHT_PRESETS, WALL_COLORS } from '../../lib/room'
import type { LightPreset } from '../../types'

const LIGHT_ICONS: Record<LightPreset, ReactNode> = {
  day: <Sun className="h-4 w-4" />,
  night: <Moon className="h-4 w-4" />,
  gaming: <Gamepad2 className="h-4 w-4" />,
}

function Slider({ label, value, min, max, step, onChange }: { label: string; value: number; min: number; max: number; step: number; onChange: (v: number) => void }) {
  return (
    <label className="block">
      <span className="mb-1 flex justify-between text-[11px] text-slate-400">
        <span>{label}</span>
        <span className="font-medium text-slate-200">{value.toFixed(1)} ม.</span>
      </span>
      <input type="range" min={min} max={max} step={step} value={value} onChange={(e) => onChange(+e.target.value)} className="w-full accent-[#2f7bff]" />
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
      <label className="relative h-7 w-7 cursor-pointer overflow-hidden rounded-lg border border-dashed border-white/30" title="เลือกสีเอง">
        <input type="color" value={value} onChange={(e) => onChange(e.target.value)} className="absolute inset-0 h-full w-full cursor-pointer opacity-0" aria-label={`${label} (เลือกเอง)`} />
        <span className="grid h-full w-full place-items-center text-xs text-slate-400">+</span>
      </label>
    </div>
  )
}

/** Room shell (size, wall colour, floor) and lighting preset. */
export default function RoomPanel() {
  const room = useDesigner((s) => s.room)
  const setRoom = useDesigner((s) => s.setRoom)

  return (
    <div className="scrollbar-thin h-full space-y-5 overflow-y-auto p-4">
      <section>
        <h3 className="mb-2 text-xs font-semibold text-slate-300">บรรยากาศแสง</h3>
        <div className="grid grid-cols-3 gap-1.5">
          {LIGHT_PRESETS.map((l) => (
            <button
              key={l.id}
              onClick={() => setRoom({ light: l.id })}
              className={`flex flex-col items-center gap-1 rounded-xl border px-1 py-2 text-[11px] transition ${room.light === l.id ? 'border-primary/60 bg-primary/15 text-white' : 'border-white/10 text-slate-400 hover:bg-white/5 hover:text-white'}`}
            >
              {LIGHT_ICONS[l.id]}
              {l.label}
            </button>
          ))}
        </div>
        <p className="mt-1.5 text-[11px] text-slate-500">โหมดกลางคืนและ RGB จะเห็นแสงจากโคมไฟ ไฟเส้น LED และป้ายนีออนชัดขึ้น</p>
      </section>

      <section className="flex items-center justify-between rounded-xl border border-white/10 bg-white/[0.03] p-3">
        <div>
          <div className="text-sm font-medium">แสดงห้อง</div>
          <div className="text-[11px] text-slate-400">พื้นและผนัง 4 ด้านรอบโต๊ะ</div>
        </div>
        <button
          role="switch"
          aria-checked={room.enabled}
          aria-label="แสดงห้อง"
          onClick={() => setRoom({ enabled: !room.enabled })}
          className={`relative h-6 w-11 rounded-full transition ${room.enabled ? 'bg-primary' : 'bg-white/15'}`}
        >
          <span className={`absolute top-0.5 h-5 w-5 rounded-full bg-white transition-all ${room.enabled ? 'left-[22px]' : 'left-0.5'}`} />
        </button>
      </section>

      {room.enabled && (
        <>
          <section className="space-y-3">
            <h3 className="text-xs font-semibold text-slate-300">ขนาดห้อง</h3>
            <Slider label="กว้าง" value={room.w} min={2.5} max={8} step={0.1} onChange={(w) => setRoom({ w })} />
            <Slider label="ลึก" value={room.d} min={2.5} max={8} step={0.1} onChange={(d) => setRoom({ d })} />
            <Slider label="สูง (เพดาน)" value={room.h} min={2.3} max={3.6} step={0.1} onChange={(h) => setRoom({ h })} />
          </section>

          <section>
            <h3 className="mb-2 text-xs font-semibold text-slate-300">สีผนัง</h3>
            <Swatches colors={WALL_COLORS} value={room.wallColor} onChange={(wallColor) => setRoom({ wallColor })} label="สีผนัง" />
          </section>

          <section>
            <h3 className="mb-2 text-xs font-semibold text-slate-300">พื้นห้อง</h3>
            <div className="grid grid-cols-3 gap-1.5">
              {FLOOR_STYLES.map((f) => (
                <button
                  key={f.id}
                  onClick={() => setRoom({ floor: f.id, floorColor: f.color })}
                  className={`rounded-xl border px-1 py-2 text-[11px] transition ${room.floor === f.id ? 'border-primary/60 bg-primary/15 text-white' : 'border-white/10 text-slate-400 hover:bg-white/5 hover:text-white'}`}
                >
                  <span className="mx-auto mb-1 block h-4 w-8 rounded" style={{ background: f.color }} />
                  {f.label}
                </button>
              ))}
            </div>
            <div className="mt-2">
              <Swatches
                colors={['#a87a52', '#5a3c2a', '#c9ccd3', '#3b4054', '#7d8088', '#e8e4dc']}
                value={room.floorColor}
                onChange={(floorColor) => setRoom({ floorColor })}
                label="สีพื้น"
              />
            </div>
          </section>

          <label className="flex cursor-pointer items-start gap-2 text-xs text-slate-300">
            <input type="checkbox" className="mt-0.5 accent-[#2f7bff]" checked={room.showAllWalls} onChange={(e) => setRoom({ showAllWalls: e.target.checked })} />
            <span>
              แสดงผนังทุกด้าน
              <span className="block text-[11px] text-slate-500">ปกติผนังด้านที่หันเข้าหากล้องจะโปร่งใส เพื่อให้มองเห็นภายในห้อง</span>
            </span>
          </label>

          <button className="btn-ghost w-full py-1.5 text-xs" onClick={() => setRoom({ ...DEFAULT_ROOM })}>คืนค่าห้องเริ่มต้น</button>
        </>
      )}

      <p className="rounded-xl border border-white/10 bg-white/[0.03] p-3 text-[11px] text-slate-400">
        เพิ่มเตียง โซฟา ชั้นหนังสือ พรม โปสเตอร์ หน้าต่าง ผ้าม่าน และไฟตกแต่งได้จากหมวด <b className="text-slate-200">“ตกแต่งห้อง”</b> ในแผงซ้าย ของติดผนังลากเลื่อนไปตามผนังได้
      </p>
    </div>
  )
}
