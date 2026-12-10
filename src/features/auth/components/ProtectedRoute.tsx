import { Navigate, Outlet, useLocation } from 'react-router-dom'
import { LoadingState } from '@/components/feedback/LoadingState'
import { Container } from '@/components/ui/Container'
import { useAuth } from '@/features/auth/useAuth'

export function ProtectedRoute() {
  const { user, loading } = useAuth()
  const location = useLocation()

  if (loading) {
    return (
      <section className="py-16">
        <Container size="narrow">
          <LoadingState label="Checking your session..." />
        </Container>
      </section>
    )
  }

  if (!user) {
    const intendedDestination = `${location.pathname}${location.search}${location.hash}`
    return <Navigate to="/login" replace state={{ from: intendedDestination }} />
  }

  return <Outlet />
}
