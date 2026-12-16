import type { Agent, Device, Item, Skill } from './types'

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
export const skills: Record<Skill, string> = {
  Web: 'Rent cloud capacity for $4 per slot instead of $5.',
  Data: 'Test a full regular shift for free. See code problems first in the shift history.',
  Operations: 'Waive power for the first device hosting your Studio apps.',
  Orchestration: 'All agents rescue requests for one credit each.',
  Business: 'Earn $45 for emergency repairs.',
}
