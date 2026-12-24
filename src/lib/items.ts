import { lang, locale, tr } from '../i18n'
import { getProduct } from '../data/catalog'
import type { Product, RoomSettings, SceneItem, Vec3 } from '../types'
import { NO_ROOM, ROOM_BACK, WALL_KINDS, clampToRoom, onWall, roomBounds, wallHeight, walls } from './room'

export const uid = (prefix = 'id') =>
  `${prefix}_${Date.now().toString(36)}_${Math.random().toString(36).slice(2, 8)}`

export const DEFAULT_DESK_HEIGHT = 0.75

/** Highest desk surface in the scene (metres), used to place new items on top of the desk. */
export function deskTop(items: SceneItem[]): number {
  const desks = items.filter((i) => i.category === 'desk')
  if (!desks.length) return DEFAULT_DESK_HEIGHT
  return Math.max(...desks.map((d) => d.position[1] + (d.size.h / 100) * d.scale[1]))
}

/** Room items go on the floor (or a wall) in a free-ish spot around the desk. */
const FLOOR_SPOTS: [number, number][] = [
  [-1.3, 0.2], [1.3, 0.2], [-1.3, 1.3], [1.3, 1.3], [0, 1.9], [-0.9, 2.3], [0.9, 2.3], [-1.5, 2.6], [1.5, 2.6],
]

export function defaultPosition(product: Product, items: SceneItem[], room: RoomSettings = NO_ROOM): Vec3 {
  if (WALL_KINDS.has(product.kind)) {
    const back = walls(room)[0]
    const used = items.filter((i) => WALL_KINDS.has(i.kind) && Math.abs(i.rotation[1]) < 0.01).length
    const t = [0.9, -0.9, 1.5, -1.5, 0][used % 5]
    const fake = { size: product.size, scale: [1, 1, 1] as Vec3 }
    return onWall(fake, back, t, wallHeight(product.kind, product.size.h / 100, room), room).position
  }
  if (product.kind === 'ceilinglamp') {
    // Hangs from the ceiling over the middle of the room.
    const b = room.enabled ? roomBounds(room) : null
    const top = room.enabled ? room.h : 2.5
    return [b ? +((b.minX + b.maxX) / 2).toFixed(3) : 0, +(top - product.size.h / 100).toFixed(3), b ? +((b.minZ + b.maxZ) / 2).toFixed(3) : 1]
  }
  if (product.category === 'room' || product.category === 'furniture' || ['bookshelf', 'sidetable', 'floorlamp'].includes(product.kind)) {
    const fake = { size: product.size, scale: [1, 1, 1] as Vec3, rotation: [0, 0, 0] as Vec3 }
    // Pick the first spot far enough from what is already on the floor.
    const floor = items.filter((i) => i.position[1] < 0.01)
    const spot =
      FLOOR_SPOTS.find(([x, z]) => floor.every((i) => Math.hypot(i.position[0] - x, i.position[2] - (z + ROOM_BACK + 0.6)) > 0.6)) ?? FLOOR_SPOTS[0]
    const [x, z] = clampToRoom(fake, spot[0], spot[1] + ROOM_BACK + 0.6, room)
    return [+x.toFixed(3), 0, +z.toFixed(3)]
  }
  if (product.kind === 'pccase' && product.pcBuild) {
    // A computer from the PC Builder stands on the floor beside the desk (right side first, then left).
    const desk = items.find((i) => i.category === 'desk')
    const half = product.size.w / 200
    const fake = { size: product.size, scale: [1, 1, 1] as Vec3, rotation: [0, 0, 0] as Vec3 }
    if (!desk) return [0.7, 0, 0.2]
    const dw = ((desk.size.w / 100) * desk.scale[0]) / 2
    const taken = (x: number) => items.some((i) => i.kind === 'pccase' && i.position[1] < 0.01 && Math.abs(i.position[0] - x) < 0.25)
    const right = desk.position[0] + dw + half + 0.06
    const left = desk.position[0] - dw - half - 0.06
    const [x, z] = clampToRoom(fake, taken(right) && !taken(left) ? left : right, desk.position[2], room)
    return [+x.toFixed(3), 0, +z.toFixed(3)]
  }
  const jitter = () => +(Math.random() * 0.3 - 0.15).toFixed(3)
  if (product.category === 'desk') {
    const desks = items.filter((i) => i.category === 'desk')
    if (!desks.length) return [0, 0, 0]
    // Put an extra desk beside the existing ones instead of inside them.
    const right = Math.max(...desks.map((d) => d.position[0] + ((d.size.w / 100) * d.scale[0]) / 2))
    return [+(right + product.size.w / 200 + 0.1).toFixed(3), 0, 0]
  }
  if (product.category === 'chair') return [0, 0, 0.75]
  return [jitter(), +deskTop(items).toFixed(3), +(Math.random() * 0.15).toFixed(3)]
}

export function itemFromProduct(product: Product, items: SceneItem[], position?: Vec3, room?: RoomSettings): SceneItem {
  const wall = !position && WALL_KINDS.has(product.kind) && room ? onWall({ size: product.size, scale: [1, 1, 1] }, walls(room)[0], 0, 0, room).rotation : undefined
  return {
    uid: uid('item'),
    productId: product.id,
    name: product.name,
    category: product.category,
    kind: product.kind,
    price: product.price,
    qty: 1,
    size: { ...product.size },
    color: product.color,
    position: position ?? defaultPosition(product, items, room),
    rotation: wall ?? [0, 0, 0],
    scale: [1, 1, 1],
    custom: product.custom,
    ...(product.pcBuild && { pcBuild: product.pcBuild }),
  }
}

/** Build a scene item from a catalogue id with an explicit transform (used for sample setups). */
export function place(productId: string, position: Vec3, rotY = 0, color?: string): SceneItem {
  const p = getProduct(productId)
  if (!p) throw new Error(`Unknown product ${productId}`)
  const item = itemFromProduct(p, [], position)
  item.uid = `${productId}_${position.join('_')}`
  item.rotation = [0, rotY, 0]
  if (color) item.color = color
  return item
}

export const cloneItems = (items: SceneItem[]): SceneItem[] =>
  items.map((i) => ({
    ...i,
    uid: uid('item'),
    size: { ...i.size },
    position: [...i.position] as Vec3,
    rotation: [...i.rotation] as Vec3,
    scale: [...i.scale] as Vec3,
  }))

export const itemsTotal = (items: SceneItem[]) =>
  items.reduce((sum, i) => sum + Math.max(0, i.price) * Math.max(0, i.qty), 0)

/** Prices are kept in baht. Other languages show approximate US dollars at this fixed rate. */
const THB_PER_USD = 34
export const currency = () => (lang() === 'th' ? { sign: '฿', code: 'THB', rate: 1 } : { sign: '$', code: 'USD', rate: THB_PER_USD })
/** Baht → the currency on screen (whole units), and back for prices people type in. */
export const toShown = (thb: number) => Math.round(thb / currency().rate)
export const fromShown = (n: number) => Math.round(n * currency().rate)

export const formatPrice = (thb: number) => {
  const n = toShown(thb)
  return (n < 0 ? '-' : '') + currency().sign + Math.abs(n).toLocaleString(locale())
}

export function calcBudget(items: SceneItem[], max: number) {
  const used = itemsTotal(items)
  const remaining = max - used
  const percent = max > 0 ? (used / max) * 100 : 0
  return { used, remaining, percent, over: max > 0 && used > max }
}

/** Sanitise untrusted data (from URL / storage) into valid scene items. */
export function sanitizeItems(raw: unknown): SceneItem[] {
  if (!Array.isArray(raw)) return []
  const num = (v: unknown, d: number) => (typeof v === 'number' && isFinite(v) ? v : d)
  const vec = (v: unknown, d: Vec3): Vec3 =>
    Array.isArray(v) && v.length === 3 ? [num(v[0], d[0]), num(v[1], d[1]), num(v[2], d[2])] : d
  return raw
    .filter((r): r is Record<string, unknown> => !!r && typeof r === 'object')
    .map((r) => {
      const size = (r.size ?? {}) as Record<string, unknown>
      return {
        uid: typeof r.uid === 'string' ? r.uid : uid('item'),
        productId: String(r.productId ?? 'custom'),
        name: String(r.name ?? tr('อุปกรณ์')).slice(0, 80),
        category: (r.category as SceneItem['category']) ?? 'decoration',
        kind: (r.kind as SceneItem['kind']) ?? 'box',
        price: Math.max(0, num(r.price, 0)),
        qty: Math.max(1, Math.round(num(r.qty, 1))),
        size: { w: num(size.w, 10), h: num(size.h, 10), d: num(size.d, 10) },
        color: typeof r.color === 'string' && /^#[0-9a-fA-F]{6}$/.test(r.color) ? r.color : '#8a8f99',
        position: vec(r.position, [0, 0.75, 0]),
        rotation: vec(r.rotation, [0, 0, 0]),
        scale: vec(r.scale, [1, 1, 1]),
        custom: !!r.custom,
        // preset pictures only (own pictures live on the sender's device); PC Builder parts by id
        ...(typeof r.image === 'string' && /^art:[a-z]+$/.test(r.image) ? { image: r.image } : {}),
        ...(isPartMap(r.pcBuild) ? { pcBuild: { ...(r.pcBuild as object), storage: ((r.pcBuild as { storage?: unknown }).storage as string[] | undefined) ?? [] } as SceneItem['pcBuild'] } : {}),
      }
    })
}

const isPartMap = (v: unknown) =>
  !!v && typeof v === 'object' && !Array.isArray(v) && Object.values(v).every((x) => x == null || typeof x === 'string' || (Array.isArray(x) && x.every((y) => typeof y === 'string')))

/** UTF-8 safe base64url encoding for share links. */
export function encodeShare(data: unknown): string {
  const bytes = new TextEncoder().encode(JSON.stringify(data))
  let bin = ''
  bytes.forEach((b) => (bin += String.fromCharCode(b)))
  return btoa(bin).replace(/\+/g, '-').replace(/\//g, '_').replace(/=+$/, '')
}

export function decodeShare<T = unknown>(s: string): T {
  const b64 = s.replace(/-/g, '+').replace(/_/g, '/')
  const bin = atob(b64 + '==='.slice((b64.length + 3) % 4))
  const bytes = Uint8Array.from(bin, (c) => c.charCodeAt(0))
  return JSON.parse(new TextDecoder().decode(bytes)) as T
}
