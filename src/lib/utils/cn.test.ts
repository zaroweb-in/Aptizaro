import { describe, expect, it } from 'vitest'
import { cn } from '@/lib/utils/cn'

describe('cn', () => {
  it('merges class names and resolves Tailwind conflicts', () => {
    const isHidden = false
    expect(cn('px-4 py-2', 'px-6', isHidden && 'hidden', 'text-lime-300')).toBe(
      'py-2 px-6 text-lime-300',
    )
  })
})
