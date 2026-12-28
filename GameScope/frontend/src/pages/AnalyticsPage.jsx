import { useEffect, useMemo, useState } from 'react'

import {
  Area,
  AreaChart,
  Bar,
  BarChart,
  CartesianGrid,
  Cell,
  ResponsiveContainer,
  Tooltip,
  XAxis,
  YAxis,
} from 'recharts'

import {
  Activity,
  ArrowUpRight,
  BarChart3,
  Database,
  Gamepad2,
  Globe2,
  RefreshCw,
  Sparkles,
  Trophy,
  TrendingUp,
} from 'lucide-react'

import {
  getAnalyticsOverview,
  getApiErrorMessage,
} from '../services/api.js'

const CHART_COLORS = [
  '#22d3ee',
  '#818cf8',
  '#34d399',
  '#fbbf24',
  '#f472b6',
  '#a78bfa',
  '#2dd4bf',
  '#fb923c',
]

const numberFormatter = new Intl.NumberFormat('en-US')
const EMPTY_ARRAY = Object.freeze([])

const INSIGHT_TONES = {
  violet: {
    border: 'border-violet-400/20',
    background: 'from-violet-500/15',
    icon: 'bg-violet-400/15 text-violet-300',
    value: 'text-violet-100',
    glow: 'bg-violet-400',
  },
  blue: {
    border: 'border-blue-400/20',
    background: 'from-blue-500/15',
    icon: 'bg-blue-400/15 text-blue-300',
    value: 'text-blue-100',
    glow: 'bg-blue-400',
  },
  amber: {
    border: 'border-amber-400/20',
    background: 'from-amber-500/15',
    icon: 'bg-amber-400/15 text-amber-300',
    value: 'text-amber-100',
    glow: 'bg-amber-400',
  },
  emerald: {
    border: 'border-emerald-400/20',
    background: 'from-emerald-500/15',
    icon: 'bg-emerald-400/15 text-emerald-300',
    value: 'text-emerald-100',
    glow: 'bg-emerald-400',
  },
}

function formatNumber(value) {
  const numericValue = Number(value ?? 0)
  return numberFormatter.format(Number.isFinite(numericValue) ? numericValue : 0)
}

function formatSales(value) {
  const numericValue = Number(value ?? 0)

  return `${(Number.isFinite(numericValue) ? numericValue : 0).toLocaleString('en-US', {
    minimumFractionDigits: 2,
    maximumFractionDigits: 2,
  })}M`
}

function formatChartValue(value, dataKey) {
  return dataKey === 'game_count'
    ? formatNumber(value)
    : formatSales(value)
}

function ChartTooltip({ active, payload, label }) {
  if (!active || !payload?.length) return null

  return (
    <div className="min-w-40 rounded-xl border border-slate-700/80 bg-slate-950/95 px-4 py-3 shadow-2xl shadow-black/30 backdrop-blur-xl">
      <p className="mb-2 border-b border-slate-800 pb-2 text-xs font-semibold text-slate-300">
        {label}
      </p>

      <div className="space-y-2">
        {payload.map((item, index) => (
          <div
            key={`${item.dataKey}-${index}`}
            className="flex items-center justify-between gap-5"
          >
            <span className="flex items-center gap-2 text-xs text-slate-400">
              <span
                className="h-2 w-2 rounded-full"
                style={{ backgroundColor: item.color || CHART_COLORS[index % CHART_COLORS.length] }}
              />
              {item.name}
            </span>

            <span className="text-xs font-bold tabular-nums text-white">
              {formatChartValue(item.value, item.dataKey)}
            </span>
          </div>
        ))}
      </div>
    </div>
  )
}

function PageHeading({ eyebrow, title, description }) {
  return (
    <div className="mb-8 min-w-0">
      <div className="mb-3 flex items-center gap-2">
        <span className="h-px w-7 bg-gradient-to-r from-cyan-400 to-violet-400" />
        <p className="text-[11px] font-bold uppercase tracking-[0.22em] text-cyan-300">
          {eyebrow}
        </p>
      </div>

      <h1 className="bg-gradient-to-r from-white via-cyan-100 to-violet-200 bg-clip-text text-3xl font-bold tracking-tight text-transparent sm:text-4xl">
        {title}
      </h1>

      <p className="mt-3 max-w-2xl text-sm leading-6 text-slate-400 sm:text-base">
        {description}
      </p>
    </div>
  )
}

function ChartCard({ title, description, children, actions, className = '' }) {
  return (
    <section
      className={`group relative min-w-0 overflow-hidden rounded-2xl border border-slate-800/90 bg-slate-900/65 p-5 shadow-lg shadow-black/10 transition-all duration-300 hover:border-slate-700/90 hover:shadow-xl hover:shadow-black/15 sm:p-6 ${className}`}
    >
      <div className="pointer-events-none absolute inset-x-6 top-0 h-px bg-gradient-to-r from-transparent via-cyan-400/35 to-transparent" />

      <div className="mb-5 flex flex-wrap items-start justify-between gap-4">
        <div className="min-w-0">
          <h2 className="text-base font-semibold tracking-tight text-slate-100">
            {title}
          </h2>

          <p className="mt-1 text-xs leading-5 text-slate-500">
            {description}
          </p>
        </div>

        {actions}
      </div>

      {children}
    </section>
  )
}

function SelectControl({ label, value, onChange, options }) {
  return (
    <label className="flex min-w-0 flex-col gap-2">
      <span className="text-[11px] font-semibold uppercase tracking-wider text-slate-500">
        {label}
      </span>

      <select
        value={value}
        onChange={(event) => onChange(event.target.value)}
        className="min-w-0 rounded-xl border border-slate-700/90 bg-slate-950/80 px-3 py-2.5 text-xs font-medium text-slate-200 shadow-sm outline-none transition hover:border-slate-600 focus:border-cyan-400 focus:ring-2 focus:ring-cyan-400/10"
      >
        {options.map((option) => (
          <option key={option.value} value={option.value}>
            {option.label}
          </option>
        ))}
      </select>
    </label>
  )
}

function InsightCard({ title, value, description, icon: Icon, tone = 'blue' }) {
  const colors = INSIGHT_TONES[tone] || INSIGHT_TONES.blue

  return (
    <article
      className={`group relative overflow-hidden rounded-2xl border ${colors.border} bg-gradient-to-br ${colors.background} via-slate-900/95 to-slate-950/90 p-5 shadow-lg shadow-black/10 transition-all duration-300 hover:-translate-y-1 hover:shadow-xl hover:shadow-black/20`}
    >
      <div className={`pointer-events-none absolute -right-8 -top-8 h-28 w-28 rounded-full ${colors.glow} opacity-[0.09] blur-2xl transition-opacity duration-300 group-hover:opacity-20`} />

      <div className="relative flex items-center justify-between gap-3">
        <p className="text-xs font-semibold tracking-wide text-slate-400">
          {title}
        </p>

        <span className={`rounded-xl p-2.5 ${colors.icon}`}>
          <Icon size={18} />
        </span>
      </div>

      <div className="relative mt-4 flex items-end justify-between gap-2">
        <p className={`min-w-0 truncate text-2xl font-bold tracking-tight ${colors.value}`}>
          {value}
        </p>
        <ArrowUpRight size={17} className="mb-1 shrink-0 text-slate-600 transition-all duration-300 group-hover:-translate-y-0.5 group-hover:translate-x-0.5 group-hover:text-slate-300" />
      </div>

      <p className="relative mt-2 text-xs leading-5 text-slate-500">
        {description}
      </p>
    </article>
  )
}

function CoverageCard({ label, value, icon: Icon, tone, featured = false }) {
  const tones = {
    cyan: {
      border: 'border-cyan-400/25',
      background: 'from-cyan-500/15',
      icon: 'bg-cyan-400/15 text-cyan-300',
      value: 'text-cyan-100',
      glow: 'bg-cyan-400',
      line: 'from-cyan-400 to-cyan-200',
    },
    blue: {
      border: 'border-blue-400/25',
      background: 'from-blue-500/15',
      icon: 'bg-blue-400/15 text-blue-300',
      value: 'text-blue-100',
      glow: 'bg-blue-400',
      line: 'from-blue-400 to-blue-200',
    },
    violet: {
      border: 'border-violet-400/25',
      background: 'from-violet-500/15',
      icon: 'bg-violet-400/15 text-violet-300',
      value: 'text-violet-100',
      glow: 'bg-violet-400',
      line: 'from-violet-400 to-violet-200',
    },
    amber: {
      border: 'border-amber-400/25',
      background: 'from-amber-500/15',
      icon: 'bg-amber-400/15 text-amber-300',
      value: 'text-amber-100',
      glow: 'bg-amber-400',
      line: 'from-amber-400 to-amber-200',
    },
    emerald: {
      border: 'border-emerald-400/25',
      background: 'from-emerald-500/15',
      icon: 'bg-emerald-400/15 text-emerald-300',
      value: 'text-emerald-100',
      glow: 'bg-emerald-400',
      line: 'from-emerald-400 to-emerald-200',
    },
  }

  const colors = tones[tone] || tones.cyan

  return (
    <article
      className={`group relative isolate overflow-hidden rounded-xl border bg-gradient-to-br ${colors.border} ${colors.background} via-slate-900/95 to-slate-950/90 p-4 transition-all duration-300 hover:-translate-y-1 hover:shadow-xl hover:shadow-black/20 ${featured ? 'col-span-2 p-5 sm:p-5' : ''}`}
    >
      <div className={`pointer-events-none absolute -right-8 -top-8 -z-10 h-28 w-28 rounded-full ${colors.glow} opacity-[0.10] blur-2xl transition-opacity duration-300 group-hover:opacity-25`} />

      <div className="flex items-center justify-between gap-3">
        <div className="flex min-w-0 items-center gap-3">
          <span className={`shrink-0 rounded-xl ${colors.icon} ${featured ? 'p-3' : 'p-2.5'}`}>
            <Icon size={featured ? 22 : 18} />
          </span>

          <div className="min-w-0">
            <p className="text-xs font-semibold text-slate-300">
              {label}
            </p>
            {featured && (
              <p className="mt-1 text-[10px] text-slate-500">
                Total records in the cleaned dataset
              </p>
            )}
          </div>
        </div>

        <p className={`shrink-0 text-right font-bold tracking-tight tabular-nums ${colors.value} ${featured ? 'text-3xl sm:text-4xl' : 'text-2xl'}`}>
          {value}
        </p>
      </div>

      <div className="mt-4 h-1 overflow-hidden rounded-full bg-slate-800/80">
        <div className={`h-full w-full rounded-full bg-gradient-to-r ${colors.line} opacity-80 transition-opacity duration-300 group-hover:opacity-100`} />
      </div>
    </article>
  )
}

function LoadingState() {
  return (
    <div className="space-y-6" aria-live="polite" aria-busy="true">
      <div className="h-9 w-64 animate-pulse rounded-lg bg-slate-800" />

      <div className="grid gap-4 sm:grid-cols-2 xl:grid-cols-4">
        {Array.from({ length: 4 }).map((_, index) => (
          <div
            key={index}
            className="h-36 animate-pulse rounded-2xl border border-slate-800 bg-slate-900/80"
          />
        ))}
      </div>

      <div className="h-80 animate-pulse rounded-2xl border border-slate-800 bg-slate-900/80" />

      <p className="text-center text-sm text-slate-500">
        Loading market analysis...
      </p>
    </div>
  )
}

function ErrorState({ message, onRetry }) {
  return (
    <div className="rounded-2xl border border-rose-500/25 bg-gradient-to-br from-rose-500/10 to-slate-950 p-8 shadow-lg shadow-black/10">
      <Activity size={26} className="text-rose-300" />

      <h2 className="mt-4 text-lg font-semibold text-white">
        Analytics could not be loaded
      </h2>

      <p className="mt-2 max-w-xl text-sm leading-6 text-slate-400">
        {message}
      </p>

      <button
        type="button"
        onClick={onRetry}
        className="mt-5 inline-flex items-center gap-2 rounded-xl border border-cyan-300/20 bg-cyan-400 px-4 py-2.5 text-sm font-bold text-slate-950 shadow-lg shadow-cyan-950/20 transition hover:-translate-y-0.5 hover:bg-cyan-300 focus:outline-none focus:ring-2 focus:ring-cyan-300/50"
      >
        <RefreshCw size={15} />
        Retry loading data
      </button>
    </div>
  )
}

function EmptyChartState({ message }) {
  return (
    <div className="flex h-full min-h-48 flex-col items-center justify-center rounded-xl border border-dashed border-slate-800 bg-slate-950/30 px-5 text-center">
      <BarChart3 size={25} className="text-slate-600" />
      <p className="mt-3 text-sm font-medium text-slate-300">
        No chart data available
      </p>
      <p className="mt-1 max-w-sm text-xs leading-5 text-slate-500">
        {message}
      </p>
    </div>
  )
}

function AnalyticsContent({ data }) {
  const [dimension, setDimension] = useState('genre')
  const [metric, setMetric] = useState('sales_millions')
  const [categoryLimit, setCategoryLimit] = useState('10')
  const [annualMetric, setAnnualMetric] = useState('sales_millions')
  const [yearFilter, setYearFilter] = useState('all')

  const summary = data.summary ?? {}
  const genreSales = data.genre_sales ?? EMPTY_ARRAY
  const platformSales = data.platform_sales ?? EMPTY_ARRAY
  const topPublishers = data.top_publishers ?? EMPTY_ARRAY
  const annualSales = data.annual_sales ?? EMPTY_ARRAY
  const regionalSales = data.regional_sales ?? EMPTY_ARRAY
  const topGames = data.top_games ?? EMPTY_ARRAY

  const categorySource = useMemo(() => {
    if (dimension === 'platform') return platformSales
    if (dimension === 'publisher') return topPublishers
    return genreSales
  }, [dimension, genreSales, platformSales, topPublishers])

  const categoryData = useMemo(() => {
    const sorted = [...categorySource].sort(
      (a, b) => Number(b[metric] ?? 0) - Number(a[metric] ?? 0),
    )

    return categoryLimit === 'all'
      ? sorted
      : sorted.slice(0, Number(categoryLimit))
  }, [categorySource, metric, categoryLimit])

  const annualData = useMemo(() => {
    if (yearFilter === 'all') return [...annualSales]

    return annualSales.filter(
      (item) => Number(item.year) >= Number(yearFilter),
    )
  }, [annualSales, yearFilter])

  const topGenre = genreSales[0]
  const topPlatform = platformSales[0]
  const topPublisher = topPublishers[0]

  const peakYear = [...annualSales].sort(
    (a, b) => Number(b.sales_millions ?? 0) - Number(a.sales_millions ?? 0),
  )[0]

  const metricLabel = metric === 'sales_millions'
    ? 'Global sales (millions)'
    : 'Number of games'

  const annualMetricLabel = annualMetric === 'sales_millions'
    ? 'Global sales (millions)'
    : 'Game releases'

  return (
    <div className="space-y-8">
      {/* Key market insights */}
      <section>
        <div className="mb-5 flex items-end justify-between gap-3">
          <div>
            <div className="mb-2 flex items-center gap-2">
              <Sparkles size={15} className="text-amber-300" />
              <span className="text-[10px] font-bold uppercase tracking-[0.18em] text-amber-300">
                Executive snapshot
              </span>
            </div>

            <h2 className="text-lg font-semibold tracking-tight text-white">
              Key market discoveries
            </h2>

            <p className="mt-1 text-xs text-slate-500">
              Leading categories calculated from the available dataset.
            </p>
          </div>

          <span className="hidden rounded-full border border-emerald-400/20 bg-emerald-400/5 px-3 py-1.5 text-[10px] font-semibold uppercase tracking-wider text-emerald-300 sm:inline-flex">
            Dataset insights
          </span>
        </div>

        <div className="grid gap-4 sm:grid-cols-2 xl:grid-cols-4">
          <InsightCard
            title="Leading genre"
            value={topGenre?.category ?? 'Not available'}
            description={topGenre ? `${formatSales(topGenre.sales_millions)} global sales` : 'No genre summary available'}
            icon={Trophy}
            tone="violet"
          />

          <InsightCard
            title="Leading platform"
            value={topPlatform?.category ?? 'Not available'}
            description={topPlatform ? `${formatSales(topPlatform.sales_millions)} global sales` : 'No platform summary available'}
            icon={Gamepad2}
            tone="blue"
          />

          <InsightCard
            title="Leading publisher"
            value={topPublisher?.category ?? 'Not available'}
            description={topPublisher ? `${formatSales(topPublisher.sales_millions)} global sales` : 'No publisher summary available'}
            icon={Database}
            tone="amber"
          />

          <InsightCard
            title="Highest sales year"
            value={peakYear?.year ?? 'Not available'}
            description={peakYear ? `${formatSales(peakYear.sales_millions)} global sales` : 'No annual summary available'}
            icon={TrendingUp}
            tone="emerald"
          />
        </div>
      </section>

      {/* Category comparison */}
      <ChartCard
        title="Category performance explorer"
        description={`Compare ${dimension} by ${metricLabel.toLowerCase()}.`}
        actions={
          <div className="grid w-full grid-cols-2 gap-2 sm:w-auto sm:grid-cols-3">
            <SelectControl
              label="Category"
              value={dimension}
              onChange={setDimension}
              options={[
                { value: 'genre', label: 'Genre' },
                { value: 'platform', label: 'Platform' },
                { value: 'publisher', label: 'Publisher' },
              ]}
            />

            <SelectControl
              label="Metric"
              value={metric}
              onChange={setMetric}
              options={[
                { value: 'sales_millions', label: 'Global sales' },
                { value: 'game_count', label: 'Game count' },
              ]}
            />

            <SelectControl
              label="Display"
              value={categoryLimit}
              onChange={setCategoryLimit}
              options={[
                { value: '10', label: 'Top 10' },
                { value: '20', label: 'Top 20' },
                { value: 'all', label: 'All available' },
              ]}
            />
          </div>
        }
      >
        <div className="h-[430px] w-full">
          {categoryData.length > 0 ? (
            <ResponsiveContainer width="100%" height="100%">
              <BarChart
                data={categoryData}
                layout="vertical"
                margin={{ top: 5, right: 20, left: 15, bottom: 5 }}
              >
                <CartesianGrid stroke="#1e293b" horizontal={false} />

                <XAxis
                  type="number"
                  stroke="#64748b"
                  fontSize={10}
                  tickLine={false}
                  axisLine={false}
                  tickFormatter={(value) => metric === 'sales_millions' ? `${value}M` : formatNumber(value)}
                />

                <YAxis
                  type="category"
                  dataKey="category"
                  stroke="#94a3b8"
                  fontSize={10}
                  width={125}
                  tickLine={false}
                  axisLine={false}
                />

                <Tooltip content={<ChartTooltip />} />

                <Bar
                  dataKey={metric}
                  name={metricLabel}
                  radius={[0, 6, 6, 0]}
                  maxBarSize={25}
                  animationDuration={700}
                >
                  {categoryData.map((item, index) => (
                    <Cell
                      key={item.category ?? index}
                      fill={CHART_COLORS[index % CHART_COLORS.length]}
                    />
                  ))}
                </Bar>
              </BarChart>
            </ResponsiveContainer>
          ) : (
            <EmptyChartState message="Try another category or check whether the selected dataset contains records for this comparison." />
          )}
        </div>
      </ChartCard>

      {/* Annual trend */}
      <ChartCard
        title="Historical market trends"
        description={`Annual ${annualMetricLabel.toLowerCase()} across the selected release period.`}
        actions={
          <div className="grid w-full grid-cols-2 gap-2 sm:w-auto">
            <SelectControl
              label="Measure"
              value={annualMetric}
              onChange={setAnnualMetric}
              options={[
                { value: 'sales_millions', label: 'Global sales' },
                { value: 'game_count', label: 'Game releases' },
              ]}
            />

            <SelectControl
              label="Release period"
              value={yearFilter}
              onChange={setYearFilter}
              options={[
                { value: 'all', label: 'All years' },
                { value: '2000', label: '2000 onward' },
                { value: '2010', label: '2010 onward' },
                { value: '2015', label: '2015 onward' },
              ]}
            />
          </div>
        }
      >
        <div className="h-80 w-full">
          {annualData.length > 0 ? (
            <ResponsiveContainer width="100%" height="100%">
              <AreaChart
                data={annualData}
                margin={{ top: 10, right: 15, left: 0, bottom: 5 }}
              >
                <defs>
                  <linearGradient id="gamescopeAnnualGradient" x1="0" y1="0" x2="0" y2="1">
                    <stop offset="0%" stopColor="#22d3ee" stopOpacity={0.32} />
                    <stop offset="55%" stopColor="#818cf8" stopOpacity={0.12} />
                    <stop offset="100%" stopColor="#22d3ee" stopOpacity={0} />
                  </linearGradient>
                </defs>

                <CartesianGrid
                  stroke="#1e293b"
                  vertical={false}
                  strokeDasharray="3 3"
                />

                <XAxis
                  dataKey="year"
                  stroke="#64748b"
                  fontSize={10}
                  tickLine={false}
                  axisLine={false}
                />

                <YAxis
                  stroke="#64748b"
                  fontSize={10}
                  tickLine={false}
                  axisLine={false}
                  tickFormatter={(value) => annualMetric === 'sales_millions' ? `${value}M` : formatNumber(value)}
                />

                <Tooltip content={<ChartTooltip />} />

                <Area
                  type="monotone"
                  dataKey={annualMetric}
                  name={annualMetricLabel}
                  stroke="#22d3ee"
                  strokeWidth={2.5}
                  fill="url(#gamescopeAnnualGradient)"
                  activeDot={{ r: 5, fill: '#a5f3fc', stroke: '#0e7490', strokeWidth: 2 }}
                  dot={false}
                  animationDuration={850}
                />
              </AreaChart>
            </ResponsiveContainer>
          ) : (
            <EmptyChartState message="There are no annual records in the selected release period." />
          )}
        </div>
      </ChartCard>

      {/* Regional comparison and market coverage */}
      <section className="grid gap-5 xl:grid-cols-2">
        <ChartCard
          title="Regional market comparison"
          description="Total recorded sales across the four geographic sales regions."
        >
          <div className="h-72 w-full">
            {regionalSales.length > 0 ? (
              <ResponsiveContainer width="100%" height="100%">
                <BarChart
                  data={regionalSales}
                  layout="vertical"
                  margin={{ top: 5, right: 15, left: 10, bottom: 5 }}
                >
                  <CartesianGrid stroke="#1e293b" horizontal={false} />

                  <XAxis
                    type="number"
                    stroke="#64748b"
                    fontSize={10}
                    tickLine={false}
                    axisLine={false}
                    tickFormatter={(value) => `${value}M`}
                  />

                  <YAxis
                    type="category"
                    dataKey="region"
                    stroke="#94a3b8"
                    fontSize={11}
                    width={105}
                    tickLine={false}
                    axisLine={false}
                  />

                  <Tooltip content={<ChartTooltip />} />

                  <Bar
                    dataKey="sales_millions"
                    name="Global regional sales"
                    radius={[0, 6, 6, 0]}
                    maxBarSize={30}
                    animationDuration={700}
                  >
                    {regionalSales.map((item, index) => (
                      <Cell
                        key={item.region ?? index}
                        fill={CHART_COLORS[index % CHART_COLORS.length]}
                      />
                    ))}
                  </Bar>
                </BarChart>
              </ResponsiveContainer>
            ) : (
              <EmptyChartState message="Regional sales are not available in the current response." />
            )}
          </div>
        </ChartCard>

        <ChartCard
          title="Market coverage"
          description="Dataset scale, category breadth, and historical release coverage."
        >
          <div className="grid grid-cols-2 gap-3">
            <CoverageCard
              label="Video game records"
              value={formatNumber(summary.total_games)}
              icon={Database}
              tone="cyan"
              featured
            />

            <CoverageCard
              label="Gaming platforms"
              value={formatNumber(summary.total_platforms)}
              icon={Globe2}
              tone="blue"
            />

            <CoverageCard
              label="Game genres"
              value={formatNumber(summary.total_genres)}
              icon={BarChart3}
              tone="violet"
            />

            <CoverageCard
              label="Game publishers"
              value={formatNumber(summary.total_publishers)}
              icon={Trophy}
              tone="amber"
            />

            <CoverageCard
              label="Historical coverage"
              value={`${summary.first_release_year ?? '—'}–${summary.last_release_year ?? '—'}`}
              icon={Activity}
              tone="emerald"
              featured
            />
          </div>
        </ChartCard>
      </section>

      {/* Best-selling titles */}
      <ChartCard
        title="Top-selling video games"
        description="Ten highest-selling titles in the cleaned dataset, ranked by global sales."
        actions={
          <span className="inline-flex items-center gap-1.5 rounded-full border border-emerald-400/20 bg-emerald-400/5 px-3 py-1.5 text-[10px] font-bold uppercase tracking-wider text-emerald-300">
            <TrendingUp size={12} />
            Sales leaders
          </span>
        }
      >
        {topGames.length > 0 ? (
          <div className="overflow-x-auto rounded-xl border border-slate-800/80">
            <table className="w-full min-w-[680px] border-collapse text-left">
              <thead>
                <tr className="bg-slate-950/90 text-[10px] font-bold uppercase tracking-[0.13em] text-slate-400">
                  <th className="px-4 py-4 text-center">Rank</th>
                  <th className="px-4 py-4">Game title</th>
                  <th className="px-4 py-4">Platform</th>
                  <th className="px-4 py-4">Genre</th>
                  <th className="px-4 py-4 text-center">Release year</th>
                  <th className="px-4 py-4 text-right">Global sales</th>
                </tr>
              </thead>

              <tbody>
                {topGames.map((game, index) => {
                  const rankTone = index === 0
                    ? 'border-amber-300/25 bg-amber-300/10 text-amber-200'
                    : index === 1
                      ? 'border-slate-300/20 bg-slate-300/10 text-slate-200'
                      : index === 2
                        ? 'border-orange-300/20 bg-orange-300/10 text-orange-200'
                        : 'border-slate-700 bg-slate-800/70 text-slate-400'

                  return (
                    <tr
                      key={`${game.name}-${game.platform}-${index}`}
                      className={`border-t border-slate-800/80 transition-colors duration-200 hover:bg-cyan-400/[0.06] ${index % 2 === 0 ? 'bg-slate-900/35' : 'bg-slate-950/35'}`}
                    >
                      <td className="px-4 py-3.5 text-center">
                        <span className={`inline-flex h-8 min-w-8 items-center justify-center rounded-lg border px-2 text-xs font-bold tabular-nums ${rankTone}`}>
                          {index + 1}
                        </span>
                      </td>

                      <td className="max-w-[260px] px-4 py-3.5">
                        <span className="block truncate text-sm font-semibold text-slate-100" title={game.name}>
                          {game.name}
                        </span>
                      </td>

                      <td className="px-4 py-3.5">
                        <span className="inline-flex rounded-lg border border-blue-400/15 bg-blue-400/[0.07] px-2.5 py-1 text-xs font-semibold text-blue-200">
                          {game.platform}
                        </span>
                      </td>

                      <td className="px-4 py-3.5">
                        <span className="inline-flex rounded-lg border border-violet-400/15 bg-violet-400/[0.07] px-2.5 py-1 text-xs font-medium text-violet-200">
                          {game.genre}
                        </span>
                      </td>

                      <td className="px-4 py-3.5 text-center">
                        <span className="text-xs font-medium tabular-nums text-amber-200">
                          {game.year_of_release ?? 'Unknown'}
                        </span>
                      </td>

                      <td className="px-4 py-3.5 text-right">
                        <span className="inline-flex items-center justify-end gap-1.5 text-sm font-bold tabular-nums text-emerald-300">
                          {formatSales(game.global_sales_millions)}
                          <TrendingUp size={13} className="text-emerald-500" />
                        </span>
                      </td>
                    </tr>
                  )
                })}
              </tbody>
            </table>
          </div>
        ) : (
          <EmptyChartState message="No top-selling game records were returned by the analytics endpoint." />
        )}

        <div className="mt-3 flex flex-wrap items-center justify-between gap-2 text-[10px] text-slate-500">
          <span>Ranked by recorded global sales.</span>
          <span className="font-medium text-slate-400">
            {formatNumber(topGames.length)} titles displayed
          </span>
        </div>
      </ChartCard>

      {/* Dataset provenance */}
      <div className="flex flex-wrap items-center justify-between gap-3 rounded-xl border border-slate-800/80 bg-gradient-to-r from-slate-900/80 to-slate-950/70 px-5 py-4 shadow-sm">
        <div className="flex items-center gap-3">
          <span className="rounded-lg bg-cyan-400/10 p-2 text-cyan-300">
            <Database size={15} />
          </span>
          <div>
            <p className="text-xs font-semibold text-slate-300">
              Analysis source
            </p>
            <p className="mt-0.5 text-[10px] text-slate-500">
              GameScope cleaned video game sales dataset.
            </p>
          </div>
        </div>

        <span className="inline-flex items-center gap-2 rounded-full border border-emerald-400/20 bg-emerald-400/5 px-3 py-1.5 text-[10px] font-semibold text-emerald-300">
          <span className="h-1.5 w-1.5 animate-pulse rounded-full bg-emerald-400" />
          Dataset-driven analysis
        </span>
      </div>
    </div>
  )
}

export default function AnalyticsPage() {
  const [data, setData] = useState(null)
  const [loading, setLoading] = useState(true)
  const [error, setError] = useState('')
  const [retryCount, setRetryCount] = useState(0)

  useEffect(() => {
    const controller = new AbortController()

    async function loadData() {
      setLoading(true)
      setError('')

      try {
        const result = await getAnalyticsOverview({
          signal: controller.signal,
        })

        if (!controller.signal.aborted) {
          setData(result)
        }
      } catch (requestError) {
        if (!controller.signal.aborted) {
          setError(getApiErrorMessage(requestError))
        }
      } finally {
        if (!controller.signal.aborted) {
          setLoading(false)
        }
      }
    }

    loadData()

    return () => controller.abort()
  }, [retryCount])

  const retry = () => {
    setRetryCount((value) => value + 1)
  }

  return (
    <div className="space-y-8">
      <div className="flex flex-wrap items-end justify-between gap-4">
        <PageHeading
          eyebrow="Exploratory data analysis"
          title="Market Analytics"
          description="Investigate video game market performance using interactive, dataset-driven visualizations."
        />

        <button
          type="button"
          onClick={retry}
          disabled={loading}
          className="mb-8 inline-flex items-center gap-2 rounded-xl border border-cyan-400/20 bg-slate-900/90 px-4 py-2.5 text-sm font-semibold text-cyan-100 shadow-lg shadow-black/10 transition-all duration-200 hover:-translate-y-0.5 hover:border-cyan-300/50 hover:bg-cyan-400/10 hover:text-cyan-200 focus:outline-none focus:ring-2 focus:ring-cyan-400/40 disabled:cursor-not-allowed disabled:opacity-50"
        >
          <RefreshCw
            size={15}
            className={loading ? 'animate-spin' : ''}
          />
          Refresh analysis
        </button>
      </div>

      {loading && !data ? (
        <LoadingState />
      ) : error && !data ? (
        <ErrorState message={error} onRetry={retry} />
      ) : data ? (
        <>
          {error && (
            <p className="rounded-xl border border-amber-400/20 bg-amber-400/5 p-3 text-sm text-amber-200">
              Refresh failed. Displaying the last successfully loaded data.
            </p>
          )}

          <AnalyticsContent data={data} />
        </>
      ) : null}
    </div>
  )
}
