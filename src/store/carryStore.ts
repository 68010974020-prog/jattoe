import { create } from 'zustand'
import type { Product } from '../types'

/**
 * A product being dragged out of the catalog into the 3D room ("pick up and place").
 * The catalog starts it; the scene spawns the item under the pointer and moves it
 * until release.
 */
interface CarryState {
  product: Product | null
  x: number
  y: number
  /** Set by the scene once the item exists in the room (the cursor ghost then hides). */
  placedUid: string | null
  start: (p: Product, x: number, y: number) => void
  move: (x: number, y: number) => void
  end: () => void
}

export const useCarry = create<CarryState>()((set) => ({
  product: null,
  x: 0,
  y: 0,
  placedUid: null,
  start: (product, x, y) => {
    document.documentElement.classList.add('carrying')
    set({ product, x, y, placedUid: null })
  },
  move: (x, y) => set({ x, y }),
  end: () => {
    document.documentElement.classList.remove('carrying')
    set({ product: null, placedUid: null })
  },
}))
