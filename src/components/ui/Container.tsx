import type { ElementType, HTMLAttributes, ReactNode } from 'react'
import { cn } from '@/lib/utils/cn'

export interface ContainerProps extends HTMLAttributes<HTMLElement> {
  as?: ElementType
  size?: 'default' | 'narrow' | 'wide'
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
        'mx-auto w-full px-4 sm:px-6 lg:px-8',
        size === 'narrow' ? 'max-w-[780px]' : size === 'wide' ? 'max-w-[1260px]' : 'max-w-[1100px]',
        className,
      )}
      {...props}
    >
      {children}
    </Component>
  )
}
