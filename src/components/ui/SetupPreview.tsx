import type { RoomSettings, SceneItem } from '../../types'
import { roomBounds } from '../../lib/room'

/**
 * Lightweight top-down preview of a setup drawn as SVG (no WebGL), so lists of many setups
 * stay fast. Items are drawn lowest-first so things on the desk appear on top.
 */
export function SetupPreview({ items, room, className = 'h-44' }: { items: SceneItem[]; room?: RoomSettings; className?: string }) {
  const rb = room?.enabled ? roomBounds(room) : null
  const sorted = [...items].sort((a, b) => a.position[1] + a.size.h / 200 - (b.position[1] + b.size.h / 200))
  const view = 2.2 // metres shown across
  return (
    <div className={`${className} relative overflow-hidden rounded-xl bg-[radial-gradient(circle_at_50%_30%,#1a2650,#0a0e1a_70%)]`}>
      <svg viewBox={rb ? `${rb.minX - 0.15} ${rb.minZ - 0.15} ${rb.maxX - rb.minX + 0.3} ${rb.maxZ - rb.minZ + 0.3}` : '-1.15 -0.75 2.3 1.65'} className="h-full w-full" preserveAspectRatio="xMidYMid meet" aria-hidden>
        <defs>
          <pattern id="grid" width="0.1" height="0.1" patternUnits="userSpaceOnUse">
            <path d="M0.1 0H0V0.1" fill="none" stroke="rgba(91,155,255,.12)" strokeWidth="0.004" />
          </pattern>
        </defs>
        <rect x={-view} y={-view} width={view * 2} height={view * 2} fill="url(#grid)" />
        {rb && (
          <rect x={rb.minX} y={rb.minZ} width={rb.maxX - rb.minX} height={rb.maxZ - rb.minZ} fill={room!.floorColor} fillOpacity={0.18} stroke="#7aa2ff" strokeOpacity={0.55} strokeWidth={0.05} />
        )}
        {sorted.map((i) => {
          const w = (i.size.w / 100) * i.scale[0]
          const d = (i.size.d / 100) * i.scale[2]
          const round = i.kind === 'mouse' || i.kind === 'plant' || i.kind === 'microphone' || i.kind === 'lamp'
          return (
            <g key={i.uid} transform={`translate(${i.position[0]} ${i.position[2]}) rotate(${(-i.rotation[1] * 180) / Math.PI})`}>
              {round ? (
                <ellipse rx={w / 2} ry={d / 2} fill={i.color} stroke="rgba(255,255,255,.35)" strokeWidth="0.006" />
              ) : (
                <rect
                  x={-w / 2}
                  y={-d / 2}
                  width={w}
                  height={d}
                  rx={i.category === 'desk' ? 0.02 : 0.01}
                  fill={i.color}
                  fillOpacity={i.category === 'desk' ? 0.85 : 1}
                  stroke={i.category === 'monitor' ? '#5b9bff' : 'rgba(255,255,255,.3)'}
                  strokeWidth={i.category === 'monitor' ? 0.012 : 0.006}
                />
              )}
            </g>
          )
        })}
      </svg>
      <span className="absolute left-2 top-2 rounded-md bg-black/40 px-1.5 py-0.5 text-[10px] text-slate-300 backdrop-blur">มุมมองด้านบน</span>
    </div>
  )
}
