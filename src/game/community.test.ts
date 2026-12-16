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
