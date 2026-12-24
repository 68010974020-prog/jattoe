import { tr } from '../i18n'
import { create } from 'zustand'
import type { User } from '../types'
import { authService } from '../services/authService'
import { designService, GUEST_ID } from '../services/designService'

interface AuthState {
  user: User | null
  login: (email: string, password: string) => Promise<User>
  register: (email: string, password: string, name: string) => Promise<User>
  logout: () => Promise<void>
  update: (patch: Partial<Pick<User, 'displayName' | 'bio' | 'avatarColor'>>) => Promise<void>
}

export const useAuth = create<AuthState>()((set, get) => ({
  user: authService.currentUser(),
  login: async (email, password) => {
    const user = await authService.login(email, password)
    await designService.claimGuest(user.id)
    set({ user })
    return user
  },
  register: async (email, password, name) => {
    const user = await authService.register(email, password, name)
    await designService.claimGuest(user.id)
    set({ user })
    return user
  },
  logout: async () => {
    await authService.logout()
    set({ user: null })
  },
  update: async (patch) => {
    const u = get().user
    if (!u) throw new Error(tr('กรุณาเข้าสู่ระบบ'))
    set({ user: await authService.updateProfile(u.id, patch) })
  },
}))

/** Id used for data owned by the current visitor (account id, or "guest"). */
export const useActorId = () => useAuth((s) => s.user?.id ?? GUEST_ID)
