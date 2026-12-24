import { tr } from '../i18n'
import { create } from 'zustand'
import { createJSONStorage, persist } from 'zustand/middleware'
import { toast } from './toastStore'
import type { Product, RoomSettings, SceneItem } from '../types'
import { SAMPLE_DESIGN } from '../data/setups'
import { cloneItems, itemFromProduct } from '../lib/items'
import { DEFAULT_ROOM, refitToRoom } from '../lib/room'

export type GizmoMode = 'translate' | 'rotate' | 'scale'

const HISTORY_LIMIT = 80

interface DesignerState {
  items: SceneItem[]
  room: RoomSettings
  selectedId: string | null
  past: SceneItem[][]
  future: SceneItem[][]
  /** id + name of the saved design currently open (null = unsaved) */
  designId: string | null
  designName: string
  budget: number
  gizmo: GizmoMode
  dirty: boolean
  /** Right panel tab when nothing is selected. */
  sideTab: 'summary' | 'room'
  setSideTab: (t: 'summary' | 'room') => void

  select: (id: string | null) => void
  setGizmo: (m: GizmoMode) => void
  /** Push the current items to history; call once before a continuous change (drag). */
  checkpoint: () => void
  addProduct: (p: Product) => SceneItem
  updateItem: (id: string, patch: Partial<SceneItem>, record?: boolean) => void
  removeItem: (id: string) => void
  duplicateItem: (id: string) => void
  undo: () => void
  redo: () => void
  reset: () => void
  clearAll: () => void
  loadItems: (items: SceneItem[], meta?: { designId?: string | null; designName?: string; budget?: number; room?: RoomSettings }) => void
  setRoom: (patch: Partial<RoomSettings>) => void
  setDesignMeta: (meta: { designId?: string | null; designName?: string }) => void
  setBudget: (n: number) => void
  markSaved: () => void
}

// localStorage that tells the user when it is full instead of failing silently (work would be lost on reload).
let warnedFull = 0
const safeStorage = createJSONStorage(() => ({
  getItem: (k: string) => localStorage.getItem(k),
  removeItem: (k: string) => localStorage.removeItem(k),
  setItem: (k: string, v: string) => {
    try {
      localStorage.setItem(k, v)
    } catch {
      if (Date.now() - warnedFull > 15000) {
        warnedFull = Date.now()
        toast(tr('พื้นที่เก็บข้อมูลในเบราว์เซอร์เต็ม ห้องล่าสุดยังไม่ถูกบันทึก ลองลบรูปที่อัปโหลดเองหรือดีไซน์เก่าที่ไม่ใช้'), 'error')
      }
    }
  },
}))

const snapshot = (items: SceneItem[]) => items.map((i) => ({ ...i }))

export const useDesigner = create<DesignerState>()(
  persist(
    (set, get) => {
      const commit = (items: SceneItem[], extra: Partial<DesignerState> = {}) =>
        set((s) => ({
          past: [...s.past, snapshot(s.items)].slice(-HISTORY_LIMIT),
          future: [],
          items,
          dirty: true,
          ...extra,
        }))

      return {
        items: cloneItems(SAMPLE_DESIGN),
        room: { ...DEFAULT_ROOM },
        selectedId: null,
        past: [],
        future: [],
        designId: null,
        designName: tr('ดีไซน์ใหม่ของฉัน'),
        budget: 50000,
        gizmo: 'translate',
        dirty: false,
        sideTab: 'summary',
        setSideTab: (sideTab) => set({ sideTab }),

        select: (id) => set({ selectedId: id }),
        setGizmo: (gizmo) => set({ gizmo }),
        checkpoint: () =>
          set((s) => ({ past: [...s.past, snapshot(s.items)].slice(-HISTORY_LIMIT), future: [], dirty: true })),

        addProduct: (p) => {
          const item = itemFromProduct(p, get().items, undefined, get().room)
          commit([...get().items, item], { selectedId: item.uid })
          return item
        },

        updateItem: (id, patch, record = true) => {
          const items = get().items.map((i) => (i.uid === id ? { ...i, ...patch } : i))
          if (record) commit(items)
          else set({ items, dirty: true })
        },

        removeItem: (id) => {
          commit(
            get().items.filter((i) => i.uid !== id),
            { selectedId: get().selectedId === id ? null : get().selectedId },
          )
        },

        duplicateItem: (id) => {
          const src = get().items.find((i) => i.uid === id)
          if (!src) return
          const [copy] = cloneItems([src])
          copy.position = [src.position[0] + 0.08, src.position[1], src.position[2] + 0.08]
          commit([...get().items, copy], { selectedId: copy.uid })
        },

        undo: () =>
          set((s) => {
            if (!s.past.length) return s
            const prev = s.past[s.past.length - 1]
            return {
              past: s.past.slice(0, -1),
              future: [snapshot(s.items), ...s.future],
              items: prev,
              dirty: true,
              selectedId: prev.some((i) => i.uid === s.selectedId) ? s.selectedId : null,
            }
          }),

        redo: () =>
          set((s) => {
            if (!s.future.length) return s
            const next = s.future[0]
            return {
              past: [...s.past, snapshot(s.items)],
              future: s.future.slice(1),
              items: next,
              dirty: true,
              selectedId: next.some((i) => i.uid === s.selectedId) ? s.selectedId : null,
            }
          }),

        reset: () => commit(cloneItems(SAMPLE_DESIGN), { selectedId: null, room: { ...DEFAULT_ROOM } }),
        clearAll: () => commit([], { selectedId: null }),

        loadItems: (items, meta = {}) =>
          set((s) => ({
            items,
            // Keep history so a load / remix / share import can be undone.
            past: [...s.past, snapshot(s.items)].slice(-HISTORY_LIMIT),
            future: [],
            selectedId: null,
            dirty: false,
            designId: meta.designId !== undefined ? meta.designId : s.designId,
            designName: meta.designName ?? s.designName,
            budget: meta.budget ?? s.budget,
            room: meta.room ? { ...meta.room } : s.room,
          })),

        setRoom: (patch) =>
          set((s) => {
            const room = { ...s.room, ...patch }
            // Resizing the room carries wall items with their walls and keeps everything inside.
            return { room, items: refitToRoom(s.items, s.room, room), dirty: true }
          }),

        setDesignMeta: (meta) => set((s) => ({ designId: meta.designId !== undefined ? meta.designId : s.designId, designName: meta.designName ?? s.designName })),
        setBudget: (budget) => set({ budget: Math.max(0, isFinite(budget) ? budget : 0) }),
        markSaved: () => set({ dirty: false }),
      }
    },
    {
      name: 'jatto:workspace',
      version: 4,
      storage: safeStorage,
      // v1 workspaces had no room: give them the default room.
      // v3: the default room became bright; a room still on the old navy default gets the new one
      // (rooms the user recoloured are left alone).
      migrate: (persisted, version) => {
        const p = (persisted ?? {}) as Record<string, unknown>
        if (version < 2 && !p.room) p.room = { ...DEFAULT_ROOM }
        const r = p.room as Record<string, unknown> | undefined
        if (version < 3 && r && r.wallColor === '#2a3150' && r.floorColor === '#8a6446') {
          p.room = { ...r, wallColor: DEFAULT_ROOM.wallColor, floorColor: DEFAULT_ROOM.floorColor, light: DEFAULT_ROOM.light }
        }
        return p as never
      },
      partialize: (s) => ({
        items: s.items,
        room: s.room,
        designId: s.designId,
        designName: s.designName,
        budget: s.budget,
        dirty: s.dirty,
      }),
    },
  ),
)
