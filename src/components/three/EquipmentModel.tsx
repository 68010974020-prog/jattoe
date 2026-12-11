import { memo, useLayoutEffect, useMemo, useRef, type ReactNode } from 'react'
import { RoundedBox } from '@react-three/drei'
import * as THREE from 'three'
import type { ModelKind, Size } from '../../types'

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
}

type V3 = [number, number, number]

const METAL = '#2a2d35'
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

function Mat({ c, rough = 0.55, metal = 0.1, ...rest }: { c: string; rough?: number; metal?: number } & Partial<THREE.MeshStandardMaterialParameters>) {
  return <meshStandardMaterial color={c} roughness={rough} metalness={metal} {...(rest as object)} />
}

function RBox({ s, p, c, r = 0.004, rough = 0.5, metal = 0.1, rot }: { s: V3; p: V3; c: string; r?: number; rough?: number; metal?: number; rot?: V3 }) {
  const radius = Math.min(r, s[0] / 2.01, s[1] / 2.01, s[2] / 2.01)
  return (
    <RoundedBox args={s} radius={Math.max(radius, 0.0005)} smoothness={3} position={p} rotation={rot} castShadow receiveShadow>
      <Mat c={c} rough={rough} metal={metal} />
    </RoundedBox>
  )
}

function Box({ s, p, c, rough = 0.6, metal = 0.1, rot, children }: { s: V3; p: V3; c: string; rough?: number; metal?: number; rot?: V3; children?: ReactNode }) {
  return (
    <mesh position={p} rotation={rot} castShadow receiveShadow>
      <boxGeometry args={s} />
      <Mat c={c} rough={rough} metal={metal} />
      {children}
    </mesh>
  )
}

function Cyl({ r, r2, h, p, c, rot, seg = 28, rough = 0.5, metal = 0.2 }: { r: number; r2?: number; h: number; p: V3; c: string; rot?: V3; seg?: number; rough?: number; metal?: number }) {
  return (
    <mesh position={p} rotation={rot} castShadow receiveShadow>
      <cylinderGeometry args={[r, r2 ?? r, h, seg]} />
      <Mat c={c} rough={rough} metal={metal} />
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
  return (
    <mesh position={[0, 0, z]}>
      <planeGeometry args={[w, h]} />
      <meshBasicMaterial map={screenTexture(variant)} toneMapped={false} />
    </mesh>
  )
}

/* ---------- furniture ---------- */

function DeskFrame({ w, h, d, top }: { w: number; h: number; d: number; top: number }) {
  // Modern T-leg frame: two columns, feet, top rails and a cable tray.
  const legX = w / 2 - 0.09
  const colH = h - top
  return (
    <group>
      {[-1, 1].map((s) => (
        <group key={s} position={[s * legX, 0, 0]}>
          <RBox s={[0.07, colH - 0.02, 0.05]} p={[0, colH / 2, 0]} c={METAL} metal={0.7} rough={0.3} r={0.006} />
          <RBox s={[0.06, 0.03, d * 0.85]} p={[0, 0.015, 0]} c={METAL} metal={0.7} rough={0.3} r={0.008} />
          <RBox s={[0.05, 0.025, d * 0.8]} p={[0, colH - 0.0125, 0]} c={METAL} metal={0.7} rough={0.3} />
          {[-1, 1].map((f) => (
            <Cyl key={f} r={0.012} h={0.008} p={[0, 0.004, f * d * 0.4]} c="#0b0c10" />
          ))}
        </group>
      ))}
      <RBox s={[legX * 2, 0.04, 0.03]} p={[0, colH - 0.05, -d * 0.25]} c={METAL} metal={0.6} />
      <RBox s={[w * 0.6, 0.05, 0.12]} p={[0, colH - 0.06, -d * 0.32]} c="#1b1d24" rough={0.8} r={0.004} />
    </group>
  )
}

function Desk({ w, h, d, color }: { w: number; h: number; d: number; color: string }) {
  const t = 0.028
  return (
    <group>
      <RBox s={[w, t, d]} p={[0, h - t / 2, 0]} c={color} rough={0.42} r={0.008} />
      <Box s={[w - 0.004, 0.003, d - 0.004]} p={[0, h - t + 0.0005, 0]} c={shade(color, -0.12)} />
      <DeskFrame w={w} h={h} d={d} top={t} />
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
      <RBox s={[w, t, mainD]} p={[0, h - t / 2, zMain]} c={color} rough={0.42} r={0.008} />
      <RBox s={[sideW, t, d - mainD + 0.01]} p={[-w / 2 + sideW / 2, h - t / 2, -d / 2 + mainD + (d - mainD) / 2 - 0.005]} c={color} rough={0.42} r={0.008} />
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

function Chair({ w, h, d, color }: { w: number; h: number; d: number; color: string }) {
  const seatY = Math.min(0.48, h * 0.4)
  const seatT = 0.08
  const backH = h - seatY - seatT - 0.02
  const gaming = h > 1.22
  const accent = shade(color, -0.25)
  const frame = isLight(color) ? '#c9ced8' : METAL
  return (
    <group>
      {/* 5-star base with casters */}
      {Array.from({ length: 5 }).map((_, i) => (
        <group key={i} rotation={[0, (i / 5) * Math.PI * 2, 0]}>
          <RBox s={[0.04, 0.035, w * 0.42]} p={[0, 0.085, w * 0.2]} rot={[0.12, 0, 0]} c={frame} metal={0.7} rough={0.3} r={0.01} />
          <mesh position={[0, 0.03, w * 0.4]} rotation={[0, 0, Math.PI / 2]} castShadow>
            <cylinderGeometry args={[0.03, 0.03, 0.03, 16]} />
            <Mat c="#0c0d11" rough={0.4} />
          </mesh>
        </group>
      ))}
      <Cyl r={0.045} r2={0.05} h={0.05} p={[0, 0.1, 0]} c={frame} metal={0.6} />
      <Cyl r={0.022} h={seatY - 0.12} p={[0, 0.12 + (seatY - 0.12) / 2, 0]} c="#c0c4cc" metal={0.9} rough={0.2} />
      <RBox s={[0.22, 0.04, 0.2]} p={[0, seatY - 0.01, 0]} c={METAL} metal={0.5} />
      {/* seat */}
      <RBox s={[w * 0.82, seatT, d * 0.78]} p={[0, seatY + seatT / 2 + 0.01, 0.03]} c={color} rough={0.85} r={0.03} />
      {gaming && [-1, 1].map((s) => (
        <RBox key={s} s={[0.07, seatT + 0.03, d * 0.76]} p={[s * w * 0.38, seatY + seatT / 2 + 0.02, 0.03]} c={accent} rough={0.85} r={0.03} />
      ))}
      {/* backrest */}
      <group position={[0, seatY + seatT, -d * 0.36]} rotation={[-0.12, 0, 0]}>
        <RBox s={[w * (gaming ? 0.72 : 0.78), backH, 0.07]} p={[0, backH / 2 + 0.04, 0]} c={color} rough={0.85} r={0.035} />
        {gaming ? (
          <>
            {[-1, 1].map((s) => (
              <RBox key={s} s={[0.07, backH * 0.92, 0.1]} p={[s * w * 0.33, backH * 0.48, 0.02]} c={accent} rough={0.85} r={0.03} />
            ))}
            <RBox s={[w * 0.32, 0.1, 0.05]} p={[0, backH * 0.82, 0.05]} c={accent} rough={0.9} r={0.025} />
          </>
        ) : (
          <>
            <RBox s={[w * 0.55, 0.09, 0.03]} p={[0, backH * 0.32, 0.05]} c={shade(color, -0.15)} rough={0.9} r={0.012} />
            <RBox s={[0.05, backH * 0.6, 0.04]} p={[0, backH * 0.2, -0.05]} c={frame} metal={0.6} />
          </>
        )}
      </group>
      {/* armrests */}
      {[-1, 1].map((s) => (
        <group key={s} position={[s * w * 0.43, 0, 0]}>
          <RBox s={[0.035, 0.22, 0.035]} p={[0, seatY + 0.13, -0.02]} c={frame} metal={0.6} />
          <RBox s={[0.07, 0.03, d * 0.38]} p={[0, seatY + 0.245, 0.01]} c="#1b1c22" rough={0.7} r={0.012} />
        </group>
      ))}
    </group>
  )
}

/* ---------- screens ---------- */

function MonitorStand({ w, d, panelY, color }: { w: number; d: number; panelY: number; color: string }) {
  const baseW = Math.min(0.28, w * 0.42)
  return (
    <group>
      <RBox s={[baseW, 0.014, Math.min(0.2, d * 0.8)]} p={[0, 0.007, -d * 0.05]} c={color} metal={0.6} rough={0.3} r={0.006} />
      <RBox s={[0.055, panelY + 0.02, 0.022]} p={[0, (panelY + 0.02) / 2, -d * 0.22]} c={color} metal={0.6} rough={0.3} r={0.008} />
      <mesh position={[0, panelY * 0.25, -d * 0.22 + 0.012]}>
        <circleGeometry args={[0.01, 16]} />
        <Mat c="#000" />
      </mesh>
    </group>
  )
}

function Monitor({ w, h, d, color, variant }: { w: number; h: number; d: number; color: string; variant: number }) {
  const panelH = h * 0.64
  const panelY = h - panelH / 2
  const t = 0.018
  const bezel = 0.006
  return (
    <group>
      <MonitorStand w={w} d={d} panelY={panelY} color={color} />
      <group position={[0, panelY, d * 0.02]} rotation={[-0.05, 0, 0]}>
        <RBox s={[w, panelH, t]} p={[0, 0, 0]} c={color} rough={0.4} metal={0.2} r={0.005} />
        <RBox s={[w * 0.6, panelH * 0.6, 0.03]} p={[0, -panelH * 0.05, -0.02]} c={color} rough={0.45} metal={0.2} r={0.015} />
        <mesh position={[0, -panelH / 2 + bezel + 0.008, t / 2 + 0.0005]}>
          <planeGeometry args={[w - bezel * 2, panelH - bezel * 2 - 0.016]} />
          <meshStandardMaterial color="#05060a" roughness={0.15} metalness={0.5} />
        </mesh>
        <Screen w={w - bezel * 2.4} h={panelH - bezel * 2 - 0.022} z={t / 2 + 0.001} variant={variant} />
        <Glow s={[0.012, 0.002]} p={[w * 0.42, -panelH / 2 + 0.005, t / 2 + 0.001]} c="#3b82f6" intensity={3} />
      </group>
    </group>
  )
}

function UltrawideMonitor({ w, h, d, color, variant }: { w: number; h: number; d: number; color: string; variant: number }) {
  const panelH = h * 0.64
  const panelY = h - panelH / 2
  const R = w * 1.05
  const theta = 2 * Math.asin(Math.min(0.99, w / 2 / R))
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
          <meshBasicMaterial map={screenTexture(variant, true)} side={THREE.BackSide} toneMapped={false} />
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

function Keycaps({ w, d, y, color, accent, rows }: { w: number; d: number; y: number; color: string; accent: string; rows: number }) {
  const ref = useRef<THREE.InstancedMesh>(null)
  const unit = 0.0185
  const layout = useMemo(() => {
    const cols = Math.max(10, Math.floor((w - 0.02) / unit))
    const keys: { x: number; z: number; sx: number; accent?: boolean }[] = []
    const rowGap = (d - 0.022) / rows
    for (let r = 0; r < rows; r++) {
      const z = -d / 2 + 0.011 + rowGap * (r + 0.5)
      const left = -(cols * unit) / 2 + unit / 2
      if (r === rows - 1) {
        // bottom row: modifiers + spacebar
        const mods = 3
        for (let i = 0; i < mods; i++) keys.push({ x: left + i * unit * 1.25, z, sx: 1.2 })
        const spaceW = cols * unit * 0.42
        keys.push({ x: left + mods * unit * 1.25 + spaceW / 2 - unit / 2 + 0.002, z, sx: spaceW / unit - 0.15 })
        const restStart = left + mods * unit * 1.25 + spaceW + 0.004
        for (let x = restStart; x < -left + 0.001; x += unit * 1.2) keys.push({ x, z, sx: 1.1 })
      } else {
        for (let c = 0; c < cols; c++) {
          const isEsc = r === 0 && c === 0
          const isEnter = r === Math.max(1, rows - 3) && c === cols - 1
          keys.push({ x: left + c * unit, z, sx: 1, accent: isEsc || isEnter })
        }
      }
    }
    return { keys, depth: rowGap * 0.82 }
  }, [w, d, rows])

  useLayoutEffect(() => {
    const m = ref.current
    if (!m) return
    const o = new THREE.Object3D()
    const base = new THREE.Color(color)
    const acc = new THREE.Color(accent)
    layout.keys.forEach((k, i) => {
      o.position.set(k.x, y, k.z)
      o.scale.set(k.sx * unit * 0.86, 1, layout.depth)
      o.updateMatrix()
      m.setMatrixAt(i, o.matrix)
      m.setColorAt(i, k.accent ? acc : base)
    })
    m.instanceMatrix.needsUpdate = true
    if (m.instanceColor) m.instanceColor.needsUpdate = true
  }, [layout, y, color, accent])

  return (
    <instancedMesh ref={ref} args={[undefined, undefined, layout.keys.length]} castShadow>
      <boxGeometry args={[1, 0.009, 1]} />
      <meshStandardMaterial roughness={0.55} />
    </instancedMesh>
  )
}

function Keyboard({ w, h, d, color }: { w: number; h: number; d: number; color: string }) {
  const slim = h < 0.03
  const base = slim ? h * 0.55 : h * 0.5
  const light = isLight(color)
  const capColor = light ? '#f4f5f7' : '#2c2f38'
  const rows = d > 0.135 ? 6 : d < 0.11 ? 5 : 5
  return (
    <group>
      <RBox s={[w, base, d]} p={[0, base / 2, 0]} c={color} rough={0.45} metal={color === '#7d8597' ? 0.7 : 0.15} r={0.006} />
      <Box s={[w - 0.012, 0.002, d - 0.012]} p={[0, base + 0.001, 0]} c={light ? '#d6dae2' : '#14161b'} rough={0.8} />
      <Keycaps w={w} d={d} y={base + 0.006} color={capColor} accent={light ? '#8b5cf6' : '#2f7bff'} rows={rows} />
      {!light && !slim && <Glow s={[w * 0.96, 0.004]} p={[0, 0.002, d / 2 + 0.0005]} c="#8b5cf6" intensity={2.5} />}
    </group>
  )
}

function Mouse({ w, h, d, color }: { w: number; h: number; d: number; color: string }) {
  const vertical = h > w * 0.9
  return (
    <group rotation={vertical ? [0, 0, -0.5] : [0, 0, 0]}>
      <mesh scale={[w / 2, h, d / 2]} castShadow position={[0, 0, 0]}>
        <sphereGeometry args={[1, 32, 16, 0, Math.PI * 2, 0, Math.PI / 2]} />
        <Mat c={color} rough={0.35} metal={0.15} />
      </mesh>
      <Box s={[0.0012, h * 0.3, d * 0.36]} p={[0, h * 0.82, -d * 0.2]} c="#0b0c10" />
      <mesh position={[0, h * 0.9, -d * 0.17]} rotation={[0, 0, Math.PI / 2]}>
        <cylinderGeometry args={[0.0055, 0.0055, 0.006, 16]} />
        <Mat c="#3a3d46" rough={0.8} />
      </mesh>
      <mesh position={[0, h * 0.75, d * 0.16]} rotation={[-Math.PI / 2 + 0.6, 0, 0]}>
        <circleGeometry args={[0.006, 20]} />
        <meshStandardMaterial color="#2f7bff" emissive="#2f7bff" emissiveIntensity={3} toneMapped={false} />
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
      <mesh>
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
  const inner = light ? '#e5e7eb' : '#0e0f13'
  const small = h < 0.32
  return (
    <group>
      {/* chassis frame */}
      <RBox s={[w, h, d]} p={[0, h / 2, 0]} c={color} rough={0.4} metal={0.35} r={0.008} />
      {/* interior (visible through the glass on +X) */}
      <Box s={[0.002, h * 0.86, d * 0.86]} p={[w / 2 - 0.0005, h / 2, 0]} c={inner} rough={0.7} />
      <group position={[w / 2 + 0.001, 0, 0]}>
        {/* motherboard */}
        <Box s={[0.002, h * 0.6, d * 0.55]} p={[0, h * 0.62, -d * 0.12]} c={light ? '#cfd3da' : '#15171d'} rough={0.6} />
        {/* GPU */}
        {!small && (
          <group position={[0.012, h * 0.42, -d * 0.02]}>
            <RBox s={[0.022, 0.05, d * 0.66]} p={[0, 0, 0]} c={light ? '#f4f4f5' : '#24262e'} metal={0.4} r={0.004} />
            <Glow s={[d * 0.55, 0.006]} p={[0.0115, 0.018, 0]} rot={[0, Math.PI / 2, 0]} c="#8b5cf6" intensity={2.5} />
          </group>
        )}
        {/* CPU cooler with RGB ring */}
        <group position={[0.008, h * 0.7, -d * 0.1]} rotation={[0, 0, Math.PI / 2]}>
          <Cyl r={Math.min(0.035, d * 0.12)} h={0.014} p={[0, 0, 0]} c="#1b1c22" />
          <mesh position={[0, -0.008, 0]} rotation={[Math.PI / 2, 0, 0]}>
            <torusGeometry args={[Math.min(0.035, d * 0.12), 0.003, 8, 32]} />
            <meshStandardMaterial color="#22d3ee" emissive="#22d3ee" emissiveIntensity={2.5} toneMapped={false} />
          </mesh>
        </group>
        {/* RAM sticks */}
        {[0, 1].map((i) => (
          <Box key={i} s={[0.01, 0.04, 0.004]} p={[0.006, h * 0.72, d * 0.08 + i * 0.012]} c="#2b2d35">
            <meshStandardMaterial attach="material" color="#ec4899" emissive="#ec4899" emissiveIntensity={1.5} toneMapped={false} />
          </Box>
        ))}
        {/* PSU shroud */}
        <Box s={[0.004, h * 0.16, d * 0.9]} p={[0, h * 0.1, 0]} c={color} rough={0.5} />
      </group>
      {/* tempered glass */}
      <mesh position={[w / 2 + 0.004, h / 2, 0]} rotation={[0, Math.PI / 2, 0]}>
        <planeGeometry args={[d * 0.94, h * 0.94]} />
        <meshPhysicalMaterial color="#9fb6ff" transparent opacity={0.12} roughness={0.05} metalness={0.2} clearcoat={1} />
      </mesh>
      {/* front fans */}
      {(small ? [0.55] : [0.76, 0.5, 0.24]).map((t, i) => (
        <Fan key={i} r={Math.min(w, h) * 0.3} p={[0, h * t, d / 2 + 0.004]} rot={[Math.PI / 2, 0, 0]} c={i % 2 ? '#2f7bff' : '#8b5cf6'} />
      ))}
      {/* top vent + power button */}
      <Box s={[w * 0.7, 0.002, d * 0.6]} p={[0, h + 0.0005, -d * 0.05]} c={DARK} rough={0.9} />
      <mesh position={[w * 0.25, h + 0.002, d * 0.38]}>
        <cylinderGeometry args={[0.006, 0.006, 0.003, 16]} />
        <meshStandardMaterial color="#fff" emissive="#7dd3fc" emissiveIntensity={2} toneMapped={false} />
      </mesh>
      {[-1, 1].map((sx) => [-1, 1].map((sz) => <Cyl key={`${sx}${sz}`} r={0.012} h={0.012} p={[sx * w * 0.35, -0.004, sz * d * 0.4]} c={DARK} />))}
    </group>
  )
}

function Driver({ r, p, ring = METAL }: { r: number; p: V3; ring?: string }) {
  return (
    <group position={p} rotation={[Math.PI / 2, 0, 0]}>
      <mesh>
        <torusGeometry args={[r, r * 0.1, 10, 36]} />
        <Mat c={ring} metal={0.7} rough={0.3} />
      </mesh>
      <mesh position={[0, -0.002, 0]}>
        <cylinderGeometry args={[r * 0.95, r * 0.55, 0.01, 32, 1, true]} />
        <Mat c="#15161b" rough={0.9} side={THREE.DoubleSide} />
      </mesh>
      <mesh position={[0, 0.001, 0]} scale={[1, 0.5, 1]}>
        <sphereGeometry args={[r * 0.3, 16, 8, 0, Math.PI * 2, 0, Math.PI / 2]} />
        <Mat c="#2b2d35" rough={0.4} metal={0.4} />
      </mesh>
    </group>
  )
}

function Speaker({ w, h, d, color }: { w: number; h: number; d: number; color: string }) {
  const front = d / 2 + 0.002
  const baffle = isLight(color) ? shade(color, -0.1) : '#17181d'
  return (
    <group>
      <RBox s={[w, h, d]} p={[0, h / 2, 0]} c={color} rough={0.6} r={0.01} />
      <RBox s={[w * 0.9, h * 0.94, 0.006]} p={[0, h / 2, d / 2 - 0.001]} c={baffle} rough={0.85} r={0.003} />
      <Driver r={w * 0.32} p={[0, h * 0.34, front]} />
      <Driver r={w * 0.13} p={[0, h * 0.76, front]} ring="#9aa0aa" />
      <mesh position={[w * 0.32, h * 0.08, front + 0.002]}>
        <circleGeometry args={[0.003, 12]} />
        <meshStandardMaterial color="#22c55e" emissive="#22c55e" emissiveIntensity={3} toneMapped={false} />
      </mesh>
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
  const potH = Math.min(h * 0.38, w * 1.1)
  const tall = h > 0.5
  const cactus = h < 0.15
  const leaves = useMemo(() => {
    const n = tall ? 11 : 8
    return Array.from({ length: n }, (_, i) => {
      const a = (i / n) * Math.PI * 2 + (seed % 7) * 0.3
      const tilt = 0.25 + ((i * 37 + seed) % 10) / 22
      const len = (tall ? 0.55 : 0.6) * (h - potH) * (0.75 + ((i * 13) % 5) / 10)
      return { a, tilt, len }
    })
  }, [tall, h, potH, seed])
  return (
    <group>
      <Cyl r={w * 0.46} r2={w * 0.36} h={potH} p={[0, potH / 2, 0]} c="#e8e4dc" rough={0.7} />
      <mesh position={[0, potH - 0.002, 0]} rotation={[Math.PI / 2, 0, 0]}>
        <torusGeometry args={[w * 0.46, 0.006, 8, 28]} />
        <Mat c="#d8d3ca" rough={0.7} />
      </mesh>
      <Cyl r={w * 0.43} h={0.004} p={[0, potH - 0.006, 0]} c="#3b2a1e" rough={1} />
      {cactus ? (
        <>
          <mesh position={[0, potH + (h - potH) / 2, 0]} castShadow>
            <capsuleGeometry args={[w * 0.28, (h - potH) * 0.5, 6, 16]} />
            <Mat c={color} rough={0.8} />
          </mesh>
          <mesh position={[w * 0.22, potH + (h - potH) * 0.55, 0]} rotation={[0, 0, -0.6]} castShadow>
            <capsuleGeometry args={[w * 0.12, (h - potH) * 0.2, 6, 12]} />
            <Mat c={color} rough={0.8} />
          </mesh>
        </>
      ) : (
        leaves.map((l, i) => (
          <group key={i} position={[0, potH - 0.01, 0]} rotation={[0, l.a, 0]}>
            <group rotation={[l.tilt, 0, 0]}>
              <mesh position={[0, l.len / 2, 0]} scale={[w * (tall ? 0.28 : 0.22), l.len / 2, w * 0.03]} castShadow>
                <sphereGeometry args={[1, 12, 10]} />
                <Mat c={i % 3 === 0 ? shade(color, 0.08) : color} rough={0.65} />
              </mesh>
            </group>
          </group>
        ))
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
  const colors = [color, '#2f7bff', '#e8e4dc', '#f59e0b']
  const n = 3
  const t = h / n
  return (
    <group>
      {Array.from({ length: n }).map((_, i) => (
        <group key={i} position={[0, t * i + t / 2, 0]} rotation={[0, (i - 1) * 0.12, 0]}>
          <RBox s={[w * (1 - i * 0.08), t * 0.96, d * (1 - i * 0.06)]} p={[0, 0, 0]} c={colors[i % colors.length]} rough={0.7} r={0.003} />
          <Box s={[w * (1 - i * 0.08) - 0.008, t * 0.8, 0.002]} p={[0.004, 0, d * (1 - i * 0.06) / 2 + 0.0005]} c="#f5f1e8" rough={0.9} />
        </group>
      ))}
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
  if (round)
    return (
      <group>
        <Cyl r={w / 2} h={h} p={[0, h / 2, 0]} c={color} rough={1} metal={0} seg={56} />
        <mesh position={[0, h + 0.0006, 0]} rotation={[-Math.PI / 2, 0, 0]} receiveShadow>
          <ringGeometry args={[w * 0.32, w * 0.36, 56]} />
          <Mat c={edge} rough={1} metal={0} />
        </mesh>
        <mesh position={[0, h + 0.0006, 0]} rotation={[-Math.PI / 2, 0, 0]} receiveShadow>
          <ringGeometry args={[w * 0.44, w * 0.46, 56]} />
          <Mat c={edge} rough={1} metal={0} />
        </mesh>
      </group>
    )
  return (
    <group>
      <RBox s={[w, h, d]} p={[0, h / 2, 0]} c={color} rough={1} metal={0} r={h * 0.45} />
      {[0.42, 0.36].map((k) => (
        <group key={k} position={[0, h + 0.0006, 0]}>
          {[-1, 1].map((s) => (
            <Box key={'x' + s} s={[w * k * 2, 0.0005, 0.02]} p={[0, 0, s * d * (k - 0.03)]} c={edge} rough={1} metal={0} />
          ))}
          {[-1, 1].map((s) => (
            <Box key={'z' + s} s={[0.02, 0.0005, d * (k - 0.03) * 2]} p={[s * w * k, 0, 0]} c={edge} rough={1} metal={0} />
          ))}
        </group>
      ))}
    </group>
  )
}

function Bed({ w, h, d, color }: { w: number; h: number; d: number; color: string }) {
  const baseH = 0.28
  const matH = 0.2
  const top = baseH + matH
  const frame = shade(color, -0.25)
  const pillows = w > 1.3 ? [-w / 4, w / 4] : [0]
  return (
    <group>
      <RBox s={[w, baseH - 0.06, d]} p={[0, 0.06 + (baseH - 0.06) / 2, 0]} c={frame} r={0.02} rough={0.7} />
      {[-1, 1].flatMap((sx) => [-1, 1].map((sz) => <Box key={`${sx}${sz}`} s={[0.05, 0.06, 0.05]} p={[sx * (w / 2 - 0.06), 0.03, sz * (d / 2 - 0.06)]} c={METAL} />))}
      <RBox s={[w - 0.04, matH, d - 0.08]} p={[0, baseH + matH / 2, 0.02]} c="#f3f0ea" r={0.05} rough={0.9} metal={0} />
      {/* duvet over the foot end */}
      <RBox s={[w + 0.02, 0.06, d * 0.62]} p={[0, top + 0.01, d * 0.19 + 0.02]} c={color} r={0.03} rough={0.95} metal={0} />
      <RBox s={[w + 0.03, matH * 0.75, 0.04]} p={[0, top - matH * 0.33, d / 2 - 0.0]} c={color} r={0.02} rough={0.95} metal={0} />
      {pillows.map((x) => (
        <RBox key={x} s={[Math.min(0.6, w * 0.42), 0.12, 0.38]} p={[x, top + 0.05, -d / 2 + 0.3]} c="#ffffff" r={0.05} rough={0.95} metal={0} />
      ))}
      <RBox s={[w + 0.04, h - 0.05, 0.08]} p={[0, 0.05 + (h - 0.05) / 2, -d / 2 + 0.04]} c={shade(color, -0.1)} r={0.035} rough={0.85} metal={0} />
    </group>
  )
}

function Sofa({ w, h, d, color }: { w: number; h: number; d: number; color: string }) {
  const seatH = 0.42
  const arm = 0.16
  const n = w > 1.6 ? 3 : 2
  const cw = (w - arm * 2) / n
  return (
    <group>
      {[-1, 1].flatMap((sx) => [-1, 1].map((sz) => <Cyl key={`${sx}${sz}`} r={0.02} r2={0.014} h={0.1} p={[sx * (w / 2 - 0.08), 0.05, sz * (d / 2 - 0.08)]} c="#3a2a1e" />))}
      <RBox s={[w, seatH - 0.22, d]} p={[0, 0.1 + (seatH - 0.22) / 2, 0]} c={shade(color, -0.08)} r={0.03} rough={0.9} metal={0} />
      {Array.from({ length: n }).map((_, i) => (
        <RBox key={i} s={[cw - 0.01, 0.13, d - 0.22]} p={[-w / 2 + arm + cw * (i + 0.5), seatH - 0.05, 0.08]} c={color} r={0.05} rough={0.95} metal={0} />
      ))}
      {Array.from({ length: n }).map((_, i) => (
        <RBox key={'b' + i} s={[cw - 0.02, h - seatH + 0.02, 0.16]} p={[-w / 2 + arm + cw * (i + 0.5), seatH + (h - seatH) / 2 - 0.02, -d / 2 + 0.17]} c={color} r={0.06} rough={0.95} metal={0} rot={[-0.12, 0, 0]} />
      ))}
      <RBox s={[w, h - 0.1, 0.12]} p={[0, 0.1 + (h - 0.1) / 2, -d / 2 + 0.06]} c={shade(color, -0.08)} r={0.04} rough={0.9} metal={0} />
      {[-1, 1].map((s) => (
        <RBox key={s} s={[arm, seatH + 0.12, d]} p={[s * (w / 2 - arm / 2), 0.1 + (seatH + 0.02) / 2, 0]} c={shade(color, -0.04)} r={0.05} rough={0.9} metal={0} />
      ))}
    </group>
  )
}

function Beanbag({ w, h, d, color }: { w: number; h: number; d: number; color: string }) {
  return (
    <group>
      <mesh position={[0, h * 0.32, 0]} scale={[w / 2, h * 0.34, d / 2]} castShadow receiveShadow>
        <sphereGeometry args={[1, 32, 20]} />
        <Mat c={color} rough={0.8} metal={0} />
      </mesh>
      <mesh position={[0, h * 0.62, -d * 0.2]} scale={[w * 0.4, h * 0.36, d * 0.28]} rotation={[-0.35, 0, 0]} castShadow>
        <sphereGeometry args={[1, 28, 18]} />
        <Mat c={shade(color, -0.03)} rough={0.8} metal={0} />
      </mesh>
    </group>
  )
}

function Bookshelf({ w, h, d, color, seed }: { w: number; h: number; d: number; color: string; seed: number }) {
  const t = 0.02
  const levels = Math.max(2, Math.round(h / 0.36))
  const gap = (h - t) / levels
  const books = useMemo(() => {
    const colors = ['#2f7bff', '#8b5cf6', '#e8e4dc', '#f59e0b', '#ef4444', '#22c55e', '#1b1c22', '#ec4899']
    const out: { x: number; y: number; bw: number; bh: number; c: string; tilt: number }[] = []
    for (let l = 0; l < levels; l++) {
      let x = -w / 2 + t + 0.01
      let k = seed + l * 7
      const fill = 0.35 + ((k * 13) % 50) / 100
      while (x < -w / 2 + t + (w - 2 * t) * fill) {
        k = (k * 31 + 7) % 997
        const bw = 0.018 + (k % 4) * 0.006
        const bh = gap * (0.55 + (k % 5) * 0.07)
        out.push({ x: x + bw / 2, y: t + l * gap, bw, bh, c: colors[k % colors.length], tilt: 0 })
        x += bw + 0.002
      }
    }
    return out
  }, [w, levels, gap, seed])
  return (
    <group>
      {[-1, 1].map((s) => (
        <Box key={s} s={[t, h, d]} p={[s * (w / 2 - t / 2), h / 2, 0]} c={color} rough={0.6} />
      ))}
      <Box s={[w, t, d]} p={[0, h - t / 2, 0]} c={color} rough={0.6} />
      {Array.from({ length: levels }).map((_, l) => (
        <Box key={l} s={[w - 2 * t, t, d]} p={[0, t / 2 + l * gap, 0]} c={color} rough={0.6} />
      ))}
      <Box s={[w - 2 * t, h - t, 0.006]} p={[0, h / 2, -d / 2 + 0.003]} c={shade(color, -0.15)} rough={0.8} />
      {books.map((b, i) => (
        <Box key={i} s={[b.bw, b.bh, d * 0.72]} p={[b.x, b.y + t / 2 + b.bh / 2, 0.01]} c={b.c} rough={0.75} />
      ))}
      {levels > 2 && <Plant w={0.1} h={0.2} color="#3fa86b" seed={seed} />}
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

function Poster({ w, h, d, color, seed }: { w: number; h: number; d: number; color: string; seed: number }) {
  const panels = w > h * 1.9 ? 3 : 1
  const gap = 0.04
  const pw = (w - gap * (panels - 1)) / panels
  const frame = panels === 1 ? '#1b1c22' : '#e8e4dc'
  return (
    <group>
      {Array.from({ length: panels }).map((_, i) => {
        const x = -w / 2 + pw / 2 + i * (pw + gap)
        const tex = artTexture(color, seed + i, pw / h)
        return (
          <group key={i} position={[x, 0, 0]}>
            <RBox s={[pw, h, d]} p={[0, h / 2, 0]} c={frame} r={0.004} rough={0.4} />
            <mesh position={[0, h / 2, d / 2 + 0.0008]}>
              <planeGeometry args={[pw - 0.03, h - 0.03]} />
              <meshStandardMaterial map={tex} roughness={0.6} />
            </mesh>
          </group>
        )
      })}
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
      {/* sky behind the glass */}
      <mesh position={[0, h / 2, -d / 2 + 0.005]}>
        <planeGeometry args={[w - f, h - f]} />
        <meshBasicMaterial color="#8fc2ff" toneMapped={false} />
      </mesh>
      <mesh position={[0, h * 0.3, -d / 2 + 0.006]}>
        <planeGeometry args={[w - f, h * 0.32]} />
        <meshBasicMaterial color="#5c8fd6" toneMapped={false} />
      </mesh>
      <mesh position={[0, h / 2, 0]}>
        <planeGeometry args={[w - f, h - f]} />
        <meshPhysicalMaterial color="#ffffff" transmission={0.9} roughness={0.05} thickness={0.01} transparent opacity={0.25} />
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
  return (
    <group>
      <Cyl r={0.012} h={w + 0.1} p={[0, h - 0.02, 0]} rot={[0, 0, Math.PI / 2]} c={METAL} metal={0.7} rough={0.3} />
      {[-1, 1].map((s) => (
        <Cyl key={'e' + s} r={0.02} h={0.02} p={[s * (w / 2 + 0.05), h - 0.02, 0]} rot={[0, 0, Math.PI / 2]} c={METAL} metal={0.7} />
      ))}
      {[-1, 1].map((s) => (
        <group key={s} position={[s * (w / 2 - panelW / 2), 0, 0]}>
          {Array.from({ length: folds }).map((_, i) => (
            <mesh key={i} position={[-panelW / 2 + (panelW / folds) * (i + 0.5), (h - 0.04) / 2, (i % 2 ? -1 : 1) * d * 0.15]} castShadow receiveShadow>
              <cylinderGeometry args={[panelW / folds / 1.6, panelW / folds / 1.4, h - 0.04, 12]} />
              <Mat c={i % 2 ? shade(color, -0.06) : color} rough={0.95} metal={0} />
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

export const EquipmentModel = memo(function EquipmentModel({ kind, size, color, seed = '' }: Props) {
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
      return <PcCase w={w} h={h} d={d} color={color} />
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
    default:
      return <GenericBox w={w} h={h} d={d} color={color} />
  }
})
