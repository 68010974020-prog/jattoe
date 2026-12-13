import { getProduct } from './catalog'
import { place } from '../lib/items'
import { DEFAULT_ROOM, ROOM_BACK, onWall, walls } from '../lib/room'
import type { CommunitySetup, RoomSettings, SceneItem } from '../types'

const T = 0.75 // standard desk top height (m)
const WALL = ROOM_BACK + 0.002 // just in front of the back wall

/** Starter scene loaded the first time someone opens the designer. */
export const SAMPLE_DESIGN: SceneItem[] = [
  place('desk-black-140', [0, 0, 0]),
  place('mon-27', [0, T, -0.2]),
  place('deco-lightbar', [0, T + 0.455, -0.2], 0, '#7cb4ff'),
  place('pad-rgb', [0, T, 0.1]),
  place('kb-tkl', [-0.08, T + 0.005, 0.12]),
  place('mouse-light', [0.27, T + 0.005, 0.12]),
  place('spk-book', [-0.52, T, -0.2], 0.25),
  place('deco-plant', [0.55, T, -0.2]),
  place('deco-mug', [0.5, T, 0.12]),
  place('case-mid', [0.86, 0, -0.05]),
  place('chair-ergo', [0, 0, 0.7], Math.PI),
  // room
  place('room-rug-round', [0, 0, 0.75]),
  place('room-ledstrip', [0, 2.6, WALL + 0.015]),
  place('room-wallshelf', [-1.0, 1.02, WALL + 0.1]),
  place('deco-cactus', [-1.12, 1.2, ROOM_BACK + 0.1]),
  place('deco-books', [-0.88, 1.2, ROOM_BACK + 0.1], 0.1),
  place('room-poster', [-1.0, 1.35, WALL + 0.01]),
  place('room-neon', [0.95, 1.45, WALL + 0.015]),
  place('room-bookshelf', [1.55, 0, ROOM_BACK + 0.152]),
  place('room-floorlamp-rgb', [-1.82, 0, ROOM_BACK + 0.2]),
  place('room-window', [-2 + 0.062, 0.85, 1.1], Math.PI / 2),
  place('room-beanbag', [-1.25, 0, 1.6], 0.6),
]

/* ------------------------------------------------------------------ */
/* Room layout helpers: place things against walls in metres            */
/* ------------------------------------------------------------------ */

type Wall = 'back' | 'left' | 'right' | 'front'
const WALL_INDEX: Record<Wall, number> = { back: 0, left: 1, right: 2, front: 3 }
const WALL_ROT: Record<Wall, number> = { back: 0, left: Math.PI / 2, right: -Math.PI / 2, front: Math.PI }

const dims = (id: string) => {
  const p = getProduct(id)
  if (!p) throw new Error(`Unknown product ${id}`)
  return { w: p.size.w / 100, h: p.size.h / 100, d: p.size.d / 100 }
}
const r3 = (n: number) => +n.toFixed(3)

/** Free-standing furniture with its back against a wall; `t` = centre along the wall. */
function against(room: RoomSettings, id: string, wall: Wall, t: number, color?: string, gap = 0.02): SceneItem {
  const { d } = dims(id)
  const off = d / 2 + gap
  const pos: [number, number, number] =
    wall === 'back' ? [t, 0, ROOM_BACK + off]
    : wall === 'front' ? [t, 0, ROOM_BACK + room.d - off]
    : wall === 'left' ? [-room.w / 2 + off, 0, t]
    : [room.w / 2 - off, 0, t]
  return place(id, pos.map(r3) as [number, number, number], WALL_ROT[wall], color)
}

/** Something hung on a wall (poster, TV, window…): `t` along the wall, `y` = bottom edge. */
function hang(room: RoomSettings, id: string, wall: Wall, t: number, y: number, color?: string): SceneItem {
  const p = getProduct(id)!
  const at = onWall({ size: p.size, scale: [1, 1, 1] }, walls(room)[WALL_INDEX[wall]], t, y, room)
  return place(id, at.position, at.rotation[1], color)
}

/**
 * A desk and everything on / around it, written as if the desk stood at the origin facing +z,
 * then moved so its back touches `wall` at position `t`.
 */
function deskAt(room: RoomSettings, wall: Wall, t: number, set: SceneItem[], gap = 0.04): SceneItem[] {
  const desk = set[0]
  const dd = (desk.size.d / 100) * desk.scale[2]
  const a = WALL_ROT[wall]
  const off = dd / 2 + gap
  const [ox, oz] =
    wall === 'back' ? [t, ROOM_BACK + off]
    : wall === 'front' ? [t, ROOM_BACK + room.d - off]
    : wall === 'left' ? [-room.w / 2 + off, t]
    : [room.w / 2 - off, t]
  const c = Math.cos(a)
  const sn = Math.sin(a)
  return set.map((i) => {
    const [x, y, z] = i.position
    return {
      ...i,
      uid: `${i.uid}_${wall}${t}`,
      position: [r3(ox + x * c + z * sn), y, r3(oz - x * sn + z * c)],
      rotation: [0, r3(i.rotation[1] + a), 0],
    }
  })
}

/** Turn an item to face a direction on the floor (dx, dz). */
const facing = (dx: number, dz: number) => Math.atan2(dx, dz)

/* ------------------------------------------------------------------ */
/* Recommended rooms: complete rooms to start from, not just desks      */
/* ------------------------------------------------------------------ */

const R_GAMING: RoomSettings = { ...DEFAULT_ROOM, w: 4.6, d: 4.2, h: 2.8, wallColor: '#1d2030', floor: 'darkwood', floorColor: '#3d2a20', light: 'gaming' }
const R_MINIMAL: RoomSettings = { ...DEFAULT_ROOM, w: 4.4, d: 4.0, h: 2.7, wallColor: '#ece7df', floor: 'wood', floorColor: '#c9a27a', light: 'day' }
const R_WFH: RoomSettings = { ...DEFAULT_ROOM, w: 4.2, d: 3.8, h: 2.7, wallColor: '#c8d3e0', floor: 'concrete', floorColor: '#8a8d94', light: 'day' }
const R_STUDENT: RoomSettings = { ...DEFAULT_ROOM, w: 3.2, d: 4.0, h: 2.6, wallColor: '#e2d6c8', floor: 'tile', floorColor: '#c9ccd3', light: 'day' }
const R_CREATOR: RoomSettings = { ...DEFAULT_ROOM, w: 4.6, d: 4.2, h: 2.8, wallColor: '#3b2f4f', floor: 'carpet', floorColor: '#3b4054', light: 'night' }
const R_COZY: RoomSettings = { ...DEFAULT_ROOM, w: 4.4, d: 4.0, h: 2.7, wallColor: '#e6d8c6', floor: 'wood', floorColor: '#a87b52', light: 'day' }
const R_LOFT: RoomSettings = { ...DEFAULT_ROOM, w: 7, d: 6, h: 3.4, wallColor: '#dcd7cf', floor: 'concrete', floorColor: '#8d8a86', light: 'day' }
const R_MASTER: RoomSettings = { ...DEFAULT_ROOM, w: 6, d: 5.5, h: 3.0, wallColor: '#e9e3da', floor: 'wood', floorColor: '#b8865a', light: 'day' }
const R_GSUITE: RoomSettings = { ...DEFAULT_ROOM, w: 6, d: 6, h: 3.0, wallColor: '#23263a', floor: 'darkwood', floorColor: '#3d2a20', light: 'gaming' }
const R_PASTEL: RoomSettings = { ...DEFAULT_ROOM, w: 4.0, d: 4.0, h: 2.7, wallColor: '#f3e3e6', floor: 'wood', floorColor: '#d9b48c', light: 'day' }

export const SAMPLE_SETUPS: CommunitySetup[] = [
  {
    id: 'setup-gaming-neon',
    room: R_GAMING,
    title: 'Neon Gaming Room',
    creator: 'ทีม JATTOE (ตัวอย่าง)',
    style: 'Gaming',
    description: 'ห้องเกมมิ่งเต็มห้อง โต๊ะ 180 ซม. จอคู่ เตียง มุมทีวีกับเครื่องเกม และไฟ RGB รอบห้อง',
    baseLikes: 128,
    createdAt: Date.UTC(2026, 9, 2),
    items: [
      ...deskAt(R_GAMING, 'back', 0.35, [
        place('desk-gaming-180', [0, 0, 0]),
        place('mon-27', [-0.33, T, -0.2], 0.2),
        place('mon-27', [0.33, T, -0.2], -0.2),
        place('deco-lightbar-rgb', [-0.33, T + 0.46, -0.21], 0.2),
        place('pad-rgb', [0, T, 0.12]),
        place('kb-96', [-0.08, T + 0.005, 0.14]),
        place('mouse-g502', [0.32, T + 0.005, 0.14]),
        place('acc-headstand', [-0.72, T, -0.12]),
        place('spk-pc-rgb', [0.72, T, -0.22]),
        place('deco-figure', [0.62, T, -0.25]),
        place('case-showcase', [1.08, 0, 0.05]),
        place('chair-gaming', [0, 0, 0.82], Math.PI),
      ]),
      place('room-rug-gaming', [0.35, 0, 1.05]),
      hang(R_GAMING, 'room-ledstrip-purple', 'back', 0.35, 2.7),
      hang(R_GAMING, 'room-acoustic-purple', 'back', -1.35, 1.1),
      hang(R_GAMING, 'room-neon-pink', 'back', 0.35, 1.6),
      place('room-floorlamp-rgb', [-2.1, 0, -0.35], 0, '#22d3ee'),
      // bed along the left wall
      against(R_GAMING, 'fur-bed-gray', 'left', 2.15, '#3a3f4b'),
      against(R_GAMING, 'room-nightstand', 'left', 0.9, '#2b2d35'),
      hang(R_GAMING, 'fur-aircon', 'left', 2.15, 2.3),
      hang(R_GAMING, 'room-poster-gaming', 'left', 0.9, 1.2),
      // TV corner on the right wall
      against(R_GAMING, 'fur-tvstand-black', 'right', 2.2),
      hang(R_GAMING, 'room-tv-55', 'right', 2.2, 0.95),
      place('acc-console-black', [2.1, 0.45, 2.55], -Math.PI / 2),
      place('room-beanbag', [1.15, 0, 2.2], Math.PI / 2),
      place('room-floorlamp-rgb', [2.1, 0, 3.3]),
      against(R_GAMING, 'fur-wardrobe-black', 'front', -1.2),
      hang(R_GAMING, 'fur-door', 'front', 1.0, 0, '#2b2d35'),
    ],
  },
  {
    id: 'setup-minimal-white',
    room: R_MINIMAL,
    title: 'Japandi Minimal Bedroom',
    creator: 'ทีม JATTOE (ตัวอย่าง)',
    style: 'Minimal',
    description: 'ห้องนอนโทนขาว-ไม้ เตียงควีน มุมทำงานเล็กๆ ข้างเตียง ของน้อยชิ้น สบายตา',
    baseLikes: 96,
    createdAt: Date.UTC(2026, 9, 10),
    items: [
      ...deskAt(R_MINIMAL, 'back', 1.0, [
        place('desk-oak-120', [0, 0, 0]),
        place('deco-stand', [0, T, -0.15]),
        place('mon-27-white', [0, T + 0.09, -0.15]),
        place('kb-75-white', [-0.05, T, 0.12]),
        place('mouse-white', [0.24, T, 0.12]),
        place('deco-lamp', [-0.48, T, -0.12]),
        place('deco-succulent', [0.45, T, -0.15]),
        place('deco-mug', [0.42, T, 0.12]),
        place('chair-wood', [0, 0, 0.55], Math.PI),
      ]),
      hang(R_MINIMAL, 'room-clock-wood', 'back', 1.0, 1.75),
      place('room-plant-big', [1.92, 0, -0.3]),
      against(R_MINIMAL, 'room-bed-queen', 'back', -0.9, '#d8cbb8'),
      against(R_MINIMAL, 'room-nightstand', 'back', -1.95, '#b08358'),
      place('deco-lamp', [-1.95, 0.5, -0.4]),
      hang(R_MINIMAL, 'room-art-set', 'back', -0.9, 1.3, '#b08358'),
      place('room-rug-shaggy', [-0.9, 0, 1.9]),
      hang(R_MINIMAL, 'room-window-wide', 'left', 2.0, 0.85, '#e8e4dc'),
      hang(R_MINIMAL, 'room-curtain', 'left', 2.0, 0.3, '#ece6da'),
      place('fur-armchair', [-1.55, 0, 2.75], facing(1, -0.6)),
      place('room-floorlamp', [-0.75, 0, 3.15]),
      against(R_MINIMAL, 'fur-wardrobe-white', 'right', 2.55),
      hang(R_MINIMAL, 'fur-mirror', 'right', 1.5, 0.25, '#b08358'),
      hang(R_MINIMAL, 'fur-door-white', 'front', 1.0, 0),
    ],
  },
  {
    id: 'setup-wfh',
    room: R_WFH,
    title: 'Work From Home Studio',
    creator: 'ทีม JATTOE (ตัวอย่าง)',
    style: 'Work From Home',
    description: 'ห้องทำงานจริงจัง โต๊ะปรับระดับ จอ Ultrawide ผนังหนังสือ ไวท์บอร์ด และมุมอ่านหนังสือ',
    baseLikes: 74,
    createdAt: Date.UTC(2026, 9, 18),
    items: [
      ...deskAt(R_WFH, 'back', 0.55, [
        place('desk-stand-160', [0, 0, 0]),
        place('mon-34uw', [0, T, -0.2]),
        place('acc-webcam', [0, T + 0.46, -0.2]),
        place('pad-felt', [0, T, 0.12]),
        place('kb-tkl', [-0.05, T + 0.004, 0.14], 0, '#5b6170'),
        place('mouse-ergo', [0.3, T + 0.004, 0.14]),
        place('mic-dyn', [-0.6, T, -0.05]),
        place('spk-mini', [0.62, T, -0.22]),
        place('deco-plant', [0.66, T, 0.14]),
        place('room-footrest', [0, 0, 0.12]),
        place('room-drawer-wood', [1.06, 0, 0]),
        place('chair-ergo', [0, 0, 0.78], Math.PI),
      ]),
      hang(R_WFH, 'room-pegboard-wood', 'back', 0.55, 1.35),
      hang(R_WFH, 'room-whiteboard', 'back', -1.25, 1.05),
      hang(R_WFH, 'room-clock', 'back', -1.25, 1.85),
      against(R_WFH, 'room-bookshelf', 'left', 0.2),
      against(R_WFH, 'room-bookshelf', 'left', 1.05),
      hang(R_WFH, 'room-window-wide', 'right', 1.7, 0.9),
      hang(R_WFH, 'room-curtain', 'right', 1.7, 0.3, '#dfe6ee'),
      place('room-rug-rect', [-1.0, 0, 2.6], 0, '#8a9bb0'),
      place('fur-armchair-green', [-1.45, 0, 2.55], facing(1, -1)),
      place('room-sidetable-round', [-0.7, 0, 2.95]),
      place('room-floorlamp', [-1.85, 0, 1.75]),
      place('room-purifier', [1.8, 0, 2.85]),
      place('deco-plant-monstera', [1.75, 0, 0.75]),
      hang(R_WFH, 'fur-door-white', 'front', 1.1, 0),
    ],
  },
  {
    id: 'setup-student',
    room: R_STUDENT,
    title: 'Student Condo 3×4',
    creator: 'ทีม JATTOE (ตัวอย่าง)',
    style: 'Student',
    description: 'คอนโดนักศึกษาขนาดจริง 3×4 เมตร มีครบ เตียง โต๊ะ ตู้เสื้อผ้า ตู้เย็นเล็ก แอร์ ในงบประหยัด',
    baseLikes: 152,
    createdAt: Date.UTC(2026, 10, 1),
    items: [
      against(R_STUDENT, 'room-bed-single', 'back', -0.98, '#9fb7d4'),
      hang(R_STUDENT, 'room-poster-wide', 'back', -0.98, 1.25, '#22c55e'),
      hang(R_STUDENT, 'room-window', 'back', 0.85, 0.9),
      hang(R_STUDENT, 'fur-aircon', 'left', 0.5, 2.15),
      ...deskAt(R_STUDENT, 'right', 0.35, [
        place('desk-white-100', [0, 0, 0]),
        place('mon-24', [0, T, -0.15]),
        place('kb-full', [-0.1, T, 0.12]),
        place('mouse-white', [0.28, T + 0.003, 0.12]),
        place('pad-m', [0.28, T, 0.12]),
        place('deco-lamp', [0.4, T, -0.15]),
        place('spk-mini', [-0.4, T, -0.15]),
        place('chair-basic', [0, 0, 0.6], Math.PI),
        place('room-trash', [0.65, 0, 0]),
      ]),
      hang(R_STUDENT, 'room-wallshelf', 'right', 0.35, 1.4),
      against(R_STUDENT, 'room-minifridge', 'right', 1.35),
      against(R_STUDENT, 'fur-wardrobe-white', 'left', 2.0),
      against(R_STUDENT, 'fur-clothesrack', 'front', -1.0),
      against(R_STUDENT, 'fur-shoerack', 'front', 0.05),
      hang(R_STUDENT, 'fur-door-white', 'front', 0.95, 0),
      place('room-rug-gaming', [0.35, 0, 2.0], 0, '#c9b79c'),
      place('fur-standfan', [0.95, 0, 2.6], facing(-1, -1)),
    ],
  },
  {
    id: 'setup-creator',
    room: R_CREATOR,
    title: 'Creator Streaming Room',
    creator: 'ทีม JATTOE (ตัวอย่าง)',
    style: 'Creator',
    description: 'ห้องสตรีม/พอดแคสต์ ผนังซับเสียง ไมค์ ลำโพงสตูดิโอ ไฟวงแหวน และโซฟารับแขก',
    baseLikes: 61,
    createdAt: Date.UTC(2026, 10, 12),
    items: [
      ...deskAt(R_CREATOR, 'back', 0, [
        place('desk-black-140', [0, 0, 0]),
        place('mon-27-white', [0, T, -0.2]),
        place('spk-studio', [-0.55, T, -0.18], 0.2),
        place('spk-studio', [0.55, T, -0.18], -0.2),
        place('pad-xl', [0, T, 0.12], 0, '#2a1f4a'),
        place('kb-75-white', [-0.08, T + 0.004, 0.14]),
        place('mouse-light', [0.25, T + 0.004, 0.14]),
        place('mic-podcast', [-0.36, T, 0.1]),
        place('acc-streamdeck', [0.42, T, 0.12]),
        place('acc-ringlight', [0.33, T, -0.25]),
        place('case-white', [0.88, 0, 0.1]),
        place('chair-gaming', [0, 0, 0.78], Math.PI, '#2b2d35'),
      ]),
      hang(R_CREATOR, 'room-ledstrip', 'back', 0, 2.7, '#ec4899'),
      hang(R_CREATOR, 'room-acoustic-purple', 'back', -1.4, 1.1),
      hang(R_CREATOR, 'room-acoustic-purple', 'back', 1.4, 1.1),
      hang(R_CREATOR, 'room-neon', 'left', 1.5, 1.45),
      place('room-plant-big', [-1.95, 0, -0.25]),
      against(R_CREATOR, 'room-bookshelf-black', 'right', 1.1),
      against(R_CREATOR, 'room-sofa-gray', 'front', 0, '#5b3c8a'),
      place('room-rug-round', [0, 0, 2.4], 0, '#5b3c8a'),
      place('fur-coffeetable-white', [0, 0, 2.35]),
      place('fur-ceilinglamp', [0, R_CREATOR.h - 0.6, 2.35]),
      place('room-floorlamp', [2.0, 0, 3.3]),
      hang(R_CREATOR, 'fur-door', 'left', 3.0, 0, '#2b2d35'),
    ],
  },
  {
    id: 'setup-cozy-wood',
    room: R_COZY,
    title: 'Cozy Wood & Plants',
    creator: 'ทีม JATTOE (ตัวอย่าง)',
    style: 'Cozy',
    description: 'ห้องโทนไม้อบอุ่น ต้นไม้เต็มห้อง เตียงคิง มุมอาร์มแชร์อ่านหนังสือ และโต๊ะไม้ยางพาราริมผนัง',
    baseLikes: 117,
    createdAt: Date.UTC(2026, 10, 20),
    items: [
      ...deskAt(R_COZY, 'left', 0.75, [
        place('desk-rubberwood-160', [0, 0, 0]),
        place('deco-stand', [0, T, -0.15]),
        place('mon-27', [0, T + 0.09, -0.15]),
        place('kb-retro', [-0.06, T, 0.12]),
        place('mouse-white', [0.24, T, 0.12]),
        place('pad-cork', [0.1, T, 0.12]),
        place('spk-wood', [-0.5, T, -0.15], 0.2),
        place('spk-wood', [0.5, T, -0.15], -0.2),
        place('deco-lamp', [-0.66, T, 0.05]),
        place('deco-mug', [0.62, T, 0.1]),
        place('deco-succulent', [0.68, T, -0.18]),
        place('chair-wood', [0, 0, 0.62], Math.PI),
      ]),
      hang(R_COZY, 'room-wallshelf', 'left', 0.75, 1.45),
      hang(R_COZY, 'room-window', 'back', -0.45, 0.85),
      hang(R_COZY, 'room-curtain', 'back', -0.45, 0.3, '#e9dcc8'),
      place('room-plant-big', [-1.9, 0, -0.3]),
      against(R_COZY, 'room-bookshelf', 'back', 1.2),
      hang(R_COZY, 'room-clock-wood', 'back', 1.2, 1.95),
      place('deco-plant-tall', [1.95, 0, -0.35]),
      against(R_COZY, 'fur-bed-king', 'right', 2.25),
      against(R_COZY, 'room-sidetable', 'right', 0.92),
      place('deco-plant', [1.95, 0.55, 0.92]),
      hang(R_COZY, 'room-art-set', 'right', 2.25, 1.2, '#7a9e7e'),
      place('room-rug-rect', [-0.7, 0, 2.3], 0, '#c9b79c'),
      place('fur-armchair-green', [-1.45, 0, 2.7], facing(1, -1)),
      place('room-floorlamp', [-1.95, 0, 1.95]),
      place('deco-plant-monstera', [-0.55, 0, 3.15]),
      hang(R_COZY, 'fur-door', 'front', 0.6, 0),
    ],
  },
  {
    id: 'setup-loft',
    room: R_LOFT,
    title: 'Open Loft 7×6',
    creator: 'ทีม JATTOE (ตัวอย่าง)',
    style: 'Loft',
    description: 'ลอฟต์เพดานสูง รวมมุมทำงาน มุมนั่งเล่นดูทีวี และมุมนอนไว้ในห้องเดียว ผนังกระจกเต็มบาน',
    baseLikes: 89,
    createdAt: Date.UTC(2026, 10, 26),
    items: [
      // workspace
      ...deskAt(R_LOFT, 'back', -2.0, [
        place('desk-walnut-150', [0, 0, 0]),
        place('mon-32-4k', [0, T, -0.2]),
        place('deco-lightbar', [0, T + 0.52, -0.21]),
        place('pad-leather', [0, T, 0.12]),
        place('kb-65-alu', [-0.06, T + 0.004, 0.14]),
        place('mouse-light', [0.26, T + 0.004, 0.14]),
        place('spk-studio-white', [-0.56, T, -0.18], 0.2),
        place('spk-studio-white', [0.56, T, -0.18], -0.2),
        place('deco-plant', [0.62, T, 0.15]),
        place('case-hyte', [0.95, 0, 0.05]),
        place('chair-ergo-pro', [0, 0, 0.78], Math.PI),
      ]),
      place('fur-ceilinglamp', [-2.0, R_LOFT.h - 0.6, 0.4]),
      against(R_LOFT, 'room-bookshelf-black', 'left', 0.9),
      // living
      against(R_LOFT, 'fur-tvstand', 'back', 1.8),
      hang(R_LOFT, 'room-tv-55', 'back', 1.8, 0.95),
      place('acc-console-white', [2.35, 0.48, -0.32]),
      place('room-rug-rect', [1.8, 0, 2.2], 0, '#c9b79c'),
      place('fur-coffeetable', [1.8, 0, 2.0]),
      place('room-sofa-gray', [1.8, 0, 3.15], Math.PI),
      place('fur-armchair', [3.0, 0, 2.0], -Math.PI / 2),
      place('room-floorlamp', [3.15, 0, 3.4]),
      place('fur-ceilinglamp', [1.8, R_LOFT.h - 0.6, 2.0]),
      hang(R_LOFT, 'room-window-full', 'right', 1.9, 0.03),
      place('room-plant-big', [3.1, 0, -0.25]),
      // sleeping
      against(R_LOFT, 'fur-bed-king', 'left', 3.8, '#c9b79c'),
      against(R_LOFT, 'room-nightstand', 'left', 2.55, '#2b2d35'),
      hang(R_LOFT, 'room-art-set', 'left', 3.8, 1.3, '#2b2d35'),
      place('room-plant-big', [-3.1, 0, 1.85]),
      against(R_LOFT, 'fur-wardrobe-black', 'front', -1.4),
      against(R_LOFT, 'fur-shoerack', 'front', 0.85, '#2b2d35'),
      hang(R_LOFT, 'fur-door', 'front', 2.0, 0, '#2b2d35'),
      hang(R_LOFT, 'fur-aircon', 'back', -2.0, 2.8),
    ],
  },
  {
    id: 'setup-master-suite',
    room: R_MASTER,
    title: 'Master Bedroom 6×5.5',
    creator: 'ทีม JATTOE (ตัวอย่าง)',
    style: 'Cozy',
    description: 'ห้องนอนใหญ่ เตียงคิงนอนดูทีวี 55 นิ้ว มุมทำงานริมหน้าต่าง โต๊ะเครื่องแป้ง ตู้เสื้อผ้า และมุมอาร์มแชร์',
    baseLikes: 164,
    createdAt: Date.UTC(2026, 11, 6),
    items: [
      // bed on the right wall, facing the TV wall
      against(R_MASTER, 'fur-bed-king', 'right', 1.6, '#d8cbb8'),
      against(R_MASTER, 'room-nightstand', 'right', 0.35, '#b08358'),
      against(R_MASTER, 'room-nightstand', 'right', 2.85, '#b08358'),
      place('deco-lamp', [2.79, 0.5, 0.35]),
      place('deco-lamp', [2.79, 0.5, 2.85]),
      hang(R_MASTER, 'room-art-set', 'right', 1.6, 1.35, '#b08358'),
      place('fur-ceilinglamp', [1.8, R_MASTER.h - 0.6, 1.6]),
      place('room-rug-shaggy', [-0.05, 0, 1.6], Math.PI / 2),
      // TV wall
      against(R_MASTER, 'fur-tvstand', 'left', 1.6),
      hang(R_MASTER, 'room-tv-55', 'left', 1.6, 0.95),
      place('acc-console-white', [-2.8, 0.48, 2.1], Math.PI / 2),
      place('deco-plant-monstera', [-2.65, 0, 2.85]),
      // work corner + window
      ...deskAt(R_MASTER, 'back', -1.4, [
        place('desk-walnut-150', [0, 0, 0]),
        place('mon-27-oled', [0, T, -0.18]),
        place('pad-leather', [0, T, 0.12]),
        place('kb-75-alu', [-0.06, T + 0.004, 0.14]),
        place('mouse-light', [0.26, T + 0.004, 0.14]),
        place('deco-lamp-black', [-0.6, T, -0.15]),
        place('deco-plant', [0.62, T, -0.15]),
        place('deco-mug', [0.55, T, 0.12]),
        place('chair-ergo-gray', [0, 0, 0.75], Math.PI),
      ]),
      hang(R_MASTER, 'fur-aircon', 'back', -1.4, 2.5),
      place('room-plant-big', [-2.65, 0, -0.3]),
      against(R_MASTER, 'fur-dresser-wood', 'back', 0.25),
      hang(R_MASTER, 'room-window-wide', 'back', 1.75, 0.9, '#e8e4dc'),
      hang(R_MASTER, 'room-curtain', 'back', 1.75, 0.3, '#ece6da'),
      // wardrobe, reading corner, door
      against(R_MASTER, 'fur-wardrobe-wood', 'left', 3.95),
      place('fur-armchair', [2.25, 0, 4.25], facing(-1, -1)),
      place('room-sidetable-round', [1.55, 0, 4.55]),
      place('room-floorlamp', [2.75, 0, 3.3]),
      hang(R_MASTER, 'fur-door-white', 'front', -0.3, 0),
    ],
  },
  {
    id: 'setup-gamer-suite',
    room: R_GSUITE,
    title: 'Gamer Suite 6×6',
    creator: 'ทีม JATTOE (ตัวอย่าง)',
    style: 'Gaming',
    description: 'ห้องเกมเมอร์ขนาดใหญ่ จอ Super Ultrawide 49 นิ้ว โซน PS/ทีวี 55 นิ้วกับโซฟา เตียงควีน และตู้เย็นมินิ',
    baseLikes: 187,
    createdAt: Date.UTC(2026, 11, 9),
    items: [
      // battle station
      ...deskAt(R_GSUITE, 'back', -1.5, [
        place('desk-gaming-180', [0, 0, 0]),
        place('mon-49-suw', [0, T, -0.2]),
        place('deco-lightbar-rgb', [0, T + 0.53, -0.22]),
        place('pad-rgb', [0, T, 0.12]),
        place('kb-he', [-0.08, T + 0.005, 0.14]),
        place('mouse-pro', [0.3, T + 0.005, 0.14]),
        place('acc-headstand', [-0.75, T, -0.1]),
        place('acc-streamdeck', [0.55, T, 0.12]),
        place('spk-pc-rgb', [0.75, T, -0.22]),
        place('case-full', [1.1, 0, 0.05]),
        place('chair-gaming-red', [0, 0, 0.82], Math.PI),
      ]),
      place('room-rug-gaming', [-1.5, 0, 1.0]),
      hang(R_GSUITE, 'room-ledstrip-purple', 'back', -1.5, 2.9),
      hang(R_GSUITE, 'room-acoustic-purple', 'back', -2.55, 1.15),
      hang(R_GSUITE, 'room-neon-blue', 'back', -1.5, 1.7),
      hang(R_GSUITE, 'fur-aircon', 'back', 1.5, 2.55),
      place('room-floorlamp-rgb', [-2.75, 0, -0.35], 0, '#22d3ee'),
      // bed on the right wall
      against(R_GSUITE, 'room-bed-queen', 'right', 1.0, '#2b2d35'),
      against(R_GSUITE, 'room-nightstand', 'right', -0.15, '#2b2d35'),
      hang(R_GSUITE, 'room-poster-wide', 'right', 1.0, 1.35, '#8b5cf6'),
      // console lounge on the left wall
      against(R_GSUITE, 'fur-tvstand-black', 'left', 3.4),
      hang(R_GSUITE, 'room-tv-55', 'left', 3.4, 0.95),
      place('acc-console-white', [-2.75, 0.45, 3.0], Math.PI / 2),
      place('room-rug-rect', [-0.9, 0, 3.4], Math.PI / 2, '#2a1f4a'),
      place('fur-coffeetable', [-1.0, 0, 3.4], Math.PI / 2, '#2b2d35'),
      place('room-sofa-gray', [0.6, 0, 3.4], -Math.PI / 2, '#3a3f4b'),
      place('room-beanbag', [-1.9, 0, 4.4], -Math.PI / 2),
      place('fur-ceilinglamp', [-0.6, R_GSUITE.h - 0.6, 3.4]),
      against(R_GSUITE, 'room-minifridge-black', 'front', 1.6),
      against(R_GSUITE, 'fur-wardrobe-black', 'back', 1.6),
      place('room-floorlamp-rgb', [2.75, 0, 5.1]),
      hang(R_GSUITE, 'fur-door', 'right', 4.4, 0, '#2b2d35'),
    ],
  },
  {
    id: 'setup-pastel',
    room: R_PASTEL,
    title: 'Pastel Dream Room',
    creator: 'ทีม JATTOE (ตัวอย่าง)',
    style: 'Cozy',
    description: 'ห้องโทนพาสเทลชมพู โต๊ะ คีย์บอร์ด หูฟังชมพูทั้งเซ็ต โต๊ะเครื่องแป้ง และเตียงควีน',
    baseLikes: 143,
    createdAt: Date.UTC(2026, 11, 3),
    items: [
      ...deskAt(R_PASTEL, 'back', 0.6, [
        place('desk-pink-120', [0, 0, 0]),
        place('mon-27-pink', [0, T, -0.18]),
        place('pad-pink', [0, T, 0.12]),
        place('kb-tkl-pink', [-0.06, T + 0.004, 0.14]),
        place('mouse-pink', [0.26, T + 0.004, 0.14]),
        place('hp-pink-cat', [-0.48, T, 0.0]),
        place('mic-pink', [0.46, T, -0.12]),
        place('deco-funko', [-0.45, T, -0.2]),
        place('deco-succulent', [0.5, T, 0.15]),
        place('chair-pink', [0, 0, 0.6], Math.PI),
      ]),
      hang(R_PASTEL, 'room-neon-pink', 'back', 0.6, 1.55),
      hang(R_PASTEL, 'room-window', 'back', -1.0, 0.9),
      hang(R_PASTEL, 'room-curtain', 'back', -1.0, 0.3, '#f4c6d4'),
      place('deco-plant-tall', [1.65, 0, -0.35]),
      against(R_PASTEL, 'room-bed-queen', 'left', 2.2, '#f4c6d4'),
      against(R_PASTEL, 'room-nightstand', 'left', 0.85),
      hang(R_PASTEL, 'room-art-set', 'left', 2.2, 1.25, '#f4c6d4'),
      against(R_PASTEL, 'fur-dresser', 'right', 2.4),
      against(R_PASTEL, 'fur-wardrobe-white', 'right', 0.85),
      place('room-rug-round', [0.4, 0, 2.5], 0, '#f6d5de'),
      place('room-beanbag', [0.9, 0, 2.8], facing(-1, -1), '#f4b6c8'),
      hang(R_PASTEL, 'fur-mirror', 'front', -0.2, 0.25, '#f4c6d4'),
      hang(R_PASTEL, 'fur-door-white', 'front', -1.3, 0),
    ],
  },
]
