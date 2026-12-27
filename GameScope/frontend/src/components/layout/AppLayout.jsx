import { useEffect, useState } from 'react'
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
  LayoutDashboard,
  Menu,
  MessageSquareText,
  X,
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
  '/prediction': 'Sales Prediction',
  '/ai-research': 'AI Research Assistant',
  '/dataset': 'Dataset Explorer',
}


// ============================================================
// SIDEBAR
// ============================================================

function Sidebar({ open, onClose }) {
  return (
    <>
      {/* Mobile navigation backdrop */}

      {open && (
        <button
          type="button"
          aria-label="Close navigation overlay"
          onClick={onClose}
          className="fixed inset-0 z-40 cursor-default bg-black/60 backdrop-blur-[2px] lg:hidden"
        />
      )}


      {/* Main sidebar */}

      <aside
        id="gamescope-sidebar"
        aria-label="Main navigation"
        aria-hidden={!open && undefined}
        className={`fixed inset-y-0 left-0 z-50 flex w-72 shrink-0 flex-col border-r border-slate-800 bg-slate-950 shadow-2xl transition-transform duration-300 ease-out lg:static lg:translate-x-0 lg:shadow-none ${
          open
            ? 'translate-x-0'
            : '-translate-x-full'
        }`}
      >

        {/* Brand */}

        <div className="flex h-20 shrink-0 items-center justify-between border-b border-slate-800 px-6">

          <div className="flex items-center gap-3">

            <div className="flex h-10 w-10 items-center justify-center rounded-xl border border-cyan-500/20 bg-cyan-500/10 text-cyan-400">

              <Gamepad2 size={23} />

            </div>


            <div>

              <h1 className="text-xl font-bold tracking-tight text-white">
                GameScope
              </h1>

              <p className="text-[10px] font-medium uppercase tracking-[0.18em] text-slate-500">
                Market Intelligence
              </p>

            </div>

          </div>


          {/* Mobile close button */}

          <button
            type="button"
            onClick={onClose}
            aria-label="Close sidebar"
            className="rounded-lg p-2 text-slate-400 transition hover:bg-slate-800 hover:text-white lg:hidden"
          >

            <X size={20} />

          </button>

        </div>



        {/* Navigation links */}

        <nav
          aria-label="Workspace modules"
          className="flex-1 space-y-8 overflow-y-auto px-4 py-7"
        >

          {navigation.map((group) => (

            <div key={group.label}>

              <p className="mb-3 px-3 text-[10px] font-bold tracking-[0.2em] text-slate-600">
                {group.label}
              </p>


              <div className="space-y-1">

                {group.items.map((item) => {

                  const Icon = item.icon

                  return (

                    <NavLink
                      key={item.path}
                      to={item.path}
                      end={item.path === '/'}
                      onClick={onClose}
                      className={({ isActive }) =>
                        `group flex min-h-11 items-center gap-3 rounded-xl border px-3 py-3 text-sm font-medium transition-all duration-200 ${
                          isActive
                            ? 'border-cyan-500/20 bg-cyan-500/10 text-cyan-300 shadow-sm shadow-cyan-950/20'
                            : 'border-transparent text-slate-400 hover:border-slate-800 hover:bg-slate-900 hover:text-white'
                        }`
                      }
                    >

                      <Icon size={19} className="shrink-0" />

                      <span className="min-w-0 flex-1">
                        {item.name}
                      </span>

                    </NavLink>

                  )

                })}

              </div>

            </div>

          ))}

        </nav>



        {/* Sidebar footer */}

        <div className="shrink-0 border-t border-slate-800 p-5">

          <div className="flex items-center gap-3 rounded-xl border border-slate-800/70 bg-slate-900 p-3">

            <div className="flex h-9 w-9 shrink-0 items-center justify-center rounded-lg bg-emerald-500/10 text-emerald-400">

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

          </div>

        </div>

      </aside>

    </>
  )
}


// ============================================================
// TOPBAR
// ============================================================

function Topbar({ onMenuClick, sidebarOpen }) {

  const location = useLocation()

  const currentPage =
    pageTitles[location.pathname] || 'GameScope'


  return (

    <header className="sticky top-0 z-30 flex h-20 shrink-0 items-center justify-between border-b border-slate-800 bg-slate-950/90 px-4 backdrop-blur-xl sm:px-6 lg:px-8">

      <div className="flex min-w-0 items-center gap-3 sm:gap-4">


        {/* Mobile menu button */}

        <button
          type="button"
          onClick={onMenuClick}
          aria-label="Open navigation"
          aria-controls="gamescope-sidebar"
          aria-expanded={sidebarOpen}
          className="shrink-0 rounded-lg border border-slate-800 bg-slate-900 p-2 text-slate-300 transition hover:border-cyan-500/30 hover:bg-slate-800 hover:text-cyan-300 lg:hidden"
        >

          <Menu size={20} />

        </button>



        {/* Breadcrumb */}

        <div className="min-w-0">

          <div className="flex items-center gap-1.5 text-xs text-slate-500 sm:gap-2">

            <span className="shrink-0">
              Workspace
            </span>

            <ChevronRight
              size={13}
              className="shrink-0"
            />

            <span className="truncate text-cyan-400">
              {currentPage}
            </span>

          </div>


          <p className="mt-1 truncate text-sm font-semibold text-white sm:text-base">
            {currentPage}
          </p>

        </div>

      </div>



      {/* Desktop workspace label */}

      <div className="hidden items-center gap-3 sm:flex">

        <div className="rounded-lg border border-slate-800 bg-slate-900 px-3 py-2 text-xs text-slate-400">

          Video Game Market Intelligence

        </div>


        <div
          className="flex h-9 w-9 items-center justify-center rounded-full border border-cyan-500/20 bg-cyan-500/10 text-xs font-bold text-cyan-300"
          aria-label="GameScope workspace"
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

  // Track the route associated with the sidebar state.
  // A route change automatically makes the drawer closed.
  const [sidebarState, setSidebarState] = useState({
    pathname: location.pathname,
    open: false,
  })

  const sidebarOpen =
    sidebarState.pathname === location.pathname &&
    sidebarState.open

  function openSidebar() {
    setSidebarState({
      pathname: location.pathname,
      open: true,
    })
  }

  function closeSidebar() {
    setSidebarState({
      pathname: location.pathname,
      open: false,
    })
  }

  // Lock background scrolling and support Escape to close.
  useEffect(() => {
    if (!sidebarOpen) {
      return undefined
    }

    const previousOverflow = document.body.style.overflow

    document.body.style.overflow = 'hidden'

    function handleKeyDown(event) {
      if (event.key === 'Escape') {
        setSidebarState({
          pathname: location.pathname,
          open: false,
        })
      }
    }

    window.addEventListener('keydown', handleKeyDown)

    return () => {
      document.body.style.overflow = previousOverflow
      window.removeEventListener('keydown', handleKeyDown)
    }
  }, [sidebarOpen, location.pathname])

  return (
    <div className="flex min-h-screen bg-slate-950 text-slate-100">
      <Sidebar
        open={sidebarOpen}
        onClose={closeSidebar}
      />

      <div className="flex min-h-screen min-w-0 flex-1 flex-col">
        <Topbar
          onMenuClick={openSidebar}
          sidebarOpen={sidebarOpen}
        />

        <main className="min-w-0 flex-1 px-4 py-6 sm:px-6 sm:py-8 lg:px-10">
          <Outlet />
        </main>

        <footer className="border-t border-slate-800 px-4 py-5 text-center text-xs text-slate-600 sm:px-6">
          GameScope | Video Game Market Intelligence
        </footer>
      </div>
    </div>
  )
}
