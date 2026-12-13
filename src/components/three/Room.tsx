import { useFrame } from '@react-three/fiber'
import { useEffect, useMemo, useRef } from 'react'
import * as THREE from 'three'
import type { ReactNode } from 'react'
import type { FloorStyle, RoomSettings, SceneItem } from '../../types'
import { isWallItem, roomBounds } from '../../lib/room'

/**
 * Wall items (windows, posters, doors…) disappear together with their wall when that wall is
 * hidden to let the camera see into the room, instead of floating in front of the view.
 */
export function WallAware({ item, room, keep, children }: { item: SceneItem; room?: RoomSettings; keep?: boolean; children: ReactNode }) {
  const ref = useRef<THREE.Group>(null)
  const active = !!room?.enabled && !room.showAllWalls && isWallItem(item)
  useFrame(({ camera }) => {
    const g = ref.current
    if (!g) return
    if (!active || keep) {
      g.visible = true
      return
    }
    const r = item.rotation[1]
    g.visible = (camera.position.x - item.position[0]) * Math.sin(r) + (camera.position.z - item.position[2]) * Math.cos(r) > 0
  })
  return <group ref={ref}>{children}</group>
}

const floorCache = new Map<string, THREE.CanvasTexture>()

/** Floor texture drawn on a canvas: one 1 m × 1 m tile, repeated across the floor. */
function floorTexture(style: FloorStyle, color: string) {
  const key = `${style}-${color}`
  const hit = floorCache.get(key)
  if (hit) return hit
  const S = 512
  const cv = document.createElement('canvas')
  cv.width = S
  cv.height = S
  const g = cv.getContext('2d')!
  const base = new THREE.Color(color)
  const tint = (k: number) => '#' + base.clone().multiplyScalar(k).getHexString()
  let seed = 7
  const rnd = () => ((seed = (seed * 16807) % 2147483647) / 2147483647)
  g.fillStyle = color
  g.fillRect(0, 0, S, S)

  if (style === 'wood' || style === 'darkwood') {
    const rows = 6
    const rh = S / rows
    for (let r = 0; r < rows; r++) {
      const offset = (r % 2) * S * 0.5 + rnd() * S * 0.2
      for (let k = -1; k < 2; k++) {
        const x = offset + k * S * 0.75
        g.fillStyle = tint(0.85 + rnd() * 0.3)
        g.fillRect(x, r * rh, S * 0.75, rh)
        // grain
        for (let i = 0; i < 10; i++) {
          g.strokeStyle = `rgba(0,0,0,${0.04 + rnd() * 0.06})`
          g.lineWidth = 1 + rnd() * 1.5
          g.beginPath()
          const y = r * rh + rnd() * rh
          g.moveTo(x, y)
          g.bezierCurveTo(x + S * 0.25, y + (rnd() - 0.5) * 8, x + S * 0.5, y + (rnd() - 0.5) * 8, x + S * 0.75, y)
          g.stroke()
        }
        g.fillStyle = 'rgba(0,0,0,.35)'
        g.fillRect(x, r * rh, 2, rh)
      }
      g.fillStyle = 'rgba(0,0,0,.4)'
      g.fillRect(0, r * rh, S, 2)
    }
  } else if (style === 'tile') {
    const n = 2
    const t = S / n
    for (let i = 0; i < n; i++)
      for (let j = 0; j < n; j++) {
        g.fillStyle = tint(0.94 + rnd() * 0.1)
        g.fillRect(i * t + 3, j * t + 3, t - 6, t - 6)
      }
    g.strokeStyle = tint(0.6)
    g.lineWidth = 6
    for (let i = 0; i <= n; i++) {
      g.beginPath()
      g.moveTo(i * t, 0)
      g.lineTo(i * t, S)
      g.moveTo(0, i * t)
      g.lineTo(S, i * t)
      g.stroke()
    }
  } else {
    // carpet / concrete: fine noise + soft blotches
    const img = g.getImageData(0, 0, S, S)
    const amp = style === 'carpet' ? 34 : 18
    for (let i = 0; i < img.data.length; i += 4) {
      const n = (rnd() - 0.5) * amp
      img.data[i] += n
      img.data[i + 1] += n
      img.data[i + 2] += n
    }
    g.putImageData(img, 0, 0)
    if (style === 'concrete')
      for (let i = 0; i < 14; i++) {
        const x = rnd() * S
        const y = rnd() * S
        const r = 30 + rnd() * 90
        const rg = g.createRadialGradient(x, y, 0, x, y, r)
        rg.addColorStop(0, `rgba(0,0,0,${0.05 + rnd() * 0.07})`)
        rg.addColorStop(1, 'rgba(0,0,0,0)')
        g.fillStyle = rg
        g.fillRect(0, 0, S, S)
      }
  }
  const tex = new THREE.CanvasTexture(cv)
  tex.colorSpace = THREE.SRGBColorSpace
  tex.wrapS = tex.wrapT = THREE.RepeatWrapping
  tex.anisotropy = 8
  floorCache.set(key, tex)
  return tex
}

const WALL_T = 0.1
/** Height of the base the room model stands on (the studio floor is this far below y = 0). */
export const PLINTH_H = 0.14
const CAP = '#f3f0ea'
const _v = new THREE.Vector3()

/**
 * Floor and four thick walls with a light top edge, like a cut-away architect's model.
 * Walls between the camera and the room hide themselves (unless "show all walls" is on).
 */
type Hole = { x: number; y: number; w: number; h: number }

/** Wall slab (local: x along the wall, y up from its centre, thickness towards -z) with window holes. */
function wallGeometry(len: number, h: number, holes: Hole[]) {
  const sh = new THREE.Shape()
  const L = len / 2 + WALL_T
  sh.moveTo(-L, -h / 2)
  sh.lineTo(L, -h / 2)
  sh.lineTo(L, h / 2)
  sh.lineTo(-L, h / 2)
  sh.closePath()
  for (const o of holes) {
    const x0 = Math.max(-len / 2 + 0.02, o.x - o.w / 2)
    const x1 = Math.min(len / 2 - 0.02, o.x + o.w / 2)
    const y0 = Math.max(-h / 2 + 0.02, o.y - o.h / 2)
    const y1 = Math.min(h / 2 - 0.02, o.y + o.h / 2)
    if (x1 - x0 < 0.05 || y1 - y0 < 0.05) continue
    const p = new THREE.Path()
    p.moveTo(x0, y0)
    p.lineTo(x0, y1)
    p.lineTo(x1, y1)
    p.lineTo(x1, y0)
    p.closePath()
    sh.holes.push(p)
  }
  const g = new THREE.ExtrudeGeometry(sh, { depth: WALL_T, bevelEnabled: false })
  g.translate(0, 0, -WALL_T)
  return g
}

export function Room({ room, items = [] }: { room: RoomSettings; items?: SceneItem[] }) {
  const b = roomBounds(room)
  const cx = (b.minX + b.maxX) / 2
  const cz = (b.minZ + b.maxZ) / 2
  const tex = useMemo(() => {
    const t = floorTexture(room.floor, room.floorColor).clone()
    t.repeat.set(room.w, room.d)
    t.needsUpdate = true
    return t
  }, [room.floor, room.floorColor, room.w, room.d])
  const trim = new THREE.Color(room.wallColor).getHSL({ h: 0, s: 0, l: 0 }).l > 0.5 ? '#f4f2ee' : '#14161f'
  const walls: { p: [number, number, number]; ry: number; len: number }[] = [
    { p: [cx, room.h / 2, b.minZ], ry: 0, len: room.w },
    { p: [cx, room.h / 2, b.maxZ], ry: Math.PI, len: room.w },
    { p: [b.minX, room.h / 2, cz], ry: Math.PI / 2, len: room.d },
    { p: [b.maxX, room.h / 2, cz], ry: -Math.PI / 2, len: room.d },
  ]
  // Windows cut real openings in the wall they hang on.
  const winKey = items
    .filter((i) => i.kind === 'window')
    .map((i) => `${i.position.join(',')}|${i.rotation[1]}|${i.size.w}x${i.size.h}|${i.scale.join(',')}`)
    .join(';')
  const geos = useMemo(() => {
    const wins = items.filter((i) => i.kind === 'window')
    return walls.map((w) => {
      const n = [Math.sin(w.ry), Math.cos(w.ry)]
      const right = [Math.cos(w.ry), -Math.sin(w.ry)]
      const holes: Hole[] = []
      for (const i of wins) {
        const dx = i.position[0] - w.p[0]
        const dz = i.position[2] - w.p[2]
        if (Math.abs(dx * n[0] + dz * n[1]) > 0.35) continue
        const ww = (i.size.w / 100) * i.scale[0]
        const hh = (i.size.h / 100) * i.scale[1]
        holes.push({ x: dx * right[0] + dz * right[1], y: i.position[1] + hh / 2 - room.h / 2, w: ww - 0.06, h: hh - 0.06 })
      }
      return wallGeometry(w.len, room.h, holes)
    })
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [winKey, room.w, room.d, room.h])
  useEffect(() => () => geos.forEach((g) => g.dispose()), [geos])
  const refs = useRef<(THREE.Group | null)[]>([])
  useFrame(({ camera }) => {
    walls.forEach((w, i) => {
      const g = refs.current[i]
      if (!g) return
      // Inward normal of this wall; the camera must be on the room side to see it.
      _v.set(camera.position.x - w.p[0], 0, camera.position.z - w.p[2])
      g.visible = room.showAllWalls || _v.x * Math.sin(w.ry) + _v.z * Math.cos(w.ry) > 0
    })
  })
  return (
    <group>
      <mesh rotation={[-Math.PI / 2, 0, 0]} position={[cx, 0.001, cz]} receiveShadow raycast={() => null}>
        <planeGeometry args={[room.w, room.d]} />
        <meshStandardMaterial map={tex} roughness={room.floor === 'tile' ? 0.35 : room.floor === 'carpet' ? 1 : 0.7} metalness={0} />
      </mesh>
      {/* base: the room stands on a light slab like an architect's model */}
      {<mesh position={[cx, -PLINTH_H / 2 - 0.0005, cz]} castShadow receiveShadow raycast={() => null}>
        <boxGeometry args={[room.w + WALL_T * 2 + 0.16, PLINTH_H, room.d + WALL_T * 2 + 0.16]} />
        <meshStandardMaterial color={CAP} roughness={0.75} metalness={0} />
      </mesh>}
      {walls.map((w, i) => (
        <group key={i} ref={(g) => {
          refs.current[i] = g
        }} position={w.p} rotation={[0, w.ry, 0]}>
          {/* wall body, thickness grows outwards */}
          <mesh geometry={geos[i]} castShadow receiveShadow raycast={() => null}>
            <meshStandardMaterial color={room.wallColor} roughness={0.92} metalness={0} />
          </mesh>
          {/* light top edge */}
          <mesh position={[0, room.h / 2 + 0.004, -WALL_T / 2]} raycast={() => null}>
            <boxGeometry args={[w.len + WALL_T * 2, 0.008, WALL_T + 0.002]} />
            <meshStandardMaterial color={CAP} roughness={0.6} metalness={0} />
          </mesh>
          {/* baseboard */}
          <mesh position={[0, -room.h / 2 + 0.05, 0.006]} raycast={() => null}>
            <boxGeometry args={[w.len, 0.1, 0.012]} />
            <meshStandardMaterial color={trim} roughness={0.5} />
          </mesh>
        </group>
      ))}
    </group>
  )
}
