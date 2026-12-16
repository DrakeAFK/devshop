import { describe, expect, it } from 'vitest'
import { flatten, starter } from './blocks'
import { extraDemand, shiftTerms } from './community'
import { DAY } from './content'
import { deserialize, serialize } from './save'
import { projection, traffic } from './studio'
import { warehouseStarter } from './warehouseCatalog'
import { advanceTo, applyCommand, createWorld } from './world'
import type { Command, World } from './types'

function act(w: World, c: Command) {
  const o = applyCommand(w, c)
  expect(o.ok, o.message).toBe(true)
}
function repair(w: World) {
  const p = starter()
  const charge = flatten(p.order).find((b) => b.op === 'charge')!
  if (charge.op === 'charge') charge.value = 'total'
  act(w, { type: 'script', shop: 'C01', program: p })
}
function shift(w: World, busy = false) {
  act(w, { type: 'openShift', rig: 'notebook', shop: 'C01', busy, agent: null })
  while (w.studio.active) act(w, { type: 'advance', minutes: 'next' })
  return w.studio.apps.C01.report!
}
const publish = { type: 'license', host: 'cloud', shop: 'C01' } as const
function fixSorter(w: World) {
  const program = warehouseStarter('sort')
  const branch = program.order[0]
  if (branch.op !== 'if' || branch.no[0].op !== 'route') throw Error('Missing fallback route')
  branch.no[0].route = 'B'
  act(w, { type: 'script', shop: 'sort', program })
  act(w, { type: 'warehouse', shop: 'sort', action: 'start', rig: 'notebook', agent: null, gear: [] })
  while (w.freight.active) act(w, { type: 'advance', minutes: 'next' })
  expect(w.studio.apps.sort.accepted).toEqual(program)
}

describe('Client relationships and paid work', () => {
  it('charges a rental once and pays development only upon delivery, then a separate first rush fee', () => {
    let w = createWorld(17)
    act(w, { type: 'openShift', rig: 'cloud', shop: 'C01', busy: false, agent: null })
    act(w, { type: 'advance', minutes: 'next' })
    w = deserialize(serialize(w))
    while (w.studio.active) act(w, { type: 'advance', minutes: 'next' })
    expect(w.cash).toBe(18000 - 1500)
    expect(w.income).toBe(0)
    expect(w.studio.apps.C01.accepted).toBeUndefined()
    repair(w)
    expect(shift(w)).toMatchObject({ income: 9500, kind: 'development', stars: 5 })
    expect(shift(w)).toMatchObject({ income: 0, kind: 'retry', stars: 5 })
    act(w, { type: 'buy', item: 'ram' })
    expect(shift(w, true)).toMatchObject({ income: 4800, kind: 'stress' })
    expect(shift(w, true)).toMatchObject({ income: 0, kind: 'retry' })
    expect(w.cash).toBe(18000 - 1500 + 9500 - 14000 + 4800)
    expect(w.rep).toBe(2)
  })
  it('offers optional coverage once per service day and rewards reliable operation', () => {
    const w = createWorld(7)
    repair(w)
    shift(w)
    act(w, publish)
    expect(shiftTerms(w, 'C01', false).fee).toBe(0)
    advanceTo(w, DAY)
    const offer = shiftTerms(w, 'C01', false)
    expect(offer).toMatchObject({ kind: 'support', fee: 2300 })
    expect(shift(w).income).toBe(offer.fee)
    expect(shiftTerms(w, 'C01', false).fee).toBe(0)
    act(w, publish)
    expect(shiftTerms(w, 'C01', false).fee).toBe(0)
    advanceTo(w, 2 * DAY)
    expect(shiftTerms(w, 'C01', false).fee).toBeGreaterThan(offer.fee)
    expect(w.community.clients.C01.trust).toBe(4)
    const state = deserialize(serialize(w))
    expect(shiftTerms(state, 'C01', false)).toEqual(shiftTerms(w, 'C01', false))
  })
  it('keeps operating statements consistent when a business expands and creates traffic for its neighbors', () => {
    const w = createWorld(202)
    repair(w)
    shift(w)
    act(w, publish)
    expect(extraDemand(w, 'theater')).toBe(0)
    fixSorter(w)
    for (let date = 2; date <= 8; date++) {
      const quote = projection(w, 'C01', 'cloud', 0, date, 1)
      advanceTo(w, DAY * (date - 1))
      expect(w.studio.apps.C01.license!.last).toBe(quote.net)
    }
    expect(w.community.clients.C01.sales).toBeGreaterThanOrEqual(30)
    expect(w.community.firstRoute).toBe(true)
    expect(w.community.letters.filter((l) => l.from === 'sort')).toHaveLength(1)
    expect(extraDemand(w, 'C01')).toBe(2)
    expect(extraDemand(w, 'theater')).toBe(1)
    expect(traffic(w, 'theater', 10, 1).total).toBe(19)
    expect(deserialize(serialize(w)).community).toEqual(w.community)
  })
  it('keeps the dispatch quote through midnight and a reload, then pays it once', () => {
    const w = createWorld(21)
    repair(w)
    shift(w)
    act(w, publish)
    advanceTo(w, 2 * DAY - 60)
    const quote = shiftTerms(w, 'C01', false)
    expect(quote.kind).toBe('support')
    act(w, { type: 'openShift', rig: 'notebook', shop: 'C01', busy: false, agent: null })
    advanceTo(w, 2 * DAY)
    const resumed = deserialize(serialize(w))
    while (resumed.studio.active) act(resumed, { type: 'advance', minutes: 'next' })
    expect(resumed.studio.apps.C01.report?.income).toBe(quote.fee)
    expect(resumed.community.clients.C01.covered).toBe(1)
    expect(shiftTerms(resumed, 'C01', false)).toMatchObject({ kind: 'retry', fee: 0 })
  })
  it('shares one device power charge between hosted warehouses and checkouts and recovers after overload', () => {
    const w = createWorld(33)
    repair(w)
    shift(w)
    fixSorter(w)
    act(w, { type: 'buy', item: 'ram' })
    act(w, { type: 'warehouse', shop: 'sort', action: 'publish', host: 'notebook', gear: [] })
    act(w, { type: 'license', shop: 'C01', host: 'notebook', lanes: 1 })
    const plan = projection(w, 'C01', 'notebook', 1, 2, 1)
    expect(plan.gross).toBe(6 * 60)
    advanceTo(w, DAY)
    expect(w.ledger.filter((e) => e.label.includes('hosting power'))).toHaveLength(1)
    expect(w.community.clients.C01.trust).toBe(0)
    expect(shiftTerms(w, 'C01', false).reason).toContain('7 missed requests')
    act(w, publish)
    advanceTo(w, 2 * DAY)
    expect(w.community.clients.C01.trust).toBe(1)
    expect(w.studio.spotlight?.bonus).toBeLessThanOrEqual(2400)
    expect(deserialize(serialize(w)).community).toEqual(w.community)
  })
  it('keeps a way out of debt with the notebook fully reserved and makes subscriptions cancellable', () => {
    const w = createWorld()
    repair(w)
    shift(w)
    act(w, { type: 'license', shop: 'C01', host: 'notebook' })
    const cash = w.cash
    act(w, { type: 'plan', agent: 'pro' })
    act(w, { type: 'plan', agent: 'pro' })
    expect(w.cash).toBe(cash - 1200)
    w.cash = -2000
    act(w, { type: 'gig' })
    act(w, { type: 'advance', minutes: 'next' })
    expect(w.cash).toBe(1000)
    expect(applyCommand(w, { type: 'gig' }).ok).toBe(false)
    advanceTo(w, DAY)
    act(w, { type: 'gig' })
  })
  it('allows solo QA through Data or a deeper paid review, without changing real shifts or income', () => {
    const w = createWorld()
    const review = { type: 'reviewDraft', shop: 'C01' } as const
    expect(applyCommand(w, review).ok).toBe(false)
    expect(applyCommand(w, { ...review, regularOnly: true }).ok).toBe(false)
    act(w, { type: 'plan', agent: 'review' })
    act(w, review)
    const bad = deserialize(serialize(w)).community.test!
    expect(bad.problem?.detail).toContain('Expected $8')
    expect(bad.problem?.before.stock).toBe(13)
    repair(w)
    act(w, review)
    expect(w.community.test).toMatchObject({ checked: 39, regularOnly: false })
    expect(w.credits.review).toBe(4)
    expect(applyCommand(w, review).ok).toBe(false)
    expect(w.studio.reviews).toHaveLength(0)
    expect(w.minute).toBe(540)
    expect(w.cash).toBe(17300)
    shift(w)
    act(w, { type: 'study', skill: 'Data' })
    act(w, { type: 'advance', minutes: 'next' })
    act(w, { ...review, regularOnly: true })
    expect(w.community.test).toMatchObject({ checked: 13, regularOnly: true })
    expect(w.credits.review).toBe(4)
  })
})

describe('Riverside across market days', () => {
  it('opens a second counter through ordinary sales and offers optional cover without duplicating support', () => {
    let w = createWorld(202)
    repair(w)
    shift(w)
    act(w, { type: 'buy', item: 'ram' })
    shift(w, true)
    act(w, publish)
    fixSorter(w)
    advanceTo(w, DAY * 13)
    expect(w.awards).toContain('branch2')
    expect(w.history.filter((h) => h.title.includes('market counter'))).toHaveLength(1)
    expect(traffic(w, 'C01', 15, 1).peak).toBeGreaterThan(traffic(w, 'C01', 14, 1).peak)
    expect(shiftTerms(w, 'C01', true)).toMatchObject({ kind: 'harbor', fee: 7500 })
    act(w, { type: 'openShift', rig: 'notebook', shop: 'C01', busy: true, agent: null })
    act(w, { type: 'advance', minutes: 'next' })
    w = deserialize(serialize(w))
    while (w.studio.active) act(w, { type: 'advance', minutes: 'next' })
    const app = w.studio.apps.C01
    expect(app.report).toMatchObject({ stars: 5, income: 7500 })
    expect(app.receipts.some((r) => r.input.name.startsWith('Harbor'))).toBe(true)
    expect(app.receipts.some((r) => r.input.name.startsWith('Maple'))).toBe(true)
    expect(shiftTerms(w, 'C01', false).fee).toBe(0)
    expect(shiftTerms(w, 'C01', true).fee).toBe(0)
    advanceTo(w, DAY * 19)
    expect(shiftTerms(w, 'C01', true).kind).toBe('harbor')
    expect(w.community.clients.C01.covered).toBe(1)
  })

  it('spaces out unhappy accounts and rotates market tenders after passing', () => {
    const w = createWorld(15)
    repair(w)
    shift(w)
    const seen = new Map<string, number>()
    let lastTender = ''
    let tenders = 0
    for (let date = 2; date <= 31; date++) {
      for (const account of w.rival.accounts) account.satisfaction = 1
      advanceTo(w, (date - 1) * DAY)
      for (const bid of [...w.rival.bids]) {
        if (bid.takeover) {
          expect(date - (seen.get(bid.client) ?? -12)).toBeGreaterThanOrEqual(12)
          seen.set(bid.client, date)
        } else {
          expect(date % 3).toBe(0)
          expect(bid.client).not.toBe(lastTender)
          lastTender = bid.client
          tenders++
        }
        act(w, { type: 'passBid', id: bid.id })
      }
    }
    expect(tenders).toBe(10)
    expect(seen.size).toBeGreaterThan(1)
    expect(w.rival.won).toBe(15)
    expect(deserialize(serialize(w)).rival).toEqual(w.rival)
  })

  it('respects the bid price, pays once per shift and misses a deadline crossed at midnight', () => {
    const w = createWorld(75)
    repair(w)
    shift(w)
    w.rival.accounts[0].satisfaction = 1
    advanceTo(w, DAY)
    const bid = w.rival.bids[0]
    act(w, { type: 'bid', id: bid.id, discount: 15 })
    const contract = w.rival.awarded[0]
    expect(contract.payout).toBe(bid.baseFee * 0.85)
    // Before this change a save could contain several awards targeting one app.
    w.rival.awarded.push({ ...contract, id: 'other', client: 'Another bakery', takeover: false })
    const cash = w.cash
    const income = w.income
    expect(shift(w)).toMatchObject({ bid: contract.payout, income: contract.payout })
    expect(w.income - income).toBe(contract.payout)
    expect(w.cash - cash).toBe(contract.payout)
    expect(deserialize(serialize(w)).studio.reviews[0].bid).toBe(contract.payout)
    expect(w.rival.awarded).toHaveLength(1)
    advanceTo(w, contract.dueDay * DAY - 6 * 32)
    shift(w)
    expect(w.rival.awarded).toHaveLength(0)
    expect(w.rival.lost).toBe(1)
    expect(w.history.some((e) => e.title.includes('Missed Another bakery'))).toBe(true)
  })

  it('includes the contract in the warehouse report and the company books once', () => {
    const w = createWorld(42)
    w.rival.awarded.push({
      id: 'dock', title: 'Local deliveries', target: 'sort', client: 'South Pier Marine',
      payout: 16500, dueDay: 4,
    })
    const cash = w.cash
    fixSorter(w)
    const report = deserialize(serialize(w)).freight.sites.sort.result!
    expect(report.bid).toBe(16500)
    expect(w.cash - cash).toBe(report.fee + report.bonus + report.bid! - report.cost)
    expect(w.income).toBe(report.fee + report.bonus + report.bid!)
  })

  it('plans hosting without side effects and moves only the installed release', () => {
    const w = createWorld(241)
    repair(w)
    shift(w)
    act(w, publish)
    const app = w.studio.apps.C01
    const installed = app.license!.program
    app.accepted = { ...installed, fn: [{ id: 8, op: 'log', value: 'price' }] }
    act(w, {
      type: 'ops',
      action: 'save',
      program: { order: [{ id: 1, op: 'ops', action: 'packOwned' }], return: [] },
    })
    const before = serialize(w)
    act(w, { type: 'ops', action: 'dryRun' })
    expect(serialize(w)).toBe(before)
    act(w, { type: 'ops', action: 'runNow' })
    expect(app.license!.host).toBe('notebook')
    expect(app.license!.program).toEqual(installed)
    expect(app.license!.program).not.toEqual(app.accepted)
    expect(w.ops.lastRun!.moves?.join(' ')).toContain('no space')
    expect(deserialize(serialize(w)).ops).toEqual(w.ops)
    w.ops.lastRun!.trace[0].id = NaN
    expect(() => deserialize(serialize(w))).toThrow()
  })
})
