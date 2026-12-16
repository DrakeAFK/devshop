import { expect, it } from 'vitest'
import { executeBlocks, flatten, rearrange, starter, validProgram, type Program, type Ticket } from './blocks'
import { DAY } from './content'
import { deserialize, serialize } from './save'
import {
  estimate,
  forecast,
  hosting,
  interval,
  isPatched,
  royaltyTarget,
  projection,
  serve,
  checkoutShops,
  unlocked,
  type Shop,
} from './studio'
import { slotFree, usage } from './systems'
import { advanceTo, applyCommand, createWorld, nextEvent } from './world'
import type { Command, World } from './types'

function act(w: World, c: Command) {
  const result = applyCommand(w, c)
  expect(result.ok, result.message).toBe(true)
}
const till = { stock: 3, memory: 0 }
const order: Ticket = { name: 'June', event: 'order', quantity: 2, price: 4, paid: 0 }

// Player-built examples. The game checks side effects rather than matching these stacks.
function build(shop: Shop): Program {
  const program = starter()
  const branch = program.order[0]
  if (branch.op !== 'if') throw Error('Expected a conditional')
  branch.compare = '≥'
  branch.right = 'quantity'
  branch.yes = [
    { id: 2, op: 'math', target: 'stock', operator: '−', value: 'quantity' },
    { id: 6, op: 'repeat', times: 'quantity', yes: [{ id: 3, op: 'charge', value: 'price' }] },
    { id: 4, op: 'reply', decision: 'accept' },
  ]
  if (shop === 'C01') return program
  program.return = [
    { id: 7, op: 'math', target: 'stock', operator: '+', value: 'quantity' },
    { id: 8, op: 'reply', decision: 'returned' },
  ]
  if (shop === 'C05') {
    branch.yes.splice(
      1,
      1,
      { id: 9, op: 'math', target: 'total', operator: '=', value: 'price' },
      {
        id: 10,
        op: 'if',
        left: 'quantity',
        compare: '≥',
        right: 4,
        yes: [{ id: 11, op: 'math', target: 'total', operator: '−', value: 3 }],
        no: [],
      },
      { id: 12, op: 'math', target: 'total', operator: '×', value: 'quantity' },
      { id: 3, op: 'charge', value: 'total' },
    )
    program.return.splice(1, 0, { id: 13, op: 'refund', value: 'paid' })
  }
  return program
}
function open(w: World, shop: Shop) {
  act(w, { type: 'script', shop, program: build(shop) })
  act(w, { type: 'openShift', shop, busy: false, rig: shop === 'C01' ? 'notebook' : 'cloud', agent: null })
}
function finish(w: World) {
  while (w.studio.active) act(w, { type: 'advance', minutes: 'next' })
}

it('moves, duplicates and deletes nested stacks without cycles or shared ids', () => {
  const p = starter()
  const here = { parent: 1, branch: 'yes', at: 1 } as const
  expect(rearrange(p, 'order', 1, here)).toBeNull()
  const q = rearrange(p, 'order', 'repeat', here)!
  const r = rearrange(q, 'order', 3, { parent: 8, branch: 'yes', at: 0 })!
  const clone = rearrange(r, 'order', 8, here, true)!
  expect(flatten(clone.order)).toHaveLength(10)
  expect(validProgram(clone)).toBe(true)
  expect(rearrange(clone, 'order', 9, null)).toEqual(r)
  expect(p).toEqual(starter())
})

it('rolls back bad sales, traces real variable changes and accepts different correct strategies', () => {
  const bad = serve('C01', starter(), till, order)
  expect(bad.detail).toContain('Expected $8')
  expect(bad.after).toEqual(till)
  expect(bad.run.trace[1].stock).toBe(1)
  expect(bad.run.trace.at(-1)).toMatchObject({ total: 8, payment: 4 })
  const good = serve('C01', build('C01'), till, order)
  expect(good.issue).toBe('')
  expect(good.after.stock).toBe(1)
  expect(good.run.trace.filter((f) => f.id === 3).map((f) => f.payment)).toEqual([4, 8])
  expect(serve('C01', build('C01'), good.after, order).run.decision).toBe('decline')
  expect(serve('C01', build('C05'), till, order).issue).toBe('')
  expect(till.stock).toBe(3)
})

it('bounds nested loops and rejects division by zero without breaking the counter', () => {
  const p: Program = {
    return: [],
    order: [
      {
        op: 'repeat',
        id: 1,
        times: 32,
        yes: [{ op: 'repeat', id: 2, times: 32, yes: [{ op: 'log', id: 3, value: 'stock' }] }],
      },
    ],
  }
  const run = executeBlocks(p, order, till)
  expect(run.trace).toHaveLength(128)
  expect(run.error).toContain('timed out')
  p.order = [{ id: 1, op: 'math', target: 'memory', operator: '÷', value: 0 }]
  expect(serve('C01', p, till, order).issue).toContain('zero')
})

it('resumes a paid shift, saves a live fix and preserves the missed receipt and single payout', () => {
  const w = createWorld()
  expect(unlocked(w, 'C04')).toBe(true)
  expect(unlocked(w, 'inbox')).toBe(true)
  expect(unlocked(w, 'C05')).toBe(false)
  act(w, { type: 'openShift', rig: 'notebook', shop: 'C01', busy: false, agent: null })
  expect(nextEvent(w)).toBe(w.minute + interval)
  advanceTo(w, nextEvent(w))
  expect(w.studio.active?.records.map((r) => r.status)).toEqual(['ok', 'missed'])
  act(w, { type: 'script', shop: 'C01', program: build('C01') })
  expect(w.speed).toBe(0)
  expect(isPatched(w)).toBe(true)
  act(w, { type: 'patchShift', shop: 'C01' })
  const restored = deserialize(serialize(w))
  expect(restored.speed).toBe(0)
  finish(restored)
  advanceTo(w, w.minute + 5 * interval)
  expect(restored).toEqual(w)
  expect(w.studio.apps.C01.report).toMatchObject({ served: 12, count: 13, stars: 4 })
  expect(unlocked(w, 'C04')).toBe(true)
  expect(w.cash).toBe(18000 + w.income)
  expect(w.rep).toBe(1)
  expect(w.studio.apps.C01.receipts[1].status).toBe('missed')
})

it('makes capacity, paid rental and agent coverage compete with local work and credits', () => {
  const w = createWorld()
  open(w, 'C01')
  finish(w)
  act(w, { type: 'script', shop: 'C04', program: build('C04') })
  const shift = { type: 'openShift', shop: 'C04', rig: 'notebook', busy: false, agent: null } as const
  const solo = deserialize(serialize(w))
  act(solo, shift)
  finish(solo)
  expect(solo.studio.apps.C04.best).toBeLessThan(4)
  const forecastPay = estimate(w, 'C04', false, 'notebook', 'free')
  expect(forecastPay).toMatchObject({ stars: 4, assisted: 4, missed: 3 })
  act(w, { ...shift, agent: 'free' })
  expect(slotFree(w, 'free')).toBe(false)
  expect(usage(w, 'notebook').ram).toBe(4)
  expect(applyCommand(w, { type: 'study', skill: 'Web' }).ok).toBe(false)
  finish(w)
  expect(w.studio.apps.C04.report?.assisted).toBe(4)
  expect(w.studio.apps.C04.report?.income).toBe(forecastPay.net)
  expect(w.credits.free).toBe(4)
  expect(slotFree(w, 'free')).toBe(true)
  expect(w.studio.apps.C04.best).toBe(4)
  const cloud = deserialize(serialize(w))
  act(cloud, { ...shift, rig: 'cloud' })
  expect(cloud.cash).toBe(w.cash - 3000)
  finish(cloud)
  expect(cloud.studio.apps.C04.best).toBe(5)
  act(w, { type: 'buy', item: 'ram' })
  act(w, shift)
  expect(applyCommand(w, { type: 'sell', item: 'ram' }).ok).toBe(false)
  finish(w)
  expect(w.studio.apps.C04.best).toBe(5)
  expect(hosting(w, 'notebook', 10).lanes).toBe(6)
})

it('settles the licensed snapshot on normal and market days, shares hardware and releases it', () => {
  const w = createWorld()
  open(w, 'C01')
  finish(w)
  const app = w.studio.apps.C01
  act(w, { type: 'license', shop: 'C01', host: 'client' })
  act(w, { type: 'script', shop: 'C01', program: starter() })
  advanceTo(w, DAY)
  expect(app.license?.last).toBe(455)
  act(w, { type: 'license', shop: 'C01', host: 'notebook' })
  expect(hosting(w, 'notebook', 3).lanes).toBe(0)
  const cash = w.cash
  advanceTo(w, DAY * 2)
  expect(app.license?.last).toBe(1020)
  expect(w.cash).toBe(cash + 1020 - 100)
  expect(app.license?.receipts.filter((r) => r.status === 'missed')).toHaveLength(9)
  expect(app.license?.receipts.some((r) => r.input.price === 6)).toBe(true)
  expect(deserialize(serialize(w))).toEqual(w)
  act(w, { type: 'license', shop: 'C01', host: null })
  expect(usage(w, 'notebook').ram).toBe(1)
})

it('runs the three shops through refunds and premium prices to reach the independent studio goal once', () => {
  const w = createWorld()
  for (const shop of checkoutShops) {
    open(w, shop)
    finish(w)
    const app = w.studio.apps[shop]
    expect(app.report).toMatchObject({ stars: 5, served: forecast(shop, false).total })
    if (shop === 'C05')
      expect(app.receipts.some((r) => r.amount < 0 && r.amount === -r.input.paid)).toBe(true)
  }
  act(w, { type: 'openShift', shop: 'C05', rig: 'cloud', busy: true, agent: null })
  finish(w)
  expect(w.studio.apps.C05.busyBest).toBe(5)
  // A single set of deliveries no longer finances two machines.
  expect(applyCommand(w, { type: 'buy', item: 'workstation' }).ok).toBe(false)
  w.cash = 180000
  act(w, { type: 'buy', item: 'workstation' })
  act(w, { type: 'buy', item: 'desktop' })
  act(w, { type: 'license', shop: 'C05', host: 'workstation' })
  act(w, { type: 'license', shop: 'C04', host: 'desktop' })
  act(w, { type: 'license', shop: 'C01', host: 'client' })
  const rep = w.rep
  advanceTo(w, DAY)
  expect(w.studio.bestDay).toBeLessThan(royaltyTarget)
  advanceTo(w, DAY * 2)
  expect(w.studio.lastDay).toBe(18670)
  expect(w.studio.bestDay).toBeGreaterThanOrEqual(royaltyTarget)
  expect(w.rep).toBe(rep + 2)
  advanceTo(w, DAY * 5)
  expect(w.rep).toBe(rep + 2)
})

it('round-trips saves and rejects corrupt block programs', () => {
  const w = createWorld()
  w.cash = 233300
  const current = deserialize(serialize(w))
  expect(current.cash).toBe(w.cash)
  expect(current.studio.apps.C01.draft).toEqual(starter())
  current.studio.apps.C01.draft.order.push({ id: 1, op: 'charge', value: 12 })
  expect(() => deserialize(serialize(current))).toThrow()
})

it('pays regular and rush shifts separately, restores earlier totals and requires explicit hosting', () => {
  const w = createWorld()
  open(w, 'C01')
  finish(w)
  expect(w.cash).toBe(27500)
  const app = w.studio.apps.C01
  expect(app.accepted).toEqual(build('C01'))
  expect(app.license).toBeUndefined()
  act(w, { type: 'openShift', shop: 'C01', rig: 'cloud', busy: true, agent: null })
  expect(w.cash).toBe(24500)
  finish(w)
  expect(w.cash).toBe(29300)
  expect([app.regularNet, app.rushNet]).toEqual([9500, 1800])
  const off = deserialize(serialize(w))
  advanceTo(off, DAY)
  expect(off.cash).toBe(29300)
  act(w, { type: 'license', shop: 'C01', host: 'client' })
  const old = deserialize(serialize(w))
  expect(old.cash).toBe(w.cash)
  expect(old.studio.apps.C01).toMatchObject({
    regularNet: 9500,
    rushNet: 1800,
    license: { host: 'client' },
    accepted: build('C01'),
  })
  advanceTo(old, DAY)
  expect(old.cash).toBe(29755)
})

it('reuses nested blocks between projects with independent ids and snapshots', () => {
  const w = createWorld()
  const program = build('C01')
  const branch = program.order[0]
  if (branch.op !== 'if') throw Error()
  act(w, { type: 'storeBlocks', name: 'Bill', shop: 'C01', blocks: [branch.yes[1]] })
  const saved = deserialize(serialize(w)).studio.modules[0]
  const draft = build('C04')
  const newDraft = rearrange(draft, 'return', saved.blocks, { parent: 0, branch: 'yes', at: 1 })!
  expect(validProgram(newDraft)).toBe(true)
  expect(flatten(newDraft.return).map((b) => b.op)).toEqual(['math', 'repeat', 'charge', 'reply'])
  expect(newDraft.return[1].id).not.toEqual(saved.blocks[0].id)
  act(w, { type: 'forgetBlocks', name: 'Bill', shop: 'C01' })
  expect(w.studio.modules).toHaveLength(0)
  expect(newDraft.return[1].op).toBe('repeat')
  expect(draft.return).toHaveLength(2)
})

it('lets a returning client move to reserved hardware for a surge and an agent protect the next payout', () => {
  const w = createWorld()
  open(w, 'C01')
  finish(w)
  act(w, { type: 'license', host: 'client', shop: 'C01' })
  advanceTo(w, DAY * 2)
  expect(w.studio.spotlight?.due).toBe(4)
  w.cash = 60000
  act(w, { type: 'buy', item: 'desktop' })
  act(w, { type: 'license', host: 'desktop', shop: 'C01', lanes: 9 })
  expect(hosting(w, 'desktop', 12).lanes).toBe(3)
  const start = w.cash
  const bonus = w.studio.spotlight!.bonus
  advanceTo(w, DAY * 3)
  expect(w.cash).toBe(start + bonus + 39 * 120 - 100)
  expect(w.studio.spotlight?.maintenance).toBe(true)
  const missed = deserialize(serialize(w))
  const forecast = projection(missed, 'C01', 'desktop', 9, 5, 1)
  expect(forecast.bonus).toBe(0)
  advanceTo(missed, DAY * 4)
  expect(missed.studio.apps.C01.license?.last).toBe(forecast.net)
  expect(missed.studio.apps.C01.license?.receipts.some((r) => r.status === 'missed')).toBe(true)
  const maintenance = { type: 'maintenance', shop: 'C01', agent: 'free' } as const
  act(w, maintenance)
  expect(w.credits.free).toBe(4)
  expect(applyCommand(w, maintenance).ok).toBe(false)
  const covered = deserialize(serialize(w))
  advanceTo(covered, DAY * 4)
  expect(covered.cash - missed.cash).toBe(w.studio.spotlight!.bonus + forecast.waves[2] * 120)
  act(covered, { type: 'license', host: 'cloud', shop: 'C01' })
  expect(hosting(covered, 'desktop', 12).lanes).toBe(12)
  const cash = covered.cash
  const forecastDaySix = projection(covered, 'C01', 'cloud', 6, 6, 1)
  advanceTo(covered, DAY * 5)
  expect(covered.cash - cash).toBe(forecastDaySix.total * 120 - forecastDaySix.peak * 250)
  act(covered, { type: 'license', host: 'client', shop: 'C01' })
  expect(covered.studio.apps.C01.license?.host).toBe('client')
})

it('automates backup coverage only for managed clients and releases the assignment on cancellation', () => {
  const w = createWorld()
  open(w, 'C01')
  finish(w)
  act(w, { type: 'license', shop: 'C01', host: 'cloud' })
  act(w, { type: 'plan', agent: 'pro' })
  act(w, { type: 'onCall', agent: 'pro' })
  advanceTo(w, 3 * DAY)
  expect(w.studio.spotlight?.covered).toBe('pro')
  expect(w.credits.pro).toBe(32)
  expect(projection(w, 'C01', 'cloud', 3, 5, 1).bonus).toBeGreaterThan(0)
  act(w, { type: 'plan', agent: 'pro' })
  expect(w.studio.onCall).toBeUndefined()
  expect(deserialize(serialize(w))).toEqual(w)
})

it('requires both rental scripts before charging and never solicits changes for the one-off theater job', () => {
  const w = createWorld(54)
  open(w, 'C01')
  finish(w)
  const start = { type: 'openShift', rig: 'cloud', agent: null, busy: false } as const
  act(w, { type: 'script', shop: 'C04', program: build('C01') })
  const cash = w.cash
  expect(applyCommand(w, { ...start, shop: 'C04' }).message).toContain('second script')
  expect(w.cash).toBe(cash)
  const theater = build('C01')
  const branch = theater.order[0]
  if (branch.op !== 'if') throw Error()
  branch.yes.splice(-1, 0, { id: 7, op: 'charge', value: 2 })
  act(w, { type: 'script', shop: 'theater', program: theater })
  act(w, { ...start, shop: 'theater' })
  finish(w)
  expect(w.studio.apps.theater.report?.stars).toBe(5)
  act(w, { type: 'license', shop: 'theater', host: 'client' })
  advanceTo(w, 28 * DAY)
  expect(w.studio.apps.theater.license?.days).toBe(28)
  expect(w.studio.apps.theater.offer).toBeUndefined()
  expect(w.studio.apps.C01.offer).toBeUndefined()
})

it('stages work over time, holds started offers and lets the player pass without losing a client', () => {
  const w = createWorld(37)
  for (const shop of checkoutShops) {
    open(w, shop)
    finish(w)
    act(w, { type: 'license', shop, host: 'client' })
  }
  const pending = () => checkoutShops.filter((s) => w.studio.apps[s].offer)
  advanceTo(w, DAY)
  expect(pending().length).toBeLessThanOrEqual(1)
  advanceTo(w, DAY * 8)
  expect(pending()).toHaveLength(2)
  const [shop, other] = pending()
  const first = w.studio.apps[shop].offer
  act(w, { type: 'updateJob', shop })
  act(w, { type: 'updateJob', shop })
  expect(applyCommand(w, { type: 'passJob', shop }).ok).toBe(false)
  act(w, { type: 'passJob', shop: other })
  advanceTo(w, DAY * 11)
  expect(w.studio.apps[other].offer).toBeUndefined()
  expect(w.studio.apps[other].license?.days).toBe(11)
  expect(deserialize(serialize(w)).studio.apps[shop].offer).toEqual(first)
})

// Solve each request with the same blocks that are available in Studio.
function revise(shop: Shop, p: import('./expansion').Policy) {
  const program = build(shop)
  const branch = program.order[0]
  if (branch.op !== 'if') throw Error()
  const sale = branch.yes
  const n = p.threshold!,
    amount = p.amount!
  if (p.limit)
    program.order.unshift({
      op: 'if',
      id: 20,
      left: 'quantity',
      compare: '>',
      right: p.limit,
      yes: [{ op: 'reply', decision: 'decline', id: 21 }],
      no: [],
    })
  if (p.rate === 'family' || p.rate === 'packing' || p.rate === 'freight') {
    const discount = p.rate === 'family'
    sale.splice(-1, 0, {
      id: 22,
      op: 'if',
      left: 'quantity',
      compare: discount ? '≥' : '<',
      right: n,
      yes: [{ op: discount ? 'refund' : 'charge', value: amount, id: 23 }],
      no: [],
    })
  }
  if (p.rate === 'loyalty') {
    sale.splice(
      -1,
      0,
      { id: 22, op: 'math', target: 'memory', operator: '+', value: 1 },
      {
        id: 23,
        op: 'if',
        left: 'memory',
        compare: '=',
        right: n,
        yes: [
          { op: 'refund', value: amount, id: 24 },
          { id: 25, op: 'math', target: 'memory', operator: '=', value: 0 },
        ],
        no: [],
      },
    )
  }
  if (p.rate === 'pallet')
    sale.splice(-1, 0, {
      id: 22,
      op: 'if',
      left: 'quantity',
      compare: '>',
      right: n,
      yes: [
        { op: 'math', id: 23, target: 'total', operator: '=', value: 'quantity' },
        { op: 'math', id: 24, target: 'total', operator: '−', value: n },
        { id: 25, op: 'repeat', times: 'total', yes: [{ op: 'charge', value: amount, id: 26 }] },
      ],
      no: [],
    })
  if (p.rate === 'restock')
    program.return.splice(-1, 0, {
      op: 'repeat',
      id: 22,
      times: 'quantity',
      yes: [{ op: 'charge', value: amount, id: 23 }],
    })
  if (shop === 'C04') {
    for (const [list, op, id] of [
      [sale, 'charge', 22],
      [program.return, 'refund', 25],
    ] as const) {
      const pay = { op, id, value: amount }
      const each = { op: 'repeat', id: id + 1, times: 'quantity', yes: [pay] } as const
      if (p.rate === 'groupBond') list.splice(-1, 0, pay)
      else if (p.rate === 'locks') list.splice(-1, 0, { ...each, yes: [pay] })
      else
        list.splice(-1, 0, {
          op: 'if',
          left: 'quantity',
          compare: '≥',
          right: n,
          yes: [{ ...each, yes: [pay] }],
          no: [],
          id: id + 2,
        })
    }
  }
  return program
}

it.each(checkoutShops)('keeps %s revisable past v10 and bills only the installed release', (shop) => {
  let w = createWorld(12)
  w.cash = 250000
  expect(applyCommand(w, { type: 'buy', item: 'rack' }).ok).toBe(false)
  w.cash = 450000
  for (const s of checkoutShops) {
    open(w, s)
    finish(w)
    if (s === shop) break
  }
  act(w, { type: 'license', shop, host: 'client' })
  const shift = { type: 'openShift', shop, rig: 'cloud', agent: null, busy: false } as const
  const rates = new Set()
  for (let revision = 2; revision <= 12; revision++) {
    const before = w.studio.apps[shop]
    for (let i = 0; i < 12 && !before.offer; i++) act(w, { type: 'advance', minutes: 'next' })
    const offer = before.offer!
    expect(offer?.policy.revision).toBe(revision)
    rates.add(offer.policy.rate)
    act(w, { type: 'script', shop, program: starter() })
    act(w, { type: 'updateJob', shop })
    expect(before.draft).toEqual(before.accepted)
    act(w, { type: 'updateJob', shop })
    expect(before.draft).toEqual(starter())
    act(w, { type: 'updateJob', shop })
    act(w, shift)
    finish(w)
    expect(before.report?.stars, JSON.stringify(offer)).toBeLessThan(4)
    expect(before.report?.bonus).toBe(0)
    act(w, { type: 'script', shop, program: revise(shop, offer.policy) })
    act(w, shift)
    act(w, { type: 'advance', minutes: 'next' })
    w = deserialize(serialize(w))
    finish(w)
    const app = w.studio.apps[shop]
    expect(app.report, app.report?.comment).toMatchObject({ stars: 5, update: true, bonus: offer.bonus })
    expect(app.license?.policy.revision).toBe(revision - 1)
    expect(app.offer).toBeUndefined()
    act(w, { type: 'license', shop, host: 'cloud' })
    expect(app.license?.policy).toEqual(offer.policy)
    act(w, { ...shift, busy: true })
    finish(w)
    expect(app.report).toMatchObject({ stars: 5, bonus: 0 })
    if (revision === 3) act(w, { type: 'buy', item: 'rack' })
  }
  expect(rates.size).toBeGreaterThanOrEqual(2)
})

it('uses client equipment on a callout and awards a study bonus once', () => {
  const w = createWorld()
  act(w, { type: 'gig' })
  expect(usage(w, 'notebook').slots).toBe(0)
  expect(applyCommand(w, { type: 'study', skill: 'Web' }).ok).toBe(false)
  act(w, { type: 'advance', minutes: 'next' })
  expect(w.cash).toBe(21000)
  expect(applyCommand(w, { type: 'gig' }).ok).toBe(false)
  act(w, { type: 'study', skill: 'Web' })
  act(w, { type: 'advance', minutes: 'next' })
  expect(w.skills.Web).toBe(20)
  expect(applyCommand(w, { type: 'study', skill: 'Web' }).ok).toBe(false)
})

it('keeps quiet clients quiet and responds to demand on the same calendar', () => {
  const quiet = createWorld(37)
  open(quiet, 'C01')
  finish(quiet)
  open(quiet, 'C04')
  finish(quiet)
  act(quiet, { type: 'license', shop: 'C04', host: 'notebook', lanes: 1 })
  const busy = deserialize(serialize(quiet))
  act(busy, { type: 'license', shop: 'C04', host: 'client' })
  advanceTo(quiet, 8 * DAY)
  advanceTo(busy, 8 * DAY)
  expect(quiet.studio.apps.C04.offer).toBeUndefined()
  expect(busy.studio.apps.C04.offer?.policy.rate).toBe('locks')
  expect(busy.studio.apps.C04.offer?.reason).toMatch(/groups brought bikes back/)
  expect(deserialize(serialize(busy)).studio.apps.C04.offer).toEqual(busy.studio.apps.C04.offer)
})

it('rejects first-build exports and keeps the current draft and pending offer on a reload', () => {
  const w = createWorld(20)
  open(w, 'C01')
  finish(w)
  act(w, { type: 'license', shop: 'C01', host: 'client' })
  advanceTo(w, DAY)
  const app = w.studio.apps.C01
  expect(app.offer?.policy).toMatchObject({ revision: 2, rate: 'family' })
  expect(() => deserialize(serialize({ ...w, schema: 1 } as unknown as World))).toThrow(/incompatible/)
  expect(deserialize(serialize(w)).studio.apps.C01).toEqual(app)
  app.offer!.policy.revision = 7
  expect(() => deserialize(serialize(w))).toThrow(/incompatible/)
})
