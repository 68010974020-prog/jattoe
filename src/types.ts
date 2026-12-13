import type { PcBuild } from './lib/pcBuild'

export type Category =
  | 'desk'
  | 'monitor'
  | 'keyboard'
  | 'mouse'
  | 'mousepad'
  | 'pccase'
  | 'speaker'
  | 'microphone'
  | 'headphone'
  | 'chair'
  | 'decoration'
  | 'accessory'
  | 'furniture'
  | 'room'

/** How an item is drawn in 3D (built from primitive geometry). */
export type ModelKind =
  | 'desk'
  | 'deskLShape'
  | 'monitor'
  | 'monitorUltrawide'
  | 'keyboard'
  | 'mouse'
  | 'mousepad'
  | 'pccase'
  | 'speaker'
  | 'microphone'
  | 'headphone'
  | 'chair'
  | 'plant'
  | 'lamp'
  | 'laptop'
  | 'mug'
  | 'books'
  | 'soundbar'
  | 'lightbar'
  | 'riser'
  | 'box'
  | 'rug'
  | 'bed'
  | 'bookshelf'
  | 'wallshelf'
  | 'poster'
  | 'window'
  | 'clock'
  | 'curtain'
  | 'sofa'
  | 'beanbag'
  | 'floorlamp'
  | 'ledstrip'
  | 'sidetable'
  | 'neonsign'
  | 'webcam'
  | 'gamepad'
  | 'console'
  | 'tablet'
  | 'phone'
  | 'macropad'
  | 'headstand'
  | 'deskfan'
  | 'pencup'
  | 'frame'
  | 'printer'
  | 'figure'
  | 'aquarium'
  | 'amp'
  | 'ringlight'
  | 'drawer'
  | 'footrest'
  | 'minifridge'
  | 'trashbin'
  | 'airpurifier'
  | 'tv'
  | 'pegboard'
  | 'acoustic'
  | 'whiteboard'
  | 'wardrobe'
  | 'door'
  | 'dresser'
  | 'mirror'
  | 'coffeetable'
  | 'tvstand'
  | 'aircon'
  | 'armchair'
  | 'clothesrack'
  | 'standfan'
  | 'shoerack'
  | 'ceilinglamp'

/** Size in centimetres: width (X), height (Y), depth (Z). */
export interface Size {
  w: number
  h: number
  d: number
}

export interface Product {
  id: string
  name: string
  category: Category
  kind: ModelKind
  price: number
  size: Size
  color: string
  description?: string
  image?: string
  /** Keyword for finding a matching real product in online shops (Shopee / Lazada search). */
  shop?: string
  /** true for user-made custom equipment */
  custom?: boolean
  /** A computer made in the PC Builder: the parts inside this case. */
  pcBuild?: PcBuild
}

export type Vec3 = [number, number, number]

/** An item placed in the designer scene. Position is in metres, origin at the item's bottom centre. */
export interface SceneItem {
  uid: string
  productId: string
  name: string
  category: Category
  kind: ModelKind
  price: number
  qty: number
  size: Size
  color: string
  position: Vec3
  rotation: Vec3
  scale: Vec3
  custom?: boolean
  /** A computer made in the PC Builder: the parts inside this case (shown in 3D). */
  pcBuild?: PcBuild
  /** Picture on a screen (wallpaper) or poster: a preset id (`art:<id>`) or a data URL. */
  image?: string
}

export type FloorStyle = 'wood' | 'darkwood' | 'tile' | 'carpet' | 'concrete'
export type LightPreset = 'day' | 'night' | 'gaming'

/** The room around the desk. Sizes in metres; the back wall sits at z = ROOM_BACK. */
export interface RoomSettings {
  enabled: boolean
  w: number
  d: number
  h: number
  wallColor: string
  floor: FloorStyle
  floorColor: string
  light: LightPreset
  /** Show every wall (otherwise walls facing the camera are hidden so the room stays visible). */
  showAllWalls: boolean
}

export interface Design {
  id: string
  ownerId: string
  name: string
  items: SceneItem[]
  room?: RoomSettings
  total: number
  budget?: number
  createdAt: number
  updatedAt: number
}

export interface User {
  id: string
  email: string
  displayName: string
  bio: string
  avatarColor: string
  createdAt: number
}

export interface Comment {
  id: string
  setupId: string
  authorId: string
  authorName: string
  text: string
  createdAt: number
}

export type SetupStyle = 'Gaming' | 'Minimal' | 'Work From Home' | 'Student' | 'Creator' | 'Cozy' | 'Loft'

export interface CommunitySetup {
  id: string
  title: string
  creator: string
  creatorId?: string
  style: SetupStyle
  description: string
  items: SceneItem[]
  room?: RoomSettings
  baseLikes: number
  createdAt: number
}
