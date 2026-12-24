import { tr } from '../i18n'
import type { Design, RoomSettings, SceneItem } from '../types'
import { itemsTotal, sanitizeItems, uid } from '../lib/items'
import { sanitizeRoom } from '../lib/room'
import { delay, read, write } from './storage'

/** Saved designs. Supabase later: table `designs` (id, owner_id, name, items jsonb, total, ...). */
const KEY = 'designs'
export const GUEST_ID = 'guest'

const all = () => read<Design[]>(KEY, [])

export const designService = {
  async list(ownerId: string): Promise<Design[]> {
    await delay()
    return all()
      .filter((d) => d.ownerId === ownerId)
      .sort((a, b) => b.updatedAt - a.updatedAt)
  },

  async get(id: string): Promise<Design | null> {
    await delay(80)
    const d = all().find((x) => x.id === id)
    return d ? { ...d, items: sanitizeItems(d.items), room: sanitizeRoom(d.room) } : null
  },

  async save(input: { id?: string; ownerId: string; name: string; items: SceneItem[]; room?: RoomSettings; budget?: number }): Promise<Design> {
    await delay()
    const name = input.name.trim()
    if (!name) throw new Error(tr('กรุณาตั้งชื่อดีไซน์'))
    const designs = all()
    const now = Date.now()
    const existing = input.id ? designs.find((d) => d.id === input.id && d.ownerId === input.ownerId) : undefined
    const design: Design = {
      id: existing?.id ?? uid('design'),
      ownerId: input.ownerId,
      name: name.slice(0, 60),
      items: input.items,
      room: input.room,
      total: itemsTotal(input.items),
      budget: input.budget,
      createdAt: existing?.createdAt ?? now,
      updatedAt: now,
    }
    write(KEY, existing ? designs.map((d) => (d.id === design.id ? design : d)) : [...designs, design])
    return design
  },

  async rename(id: string, name: string): Promise<void> {
    await delay()
    if (!name.trim()) throw new Error(tr('ชื่อต้องไม่ว่าง'))
    write(KEY, all().map((d) => (d.id === id ? { ...d, name: name.trim().slice(0, 60), updatedAt: Date.now() } : d)))
  },

  async remove(id: string): Promise<void> {
    await delay()
    write(KEY, all().filter((d) => d.id !== id))
  },

  /** Move guest designs into a newly logged-in account. */
  async claimGuest(ownerId: string): Promise<number> {
    const designs = all()
    let n = 0
    const next = designs.map((d) => (d.ownerId === GUEST_ID ? (n++, { ...d, ownerId }) : d))
    if (n) write(KEY, next)
    return n
  },
}
