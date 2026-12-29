import { useEffect, useRef, useState } from 'react'
import {
  NavLink,
  Outlet,
  useLocation,
} from 'react-router'

import {
  Activity,
  BarChart3,
  BrainCircuit,
  ChevronRight,
  Database,
  Gamepad2,
  GripVertical,
  Image as ImageIcon,
  LayoutDashboard,
  Menu,
  MessageSquareText,
  PanelLeftClose,
  PanelLeftOpen,
} from 'lucide-react'


// ============================================================
// NAVIGATION CONFIGURATION
// ============================================================

const navigation = [
  {
    label: 'OVERVIEW',
    items: [
      {
        name: 'Dashboard',
        path: '/',
        icon: LayoutDashboard,
      },
      {
        name: 'Market Analytics',
        path: '/analytics',
        icon: BarChart3,
      },
      {
        name: 'EDA Insights',
        path: '/eda',
        icon: ImageIcon,
      },
    ],
  },
  {
    label: 'INTELLIGENCE',
    items: [
      {
        name: 'Sales Prediction',
        path: '/prediction',
        icon: BrainCircuit,
      },
      {
        name: 'AI Research Assistant',
        path: '/ai-research',
        icon: MessageSquareText,
      },
      {
        name: 'Dataset Explorer',
        path: '/dataset',
        icon: Database,
      },
    ],
  },
]


const pageTitles = {
  '/': 'Dashboard',
  '/analytics': 'Market Analytics',
  '/eda': 'EDA Insights',
  '/prediction': 'Sales Prediction',
  '/ai-research': 'AI Research Assistant',
  '/dataset': 'Dataset Explorer',
}


// ============================================================
// SIDEBAR RESIZING CONFIGURATION
// ============================================================

const SIDEBAR_MIN_WIDTH = 248
const SIDEBAR_MAX_WIDTH = 440
const SIDEBAR_DEFAULT_WIDTH = 304
const SIDEBAR_STORAGE_KEY = 'gamescope.sidebar.width'
const DESKTOP_QUERY = '(min-width: 1024px)'


function clampSidebarWidth(width) {
  return Math.min(
    SIDEBAR_MAX_WIDTH,
    Math.max(SIDEBAR_MIN_WIDTH, width),
  )
}


function isDesktopViewport() {
  if (typeof window === 'undefined') {
    return true
  }

  return window.matchMedia
    ? window.matchMedia(DESKTOP_QUERY).matches
    : window.innerWidth >= 1024
}


function getInitialSidebarOpen() {
  return isDesktopViewport()
}


function getSavedSidebarWidth() {
  try {
    const savedWidth = window.localStorage.getItem(
      SIDEBAR_STORAGE_KEY,
    )

    if (savedWidth === null) {
      return SIDEBAR_DEFAULT_WIDTH
    }

    const parsedWidth = Number(savedWidth)

    if (!Number.isFinite(parsedWidth)) {
      return SIDEBAR_DEFAULT_WIDTH
    }

    return clampSidebarWidth(parsedWidth)
  } catch {
    return SIDEBAR_DEFAULT_WIDTH
  }
}


function saveSidebarWidth(width) {
  try {
    window.localStorage.setItem(
      SIDEBAR_STORAGE_KEY,
      String(width),
    )
  } catch {
    // Resizing still works when browser storage is unavailable.
  }
}


// ============================================================
// SIDEBAR
// ============================================================

function Sidebar({
  open,
  onClose,
  onNavigate,
  width,
  onResizeStart,
  onResizeMove,
  onResizeEnd,
  onResizeKeyDown,
}) {
  return (
    <>
      {/* Mobile navigation backdrop */}

      {open && (
        <button
          type="button"
          aria-label="Close navigation overlay"
          onClick={onClose}
          className="fixed inset-0 z-40 cursor-default bg-slate-950/75 backdrop-blur-sm lg:hidden"
        />
      )}


      {/* Main navigation panel */}

      <aside
        id="gamescope-sidebar"
        aria-label="Main navigation"
        aria-hidden={!open}
        inert={!open}
        style={{
          '--gamescope-sidebar-width': `${width}px`,
        }}
        className={`gamescope-sidebar fixed inset-y-0 left-0 z-50 flex w-[var(--gamescope-sidebar-width)] shrink-0 flex-col overflow-hidden border-r shadow-2xl transition-transform duration-300 ease-in-out lg:sticky lg:top-0 lg:h-[100dvh] lg:shadow-none ${
          open ? 'translate-x-0' : '-translate-x-full'
        }`}
      >
        {/* Desktop resize handle */}

        <button
          type="button"
          role="slider"
          aria-label="Resize navigation sidebar"
          aria-orientation="horizontal"
          aria-valuemin={SIDEBAR_MIN_WIDTH}
          aria-valuemax={SIDEBAR_MAX_WIDTH}
          aria-valuenow={width}
          aria-valuetext={`${width} pixels`}
          title="Drag to resize sidebar. Use the arrow keys to adjust its width."
          onPointerDown={onResizeStart}
          onPointerMove={onResizeMove}
          onPointerUp={onResizeEnd}
          onPointerCancel={onResizeEnd}
          onKeyDown={onResizeKeyDown}
          className="gamescope-sidebar-resize group absolute inset-y-0 right-0 z-20 hidden w-3 translate-x-1/2 cursor-col-resize touch-none items-center justify-center border-0 bg-transparent p-0 outline-none lg:flex"
        >
          <span className="flex h-12 w-1 items-center justify-center rounded-full bg-slate-700/70 transition-all duration-200 group-hover:h-16 group-hover:bg-teal-400 group-focus-visible:h-16 group-focus-visible:bg-teal-400">
            <GripVertical
              size={12}
              className="absolute text-slate-300 opacity-0 transition-opacity group-hover:opacity-100 group-focus-visible:opacity-100"
            />
          </span>
        </button>


        {/* Brand and close control */}

        <div className="gamescope-brand flex h-20 shrink-0 items-center justify-between gap-3 border-b px-5">
          <div className="flex min-w-0 items-center gap-3">
            <div className="gamescope-brand-icon flex h-11 w-11 shrink-0 items-center justify-center rounded-xl border text-teal-300">
              <Gamepad2 size={24} />
            </div>

            <div className="min-w-0">
              <h1 className="text-xl font-bold tracking-tight text-slate-100">
                GameScope
              </h1>

              <p className="mt-0.5 whitespace-nowrap text-[10px] font-semibold uppercase tracking-[0.19em] text-slate-500">
                Market Intelligence
              </p>
            </div>
          </div>

          <button
            type="button"
            onClick={onClose}
            aria-label="Close sidebar"
            title="Close sidebar"
            className="shrink-0 rounded-lg border border-slate-700/60 bg-slate-900/50 p-2 text-slate-400 transition-all duration-200 hover:border-rose-400/30 hover:bg-rose-400/10 hover:text-rose-300 focus-visible:outline focus-visible:outline-2 focus-visible:outline-teal-400 lg:hidden"
          >
            <PanelLeftClose size={18} />
          </button>
        </div>


        {/* Navigation links */}

        <nav
          aria-label="Workspace modules"
          className="flex-1 space-y-8 overflow-y-auto px-4 py-7"
        >
          {navigation.map((group) => (
            <div key={group.label}>
              <p className="mb-3 px-3 text-[10px] font-bold tracking-[0.2em] text-slate-500">
                {group.label}
              </p>

              <div className="space-y-1.5">
                {group.items.map((item) => {
                  const Icon = item.icon

                  return (
                    <NavLink
                      key={item.path}
                      to={item.path}
                      end={item.path === '/'}
                      onClick={onNavigate}
                      className={({ isActive }) =>
                        `gamescope-nav-link group relative flex min-h-11 items-center gap-3 rounded-xl border px-3 py-3 text-sm font-medium transition-all duration-200 ${
                          isActive
                            ? 'is-active border-teal-400/20 bg-teal-400/10 text-teal-200 shadow-sm shadow-teal-950/20'
                            : 'border-transparent text-slate-400 hover:translate-x-0.5 hover:border-slate-700/70 hover:bg-slate-800/60 hover:text-slate-100'
                        }`
                      }
                    >
                      <Icon
                        size={19}
                        strokeWidth={1.8}
                        className="shrink-0"
                      />

                      <span className="min-w-0 flex-1">
                        {item.name}
                      </span>

                      <ChevronRight
                        size={15}
                        className="shrink-0 opacity-0 transition-all duration-200 group-hover:translate-x-0.5 group-hover:opacity-60"
                      />
                    </NavLink>
                  )
                })}
              </div>
            </div>
          ))}
        </nav>


        {/* Sidebar footer */}

        <div className="gamescope-sidebar-footer shrink-0 border-t p-4">
          <div className="flex items-center gap-3 rounded-xl border border-slate-700/60 bg-slate-900/70 p-3">
            <div className="gamescope-status-icon flex h-9 w-9 shrink-0 items-center justify-center rounded-lg text-emerald-300">
              <Activity size={19} />
            </div>

            <div className="min-w-0">
              <p className="text-xs font-semibold text-slate-200">
                GameScope Platform
              </p>

              <p className="mt-0.5 text-[11px] text-slate-500">
                Intelligence workspace
              </p>
            </div>

            <span
              className="gamescope-status-dot ml-auto h-2 w-2 shrink-0 rounded-full bg-emerald-400"
              aria-label="Interface active"
              title="Interface active"
            />
          </div>
        </div>
      </aside>
    </>
  )
}


// ============================================================
// TOPBAR
// ============================================================

function Topbar({ onMenuClick, onNavigate, sidebarOpen }) {
  const location = useLocation()
  const currentPage = pageTitles[location.pathname] || 'GameScope'

  return (
    <header className="gamescope-topbar sticky top-0 z-30 flex h-20 shrink-0 items-center justify-between border-b px-4 backdrop-blur-xl sm:px-6 lg:px-8">
      <div className="flex min-w-0 items-center gap-3 sm:gap-4">
        {/* Desktop and mobile sidebar toggle */}

        <button
          type="button"
          onClick={onMenuClick}
          aria-label={sidebarOpen ? 'Collapse navigation sidebar' : 'Expand navigation sidebar'}
          aria-controls="gamescope-sidebar"
          aria-expanded={sidebarOpen}
          title={sidebarOpen ? 'Collapse sidebar' : 'Expand sidebar'}
          className="shrink-0 rounded-xl border border-slate-700/70 bg-slate-900/80 p-2.5 text-slate-300 shadow-sm transition-all duration-200 hover:border-teal-400/40 hover:bg-teal-400/10 hover:text-teal-200 focus-visible:outline focus-visible:outline-2 focus-visible:outline-teal-400"
        >
          <span className="hidden lg:inline-flex">
            {sidebarOpen ? <PanelLeftClose size={19} /> : <PanelLeftOpen size={19} />}
          </span>
          <span className="inline-flex lg:hidden">
            <Menu size={19} />
          </span>
        </button>

        {/* Clickable breadcrumb */}

        <div className="min-w-0">
          <div className="flex items-center gap-1.5 text-xs sm:gap-2">
            <NavLink
              to="/"
              end
              onClick={onNavigate}
              className="gamescope-breadcrumb-link shrink-0 font-medium text-slate-400 transition-colors hover:text-teal-300"
            >
              Workspace
            </NavLink>

            <ChevronRight
              size={13}
              className="shrink-0 text-slate-600"
            />

            <span
              aria-current="page"
              className="truncate font-semibold text-teal-300"
            >
              {currentPage}
            </span>
          </div>

          <p className="mt-1 truncate text-sm font-semibold tracking-tight text-slate-100 sm:text-base">
            {currentPage}
          </p>
        </div>
      </div>


      {/* Desktop workspace identity */}

      <div className="hidden items-center gap-3 sm:flex">
        <div className="rounded-lg border border-slate-700/60 bg-slate-900/60 px-3 py-2 text-xs font-medium text-slate-400">
          Video Game Market Intelligence
        </div>

        <div
          className="gamescope-user-mark flex h-9 w-9 items-center justify-center rounded-full border text-xs font-bold text-teal-200"
          aria-label="GameScope workspace"
          title="GameScope workspace"
        >
          GS
        </div>
      </div>
    </header>
  )
}


// ============================================================
// MAIN APPLICATION LAYOUT
// ============================================================

export default function AppLayout() {
  const location = useLocation()
  const [sidebarOpen, setSidebarOpen] = useState(getInitialSidebarOpen)

  // Persisted, adjustable sidebar width.
  const [sidebarWidth, setSidebarWidth] = useState(getSavedSidebarWidth)
  const sidebarWidthRef = useRef(sidebarWidth)
  const resizeSessionRef = useRef(null)


  function updateSidebarWidth(nextWidth) {
    const safeWidth = clampSidebarWidth(nextWidth)

    sidebarWidthRef.current = safeWidth
    setSidebarWidth(safeWidth)

    return safeWidth
  }


  function toggleSidebar() {
    setSidebarOpen((current) => !current)
  }


  function closeSidebar() {
    setSidebarOpen(false)
  }


  function handleNavigation() {
    // Keep the desktop workspace persistent; close the mobile drawer
    // after a module has been selected.
    if (!isDesktopViewport()) {
      closeSidebar()
    }
  }


  // Keep the default navigation state sensible when crossing the
  // desktop/mobile breakpoint. The user can still manually toggle it.

  useEffect(() => {
    const mediaQuery = window.matchMedia(DESKTOP_QUERY)

    function handleBreakpointChange(event) {
      setSidebarOpen(event.matches)
    }

    if (mediaQuery.addEventListener) {
      mediaQuery.addEventListener('change', handleBreakpointChange)
      return () => mediaQuery.removeEventListener('change', handleBreakpointChange)
    }

    mediaQuery.addListener(handleBreakpointChange)
    return () => mediaQuery.removeListener(handleBreakpointChange)
  }, [])


  // Mobile navigation closes from the link click handlers. This avoids
  // synchronously setting React state from a route-change effect.


  // Begin pointer-based resizing.

  function handleResizeStart(event) {
    if (event.button !== 0) {
      return
    }

    event.preventDefault()

    resizeSessionRef.current = {
      pointerId: event.pointerId,
      startX: event.clientX,
      startWidth: sidebarWidthRef.current,
    }

    event.currentTarget.setPointerCapture(event.pointerId)
  }


  // Move the sidebar's right edge. Moving right increases its width.

  function handleResizeMove(event) {
    const session = resizeSessionRef.current

    if (!session || session.pointerId !== event.pointerId) {
      return
    }

    const distance = event.clientX - session.startX

    updateSidebarWidth(session.startWidth + distance)
  }


  // Save the new width when resizing finishes.

  function handleResizeEnd(event) {
    const session = resizeSessionRef.current

    if (!session || session.pointerId !== event.pointerId) {
      return
    }

    resizeSessionRef.current = null
    saveSidebarWidth(sidebarWidthRef.current)
  }


  // Keyboard accessibility for the resize control.

  function handleResizeKeyDown(event) {
    const currentWidth = sidebarWidthRef.current
    const step = 16
    let nextWidth = currentWidth

    switch (event.key) {
      case 'ArrowRight':
      case 'ArrowUp':
        nextWidth = currentWidth + step
        break

      case 'ArrowLeft':
      case 'ArrowDown':
        nextWidth = currentWidth - step
        break

      case 'Home':
        nextWidth = SIDEBAR_MIN_WIDTH
        break

      case 'End':
        nextWidth = SIDEBAR_MAX_WIDTH
        break

      default:
        return
    }

    event.preventDefault()
    const safeWidth = updateSidebarWidth(nextWidth)
    saveSidebarWidth(safeWidth)
  }


  // Lock background scrolling and support Escape while the mobile
  // navigation drawer is open. Desktop scrolling remains unaffected.

  useEffect(() => {
    if (!sidebarOpen || isDesktopViewport()) {
      return undefined
    }

    const previousOverflow = document.body.style.overflow
    document.body.style.overflow = 'hidden'

    function handleKeyDown(event) {
      if (event.key === 'Escape') {
        setSidebarOpen(false)
      }
    }

    window.addEventListener('keydown', handleKeyDown)

    return () => {
      document.body.style.overflow = previousOverflow
      window.removeEventListener('keydown', handleKeyDown)
    }
  }, [sidebarOpen])


  return (
    <div className="gamescope-app-shell flex min-h-screen text-slate-100">
      {/* Main application content */}

      <div className="flex min-h-screen min-w-0 flex-1 flex-col">
        <Topbar
          onMenuClick={toggleSidebar}
          onNavigate={handleNavigation}
          sidebarOpen={sidebarOpen}
        />

        <main className="gamescope-main min-w-0 flex-1 px-4 py-6 sm:px-6 sm:py-8 lg:px-10">
          <div
            key={location.pathname}
            className="gamescope-page-transition"
          >
            <Outlet />
          </div>
        </main>

        <footer className="gamescope-footer border-t border-slate-800/80 bg-slate-950/40 px-4 py-8 sm:px-6 lg:px-10">
          <div className="mx-auto w-full max-w-7xl">

            {/* Brand and developer credit */}

            <div className="grid gap-8 lg:grid-cols-[0.9fr_1.5fr] lg:gap-12">

              <section>
                <div className="flex items-center gap-3">
                  <div className="flex h-11 w-11 items-center justify-center rounded-xl border border-teal-400/20 bg-teal-400/10 text-teal-300">
                    <Gamepad2 size={23} />
                  </div>

                  <div>
                    <h2 className="text-base font-bold tracking-wide text-slate-100">
                      GameScope
                    </h2>

                    <p className="mt-0.5 text-xs text-slate-400">
                      Video Game Sales Intelligence Platform
                    </p>
                  </div>
                </div>

                <p className="mt-5 text-xs text-slate-400">
                  Designed &amp; Developed by
                </p>

                <p className="mt-1 text-sm font-semibold tracking-wide text-teal-300">
                  Muhammad Huzaifa Ayub
                </p>
              </section>


              {/* Platform disclaimers */}

              <section
                aria-label="Platform information and disclaimers"
                className="grid gap-5 sm:grid-cols-3"
              >
                <div>
                  <h3 className="text-xs font-bold uppercase tracking-wider text-slate-200">
                    Data Disclaimer
                  </h3>

                  <p className="mt-2 text-xs leading-6 text-slate-400">
                    Sales figures represent historical dataset records,
                    not current market performance.
                  </p>
                </div>

                <div>
                  <h3 className="text-xs font-bold uppercase tracking-wider text-slate-200">
                    ML Disclaimer
                  </h3>

                  <p className="mt-2 text-xs leading-6 text-slate-400">
                    Sales predictions are estimates generated by a
                    machine learning model and are not guaranteed
                    commercial outcomes.
                  </p>
                </div>

                <div>
                  <h3 className="text-xs font-bold uppercase tracking-wider text-slate-200">
                    AI Disclaimer
                  </h3>

                  <p className="mt-2 text-xs leading-6 text-slate-400">
                    AI-generated research answers should be checked
                    against the underlying dataset before relying
                    on their conclusions.
                  </p>
                </div>
              </section>

            </div>


            {/* Copyright */}

            <div className="mt-8 flex flex-col items-center justify-between gap-3 border-t border-slate-800/80 pt-5 text-center sm:flex-row sm:text-left">
              <p className="text-xs text-slate-500">
                © 2026 GameScope. All rights reserved.
              </p>

              <p className="text-[11px] font-medium tracking-wider text-slate-600">
                VIDEO GAME MARKET INTELLIGENCE
              </p>
            </div>

          </div>
        </footer>
      </div>


      {/*
        The wrapper uses display: contents on mobile so the sidebar
        remains fixed above the page. On desktop it becomes a flex item
        whose width animates between the saved width and zero. This
        removes the empty strip when the sidebar is collapsed.
      */}

      <div
        className={`contents lg:order-first lg:block lg:shrink-0 lg:self-stretch lg:overflow-clip lg:transition-[width] lg:duration-300 lg:ease-in-out ${
          sidebarOpen
            ? 'lg:w-[var(--gamescope-sidebar-width)]'
            : 'lg:w-0'
        }`}
        style={{
          '--gamescope-sidebar-width': `${sidebarWidth}px`,
        }}
      >
        <Sidebar
          open={sidebarOpen}
          onClose={closeSidebar}
          onNavigate={handleNavigation}
          width={sidebarWidth}
          onResizeStart={handleResizeStart}
          onResizeMove={handleResizeMove}
          onResizeEnd={handleResizeEnd}
          onResizeKeyDown={handleResizeKeyDown}
        />
      </div>
    </div>
  )
}
