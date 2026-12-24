import { tr } from '../../i18n'
import { imageUrl, isImageRef } from '../../lib/imageStore'
import * as THREE from 'three'

/**
 * Pictures for screens (wallpapers) and posters. Every preset is drawn on a canvas, so no image
 * files are needed; the user can also pick an image of their own (stored as a data URL).
 *
 * An item's `image` is a preset id (`art:<id>`), a picture stored in IndexedDB (`img:<id>`, see
 * lib/imageStore) or, from older versions, a `data:` URL.
 */

type Draw = (g: CanvasRenderingContext2D, W: number, H: number) => void

const rng = (seed: number) => () => {
  seed = (seed * 16807) % 2147483647
  return (seed - 1) / 2147483646
}

function vgrad(g: CanvasRenderingContext2D, H: number, stops: [number, string][]) {
  const gr = g.createLinearGradient(0, 0, 0, H)
  for (const [t, c] of stops) gr.addColorStop(t, c)
  return gr
}

function glow(g: CanvasRenderingContext2D, x: number, y: number, r: number, color: string, alpha = 0.8) {
  const rg = g.createRadialGradient(x, y, 0, x, y, r)
  rg.addColorStop(0, hexA(color, alpha))
  rg.addColorStop(1, hexA(color, 0))
  g.fillStyle = rg
  g.fillRect(x - r, y - r, r * 2, r * 2)
}

function hexA(hex: string, a: number) {
  const c = new THREE.Color(hex)
  return `rgba(${Math.round(c.r * 255)},${Math.round(c.g * 255)},${Math.round(c.b * 255)},${a})`
}

function stars(g: CanvasRenderingContext2D, W: number, H: number, n: number, seed = 7, maxY = 1) {
  const r = rng(seed)
  for (let i = 0; i < n; i++) {
    g.fillStyle = `rgba(255,255,255,${0.3 + r() * 0.7})`
    const s = r() < 0.08 ? 2 : 1
    g.fillRect(r() * W, r() * H * maxY, s, s)
  }
}

function ridge(g: CanvasRenderingContext2D, W: number, H: number, base: number, amp: number, freq: number, phase: number, color: string, jag = 0) {
  const r = rng(Math.round(phase * 1000) + 3)
  g.fillStyle = color
  g.beginPath()
  g.moveTo(0, H)
  for (let x = 0; x <= W + 8; x += 8) {
    const y = base - (Math.sin(x * freq + phase) * 0.6 + Math.sin(x * freq * 2.3 + phase * 1.7) * 0.4) * amp - (jag ? r() * jag : 0)
    g.lineTo(x, y)
  }
  g.lineTo(W, H)
  g.fill()
}

const SCENES: { id: string; label: string; draw: Draw }[] = [
  {
    id: 'aurora',
    label: 'แสงเหนือ',
    draw: (g, W, H) => {
      g.fillStyle = vgrad(g, H, [[0, '#020617'], [0.6, '#0b1b33'], [1, '#04121a']])
      g.fillRect(0, 0, W, H)
      stars(g, W, H, (W * H) / 900, 11, 0.7)
      g.globalCompositeOperation = 'lighter'
      for (let k = 0; k < 3; k++) {
        const col = ['#22c55e', '#2dd4bf', '#a855f7'][k]
        for (let x = 0; x < W; x += 3) {
          const top = H * (0.12 + k * 0.08) + Math.sin(x / (W * 0.12) + k * 1.3) * H * 0.08
          const len = H * (0.25 + 0.12 * Math.sin(x / (W * 0.05) + k))
          const gr = g.createLinearGradient(0, top, 0, top + len)
          gr.addColorStop(0, hexA(col, 0))
          gr.addColorStop(0.7, hexA(col, 0.16))
          gr.addColorStop(1, hexA(col, 0))
          g.fillStyle = gr
          g.fillRect(x, top, 3, len)
        }
      }
      g.globalCompositeOperation = 'source-over'
      ridge(g, W, H, H * 0.86, H * 0.07, 0.012 * (512 / W), 1, '#030712', H * 0.01)
    },
  },
  {
    id: 'mountains',
    label: 'ภูเขายามเย็น',
    draw: (g, W, H) => {
      g.fillStyle = vgrad(g, H, [[0, '#1e1b4b'], [0.45, '#be185d'], [0.75, '#fb923c'], [1, '#fde68a']])
      g.fillRect(0, 0, W, H)
      glow(g, W * 0.62, H * 0.58, H * 0.32, '#fff7d6', 0.95)
      const cols = ['#7c2d5e', '#5b1f4f', '#3b1442', '#1f0b2e']
      cols.forEach((c, k) => ridge(g, W, H, H * (0.62 + k * 0.1), H * (0.16 - k * 0.025), (0.006 + k * 0.003) * (512 / W), k * 1.9, c, H * 0.008))
    },
  },
  {
    id: 'city',
    label: 'เมืองกลางคืน',
    draw: (g, W, H) => {
      g.fillStyle = vgrad(g, H, [[0, '#0f0726'], [0.6, '#3b0f5c'], [1, '#0a0614']])
      g.fillRect(0, 0, W, H)
      stars(g, W, H, (W * H) / 1600, 5, 0.5)
      glow(g, W * 0.8, H * 0.18, H * 0.12, '#f5f3ff', 0.9)
      const r = rng(42)
      for (let layer = 0; layer < 2; layer++) {
        let x = -10
        while (x < W) {
          const bw = W * (0.04 + r() * 0.06)
          const bh = H * (layer ? 0.25 + r() * 0.35 : 0.35 + r() * 0.3)
          g.fillStyle = layer ? '#07040f' : '#1a0f33'
          g.fillRect(x, H - bh, bw, bh)
          if (layer) {
            for (let wy = H - bh + 6; wy < H - 4; wy += 7)
              for (let wx = x + 3; wx < x + bw - 3; wx += 5)
                if (r() < 0.35) {
                  g.fillStyle = r() < 0.7 ? 'rgba(253,224,71,.85)' : 'rgba(244,114,182,.85)'
                  g.fillRect(wx, wy, 2, 3)
                }
          }
          x += bw + (layer ? 1 : 3)
        }
      }
    },
  },
  {
    id: 'space',
    label: 'อวกาศ',
    draw: (g, W, H) => {
      g.fillStyle = '#02030a'
      g.fillRect(0, 0, W, H)
      glow(g, W * 0.3, H * 0.4, H * 0.7, '#4c1d95', 0.5)
      glow(g, W * 0.75, H * 0.7, H * 0.5, '#1d4ed8', 0.35)
      stars(g, W, H, (W * H) / 500, 9)
      const R = H * 0.28
      const cx = W * 0.66
      const cy = H * 0.52
      const pg = g.createRadialGradient(cx - R * 0.4, cy - R * 0.4, R * 0.1, cx, cy, R)
      pg.addColorStop(0, '#fbbf24')
      pg.addColorStop(0.6, '#c2410c')
      pg.addColorStop(1, '#1c0a05')
      g.fillStyle = pg
      g.beginPath()
      g.arc(cx, cy, R, 0, Math.PI * 2)
      g.fill()
      g.strokeStyle = 'rgba(253,230,138,.55)'
      g.lineWidth = Math.max(2, H * 0.012)
      g.beginPath()
      g.ellipse(cx, cy, R * 1.7, R * 0.35, -0.3, 0, Math.PI * 2)
      g.stroke()
    },
  },
  {
    id: 'synthwave',
    label: 'ซินธ์เวฟ',
    draw: (g, W, H) => {
      g.fillStyle = vgrad(g, H, [[0, '#12002b'], [0.55, '#5b0a5e'], [0.56, '#0c0020'], [1, '#22003d']])
      g.fillRect(0, 0, W, H)
      const cx = W / 2
      const cy = H * 0.42
      const R = H * 0.24
      const sg = g.createLinearGradient(0, cy - R, 0, cy + R)
      sg.addColorStop(0, '#fde047')
      sg.addColorStop(1, '#ec4899')
      g.fillStyle = sg
      g.beginPath()
      g.arc(cx, cy, R, 0, Math.PI * 2)
      g.fill()
      g.fillStyle = '#12002b'
      for (let k = 0; k < 6; k++) g.fillRect(cx - R, cy + R * (0.1 + k * 0.16), R * 2, R * (0.03 + k * 0.012))
      ridge(g, W, H, H * 0.56, H * 0.06, 0.02 * (512 / W), 2, '#1a0033')
      g.strokeStyle = '#e879f9'
      g.lineWidth = Math.max(1, H / 300)
      for (let k = 1; k < 12; k++) {
        const y = H * 0.56 + (k * k * H) / 280
        g.beginPath()
        g.moveTo(0, y)
        g.lineTo(W, y)
        g.stroke()
      }
      for (let k = -14; k <= 14; k++) {
        g.beginPath()
        g.moveTo(cx + k * W * 0.012, H * 0.56)
        g.lineTo(cx + k * W * 0.12, H)
        g.stroke()
      }
    },
  },
  {
    id: 'ocean',
    label: 'คลื่นทะเล',
    draw: (g, W, H) => {
      g.fillStyle = vgrad(g, H, [[0, '#e0f2fe'], [0.45, '#7dd3fc'], [0.46, '#0369a1'], [1, '#082f49']])
      g.fillRect(0, 0, W, H)
      glow(g, W * 0.3, H * 0.3, H * 0.2, '#ffffff', 0.9)
      for (let k = 0; k < 9; k++) {
        const y = H * (0.5 + k * 0.06)
        g.strokeStyle = `rgba(255,255,255,${0.15 + k * 0.05})`
        g.lineWidth = 1 + k * 0.4
        g.beginPath()
        for (let x = 0; x <= W; x += 6) {
          const yy = y + Math.sin(x / (W * 0.04) + k * 2) * (2 + k)
          if (x) g.lineTo(x, yy)
          else g.moveTo(x, yy)
        }
        g.stroke()
      }
    },
  },
  {
    id: 'forest',
    label: 'ป่าสนในหมอก',
    draw: (g, W, H) => {
      g.fillStyle = vgrad(g, H, [[0, '#cbd5c0'], [1, '#5f7464']])
      g.fillRect(0, 0, W, H)
      const r = rng(17)
      const layers = ['#9fb3a0', '#7b917e', '#55695a', '#2f3f34', '#16211a']
      layers.forEach((c, k) => {
        g.fillStyle = c
        const base = H * (0.5 + k * 0.11)
        for (let x = -20; x < W + 20; x += W * (0.025 + r() * 0.03)) {
          const th = H * (0.18 + r() * 0.16 + k * 0.03)
          const tw = th * 0.32
          g.beginPath()
          g.moveTo(x, base - th)
          g.lineTo(x - tw, base)
          g.lineTo(x + tw, base)
          g.fill()
        }
        g.fillRect(0, base - 1, W, H - base + 1)
      })
    },
  },
  {
    id: 'gradient',
    label: 'มินิมอลไล่สี',
    draw: (g, W, H) => {
      g.fillStyle = '#f5f3ff'
      g.fillRect(0, 0, W, H)
      glow(g, W * 0.2, H * 0.2, H * 0.9, '#a78bfa', 0.85)
      glow(g, W * 0.85, H * 0.3, H * 0.8, '#f472b6', 0.7)
      glow(g, W * 0.6, H * 1.0, H * 0.9, '#38bdf8', 0.8)
    },
  },
  {
    id: 'code',
    label: 'หน้าจอโค้ด',
    draw: (g, W, H) => {
      g.fillStyle = '#0d1117'
      g.fillRect(0, 0, W, H)
      g.fillStyle = '#161b22'
      g.fillRect(0, 0, W * 0.18, H)
      g.fillRect(0, 0, W, H * 0.06)
      const r = rng(3)
      const cols = ['#ff7b72', '#79c0ff', '#d2a8ff', '#a5d6ff', '#7ee787', '#ffa657', '#8b949e']
      const lh = H / 26
      for (let i = 0; i < 24; i++) {
        const y = H * 0.09 + i * lh
        g.fillStyle = '#484f58'
        g.fillRect(W * 0.2, y, W * 0.015, lh * 0.45)
        let x = W * 0.24 + (i % 5 ? (Math.floor(r() * 3) * W) / 40 : 0)
        const n = 1 + Math.floor(r() * 5)
        for (let k = 0; k < n; k++) {
          const tw = W * (0.03 + r() * 0.1)
          g.fillStyle = cols[Math.floor(r() * cols.length)]
          g.fillRect(x, y, tw, lh * 0.45)
          x += tw + W * 0.01
        }
      }
      for (let i = 0; i < 12; i++) {
        g.fillStyle = i === 2 ? '#1f6feb55' : 'transparent'
        g.fillRect(0, H * 0.08 + i * lh * 1.4, W * 0.18, lh * 1.2)
        g.fillStyle = '#8b949e'
        g.fillRect(W * 0.02, H * 0.09 + i * lh * 1.4 + lh * 0.3, W * (0.06 + ((i * 7) % 5) / 60), lh * 0.4)
      }
    },
  },
  {
    id: 'sakura',
    label: 'ซากุระ',
    draw: (g, W, H) => {
      g.fillStyle = vgrad(g, H, [[0, '#fff1f2'], [1, '#fecdd3']])
      g.fillRect(0, 0, W, H)
      g.strokeStyle = '#3f2a2a'
      g.lineCap = 'round'
      const branch = (x: number, y: number, a: number, len: number, w: number, d: number) => {
        if (d > 6 || len < 4) return
        const x2 = x + Math.cos(a) * len
        const y2 = y + Math.sin(a) * len
        g.lineWidth = w
        g.beginPath()
        g.moveTo(x, y)
        g.lineTo(x2, y2)
        g.stroke()
        branch(x2, y2, a - 0.45, len * 0.72, w * 0.7, d + 1)
        branch(x2, y2, a + 0.35, len * 0.68, w * 0.7, d + 1)
      }
      branch(-W * 0.02, H * 0.15, 0.25, H * 0.32, H * 0.035, 0)
      const r = rng(23)
      for (let i = 0; i < (W * H) / 900; i++) {
        g.fillStyle = r() < 0.5 ? 'rgba(244,114,182,.85)' : 'rgba(251,207,232,.95)'
        g.beginPath()
        g.arc(r() * W * 0.85, r() * H * 0.75, 1.5 + r() * H * 0.012, 0, Math.PI * 2)
        g.fill()
      }
    },
  },
  {
    id: 'bauhaus',
    label: 'เรขาคณิต',
    draw: (g, W, H) => {
      g.fillStyle = '#f1ead8'
      g.fillRect(0, 0, W, H)
      const u = Math.min(W, H)
      g.fillStyle = '#e4572e'
      g.beginPath()
      g.arc(W * 0.35, H * 0.38, u * 0.22, 0, Math.PI * 2)
      g.fill()
      g.fillStyle = '#1d3557'
      g.fillRect(W * 0.5, H * 0.45, u * 0.38, u * 0.38)
      g.fillStyle = '#f4b400'
      g.beginPath()
      g.moveTo(W * 0.2, H * 0.92)
      g.lineTo(W * 0.48, H * 0.92)
      g.lineTo(W * 0.34, H * 0.62)
      g.fill()
      g.strokeStyle = '#111'
      g.lineWidth = u * 0.012
      g.beginPath()
      g.moveTo(W * 0.1, H * 0.1)
      g.lineTo(W * 0.9, H * 0.9)
      g.stroke()
    },
  },
  {
    id: 'focus',
    label: 'STAY FOCUSED',
    draw: (g, W, H) => {
      g.fillStyle = '#111114'
      g.fillRect(0, 0, W, H)
      glow(g, W * 0.5, H * 0.5, Math.max(W, H) * 0.6, '#8b5cf6', 0.35)
      g.fillStyle = '#f8fafc'
      g.textAlign = 'center'
      g.textBaseline = 'middle'
      const size = Math.min(W * 0.16, H * 0.2)
      g.font = `900 ${size}px system-ui, sans-serif`
      g.fillText('STAY', W / 2, H / 2 - size * 0.55)
      g.fillStyle = '#a78bfa'
      g.fillText('FOCUSED', W / 2, H / 2 + size * 0.55, W * 0.9)
    },
  },
]

export const ART_PRESETS = SCENES.map(({ id, label }) => ({ id: `art:${id}`, label }))

function taskbar(g: CanvasRenderingContext2D, W: number, H: number) {
  const th = Math.max(10, H * 0.07)
  g.fillStyle = 'rgba(10,12,22,.72)'
  g.fillRect(0, H - th, W, th)
  const s = th * 0.58
  for (let i = 0; i < 6; i++) {
    g.fillStyle = i === 0 ? 'rgba(139,92,246,.95)' : 'rgba(255,255,255,.45)'
    g.beginPath()
    g.roundRect(W / 2 - s * 4 + i * s * 1.45, H - th + (th - s) / 2, s, s, s * 0.22)
    g.fill()
  }
}

const images = new Map<string, HTMLImageElement>()
const texCache = new Map<string, THREE.CanvasTexture>()
const listeners = new Set<() => void>()

/** Called whenever a user image finishes loading (so demand-rendered canvases can redraw). */
export function onArtLoaded(fn: () => void) {
  listeners.add(fn)
  return () => {
    listeners.delete(fn)
  }
}

function loadImage(src: string) {
  let img = images.get(src)
  if (!img) {
    const el = new Image()
    img = el
    el.onload = () => {
      for (const t of texCache.values()) if (t.userData.src === src) t.userData.redraw?.()
      listeners.forEach((f) => f())
    }
    // `img:` references live in IndexedDB: look up their address first
    if (isImageRef(src)) void imageUrl(src).then((u) => u && (el.src = u))
    else el.src = src
    images.set(src, img)
  }
  return img
}

/**
 * A texture for `image` (preset id or data URL) sized for a surface of the given aspect.
 * `screen` adds a small taskbar; `slice` = [index, count] shows one part of the picture
 * (for posters split into several panels). Returns null for an unknown image.
 */
export function artTexture(image: string | undefined, aspect: number, opts: { screen?: boolean; slice?: [number, number]; flip?: boolean } = {}) {
  if (!image) return null
  const scene = image.startsWith('art:') ? SCENES.find((s) => `art:${s.id}` === image) : undefined
  if (!scene && !image.startsWith('data:image/') && !isImageRef(image)) return null
  const [si, sn] = opts.slice ?? [0, 1]
  const key = `${image.length > 80 ? image.slice(0, 64) + image.length + image.slice(-16) : image}|${aspect.toFixed(2)}|${opts.screen ? 1 : 0}|${si}/${sn}|${opts.flip ? 1 : 0}`
  const hit = texCache.get(key)
  if (hit) return hit

  const H = opts.screen ? 360 : 512
  const W = Math.round(Math.max(64, Math.min(1400, H * aspect)))
  const cv = document.createElement('canvas')
  cv.width = W
  cv.height = H
  const g = cv.getContext('2d')!
  const tex = new THREE.CanvasTexture(cv)
  tex.colorSpace = THREE.SRGBColorSpace
  tex.anisotropy = 4
  if (opts.flip) {
    tex.wrapS = THREE.RepeatWrapping
    tex.repeat.x = -1
  }
  const redraw = () => {
    g.clearRect(0, 0, W, H)
    if (scene) {
      if (sn > 1) {
        // Draw the whole picture wide, then keep this panel's part.
        const full = document.createElement('canvas')
        full.width = W * sn
        full.height = H
        scene.draw(full.getContext('2d')!, W * sn, H)
        g.drawImage(full, W * si, 0, W, H, 0, 0, W, H)
      } else scene.draw(g, W, H)
    } else {
      const img = loadImage(image)
      if (img.complete && img.naturalWidth) {
        // Cover the whole panel set, then show this panel's slice.
        const total = W * sn
        const s = Math.max(total / img.width, H / img.height)
        const dw = img.width * s
        const dh = img.height * s
        g.drawImage(img, (total - dw) / 2 - W * si, (H - dh) / 2, dw, dh)
      } else {
        g.fillStyle = '#111318'
        g.fillRect(0, 0, W, H)
      }
    }
    if (opts.screen) taskbar(g, W, H)
    tex.needsUpdate = true
  }
  tex.userData = { src: image, redraw }
  redraw()
  texCache.set(key, tex)
  return tex
}

const thumbCache = new Map<string, string>()
/** A small picture of a preset for the picker. */
export function artThumb(id: string) {
  const hit = thumbCache.get(id)
  if (hit) return hit
  const scene = SCENES.find((s) => `art:${s.id}` === id)
  if (!scene) return ''
  const cv = document.createElement('canvas')
  cv.width = 160
  cv.height = 100
  scene.draw(cv.getContext('2d')!, 160, 100)
  const url = cv.toDataURL('image/jpeg', 0.85)
  thumbCache.set(id, url)
  return url
}

/** Shrinks a picked image file to at most `max` px and returns it as a JPEG data URL (small enough for localStorage). */
export function fileToArt(file: File, max = 800): Promise<string> {
  return new Promise((resolve, reject) => {
    const url = URL.createObjectURL(file)
    const img = new Image()
    img.onload = () => {
      const s = Math.min(1, max / Math.max(img.width, img.height))
      const cv = document.createElement('canvas')
      cv.width = Math.round(img.width * s)
      cv.height = Math.round(img.height * s)
      cv.getContext('2d')!.drawImage(img, 0, 0, cv.width, cv.height)
      URL.revokeObjectURL(url)
      resolve(cv.toDataURL('image/jpeg', 0.78))
    }
    img.onerror = () => {
      URL.revokeObjectURL(url)
      reject(new Error(tr('อ่านไฟล์รูปไม่ได้')))
    }
    img.src = url
  })
}

