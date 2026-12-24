import { create } from 'zustand'

/** 3D picture quality chosen by the visitor. `auto` starts high and steps down on slow devices. */
export type Quality = 'auto' | 'high' | 'low'
/** Finishing effects: 2 = full, 1 = lighter (phones, slower devices), 0 = off (very slow devices). */
export type FxTier = 0 | 1 | 2

const KEY = 'jattoe:quality'
const firstTier = (): FxTier => (typeof window !== 'undefined' && (window.innerWidth < 768 || (navigator.hardwareConcurrency || 8) <= 4) ? 1 : 2)

function saved(): Quality {
  try {
    const v = localStorage.getItem(KEY)
    return v === 'high' || v === 'low' ? v : 'auto'
  } catch {
    return 'auto'
  }
}

interface QualityState {
  mode: Quality
  /** Level `auto` is at now; only goes down during a visit. */
  auto: FxTier
  setMode: (mode: Quality) => void
  stepDown: () => void
}

export const useQuality = create<QualityState>()((set) => ({
  mode: saved(),
  auto: firstTier(),
  setMode: (mode) => {
    try {
      localStorage.setItem(KEY, mode)
    } catch {
      /* private mode: the choice lasts for this visit */
    }
    set({ mode, auto: firstTier() })
  },
  stepDown: () => set((s) => ({ auto: Math.max(0, s.auto - 1) as FxTier })),
}))

export const fxTier = (s: QualityState): FxTier => (s.mode === 'low' ? 0 : s.mode === 'high' ? 2 : s.auto)
/** Light rendering: no finishing effects, plain surfaces, normal pixel density. */
export const isLow = (s: QualityState) => fxTier(s) === 0
