import { create } from 'zustand'
import type { RoomSettings, SceneItem } from '../types'

/** A whole setup waiting to be photographed in 3D for a card preview. */
export interface ShotJob {
  key: string
  items: SceneItem[]
  room?: RoomSettings
}

interface ShotState {
  map: Record<string, string>
  queue: ShotJob[]
  /** Set when WebGL is unavailable: cards keep the flat 2D plan. */
  failed: boolean
  request: (job: ShotJob) => void
  done: (key: string, url: string | null) => void
  fail: () => void
}

const attempts = new Map<string, number>()

export const useSetupShots = create<ShotState>()((set, get) => ({
  map: {},
  queue: [],
  failed: false,
  request: (job) => {
    const s = get()
    if (s.failed || s.map[job.key] || s.queue.some((j) => j.key === job.key)) return
    set({ queue: [...s.queue, job] })
  },
  done: (key, url) =>
    set((s) => {
      const job = s.queue.find((j) => j.key === key)
      const rest = s.queue.filter((j) => j.key !== key)
      if (url) return { map: { ...s.map, [key]: url }, queue: rest }
      // Blank shot (GPU busy / context lost): try again later, up to 3 times.
      const tries = (attempts.get(key) ?? 0) + 1
      attempts.set(key, tries)
      return { queue: job && tries < 3 ? [...rest, job] : rest }
    }),
  fail: () => set({ failed: true, queue: [] }),
}))

/** Cheap content key: changes whenever an item moves, turns, resizes or recolours. */
export function shotKey(items: SceneItem[], room?: RoomSettings) {
  let h = 0
  const add = (v: string) => {
    for (let i = 0; i < v.length; i++) h = (h * 31 + v.charCodeAt(i)) | 0
  }
  for (const i of items) add(`${i.kind}${i.color}${i.size.w},${i.size.h},${i.size.d}${i.position.map((n) => n.toFixed(2))}${i.rotation[1].toFixed(2)}${i.scale}`)
  if (room?.enabled) add(JSON.stringify(room))
  return `${items.length}:${(h >>> 0).toString(36)}`
}
