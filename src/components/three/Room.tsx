import { useMemo } from 'react'
import * as THREE from 'three'
import type { FloorStyle, RoomSettings } from '../../types'
import { roomBounds } from '../../lib/room'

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

/** Floor, four walls and baseboards. Walls are one-sided, so a wall between the camera and the room is see-through. */
export function Room({ room }: { room: RoomSettings }) {
  const b = roomBounds(room)
  const cx = (b.minX + b.maxX) / 2
  const cz = (b.minZ + b.maxZ) / 2
  const tex = useMemo(() => {
    const t = floorTexture(room.floor, room.floorColor).clone()
    t.repeat.set(room.w, room.d)
    t.needsUpdate = true
    return t
  }, [room.floor, room.floorColor, room.w, room.d])
  const side = room.showAllWalls ? THREE.DoubleSide : THREE.FrontSide
  const trim = new THREE.Color(room.wallColor).getHSL({ h: 0, s: 0, l: 0 }).l > 0.5 ? '#f4f2ee' : '#14161f'
  const walls: { p: [number, number, number]; ry: number; len: number }[] = [
    { p: [cx, room.h / 2, b.minZ], ry: 0, len: room.w },
    { p: [cx, room.h / 2, b.maxZ], ry: Math.PI, len: room.w },
    { p: [b.minX, room.h / 2, cz], ry: Math.PI / 2, len: room.d },
    { p: [b.maxX, room.h / 2, cz], ry: -Math.PI / 2, len: room.d },
  ]
  return (
    <group>
      <mesh rotation={[-Math.PI / 2, 0, 0]} position={[cx, 0.001, cz]} receiveShadow raycast={() => null}>
        <planeGeometry args={[room.w, room.d]} />
        <meshStandardMaterial map={tex} roughness={room.floor === 'tile' ? 0.35 : room.floor === 'carpet' ? 1 : 0.7} metalness={0} />
      </mesh>
      {walls.map((w, i) => (
        <group key={i} position={w.p} rotation={[0, w.ry, 0]}>
          <mesh receiveShadow raycast={() => null}>
            <planeGeometry args={[w.len, room.h]} />
            <meshStandardMaterial color={room.wallColor} roughness={0.92} metalness={0} side={side} />
          </mesh>
          {/* baseboard */}
          <mesh position={[0, -room.h / 2 + 0.05, 0.012]} raycast={() => null}>
            <planeGeometry args={[w.len, 0.1]} />
            <meshStandardMaterial color={trim} roughness={0.5} side={side} />
          </mesh>
        </group>
      ))}
    </group>
  )
}
