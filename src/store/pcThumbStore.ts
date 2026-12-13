import { create } from 'zustand'

/** Rendered 3D pictures of PC parts (data URLs by part id), kept for this page session. */
interface PcThumbState {
  map: Record<string, string>
  set: (id: string, url: string) => void
}

export const usePcThumbs = create<PcThumbState>()((set) => ({
  map: {},
  set: (id, url) => set((s) => ({ map: { ...s.map, [id]: url } })),
}))
