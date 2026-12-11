import { create } from 'zustand'
import type { Product } from '../types'

/** Rendered 3D thumbnails (data URLs), kept in memory for this page session. */
interface ThumbState {
  map: Record<string, string>
  set: (key: string, url: string) => void
}

export const useThumbs = create<ThumbState>()((set) => ({
  map: {},
  set: (key, url) => set((s) => ({ map: { ...s.map, [key]: url } })),
}))

export const thumbKey = (p: Pick<Product, 'kind' | 'size' | 'color'>) =>
  `${p.kind}|${p.size.w}x${p.size.h}x${p.size.d}|${p.color.toLowerCase()}`
