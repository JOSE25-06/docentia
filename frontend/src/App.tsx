import { lazy, Suspense } from 'react'
import { Routes, Route, Navigate } from 'react-router-dom'
import { AnimatePresence } from 'framer-motion'
import { useAuth } from '@/context/AuthContext'
import { Loader2 } from 'lucide-react'
import { ErrorBoundary } from '@/components/ErrorBoundary'
import Login from '@/pages/Login'

const Chat = lazy(() => import('@/pages/Chat'))
const Account = lazy(() => import('@/pages/Account'))
const AdminDashboard = lazy(() => import('@/pages/AdminDashboard'))
const SharedConversation = lazy(() => import('@/pages/SharedConversation'))
const NotFound = lazy(() => import('@/pages/NotFound'))
function PageFallback() {
  return (
    <div className="min-h-screen bg-[#F8FAFC] flex items-center justify-center relative overflow-hidden">
      <div className="relative z-10 flex flex-col items-center gap-3 px-7 py-6 rounded-2xl bg-white border border-slate-200 shadow-[0_12px_36px_rgba(7,23,57,0.08)]">
        <Loader2 className="w-7 h-7 text-[#1D4ED8] animate-spin" />
        <span className="text-xs font-bold text-[#071739] tracking-wider uppercase">Cargando Docentia...</span>
      </div>
    </div>
  )
}

function ProtectedRoute({ children }: { children: React.ReactNode }) {
  const { isAuthenticated } = useAuth()
  return isAuthenticated ? <>{children}</> : <Navigate to="/login" replace />
}

function PublicRoute({ children }: { children: React.ReactNode }) {
  const { isAuthenticated } = useAuth()
  if (!isAuthenticated) return <>{children}</>
  return <Navigate to="/dashboard" replace />
}

function AdminRoute({ children }: { children: React.ReactNode }) {
  const { isAuthenticated, user } = useAuth()
  if (!isAuthenticated) return <Navigate to="/login" replace />
  return user?.isAdmin ? <>{children}</> : <Navigate to="/dashboard" replace />
}

export default function App() {
  return (
    <ErrorBoundary>
      <AnimatePresence mode="wait">
        <Suspense fallback={<PageFallback />}>
          <Routes>
          <Route path="/" element={<Navigate to="/dashboard" replace />} />
          <Route path="/info" element={<Navigate to="/dashboard" replace />} />
          <Route path="/landing" element={<Navigate to="/dashboard" replace />} />



          <Route
            path="/login"
            element={
              <PublicRoute>
                <Login />
              </PublicRoute>
            }
          />
          <Route
            path="/dashboard"
            element={
              <ProtectedRoute>
                <Chat />
              </ProtectedRoute>
            }
          />
          <Route
            path="/chat"
            element={
              <ProtectedRoute>
                <Chat />
              </ProtectedRoute>
            }
          />
          <Route
            path="/chat/:agentId"
            element={
              <ProtectedRoute>
                <Chat />
              </ProtectedRoute>
            }
          />
          <Route
            path="/account"
            element={
              <ProtectedRoute>
                <Account />
              </ProtectedRoute>
            }
          />
          <Route
            path="/portal-interno"
            element={
              <AdminRoute>
                <AdminDashboard />
              </AdminRoute>
            }
          />
          <Route path="/shared/:token" element={<SharedConversation />} />
          <Route path="*" element={<NotFound />} />
        </Routes>
      </Suspense>
    </AnimatePresence>
    </ErrorBoundary>
  )
}
