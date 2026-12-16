import { executeBlocks, validProgram, type Block, type Program, type Value, type Comparison, type Operator, type Variable, type OpsAction } from './blocks'
import type { Skill, World } from './types'
import { logHistory, notice, xp } from './world'

export interface Drill {
  id: string
  skill: Skill
  title: string
  prompt: string
  hint: string
  mode: 'shop' | 'warehouse' | 'ops'
  starter: Program
  verify: (p: Program) => { ok: boolean; detail: string; cases: { label: string; pass: boolean }[] }
}

const b = {
  if: (
    id: number,
    left: Value,
    compare: Comparison,
    right: Value,
    yes: Block[],
    no: Block[],
    also?: Extract<Block, { op: 'if' }>['also'],
  ): Block => ({ id, op: 'if', left, compare, right, yes, no, ...(also ? { also } : {}) }),
  math: (id: number, target: Variable, operator: Operator, value: Value): Block => ({
    id,
    op: 'math',
    target,
    operator,
    value,
  }),
  charge: (id: number, value: Value): Block => ({ id, op: 'charge', value }),
  reply: (id: number, decision: 'accept' | 'decline' | 'returned'): Block => ({ id, op: 'reply', decision }),
  route: (id: number, route: 'A' | 'B' | 'C' | 'hold'): Block => ({ id, op: 'route', route }),
  ops: (id: number, action: 'packOwned' | 'burstCloud' | 'backup' | 'pauseAgents' | 'notify'): Block => ({
    id,
    op: 'ops',
    action,
  }),
}

export const drills: Drill[] = [
  {
    id: 'drill-web',
    skill: 'Web',
    title: 'Compound Guard & Checkout',
    prompt:
      'Accept orders only when stock ≥ quantity AND quantity ≤ 4. Subtract stock, charge quantity × price, and decline anything else.',
    hint: 'Click + and/or on the If block to enforce both stock ≥ quantity and quantity ≤ 4.',
    mode: 'shop',
    starter: {
      order: [
        b.if(1, 'stock', '≥', 'quantity', [
          b.math(2, 'stock', '−', 'quantity'),
          b.math(3, 'total', '=', 'price'),
          b.math(4, 'total', '×', 'quantity'),
          b.charge(5, 'total'),
          b.reply(6, 'accept'),
        ], [b.reply(7, 'decline')]),
      ],
      return: [],
    },
    verify(p) {
      const checks = [
        { label: 'Qty 2 / Stock 5 → Accept $8', q: 2, s: 5, expect: 'accept', pay: 8, afterStock: 3 },
        { label: 'Qty 5 / Stock 10 → Decline (over 4)', q: 5, s: 10, expect: 'decline', pay: 0, afterStock: 10 },
        { label: 'Qty 4 / Stock 4 → Accept $16', q: 4, s: 4, expect: 'accept', pay: 16, afterStock: 0 },
        { label: 'Qty 3 / Stock 2 → Decline (short stock)', q: 3, s: 2, expect: 'decline', pay: 0, afterStock: 2 },
      ]
      const cases = checks.map((c) => {
        const r = executeBlocks(
          p,
          { event: 'order', quantity: c.q, price: 4, paid: 0, name: c.label },
          { stock: c.s, memory: 0 },
        )
        const pass = !r.error && r.decision === c.expect && r.payment === c.pay && r.stock === c.afterStock
        return { label: c.label, pass }
      })
      const fail = cases.find((c) => !c.pass)
      return {
        ok: !fail,
        detail: fail ? `Failed: ${fail.label}` : 'All 4 guard cases passed!',
        cases,
      }
    },
  },
  {
    id: 'drill-data',
    skill: 'Data',
    title: 'Modulo Stamp Card (%)',
    prompt:
      'Add 1 to memory per order. Calculate quantity × price and take $1 off every third order. Charge the result and accept.',
    hint: 'Compute $mod = memory, then $mod % 3. If $mod = 0, subtract 1 from total before charging.',
    mode: 'shop',
    starter: {
      order: [
        b.math(1, 'memory', '+', 1),
        b.math(2, 'total', '=', 'price'),
        b.math(3, 'total', '×', 'quantity'),
        b.charge(4, 'total'),
        b.reply(5, 'accept'),
      ],
      return: [],
    },
    verify(p) {
      let counter = { stock: 20, memory: 0 }
      const cases = [[1, 4], [2, 4], [1, 4], [1, 6], [3, 4], [2, 6]].map(([quantity, price], i) => {
        const pay = quantity * price - Number((i + 1) % 3 === 0)
        const r = executeBlocks(
          p,
          { event: 'order', quantity, price, paid: 0, name: `Order #${i + 1}` },
          counter,
        )
        counter = { stock: r.stock, memory: r.memory, ...(r.vars ? { vars: r.vars } : {}) }
        const pass = !r.error && r.decision === 'accept' && r.payment === pay && r.memory === i + 1
        return { label: `Order #${i + 1} · ${quantity} × $${price} → $${pay} · memory ${i + 1}`, pass }
      })
      const fail = cases.find((c) => !c.pass)
      return {
        ok: !fail,
        detail: fail ? `Failed: ${fail.label}` : 'Modulo stamp cycle verified across 6 orders!',
        cases,
      }
    },
  },
  {
    id: 'drill-ops',
    skill: 'Operations',
    title: 'Cash-Safe Auto-Scaler',
    prompt:
      'In Company Ops: if cash < 100, pause paid agents. Otherwise, if maintenanceDue = 1 run backup, and if marketTomorrow = 1 and freeSlots = 0 burstCloud else packOwned.',
    hint: 'Guard cash < 100 first so you never burst to expensive cloud when cash is low.',
    mode: 'ops',
    starter: {
      order: [
        b.if(1, 'cash', '<', 100, [b.ops(2, 'pauseAgents')], [b.ops(3, 'packOwned')]),
      ],
      return: [],
    },
    verify(p) {
      const checks: [number, number, number, number, OpsAction[]][] = [
        [45, 1, 1, 0, ['pauseAgents']],
        [99, 0, 0, 4, ['pauseAgents']],
        [100, 1, 1, 0, ['backup', 'burstCloud']],
        [300, 0, 1, 0, ['burstCloud']],
        [300, 1, 1, 3, ['backup', 'packOwned']],
        [300, 0, 0, 0, ['packOwned']],
      ]
      const cases = checks.map(([cash, maintenanceDue, marketTomorrow, freeSlots, expected]) => {
        const label = `$${cash} · ${maintenanceDue ? 'maintenance' : 'normal'} · ${marketTomorrow ? 'market' : 'quiet'} · ${freeSlots} free → ${expected.join(' + ')}`
        const sensors = { cash, dailyBurn: 30, cloudBill: 10, freeSlots, cloudApps: 1, missedApps: 0, maintenanceDue, marketTomorrow, proCredits: 10, reviewCredits: 10 }
        const r = executeBlocks(
          p,
          { event: 'order', mode: 'ops', name: label, quantity: 1, price: 0, paid: 0, sensors },
          { stock: 0, memory: 0 },
        )
        const actions = new Set(r.opsActions)
        return { label, pass: !r.error && actions.size === expected.length && expected.every((a) => actions.has(a)) }
      })
      const fail = cases.find((c) => !c.pass)
      return {
        ok: !fail,
        detail: fail ? `Failed: ${fail.label}` : 'All midnight scenarios passed!',
        cases,
      }
    },
  },
  {
    id: 'drill-orch',
    skill: 'Orchestration',
    title: 'Queue-Aware Express Router',
    prompt:
      'Route urgent = 1 to Bay C if openC = 1 (else Bay A). For regular parcels, use Bay A for local deliveries (destination = 1) when openA = 1. Otherwise use Bay B if openB = 1, or hold.',
    hint: 'Check urgent = 1 first, then destination = 1, checking openA / openB / openC before sending.',
    mode: 'warehouse',
    starter: {
      order: [
        b.if(1, 'urgent', '=', 1, [b.route(2, 'C')], [b.route(3, 'A')]),
      ],
      return: [],
    },
    verify(p) {
      const checks = [
        { label: 'Urgent + C open → Bay C', sensors: { destination: 1, weight: 4, urgent: 1, openA: 1, openB: 1, openC: 1, queueA: 0, queueB: 0, queueC: 0, timeLeft: 10, attempts: 0, waiting: 0, clock: 10 }, expect: 'C' },
        { label: 'Urgent + C full → Bay A', sensors: { destination: 2, weight: 4, urgent: 1, openA: 1, openB: 1, openC: 0, queueA: 0, queueB: 0, queueC: 4, timeLeft: 10, attempts: 0, waiting: 0, clock: 10 }, expect: 'A' },
        { label: 'Regional (dest 2) + B closed → Hold', sensors: { destination: 2, weight: 4, urgent: 0, openA: 1, openB: 0, openC: 1, queueA: 1, queueB: 0, queueC: 0, timeLeft: 40, attempts: 0, waiting: 0, clock: 45 }, expect: 'hold' },
        { label: 'Local (dest 1) + A open → Bay A', sensors: { destination: 1, weight: 4, urgent: 0, openA: 1, openB: 1, openC: 1, queueA: 1, queueB: 2, queueC: 0, timeLeft: 40, attempts: 0, waiting: 0, clock: 45 }, expect: 'A' },
      ]
      checks.push(
        { label: 'Regional + B open → Bay B', sensors: { ...checks[2].sensors, openB: 1 }, expect: 'B' },
        { label: 'Local + A closed + B open → Bay B', sensors: { ...checks[3].sensors, openA: 0 }, expect: 'B' },
      )
      const cases = checks.map((c) => {
        const r = executeBlocks(
          p,
          { event: 'order', name: c.label, quantity: 1, price: 0, paid: 0, sensors: c.sensors },
          { stock: 0, memory: 0 },
        )
        return { label: c.label, pass: !r.error && r.route === c.expect }
      })
      const fail = cases.find((c) => !c.pass)
      return {
        ok: !fail,
        detail: fail ? `Failed: ${fail.label}` : 'All routing conditions verified!',
        cases,
      }
    },
  },
  {
    id: 'drill-biz',
    skill: 'Business',
    title: 'Tiered Wholesale Margin',
    prompt:
      'Decline if quantity > stock. Otherwise subtract stock, start total = price (per unit), take $2 off total if quantity ≥ 5, multiply total × quantity, add $3 handling if quantity < 3, charge total, and accept.',
    hint: 'Compute unit price in total first, multiply by quantity, then apply the +$3 small-order fee.',
    mode: 'shop',
    starter: {
      order: [
        b.if(1, 'stock', '≥', 'quantity', [
          b.math(2, 'stock', '−', 'quantity'),
          b.math(3, 'total', '=', 'price'),
          b.math(4, 'total', '×', 'quantity'),
          b.charge(5, 'total'),
          b.reply(6, 'accept'),
        ], [b.reply(7, 'decline')]),
      ],
      return: [],
    },
    verify(p) {
      const checks = [
        { label: 'Qty 2 @ $10 → $23 (includes $3 handling)', q: 2, s: 10, expect: 'accept', pay: 23 },
        { label: 'Qty 3 @ $10 → $30 (standard)', q: 3, s: 10, expect: 'accept', pay: 30 },
        { label: 'Qty 5 @ $10 → $40 (discount boundary)', q: 5, s: 5, expect: 'accept', pay: 40 },
        { label: 'Qty 6 @ $10 → $48 ($2/unit discount)', q: 6, s: 10, expect: 'accept', pay: 48 },
        { label: 'Qty 12 / Stock 10 → Decline', q: 12, s: 10, expect: 'decline', pay: 0 },
      ]
      const cases = checks.map((c) => {
        const r = executeBlocks(
          p,
          { event: 'order', quantity: c.q, price: 10, paid: 0, name: c.label },
          { stock: c.s, memory: 0 },
        )
        const stock = c.expect === 'accept' ? c.s - c.q : c.s
        return { label: c.label + ' · stock ' + stock, pass: !r.error && r.decision === c.expect && r.payment === c.pay && r.stock === stock }
      })
      const fail = cases.find((c) => !c.pass)
      return {
        ok: !fail,
        detail: fail ? `Failed: ${fail.label}` : 'All pricing and stock tests passed!',
        cases,
      }
    },
  },
]

export function runDrill(w: World, id: string, program: Program) {
  const drill = drills.find((d) => d.id === id)
  if (!drill) return { ok: false, message: 'Unknown engineering drill.' }
  if (!validProgram(program)) return { ok: false, message: 'Check the drill blocks and nesting depth.' }
  const result = drill.verify(program)
  if (!result.ok) return { ok: false, message: result.detail }
  if (!w.drills.includes(id)) {
    w.drills.push(id)
    xp(w, drill.skill, 40, 'drill:' + id)
    w.rep++
    logHistory(w, 'upgrade', `Completed ${drill.title}`, `Mastered ${drill.skill} (+40 XP, +1 reputation).`)
    notice(w, `${drill.skill} drill passed · +40 ${drill.skill} XP & +1 reputation!`, 'career')
  }
  return { ok: true, message: `${drill.title} passed!` }
}
