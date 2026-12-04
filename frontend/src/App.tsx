import React, { Suspense, lazy } from 'react'
import { BrowserRouter, Navigate, Route, Routes } from 'react-router-dom'
import { AuthProvider, ProtectedRoute, AdminRoute } from './auth'
import { Layout } from './components/Layout'
import { ChatPage, DocumentsPage, LoginPage, StartPage } from './pages'
import { ThemeProvider } from './ui/ThemeContext'

const LazyAdminTrustCenterPage = lazy(() =>
  import('./pages/admin/AdminTrustCenterPage').then((mod) => ({
    default: mod.AdminTrustCenterPage,
  }))
)

export const App: React.FC = () => {
  return (
    <ThemeProvider>
      <BrowserRouter>
        <AuthProvider>
          <Routes>
            <Route path="/" element={<StartPage />} />
            <Route path="/login" element={<LoginPage />} />

            {/* Protected Application Routes */}
            <Route
              element={
                <ProtectedRoute>
                  <Layout />
                </ProtectedRoute>
              }
            >
              <Route path="/chat" element={<ChatPage />} />
              <Route path="/chat/:conversationId" element={<ChatPage />} />
              <Route path="/documents" element={<DocumentsPage />} />
              <Route
                path="/admin"
                element={
                  <AdminRoute>
                    <Suspense
                      fallback={
                        <div className="tab-loading-state" role="status" aria-live="polite">
                          <div className="spinner" />
                          <p>Loading Trust Center...</p>
                        </div>
                      }
                    >
                      <LazyAdminTrustCenterPage />
                    </Suspense>
                  </AdminRoute>
                }
              />
            </Route>

            {/* Catch-all */}
            <Route path="*" element={<Navigate to="/chat" replace />} />
          </Routes>
        </AuthProvider>
      </BrowserRouter>
    </ThemeProvider>
  )
}

export default App
