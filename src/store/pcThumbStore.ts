import { create } from 'zustand'
import type { AnyPart, PcSlot } from '../data/pcParts'
import type { PcBuild } from '../lib/pcBuild'

/** One part, or a whole build (pictures of whole builds are kept under `build:<key>`). */
export type ThumbJob = { slot: PcSlot; part: AnyPart } | { key: string; build: PcBuild }
export const jobKey = (j: ThumbJob) => ('part' in j ? j.part.id : `build:${j.key}`)

/** Rendered 3D pictures of PC parts (data URLs by part id), kept for this page session. */
interface PcThumbState {
  map: Record<string, string>
  set: (id: string, url: string) => void
}

export const usePcThumbs = create<PcThumbState>()((set) => ({
  map: {},
  set: (id, url) => set((s) => ({ map: { ...s.map, [id]: url } })),
}))
