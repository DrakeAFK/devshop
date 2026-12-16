import { validProgram, type Program } from './blocks'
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
  westbridgeDispatch,
  type DispatchBoard,
  type DispatchGear,
  type DispatchId,
  type DispatchScore,
} from './dispatch'
import { copy } from './runtime'
import { hosting, type LicenseHost, type Rig } from './studio'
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
  morningRun: 15000,
  harborHaul: 26000,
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
  result?: DispatchRecord & { fee: number; bonus: number; cost: number; at: number }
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
const baseSeed = dispatchSeed
const nightSeed = (w: World, id: DispatchId, date: number) =>
  (baseSeed(w, id) ^ Math.imul(date, 2654435761)) >>> 0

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
  return { ...plan, rental, total: rental + plan.cost, ...offer }
}

export function dispatchLiveIncome(w: World, id: DispatchId) {
  const live = w.dispatch.routes[id].live
  if (!live?.last) return 0
  const share = live.host === 'client' ? 0.03 : 0.1 + 0.02 * Number(w.dispatch.routes[id].wins >= 3)
  const gross = Math.max(0, Math.round(live.last.score.profit * share))
  const cost = live.host === 'cloud' ? dispatchScenarios[id].peak * 140 : 0
  return gross - cost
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

  if (c.action === 'buy') {
    const cost = dispatchGearPrices[c.item].buy
    if (site.owned.includes(c.item) || w.cash < cost) return bad('Already owned or insufficient cash.')
    site.owned.push(c.item)
    book(w, -cost, `${dispatchScenarios[id].title} · ${c.item}`)
    logHistory(w, 'upgrade', `Upgraded ${dispatchScenarios[id].title}`, `Installed ${c.item} (${money(cost)}).`)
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
      return ok('Live dispatch paused.')
    }
    const lanes = dispatchHostCapacity(w, id, c.host)
    if (lanes < (c.host === 'client' ? 1 : dispatchScenarios[id].peak))
      return bad('Free capacity on this machine or pick cloud hosting.')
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
    return ok(`Published ${dispatchScenarios[id].title} (${c.host === 'client' ? '3%' : '10%'} profit share).`)
  }

  if (c.action === 'clear') {
    if (!shift || shift.shop !== id || !shift.board.jam) return bad('No dispatch jam to clear.')
    clearDispatchJam(shift.board)
    return ok('Cleared staging jam via emergency bike couriers.')
  }

  if (c.action === 'patch') {
    if (!shift || shift.shop !== id) return bad('Start a dispatch shift first.')
    shift.program = copy(site.draft)
    w.speed = 4
    return ok('Patched dispatch controller for future orders.')
  }

  if (c.action !== 'start') return bad('Unknown dispatch command.')
  if (w.studio.active || w.freight.active || shift) return bad('Finish the current active shift first.')
  if (!site.draft.order.length) return bad('Add blocks to the dispatch script first.')
  if (c.rig !== 'cloud' && (!w.owned.includes(c.rig) || !Object.hasOwn(devices, c.rig)))
    return bad('Choose an owned machine or cloud.')
  if (c.agent && (!w.plans.includes(c.agent) || !slotFree(w, c.agent)))
    return bad('Chosen agent is unavailable.')

  const q = dispatchQuote(w, id, c.rig, c.gear)
  if (!q.lanes) return bad('No free CPU/RAM on that machine.')
  if (q.total > w.cash) return bad(`Need ${money(q.total)} for hosting and rental.`)

  if (q.total) book(w, -q.total, `${dispatchScenarios[id].title} · shift setup`)
  const seed = q.name === 'Recovery run' && site.live?.last ? site.live.last.seed : q.name === 'Market dispatch' ? nightSeed(w, id, day(w.minute) + 1) : baseSeed(w, id)

  w.dispatch.active = {
    shop: id,
    board: newDispatchBoard(id, seed, q.lanes, c.gear),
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

export function advanceDispatch(w: World) {
  const shift = w.dispatch.active
  if (!shift) return
  stepDispatch(shift.board, shift.program)

  if (shift.board.jam && shift.agent && w.credits[shift.agent] >= 2) {
    w.credits[shift.agent] -= 2
    clearDispatchJam(shift.board)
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
  w.income += earnedFee + bonus

  const rival = dispatchBenchmark(id, westbridgeDispatch(id), shift.board.seed, shift.board.lanes, shift.board.gear)
  site.rivalProfit = rival.profit

  if (passed) {
    const first = !site.accepted
    site.accepted = copy(shift.program)
    if (score.profit > rival.profit && site.wins < 3) site.wins++
    if (shift.fee > 0 && site.live) site.coverDay = day(w.minute)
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
    fulfillAwardedBids(w, id, score.stars)
  }
  site.bestStars = Math.max(site.bestStars, score.stars)
  const record: DispatchRecord = {
    program: copy(shift.program),
    seed: shift.board.seed,
    lanes: shift.lanes,
    gear: [...shift.board.gear],
    score,
  }
  site.result = { ...record, fee: earnedFee, bonus, cost: shift.cost, at: w.minute }
  if (!site.best || score.profit > site.best.score.profit) site.best = record

  w.dispatch.last = shift.board
  delete w.dispatch.active
  w.speed = 0
  notice(
    w,
    `${dispatchScenarios[id].title} · ${score.stars}/5★ · ${score.onTime}/${score.total} on time · ${money(earnedFee + bonus)} earned`,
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
    const seed = nightSeed(w, id, date)
    const score = dispatchBenchmark(id, live.program, seed, live.lanes, live.gear)
    const rival = dispatchBenchmark(id, westbridgeDispatch(id), seed, live.lanes, live.gear)
    site.rivalProfit = rival.profit
    if (score.stars >= 4 && score.profit > rival.profit && site.wins < 3) site.wins++
    live.last = { program: copy(live.program), seed, lanes: live.lanes, gear: [...live.gear], score }
    const share = live.host === 'client' ? 0.03 : 0.1 + 0.02 * Number(site.wins >= 3)
    const gross = Math.max(0, Math.round(score.profit * share))
    const cost = live.host === 'cloud' ? dispatchScenarios[id].peak * 140 : 0
    const net = gross - cost
    live.net += net
    live.days++
    total += net
    book(w, gross, `${dispatchScenarios[id].title} · nightly dispatch`)
    if (cost) book(w, -cost, `${dispatchScenarios[id].title} · cloud hosting`)
  }
  return total
}
