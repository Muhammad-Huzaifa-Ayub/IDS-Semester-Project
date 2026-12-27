import { useEffect, useMemo, useState } from 'react'

import {
  Activity,
  BarChart3,
  Database,
  Gamepad2,
  Globe2,
  RefreshCw,
  Sparkles,
  Users,
} from 'lucide-react'

import {
  Area,
  AreaChart,
  Bar,
  BarChart,
  CartesianGrid,
  Cell,
  Pie,
  PieChart,
  ResponsiveContainer,
  Tooltip,
  XAxis,
  YAxis,
} from 'recharts'

import {
  getAnalyticsOverview,
  getApiErrorMessage,
} from '../services/api.js'

const REGION_COLORS = [
  '#22d3ee',
  '#818cf8',
  '#34d399',
  '#fbbf24',
]

const SALES_COLORS = [
  '#22d3ee',
  '#818cf8',
  '#34d399',
  '#fbbf24',
  '#f472b6',
  '#a78bfa',
  '#2dd4bf',
]

const numberFormatter = new Intl.NumberFormat('en-US')

function formatNumber(value) {
  return numberFormatter.format(value ?? 0)
}

function formatSales(value) {
  return `${numberFormatter.format(value ?? 0)}M`
}

function ChartTooltip({ active, payload, label }) {
  if (!active || !payload?.length) {
    return null
  }

  return (
    <div className="rounded-xl border border-slate-700 bg-slate-950 px-4 py-3 shadow-xl">
      <p className="mb-2 text-xs font-medium text-slate-400">
        {label}
      </p>

      {payload.map((item, index) => (
        <p
          key={`${item.name}-${index}`}
          className="text-sm font-semibold text-cyan-300"
        >
          {item.name}: {formatSales(Number(item.value))}
        </p>
      ))}
    </div>
  )
}

function SectionHeading({ title, description }) {
  return (
    <div className="mb-5">
      <h2 className="text-base font-semibold text-white">
        {title}
      </h2>

      {description && (
        <p className="mt-1 text-xs text-slate-500">
          {description}
        </p>
      )}
    </div>
  )
}

function ChartCard({ title, description, children }) {
  return (
    <section className="min-w-0 rounded-2xl border border-slate-800 bg-slate-900/60 p-5 sm:p-6">
      <SectionHeading
        title={title}
        description={description}
      />

      {children}
    </section>
  )
}

function KpiCard({ title, value, subtitle, icon: Icon, accent }) {
  return (
    <article className="rounded-2xl border border-slate-800 bg-slate-900/60 p-5 transition-colors hover:border-slate-700">
      <div className="flex items-start justify-between">
        <div>
          <p className="text-sm font-medium text-slate-400">
            {title}
          </p>

          <p className="mt-3 text-2xl font-bold tracking-tight text-white sm:text-3xl">
            {value}
          </p>
        </div>

        <div className={`flex h-11 w-11 items-center justify-center rounded-xl ${accent}`}>
          <Icon size={21} />
        </div>
      </div>

      <p className="mt-4 text-xs text-slate-500">
        {subtitle}
      </p>
    </article>
  )
}

function LoadingDashboard() {
  return (
    <div className="space-y-6">
      <div className="h-8 w-64 animate-pulse rounded-lg bg-slate-800" />

      <div className="grid gap-4 sm:grid-cols-2 xl:grid-cols-4">
        {Array.from({ length: 4 }).map((_, index) => (
          <div
            key={index}
            className="h-32 animate-pulse rounded-2xl border border-slate-800 bg-slate-900"
          />
        ))}
      </div>

      <div className="grid gap-5 xl:grid-cols-2">
        <div className="h-80 animate-pulse rounded-2xl bg-slate-900" />
        <div className="h-80 animate-pulse rounded-2xl bg-slate-900" />
      </div>

      <p className="text-center text-sm text-slate-500">
        Loading real GameScope market analytics...
      </p>
    </div>
  )
}

function ErrorDashboard({ message, onRetry }) {
  return (
    <div className="rounded-2xl border border-red-500/20 bg-red-500/5 p-8">
      <div className="flex h-12 w-12 items-center justify-center rounded-xl bg-red-500/10 text-red-400">
        <Activity size={24} />
      </div>

      <h2 className="mt-5 text-lg font-semibold text-white">
        Dashboard data unavailable
      </h2>

      <p className="mt-3 max-w-xl text-sm leading-6 text-slate-400">
        {message}
      </p>

      <button
        type="button"
        onClick={onRetry}
        className="mt-6 inline-flex items-center gap-2 rounded-xl bg-cyan-500 px-4 py-2.5 text-sm font-semibold text-slate-950 transition hover:bg-cyan-400"
      >
        <RefreshCw size={16} />
        Retry connection
      </button>
    </div>
  )
}

function DashboardContent({ data }) {
  const { summary } = data

  const kpis = [
    {
      title: 'Total Games',
      value: formatNumber(summary.total_games),
      subtitle: 'Records in cleaned dataset',
      icon: Gamepad2,
      accent: 'bg-cyan-500/10 text-cyan-400',
    },
    {
      title: 'Global Sales',
      value: formatSales(summary.total_global_sales_millions),
      subtitle: 'Combined worldwide game sales',
      icon: Globe2,
      accent: 'bg-emerald-500/10 text-emerald-400',
    },
    {
      title: 'Platforms',
      value: formatNumber(summary.total_platforms),
      subtitle: 'Distinct gaming platforms',
      icon: Database,
      accent: 'bg-indigo-500/10 text-indigo-400',
    },
    {
      title: 'Genres',
      value: formatNumber(summary.total_genres),
      subtitle: 'Distinct video game genres',
      icon: BarChart3,
      accent: 'bg-amber-500/10 text-amber-400',
    },
    {
      title: 'Publishers',
      value: formatNumber(summary.total_publishers),
      subtitle: 'Distinct game publishers',
      icon: Users,
      accent: 'bg-pink-500/10 text-pink-400',
    },
  ]

  const topPlatforms = data.platform_sales.slice(0, 10)

  const regionalTotal = data.regional_sales.reduce(
    (sum, item) => sum + item.sales_millions,
    0,
  )

  return (
    <div className="space-y-8">

      {/* Welcome section */}

      <section className="flex flex-col justify-between gap-5 rounded-2xl border border-cyan-500/20 bg-gradient-to-r from-cyan-500/10 to-slate-900 p-6 sm:flex-row sm:items-center sm:p-8">
        <div>
          <div className="mb-3 flex items-center gap-2 text-cyan-300">
            <Sparkles size={17} />

            <span className="text-xs font-bold uppercase tracking-[0.2em]">
              Market intelligence overview
            </span>
          </div>

          <h2 className="text-xl font-bold text-white sm:text-2xl">
            Understand the gaming market.
          </h2>

          <p className="mt-2 max-w-2xl text-sm leading-6 text-slate-400">
            Explore real video game sales performance across
            genres, platforms, publishers, and global regions.
          </p>

          <p className="mt-4 text-xs text-slate-500">
            Historical dataset coverage: {summary.first_release_year}
            {' — '}
            {summary.last_release_year}
          </p>
        </div>

        <div className="hidden h-16 w-16 shrink-0 items-center justify-center rounded-2xl border border-cyan-500/20 bg-cyan-500/10 text-cyan-300 sm:flex">
          <Gamepad2 size={34} />
        </div>
      </section>

      {/* KPI cards */}

      <section>
        <SectionHeading
          title="Market at a glance"
          description="Key indicators calculated directly from the cleaned video game dataset."
        />

        <div className="grid gap-4 sm:grid-cols-2 xl:grid-cols-3 2xl:grid-cols-5">
          {kpis.map((item) => (
            <KpiCard
              key={item.title}
              {...item}
            />
          ))}
        </div>
      </section>

      {/* Charts */}

      <section className="grid gap-5 xl:grid-cols-2">

        {/* Annual sales */}

        <ChartCard
          title="Global sales over time"
          description="Combined worldwide sales by release year, in millions."
        >
          <div className="h-72 w-full">
            <ResponsiveContainer width="100%" height="100%">
              <AreaChart
                data={data.annual_sales}
                margin={{
                  top: 10,
                  right: 12,
                  left: 0,
                  bottom: 0,
                }}
              >
                <defs>
                  <linearGradient
                    id="salesGradient"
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
                  strokeDasharray="3 3"
                  vertical={false}
                />

                <XAxis
                  dataKey="year"
                  stroke="#64748b"
                  fontSize={11}
                  tickLine={false}
                  axisLine={false}
                  interval="preserveStartEnd"
                />

                <YAxis
                  stroke="#64748b"
                  fontSize={11}
                  tickLine={false}
                  axisLine={false}
                  tickFormatter={(value) => `${value}M`}
                />

                <Tooltip
                  content={<ChartTooltip />}
                />

                <Area
                  type="monotone"
                  dataKey="sales_millions"
                  name="Global sales"
                  stroke="#22d3ee"
                  strokeWidth={2.5}
                  fill="url(#salesGradient)"
                  activeDot={{
                    r: 5,
                    fill: '#22d3ee',
                  }}
                />
              </AreaChart>
            </ResponsiveContainer>
          </div>
        </ChartCard>

        {/* Genre sales */}

        <ChartCard
          title="Sales by genre"
          description="Global sales distribution across all game genres."
        >
          <div className="h-72 w-full">
            <ResponsiveContainer width="100%" height="100%">
              <BarChart
                data={data.genre_sales}
                layout="vertical"
                margin={{
                  top: 0,
                  right: 15,
                  left: 10,
                  bottom: 0,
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
                  dataKey="category"
                  stroke="#94a3b8"
                  fontSize={10}
                  width={100}
                  tickLine={false}
                  axisLine={false}
                />

                <Tooltip
                  content={<ChartTooltip />}
                />

                <Bar
                  dataKey="sales_millions"
                  name="Global sales"
                  radius={[0, 5, 5, 0]}
                >
                  {data.genre_sales.map((item, index) => (
                    <Cell
                      key={item.category}
                      fill={SALES_COLORS[index % SALES_COLORS.length]}
                    />
                  ))}
                </Bar>
              </BarChart>
            </ResponsiveContainer>
          </div>
        </ChartCard>

        {/* Platform sales */}

        <ChartCard
          title="Leading gaming platforms"
          description="Top 10 platforms ranked by combined global sales."
        >
          <div className="h-80 w-full">
            <ResponsiveContainer width="100%" height="100%">
              <BarChart
                data={topPlatforms}
                margin={{
                  top: 10,
                  right: 10,
                  left: 0,
                  bottom: 5,
                }}
              >
                <CartesianGrid
                  stroke="#1e293b"
                  vertical={false}
                  strokeDasharray="3 3"
                />

                <XAxis
                  dataKey="category"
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
                  tickFormatter={(value) => `${value}M`}
                />

                <Tooltip
                  content={<ChartTooltip />}
                />

                <Bar
                  dataKey="sales_millions"
                  name="Global sales"
                  fill="#818cf8"
                  radius={[5, 5, 0, 0]}
                />
              </BarChart>
            </ResponsiveContainer>
          </div>
        </ChartCard>

        {/* Regional sales */}

        <ChartCard
          title="Regional market distribution"
          description="Regional contribution based on reported regional sales."
        >
          <div className="flex flex-col items-center gap-5 sm:flex-row">
            <div className="h-64 min-h-64 w-full sm:w-1/2">
              <ResponsiveContainer width="100%" height="100%">
                <PieChart>
                  <Pie
                    data={data.regional_sales}
                    dataKey="sales_millions"
                    nameKey="region"
                    cx="50%"
                    cy="50%"
                    innerRadius={63}
                    outerRadius={95}
                    paddingAngle={4}
                  >
                    {data.regional_sales.map((item, index) => (
                      <Cell
                        key={item.region}
                        fill={REGION_COLORS[index % REGION_COLORS.length]}
                      />
                    ))}
                  </Pie>

                  <Tooltip
                    content={<ChartTooltip />}
                  />
                </PieChart>
              </ResponsiveContainer>
            </div>

            <div className="w-full space-y-4 sm:w-1/2">
              {data.regional_sales.map((item, index) => {
                const percentage = regionalTotal
                  ? (item.sales_millions / regionalTotal) * 100
                  : 0

                return (
                  <div key={item.region}>
                    <div className="mb-2 flex items-center justify-between gap-2">
                      <div className="flex items-center gap-2">
                        <span
                          className="h-2.5 w-2.5 rounded-full"
                          style={{
                            backgroundColor: REGION_COLORS[index],
                          }}
                        />

                        <span className="text-xs text-slate-300">
                          {item.region}
                        </span>
                      </div>

                      <span className="text-xs font-semibold text-white">
                        {percentage.toFixed(1)}%
                      </span>
                    </div>

                    <p className="text-xs text-slate-500">
                      {formatSales(item.sales_millions)}
                    </p>
                  </div>
                )
              })}
            </div>
          </div>
        </ChartCard>
      </section>

      {/* Top publishers */}

      <ChartCard
        title="Leading game publishers"
        description="Top 10 publishers by combined global sales."
      >
        <div className="overflow-x-auto">
          <table className="w-full min-w-[500px] text-left">
            <thead>
              <tr className="border-b border-slate-800 text-xs uppercase tracking-wider text-slate-500">
                <th className="px-3 py-3">Rank</th>
                <th className="px-3 py-3">Publisher</th>
                <th className="px-3 py-3">Games</th>
                <th className="px-3 py-3">Global sales</th>
              </tr>
            </thead>

            <tbody>
              {data.top_publishers.map((item, index) => (
                <tr
                  key={item.category}
                  className="border-b border-slate-800/70 last:border-0"
                >
                  <td className="px-3 py-4 text-sm text-slate-500">
                    #{index + 1}
                  </td>

                  <td className="px-3 py-4 text-sm font-medium text-white">
                    {item.category}
                  </td>

                  <td className="px-3 py-4 text-sm text-slate-400">
                    {formatNumber(item.game_count)}
                  </td>

                  <td className="px-3 py-4 text-sm font-semibold text-cyan-300">
                    {formatSales(item.sales_millions)}
                  </td>
                </tr>
              ))}
            </tbody>
          </table>
        </div>
      </ChartCard>

      {/* Top games */}

      <ChartCard
        title="All-time best-selling games"
        description="Top 10 games ranked by recorded global sales."
      >
        <div className="overflow-x-auto">
          <table className="w-full min-w-[650px] text-left">
            <thead>
              <tr className="border-b border-slate-800 text-xs uppercase tracking-wider text-slate-500">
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

      {/* Data source note */}

      <div className="flex flex-wrap items-center justify-between gap-3 rounded-xl border border-slate-800 bg-slate-900/40 px-5 py-4">
        <div className="flex items-center gap-2 text-xs text-slate-400">
          <Database size={15} className="text-cyan-400" />
          Source: GameScope cleaned video game sales dataset
        </div>

        <div className="flex items-center gap-2 text-xs text-emerald-400">
          <span className="h-2 w-2 rounded-full bg-emerald-400" />
          Live API response
        </div>
      </div>
    </div>
  )
}

export default function DashboardPage() {
  const [overview, setOverview] = useState(null)
  const [loading, setLoading] = useState(true)
  const [error, setError] = useState('')
  const [retryCount, setRetryCount] = useState(0)

  useEffect(() => {
    const controller = new AbortController()

    async function loadAnalytics() {
      setLoading(true)
      setError('')

      try {
        const result = await getAnalyticsOverview({
          signal: controller.signal,
        })

        if (!controller.signal.aborted) {
          setOverview(result)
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

    loadAnalytics()

    return () => {
      controller.abort()
    }
  }, [retryCount])

  const handleRetry = () => {
    setRetryCount((count) => count + 1)
  }

  const content = useMemo(() => {
    if (loading && !overview) {
      return <LoadingDashboard />
    }

    if (error && !overview) {
      return (
        <ErrorDashboard
          message={error}
          onRetry={handleRetry}
        />
      )
    }

    if (overview) {
      return <DashboardContent data={overview} />
    }

    return null
  }, [loading, error, overview])

  return (
    <div className="space-y-6">
      <div className="flex flex-wrap items-end justify-between gap-4">
        <div>
          <p className="mb-2 text-xs font-bold uppercase tracking-[0.2em] text-cyan-400">
            Workspace overview
          </p>

          <h1 className="text-3xl font-bold tracking-tight text-white sm:text-4xl">
            GameScope Dashboard
          </h1>

          <p className="mt-3 text-sm text-slate-400">
            Video game market performance and sales intelligence.
          </p>
        </div>

        <button
          type="button"
          onClick={handleRetry}
          disabled={loading}
          className="inline-flex items-center gap-2 rounded-xl border border-slate-700 bg-slate-900 px-4 py-2.5 text-sm font-medium text-slate-300 transition hover:border-cyan-500/40 hover:text-cyan-300 disabled:opacity-50"
        >
          <RefreshCw
            size={15}
            className={loading ? 'animate-spin' : ''}
          />
          Refresh data
        </button>
      </div>

      {error && overview && (
        <div className="rounded-xl border border-amber-500/20 bg-amber-500/5 px-4 py-3 text-sm text-amber-300">
          The latest refresh failed. Displaying the last successfully loaded data.
          {' '}
          {error}
        </div>
      )}

      {content}

    </div>
  )
}