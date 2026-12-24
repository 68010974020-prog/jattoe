import { tr } from '../i18n'
import { Link } from 'react-router-dom'
import { ArrowRight } from 'lucide-react'
import { PC_PRESETS, PRESET_GROUPS } from '../data/pcPresets'
import { analyze, resolve } from '../lib/pcBuild'
import { formatPrice } from '../lib/items'

/** Ready-made builds shown on the home page, one from each main group. Pictures are pre-rendered in public/pc/. */
const SHOWN = ['budget-esport', 'gaming-1440', 'white', 'creator']

const shortCpu = (n: string) => n.replace(/^(AMD|Intel)\s+(Core\s+)?/, '')

export default function HomePcBuilds() {
  const list = SHOWN.map((id) => PC_PRESETS.find((p) => p.id === id)!).filter(Boolean)
  return (
    <div className="grid gap-4 sm:grid-cols-2 lg:grid-cols-4">
      {list.map((p) => {
        const r = resolve(p.build)
        const total = analyze(p.build).total
        const group = tr(PRESET_GROUPS.find((g) => g.id === p.group)?.label ?? '')
        const specs = [r.cpu && shortCpu(r.cpu.name), r.gpu ? r.gpu.model : tr('กราฟิกในตัว'), r.ram && `${r.ram.size}GB`].filter(Boolean) as string[]
        return (
          <Link key={p.id} to={`/pc-builder?preset=${p.id}`} className="card card-hover group flex h-full flex-col overflow-hidden">
            <div className="relative aspect-[4/3] bg-[radial-gradient(ellipse_at_center,rgba(139,92,246,0.16),transparent_70%)]">
              <img
                src={`/pc/${p.id}.webp`}
                alt={tr('คอมประกอบสเปค {0}', p.name)}
                width={640}
                height={640}
                loading="lazy"
                decoding="async"
                className="h-full w-full object-contain p-3 transition duration-300 group-hover:scale-105 motion-reduce:transition-none motion-reduce:group-hover:scale-100"
                draggable={false}
              />
              <span className="absolute left-3 top-3 rounded-full bg-ink-950/70 px-2 py-0.5 text-[11px] font-semibold text-primary-light backdrop-blur">{group}</span>
            </div>
            <div className="flex flex-1 flex-col p-4 pt-2">
              <h3 className="font-semibold">{tr(p.name)}</h3>
              <p className="mt-1 line-clamp-2 text-sm text-slate-400">{tr(p.text)}</p>
              <div className="mt-3 flex flex-wrap gap-1">
                {specs.map((x) => (
                  <span key={x} className="rounded-md bg-white/[0.05] px-1.5 py-0.5 text-[11px] text-slate-300">{x}</span>
                ))}
              </div>
              <div className="mt-auto flex items-center justify-between pt-4">
                <span className="font-semibold tabular-nums">≈ {formatPrice(total)}</span>
                <span className="flex items-center gap-1 text-sm font-medium text-primary-light">
                  {tr('ใช้สเปคนี้')}{' '}<ArrowRight className="h-4 w-4 transition group-hover:translate-x-0.5 motion-reduce:transition-none" />
                </span>
              </div>
            </div>
          </Link>
        )
      })}
    </div>
  )
}
