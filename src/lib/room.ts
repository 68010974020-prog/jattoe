import { tr } from '../i18n'
import type { FloorStyle, LightPreset, ModelKind, RoomSettings, SceneItem } from '../types'

/** z of the back wall (metres). Desks at z = 0 stand just in front of it. */
export const ROOM_BACK = -0.6

export const DEFAULT_ROOM: RoomSettings = {
  enabled: true,
  w: 4,
  d: 3.6,
  h: 2.7,
  wallColor: '#ece7df',
  floor: 'wood',
  floorColor: '#b8865a',
  light: 'day',
  showAllWalls: false,
}

/** Room for designs saved before rooms existed: off, so they look exactly as before. */
export const NO_ROOM: RoomSettings = { ...DEFAULT_ROOM, enabled: false }

export const FLOOR_STYLES: { id: FloorStyle; label: string; color: string }[] = [
  { id: 'wood', label: tr('ไม้อ่อน'), color: '#a87a52' },
  { id: 'darkwood', label: tr('ไม้เข้ม'), color: '#5a3c2a' },
  { id: 'tile', label: tr('กระเบื้อง'), color: '#c9ccd3' },
  { id: 'carpet', label: tr('พรมปูพื้น'), color: '#3b4054' },
  { id: 'concrete', label: tr('ปูนเปลือย'), color: '#7d8088' },
]

export const WALL_COLORS = ['#ece7df', '#e9e5dd', '#2a3150', '#1a1d2b', '#c8d3e0', '#d9c7b5', '#3b2f4f', '#2f4a43', '#f2d7d9']

export const LIGHT_PRESETS: { id: LightPreset; label: string }[] = [
  { id: 'day', label: tr('กลางวัน') },
  { id: 'night', label: tr('กลางคืน') },
  { id: 'gaming', label: tr('RGB เกมมิ่ง') },
]

/** Items that hang on a wall: dragged along the walls instead of the floor. */
export const WALL_KINDS = new Set<ModelKind>(['poster', 'window', 'clock', 'wallshelf', 'curtain', 'ledstrip', 'neonsign', 'tv', 'pegboard', 'acoustic', 'whiteboard', 'door', 'mirror', 'aircon'])
export const isWallItem = (i: Pick<SceneItem, 'kind'>) => WALL_KINDS.has(i.kind)

/** Items other things can stand on (desk-like top surfaces). */
export const SURFACE_KINDS = new Set<ModelKind>(['desk', 'deskLShape', 'sidetable', 'bookshelf', 'wallshelf', 'riser', 'drawer', 'minifridge', 'dresser', 'coffeetable', 'tvstand', 'shoerack'])

export const num = (v: unknown, d: number, min = -Infinity, max = Infinity) =>
  typeof v === 'number' && isFinite(v) ? Math.min(max, Math.max(min, v)) : d

const hex = (v: unknown, d: string) => (typeof v === 'string' && /^#[0-9a-fA-F]{6}$/.test(v) ? v : d)

/** Sanitise untrusted room data (URL / storage). Missing room = no room (older designs). */
export function sanitizeRoom(raw: unknown): RoomSettings {
  if (!raw || typeof raw !== 'object') return { ...NO_ROOM }
  const r = raw as Record<string, unknown>
  return {
    enabled: r.enabled !== false,
    w: num(r.w, DEFAULT_ROOM.w, 2, 10),
    d: num(r.d, DEFAULT_ROOM.d, 2, 10),
    h: num(r.h, DEFAULT_ROOM.h, 2.2, 4),
    wallColor: hex(r.wallColor, DEFAULT_ROOM.wallColor),
    floor: FLOOR_STYLES.some((f) => f.id === r.floor) ? (r.floor as FloorStyle) : DEFAULT_ROOM.floor,
    floorColor: hex(r.floorColor, DEFAULT_ROOM.floorColor),
    light: LIGHT_PRESETS.some((l) => l.id === r.light) ? (r.light as LightPreset) : DEFAULT_ROOM.light,
    showAllWalls: !!r.showAllWalls,
  }
}

export const roomBounds = (room: RoomSettings) => ({
  minX: -room.w / 2,
  maxX: room.w / 2,
  minZ: ROOM_BACK,
  maxZ: ROOM_BACK + room.d,
})

/** Half extents of an item on the floor plan, taking its Y rotation into account. */
export function footprint(item: Pick<SceneItem, 'size' | 'scale' | 'rotation'>) {
  const w = (item.size.w / 100) * item.scale[0]
  const d = (item.size.d / 100) * item.scale[2]
  const c = Math.abs(Math.cos(item.rotation[1]))
  const s = Math.abs(Math.sin(item.rotation[1]))
  return { hw: (w * c + d * s) / 2, hd: (w * s + d * c) / 2 }
}

/** Keep an item's footprint inside the room (or inside ±4.5 m when there is no room). */
export function clampToRoom(item: Pick<SceneItem, 'size' | 'scale' | 'rotation'>, x: number, z: number, room: RoomSettings): [number, number] {
  if (!room.enabled) {
    const L = 4.5
    return [Math.max(-L, Math.min(L, x)), Math.max(-L, Math.min(L, z))]
  }
  const b = roomBounds(room)
  const { hw, hd } = footprint(item)
  const cx = (lo: number, hi: number, v: number) => (lo > hi ? (lo + hi) / 2 : Math.max(lo, Math.min(hi, v)))
  return [cx(b.minX + hw, b.maxX - hw, x), cx(b.minZ + hd, b.maxZ - hd, z)]
}

export type WallId = 'back' | 'left' | 'right' | 'front'

/** The four walls as planes: a point on the wall, its inward normal and the Y rotation an item needs to face into the room. */
export function walls(room: RoomSettings) {
  const b = roomBounds(room)
  return [
    { id: 'back' as WallId, point: [0, 0, b.minZ], normal: [0, 0, 1], rotY: 0, along: 'x' as const, lo: b.minX, hi: b.maxX },
    { id: 'left' as WallId, point: [b.minX, 0, 0], normal: [1, 0, 0], rotY: Math.PI / 2, along: 'z' as const, lo: b.minZ, hi: b.maxZ },
    { id: 'right' as WallId, point: [b.maxX, 0, 0], normal: [-1, 0, 0], rotY: -Math.PI / 2, along: 'z' as const, lo: b.minZ, hi: b.maxZ },
    { id: 'front' as WallId, point: [0, 0, b.maxZ], normal: [0, 0, -1], rotY: Math.PI, along: 'x' as const, lo: b.minX, hi: b.maxX },
  ]
}

/**
 * Place a wall item on a wall at the given position along it (`t`, x or z) and height `y`
 * (bottom of the item). The item stands off the wall by half its depth and faces into the room.
 */
export function onWall(item: Pick<SceneItem, 'size' | 'scale'>, wall: ReturnType<typeof walls>[number], t: number, y: number, room: RoomSettings) {
  const w = (item.size.w / 100) * item.scale[0]
  const h = (item.size.h / 100) * item.scale[1]
  const d = (item.size.d / 100) * item.scale[2]
  const tt = wall.hi - wall.lo < w ? (wall.lo + wall.hi) / 2 : Math.max(wall.lo + w / 2, Math.min(wall.hi - w / 2, t))
  const yy = Math.max(0, Math.min(Math.max(0, room.h - h), y))
  const off = d / 2 + 0.002
  const p: [number, number, number] =
    wall.along === 'x'
      ? [tt, yy, wall.point[2] + wall.normal[2] * off]
      : [wall.point[0] + wall.normal[0] * off, yy, tt]
  return { position: p.map((n) => +n.toFixed(4)) as [number, number, number], rotation: [0, wall.rotY, 0] as [number, number, number] }
}

/** Default height (bottom edge, metres) for a new wall item. */
export function wallHeight(kind: ModelKind, h: number, room: RoomSettings) {
  if (kind === 'window' || kind === 'curtain') return Math.max(0.03, Math.min(0.85, room.h - h - 0.1))
  if (kind === 'ledstrip') return Math.max(0, room.h - h - 0.08)
  if (kind === 'door') return 0
  if (kind === 'aircon') return Math.max(0, room.h - h - 0.18)
  if (kind === 'mirror') return h > 1.2 ? 0.25 : 1.3
  if (kind === 'tv' || kind === 'pegboard' || kind === 'whiteboard') return 1.05
  if (kind === 'acoustic') return 1.2
  return 1.45
}

/**
 * Keep the furnishing attached to the room when its size changes: wall items move with their
 * wall (and stay the same distance below the ceiling if they hung near it), ceiling lamps follow
 * the ceiling, and floor items stay inside the walls.
 */
export function refitToRoom(items: SceneItem[], from: RoomSettings, to: RoomSettings): SceneItem[] {
  if (!to.enabled || (from.w === to.w && from.d === to.d && from.h === to.h)) return items
  const oldWalls = walls(from)
  const newWalls = walls(to)
  return items.map((i) => {
    const h = (i.size.h / 100) * i.scale[1]
    if (WALL_KINDS.has(i.kind)) {
      // The wall it hangs on: the closest wall plane in the old room.
      let best = 0
      let bestD = Infinity
      oldWalls.forEach((w, k) => {
        const dist = w.along === 'x' ? Math.abs(i.position[2] - w.point[2]) : Math.abs(i.position[0] - w.point[0])
        if (dist < bestD) {
          bestD = dist
          best = k
        }
      })
      const wall = newWalls[best]
      const t = wall.along === 'x' ? i.position[0] : i.position[2]
      const gapTop = from.h - (i.position[1] + h)
      const y = gapTop < 0.35 ? to.h - h - gapTop : i.position[1]
      const p = onWall(i, wall, t, y, to)
      return { ...i, position: p.position, rotation: p.rotation }
    }
    if (i.kind === 'ceilinglamp' && Math.abs(i.position[1] + h - from.h) < 0.05) {
      const [x, z] = clampToRoom(i, i.position[0], i.position[2], to)
      return { ...i, position: [x, +(to.h - h).toFixed(4), z] }
    }
    const [x, z] = clampToRoom(i, i.position[0], i.position[2], to)
    if (Math.abs(x - i.position[0]) < 1e-4 && Math.abs(z - i.position[2]) < 1e-4) return i
    return { ...i, position: [+x.toFixed(4), i.position[1], +z.toFixed(4)] }
  })
}
