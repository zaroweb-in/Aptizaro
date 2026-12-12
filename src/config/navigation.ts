export interface NavItem {
  label: string
  to?: string
  status?: 'available' | 'soon'
  description?: string
}

export const PRIMARY_NAV_ITEMS: readonly NavItem[] = [
  { label: 'Home', to: '/', status: 'available' },
  { label: 'Games', to: '/games', status: 'available' },
  { label: 'Company Prep', to: '/companies', status: 'available' },
  { label: 'Daily Challenge', to: '/daily', status: 'available' },
  { label: 'Leaderboard', to: '/leaderboard', status: 'available' },
  { label: 'My Progress', to: '/my-progress', status: 'available' },
] as const

export const FOOTER_PLATFORM_LINKS = [
  { label: 'Home', to: '/' },
  { label: 'Games Arena', to: '/games' },
  { label: 'Company Prep', to: '/companies' },
  { label: 'Daily Challenge', to: '/daily' },
  { label: 'Leaderboard', to: '/leaderboard' },
  { label: 'About AptiZaro', to: '/about' },
] as const

export const FOOTER_ACCOUNT_LINKS = [
  { label: 'My Progress', to: '/my-progress' },
  { label: 'Profile', to: '/profile' },
  { label: 'Sign In', to: '/login' },
  { label: 'Create Account', to: '/register' },
] as const
