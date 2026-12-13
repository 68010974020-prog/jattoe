/**
 * Detailed building blocks for the PC part models: curved-blade fans, heatsink fin stacks,
 * bent heat pipes, sleeved cables and rounded boxes. Geometry is cached and shared.
 */
import { useLayoutEffect, useMemo, useRef } from 'react'
import { RoundedBox } from '@react-three/drei'
import * as THREE from 'three'
import { braidTexture } from './pcTextures'

export type V3 = [number, number, number]

export function Mat({ c, metal = 0.2, rough = 0.55, glow, opacity, map, rmap, alpha, side }: { c: string; metal?: number; rough?: number; glow?: number; opacity?: number; map?: THREE.Texture; rmap?: THREE.Texture; alpha?: THREE.Texture; side?: THREE.Side }) {
  return (
    <meshStandardMaterial
      color={c}
      metalness={metal}
      roughness={rough}
      map={map ?? null}
      roughnessMap={rmap ?? null}
      alphaMap={alpha ?? null}
      alphaTest={alpha ? 0.5 : 0}
      side={side ?? (alpha ? THREE.DoubleSide : THREE.FrontSide)}
      emissive={glow ? c : '#000000'}
      emissiveIntensity={(glow ?? 0) * 5}
      toneMapped={!glow}
      transparent={opacity !== undefined}
      opacity={opacity ?? 1}
      depthWrite={opacity === undefined || opacity > 0.6}
    />
  )
}

/** Rounded box (radius clamped to the smallest side). */
export function R({ s, p = [0, 0, 0], r = 0.004, c, metal, rough, glow, rmap, rot }: { s: V3; p?: V3; r?: number; c: string; metal?: number; rough?: number; glow?: number; rmap?: THREE.Texture; rot?: V3 }) {
  const radius = Math.min(r, Math.min(...s) / 2 - 0.0002)
  return (
    <RoundedBox args={s} radius={Math.max(0.0002, radius)} smoothness={3} position={p} rotation={rot}>
      <Mat c={c} metal={metal} rough={rough} glow={glow} rmap={rmap} />
    </RoundedBox>
  )
}

/* ---------------------------------- Fans ---------------------------------- */

const geoCache = new Map<string, THREE.BufferGeometry>()
function cached(key: string, make: () => THREE.BufferGeometry) {
  let g = geoCache.get(key)
  if (!g) {
    g = make()
    geoCache.set(key, g)
  }
  return g
}

/** Square fan frame with the round opening, `depth` thick, centred. */
function frameGeo(size: number, depth: number) {
  return cached(`frame-${size}-${depth}`, () => {
    const h = size / 2
    const corner = size * 0.08
    const s = new THREE.Shape()
    s.moveTo(-h + corner, -h)
    s.lineTo(h - corner, -h)
    s.quadraticCurveTo(h, -h, h, -h + corner)
    s.lineTo(h, h - corner)
    s.quadraticCurveTo(h, h, h - corner, h)
    s.lineTo(-h + corner, h)
    s.quadraticCurveTo(-h, h, -h, h - corner)
    s.lineTo(-h, -h + corner)
    s.quadraticCurveTo(-h, -h, -h + corner, -h)
    const hole = new THREE.Path()
    hole.absarc(0, 0, size * 0.47, 0, Math.PI * 2, true)
    s.holes.push(hole)
    const g = new THREE.ExtrudeGeometry(s, { depth, bevelEnabled: false, curveSegments: 32 })
    g.translate(0, 0, -depth / 2)
    return g
  })
}

/** One curved blade from the hub out, radial along +x, pitched. */
function bladeGeo(size: number) {
  return cached(`blade-${size}`, () => {
    const rh = size * 0.15
    const r = size * 0.445
    const s = new THREE.Shape()
    s.moveTo(rh, -size * 0.04)
    s.quadraticCurveTo(r * 0.75, -size * 0.11, r, -size * 0.05)
    s.quadraticCurveTo(r * 1.02, size * 0.04, r * 0.92, size * 0.09)
    s.quadraticCurveTo(r * 0.6, size * 0.05, rh, size * 0.05)
    s.closePath()
    const g = new THREE.ExtrudeGeometry(s, { depth: 0.0012, bevelEnabled: false, curveSegments: 10 })
    g.translate(0, 0, -0.0006)
    g.rotateX(0.5) // blade pitch
    return g
  })
}

/** Case / cooler fan blowing along `axis`, with curved blades and an optional RGB ring. */
export function Fan3D({ size = 0.12, p = [0, 0, 0], axis = 'z', rgb, frame = '#1b1d24', depth = 0.025 }: { size?: number; p?: V3; axis?: 'x' | 'y' | 'z'; rgb?: string; frame?: string; depth?: number }) {
  const rot: V3 = axis === 'x' ? [0, Math.PI / 2, 0] : axis === 'y' ? [Math.PI / 2, 0, 0] : [0, 0, 0]
  const blades = rgb ? 9 : 7
  const bladeColor = rgb ? '#e7e9ef' : '#2a2d35'
  return (
    <group position={p} rotation={rot}>
      <mesh geometry={frameGeo(size, depth)}>
        <Mat c={frame} rough={0.6} metal={0.1} />
      </mesh>
      {/* rubber corner pads */}
      {[-1, 1].map((sx) => [-1, 1].map((sy) => (
        <mesh key={`${sx}${sy}`} position={[sx * size * 0.42, sy * size * 0.42, depth / 2 + 0.0005]}>
          <boxGeometry args={[size * 0.12, size * 0.12, 0.001]} />
          <Mat c="#0d0e11" rough={0.9} />
        </mesh>
      )))}
      {rgb && (
        <>
          <mesh position={[0, 0, depth * 0.3]}>
            <torusGeometry args={[size * 0.465, size * 0.012, 8, 48]} />
            <Mat c={rgb} glow={3} />
          </mesh>
          <mesh position={[0, 0, -depth * 0.3]}>
            <torusGeometry args={[size * 0.465, size * 0.012, 8, 48]} />
            <Mat c={rgb} glow={2} />
          </mesh>
        </>
      )}
      {/* hub with sticker */}
      <mesh rotation={[Math.PI / 2, 0, 0]}>
        <cylinderGeometry args={[size * 0.15, size * 0.15, depth * 0.55, 28]} />
        <Mat c={rgb ? '#f2f3f6' : '#22252c'} rough={0.4} />
      </mesh>
      <mesh position={[0, 0, depth * 0.28]}>
        <circleGeometry args={[size * 0.1, 24]} />
        <Mat c={rgb ? '#cbd5e1' : '#3a3e48'} rough={0.3} metal={0.4} />
      </mesh>
      {Array.from({ length: blades }, (_, i) => (
        <mesh key={i} geometry={bladeGeo(size)} rotation={[0, 0, (i / blades) * Math.PI * 2]}>
          <meshStandardMaterial color={bladeColor} roughness={0.45} transparent={!!rgb} opacity={rgb ? 0.82 : 1} side={THREE.DoubleSide} />
        </mesh>
      ))}
      {/* motor struts at the back */}
      {[0, 1, 2, 3].map((i) => (
        <mesh key={i} position={[0, 0, -depth / 2 + 0.002]} rotation={[0, 0, (i / 4) * Math.PI * 2 + Math.PI / 4]}>
          <boxGeometry args={[size * 0.92, size * 0.025, 0.003]} />
          <Mat c={frame} rough={0.6} />
        </mesh>
      ))}
    </group>
  )
}

/* ------------------------------ Fin stacks ------------------------------ */

/** `count` thin plates of `plate` size, stepping by `step` along `axis` from `p`. */
export function Fins({ count, plate, step, p = [0, 0, 0], axis = 'x', c, metal = 0.75, rough = 0.32 }: { count: number; plate: V3; step: number; p?: V3; axis?: 'x' | 'y' | 'z'; c: string; metal?: number; rough?: number }) {
  const ref = useRef<THREE.InstancedMesh>(null)
  const n = Math.max(1, Math.min(400, Math.floor(count)))
  useLayoutEffect(() => {
    const m = ref.current
    if (!m) return
    const o = new THREE.Object3D()
    for (let i = 0; i < n; i++) {
      o.position.set(axis === 'x' ? i * step : 0, axis === 'y' ? i * step : 0, axis === 'z' ? i * step : 0)
      o.updateMatrix()
      m.setMatrixAt(i, o.matrix)
    }
    m.instanceMatrix.needsUpdate = true
    m.computeBoundingSphere()
    m.computeBoundingBox()
  }, [n, step, axis])
  return (
    <instancedMesh ref={ref} args={[undefined, undefined, n]} position={p}>
      <boxGeometry args={plate} />
      <Mat c={c} metal={metal} rough={rough} />
    </instancedMesh>
  )
}

/* ------------------------------- Tubes ------------------------------- */

function useTube(points: V3[], radius: number, seg = 48) {
  const key = JSON.stringify(points) + radius
  return useMemo(() => {
    const curve = new THREE.CatmullRomCurve3(points.map((q) => new THREE.Vector3(...q)), false, 'catmullrom', 0.2)
    return new THREE.TubeGeometry(curve, seg, radius, 10, false)
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [key])
}

/** Heat pipe (copper or nickel plated). */
export function Pipe({ points, r = 0.003, nickel }: { points: V3[]; r?: number; nickel?: boolean }) {
  const geo = useTube(points, r, 40)
  return (
    <mesh geometry={geo}>
      <Mat c={nickel ? '#d7dbe0' : '#c07a45'} metal={0.9} rough={0.22} />
    </mesh>
  )
}

/** Sleeved (braided) power cable, or a rubber AIO tube when `plain`. */
export function Cable({ points, r = 0.006, color = '#1a1b20', plain }: { points: V3[]; r?: number; color?: string; plain?: boolean }) {
  const geo = useTube(points, r, 64)
  const tex = plain ? undefined : braidTexture(color)
  return (
    <mesh geometry={geo}>
      <Mat c={plain ? color : '#ffffff'} map={tex} rough={plain ? 0.55 : 0.7} metal={0.05} />
    </mesh>
  )
}
