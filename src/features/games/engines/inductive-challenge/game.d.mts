export type Level = {
  id: number
  n: number
  a: string
  g: string[]
  t: string[][]
}

export function mount(host: HTMLElement, levels: Level[], uid: string): () => void
export function explain(q: Level, g: string): string
export function solve(q: Level): string
export function failure(g: string, n: number, key: string): string
export function toggle(pair: string, letter: string): string
export function mark(
  q: Level,
  pair: string,
  helped?: boolean,
): {
  key: string
  correct: boolean
  points: number
}
