import { lazy, Suspense } from 'react'
import { Navigate, Route, Routes } from 'react-router'

import AppLayout from './components/layout/AppLayout.jsx'

// Load each module only when its route is visited.
const DashboardPage = lazy(
  () => import('./pages/DashboardPage.jsx')
)

const AnalyticsPage = lazy(
  () => import('./pages/AnalyticsPage.jsx')
)

const EDAInsightsPage = lazy(
  () => import('./pages/EDAInsightsPage.jsx')
)

const PredictionPage = lazy(
  () => import('./pages/PredictionPage.jsx')
)

const AIResearchPage = lazy(
  () => import('./pages/AIResearchPage.jsx')
)

const DatasetExplorerPage = lazy(
  () => import('./pages/DatasetExplorerPage.jsx')
)


// Consistent loading screen for route transitions.
function PageLoader() {
  return (
    <div className="flex min-h-[60vh] flex-col items-center justify-center gap-4">
      <div
        className="h-9 w-9 animate-spin rounded-full border-2 border-slate-700 border-t-cyan-400"
        role="status"
        aria-label="Loading page"
      />

      <p className="text-sm font-medium text-slate-400">
        Loading GameScope module...
      </p>
    </div>
  )
}


function App() {
  return (
    <Suspense fallback={<PageLoader />}>
      <Routes>
        <Route element={<AppLayout />}>
          <Route
            path="/"
            element={<DashboardPage />}
          />

          <Route
            path="/analytics"
            element={<AnalyticsPage />}
          />

          <Route
            path="/eda"
            element={<EDAInsightsPage />}
          />

          <Route
            path="/prediction"
            element={<PredictionPage />}
          />

          <Route
            path="/ai-research"
            element={<AIResearchPage />}
          />

          <Route
            path="/dataset"
            element={<DatasetExplorerPage />}
          />

          <Route
            path="*"
            element={<Navigate to="/" replace />}
          />
        </Route>
      </Routes>
    </Suspense>
  )
}

export default App
