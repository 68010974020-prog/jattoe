/**
 * 3D models of PC parts (meters, real sizes) and the see-through case that holds them.
 *
 * Orientation, as installed in the case: +x = out of the motherboard toward the glass side panel,
 * +y = up, +z = toward the front of the case. The same models are used for the part thumbnails.
 */
import { tr } from '../../i18n'
import { useLayoutEffect, useMemo, useRef, useState, type ReactNode } from 'react'
import type { ThreeEvent } from '@react-three/fiber'
import * as THREE from 'three'
import type { AnyPart, Cooler, Cpu, FormFactor, Gpu, Mobo, PcCase, PcSlot, Psu, Ram, Storage } from '../../data/pcParts'
import type { Resolved } from '../../lib/pcBuild'

import { Cable, Fan3D, Fins, Mat, Pipe, R, type V3 } from './pcDetail'
import { brushedTexture, meshTexture, pcbTexture } from './pcTextures'

export { Fan3D }

const DARK = '#1b1d24'
const DARKER = '#111216'
const WHITE = '#e9ebef'
const METAL = '#9aa0aa'
const BAD = '#ef4444'

/** RGB accents cycle through these. */
const RGB = ['#8b5cf6', '#22d3ee', '#ec4899', '#3b82f6']

function B({ s, p = [0, 0, 0], c, metal, rough, glow, opacity, rot, map, rmap, alpha }: { s: V3; p?: V3; c: string; metal?: number; rough?: number; glow?: number; opacity?: number; rot?: V3; map?: THREE.Texture; rmap?: THREE.Texture; alpha?: THREE.Texture }) {
  return (
    <mesh position={p} rotation={rot}>
      <boxGeometry args={s} />
      <Mat c={c} metal={metal} rough={rough} glow={glow} opacity={opacity} map={map} rmap={rmap} alpha={alpha} />
    </mesh>
  )
}

/** Cylinder along `axis`. */
function C({ r, h, p = [0, 0, 0], c, axis = 'y', metal, rough, glow, seg = 24 }: { r: number; h: number; p?: V3; c: string; axis?: 'x' | 'y' | 'z'; metal?: number; rough?: number; glow?: number; seg?: number }) {
  const rot: V3 = axis === 'x' ? [0, 0, Math.PI / 2] : axis === 'z' ? [Math.PI / 2, 0, 0] : [0, 0, 0]
  return (
    <mesh position={p} rotation={rot}>
      <cylinderGeometry args={[r, r, h, seg]} />
      <Mat c={c} metal={metal} rough={rough} glow={glow} />
    </mesh>
  )
}

/* ------------------------------ Motherboard ------------------------------ */

/** Board size [height, width] and where things sit, measured from the board's top-rear corner. */
export function boardLayout(form: FormFactor) {
  const size: Record<FormFactor, [number, number]> = { 'E-ATX': [0.305, 0.277], ATX: [0.305, 0.244], mATX: [0.244, 0.244], ITX: [0.17, 0.17] }
  const itx = form === 'ITX'
  const [h, w] = size[form]
  return {
    h,
    w,
    socket: { y: itx ? -0.06 : -0.078, z: itx ? 0.07 : 0.095 },
    ramZ: itx ? 0.125 : 0.163,
    ramSlots: itx ? 2 : 4,
    pcieY: itx ? -0.138 : -0.158,
    m2: (itx ? [[-0.112, 0.07]] : [[-0.128, 0.09], [-0.205, 0.11], [-0.25, 0.11], [-0.285, 0.11]]).filter(([y]) => -y < h - 0.01) as [number, number][],
  }
}

/** Colour scheme of a board series (heatsinks, covers, accent stripe, RGB on the I/O cover). */
function boardStyle(m?: Mobo): { heat: string; accent: string; stripe?: string; rgb?: boolean } {
  const n = m?.name ?? ''
  if (m?.white) return { heat: '#eef0f3', accent: '#c9ccd3', stripe: '#9ca3af', rgb: /AORUS|ICE/.test(n) }
  if (/ROG|HERO|STRIX/.test(n)) return { heat: '#2b2e35', accent: '#1c1e23', stripe: '#e11d48', rgb: true }
  if (/TUF/.test(n)) return { heat: '#3b3d39', accent: '#2a2c29', stripe: '#eab308' }
  if (/CARBON/.test(n)) return { heat: '#17181c', accent: '#111215', stripe: '#3f444f', rgb: true }
  if (/TOMAHAWK/.test(n)) return { heat: '#5b616b', accent: '#3c4049', stripe: '#a3a9b3' }
  if (/AORUS|MASTER/.test(n)) return { heat: '#3a3f48', accent: '#22252b', stripe: '#f97316', rgb: /MASTER/.test(n) }
  if (/PRIME/.test(n)) return { heat: '#d3d7dd', accent: '#9aa3ae', stripe: '#2563eb' }
  if (/ASRock/.test(n)) return { heat: '#4b5563', accent: '#374151', stripe: '#3b82f6' }
  return { heat: '#3d424d', accent: '#4a505c' }
}

export function MoboModel({ m, ghost }: { m?: Mobo; ghost?: boolean }) {
  const form = m?.form ?? 'ATX'
  const L = boardLayout(form)
  const white = !!m?.white
  const style = boardStyle(m)
  const heat = style.heat
  const accent = style.accent
  const premium = !!style.rgb
  const brushed = brushedTexture()
  if (ghost)
    return (
      <mesh position={[-0.001, -L.h / 2, L.w / 2]}>
        <boxGeometry args={[0.0016, L.h, L.w]} />
        <meshBasicMaterial color="#64748b" wireframe transparent opacity={0.35} />
      </mesh>
    )
  const s = L.socket
  const itx = form === 'ITX'
  return (
    <group>
      {/* PCB with traces */}
      <mesh position={[-0.0008, -L.h / 2, L.w / 2]}>
        <boxGeometry args={[0.0016, L.h, L.w]} />
        <Mat c="#ffffff" map={pcbTexture(white)} rough={0.62} />
      </mesh>
      {/* CPU socket frame + lever */}
      <R s={[0.004, 0.06, 0.056]} p={[0.002, s.y, s.z]} r={0.002} c="#b9bec6" metal={0.85} rough={0.3} />
      <C r={0.0012} h={0.05} p={[0.004, s.y, s.z + 0.033]} c="#b9bec6" metal={0.85} rough={0.3} />
      {/* VRM heatsinks with fins: above and behind the socket */}
      <R s={[0.012, 0.026, 0.1]} p={[0.006, s.y + 0.053, s.z - 0.006]} r={0.002} c={heat} metal={0.6} rough={0.35} rmap={brushed} />
      <Fins count={15} plate={[0.007, 0.026, 0.0022]} step={0.0066} p={[0.0155, s.y + 0.053, s.z - 0.052]} axis="z" c={heat} metal={0.6} rough={0.35} />
      <R s={[0.012, 0.095, 0.026]} p={[0.006, s.y - 0.008, s.z - 0.055]} r={0.002} c={heat} metal={0.6} rough={0.35} rmap={brushed} />
      <Fins count={14} plate={[0.007, 0.0022, 0.026]} step={0.0066} p={[0.0155, s.y - 0.051, s.z - 0.055]} axis="y" c={heat} metal={0.6} rough={0.35} />
      {/* capacitors / chokes next to the VRMs */}
      {Array.from({ length: 6 }, (_, i) => (
        <B key={`ch${i}`} s={[0.005, 0.009, 0.009]} p={[0.0025, s.y + 0.033, s.z - 0.04 + i * 0.013]} c="#2a2d33" rough={0.5} />
      ))}
      {Array.from({ length: 5 }, (_, i) => (
        <C key={`cap${i}`} r={0.0028} h={0.008} axis="x" p={[0.004, s.y + 0.033 - 0.012, s.z - 0.035 + i * 0.012]} c="#7c8594" metal={0.7} rough={0.3} />
      ))}
      {/* rear I/O cover */}
      <R s={[0.024, 0.11, 0.028]} p={[0.012, -0.065, 0.014]} r={0.003} c={accent} metal={0.55} rough={0.35} rmap={brushed} />
      {premium && <B s={[0.0008, 0.07, 0.003]} p={[0.0245, -0.065, 0.024]} c={RGB[0]} glow={2} />}
      {/* series accent stripes on the VRM and chipset covers */}
      {style.stripe && (
        <>
          <B s={[0.0006, 0.004, 0.08]} p={[0.0124, s.y + 0.045, s.z - 0.006]} c={style.stripe} metal={0.5} rough={0.35} />
          <B s={[0.0006, 0.07, 0.004]} p={[0.0124, s.y - 0.008, s.z - 0.045]} c={style.stripe} metal={0.5} rough={0.35} />
          {!itx && <B s={[0.0006, 0.004, 0.05]} p={[0.0104, -L.h + 0.075, L.w - 0.052]} c={style.stripe} metal={0.5} rough={0.35} />}
        </>
      )}
      {/* RAM slots with latches */}
      {Array.from({ length: L.ramSlots }, (_, i) => (
        <group key={i}>
          <B s={[0.006, 0.137, 0.0055]} p={[0.003, s.y, L.ramZ + i * 0.0095]} c={white ? '#cbd5e1' : '#0b0c0f'} />
          <B s={[0.008, 0.006, 0.0055]} p={[0.004, s.y - 0.071, L.ramZ + i * 0.0095]} c={white ? '#e2e8f0' : '#2a2d33'} />
        </group>
      ))}
      {/* PCIe slots: reinforced x16 and a second slot */}
      <B s={[0.009, 0.01, 0.09]} p={[0.0045, L.pcieY, 0.075]} c="#c3c8cf" metal={0.8} rough={0.3} />
      {!itx && <B s={[0.007, 0.008, 0.09]} p={[0.0035, L.pcieY - 0.04, 0.075]} c={white ? '#cbd5e1' : '#0b0c0f'} />}
      {/* chipset heatsink */}
      {!itx && <R s={[0.01, 0.055, 0.062]} p={[0.005, -L.h + 0.062, L.w - 0.052]} r={0.003} c={heat} metal={0.6} rough={0.3} rmap={brushed} />}
      {/* audio cover */}
      {!itx && <R s={[0.012, 0.06, 0.028]} p={[0.006, -L.h + 0.04, 0.016]} r={0.003} c={accent} metal={0.5} rough={0.4} rmap={brushed} />}
      {/* M.2 covers */}
      {L.m2.slice(0, 2).map(([y, z], i) => (
        <R key={i} s={[0.005, 0.025, 0.084]} p={[0.0025, y, z + 0.042]} r={0.0015} c={heat} metal={0.6} rough={0.35} rmap={brushed} />
      ))}
      {/* 24-pin and 8-pin power */}
      <B s={[0.012, 0.052, 0.01]} p={[0.006, s.y - 0.02, L.w - 0.008]} c={DARKER} />
      <B s={[0.012, 0.009, 0.019]} p={[0.006, -0.008, 0.03]} c={DARKER} />
    </group>
  )
}

/* ---------------------------------- CPU ---------------------------------- */

export function CpuModel({ cpu }: { cpu: Cpu }) {
  const intel = cpu.brand === 'Intel'
  const am4 = cpu.socket === 'AM4'
  const [sy, sz] = intel ? [0.045, 0.0375] : [0.04, 0.04]
  return (
    <group>
      <B s={[0.0016, sy, sz]} p={[0.0008, 0, 0]} c={am4 ? '#1f6f3a' : intel ? '#1d4d3a' : '#2b5f3e'} rough={0.6} />
      <B s={[0.004, sy * 0.78, sz * 0.86]} p={[0.0036, 0, 0]} c="#c8ccd2" metal={0.85} rough={0.25} />
      {/* brand stripe (no logo) */}
      <B s={[0.0005, sy * 0.1, sz * 0.5]} p={[0.0059, sy * 0.22, 0]} c={intel ? '#3b82f6' : '#f97316'} rough={0.4} />
    </group>
  )
}

/* ---------------------------------- RAM ---------------------------------- */

const RAM_GLOW = ['#8b5cf6', '#6366f1', '#3b82f6', '#22d3ee', '#ec4899', '#a855f7']

/** Heat-spreader look of a RAM line: height, colours and the shape of the light bar. */
function ramStyle(ram: Ram) {
  const n = ram.name
  if (/Dominator/.test(n)) return { tall: 0.056, body: '#2a2c33', edge: '#d1d5db', two: true }
  if (/Trident/.test(n)) return { tall: 0.044, body: '#1a1b20', edge: '#c0c4cc', two: true }
  if (/Renegade/.test(n)) return { tall: 0.042, body: '#1c1d22', edge: '#c0c4cc', two: false }
  if (/Lancer|Delta/.test(n)) return { tall: 0.044, body: ram.white ? WHITE : '#202228', edge: '#6b7280', two: false }
  return { tall: ram.rgb ? 0.044 : 0.034, body: ram.white ? WHITE : ram.mem === 'DDR4' ? '#25272e' : '#1c1e24', edge: ram.white ? '#cbd5e1' : '#4a4f5a', two: false }
}

export function RamStick({ ram, i = 0 }: { ram: Ram; i?: number }) {
  const st = ramStyle(ram)
  const tall = st.tall
  const body = st.body
  const edge = st.edge
  return (
    <group>
      <B s={[0.03, 0.133, 0.0012]} p={[0.015, 0, 0]} c="#1f6f3a" rough={0.6} />
      <R s={[tall - 0.004, 0.131, 0.0068]} p={[(tall - 0.004) / 2 + 0.003, 0, 0]} r={0.0012} c={body} metal={0.6} rough={0.32} rmap={brushedTexture()} />
      {st.two ? (
        // two-tone spreader: a brushed silver panel over the dark body
        <R s={[tall * 0.42, 0.125, 0.0072]} p={[tall * 0.42, 0, 0]} r={0.001} c={edge} metal={0.85} rough={0.22} rmap={brushedTexture()} />
      ) : (
        /* angled accent line on the spreader */
        <B s={[0.002, 0.07, 0.007]} p={[tall * 0.55, 0.02, 0]} rot={[0, 0, 0.5]} c={edge} metal={0.7} rough={0.25} />
      )}
      {ram.rgb ? (
        // diffuser with a colour gradient along the stick
        RAM_GLOW.map((_, k) => (
          <B key={k} s={[0.005, 0.0205, 0.0058]} p={[tall + 0.0015, -0.0615 + k * 0.0207 + 0.0103, 0]} c={RAM_GLOW[(k + i) % RAM_GLOW.length]} glow={2.6} />
        ))
      ) : (
        <R s={[0.002, 0.124, 0.007]} p={[tall - 0.002, 0, 0]} r={0.0008} c={edge} metal={0.7} rough={0.3} />
      )}
    </group>
  )
}

export function RamKit({ ram }: { ram: Ram }) {
  return (
    <group>
      {Array.from({ length: ram.sticks }, (_, i) => (
        <group key={i} position={[0, 0, i * 0.019]}>
          <RamStick ram={ram} i={i} />
        </group>
      ))}
    </group>
  )
}

/* ---------------------------------- GPU ---------------------------------- */

/** Card body: length along +z from the bracket, height along +x, thickness down (-y). */
export function gpuDims(g: Gpu) {
  const len = g.length / 1000
  const height = g.power >= 300 ? 0.14 : g.power >= 200 ? 0.128 : 0.115
  const thick = g.power >= 450 ? 0.075 : g.power >= 300 ? 0.062 : g.power >= 180 ? 0.05 : 0.04
  return { len, height, thick }
}

/** Look of a card line: shroud colour, accent colour, RGB edge, angled plates. */
function gpuStyle(g: Gpu) {
  const n = g.name
  const chipAccent = g.chip === 'NVIDIA' ? '#76b900' : g.chip === 'AMD' ? '#e11d2a' : '#0ea5e9'
  if (g.white) return { shroud: WHITE, accent: '#cbd5e1', rgb: true, plates: '#f8fafc' }
  if (/Astral|ROG/.test(n)) return { shroud: '#1c1e23', accent: '#9ca3af', rgb: true, plates: '#2e3138' }
  if (/TUF/.test(n)) return { shroud: '#2b2c2a', accent: '#8a8f99', rgb: false, plates: '#3d3f3b' }
  if (/GAMING TRIO/.test(n)) return { shroud: '#17181c', accent: '#b91c1c', rgb: true, plates: '#2a2c33' }
  if (/NITRO/.test(n)) return { shroud: '#2a2d33', accent: '#c0c4cc', rgb: true, plates: '#9aa0aa' }
  if (/Red Devil/.test(n)) return { shroud: '#1a1a1d', accent: '#dc2626', rgb: true, plates: '#2a1416' }
  if (/PULSE/.test(n)) return { shroud: '#202125', accent: '#dc2626', rgb: false, plates: '#2c2d33' }
  if (/GAMING OC|AORUS/.test(n)) return { shroud: '#1d1f24', accent: '#f97316', rgb: true, plates: '#2c2f36' }
  if (/Limited Edition/.test(n)) return { shroud: '#141518', accent: '#e5e7eb', rgb: false, plates: '#141518' }
  return { shroud: g.chip === 'AMD' ? '#24262e' : g.chip === 'Intel' ? '#2b2f3a' : '#202228', accent: chipAccent, rgb: false, plates: undefined as string | undefined }
}

export function GpuModel({ g, bad }: { g: Gpu; bad?: boolean }) {
  const { len, height, thick } = gpuDims(g)
  const st = gpuStyle(g)
  const shroud = bad ? BAD : st.shroud
  const finCol = g.white ? '#d5d9df' : '#6b7280'
  const accent = st.accent
  const fans = len > 0.27 ? 3 : 2
  const fanSize = Math.min(0.095, (len - 0.02) / fans - 0.004)
  const brushed = brushedTexture()
  const x0 = height / 2 + 0.004
  return (
    <group>
      {/* PCIe bracket with vents */}
      <B s={[0.12, 0.012 + thick, 0.0015]} p={[0.06, -thick / 2 + 0.004, -0.004]} c="#b7bcc4" metal={0.85} rough={0.3} />
      {/* fan shroud (bottom) */}
      <R s={[height, thick * 0.32, len]} p={[x0, -thick * 0.84, len / 2]} r={0.005} c={shroud} metal={0.45} rough={0.38} rmap={brushed} />
      {/* visible fin stack */}
      <Fins count={len / 0.0026} plate={[height * 0.94, thick * 0.52, 0.0004]} step={0.0026} p={[x0, -thick * 0.42, 0.004]} axis="z" c={finCol} metal={0.8} rough={0.3} />
      {/* heat pipes peeking out of the fins */}
      {[0.25, 0.45, 0.65].map((t) => (
        <C key={t} r={0.003} h={len * 0.85} axis="z" p={[height * t + 0.004, -thick * 0.5, len / 2]} c={g.white ? '#d7dbe0' : '#c07a45'} metal={0.9} rough={0.22} />
      ))}
      {/* backplate on top */}
      <R s={[height, 0.0025, len]} p={[x0, 0.00125, len / 2]} r={0.001} c={g.white ? '#f8fafc' : '#2f323b'} metal={0.75} rough={0.28} rmap={brushed} />
      {/* fans underneath */}
      {Array.from({ length: fans }, (_, i) => (
        <Fan3D key={i} size={fanSize} depth={0.012} axis="y" frame={shroud} p={[x0, -thick - 0.001, 0.01 + fanSize / 2 + i * (fanSize + 0.006)]} />
      ))}
      {/* angled shroud plates between the fans (the look of each card line) */}
      {st.plates && !bad &&
        Array.from({ length: fans + 1 }, (_, i) => (
          <B key={i} s={[height * 0.5, 0.003, 0.012]} p={[x0 + (i % 2 ? height * 0.18 : -height * 0.18), -thick - 0.0005, 0.006 + i * (fanSize + 0.006)]} rot={[0, i % 2 ? 0.5 : -0.5, 0]} c={st.plates!} metal={0.6} rough={0.3} />
        ))}
      {/* edge facing the glass: light bar (RGB lines) or a plain accent strip */}
      {st.rgb ? (
        <B s={[0.002, thick * 0.22, len * 0.62]} p={[height + 0.005, -thick * 0.84, len * 0.4]} c={RGB[0]} glow={2.4} />
      ) : (
        <B s={[0.0015, thick * 0.12, len * 0.62]} p={[height + 0.005, -thick * 0.84, len * 0.4]} c={shroud} metal={0.6} rough={0.3} />
      )}
      <B s={[0.0015, thick * 0.1, len * 0.16]} p={[height + 0.0055, -thick * 0.84, len * 0.82]} c={accent} glow={st.rgb ? 1 : 0.4} />
      {/* power connector on the top edge */}
      <B s={[0.012, 0.008, 0.018]} p={[height - 0.01, 0.006, len * 0.62]} c={DARKER} />
    </group>
  )
}

/* ------------------------------ Cable bundles ------------------------------ */

/**
 * A power cable as separate sleeved strands side by side (like real 24-pin / 8-pin cables),
 * spread along `axis`, held by a comb in the middle, ending in a rubber grommet on the tray.
 */
function CableBundle({ points, n, r, spread, axis, color, comb }: { points: V3[]; n: number; r: number; spread: number; axis: 0 | 1 | 2; color: string; comb: string }) {
  const strands = Array.from({ length: n }, (_, i) => {
    const off = (i - (n - 1) / 2) * spread
    return points.map((q) => {
      const v = [...q] as V3
      v[axis] += off
      return v
    })
  })
  const mid = points[Math.floor(points.length / 2)]
  const end = points[points.length - 1]
  const width = spread * n + 0.004
  const sz: V3 = [0.004, 0.004, 0.004]
  sz[axis] = width
  const gz: V3 = [0.003, 0.012, 0.012]
  gz[axis] = width + 0.008
  return (
    <group>
      {strands.map((pts, i) => (
        <Cable key={i} points={pts} r={r} color={color} />
      ))}
      {/* cable comb */}
      <B s={sz} p={mid} c={comb} rough={0.5} />
      {/* rubber grommet where the cable goes behind the tray */}
      <R s={gz} p={[end[0] + 0.002, end[1], end[2]]} r={0.0015} c="#0b0c0f" rough={0.9} />
    </group>
  )
}

/* -------------------------------- Storage -------------------------------- */

export function StorageModel({ s }: { s: Storage }) {
  if (s.kind.startsWith('NVMe'))
    return (
      <group>
        <B s={[0.0012, 0.022, 0.08]} p={[0.0006, 0, 0.04]} c="#1f6f3a" rough={0.6} />
        <B s={[0.0014, 0.018, 0.06]} p={[0.0018, 0, 0.045]} c={s.kind === 'NVMe Gen5' ? '#2a2d35' : '#0f1013'} metal={0.4} rough={0.4} />
        <B s={[0.0002, 0.012, 0.02]} p={[0.0026, 0, 0.05]} c={s.brand === 'Samsung' ? '#f97316' : s.brand === 'WD' ? '#e11d2a' : '#64748b'} rough={0.5} />
      </group>
    )
  if (s.kind === 'SATA SSD')
    return (
      <group>
        <B s={[0.07, 0.007, 0.1]} p={[0.035, 0.0035, 0.05]} c="#2a2d35" metal={0.5} rough={0.4} />
        <B s={[0.05, 0.0005, 0.05]} p={[0.035, 0.0072, 0.05]} c="#64748b" rough={0.5} />
      </group>
    )
  return (
    <group>
      <B s={[0.1016, 0.026, 0.147]} p={[0.0508, 0.013, 0.0735]} c={METAL} metal={0.8} rough={0.35} />
      <B s={[0.07, 0.0005, 0.09]} p={[0.0508, 0.0262, 0.065]} c={s.brand === 'Seagate' ? '#16a34a' : '#2563eb'} rough={0.6} />
    </group>
  )
}

/* ---------------------------------- PSU ---------------------------------- */

export function psuDims(p: Psu) {
  return p.form === 'SFX' ? { x: 0.125, y: 0.0635, z: p.watt >= 900 ? 0.13 : 0.1 } : { x: 0.15, y: 0.086, z: p.watt >= 1200 ? 0.18 : p.watt >= 900 ? 0.16 : 0.14 }
}

/** Origin at the bottom-rear corner on the board side; fan faces down. */
export function PsuModel({ p }: { p: Psu }) {
  const d = psuDims(p)
  const body = p.name.includes('White') ? WHITE : '#1d1f26'
  const tier = p.rating === '80+ Platinum' ? '#cbd5e1' : p.rating === '80+ Gold' ? '#eab308' : '#b45309'
  const fan = Math.min(d.x, d.z) * 0.86
  return (
    <group>
      <R s={[d.x, d.y, d.z]} p={[d.x / 2, d.y / 2, d.z / 2]} r={0.004} c={body} metal={0.5} rough={0.4} rmap={brushedTexture()} />
      <Fan3D size={fan} depth={0.014} axis="y" p={[d.x / 2, 0.006, d.z / 2]} frame={body} />
      {/* hex grille over the fan */}
      <mesh position={[d.x / 2, -0.0008, d.z / 2]} rotation={[Math.PI / 2, 0, 0]}>
        <circleGeometry args={[fan * 0.48, 40]} />
        <Mat c={body} alpha={meshTexture('hex')} metal={0.4} rough={0.5} />
      </mesh>
      {/* label side faces the glass */}
      <B s={[0.0008, d.y * 0.5, d.z * 0.55]} p={[d.x + 0.0004, d.y / 2, d.z / 2]} c="#2c2f38" rough={0.4} />
      <B s={[0.0009, d.y * 0.12, d.z * 0.3]} p={[d.x + 0.0005, d.y * 0.36, d.z / 2]} c={tier} metal={0.7} rough={0.25} />
      {/* modular sockets at the front */}
      {p.modular !== 'No' &&
        Array.from({ length: 6 }, (_, i) => (
          <B key={i} s={[d.x * 0.11, d.y * 0.22, 0.002]} p={[d.x * (0.15 + i * 0.14), d.y * (i % 2 ? 0.35 : 0.65), d.z + 0.001]} c={DARKER} />
        ))}
    </group>
  )
}

/* -------------------------------- Coolers -------------------------------- */

/** Air tower or AIO pump head, sitting on the CPU (origin on the CPU surface). */
export function CoolerHead({ c, bad, maxX }: { c: Cooler; bad?: boolean; maxX?: number }) {
  const fin = bad ? BAD : c.white ? '#f1f3f6' : '#c4c9d1'
  const top = c.white ? '#f8fafc' : DARK
  const rgb = c.rgb ? RGB[1] : undefined
  const brushed = brushedTexture()
  if (c.kind === 'aio') {
    const lcd = c.name.includes('LCD')
    return (
      <group>
        <R s={[0.032, 0.07, 0.07]} p={[0.016, 0, 0]} r={0.008} c={c.white ? WHITE : DARK} metal={0.45} rough={0.3} rmap={brushed} />
        <C r={0.029} h={0.004} axis="x" p={[0.0335, 0, 0]} c={rgb ?? '#3a3e48'} glow={rgb ? 2.4 : undefined} seg={40} />
        <C r={0.023} h={0.002} axis="x" p={[0.0365, 0, 0]} c={lcd ? '#0ea5e9' : top} glow={lcd ? 1.2 : undefined} metal={lcd ? 0 : 0.6} rough={0.25} seg={40} />
        {/* tube fittings */}
        {[-0.012, 0.012].map((dz) => <C key={dz} r={0.0055} h={0.012} axis="z" p={[0.022, 0.03, dz]} c="#2a2d33" metal={0.5} rough={0.4} />)}
      </group>
    )
  }
  const h = Math.min(c.size / 1000, maxX ?? 1)
  if (c.size < 90) {
    // low-profile: fins parallel to the board, fan facing out
    return (
      <group>
        <C r={0.006} h={0.03} axis="x" p={[0.015, 0, 0]} c="#b87333" metal={0.8} rough={0.3} />
        <Fins count={0.14 / 0.0022} plate={[0.026, 0.12, 0.0004]} step={0.0022} p={[0.03, 0.01, -0.06]} axis="z" c={fin} />
        <Pipe points={[[0.008, -0.02, -0.01], [0.03, -0.045, -0.02], [0.03, -0.045, 0.06]]} />
        <Pipe points={[[0.008, 0.02, 0.01], [0.03, 0.06, 0.02], [0.03, 0.06, -0.05]]} />
        <Fan3D size={0.12} axis="x" p={[0.056, 0.01, 0.01]} frame={top} rgb={rgb} />
      </group>
    )
  }
  const finsX = h - 0.032
  const dual = c.tdp >= 245 && c.size >= 160
  const stacks = dual ? [-0.03, 0.03] : [0]
  const nPipes = c.tdp >= 240 ? 4 : 3
  const pipeTop = 0.026 + finsX - 0.004
  return (
    <group>
      <R s={[0.008, 0.042, 0.042]} p={[0.004, 0, 0]} r={0.002} c={c.white ? '#e5e7eb' : '#c9cdd3'} metal={0.9} rough={0.2} />
      {/* U-shaped heat pipes: out of the base into the fin stack(s) */}
      {Array.from({ length: nPipes }, (_, i) => {
        const y = -0.03 + (i * 0.06) / (nPipes - 1)
        const zl = dual ? -0.03 : -0.014
        const zr = dual ? 0.03 : 0.014
        const dz = dual ? (i % 2 ? 0.008 : -0.008) : 0
        return <Pipe key={i} nickel={c.white} points={[[pipeTop, y, zl + dz], [0.02, y, zl + dz], [0.007, y * 0.4, (zl + zr) / 2], [0.02, y, zr - dz], [pipeTop, y, zr - dz]]} />
      })}
      {/* fin stack(s): thin plates stepping away from the board */}
      {stacks.map((z) => (
        <group key={z}>
          <Fins count={finsX / 0.0022} plate={[0.0004, 0.125, 0.05]} step={0.0022} p={[0.026, 0.015, z]} axis="x" c={fin} />
          <R s={[0.006, 0.127, 0.052]} p={[h - 0.003, 0.015, z]} r={0.002} c={top} metal={0.6} rough={0.3} rmap={brushed} />
        </group>
      ))}
      {/* fans: front, plus middle on dual towers */}
      <Fan3D size={0.12} axis="z" p={[0.02 + finsX / 2, 0.015, (dual ? 0.055 : 0.025) + 0.0125]} frame={top} rgb={rgb} />
      {dual && <Fan3D size={0.12} axis="z" p={[0.02 + finsX / 2, 0.015, 0]} frame={top} rgb={rgb} />}
      {c.rgb && <B s={[0.002, 0.11, 0.03]} p={[h + 0.0002, 0.015, 0]} c={RGB[1]} glow={2.4} />}
    </group>
  )
}

/** AIO radiator with fans; length along +z, fans below (-y). Origin at the rear end, top surface. */
export function Radiator({ c, bad }: { c: Cooler; bad?: boolean }) {
  const core = c.size / 1000
  const len = core + 0.035
  const n = Math.round(c.size / 120)
  const fanSize = c.size === 280 ? 0.14 : 0.12
  const col = bad ? BAD : c.white ? WHITE : DARK
  return (
    <group>
      {/* end tanks */}
      <R s={[0.124, 0.03, 0.017]} p={[0, -0.015, 0.0085]} r={0.003} c={col} metal={0.5} rough={0.4} />
      <R s={[0.124, 0.03, 0.017]} p={[0, -0.015, len - 0.0085]} r={0.003} c={col} metal={0.5} rough={0.4} />
      {/* core: frame + fins */}
      <B s={[0.124, 0.004, core]} p={[0, -0.002, len / 2]} c={col} metal={0.5} rough={0.5} />
      <B s={[0.124, 0.004, core]} p={[0, -0.026, len / 2]} c={col} metal={0.5} rough={0.5} />
      <Fins count={core / 0.002} plate={[0.118, 0.022, 0.0003]} step={0.002} p={[0, -0.014, 0.0175]} axis="z" c={c.white ? '#e5e7eb' : '#2b2e35'} metal={0.6} rough={0.45} />
      {Array.from({ length: n }, (_, i) => (
        <Fan3D key={i} size={fanSize} axis="y" p={[0, -0.0415, 0.0175 + fanSize / 2 + i * fanSize]} frame={c.white ? WHITE : DARK} rgb={c.rgb ? RGB[(i + 1) % RGB.length] : undefined} />
      ))}
    </group>
  )
}

export function StockCooler() {
  return (
    <group>
      <Fins count={14} plate={[0.026, 0.09, 0.0012]} step={0.0062} p={[0.015, 0, -0.04]} axis="z" c="#9aa0a8" />
      <Fan3D size={0.085} depth={0.016} axis="x" p={[0.038, 0, 0]} frame="#2b2d33" />
    </group>
  )
}

/* ---------------------------------- Case ---------------------------------- */

const DEFAULT_CASE = { w: 23, h: 47, d: 45 }

export function caseDims(k?: PcCase) {
  const d = k?.dim ?? DEFAULT_CASE
  return { W: d.w / 100, H: d.h / 100, D: d.d / 100 }
}

/** Panels without the glass. `onHit` only on the solid panels so the glass never blocks clicks. */
export function CaseShell({ k, ghost, glassOpacity = 0.1, onPointer }: { k?: PcCase; ghost?: boolean; glassOpacity?: number; onPointer?: Partial<Record<'onPointerOver' | 'onPointerOut' | 'onClick', (e: ThreeEvent<PointerEvent | MouseEvent>) => void>> }) {
  const { W, H, D } = caseDims(k)
  const col = k?.color ?? '#3a3f48'
  const light = isLight(col)
  const t = 0.004
  // Perforated panels: share the image, own repeat per panel size.
  const front = useMemo(() => {
    const m = meshTexture('hex').clone()
    m.wrapS = m.wrapT = THREE.RepeatWrapping
    m.repeat.set(W / 0.009, H / 0.009)
    m.needsUpdate = true
    return m
  }, [W, H])
  const topMesh = useMemo(() => {
    const m = meshTexture('dots').clone()
    m.wrapS = m.wrapT = THREE.RepeatWrapping
    m.repeat.set((W * 0.7) / 0.008, (D * 0.7) / 0.008)
    m.needsUpdate = true
    return m
  }, [W, D])
  if (ghost)
    return (
      <mesh position={[0, H / 2, 0]}>
        <boxGeometry args={[W, H, D]} />
        <meshBasicMaterial color="#64748b" wireframe transparent opacity={0.25} />
      </mesh>
    )
  const frontFans = H > 0.4 ? 3 : H > 0.28 ? 2 : 0
  const panel = { c: col, metal: 0.35, rough: 0.42 }
  const inner = light ? '#d4d7dd' : '#15161b'
  return (
    <group>
      <group {...onPointer}>
        {/* back side (behind the motherboard tray), with cable grommets */}
        <R s={[t, H, D]} p={[-W / 2 + t / 2, H / 2, 0]} r={0.002} {...panel} />
        {[0.62, 0.42].map((f) => <B key={f} s={[0.0006, 0.06, 0.012]} p={[-W / 2 + t + 0.0003, H * f, D * 0.2]} c={DARKER} rough={0.9} />)}
        {/* top frame + perforated middle */}
        <R s={[W, t, D]} p={[0, H - t / 2, 0]} r={0.002} {...panel} />
        <mesh position={[0, H + 0.0004, -D * 0.04]} rotation={[-Math.PI / 2, 0, 0]}>
          <planeGeometry args={[W * 0.7, D * 0.7]} />
          <Mat c={light ? '#c4c8cf' : '#0d0e11'} alpha={topMesh} rough={0.7} />
        </mesh>
        <R s={[W, t, D]} p={[0, t / 2, 0]} r={0.002} {...panel} />
        {/* rear: I/O cut-out, exhaust grille and PCIe slot covers */}
        <B s={[W, H, t]} p={[0, H / 2, -D / 2 + t / 2]} c={inner} metal={0.4} rough={0.5} />
        {Array.from({ length: H > 0.3 ? 7 : 3 }, (_, i) => (
          <B key={i} s={[0.0015, 0.012, 0.001]} p={[-W / 2 + 0.03 + 0.0005, H * 0.52 - i * 0.0203, -D / 2 - 0.0002]} c={light ? '#e5e7eb' : '#2a2d33'} metal={0.7} rough={0.3} />
        ))}
        {/* front: frame around a hex mesh panel */}
        <R s={[W, t * 4, t]} p={[0, H - t * 2, D / 2 - t / 2]} r={0.0015} {...panel} />
        <R s={[W, t * 4, t]} p={[0, t * 2, D / 2 - t / 2]} r={0.0015} {...panel} />
        <R s={[t * 2, H, t]} p={[-W / 2 + t, H / 2, D / 2 - t / 2]} r={0.0015} {...panel} />
        <R s={[t * 2, H, t]} p={[W / 2 - t, H / 2, D / 2 - t / 2]} r={0.0015} {...panel} />
        <mesh position={[0, H / 2, D / 2 - 0.0005]}>
          <planeGeometry args={[W - t * 4, H - t * 8]} />
          <Mat c={col} alpha={front} metal={0.3} rough={0.55} />
        </mesh>
        {/* glass frame edges */}
        <B s={[t, t * 2, D]} p={[W / 2 - t / 2, H - t, 0]} c={col} metal={0.35} rough={0.45} />
        <B s={[t, t * 2, D]} p={[W / 2 - t / 2, t, 0]} c={col} metal={0.35} rough={0.45} />
        <B s={[t, H, t * 2]} p={[W / 2 - t / 2, H / 2, D / 2 - t]} c={col} metal={0.35} rough={0.45} />
        <B s={[t, H, t * 2]} p={[W / 2 - t / 2, H / 2, -D / 2 + t]} c={col} metal={0.35} rough={0.45} />
        {/* feet */}
        {[-1, 1].map((sx) => [-1, 1].map((sz) => <C key={`${sx}${sz}`} r={0.012} h={0.012} p={[sx * W * 0.35, -0.006, sz * D * 0.38]} c={DARKER} />))}
      </group>
      {/* intake fans behind the front panel, exhaust at the rear */}
      {Array.from({ length: frontFans }, (_, i) => (
        <Fan3D key={i} size={0.12} axis="z" p={[0, H - 0.1 - i * 0.125, D / 2 - 0.02]} rgb={RGB[(i + 2) % RGB.length]} frame={light ? WHITE : DARK} />
      ))}
      {H > 0.3 && <Fan3D size={0.12} axis="z" p={[0.005, H - 0.11, -D / 2 + 0.018]} rgb={RGB[0]} frame={light ? WHITE : DARK} />}
      {/* tempered glass */}
      <mesh position={[W / 2 - 0.001, H / 2, 0]} rotation={[0, Math.PI / 2, 0]} renderOrder={10}>
        <planeGeometry args={[D - 0.006, H - 0.006]} />
        <meshStandardMaterial color="#94a3b8" transparent opacity={glassOpacity * 0.5} roughness={0.08} metalness={0} envMapIntensity={0.25} depthWrite={false} side={THREE.DoubleSide} />
      </mesh>
    </group>
  )
}

function isLight(hex: string) {
  const n = parseInt(hex.replace('#', ''), 16)
  const r = (n >> 16) & 255
  const g = (n >> 8) & 255
  const b = n & 255
  return 0.299 * r + 0.587 * g + 0.114 * b > 150
}

/* ----------------------------- Single part ----------------------------- */

/** One part on its own, centred, for thumbnails. */
export function PartModel({ slot, part }: { slot: PcSlot; part: AnyPart }) {
  switch (slot) {
    case 'cpu':
      return <group rotation={[0, -0.5, 0]}><CpuModel cpu={part as Cpu} /></group>
    case 'mobo':
      // turn the board face toward the camera
      return <group rotation={[0, -0.75, 0]}><MoboModel m={part as Mobo} /></group>
    case 'ram':
      // lay the sticks down, heat spreaders and RGB on top
      return <group rotation={[0, -0.35, 0]}><group rotation={[0, 0, Math.PI / 2]}><RamKit ram={part as Ram} /></group></group>
    case 'gpu':
      // turn the card so its fans face the camera
      return <group rotation={[0, 0, Math.PI / 2]}><GpuModel g={part as Gpu} /></group>
    case 'storage':
      return <StorageModel s={part as Storage} />
    case 'psu':
      return <group rotation={[Math.PI, 0, 0]}><PsuModel p={part as Psu} /></group>
    case 'cooler': {
      const c = part as Cooler
      if (c.kind === 'air') return <CoolerHead c={c} />
      return (
        <group>
          <group position={[0.02, 0, -0.06]}><CoolerHead c={c} /></group>
          <group position={[0.1, 0.07, 0]} rotation={[0, 0, Math.PI / 2]}><Radiator c={c} /></group>
        </group>
      )
    }
    case 'case':
      return <CaseShell k={part as PcCase} glassOpacity={0.18} />
  }
}

/* ------------------------------ Whole build ------------------------------ */

type Hit = { slot: PcSlot; label: string } | null

/**
 * Clickable part: a hover outline from its real bounds, and events that stop at the nearest part.
 */
function Part({ slot, label, hover, setHover, onSlot, children }: { slot: PcSlot; label: string; hover?: Hit; setHover?: (h: Hit) => void; onSlot?: (s: PcSlot) => void; children: ReactNode }) {
  const ref = useRef<THREE.Group>(null)
  const active = hover?.slot === slot && hover.label === label
  const [box, setBox] = useState<{ p: V3; s: V3 } | null>(null)
  useLayoutEffect(() => {
    if (!active || !ref.current) return setBox(null)
    const b = new THREE.Box3().setFromObject(ref.current)
    // The outline is drawn next to the part, inside the same (translated) parent group.
    const c = b.getCenter(new THREE.Vector3())
    ref.current.parent?.worldToLocal(c)
    const s = b.getSize(new THREE.Vector3())
    setBox({ p: [c.x, c.y, c.z], s: [s.x + 0.006, s.y + 0.006, s.z + 0.006] })
  }, [active])
  // Without a hover handler the build is only shown (thumbnails, the room designer): no pointer events.
  if (!setHover) return <group>{children}</group>
  return (
    <>
      <group
        ref={ref}
        onPointerOver={(e) => {
          e.stopPropagation()
          setHover({ slot, label })
          document.body.style.cursor = 'pointer'
        }}
        onPointerOut={() => {
          setHover(null)
          document.body.style.cursor = ''
        }}
        onClick={(e) => {
          e.stopPropagation()
          onSlot?.(slot)
        }}
      >
        {children}
      </group>
      {box && (
        <mesh position={box.p} raycast={() => null}>
          <boxGeometry args={box.s} />
          <meshBasicMaterial color="#f97316" transparent opacity={0.14} depthWrite={false} />
        </mesh>
      )}
    </>
  )
}

/**
 * The assembled computer: every chosen part at its real size and place inside the chosen case.
 * Parts that do not fit are drawn red. The root has no transform, so world space = case space
 * (origin at the floor centre of the case).
 */
export function PcBuildModel({ r, hover, setHover, onSlot, lights = true }: { r: Resolved; hover?: Hit; setHover?: (h: Hit) => void; onSlot?: (s: PcSlot) => void; lights?: boolean }) {
  const k = r.case
  const { W, H, D } = caseDims(k)
  const form = r.mobo?.form ?? 'ATX'
  const L = boardLayout(form)
  // Motherboard tray a little in from the back side; board at the top-rear.
  const trayX = -W / 2 + Math.min(0.025, W * 0.12)
  const room = W / 2 - 0.004 - trayX // clearance from board to glass
  const boardTop = H - Math.min(0.045, Math.max(0.015, (H - L.h) * 0.3))
  const rear = -D / 2 + 0.022
  const at = (y: number, z: number): V3 => [trayX, boardTop + y, rear + z]
  const sock = at(L.socket.y, L.socket.z)
  const P = { hover, setHover, onSlot }

  const gpuBad = !!(r.gpu && k && r.gpu.length > k.gpuMax)
  const coolBad = !!(r.cooler && k && (r.cooler.kind === 'air' ? r.cooler.size > k.coolerMax : r.cooler.size > k.radMax))
  const psu = r.psu ? psuDims(r.psu) : null
  const shroud = H > 0.38 && W > 0.18

  const nvme = r.storage.filter((s) => s.kind.startsWith('NVMe'))
  const bays = r.storage.filter((s) => !s.kind.startsWith('NVMe'))

  const cable = r.mobo?.white || (k && isLight(k.color)) ? '#e5e7eb' : '#1a1b20'
  const combCol = cable === '#e5e7eb' ? '#cbd5e1' : '#0d0e11'
  const rgbLight = useMemo(() => !!(r.ram?.rgb || r.cooler?.rgb), [r.ram, r.cooler])

  return (
    <group>
      <CaseShell
        k={k}
        ghost={!k}
        onPointer={setHover && {
          onPointerOver: (e) => { e.stopPropagation(); setHover({ slot: 'case', label: k?.name ?? tr('เคส') }); document.body.style.cursor = 'pointer' },
          onPointerOut: () => { setHover(null); document.body.style.cursor = '' },
          onClick: (e) => { e.stopPropagation(); onSlot?.('case') },
        }}
      />

      {/* motherboard */}
      <group position={at(0, 0)}>
        {r.mobo ? (
          <Part slot="mobo" label={r.mobo.name} {...P}><MoboModel m={r.mobo} /></Part>
        ) : (
          <MoboModel ghost />
        )}
      </group>

      {/* CPU + cooler */}
      {r.cpu && (
        <group position={sock}>
          <Part slot="cpu" label={r.cpu.name} {...P}><CpuModel cpu={r.cpu} /></Part>
        </group>
      )}
      {r.cooler ? (
        <group position={[sock[0] + 0.006, sock[1], sock[2]]}>
          <Part slot="cooler" label={r.cooler.name} {...P}><CoolerHead c={r.cooler} bad={coolBad && r.cooler.kind === 'air'} maxX={room + 0.02} /></Part>
        </group>
      ) : (
        r.cpu?.boxCooler && (
          <group position={[sock[0] + 0.006, sock[1], sock[2]]}>
            <Part slot="cooler" label={tr('พัดลมที่แถมมากับซีพียู')} {...P}><StockCooler /></Part>
          </group>
        )
      )}
      {r.cooler?.kind === 'aio' && (
        <Part slot="cooler" label={tr('{0} (หม้อน้ำ)', r.cooler.name)} {...P}>
          {/* top-mounted radiator; when the case has no room it is drawn red */}
          <group position={[Math.max(trayX + 0.07, Math.min(0, W / 2 - 0.07)), H - 0.006, Math.max(-D / 2 + 0.03, Math.min(rear + 0.01, D / 2 - 0.03 - (r.cooler.size / 1000 + 0.035)))]}>
            <Radiator c={r.cooler} bad={coolBad} />
          </group>
          {/* tubes from the pump fittings up to the radiator */}
          {[-0.012, 0.012].map((dz) => (
            <Cable
              key={dz}
              r={0.0055}
              color={r.cooler!.white ? '#e5e7eb' : '#15161a'}
              plain
              points={[
                [sock[0] + 0.022, sock[1] + 0.036, sock[2] + dz],
                [sock[0] + 0.03, sock[1] + 0.06, sock[2] + dz],
                [sock[0] + 0.045, H - 0.07, sock[2] + dz * 1.4 - 0.01],
                [sock[0] + 0.05, H - 0.04, Math.max(-D / 2 + 0.03, Math.min(rear + 0.012, D / 2 - 0.05)) + dz * 0.8 + 0.01],
              ]}
            />
          ))}
        </Part>
      )}

      {/* RAM */}
      {r.ram &&
        Array.from({ length: Math.min(r.ram.sticks, L.ramSlots) }, (_, i) => {
          // two sticks go in slots 2 and 4 (A2/B2), as the manual says
          const slot = L.ramSlots === 4 && r.ram!.sticks === 2 ? [1, 3][i] : i
          return (
            <group key={i} position={[trayX + 0.004, sock[1], rear + L.ramZ + slot * 0.0095]}>
              <Part slot="ram" label={r.ram!.name} {...P}><RamStick ram={r.ram!} i={i} /></Part>
            </group>
          )
        })}

      {/* GPU */}
      {r.gpu && (
        <group position={[trayX + 0.004, boardTop + L.pcieY + 0.004, rear + 0.002]}>
          <Part slot="gpu" label={r.gpu.name} {...P}>
            <group scale={[Math.min(1, (room - 0.004) / gpuDims(r.gpu).height), 1, 1]}>
              <GpuModel g={r.gpu} bad={gpuBad} />
            </group>
          </Part>
        </group>
      )}

      {/* M.2 drives on the board */}
      {nvme.slice(0, L.m2.length).map((s, i) => (
        <group key={`${s.id}-${i}`} position={[trayX + 0.004, boardTop + L.m2[i][0], rear + L.m2[i][1]]}>
          <Part slot="storage" label={s.name} {...P}><StorageModel s={s} /></Part>
        </group>
      ))}

      {/* PSU at the bottom rear, label toward the glass */}
      {r.psu && psu && (
        <group
          position={
            H < 0.3
              ? // small-form-factor: PSU sits in front of the board, up top
                [Math.min(trayX + 0.004, W / 2 - 0.006 - psu.x), H - 0.012 - psu.y, Math.min(rear + L.w + 0.01, D / 2 - 0.01 - psu.z)]
              : [Math.min(trayX + 0.004, W / 2 - 0.006 - psu.x), 0.012, -D / 2 + 0.008]
          }
        >
          <Part slot="psu" label={r.psu.name} {...P}><PsuModel p={r.psu} /></Part>
        </group>
      )}

      {/* 2.5" / 3.5" drives in the bay at the bottom front */}
      {bays.map((s, i) => {
        const big = s.kind === 'HDD'
        const x = Math.min(trayX + 0.004, W / 2 - 0.006 - (big ? 0.102 : 0.07))
        return (
          <group key={`${s.id}-${i}`} position={[x, 0.012 + i * 0.03, D / 2 - 0.035 - (big ? 0.147 : 0.1)]}>
            <Part slot="storage" label={s.name} {...P}><StorageModel s={s} /></Part>
          </group>
        )
      })}

      {/* sleeved power cables: 24-pin, CPU 8-pin, GPU power (routed behind the tray) */}
      {r.mobo && (
        // 24-pin: 12 strands side by side, out of the connector, round the board edge, into the tray
        <CableBundle
          n={12}
          r={0.0019}
          spread={0.0042}
          axis={1}
          color={cable}
          comb={combCol}
          points={[
            [trayX + 0.012, sock[1] - 0.02, rear + L.w - 0.004],
            [trayX + 0.026, sock[1] - 0.02, rear + L.w + 0.008],
            [trayX + 0.02, sock[1] - 0.02, rear + L.w + 0.026],
            [trayX - 0.004, sock[1] - 0.02, rear + L.w + 0.034],
          ]}
        />
      )}
      {r.mobo && (
        // CPU 8-pin: 4 strands from the top-left corner up into the top grommet
        <CableBundle
          n={4}
          r={0.0019}
          spread={0.0042}
          axis={2}
          color={cable}
          comb={combCol}
          points={[
            [trayX + 0.012, boardTop - 0.008, rear + 0.03],
            [trayX + 0.02, Math.min(H - 0.014, boardTop + 0.006), rear + 0.03],
            [trayX + 0.01, Math.min(H - 0.012, boardTop + 0.012), rear + 0.03],
            [trayX - 0.004, Math.min(H - 0.012, boardTop + 0.012), rear + 0.03],
          ]}
        />
      )}
      {r.gpu && r.gpu.power > 75 && (() => {
        const gx = trayX + 0.004 + Math.min(gpuDims(r.gpu).height, room - 0.004) - 0.01
        const gy = boardTop + L.pcieY + 0.012
        const gz = rear + 0.002 + (r.gpu.length / 1000) * 0.62
        const front = rear + L.w
        // 12V-2x6 on newer NVIDIA cards (one slim bundle), 8-pin strands otherwise
        const strands = r.gpu.chip === 'NVIDIA' && r.gpu.power > 200 ? 6 : r.gpu.power > 225 ? 8 : 4
        return (
          <CableBundle
            n={strands}
            r={0.0017}
            spread={0.0036}
            axis={0}
            color={cable}
            comb={combCol}
            // Up out of the connector, then forward just above the card to the grommet at the board's front edge
            // (never across the RAM or the board).
            points={[
              [gx - 0.01, gy, gz],
              [gx - 0.012, gy + 0.018, gz + 0.01],
              [gx - 0.02, gy + 0.02, Math.max(gz + 0.03, front - 0.02)],
              [trayX + 0.02, gy + 0.02, front + 0.012],
              [trayX - 0.004, gy + 0.02, front + 0.016],
            ]}
          />
        )
      })()}

      {/* frosted PSU shroud */}
      {shroud && (
        <mesh position={[(trayX + W / 2) / 2, 0.055, 0]} raycast={() => null} renderOrder={5}>
          <boxGeometry args={[W / 2 - trayX - 0.006, 0.105, D - 0.012]} />
          <meshStandardMaterial color={k?.color ?? '#3a3f48'} transparent opacity={0.28} roughness={0.8} depthWrite={false} />
        </mesh>
      )}

      {/* inside glow when there is RGB */}
      {/* light inside the case so the parts read through the glass */}
      {lights && (
        <>
          <pointLight position={[W / 2 - 0.03, H * 0.62, D * 0.15]} intensity={0.45} distance={1.2} decay={1} color="#ffffff" />
          <pointLight position={[W / 2 - 0.03, H * 0.2, -D * 0.2]} intensity={0.25} distance={0.8} decay={1} color="#ffffff" />
          {rgbLight && <pointLight position={[0, H * 0.6, 0]} intensity={0.35} distance={0.6} decay={1} color="#a78bfa" />}
        </>
      )}
    </group>
  )
}

export type { Hit as PartHit }
