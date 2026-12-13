import { useEffect, useMemo, useState } from 'react'
import type { RoomSettings, SceneItem } from '../../types'
import { roomBounds } from '../../lib/room'
import { shotKey, useSetupShots } from '../../store/setupShotStore'
import { useInView } from './Reveal'
import { staticShotUrl } from '../../data/setupShots'

let webgl: boolean | null = null
function hasWebGL() {
  if (webgl === null) {
    try {
      const c = document.createElement('canvas')
      webgl = !!(c.getContext('webgl2') || c.getContext('webgl'))
    } catch {
      webgl = false
    }
  }
  return webgl
}

/**
 * Card preview of a setup. Sample rooms use a picture rendered ahead of time (data/setupShots),
 * shown at once. Anything else gets a real 3D render (made once by SetupShotRenderer when the
 * card scrolls into view) that fades in over a flat top-down plan; without WebGL the plan stays.
 * `priority` loads the picture first (for the hero image at the top of a page).
 */
export function SetupPreview({ items, room, className = 'h-44', priority }: { items: SceneItem[]; room?: RoomSettings; className?: string; priority?: boolean }) {
  const key = useMemo(() => shotKey(items, room), [items, room])
  const [preFailed, setPreFailed] = useState(false)
  const pre = preFailed ? undefined : staticShotUrl(key)
  const live = useSetupShots((s) => s.map[key])
  const url = pre ?? live
  const failed = useSetupShots((s) => s.failed)
  const { ref, inView } = useInView<HTMLDivElement>({ rootMargin: '200px 0px' })
  const [loaded, setLoaded] = useState(false)

  useEffect(() => {
    if (pre || !inView || live) return
    if (!hasWebGL()) return useSetupShots.getState().fail()
    useSetupShots.getState().request({ key, items, room })
  }, [pre, inView, live, key, items, room])

  return (
    <div ref={ref} className={`${className} setup-stage relative overflow-hidden rounded-xl`}>
      {!pre && <FlatPlan items={items} room={room} hidden={loaded} />}
      {url && (
        <img
          src={url}
          alt=""
          width={960}
          height={600}
          loading={priority ? 'eager' : 'lazy'}
          fetchPriority={priority ? 'high' : 'auto'}
          decoding="async"
          draggable={false}
          onLoad={() => setLoaded(true)}
          onError={() => pre && setPreFailed(true)}
          className={`absolute inset-0 h-full w-full object-contain transition ${pre ? 'duration-300' : 'duration-700'} ease-out motion-reduce:transition-none ${loaded ? 'scale-100 opacity-100' : 'scale-[1.04] opacity-0'}`}
        />
      )}
      {((!url && inView && !failed) || (pre && !loaded)) && <span className="setup-shimmer pointer-events-none absolute inset-0" aria-hidden />}
    </div>
  )
}

/** Top-down plan drawn as SVG: the placeholder while the 3D shot is made. */
function FlatPlan({ items, room, hidden }: { items: SceneItem[]; room?: RoomSettings; hidden: boolean }) {
  const rb = room?.enabled ? roomBounds(room) : null
  const sorted = [...items].sort((a, b) => a.position[1] + a.size.h / 200 - (b.position[1] + b.size.h / 200))
  const view = 2.2 // metres shown across
  return (
    <div className={`absolute inset-0 transition-opacity duration-500 ${hidden ? 'opacity-0' : 'opacity-60'}`}>
      <svg viewBox={rb ? `${rb.minX - 0.15} ${rb.minZ - 0.15} ${rb.maxX - rb.minX + 0.3} ${rb.maxZ - rb.minZ + 0.3}` : '-1.15 -0.75 2.3 1.65'} className="h-full w-full" preserveAspectRatio="xMidYMid meet" aria-hidden>
        <defs>
          <pattern id="grid" width="0.1" height="0.1" patternUnits="userSpaceOnUse">
            <path d="M0.1 0H0V0.1" fill="none" stroke="rgba(255,255,255,.07)" strokeWidth="0.004" />
          </pattern>
        </defs>
        <rect x={-view} y={-view} width={view * 2} height={view * 2} fill="url(#grid)" />
        {rb && (
          <rect x={rb.minX} y={rb.minZ} width={rb.maxX - rb.minX} height={rb.maxZ - rb.minZ} fill={room!.floorColor} fillOpacity={0.18} stroke="#ff8a3d" strokeOpacity={0.55} strokeWidth={0.05} />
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
                  stroke={i.category === 'monitor' ? '#ff8a3d' : 'rgba(255,255,255,.3)'}
                  strokeWidth={i.category === 'monitor' ? 0.012 : 0.006}
                />
              )}
            </g>
          )
        })}
      </svg>
    </div>
  )
}
