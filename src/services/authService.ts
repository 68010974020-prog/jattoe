import { tr } from '../i18n'
import type { User } from '../types'
import { uid } from '../lib/items'
import { delay, read, write, remove } from './storage'

/**
 * DEMO auth: accounts live only in this browser's localStorage. Passwords are hashed with
 * SHA-256 so they are not stored as plain text, but this is NOT real security.
 * Replace with Supabase Auth later (signUp / signInWithPassword / signOut / updateUser).
 */
interface StoredUser extends User {
  passwordHash: string
}

const USERS = 'users'
const SESSION = 'session'

async function hash(pw: string): Promise<string> {
  const data = new TextEncoder().encode('jatto-demo:' + pw)
  if (crypto?.subtle) {
    const buf = await crypto.subtle.digest('SHA-256', data)
    return Array.from(new Uint8Array(buf))
      .map((b) => b.toString(16).padStart(2, '0'))
      .join('')
  }
  // Fallback for non-secure contexts (e.g. LAN IP over http)
  let h = 0
  data.forEach((b) => (h = (h * 31 + b) | 0))
  return 'weak-' + h.toString(16)
}

const strip = ({ passwordHash: _ph, ...u }: StoredUser): User => u

/** Default avatar palette — shared with the colour picker in Profile. */
export const AVATAR_COLORS = ['#f26a1b', '#f5a524', '#22c55e', '#06b6d4', '#ec4899', '#ef4444', '#64748b', '#d4d4d4']
const COLORS = AVATAR_COLORS

export const authService = {
  async register(email: string, password: string, displayName: string): Promise<User> {
    await delay()
    email = email.trim().toLowerCase()
    if (!/^[^\s@]+@[^\s@]+\.[^\s@]+$/.test(email)) throw new Error(tr('รูปแบบอีเมลไม่ถูกต้อง'))
    if (password.length < 6) throw new Error(tr('รหัสผ่านต้องมีอย่างน้อย 6 ตัวอักษร'))
    if (!displayName.trim()) throw new Error(tr('กรุณากรอกชื่อที่แสดง'))
    const users = read<StoredUser[]>(USERS, [])
    if (users.some((u) => u.email === email)) throw new Error(tr('อีเมลนี้ถูกใช้สมัครแล้วในเบราว์เซอร์นี้'))
    const user: StoredUser = {
      id: uid('user'),
      email,
      displayName: displayName.trim().slice(0, 40),
      bio: '',
      avatarColor: COLORS[users.length % COLORS.length],
      createdAt: Date.now(),
      passwordHash: await hash(password),
    }
    write(USERS, [...users, user])
    write(SESSION, user.id)
    return strip(user)
  },

  async login(email: string, password: string): Promise<User> {
    await delay()
    email = email.trim().toLowerCase()
    const users = read<StoredUser[]>(USERS, [])
    const u = users.find((x) => x.email === email)
    if (!u || u.passwordHash !== (await hash(password)))
      throw new Error(tr('อีเมลหรือรหัสผ่านไม่ถูกต้อง'))
    write(SESSION, u.id)
    return strip(u)
  },

  async logout(): Promise<void> {
    remove(SESSION)
  },

  currentUser(): User | null {
    const id = read<string | null>(SESSION, null)
    if (!id) return null
    const u = read<StoredUser[]>(USERS, []).find((x) => x.id === id)
    return u ? strip(u) : null
  },

  async updateProfile(id: string, patch: Partial<Pick<User, 'displayName' | 'bio' | 'avatarColor'>>): Promise<User> {
    await delay()
    const users = read<StoredUser[]>(USERS, [])
    const idx = users.findIndex((u) => u.id === id)
    if (idx < 0) throw new Error(tr('ไม่พบบัญชีผู้ใช้'))
    if (patch.displayName !== undefined && !patch.displayName.trim())
      throw new Error(tr('ชื่อที่แสดงต้องไม่ว่าง'))
    users[idx] = {
      ...users[idx],
      ...patch,
      displayName: (patch.displayName ?? users[idx].displayName).trim().slice(0, 40),
      bio: (patch.bio ?? users[idx].bio).slice(0, 200),
    }
    write(USERS, users)
    return strip(users[idx])
  },
}
