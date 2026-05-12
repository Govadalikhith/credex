import { lazy, Suspense } from 'react'
import { BrowserRouter, Routes, Route } from 'react-router-dom'
import { RootLayout } from '@/layouts/RootLayout'
import { LoadingSpinner } from '@/components/ui/LoadingSpinner'

// Lazy-loaded pages for optimal bundle splitting
const LandingPage = lazy(() => import('@/pages/LandingPage'))
const AuditFormPage = lazy(() => import('@/pages/AuditFormPage'))
const ResultsPage = lazy(() => import('@/pages/ResultsPage'))
const SharedAuditPage = lazy(() => import('@/pages/SharedAuditPage'))

function PageFallback() {
  return (
    <div className="min-h-screen bg-surface-950 flex items-center justify-center">
      <LoadingSpinner size="lg" />
    </div>
  )
}

export default function App() {
  return (
    <BrowserRouter>
      <Suspense fallback={<PageFallback />}>
        <Routes>
          <Route element={<RootLayout />}>
            <Route path="/" element={<LandingPage />} />
            <Route path="/audit" element={<AuditFormPage />} />
            <Route path="/results/:id" element={<ResultsPage />} />
            <Route path="/audit/:slug" element={<SharedAuditPage />} />
          </Route>
        </Routes>
      </Suspense>
    </BrowserRouter>
  )
}
