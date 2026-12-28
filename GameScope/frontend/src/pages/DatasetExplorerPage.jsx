import { useEffect, useState } from 'react'
import {
  AlertCircle,
  ChevronLeft,
  ChevronRight,
  Database,
  LoaderCircle,
  RefreshCw,
  Search,
  SlidersHorizontal,
  ArrowUpDown,
  X,
} from 'lucide-react'

import {
  getDatasetGames,
  getDatasetOptions,
  getApiErrorMessage,
} from '../services/api.js'


// ============================================================
// FORMATTING AND STYLING
// ============================================================

const numberFormat = new Intl.NumberFormat('en-US')

const salesFormat = new Intl.NumberFormat('en-US', {
  minimumFractionDigits: 2,
  maximumFractionDigits: 2,
})

const inputClass =
  'w-full rounded-xl border border-slate-700 bg-slate-950 px-3 py-2.5 text-sm text-slate-200 outline-none transition placeholder:text-slate-600 focus:border-cyan-500'

const labelClass =
  'mb-2 block text-xs font-semibold uppercase tracking-wider text-slate-500'


// ============================================================
// REUSABLE COMPONENTS
// ============================================================

function FilterField({ label, children }) {
  return (
    <label className="block min-w-0">
      <span className={labelClass}>{label}</span>
      {children}
    </label>
  )
}


function StatCard({ label, value, icon: Icon, tone }) {
  return (
    <article className={`gs-stat-card gs-tone-${tone} rounded-2xl border p-4`}>
      <div className="flex items-center justify-between gap-3">
        <p className="text-xs font-bold uppercase tracking-[0.1em] text-slate-400">
          {label}
        </p>

        <span className="gs-stat-icon flex h-10 w-10 items-center justify-center rounded-xl border">
          <Icon size={18} />
        </span>
      </div>

      <p className="mt-4 text-2xl font-extrabold tracking-tight text-white sm:text-3xl">
        {value}
      </p>
      <div className="gs-stat-accent mt-4 h-1 overflow-hidden rounded-full">
        <span className="block h-full w-2/3 rounded-full" />
      </div>
    </article>
  )
}


function formatSales(value) {
  return `${salesFormat.format(value)}m`
}


function formatYear(value) {
  return value ?? 'Unknown'
}


// ============================================================
// DATASET EXPLORER PAGE
// ============================================================

function DatasetExplorerPage() {

  // ----------------------------------------------------------
  // FILTER OPTIONS
  // ----------------------------------------------------------

  const [options, setOptions] = useState(null)
  const [optionsLoading, setOptionsLoading] = useState(true)
  const [optionsError, setOptionsError] = useState('')
  const [optionsReload, setOptionsReload] = useState(0)


  // ----------------------------------------------------------
  // SEARCH AND FILTER STATE
  // ----------------------------------------------------------

  const [query, setQuery] = useState('')
  const [debouncedQuery, setDebouncedQuery] = useState('')

  const [platform, setPlatform] = useState('')
  const [genre, setGenre] = useState('')
  const [publisher, setPublisher] = useState('')

  const [yearFrom, setYearFrom] = useState('')
  const [yearTo, setYearTo] = useState('')


  // ----------------------------------------------------------
  // SORTING AND PAGINATION STATE
  // ----------------------------------------------------------

  const [sortBy, setSortBy] = useState('global_sales')
  const [sortOrder, setSortOrder] = useState('desc')

  const [page, setPage] = useState(1)
  const [pageSize, setPageSize] = useState(25)


  // ----------------------------------------------------------
  // API RESULTS AND REQUEST STATE
  // ----------------------------------------------------------

  const [results, setResults] = useState(null)
  const [loading, setLoading] = useState(true)
  const [error, setError] = useState('')

  const [retryCount, setRetryCount] = useState(0)
  const invalidYearRange = Boolean(
    yearFrom &&
    yearTo &&
    Number(yearFrom) > Number(yearTo)
  )


  // ==========================================================
  // LOAD FILTER OPTIONS
  // ==========================================================

  useEffect(() => {

    const controller = new AbortController()

    async function loadOptions() {

      setOptionsLoading(true)
      setOptionsError('')

      try {

        const data = await getDatasetOptions({
          signal: controller.signal,
        })

        setOptions(data)

      } catch (err) {

        if (!controller.signal.aborted) {
          setOptionsError(getApiErrorMessage(err))
        }

      } finally {

        if (!controller.signal.aborted) {
          setOptionsLoading(false)
        }

      }
    }

    loadOptions()

    return () => controller.abort()

  }, [optionsReload])


  // ==========================================================
  // DEBOUNCE TITLE SEARCH
  // ==========================================================

  useEffect(() => {

    const timeout = window.setTimeout(() => {
      setDebouncedQuery(query.trim())
    }, 350)

    return () => window.clearTimeout(timeout)

  }, [query])


  // ==========================================================
  // LOAD FILTERED DATASET RESULTS
  // ==========================================================

  useEffect(() => {

    const controller = new AbortController()


    // Validate release-year range before API request.

    if (invalidYearRange) {
      return () => controller.abort()
    }


    async function loadGames() {

      setLoading(true)
      setError('')


      const params = {

        q: debouncedQuery || undefined,

        platform: platform || undefined,

        genre: genre || undefined,

        publisher: publisher || undefined,

        year_from: yearFrom
          ? Number(yearFrom)
          : undefined,

        year_to: yearTo
          ? Number(yearTo)
          : undefined,

        sort_by: sortBy,

        sort_order: sortOrder,

        page,

        page_size: pageSize,

      }


      try {

        const data = await getDatasetGames(
          params,
          { signal: controller.signal },
        )

        setResults(data)

        setPage(data.page)

      } catch (err) {

        if (!controller.signal.aborted) {
          setError(getApiErrorMessage(err))
        }

      } finally {

        if (!controller.signal.aborted) {
          setLoading(false)
        }

      }
    }


    loadGames()

    return () => controller.abort()

  }, [
    debouncedQuery,
    platform,
    genre,
    publisher,
    yearFrom,
    yearTo,
    sortBy,
    sortOrder,
    page,
    pageSize,
    retryCount,
    invalidYearRange,
  ])


  // ==========================================================
  // USER ACTIONS
  // ==========================================================

  function clearFilters() {

    setQuery('')
    setDebouncedQuery('')

    setPlatform('')
    setGenre('')
    setPublisher('')

    setYearFrom('')
    setYearTo('')

    setSortBy('global_sales')
    setSortOrder('desc')

    setPage(1)

    setError('')
  }


  function changeSort(value) {

    setSortBy(value)

    setPage(1)
  }


  function toggleSortOrder() {

    setSortOrder((current) => (
      current === 'asc' ? 'desc' : 'asc'
    ))

    setPage(1)
  }


  function retryRequest() {

    setRetryCount((value) => value + 1)
  }


  // ==========================================================
  // DERIVED VALUES
  // ==========================================================

 const totalRecords = options?.total_records ?? 0

const visibleResults = invalidYearRange ? null : results

const displayError = invalidYearRange
  ? 'The starting year cannot be later than the ending year.'
  : error

const isLoading = loading && !invalidYearRange

const totalItems = invalidYearRange
  ? 0
  : results?.total_items ?? 0

const totalPages = invalidYearRange
  ? 1
  : results?.total_pages ?? 1

const displayPage = invalidYearRange ? 1 : page

const startRecord = totalItems === 0
  ? 0
  : (displayPage - 1) * pageSize + 1

const endRecord = totalItems === 0
  ? 0
  : Math.min(displayPage * pageSize, totalItems)


  // Determine whether the user has selected any active filters.
  const hasActiveFilters = Boolean(
    query.trim() ||
    platform ||
    genre ||
    publisher ||
    yearFrom ||
    yearTo
  )

  // ==========================================================
  // PAGE UI
  // ==========================================================

  return (

    <div className="gs-page gs-dataset-page space-y-7">

      {/* PAGE HEADING */}

      <div className="gs-page-intro">

        <p className="mb-3 text-xs font-bold uppercase tracking-[0.2em] text-cyan-400">
          Data exploration
        </p>


        <div className="flex flex-col gap-4 sm:flex-row sm:items-end sm:justify-between">

          <div>

            <h1 className="gs-page-title text-3xl font-bold tracking-tight text-white sm:text-4xl">
              Dataset Explorer
            </h1>

            <p className="mt-3 max-w-2xl text-sm leading-6 text-slate-400 sm:text-base">
              Search, filter, sort, and inspect the cleaned video game
              sales dataset. Results are processed by the GameScope API.
            </p>

          </div>


          <div className="inline-flex w-fit items-center gap-2 rounded-xl border border-cyan-500/20 bg-cyan-500/10 px-3 py-2 text-xs font-semibold text-cyan-300">

            <Database size={15} />

            Live dataset

          </div>

        </div>

      </div>



      {/* SUMMARY CARDS */}

      <div className="gs-dataset-stats grid gap-3 sm:grid-cols-3">

        <StatCard
          label="Total dataset records"
          value={numberFormat.format(totalRecords)}
          icon={Database}
          tone="cyan"
        />

        <StatCard
          label="Matching records"
          value={numberFormat.format(totalItems)}
          icon={Search}
          tone="emerald"
        />

        <StatCard
          label="Current page"
          value={`${page} / ${totalPages}`}
          icon={SlidersHorizontal}
          tone="violet"
        />

      </div>



      {/* SEARCH AND FILTERS */}

      <section className="gs-filter-panel rounded-2xl border p-4 sm:p-6">

        <div className="mb-5 flex flex-wrap items-center justify-between gap-3">

          <div className="flex items-center gap-2">

            <SlidersHorizontal
              size={19}
              className="text-cyan-400"
            />

            <h2 className="font-semibold text-white">
              Search and filters
            </h2>

          </div>


          <button
            type="button"
            onClick={clearFilters}
            disabled={!hasActiveFilters}
            className="inline-flex items-center gap-2 rounded-lg border border-slate-700 px-3 py-2 text-xs font-semibold text-slate-400 transition hover:border-cyan-500/40 hover:text-cyan-300 disabled:cursor-not-allowed disabled:opacity-40"
          >

            <X size={14} />

            Clear filters

          </button>

        </div>



        {/* GAME TITLE SEARCH */}

        <div className="mb-5">

          <FilterField label="Search by game name">

            <div className="relative">

              <Search
                size={17}
                className="pointer-events-none absolute left-3 top-1/2 -translate-y-1/2 text-slate-500"
              />


              <input
                type="search"
                value={query}
                onChange={(event) => {

                  setQuery(event.target.value)

                  setPage(1)

                }}
                placeholder="Search titles, e.g. Mario, Wii Sports..."
                maxLength={120}
                className={`${inputClass} pl-10`}
              />

            </div>

          </FilterField>

        </div>



        {/* FILTER OPTIONS ERROR */}

        {optionsError && (

          <div className="mb-5 flex flex-col gap-3 rounded-xl border border-red-500/20 bg-red-500/5 p-4 sm:flex-row sm:items-center sm:justify-between">

            <p className="flex items-start gap-2 text-sm text-red-300">

              <AlertCircle
                size={17}
                className="mt-0.5 shrink-0"
              />

              {optionsError}

            </p>


            <button
              type="button"
              onClick={() => setOptionsReload((value) => value + 1)}
              className="text-xs font-semibold text-red-300 underline"
            >

              Retry

            </button>

          </div>

        )}



        {/* CATEGORY AND YEAR FILTERS */}

        <div className="grid gap-4 sm:grid-cols-2 xl:grid-cols-3">


          {/* PLATFORM */}

          <FilterField label="Platform">

            <select
              value={platform}
              onChange={(event) => {

                setPlatform(event.target.value)

                setPage(1)

              }}
              disabled={optionsLoading || !options}
              className={inputClass}
            >

              <option value="">All platforms</option>

              {(options?.platforms ?? []).map((value) => (

                <option key={value} value={value}>
                  {value}
                </option>

              ))}

            </select>

          </FilterField>



          {/* GENRE */}

          <FilterField label="Genre">

            <select
              value={genre}
              onChange={(event) => {

                setGenre(event.target.value)

                setPage(1)

              }}
              disabled={optionsLoading || !options}
              className={inputClass}
            >

              <option value="">All genres</option>

              {(options?.genres ?? []).map((value) => (

                <option key={value} value={value}>
                  {value}
                </option>

              ))}

            </select>

          </FilterField>



          {/* PUBLISHER */}

          <FilterField label="Publisher">

            <select
              value={publisher}
              onChange={(event) => {

                setPublisher(event.target.value)

                setPage(1)

              }}
              disabled={optionsLoading || !options}
              className={inputClass}
            >

              <option value="">All publishers</option>

              {(options?.publishers ?? []).map((value) => (

                <option key={value} value={value}>
                  {value}
                </option>

              ))}

            </select>

          </FilterField>



          {/* RELEASE YEAR FROM */}

          <FilterField label="Release year from">

            <select
              value={yearFrom}
              onChange={(event) => {

                setYearFrom(event.target.value)

                setPage(1)

              }}
              disabled={optionsLoading || !options}
              className={inputClass}
            >

              <option value="">Any starting year</option>

              {(options?.years ?? []).map((value) => (

                <option key={value} value={value}>
                  {value}
                </option>

              ))}

            </select>

          </FilterField>



          {/* RELEASE YEAR TO */}

          <FilterField label="Release year to">

            <select
              value={yearTo}
              onChange={(event) => {

                setYearTo(event.target.value)

                setPage(1)

              }}
              disabled={optionsLoading || !options}
              className={inputClass}
            >

              <option value="">Any ending year</option>

              {(options?.years ?? []).map((value) => (

                <option key={value} value={value}>
                  {value}
                </option>

              ))}

            </select>

          </FilterField>



          {/* PAGE SIZE */}

          <FilterField label="Rows per page">

            <select
              value={pageSize}
              onChange={(event) => {

                setPageSize(Number(event.target.value))

                setPage(1)

              }}
              className={inputClass}
            >

              {[10, 25, 50, 100].map((value) => (

                <option key={value} value={value}>
                  {value} records
                </option>

              ))}

            </select>

          </FilterField>

        </div>



        {/* YEAR VALIDATION MESSAGE */}

        {yearFrom &&
          yearTo &&
          Number(yearFrom) > Number(yearTo) && (

            <p className="mt-3 text-xs text-amber-300">
              The starting year cannot be later than the ending year.
            </p>

          )}

      </section>



      {/* RESULTS TABLE */}

      <section className="gs-table-panel overflow-hidden rounded-2xl border">


        {/* TABLE HEADER */}

        <div className="flex flex-col gap-4 border-b border-slate-800 p-4 sm:flex-row sm:items-center sm:justify-between sm:p-5">

          <div>

            <h2 className="font-semibold text-white">
              Game records
            </h2>

            <p className="mt-1 text-xs text-slate-500">

              {loading
                ? 'Updating results...'
                : `Showing ${numberFormat.format(startRecord)}–${numberFormat.format(endRecord)} of ${numberFormat.format(totalItems)} matches`}

            </p>

          </div>



          {/* SORT CONTROLS */}

          <div className="flex flex-wrap items-center gap-2">

            <select
              value={sortBy}
              onChange={(event) => changeSort(event.target.value)}
              className={`${inputClass} w-auto min-w-0 flex-1 sm:flex-none`}
              aria-label="Sort results by"
            >

              <option value="global_sales">
                Global sales
              </option>

              <option value="name">
                Game name
              </option>

              <option value="year">
                Release year
              </option>

              <option value="critic_score">
                Critic score
              </option>

              <option value="user_score">
                User score
              </option>

            </select>



            <button
              type="button"
              onClick={toggleSortOrder}
              className="inline-flex shrink-0 items-center gap-2 rounded-xl border border-slate-700 bg-slate-950 px-3 py-2.5 text-xs font-semibold text-slate-300 transition hover:border-cyan-500/40 hover:text-cyan-300"
              title={`Change sort order. Current: ${sortOrder}`}
            >

              <ArrowUpDown size={15} />

              {sortOrder === 'desc'
                ? 'Descending'
                : 'Ascending'}

            </button>

          </div>

        </div>



        {/* RESULTS ERROR */}

        {displayError && (

          <div className="m-4 flex flex-col gap-3 rounded-xl border border-red-500/20 bg-red-500/5 p-4 sm:flex-row sm:items-center sm:justify-between">

            <p className="flex items-start gap-2 text-sm text-red-300">

              <AlertCircle
                size={17}
                className="mt-0.5 shrink-0"
              />

              {displayError}

            </p>


            <button
              type="button"
              onClick={retryRequest}
              className="text-xs font-semibold text-red-300 underline"
            >

              Retry

            </button>

          </div>

        )}



        {/* LOADING STATE */}

        {isLoading && (

          <div className="flex min-h-64 flex-col items-center justify-center gap-3">

            <LoaderCircle
              size={28}
              className="animate-spin text-cyan-400"
            />

            <p className="text-sm text-slate-400">
              Loading game records...
            </p>

          </div>

        )}



        {/* EMPTY RESULTS */}

        {!isLoading && !displayError && totalItems === 0 && (

          <div className="flex min-h-64 flex-col items-center justify-center px-6 text-center">

            <Search size={30} className="mb-3 text-slate-600" />

            <h3 className="font-semibold text-white">
              No matching games found
            </h3>

            <p className="mt-2 max-w-md text-sm leading-6 text-slate-500">
              Try a different search term or remove some filters
              to broaden your results.
            </p>

            <button
              type="button"
              onClick={clearFilters}
              className="mt-4 rounded-lg border border-slate-700 px-4 py-2 text-xs font-semibold text-cyan-300 hover:border-cyan-500/40"
            >
              Reset search
            </button>

          </div>

        )}



        {/* GAME RECORDS */}

        {!loading &&
          !error &&
          visibleResults?.items?.length > 0 && (

            <>

              <div className="overflow-x-auto">

                <table className="gs-data-table w-full min-w-[900px] border-collapse text-left">


                  {/* TABLE COLUMNS */}

                  <thead>

                    <tr className="border-b border-slate-800 bg-slate-950/60">

                      <th className="px-5 py-4 text-xs font-semibold uppercase tracking-wider text-slate-500">
                        Game
                      </th>

                      <th className="px-4 py-4 text-xs font-semibold uppercase tracking-wider text-slate-500">
                        Year
                      </th>

                      <th className="px-4 py-4 text-xs font-semibold uppercase tracking-wider text-slate-500">
                        Genre
                      </th>

                      <th className="px-4 py-4 text-xs font-semibold uppercase tracking-wider text-slate-500">
                        Publisher
                      </th>

                      <th className="px-4 py-4 text-right text-xs font-semibold uppercase tracking-wider text-slate-500">
                        Global sales
                      </th>

                      <th className="px-4 py-4 text-right text-xs font-semibold uppercase tracking-wider text-slate-500">
                        Critic
                      </th>

                      <th className="px-5 py-4 text-right text-xs font-semibold uppercase tracking-wider text-slate-500">
                        User score
                      </th>

                    </tr>

                  </thead>



                  {/* TABLE BODY */}

                  <tbody>

                    {visibleResults.items.map((game) => (

                      <tr
                        key={game.record_id}
                        className="border-b border-slate-800/80 transition hover:bg-slate-800/30"
                      >


                        {/* GAME NAME AND PLATFORM */}

                        <td className="px-5 py-4">

                          <p className="max-w-xs truncate text-sm font-semibold text-white">
                            {game.name}
                          </p>

                          <p className="mt-1 text-xs text-slate-500">
                            {game.platform}
                          </p>

                        </td>



                        {/* RELEASE YEAR */}

                        <td className="px-4 py-4 text-sm tabular-nums text-slate-400">
                          {formatYear(game.year_of_release)}
                        </td>



                        {/* GENRE */}

                        <td className="px-4 py-4 text-sm">
                          <span className="gs-tag gs-tone-violet">{game.genre}</span>
                        </td>



                        {/* PUBLISHER */}

                        <td className="px-4 py-4 text-sm text-slate-400">

                          <span
                            className="gs-publisher-label block max-w-48 truncate"
                            title={game.publisher}
                          >
                            {game.publisher}
                          </span>

                        </td>



                        {/* GLOBAL SALES */}

                        <td className="gs-sales-cell px-4 py-4 text-right text-sm font-bold tabular-nums text-cyan-300">
                          {formatSales(game.global_sales_millions)}
                        </td>



                        {/* CRITIC SCORE */}

                        <td className="px-4 py-4 text-right text-sm tabular-nums text-slate-300">
                          {game.critic_score ?? '—'}
                        </td>



                        {/* USER SCORE */}

                        <td className="px-5 py-4 text-right text-sm tabular-nums text-slate-300">
                          {game.user_score ?? '—'}
                        </td>


                      </tr>

                    ))}

                  </tbody>

                </table>

              </div>



              {/* PAGINATION */}

              <div className="flex flex-col gap-4 border-t border-slate-800 px-4 py-4 sm:flex-row sm:items-center sm:justify-between sm:px-5">


                <p className="text-xs text-slate-500">

                  Showing{' '}

                  <span className="font-semibold text-slate-300">
                    {numberFormat.format(startRecord)}–{numberFormat.format(endRecord)}
                  </span>

                  {' '}of{' '}

                  <span className="font-semibold text-slate-300">
                    {numberFormat.format(totalItems)}
                  </span>

                  {' '}records

                </p>



                <div className="flex items-center justify-between gap-3 sm:justify-end">


                  {/* PREVIOUS PAGE */}

                  <button
                    type="button"
                    onClick={() => setPage((current) => Math.max(1, current - 1))}
                    disabled={page <= 1 || loading}
                    className="inline-flex items-center gap-1 rounded-lg border border-slate-700 px-3 py-2 text-xs font-semibold text-slate-300 transition hover:border-cyan-500/40 hover:text-cyan-300 disabled:cursor-not-allowed disabled:opacity-40"
                  >

                    <ChevronLeft size={15} />

                    Previous

                  </button>



                  {/* CURRENT PAGE */}

                  <span className="gs-page-count text-xs font-bold tabular-nums text-slate-300">
                    Page {page} of {totalPages}
                  </span>



                  {/* NEXT PAGE */}

                  <button
                    type="button"
                    onClick={() => setPage((current) => Math.min(totalPages, current + 1))}
                    disabled={page >= totalPages || loading}
                    className="inline-flex items-center gap-1 rounded-lg border border-slate-700 px-3 py-2 text-xs font-semibold text-slate-300 transition hover:border-cyan-500/40 hover:text-cyan-300 disabled:cursor-not-allowed disabled:opacity-40"
                  >

                    Next

                    <ChevronRight size={15} />

                  </button>


                </div>

              </div>

            </>

          )}

      </section>



      {/* FOOTER STATUS */}

      <p className="flex items-center gap-2 text-xs text-slate-600">

        {loading
          ? <LoaderCircle size={13} className="animate-spin" />
          : <RefreshCw size={13} />}

        Dataset results are retrieved from the GameScope API.
        Filtering and pagination are performed on the server.

      </p>


    </div>

  )
}


// ============================================================
// DEFAULT EXPORT
// ============================================================

export default DatasetExplorerPage