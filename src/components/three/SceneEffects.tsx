import { useFrame, useThree } from '@react-three/fiber'
import { EffectComposer, N8AO, SMAA, ToneMapping } from '@react-three/postprocessing'
import { SelectiveBloomEffect, ToneMappingMode } from 'postprocessing'
import { useEffect, useMemo, useRef } from 'react'
import * as THREE from 'three'

/** Screens are drawn a little brighter so the film-like tone does not make them look grey. */
const SCREEN_BOOST = 1.45

/**
 * Finishing pass for whole rooms: soft contact shading where things meet, a real glow around
 * lamps, neon and RGB parts (and only those: bright walls stay clean), and film-like tone.
 * `high` uses the full-size shading; otherwise it is computed at half size for phones and slow devices.
 */
export default function SceneEffects({ high = true, glow = 1 }: { high?: boolean; glow?: number }) {
  const scene = useThree((s) => s.scene)
  const camera = useThree((s) => s.camera)
  const bloom = useMemo(() => {
    const e = new SelectiveBloomEffect(scene, camera, { luminanceThreshold: 0.02, luminanceSmoothing: 0.2, mipmapBlur: true, radius: 0.6, levels: 6 })
    e.ignoreBackground = true
    return e
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [scene, camera])
  bloom.intensity = glow
  useEffect(() => () => bloom.dispose(), [bloom])

  // Find the light-emitting parts now and then (items come and go while editing).
  const next = useRef(0)
  const screens = useRef(new Set<THREE.MeshBasicMaterial>())
  const collect = () => {
    const lit: THREE.Object3D[] = []
    scene.traverse((o) => {
      const mesh = o as THREE.Mesh
      if (!mesh.isMesh) return
      const m = mesh.material as THREE.Material | THREE.Material[]
      if (Array.isArray(m) || m.toneMapped) return
      const basic = m as THREE.MeshBasicMaterial
      if (basic.isMeshBasicMaterial) {
        if (basic.map && !screens.current.has(basic)) {
          screens.current.add(basic)
          basic.color.multiplyScalar(SCREEN_BOOST)
        }
        return
      }
      const std = m as THREE.MeshStandardMaterial
      if (std.isMeshStandardMaterial && std.emissiveIntensity >= 1) lit.push(mesh)
    })
    bloom.selection.set(lit)
  }
  const near = useRef(camera.near)
  useFrame((_, dt) => {
    if (near.current !== camera.near) {
      near.current = camera.near
      bloom.mainCamera = camera // re-reads the depth range
    }
    next.current -= dt
    if (next.current > 0) return
    next.current = 0.4
    collect()
  })
  useEffect(() => {
    const all = screens.current
    return () => {
      all.forEach((m) => m.color.multiplyScalar(1 / SCREEN_BOOST))
      all.clear()
      bloom.selection.clear()
    }
  }, [bloom])

  return (
    <EffectComposer multisampling={0} enableNormalPass={false}>
      <N8AO aoRadius={0.32} distanceFalloff={0.7} intensity={4} color="#1a0f08" quality={high ? 'medium' : 'performance'} halfRes={!high} depthAwareUpsampling />
      <primitive object={bloom} />
      <ToneMapping mode={ToneMappingMode.ACES_FILMIC} />
      <SMAA />
    </EffectComposer>
  )
}
