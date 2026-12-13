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

export const FOOTER_PRACTICE_GUIDE_LINKS = [
  { label: 'TCS NQT Aptitude Practice', to: '/tcs-nqt-aptitude-practice' },
  { label: 'Infosys Reasoning Practice', to: '/infosys-reasoning-practice' },
  { label: 'Logical Reasoning Practice Online', to: '/logical-reasoning-practice-online' },
  { label: 'Free Aptitude Games for Placements', to: '/free-aptitude-games-for-placements' },
] as const

export const FOOTER_ACCOUNT_LINKS = [
  { label: 'My Progress', to: '/my-progress' },
  { label: 'Profile', to: '/profile' },
  { label: 'Sign In', to: '/login' },
  { label: 'Create Account', to: '/register' },
] as const

export const FOOTER_TRUST_LINKS = [
  { label: 'About', to: '/about' },
  { label: 'Contact', to: '/contact' },
  { label: 'Privacy Policy', to: '/privacy-policy' },
  { label: 'Terms of Use', to: '/terms-of-use' },
] as const
