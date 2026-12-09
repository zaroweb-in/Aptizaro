# AptiZaro

**Practice. Progress. Get Placed.**

AptiZaro is an aptitude and placement-preparation platform built around focused practice, interactive challenges, and measurable learning progress.

## Current foundation

- React 19 + TypeScript (`strict`, `noUncheckedIndexedAccess`)
- Vite 7 with `@/*` path aliases
- Tailwind CSS 4 with `@theme` design tokens and `@layer base`
- Self-hosted Inter Variable font (`@fontsource-variable/inter`)
- ESLint, Prettier, and Vitest + Testing Library
- Responsive landing page and challenge catalogue

## Planned challenge areas

1. Motion Challenge — logical reasoning
2. Geo Sudoku — quantitative aptitude
3. Inductive Challenge — abstract reasoning
4. Grid Challenge — memory and focus
5. Switch Challenge — problem solving
6. Tab Based DI — data interpretation
7. Tab Based RC — verbal ability
8. Queens Challenge — strategic reasoning

These are catalogue entries only; playable game engines are future work.

## Requirements

- Node.js `22.12+` (or `24+`) and npm (app build/dev also runs on `20.19+`; Vitest 5 requires `22.12+`)

## Getting started

```bash
npm install
cp .env.example .env.local
npm run dev
```

Populate `.env.local` with your Supabase project credentials once backend integration is enabled in a later phase. Never commit `.env` or `.env.local` files or private keys.

## Scripts

- `npm run dev` — local development server
- `npm run typecheck` — TypeScript checks (`tsc -b`)
- `npm run lint` — run ESLint across the repository
- `npm run lint:fix` — auto-fix ESLint issues
- `npm run format` — format files with Prettier
- `npm run format:check` — verify Prettier formatting
- `npm run test` — run unit and component tests once with Vitest
- `npm run test:watch` — run Vitest in watch mode
- `npm run build` — type-check and production build
- `npm run preview` — preview production output

## Roadmap

1. Foundation, tooling, and design system
2. Shared layout, routing, and modularized landing + catalogue
3. Supabase authentication, database schema, and row-level security
4. Reusable game session, scoring, and level systems
5. Eight interactive challenge experiences
6. Player dashboards, daily challenges, and leaderboards
