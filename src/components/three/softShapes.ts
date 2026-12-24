import * as THREE from 'three'
import { mergeGeometries } from 'three/examples/jsm/utils/BufferGeometryUtils.js'

/** Shapes for soft and natural things: cushions, bedding, curtains, bean bags, leaves. Cached by size. */
const cache = new Map<string, THREE.BufferGeometry>()
function cached(key: string, make: () => THREE.BufferGeometry) {
  let g = cache.get(key)
  if (!g) {
    if (cache.size > 300) cache.clear() // sizes typed by hand; old ones are simply rebuilt
    g = make()
    cache.set(key, g)
  }
  return g
}
const k = (...n: (string | number)[]) => n.map((v) => (typeof v === 'number' ? v.toFixed(3) : v)).join('|')
const smooth = (a: number, b: number, x: number) => {
  const t = Math.min(1, Math.max(0, (x - a) / (b - a)))
  return t * t * (3 - 2 * t)
}

/**
 * A stuffed cushion of the given size, centred. `pinch` 0 = seat block with rounded edges,
 * 1 = loose pillow whose thin axis closes at the edges. The thin axis is the shortest side.
 */
export function cushion([w, h, d]: [number, number, number], pinch = 0) {
  return cached(k('cu', w, h, d, pinch), () => {
    const g = new THREE.SphereGeometry(1, 40, 28)
    const thin = h <= w && h <= d ? 1 : d <= w ? 2 : 0
    const size = [w / 2, h / 2, d / 2]
    const p = g.attributes.position as THREE.BufferAttribute
    const v = [0, 0, 0]
    const n = 5
    for (let i = 0; i < p.count; i++) {
      v[0] = p.getX(i)
      v[1] = p.getY(i)
      v[2] = p.getZ(i)
      // Spread the points from the sphere towards a rounded box.
      const l = Math.pow(Math.abs(v[0]) ** n + Math.abs(v[1]) ** n + Math.abs(v[2]) ** n, 1 / n)
      for (let a = 0; a < 3; a++) v[a] /= l
      const e = [0, 1, 2].filter((a) => a !== thin).map((a) => Math.abs(v[a]))
      const edge = Math.max(e[0], e[1])
      // Fuller in the middle; a pillow closes to a seam and pulls in between its corners.
      v[thin] *= 1 - 0.1 * edge ** 2 - pinch * 0.62 * smooth(0.55, 1, edge)
      if (pinch) {
        const [a, b] = [0, 1, 2].filter((x) => x !== thin)
        const va = v[a]
        v[a] *= 1 - pinch * 0.07 * (1 - v[b] ** 2)
        v[b] *= 1 - pinch * 0.07 * (1 - va ** 2)
      }
      p.setXYZ(i, v[0] * size[0], v[1] * size[1], v[2] * size[2])
    }
    g.computeVertexNormals()
    return g
  })
}

/** Duvet lying on a mattress: puffy on top and hanging over both sides and the foot. Origin: mattress top centre, head edge at z = 0. */
export function duvet(w: number, len: number, drop: number) {
  return cached(k('du', w, len, drop), () => {
    const nx = 56
    const nz = 56
    const g = new THREE.PlaneGeometry(1, 1, nx, nz)
    const p = g.attributes.position as THREE.BufferAttribute
    const half = w / 2 + 0.012
    for (let i = 0; i < p.count; i++) {
      const sx = p.getX(i) * 2 * (half + drop)
      const sz = (0.5 - p.getY(i)) * (len + drop)
      const overX = Math.max(0, Math.abs(sx) - half)
      const overZ = Math.max(0, sz - len)
      const over = Math.max(overX, overZ)
      const r = 0.035
      const bend = Math.min(over, r)
      const puff = 0.022 * Math.sqrt(Math.abs(Math.sin((sx / w) * Math.PI * 3) * Math.sin((sz / len) * Math.PI * 3)))
      const fold = Math.sin(sx * 23 + sz * 9) * 0.004
      const edge = smooth(0, 0.06, sz)
      const y = 0.012 + (0.03 + puff + fold) * edge * (1 - smooth(0, r, over) * 0.8) - Math.max(0, over - r * 0.5)
      const wave = Math.sin((overX > overZ ? sz : sx) * 26) * 0.012 * smooth(0, drop, over)
      const x = Math.sign(sx) * (Math.min(Math.abs(sx), half) + (overX > 0 ? bend * 0.7 + wave : 0))
      const z = Math.min(sz, len) + (overZ > 0 ? bend * 0.7 + wave : 0)
      p.setXYZ(i, x, y, z)
    }
    g.computeVertexNormals()
    return g
  })
}

/** One curtain panel gathered into folds, hanging from y = h to 0, centred on x. */
export function curtainPanel(w: number, h: number, depth: number, folds: number) {
  return cached(k('ct', w, h, depth, folds), () => {
    const g = new THREE.PlaneGeometry(w, h, folds * 12, 14)
    const p = g.attributes.position as THREE.BufferAttribute
    for (let i = 0; i < p.count; i++) {
      const u = p.getX(i) / w + 0.5
      const t = p.getY(i) / h + 0.5 // 1 = top
      const phase = u * folds * Math.PI * 2 + Math.sin(u * 17) * 0.35 * (1 - t)
      const amp = depth * (0.62 + 0.38 * (1 - t))
      p.setXYZ(i, p.getX(i) * (0.94 + 0.08 * (1 - t)) + Math.cos(phase) * (w / folds) * 0.12, t * h, Math.sin(phase) * amp + Math.sin(u * 9 + 1) * depth * 0.18 * (1 - t))
    }
    g.computeVertexNormals()
    return g
  })
}

/** Bean bag: wide sagging base, back rest rising behind a dented seat, with sewn seams. Origin at the floor. */
export function beanbag(w: number, h: number, d: number) {
  return cached(k('bb', w, h, d), () => {
    const g = new THREE.SphereGeometry(1, 96, 56)
    const p = g.attributes.position as THREE.BufferAttribute
    for (let i = 0; i < p.count; i++) {
      const a = Math.atan2(p.getZ(i), p.getX(i))
      const t = (p.getY(i) + 1) / 2 // 0 bottom … 1 top
      const ring = Math.sqrt(Math.max(0, 1 - p.getY(i) ** 2))
      // Flat bottom, widest low down, narrowing to the top.
      const prof = Math.pow(ring, 0.62) * (1.02 - 0.5 * smooth(0.3, 1, t))
      const seam = Math.exp(-(((((a / (Math.PI * 2)) * 6 + 6.25) % 1) - 0.5) ** 2) / 0.0012)
      const r = prof * (1 - 0.035 * seam * smooth(0.05, 0.3, t))
      const crease = 0.012 * Math.sin(a * 9 + t * 14) * smooth(0.05, 0.25, t) * (1 - smooth(0.6, 0.9, t))
      const x = Math.cos(a) * (r + crease) * (w / 2)
      let z = Math.sin(a) * (r + crease) * (d / 2)
      let y = smooth(0.02, 1, t) * 0.35 * h + t * 0.65 * h
      z -= d * 0.2 * smooth(0.35, 1, t)
      // Seat: the front of the upper half is pressed down.
      y -= h * 0.42 * smooth(-0.2, 0.22, z / d) * smooth(0.3, 0.85, t)
      p.setXYZ(i, x, Math.max(0.002, y), z)
    }
    g.computeVertexNormals()
    return g
  })
}

/** A leaf along +Y (length 1, width 1): folded along the middle and bending towards +Z. */
function leaf(bend: number, wide: number) {
  const g = new THREE.PlaneGeometry(1, 1, 6, 10)
  const p = g.attributes.position as THREE.BufferAttribute
  const col = new Float32Array(p.count * 3)
  for (let i = 0; i < p.count; i++) {
    const u = p.getX(i) * 2
    const t = p.getY(i) + 0.5
    const prof = Math.pow(Math.sin(Math.PI * Math.pow(Math.min(1, t), wide)), 0.75)
    p.setXYZ(i, (u / 2) * prof, t * (1 - bend * 0.35 * t), bend * t * t * 0.75 + Math.abs(u) * 0.13 * prof + Math.sin(t * 15) * 0.012 * Math.abs(u))
    const vein = Math.exp(-(u * u) / 0.02) * 0.28
    const c = 0.78 + 0.22 * t + vein - 0.08 * Math.abs(Math.sin(t * 24 - Math.abs(u) * 4)) * Math.abs(u)
    col.set([c, c, c], i * 3)
  }
  g.setAttribute('color', new THREE.BufferAttribute(col, 3))
  g.computeVertexNormals()
  return g
}

function tint(g: THREE.BufferGeometry, f: number) {
  const c = g.attributes.color as THREE.BufferAttribute
  for (let i = 0; i < c.count; i++) c.setXYZ(i, c.getX(i) * f, c.getY(i) * f, c.getZ(i) * f)
  return g
}

/** Foliage of a potted plant above the soil (y = 0): one mesh with shading in the vertex colours. */
export function foliage(kind: 'leafy' | 'tree' | 'rosette', w: number, h: number, seed: number) {
  const variant = seed % 12
  return cached(k('fo', kind, w, h, variant), () => {
    let n = variant + 3
    const rnd = () => ((n = (n * 16807) % 2147483647) % 10000) / 10000
    for (let i = 0; i < 4; i++) rnd()
    const parts: THREE.BufferGeometry[] = []
    const m = new THREE.Matrix4()
    const q = new THREE.Quaternion()
    const e = new THREE.Euler()
    const add = (at: THREE.Vector3, yaw: number, tilt: number, len: number, width: number, bend: number, wide: number, f: number) => {
      const g = tint(leaf(bend, wide), f)
      q.setFromEuler(e.set(tilt, yaw, 0, 'YXZ'))
      g.applyMatrix4(m.compose(at, q, new THREE.Vector3(width, len, len)))
      parts.push(g)
    }
    if (kind === 'rosette') {
      for (let ring = 0; ring < 4; ring++)
        for (let i = 0; i < 9 - ring; i++)
          add(new THREE.Vector3(0, ring * h * 0.09, 0), (i / (9 - ring)) * Math.PI * 2 + ring * 0.5, 1.25 - ring * 0.33, w * (0.52 - ring * 0.07), w * 0.24, -0.35, 0.75, 0.82 + ring * 0.09)
    } else if (kind === 'leafy') {
      const count = 17
      for (let i = 0; i < count; i++) {
        const r = i / count
        const len = h * (1.02 - r * 0.42) * (0.88 + rnd() * 0.2)
        add(new THREE.Vector3((rnd() - 0.5) * w * 0.2, 0, (rnd() - 0.5) * w * 0.2), i * 2.4 + rnd() * 0.4, 0.1 + r * 0.6, len, Math.min(w * 0.42, len * 0.38), 0.3 + r * 0.6, 0.8, 0.8 + rnd() * 0.28)
      }
    } else {
      // Indoor tree: three leaning stems with big leaves up to the crown.
      for (let s = 0; s < 3; s++) {
        const top = h * (0.92 - s * 0.17)
        const dir = (s / 3) * Math.PI * 2 + variant
        const lean = w * 0.16
        const pts = [0, 0.4, 0.75, 1].map((t) => new THREE.Vector3(Math.cos(dir) * lean * t * t, top * 0.86 * t, Math.sin(dir) * lean * t * t))
        const curve = new THREE.CatmullRomCurve3(pts)
        const stem = new THREE.TubeGeometry(curve, 12, Math.max(0.004, h * 0.007), 6).toNonIndexed()
        const cnt = stem.attributes.position.count
        const col = new Float32Array(cnt * 3)
        for (let i = 0; i < cnt; i++) col.set([0.95, 0.5, 0.42], i * 3)
        stem.setAttribute('color', new THREE.BufferAttribute(col, 3))
        parts.push(stem)
        for (let i = 0; i < 10; i++) {
          const t = 0.28 + (i / 9) * 0.72
          const len = Math.min(h * 0.4, w * 0.75) * (1.1 - t * 0.35) * (0.85 + rnd() * 0.3)
          add(curve.getPoint(t), i * 2.4 + s + rnd() * 0.5, 0.95 - t * 0.55 + rnd() * 0.25, len, len * 0.72, 0.55 + rnd() * 0.3, 0.7, 0.72 + rnd() * 0.36)
        }
      }
    }
    const flat = parts.map((g) => (g.index ? g.toNonIndexed() : g))
    return mergeGeometries(flat)!
  })
}

/** Ribbed cactus column standing on y = 0. */
export function cactus(r: number, h: number) {
  return cached(k('ca', r, h), () => {
    const g = new THREE.CapsuleGeometry(r, Math.max(0.001, h - r * 2), 12, 72, 14)
    const p = g.attributes.position as THREE.BufferAttribute
    for (let i = 0; i < p.count; i++) {
      const a = Math.atan2(p.getZ(i), p.getX(i))
      const f = 0.9 + 0.13 * Math.abs(Math.cos(a * 6))
      p.setXYZ(i, p.getX(i) * f, p.getY(i) + h / 2, p.getZ(i) * f)
    }
    g.computeVertexNormals()
    return g
  })
}
