import { create } from 'zustand'
import { persist } from 'zustand/middleware'
import type { PcSlot } from '../data/pcParts'
import { EMPTY_BUILD, type PcBuild } from '../lib/pcBuild'

interface PcBuildState {
  build: PcBuild
  setPart: (slot: Exclude<PcSlot, 'storage'>, id: string | undefined) => void
  addDrive: (id: string) => void
  removeDrive: (index: number) => void
  load: (b: PcBuild) => void
  clear: () => void
  /** The computer in the room designer being edited (its scene item uid), if any. */
  editUid: string | null
  setEditUid: (uid: string | null) => void
}

export const MAX_DRIVES = 4

export const usePcBuild = create<PcBuildState>()(
  persist(
    (set) => ({
      build: EMPTY_BUILD,
      setPart: (slot, id) => set((s) => ({ build: { ...s.build, [slot]: id } })),
      addDrive: (id) => set((s) => ({ build: { ...s.build, storage: [...s.build.storage, id].slice(0, MAX_DRIVES) } })),
      removeDrive: (index) => set((s) => ({ build: { ...s.build, storage: s.build.storage.filter((_, i) => i !== index) } })),
      load: (b) => set({ build: { ...b, storage: [...b.storage] } }),
      clear: () => set({ build: EMPTY_BUILD }),
      editUid: null,
      setEditUid: (uid) => set({ editUid: uid }),
    }),
    { name: 'jatto:pcbuild', version: 1 },
  ),
)
