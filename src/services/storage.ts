import { tr } from '../i18n'
/**
 * Thin localStorage wrapper. Every service in this folder goes through it and exposes an
 * async API, so the whole layer can later be swapped for Supabase without touching the UI.
 */
const PREFIX = 'jatto:'

export class StorageError extends Error {}

export function read<T>(key: string, fallback: T): T {
  try {
    const raw = localStorage.getItem(PREFIX + key)
    return raw ? (JSON.parse(raw) as T) : fallback
  } catch {
    return fallback
  }
}

export function write<T>(key: string, value: T): void {
  try {
    localStorage.setItem(PREFIX + key, JSON.stringify(value))
  } catch (e) {
    throw new StorageError(
      tr('พื้นที่จัดเก็บในเบราว์เซอร์เต็มหรือถูกปิดไว้ ไม่สามารถบันทึกข้อมูลได้'),
    )
  }
}

export function remove(key: string): void {
  try {
    localStorage.removeItem(PREFIX + key)
  } catch {
    /* ignore */
  }
}

/** Simulates network latency so loading states are exercised like a real backend. */
export const delay = (ms = 150) => new Promise((r) => setTimeout(r, ms))
