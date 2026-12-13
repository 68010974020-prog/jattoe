/**
 * The user's own pictures (wallpapers / posters) kept in IndexedDB, the browser's large built-in store
 * (hundreds of MB instead of ~5 MB for localStorage). Items only hold a short reference `img:<id>`.
 * If IndexedDB is not available (some private modes) pictures fall back to `data:` URLs as before.
 */

const DB_NAME = 'jattoe'
const STORE = 'images'
const PREFIX = 'img:'

let dbPromise: Promise<IDBDatabase | null> | null = null
const urls = new Map<string, string>() // ref → object URL

function db(): Promise<IDBDatabase | null> {
  if (!dbPromise) {
    dbPromise = new Promise((resolve) => {
      try {
        const req = indexedDB.open(DB_NAME, 1)
        req.onupgradeneeded = () => req.result.createObjectStore(STORE)
        req.onsuccess = () => resolve(req.result)
        req.onerror = () => resolve(null)
        req.onblocked = () => resolve(null)
      } catch {
        resolve(null)
      }
    })
  }
  return dbPromise
}

function run<T>(mode: IDBTransactionMode, fn: (s: IDBObjectStore) => IDBRequest<T>): Promise<T> {
  return db().then(
    (d) =>
      new Promise<T>((resolve, reject) => {
        if (!d) return reject(new Error('IndexedDB unavailable'))
        const req = fn(d.transaction(STORE, mode).objectStore(STORE))
        req.onsuccess = () => resolve(req.result)
        req.onerror = () => reject(req.error)
      }),
  )
}

export const isImageRef = (s?: string): s is string => !!s && s.startsWith(PREFIX)
/** A picture the user uploaded (stored reference or an older inline data URL). */
export const isOwnImage = (s?: string): s is string => !!s && (s.startsWith(PREFIX) || s.startsWith('data:'))

const newId = () => PREFIX + (crypto.randomUUID?.() ?? `${Date.now().toString(36)}${Math.random().toString(36).slice(2, 10)}`)

/** Saves a picture and returns its reference; falls back to the data URL itself if IndexedDB fails. */
export async function saveImage(dataUrl: string): Promise<string> {
  try {
    const blob = await (await fetch(dataUrl)).blob()
    const id = newId()
    await run('readwrite', (s) => s.put(blob, id))
    urls.set(id, URL.createObjectURL(blob))
    return id
  } catch {
    return dataUrl
  }
}

/** An address an <img> can load for a picture value (reference, data URL or anything else as is). */
export async function imageUrl(src: string): Promise<string | null> {
  if (!isImageRef(src)) return src
  const hit = urls.get(src)
  if (hit) return hit
  try {
    const blob = await run<Blob | undefined>('readonly', (s) => s.get(src) as IDBRequest<Blob | undefined>)
    if (!blob) return null
    const url = URL.createObjectURL(blob)
    urls.set(src, url)
    return url
  } catch {
    return null
  }
}

/** The picture as a data URL (for exporting a design to a file). */
export async function imageDataUrl(src: string): Promise<string | null> {
  if (!isImageRef(src)) return src
  try {
    const blob = await run<Blob | undefined>('readonly', (s) => s.get(src) as IDBRequest<Blob | undefined>)
    if (!blob) return null
    return await new Promise((resolve) => {
      const r = new FileReader()
      r.onload = () => resolve(r.result as string)
      r.onerror = () => resolve(null)
      r.readAsDataURL(blob)
    })
  } catch {
    return null
  }
}

/**
 * Moves inline `data:` pictures saved by older versions into IndexedDB (shrinking localStorage),
 * then deletes stored pictures that nothing in localStorage refers to any more.
 * Returns the old → new value map so the open designer can update its items.
 */
export async function tidyImages(): Promise<Map<string, string>> {
  const moved = new Map<string, string>()
  if (!(await db())) return moved
  try {
    // 1. move data URLs out of every saved value (workspace, saved designs, published setups …)
    const dataRe = /"image":"(data:image\/[^"]+)"/g
    for (let i = 0; i < localStorage.length; i++) {
      const key = localStorage.key(i)!
      const v = localStorage.getItem(key)
      if (!v || !v.includes('"image":"data:')) continue
      let out = v
      for (const m of v.matchAll(dataRe)) {
        let ref = moved.get(m[1])
        if (!ref) {
          ref = await saveImage(m[1])
          if (!isImageRef(ref)) continue
          moved.set(m[1], ref)
        }
        out = out.split(m[1]).join(ref)
      }
      if (out !== v) localStorage.setItem(key, out)
    }
    // 2. delete pictures no saved value mentions
    const used = new Set<string>()
    for (let i = 0; i < localStorage.length; i++) {
      for (const m of (localStorage.getItem(localStorage.key(i)!) ?? '').matchAll(/img:[\w-]+/g)) used.add(m[0])
    }
    const keys = (await run<IDBValidKey[]>('readonly', (s) => s.getAllKeys())) as string[]
    for (const k of keys) if (!used.has(k) && !urls.has(k)) await run('readwrite', (s) => s.delete(k))
  } catch {
    /* tidying is best-effort */
  }
  return moved
}
