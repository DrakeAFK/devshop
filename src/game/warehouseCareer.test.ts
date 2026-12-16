import { it, expect } from 'vitest'
import { rearrange, validProgram, type Program } from './blocks'
import { DAY } from './content'
import { serialize, deserialize } from './save'
import { usage } from './systems'
import { advanceTo, applyCommand, createWorld } from './world'
import type { Command, World } from './types'
import {
  benchmark,
  excellence,
  gearPrices,
  manifest,
  nightQuote,
  quote,
  warehouseOffer,
} from './warehouseCareer'
import { fees, warehouseStarter, westbridge } from './warehouseCatalog'

const start = {
  type: 'warehouse',
  shop: 'sort',
  action: 'start',
  rig: 'notebook',
  gear: [],
  agent: null,
} satisfies Command
const finish = { type: 'advance', minutes: 180, finishLine: true } satisfies Command
const repaired = warehouseStarter('express')
const balanced: Program = {
  order: [
    {
      op: 'if',
      id: 1,
      left: 'weight',
      compare: '≤',
      right: 10,
      also: { join: 'and', left: 'queueA', compare: '≤', right: 'queueB' },
      yes: [{ op: 'route', id: 2, route: 'A' }],
      no: [],
    },
    {
      op: 'if',
      id: 3,
      left: 'openB',
      compare: '=',
      right: 1,
      yes: [{ op: 'route', id: 4, route: 'B' }],
      no: [{ op: 'route', id: 5, route: 'C' }],
    },
  ],
  return: [{ op: 'math', id: 6, target: '$tally', operator: '+', value: 1 }],
  interval: 5,
}
function act(w: World, c: Command) {
  const result = applyCommand(w, c)
  expect(result.ok, result.message).toBe(true)
}

it('stops at a real jam, persists in-flight packages and rewards a clean improvement exactly once', () => {
  let w = createWorld(42)
  act(w, start)
  expect(usage(w, 'notebook').ram).toBe(4)
  expect(applyCommand(w, { type: 'openShift', shop: 'C01', busy: false, rig: 'cloud', agent: null }).ok).toBe(
    false,
  )
  act(w, { type: 'advance', minutes: 60 })
  const jam = w.freight.active!.floor
  expect(jam.jam).toBe(true)
  expect(jam.tick).toBeLessThan(60)
  w = deserialize(serialize(w))
  expect(w.speed).toBe(0)
  expect(w.freight.active!.floor).toEqual(jam)
  act(w, { type: 'script', shop: 'sort', program: repaired })
  expect(w.freight.active!.program).toEqual(warehouseStarter('sort'))
  act(w, { type: 'warehouse', shop: 'sort', action: 'patch' })
  act(w, { type: 'warehouse', shop: 'sort', action: 'clear' })
  act(w, finish)
  const site = w.freight.sites.sort
  expect(site.result).toMatchObject({ patches: 1, fee: fees.sort, bonus: 0, score: { stars: 4 } })
  expect(w.studio.apps.sort.accepted).toEqual(repaired)
  expect(usage(w, 'notebook').ram).toBe(1)
  for (let attempt = 1; attempt <= 2; attempt++) {
    act(w, start)
    act(w, finish)
    expect(site.result).toMatchObject({
      fee: 0,
      bonus: attempt === 1 ? excellence.sort : 0,
      score: { stars: 5, onTime: 30 },
    })
    expect(w.income).toBe(fees.sort + excellence.sort)
  }
  expect(deserialize(serialize(w)).freight).toEqual(w.freight)
})

it('charges for a failed run and caps automatic jam clears at the subscribed credits', () => {
  const w = createWorld(32)
  const cost = quote(w, 'sort', 'cloud', ['buffer']).total
  act(w, { ...start, agent: 'free', rig: 'cloud', gear: ['buffer'] })
  expect(w.cash).toBe(18000 - cost)
  act(w, finish)
  expect(w.freight.sites.sort.result).toMatchObject({ fee: 0, bonus: 0, rescues: 3, cost })
  expect(w.credits.free).toBe(0)
  expect(w.studio.apps.sort.accepted).toBeUndefined()
  expect(warehouseOffer(w, 'sort').fee).toBe(fees.sort)
  expect(w.cash).toBe(18000 - cost)
  expect(deserialize(serialize(w)).freight.last?.jam).toBe(true)
})

it('reserves hardware and bills the installed code independently of drafts, recertification and temporary gear', () => {
  const w = createWorld(96)
  const site = w.freight.sites.sort
  act(w, { type: 'script', shop: 'sort', program: repaired })
  act(w, { ...start, gear: ['buffer'] })
  act(w, finish)
  const host = {
    type: 'warehouse',
    action: 'publish',
    shop: 'sort',
    host: 'notebook',
    gear: ['buffer'],
  } satisfies Command
  expect(applyCommand(w, host).ok).toBe(false)
  act(w, { type: 'warehouse', action: 'buy', shop: 'sort', item: 'buffer' })
  act(w, host)
  expect(applyCommand(w, start).ok).toBe(false)
  const sell = { type: 'warehouse', action: 'sell', shop: 'sort', item: 'buffer' } satisfies Command
  expect(applyCommand(w, sell).ok).toBe(false)
  act(w, { type: 'script', shop: 'sort', program: warehouseStarter('sort') })
  act(w, { ...start, rig: 'cloud' })
  act(w, finish)
  const expected = nightQuote(w, 'sort', 'notebook', 3, ['buffer'], repaired, 2)
  const cash = w.cash
  advanceTo(w, DAY)
  expect(site.live?.last).toMatchObject({ score: expected.score, program: repaired })
  expect(w.cash - cash).toBe(expected.net - 100)
  const market = warehouseOffer(w, 'sort')
  expect(market.name).toBe('Market cover')
  expect(manifest(w, 'sort')).toBe(nightQuote(w, 'sort', 'notebook', 3, ['buffer'], repaired, 3).seed)
  act(w, { type: 'script', shop: 'sort', program: repaired })
  act(w, { ...start, rig: 'cloud', gear: ['buffer'] })
  act(w, finish)
  expect(site.result).toMatchObject({ fee: market.fee, cost: 1500 })
  expect(warehouseOffer(w, 'sort').fee).toBe(0)
  act(w, { ...host, host: null, gear: [] })
  act(w, sell)
  expect(w.ledger[0].amount).toBe(gearPrices.buffer.buy / 2)
  expect(usage(w, 'notebook').slots).toBe(0)
})

it('runs a competing controller on identical nightly manifests and awards a permanent supplier rate', () => {
  let w = createWorld(66)
  const shop = 'freight'
  const rival = westbridge(shop)!
  expect(validProgram(rival)).toBe(true)
  act(w, { type: 'script', shop, program: balanced })
  act(w, { ...start, shop, rig: 'cloud' })
  act(w, finish)
  expect(w.freight.last!.vars?.$tally).toBe(Math.floor(w.freight.last!.tick / 5))
  const publish = { type: 'warehouse', action: 'publish', shop, host: 'cloud', gear: [] } satisfies Command
  act(w, publish)
  let wins = 0
  for (let d = 2; d <= 12; d++) {
    const forecast = nightQuote(w, shop, 'cloud', 6, [], balanced, d)
    expect(forecast.share).toBe(wins >= 3 ? 12 : 10)
    const against = benchmark(shop, rival, forecast.seed, 6, [])
    if (forecast.score.stars >= 4 && forecast.score.profit > against.profit) wins++
    advanceTo(w, DAY * (d - 1))
    const site = w.freight.sites[shop]
    expect(site.rivalProfit).toBe(against.profit)
    expect(site.wins).toBe(Math.min(3, wins))
    expect(w.studio.lastDay).toBe(forecast.net)
    w = deserialize(serialize(w))
  }
  expect(wins).toBeGreaterThanOrEqual(3)
  expect(w.community.letters.filter((m) => m.title.includes('preferred supplier'))).toHaveLength(1)
  act(w, { ...publish, host: null })
  act(w, publish)
  expect(w.freight.sites.freight.wins).toBe(3)
})

it('replays the failed overnight load for recovery and protects saved versions during experiments', () => {
  const w = createWorld(9)
  const shop = 'express'
  const priority = westbridge(shop)!
  act(w, { type: 'script', shop, program: priority })
  act(w, { type: 'warehouse', action: 'store', shop, name: 'Rush first' })
  act(w, { ...start, shop, rig: 'cloud', gear: ['buffer'] })
  act(w, finish)
  act(w, { type: 'warehouse', action: 'publish', shop, gear: [], host: 'client' })
  advanceTo(w, DAY)
  const site = w.freight.sites.express
  expect(warehouseOffer(w, shop).name).toBe('Recovery')
  expect(manifest(w, shop)).toBe(site.live!.last!.seed)
  const edited = rearrange(priority, 'return', balanced.return, { parent: 0, branch: 'yes', at: 0 })!
  act(w, { type: 'script', shop, program: edited })
  act(w, { type: 'plan', agent: 'review' })
  act(w, { type: 'warehouse', shop, action: 'qa' })
  expect(w.credits.review).toBe(12)
  const qa = site.qa!
  expect(benchmark(shop, edited, qa.seed, 9, []).profit).toBe(qa.profit)
  expect(deserialize(serialize(w)).freight.sites.express.versions[0].program).toEqual(priority)
  expect(site.live?.program.return).toHaveLength(0)
})
