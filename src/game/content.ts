import type { Agent, DecorItem, Device, Item, Skill } from './types'

export const keys = <T extends string>(o: Partial<Record<T, unknown>>) => Object.keys(o) as T[]
export const money = (n: number) =>
  (n < 0 ? '−' : '') +
  '$' +
  (Math.abs(n) / 100).toLocaleString('en-US', { minimumFractionDigits: n % 100 ? 2 : 0 })
export const DAY = 1440
export const day = (t: number) => Math.floor(t / DAY) + 1
export const time = (t: number) =>
  [Math.floor(t / 60) % 24, t % 60].map((v) => String(v).padStart(2, '0')).join(':')
export const stamp = (t: number) => 'Day ' + day(t) + ' · ' + time(t)
export const duration = (m: number) =>
  [
    m >= DAY && Math.floor(m / DAY) + 'd',
    m % DAY >= 60 && Math.floor((m % DAY) / 60) + 'h',
    (m % 60 || !m) && (m % 60) + 'm',
  ]
    .filter(Boolean)
    .join(' ') || '0m'

export const prices = [200, 400, 600]
export const agents = {
  free: {
    name: 'Generalist',
    credits: 12,
    slots: 1,
    cost: 0,
  },
  pro: {
    name: 'Implementer',
    credits: 40,
    slots: 2,
    cost: 1200,
  },
  review: {
    name: 'Reviewer',
    credits: 20,
    slots: 1,
    cost: 700,
  },
} satisfies Record<Agent, object>
export const devices: Record<Device, { name: string; cost: number; ram: number; slots: number }> = {
  notebook: { name: 'Used notebook', cost: 0, ram: 4, slots: 2 },
  desktop: { name: 'Refurbished desktop', cost: 48000, ram: 16, slots: 4 },
  workstation: { name: 'Pro workstation', cost: 125000, ram: 32, slots: 8 },
  server: { name: 'Mini home server', cost: 72000, ram: 24, slots: 6 },
  rack: { name: 'Server rack', cost: 350000, ram: 64, slots: 16 },
}
export const equipment = { ...devices, ram: { name: 'Notebook RAM · +4 GB', cost: 14000 } }
export const sale = (item: Item) => equipment[item].cost / 2

export const decorItems: Record<
  DecorItem,
  { name: string; cost: number; daily?: number; note: string }
> = {
  plant: { name: 'Desk Fern', cost: 4500, note: 'A potted fern beside your lamp.' },
  lamp: { name: 'Warm Bias Light', cost: 9500, note: 'Warm rail lighting and tactile keycaps.' },
  espresso: { name: 'Espresso Machine', cost: 16500, note: 'Fresh espresso on the corner bench.' },
  monitors: { name: 'Telemetry Display', cost: 28000, note: 'Dedicated second monitor for live metrics.' },
  loft: {
    name: 'Riverside Loft Office',
    cost: 48000,
    daily: 2500,
    note: 'Brick studio loft overlooking the tracks. Adds +2 CPU slots & +8 GB cooling headroom per server · $25/day rent.',
  },
}
export const decorSale = (item: DecorItem) => (decorItems[item].daily ? 0 : decorItems[item].cost / 2)

export function isRaining(minute: number, seed: number) {
  const date = day(minute)
  const block = Math.floor((minute % DAY) / 360)
  return (
    (date === 2 && block < 2) ||
    (date > 2 && ((Math.imul(date, 16777619) ^ seed ^ Math.imul(block, 1103515245)) >>> 0) % 5 === 0)
  )
}

export const skills: Record<Skill, string> = {
  Web: 'Rent cloud capacity for $4 per slot instead of $5. Master compound routing & checkout logic.',
  Data: 'Test a full regular shift for free and sort code bugs first. Master modulo & helper routines.',
  Operations: 'Waive power for your first host machine and master automated Midnight Company Ops.',
  Orchestration: 'All agents rescue requests for 1 credit and Implementer drafts cost 4 credits instead of 6.',
  Business: 'Earn $45 on emergency callouts and sharpen competitive bidding against Westbridge.',
}
