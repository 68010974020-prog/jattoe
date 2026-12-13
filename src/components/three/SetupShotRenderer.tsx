import { Canvas, useThree } from '@react-three/fiber'
import { Environment, Lightformer } from '@react-three/drei'
import { useEffect } from 'react'
import * as THREE from 'three'
import { EquipmentModel } from './EquipmentModel'
import { Room, WallAware } from './Room'
import { footprint, roomBounds } from '../../lib/room'
import { useSetupShots, type ShotJob } from '../../store/setupShotStore'

const W = 640
const H = 400
const FOV = 26
/** Front-right, looking down a little: the same "doll house" angle as the designer. */
const DIR = new THREE.Vector3(0.62, 0.78, 1).normalize()

function frame(job: ShotJob) {
  const box = new THREE.Box3()
  if (job.room?.enabled) {
    const b = roomBounds(job.room)
    box.expandByPoint(new THREE.Vector3(b.minX, 0, b.minZ))
    box.expandByPoint(new THREE.Vector3(b.maxX, Math.min(job.room.h, 1.6), b.maxZ))
  }
  for (const i of job.items) {
    const { hw, hd } = footprint(i)
    const [x, y, z] = i.position
    box.expandByPoint(new THREE.Vector3(x - hw, y, z - hd))
    box.expandByPoint(new THREE.Vector3(x + hw, y + (i.size.h / 100) * i.scale[1], z + hd))
  }
  if (box.isEmpty()) box.set(new THREE.Vector3(-0.6, 0, -0.4), new THREE.Vector3(0.6, 1, 0.4))
  return box
}

function Shooter({ job }: { job: ShotJob }) {
  const { camera, gl, advance, size } = useThree()
  useEffect(() => {
    const box = frame(job)
    const sphere = box.getBoundingSphere(new THREE.Sphere())
    const cam = camera as THREE.PerspectiveCamera
    const vFov = THREE.MathUtils.degToRad(FOV / 2)
    const hFov = Math.atan(Math.tan(vFov) * (size.width / size.height))
    const dist = (sphere.radius / Math.sin(Math.min(vFov, hFov))) * 0.72
    const target = sphere.center.clone()
    target.y = Math.max(0.35, target.y * 0.8)
    cam.position.copy(target).addScaledVector(DIR, dist)
    cam.near = dist / 40
    cam.far = dist * 6
    cam.lookAt(target)
    cam.updateProjectionMatrix()
    let url: string | null = null
    try {
      // First tick builds the environment map and shadow map, the second draws the scene.
      advance(performance.now())
      advance(performance.now())
      url = gl.domElement.toDataURL('image/webp', 0.85)
      if (!url.startsWith('data:image/webp')) url = gl.domElement.toDataURL('image/png')
      if (url.length < 100) url = null // empty canvas
    } catch {
      url = null
    }
    const t = window.setTimeout(() => useSetupShots.getState().done(job.key, url), url ? 0 : 1500)
    return () => window.clearTimeout(t)
  }, [job, camera, gl, advance, size])

  return (
    <>
      {job.room?.enabled && <Room room={job.room} items={job.items} />}
      {job.items.map((item) => (
        <group key={item.uid} position={item.position} rotation={item.rotation} scale={item.scale}>
          <WallAware item={item} room={job.room}>
            <EquipmentModel kind={item.kind} size={item.size} color={item.color} seed={item.uid} pcBuild={item.pcBuild} image={item.image} />
          </WallAware>
        </group>
      ))}
      {!job.room?.enabled && (
        <mesh rotation={[-Math.PI / 2, 0, 0]} receiveShadow>
          <planeGeometry args={[12, 12]} />
          <shadowMaterial opacity={0.35} />
        </mesh>
      )}
    </>
  )
}

/**
 * Hidden renderer that photographs whole setups for the card previews, one at a time,
 * with frames advanced by hand (works in background tabs, costs nothing when idle).
 */
export default function SetupShotRenderer() {
  const job = useSetupShots((s) => s.queue[0])
  // The canvas stays mounted once started (idle costs nothing with frameloop "never"):
  // creating a new WebGL context per batch made Chrome drop old contexts, and cards stopped
  // getting their 3D picture.
  return (
    <div aria-hidden style={{ position: 'fixed', left: -10000, top: 0, width: W, height: H, pointerEvents: 'none' }}>
      <Canvas
        dpr={1.5}
        frameloop="never"
        camera={{ fov: FOV }}
        gl={{ preserveDrawingBuffer: true, alpha: true, antialias: true }}
        onCreated={({ gl }) => {
          gl.setClearColor(0x000000, 0)
          // Lost GPU context (too many 3D views open): wait for it to come back and retry.
          gl.domElement.addEventListener('webglcontextlost', (e) => e.preventDefault())
        }}
        fallback={null}
      >
        <ambientLight intensity={0.55} />
        <hemisphereLight args={['#fff6ea', '#2a241e', 0.85]} />
        <directionalLight
          castShadow
          position={[2.5, 4.5, 3]}
          intensity={2.3}
          shadow-mapSize={[1024, 1024]}
          shadow-camera-left={-4}
          shadow-camera-right={4}
          shadow-camera-top={4}
          shadow-camera-bottom={-4}
          shadow-bias={-0.0004}
          shadow-normalBias={0.02}
        />
        <Environment resolution={64} frames={1} environmentIntensity={0.7}>
          <Lightformer form="rect" intensity={2.5} position={[0, 4, 1]} rotation={[Math.PI / 2, 0, 0]} scale={[6, 3, 1]} />
          <Lightformer form="rect" intensity={1.6} color="#ffe2c4" position={[-4, 1.5, 0]} rotation={[0, Math.PI / 2, 0]} scale={[4, 2, 1]} />
          <Lightformer form="rect" intensity={1.2} color="#dfe7ff" position={[4, 1.5, -1]} rotation={[0, -Math.PI / 2, 0]} scale={[4, 2, 1]} />
        </Environment>
        {job && <Shooter key={job.key} job={job} />}
      </Canvas>
    </div>
  )
}
