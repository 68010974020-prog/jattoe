import { Canvas } from '@react-three/fiber'
import { Environment, Lightformer, OrbitControls } from '@react-three/drei'
import { Bloom, EffectComposer, N8AO, SMAA, ToneMapping } from '@react-three/postprocessing'
import { ToneMappingMode } from 'postprocessing'
import { useMemo } from 'react'
import * as THREE from 'three'
import type { PcSlot } from '../../data/pcParts'
import type { Resolved } from '../../lib/pcBuild'
import { isLow, useQuality } from '../../store/qualityStore'
import { caseDims, PcBuildModel, type PartHit } from './PcParts3D'

const FOV = 32
const DIR = new THREE.Vector3(1.35, 0.5, 0.9).normalize()

/** Interactive see-through view of the whole build: drag to turn, click a part to change it. */
export default function PcBuildPreview({ r, hover, setHover, onSlot }: { r: Resolved; hover: PartHit; setHover: (h: PartHit) => void; onSlot: (s: PcSlot) => void }) {
  const { W, H, D } = caseDims(r.case)
  const low = useQuality(isLow)
  const small = typeof window !== 'undefined' && window.innerWidth < 768
  const view = useMemo(() => {
    const radius = 0.5 * Math.sqrt(W * W + H * H + D * D)
    const dist = (radius / Math.sin(THREE.MathUtils.degToRad(FOV / 2))) * 0.95
    const target = new THREE.Vector3(0, H / 2, 0)
    return { target, pos: target.clone().addScaledVector(DIR, dist), dist }
  }, [W, H, D])

  return (
    <Canvas
      key={`${W}-${H}-${D}`}
      dpr={low ? 1 : [1, 1.75]}
      frameloop="demand"
      camera={{ fov: FOV, position: view.pos.toArray(), near: 0.01, far: 20 }}
      gl={{ antialias: false, alpha: true, stencil: false }}
      onPointerMissed={() => setHover(null)}
    >
      <ambientLight intensity={0.55} />
      <hemisphereLight args={['#f4f1ff', '#1a1820', 0.7]} />
      <directionalLight position={[2, 3, 2]} intensity={1.9} />
      <directionalLight position={[-1.5, 1, -2]} intensity={0.5} />
      <Environment resolution={64} frames={1} environmentIntensity={0.45}>
        <Lightformer form="rect" intensity={2.5} position={[0, 4, 1]} rotation={[Math.PI / 2, 0, 0]} scale={[6, 3, 1]} />
        <Lightformer form="rect" intensity={2.5} color="#dfe7ff" position={[4, 1.5, 0]} rotation={[0, -Math.PI / 2, 0]} scale={[4, 2, 1]} />
      </Environment>
      <PcBuildModel r={r} hover={hover} setHover={setHover} onSlot={onSlot} />
      {/* soft shadows in the corners, real glow from the RGB parts, film-like tone */}
      {/* light mode keeps only the glow and tone, which hold the RGB colours */}
      {low ? (
        <EffectComposer key="low" multisampling={0} enableNormalPass={false}>
          <Bloom luminanceThreshold={1.25} luminanceSmoothing={0.3} intensity={0.9} radius={0.65} mipmapBlur />
          <ToneMapping mode={ToneMappingMode.ACES_FILMIC} />
          <SMAA />
        </EffectComposer>
      ) : <EffectComposer key="full" multisampling={0} enableNormalPass={false}>
        <N8AO aoRadius={0.035} distanceFalloff={0.6} intensity={2.2} quality={small ? 'low' : 'medium'} halfRes={small} />
        <Bloom luminanceThreshold={1.25} luminanceSmoothing={0.3} intensity={0.9} radius={0.65} mipmapBlur />
        <ToneMapping mode={ToneMappingMode.ACES_FILMIC} />
        <SMAA />
      </EffectComposer>}
      <OrbitControls
        target={view.target}
        enablePan={false}
        minDistance={view.dist * 0.45}
        maxDistance={view.dist * 1.6}
        minPolarAngle={0.15}
        maxPolarAngle={Math.PI / 2 + 0.25}
        enableDamping
      />
    </Canvas>
  )
}
