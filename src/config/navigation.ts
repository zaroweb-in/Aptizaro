export interface NavItem {
  label: string
  to?: string
  status?: 'available' | 'soon'
  description?: string
}

export const PRIMARY_NAV_ITEMS: readonly NavItem[] = [
  { label: 'Home', to: '/', status: 'available' },
  { label: 'Practice', to: '/games', status: 'available' },
  { label: 'Company Prep', to: '/companies', status: 'available' },
  { label: 'Daily Challenge', to: '/daily', status: 'available' },
  { label: 'Leaderboard', to: '/leaderboard', status: 'available' },
  {
    label: 'Progress',
    status: 'soon',
    description: 'Personal analytics arrive in Phase 3+ with Supabase',
  },
] as const

export const FOOTER_NAV_LINKS = [
  { label: 'Home', to: '/' },
  { label: 'Practice Games', to: '/games' },
  { label: 'Company Prep', to: '/companies' },
  { label: 'Daily Challenge', to: '/daily' },
  { label: 'Leaderboard', to: '/leaderboard' },
  { label: 'About', to: '/about' },
] as const
