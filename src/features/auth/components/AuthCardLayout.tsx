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
    <section className="py-12 sm:py-16">
      <Container size="narrow" className="max-w-lg">
        <Card padding="lg">
          <div className="space-y-2">
            <Badge variant="neutral" size="sm" className="uppercase tracking-[0.14em]">
              {eyebrow}
            </Badge>
            <h1 className="pt-1 font-display text-3xl font-normal tracking-[-0.02em] text-[var(--text)] sm:text-4xl">
              {title}
            </h1>
            <p className="text-sm leading-6 text-[var(--text-muted)]">{description}</p>
          </div>

          {!isConfigured && configError && (
            <div
              role="alert"
              className="mt-6 flex items-start gap-3 rounded-md border border-[var(--warning-border)] bg-[var(--warning-bg)] px-4 py-3 text-xs leading-5 text-[var(--warning)]"
            >
              <AlertTriangle className="mt-0.5 size-4 shrink-0" aria-hidden="true" />
              <span>{configError}</span>
            </div>
          )}

          <div className="mt-6">{children}</div>

          {footer && (
            <div className="mt-6 border-t border-[var(--border)] pt-4 text-sm">{footer}</div>
          )}
        </Card>
      </Container>
    </section>
  )
}
