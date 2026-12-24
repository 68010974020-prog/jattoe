import { tr } from '../i18n'
import type { Category, Product } from '../types'
import { uid } from '../lib/items'
import { delay, read, write } from './storage'

/** Personal equipment library. Supabase later: table `custom_equipment` + Storage bucket for images. */
const KEY = 'customEquipment' // Record<ownerId, Product[]>

export interface CustomInput {
  name: string
  category: Category
  price: number
  w: number
  h: number
  d: number
  color: string
  image?: string
}

export const customEquipmentService = {
  async list(ownerId: string): Promise<Product[]> {
    await delay(80)
    return read<Record<string, Product[]>>(KEY, {})[ownerId] ?? []
  },

  async add(ownerId: string, input: CustomInput): Promise<Product> {
    await delay()
    if (!input.name.trim()) throw new Error(tr('กรุณาตั้งชื่ออุปกรณ์'))
    if (!(input.price >= 0)) throw new Error(tr('ราคาต้องเป็นตัวเลขตั้งแต่ 0 ขึ้นไป'))
    for (const [k, v] of [[tr('กว้าง'), input.w], [tr('สูง'), input.h], [tr('ลึก'), input.d]] as const)
      if (!(v > 0 && v <= 500)) throw new Error(tr('ขนาด{0}ต้องอยู่ระหว่าง 0.1–500 ซม.', k))
    const p: Product = {
      id: uid('custom'),
      name: input.name.trim().slice(0, 60),
      category: input.category,
      kind: 'box',
      price: input.price,
      size: { w: input.w, h: input.h, d: input.d },
      color: input.color,
      image: input.image,
      custom: true,
    }
    const map = read<Record<string, Product[]>>(KEY, {})
    map[ownerId] = [p, ...(map[ownerId] ?? [])]
    write(KEY, map)
    return p
  },

  async remove(ownerId: string, id: string): Promise<void> {
    await delay(80)
    const map = read<Record<string, Product[]>>(KEY, {})
    map[ownerId] = (map[ownerId] ?? []).filter((p) => p.id !== id)
    write(KEY, map)
  },
}
