import { namesIn, validProgram, type Program } from './blocks'
import { day, devices, keys, money } from './content'
import {
  clearDispatchJam,
  dispatchIds,
  dispatchScenarios,
  dispatchStarter,
  finishDispatch,
  isDispatch,
  newDispatchBoard,
  scoreDispatch,
  stepDispatch,
  validDispatchGear,
  westbridgeDispatch,
  type DispatchBoard,
  type DispatchGear,
  type DispatchId,
  type DispatchScore,
} from './dispatch'
import { copy } from './runtime'
import { hosting, rescueCost, type LicenseHost, type Rig } from './studio'
import { slotFree, usage } from './systems'
import type { Agent, Outcome, World } from './types'
import { book, logHistory, notice, xp } from './world'
import { fulfillAwardedBids } from './rival'

export { dispatchIds, dispatchScenarios, dispatchStarter, isDispatch }
export type { DispatchId, DispatchGear }

export const dispatchFees: Record<DispatchId, number> = {
  morningRun: 19500,
  harborHaul: 36000,
}
export const dispatchBonuses: Record<DispatchId, number> = {
  morningRun: 5500,
  harborHaul: 11000,
}
export const dispatchTargets: Record<DispatchId, number> = {
  morningRun: dispatchScenarios.morningRun.efficiency,
  harborHaul: dispatchScenarios.harborHaul.efficiency,
}
export const dispatchGearPrices: Record<DispatchGear, { buy: number; rent: number }> = {
  rack: { buy: 12000, rent: 1400 },
  gps: { buy: 22000, rent: 2400 },
  hybrid: { buy: 27000, rent: 2900 },
}
export const dispatchGearList = keys(dispatchGearPrices)

export interface DispatchRecord {
  program: Program
  seed: number
  lanes: number
  gear: DispatchGear[]
  score: DispatchScore
}

export interface DispatchSite {
  draft: Program
  accepted?: Program
  bestStars: number
  live?: {
    host: LicenseHost
    lanes: number
    program: Program
    gear: DispatchGear[]
    last?: DispatchRecord
    net: number
    days: number
  }
  result?: DispatchRecord & { fee: number; bonus: number; bid?: number; cost: number; at: number }
  best?: DispatchRecord
  owned: DispatchGear[]
  bonusPaid: boolean
  wins: number
  rivalProfit?: number
  coverDay: number
}

export interface DispatchShift {
  shop: DispatchId
  board: DispatchBoard
  rig: Rig
  lanes: number
  program: Program
  agent: Agent | null
  cost: number
  fee: number
}

export interface DispatchState {
  routes: Record<DispatchId, DispatchSite>
  active?: DispatchShift
  last?: DispatchBoard
}

export function newDispatchState(): DispatchState {
  const site = (id: DispatchId): DispatchSite => ({
    draft: dispatchStarter(id),
    bestStars: 0,
    owned: [],
    bonusPaid: false,
    wins: 0,
    coverDay: 0,
  })
  return {
    routes: {
      morningRun: site('morningRun'),
      harborHaul: site('harborHaul'),
    },
  }
}

export type DispatchCommand = { type: 'dispatch'; route: DispatchId } & (
  | { action: 'script'; program: Program }
  | { action: 'start'; rig: Rig; gear: DispatchGear[]; agent: Agent | null }
  | { action: 'publish'; host: LicenseHost | null; gear: DispatchGear[] }
  | { action: 'buy' | 'sell'; item: DispatchGear }
  | { action: 'clear' | 'patch' }
)

const ok = (message = ''): Outcome => ({ ok: true, message })
const bad = (message: string): Outcome => ({ ok: false, message })

export const dispatchSeed = (w: World, id: DispatchId) =>
  (w.seed ^ Math.imul(dispatchIds.indexOf(id) + 11, 8861)) >>> 0
const nightSeed = (w: World, id: DispatchId, date: number) =>
  (dispatchSeed(w, id) ^ Math.imul(date, 2654435761)) >>> 0

export function dispatchHostCapacity(w: World, id: DispatchId, host: LicenseHost) {
  const peak = dispatchScenarios[id].peak
  if (host === 'cloud') return peak
  if (host === 'client') return 2
  const d = usage(w, host, id)
  return Math.max(0, Math.min(peak, d.maxRam - d.ram, 3 * (d.maxSlots - d.slots)))
}

export function dispatchBenchmark(
  id: DispatchId,
  program: Program,
  seed: number,
  lanes: number,
  gear: DispatchGear[],
) {
  const board = newDispatchBoard(id, seed, lanes, gear)
  finishDispatch(board, program)
  return scoreDispatch(board)
}

export function dispatchQuote(w: World, id: DispatchId, rig: Rig, gear: DispatchGear[]) {
  const plan = hosting(w, rig, dispatchScenarios[id].peak)
  const site = w.dispatch.routes[id]
  const rental = gear.reduce(
    (sum, item) => sum + (site.owned.includes(item) ? 0 : dispatchGearPrices[item].rent),
    0,
  )
  const recovery = site.live?.last && site.live.last.score.stars < 4
  const date = day(w.minute)
  const support = site.live && site.coverDay !== date && (recovery || (date + 1) % 3 === 0)
  const offer = !site.accepted
    ? { fee: dispatchFees[id], name: 'Dispatch launch' }
    : support
      ? { fee: Math.round(dispatchFees[id] / 400) * 100, name: recovery ? 'Recovery run' : 'Market dispatch' }
      : { fee: 0, name: 'Re-test' }
  const seed = support ? (recovery ? site.live!.last!.seed : nightSeed(w, id, date + 1)) : dispatchSeed(w, id)
  return { ...plan, rental, total: rental + plan.cost, seed, ...offer }
}

export function dispatchShare(site: DispatchSite, host: LicenseHost) {
  return host === 'client' ? 3 : site.wins >= 3 ? 12 : 10
}

// Forecast and settlement both run the installed release on the actual nightly load.
// A third winning night raises the managed share starting with the following night.
export function dispatchNight(w: World, id: DispatchId, date: number) {
  const site = w.dispatch.routes[id]
  const live = site.live
  if (!live) return
  const seed = nightSeed(w, id, date)
  const score = dispatchBenchmark(id, live.program, seed, live.lanes, live.gear)
  const gross = Math.max(0, Math.round((score.profit * dispatchShare(site, live.host)) / 100))
  const cost = live.host === 'cloud' ? live.lanes * 140 : 0
  return { seed, score, gross, cost, net: gross - cost }
}

export function dispatchLiveIncome(w: World, id: DispatchId) {
  return dispatchNight(w, id, day(w.minute) + 1)?.net ?? 0
}

export function handleDispatch(w: World, c: DispatchCommand): Outcome {
  const id = c.route
  if (!isDispatch(id)) return bad('Unknown dispatch route.')
  const site = w.dispatch.routes[id]
  const shift = w.dispatch.active

  if (c.action === 'script') {
    if (!validProgram(c.program)) return bad('Use up to 64 blocks and 5 levels of nesting.')
    site.draft = copy(c.program)
    if (shift?.shop === id) w.speed = 0
    return ok()
  }

  if ((c.action === 'buy' || c.action === 'sell') && !dispatchGearList.includes(c.item))
    return bad('Unknown dispatch equipment.')
  if ((c.action === 'publish' || c.action === 'start') && !validDispatchGear(c.gear))
    return bad('Choose each dispatch upgrade only once.')
  if (c.action === 'buy') {
    const cost = dispatchGearPrices[c.item].buy
    if (site.owned.includes(c.item) || w.cash < cost) return bad('Already owned or insufficient cash.')
    site.owned.push(c.item)
    book(w, -cost, `${dispatchScenarios[id].title} · ${c.item}`)
    logHistory(
      w,
      'upgrade',
      `Upgraded ${dispatchScenarios[id].title}`,
      `Installed ${c.item} (${money(cost)}).`,
    )
    return ok(`Installed ${c.item} for ${dispatchScenarios[id].title}.`)
  }

  if (c.action === 'sell') {
    if (!site.owned.includes(c.item)) return bad('Upgrade not owned.')
    if (site.live?.gear.includes(c.item) || (shift?.shop === id && shift.board.gear.includes(c.item)))
      return bad('Remove this upgrade from active dispatch before selling.')
    site.owned = site.owned.filter((g) => g !== c.item)
    const refund = dispatchGearPrices[c.item].buy / 2
    book(w, refund, `${dispatchScenarios[id].title} · sold ${c.item}`)
    return ok(`Sold upgrade for ${money(refund)}.`)
  }

  if (c.action === 'publish') {
    if (!site.accepted) return bad('Earn 4★ on a paid dispatch shift first.')
    if (c.host === null) {
      delete site.live
      delete site.rivalProfit
      return ok('Live dispatch paused.')
    }
    if (
      c.host !== 'client' &&
      c.host !== 'cloud' &&
      (!Object.hasOwn(devices, c.host) || !w.owned.includes(c.host))
    )
      return bad('Choose an owned machine or cloud.')
    const lanes = dispatchHostCapacity(w, id, c.host)
    if (!lanes) return bad('Free capacity on this machine or pick cloud hosting.')
    if (!c.gear.every((g) => site.owned.includes(g))) return bad('Only owned upgrades can run nightly.')
    site.live = {
      host: c.host,
      lanes,
      program: copy(site.accepted),
      gear: [...c.gear],
      net: site.live?.net ?? 0,
      days: site.live?.days ?? 0,
      last: site.live?.last,
    }
    return ok(`Published ${dispatchScenarios[id].title} (${dispatchShare(site, c.host)}% profit share).`)
  }

  if (c.action === 'clear') {
    if (!shift || shift.shop !== id || !shift.board.jam) return bad('No dispatch jam to clear.')
    clearDispatchJam(shift.board)
    return ok('Depot unblocked. Check the two oldest orders for bike fees or expired freight.')
  }

  if (c.action === 'patch') {
    if (!shift || shift.shop !== id) return bad('Start a dispatch shift first.')
    shift.program = copy(site.draft)
    const keep = new Set<string>(namesIn(shift.program))
    if (shift.board.vars)
      shift.board.vars = Object.fromEntries(Object.entries(shift.board.vars).filter(([k]) => keep.has(k)))
    if (!shift.board.jam) w.speed = 4
    return ok('Patched dispatch controller for future orders.')
  }

  if (c.action !== 'start') return bad('Unknown dispatch command.')
  if (w.studio.active || w.freight.active || shift) return bad('Finish the current active shift first.')
  if (!site.draft.order.length) return bad('Add blocks to the dispatch script first.')
  if (c.rig !== 'cloud' && (!w.owned.includes(c.rig) || !Object.hasOwn(devices, c.rig)))
    return bad('Choose an owned machine or cloud.')
  if (
    c.agent &&
    (!w.plans.includes(c.agent) || !slotFree(w, c.agent) || w.credits[c.agent] < rescueCost(c.agent, w))
  )
    return bad('Chosen agent is unavailable.')

  const q = dispatchQuote(w, id, c.rig, c.gear)
  if (!q.lanes) return bad('No free CPU/RAM on that machine.')
  if (q.total && q.total > w.cash) return bad(`Need ${money(q.total)} for hosting and rental.`)

  if (q.total) book(w, -q.total, `${dispatchScenarios[id].title} · shift setup`)
  w.intro = false

  w.dispatch.active = {
    shop: id,
    board: newDispatchBoard(id, q.seed, q.lanes, c.gear),
    rig: c.rig,
    lanes: q.lanes,
    program: copy(site.draft),
    agent: c.agent,
    cost: q.total,
    fee: q.fee,
  }
  w.speed = 4
  return ok(`Dispatched ${dispatchScenarios[id].title}.`)
}

export function advanceDispatch(w: World, finishLine = false) {
  const shift = w.dispatch.active
  if (!shift) return
  if (finishLine && shift.board.jam) clearDispatchJam(shift.board)
  stepDispatch(shift.board, shift.program)

  if (shift.board.jam) {
    const cost = shift.agent ? rescueCost(shift.agent, w) : 0
    if (shift.agent && w.credits[shift.agent] >= cost) {
      w.credits[shift.agent] -= cost
      clearDispatchJam(shift.board)
    } else if (!finishLine) {
      w.speed = 0
      notice(w, 'Dispatch paused. Clear the staging jam in Studio.', 'alert')
    }
  }

  if (!shift.board.done) return

  const id = shift.shop
  const site = w.dispatch.routes[id]
  const score = scoreDispatch(shift.board)
  const passed = score.stars >= 4
  const earnedFee = passed ? shift.fee : 0
  const bonus = passed && !site.bonusPaid && score.profit >= dispatchTargets[id] ? dispatchBonuses[id] : 0

  if (earnedFee) book(w, earnedFee, `${dispatchScenarios[id].title} · fee`)
  if (bonus) {
    site.bonusPaid = true
    book(w, bonus, `${dispatchScenarios[id].title} · efficiency bonus`)
  }

  if (passed) {
    const first = !site.accepted
    site.accepted = copy(shift.program)
    if (!first && shift.fee > 0) site.coverDay = day(w.minute)
    if (first) {
      w.rep += 2
      xp(w, 'Operations', 30, 'dispatch:' + id)
      logHistory(
        w,
        'milestone',
        `Launched ${dispatchScenarios[id].title}`,
        `${score.onTime}/${score.total} on time · ${money(score.profit)} route profit.`,
      )
    }
  }
  const bid = fulfillAwardedBids(w, id, score.stars)
  w.income += earnedFee + bonus + bid
  site.bestStars = Math.max(site.bestStars, score.stars)
  const record: DispatchRecord = {
    program: copy(shift.program),
    seed: shift.board.seed,
    lanes: shift.lanes,
    gear: [...shift.board.gear],
    score,
  }
  site.result = { ...record, fee: earnedFee, bonus, bid, cost: shift.cost, at: w.minute }
  if (passed && (!site.best || site.best.score.stars < 4 || score.profit > site.best.score.profit))
    site.best = record

  w.dispatch.last = shift.board
  delete w.dispatch.active
  w.speed = 0
  notice(
    w,
    `${dispatchScenarios[id].title} · ${score.stars}/5★ · ${score.onTime}/${score.total} on time · ${money(earnedFee + bonus + bid)} earned`,
    passed ? 'money' : 'work',
  )
}

export function settleDispatch(w: World) {
  let total = 0
  const date = day(w.minute)
  for (const id of dispatchIds) {
    const site = w.dispatch.routes[id]
    const live = site.live
    if (!live) continue
    const { seed, score, gross, cost, net } = dispatchNight(w, id, date)!
    const rival = dispatchBenchmark(id, westbridgeDispatch(id), seed, live.lanes, live.gear)
    site.rivalProfit = rival.profit
    if (score.stars >= 4 && score.profit > rival.profit && site.wins < 3) {
      site.wins++
      if (site.wins === 3) {
        w.rep++
        logHistory(
          w,
          'deal',
          'Preferred carrier',
          dispatchScenarios[id].title + ' · managed share increased to 12%.',
        )
        notice(w, dispatchScenarios[id].title + ' · preferred carrier! Managed routes now pay 12%.', 'career')
      }
    }
    if (score.stars < 4)
      notice(w, dispatchScenarios[id].title + ' · ' + score.note + ' Recovery work available.', 'alert')
    live.last = { program: copy(live.program), seed, lanes: live.lanes, gear: [...live.gear], score }
    live.net += net
    live.days++
    total += net
    book(w, gross, `${dispatchScenarios[id].title} · nightly dispatch`)
    if (cost) book(w, -cost, `${dispatchScenarios[id].title} · cloud hosting`)
  }
  return total
}
