import type { ReactNode } from 'react'
import { AlertTriangle } from 'lucide-react'
import { Badge } from '@/components/ui/Badge'
import { Card } from '@/components/ui/Card'
import { Container } from '@/components/ui/Container'
import { useAuth } from '@/features/auth/useAuth'

export interface AuthCardLayoutProps {
  eyebrow: string
  title: string
  description: string
  children: ReactNode
  footer?: ReactNode
}

export function AuthCardLayout({
  eyebrow,
  title,
  description,
  children,
  footer,
}: AuthCardLayoutProps) {
  const { isConfigured, configError } = useAuth()

  return (
    <section className="relative py-12 sm:py-20">
      <Container size="narrow" className="relative max-w-lg">
        <Card surface="glass" padding="lg">
          <div className="space-y-2">
            <Badge variant="info" size="sm" className="uppercase tracking-[0.18em]">
              {eyebrow}
            </Badge>
            <h1 className="pt-1 font-display text-3xl font-bold tracking-[-0.02em] text-[var(--az-text)] sm:text-4xl">
              {title}
            </h1>
            <p className="font-editorial text-base leading-6 text-[var(--az-text-muted)]">
              {description}
            </p>
          </div>

          {!isConfigured && configError && (
            <div
              role="alert"
              className="mt-6 flex items-start gap-3 rounded-xl border border-[var(--az-warning-border)] bg-[var(--az-warning-bg)] px-4 py-3 text-xs leading-5 text-[var(--az-warning-ink)]"
            >
              <AlertTriangle className="mt-0.5 size-4 shrink-0" aria-hidden="true" />
              <span>{configError}</span>
            </div>
          )}

          <div className="mt-6">{children}</div>

          {footer && (
            <div className="mt-6 border-t border-[var(--az-border)] pt-5 text-sm">{footer}</div>
          )}
        </Card>
      </Container>
    </section>
  )
}
