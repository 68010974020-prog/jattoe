import { Canvas, useThree } from '@react-three/fiber'
import { Environment, Lightformer } from '@react-three/drei'
import { useCallback, useEffect, useMemo, useState } from 'react'
import * as THREE from 'three'
import type { Product } from '../../types'
import { EquipmentModel } from './EquipmentModel'
import { thumbKey, useThumbs } from '../../store/thumbStore'

const FOV = 30
const DIR = new THREE.Vector3(0.95, 0.6, 1.35).normalize()

/**
 * Renders one product at a time into a hidden canvas and stores a PNG of it.
 * Frames are advanced manually (frameloop "never"), so it does not depend on
 * requestAnimationFrame and keeps working in background tabs.
 */
function Shooter({ queue, onDone }: { queue: Product[]; onDone: () => void }) {
  const [i, setI] = useState(0)
  const { camera, gl, advance } = useThree()
  const p = queue[i]

  useEffect(() => {
    if (!p) {
      onDone()
      return
    }
    const w = p.size.w / 100
    const h = p.size.h / 100
    const d = p.size.d / 100
    const radius = 0.5 * Math.sqrt(w * w + h * h + d * d)
    const dist = (radius / Math.sin(THREE.MathUtils.degToRad(FOV / 2))) * 1.02
    const target = new THREE.Vector3(0, h / 2, 0)
    camera.position.copy(target).addScaledVector(DIR, dist)
    camera.near = dist / 50
    camera.far = dist * 10
    camera.lookAt(target)
    camera.updateProjectionMatrix()
    // Two ticks: the first builds the environment map, the second draws the product.
    advance(performance.now())
    advance(performance.now())
    useThumbs.getState().set(thumbKey(p), gl.domElement.toDataURL('image/png'))
    const t = window.setTimeout(() => setI((n) => n + 1), 0)
    return () => window.clearTimeout(t)
  }, [p, camera, gl, advance, onDone])

  return p ? <EquipmentModel key={p.id} kind={p.kind} size={p.size} color={p.color} seed={p.id} /> : null
}

/** Hidden renderer that fills the thumbnail store for the given products. */
export default function ThumbnailRenderer({ products }: { products: Product[] }) {
  const cached = useThumbs((s) => s.map)
  const queue = useMemo(() => {
    const seen = new Set<string>()
    return products.filter((p) => {
      const k = thumbKey(p)
      if (cached[k] || seen.has(k)) return false
      seen.add(k)
      return true
    })
    // Only rebuild the queue when the product list changes, not on every finished shot.
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [products])
  const [done, setDone] = useState(false)
  useEffect(() => setDone(queue.length === 0), [queue])
  const finish = useCallback(() => setDone(true), [])

  if (done) return null
  return (
    <div aria-hidden style={{ position: 'fixed', left: -10000, top: 0, width: 240, height: 240, pointerEvents: 'none' }}>
      <Canvas
        dpr={1}
        frameloop="never"
        camera={{ fov: FOV }}
        gl={{ preserveDrawingBuffer: true, alpha: true, antialias: true }}
        onCreated={({ gl }) => gl.setClearColor(0x000000, 0)}
      >
        <ambientLight intensity={0.7} />
        <hemisphereLight args={['#c7d6ff', '#22163a', 0.8]} />
        <directionalLight position={[2, 4, 3]} intensity={2.2} />
        <pointLight position={[-2, 1, -1]} color="#8b5cf6" intensity={6} distance={6} />
        <Environment resolution={64} frames={1} environmentIntensity={0.6}>
          <Lightformer form="rect" intensity={2.5} position={[0, 4, 1]} rotation={[Math.PI / 2, 0, 0]} scale={[6, 3, 1]} />
          <Lightformer form="rect" intensity={3} color="#2f7bff" position={[-4, 1.5, 0]} rotation={[0, Math.PI / 2, 0]} scale={[4, 2, 1]} />
          <Lightformer form="rect" intensity={3} color="#8b5cf6" position={[4, 1.5, -1]} rotation={[0, -Math.PI / 2, 0]} scale={[4, 2, 1]} />
        </Environment>
        <Shooter queue={queue} onDone={finish} />
      </Canvas>
    </div>
  )
}
