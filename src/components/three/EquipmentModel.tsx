import { isOwnImage } from '../../lib/imageStore'
import { createContext, lazy, memo, Suspense, useContext, useEffect, useLayoutEffect, useMemo, useRef, type ReactNode } from 'react'
import { useThree } from '@react-three/fiber'
import { artTexture as pictureTexture, onArtLoaded } from './artPresets'
import { meshTexture } from './pcTextures'
import { RoundedBox } from '@react-three/drei'
import * as THREE from 'three'
import { clothFinish, woodFinish, type Axis } from './surfaces'
import { beanbag, cactus, curtainPanel, cushion, duvet, foliage } from './softShapes'
import { isLow, useQuality } from '../../store/qualityStore'
import type { ModelKind, Size } from '../../types'
import type { PcBuild } from '../../lib/pcBuild'

// The detailed PC Builder parts load only when a room has a computer made in the PC Builder.
const PcBuildInRoom = lazy(() => import('./PcBuildInRoom'))

/**
 * Equipment models built only from Three.js primitive geometry (boxes, cylinders, spheres,
 * tori, capsules) — no external model files. Every model is centred on X/Z with its origin
 * at the bottom (y = 0), and its front facing +Z.
 */

interface Props {
  kind: ModelKind
  size: Size
  color: string
  /** Any string (item id) used to vary details such as the screen wallpaper. */
  seed?: string
  /** For a computer made in the PC Builder: show its real parts inside the case. */
  pcBuild?: PcBuild
  /** Picture chosen for a screen or poster: a preset (`art:<id>`) or a data URL. */
  image?: string
}

/** The picture chosen for the item being drawn (screens and posters read it). */
const ArtCtx = createContext<string | undefined>(undefined)

/** Texture of the item's chosen picture for a surface of this aspect, or null when none is chosen. */
function usePicture(aspect: number, opts: { screen?: boolean; slice?: [number, number]; flip?: boolean } = {}) {
  const image = useContext(ArtCtx)
  const invalidate = useThree((s) => s.invalidate)
  useEffect(() => (isOwnImage(image) ? onArtLoaded(() => invalidate()) : undefined), [image, invalidate])
  return pictureTexture(image, aspect, opts)
}

type V3 = [number, number, number]

const METAL = '#3b3e46'
const DARK = '#121318'

/* ---------- helpers ---------- */

const hash = (s = '') => {
  let h = 0
  for (let i = 0; i < s.length; i++) h = (h * 31 + s.charCodeAt(i)) | 0
  return Math.abs(h)
}

function isLight(hex: string) {
  const c = new THREE.Color(hex)
  return c.r * 0.299 + c.g * 0.587 + c.b * 0.114 > 0.55
}

function shade(hex: string, amount: number) {
  const c = new THREE.Color(hex)
  const hsl = { h: 0, s: 0, l: 0 }
  c.getHSL(hsl)
  c.setHSL(hsl.h, hsl.s, Math.min(1, Math.max(0, hsl.l + amount)))
  return '#' + c.getHexString()
}

/*
 * "Toy realism": every surface reads as soft satin plastic or clay. Metal is toned down
 * (dark chrome turns black without a real HDR) and very glossy finishes are softened.
 */
const TOY_METAL = 0.55
const TOY_MIN_ROUGH = 0.32

function Mat({ c, rough = 0.55, metal = 0.1, grain, ...rest }: { c: string; rough?: number; metal?: number; grain?: Axis } & Partial<THREE.MeshStandardMaterialParameters>) {
  const low = useQuality(isLow)
  // Matt, non-metal parts are cloth; wood-coloured parts get grain along their longest side.
  const finish = metal === 0 && rough >= 0.8 ? 'cloth' : grain !== undefined && woody(c) ? `wood${grain}` : 'plain'
  const surface = low || finish === 'plain' ? null : finish === 'cloth' ? clothFinish : woodFinish(grain!)
  return <meshStandardMaterial key={low ? 'low' : finish} color={c} roughness={Math.max(rough, TOY_MIN_ROUGH)} metalness={(finish.startsWith('wood') ? 0 : metal) * TOY_METAL} {...surface} {...(rest as object)} />
}

/** Direction of a part's longest side: wood grain runs along it. */
const longest = (s: V3): Axis => (s[0] >= s[1] && s[0] >= s[2] ? 0 : s[1] >= s[2] ? 1 : 2)

/** Stuffed cushion (same props as RBox); `pinch` 1 = loose pillow with a sewn edge. */
function Cushion({ s, p, c, rot, pinch = 0 }: { s: V3; p: V3; c: string; rot?: V3; pinch?: number }) {
  return (
    <mesh geometry={cushion(s, pinch)} position={p} rotation={rot} castShadow receiveShadow dispose={null}>
      <Mat c={c} rough={0.95} metal={0} />
    </mesh>
  )
}

interface Block {
  p: V3
  s: V3
  c: string
  /** Lean, in radians around Z. */
  tilt?: number
}
const UNIT_BOX = new THREE.BoxGeometry(1, 1, 1)
/** Many small boxes drawn in one go (books, fringe…). */
function Blocks({ list, rough = 0.75 }: { list: Block[]; rough?: number }) {
  const ref = useRef<THREE.InstancedMesh>(null)
  useLayoutEffect(() => {
    const mesh = ref.current
    if (!mesh) return
    const o = new THREE.Object3D()
    const col = new THREE.Color()
    list.forEach((b, i) => {
      o.position.set(...b.p)
      o.rotation.set(0, 0, b.tilt ?? 0)
      o.scale.set(...b.s)
      o.updateMatrix()
      mesh.setMatrixAt(i, o.matrix)
      mesh.setColorAt(i, col.set(b.c))
    })
    mesh.instanceMatrix.needsUpdate = true
    if (mesh.instanceColor) mesh.instanceColor.needsUpdate = true
    mesh.computeBoundingSphere()
  }, [list])
  if (!list.length) return null
  return (
    <instancedMesh key={list.length} ref={ref} args={[UNIT_BOX, undefined, list.length]} dispose={null}>
      <meshStandardMaterial roughness={rough} metalness={0} />
    </instancedMesh>
  )
}

/** Rounded corner radius: chunky, toy-like bevels that still fit thin parts. */
function toyRadius(s: V3, r = 0) {
  const min = Math.min(s[0], s[1], s[2])
  // Paper-thin parts (decals, screens, slots) stay plain boxes: a bevel would not fit.
  if (min < 0.003) return 0
  return Math.min(Math.max(r * 1.6, Math.min(min * 0.22, 0.014)), min / 2.01)
}

function RBox({ s, p, c, r = 0.004, rough = 0.5, metal = 0.1, rot }: { s: V3; p: V3; c: string; r?: number; rough?: number; metal?: number; rot?: V3 }) {
  const radius = toyRadius(s, r)
  if (!radius) return <Box s={s} p={p} c={c} rough={rough} metal={metal} rot={rot} />
  return (
    <RoundedBox args={s} radius={radius} smoothness={4} position={p} rotation={rot} castShadow receiveShadow>
      <Mat c={c} rough={rough} metal={metal} grain={longest(s)} />
    </RoundedBox>
  )
}

function Box({ s, p, c, rough = 0.6, metal = 0.1, rot, children }: { s: V3; p: V3; c: string; rough?: number; metal?: number; rot?: V3; children?: ReactNode }) {
  return (
    toyRadius(s) ? (
      <RoundedBox args={s} radius={toyRadius(s)} smoothness={2} position={p} rotation={rot} castShadow receiveShadow>
        <Mat c={c} rough={rough} metal={metal} grain={longest(s)} />
        {children}
      </RoundedBox>
    ) : (
      // Thin plates: plain box, no shadow casting (saves a shadow pass per decal).
      <mesh position={p} rotation={rot} receiveShadow>
        <boxGeometry args={s} />
        <Mat c={c} rough={rough} metal={metal} grain={longest(s)} />
        {children}
      </mesh>
    )
  )
}

function Cyl({ r, r2, h, p, c, rot, seg = 28, rough = 0.5, metal = 0.2 }: { r: number; r2?: number; h: number; p: V3; c: string; rot?: V3; seg?: number; rough?: number; metal?: number }) {
  return (
    <mesh position={p} rotation={rot} castShadow receiveShadow>
      <cylinderGeometry args={[r, r2 ?? r, h, seg]} />
      <Mat c={c} rough={rough} metal={metal} grain={1} />
    </mesh>
  )
}

function Glow({ s, p, c, intensity = 2, rot }: { s: [number, number]; p: V3; c: string; intensity?: number; rot?: V3 }) {
  return (
    <mesh position={p} rotation={rot}>
      <planeGeometry args={s} />
      <meshStandardMaterial color={c} emissive={c} emissiveIntensity={intensity} toneMapped={false} />
    </mesh>
  )
}

/* ---------- screen wallpapers (generated on a canvas, cached) ---------- */

const PALETTES = [
  ['#0b1640', '#2f5bff', '#8b5cf6'],
  ['#140a2e', '#7c3aed', '#ec4899'],
  ['#04161f', '#0ea5e9', '#22d3ee'],
  ['#1a0f08', '#f59e0b', '#ef4444'],
  ['#071a12', '#10b981', '#2f7bff'],
]
const screenCache = new Map<string, THREE.CanvasTexture>()

function screenTexture(variant: number, flip = false) {
  const key = `${variant}-${flip}`
  const cached = screenCache.get(key)
  if (cached) return cached
  const W = 512
  const H = 288
  const cv = document.createElement('canvas')
  cv.width = W
  cv.height = H
  const g = cv.getContext('2d')!
  const [bg, a, b] = PALETTES[variant % PALETTES.length]
  const grad = g.createLinearGradient(0, 0, W, H)
  grad.addColorStop(0, bg)
  grad.addColorStop(1, '#05060c')
  g.fillStyle = grad
  g.fillRect(0, 0, W, H)
  for (const [x, y, r, col] of [[W * 0.72, H * 0.3, 170, a], [W * 0.25, H * 0.85, 150, b]] as const) {
    const rg = g.createRadialGradient(x, y, 0, x, y, r)
    rg.addColorStop(0, col + 'cc')
    rg.addColorStop(1, col + '00')
    g.fillStyle = rg
    g.fillRect(0, 0, W, H)
  }
  // flowing wave lines
  g.lineWidth = 2
  for (let i = 0; i < 6; i++) {
    g.strokeStyle = `rgba(255,255,255,${0.05 + i * 0.03})`
    g.beginPath()
    for (let x = 0; x <= W; x += 8) {
      const y = H * 0.55 + Math.sin(x / 60 + i * 0.7) * (18 + i * 6) + i * 6
      if (x === 0) g.moveTo(x, y)
      else g.lineTo(x, y)
    }
    g.stroke()
  }
  // app windows
  const win = (x: number, y: number, w: number, h: number, alpha: number) => {
    g.fillStyle = `rgba(12,16,32,${alpha})`
    g.strokeStyle = 'rgba(255,255,255,.15)'
    g.beginPath()
    g.roundRect(x, y, w, h, 8)
    g.fill()
    g.stroke()
    g.fillStyle = 'rgba(255,255,255,.12)'
    g.fillRect(x, y + 14, w, 1)
    for (let i = 0; i < 4; i++) {
      g.fillStyle = `rgba(255,255,255,${0.18 - i * 0.03})`
      g.fillRect(x + 12, y + 26 + i * 14, w * (0.7 - i * 0.12), 6)
    }
  }
  win(36, 36, 190, 120, 0.72)
  win(250, 70, 150, 96, 0.6)
  // taskbar
  g.fillStyle = 'rgba(10,12,22,.75)'
  g.fillRect(0, H - 22, W, 22)
  for (let i = 0; i < 6; i++) {
    g.fillStyle = i === 0 ? a : 'rgba(255,255,255,.35)'
    g.beginPath()
    g.roundRect(W / 2 - 66 + i * 22, H - 17, 13, 13, 3)
    g.fill()
  }
  const tex = new THREE.CanvasTexture(cv)
  tex.colorSpace = THREE.SRGBColorSpace
  tex.anisotropy = 4
  if (flip) {
    tex.wrapS = THREE.RepeatWrapping
    tex.repeat.x = -1
  }
  screenCache.set(key, tex)
  return tex
}

function Screen({ w, h, z, variant }: { w: number; h: number; z: number; variant: number }) {
  const pic = usePicture(w / h, { screen: true })
  return (
    <mesh position={[0, 0, z]}>
      <planeGeometry args={[w, h]} />
      <meshBasicMaterial map={pic ?? screenTexture(variant)} toneMapped={false} />
    </mesh>
  )
}

/* ---------- furniture ---------- */

function DeskFrame({ w, h, d, top }: { w: number; h: number; d: number; top: number }) {
  // Standing-desk frame: two-stage legs, feet with levelling pads, top rails, crossbar and cable tray.
  const legX = w / 2 - 0.09
  const colH = h - top
  const stage = colH * 0.48
  const metalProps = { metal: 0.7, rough: 0.32 }
  return (
    <group>
      {[-1, 1].map((s) => (
        <group key={s} position={[s * legX, 0, 0]}>
          {/* outer (lower) tube and the slimmer inner (upper) tube */}
          <RBox s={[0.075, stage, 0.055]} p={[0, 0.03 + stage / 2, 0]} c={METAL} {...metalProps} r={0.006} />
          <RBox s={[0.064, colH - stage - 0.05, 0.046]} p={[0, 0.03 + stage + (colH - stage - 0.05) / 2, 0]} c={shade(METAL, 0.15)} {...metalProps} r={0.005} />
          {/* motor housing at the top of the leg */}
          <RBox s={[0.085, 0.05, 0.075]} p={[0, colH - 0.04, 0]} c="#1a1b20" rough={0.6} r={0.008} />
          {/* foot */}
          <RBox s={[0.065, 0.03, d * 0.86]} p={[0, 0.017, 0]} c={METAL} {...metalProps} r={0.01} />
          <RBox s={[0.05, 0.025, d * 0.8]} p={[0, colH - 0.0125, 0]} c={METAL} {...metalProps} />
          {[-1, 1].map((f) => (
            <Cyl key={f} r={0.014} h={0.006} p={[0, 0.003, f * d * 0.4]} c="#0b0c10" />
          ))}
        </group>
      ))}
      <RBox s={[legX * 2, 0.035, 0.03]} p={[0, colH - 0.05, -d * 0.18]} c={METAL} {...metalProps} />
      {/* mesh cable tray */}
      <RBox s={[w * 0.6, 0.006, 0.12]} p={[0, colH - 0.11, -d * 0.32]} c="#1b1d24" rough={0.8} r={0.002} />
      {[-1, 1].map((s) => (
        <RBox key={s} s={[w * 0.6, 0.05, 0.004]} p={[0, colH - 0.085, -d * 0.32 + s * 0.058]} c="#1b1d24" rough={0.8} r={0.001} />
      ))}
    </group>
  )
}

/** True for wood-like colours (warm browns and light oak), which get a wood-grain texture. */
function woody(hex: string) {
  const c = new THREE.Color(hex)
  const hsl = { h: 0, s: 0, l: 0 }
  c.getHSL(hsl)
  return hsl.h > 0.04 && hsl.h < 0.13 && hsl.s > 0.25 && hsl.s < 0.75 && hsl.l > 0.05 && hsl.l < 0.85
}

const woodCache = new Map<string, THREE.CanvasTexture>()
/** Wood grain drawn on a canvas in the given colour (long streaks along X). */
function woodTexture(color: string) {
  let tex = woodCache.get(color)
  if (tex) return tex
  const W = 1024
  const H = 256
  const cv = document.createElement('canvas')
  cv.width = W
  cv.height = H
  const g = cv.getContext('2d')!
  g.fillStyle = color
  g.fillRect(0, 0, W, H)
  let seed = 9
  const rnd = () => ((seed = (seed * 16807) % 2147483647) - 1) / 2147483646
  for (let i = 0; i < 140; i++) {
    const y0 = rnd() * H
    const dark = rnd() < 0.6
    g.strokeStyle = dark ? `rgba(40,22,8,${0.05 + rnd() * 0.12})` : `rgba(255,236,200,${0.04 + rnd() * 0.08})`
    g.lineWidth = 0.6 + rnd() * 2.2
    g.beginPath()
    const amp = 2 + rnd() * 6
    const f = 0.004 + rnd() * 0.01
    const ph = rnd() * 10
    for (let x = 0; x <= W; x += 16) {
      const y = y0 + Math.sin(x * f + ph) * amp + Math.sin(x * f * 3.1 + ph) * amp * 0.3
      if (x) g.lineTo(x, y)
      else g.moveTo(x, y)
    }
    g.stroke()
  }
  // a couple of knots
  for (let k = 0; k < 2; k++) {
    const x = W * (0.25 + k * 0.45)
    const y = H * (0.3 + k * 0.35)
    for (let r = 3; r < 26; r += 3) {
      g.strokeStyle = `rgba(50,28,10,${0.12 - r * 0.003})`
      g.lineWidth = 1.2
      g.beginPath()
      g.ellipse(x, y, r * 2.6, r, 0, 0, Math.PI * 2)
      g.stroke()
    }
  }
  tex = new THREE.CanvasTexture(cv)
  tex.colorSpace = THREE.SRGBColorSpace
  tex.anisotropy = 8
  woodCache.set(color, tex)
  return tex
}

function DeskTop({ w, t, d, y, color, z = 0 }: { w: number; t: number; d: number; y: number; color: string; z?: number }) {
  const wood = woody(color)
  return (
    <group position={[0, y, z]}>
      <RoundedBox args={[w, t, d]} radius={Math.min(0.008, t * 0.3)} smoothness={3} castShadow receiveShadow>
        {wood ? (
          <meshStandardMaterial map={woodTexture(color)} color="#ffffff" roughness={0.55} metalness={0} />
        ) : (
          <Mat c={color} rough={0.42} />
        )}
      </RoundedBox>
      {/* darker edge band (laminate / solid-wood edge) */}
      <Box s={[w + 0.0005, t * 0.45, d + 0.0005]} p={[0, -t * 0.22, 0]} c={shade(color, wood ? -0.22 : -0.12)} rough={0.6} />
    </group>
  )
}

/** Small control panel with a height read-out, under the front-right of a standing desk. */
function DeskControl({ x, y, z }: { x: number; y: number; z: number }) {
  return (
    <group position={[x, y, z]}>
      <RBox s={[0.13, 0.022, 0.04]} p={[0, 0, 0]} c="#16171c" r={0.006} rough={0.5} />
      <mesh position={[-0.03, -0.004, 0.0205]}>
        <planeGeometry args={[0.032, 0.011]} />
        <meshBasicMaterial color="#38bdf8" toneMapped={false} />
      </mesh>
      {[0, 1, 2, 3].map((i) => (
        <Cyl key={i} r={0.004} h={0.003} p={[0.01 + i * 0.013, -0.004, 0.0205]} rot={[Math.PI / 2, 0, 0]} c="#3a3d46" />
      ))}
    </group>
  )
}

function Desk({ w, h, d, color }: { w: number; h: number; d: number; color: string }) {
  const t = 0.028
  return (
    <group>
      <DeskTop w={w} t={t} d={d} y={h - t / 2} color={color} />
      <DeskFrame w={w} h={h} d={d} top={t} />
      <DeskControl x={w / 2 - 0.2} y={h - t - 0.012} z={d / 2 - 0.035} />
      {/* cable grommets */}
      {[-1, 1].map((s) => (
        <mesh key={s} position={[s * (w / 2 - 0.12), h + 0.0006, -d / 2 + 0.07]} rotation={[-Math.PI / 2, 0, 0]}>
          <ringGeometry args={[0.018, 0.026, 28]} />
          <Mat c="#1a1b20" rough={0.5} />
        </mesh>
      ))}
    </group>
  )
}

function DeskL({ w, h, d, color }: { w: number; h: number; d: number; color: string }) {
  const t = 0.028
  const mainD = Math.min(0.7, d * 0.55)
  const sideW = Math.min(0.6, w * 0.4)
  const zMain = -d / 2 + mainD / 2
  const legs: [number, number][] = [
    [-w / 2 + 0.06, -d / 2 + 0.06],
    [w / 2 - 0.06, -d / 2 + 0.06],
    [w / 2 - 0.06, -d / 2 + mainD - 0.06],
    [-w / 2 + 0.06, d / 2 - 0.06],
    [-w / 2 + sideW - 0.06, d / 2 - 0.06],
  ]
  return (
    <group>
      <DeskTop w={w} t={t} d={mainD} y={h - t / 2} z={zMain} color={color} />
      <group position={[-w / 2 + sideW / 2, 0, 0]}>
        <DeskTop w={sideW} t={t} d={d - mainD + 0.01} y={h - t / 2} z={-d / 2 + mainD + (d - mainD) / 2 - 0.005} color={color} />
      </group>
      {legs.map(([x, z], i) => (
        <group key={i} position={[x, 0, z]}>
          <RBox s={[0.055, h - t, 0.055]} p={[0, (h - t) / 2, 0]} c={METAL} metal={0.7} rough={0.3} r={0.008} />
          <Cyl r={0.035} h={0.01} p={[0, 0.005, 0]} c="#0b0c10" />
        </group>
      ))}
      <RBox s={[w * 0.5, 0.05, 0.12]} p={[w * 0.1, h - t - 0.06, -d / 2 + 0.12]} c="#1b1d24" rough={0.8} />
    </group>
  )
}

const backCache = new Map<string, THREE.ExtrudeGeometry>()
/** Gaming-chair backrest outline (waist, shoulder wings, headrest), extruded and bevelled. Base at y = 0. */
function gamingBack(w: number, H: number) {
  const key = `${w.toFixed(3)}-${H.toFixed(3)}`
  let g = backCache.get(key)
  if (g) return g
  const hw = w / 2
  const sh = new THREE.Shape()
  sh.moveTo(-hw * 0.78, 0)
  sh.lineTo(hw * 0.78, 0)
  sh.quadraticCurveTo(hw * 0.7, H * 0.3, hw * 0.92, H * 0.62) // waist out to the shoulder wing
  sh.quadraticCurveTo(hw * 1.0, H * 0.74, hw * 0.62, H * 0.8)
  sh.lineTo(hw * 0.5, H * 0.84) // neck
  sh.quadraticCurveTo(hw * 0.62, H * 0.98, 0, H)
  sh.quadraticCurveTo(-hw * 0.62, H * 0.98, -hw * 0.5, H * 0.84)
  sh.lineTo(-hw * 0.62, H * 0.8)
  sh.quadraticCurveTo(-hw * 1.0, H * 0.74, -hw * 0.92, H * 0.62)
  sh.quadraticCurveTo(-hw * 0.7, H * 0.3, -hw * 0.78, 0)
  // shoulder belt slots
  for (const s of [-1, 1]) {
    const hole = new THREE.Path()
    const cx = s * hw * 0.42
    const cy = H * 0.86
    hole.absellipse(cx, cy, w * 0.045, H * 0.028, 0, Math.PI * 2, false, 0)
    sh.holes.push(hole)
  }
  g = new THREE.ExtrudeGeometry(sh, { depth: 0.05, bevelEnabled: true, bevelThickness: 0.02, bevelSize: 0.018, bevelSegments: 4, curveSegments: 18 })
  g.translate(0, 0, -0.025)
  backCache.set(key, g)
  return g
}

function Caster({ p, frame }: { p: V3; frame: string }) {
  return (
    <group position={p}>
      <RBox s={[0.018, 0.03, 0.03]} p={[0, 0.045, 0]} c={frame} metal={0.6} rough={0.35} r={0.005} />
      {[-1, 1].map((s) => (
        <mesh key={s} position={[s * 0.012, 0.028, 0]} rotation={[0, 0, Math.PI / 2]} castShadow>
          <cylinderGeometry args={[0.027, 0.027, 0.014, 20]} />
          <Mat c="#0c0d11" rough={0.45} />
        </mesh>
      ))}
    </group>
  )
}

function Chair({ w, h, d, color }: { w: number; h: number; d: number; color: string }) {
  const seatY = Math.min(0.48, h * 0.4)
  const seatT = 0.085
  const backH = h - seatY - seatT - 0.02
  const gaming = h > 1.22
  const light = isLight(color)
  const accent = gaming ? (light ? '#8b5cf6' : shade(color, 0.35)) : shade(color, -0.25)
  const frame = light ? '#c9ced8' : METAL
  const pad = light ? '#2a2c33' : '#121317'
  const meshTex = useMemo(() => {
    // No mipmaps: with them the holes average out and the mesh reads as a solid panel from afar.
    const t = meshTexture('hex').clone()
    t.wrapS = t.wrapT = THREE.RepeatWrapping
    t.repeat.set(5, 7)
    t.generateMipmaps = false
    t.minFilter = THREE.LinearFilter
    t.needsUpdate = true
    return t
  }, [])
  const baseR = w * 0.42
  return (
    <group>
      {/* 5-star base with twin-wheel casters */}
      {Array.from({ length: 5 }).map((_, i) => (
        <group key={i} rotation={[0, (i / 5) * Math.PI * 2, 0]}>
          <RBox s={[0.045, 0.035, baseR]} p={[0, 0.095, baseR / 2]} rot={[0.1, 0, 0]} c={frame} metal={0.75} rough={0.28} r={0.012} />
          <Caster p={[0, 0, baseR - 0.01]} frame={frame} />
        </group>
      ))}
      <Cyl r={0.05} r2={0.056} h={0.05} p={[0, 0.11, 0]} c={frame} metal={0.7} rough={0.3} />
      {/* gas lift with a telescoping cover */}
      <Cyl r={0.03} h={(seatY - 0.13) * 0.55} p={[0, 0.13 + (seatY - 0.13) * 0.275, 0]} c="#16171c" rough={0.5} />
      <Cyl r={0.022} h={(seatY - 0.13) * 0.5} p={[0, 0.13 + (seatY - 0.13) * 0.72, 0]} c="#c0c4cc" metal={0.9} rough={0.2} />
      {/* tilt mechanism with a lever */}
      <RBox s={[0.24, 0.045, 0.22]} p={[0, seatY - 0.012, 0]} c="#1b1c22" metal={0.4} rough={0.5} r={0.008} />
      <Cyl r={0.006} h={0.12} p={[w * 0.18, seatY - 0.02, 0.06]} rot={[0, 0, Math.PI / 2]} c="#1b1c22" />

      {/* seat cushion (with side bolsters on gaming chairs) */}
      <RBox s={[w * (gaming ? 0.66 : 0.82), seatT, d * 0.76]} p={[0, seatY + seatT / 2 + 0.012, 0.03]} c={color} rough={0.85} r={0.035} />
      {gaming && (
        <>
          {[-1, 1].map((s) => (
            <RBox key={s} s={[w * 0.12, seatT + 0.035, d * 0.76]} p={[s * w * 0.37, seatY + seatT / 2 + 0.025, 0.03]} c={accent} rough={0.85} r={0.035} />
          ))}
          {/* stitching */}
          {[-1, 1].map((s) => (
            <Box key={s} s={[0.003, 0.002, d * 0.66]} p={[s * w * 0.3, seatY + seatT + 0.0135, 0.03]} c={accent} rough={0.9} />
          ))}
        </>
      )}

      {/* backrest */}
      <group position={[0, seatY + seatT, -d * 0.36]} rotation={[-0.12, 0, 0]}>
        {gaming ? (
          <>
            <mesh geometry={gamingBack(w * 0.86, backH)} position={[0, 0.03, 0]} castShadow>
              <Mat c={color} rough={0.85} />
            </mesh>
            {/* contrasting centre panel with stitch lines */}
            <RBox s={[w * 0.34, backH * 0.6, 0.012]} p={[0, backH * 0.38, 0.05]} c={accent} rough={0.88} r={0.01} />
            {[0.2, 0.32, 0.44, 0.56].map((f) => (
              <Box key={f} s={[w * 0.32, 0.002, 0.002]} p={[0, backH * f, 0.0565]} c={shade(accent, -0.25)} />
            ))}
            {/* headrest and lumbar pillows */}
            <RBox s={[w * 0.4, 0.1, 0.06]} p={[0, backH * 0.78, 0.07]} c={pad} rough={0.9} r={0.03} />
            <RBox s={[w * 0.46, 0.13, 0.07]} p={[0, backH * 0.13, 0.075]} c={pad} rough={0.9} r={0.035} />
          </>
        ) : (
          <>
            {/* office chair: frame with a see-through mesh back and a lumbar bar */}
            <RBox s={[w * 0.74, backH, 0.03]} p={[0, backH / 2 + 0.04, -0.005]} c={frame === METAL ? '#1b1c22' : '#d4d8df'} rough={0.5} r={0.025} />
            <mesh position={[0, backH / 2 + 0.04, 0.0115]}>
              <planeGeometry args={[w * 0.66, backH * 0.9]} />
              <meshStandardMaterial color={color} alphaMap={meshTex} alphaTest={0.5} roughness={0.9} side={THREE.DoubleSide} />
            </mesh>
            <RBox s={[w * 0.58, 0.06, 0.03]} p={[0, backH * 0.3, 0.02]} c={shade(color, -0.2)} rough={0.85} r={0.012} />
            <RBox s={[0.05, backH * 0.55, 0.035]} p={[0, backH * 0.18, -0.04]} c={frame} metal={0.6} rough={0.35} r={0.01} />
          </>
        )}
      </group>

      {/* adjustable armrests */}
      {[-1, 1].map((s) => (
        <group key={s} position={[s * w * 0.44, 0, 0]}>
          <RBox s={[0.04, 0.03, 0.1]} p={[0, seatY + 0.03, -0.02]} c="#1b1c22" r={0.006} />
          <RBox s={[0.032, 0.2, 0.04]} p={[0, seatY + 0.14, -0.02]} c="#1b1c22" rough={0.5} r={0.008} />
          <Box s={[0.006, 0.08, 0.006]} p={[s * -0.017, seatY + 0.17, 0.0]} c={frame} metal={0.7} />
          <RBox s={[0.08, 0.028, d * 0.4]} p={[0, seatY + 0.25, 0.01]} c={pad} rough={0.75} r={0.012} />
        </group>
      ))}
    </group>
  )
}

/* ---------- screens ---------- */

function MonitorStand({ w, d, panelY, color }: { w: number; d: number; panelY: number; color: string }) {
  // Slanted neck with a cable hole, on a V-shaped foot (dark) or a round plate (light colours).
  const light = isLight(color)
  const neckZ = -d * 0.2
  const footZ = -d * 0.05
  const metal = light ? '#cfd3da' : '#2a2c33'
  return (
    <group>
      {light ? (
        <mesh position={[0, 0.006, footZ]} scale={[1, 1, 0.72]} castShadow>
          <cylinderGeometry args={[Math.min(0.13, w * 0.2), Math.min(0.135, w * 0.21), 0.012, 48]} />
          <Mat c={metal} metal={0.75} rough={0.28} />
        </mesh>
      ) : (
        [-1, 1].map((s) => (
          <RBox key={s} s={[0.035, 0.012, Math.min(0.24, d * 0.95)]} p={[s * 0.07, 0.006, footZ + 0.01]} rot={[0, s * 0.55, 0]} c={metal} metal={0.7} rough={0.3} r={0.005} />
        ))
      )}
      <RBox s={[0.07, 0.016, 0.06]} p={[0, 0.012, neckZ]} c={metal} metal={0.7} rough={0.3} r={0.006} />
      <group position={[0, 0, neckZ]} rotation={[0.08, 0, 0]}>
        <RBox s={[0.06, panelY + 0.03, 0.02]} p={[0, (panelY + 0.03) / 2, 0]} c={metal} metal={0.7} rough={0.3} r={0.008} />
        {/* cable hole */}
        <RBox s={[0.026, 0.05, 0.022]} p={[0, panelY * 0.3, 0]} c="#07080b" r={0.008} />
      </group>
    </group>
  )
}

function ScreenGlass({ w, h, z }: { w: number; h: number; z: number }) {
  // A faint reflective layer over the picture.
  return (
    <mesh position={[0, 0, z]} raycast={() => null}>
      <planeGeometry args={[w, h]} />
      <meshStandardMaterial color="#ffffff" transparent opacity={0.05} roughness={0.08} metalness={0.6} depthWrite={false} />
    </mesh>
  )
}

function Monitor({ w, h, d, color, variant }: { w: number; h: number; d: number; color: string; variant: number }) {
  const panelH = h * 0.64
  const panelY = h - panelH / 2
  const t = 0.012
  const bezel = 0.004
  const chin = 0.014
  const light = isLight(color)
  const sw = w - bezel * 2
  const sh = panelH - bezel - chin
  return (
    <group>
      <MonitorStand w={w} d={d} panelY={panelY} color={color} />
      <group position={[0, panelY, d * 0.02]} rotation={[-0.05, 0, 0]}>
        {/* thin front panel */}
        <RBox s={[w, panelH, t]} p={[0, 0, 0]} c={light ? '#e9ebef' : '#101114'} rough={0.35} metal={0.25} r={0.003} />
        {/* rounded rear housing with VESA bump and vents */}
        <RBox s={[w * 0.96, panelH * 0.92, 0.014]} p={[0, -panelH * 0.02, -t / 2 - 0.006]} c={color} rough={0.45} metal={0.2} r={0.006} />
        <RBox s={[w * 0.42, panelH * 0.5, 0.03]} p={[0, -panelH * 0.06, -t / 2 - 0.02]} c={color} rough={0.45} metal={0.2} r={0.012} />
        {Array.from({ length: 7 }).map((_, i) => (
          <Box key={i} s={[w * 0.3, 0.002, 0.002]} p={[0, panelH * 0.08 + i * 0.008, -t / 2 - 0.036]} c={shade(color, -0.3)} />
        ))}
        {!light && <Glow s={[w * 0.36, 0.004]} p={[0, panelH * 0.2, -t / 2 - 0.0355]} rot={[0, Math.PI, 0]} c="#8b5cf6" intensity={2.2} />}
        {/* picture: thin bezels on three sides, a chin at the bottom */}
        <group position={[0, (chin - bezel) / 2, 0]}>
          <Screen w={sw} h={sh} z={t / 2 + 0.0008} variant={variant} />
          <ScreenGlass w={sw} h={sh} z={t / 2 + 0.0014} />
        </group>
        <Box s={[0.03, 0.003, 0.0005]} p={[0, -panelH / 2 + chin / 2, t / 2 + 0.0005]} c={light ? '#9aa0aa' : '#3a3d46'} metal={0.6} />
        <Glow s={[0.004, 0.002]} p={[w * 0.44, -panelH / 2 + chin / 2, t / 2 + 0.001]} c="#22c55e" intensity={3} />
      </group>
    </group>
  )
}

function UltrawideMonitor({ w, h, d, color, variant }: { w: number; h: number; d: number; color: string; variant: number }) {
  const panelH = h * 0.64
  const panelY = h - panelH / 2
  const R = w * 1.05
  const theta = 2 * Math.asin(Math.min(0.99, w / 2 / R))
  const pic = usePicture((R * theta) / panelH, { screen: true, flip: true })
  return (
    <group>
      <MonitorStand w={w} d={d} panelY={panelY} color={color} />
      <group position={[0, panelY, d * 0.1]} rotation={[-0.05, 0, 0]}>
        {/* curved shell: an open cylinder segment whose concave side faces the viewer */}
        <mesh rotation={[0, Math.PI, 0]} position={[0, 0, R - 0.01]} castShadow>
          <cylinderGeometry args={[R, R, panelH, 64, 1, true, -theta / 2, theta]} />
          <meshStandardMaterial color={color} side={THREE.DoubleSide} roughness={0.4} metalness={0.2} />
        </mesh>
        <mesh rotation={[0, Math.PI, 0]} position={[0, 0.004, R - 0.01]}>
          <cylinderGeometry args={[R - 0.004, R - 0.004, panelH - 0.03, 64, 1, true, -theta / 2 + 0.01, theta - 0.02]} />
          <meshBasicMaterial map={pic ?? screenTexture(variant, true)} side={THREE.BackSide} toneMapped={false} />
        </mesh>
        <RBox s={[w * 0.35, panelH * 0.55, 0.04]} p={[0, -panelH * 0.05, -0.045]} c={color} r={0.015} />
      </group>
    </group>
  )
}

function Laptop({ w, h, d, color, variant }: { w: number; h: number; d: number; color: string; variant: number }) {
  const baseT = 0.016
  const lidH = Math.min(h - baseT, d * 0.95)
  const tilt = -0.32 // radians back from vertical
  return (
    <group>
      <RBox s={[w, baseT, d]} p={[0, baseT / 2, 0]} c={color} metal={0.6} rough={0.3} r={0.005} />
      <Box s={[w * 0.86, 0.001, d * 0.44]} p={[0, baseT + 0.0005, -d * 0.12]} c="#111216" rough={0.8} />
      {Array.from({ length: 5 }).map((_, r) => (
        <Box key={r} s={[w * 0.82, 0.0015, d * 0.06]} p={[0, baseT + 0.001, -d * 0.3 + r * d * 0.085]} c="#2a2c33" rough={0.7} />
      ))}
      <Box s={[w * 0.34, 0.001, d * 0.24]} p={[0, baseT + 0.0005, d * 0.3]} c={shade(color, -0.08)} rough={0.3} metal={0.5} />
      <group position={[0, baseT, -d / 2 + 0.004]} rotation={[tilt, 0, 0]}>
        <RBox s={[w, lidH, 0.008]} p={[0, lidH / 2, 0]} c={color} metal={0.6} rough={0.3} r={0.004} />
        <Screen w={w * 0.93} h={lidH * 0.88} z={0.0045} variant={variant} />
      </group>
    </group>
  )
}

/* ---------- input ---------- */

/** Keycap shape: a square frustum (wider at the bottom), unit size, base at y = 0. */
const CAP_GEO = (() => {
  const g = new THREE.CylinderGeometry(0.62, 0.71, 1, 4, 1)
  g.rotateY(Math.PI / 4)
  g.translate(0, 0.5, 0)
  return g
})()
const LEGEND_GEO = (() => {
  const g = new THREE.PlaneGeometry(1, 1)
  g.rotateX(-Math.PI / 2)
  return g
})()

function Keycaps({ w, d, y, color, accent, rows, legend, rgb }: { w: number; d: number; y: number; color: string; accent: string; rows: number; legend: string; rgb: boolean }) {
  const caps = useRef<THREE.InstancedMesh>(null)
  const marks = useRef<THREE.InstancedMesh>(null)
  const unit = 0.0185
  const capH = 0.0085
  const layout = useMemo(() => {
    const cols = Math.max(10, Math.floor((w - 0.02) / unit))
    const keys: { x: number; z: number; sx: number; accent?: boolean; big?: boolean }[] = []
    const rowGap = (d - 0.022) / rows
    for (let r = 0; r < rows; r++) {
      const z = -d / 2 + 0.011 + rowGap * (r + 0.5)
      const left = -(cols * unit) / 2 + unit / 2
      if (r === rows - 1) {
        // bottom row: modifiers + spacebar
        const mods = 3
        for (let i = 0; i < mods; i++) keys.push({ x: left + i * unit * 1.25, z, sx: 1.2 })
        const spaceW = cols * unit * 0.42
        keys.push({ x: left + mods * unit * 1.25 + spaceW / 2 - unit / 2 + 0.002, z, sx: spaceW / unit - 0.15, big: true })
        const restStart = left + mods * unit * 1.25 + spaceW + 0.004
        for (let x = restStart; x < -left + 0.001; x += unit * 1.12) keys.push({ x, z, sx: 1.08 })
      } else {
        for (let c = 0; c < cols; c++) {
          const isEsc = r === 0 && c === 0
          const isEnter = r === Math.max(1, rows - 3) && c === cols - 1
          keys.push({ x: left + c * unit, z, sx: 1, accent: isEsc || isEnter })
        }
      }
    }
    return { keys, depth: rowGap * 0.86, rowGap }
  }, [w, d, rows])

  useLayoutEffect(() => {
    const m = caps.current
    const l = marks.current
    if (!m || !l) return
    const o = new THREE.Object3D()
    const base = new THREE.Color(color)
    const acc = new THREE.Color(accent)
    const lc = new THREE.Color(legend)
    const hue = new THREE.Color()
    layout.keys.forEach((k, i) => {
      // Rows step down toward the front a little (sculpted profile).
      const rowIdx = Math.round((k.z + d / 2 - 0.011) / layout.rowGap - 0.5)
      const lift = (rows - rowIdx) * 0.0004
      o.position.set(k.x, y + lift, k.z)
      o.rotation.set(0, 0, 0)
      o.scale.set(k.sx * unit * 0.95, capH, layout.depth * 1.08)
      o.updateMatrix()
      m.setMatrixAt(i, o.matrix)
      m.setColorAt(i, k.accent ? acc : base)
      // Legend: a small mark on the top of the cap (glows on RGB boards).
      o.position.set(k.x - (k.big ? 0 : unit * 0.12), y + lift + capH + 0.0002, k.z - layout.depth * 0.12)
      o.scale.set(k.big ? 0.0001 : unit * 0.22, 1, unit * 0.16)
      o.updateMatrix()
      l.setMatrixAt(i, o.matrix)
      l.setColorAt(i, rgb ? hue.setHSL((k.x / w + 0.5) * 0.85, 0.9, 0.62) : lc)
    })
    m.instanceMatrix.needsUpdate = true
    l.instanceMatrix.needsUpdate = true
    if (m.instanceColor) m.instanceColor.needsUpdate = true
    if (l.instanceColor) l.instanceColor.needsUpdate = true
  }, [layout, y, color, accent, legend, rgb, w, d, rows])

  return (
    <>
      <instancedMesh ref={caps} args={[CAP_GEO, undefined, layout.keys.length]} castShadow>
        <meshStandardMaterial roughness={0.62} />
      </instancedMesh>
      <instancedMesh ref={marks} args={[LEGEND_GEO, undefined, layout.keys.length]}>
        {rgb ? <meshBasicMaterial toneMapped={false} /> : <meshStandardMaterial roughness={0.8} />}
      </instancedMesh>
    </>
  )
}

function Keyboard({ w, h, d, color }: { w: number; h: number; d: number; color: string }) {
  const slim = h < 0.03
  const base = slim ? h * 0.5 : h * 0.45
  const light = isLight(color)
  const aluminium = color === '#7d8597'
  const capColor = light ? '#f4f5f7' : '#24262d'
  const rows = d > 0.135 ? 6 : 5
  const rgb = !light && !slim
  return (
    <group rotation={[slim ? 0 : 0.035, 0, 0]}>
      {/* case with a chamfered top edge */}
      <RBox s={[w, base, d]} p={[0, base / 2, 0]} c={color} rough={aluminium ? 0.3 : 0.45} metal={aluminium ? 0.8 : 0.15} r={0.005} />
      <RBox s={[w - 0.004, 0.003, d - 0.004]} p={[0, base + 0.0005, 0]} c={shade(color, light ? -0.06 : 0.08)} rough={0.35} metal={aluminium ? 0.8 : 0.3} r={0.002} />
      {/* plate under the caps (lit on RGB boards) */}
      <Box s={[w - 0.014, 0.002, d - 0.014]} p={[0, base + 0.002, 0]} c={light ? '#d6dae2' : '#0e0f13'} rough={0.8} />
      {rgb && <Glow s={[w - 0.02, d - 0.02]} p={[0, base + 0.0032, 0]} rot={[-Math.PI / 2, 0, 0]} c="#7c3aed" intensity={0.12} />}
      <Keycaps w={w} d={d} y={base + 0.003} color={capColor} accent={light ? '#8b5cf6' : '#3b82f6'} rows={rows} legend={light ? '#5b6170' : '#9aa0aa'} rgb={rgb} />
      {/* volume knob on compact boards */}
      {!slim && w < 0.36 && (
        <group position={[w / 2 - 0.016, base + 0.004, -d / 2 + 0.013]}>
          <Cyl r={0.008} h={0.012} p={[0, 0.006, 0]} c={aluminium || !light ? '#9aa0aa' : '#e5e7eb'} metal={0.85} rough={0.25} seg={32} />
        </group>
      )}
      {/* braided USB-C cable leaving the back */}
      <Cyl r={0.0025} h={0.05} p={[-w * 0.3, base * 0.5, -d / 2 - 0.025]} rot={[Math.PI / 2, 0, 0]} c={light ? '#e5e7eb' : '#1b1c22'} rough={0.8} />
      {rgb && <Glow s={[w * 0.96, 0.003]} p={[0, 0.0016, d / 2 + 0.0005]} c="#8b5cf6" intensity={2.5} />}
    </group>
  )
}

/** Mouse shell: half sphere, fuller at the back, narrower and lower at the front (+z). */
const MOUSE_GEO = (() => {
  const g = new THREE.SphereGeometry(1, 48, 24, 0, Math.PI * 2, 0, Math.PI / 2)
  const p = g.attributes.position
  for (let i = 0; i < p.count; i++) {
    const x = p.getX(i)
    const y = p.getY(i)
    const z = p.getZ(i)
    const front = Math.max(0, z)
    // Hump sits behind the middle: lower the front, keep the back high.
    p.setXYZ(i, x * (1 - 0.22 * front), y * (1 - 0.35 * front * front), z)
  }
  g.computeVertexNormals()
  return g
})()

const splitCache = new Map<string, THREE.TubeGeometry>()
function mouseSplit(h: number, d: number) {
  const key = `${h.toFixed(4)}-${d.toFixed(4)}`
  let g = splitCache.get(key)
  if (!g) {
    const pts = Array.from({ length: 10 }, (_, i) => {
      const zn = 0.12 + (i / 9) * 0.78
      const y = h * Math.sqrt(1 - zn * zn) * (1 - 0.35 * zn * zn) + 0.0032
      return new THREE.Vector3(0, y, (zn * d) / 2)
    })
    g = new THREE.TubeGeometry(new THREE.CatmullRomCurve3(pts), 20, 0.0006, 4)
    splitCache.set(key, g)
  }
  return g
}

function Mouse({ w, h, d, color }: { w: number; h: number; d: number; color: string }) {
  const vertical = h > w * 0.9
  const light = isLight(color)
  const groove = light ? '#9aa0aa' : '#050507'
  // Modelled with the buttons toward +z; turned so they point away from the user (-z).
  return (
    <group rotation={vertical ? [0, Math.PI, 0.5] : [0, Math.PI, 0]}>
      {/* base skirt */}
      <mesh scale={[w / 2 + 0.001, 0.004, d / 2 + 0.001]} position={[0, 0.002, 0]}>
        <cylinderGeometry args={[1, 1, 1, 40]} />
        <Mat c={light ? '#c9ced8' : '#0b0c10'} rough={0.6} />
      </mesh>
      <mesh geometry={MOUSE_GEO} scale={[w / 2, h, d / 2]} position={[0, 0.003, 0]} castShadow>
        <Mat c={color} rough={0.38} metal={0.12} />
      </mesh>
      {/* split line between the two buttons, following the top of the shell */}
      <mesh geometry={mouseSplit(h, d)}>
        <Mat c={groove} />
      </mesh>
      {/* scroll wheel with RGB ring */}
      <group position={[0, h * 0.93 + 0.003, d * 0.17]}>
        <mesh rotation={[0, 0, Math.PI / 2]}>
          <cylinderGeometry args={[0.0058, 0.0058, 0.0055, 20]} />
          <Mat c="#2a2d35" rough={0.9} />
        </mesh>
        {!light && (
          <mesh rotation={[0, 0, Math.PI / 2]}>
            <torusGeometry args={[0.0059, 0.0006, 6, 20]} />
            <meshBasicMaterial color="#8b5cf6" toneMapped={false} />
          </mesh>
        )}
      </group>
      {/* side buttons */}
      {[0.06, -0.12].map((z, i) => (
        <RBox key={i} s={[0.004, 0.006, d * 0.13]} p={[w * 0.47, h * 0.48, z * d]} c={shade(color, -0.2)} r={0.002} rough={0.4} />
      ))}
      {/* logo on the palm rest */}
      <mesh position={[0, h * 0.86, -d * 0.25]} rotation={[-Math.PI / 2 + 0.35, 0, 0]}>
        <circleGeometry args={[0.0055, 20]} />
        {light ? <Mat c="#9aa0aa" metal={0.6} /> : <meshBasicMaterial color="#3b82f6" toneMapped={false} />}
      </mesh>
    </group>
  )
}

function Mousepad({ w, h, d, color }: { w: number; h: number; d: number; color: string }) {
  const rgb = w > 0.85
  const glass = color === '#c9d3e6'
  return (
    <group>
      <RBox s={[w, Math.max(h, 0.003), d]} p={[0, Math.max(h, 0.003) / 2, 0]} c={color} rough={glass ? 0.08 : 0.95} metal={glass ? 0.3 : 0} r={0.012} />
      {rgb &&
        ([[0, d / 2, w, 0], [0, -d / 2, w, 0], [w / 2, 0, d, Math.PI / 2], [-w / 2, 0, d, Math.PI / 2]] as const).map(([x, z, len, ry], i) => (
          <mesh key={i} position={[x, h / 2 + 0.0005, z]} rotation={[0, ry, 0]}>
            <boxGeometry args={[len, Math.max(h, 0.003) + 0.001, 0.004]} />
            <meshStandardMaterial color="#8b5cf6" emissive={i % 2 ? '#2f7bff' : '#8b5cf6'} emissiveIntensity={2.5} toneMapped={false} />
          </mesh>
        ))}
      {!rgb && !glass && <Glow s={[w * 0.16, d * 0.05]} p={[w * 0.36, Math.max(h, 0.003) + 0.0005, d * 0.4]} rot={[-Math.PI / 2, 0, 0]} c={shade(color, 0.25)} intensity={0.25} />}
    </group>
  )
}

/* ---------- PC & audio ---------- */

function Fan({ r, p, rot, c }: { r: number; p: V3; rot?: V3; c: string }) {
  return (
    <group position={p} rotation={rot}>
      <mesh rotation={[Math.PI / 2, 0, 0]}>
        <torusGeometry args={[r, r * 0.08, 10, 40]} />
        <meshStandardMaterial color={c} emissive={c} emissiveIntensity={2.4} toneMapped={false} />
      </mesh>
      <mesh>
        <cylinderGeometry args={[r * 0.28, r * 0.28, 0.006, 16]} />
        <Mat c="#1b1c22" />
      </mesh>
      {Array.from({ length: 7 }).map((_, i) => (
        <mesh key={i} rotation={[0, (i / 7) * Math.PI * 2, 0.35]} position={[0, 0, 0]}>
          <boxGeometry args={[r * 0.9, 0.002, r * 0.3]} />
          <meshStandardMaterial color="#1f2129" transparent opacity={0.85} />
        </mesh>
      ))}
    </group>
  )
}

function PcCase({ w, h, d, color }: { w: number; h: number; d: number; color: string }) {
  const light = isLight(color)
  const inner = light ? '#dfe2e8' : '#17181d'
  const small = h < 0.32
  const t = 0.006
  const shroud = h * 0.2
  const tray = -w / 2 + 0.022
  const fanR = Math.min(w, h) * 0.3
  const pump = Math.min(0.034, d * 0.1)
  return (
    <group>
      {/* hollow chassis: tray side, roof, floor, front and back panels, open to the glass on +X */}
      <Box s={[t, h, d]} p={[-w / 2 + t / 2, h / 2, 0]} c={color} rough={0.4} metal={0.35} />
      <Box s={[w, t, d]} p={[0, h - t / 2, 0]} c={color} rough={0.4} metal={0.35} />
      <Box s={[w, t, d]} p={[0, t / 2, 0]} c={color} rough={0.4} metal={0.35} />
      <Box s={[w, h, t * 1.6]} p={[0, h / 2, d / 2 - t * 0.8]} c={color} rough={0.4} metal={0.35} />
      <Box s={[w, h, t]} p={[0, h / 2, -d / 2 + t / 2]} c={color} rough={0.45} metal={0.35} />
      {[-1, 1].map((s) => (
        <Box key={s} s={[0.008, h, 0.012]} p={[w / 2 - 0.004, h / 2, s * (d / 2 - 0.006)]} c={color} rough={0.4} metal={0.35} />
      ))}
      <Box s={[0.004, h - t * 2, d - t * 2]} p={[-w / 2 + t + 0.002, h / 2, 0]} c={inner} rough={0.7} />
      {/* power supply cover */}
      <Box s={[w - t * 2, shroud, d - t * 3]} p={[0, t + shroud / 2, 0]} c={shade(color, light ? -0.05 : 0.04)} rough={0.5} />
      {/* motherboard with heatsinks, memory and pump */}
      <Box s={[0.004, h * 0.56, d * 0.56]} p={[tray - 0.008, shroud + (h - shroud) * 0.54, -d * 0.16]} c={light ? '#c3c8d1' : '#0f1116'} rough={0.6} />
      <RBox s={[0.022, h * 0.2, 0.02]} p={[tray + 0.004, h * 0.76, -d * 0.36]} c={light ? '#eef0f3' : '#33363f'} metal={0.5} rough={0.4} />
      <RBox s={[0.02, 0.018, d * 0.2]} p={[tray + 0.004, h * 0.9, -d * 0.2]} c={light ? '#eef0f3' : '#33363f'} metal={0.5} rough={0.4} />
      <group position={[tray + 0.014, h * 0.72, -d * 0.2]} rotation={[0, 0, Math.PI / 2]}>
        <Cyl r={pump} h={0.03} p={[0, 0, 0]} c="#1b1c22" />
        <mesh position={[0, -0.016, 0]} rotation={[Math.PI / 2, 0, 0]}>
          <torusGeometry args={[pump * 0.86, 0.0028, 8, 36]} />
          <meshStandardMaterial color="#22d3ee" emissive="#22d3ee" emissiveIntensity={2.5} toneMapped={false} />
        </mesh>
      </group>
      {[0, 1, 2, 3].map((i) => (
        <group key={i} position={[tray + 0.018, h * 0.73, -d * 0.04 + i * 0.011]}>
          <Box s={[0.036, h * 0.24, 0.005]} p={[0, 0, 0]} c={light ? '#eceef2' : '#2b2d35'} metal={0.4} />
          <mesh position={[0.019, 0, 0]}>
            <boxGeometry args={[0.004, h * 0.24, 0.005]} />
            <meshStandardMaterial color="#ec4899" emissive="#ec4899" emissiveIntensity={1.8} toneMapped={false} />
          </mesh>
        </group>
      ))}
      {/* graphics card with two fans and a light bar */}
      <group position={[-w * 0.06, h * (small ? 0.5 : 0.43), -d * 0.09]}>
          <RBox s={[w * 0.62, 0.046, d * 0.68]} p={[0, 0, 0]} c={light ? '#f4f4f5' : '#24262e'} metal={0.4} r={0.006} />
          <Box s={[w * 0.62, 0.004, d * 0.66]} p={[0, 0.0245, 0]} c={light ? '#cfd3da' : '#3a3d46'} metal={0.6} rough={0.35} />
          <mesh position={[w * 0.31 + 0.001, 0.008, 0]}>
            <boxGeometry args={[0.002, 0.006, d * 0.5]} />
            <meshStandardMaterial color="#8b5cf6" emissive="#8b5cf6" emissiveIntensity={2.8} toneMapped={false} />
          </mesh>
      </group>
      {/* roof radiator, rear fan */}
      {!small && <RBox s={[w * 0.6, 0.026, d * 0.7]} p={[0, h - 0.022, 0.01]} c={light ? '#e8eaee' : '#1d1f25'} r={0.004} rough={0.6} />}
      <Fan r={fanR * 0.72} p={[0, h * 0.76, -d / 2 + 0.02]} rot={[Math.PI / 2, 0, 0]} c="#8b5cf6" />
      {/* tempered glass */}
      <mesh position={[w / 2, h / 2, 0]} rotation={[0, Math.PI / 2, 0]}>
        <planeGeometry args={[d - 0.004, h - 0.004]} />
        <meshPhysicalMaterial color="#b9c8f0" transparent opacity={0.1} roughness={0.04} metalness={0.1} clearcoat={1} depthWrite={false} />
      </mesh>
      {/* front fans behind the mesh */}
      {(small ? [0.55] : [0.76, 0.5, 0.24]).map((k, i) => (
        <Fan key={i} r={fanR} p={[0, h * k, d / 2 + 0.004]} rot={[Math.PI / 2, 0, 0]} c={i % 2 ? '#2f7bff' : '#8b5cf6'} />
      ))}
      {/* top vent, ports, power button, feet */}
      <Blocks list={vents(w, h, d)} rough={0.9} />
      <mesh position={[w * 0.25, h + 0.002, d * 0.4]}>
        <cylinderGeometry args={[0.006, 0.006, 0.003, 16]} />
        <meshStandardMaterial color="#fff" emissive="#7dd3fc" emissiveIntensity={2} toneMapped={false} />
      </mesh>
      {[0, 1].map((i) => <Box key={i} s={[0.013, 0.0015, 0.005]} p={[w * 0.08 - i * 0.022, h + 0.0008, d * 0.4]} c="#050507" />)}
      {[-1, 1].map((sx) => [-1, 1].map((sz) => <Cyl key={`${sx}${sz}`} r={0.014} h={0.012} p={[sx * w * 0.35, -0.004, sz * d * 0.4]} c={DARK} />))}
    </group>
  )
}

const ventCache = new Map<string, Block[]>()
/** Slots in the roof of a PC case. */
function vents(w: number, h: number, d: number) {
  const key = `${w}|${h}|${d}`
  let list = ventCache.get(key)
  if (!list) {
    const n = Math.max(6, Math.round((d * 0.62) / 0.012))
    list = Array.from({ length: n }, (_, i): Block => ({ p: [0, h + 0.0004, -d * 0.36 + ((d * 0.62) / n) * i], s: [w * 0.7, 0.001, 0.005], c: '#08090b' }))
    ventCache.set(key, list)
  }
  return list
}

function Driver({ r, p, ring = METAL, tweeter }: { r: number; p: V3; ring?: string; tweeter?: boolean }) {
  // Trim ring, rubber surround, cone (or dome for a tweeter) and dust cap.
  return (
    <group position={p} rotation={[Math.PI / 2, 0, 0]}>
      <mesh rotation={[Math.PI / 2, 0, 0]}>
        <torusGeometry args={[r * 1.02, r * 0.07, 10, 40]} />
        <Mat c={ring} metal={0.75} rough={0.28} />
      </mesh>
      {tweeter ? (
        <>
          <mesh position={[0, -0.002, 0]}>
            <cylinderGeometry args={[r * 0.95, r * 0.5, 0.008, 32, 1, true]} />
            <Mat c="#1a1b20" rough={0.5} metal={0.3} side={THREE.DoubleSide} />
          </mesh>
          <mesh position={[0, -0.004, 0]}>
            <sphereGeometry args={[r * 0.45, 20, 10, 0, Math.PI * 2, 0, Math.PI / 2]} />
            <Mat c="#c9ced8" rough={0.25} metal={0.8} />
          </mesh>
        </>
      ) : (
        <>
          <mesh position={[0, -0.001, 0]} rotation={[Math.PI / 2, 0, 0]} scale={[1, 1, 0.35]}>
            <torusGeometry args={[r * 0.88, r * 0.09, 8, 40]} />
            <Mat c="#0d0e12" rough={0.95} />
          </mesh>
          <mesh position={[0, -0.006, 0]}>
            <cylinderGeometry args={[r * 0.8, r * 0.32, 0.012, 40, 1, true]} />
            <Mat c="#202228" rough={0.75} side={THREE.DoubleSide} />
          </mesh>
          <mesh position={[0, -0.01, 0]} scale={[1, 0.45, 1]}>
            <sphereGeometry args={[r * 0.3, 20, 10, 0, Math.PI * 2, 0, Math.PI / 2]} />
            <Mat c="#2b2d35" rough={0.35} metal={0.45} />
          </mesh>
        </>
      )}
    </group>
  )
}

function Speaker({ w, h, d, color }: { w: number; h: number; d: number; color: string }) {
  const front = d / 2 + 0.004
  const light = isLight(color)
  const baffle = light ? shade(color, -0.08) : '#141519'
  return (
    <group>
      <RBox s={[w, h, d]} p={[0, h / 2, 0]} c={color} rough={light ? 0.5 : 0.55} metal={0.05} r={Math.min(0.016, w * 0.08)} />
      {/* front baffle, slightly proud of the cabinet */}
      <RBox s={[w * 0.94, h * 0.96, 0.008]} p={[0, h / 2, d / 2]} c={baffle} rough={0.8} r={0.006} />
      <Driver r={w * 0.33} p={[0, h * 0.36, front]} />
      <Driver r={w * 0.12} p={[0, h * 0.77, front]} ring="#a8adb6" tweeter />
      {/* bass port slot and power LED */}
      <RBox s={[w * 0.5, 0.008, 0.004]} p={[0, h * 0.09, front - 0.001]} c="#050507" r={0.003} />
      <mesh position={[w * 0.36, h * 0.06, front + 0.0005]}>
        <circleGeometry args={[0.0025, 12]} />
        <meshBasicMaterial color="#22c55e" toneMapped={false} />
      </mesh>
      {/* rubber feet */}
      {[-1, 1].flatMap((sx) => [-1, 1].map((sz) => <Cyl key={`${sx}${sz}`} r={0.006} h={0.004} p={[sx * w * 0.36, 0.002, sz * d * 0.36]} c="#0b0c10" />))}
    </group>
  )
}

function Soundbar({ w, h, d, color }: { w: number; h: number; d: number; color: string }) {
  return (
    <group>
      <RBox s={[w, h, d]} p={[0, h / 2, 0]} c={color} rough={0.5} r={Math.min(h, d) * 0.45} />
      <RBox s={[w * 0.96, h * 0.7, 0.004]} p={[0, h / 2, d / 2]} c="#0f1014" rough={0.95} r={0.002} />
      <Glow s={[w * 0.9, 0.004]} p={[0, 0.003, d / 2 + 0.002]} c="#ec4899" intensity={2.5} />
      <Glow s={[w * 0.9, 0.004]} p={[0, 0.003, -d / 2 - 0.002]} rot={[0, Math.PI, 0]} c="#2f7bff" intensity={2.5} />
    </group>
  )
}

function Microphone({ w, h, color }: { w: number; h: number; color: string }) {
  const bodyH = h * 0.46
  const r = w * 0.3
  const bodyY = h - bodyH / 2
  return (
    <group>
      <Cyl r={w / 2} r2={w / 2} h={0.016} p={[0, 0.008, 0]} c={METAL} metal={0.7} rough={0.3} />
      <Cyl r={0.006} h={bodyY - bodyH * 0.4} p={[0, (bodyY - bodyH * 0.4) / 2, 0]} c="#9aa0aa" metal={0.9} rough={0.2} />
      <mesh position={[0, bodyY - bodyH * 0.1, 0]} rotation={[Math.PI / 2, 0, 0]}>
        <torusGeometry args={[r * 1.35, 0.003, 8, 32]} />
        <Mat c="#9aa0aa" metal={0.9} rough={0.2} />
      </mesh>
      <mesh position={[0, bodyY, 0]} castShadow>
        <capsuleGeometry args={[r, bodyH - r * 2, 8, 24]} />
        <Mat c={color} rough={0.3} metal={0.45} />
      </mesh>
      <mesh position={[0, h - r * 1.05, 0]}>
        <sphereGeometry args={[r * 1.03, 20, 12]} />
        <meshStandardMaterial color="#c4c9d2" wireframe />
      </mesh>
      <mesh position={[0, bodyY - bodyH * 0.12, r + 0.001]}>
        <circleGeometry args={[0.004, 16]} />
        <meshStandardMaterial color="#ef4444" emissive="#ef4444" emissiveIntensity={3} toneMapped={false} />
      </mesh>
      {isLight(color) && (
        <mesh position={[0, 0.017, 0]} rotation={[-Math.PI / 2, 0, 0]}>
          <ringGeometry args={[w / 2 - 0.006, w / 2, 32]} />
          <meshStandardMaterial color="#8b5cf6" emissive="#8b5cf6" emissiveIntensity={2.5} toneMapped={false} />
        </mesh>
      )}
    </group>
  )
}

function Headphone({ w, h, d, color }: { w: number; h: number; d: number; color: string }) {
  const r = w / 2 - 0.022
  const cy = h - r - 0.012
  const cupR = d * 0.46
  const rgb = color === '#2b2d35'
  return (
    <group>
      {/* stand */}
      <Cyl r={0.055} h={0.012} p={[0, 0.006, 0]} c={METAL} metal={0.7} rough={0.3} />
      <Cyl r={0.007} h={cy + r - 0.006} p={[0, (cy + r) / 2, 0]} c="#9aa0aa" metal={0.9} rough={0.2} />
      <RBox s={[0.05, 0.01, 0.03]} p={[0, cy + r + 0.002, 0]} c={METAL} r={0.004} />
      {/* headband + cushion */}
      <mesh position={[0, cy, 0]} castShadow>
        <torusGeometry args={[r + 0.006, 0.008, 12, 48, Math.PI]} />
        <Mat c={color} rough={0.45} metal={0.2} />
      </mesh>
      <mesh position={[0, cy, 0]}>
        <torusGeometry args={[r - 0.004, 0.009, 12, 48, Math.PI]} />
        <Mat c="#1b1c22" rough={0.9} />
      </mesh>
      {[-1, 1].map((s) => (
        <group key={s} position={[s * (r + 0.004), cy - 0.035, 0]} rotation={[0, 0, Math.PI / 2]}>
          <Cyl r={0.004} h={0.05} p={[0, 0, 0]} c="#9aa0aa" metal={0.9} rough={0.2} rot={[0, 0, Math.PI / 2]} />
          <Cyl r={cupR} h={0.03} p={[0, -s * 0.004, 0]} c={color} rough={0.4} metal={0.25} />
          <mesh position={[0, s * 0.017, 0]} rotation={[Math.PI / 2, 0, 0]}>
            <torusGeometry args={[cupR * 0.72, cupR * 0.22, 10, 28]} />
            <Mat c="#111216" rough={0.95} />
          </mesh>
          {rgb && (
            <mesh position={[0, -s * 0.0195, 0]} rotation={[Math.PI / 2, 0, 0]}>
              <ringGeometry args={[cupR * 0.5, cupR * 0.62, 28]} />
              <meshStandardMaterial color="#2f7bff" emissive="#2f7bff" emissiveIntensity={2.5} side={THREE.DoubleSide} toneMapped={false} />
            </mesh>
          )}
        </group>
      ))}
    </group>
  )
}

/* ---------- decoration ---------- */

function Plant({ w, h, color, seed }: { w: number; h: number; color: string; seed: number }) {
  const potH = Math.min(h * (h > 0.5 ? 0.24 : 0.38), w * 1.1)
  const top = h - potH
  const small = h < 0.15
  const rosette = small && w / h > 0.8
  const pot = h > 0.5 ? '#d9d2c6' : '#e8e4dc'
  const geo = rosette ? foliage('rosette', w, top, seed) : foliage(h > 0.5 ? 'tree' : 'leafy', w, top, seed)
  return (
    <group>
      {/* saucer, tapered pot with a thick rim, soil */}
      <Cyl r={w * 0.42} r2={w * 0.38} h={Math.max(0.004, potH * 0.05)} p={[0, potH * 0.025, 0]} c={shade(pot, -0.06)} rough={0.6} metal={0} seg={40} />
      <Cyl r={w * 0.45} r2={w * 0.33} h={potH} p={[0, potH / 2, 0]} c={pot} rough={0.6} metal={0} seg={40} />
      <mesh position={[0, potH - w * 0.03, 0]} rotation={[Math.PI / 2, 0, 0]} scale={[1, 1, 1.6]}>
        <torusGeometry args={[w * 0.445, w * 0.032, 10, 40]} />
        <Mat c={pot} rough={0.55} metal={0} />
      </mesh>
      <Cyl r={w * 0.42} h={0.004} p={[0, potH + 0.001, 0]} c="#3b2a1e" rough={0.79} metal={0} />
      {small && !rosette ? (
        <>
          <mesh geometry={cactus(w * 0.27, top)} position={[0, potH - 0.002, 0]} castShadow dispose={null}>
            <Mat c={color} rough={0.7} />
          </mesh>
          <mesh geometry={cactus(w * 0.12, top * 0.5)} position={[w * 0.2, potH + top * 0.3, 0]} rotation={[0, 0, -0.5]} castShadow dispose={null}>
            <Mat c={shade(color, 0.05)} rough={0.7} />
          </mesh>
          <mesh position={[0, h - 0.002, 0]} scale={[1, 0.6, 1]}>
            <icosahedronGeometry args={[w * 0.1, 0]} />
            <Mat c="#ef7fa8" rough={0.6} />
          </mesh>
        </>
      ) : (
        <mesh geometry={geo} position={[0, potH, 0]} castShadow dispose={null}>
          <Mat c={shade(color, 0.04)} rough={0.5} metal={0} vertexColors side={THREE.DoubleSide} />
        </mesh>
      )}
    </group>
  )
}

function Lamp({ w, h, color }: { w: number; h: number; color: string }) {
  const arm1 = h * 0.55
  const arm2 = h * 0.45
  return (
    <group>
      <Cyl r={w / 2} r2={w / 2} h={0.018} p={[0, 0.009, 0]} c={color} metal={0.5} rough={0.35} />
      <group position={[0, 0.018, 0]} rotation={[0.2, 0, 0]}>
        <Cyl r={0.006} h={arm1} p={[0, arm1 / 2, 0]} c={color} metal={0.6} rough={0.3} />
        <mesh position={[0, arm1, 0]}>
          <sphereGeometry args={[0.012, 12, 8]} />
          <Mat c={METAL} metal={0.7} />
        </mesh>
        <group position={[0, arm1, 0]} rotation={[-1.25, 0, 0]}>
          <Cyl r={0.005} h={arm2 * 0.6} p={[0, arm2 * 0.3, 0]} c={color} metal={0.6} rough={0.3} />
          <group position={[0, arm2 * 0.6, 0]} rotation={[-0.9, 0, 0]}>
            <mesh castShadow>
              <coneGeometry args={[w * 0.42, h * 0.2, 28, 1, true]} />
              <Mat c={color} side={THREE.DoubleSide} metal={0.4} rough={0.35} />
            </mesh>
            <mesh position={[0, -h * 0.05, 0]}>
              <sphereGeometry args={[w * 0.14, 14, 10]} />
              <meshStandardMaterial color="#fff6d6" emissive="#ffd98a" emissiveIntensity={4} toneMapped={false} />
            </mesh>
            <pointLight position={[0, -h * 0.12, 0]} color="#ffd59a" intensity={0.8} distance={0.8} decay={2} />
          </group>
        </group>
      </group>
    </group>
  )
}

function Lightbar({ w, h, d, color }: { w: number; h: number; d: number; color: string }) {
  const r = Math.min(h, d) / 2
  return (
    <group>
      <mesh position={[0, h / 2, 0]} rotation={[0, 0, Math.PI / 2]} castShadow>
        <cylinderGeometry args={[r, r, w, 24]} />
        <Mat c="#1b1c22" metal={0.6} rough={0.3} />
      </mesh>
      <mesh position={[0, h / 2 - r * 0.6, r * 0.2]} rotation={[-Math.PI / 2 + 0.5, 0, 0]}>
        <planeGeometry args={[w * 0.94, r * 1.1]} />
        <meshStandardMaterial color={color} emissive={color} emissiveIntensity={3} toneMapped={false} />
      </mesh>
      <RBox s={[0.03, h * 1.4, d * 0.9]} p={[0, h * 0.4, -d * 0.2]} c="#1b1c22" r={0.004} />
    </group>
  )
}

function Riser({ w, h, d, color }: { w: number; h: number; d: number; color: string }) {
  const t = Math.min(0.02, h * 0.25)
  return (
    <group>
      <RBox s={[w, t, d]} p={[0, h - t / 2, 0]} c={color} rough={0.45} r={0.004} />
      {[-1, 1].map((s) => (
        <RBox key={s} s={[0.02, h - t, d * 0.92]} p={[s * (w / 2 - 0.03), (h - t) / 2, 0]} c={isLight(color) ? color : METAL} metal={0.5} r={0.004} />
      ))}
      <RBox s={[w * 0.8, 0.006, d * 0.6]} p={[0, 0.003, 0]} c={shade(color, -0.1)} r={0.002} />
    </group>
  )
}

function Mug({ w, h, color }: { w: number; h: number; color: string }) {
  const r = w * 0.38
  return (
    <group>
      <mesh position={[0, h / 2, 0]} castShadow>
        <cylinderGeometry args={[r, r * 0.92, h, 28, 1, true]} />
        <Mat c={color} rough={0.3} side={THREE.DoubleSide} />
      </mesh>
      <Cyl r={r * 0.92} h={0.004} p={[0, 0.002, 0]} c={color} rough={0.3} />
      <Cyl r={r * 0.94} h={0.002} p={[0, h * 0.82, 0]} c="#3a2214" rough={0.2} />
      <mesh position={[r + w * 0.06, h * 0.52, 0]} rotation={[0, 0, -Math.PI / 2]}>
        <torusGeometry args={[h * 0.22, w * 0.05, 10, 24, Math.PI]} />
        <Mat c={color} rough={0.3} />
      </mesh>
    </group>
  )
}

function Books({ w, h, d, color }: { w: number; h: number; d: number; color: string }) {
  const n = h > 0.12 ? 4 : 3
  const colors = [color, '#33465c', '#d9cfbd', '#b9744a']
  const t = h / n
  return (
    <group>
      {Array.from({ length: n }).map((_, i) => {
        const bw = w * (1 - i * 0.07)
        const bd = d * (1 - i * 0.05)
        const cover = Math.min(0.0025, t * 0.12)
        return (
          <group key={i} position={[((i * 7) % 3) * 0.003, t * i, 0]} rotation={[0, [0.02, -0.09, 0.14, -0.04][i], 0]}>
            {/* two covers, page block, rounded spine */}
            <Box s={[bw, cover, bd]} p={[0, cover / 2, 0]} c={colors[i]} rough={0.6} metal={0} />
            <Box s={[bw, cover, bd]} p={[0, t - cover * 1.2, 0]} c={colors[i]} rough={0.6} metal={0} />
            <Box s={[bw - 0.008, t - cover * 2.2, bd - 0.008]} p={[0, t / 2 - cover * 0.1, -0.001]} c="#f1ebdd" rough={0.79} metal={0} />
            <RBox s={[bw, t - cover * 0.2, 0.004]} p={[0, t / 2 - cover * 0.1, bd / 2 - 0.002]} c={colors[i]} rough={0.6} metal={0} />
            <Box s={[bw * 0.4, t * 0.22, 0.0008]} p={[-bw * 0.12, t * 0.5, bd / 2 + 0.0005]} c={isLight(colors[i]) ? '#4a4038' : '#e9dcc0'} rough={0.5} />
          </group>
        )
      })}
    </group>
  )
}

function GenericBox({ w, h, d, color }: { w: number; h: number; d: number; color: string }) {
  return <RBox s={[w, h, d]} p={[0, h / 2, 0]} c={color} rough={0.5} r={Math.min(w, h, d) * 0.08} />
}

/* ---------- room: floor & wall items ---------- */

const artCache = new Map<string, THREE.CanvasTexture>()

/** Abstract poster art drawn on a canvas (cached per colour + variant + aspect). */
function artTexture(color: string, variant: number, aspect: number) {
  const key = `${color}-${variant % 4}-${aspect.toFixed(2)}`
  const hit = artCache.get(key)
  if (hit) return hit
  const H = 384
  const W = Math.round(Math.max(96, Math.min(1024, H * aspect)))
  const cv = document.createElement('canvas')
  cv.width = W
  cv.height = H
  const g = cv.getContext('2d')!
  const base = new THREE.Color(color)
  const dark = '#' + base.clone().multiplyScalar(0.25).getHexString()
  const grad = g.createLinearGradient(0, 0, 0, H)
  grad.addColorStop(0, dark)
  grad.addColorStop(1, '#0b0d18')
  g.fillStyle = grad
  g.fillRect(0, 0, W, H)
  const v = variant % 4
  if (v === 0) {
    // sunset + mountains
    const sun = g.createRadialGradient(W / 2, H * 0.45, 0, W / 2, H * 0.45, H * 0.3)
    sun.addColorStop(0, '#ffe0a8')
    sun.addColorStop(0.5, color)
    sun.addColorStop(1, color + '00')
    g.fillStyle = sun
    g.fillRect(0, 0, W, H)
    for (let k = 0; k < 3; k++) {
      g.fillStyle = `rgba(10,12,28,${0.5 + k * 0.2})`
      g.beginPath()
      g.moveTo(0, H)
      for (let x = 0; x <= W; x += 16) g.lineTo(x, H * (0.55 + k * 0.12) - Math.abs(Math.sin(x / (50 + k * 30) + k)) * H * 0.18)
      g.lineTo(W, H)
      g.fill()
    }
  } else if (v === 1) {
    // circles
    for (let k = 0; k < 6; k++) {
      g.fillStyle = k % 2 ? color : '#f5f1e8'
      g.globalAlpha = 0.85
      g.beginPath()
      g.arc(W * (0.2 + ((k * 37) % 60) / 100), H * (0.2 + ((k * 53) % 60) / 100), H * (0.06 + (k % 3) * 0.06), 0, Math.PI * 2)
      g.fill()
    }
    g.globalAlpha = 1
  } else if (v === 2) {
    // stripes
    for (let k = 0; k < 9; k++) {
      g.fillStyle = k % 3 === 0 ? color : k % 3 === 1 ? '#f5f1e8' : dark
      g.fillRect(0, (H / 9) * k, W, H / 18)
    }
  } else {
    // synthwave grid
    g.strokeStyle = color
    g.lineWidth = 2
    for (let k = 0; k < 10; k++) {
      const y = H * 0.55 + (k * k * H) / 220
      g.beginPath()
      g.moveTo(0, y)
      g.lineTo(W, y)
      g.stroke()
    }
    for (let k = -8; k <= 8; k++) {
      g.beginPath()
      g.moveTo(W / 2 + k * 6, H * 0.55)
      g.lineTo(W / 2 + k * W * 0.12, H)
      g.stroke()
    }
    g.fillStyle = '#ffd38a'
    g.beginPath()
    g.arc(W / 2, H * 0.4, H * 0.16, 0, Math.PI * 2)
    g.fill()
  }
  const tex = new THREE.CanvasTexture(cv)
  tex.colorSpace = THREE.SRGBColorSpace
  artCache.set(key, tex)
  return tex
}

function Rug({ w, h, d, color }: { w: number; h: number; d: number; color: string }) {
  const round = Math.abs(w - d) < 0.05
  const edge = shade(color, isLight(color) ? -0.12 : 0.12)
  const soft = shade(color, isLight(color) ? -0.05 : 0.05)
  const fringe = useMemo(() => {
    if (round) return []
    const n = Math.round(d / 0.022)
    return [-1, 1].flatMap((s) =>
      Array.from({ length: n }, (_, i): Block => ({ p: [s * (w / 2 + 0.018), 0.003, -d / 2 + (d / n) * (i + 0.5)], s: [0.04 + ((i * 7) % 5) * 0.002, 0.004, 0.007], c: edge })),
    )
  }, [round, w, d, edge])
  if (round)
    return (
      <group>
        <Cyl r={w / 2 - 0.004} r2={w / 2} h={h} p={[0, h / 2, 0]} c={color} rough={1} metal={0} seg={72} />
        {([
          [0, 0.13, edge],
          [0.2, 0.215, edge],
          [0.27, 0.32, soft],
          [0.36, 0.375, edge],
          [0.44, 0.475, edge],
        ] as [number, number, string][]).map(([a, b, c]) => (
          <mesh key={a} position={[0, h + 0.0006, 0]} rotation={[-Math.PI / 2, 0, 0]} receiveShadow>
            <ringGeometry args={[w * a, w * b, 72]} />
            <Mat c={c} rough={1} metal={0} />
          </mesh>
        ))}
      </group>
    )
  return (
    <group>
      <RBox s={[w, h, d]} p={[0, h / 2, 0]} c={color} rough={1} metal={0} r={h * 0.45} />
      <Blocks list={fringe} rough={1} />
      {[0.46, 0.43].map((k, n) => (
        <group key={k} position={[0, h + 0.0006, 0]}>
          {[-1, 1].map((s) => (
            <Box key={'x' + s} s={[w * k * 2, 0.0005, n ? 0.008 : 0.022]} p={[0, 0, s * (d / 2 - w * (0.5 - k))]} c={edge} rough={1} metal={0} />
          ))}
          {[-1, 1].map((s) => (
            <Box key={'z' + s} s={[n ? 0.008 : 0.022, 0.0005, d - w * (0.5 - k) * 2]} p={[s * w * k, 0, 0]} c={edge} rough={1} metal={0} />
          ))}
        </group>
      ))}
      {[-0.27, -0.09, 0.09, 0.27].map((x) => (
        <Box key={x} s={[w * 0.05, 0.0005, d * 0.62]} p={[x * w, h + 0.0005, 0]} c={soft} rough={1} metal={0} />
      ))}
    </group>
  )
}

function Bed({ w, h, d, color }: { w: number; h: number; d: number; color: string }) {
  const baseH = 0.28
  const matH = 0.2
  const top = baseH + matH
  const wood = woody(color)
  const frame = shade(color, wood ? -0.06 : -0.2)
  const cover = wood ? '#e6ded1' : color
  const pw = Math.min(0.66, w * 0.46)
  const pillows = w > 1.3 ? [-w / 4, w / 4] : [0]
  const headH = h - 0.05
  const channels = Math.max(4, Math.round(w / 0.2))
  return (
    <group>
      <RBox s={[w, 0.17, d]} p={[0, 0.16, 0]} c={frame} r={0.02} rough={wood ? 0.55 : 0.9} metal={0} />
      {[-1, 1].flatMap((sx) => [-1, 1].map((sz) => <Cyl key={`${sx}${sz}`} r={0.028} r2={0.02} h={0.08} p={[sx * (w / 2 - 0.08), 0.04, sz * (d / 2 - 0.08)]} c="#5b4028" metal={0} />))}
      <Cushion s={[w - 0.05, matH + 0.05, d - 0.1]} p={[0, baseH + matH / 2 - 0.02, 0.03]} c="#f3f0ea" />
      {/* duvet hanging over the sides, turned back near the pillows, and a throw at the foot */}
      <mesh geometry={duvet(w - 0.05, d * 0.66, matH + 0.02)} position={[0, top - 0.005, d / 2 - 0.02 - d * 0.66]} castShadow receiveShadow dispose={null}>
        <Mat c={cover} rough={0.95} metal={0} side={THREE.DoubleSide} />
      </mesh>
      <Cushion s={[w + 0.02, 0.07, 0.26]} p={[0, top + 0.035, d / 2 - d * 0.66 + 0.06]} c={shade(cover, isLight(cover) ? 0.06 : 0.14)} />
      <mesh geometry={duvet(w - 0.035, 0.42, 0.13)} position={[0, top + 0.022, d / 2 - 0.62]} dispose={null}>
        <Mat c={wood ? '#a8623c' : shade(color, isLight(color) ? -0.3 : 0.2)} rough={0.95} metal={0} side={THREE.DoubleSide} />
      </mesh>
      {pillows.map((x) => (
        <group key={x}>
          <Cushion s={[pw, 0.17, 0.42]} p={[x, top + 0.17, -d / 2 + 0.2]} c="#ffffff" pinch={1} rot={[0.95, 0, 0]} />
          <Cushion s={[pw * 0.92, 0.16, 0.38]} p={[x, top + 0.1, -d / 2 + 0.38]} c="#f7f4ee" pinch={1} rot={[0.5, x > 0 ? 0.06 : -0.05, 0]} />
        </group>
      ))}
      {wood ? (
        <>
          <RBox s={[w + 0.04, headH, 0.05]} p={[0, 0.05 + headH / 2, -d / 2 + 0.025]} c={shade(color, -0.04)} r={0.012} rough={0.5} metal={0} />
          <RBox s={[w + 0.06, 0.05, 0.075]} p={[0, h - 0.02, -d / 2 + 0.035]} c={shade(color, -0.1)} r={0.012} rough={0.5} metal={0} />
        </>
      ) : (
        <>
          <RBox s={[w + 0.03, headH - 0.02, 0.04]} p={[0, 0.05 + headH / 2, -d / 2 + 0.02]} c={shade(color, -0.16)} r={0.015} rough={0.9} metal={0} />
          {Array.from({ length: channels }).map((_, i) => {
            const cw = (w + 0.04) / channels
            return <Cushion key={i} s={[cw, headH - 0.16, 0.09]} p={[-(w + 0.04) / 2 + cw * (i + 0.5), 0.21 + (headH - 0.16) / 2, -d / 2 + 0.055]} c={shade(color, -0.06)} />
          })}
        </>
      )}
    </group>
  )
}

function Sofa({ w, h, d, color }: { w: number; h: number; d: number; color: string }) {
  const seatH = 0.42
  const arm = 0.17
  const n = w > 1.6 ? 3 : 2
  const cw = (w - arm * 2) / n
  const accent = isLight(color) ? '#a8623c' : '#d9cfbd'
  return (
    <group>
      {[-1, 1].flatMap((sx) => [-1, 1].map((sz) => <Cyl key={`${sx}${sz}`} r={0.024} r2={0.014} h={0.1} p={[sx * (w / 2 - 0.09), 0.05, sz * (d / 2 - 0.09)]} c="#5b4028" metal={0} />))}
      <RBox s={[w - 0.02, seatH - 0.22, d - 0.02]} p={[0, 0.1 + (seatH - 0.22) / 2, 0]} c={shade(color, -0.07)} r={0.02} rough={0.9} metal={0} />
      <RBox s={[w - 0.06, h - 0.16, 0.13]} p={[0, 0.1 + (h - 0.16) / 2, -d / 2 + 0.07]} c={shade(color, -0.06)} r={0.03} rough={0.9} metal={0} />
      {Array.from({ length: n }).map((_, i) => {
        const x = -w / 2 + arm + cw * (i + 0.5)
        return (
          <group key={i}>
            <Cushion s={[cw + 0.012, 0.19, d - 0.2]} p={[x, seatH - 0.03, 0.09]} c={color} />
            <Cushion s={[cw + 0.012, h - seatH + 0.1, 0.22]} p={[x, seatH + (h - seatH) / 2 + 0.01, -d / 2 + 0.2]} c={color} pinch={0.25} rot={[-0.16, 0, 0]} />
          </group>
        )
      })}
      {[-1, 1].map((s) => (
        <Cushion key={s} s={[arm + 0.02, seatH + 0.12, d]} p={[s * (w / 2 - arm / 2), 0.1 + (seatH + 0.06) / 2, 0]} c={shade(color, -0.03)} />
      ))}
      <Cushion s={[0.4, 0.4, 0.15]} p={[-w / 2 + arm + 0.2, seatH + 0.22, -d / 2 + 0.38]} c={accent} pinch={1} rot={[-0.3, 0.35, 0.08]} />
      {n > 2 && <Cushion s={[0.38, 0.38, 0.15]} p={[w / 2 - arm - 0.19, seatH + 0.21, -d / 2 + 0.38]} c={shade(accent, -0.12)} pinch={1} rot={[-0.3, -0.35, -0.08]} />}
    </group>
  )
}

function Beanbag({ w, h, d, color }: { w: number; h: number; d: number; color: string }) {
  return (
    <group>
      <mesh geometry={beanbag(w, h, d)} castShadow receiveShadow dispose={null}>
        <Mat c={color} rough={0.85} metal={0} />
      </mesh>
      {/* sewn cap and carrying loop at the top */}
      <Cyl r={w * 0.035} r2={w * 0.06} h={0.012} p={[0, h - 0.002, -d * 0.2]} c={shade(color, -0.1)} rough={0.9} metal={0} />
      <mesh position={[0, h + 0.008, -d * 0.2]}>
        <torusGeometry args={[w * 0.04, 0.005, 8, 20, Math.PI]} />
        <Mat c={shade(color, -0.14)} rough={0.9} metal={0} />
      </mesh>
    </group>
  )
}

function Bookshelf({ w, h, d, color, seed }: { w: number; h: number; d: number; color: string; seed: number }) {
  const t = 0.02
  const levels = Math.max(2, Math.round(h / 0.36))
  const gap = (h - t) / levels
  const { books, decor } = useMemo(() => {
    const colors = ['#33465c', '#e4dac6', '#b9744a', '#5f7a61', '#8c3b34', '#c9a24b', '#2a2b30', '#7d6b8f', '#a9b7bd', '#d9c7b0']
    const books: Block[] = []
    const decor: { l: number; x: number; kind: number }[] = []
    let k = (seed % 9973) + 17
    const rnd = () => ((k = (k * 16807) % 2147483647) % 1000) / 1000
    for (let i = 0; i < 5; i++) rnd()
    const right = w / 2 - t - 0.01
    for (let l = 0; l < levels; l++) {
      const y = t + l * gap
      let x = -w / 2 + t + 0.008
      const stop = x + (w - 2 * t) * (0.45 + rnd() * 0.25)
      let base = Math.floor(rnd() * 10)
      while (x < stop) {
        // Short runs of a series share size and colour; between them the books differ.
        const run = rnd() < 0.35 ? 3 + Math.floor(rnd() * 3) : 1
        const bw = 0.016 + rnd() * 0.02
        const bh = Math.min(gap - 0.05, 0.19 + rnd() * 0.09)
        const bd = Math.min(d * 0.82, 0.13 + rnd() * 0.06)
        base = (base + 1 + Math.floor(rnd() * 8)) % colors.length
        for (let i = 0; i < run && x < stop; i++) {
          const z = d / 2 - 0.025 - bd / 2
          const c = colors[base]
          const cx = x + bw / 2
          books.push({ p: [cx, y + bh / 2, z], s: [bw, bh, bd], c })
          books.push({ p: [cx, y + bh - 0.0005, z - 0.003], s: [bw * 0.78, 0.004, bd * 0.94], c: '#efe8d8' })
          const band = isLight(c) ? '#5c4a3a' : '#e3cf9c'
          books.push({ p: [cx, y + bh * 0.8, z + bd / 2], s: [bw * 0.99, 0.004, 0.0012], c: band })
          books.push({ p: [cx, y + bh * 0.55, z + bd / 2], s: [bw * 0.45, bh * 0.22, 0.0012], c: band })
          x += bw + 0.0015
        }
      }
      // One book leans on the row, then a flat pile or an ornament fills the rest.
      const lh = Math.min(gap - 0.06, 0.2)
      const lean = 0.2
      books.push({ p: [x + 0.012 + (lh / 2) * Math.sin(lean), y + (lh / 2) * Math.cos(lean) + 0.002, d / 2 - 0.1], s: [0.02, lh, 0.14], c: colors[(base + 3) % 10], tilt: lean })
      const free = right - (x + 0.06)
      if (free > 0.16 && l % 2 === 0) {
        let py = y
        const n = 2 + Math.floor(rnd() * 3)
        for (let i = 0; i < n; i++) {
          const bh = 0.02 + rnd() * 0.014
          books.push({ p: [right - 0.09, py + bh / 2, 0.01], s: [0.17 - i * 0.012, bh, Math.min(d * 0.8, 0.2)], c: colors[(base + i * 3 + 5) % 10] })
          py += bh
        }
      } else if (free > 0.12) decor.push({ l, x: right - 0.07, kind: Math.floor(rnd() * 3) })
    }
    return { books, decor }
  }, [w, d, levels, gap, seed])
  return (
    <group>
      {[-1, 1].map((s) => (
        <Box key={s} s={[t, h, d]} p={[s * (w / 2 - t / 2), h / 2, 0]} c={color} rough={0.55} />
      ))}
      <Box s={[w, t, d]} p={[0, h - t / 2, 0]} c={color} rough={0.55} />
      {Array.from({ length: levels }).map((_, l) => (
        <Box key={l} s={[w - 2 * t, t, d]} p={[0, t / 2 + l * gap, 0]} c={color} rough={0.55} />
      ))}
      <Box s={[w - 2 * t, h - t, 0.006]} p={[0, h / 2, -d / 2 + 0.003]} c={shade(color, -0.1)} rough={0.7} />
      <Blocks list={books} rough={0.7} />
      {decor.map((o) => (
        <group key={o.l} position={[o.x, t + o.l * gap, 0]}>
          {o.kind === 0 ? (
            <Plant w={0.11} h={Math.min(gap - 0.04, 0.22)} color="#3f8f5f" seed={seed + o.l} />
          ) : o.kind === 1 ? (
            <mesh position={[0, 0.07, 0]} scale={[1, 1.35, 1]} castShadow>
              <sphereGeometry args={[0.052, 28, 20]} />
              <Mat c="#c98b6b" rough={0.6} metal={0} />
            </mesh>
          ) : (
            <RBox s={[0.12, 0.12, Math.min(0.16, d * 0.7)]} p={[0, 0.06, 0]} c="#cbb89a" r={0.01} rough={0.9} metal={0} />
          )}
        </group>
      ))}
    </group>
  )
}

function WallShelf({ w, h, d, color }: { w: number; h: number; d: number; color: string }) {
  const t = 0.025
  return (
    <group>
      <RBox s={[w, t, d]} p={[0, h - t / 2, 0]} c={color} r={0.004} rough={0.55} />
      {[-1, 1].map((s) => (
        <group key={s} position={[s * w * 0.32, 0, -d / 2]}>
          <Box s={[0.012, h - t, 0.012]} p={[0, (h - t) / 2, 0.006]} c={METAL} metal={0.6} rough={0.35} />
          <Box s={[0.012, 0.012, d * 0.85]} p={[0, h - t - 0.006, d * 0.425]} c={METAL} metal={0.6} rough={0.35} />
        </group>
      ))}
    </group>
  )
}

function PosterPanel({ x, pw, h, d, frame, color, seed, i, panels }: { x: number; pw: number; h: number; d: number; frame: string; color: string; seed: number; i: number; panels: number }) {
  const pic = usePicture((pw - 0.03) / (h - 0.03), { slice: [i, panels] })
  return (
    <group position={[x, 0, 0]}>
      <RBox s={[pw, h, d]} p={[0, h / 2, 0]} c={frame} r={0.004} rough={0.4} />
      {/* white mat board around the print */}
      <Box s={[pw - 0.024, h - 0.024, 0.001]} p={[0, h / 2, d / 2 + 0.0012]} c="#f4f1ea" rough={0.9} />
      <mesh position={[0, h / 2, d / 2 + 0.0034]}>
        <planeGeometry args={[pw - 0.05, h - 0.05]} />
        <meshStandardMaterial map={pic ?? artTexture(color, seed + i, pw / h)} roughness={0.55} />
      </mesh>
      {/* glass in front of the print */}
      <mesh position={[0, h / 2, d / 2 + 0.006]}>
        <planeGeometry args={[pw - 0.024, h - 0.024]} />
        <meshStandardMaterial color="#ffffff" transparent opacity={0.06} roughness={0.05} metalness={0.2} depthWrite={false} />
      </mesh>
    </group>
  )
}

function Poster({ w, h, d, color, seed }: { w: number; h: number; d: number; color: string; seed: number }) {
  const panels = w > h * 1.9 ? 3 : 1
  const gap = 0.04
  const pw = (w - gap * (panels - 1)) / panels
  const frame = panels === 1 ? '#1b1c22' : '#e8e4dc'
  return (
    <group>
      {Array.from({ length: panels }).map((_, i) => (
        <PosterPanel key={`${panels}-${i}`} x={-w / 2 + pw / 2 + i * (pw + gap)} pw={pw} h={h} d={d} frame={frame} color={color} seed={seed} i={i} panels={panels} />
      ))}
    </group>
  )
}

function WindowFrame({ w, h, d, color }: { w: number; h: number; d: number; color: string }) {
  const f = 0.05
  return (
    <group>
      {/* frame */}
      <Box s={[w, f, d]} p={[0, h - f / 2, 0]} c={color} rough={0.4} />
      <Box s={[w + 0.08, f * 0.6, d + 0.08]} p={[0, f * 0.3, 0.04]} c={color} rough={0.4} />
      {[-1, 1].map((s) => (
        <Box key={s} s={[f, h, d]} p={[s * (w / 2 - f / 2), h / 2, 0]} c={color} rough={0.4} />
      ))}
      <Box s={[f * 0.6, h - f, d * 0.6]} p={[0, h / 2, 0]} c={color} rough={0.4} />
      <Box s={[w - f, f * 0.6, d * 0.6]} p={[0, h * 0.62, 0]} c={color} rough={0.4} />
      {/* glass: the wall behind has a real opening, so the view outside shows through */}
      <mesh position={[0, h / 2, -d * 0.1]} raycast={() => null}>
        <planeGeometry args={[w - f, h - f]} />
        <meshStandardMaterial color="#dfeeff" transparent opacity={0.12} roughness={0.05} metalness={0.2} depthWrite={false} side={THREE.DoubleSide} />
      </mesh>
    </group>
  )
}

function Clock({ w, h, d, color }: { w: number; h: number; d: number; color: string }) {
  const r = Math.min(w, h) / 2
  const face = '#f5f1e8'
  const now = new Date()
  const hA = ((now.getHours() % 12) + now.getMinutes() / 60) * (Math.PI / 6)
  const mA = now.getMinutes() * (Math.PI / 30)
  return (
    <group position={[0, h / 2, 0]}>
      <mesh rotation={[Math.PI / 2, 0, 0]} castShadow>
        <cylinderGeometry args={[r, r, d, 48]} />
        <Mat c={color} rough={0.4} metal={0.3} />
      </mesh>
      <mesh position={[0, 0, d / 2 + 0.0008]}>
        <circleGeometry args={[r * 0.88, 48]} />
        <Mat c={face} rough={0.7} metal={0} />
      </mesh>
      {Array.from({ length: 12 }).map((_, i) => (
        <Box key={i} s={[0.006, i % 3 === 0 ? r * 0.16 : r * 0.08, 0.002]} p={[Math.sin((i * Math.PI) / 6) * r * 0.74, Math.cos((i * Math.PI) / 6) * r * 0.74, d / 2 + 0.002]} rot={[0, 0, -(i * Math.PI) / 6]} c="#1b1c22" />
      ))}
      <group rotation={[0, 0, -hA]}>
        <Box s={[0.008, r * 0.5, 0.002]} p={[0, r * 0.22, d / 2 + 0.004]} c="#1b1c22" />
      </group>
      <group rotation={[0, 0, -mA]}>
        <Box s={[0.005, r * 0.72, 0.002]} p={[0, r * 0.32, d / 2 + 0.006]} c="#1b1c22" />
      </group>
      <Cyl r={0.008} h={0.006} p={[0, 0, d / 2 + 0.006]} rot={[Math.PI / 2, 0, 0]} c="#ef4444" />
    </group>
  )
}

function Curtain({ w, h, d, color }: { w: number; h: number; d: number; color: string }) {
  const panelW = w * 0.3
  const folds = 7
  const rings = 8
  return (
    <group>
      <Cyl r={0.012} h={w + 0.1} p={[0, h - 0.02, 0]} rot={[0, 0, Math.PI / 2]} c={METAL} metal={0.7} rough={0.3} />
      {[-1, 1].map((s) => (
        <mesh key={'e' + s} position={[s * (w / 2 + 0.06), h - 0.02, 0]}>
          <sphereGeometry args={[0.024, 20, 14]} />
          <Mat c={METAL} metal={0.7} rough={0.35} />
        </mesh>
      ))}
      {[-1, 1].map((s) => (
        <group key={s} position={[s * (w / 2 - panelW / 2), 0, 0]}>
          <mesh geometry={curtainPanel(panelW, h - 0.05, Math.min(0.045, d * 0.36), folds)} position={[0, 0.005, 0]} castShadow receiveShadow dispose={null}>
            <Mat c={color} rough={0.95} metal={0} side={THREE.DoubleSide} />
          </mesh>
          {Array.from({ length: rings }).map((_, i) => (
            <mesh key={i} position={[-panelW / 2 + (panelW / rings) * (i + 0.5), h - 0.026, 0]} rotation={[0, Math.PI / 2, 0]}>
              <torusGeometry args={[0.017, 0.0025, 8, 20]} />
              <Mat c="#8d929c" metal={0.7} rough={0.35} />
            </mesh>
          ))}
        </group>
      ))}
    </group>
  )
}

function FloorLamp({ w, h, color }: { w: number; h: number; color: string }) {
  if (w < 0.3)
    // RGB corner tube
    return (
      <group>
        <Cyl r={w * 0.45} h={0.03} p={[0, 0.015, 0]} c="#1b1c22" metal={0.6} rough={0.35} />
        <mesh position={[0, 0.03 + (h - 0.03) / 2, 0]}>
          <cylinderGeometry args={[w * 0.14, w * 0.14, h - 0.03, 20]} />
          <meshStandardMaterial color={color} emissive={color} emissiveIntensity={3.5} toneMapped={false} />
        </mesh>
        <pointLight position={[0, h * 0.6, 0.1]} color={color} intensity={2.2} distance={3} decay={1.6} />
      </group>
    )
  return (
    <group>
      <Cyl r={w * 0.4} r2={w * 0.45} h={0.03} p={[0, 0.015, 0]} c={METAL} metal={0.6} rough={0.35} />
      <Cyl r={0.012} h={h - 0.3} p={[0, (h - 0.3) / 2 + 0.03, 0]} c={METAL} metal={0.7} rough={0.3} />
      <mesh position={[0, h - 0.14, 0]} castShadow>
        <cylinderGeometry args={[w * 0.32, w / 2, 0.28, 32, 1, true]} />
        <meshStandardMaterial color={color} side={THREE.DoubleSide} roughness={0.9} emissive="#ffcf8a" emissiveIntensity={0.35} />
      </mesh>
      <mesh position={[0, h - 0.18, 0]}>
        <sphereGeometry args={[0.04, 14, 10]} />
        <meshStandardMaterial color="#fff6d6" emissive="#ffd98a" emissiveIntensity={4} toneMapped={false} />
      </mesh>
      <pointLight position={[0, h - 0.2, 0]} color="#ffd29a" intensity={2.5} distance={4} decay={1.6} />
    </group>
  )
}

function LedStrip({ w, h, d, color }: { w: number; h: number; d: number; color: string }) {
  const n = Math.max(1, Math.min(3, Math.round(w / 0.8)))
  return (
    <group>
      <Box s={[w, h, d * 0.5]} p={[0, h / 2, -d * 0.25]} c="#1b1c22" />
      <mesh position={[0, h / 2, d * 0.05]}>
        <boxGeometry args={[w, h * 0.6, d * 0.5]} />
        <meshStandardMaterial color={color} emissive={color} emissiveIntensity={4} toneMapped={false} />
      </mesh>
      {Array.from({ length: n }).map((_, i) => (
        <pointLight key={i} position={[-w / 2 + (w / n) * (i + 0.5), h / 2, 0.25]} color={color} intensity={1.6} distance={2.6} decay={1.6} />
      ))}
    </group>
  )
}

function SideTable({ w, h, d, color }: { w: number; h: number; d: number; color: string }) {
  const drawer = h < 0.53
  const t = 0.03
  return (
    <group>
      <RBox s={[w, t, d]} p={[0, h - t / 2, 0]} c={color} r={0.006} rough={0.55} />
      {drawer ? (
        <>
          <RBox s={[w - 0.02, h - t - 0.08, d - 0.02]} p={[0, 0.08 + (h - t - 0.08) / 2, 0]} c={color} r={0.006} rough={0.55} />
          <Box s={[w - 0.06, 0.003, 0.002]} p={[0, 0.08 + (h - t - 0.08) / 2, d / 2 - 0.009]} c={shade(color, -0.2)} />
          {[0.25, 0.75].map((k) => (
            <Cyl key={k} r={0.008} h={0.014} p={[0, 0.08 + (h - t - 0.08) * k, d / 2 - 0.004]} rot={[Math.PI / 2, 0, 0]} c="#c9a227" metal={0.8} rough={0.3} />
          ))}
          {[-1, 1].flatMap((sx) => [-1, 1].map((sz) => <Cyl key={`${sx}${sz}`} r={0.012} r2={0.008} h={0.08} p={[sx * (w / 2 - 0.04), 0.04, sz * (d / 2 - 0.04)]} c="#3a2a1e" />))}
        </>
      ) : (
        <>
          {[-1, 1].flatMap((sx) => [-1, 1].map((sz) => <Cyl key={`${sx}${sz}`} r={0.014} r2={0.01} h={h - t} p={[sx * (w / 2 - 0.05), (h - t) / 2, sz * (d / 2 - 0.05)]} c={shade(color, -0.15)} />))}
          <Box s={[w - 0.1, 0.015, d - 0.1]} p={[0, h * 0.3, 0]} c={color} rough={0.6} />
        </>
      )}
    </group>
  )
}

function NeonSign({ w, h, d, color }: { w: number; h: number; d: number; color: string }) {
  const curve = useMemo(() => {
    const pts: THREE.Vector3[] = []
    for (let i = 0; i <= 40; i++) {
      const t = i / 40
      pts.push(new THREE.Vector3(-w * 0.4 + t * w * 0.8, h / 2 + Math.sin(t * Math.PI * 3) * h * 0.28, d / 2 + 0.008))
    }
    return new THREE.CatmullRomCurve3(pts)
  }, [w, h, d])
  return (
    <group>
      <RBox s={[w, h, d * 0.4]} p={[0, h / 2, -d * 0.2]} c="#ffffff" r={0.01} rough={0.1} metal={0} />
      <mesh>
        <tubeGeometry args={[curve, 80, Math.min(0.008, h * 0.04), 8, false]} />
        <meshStandardMaterial color={color} emissive={color} emissiveIntensity={4} toneMapped={false} />
      </mesh>
      <pointLight position={[0, h / 2, 0.25]} color={color} intensity={1.4} distance={2.2} decay={1.6} />
    </group>
  )
}

/* ---------- accessories (gadgets on the desk) ---------- */

function Webcam({ w, h, d, color }: { w: number; h: number; d: number; color: string }) {
  const bodyH = h * 0.42
  const y = h - bodyH / 2
  return (
    <group>
      <Cyl r={d * 0.42} h={0.006} p={[0, 0.003, 0]} c={DARK} />
      <Cyl r={0.004} h={y - bodyH / 2} p={[0, (y - bodyH / 2) / 2, 0]} c={METAL} metal={0.6} />
      <RBox s={[w, bodyH, d * 0.7]} p={[0, y, 0]} c={color} r={bodyH * 0.45} rough={0.4} />
      <Cyl r={bodyH * 0.34} h={0.006} p={[0, y, d * 0.35 + 0.002]} rot={[Math.PI / 2, 0, 0]} c="#0a0b0e" rough={0.1} metal={0.5} />
      <Cyl r={bodyH * 0.2} h={0.004} p={[0, y, d * 0.35 + 0.005]} rot={[Math.PI / 2, 0, 0]} c="#1d3b6e" rough={0.05} metal={0.8} />
      <mesh position={[w * 0.32, y, d * 0.35 + 0.002]}>
        <circleGeometry args={[0.002, 10]} />
        <meshStandardMaterial color="#ffffff" emissive="#ffffff" emissiveIntensity={2} toneMapped={false} />
      </mesh>
    </group>
  )
}

function Gamepad({ w, h, d, color }: { w: number; h: number; d: number; color: string }) {
  const accent = isLight(color) ? '#1b1c22' : '#e5e7eb'
  const top = h * 0.75
  return (
    <group>
      <RBox s={[w * 0.62, h * 0.55, d * 0.62]} p={[0, h * 0.35, -d * 0.08]} c={color} r={h * 0.25} rough={0.45} />
      {[-1, 1].map((s) => (
        <mesh key={s} position={[s * w * 0.3, h * 0.33, d * 0.12]} scale={[1, 0.62, 1.35]} castShadow>
          <sphereGeometry args={[w * 0.17, 24, 16]} />
          <Mat c={color} rough={0.45} />
        </mesh>
      ))}
      {[[-0.14, 0.1], [0.08, 0.2]].map(([x, z], i) => (
        <group key={i} position={[x * w, top, z * d - d * 0.08]}>
          <Cyl r={w * 0.045} h={h * 0.12} p={[0, 0, 0]} c="#16171c" />
          <Cyl r={w * 0.055} h={h * 0.06} p={[0, h * 0.08, 0]} c="#2a2c33" rough={0.9} />
        </group>
      ))}
      {['#22c55e', '#ef4444', '#3b82f6', '#eab308'].map((c, i) => (
        <Cyl key={c} r={w * 0.022} h={h * 0.08} p={[w * 0.2 + [0, 0.05, 0, -0.05][i] * w, top - h * 0.02, -d * 0.12 + [-0.06, 0, 0.06, 0][i] * d]} c={c} rough={0.3} />
      ))}
      <Box s={[w * 0.09, h * 0.06, w * 0.03]} p={[-w * 0.2, top - h * 0.03, -d * 0.12]} c={accent} />
      <Box s={[w * 0.03, h * 0.06, w * 0.09]} p={[-w * 0.2, top - h * 0.03, -d * 0.12]} c={accent} />
    </group>
  )
}

function Console({ w, h, d, color }: { w: number; h: number; d: number; color: string }) {
  const core = isLight(color) ? '#15161b' : '#2b2e36'
  return (
    <group>
      <RBox s={[w * 1.6, h * 0.03, d * 0.5]} p={[0, h * 0.015, 0]} c={DARK} r={0.004} />
      <RBox s={[w * 0.56, h * 0.97, d * 0.96]} p={[0, h * 0.515, 0]} c={core} r={0.01} />
      {[-1, 1].map((s) => (
        <RBox key={s} s={[w * 0.22, h * 0.97, d]} p={[s * w * 0.39, h * 0.515, 0]} c={color} r={0.02} rough={0.35} />
      ))}
      <Glow s={[0.004, h * 0.8]} p={[-w * 0.27, h * 0.52, d / 2 + 0.002]} c="#3b82f6" intensity={2.5} />
      <Glow s={[0.004, h * 0.8]} p={[w * 0.27, h * 0.52, d / 2 + 0.002]} c="#3b82f6" intensity={2.5} />
    </group>
  )
}

function Tablet({ w, h, d, color }: { w: number; h: number; d: number; color: string }) {
  return (
    <group>
      <RBox s={[w, h, d]} p={[0, h / 2, 0]} c={color} r={Math.min(h * 0.45, 0.01)} rough={0.5} />
      <mesh position={[w * 0.06, h + 0.0006, 0]} rotation={[-Math.PI / 2, 0, 0]}>
        <planeGeometry args={[w * 0.72, d * 0.78]} />
        <Mat c={shade(color, -0.06)} rough={0.85} />
      </mesh>
      {[0, 1, 2, 3].map((i) => (
        <RBox key={i} s={[w * 0.06, 0.003, d * 0.1]} p={[-w * 0.4, h + 0.0015, (-0.3 + i * 0.2) * d]} c="#2a2c33" r={0.001} />
      ))}
      <group position={[w * 0.18, h + 0.005, d * 0.05]} rotation={[0, 0.5, Math.PI / 2]}>
        <Cyl r={0.0045} r2={0.003} h={Math.min(0.15, d * 0.8)} p={[0, 0, 0]} c="#2a2c33" metal={0.3} />
      </group>
    </group>
  )
}

function Phone({ w, h, d, color, variant }: { w: number; h: number; d: number; color: string; variant: number }) {
  const tilt = -0.28
  const pw = w * 0.86
  const ph = h * 0.86
  return (
    <group>
      <RBox s={[w, 0.008, d]} p={[0, 0.004, 0]} c={METAL} r={0.003} metal={0.6} rough={0.35} />
      <RBox s={[w * 0.5, h * 0.75, 0.006]} p={[0, h * 0.38, -d * 0.25]} rot={[tilt, 0, 0]} c={METAL} r={0.002} metal={0.6} rough={0.35} />
      <RBox s={[w, 0.012, 0.012]} p={[0, 0.014, d * 0.18]} c={METAL} r={0.004} metal={0.6} />
      <group position={[0, ph / 2 + 0.012, d * 0.05]} rotation={[tilt, 0, 0]}>
        <RBox s={[pw, ph, 0.009]} p={[0, 0, 0]} c={color} r={0.004} rough={0.3} metal={0.4} />
        <Screen w={pw * 0.92} h={ph * 0.94} z={0.0047} variant={variant} />
      </group>
    </group>
  )
}

function MacroPad({ w, h, d, color }: { w: number; h: number; d: number; color: string }) {
  const cols = w > d * 1.5 ? 5 : 3
  const rows = w > 0.15 && cols === 5 ? 3 : cols === 3 ? 2 : 3
  const kw = (w * 0.82) / cols
  const kd = (d * 0.7) / rows
  const keyColors = ['#2f7bff', '#8b5cf6', '#ec4899', '#22c55e', '#f59e0b', '#06b6d4']
  return (
    <group rotation={[0.12, 0, 0]} position={[0, 0, 0]}>
      <RBox s={[w, h * 0.6, d]} p={[0, h * 0.3, 0]} c={color} r={0.006} rough={0.4} />
      {Array.from({ length: rows * cols }).map((_, i) => {
        const cx = (i % cols) - (cols - 1) / 2
        const cz = Math.floor(i / cols) - (rows - 1) / 2
        return (
          <group key={i} position={[cx * kw, h * 0.6, cz * kd + d * 0.05]}>
            <RBox s={[kw * 0.82, h * 0.3, kd * 0.82]} p={[0, h * 0.15, 0]} c="#0f1014" r={0.002} />
            <Glow s={[kw * 0.66, kd * 0.66]} p={[0, h * 0.3 + 0.0008, 0]} rot={[-Math.PI / 2, 0, 0]} c={keyColors[(i * 7) % keyColors.length]} intensity={1.6} />
          </group>
        )
      })}
    </group>
  )
}

function HeadphoneStand({ w, h, d, color }: { w: number; h: number; d: number; color: string }) {
  const r = Math.min(w, d) / 2
  return (
    <group>
      <Cyl r={r} h={0.014} p={[0, 0.007, 0]} c={color} rough={0.4} metal={0.3} />
      <mesh position={[0, 0.0145, 0]} rotation={[-Math.PI / 2, 0, 0]}>
        <ringGeometry args={[r * 0.82, r * 0.92, 40]} />
        <meshStandardMaterial color="#8b5cf6" emissive="#8b5cf6" emissiveIntensity={2.2} toneMapped={false} />
      </mesh>
      <Cyl r={0.008} h={h - 0.03} p={[0, (h - 0.03) / 2 + 0.014, 0]} c={color} metal={0.5} rough={0.3} />
      <mesh position={[0, h - 0.035, 0]} rotation={[0, 0, 0]} castShadow>
        <torusGeometry args={[Math.min(w * 0.42, 0.06), 0.009, 12, 24, Math.PI]} />
        <Mat c={color} metal={0.5} rough={0.3} />
      </mesh>
    </group>
  )
}

function DeskFan({ w, h, d, color }: { w: number; h: number; d: number; color: string }) {
  const r = Math.min(w, h) * 0.42
  const cy = h - r - 0.005
  return (
    <group>
      <Cyl r={Math.min(w, d) * 0.4} h={0.02} p={[0, 0.01, 0]} c={color} rough={0.4} />
      <Cyl r={0.01} h={cy} p={[0, cy / 2, 0]} c={color} rough={0.4} />
      <group position={[0, cy, 0]}>
        <mesh castShadow>
          <torusGeometry args={[r, 0.006, 10, 40]} />
          <Mat c={color} rough={0.4} />
        </mesh>
        {Array.from({ length: 6 }).map((_, i) => (
          <Box key={i} s={[r * 2, 0.002, 0.002]} p={[0, 0, d * 0.12]} rot={[0, 0, (i * Math.PI) / 6]} c={shade(color, -0.2)} />
        ))}
        <Fan r={r * 0.92} p={[0, 0, 0]} rot={[Math.PI / 2, 0, 0]} c={isLight(color) ? '#cbd5e1' : '#3b4252'} />
        <Cyl r={r * 0.32} h={d * 0.4} p={[0, 0, -d * 0.2]} rot={[Math.PI / 2, 0, 0]} c={color} rough={0.4} />
      </group>
    </group>
  )
}

function PenCup({ w, h, color }: { w: number; h: number; color: string }) {
  const r = w / 2
  const pens = ['#2f7bff', '#ef4444', '#1b1c22', '#f59e0b', '#22c55e']
  return (
    <group>
      <Cyl r={r} h={h * 0.62} p={[0, h * 0.31, 0]} c={color} rough={0.6} seg={24} />
      <Cyl r={r * 0.86} h={0.002} p={[0, h * 0.62, 0]} c={shade(color, -0.25)} seg={24} />
      {pens.map((c, i) => {
        const a = (i / pens.length) * Math.PI * 2
        return <Cyl key={c} r={0.0045} h={h * 0.75} p={[Math.cos(a) * r * 0.45, h * 0.6, Math.sin(a) * r * 0.45]} rot={[Math.sin(a) * 0.18, 0, -Math.cos(a) * 0.18]} c={c} seg={10} />
      })}
    </group>
  )
}

function PhotoFrame({ w, h, d, color, seed }: { w: number; h: number; d: number; color: string; seed: number }) {
  const tilt = -0.18
  const pic = usePicture((w * 0.8) / (h * 0.78))
  return (
    <group>
      <group position={[0, h / 2, d * 0.2]} rotation={[tilt, 0, 0]}>
        <RBox s={[w, h * 0.98, 0.012]} p={[0, 0, 0]} c={color} r={0.003} rough={0.5} />
        <mesh position={[0, 0, 0.0065]}>
          <planeGeometry args={[w * 0.8, h * 0.78]} />
          <meshBasicMaterial map={pic ?? artTexture('#f59e0b', seed, w / h)} toneMapped={false} />
        </mesh>
      </group>
      <Box s={[w * 0.12, h * 0.85, 0.004]} p={[0, h * 0.42, -d * 0.15]} rot={[0.35, 0, 0]} c={shade(color, -0.15)} />
    </group>
  )
}

function Printer({ w, h, d, color }: { w: number; h: number; d: number; color: string }) {
  const bodyH = h * 0.72
  return (
    <group>
      <RBox s={[w, bodyH, d * 0.8]} p={[0, bodyH / 2, d * 0.1]} c={color} r={0.01} rough={0.5} />
      <RBox s={[w * 0.98, h * 0.06, d * 0.78]} p={[0, bodyH + h * 0.03, d * 0.1]} c={shade(color, isLight(color) ? -0.08 : 0.08)} r={0.006} />
      <Box s={[w * 0.6, 0.004, d * 0.06]} p={[0, bodyH * 0.35, d / 2 + 0.002]} c="#0b0c10" />
      <Box s={[w * 0.5, h * 0.38, 0.006]} p={[0, bodyH + h * 0.14, -d * 0.32]} rot={[-0.35, 0, 0]} c={shade(color, -0.1)} />
      <Box s={[w * 0.46, h * 0.36, 0.002]} p={[0, bodyH + h * 0.16, -d * 0.31]} rot={[-0.35, 0, 0]} c="#fafafa" rough={0.9} />
      <Glow s={[w * 0.12, h * 0.07]} p={[w * 0.3, bodyH * 0.75, d / 2 + 0.002]} c="#38bdf8" intensity={1.4} />
    </group>
  )
}

function Figure({ w, h, color }: { w: number; h: number; color: string }) {
  const baseH = h * 0.07
  const s = h - baseH
  const skin = '#f2c6a0'
  return (
    <group>
      <Cyl r={w * 0.45} h={baseH} p={[0, baseH / 2, 0]} c={DARK} rough={0.3} metal={0.3} />
      <group position={[0, baseH, 0]}>
        {[-1, 1].map((k) => (
          <mesh key={k} position={[k * s * 0.07, s * 0.2, 0]} castShadow>
            <capsuleGeometry args={[s * 0.055, s * 0.28, 4, 12]} />
            <Mat c={shade(color, -0.25)} />
          </mesh>
        ))}
        <mesh position={[0, s * 0.53, 0]} castShadow>
          <capsuleGeometry args={[s * 0.13, s * 0.2, 6, 16]} />
          <Mat c={color} rough={0.45} />
        </mesh>
        {[-1, 1].map((k) => (
          <mesh key={k} position={[k * s * 0.17, s * 0.55, 0]} rotation={[0, 0, k * 0.25]} castShadow>
            <capsuleGeometry args={[s * 0.04, s * 0.22, 4, 10]} />
            <Mat c={color} rough={0.45} />
          </mesh>
        ))}
        <mesh position={[0, s * 0.84, 0]} castShadow>
          <sphereGeometry args={[s * 0.13, 20, 16]} />
          <Mat c={skin} rough={0.6} />
        </mesh>
        {[-1, 1].map((k) => (
          <group key={'f' + k}>
            <mesh position={[k * s * 0.05, s * 0.835, s * 0.118]} scale={[0.8, 1.3, 0.4]}>
              <sphereGeometry args={[s * 0.02, 14, 10]} />
              <Mat c="#1b1c22" rough={0.35} />
            </mesh>
            <mesh position={[k * s * 0.07, s * 0.035, s * 0.02]} scale={[1, 0.7, 1.5]}>
              <sphereGeometry args={[s * 0.065, 16, 12]} />
              <Mat c="#2b2d35" rough={0.5} />
            </mesh>
            <mesh position={[k * s * 0.215, s * 0.4, 0]}>
              <sphereGeometry args={[s * 0.045, 16, 12]} />
              <Mat c={skin} rough={0.6} />
            </mesh>
          </group>
        ))}
        {/* belt, chest mark, swept fringe */}
        <Cyl r={s * 0.134} h={s * 0.035} p={[0, s * 0.42, 0]} c="#2b2d35" />
        <Cyl r={s * 0.045} h={s * 0.01} p={[0, s * 0.6, s * 0.128]} rot={[Math.PI / 2, 0, 0]} c="#f1ebdd" />
        {[-0.5, -0.15, 0.2, 0.55].map((a) => (
          <mesh key={a} position={[Math.sin(a) * s * 0.115, s * 0.925, Math.cos(a) * s * 0.105]} rotation={[2.5, 0, -a * 0.8]}>
            <coneGeometry args={[s * 0.034, s * 0.09, 8]} />
            <Mat c={shade(color, 0.1)} rough={0.5} />
          </mesh>
        ))}
        <mesh position={[0, s * 0.9, -s * 0.02]} scale={[1.08, 0.8, 1.08]} castShadow>
          <sphereGeometry args={[s * 0.135, 20, 16, 0, Math.PI * 2, 0, Math.PI / 2]} />
          <Mat c={shade(color, 0.1)} rough={0.5} />
        </mesh>
      </group>
    </group>
  )
}

function Aquarium({ w, h, d, color }: { w: number; h: number; d: number; color: string }) {
  const baseH = h * 0.08
  const tankH = h * 0.84
  const fish = ['#f97316', '#facc15', '#f43f5e']
  return (
    <group>
      <RBox s={[w, baseH, d]} p={[0, baseH / 2, 0]} c={DARK} r={0.004} />
      <Box s={[w * 0.96, tankH * 0.12, d * 0.94]} p={[0, baseH + tankH * 0.06, 0]} c="#c9b28a" rough={0.95} />
      <mesh position={[0, baseH + tankH * 0.5, 0]}>
        <boxGeometry args={[w * 0.96, tankH * 0.86, d * 0.94]} />
        <meshStandardMaterial color={color} emissive={color} emissiveIntensity={0.5} transparent opacity={0.5} roughness={0.1} depthWrite={false} />
      </mesh>
      <mesh position={[0, baseH + tankH / 2, 0]}>
        <boxGeometry args={[w, tankH, d]} />
        <meshStandardMaterial color="#e0f2fe" transparent opacity={0.12} roughness={0.05} depthWrite={false} />
      </mesh>
      {[-0.3, -0.1, 0.25].map((x, i) => (
        <Cyl key={i} r={0.004} h={tankH * (0.4 + i * 0.12)} p={[x * w, baseH + tankH * (0.32 + i * 0.06), -d * 0.2]} c="#16a34a" rough={0.8} seg={8} />
      ))}
      {fish.map((c, i) => (
        <mesh key={c} position={[(-0.2 + i * 0.22) * w, baseH + tankH * (0.4 + (i % 2) * 0.2), (i - 1) * d * 0.15]} scale={[1.8, 1, 0.7]}>
          <sphereGeometry args={[Math.min(w, h) * 0.04, 12, 10]} />
          <meshStandardMaterial color={c} emissive={c} emissiveIntensity={0.4} />
        </mesh>
      ))}
      <RBox s={[w, h * 0.06, d]} p={[0, baseH + tankH + h * 0.03, 0]} c={DARK} r={0.004} />
      <Glow s={[w * 0.8, d * 0.5]} p={[0, baseH + tankH - 0.001, 0]} rot={[Math.PI / 2, 0, 0]} c="#e0f2fe" intensity={1.5} />
    </group>
  )
}

function Amp({ w, h, d, color }: { w: number; h: number; d: number; color: string }) {
  return (
    <group>
      <RBox s={[w, h, d]} p={[0, h / 2, 0]} c={color} r={0.006} rough={0.35} metal={0.6} />
      <Cyl r={h * 0.32} h={0.014} p={[w * 0.22, h / 2, d / 2 + 0.007]} rot={[Math.PI / 2, 0, 0]} c="#c0c4cc" metal={0.8} rough={0.25} />
      <Cyl r={h * 0.16} h={0.01} p={[-w * 0.36, h * 0.45, d / 2 + 0.005]} rot={[Math.PI / 2, 0, 0]} c="#16171c" />
      <Glow s={[w * 0.26, h * 0.32]} p={[-w * 0.08, h * 0.55, d / 2 + 0.002]} c="#22d3ee" intensity={1.3} />
    </group>
  )
}

function RingLight({ w, h, d, color }: { w: number; h: number; d: number; color: string }) {
  const r = w / 2 - 0.012
  const cy = h - w / 2
  return (
    <group>
      {[0, 1, 2].map((i) => (
        <Cyl key={i} r={0.004} h={Math.min(0.14, d * 0.9)} p={[Math.cos((i * 2 * Math.PI) / 3) * 0.04, 0.03, Math.sin((i * 2 * Math.PI) / 3) * 0.04]} rot={[Math.sin((i * 2 * Math.PI) / 3) * 1.1, 0, -Math.cos((i * 2 * Math.PI) / 3) * 1.1]} c={color} metal={0.4} />
      ))}
      <Cyl r={0.006} h={cy} p={[0, cy / 2, 0]} c={color} metal={0.4} rough={0.4} />
      <group position={[0, cy, 0]}>
        <mesh castShadow>
          <torusGeometry args={[r, 0.012, 12, 48]} />
          <meshStandardMaterial color="#fff7ed" emissive="#fff7ed" emissiveIntensity={2.2} toneMapped={false} />
        </mesh>
        <RBox s={[0.07, 0.14, 0.01]} p={[0, 0, 0.01]} c={DARK} r={0.004} />
      </group>
      <pointLight position={[0, cy, 0.1]} intensity={0.6} distance={1.2} color="#fff7ed" />
    </group>
  )
}

/* ---------- room: floor furniture ---------- */

function Drawer({ w, h, d, color }: { w: number; h: number; d: number; color: string }) {
  const n = h > 0.8 ? 4 : 3
  const caster = 0.04
  const front = isLight(color) ? shade(color, -0.04) : shade(color, 0.06)
  return (
    <group>
      {[-1, 1].flatMap((sx) => [-1, 1].map((sz) => <Cyl key={`${sx}${sz}`} r={0.018} h={caster} p={[sx * (w / 2 - 0.04), caster / 2, sz * (d / 2 - 0.04)]} c={DARK} />))}
      <RBox s={[w, h - caster, d]} p={[0, caster + (h - caster) / 2, 0]} c={color} r={0.006} rough={0.5} />
      {Array.from({ length: n }).map((_, i) => {
        const dh = (h - caster - 0.03) / n
        const y = caster + 0.015 + dh * (i + 0.5)
        return (
          <group key={i}>
            <RBox s={[w * 0.94, dh * 0.92, 0.012]} p={[0, y, d / 2 + 0.002]} c={front} r={0.003} />
            <Box s={[w * 0.3, 0.008, 0.012]} p={[0, y + dh * 0.25, d / 2 + 0.012]} c="#9aa0aa" metal={0.7} rough={0.3} />
          </group>
        )
      })}
    </group>
  )
}

function Footrest({ w, h, d, color }: { w: number; h: number; d: number; color: string }) {
  const tilt = Math.atan2(h * 0.6, d)
  return (
    <group>
      {[-1, 1].map((s) => (
        <Box key={s} s={[0.025, 0.02, d * 0.9]} p={[s * (w / 2 - 0.03), 0.01, 0]} c={METAL} metal={0.5} />
      ))}
      <Box s={[0.02, h * 0.7, 0.02]} p={[0, h * 0.35, -d * 0.3]} c={METAL} metal={0.5} />
      <group position={[0, h * 0.62, 0]} rotation={[tilt, 0, 0]}>
        <RBox s={[w, 0.022, d]} p={[0, 0, 0]} c={color} r={0.008} rough={0.7} />
        {Array.from({ length: 6 }).map((_, i) => (
          <Box key={i} s={[w * 0.9, 0.003, 0.008]} p={[0, 0.012, (-0.4 + i * 0.16) * d]} c={shade(color, -0.15)} />
        ))}
      </group>
    </group>
  )
}

function MiniFridge({ w, h, d, color }: { w: number; h: number; d: number; color: string }) {
  return (
    <group>
      <RBox s={[w, h, d]} p={[0, h / 2, 0]} c={color} r={0.01} rough={0.35} metal={0.25} />
      <Box s={[w * 0.98, 0.004, 0.004]} p={[0, h * 0.995, d / 2]} c={shade(color, -0.2)} />
      <Box s={[0.004, h * 0.96, 0.004]} p={[-w * 0.47, h / 2, d / 2 + 0.001]} c={shade(color, -0.2)} />
      <RBox s={[0.018, h * 0.35, 0.025]} p={[w * 0.38, h * 0.62, d / 2 + 0.014]} c="#9aa0aa" r={0.006} metal={0.8} rough={0.25} />
      <Glow s={[w * 0.12, 0.012]} p={[-w * 0.25, h * 0.9, d / 2 + 0.002]} c="#38bdf8" intensity={1.5} />
    </group>
  )
}

function TrashBin({ w, h, color }: { w: number; h: number; color: string }) {
  const r = w / 2
  return (
    <group>
      <Cyl r={r * 0.98} r2={r * 0.82} h={h * 0.94} p={[0, h * 0.47, 0]} c={color} rough={0.5} seg={32} />
      <Cyl r={r} h={h * 0.06} p={[0, h * 0.97, 0]} c={shade(color, -0.15)} rough={0.4} seg={32} />
      <Cyl r={r * 0.9} h={0.003} p={[0, h + 0.0015, 0]} c="#0b0c10" seg={32} />
    </group>
  )
}

function AirPurifier({ w, h, color }: { w: number; h: number; color: string }) {
  const r = w / 2
  return (
    <group>
      <Cyl r={r} h={h * 0.96} p={[0, h * 0.48, 0]} c={color} rough={0.5} seg={36} />
      {Array.from({ length: 10 }).map((_, i) => (
        <Cyl key={i} r={r + 0.001} h={0.004} p={[0, h * (0.08 + i * 0.045), 0]} c={shade(color, -0.12)} seg={36} />
      ))}
      <Cyl r={r * 0.96} h={h * 0.04} p={[0, h * 0.98, 0]} c="#1b1c22" seg={36} />
      <mesh position={[0, h + 0.0005, 0]} rotation={[-Math.PI / 2, 0, 0]}>
        <ringGeometry args={[r * 0.55, r * 0.68, 36]} />
        <meshStandardMaterial color="#38bdf8" emissive="#38bdf8" emissiveIntensity={2} toneMapped={false} />
      </mesh>
    </group>
  )
}

/* ---------- room: on the wall ---------- */

function WallTV({ w, h, d, color, variant }: { w: number; h: number; d: number; color: string; variant: number }) {
  return (
    <group position={[0, h / 2, 0]}>
      <Box s={[w * 0.3, h * 0.3, d * 0.5]} p={[0, 0, -d * 0.2]} c={METAL} metal={0.6} />
      <RBox s={[w, h, d * 0.5]} p={[0, 0, d * 0.2]} c={color} r={0.006} rough={0.3} metal={0.3} />
      <Screen w={w * 0.97} h={h * 0.94} z={d * 0.45 + 0.001} variant={variant} />
    </group>
  )
}

const pegCache = new Map<string, THREE.CanvasTexture>()
function pegTexture(color: string) {
  let t = pegCache.get(color)
  if (t) return t
  const c = document.createElement('canvas')
  c.width = c.height = 128
  const g = c.getContext('2d')!
  g.fillStyle = color
  g.fillRect(0, 0, 128, 128)
  g.fillStyle = 'rgba(0,0,0,0.55)'
  for (let y = 0; y < 4; y++) for (let x = 0; x < 4; x++) {
    g.beginPath()
    g.arc(16 + x * 32, 16 + y * 32, 4.5, 0, Math.PI * 2)
    g.fill()
  }
  t = new THREE.CanvasTexture(c)
  t.wrapS = t.wrapT = THREE.RepeatWrapping
  t.colorSpace = THREE.SRGBColorSpace
  pegCache.set(color, t)
  return t
}

function Pegboard({ w, h, d, color }: { w: number; h: number; d: number; color: string }) {
  const tex = useMemo(() => {
    const t = pegTexture(color).clone()
    t.repeat.set(w / 0.16, h / 0.16)
    t.needsUpdate = true
    return t
  }, [color, w, h])
  const fz = d / 2
  return (
    <group>
      <mesh position={[0, h / 2, -d / 4]} castShadow receiveShadow>
        <boxGeometry args={[w, h, d / 2]} />
        <meshStandardMaterial map={tex} roughness={0.7} />
      </mesh>
      {/* a small shelf with things, a hook with a cup, a ruler */}
      <Box s={[w * 0.35, 0.012, d * 2.5]} p={[-w * 0.22, h * 0.35, fz + d * 0.9]} c={shade(color, -0.2)} />
      <Cyl r={0.025} h={0.06} p={[-w * 0.3, h * 0.35 + 0.036, fz + d]} c="#f59e0b" />
      <Box s={[0.05, 0.08, 0.04]} p={[-w * 0.14, h * 0.35 + 0.046, fz + d]} c="#2f7bff" />
      <Cyl r={0.003} h={d * 3} p={[w * 0.2, h * 0.7, fz + d]} rot={[Math.PI / 2, 0, 0]} c="#9aa0aa" metal={0.7} />
      <Cyl r={0.022} h={0.07} p={[w * 0.2, h * 0.6, fz + d * 1.6]} c="#22c55e" />
      <Box s={[0.03, h * 0.5, 0.004]} p={[w * 0.38, h * 0.5, fz + 0.004]} c="#e5e7eb" />
    </group>
  )
}

function AcousticPanels({ w, h, d, color }: { w: number; h: number; d: number; color: string }) {
  const cell = Math.min(0.3, Math.max(0.15, Math.min(w, h) / 3))
  const cols = Math.max(1, Math.round(w / cell))
  const rows = Math.max(1, Math.round(h / cell))
  const cw = w / cols
  const ch = h / rows
  const alt = shade(color, -0.12)
  return (
    <group>
      {Array.from({ length: rows * cols }).map((_, i) => {
        const cx = i % cols
        const cy = Math.floor(i / cols)
        const odd = (cx + cy) % 2 === 1
        return <RBox key={i} s={[cw * 0.94, ch * 0.94, odd ? d : d * 0.7]} p={[(cx + 0.5) * cw - w / 2, (cy + 0.5) * ch, odd ? 0 : -d * 0.15]} c={odd ? alt : color} r={0.006} rough={0.95} />
      })}
    </group>
  )
}

function Whiteboard({ w, h, d, color }: { w: number; h: number; d: number; color: string }) {
  const ink = ['#2f7bff', '#ef4444', '#16a34a']
  return (
    <group>
      <RBox s={[w, h, d]} p={[0, h / 2, 0]} c={color} r={0.006} metal={0.6} rough={0.3} />
      <mesh position={[0, h / 2, d / 2 + 0.0008]}>
        <planeGeometry args={[w - 0.03, h - 0.03]} />
        <Mat c="#f8fafc" rough={0.25} />
      </mesh>
      {ink.map((c, i) => (
        <Box key={c} s={[w * (0.5 - i * 0.12), 0.004, 0.001]} p={[-w * 0.1, h * (0.75 - i * 0.12), d / 2 + 0.002]} c={c} />
      ))}
      <Box s={[w * 0.18, h * 0.22, 0.001]} p={[w * 0.28, h * 0.6, d / 2 + 0.002]} c="#fde68a" />
      <Box s={[w * 0.5, 0.015, 0.045]} p={[0, 0.0075, d / 2 + 0.02]} c={color} metal={0.6} />
      {ink.map((c, i) => (
        <Cyl key={c} r={0.007} h={0.12} p={[(-0.12 + i * 0.08) * w, 0.022, d / 2 + 0.025]} rot={[0, 0, Math.PI / 2]} c={c} seg={10} />
      ))}
    </group>
  )
}


/* ---------- room furniture ---------- */

function Handle({ p, h = 0.12, gold }: { p: V3; h?: number; gold?: boolean }) {
  return <Box s={[0.012, h, 0.02]} p={p} c={gold ? '#c9a227' : METAL} metal={0.8} rough={0.3} />
}

function Wardrobe({ w, h, d, color }: { w: number; h: number; d: number; color: string }) {
  const n = w > 1.5 ? 4 : w > 1.1 ? 3 : 2
  const dw = (w - 0.02) / n
  const line = shade(color, -0.18)
  return (
    <group>
      <Box s={[w, 0.06, d - 0.04]} p={[0, 0.03, -0.01]} c={line} />
      <RBox s={[w, h - 0.06, d]} p={[0, 0.06 + (h - 0.06) / 2, 0]} c={color} r={0.008} rough={0.55} />
      {Array.from({ length: n - 1 }).map((_, i) => (
        <Box key={i} s={[0.004, h - 0.1, 0.004]} p={[-w / 2 + 0.01 + dw * (i + 1), 0.06 + (h - 0.06) / 2, d / 2 + 0.001]} c={line} />
      ))}
      {Array.from({ length: n }).map((_, i) => {
        const cx = -w / 2 + 0.01 + dw * (i + 0.5)
        const side = i % 2 === 0 ? 1 : -1
        return <Handle key={i} p={[cx + side * (dw / 2 - 0.05), h * 0.52, d / 2 + 0.012]} h={0.22} />
      })}
      <Box s={[w + 0.02, 0.03, d + 0.02]} p={[0, h - 0.015, 0]} c={shade(color, -0.06)} />
    </group>
  )
}

function Door({ w, h, d, color }: { w: number; h: number; d: number; color: string }) {
  const f = 0.06
  const frame = shade(color, -0.12)
  return (
    <group>
      <Box s={[w + f * 2, f, d + 0.02]} p={[0, h + f / 2, 0]} c={frame} />
      {[-1, 1].map((s) => (
        <Box key={s} s={[f, h + f, d + 0.02]} p={[s * (w / 2 + f / 2), (h + f) / 2, 0]} c={frame} />
      ))}
      <RBox s={[w, h, d * 0.6]} p={[0, h / 2, 0]} c={color} r={0.006} rough={0.6} />
      {[0.72, 0.3].map((k) => (
        <Box key={k} s={[w * 0.7, h * (k > 0.5 ? 0.36 : 0.3), 0.004]} p={[0, h * k, d * 0.3 + 0.002]} c={shade(color, -0.07)} />
      ))}
      <Cyl r={0.025} h={0.02} p={[w / 2 - 0.08, h * 0.48, d * 0.3 + 0.01]} rot={[Math.PI / 2, 0, 0]} c="#c9c9c9" metal={0.9} rough={0.25} />
      <Box s={[0.11, 0.018, 0.018]} p={[w / 2 - 0.12, h * 0.48, d * 0.3 + 0.03]} c="#c9c9c9" metal={0.9} rough={0.25} />
    </group>
  )
}

function MirrorGlass({ w, h, z }: { w: number; h: number; z: number }) {
  return (
    <mesh position={[0, 0, z]}>
      <planeGeometry args={[w, h]} />
      <meshStandardMaterial color="#cfdbe6" metalness={0.95} roughness={0.06} envMapIntensity={1.4} />
    </mesh>
  )
}

function Mirror({ w, h, d, color }: { w: number; h: number; d: number; color: string }) {
  const round = Math.abs(w - h) < 0.05
  if (round) {
    const r = w / 2
    return (
      <group position={[0, h / 2, 0]}>
        <mesh rotation={[Math.PI / 2, 0, 0]} castShadow>
          <cylinderGeometry args={[r, r, d, 48]} />
          <Mat c={color} metal={0.8} rough={0.3} />
        </mesh>
        <mesh position={[0, 0, d / 2 + 0.001]}>
          <circleGeometry args={[r - 0.03, 48]} />
          <meshStandardMaterial color="#cfdbe6" metalness={0.95} roughness={0.06} />
        </mesh>
      </group>
    )
  }
  return (
    <group>
      <RBox s={[w, h, d]} p={[0, h / 2, 0]} c={color} r={0.01} />
      <group position={[0, h / 2, 0]}>
        <MirrorGlass w={w - 0.05} h={h - 0.05} z={d / 2 + 0.001} />
      </group>
    </group>
  )
}

function Dresser({ w, h, d, color }: { w: number; h: number; d: number; color: string }) {
  const top = 0.76
  const line = shade(color, -0.18)
  const mh = Math.max(0.3, h - top - 0.06)
  const mw = Math.min(w * 0.7, 0.7)
  return (
    <group>
      <RBox s={[w, 0.03, d]} p={[0, top - 0.015, 0]} c={color} r={0.006} />
      {/* drawers left, open knee space right */}
      <RBox s={[w * 0.42, top - 0.1, d - 0.02]} p={[-w / 2 + w * 0.21, 0.07 + (top - 0.1) / 2, 0]} c={color} r={0.006} />
      {[0.25, 0.5, 0.75].map((k) => (
        <group key={k}>
          <Box s={[w * 0.4, 0.003, 0.002]} p={[-w / 2 + w * 0.21, 0.07 + (top - 0.1) * k, d / 2 - 0.009]} c={line} />
          <Handle p={[-w / 2 + w * 0.21, 0.07 + (top - 0.1) * (k - 0.125), d / 2 + 0.005]} h={0.012} gold />
        </group>
      ))}
      <Box s={[0.03, top - 0.03, d - 0.04]} p={[w / 2 - 0.02, (top - 0.03) / 2, 0]} c={color} />
      <Box s={[w * 0.4, 0.07, 0.03]} p={[-w / 2 + w * 0.21, 0.035, d / 2 - 0.03]} c={line} />
      {/* mirror on top */}
      <RBox s={[mw, mh, 0.03]} p={[0, top + 0.03 + mh / 2, -d / 2 + 0.06]} c={color} r={0.012} />
      <group position={[0, top + 0.03 + mh / 2, -d / 2 + 0.06]}>
        <MirrorGlass w={mw - 0.05} h={mh - 0.05} z={0.016} />
      </group>
      <Cyl r={0.025} h={0.08} p={[w * 0.28, top + 0.04, 0.02]} c="#f4c3c8" seg={16} />
      <Cyl r={0.018} h={0.11} p={[w * 0.34, top + 0.055, -0.02]} c="#2b2d35" seg={16} />
    </group>
  )
}

function CoffeeTable({ w, h, d, color }: { w: number; h: number; d: number; color: string }) {
  const round = Math.abs(w - d) < 0.05
  if (round) {
    return (
      <group>
        <Cyl r={w / 2} h={0.03} p={[0, h - 0.015, 0]} c={color} seg={48} rough={0.4} metal={0} />
        <Cyl r={0.04} h={h - 0.04} p={[0, (h - 0.03) / 2, 0]} c={shade(color, -0.25)} />
        <Cyl r={w * 0.28} r2={w * 0.3} h={0.02} p={[0, 0.01, 0]} c={shade(color, -0.25)} seg={36} />
      </group>
    )
  }
  return (
    <group>
      <RBox s={[w, 0.035, d]} p={[0, h - 0.018, 0]} c={color} r={0.01} rough={0.5} />
      <Box s={[w - 0.08, 0.02, d - 0.08]} p={[0, 0.12, 0]} c={shade(color, -0.06)} />
      {[-1, 1].flatMap((sx) => [-1, 1].map((sz) => <Box key={`${sx}${sz}`} s={[0.035, h - 0.035, 0.035]} p={[sx * (w / 2 - 0.04), (h - 0.035) / 2, sz * (d / 2 - 0.04)]} c={shade(color, -0.2)} />))}
      <Box s={[0.18, 0.025, 0.24]} p={[w * 0.18, h + 0.012, 0]} c="#3d5a80" rough={0.8} />
    </group>
  )
}

function TvStand({ w, h, d, color }: { w: number; h: number; d: number; color: string }) {
  const line = shade(color, -0.2)
  const n = w > 1.4 ? 3 : 2
  const cw = (w - 0.04) / n
  return (
    <group>
      {[-1, 1].flatMap((sx) => [-1, 1].map((sz) => <Cyl key={`${sx}${sz}`} r={0.014} r2={0.009} h={0.1} p={[sx * (w / 2 - 0.06), 0.05, sz * (d / 2 - 0.06)]} c={line} />))}
      <RBox s={[w, h - 0.1, d]} p={[0, 0.1 + (h - 0.1) / 2, 0]} c={color} r={0.008} rough={0.55} />
      {Array.from({ length: n }).map((_, i) => {
        const cx = -w / 2 + 0.02 + cw * (i + 0.5)
        return i === Math.floor(n / 2) ? (
          // open middle shelf with a console
          <group key={i}>
            <Box s={[cw - 0.03, h - 0.16, 0.01]} p={[cx, 0.1 + (h - 0.1) / 2, d / 2 - 0.004]} c={DARK} />
            <Box s={[0.26, 0.05, 0.2]} p={[cx, 0.16, d / 2 - 0.12]} c="#f1f1f1" />
          </group>
        ) : (
          <group key={i}>
            <Box s={[cw - 0.03, h - 0.16, 0.004]} p={[cx, 0.1 + (h - 0.1) / 2, d / 2 + 0.001]} c={shade(color, -0.05)} />
            <Handle p={[cx, 0.1 + (h - 0.1) * 0.8, d / 2 + 0.008]} h={0.012} />
          </group>
        )
      })}
    </group>
  )
}

function Aircon({ w, h, d, color }: { w: number; h: number; d: number; color: string }) {
  return (
    <group>
      <RBox s={[w, h, d]} p={[0, h / 2, 0]} c={color} r={0.04} rough={0.35} metal={0} />
      <Box s={[w * 0.92, 0.03, 0.06]} p={[0, 0.05, d / 2 - 0.02]} c={shade(color, -0.12)} rot={[0.5, 0, 0]} />
      <Box s={[w * 0.92, 0.004, 0.002]} p={[0, h * 0.62, d / 2 + 0.001]} c={shade(color, -0.1)} />
      <Glow s={[0.04, 0.012]} p={[w * 0.36, h * 0.38, d / 2 + 0.002]} c="#38bdf8" intensity={1.5} />
    </group>
  )
}

function Armchair({ w, h, d, color }: { w: number; h: number; d: number; color: string }) {
  const seatH = 0.42
  const arm = 0.15
  return (
    <group>
      {[-1, 1].flatMap((sx) => [-1, 1].map((sz) => <Cyl key={`${sx}${sz}`} r={0.022} r2={0.012} h={0.13} p={[sx * (w / 2 - 0.09), 0.065, sz * (d / 2 - 0.09)]} c="#5b4028" metal={0} rot={[sz * 0.1, 0, -sx * 0.1]} />))}
      <RBox s={[w - 0.03, 0.17, d - 0.03]} p={[0, 0.205, 0]} c={shade(color, -0.07)} r={0.03} rough={0.9} metal={0} />
      <Cushion s={[w - 0.02, h - 0.14, 0.2]} p={[0, 0.14 + (h - 0.14) / 2, -d / 2 + 0.11]} c={shade(color, -0.03)} rot={[-0.08, 0, 0]} />
      <Cushion s={[w - arm * 2 + 0.03, h - seatH - 0.04, 0.17]} p={[0, seatH + (h - seatH) / 2 - 0.01, -d / 2 + 0.23]} c={color} pinch={0.3} rot={[-0.14, 0, 0]} />
      <Cushion s={[w - arm * 2 + 0.03, 0.19, d - 0.16]} p={[0, seatH - 0.03, 0.08]} c={color} />
      {[-1, 1].map((s) => (
        <Cushion key={s} s={[arm + 0.02, seatH + 0.08, d - 0.03]} p={[s * (w / 2 - arm / 2), 0.13 + (seatH + 0.04) / 2, 0.01]} c={shade(color, -0.03)} />
      ))}
      <Cushion s={[0.34, 0.34, 0.13]} p={[0.05, seatH + 0.18, -d / 2 + 0.36]} c={shade(color, isLight(color) ? -0.22 : 0.2)} pinch={1} rot={[-0.3, 0.2, 0.06]} />
    </group>
  )
}

const CLOTHES = ['#3d5a80', '#e9e3d5', '#98473e', '#2b2d35', '#7a9e7e', '#d4a373']
function ClothesRack({ w, h, d, color }: { w: number; h: number; d: number; color: string }) {
  const r = 0.012
  return (
    <group>
      <Box s={[w, 0.03, d]} p={[0, 0.12, 0]} c={shade(color, 0.05)} />
      {[-1, 1].map((s) => (
        <group key={s}>
          <Cyl r={r} h={h} p={[s * (w / 2 - 0.02), h / 2, 0]} c={color} metal={0.7} rough={0.35} />
          <Box s={[0.03, 0.02, d]} p={[s * (w / 2 - 0.02), 0.01, 0]} c={color} />
        </group>
      ))}
      <Cyl r={r} h={w} p={[0, h - 0.02, 0]} rot={[0, 0, Math.PI / 2]} c={color} metal={0.7} rough={0.35} />
      {CLOTHES.map((c, i) => {
        const x = -w / 2 + 0.12 + (i * (w - 0.24)) / (CLOTHES.length - 1)
        const len = 0.55 + ((i * 37) % 5) * 0.08
        return (
          <group key={i}>
            <Cushion s={[0.07, len, Math.min(d - 0.04, 0.42)]} p={[x, h - 0.09 - len / 2, 0]} c={c} pinch={0.35} />
            <mesh position={[x, h - 0.035, 0]} rotation={[0, Math.PI / 2, 0]}>
              <torusGeometry args={[0.02, 0.0022, 8, 18, Math.PI * 1.4]} />
              <Mat c="#9aa0aa" metal={0.8} rough={0.3} />
            </mesh>
          </group>
        )
      })}
      {[-0.2, 0.05, 0.3].map((x, i) => (
        <RBox key={i} s={[0.1, 0.06, 0.22]} p={[x * w, 0.165, 0]} c={['#f1f1f1', '#2b2d35', '#c2410c'][i]} r={0.02} />
      ))}
    </group>
  )
}

function ShoeRack({ w, h, d, color }: { w: number; h: number; d: number; color: string }) {
  const n = 4
  const gap = h / n
  const SHOES = ['#f1f1f1', '#2b2d35', '#c2410c', '#3d5a80', '#d4a373']
  return (
    <group>
      {[-1, 1].map((s) => <Box key={s} s={[0.02, h, d]} p={[s * (w / 2 - 0.01), h / 2, 0]} c={color} />)}
      {Array.from({ length: n }).map((_, i) => {
        const y = 0.03 + i * gap
        return (
          <group key={i}>
            <Box s={[w - 0.04, 0.015, d]} p={[0, y, 0]} c={color} />
            {[-1, 0, 1].map((k) => (
              <RBox key={k} s={[0.1, 0.07, d * 0.85]} p={[k * w * 0.3, y + 0.045, 0]} c={SHOES[(i * 3 + k + 1) % SHOES.length]} r={0.025} rough={0.8} metal={0} />
            ))}
          </group>
        )
      })}
      <Box s={[w, 0.02, d]} p={[0, h - 0.01, 0]} c={color} />
    </group>
  )
}

function StandFan({ w, h, color }: { w: number; h: number; color: string }) {
  const r = Math.min(w, h * 0.35) / 2
  const cy = h - r
  return (
    <group>
      <Cyl r={w * 0.4} r2={w * 0.42} h={0.04} p={[0, 0.02, 0]} c={color} seg={32} />
      <Cyl r={0.015} h={cy} p={[0, cy / 2, 0]} c={color} metal={0.4} />
      <group position={[0, cy, 0.02]}>
        <Cyl r={0.06} h={0.12} p={[0, 0, -0.08]} rot={[Math.PI / 2, 0, 0]} c={color} />
        {/* wire cage: rim, inner ring and spokes, front and back */}
        {[-0.045, 0.045].map((z) => (
          <group key={z} position={[0, 0, z]}>
            {[1, 0.66].map((k) => (
              <mesh key={k}>
                <torusGeometry args={[r * k, k === 1 ? 0.006 : 0.002, 8, 48]} />
                <Mat c={shade(color, -0.1)} />
              </mesh>
            ))}
            {Array.from({ length: 12 }).map((_, i) => (
              <Box key={i} s={[r * 2, 0.0025, 0.0025]} p={[0, 0, 0]} rot={[0, 0, (i * Math.PI) / 12]} c={shade(color, -0.1)} />
            ))}
          </group>
        ))}
        {[0, 1, 2].map((i) => (
          <mesh key={i} rotation={[0, 0, (i * Math.PI * 2) / 3]} position={[0, 0, 0.005]}>
            <boxGeometry args={[r * 0.85, r * 0.42, 0.006]} />
            <meshStandardMaterial color="#9fd3f5" transparent opacity={0.75} roughness={0.3} />
          </mesh>
        ))}
        <Cyl r={0.035} h={0.03} p={[0, 0, 0.02]} rot={[Math.PI / 2, 0, 0]} c={color} />
      </group>
    </group>
  )
}

function CeilingLamp({ w, h, color }: { w: number; h: number; color: string }) {
  const shadeH = Math.min(0.22, h * 0.4)
  return (
    <group>
      <Cyl r={0.05} h={0.02} p={[0, h - 0.01, 0]} c={color} />
      <Cyl r={0.003} h={h - shadeH} p={[0, shadeH + (h - shadeH) / 2, 0]} c="#111" seg={6} />
      <mesh position={[0, shadeH / 2, 0]} castShadow>
        <cylinderGeometry args={[w * 0.12, w / 2, shadeH, 36, 1, true]} />
        <Mat c={color} side={THREE.DoubleSide} rough={0.4} />
      </mesh>
      <mesh position={[0, 0.03, 0]}>
        <sphereGeometry args={[0.04, 16, 12]} />
        <meshStandardMaterial color="#fff3d6" emissive="#ffd28a" emissiveIntensity={2.5} toneMapped={false} />
      </mesh>
    </group>
  )
}

export const EquipmentModel = memo(function EquipmentModel(props: Props) {
  return (
    <ArtCtx.Provider value={props.image}>
      <ModelSwitch {...props} />
    </ArtCtx.Provider>
  )
})

function ModelSwitch({ kind, size, color, seed = '', pcBuild }: Props) {
  const w = Math.max(size.w, 0.1) / 100
  const h = Math.max(size.h, 0.1) / 100
  const d = Math.max(size.d, 0.1) / 100
  const variant = hash(seed)
  switch (kind) {
    case 'desk':
      return <Desk w={w} h={h} d={d} color={color} />
    case 'deskLShape':
      return <DeskL w={w} h={h} d={d} color={color} />
    case 'monitor':
      return <Monitor w={w} h={h} d={d} color={color} variant={variant} />
    case 'monitorUltrawide':
      return <UltrawideMonitor w={w} h={h} d={d} color={color} variant={variant} />
    case 'laptop':
      return <Laptop w={w} h={h} d={d} color={color} variant={variant} />
    case 'keyboard':
      return <Keyboard w={w} h={h} d={d} color={color} />
    case 'mouse':
      return <Mouse w={w} h={h} d={d} color={color} />
    case 'mousepad':
      return <Mousepad w={w} h={h} d={d} color={color} />
    case 'pccase':
      return pcBuild ? (
        <Suspense fallback={<PcCase w={w} h={h} d={d} color={color} />}>
          <PcBuildInRoom build={pcBuild} w={w} h={h} d={d} />
        </Suspense>
      ) : (
        <PcCase w={w} h={h} d={d} color={color} />
      )
    case 'speaker':
      return <Speaker w={w} h={h} d={d} color={color} />
    case 'soundbar':
      return <Soundbar w={w} h={h} d={d} color={color} />
    case 'microphone':
      return <Microphone w={w} h={h} color={color} />
    case 'headphone':
      return <Headphone w={w} h={h} d={d} color={color} />
    case 'chair':
      return <Chair w={w} h={h} d={d} color={color} />
    case 'plant':
      return <Plant w={w} h={h} color={color} seed={variant} />
    case 'lamp':
      return <Lamp w={w} h={h} color={color} />
    case 'lightbar':
      return <Lightbar w={w} h={h} d={d} color={color} />
    case 'riser':
      return <Riser w={w} h={h} d={d} color={color} />
    case 'mug':
      return <Mug w={w} h={h} color={color} />
    case 'books':
      return <Books w={w} h={h} d={d} color={color} />
    case 'rug':
      return <Rug w={w} h={h} d={d} color={color} />
    case 'bed':
      return <Bed w={w} h={h} d={d} color={color} />
    case 'sofa':
      return <Sofa w={w} h={h} d={d} color={color} />
    case 'beanbag':
      return <Beanbag w={w} h={h} d={d} color={color} />
    case 'bookshelf':
      return <Bookshelf w={w} h={h} d={d} color={color} seed={variant} />
    case 'wallshelf':
      return <WallShelf w={w} h={h} d={d} color={color} />
    case 'poster':
      return <Poster w={w} h={h} d={d} color={color} seed={variant} />
    case 'window':
      return <WindowFrame w={w} h={h} d={d} color={color} />
    case 'clock':
      return <Clock w={w} h={h} d={d} color={color} />
    case 'curtain':
      return <Curtain w={w} h={h} d={d} color={color} />
    case 'floorlamp':
      return <FloorLamp w={w} h={h} color={color} />
    case 'ledstrip':
      return <LedStrip w={w} h={h} d={d} color={color} />
    case 'sidetable':
      return <SideTable w={w} h={h} d={d} color={color} />
    case 'neonsign':
      return <NeonSign w={w} h={h} d={d} color={color} />
    case 'webcam':
      return <Webcam w={w} h={h} d={d} color={color} />
    case 'gamepad':
      return <Gamepad w={w} h={h} d={d} color={color} />
    case 'console':
      return <Console w={w} h={h} d={d} color={color} />
    case 'tablet':
      return <Tablet w={w} h={h} d={d} color={color} />
    case 'phone':
      return <Phone w={w} h={h} d={d} color={color} variant={variant} />
    case 'macropad':
      return <MacroPad w={w} h={h} d={d} color={color} />
    case 'headstand':
      return <HeadphoneStand w={w} h={h} d={d} color={color} />
    case 'deskfan':
      return <DeskFan w={w} h={h} d={d} color={color} />
    case 'pencup':
      return <PenCup w={w} h={h} color={color} />
    case 'frame':
      return <PhotoFrame w={w} h={h} d={d} color={color} seed={variant} />
    case 'printer':
      return <Printer w={w} h={h} d={d} color={color} />
    case 'figure':
      return <Figure w={w} h={h} color={color} />
    case 'aquarium':
      return <Aquarium w={w} h={h} d={d} color={color} />
    case 'amp':
      return <Amp w={w} h={h} d={d} color={color} />
    case 'ringlight':
      return <RingLight w={w} h={h} d={d} color={color} />
    case 'drawer':
      return <Drawer w={w} h={h} d={d} color={color} />
    case 'footrest':
      return <Footrest w={w} h={h} d={d} color={color} />
    case 'minifridge':
      return <MiniFridge w={w} h={h} d={d} color={color} />
    case 'trashbin':
      return <TrashBin w={w} h={h} color={color} />
    case 'airpurifier':
      return <AirPurifier w={w} h={h} color={color} />
    case 'tv':
      return <WallTV w={w} h={h} d={d} color={color} variant={variant} />
    case 'pegboard':
      return <Pegboard w={w} h={h} d={d} color={color} />
    case 'acoustic':
      return <AcousticPanels w={w} h={h} d={d} color={color} />
    case 'whiteboard':
      return <Whiteboard w={w} h={h} d={d} color={color} />
    case 'wardrobe':
      return <Wardrobe w={w} h={h} d={d} color={color} />
    case 'door':
      return <Door w={w} h={h} d={d} color={color} />
    case 'mirror':
      return <Mirror w={w} h={h} d={d} color={color} />
    case 'dresser':
      return <Dresser w={w} h={h} d={d} color={color} />
    case 'coffeetable':
      return <CoffeeTable w={w} h={h} d={d} color={color} />
    case 'tvstand':
      return <TvStand w={w} h={h} d={d} color={color} />
    case 'aircon':
      return <Aircon w={w} h={h} d={d} color={color} />
    case 'armchair':
      return <Armchair w={w} h={h} d={d} color={color} />
    case 'clothesrack':
      return <ClothesRack w={w} h={h} d={d} color={color} />
    case 'shoerack':
      return <ShoeRack w={w} h={h} d={d} color={color} />
    case 'standfan':
      return <StandFan w={w} h={h} color={color} />
    case 'ceilinglamp':
      return <CeilingLamp w={w} h={h} color={color} />
    default:
      return <GenericBox w={w} h={h} d={d} color={color} />
  }
}
