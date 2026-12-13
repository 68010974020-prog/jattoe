/**
 * Textures for the PC part models, drawn on a canvas in the browser (no image files to load).
 * Each texture is made once per variant and shared.
 */
import * as THREE from 'three'

const cache = new Map<string, THREE.Texture>()

function make(key: string, size: number, draw: (g: CanvasRenderingContext2D, s: number) => void, opts?: { repeat?: [number, number]; color?: boolean }) {
  const hit = cache.get(key)
  if (hit) return hit
  const c = document.createElement('canvas')
  c.width = c.height = size
  const g = c.getContext('2d')!
  draw(g, size)
  const t = new THREE.CanvasTexture(c)
  t.anisotropy = 4
  if (opts?.color !== false) t.colorSpace = THREE.SRGBColorSpace
  if (opts?.repeat) {
    t.wrapS = t.wrapT = THREE.RepeatWrapping
    t.repeat.set(...opts.repeat)
  }
  cache.set(key, t)
  return t
}

/** Small deterministic random, so every board looks the same on each visit. */
function rng(seed: number) {
  let s = seed >>> 0
  return () => {
    s = (s * 1664525 + 1013904223) >>> 0
    return s / 4294967296
  }
}

/** Motherboard PCB: copper traces, pads, silkscreen boxes and mounting holes. */
export function pcbTexture(white: boolean) {
  return make(`pcb-${white}`, 1024, (g, s) => {
    const rand = rng(white ? 7 : 3)
    g.fillStyle = white ? '#e4e7ec' : '#1f232b'
    g.fillRect(0, 0, s, s)
    // traces: runs with 45° bends
    g.lineCap = 'round'
    for (let i = 0; i < 260; i++) {
      g.strokeStyle = white ? `rgba(150,160,175,${0.25 + rand() * 0.3})` : `rgba(90,105,125,${0.25 + rand() * 0.35})`
      g.lineWidth = 1 + rand() * 2
      let x = rand() * s
      let y = rand() * s
      g.beginPath()
      g.moveTo(x, y)
      for (let k = 0; k < 4; k++) {
        const len = 20 + rand() * 120
        const dir = Math.floor(rand() * 8) * (Math.PI / 4)
        x += Math.cos(dir) * len
        y += Math.sin(dir) * len
        g.lineTo(x, y)
      }
      g.stroke()
    }
    // pads / small parts
    for (let i = 0; i < 500; i++) {
      g.fillStyle = rand() > 0.7 ? (white ? '#b8bec8' : '#8a7a52') : white ? '#9aa3af' : '#2c313b'
      const w = 3 + rand() * 9
      g.fillRect(rand() * s, rand() * s, w, w * (0.4 + rand()))
    }
    // silkscreen outlines
    g.strokeStyle = white ? 'rgba(60,70,85,0.5)' : 'rgba(230,235,245,0.35)'
    g.lineWidth = 2
    for (let i = 0; i < 26; i++) g.strokeRect(rand() * s, rand() * s, 20 + rand() * 90, 14 + rand() * 50)
    // mounting holes
    g.fillStyle = '#c9cdd3'
    for (const [hx, hy] of [[0.05, 0.05], [0.95, 0.05], [0.05, 0.95], [0.95, 0.95], [0.5, 0.3]]) {
      g.beginPath()
      g.arc(hx * s, hy * s, 14, 0, Math.PI * 2)
      g.fill()
      g.fillStyle = '#0b0c0f'
      g.beginPath()
      g.arc(hx * s, hy * s, 7, 0, Math.PI * 2)
      g.fill()
      g.fillStyle = '#c9cdd3'
    }
  })
}

/** Perforated mesh (alpha in the holes): case front panels, PSU shroud vents, PSU grille. */
export function meshTexture(kind: 'hex' | 'dots' = 'hex') {
  return make(`mesh-${kind}`, 128, (g, s) => {
    g.fillStyle = '#ffffff'
    g.fillRect(0, 0, s, s)
    g.globalCompositeOperation = 'destination-out'
    if (kind === 'dots') {
      for (let y = 0; y < 4; y++) for (let x = 0; x < 4; x++) {
        g.beginPath()
        g.arc((x + (y % 2 ? 0.5 : 0) + 0.25) * (s / 4), (y + 0.5) * (s / 4), s / 11, 0, Math.PI * 2)
        g.fill()
      }
    } else {
      const r = s / 6.5
      for (let y = 0; y < 4; y++) for (let x = 0; x < 3; x++) {
        const cx = (x + (y % 2 ? 0.5 : 0)) * (s / 3) + s / 6
        const cy = (y + 0.5) * (s / 4)
        g.beginPath()
        for (let k = 0; k < 6; k++) {
          const a = (k / 6) * Math.PI * 2 + Math.PI / 6
          g.lineTo(cx + Math.cos(a) * r, cy + Math.sin(a) * r)
        }
        g.closePath()
        g.fill()
      }
    }
  }, { color: false })
}

/** Fine brushed-metal streaks, used as a roughness map on metal covers. */
export function brushedTexture() {
  return make('brushed', 256, (g, s) => {
    const rand = rng(11)
    g.fillStyle = '#8a8a8a'
    g.fillRect(0, 0, s, s)
    for (let i = 0; i < 900; i++) {
      const v = 100 + Math.floor(rand() * 90)
      g.strokeStyle = `rgba(${v},${v},${v},0.5)`
      g.lineWidth = rand() * 1.5
      const y = rand() * s
      g.beginPath()
      g.moveTo(0, y)
      g.lineTo(s, y + (rand() - 0.5) * 2)
      g.stroke()
    }
  }, { color: false })
}

/** Braided sleeve for cables: diagonal stripes in the cable colour. */
export function braidTexture(color: string) {
  return make(`braid-${color}`, 64, (g, s) => {
    g.fillStyle = color
    g.fillRect(0, 0, s, s)
    g.strokeStyle = 'rgba(0,0,0,0.35)'
    g.lineWidth = 3
    for (let i = -s; i < s * 2; i += 8) {
      g.beginPath()
      g.moveTo(i, 0)
      g.lineTo(i + s, s)
      g.stroke()
    }
    g.strokeStyle = 'rgba(255,255,255,0.12)'
    for (let i = -s; i < s * 2; i += 8) {
      g.beginPath()
      g.moveTo(i + 4, 0)
      g.lineTo(i + 4 - s, s)
      g.stroke()
    }
  }, { repeat: [1, 12] })
}
