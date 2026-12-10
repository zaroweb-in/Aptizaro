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
      <div className="pointer-events-none absolute left-1/2 top-6 size-96 -translate-x-1/2 rounded-full bg-lime-300/10 blur-3xl" />

      <Container size="narrow" className="relative max-w-lg">
        <Card padding="lg" className="border-white/10 bg-slate-900/90 shadow-2xl shadow-black/30">
          <div className="space-y-2">
            <Badge variant="brand" size="sm" className="uppercase tracking-[0.18em]">
              {eyebrow}
            </Badge>
            <h1 className="pt-1 text-2xl font-black tracking-tight text-slate-50 sm:text-3xl">
              {title}
            </h1>
            <p className="text-sm leading-6 text-slate-400">{description}</p>
          </div>

          {!isConfigured && configError && (
            <div
              role="alert"
              className="mt-6 flex items-start gap-3 rounded-xl border border-amber-300/30 bg-amber-300/10 px-4 py-3 text-xs leading-5 text-amber-200"
            >
              <AlertTriangle className="mt-0.5 size-4 shrink-0" aria-hidden="true" />
              <span>{configError}</span>
            </div>
          )}

          <div className="mt-6">{children}</div>

          {footer && <div className="mt-6 border-t border-white/10 pt-5 text-sm">{footer}</div>}
        </Card>
      </Container>
    </section>
  )
}
