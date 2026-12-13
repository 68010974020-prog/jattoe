import { useMemo } from 'react'
import { resolve, type PcBuild } from '../../lib/pcBuild'
import { caseDims, PcBuildModel } from './PcParts3D'

/**
 * A PC Builder computer placed in the room: the real parts inside its case, stretched to the item's size.
 * No interior lights here: every extra light makes the whole room slower to draw.
 */
export default function PcBuildInRoom({ build, w, h, d }: { build: PcBuild; w: number; h: number; d: number }) {
  const r = useMemo(() => resolve(build), [build])
  const { W, H, D } = caseDims(r.case)
  return (
    <group scale={[w / W, h / H, d / D]}>
      <PcBuildModel r={r} lights={false} />
    </group>
  )
}
