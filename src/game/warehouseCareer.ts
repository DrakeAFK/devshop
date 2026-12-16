import type { Program } from './blocks'
import {
  warehouses,
  isWarehouse,
  westbridge,
  fees,
  warehouseTitles,
  type Warehouse,
} from './warehouseCatalog'
import {
  clearJam,
  finishFloor,
  gearInfo,
  newFloor,
  scenarios,
  scoreFloor,
  stepFloor,
  type Floor,
  type Gear,
  type Score,
} from './warehouse'
import type { Agent, World, Outcome } from './types'
import { day, devices, money, keys } from './content'
import { copy } from './runtime'
import { slotFree, usage } from './systems'
import { hosting, type LicenseHost, type Rig } from './studio'
import { book, logHistory, notice, xp } from './world'
import { fulfillAwardedBids } from './rival'
export { isWarehouse, warehouses }
export const gearPrices: Record<Gear, { buy: number; rent: number }> = {
  buffer: { buy: 9000, rent: 1000 },
  scanner: { buy: 19500, rent: 2100 },
  motor: { buy: 24500, rent: 2700 },
}
export const excellence = { sort: 3500, freight: 8500, express: 15500 }
export const targetProfit = { sort: 23000, freight: 33000, express: 42000 }
export const gearList = keys(gearPrices)
export interface RecordRun {
  program: Program
  seed: number
  lanes: number
  gear: Gear[]
  score: Score
}
interface Shift {
  shop: Warehouse
  floor: Floor
  rig: Rig
  lanes: number
  program: Program
  agent: Agent | null
  cost: number
  rescues: number
  fee: number
  patches: number
}
export interface Site {
  live?: {
    host: LicenseHost
    lanes: number
    program: Program
    gear: Gear[]
    last?: RecordRun
    net: number
    days: number
  }
  result?: RecordRun & {
    fee: number
    bonus: number
    cost: number
    at: number
    rescues: number
    patches: number
  }
  best?: RecordRun
  versions: { name: string; program: Program }[]
  owned: Gear[]
  bonusPaid: boolean
  wins: number
  rivalProfit?: number
  coverDay: number
  qa?: { seed: number; program: Program; profit: number; onTime: number }
}
export interface Freight {
  sites: Record<Warehouse, Site>
  active?: Shift
  last?: Floor
}
export function newFreight(): Freight {
  const site = (): Site => ({ versions: [], owned: [], bonusPaid: false, wins: 0, coverDay: 0 })
  return { sites: { sort: site(), freight: site(), express: site() } }
}
export type FreightCommand = { type: 'warehouse'; shop: Warehouse } & (
  | { action: 'start'; rig: Rig; gear: Gear[]; agent: Agent | null }
  | { action: 'publish'; host: LicenseHost | null; gear: Gear[] }
  | { action: 'buy' | 'sell'; item: Gear }
  | { action: 'store' | 'forget'; name: string }
  | { action: 'clear' | 'patch' | 'qa' }
)
const good = (message = ''): Outcome => ({ ok: true, message }),
  bad = (message: string): Outcome => ({ ok: false, message })
export function validGear(items: Gear[]) {
  return (
    Array.isArray(items) &&
    items.length <= gearList.length &&
    new Set(items).size === items.length &&
    items.every((item) => gearList.includes(item))
  )
}
// Same reference manifest for comparisons across programming styles, machines and upgrades.
const baseSeed = (w: World, shop: Warehouse) => (w.seed ^ Math.imul(warehouses.indexOf(shop) + 1, 7919)) >>> 0
const nightSeed = (w: World, shop: Warehouse, date: number) =>
  (baseSeed(w, shop) ^ Math.imul(date, 2654435761)) >>> 0
export function warehouseOffer(w: World, shop: Warehouse) {
  const site = w.freight.sites[shop],
    app = w.studio.apps[shop]
  const date = day(w.minute)
  const recovery = site.live?.last && site.live.last.score.stars < 4
  const support = site.live && site.coverDay !== date && (recovery || (date + 1) % 3 === 0)
  return !app.accepted
    ? { fee: fees[shop], name: 'Commission' }
    : support
      ? { fee: Math.round(fees[shop] / 400) * 100, name: recovery ? 'Recovery' : 'Market cover' }
      : { fee: 0, name: 'Recertify' }
}
// Recovery tests the actual failed shipment. Market cover uses the load due tonight.
export function manifest(w: World, shop: Warehouse) {
  const offer = warehouseOffer(w, shop)
  if (offer.name === 'Recovery') return w.freight.sites[shop].live!.last!.seed
  if (offer.name === 'Market cover') return nightSeed(w, shop, day(w.minute) + 1)
  return baseSeed(w, shop)
}
export function quote(w: World, shop: Warehouse, rig: Rig, gear: Gear[]) {
  const plan = hosting(w, rig, scenarios[shop].peak)
  const rental = gear.reduce(
    (sum, item) => sum + (w.freight.sites[shop].owned.includes(item) ? 0 : gearPrices[item].rent),
    0,
  )
  return { ...plan, rental, total: rental + plan.cost, ...warehouseOffer(w, shop) }
}
export function hostCapacity(w: World, shop: Warehouse, host: LicenseHost) {
  const peak = scenarios[shop].peak
  if (host === 'cloud') return peak
  if (host === 'client') return 3
  const d = usage(w, host, shop)
  return Math.max(0, Math.min(peak, d.maxRam - d.ram, 3 * (d.maxSlots - d.slots)))
}
export function benchmark(shop: Warehouse, program: Program, seed: number, lanes: number, gear: Gear[]) {
  const f = newFloor(shop, seed, lanes, gear)
  finishFloor(f, program)
  return scoreFloor(f)
}
export function eligible(shop: Warehouse, score: Score) {
  return score.stars >= 4 && score.profit >= targetProfit[shop]
}
export function handleFreight(w: World, c: FreightCommand): Outcome {
  const shop = c.shop
  if (!isWarehouse(shop)) return bad('Unknown sorting hall.')
  const site = w.freight.sites[shop],
    app = w.studio.apps[shop],
    shift = w.freight.active
  const draft = app.draft
  if (c.action === 'store' || c.action === 'forget') {
    const name = c.name.trim()
    if (c.action === 'forget') {
      site.versions = site.versions.filter((v) => v.name !== name)
      return good('Snapshot removed.')
    }
    if (!name || name.length > 24 || site.versions.some((v) => v.name === name))
      return bad('Choose a new name up to 24 characters.')
    if (site.versions.length >= 6) return bad('Six snapshots saved. Remove one to make space.')
    site.versions.unshift({ program: copy(draft), name })
    return good('Saved ' + name + '.')
  }
  if (c.action === 'buy' || c.action === 'sell') {
    const item = c.item,
      price = gearPrices[item]
    if (!gearList.includes(item)) return bad('Unknown equipment.')
    if (shift?.shop === shop) return bad('Finish the run before changing equipment.')
    if (c.action === 'sell') {
      if (!site.owned.includes(item) || site.live?.gear.includes(item))
        return bad('Remove this from the live line before selling it.')
      site.owned = site.owned.filter((i) => i !== item)
      book(w, price.buy / 2, 'Sold ' + gearInfo[item].name)
      return good('Equipment sold.')
    }
    if (w.cash < price.buy || site.owned.includes(item)) return bad('Insufficient cash or already installed.')
    site.owned.push(item)
    book(w, -price.buy, warehouseTitles[shop] + ' · ' + gearInfo[item].name)
    return good('Owned on this line. Choose it when running or publishing.')
  }
  if (c.action === 'publish') {
    const host = c.host
    if (!host) {
      delete site.live
      delete site.rivalProfit
      return good('Line offline. Capacity released.')
    }
    if (!app.accepted || !validGear(c.gear) || c.gear.some((g) => !site.owned.includes(g)))
      return bad('Use owned equipment with a certified program.')
    if (host !== 'cloud' && host !== 'client' && (!w.owned.includes(host) || !Object.hasOwn(devices, host)))
      return bad('Select an available machine.')
    const lanes = hostCapacity(w, shop, host)
    if (!lanes) return bad('Free up the machine or change plans.')
    site.live = {
      host,
      lanes,
      gear: [...c.gear],
      program: copy(app.accepted),
      net: site.live?.net ?? 0,
      days: site.live?.days ?? 0,
      last: site.live?.last,
    }
    return good(warehouseTitles[shop] + ' is live. Next settlement at midnight.')
  }
  if (c.action === 'qa') {
    if (!w.plans.includes('review') || !slotFree(w, 'review') || w.credits.review < 8)
      return bad('An available Reviewer needs 8 credits.')
    // Find a difficult real manifest. The player can inspect or rerun it without the agent.
    let worst: Site['qa']
    for (let d = 1; d <= 7; d++) {
      const seed = nightSeed(w, shop, day(w.minute) + d)
      const { profit, onTime } = benchmark(shop, draft, seed, scenarios[shop].peak, [])
      if (!worst || onTime < worst.onTime || (onTime === worst.onTime && profit < worst.profit))
        worst = { seed, program: copy(draft), profit, onTime }
    }
    site.qa = worst
    w.credits.review -= 8
    return good('Reviewer checked the next seven manifests.')
  }
  if (c.action === 'start') {
    if (shift || w.studio.active) return bad('Finish the current shift first.')
    if (!validGear(c.gear) || !draft.order.length) return bad('Add a scan script and choose your equipment.')
    if (c.rig !== 'cloud' && (!Object.hasOwn(devices, c.rig) || !w.owned.includes(c.rig)))
      return bad('Choose an available computer.')
    if (
      c.agent &&
      (!w.plans.includes(c.agent) || !slotFree(w, c.agent) || w.credits[c.agent] < clearCost(w, c.agent))
    )
      return bad('Agent unavailable or out of credits.')
    const { lanes, total, fee } = quote(w, shop, c.rig, c.gear)
    if (!lanes) return bad('Free a slot or rent cloud capacity.')
    if (total && total > w.cash) return bad('Not enough cash for the rental.')
    w.freight.active = {
      shop,
      lanes,
      rig: c.rig,
      program: copy(draft),
      agent: c.agent,
      floor: newFloor(shop, manifest(w, shop), lanes, c.gear),
      cost: total,
      fee,
      rescues: 0,
      patches: 0,
    }
    w.studio.lastOpened = shop
    w.intro = false
    book(w, -total, warehouseTitles[shop] + ' · one-run rental')
    w.speed = 4
    return good()
  }
  if (!shift || shift.shop !== shop) return bad('No active run here.')
  if (c.action === 'patch') {
    shift.program = copy(draft)
    shift.patches++
    return good('New code applied to future scans.')
  }
  if (c.action === 'clear' && shift.floor.jam) {
    clearJam(shift.floor)
    return good('Jam cleared. The box returns for another scan.')
  }
  return bad('No jam to clear.')
}
export const clearCost = (w: World, a: Agent) => (w.skills.Orchestration >= 40 ? 1 : a === 'pro' ? 2 : 4)

export function advanceFreight(w: World) {
  const b = w.freight.active
  if (!b) return
  const { shop, floor: f, program, agent } = b
  const jam = f.jam
  stepFloor(f, program)
  if (!f.done) {
    if (!jam && f.jam) {
      if (agent && w.credits[agent] >= clearCost(w, agent)) {
        w.credits[agent] -= clearCost(w, agent)
        clearJam(f)
        b.rescues++
      } else {
        w.speed = 0
        notice(w, 'North Dock · scanner jam. Inspect the package in Studio.', 'alert')
      }
    }
    return
  }
  const app = w.studio.apps[shop],
    site = w.freight.sites[shop]
  const score = scoreFloor(f)
  const record = { program, score, gear: f.gear, lanes: f.lanes, seed: f.seed }
  const pass = score.stars >= 4
  const fee = pass ? b.fee : 0
  const bonus = !site.bonusPaid && eligible(shop, score) ? excellence[shop] : 0
  if (pass) {
    if (app.accepted && fee) site.coverDay = day(w.minute)
    if (!app.accepted) {
      w.rep++
      xp(w, 'Operations', 30, 'warehouse-' + shop)
      if (b.rescues) xp(w, 'Orchestration', 20, 'dispatch-' + shop)
      logHistory(w, 'milestone', `Certified ${warehouseTitles[shop]}`, `Delivered North Dock sorting line (${score.onTime}/${score.total} on time).`)
    }
    app.accepted = copy(program)
    app.deliveredAt ??= w.minute
    app.best = Math.max(app.best, score.stars)
    if (!site.best || site.best.score.profit < score.profit) site.best = copy(record)
    if (bonus) {
      w.rep++
      site.bonusPaid = true
      xp(w, 'Data', 20, 'optimize-' + shop)
      logHistory(w, 'upgrade', `Efficiency bonus · ${warehouseTitles[shop]}`, `Cleared $${(score.profit / 100).toFixed(0)} line profit.`)
    }
    fulfillAwardedBids(w, shop, score.stars)
  }
  app.shifts++
  app.version = copy(program)
  app.regularNet += fee + bonus - b.cost
  site.result = { ...record, fee, bonus, cost: b.cost, at: w.minute, rescues: b.rescues, patches: b.patches }
  w.freight.last = f
  const name = warehouseTitles[shop]
  const before = w.income
  book(w, fee, name + (app.deliveredAt === w.minute ? ' · development' : ' · cover'))
  book(w, bonus, name + ' · performance bonus')
  w.income += fee + bonus
  if (before < 100000 && w.income >= 100000)
    notice(w, 'Milestone reached! $1,000 earned in contracts.', 'career')
  notice(
    w,
    name + ' · ' + score.stars + '★ · ' + money(fee + bonus - b.cost) + ' net',
    pass ? 'money' : 'alert',
  )
  w.speed = 0
  delete w.freight.active
}
// Manage the line for a share of operating profit. A handoff is low risk.
// Re-evaluate installed code every night, even if a draft or better release exists.
export function nightQuote(
  w: World,
  shop: Warehouse,
  host: LicenseHost,
  lanes: number,
  gear: Gear[],
  program: Program,
  date: number,
) {
  const seed = nightSeed(w, shop, date)
  const score = benchmark(shop, program, seed, lanes, gear)
  const share = (host === 'client' ? 3 : 10) + (w.freight.sites[shop].wins >= 3 ? 2 : 0)
  const gross = Math.round((Math.max(0, score.profit) * share) / 100)
  const cost = host === 'cloud' ? lanes * 165 : 0
  return { score, seed, gross, cost, share, net: gross - cost }
}
export function settleFreight(w: World) {
  let total = 0
  for (const shop of warehouses) {
    const l = w.freight.sites[shop].live
    if (!l) continue
    const { program, gear, lanes, host } = l
    const { gross, cost, net, seed, score } = nightQuote(w, shop, host, lanes, gear, program, day(w.minute))
    book(w, gross, warehouseTitles[shop] + ' · ' + (host === 'client' ? 'handoff' : 'managed line'))
    book(w, -cost, warehouseTitles[shop] + ' · cloud')
    total += net
    l.last = { program, gear, lanes, seed, score }
    const rival = westbridge(shop)
    if (rival) {
      const site = w.freight.sites[shop]
      site.rivalProfit = benchmark(shop, rival, seed, lanes, gear).profit
      if (score.stars >= 4 && score.profit > site.rivalProfit && site.wins < 3) {
        site.wins++
        if (site.wins === 3) {
          w.rep++
          const title = warehouseTitles[shop] + ' · preferred supplier'
          notice(w, title + ' · profit share up two points.', 'career')
          w.community.letters.unshift({
            from: shop,
            date: day(w.minute),
            title,
            text: 'Westbridge offered to run this line for us. I showed them your numbers from those three nights. You’ve earned an extra two points on every load from now on. — Nico',
          })
          w.community.letters.length = Math.min(24, w.community.letters.length)
        } else notice(w, warehouseTitles[shop] + ' beat Westbridge · ' + site.wins + '/3 nights', 'career')
      }
    }
    l.net += net
    l.days++
    if (score.stars < 4)
      notice(
        w,
        warehouseTitles[shop] +
          ' · ' +
          score.onTime +
          '/' +
          score.total +
          ' on time. Recovery work available.',
        'alert',
      )
  }
  return total
}
export function liveIncome(w: World, shop: Warehouse) {
  const l = w.freight.sites[shop].live
  return l ? nightQuote(w, shop, l.host, l.lanes, l.gear, l.program, day(w.minute) + 1).net : 0
}
