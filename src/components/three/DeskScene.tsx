import { Canvas, useThree, type ThreeEvent } from '@react-three/fiber'
import { Edges, Environment, Grid, Lightformer, OrbitControls, TransformControls } from '@react-three/drei'
import { useEffect, useRef, useState, type ReactNode } from 'react'
import * as THREE from 'three'
import type { LightPreset, RoomSettings, SceneItem } from '../../types'
import { EquipmentModel } from './EquipmentModel'
import { useDesigner } from '../../store/designerStore'
import { Room } from './Room'
import { NO_ROOM, SURFACE_KINDS, clampToRoom, isWallItem, onWall, walls } from '../../lib/room'

const BG = '#070a14'

/** Light levels per preset. "night" matches the original look, so older designs look the same. */
const LIGHTS: Record<LightPreset, { bg: string; ambient: number; hemi: [string, string, number]; sun: [string, number]; purple: number; blue: number; pink: number; env: number }> = {
  day: { bg: '#0d1424', ambient: 0.9, hemi: ['#e6efff', '#4a3f35', 0.9], sun: ['#fff4e0', 2.6], purple: 0, blue: 0, pink: 0, env: 0.8 },
  night: { bg: BG, ambient: 0.6, hemi: ['#a9c1ff', '#1a1030', 0.7], sun: ['#ffffff', 1.8], purple: 6, blue: 4, pink: 0, env: 0.55 },
  gaming: { bg: '#05040d', ambient: 0.22, hemi: ['#6b4cff', '#12051f', 0.35], sun: ['#9db4ff', 0.45], purple: 14, blue: 10, pink: 8, env: 0.35 },
}

/** Pull the camera back on narrow (portrait) screens so the whole desk stays in view. */
function FitCamera() {
  const { camera, size } = useThree()
  useEffect(() => {
    const aspect = size.width / Math.max(1, size.height)
    if (aspect < 1.2) {
      const k = Math.min(2.2, Math.pow(1.2 / aspect, 0.85))
      camera.position.set(1.6 * k, 1.55 + 0.4 * (k - 1), 2.0 * k)
      camera.updateProjectionMatrix()
    }
    // Only on first layout: afterwards the user controls the camera.
  }, []) // eslint-disable-line react-hooks/exhaustive-deps
  return null
}

function Stage({ children, autoRotate, room }: { children: ReactNode; autoRotate?: boolean; room: RoomSettings }) {
  const L = LIGHTS[room.light] ?? LIGHTS.night
  // Shadow camera covers the room (or the desk area when there is no room).
  const ext = room.enabled ? Math.max(room.w, room.d) / 2 + 0.5 : 3
  const cz = room.enabled ? -0.6 + room.d / 2 : 0
  return (
    <>
      <color attach="background" args={[L.bg]} />
      <fog attach="fog" args={[L.bg, 7, 16]} />
      <FitCamera />
      {/* Studio-style reflections generated locally (no HDR download). */}
      <Environment resolution={128} frames={1} environmentIntensity={L.env}>
        <Lightformer form="rect" intensity={2.5} color="#ffffff" position={[0, 4, 1]} rotation={[Math.PI / 2, 0, 0]} scale={[6, 3, 1]} />
        <Lightformer form="rect" intensity={3} color="#2f7bff" position={[-4, 1.5, 0]} rotation={[0, Math.PI / 2, 0]} scale={[4, 2, 1]} />
        <Lightformer form="rect" intensity={3} color="#8b5cf6" position={[4, 1.5, -1]} rotation={[0, -Math.PI / 2, 0]} scale={[4, 2, 1]} />
        <Lightformer form="ring" intensity={2} color="#ffffff" position={[0, 2, 4]} scale={1.5} />
      </Environment>
      <ambientLight intensity={L.ambient} />
      <hemisphereLight args={L.hemi} />
      <directionalLight
        key={`${ext}-${cz}`}
        castShadow
        position={[2.5, 4.5, 3 + cz]}
        color={L.sun[0]}
        intensity={L.sun[1]}
        shadow-mapSize={[2048, 2048]}
        shadow-camera-left={-ext}
        shadow-camera-right={ext}
        shadow-camera-top={ext}
        shadow-camera-bottom={-ext}
        shadow-camera-far={20}
        shadow-bias={-0.0004}
        shadow-normalBias={0.02}
      >
        <object3D attach="target" position={[0, 0, cz]} />
      </directionalLight>
      <pointLight position={[-1.8, 1.6, room.enabled ? -0.3 : -1]} color="#8b5cf6" intensity={L.purple} distance={6} />
      <pointLight position={[1.8, 1.2, 1.2]} color="#2f7bff" intensity={L.blue} distance={6} />
      <pointLight position={[0, 2.2, 1.6]} color="#ec4899" intensity={L.pink} distance={5} />
      <mesh rotation={[-Math.PI / 2, 0, 0]} receiveShadow raycast={() => null}>
        <planeGeometry args={[30, 30]} />
        <meshStandardMaterial color="#0a0e1a" roughness={0.95} />
      </mesh>
      {room.enabled && <Room room={room} />}
      {!room.enabled && <Grid
        position={[0, 0.002, 0]}
        args={[10, 10]}
        cellSize={0.1}
        cellThickness={0.6}
        cellColor="#1b2846"
        sectionSize={0.5}
        sectionThickness={1}
        sectionColor="#2f5bd8"
        fadeDistance={9}
        fadeStrength={1.5}
        infiniteGrid
      />}
      {children}
      <OrbitControls
        makeDefault
        target={[0, 0.7, 0]}
        enableDamping
        dampingFactor={0.1}
        minDistance={0.4}
        maxDistance={7}
        maxPolarAngle={Math.PI / 2 - 0.03}
        autoRotate={autoRotate}
        autoRotateSpeed={0.8}
      />
    </>
  )
}

function SelectionBox({ item }: { item: SceneItem }) {
  const w = item.size.w / 100 + 0.012
  const h = item.size.h / 100 + 0.012
  const d = item.size.d / 100 + 0.012
  return (
    <mesh position={[0, h / 2 - 0.006, 0]} raycast={() => null}>
      <boxGeometry args={[w, h, d]} />
      <meshBasicMaterial color="#2f7bff" transparent opacity={0.07} depthWrite={false} />
      <Edges color="#5b9bff" />
    </mesh>
  )
}

type Drag = {
  uid: string
  plane: THREE.Plane
  offset: [number, number]
  y: number
  startX: number
  startY: number
  started: boolean
  resting: boolean
}

/** Surfaces things can stand on (desks, shelves, side tables) as axis-aligned rectangles (handles 0/90/180/270° rotation). */
function deskSurfaces(items: SceneItem[], exclude: string) {
  return items
    .filter((i) => (i.category === 'desk' || SURFACE_KINDS.has(i.kind)) && i.uid !== exclude)
    .map((dk) => {
      const quarter = Math.round(Math.abs(dk.rotation[1]) / (Math.PI / 2)) % 2 === 1
      const w = (dk.size.w / 100) * dk.scale[0]
      const dd = (dk.size.d / 100) * dk.scale[2]
      const [hw, hd] = quarter ? [dd / 2, w / 2] : [w / 2, dd / 2]
      return { x: dk.position[0], z: dk.position[2], hw, hd, top: dk.position[1] + (dk.size.h / 100) * dk.scale[1] }
    })
}

function supportHeight(items: SceneItem[], uid: string, x: number, z: number) {
  const tops = deskSurfaces(items, uid)
    .filter((s) => Math.abs(x - s.x) <= s.hw && Math.abs(z - s.z) <= s.hd)
    .map((s) => s.top)
  return tops.length ? +Math.max(...tops).toFixed(4) : 0
}

function isResting(items: SceneItem[], item: SceneItem) {
  const y = item.position[1]
  return Math.abs(y) < 0.005 || deskSurfaces(items, item.uid).some((s) => Math.abs(s.top - y) < 0.005)
}

/** Shared with onPointerMissed so a click on a gizmo handle does not clear the selection. */
const gizmoState: { tc: { axis: string | null; dragging: boolean } | null; lastUp: number } = { tc: null, lastUp: 0 }

/** Three.js may report a pure Y rotation as (±π, y, ±π); show it as (0, π − y, 0) instead. */
function normalizeEuler(e: THREE.Euler): [number, number, number] {
  const near = (a: number) => Math.abs(Math.abs(a) - Math.PI) < 1e-3
  if (near(e.x) && near(e.z)) {
    let y = Math.PI - e.y
    if (y > Math.PI) y -= Math.PI * 2
    return [0, y, 0]
  }
  return [e.x, e.y, e.z]
}

/** Small items hop onto desks and shelves while dragged; furniture and wall items stay where they are. */
const climbs = (i: SceneItem) => i.category !== 'desk' && i.category !== 'chair' && i.category !== 'room' && !isWallItem(i)

type WallDrag = { offT: number; offY: number }

/** Where the pointer ray hits a wall from inside the room (nearest hit), as a position along that wall and a height. */
function hitWall(ray: THREE.Ray, room: RoomSettings) {
  let best: { wall: ReturnType<typeof walls>[number]; t: number; y: number; dist: number } | null = null
  for (const wall of walls(room)) {
    const n = new THREE.Vector3(...(wall.normal as [number, number, number]))
    if (ray.direction.dot(n) >= 0) continue // looking at the wall from outside
    const plane = new THREE.Plane().setFromNormalAndCoplanarPoint(n, new THREE.Vector3(...(wall.point as [number, number, number])))
    const p = new THREE.Vector3()
    if (!ray.intersectPlane(plane, p)) continue
    const t = wall.along === 'x' ? p.x : p.z
    if (t < wall.lo - 0.05 || t > wall.hi + 0.05 || p.y < -0.05 || p.y > room.h + 0.05) continue
    const dist = p.distanceTo(ray.origin)
    if (!best || dist < best.dist) best = { wall, t, y: p.y, dist }
  }
  return best
}

/** Interactive items: click to select, drag on the horizontal plane, gizmo for move/rotate/scale. */
function EditableItems() {
  const items = useDesigner((s) => s.items)
  const selectedId = useDesigner((s) => s.selectedId)
  const gizmo = useDesigner((s) => s.gizmo)
  const { camera, gl, controls } = useThree()
  const objects = useRef(new Map<string, THREE.Object3D>())
  const [target, setTarget] = useState<THREE.Object3D | null>(null)
  const drag = useRef<Drag | null>(null)

  useEffect(() => {
    setTarget(selectedId ? objects.current.get(selectedId) ?? null : null)
  }, [selectedId, items])

  const setOrbit = (enabled: boolean) => {
    if (controls) (controls as unknown as { enabled: boolean }).enabled = enabled
  }

  const onDown = (e: ThreeEvent<PointerEvent>, item: SceneItem) => {
    e.stopPropagation()
    if (e.button !== 0) return
    // Pressing on a gizmo handle: let TransformControls handle it.
    if (gizmoState.tc?.axis) return
    const { select, checkpoint, updateItem } = useDesigner.getState()
    select(item.uid)
    const roomNow = useDesigner.getState().room
    if (roomNow.enabled && isWallItem(item)) return startWallDrag(e, item, roomNow)
    const y = item.position[1]
    const plane = new THREE.Plane(new THREE.Vector3(0, 1, 0), -y)
    const hit = new THREE.Vector3()
    if (!e.ray.intersectPlane(plane, hit)) return
    drag.current = {
      uid: item.uid,
      plane,
      y,
      offset: [item.position[0] - hit.x, item.position[2] - hit.z],
      startX: e.nativeEvent.clientX,
      startY: e.nativeEvent.clientY,
      started: false,
      resting: climbs(item) && isResting(useDesigner.getState().items, item),
    }
    setOrbit(false)
    const raycaster = new THREE.Raycaster()
    const ndc = new THREE.Vector2()

    const move = (ev: PointerEvent) => {
      const d = drag.current
      if (!d) return
      if (!d.started) {
        if (Math.hypot(ev.clientX - d.startX, ev.clientY - d.startY) < 3) return
        d.started = true
        checkpoint()
        gl.domElement.style.cursor = 'grabbing'
      }
      const rect = gl.domElement.getBoundingClientRect()
      ndc.set(((ev.clientX - rect.left) / rect.width) * 2 - 1, -((ev.clientY - rect.top) / rect.height) * 2 + 1)
      raycaster.setFromCamera(ndc, camera)
      const p = new THREE.Vector3()
      if (!raycaster.ray.intersectPlane(d.plane, p)) return
      const cur = useDesigner.getState().items.find((i) => i.uid === d.uid)
      if (!cur) return
      const [cx, cz] = clampToRoom(cur, p.x + d.offset[0], p.z + d.offset[1], useDesigner.getState().room)
      const x = +cx.toFixed(4)
      const z = +cz.toFixed(4)
      // Items resting on a desk drop to the floor when dragged off it, and back up onto a desk.
      if (d.resting) {
        const y = supportHeight(useDesigner.getState().items, d.uid, x, z)
        if (Math.abs(y - d.y) > 1e-4) {
          d.y = y
          d.plane.constant = -y
        }
      }
      updateItem(d.uid, { position: [x, d.y, z] }, false)
    }
    const up = () => {
      drag.current = null
      setOrbit(true)
      gl.domElement.style.cursor = ''
      window.removeEventListener('pointermove', move)
      window.removeEventListener('pointerup', up)
      window.removeEventListener('pointercancel', up)
    }
    window.addEventListener('pointermove', move)
    window.addEventListener('pointerup', up)
    window.addEventListener('pointercancel', up)
  }

  /** Wall items slide along the walls and jump to another wall when the pointer moves onto it. */
  const startWallDrag = (e: ThreeEvent<PointerEvent>, item: SceneItem, r: RoomSettings) => {
    const { checkpoint, updateItem } = useDesigner.getState()
    const first = hitWall(e.ray, r)
    const along = Math.abs(Math.sin(item.rotation[1])) > 0.5 ? item.position[2] : item.position[0]
    const wd: WallDrag = { offT: first ? along - first.t : 0, offY: first ? item.position[1] - first.y : 0 }
    const sx = e.nativeEvent.clientX
    const sy = e.nativeEvent.clientY
    let started = false
    let lastWall = first?.wall.id
    setOrbit(false)
    drag.current = { uid: item.uid, plane: new THREE.Plane(), y: 0, offset: [0, 0], startX: sx, startY: sy, started: false, resting: false }
    const raycaster = new THREE.Raycaster()
    const ndc = new THREE.Vector2()
    const move = (ev: PointerEvent) => {
      if (!started) {
        if (Math.hypot(ev.clientX - sx, ev.clientY - sy) < 3) return
        started = true
        checkpoint()
        gl.domElement.style.cursor = 'grabbing'
      }
      const rect = gl.domElement.getBoundingClientRect()
      ndc.set(((ev.clientX - rect.left) / rect.width) * 2 - 1, -((ev.clientY - rect.top) / rect.height) * 2 + 1)
      raycaster.setFromCamera(ndc, camera)
      const hit = hitWall(raycaster.ray, r)
      if (!hit) return
      const cur = useDesigner.getState().items.find((i) => i.uid === item.uid)
      if (!cur) return
      // Changing walls: drop the along-wall offset, it belonged to the old wall.
      if (hit.wall.id !== lastWall) {
        wd.offT = 0
        lastWall = hit.wall.id
      }
      updateItem(item.uid, onWall(cur, hit.wall, hit.t + wd.offT, hit.y + wd.offY, r), false)
    }
    const up = () => {
      drag.current = null
      setOrbit(true)
      gl.domElement.style.cursor = ''
      window.removeEventListener('pointermove', move)
      window.removeEventListener('pointerup', up)
      window.removeEventListener('pointercancel', up)
    }
    window.addEventListener('pointermove', move)
    window.addEventListener('pointerup', up)
    window.addEventListener('pointercancel', up)
  }

  const syncFromObject = () => {
    const id = useDesigner.getState().selectedId
    const o = id ? objects.current.get(id) : null
    if (!id || !o) return
    const r = (n: number) => +n.toFixed(4)
    const st = useDesigner.getState()
    const cur = st.items.find((i) => i.uid === id)
    const rot = normalizeEuler(o.rotation).map(r) as [number, number, number]
    const [x, z] =
      cur && !isWallItem(cur)
        ? clampToRoom({ size: cur.size, scale: [o.scale.x, o.scale.y, o.scale.z], rotation: rot }, o.position.x, o.position.z, st.room)
        : clampToRoom({ size: { w: 0, h: 0, d: 0 }, scale: [1, 1, 1], rotation: [0, 0, 0] }, o.position.x, o.position.z, st.room)
    st.updateItem(
      id,
      {
        position: [r(x), Math.max(0, r(o.position.y)), r(z)],
        rotation: rot,
        scale: [Math.max(0.05, r(o.scale.x)), Math.max(0.05, r(o.scale.y)), Math.max(0.05, r(o.scale.z))],
      },
      false,
    )
  }

  return (
    <>
      {items.map((item) => (
        <group
          key={item.uid}
          name={item.uid}
          ref={(o) => {
            if (o) objects.current.set(item.uid, o)
            else objects.current.delete(item.uid)
          }}
          position={item.position}
          rotation={item.rotation}
          scale={item.scale}
          onPointerDown={(e) => onDown(e, item)}
          onPointerOver={(e) => {
            e.stopPropagation()
            if (!drag.current) gl.domElement.style.cursor = 'grab'
          }}
          onPointerOut={() => {
            if (!drag.current) gl.domElement.style.cursor = ''
          }}
        >
          <EquipmentModel kind={item.kind} size={item.size} color={item.color} seed={item.uid} />
          {item.uid === selectedId && <SelectionBox item={item} />}
        </group>
      ))}
      {target && (
        <TransformControls
          ref={((c: typeof gizmoState.tc) => {
            gizmoState.tc = c
          }) as never}
          object={target}
          mode={gizmo}
          size={0.75}
          onMouseDown={() => useDesigner.getState().checkpoint()}
          onMouseUp={() => {
            gizmoState.lastUp = performance.now()
          }}
          onObjectChange={syncFromObject}
        />
      )}
    </>
  )
}

function StaticItems({ items }: { items: SceneItem[] }) {
  return (
    <>
      {items.map((item) => (
        <group key={item.uid} position={item.position} rotation={item.rotation} scale={item.scale}>
          <EquipmentModel kind={item.kind} size={item.size} color={item.color} seed={item.uid} />
        </group>
      ))}
    </>
  )
}

interface Props {
  /** Interactive editor bound to the designer store; otherwise renders `items` read-only. */
  editable?: boolean
  items?: SceneItem[]
  /** Room for read-only scenes; the editor uses the designer store's room. */
  room?: RoomSettings
  autoRotate?: boolean
  onReady?: (gl: THREE.WebGLRenderer) => void
}

export default function DeskScene({ editable, items = [], room, autoRotate, onReady }: Props) {
  const storeRoom = useDesigner((s) => s.room)
  const activeRoom = editable ? storeRoom : room ?? NO_ROOM
  return (
    <Canvas
      shadows
      dpr={[1, 2]}
      camera={{ position: [1.6, 1.55, 2.0], fov: 45, near: 0.05, far: 60 }}
      gl={{ preserveDrawingBuffer: true, antialias: true }}
      onCreated={({ gl }) => onReady?.(gl)}
      onPointerMissed={(e) => {
        if (!editable || e.type !== 'click') return
        if (gizmoState.tc?.axis || performance.now() - gizmoState.lastUp < 250) return
        useDesigner.getState().select(null)
      }}
      style={{ touchAction: 'none' }}
    >
      <Stage autoRotate={autoRotate} room={activeRoom}>{editable ? <EditableItems /> : <StaticItems items={items} />}</Stage>
    </Canvas>
  )
}
