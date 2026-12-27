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
  BarChart3,
  Database,
  Globe2,
  Gamepad2,
  RefreshCw,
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

function formatNumber(value) {
  return numberFormatter.format(value ?? 0)
}

function formatSales(value) {
  return `${Number(value ?? 0).toLocaleString('en-US', {
    minimumFractionDigits: 2,
    maximumFractionDigits: 2,
  })}M`
}

function ChartTooltip({ active, payload, label }) {
  if (!active || !payload?.length) return null

  return (
    <div className="rounded-xl border border-slate-700 bg-slate-950 px-4 py-3 shadow-xl">
      <p className="mb-2 text-xs font-medium text-slate-400">
        {label}
      </p>

      {payload.map((item, index) => {
        const isCount =
          item.dataKey === 'game_count'

        return (
          <p
            key={`${item.dataKey}-${index}`}
            className="text-sm font-semibold text-cyan-300"
          >
            {item.name}:{' '}
            {isCount
              ? formatNumber(item.value)
              : formatSales(Number(item.value))}
            {isCount ? ' games' : ''}
          </p>
        )
      })}
    </div>
  )
}

function PageHeading({ eyebrow, title, description }) {
  return (
    <div className="mb-8">
      <p className="mb-3 text-xs font-bold uppercase tracking-[0.2em] text-cyan-400">
        {eyebrow}
      </p>

      <h1 className="text-3xl font-bold tracking-tight text-white sm:text-4xl">
        {title}
      </h1>

      <p className="mt-3 max-w-2xl text-sm leading-6 text-slate-400 sm:text-base">
        {description}
      </p>
    </div>
  )
}

function ChartCard({ title, description, children, actions }) {
  return (
    <section className="min-w-0 rounded-2xl border border-slate-800 bg-slate-900/60 p-5 sm:p-6">
      <div className="mb-5 flex flex-wrap items-start justify-between gap-3">
        <div>
          <h2 className="text-base font-semibold text-white">
            {title}
          </h2>

          <p className="mt-1 text-xs text-slate-500">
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
      <span className="text-xs font-medium text-slate-400">
        {label}
      </span>

      <select
        value={value}
        onChange={(event) => onChange(event.target.value)}
        className="min-w-0 rounded-lg border border-slate-700 bg-slate-950 px-3 py-2.5 text-sm text-slate-200 outline-none transition focus:border-cyan-500"
      >
        {options.map((option) => (
          <option
            key={option.value}
            value={option.value}
          >
            {option.label}
          </option>
        ))}
      </select>
    </label>
  )
}

function InsightCard({ title, value, description, icon: Icon }) {
  return (
    <article className="rounded-xl border border-slate-800 bg-slate-900/60 p-5">
      <div className="flex items-center justify-between">
        <p className="text-xs font-medium text-slate-400">
          {title}
        </p>

        <Icon size={18} className="text-cyan-400" />
      </div>

      <p className="mt-4 truncate text-xl font-bold text-white">
        {value}
      </p>

      <p className="mt-2 text-xs text-slate-500">
        {description}
      </p>
    </article>
  )
}

function LoadingState() {
  return (
    <div className="space-y-5">
      <div className="h-9 w-64 animate-pulse rounded-lg bg-slate-800" />

      <div className="grid gap-4 sm:grid-cols-2 xl:grid-cols-4">
        {Array.from({ length: 4 }).map((_, index) => (
          <div
            key={index}
            className="h-28 animate-pulse rounded-xl bg-slate-900"
          />
        ))}
      </div>

      <div className="h-80 animate-pulse rounded-2xl bg-slate-900" />

      <p className="text-center text-sm text-slate-500">
        Loading market analysis...
      </p>
    </div>
  )
}

function ErrorState({ message, onRetry }) {
  return (
    <div className="rounded-2xl border border-red-500/20 bg-red-500/5 p-8">
      <Activity size={26} className="text-red-400" />

      <h2 className="mt-4 text-lg font-semibold text-white">
        Analytics could not be loaded
      </h2>

      <p className="mt-2 max-w-xl text-sm leading-6 text-slate-400">
        {message}
      </p>

      <button
        type="button"
        onClick={onRetry}
        className="mt-5 inline-flex items-center gap-2 rounded-lg bg-cyan-500 px-4 py-2.5 text-sm font-semibold text-slate-950 hover:bg-cyan-400"
      >
        <RefreshCw size={15} />
        Retry
      </button>
    </div>
  )
}

function AnalyticsContent({ data }) {
  const [dimension, setDimension] = useState('genre')
  const [metric, setMetric] = useState('sales_millions')
  const [categoryLimit, setCategoryLimit] = useState('10')
  const [annualMetric, setAnnualMetric] = useState('sales_millions')
  const [yearFilter, setYearFilter] = useState('all')

  const categorySource = useMemo(() => {
    if (dimension === 'platform') {
      return data.platform_sales
    }

    if (dimension === 'publisher') {
      return data.top_publishers
    }

    return data.genre_sales
  }, [data, dimension])

  const categoryData = useMemo(() => {
    const sorted = [...categorySource].sort(
      (a, b) => b[metric] - a[metric],
    )

    return categoryLimit === 'all'
      ? sorted
      : sorted.slice(0, Number(categoryLimit))
  }, [categorySource, metric, categoryLimit])

  const annualData = useMemo(() => {
    let filtered = [...data.annual_sales]

    if (yearFilter !== 'all') {
      filtered = filtered.filter(
        (item) => item.year >= Number(yearFilter),
      )
    }

    return filtered
  }, [data, yearFilter])

  const topGenre = data.genre_sales[0]
  const topPlatform = data.platform_sales[0]
  const topPublisher = data.top_publishers[0]

  const peakYear = [...data.annual_sales].sort(
    (a, b) => b.sales_millions - a.sales_millions,
  )[0]

  const metricLabel = metric === 'sales_millions'
    ? 'Global sales (millions)'
    : 'Number of games'

  const annualMetricLabel = annualMetric === 'sales_millions'
    ? 'Global sales (millions)'
    : 'Game releases'

  return (
    <div className="space-y-8">

      {/* Overview insights */}

      <section>
        <div className="mb-5">
          <h2 className="text-base font-semibold text-white">
            Key market discoveries
          </h2>

          <p className="mt-1 text-xs text-slate-500">
            Leading categories calculated from the complete dataset.
          </p>
        </div>

        <div className="grid gap-4 sm:grid-cols-2 xl:grid-cols-4">
          <InsightCard
            title="Leading genre"
            value={topGenre.category}
            description={`${formatSales(topGenre.sales_millions)} global sales`}
            icon={Trophy}
          />

          <InsightCard
            title="Leading platform"
            value={topPlatform.category}
            description={`${formatSales(topPlatform.sales_millions)} global sales`}
            icon={Gamepad2}
          />

          <InsightCard
            title="Leading publisher"
            value={topPublisher.category}
            description={`${formatSales(topPublisher.sales_millions)} global sales`}
            icon={Database}
          />

          <InsightCard
            title="Highest sales year"
            value={peakYear.year}
            description={`${formatSales(peakYear.sales_millions)} global sales`}
            icon={TrendingUp}
          />
        </div>
      </section>

      {/* Category comparison */}

      <ChartCard
        title="Category performance explorer"
        description={`Compare ${dimension} by ${metricLabel.toLowerCase()}.`}
        actions={
          <div className="grid grid-cols-2 gap-2 sm:grid-cols-3">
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
          <ResponsiveContainer width="100%" height="100%">
            <BarChart
              data={categoryData}
              layout="vertical"
              margin={{
                top: 5,
                right: 20,
                left: 15,
                bottom: 5,
              }}
            >
              <CartesianGrid
                stroke="#1e293b"
                horizontal={false}
              />

              <XAxis
                type="number"
                stroke="#64748b"
                fontSize={10}
                tickLine={false}
                axisLine={false}
                tickFormatter={(value) =>
                  metric === 'sales_millions'
                    ? `${value}M`
                    : formatNumber(value)
                }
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
                radius={[0, 5, 5, 0]}
                maxBarSize={25}
              >
                {categoryData.map((item, index) => (
                  <Cell
                    key={item.category}
                    fill={CHART_COLORS[index % CHART_COLORS.length]}
                  />
                ))}
              </Bar>
            </BarChart>
          </ResponsiveContainer>
        </div>
      </ChartCard>

      {/* Annual trend */}

      <ChartCard
        title="Historical market trends"
        description={`Annual ${annualMetricLabel.toLowerCase()} across the selected release period.`}
        actions={
          <div className="grid grid-cols-2 gap-2">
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
          <ResponsiveContainer width="100%" height="100%">
            <AreaChart
              data={annualData}
              margin={{
                top: 10,
                right: 15,
                left: 0,
                bottom: 5,
              }}
            >
              <defs>
                <linearGradient
                  id="edaAnnualGradient"
                  x1="0"
                  y1="0"
                  x2="0"
                  y2="1"
                >
                  <stop
                    offset="0%"
                    stopColor="#22d3ee"
                    stopOpacity={0.3}
                  />

                  <stop
                    offset="100%"
                    stopColor="#22d3ee"
                    stopOpacity={0}
                  />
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
                tickFormatter={(value) =>
                  annualMetric === 'sales_millions'
                    ? `${value}M`
                    : formatNumber(value)
                }
              />

              <Tooltip content={<ChartTooltip />} />

              <Area
                type="monotone"
                dataKey={annualMetric}
                name={annualMetricLabel}
                stroke="#22d3ee"
                strokeWidth={2.5}
                fill="url(#edaAnnualGradient)"
                activeDot={{
                  r: 5,
                  fill: '#22d3ee',
                }}
              />
            </AreaChart>
          </ResponsiveContainer>
        </div>
      </ChartCard>

      {/* Regional comparison */}

      <section className="grid gap-5 xl:grid-cols-2">
        <ChartCard
          title="Regional market comparison"
          description="Total recorded sales across four geographic regions."
        >
          <div className="h-72 w-full">
            <ResponsiveContainer width="100%" height="100%">
              <BarChart
                data={data.regional_sales}
                layout="vertical"
                margin={{
                  top: 5,
                  right: 15,
                  left: 10,
                  bottom: 5,
                }}
              >
                <CartesianGrid
                  stroke="#1e293b"
                  horizontal={false}
                />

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
                  radius={[0, 5, 5, 0]}
                >
                  {data.regional_sales.map((item, index) => (
                    <Cell
                      key={item.region}
                      fill={CHART_COLORS[index]}
                    />
                  ))}
                </Bar>
              </BarChart>
            </ResponsiveContainer>
          </div>
        </ChartCard>

        <ChartCard
          title="Market coverage"
          description="Dataset size and historical release coverage."
        >
          <div className="space-y-5">
            {[
              {
                label: 'Video game records',
                value: formatNumber(data.summary.total_games),
                icon: Database,
              },
              {
                label: 'Gaming platforms',
                value: formatNumber(data.summary.total_platforms),
                icon: Globe2,
              },
              {
                label: 'Game genres',
                value: formatNumber(data.summary.total_genres),
                icon: BarChart3,
              },
              {
                label: 'Game publishers',
                value: formatNumber(data.summary.total_publishers),
                icon: Trophy,
              },
              {
                label: 'Historical coverage',
                value: `${data.summary.first_release_year}–${data.summary.last_release_year}`,
                icon: Activity,
              },
            ].map((item) => {
              const Icon = item.icon

              return (
                <div
                  key={item.label}
                  className="flex items-center justify-between gap-3 border-b border-slate-800 pb-4 last:border-0 last:pb-0"
                >
                  <div className="flex items-center gap-3">
                    <div className="rounded-lg bg-cyan-500/10 p-2 text-cyan-400">
                      <Icon size={17} />
                    </div>

                    <span className="text-sm text-slate-400">
                      {item.label}
                    </span>
                  </div>

                  <span className="text-sm font-semibold text-white">
                    {item.value}
                  </span>
                </div>
              )
            })}
          </div>
        </ChartCard>
      </section>

      {/* Best-selling titles */}

      <ChartCard
        title="Top-selling video games"
        description="Ten highest-selling titles in the cleaned dataset."
      >
        <div className="overflow-x-auto">
          <table className="w-full min-w-[620px] text-left">
            <thead>
              <tr className="border-b border-slate-800 text-[11px] uppercase tracking-wider text-slate-500">
                <th className="px-3 py-3">Rank</th>
                <th className="px-3 py-3">Game</th>
                <th className="px-3 py-3">Platform</th>
                <th className="px-3 py-3">Genre</th>
                <th className="px-3 py-3">Release year</th>
                <th className="px-3 py-3">Global sales</th>
              </tr>
            </thead>

            <tbody>
              {data.top_games.map((game, index) => (
                <tr
                  key={`${game.name}-${game.platform}`}
                  className="border-b border-slate-800/70 last:border-0"
                >
                  <td className="px-3 py-4 text-sm text-slate-500">
                    #{index + 1}
                  </td>

                  <td className="px-3 py-4 text-sm font-semibold text-white">
                    {game.name}
                  </td>

                  <td className="px-3 py-4 text-sm text-slate-400">
                    {game.platform}
                  </td>

                  <td className="px-3 py-4 text-sm text-slate-400">
                    {game.genre}
                  </td>

                  <td className="px-3 py-4 text-sm text-slate-400">
                    {game.year_of_release ?? 'Unknown'}
                  </td>

                  <td className="px-3 py-4 text-sm font-semibold text-emerald-400">
                    {formatSales(game.global_sales_millions)}
                  </td>
                </tr>
              ))}
            </tbody>
          </table>
        </div>
      </ChartCard>

      <div className="flex flex-wrap items-center justify-between gap-3 rounded-xl border border-slate-800 bg-slate-900/40 px-5 py-4">
        <span className="text-xs text-slate-500">
          Analysis source: GameScope cleaned video game sales dataset.
        </span>

        <span className="flex items-center gap-2 text-xs text-emerald-400">
          <span className="h-2 w-2 rounded-full bg-emerald-400" />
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
          className="mb-8 inline-flex items-center gap-2 rounded-xl border border-slate-700 bg-slate-900 px-4 py-2.5 text-sm text-slate-300 transition hover:border-cyan-500/40 hover:text-cyan-300 disabled:opacity-50"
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
        <ErrorState
          message={error}
          onRetry={retry}
        />
      ) : data ? (
        <>
          {error && (
            <p className="rounded-lg border border-amber-500/20 bg-amber-500/5 p-3 text-sm text-amber-300">
              Refresh failed. Displaying the last successful data.
            </p>
          )}

          <AnalyticsContent data={data} />
        </>
      ) : null}
    </div>
  )
}