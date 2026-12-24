import { tr } from '../../i18n'
import { Canvas, useFrame, useThree, type ThreeEvent } from '@react-three/fiber'
import { Environment, Grid, Html, Lightformer, OrbitControls, PerformanceMonitor, TransformControls } from '@react-three/drei'
import { lazy, Suspense, useEffect, useLayoutEffect, useMemo, useRef, useState, type ReactNode, type RefObject } from 'react'
import * as THREE from 'three'
import { Copy, Palette, RotateCcw, RotateCw, SlidersHorizontal, Trash2 } from 'lucide-react'
import type { LightPreset, RoomSettings, SceneItem } from '../../types'
import { EquipmentModel } from './EquipmentModel'
import { useDesigner } from '../../store/designerStore'
import { useCarry } from '../../store/carryStore'
import { toast } from '../../store/toastStore'
import { useSiteTheme } from '../../lib/theme'
import { PLINTH_H, WallAware } from './Room'
import { Room } from './Room'
import { NO_ROOM, ROOM_BACK, SURFACE_KINDS, clampToRoom, footprint, isWallItem, onWall, roomBounds, walls } from '../../lib/room'

import { fxTier, isLow, useQuality } from '../../store/qualityStore'

const SceneEffects = lazy(() => import('./SceneEffects'))

const BG = '#141414'

/* ------------------------------------------------------------------ */
/* Visible area (canvas minus floating UI)                             */
/* ------------------------------------------------------------------ */

/**
 * Part of the canvas (px, relative to its top-left) not covered by the editor's floating UI.
 * Overlays opt in with the `data-scene-obstacle` attribute. Wide overlays limit the top/bottom,
 * tall narrow ones (dock, side panels) the left/right, small ones the top or bottom edge.
 */
export function visibleArea(canvas: HTMLElement) {
  const c = canvas.getBoundingClientRect()
  const W = c.width
  const H = c.height
  const M = 8
  const a = { left: M, top: M, right: W - M, bottom: H - M }
  document.querySelectorAll<HTMLElement>('[data-scene-obstacle]').forEach((el) => {
    const r = el.getBoundingClientRect()
    if (!r.width || !r.height) return // hidden (display: none)
    const x0 = r.left - c.left
    const x1 = r.right - c.left
    const y0 = r.top - c.top
    const y1 = r.bottom - c.top
    if (x1 <= 0 || x0 >= W || y1 <= 0 || y0 >= H) return
    const cx = (x0 + x1) / 2
    const cy = (y0 + y1) / 2
    if (r.width >= W * 0.6) {
      if (cy > H / 2) a.bottom = Math.min(a.bottom, y0 - M)
      else a.top = Math.max(a.top, y1 + M)
    } else if (r.height >= H * 0.3) {
      if (cx < W / 2) a.left = Math.max(a.left, x1 + M)
      else a.right = Math.min(a.right, x0 - M)
    } else if (cy > H / 2) a.bottom = Math.min(a.bottom, y0 - M)
    else a.top = Math.max(a.top, y1 + M)
  })
  // Never collapse to nothing (e.g. both side panels open on a small tablet).
  if (a.right - a.left < 120) {
    a.left = M
    a.right = W - M
  }
  if (a.bottom - a.top < 120) {
    a.top = M
    a.bottom = H - M
  }
  return { ...a, W, H }
}

/** Corners of an item's axis-aligned bounding box (world space). */
function itemCorners(i: SceneItem, out: THREE.Vector3[] = []) {
  const { hw, hd } = footprint(i)
  const h = (i.size.h / 100) * i.scale[1]
  const [x, y, z] = i.position
  for (const dx of [-hw, hw]) for (const dy of [0, h]) for (const dz of [-hd, hd]) out.push(new THREE.Vector3(x + dx, y + dy, z + dz))
  return out
}

/**
 * Light moods. The site's day / night switch picks the mood (day = sunlit room, night = desk
 * lamp and screen glow); a design saved as "gaming" keeps its RGB look at night.
 */
type Mood = {
  bg: string
  floor: string
  grid: [string, string]
  ambient: number
  hemi: [string, string, number]
  sun: [string, number]
  /** Warm desk-lamp light over the desk. */
  lamp: number
  purple: number
  blue: number
  pink: number
  env: number
  /** Strength of the glow around lamps, neon and RGB parts. */
  glow: number
  /** Fog distance multiplier (day: open studio, night: closer, cosier). */
  fog: number
}
const LIGHTS: Record<LightPreset, Mood> = {
  day: { bg: '#e8e5e0', floor: '#dedad4', grid: ['#cfcac2', '#bcb5ab'], ambient: 0.32, hemi: ['#ffffff', '#a8977f', 0.85], sun: ['#fff1dc', 3.6], lamp: 0, purple: 0, blue: 0, pink: 0, env: 1, glow: 0.35, fog: 1.6 },
  night: { bg: BG, floor: '#171716', grid: ['#262626', '#3a332c'], ambient: 0.16, hemi: ['#b8c4e0', '#1a1612', 0.35], sun: ['#aebde0', 0.55], lamp: 5, purple: 1.2, blue: 0, pink: 0, env: 0.35, glow: 0.8, fog: 1 },
  gaming: { bg: '#0c0a10', floor: '#100e14', grid: ['#1f1b29', '#3b2f5a'], ambient: 0.22, hemi: ['#6b4cff', '#12051f', 0.35], sun: ['#9db4ff', 0.45], lamp: 1, purple: 14, blue: 10, pink: 8, env: 0.35, glow: 0.8, fog: 1 },
}


/* ------------------------------------------------------------------ */
/* Motion helpers                                                      */
/* ------------------------------------------------------------------ */

const motionQuery = typeof window !== 'undefined' && window.matchMedia ? window.matchMedia('(prefers-reduced-motion: reduce)') : null
const reducedMotion = () => !!motionQuery?.matches

/** Frame-rate independent smoothing factor (0..1). */
const dampK = (lambda: number, dt: number) => 1 - Math.exp(-lambda * Math.min(dt, 0.05))

/** The theme accent (CSS variable) so 3D highlights follow the site colour. */
let accentCache: string | null = null
function accentColor() {
  if (accentCache) return accentCache
  let c = ''
  try {
    c = getComputedStyle(document.documentElement).getPropertyValue('--color-primary').trim()
  } catch {
    /* no DOM */
  }
  accentCache = c || '#f26a1b'
  return accentCache
}
const WARN_COLOR = '#ff2d2d'
const FLOOR_COLOR = '#22d3ee'

/* ------------------------------------------------------------------ */
/* Camera                                                              */
/* ------------------------------------------------------------------ */

export type ViewMode = 'iso' | 'free'

/** Imperative camera controls for the editor UI (buttons outside the canvas). */
export interface CameraApi {
  /** Turn the scene 90° (1 = clockwise as seen from above, -1 = counter-clockwise). */
  rotate: (dir: 1 | -1) => void
  /** 1 = zoom in, -1 = zoom out. */
  zoom: (dir: 1 | -1) => void
  /** Frame every item in view (also leaves the seated view). */
  fit: () => void
  /** Straight-down floor plan view. */
  top: () => void
  /** Sit at the desk: first-person view from the chair; drag looks around, WASD walks. */
  seat: () => void
}

/** Fixed "isometric-like" tilt: angle from straight up (~56°, camera looks down ~34°). */
const ISO_PHI = 0.98
/** Default turn: looking at the desk front slightly from the right. */
const ISO_THETA = 0.6
const MAX_PHI = Math.PI / 2 - 0.03
const EDIT_FOV = 32
const EDIT_MIN_DIST = 0.5
/** Far enough to frame a whole room on a narrow portrait phone with the narrow iso FOV. */
const EDIT_MAX_DIST = 30
const DEFAULT_TARGET = new THREE.Vector3(0, 0.6, 0)
const editCameraPosition = (() => {
  const v = new THREE.Vector3().setFromSpherical(new THREE.Spherical(4.4, ISO_PHI, ISO_THETA))
  return v.add(DEFAULT_TARGET).toArray() as [number, number, number]
})()

type CtlLike = {
  target: THREE.Vector3
  enabled: boolean
  update: () => void
  minPolarAngle: number
  maxPolarAngle: number
  minDistance: number
  maxDistance: number
  enableZoom: boolean
  enableRotate: boolean
  rotateSpeed: number
}

/** Seated (first-person) view: eye height and how far the look target floats in front. */
const EYE_H = 1.18
const LOOK_R = 0.12
const SEAT_FOV = 62
/** Shared with the item handlers: while seated, a drag always looks around (items do not move). */
const camState = { seated: false }
/** Keys that drive the camera (held = continuous). */
const CAM_KEYS = new Set(['arrowup', 'arrowdown', 'arrowleft', 'arrowright', 'w', 'a', 's', 'd', 'q', 'e', 'r', 'f', '+', '=', '-', '_'])

/** Mouse: left does nothing on empty space in iso mode (items handle their own drag), right pans, wheel zooms. */
const MOUSE_ISO = { LEFT: THREE.MOUSE.ROTATE, MIDDLE: THREE.MOUSE.DOLLY, RIGHT: THREE.MOUSE.PAN }
const TOUCH_ISO = { ONE: THREE.TOUCH.PAN, TWO: THREE.TOUCH.DOLLY_PAN }
const TOUCH_FREE = { ONE: THREE.TOUCH.ROTATE, TWO: THREE.TOUCH.DOLLY_PAN }

/** Pull the camera back on narrow (portrait) screens so the whole desk stays in view (read-only scenes). */
function FitCamera() {
  const { camera, size } = useThree()
  useEffect(() => {
    const aspect = size.width / Math.max(1, size.height)
    if (aspect < 1.2) {
      const k = Math.min(2.2, Math.pow(1.2 / aspect, 0.85))
      camera.position.set(1.6 * k, 1.55 + 0.4 * (k - 1), 2.0 * k)
      camera.updateProjectionMatrix()
    }
    // Only on first layout: afterwards the user controls the camera.
  }, []) // eslint-disable-line react-hooks/exhaustive-deps
  return null
}

type CamGoal = { theta: number; phi: number; radius: number; target: THREE.Vector3 }

/**
 * Editor camera: animates turns / zoom / fit and keeps the tilt locked in iso mode.
 * Works on top of OrbitControls (wheel zoom and pan stay native).
 */
function CameraRig({ view, api, letterKeys, onLook }: { view: ViewMode; api?: RefObject<CameraApi | null>; letterKeys: boolean; onLook?: (on: boolean) => void }) {
  const { camera, controls, gl, scene } = useThree()
  /** Seated first-person mode (orbit around a point just in front of the eye = look around). */
  const look = useRef(false)
  const held = useRef(new Set<string>())
  /** When each held key went down: a quick tap still moves the camera for a short moment. */
  const downAt = useRef(new Map<string, number>())
  const setLook = (on: boolean) => {
    if (look.current === on) return
    look.current = on
    camState.seated = on
    onLook?.(on)
  }
  const goal = useRef<CamGoal | null>(null)
  const anim = useRef<{ theta: number; phi: number; radius: number } | null>(null)
  const inited = useRef(false)
  const ctl = controls as unknown as CtlLike | null
  const tmp = useMemo(() => ({ off: new THREE.Vector3(), sph: new THREE.Spherical() }), [])

  const read = () => {
    const c = ctl!
    tmp.off.copy(camera.position).sub(c.target)
    tmp.sph.setFromVector3(tmp.off)
    return { theta: tmp.sph.theta, phi: tmp.sph.phi, radius: tmp.sph.radius }
  }
  const startGoal = (g: Partial<CamGoal>) => {
    if (!ctl) return
    const cur = anim.current ?? read()
    if (!anim.current) anim.current = { ...cur }
    const base = goal.current ?? { ...cur, target: ctl.target.clone() }
    goal.current = { ...base, ...g, target: (g.target ?? base.target).clone() }
  }
  /** Same angle as `a`, shifted by whole turns to be closest to `ref` (no spinning the long way round). */
  const unwrap = (a: number, ref: number) => a + Math.round((ref - a) / (Math.PI * 2)) * Math.PI * 2
  const nearestIsoTheta = (theta: number) => ISO_THETA + Math.round((theta - ISO_THETA) / (Math.PI / 2)) * (Math.PI / 2)

  /**
   * Frame the room floor and every item for a given camera direction so they fill ~86% of the
   * part of the canvas that is not covered by the dock / panels / capsule.
   */
  /** Distance that frames everything: zooming out is capped at a little beyond it. */
  const fitR = useRef(6)
  const fitGoal = (theta: number, phi: number): Partial<CamGoal> => {
    const { items, room } = useDesigner.getState()
    const pts: THREE.Vector3[] = []
    for (const i of items) itemCorners(i, pts)
    if (room.enabled) {
      const b = roomBounds(room)
      for (const x of [b.minX, b.maxX]) for (const z of [b.minZ, b.maxZ]) pts.push(new THREE.Vector3(x, 0, z))
    }
    if (!pts.length) return { radius: 4.4, target: DEFAULT_TARGET.clone() }

    const cam = camera as THREE.PerspectiveCamera
    const tanV = Math.tan(((cam.fov ?? EDIT_FOV) * Math.PI) / 360)
    const tanH = tanV * (cam.aspect || 1)
    const A = visibleArea(gl.domElement)
    // Visible area in normalised device coordinates.
    const l = (A.left / A.W) * 2 - 1
    const r = (A.right / A.W) * 2 - 1
    const top = 1 - (A.top / A.H) * 2
    const bottom = 1 - (A.bottom / A.H) * 2
    const FILL = 0.86

    const toCam = new THREE.Vector3().setFromSpherical(new THREE.Spherical(1, phi, theta))
    const fwd = toCam.clone().negate()
    const right = new THREE.Vector3().crossVectors(fwd, new THREE.Vector3(0, 1, 0)).normalize()
    const up = new THREE.Vector3().crossVectors(right, fwd)
    // Moving the target along the ground shifts the picture vertically (keeps the target height sane).
    const ground = new THREE.Vector3(fwd.x, 0, fwd.z).normalize()
    const groundUp = Math.max(0.25, ground.dot(up))

    const box = new THREE.Box3().setFromPoints(pts)
    const target = box.getCenter(new THREE.Vector3())
    target.y = THREE.MathUtils.clamp(target.y, 0, 2.5)
    let D = Math.max(1, box.getSize(new THREE.Vector3()).length() / (2 * Math.sin(Math.atan(Math.min(tanV, tanH)))))
    const camPos = new THREE.Vector3()
    const rel = new THREE.Vector3()
    for (let k = 0; k < 12; k++) {
      camPos.copy(target).addScaledVector(toCam, D)
      let minX = Infinity, maxX = -Infinity, minY = Infinity, maxY = -Infinity
      for (const p of pts) {
        rel.subVectors(p, camPos)
        const z = Math.max(0.05, rel.dot(fwd))
        const x = rel.dot(right) / (z * tanH)
        const y = rel.dot(up) / (z * tanV)
        minX = Math.min(minX, x)
        maxX = Math.max(maxX, x)
        minY = Math.min(minY, y)
        maxY = Math.max(maxY, y)
      }
      // Centre the picture in the visible area...
      const dx = (minX + maxX) / 2 - (l + r) / 2
      const dy = (minY + maxY) / 2 - (top + bottom) / 2
      target.addScaledVector(right, dx * D * tanH).addScaledVector(ground, (dy * D * tanV) / groundUp)
      target.x = THREE.MathUtils.clamp(target.x, -6, 6)
      target.z = THREE.MathUtils.clamp(target.z, -6, 7)
      // ...and scale it to fill it.
      const s = Math.max((maxX - minX) / ((r - l) * FILL), (maxY - minY) / ((top - bottom) * FILL))
      D = THREE.MathUtils.clamp(D * s, EDIT_MIN_DIST, EDIT_MAX_DIST)
    }
    if (phi > 0.2) fitR.current = D
    return { radius: D, target }
  }

  // Imperative API for the buttons outside the canvas.
  useEffect(() => {
    if (!api) return
    api.current = {
      rotate: (dir) => {
        if (!ctl) return
        if (look.current) return api.current?.fit()
        const cur = goal.current?.theta ?? anim.current?.theta ?? read().theta
        const base = view === 'iso' ? nearestIsoTheta(cur) : cur
        // Clockwise from above = decreasing theta.
        startGoal({ theta: base - dir * (Math.PI / 2), phi: view === 'iso' ? ISO_PHI : (goal.current?.phi ?? read().phi) })
      },
      zoom: (dir) => {
        if (!ctl) return
        if (look.current) return api.current?.fit()
        const r = goal.current?.radius ?? read().radius
        startGoal({ radius: THREE.MathUtils.clamp(r * (dir > 0 ? 0.8 : 1.25), EDIT_MIN_DIST, Math.min(EDIT_MAX_DIST, Math.max(4, fitR.current * 1.6))) })
      },
      fit: () => {
        if (!ctl) return
        // Standing up from the seat: back to the default overview tilt.
        const wasSeated = look.current
        setLook(false)
        const cur = read()
        const theta = view === 'iso' ? nearestIsoTheta(goal.current?.theta ?? cur.theta) : (goal.current?.theta ?? cur.theta)
        const phi = view === 'iso' || wasSeated ? ISO_PHI : (goal.current?.phi ?? cur.phi)
        startGoal({ ...fitGoal(theta, phi), theta, phi })
      },
      top: () => {
        if (!ctl) return
        setLook(false)
        // Square to the room (front wall at the bottom of the screen, or the nearest quarter turn).
        const cur = goal.current?.theta ?? read().theta
        const theta = Math.round(cur / (Math.PI / 2)) * (Math.PI / 2)
        startGoal({ ...fitGoal(theta, 0.02), theta, phi: 0.02 })
      },
      seat: () => {
        if (!ctl) return
        const { items, room } = useDesigner.getState()
        const desk = items.find((i) => i.category === 'desk')
        const chair = items.find((i) => i.category === 'chair')
        const screen = items.find((i) => i.category === 'monitor') ?? desk
        // Look at the screen (or desk / room centre) from the chair (or from in front of the desk).
        const aim = screen
          ? new THREE.Vector3(screen.position[0], screen.position[1] + Math.min(0.35, screen.size.h / 200), screen.position[2])
          : new THREE.Vector3(0, 1, room.enabled ? ROOM_BACK + 0.3 : 0)
        let eye: THREE.Vector3
        if (chair) eye = new THREE.Vector3(chair.position[0], EYE_H, chair.position[2])
        else if (desk) {
          const dz = (desk.size.d / 100) * desk.scale[2]
          eye = new THREE.Vector3(desk.position[0], EYE_H, desk.position[2] + dz / 2 + 0.55)
        } else eye = new THREE.Vector3(0, EYE_H, room.enabled ? ROOM_BACK + room.d * 0.65 : 1.2)
        const toAim = aim.clone().sub(eye)
        const flat = new THREE.Vector3(toAim.x, 0, toAim.z)
        // Sit back a little: eye over the seat, in front of the backrest, at arm's length from the screen.
        if (flat.lengthSq() > 1e-6) {
          flat.normalize()
          const dist = Math.hypot(toAim.x, toAim.z)
          eye.addScaledVector(flat, Math.min(0, dist - 0.75))
        }
        const dir = aim.clone().sub(eye).normalize()
        const target = eye.clone().addScaledVector(dir, LOOK_R)
        const sph = new THREE.Spherical().setFromVector3(eye.clone().sub(target))
        setLook(true)
        startGoal({ target, radius: LOOK_R, theta: unwrap(sph.theta, goal.current?.theta ?? read().theta), phi: sph.phi })
      },
    }
    return () => {
      if (api) api.current = null
    }
  })

  useEffect(() => () => {
    camState.seated = false
  }, [])

  // Keyboard camera: arrows (and WASD / Q E / R F / + - unless the gizmo uses those letters).
  useEffect(() => {
    const ok = (e: KeyboardEvent) => {
      if (e.ctrlKey || e.metaKey || e.altKey) return false
      const t = e.target as HTMLElement | null
      if (t?.closest('input, textarea, select, [contenteditable], [role="dialog"]')) return false
      const k = e.key.toLowerCase()
      if (!CAM_KEYS.has(k)) return false
      return letterKeys || k.startsWith('arrow') || k === '+' || k === '=' || k === '-' || k === '_'
    }
    const down = (e: KeyboardEvent) => {
      if (!ok(e)) return
      e.preventDefault()
      const k = e.key.toLowerCase()
      if (!held.current.has(k)) downAt.current.set(k, performance.now())
      held.current.add(k)
    }
    const up = (e: KeyboardEvent) => {
      const k = e.key.toLowerCase()
      const left = 180 - (performance.now() - (downAt.current.get(k) ?? 0))
      if (left > 0) window.setTimeout(() => held.current.delete(k), left)
      else held.current.delete(k)
    }
    const clear = () => held.current.clear()
    window.addEventListener('keydown', down)
    window.addEventListener('keyup', up)
    window.addEventListener('blur', clear)
    return () => {
      window.removeEventListener('keydown', down)
      window.removeEventListener('keyup', up)
      window.removeEventListener('blur', clear)
    }
  }, [letterKeys])

  // Switching to iso: glide back to the fixed tilt on the nearest 90° step.
  useEffect(() => {
    if (!ctl || !inited.current) return
    setLook(false)
    if (view === 'iso') {
      const cur = read()
      startGoal({ phi: ISO_PHI, theta: nearestIsoTheta(cur.theta) })
    }
  }, [view]) // eslint-disable-line react-hooks/exhaustive-deps

  useFrame((_, dt) => {
    if (!ctl) return
    if (!inited.current) {
      // First frame with controls: frame the scene instantly (no animation on page load).
      inited.current = true
      const g = fitGoal(ISO_THETA, ISO_PHI)
      ctl.target.copy(g.target!)
      tmp.off.setFromSpherical(new THREE.Spherical(g.radius!, ISO_PHI, ISO_THETA))
      camera.position.copy(ctl.target).add(tmp.off)
    }
    const g = goal.current
    const seated = look.current
    const lockIso = view === 'iso' && !g && !seated
    // Seated: the orbit point floats just in front of the eye, so orbiting = turning the head.
    ctl.minPolarAngle = lockIso ? ISO_PHI : seated ? 0.35 : 0
    ctl.maxPolarAngle = lockIso ? ISO_PHI : seated ? Math.PI - 0.35 : MAX_PHI
    ctl.minDistance = seated ? 0.02 : EDIT_MIN_DIST
    // Never let the room shrink to a speck: zoom out at most ~1.6× the "fit" distance.
    ctl.maxDistance = seated ? 0.3 : Math.min(EDIT_MAX_DIST, Math.max(4, fitR.current * 1.6))
    ctl.enableZoom = !seated
    ctl.enableRotate = view !== 'iso' || seated
    // Drag the world like a street-view photo when seated.
    ctl.rotateSpeed = seated ? -0.45 : 1
    // Human field of view when seated; the narrow "model" lens otherwise.
    const cam = camera as THREE.PerspectiveCamera
    const fov = seated ? SEAT_FOV : EDIT_FOV
    if (Math.abs(cam.fov - fov) > 0.05) {
      cam.fov += (fov - cam.fov) * (reducedMotion() ? 1 : dampK(8, dt))
      cam.updateProjectionMatrix()
    }

    // Held keys move the camera smoothly (ignored while a button animation runs).
    const keys = held.current
    if (keys.size && !g) {
      const has = (...k: string[]) => k.some((x) => keys.has(x))
      const sph = tmp.sph.setFromVector3(tmp.off.copy(camera.position).sub(ctl.target))
      const step = Math.min(dt, 0.05)
      // Walk / pan along the floor, relative to where the camera looks.
      const fwd = new THREE.Vector3(-Math.sin(sph.theta), 0, -Math.cos(sph.theta))
      const right = new THREE.Vector3(-fwd.z, 0, fwd.x)
      const speed = (seated ? 1.4 : Math.max(1, sph.radius * 0.6)) * step
      const mv = new THREE.Vector3()
      if (has('arrowup', 'w')) mv.add(fwd)
      if (has('arrowdown', 's')) mv.sub(fwd)
      if (has('arrowright', 'd')) mv.add(right)
      if (has('arrowleft', 'a')) mv.sub(right)
      if (mv.lengthSq()) {
        mv.normalize().multiplyScalar(speed)
        ctl.target.add(mv)
        camera.position.add(mv)
      }
      let changed = false
      const turn = 1.6 * step
      if (has('q')) (sph.theta += turn), (changed = true)
      if (has('e')) (sph.theta -= turn), (changed = true)
      if (view !== 'iso' || seated) {
        if (has('r')) (sph.phi = Math.max(ctl.minPolarAngle + 1e-3, sph.phi - turn * 0.7)), (changed = true)
        if (has('f')) (sph.phi = Math.min(ctl.maxPolarAngle - 1e-3, sph.phi + turn * 0.7)), (changed = true)
      }
      if (!seated && has('+', '=')) (sph.radius = Math.max(EDIT_MIN_DIST, sph.radius * (1 - 1.5 * step))), (changed = true)
      if (!seated && has('-', '_')) (sph.radius = Math.min(EDIT_MAX_DIST, sph.radius * (1 + 1.5 * step))), (changed = true)
      if (changed) camera.position.copy(ctl.target).add(tmp.off.setFromSpherical(sph))
      ctl.update()
    }

    // Keep panning within a sensible area so the scene can't be lost.
    const t = ctl.target
    t.x = THREE.MathUtils.clamp(t.x, -6, 6)
    t.z = THREE.MathUtils.clamp(t.z, -6, 7)
    t.y = THREE.MathUtils.clamp(t.y, 0, 2.5)

    // Fog follows the camera distance so a far (zoomed-out / phone) view is not washed out.
    const fog = scene.fog as THREE.Fog | null
    if (fog && 'near' in fog) {
      const r = camera.position.distanceTo(t)
      const [n0, f0] = (scene.userData.fogBase as [number, number] | undefined) ?? [12, 34]
      fog.near = Math.max(n0, r + 4)
      fog.far = Math.max(f0, r + 26)
    }

    if (!g) return
    const a = anim.current ?? (anim.current = read())
    const k = reducedMotion() ? 1 : dampK(9, dt)
    a.theta += (g.theta - a.theta) * k
    a.phi += (g.phi - a.phi) * k
    a.radius += (g.radius - a.radius) * k
    t.lerp(g.target, k)
    const done =
      Math.abs(g.theta - a.theta) < 1e-3 && Math.abs(g.phi - a.phi) < 1e-3 && Math.abs(g.radius - a.radius) < 1e-3 && t.distanceTo(g.target) < 1e-3
    if (done) {
      a.theta = g.theta
      a.phi = g.phi
      a.radius = g.radius
      t.copy(g.target)
    }
    tmp.off.setFromSpherical(tmp.sph.set(a.radius, a.phi, a.theta))
    camera.position.copy(t).add(tmp.off)
    ctl.update()
    if (done) {
      goal.current = null
      anim.current = null
    }
  })
  return null
}

/* ------------------------------------------------------------------ */
/* Studio backdrop: soft gradient "sweep" + a floor that fades into it */
/* ------------------------------------------------------------------ */

/** Backdrop colours follow the site theme; the room's own light is separate. */
const STUDIO = {
  dark: { top: '#0b0b0c', horizon: '#27231f', ground: '#2e2a26', grid: ['#3a3631', '#544b41'] as [string, string] },
  light: { top: '#d6cfc5', horizon: '#efebe5', ground: '#e6e0d7', grid: ['#d3ccc1', '#bfb6a8'] as [string, string] },
}

/**
 * The backdrop has fixed colours, but the finishing pass runs film tone over the whole picture.
 * This gives the value that comes out as the wanted colour after that pass (per channel).
 */
function beforeFilmTone(c: THREE.Color) {
  const film = (x: number) => (x * (x + 0.0245786) - 0.000090537) / (x * (0.983729 * x + 0.432951) + 0.238081)
  const inv = (y: number) => {
    let lo = 0
    let hi = 60
    for (let i = 0; i < 40; i++) {
      const mid = (lo + hi) / 2
      if (film(mid / 0.6) < y) lo = mid
      else hi = mid
    }
    return lo
  }
  return c.setRGB(inv(c.r), inv(c.g), inv(c.b))
}
/** The colour as it looked without the finishing pass (the shaders write it unconverted). */
const plainColor = (hex: string, fx: boolean) => {
  const c = new THREE.Color(hex)
  return fx ? beforeFilmTone(c.convertSRGBToLinear()) : c
}

function Studio({ theme, groundY, fx }: { theme: 'dark' | 'light'; groundY: number; fx: boolean }) {
  const c = STUDIO[theme]
  const sky = useMemo(
    () =>
      new THREE.ShaderMaterial({
        side: THREE.BackSide,
        depthWrite: false,
        fog: false,
        uniforms: { uTop: { value: new THREE.Color() }, uHorizon: { value: new THREE.Color() } },
        vertexShader: 'varying vec3 vP; void main(){ vP = normalize(position); gl_Position = projectionMatrix * modelViewMatrix * vec4(position,1.0); }',
        fragmentShader:
          'uniform vec3 uTop; uniform vec3 uHorizon; varying vec3 vP; void main(){ float t = smoothstep(-0.02, 0.55, vP.y); gl_FragColor = vec4(mix(uHorizon, uTop, t), 1.0); }',
      }),
    [],
  )
  const floor = useMemo(
    () =>
      new THREE.ShaderMaterial({
        depthWrite: true,
        fog: false,
        uniforms: { uGround: { value: new THREE.Color() }, uHorizon: { value: new THREE.Color() } },
        vertexShader: 'varying vec2 vU; void main(){ vU = position.xy; gl_Position = projectionMatrix * modelViewMatrix * vec4(position,1.0); }',
        // A soft pool of light under the model that fades into the horizon colour.
        fragmentShader:
          'uniform vec3 uGround; uniform vec3 uHorizon; varying vec2 vU; void main(){ float d = length(vU); float t = smoothstep(2.0, 16.0, d); vec3 col = mix(uGround * 1.08, uHorizon, t); gl_FragColor = vec4(col, 1.0); }',
      }),
    [],
  )
  sky.uniforms.uTop.value.copy(plainColor(c.top, fx))
  sky.uniforms.uHorizon.value.copy(plainColor(c.horizon, fx))
  floor.uniforms.uGround.value.copy(plainColor(c.ground, fx))
  floor.uniforms.uHorizon.value.copy(plainColor(c.horizon, fx))
  useEffect(() => () => {
    sky.dispose()
    floor.dispose()
  }, [sky, floor])
  return (
    <>
      <mesh material={sky} raycast={() => null} renderOrder={-1}>
        <sphereGeometry args={[45, 32, 16]} />
      </mesh>
      <mesh material={floor} rotation={[-Math.PI / 2, 0, 0]} position={[0, groundY - 0.002, 0]} raycast={() => null}>
        <circleGeometry args={[30, 64]} />
      </mesh>
    </>
  )
}

/**
 * Moves the camera's near limit out when the whole room is seen from afar. Depth is then precise
 * enough to keep thin layers apart (posters, screens, rugs), which otherwise flicker in stripes.
 */
function DepthRange() {
  useFrame(({ camera, controls }) => {
    if (!(camera as THREE.PerspectiveCamera).isPerspectiveCamera) return
    const target = (controls as unknown as { target?: THREE.Vector3 } | null)?.target
    const away = target ? camera.position.distanceTo(target) : 0
    // 7 m: nothing in the largest room (10 × 10 m) reaches closer to the camera than this.
    const near = away > 7.5 ? Math.min(1, (away - 7) * 0.4) : 0.05
    if (Math.abs(near - camera.near) < camera.near * 0.15) return
    camera.near = near
    camera.updateProjectionMatrix()
  })
  return null
}

function Stage({ children, autoRotate, room, items, editor }: { children: ReactNode; autoRotate?: boolean; room: RoomSettings; items: SceneItem[]; editor?: { view: ViewMode; api?: RefObject<CameraApi | null>; letterKeys: boolean; onLook?: (on: boolean) => void } }) {
  const theme = useSiteTheme()
  const tier = useQuality(fxTier)
  const auto = useQuality((s) => s.mode === 'auto')
  // The room keeps its own light (bright by default); the site theme only changes the backdrop.
  const L = LIGHTS[room.light] ?? LIGHTS.day
  const studio = STUDIO[theme]
  const groundY = room.enabled ? -PLINTH_H : 0
  const horizon = studio.horizon
  const fogBase: [number, number] = editor ? [12, 34] : [9, 22]
  const scene = useThree((st) => st.scene)
  scene.userData.fogBase = fogBase
  // Shadow camera covers the room (or the desk area when there is no room).
  const ext = room.enabled ? Math.max(room.w, room.d) / 2 + 0.5 : 3
  const cz = room.enabled ? -0.6 + room.d / 2 : 0
  const iso = editor?.view === 'iso'
  return (
    <>
      <color attach="background" args={[horizon]} />
      <fog attach="fog" args={[horizon, fogBase[0], fogBase[1]]} />
      <Studio theme={theme} groundY={groundY} fx={tier > 0} />
      <DepthRange />
      {editor ? <CameraRig view={editor.view} api={editor.api} letterKeys={editor.letterKeys} onLook={editor.onLook} /> : <FitCamera />}
      {/* Studio-style reflections generated locally (no HDR download). */}
      <Environment resolution={128} frames={1} environmentIntensity={L.env}>
        <Lightformer form="rect" intensity={2.5} color="#ffffff" position={[0, 4, 1]} rotation={[Math.PI / 2, 0, 0]} scale={[6, 3, 1]} />
        <Lightformer form="rect" intensity={1.6} color="#ffe2c4" position={[-4, 1.5, 0]} rotation={[0, Math.PI / 2, 0]} scale={[4, 2, 1]} />
        <Lightformer form="rect" intensity={1.2} color={L.purple > 5 ? '#8b5cf6' : '#dfe7ff'} position={[4, 1.5, -1]} rotation={[0, -Math.PI / 2, 0]} scale={[4, 2, 1]} />
        <Lightformer form="ring" intensity={2} color="#ffffff" position={[0, 2, 4]} scale={1.5} />
      </Environment>
      <ambientLight intensity={L.ambient} />
      <hemisphereLight args={L.hemi} />
      <directionalLight
        key={`${ext}-${cz}`}
        position={[2.5, 4.5, 3 + cz]}
        color={L.sun[0]}
        intensity={L.sun[1]}
        shadow-mapSize={[2048, 2048]}
        shadow-camera-left={-ext}
        shadow-camera-right={ext}
        shadow-camera-top={ext}
        shadow-camera-bottom={-ext}
        shadow-camera-far={20}
        shadow-bias={-0.0004}
        shadow-normalBias={0.02}
      >
        <object3D attach="target" position={[0, 0, cz]} />
      </directionalLight>
      {/* Desk lamp: the warm pool of light that makes the night mood. */}
      {L.lamp > 0 && <pointLight position={[0.35, 1.45, 0.05]} color="#ffb46b" intensity={L.lamp} distance={3.2} decay={1.6} />}
      {L.purple > 0 && <pointLight position={[-1.8, 1.6, room.enabled ? -0.3 : -1]} color="#8b5cf6" intensity={L.purple} distance={6} />}
      {L.blue > 0 && <pointLight position={[1.8, 1.2, 1.2]} color="#2f7bff" intensity={L.blue} distance={6} />}
      {L.pink > 0 && <pointLight position={[0, 2.2, 1.6]} color="#ec4899" intensity={L.pink} distance={5} />}
      {room.enabled && <Room room={room} items={items} />}
      {!room.enabled && <Grid
        position={[0, 0.002, 0]}
        args={[10, 10]}
        cellSize={0.1}
        cellThickness={0.6}
        cellColor={studio.grid[0]}
        sectionSize={0.5}
        sectionThickness={1}
        sectionColor={studio.grid[1]}
        fadeDistance={editor ? 14 : 9}
        fadeStrength={1.5}
        infiniteGrid
      />}
      {children}
      {tier > 0 && (
        <Suspense fallback={null}>
          {/* Keeps measuring for the whole visit (no upper bound, no give-up count): a room can get heavy later. */}
          {auto && <PerformanceMonitor ms={400} iterations={8} bounds={() => [26, Infinity]} flipflops={Infinity} onDecline={() => document.visibilityState === 'visible' && useQuality.getState().stepDown()} />}
          <SceneEffects high={tier === 2} glow={L.glow} />
        </Suspense>
      )}
      {editor ? (
        <OrbitControls
          makeDefault
          enableDamping
          dampingFactor={0.12}
          zoomSpeed={2.4}
          minDistance={EDIT_MIN_DIST}
          maxDistance={EDIT_MAX_DIST}
          enableRotate={!iso}
          screenSpacePanning={!iso}
          mouseButtons={MOUSE_ISO}
          touches={iso ? TOUCH_ISO : TOUCH_FREE}
          autoRotate={autoRotate}
          autoRotateSpeed={0.8}
        />
      ) : (
        <OrbitControls
          makeDefault
          target={[0, 0.7, 0]}
          enableDamping
          dampingFactor={0.1}
          minDistance={0.4}
          maxDistance={7}
          maxPolarAngle={Math.PI / 2 - 0.03}
          autoRotate={autoRotate}
          autoRotateSpeed={0.8}
        />
      )}
    </>
  )
}

/* ------------------------------------------------------------------ */
/* Highlight / contact shadow (rounded-rect SDF, sized in metres)      */
/* ------------------------------------------------------------------ */

const UNIT_PLANE = new THREE.PlaneGeometry(1, 1)
const PAD = 0.07

function makeHaloMaterial(mode: 0 | 1) {
  return new THREE.ShaderMaterial({
    transparent: true,
    depthWrite: false,
    toneMapped: false,
    polygonOffset: true,
    polygonOffsetFactor: -2,
    polygonOffsetUnits: -2,
    uniforms: {
      uHalf: { value: new THREE.Vector2(0.5, 0.5) },
      uSize: { value: new THREE.Vector2(1, 1) },
      uColor: { value: new THREE.Color(mode === 0 ? accentColor() : '#000000') },
      uOpacity: { value: 0 },
      uMode: { value: mode },
      uWarn: { value: 0 },
    },
    vertexShader: /* glsl */ `
      varying vec2 vUv;
      void main() { vUv = uv; gl_Position = projectionMatrix * modelViewMatrix * vec4(position, 1.0); }
    `,
    fragmentShader: /* glsl */ `
      uniform vec2 uHalf; uniform vec2 uSize; uniform vec3 uColor; uniform float uOpacity; uniform float uMode; uniform float uWarn;
      varying vec2 vUv;
      float sdRB(vec2 p, vec2 b, float r) { vec2 q = abs(p) - b + r; return length(max(q, 0.0)) + min(max(q.x, q.y), 0.0) - r; }
      void main() {
        vec2 p = (vUv - 0.5) * uSize;
        float d = sdRB(p, uHalf, 0.03);
        float a;
        if (uMode < 0.5) {
          // Selection: thin rim. Warning (uWarn = 1): thick rim, stronger glow and a tinted fill.
          float rw = mix(0.0025, 0.008, uWarn);
          float rim = 1.0 - smoothstep(rw, rw + 0.0065, abs(d - mix(0.006, 0.01, uWarn)));
          float halo = (d > 0.0) ? exp(-d * mix(38.0, 20.0, uWarn)) * mix(0.5, 0.75, uWarn) : 0.0;
          float fill = (d <= 0.0) ? mix(0.08, 0.32, uWarn) : 0.0;
          a = max(rim * 0.95, halo) + fill;
        } else {
          a = (1.0 - smoothstep(-0.05, 0.06, d)) * 0.85;
        }
        gl_FragColor = vec4(uColor, a * uOpacity);
      }
    `,
  })
}

/* ------------------------------------------------------------------ */
/* Placement rules                                                     */
/* ------------------------------------------------------------------ */

/** Surfaces things can stand on (desks, shelves, side tables) as axis-aligned rectangles (handles 0/90/180/270° rotation). */
function deskSurfaces(items: SceneItem[], exclude: string) {
  return items
    .filter((i) => (i.category === 'desk' || SURFACE_KINDS.has(i.kind)) && i.uid !== exclude)
    .map((dk) => {
      const quarter = Math.round(Math.abs(dk.rotation[1]) / (Math.PI / 2)) % 2 === 1
      const w = (dk.size.w / 100) * dk.scale[0]
      const dd = (dk.size.d / 100) * dk.scale[2]
      const [hw, hd] = quarter ? [dd / 2, w / 2] : [w / 2, dd / 2]
      return { x: dk.position[0], z: dk.position[2], hw, hd, top: dk.position[1] + (dk.size.h / 100) * dk.scale[1] }
    })
}

function supportHeight(items: SceneItem[], uid: string, x: number, z: number) {
  const tops = deskSurfaces(items, uid)
    .filter((s) => Math.abs(x - s.x) <= s.hw && Math.abs(z - s.z) <= s.hd)
    .map((s) => s.top)
  return tops.length ? +Math.max(...tops).toFixed(4) : 0
}

/**
 * Where a carried item lands: the first surface box the pointer ray meets. Its top means
 * "on that desk"; a side face means "on the floor right in front of it". Nothing hit: floor.
 */
function surfaceUnderRay(ray: THREE.Ray, items: SceneItem[], uid: string) {
  const box = new THREE.Box3()
  const p = new THREE.Vector3()
  let best: { y: number; x: number; z: number; dist: number } | null = null
  for (const s of deskSurfaces(items, uid)) {
    box.min.set(s.x - s.hw, 0, s.z - s.hd)
    box.max.set(s.x + s.hw, s.top, s.z + s.hd)
    if (!ray.intersectBox(box, p)) continue
    const dist = p.distanceTo(ray.origin)
    if (best && dist >= best.dist) continue
    best = { y: Math.abs(p.y - s.top) < 0.01 ? s.top : 0, x: p.x, z: p.z, dist }
  }
  if (best) return best
  const plane = new THREE.Plane(new THREE.Vector3(0, 1, 0), 0)
  if (!ray.intersectPlane(plane, p)) return null
  return { y: 0, x: p.x, z: p.z, dist: 0 }
}

function isResting(items: SceneItem[], item: SceneItem) {
  const y = item.position[1]
  return Math.abs(y) < 0.005 || deskSurfaces(items, item.uid).some((s) => Math.abs(s.top - y) < 0.005)
}

/** Kinds that are meant to overlap others (rugs, LED strips, curtains over windows...). */
const NO_COLLIDE = new Set<SceneItem['kind']>(['rug', 'ledstrip', 'curtain', 'window', 'mousepad'])

/** Items whose box overlaps the dragged one (warning only, never blocks). */
function collisions(items: SceneItem[], uid: string) {
  const a = items.find((i) => i.uid === uid)
  const hits = new Set<string>()
  if (!a || NO_COLLIDE.has(a.kind)) return hits
  const box = (i: SceneItem) => {
    const { hw, hd } = footprint(i)
    const h = (i.size.h / 100) * i.scale[1]
    return { x: i.position[0], z: i.position[2], hw, hd, y0: i.position[1], y1: i.position[1] + h, flat: h < 0.03 }
  }
  const A = box(a)
  if (A.flat) return hits
  const tol = 0.006
  for (const b of items) {
    if (b.uid === uid || NO_COLLIDE.has(b.kind)) continue
    // Chairs tuck under desks.
    const pair = [a.category, b.category]
    if (pair.includes('chair') && pair.includes('desk')) continue
    const B = box(b)
    if (B.flat) continue
    const ox = A.hw + B.hw - Math.abs(A.x - B.x)
    const oz = A.hd + B.hd - Math.abs(A.z - B.z)
    const oy = Math.min(A.y1, B.y1) - Math.max(A.y0, B.y0)
    if (ox > tol && oz > tol && oy > 0.01) {
      hits.add(b.uid)
      hits.add(a.uid)
    }
  }
  return hits
}

/** Shared with onPointerMissed so a click on a gizmo handle does not clear the selection. */
const gizmoState: { tc: { axis: string | null; dragging: boolean } | null; lastUp: number } = { tc: null, lastUp: 0 }

/** Three.js may report a pure Y rotation as (±π, y, ±π); show it as (0, π − y, 0) instead. */
function normalizeEuler(e: THREE.Euler): [number, number, number] {
  const near = (a: number) => Math.abs(Math.abs(a) - Math.PI) < 1e-3
  if (near(e.x) && near(e.z)) {
    let y = Math.PI - e.y
    if (y > Math.PI) y -= Math.PI * 2
    return [0, y, 0]
  }
  return [e.x, e.y, e.z]
}

/** Small items hop onto desks and shelves while dragged; furniture and wall items stay where they are. */
const climbs = (i: SceneItem) => i.category !== 'desk' && i.category !== 'chair' && i.category !== 'room' && i.category !== 'furniture' && !isWallItem(i)

/** Snap to whole centimetres unless Shift is held. */
const snapCm = (v: number, free: boolean) => (free ? +v.toFixed(4) : Math.round(v * 100) / 100)

type WallDrag = { offT: number; offY: number }

/** Where the pointer ray hits a wall from inside the room (nearest hit), as a position along that wall and a height. */
function hitWall(ray: THREE.Ray, room: RoomSettings) {
  let best: { wall: ReturnType<typeof walls>[number]; t: number; y: number; dist: number } | null = null
  for (const wall of walls(room)) {
    const n = new THREE.Vector3(...(wall.normal as [number, number, number]))
    if (ray.direction.dot(n) >= 0) continue // looking at the wall from outside
    const plane = new THREE.Plane().setFromNormalAndCoplanarPoint(n, new THREE.Vector3(...(wall.point as [number, number, number])))
    const p = new THREE.Vector3()
    if (!ray.intersectPlane(plane, p)) continue
    const t = wall.along === 'x' ? p.x : p.z
    if (t < wall.lo - 0.05 || t > wall.hi + 0.05 || p.y < -0.05 || p.y > room.h + 0.05) continue
    const dist = p.distanceTo(ray.origin)
    if (!best || dist < best.dist) best = { wall, t, y: p.y, dist }
  }
  return best
}

/* ------------------------------------------------------------------ */
/* One editable item: smoothed transform, lift, highlight             */
/* ------------------------------------------------------------------ */

const LIFT = 0.016

function ItemNode({
  item, selected, lifted, warn, floorHint, dropIn, register, onDown, onHover,
}: {
  item: SceneItem
  selected: boolean
  lifted: boolean
  warn: boolean
  /** Being dragged off a desk onto the floor. */
  floorHint: boolean
  dropIn: boolean
  register: (uid: string, o: THREE.Object3D | null) => void
  onDown: (e: ThreeEvent<PointerEvent>, item: SceneItem) => void
  onHover: (over: boolean) => void
}) {
  const outer = useRef<THREE.Group>(null)
  const liftRef = useRef<THREE.Group>(null)
  const glowRef = useRef<THREE.Mesh>(null)
  const shadowRef = useRef<THREE.Mesh>(null)
  const hovered = useRef(false)
  const spring = useRef({ y: 0, v: 0 })
  const glowMat = useMemo(() => makeHaloMaterial(0), [])
  const shadowMat = useMemo(() => makeHaloMaterial(1), [])
  const tmp = useMemo(() => ({ q: new THREE.Quaternion(), e: new THREE.Euler(), v: new THREE.Vector3() }), [])
  const wall = isWallItem(item)
  const wallRoom = useDesigner((st) => st.room)

  useEffect(() => () => {
    glowMat.dispose()
    shadowMat.dispose()
  }, [glowMat, shadowMat])

  // Place instantly on mount (no glide from the origin); newly added items drop in with a small bounce.
  useLayoutEffect(() => {
    const o = outer.current
    if (!o) return
    o.position.set(...item.position)
    o.rotation.set(...item.rotation)
    o.scale.set(...item.scale)
    if (dropIn && !reducedMotion()) {
      spring.current = { y: 0.06, v: 0 }
      o.scale.multiplyScalar(0.92)
    }
  }, []) // eslint-disable-line react-hooks/exhaustive-deps

  const w = item.size.w / 100
  const h = item.size.h / 100
  const d = item.size.d / 100

  useFrame((state, dt) => {
    const o = outer.current
    if (!o) return
    const reduce = reducedMotion()
    // While the gizmo drags this object, it owns the transform (the store follows it).
    if (!(selected && gizmoState.tc?.dragging)) {
      const k = reduce ? 1 : dampK(lifted ? 24 : 16, dt)
      tmp.v.set(...item.position)
      if (o.position.distanceToSquared(tmp.v) < 1e-10) o.position.copy(tmp.v)
      else o.position.lerp(tmp.v, k)
      tmp.q.setFromEuler(tmp.e.set(...item.rotation))
      o.quaternion.slerp(tmp.q, k)
      o.scale.lerp(tmp.v.set(...item.scale), k)
    }

    // Lift spring: rises smoothly, drops with a tiny bounce.
    const s = spring.current
    const goal = lifted ? LIFT : 0
    if (reduce) {
      s.y = goal
      s.v = 0
    } else if (Math.abs(s.y - goal) > 1e-5 || Math.abs(s.v) > 1e-4) {
      const step = Math.min(dt, 1 / 30)
      const c = lifted ? 30 : 9
      s.v += (-280 * (s.y - goal) - c * s.v) * step
      s.y += s.v * step
      if (!lifted && s.y < 0) {
        s.y = 0
        s.v = -s.v * 0.35
      }
    } else {
      s.y = goal
      s.v = 0
    }
    if (liftRef.current) {
      if (wall) liftRef.current.position.set(0, 0, s.y / Math.max(0.05, o.scale.z))
      else liftRef.current.position.set(0, s.y / Math.max(0.05, o.scale.y), 0)
    }

    // Contact shadow grows while lifted.
    const sh = shadowRef.current
    if (sh) {
      const a = Math.min(1, Math.max(0, s.y / LIFT)) * 0.55
      shadowMat.uniforms.uOpacity.value = a
      sh.visible = a > 0.01
    }

    // Highlight: accent rim when selected, faint on hover; collisions get a thick red, softly
    // pulsing ring drawn on top of everything (so it is visible under the item too); a cyan ring
    // while the item is about to land on the floor. Fade in, hide instantly.
    const g = glowRef.current
    if (g) {
      const loud = warn || floorHint
      const pulse = loud && !reduce ? 0.72 + 0.28 * (0.5 + 0.5 * Math.sin(state.clock.elapsedTime * 7)) : 1
      const target = (loud ? 1 : selected ? 1 : hovered.current ? 0.4 : 0) * pulse
      const u = glowMat.uniforms
      ;(u.uColor.value as THREE.Color).set(warn ? WARN_COLOR : floorHint ? FLOOR_COLOR : accentColor())
      u.uWarn.value = loud ? 1 : 0
      glowMat.depthTest = !warn
      u.uOpacity.value = target === 0 || reduce || loud ? target : u.uOpacity.value + (target - u.uOpacity.value) * dampK(14, dt)
      g.visible = u.uOpacity.value > 0.01
    }
  })

  // Halo geometry: on the surface under floor items, on the wall behind wall items.
  const halfA = wall ? [w / 2, h / 2] : [w / 2, d / 2]
  const sizeA = [halfA[0] * 2 + PAD * 2, halfA[1] * 2 + PAD * 2]
  for (const m of [glowMat, shadowMat]) {
    ;(m.uniforms.uHalf.value as THREE.Vector2).set(halfA[0], halfA[1])
    ;(m.uniforms.uSize.value as THREE.Vector2).set(sizeA[0], sizeA[1])
  }
  const haloProps = wall
    ? { position: [0, h / 2, -d / 2 - 0.003] as [number, number, number], rotation: [0, 0, 0] as [number, number, number] }
    : { position: [0, 0.003, 0] as [number, number, number], rotation: [-Math.PI / 2, 0, 0] as [number, number, number] }

  return (
    <group
      name={item.uid}
      ref={(o) => {
        outer.current = o
        register(item.uid, o)
      }}
      onPointerDown={(e) => onDown(e, item)}
      onPointerOver={(e) => {
        e.stopPropagation()
        hovered.current = true
        onHover(true)
      }}
      onPointerOut={() => {
        hovered.current = false
        onHover(false)
      }}
    >
      <group ref={liftRef}>
        <WallAware item={item} room={wallRoom} keep={selected}>
          <EquipmentModel kind={item.kind} size={item.size} color={item.color} seed={item.uid} pcBuild={item.pcBuild} image={item.image} />
        </WallAware>
      </group>
      <mesh ref={shadowRef} geometry={UNIT_PLANE} material={shadowMat} scale={[sizeA[0], sizeA[1], 1]} {...haloProps} raycast={() => null} renderOrder={1} visible={false} />
      <mesh ref={glowRef} geometry={UNIT_PLANE} material={glowMat} scale={[sizeA[0], sizeA[1], 1]} {...haloProps} raycast={() => null} renderOrder={2} visible={false} />
    </group>
  )
}

/* ------------------------------------------------------------------ */
/* Floating action bar for the selected item                          */
/* ------------------------------------------------------------------ */

const SWATCHES = ['#16181d', '#f1f1f1', '#5b6170', '#b08358', '#6b4630', '#e8e4dc', '#f26a1b', '#2f7bff', '#8b5cf6', '#ec4899', '#22c55e', '#ef4444']

/** Rough height of the colour popover (2 rows of swatches + padding + gap). */
const POPOVER_H = 100

function ActionBar({ item, onEditDetails }: { item: SceneItem; onEditDetails?: () => void }) {
  const [colors, setColors] = useState(false)
  const room = useDesigner((s) => s.room)
  const gl = useThree((s) => s.gl)
  const wallLocked = room.enabled && isWallItem(item)
  const h = (item.size.h / 100) * item.scale[1]
  const wrapRef = useRef<HTMLDivElement>(null)
  const itemRef = useRef(item)
  itemRef.current = item
  const cache = useRef<{ t: number; area: ReturnType<typeof visibleArea> | null; corners: THREE.Vector3[]; v: THREE.Vector3 }>({ t: 0, area: null, corners: [], v: new THREE.Vector3() })

  /**
   * Screen position of the bar (top-left, px): centred above the item's projected bounding box,
   * below it when there is no room above, and always kept inside the visible area
   * (not under the dock, side panels, capsule or off-screen).
   */
  const placeBar = (_o: THREE.Object3D, cam: THREE.Camera, size: { width: number; height: number }): [number, number] => {
    const c = cache.current
    const now = performance.now()
    if (!c.area || now - c.t > 200) {
      c.area = visibleArea(gl.domElement)
      c.t = now
    }
    const A = c.area
    c.corners.length = 0
    itemCorners(itemRef.current, c.corners)
    let minX = Infinity, maxX = -Infinity, minY = Infinity, maxY = -Infinity
    for (const p of c.corners) {
      c.v.copy(p).project(cam)
      const sx = ((c.v.x + 1) / 2) * size.width
      const sy = ((1 - c.v.y) / 2) * size.height
      minX = Math.min(minX, sx)
      maxX = Math.max(maxX, sx)
      minY = Math.min(minY, sy)
      maxY = Math.max(maxY, sy)
    }
    const el = wrapRef.current
    const bw = el?.offsetWidth || 300
    const bh = el?.offsetHeight || 48
    const gap = 12
    let y = minY - gap - bh
    if (y < A.top) {
      const below = maxY + gap
      y = below + bh <= A.bottom ? below : Math.min(Math.max(y, A.top), A.bottom - bh)
    }
    y = Math.max(A.top, Math.min(y, A.bottom - bh))
    let x = (minX + maxX) / 2 - bw / 2
    x = Math.max(A.left, Math.min(x, A.right - bw))
    // Colour popover opens upwards unless that would leave the visible area.
    if (el) el.dataset.pop = y - POPOVER_H < A.top ? 'below' : 'above'
    return [Math.round(x), Math.round(y)]
  }

  useEffect(() => {
    if (!colors) return
    const onKey = (e: KeyboardEvent) => {
      if (e.key === 'Escape') {
        e.stopPropagation()
        setColors(false)
      }
    }
    window.addEventListener('keydown', onKey, true)
    return () => window.removeEventListener('keydown', onKey, true)
  }, [colors])

  const rotate = (dir: 1 | -1) => {
    const st = useDesigner.getState()
    const cur = st.items.find((i) => i.uid === item.uid)
    if (!cur) return
    let y = cur.rotation[1] + dir * (Math.PI / 2)
    if (y > Math.PI + 1e-6) y -= Math.PI * 2
    if (y <= -Math.PI - 1e-6) y += Math.PI * 2
    const rotation: [number, number, number] = [cur.rotation[0], +y.toFixed(4), cur.rotation[2]]
    const [x, z] = clampToRoom({ size: cur.size, scale: cur.scale, rotation }, cur.position[0], cur.position[2], st.room)
    st.updateItem(cur.uid, { rotation, position: [+x.toFixed(4), cur.position[1], +z.toFixed(4)] })
  }

  const btn =
    'inline-flex h-10 w-10 shrink-0 items-center justify-center rounded-xl text-slate-200 transition hover:bg-white/10 hover:text-white active:scale-95 disabled:cursor-not-allowed disabled:opacity-30 focus-visible:outline-2 focus-visible:outline-offset-1 focus-visible:outline-primary motion-reduce:transform-none'
  // Stop events here so they never reach the canvas (no deselect, no drag of what's behind).
  const stop = (e: { stopPropagation: () => void }) => e.stopPropagation()

  return (
    <Html position={[item.position[0], item.position[1] + h, item.position[2]]} zIndexRange={[20, 10]} style={{ pointerEvents: 'none' }} calculatePosition={placeBar}>
      <div
        ref={wrapRef}
        data-pop="above"
        className="group pointer-events-auto relative w-max font-sans"
        onPointerDown={stop}
        onPointerUp={stop}
        onClick={stop}
        onDoubleClick={stop}
        onWheel={stop}
        onContextMenu={stop}
      >
        {colors && (
          <div className="absolute bottom-full left-1/2 mb-2 grid w-max -translate-x-1/2 grid-cols-6 group-data-[pop=below]:bottom-auto group-data-[pop=below]:top-full group-data-[pop=below]:mb-0 group-data-[pop=below]:mt-2 gap-1.5 rounded-2xl border border-white/10 bg-ink-900 p-2 shadow-2xl shadow-black/60" role="group" aria-label={tr('เลือกสี')}>
            {SWATCHES.map((c) => (
              <button
                key={c}
                onClick={() => {
                  useDesigner.getState().updateItem(item.uid, { color: c })
                  setColors(false)
                }}
                className={`h-8 w-8 rounded-lg border transition hover:scale-110 focus-visible:outline-2 focus-visible:outline-offset-1 focus-visible:outline-primary motion-reduce:transform-none ${item.color.toLowerCase() === c ? 'border-white ring-2 ring-primary' : 'border-white/20'}`}
                style={{ background: c }}
                aria-label={tr('เปลี่ยนสีเป็น {0}', c)}
              />
            ))}
          </div>
        )}
        <div
          role="toolbar"
          aria-label={tr('เครื่องมือของ {0}', item.name)}
          className="flex animate-[fade-up_0.16s_ease-out] items-center gap-0.5 whitespace-nowrap rounded-2xl border border-white/10 bg-ink-900/95 p-1 shadow-xl shadow-black/50 backdrop-blur motion-reduce:animate-none"
        >
          <button className={btn} onClick={() => rotate(1)} disabled={wallLocked} aria-label={tr('หมุนซ้าย 90 องศา')} title={tr('หมุนซ้าย 90°')}><RotateCcw className="h-[18px] w-[18px]" /></button>
          <button className={btn} onClick={() => rotate(-1)} disabled={wallLocked} aria-label={tr('หมุนขวา 90 องศา')} title={tr('หมุนขวา 90°')}><RotateCw className="h-[18px] w-[18px]" /></button>
          <button className={btn} onClick={() => useDesigner.getState().duplicateItem(item.uid)} aria-label={tr('ทำซ้ำ (Ctrl+D)')} title={tr('ทำซ้ำ (Ctrl+D)')}><Copy className="h-[18px] w-[18px]" /></button>
          <button className={`${btn} ${colors ? 'bg-white/10 text-white' : ''}`} onClick={() => setColors((v) => !v)} aria-label={tr('เปลี่ยนสี')} aria-expanded={colors} title={tr('เปลี่ยนสี')}>
            <span className="relative">
              <Palette className="h-[18px] w-[18px]" />
              <span className="absolute -bottom-1 -right-1 h-2.5 w-2.5 rounded-full border border-ink-900" style={{ background: item.color }} aria-hidden />
            </span>
          </button>
          {onEditDetails && (
            <button className={btn} onClick={onEditDetails} aria-label={tr('แก้ไขละเอียด')} title={tr('แก้ไขละเอียด')}><SlidersHorizontal className="h-[18px] w-[18px]" /></button>
          )}
          <span className="mx-0.5 h-6 w-px bg-white/10" aria-hidden />
          <button className={`${btn} text-red-300 hover:bg-red-500/15 hover:text-red-200`} onClick={() => useDesigner.getState().removeItem(item.uid)} aria-label={tr('ลบ (Delete)')} title={tr('ลบ (Delete)')}><Trash2 className="h-[18px] w-[18px]" /></button>
        </div>
      </div>
    </Html>
  )
}

/* ------------------------------------------------------------------ */
/* Editable scene                                                      */
/* ------------------------------------------------------------------ */

type Drag = { uid: string; plane: THREE.Plane; offset: [number, number]; y: number; startX: number; startY: number; started: boolean; resting: boolean }

/** Interactive items: click to select, press-and-drag to move (lift, snap, drop), optional gizmo in advanced mode. */
function EditableItems({ advanced, hideUi, onEditDetails }: { advanced: boolean; hideUi: boolean; onEditDetails?: () => void }) {
  const rawItems = useDesigner((s) => s.items)
  // Defensive: never render two nodes for one uid (bad imports / old saves).
  const items = useMemo(() => {
    const seen = new Set<string>()
    return rawItems.filter((i) => (seen.has(i.uid) ? false : (seen.add(i.uid), true)))
  }, [rawItems])
  const selectedId = useDesigner((s) => s.selectedId)
  const gizmo = useDesigner((s) => s.gizmo)
  const { camera, gl, controls } = useThree()
  const objects = useRef(new Map<string, THREE.Object3D>())
  const initialUids = useRef<Set<string> | null>(null)
  if (!initialUids.current) initialUids.current = new Set(items.map((i) => i.uid))
  const [target, setTarget] = useState<THREE.Object3D | null>(null)
  const drag = useRef<Drag | null>(null)
  /** Item being pressed (lifted) and whether it is actually moving. */
  const [active, setActive] = useState<{ uid: string; moving: boolean } | null>(null)
  /** Item that was dragged off a desk and will land on the floor. */
  const [floorDrop, setFloorDrop] = useState<string | null>(null)

  const selectedItem = selectedId ? items.find((i) => i.uid === selectedId) : undefined

  // Attach the gizmo only to an object that is still mounted (fixes "must be part of the scene graph" after undo).
  useLayoutEffect(() => {
    const o = advanced && selectedItem ? objects.current.get(selectedItem.uid) ?? null : null
    setTarget(o)
  }, [advanced, selectedItem])

  const warn = useMemo(() => (active?.moving ? collisions(items, active.uid) : new Set<string>()), [items, active])

  const setOrbit = (enabled: boolean) => {
    if (controls) (controls as unknown as { enabled: boolean }).enabled = enabled
  }
  const setCursor = (c: string) => {
    gl.domElement.style.cursor = c
  }

  /** Common pointer lifecycle: press lifts after a short hold or on first move; release drops. */
  const track = (e: ThreeEvent<PointerEvent>, uid: string, onMove: (ev: PointerEvent) => void) => {
    const sx = e.nativeEvent.clientX
    const sy = e.nativeEvent.clientY
    let started = false
    const holdTimer = window.setTimeout(() => setActive((a) => a ?? { uid, moving: false }), 120)
    setOrbit(false)
    setCursor('grabbing')
    const move = (ev: PointerEvent) => {
      if (!started) {
        if (Math.hypot(ev.clientX - sx, ev.clientY - sy) < 3) return
        started = true
        if (drag.current) drag.current.started = true
        window.clearTimeout(holdTimer)
        useDesigner.getState().checkpoint() // one undo step per drag
        setActive({ uid, moving: true })
      }
      onMove(ev)
    }
    const up = () => {
      window.clearTimeout(holdTimer)
      drag.current = null
      setActive(null)
      setFloorDrop(null)
      setOrbit(true)
      setCursor('')
      window.removeEventListener('pointermove', move)
      window.removeEventListener('pointerup', up)
      window.removeEventListener('pointercancel', up)
    }
    window.addEventListener('pointermove', move)
    window.addEventListener('pointerup', up)
    window.addEventListener('pointercancel', up)
  }

  const rayFrom = (() => {
    const raycaster = new THREE.Raycaster()
    const ndc = new THREE.Vector2()
    return (ev: PointerEvent) => {
      const rect = gl.domElement.getBoundingClientRect()
      ndc.set(((ev.clientX - rect.left) / rect.width) * 2 - 1, -((ev.clientY - rect.top) / rect.height) * 2 + 1)
      raycaster.setFromCamera(ndc, camera)
      return raycaster.ray
    }
  })()

  const onDown = (e: ThreeEvent<PointerEvent>, item: SceneItem) => {
    e.stopPropagation()
    if (e.button !== 0) return
    // Pressing on a gizmo handle: let TransformControls handle it.
    if (gizmoState.tc?.axis) return
    const { select, updateItem } = useDesigner.getState()
    // Seated view: let the drag turn the head instead of moving the item (a click still selects).
    if (camState.seated) {
      select(item.uid)
      return
    }
    select(item.uid)
    const roomNow = useDesigner.getState().room
    if (roomNow.enabled && isWallItem(item)) return startWallDrag(e, item, roomNow)
    const y = item.position[1]
    const startY = y
    const plane = new THREE.Plane(new THREE.Vector3(0, 1, 0), -y)
    const hit = new THREE.Vector3()
    if (!e.ray.intersectPlane(plane, hit)) return
    drag.current = {
      uid: item.uid,
      plane,
      y,
      offset: [item.position[0] - hit.x, item.position[2] - hit.z],
      startX: e.nativeEvent.clientX,
      startY: e.nativeEvent.clientY,
      started: false,
      resting: climbs(item) && isResting(useDesigner.getState().items, item),
    }
    track(e, item.uid, (ev) => {
      const d = drag.current
      if (!d) return
      const p = new THREE.Vector3()
      if (!rayFrom(ev).intersectPlane(d.plane, p)) return
      const st = useDesigner.getState()
      const cur = st.items.find((i) => i.uid === d.uid)
      if (!cur) return
      const free = ev.shiftKey
      const [cx, cz] = clampToRoom(cur, snapCm(p.x + d.offset[0], free), snapCm(p.z + d.offset[1], free), st.room)
      const x = +cx.toFixed(4)
      const z = +cz.toFixed(4)
      // Items resting on a desk drop to the floor when dragged off it, and back up onto a desk.
      if (d.resting) {
        const ny = supportHeight(st.items, d.uid, x, z)
        if (Math.abs(ny - d.y) > 1e-4) {
          d.y = ny
          d.plane.constant = -ny
          // Tell the user the item left the desk (it will be placed on the floor).
          setFloorDrop(ny < 0.005 && startY > 0.005 ? d.uid : null)
        }
      }
      // The store holds the exact target; the view glides to it.
      updateItem(d.uid, { position: [x, d.y, z] }, false)
    })
  }

  /** Wall items slide along the walls and jump to another wall when the pointer moves onto it. */
  const startWallDrag = (e: ThreeEvent<PointerEvent>, item: SceneItem, r: RoomSettings) => {
    const { updateItem } = useDesigner.getState()
    const first = hitWall(e.ray, r)
    const along = Math.abs(Math.sin(item.rotation[1])) > 0.5 ? item.position[2] : item.position[0]
    const wd: WallDrag = { offT: first ? along - first.t : 0, offY: first ? item.position[1] - first.y : 0 }
    let lastWall = first?.wall.id
    drag.current = { uid: item.uid, plane: new THREE.Plane(), y: 0, offset: [0, 0], startX: e.nativeEvent.clientX, startY: e.nativeEvent.clientY, started: false, resting: false }
    track(e, item.uid, (ev) => {
      const hit = hitWall(rayFrom(ev), r)
      if (!hit) return
      const cur = useDesigner.getState().items.find((i) => i.uid === item.uid)
      if (!cur) return
      // Changing walls: drop the along-wall offset, it belonged to the old wall.
      if (hit.wall.id !== lastWall) {
        wd.offT = 0
        lastWall = hit.wall.id
      }
      const free = ev.shiftKey
      updateItem(item.uid, onWall(cur, hit.wall, snapCm(hit.t + wd.offT, free), snapCm(hit.y + wd.offY, free), r), false)
    })
  }

  /*
   * Carry from the catalog: once the pointer enters the canvas the item is created under it,
   * lifted, and follows the pointer (onto desks or the floor) until the button is released.
   */
  const carrying = useCarry((s) => s.product)
  useEffect(() => {
    if (!carrying) return
    const product = carrying
    let uid: string | null = null
    let y = 0
    const plane = new THREE.Plane(new THREE.Vector3(0, 1, 0), 0)
    const p = new THREE.Vector3()
    const inside = (ev: PointerEvent) => {
      const r = gl.domElement.getBoundingClientRect()
      if (ev.clientX < r.left || ev.clientX > r.right || ev.clientY < r.top || ev.clientY > r.bottom) return false
      // Over a floating panel / toolbar drawn above the canvas: not in the room.
      const top = document.elementFromPoint(ev.clientX, ev.clientY)
      return top === gl.domElement || !!top?.closest('canvas')
    }
    const place = (ev: PointerEvent) => {
      if (!uid) return
      const st = useDesigner.getState()
      const cur = st.items.find((i) => i.uid === uid)
      if (!cur) return
      const ray = rayFrom(ev)
      let hx: number
      let hz: number
      let hy = 0
      if (climbs(cur)) {
        const hit = surfaceUnderRay(ray, st.items, uid)
        if (!hit) return
        hx = hit.x
        hz = hit.z
        hy = hit.y
      } else {
        plane.constant = 0
        if (!ray.intersectPlane(plane, p)) return
        hx = p.x
        hz = p.z
      }
      const free = ev.shiftKey
      const [cx, cz] = clampToRoom(cur, snapCm(hx, free), snapCm(hz, free), st.room)
      const x = +cx.toFixed(4)
      const z = +cz.toFixed(4)
      // Pointing at a desk top: stay on it; otherwise the floor (or whatever is under the spot).
      // A ceiling lamp keeps hanging at its height.
      y = cur.kind === 'ceilinglamp' ? cur.position[1] : hy
      st.updateItem(uid, { position: [x, y, z] }, false)
    }
    const move = (ev: PointerEvent) => {
      if (uid) return place(ev)
      if (!inside(ev)) return
      const item = useDesigner.getState().addProduct(product)
      // Wall items keep their automatic spot on a wall; they cannot follow the floor.
      if (useDesigner.getState().room.enabled && isWallItem(item)) {
        useCarry.setState({ placedUid: item.uid })
        uid = null
        useCarry.getState().end()
        toast(tr('ติด "{0}" ที่ผนังแล้ว', product.name))
        return
      }
      uid = item.uid
      y = 0
      useCarry.setState({ placedUid: uid })
      setOrbit(false)
      setCursor('grabbing')
      setActive({ uid, moving: true })
      place(ev)
    }
    const up = () => {
      if (uid) {
        setActive(null)
        setOrbit(true)
        setCursor('')
        toast(tr('วาง "{0}" แล้ว', product.name))
      }
      uid = null
    }
    window.addEventListener('pointermove', move)
    window.addEventListener('pointerup', up)
    window.addEventListener('pointercancel', up)
    return () => {
      window.removeEventListener('pointermove', move)
      window.removeEventListener('pointerup', up)
      window.removeEventListener('pointercancel', up)
      if (uid) {
        setActive(null)
        setOrbit(true)
        setCursor('')
      }
    }
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [carrying])

  const syncFromObject = () => {
    const id = useDesigner.getState().selectedId
    const o = id ? objects.current.get(id) : null
    if (!id || !o) return
    const r = (n: number) => +n.toFixed(4)
    const st = useDesigner.getState()
    const cur = st.items.find((i) => i.uid === id)
    const rot = normalizeEuler(o.rotation).map(r) as [number, number, number]
    const [x, z] =
      cur && !isWallItem(cur)
        ? clampToRoom({ size: cur.size, scale: [o.scale.x, o.scale.y, o.scale.z], rotation: rot }, o.position.x, o.position.z, st.room)
        : clampToRoom({ size: { w: 0, h: 0, d: 0 }, scale: [1, 1, 1], rotation: [0, 0, 0] }, o.position.x, o.position.z, st.room)
    st.updateItem(
      id,
      {
        position: [r(x), Math.max(0, r(o.position.y)), r(z)],
        rotation: rot,
        scale: [Math.max(0.05, r(o.scale.x)), Math.max(0.05, r(o.scale.y)), Math.max(0.05, r(o.scale.z))],
      },
      false,
    )
  }

  const register = (uid: string, o: THREE.Object3D | null) => {
    if (o) objects.current.set(uid, o)
    else objects.current.delete(uid)
  }
  const onHover = (over: boolean) => {
    if (!drag.current) setCursor(over ? 'grab' : '')
  }

  const showGizmo = advanced && !!selectedItem && !!target && !!target.parent && objects.current.get(selectedItem.uid) === target
  const floorItem = floorDrop && active?.moving && active.uid === floorDrop ? items.find((i) => i.uid === floorDrop) : undefined

  // Keys of the siblings below must differ: the action bar and the gizmo used to share the item uid as
  // key, which made React lose track of the bar (it stayed on screen as a "ghost" after deselecting).
  return (
    <>
      <group name="items">
        {items.map((item) => (
          <ItemNode
            key={item.uid}
            item={item}
            selected={item.uid === selectedId}
            lifted={active?.uid === item.uid}
            warn={warn.has(item.uid)}
            floorHint={floorItem?.uid === item.uid}
            dropIn={!initialUids.current!.has(item.uid)}
            register={register}
            onDown={onDown}
            onHover={onHover}
          />
        ))}
      </group>
      {floorItem && (
        <Html key="floor-hint" position={[floorItem.position[0], 0, floorItem.position[2]]} center zIndexRange={[20, 10]} style={{ pointerEvents: 'none' }}>
          <div className="mt-8 whitespace-nowrap rounded-full border border-cyan-300/50 bg-ink-900/95 px-2.5 py-1 font-sans text-xs font-medium text-cyan-200 shadow-lg shadow-black/40" role="status">
            {tr('วางบนพื้น')}
          </div>
        </Html>
      )}
      {selectedItem && !active?.moving && !hideUi && <ActionBar key={`bar-${selectedItem.uid}`} item={selectedItem} onEditDetails={onEditDetails} />}
      {showGizmo && !hideUi && (
        <TransformControls
          key={`gizmo-${selectedItem!.uid}`}
          ref={((c: typeof gizmoState.tc) => {
            gizmoState.tc = c
          }) as never}
          object={target!}
          mode={gizmo}
          size={0.75}
          onMouseDown={() => useDesigner.getState().checkpoint()}
          onMouseUp={() => {
            gizmoState.lastUp = performance.now()
          }}
          onObjectChange={syncFromObject}
        />
      )}
    </>
  )
}

function StaticItems({ items, room }: { items: SceneItem[]; room?: RoomSettings }) {
  return (
    <>
      {items.map((item) => (
        <group key={item.uid} position={item.position} rotation={item.rotation} scale={item.scale}>
          <WallAware item={item} room={room}>
            <EquipmentModel kind={item.kind} size={item.size} color={item.color} seed={item.uid} pcBuild={item.pcBuild} image={item.image} />
          </WallAware>
        </group>
      ))}
    </>
  )
}

interface Props {
  /** Interactive editor bound to the designer store; otherwise renders `items` read-only. */
  editable?: boolean
  items?: SceneItem[]
  /** Room for read-only scenes; the editor uses the designer store's room. */
  room?: RoomSettings
  autoRotate?: boolean
  onReady?: (gl: THREE.WebGLRenderer) => void
  /** Editor only: fixed-tilt "iso" camera (default) or free orbit. */
  view?: ViewMode
  /** Editor only: receives rotate / zoom / fit controls for UI buttons. */
  cameraApi?: RefObject<CameraApi | null>
  /** Editor only: show the move/rotate/scale gizmo (W/E/R) on the selected item. */
  advanced?: boolean
  /** Editor only: "edit details" button in the floating action bar. */
  onEditDetails?: () => void
  /** Editor only: hide the floating action bar and gizmo (preview mode). */
  hideUi?: boolean
  /** Editor only: told when the seated (first-person) view starts / ends. */
  onLook?: (on: boolean) => void
}

export default function DeskScene({ editable, items = [], room, autoRotate, onReady, view = 'free', cameraApi, advanced = false, onEditDetails, hideUi = false, onLook }: Props) {
  const storeRoom = useDesigner((s) => s.room)
  const storeItems = useDesigner((s) => s.items)
  const low = useQuality(isLow)
  const activeRoom = editable ? storeRoom : room ?? NO_ROOM
  return (
    <Canvas
      dpr={low ? 1 : [1, 2]}
      camera={editable ? { position: editCameraPosition, fov: EDIT_FOV, near: 0.05, far: 120 } : { position: [1.6, 1.55, 2.0], fov: 45, near: 0.05, far: 120 }}
      gl={{ preserveDrawingBuffer: true, antialias: true }}
      onCreated={({ gl }) => onReady?.(gl)}
      onPointerMissed={(e) => {
        if (!editable || e.type !== 'click') return
        if (gizmoState.tc?.axis || performance.now() - gizmoState.lastUp < 250) return
        useDesigner.getState().select(null)
      }}
      onContextMenu={(e) => editable && e.preventDefault()}
      style={{ touchAction: 'none' }}
    >
      <Stage autoRotate={autoRotate} room={activeRoom} items={editable ? storeItems : items} editor={editable ? { view, api: cameraApi, letterKeys: !advanced, onLook } : undefined}>
        {editable ? <EditableItems advanced={advanced} hideUi={hideUi} onEditDetails={onEditDetails} /> : <StaticItems items={items} room={activeRoom} />}
      </Stage>
    </Canvas>
  )
}
