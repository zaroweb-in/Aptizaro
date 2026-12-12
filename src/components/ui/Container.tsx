import type { ElementType, HTMLAttributes, ReactNode } from 'react'
import { cn } from '@/lib/utils/cn'

export interface ContainerProps extends HTMLAttributes<HTMLElement> {
  as?: ElementType
  size?: 'default' | 'narrow'
  children: ReactNode
}

export function Container({
  as: Component = 'div',
  size = 'default',
  className,
  children,
  ...props
}: ContainerProps) {
  return (
    <Component
      className={cn(
        'mx-auto w-full px-6 lg:px-10',
        size === 'default' ? 'max-w-7xl' : 'max-w-4xl',
        className,
      )}
      {...props}
    >
      {children}
    </Component>
  )
}
