import { Canvas, useThree } from '@react-three/fiber'
import { Environment, Lightformer } from '@react-three/drei'
import { useEffect, useRef, useState } from 'react'
import * as THREE from 'three'
import { resolve } from '../../lib/pcBuild'
import { jobKey, usePcThumbs, type ThumbJob } from '../../store/pcThumbStore'
import { PartModel, PcBuildModel } from './PcParts3D'

const FOV = 28
const DIR = new THREE.Vector3(1, 0.65, 1.2).normalize()

type Job = ThumbJob

/**
 * Renders parts one at a time into a hidden canvas and keeps a PNG of each (by part id).
 * Always takes the first part in `queue` that has no picture yet, so the caller can put
 * what is on screen first.
 */
function Shooter({ queue }: { queue: Job[] }) {
  const map = usePcThumbs((s) => s.map)
  const job = queue.find((j) => !map[jobKey(j)])
  const group = useRef<THREE.Group>(null)
  const { camera, gl, advance } = useThree()
  const [, tick] = useState(0)

  useEffect(() => {
    if (!job || !group.current) return
    const box = new THREE.Box3().setFromObject(group.current)
    const sphere = box.getBoundingSphere(new THREE.Sphere())
    const dist = (sphere.radius / Math.sin(THREE.MathUtils.degToRad(FOV / 2))) * 1.02
    camera.position.copy(sphere.center).addScaledVector(DIR, dist)
    camera.near = dist / 50
    camera.far = dist * 10
    camera.lookAt(sphere.center)
    camera.updateProjectionMatrix()
    advance(performance.now())
    advance(performance.now())
    const url = gl.domElement.toDataURL('image/png')
    // Let the page breathe between shots.
    const t = window.setTimeout(() => {
      usePcThumbs.getState().set(jobKey(job), url)
      tick((n) => n + 1)
    }, 16)
    return () => window.clearTimeout(t)
  }, [job, camera, gl, advance])

  return job ? (
    <group ref={group} key={jobKey(job)}>
      {'part' in job ? <PartModel slot={job.slot} part={job.part} /> : <PcBuildModel r={resolve(job.build)} />}
    </group>
  ) : null
}

export default function PcThumbRenderer({ queue }: { queue: Job[] }) {
  return (
    <div aria-hidden style={{ position: 'fixed', left: -10000, top: 0, width: 280, height: 280, pointerEvents: 'none' }}>
      <Canvas
        dpr={1}
        frameloop="never"
        camera={{ fov: FOV }}
        gl={{ preserveDrawingBuffer: true, alpha: true, antialias: true }}
        onCreated={({ gl }) => gl.setClearColor(0x000000, 0)}
      >
        <ambientLight intensity={1.1} />
        <hemisphereLight args={['#f4f1ff', '#1a1820', 0.85]} />
        <directionalLight position={[2, 4, 3]} intensity={3} />
        <directionalLight position={[3, -1, 2]} intensity={1.2} />
        <Environment resolution={64} frames={1} environmentIntensity={0.6}>
          <Lightformer form="rect" intensity={2.5} position={[0, 4, 1]} rotation={[Math.PI / 2, 0, 0]} scale={[6, 3, 1]} />
          <Lightformer form="rect" intensity={3} color="#dfe7ff" position={[4, 1.5, -1]} rotation={[0, -Math.PI / 2, 0]} scale={[4, 2, 1]} />
        </Environment>
        <Shooter queue={queue} />
      </Canvas>
    </div>
  )
}
