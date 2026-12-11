import { create } from 'zustand'

export type ToastKind = 'success' | 'error' | 'info'
interface Toast {
  id: number
  kind: ToastKind
  text: string
}

interface ToastState {
  toasts: Toast[]
  push: (text: string, kind?: ToastKind) => void
  dismiss: (id: number) => void
}

let n = 0
export const useToast = create<ToastState>()((set) => ({
  toasts: [],
  push: (text, kind = 'success') => {
    const id = ++n
    set((s) => ({ toasts: [...s.toasts, { id, kind, text }].slice(-4) }))
    setTimeout(() => set((s) => ({ toasts: s.toasts.filter((t) => t.id !== id) })), 3200)
  },
  dismiss: (id) => set((s) => ({ toasts: s.toasts.filter((t) => t.id !== id) })),
}))

export const toast = (text: string, kind?: ToastKind) => useToast.getState().push(text, kind)
