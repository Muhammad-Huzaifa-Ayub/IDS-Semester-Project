import { ArrowUpRight, BarChart3, BrainCircuit } from 'lucide-react'
import EDAVisualGallery from '../components/EDAVisualGallery.jsx'

const overviewCards = [
  {
    label: 'Python EDA figures',
    value: '10',
    detail: 'Matplotlib and Seaborn',
    icon: BarChart3,
    tone: 'border-cyan-400/25 bg-cyan-400/10 text-cyan-300',
    valueTone: 'text-cyan-200',
  },
  {
    label: 'Model evaluation figures',
    value: '4',
    detail: 'Random Forest diagnostics',
    icon: BrainCircuit,
    tone: 'border-violet-400/25 bg-violet-400/10 text-violet-300',
    valueTone: 'text-violet-200',
  },
]

function EDAHeading() {
  return (
    <header className="mb-8 space-y-3">
      <p className="text-[10px] font-bold uppercase tracking-[0.22em] text-cyan-300">
        Python · Pandas · Matplotlib · Seaborn
      </p>
      <div className="flex flex-wrap items-start justify-between gap-4">
        <div className="max-w-3xl">
          <h1 className="text-3xl font-extrabold tracking-tight text-white sm:text-4xl">
            EDA Insights
          </h1>
          <p className="mt-3 text-sm leading-6 text-slate-400 sm:text-base">
            Explore the analytical evidence behind GameScope: sales distributions, category comparisons,
            historical patterns, regional differences, feature relationships, and model diagnostics.
          </p>
        </div>
        <a
          href="/analytics"
          className="inline-flex items-center gap-2 rounded-xl border border-cyan-400/25 bg-cyan-400/10 px-4 py-2.5 text-sm font-semibold text-cyan-200 transition hover:border-cyan-300/50 hover:bg-cyan-400/15"
        >
          Interactive analytics <ArrowUpRight size={16} />
        </a>
      </div>
    </header>
  )
}

function OverviewCards() {
  return (
    <section className="mb-8 grid gap-4 sm:grid-cols-2" aria-label="EDA gallery overview">
      {overviewCards.map((item) => {
        const Icon = item.icon
        return (
          <article
            key={item.label}
            className={`rounded-2xl border bg-slate-900/70 p-5 shadow-lg shadow-black/10 ${item.tone.split(' ').slice(0, 1).join(' ')}`}
          >
            <div className="flex items-start justify-between gap-3">
              <div>
                <p className="text-xs font-semibold uppercase tracking-[0.13em] text-slate-400">
                  {item.label}
                </p>
                <p className={`mt-3 text-4xl font-extrabold tracking-tight tabular-nums ${item.valueTone}`}>
                  {item.value}
                </p>
                <p className="mt-1 text-xs text-slate-500">{item.detail}</p>
              </div>
              <span className={`rounded-xl border p-3 ${item.tone}`}>
                <Icon size={21} />
              </span>
            </div>
          </article>
        )
      })}
    </section>
  )
}

export default function EDAInsightsPage() {
  return (
    <div className="min-w-0 space-y-8">
      <EDAHeading />
      <OverviewCards />
      <EDAVisualGallery />
      <aside className="rounded-xl border border-amber-400/20 bg-amber-400/5 px-4 py-3 text-xs leading-5 text-amber-100/80">
        Interpretation note: these figures summarize historical observations and model evaluation.
        Associations do not establish causation, and historical sales do not guarantee future performance.
      </aside>
    </div>
  )
}
