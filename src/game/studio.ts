import { isDispatch, type DispatchId } from './dispatch'
import { warehouseStarter, warehouseVenues, warehouses, isWarehouse } from './warehouseCatalog'
import { shiftTerms, extraDemand, type ShiftKind } from './community'
import {
  maintenanceCredits,
  initialAudience,
  renewShops,
  type Policy,
  type Offer,
  workingPolicy,
  updateReady,
  type Spotlight,
  type Audience,
} from './expansion'
import {
  eventName,
  software,
  seedProgram,
  isService,
  checkService,
  serviceGoal,
  sample,
  serviceResult,
} from './services'
import { agents, day, devices, money } from './content'
import { executeBlocks, starter, validProgram, replies } from './blocks'
import type { Block, Counter, Execution, Program, Ticket } from './blocks'
import type { Agent, Device, World } from './types'
import { fulfillAwardedBids } from './rival'
import { copy } from './runtime'
import { usage, slotFree } from './systems'

export const checkoutShops = ['C01', 'C04', 'C05'] as const
export const regularShops = ['C01', 'theater', 'C04', 'C05', 'inbox'] as const
export const shops = [...regularShops, ...warehouses] as const
export type Shop = (typeof shops)[number]
export type StudioTarget = Shop | DispatchId | 'ops'
export type Rig = Device | 'cloud'
export const venues = {
  ...software,
  ...warehouseVenues,
  theater: {
    title: 'Ticket booth',
    name: 'Riverside Theater',
    owner: 'Nell',
    item: 'seats',
    stock: 20,
    price: 8,
    premium: 12,
    waves: [2, 1, 3, 2, 2, 3],
    fee: 11000,
    note: 'Our volunteer crew needs a ticket booth for the summer screenings. We’ll reuse the same setup each show.',
    terms:
      '$8 per seat plus a single $2 booking fee per group. If the whole group won’t fit, decline without charging.',
  },
  C01: {
    title: 'Bakery checkout',
    name: 'Maple Street Bakery',
    owner: 'Mara',
    item: 'cake boxes',
    stock: 14,
    price: 4,
    premium: 6,
    waves: [2, 3, 1, 2, 3, 2],
    fee: 9500,
    note: 'When I sell two boxes I still get paid for one. Can you fix the till?',
    terms: 'Boxes cost $4 each, or $6 for premium orders. Fill the whole order or decline without charging.',
  },
  C04: {
    title: 'Bike rentals',
    name: 'Southside Cycles',
    owner: 'Luis',
    item: 'bikes',
    stock: 10,
    price: 12,
    premium: 18,
    waves: [4, 3, 6, 3, 5, 4],
    fee: 17500,
    note: 'Rentals go out in groups. The moment the bikes come back I want to rent them out again.',
    terms:
      '$12 per bike. Decline a group if it won’t fit. A return frees the bikes. The rental fee stays with us.',
  },
  C05: {
    title: 'Wholesale orders',
    name: 'North Dock Supply',
    owner: 'Joy',
    item: 'tool kits',
    stock: 68,
    price: 10,
    premium: 13,
    waves: [7, 10, 5, 8, 9, 10],
    fee: 32000,
    note: 'Trade buyers get a bulk rate, and returns are a mess. Someone got back more than they paid.',
    terms:
      '$10 each. Take $3 off each kit for 4+ kits. Decline if short. Put returns back and refund the exact original payment.',
  },
}
export const interval = 32
export const royaltyTarget = 18000
export function nextMarketDay(minute: number) {
  const today = day(minute)
  return today + 3 - (today % 3)
}
export interface Receipt {
  input: Ticket
  before: Counter
  after: Counter
  detail: string
  cause?: 'code' | 'capacity'
  amount: number
  status: 'ok' | 'missed' | 'rescued'
  wave: number
  at: number
}
export interface Batch {
  policy: Policy
  kind?: ShiftKind
  update?: boolean
  waves?: number[]
  shop: Shop
  edition: number
  rig: Rig
  lanes: number
  agent: Agent | null
  version: Program
  wave: number
  next: number
  queue: Ticket[]
  till: Counter
  records: Receipt[]
  fee: number
  cost: number
  patches: number
}
export interface Review {
  policy: Policy
  kind?: ShiftKind
  update?: boolean
  bonus?: number
  bid?: number
  changeTitle?: string
  first?: boolean
  shop: Shop
  edition: number
  stars: number
  at: number
  served: number
  assisted: number
  count: number
  income: number
  cost: number
  comment: string
  blocker?: number
}
export type LicenseHost = Rig | 'client'
interface License {
  policy: Policy
  host: LicenseHost
  lanes: number
  program: Program
  receipts: Receipt[]
  revenue: number
  days: number
  last: number
}
export interface StudioApp {
  accepted?: Program
  deliveredAt?: number
  policy: Policy
  offer?: Offer
  contactAfter?: number
  lastChange?: 'limit' | 'rate'
  archivedDraft?: Program
  updating?: boolean
  otherDraft?: Program
  regularNet: number
  rushNet: number
  license?: License
  stopped?: boolean
  price?: number
  draft: Program
  version?: Program
  report?: Review
  best: number
  busyBest: number
  shifts: number
  receipts: Receipt[]
}
export interface Studio {
  onCall?: Agent
  modules: { name: string; shop: StudioTarget; blocks: Block[] }[]
  audience: Audience
  spotlight?: Spotlight
  lastEvent?: string
  apps: Record<Shop, StudioApp>
  reviews: Review[]
  bestDay: number
  lastDay: number
  active?: Batch
  lastOpened?: Shop
}
export type StudioCommand =
  | { type: 'maintenance'; shop: Shop; agent: Agent }
  | { type: 'updateJob'; shop: Shop }
  | { type: 'passJob'; shop: Shop }
  | { type: 'storeBlocks'; shop: StudioTarget; name: string; blocks: Block[] }
  | { type: 'forgetBlocks'; shop: Shop; name: string }
  | { type: 'license'; shop: Shop; host: LicenseHost | null; lanes?: number }
  | { type: 'script'; shop: Shop; program: Program }
  | { type: 'openShift'; shop: Shop; rig: Rig; agent: Agent | null; busy: boolean }
  | { type: 'patchShift'; shop: Shop }

export function newStudio(): Studio {
  const app = (): StudioApp => ({
    draft: { order: [], return: [] },
    policy: { revision: 1 },
    regularNet: 0,
    rushNet: 0,
    best: 0,
    busyBest: 0,
    shifts: 0,
    receipts: [],
  })
  return {
    modules: [],
    audience: initialAudience(),
    apps: Object.fromEntries(
      shops.map((s) => [
        s,
        {
          ...app(),
          draft: isWarehouse(s)
            ? warehouseStarter(s)
            : isService(s)
              ? seedProgram()
              : s === 'C01'
                ? starter()
                : { order: [], return: [] },
        },
      ]),
    ) as Record<Shop, StudioApp>,
    reviews: [],
    bestDay: 0,
    lastDay: 0,
  }
}
export const gates: Partial<Record<Shop, Shop[]>> = {
  C05: ['C04', 'theater'],
}
export function unlocked(w: World, s: Shop) {
  return !gates[s] || w.studio.apps[s].best >= 4 || gates[s]!.some((k) => w.studio.apps[k].best >= 4)
}
export function recommended(w: World, from?: Shop): Shop | undefined {
  const available = regularShops.filter((s) => unlocked(w, s) && w.studio.apps[s].best < 4)
  if (from === 'C01' && available.includes('C04')) return 'C04'
  return available.find((s) => from && gates[s]?.includes(from)) ?? available[0]
}
export const helpNeeded = (w: World) =>
  w.tutorial && shops.filter((s) => w.studio.apps[s].best >= 4).length < 2

export function forecast(s: Shop, busy: boolean, revision = 1) {
  const v = venues[s]
  const growth = 1 + Math.min(2, revision - 1) * 0.5
  const multiplier = busy ? 2 : 1
  const waves = v.waves.map((n) => Math.ceil(n * growth) * multiplier)
  return {
    waves,
    total: waves.reduce((a, b) => a + b),
    stock: Math.ceil(v.stock * growth) * multiplier,
    peak: Math.max(...waves),
    fee: Math.round((v.fee * growth) / 100) * 100 * multiplier,
  }
}
export function hosting(w: World, rig: Rig, peak: number) {
  if (rig === 'cloud') return { lanes: peak, cost: peak * (w.skills.Web >= 40 ? 400 : 500) }
  const u = usage(w, rig)
  const lanes = Math.min(peak, u.maxRam - u.ram, (u.maxSlots - u.slots) * 3)
  return { lanes: Math.max(0, lanes), cost: 0 }
}
export const rescueCost = (agent: Agent, w: World) =>
  agent === 'review' || w.skills.Orchestration >= 40 ? 1 : 2
export function rescueLimit(w: World, agent: Agent) {
  const busy = w.tasks.filter((t) => t.status === 'running' && t.worker === agent).length
  return Math.min(agents[agent].slots - busy, Math.floor(w.credits[agent] / rescueCost(agent, w)))
}
export const isPatched = (w: World) =>
  !!w.studio.active &&
  JSON.stringify(w.studio.active.version) !== JSON.stringify(w.studio.apps[w.studio.active.shop].draft)

export function studioCommand(w: World, c: StudioCommand) {
  const { active, apps } = w.studio
  if (c.type === 'storeBlocks') {
    if (c.shop !== 'ops' && !isDispatch(c.shop) && (!shops.includes(c.shop) || !unlocked(w, c.shop)))
      return 'Complete a prerequisite on the job board first.'
    const name = c.name.trim()
    if (!name || name.length > 32 || !c.blocks.length || !validProgram({ order: c.blocks, return: [] }))
      return 'Choose a name and a valid stack.'
    if (w.studio.modules.length >= 32) return 'Your library holds 32 stacks. Remove one to make space.'
    if (w.studio.modules.some((m) => m.name === name)) return 'Choose a different stack name.'
    w.studio.modules.unshift({ name, shop: c.shop, blocks: copy(c.blocks) })
    return ''
  }
  const app = apps[c.shop]
  if (!shops.includes(c.shop) || !unlocked(w, c.shop))
    return 'Complete a prerequisite on the job board first.'
  if (isWarehouse(c.shop) && c.type !== 'script' && c.type !== 'forgetBlocks')
    return 'Open the warehouse floor to manage this contract.'
  if (c.type === 'maintenance') {
    const event = w.studio.spotlight
    if (
      !event?.maintenance ||
      event.shop !== c.shop ||
      event.covered ||
      !app.license ||
      app.license.host === 'client'
    )
      return 'Take over hosting to prepare a backup.'
    if (!w.plans.includes(c.agent) || !slotFree(w, c.agent) || w.credits[c.agent] < maintenanceCredits)
      return 'Choose an available agent with enough credits.'
    w.credits[c.agent] -= maintenanceCredits
    event.covered = c.agent
    return ''
  }
  if (c.type === 'forgetBlocks') {
    w.studio.modules = w.studio.modules.filter((m) => m.name !== c.name)
    return ''
  }
  if (c.type === 'passJob') {
    if (!app.offer || app.otherDraft) return 'This offer is no longer open.'
    delete app.offer
    app.contactAfter = day(w.minute) + 4
    return ''
  }
  if (c.type === 'updateJob') {
    if (active || w.freight.active || w.dispatch.active || !updateReady(w, c.shop)) return 'This update is unavailable.'
    const draft = app.draft
    app.draft = app.otherDraft ?? copy(app.accepted!)
    app.otherDraft = draft
    app.updating = !app.updating
    w.studio.lastOpened = c.shop
    return ''
  }
  if (c.type === 'license') {
    if (c.host === null) {
      app.stopped = true
      delete app.license
      return ''
    }
    if (!app.accepted) return 'Finish a four-star shift to license that release.'
    if (
      c.host !== 'client' &&
      c.host !== 'cloud' &&
      (!Object.hasOwn(devices, c.host) || !w.owned.includes(c.host))
    )
      return 'Choose a machine you own.'
    const limit = licenseLanes(w, c.shop, c.host)
    const lanes = c.host === 'client' || c.host === 'cloud' ? limit : (c.lanes ?? limit)
    if (!Number.isSafeInteger(lanes) || lanes > limit || lanes < 0) return 'Choose a valid capacity.'
    if (!lanes) return 'Free some capacity or let the client host the release.'
    app.stopped = false
    app.license = {
      host: c.host,
      lanes,
      program: copy(app.accepted),
      policy: copy(app.policy),
      receipts: app.license?.receipts ?? [],
      revenue: app.license?.revenue ?? 0,
      days: app.license?.days ?? 0,
      last: app.license?.last ?? 0,
    }
    return ''
  }
  if (c.type === 'script') {
    if (!validProgram(c.program)) return 'Use up to 64 blocks and 5 levels of nesting.'
    w.studio.lastOpened = c.shop
    app.draft = copy(c.program)
    if (active?.shop === c.shop || w.freight.active?.shop === c.shop) w.speed = 0
    return ''
  }
  if (c.type === 'patchShift') {
    if (!active || active.shop !== c.shop || !isPatched(w)) return 'There are no changes to release.'
    active.version = copy(app.draft)
    active.patches++
    w.speed = 16
    return ''
  }
  if (active || w.freight.active || w.dispatch.active) return 'Finish the current shift first.'
  if (!app.draft.order.length) return 'Add blocks to the first event before starting a shift.'
  if (eventName(c.shop, 'return') && !app.draft.return.length)
    return 'Add blocks to the second script before starting a shift.'
  if (c.busy && app.best < 4) return 'Earn four stars here to unlock a rush shift.'
  if (c.rig !== 'cloud' && (!w.owned.includes(c.rig) || !Object.hasOwn(devices, c.rig)))
    return 'Choose a machine you own.'
  if (c.agent && (!w.plans.includes(c.agent) || !slotFree(w, c.agent) || !rescueLimit(w, c.agent)))
    return 'This agent has no free slot or credits. Choose another or work solo.'
  const plan = forecast(c.shop, c.busy, workingPolicy(app).revision)
  const { lanes, cost } = hosting(w, c.rig, plan.peak)
  if (!lanes) return 'No free CPU or memory. Use another machine or rent capacity.'
  if (cost && cost > w.cash) return 'You need ' + money(cost) + ' for the cloud reservation.'
  w.studio.lastOpened = c.shop
  const terms = shiftTerms(w, c.shop, c.busy)
  w.studio.active = {
    shop: c.shop,
    edition: Number(c.busy),
    policy: copy(workingPolicy(app)),
    update: !!app.updating,
    rig: c.rig,
    lanes,
    cost,
    kind: terms.kind,
    fee: terms.fee,
    agent: c.agent,
    version: copy(app.draft),
    wave: 0,
    next: w.minute + interval,
    queue: [],
    till: { stock: plan.stock, memory: 0 },
    records: [],
    patches: 0,
  }
  w.speed = 16
  return ''
}

// Customer expectations are independent of the program and its block arrangement.
function expected(s: Shop, t: Ticket, before: Counter) {
  const p = t.policy
  const n = t.quantity
  if (t.event === 'return') {
    let refund = 0
    if (s === 'C05') refund = t.paid - (p?.rate === 'restock' ? n * p.amount! : 0)
    if (p?.rate === 'locks' || (p?.rate === 'waiver' && n >= p.threshold!)) refund = p.amount! * n
    if (p?.rate === 'groupBond') refund = p.amount!
    return { stock: before.stock + n, decision: 'returned', payment: -refund } as const
  }
  if (n > before.stock || (p?.limit && n > p.limit))
    return { stock: before.stock, decision: 'decline', payment: 0 } as const
  const rate = s === 'C05' && n >= 4 ? t.price - 3 : t.price
  let payment = n * rate + (s === 'theater' ? 2 : 0)
  switch (p?.rate) {
    case 'loyalty':
      if (((before.sales ?? 0) + 1) % p.threshold! === 0) payment -= p.amount!
      break
    case 'waiver':
      if (n >= p.threshold!) payment += n * p.amount!
      break
    case 'pallet':
      payment += Math.max(0, n - p.threshold!) * p.amount!
      break
    case 'family':
      if (n >= p.threshold!) payment -= p.amount!
      break
    case 'packing':
    case 'freight':
      if (n < p.threshold!) payment += p.amount!
      break
    case 'locks':
      payment += n * p.amount!
      break
    case 'groupBond':
      payment += p.amount!
      break
  }
  return { stock: before.stock - t.quantity, decision: 'accept', payment } as const
}
function problem(s: Shop, t: Ticket, before: Counter, r: Execution) {
  const goal = expected(s, t, before)
  if (r.error) return r.error
  if (!r.decision) return 'I never got an answer. The script ended without a reply.'
  if (r.decision !== goal.decision) {
    if (t.event === 'return') return 'I brought my items back but the return wasn’t accepted.'
    if (t.policy?.limit && t.quantity > t.policy.limit)
      return 'The limit is ' + t.policy.limit + ' per order. Please decline larger groups.'
    return goal.decision === 'decline'
      ? 'You promised ' + t.quantity + ' with only ' + before.stock + ' left.'
      : 'You turned me away with ' + before.stock + ' still available.'
  }
  if (r.payment !== goal.payment)
    return 'Expected ' + money(goal.payment * 100) + ' on my receipt. Got ' + money(r.payment * 100) + '.'
  if (r.stock !== goal.stock) return 'The shelf has ' + goal.stock + ' left. Your app says ' + r.stock + '.'
  return ''
}
export function serve(s: Shop, program: Program, before: Counter, input: Ticket, capacity = true) {
  const run = executeBlocks(program, input, before)
  if (isService(s)) {
    if (!input.request) throw Error('Missing request data')
    const issue = capacity ? checkService(input, before, run) : 'Server full. This request timed out.'
    const after = issue
      ? { ...before }
      : { stock: run.stock, memory: run.memory, rows: run.rows, ...(run.vars ? { vars: run.vars } : {}) }
    return { run, issue, after, detail: issue || serviceResult(input, run) }
  }
  const issue = capacity ? problem(s, input, before, run) : 'All checkout lanes were busy. I left the queue.'
  const detail = issue || replies[run.decision!] + (run.payment ? ' · ' + money(run.payment * 100) : '')
  const after: Counter = issue
    ? { ...before }
    : { stock: run.stock, memory: run.memory, ...(run.vars ? { vars: run.vars } : {}) }
  if (!issue && input.policy?.rate === 'loyalty') {
    after.sales = (before.sales ?? 0) + Number(run.decision === 'accept')
  }
  return { run, issue, after, detail }
}
const names = [
  'Ada',
  'Finn',
  'Nora',
  'Zoe',
  'Milo',
  'Eli',
  'Jin',
  'Olive',
  'Ray',
  'Nia',
  'Bo',
  'Kris',
  'Cal',
  'Rosa',
  'Pat',
  'Ali',
]
function customer(batch: Batch, shift: number): Ticket {
  const i = batch.records.length
  const { shop: s, wave, queue } = batch
  if (isService(s)) return sample(i, names[(i + shift * 3) % names.length])
  if (eventName(s, 'return') && wave > 0 && queue.length && (i % 3 === 1 || i % 5 === 0))
    return { ...queue.shift()!, event: 'return' }
  const variant = (shift * 7 + i * 11 + wave * 5) % 17
  // Include both sides of the current pricing boundary and a large group.
  // These real orders exercise a new limit as well as removal of an old one.
  const p = batch.policy
  const threshold = p.threshold ?? 2
  const large = s === 'C05' ? 6 : 4
  const samples =
    p.revision > 1
      ? [Math.min(threshold, p.limit ?? threshold), threshold - 1, large, 1, 2]
      : s === 'C01'
        ? [1, 2]
        : []
  const quantity = samples[i] ?? 1 + (variant % (s === 'C05' ? 7 : p.revision > 1 ? 4 : 3))
  const price = batch.edition && (i + shift) % 2 === 0 ? venues[s].premium : venues[s].price
  const customerName = names[(i + shift * 3) % names.length]
  const name = batch.kind === 'harbor' ? (price === venues.C01.premium ? 'Harbor' : 'Maple') + ' · ' + customerName : customerName
  return { name, quantity, price, event: 'order', paid: 0 }
}
function rating(fee: number, served: number, assisted: number, count: number) {
  const quality = (served + assisted * 0.65) / count
  return { stars: Math.floor(quality * 5), income: Math.round((fee * quality * quality) / 100) * 100 }
}
// Estimate capacity only. The player's script can still fail in production.
export function estimate(w: World, shop: Shop, busy: boolean, rig: Rig, agent: Agent | null) {
  const plan = forecast(shop, busy, workingPolicy(w.studio.apps[shop]).revision)
  const { lanes, cost } = hosting(w, rig, plan.peak)
  const overflow = plan.waves.map((n) => Math.max(0, n - lanes))
  const served = plan.total - overflow.reduce((a, b) => a + b, 0)
  const assisted = agent
    ? Math.min(
        Math.floor(w.credits[agent] / rescueCost(agent, w)),
        overflow.reduce((sum, n) => sum + Math.min(n, rescueLimit(w, agent)), 0),
      )
    : 0
  const rated = rating(shiftTerms(w, shop, busy).fee, served, assisted, plan.total)
  const { stars } = rated,
    income = stars >= 4 ? rated.income : 0
  return { served, assisted, missed: plan.total - served - assisted, stars, net: income - cost }
}
export function reviewFor(b: Batch, at: number, reward = 0): Review {
  const served = b.records.filter((r) => r.status === 'ok').length
  const assisted = b.records.filter((r) => r.status === 'rescued').length
  const count = b.records.length
  const rated = rating(b.fee, served, assisted, count)
  // Review only requests that actually ran. Capacity losses already reduced the score.
  const blocker = b.records.findIndex(
    (r) =>
      r.status !== 'ok' && r.cause === 'code' && serve(b.shop, b.version, r.before, r.input).issue !== '',
  )
  const stars = blocker < 0 ? rated.stars : Math.min(3, rated.stars)
  const bonus = b.update && stars >= 4 ? reward : 0
  const income = stars < 4 ? 0 : rated.income + bonus
  const missed = b.records.find((r) => r.status === 'missed')
  const comment =
    b.kind === 'harbor' && served === count
      ? 'Both tills agreed. I kept a box from the first truck for you. — Mara'
    : blocker >= 0
      ? 'Delivery blocked · ' + b.records[blocker].detail
      : missed
        ? missed.input.name + ' · ' + missed.detail
        : assisted
          ? 'We covered ' + assisted + ' requests by hand. Can the next release handle them automatically?'
          : isService(b.shop)
            ? software[b.shop].thanks
            : b.shop === 'theater'
              ? 'Everyone got a seat and the booking fees balanced.'
              : b.shop === 'C01'
                ? 'The shelf count matched the till, right down to the last box.'
                : b.shop === 'C04'
                  ? 'Every bike came back into rotation. No group got stranded.'
                  : 'Every bulk receipt balanced. Even the refunds were exact.'
  return {
    shop: b.shop,
    kind: b.kind,
    edition: b.edition,
    policy: b.policy,
    update: !!b.update,
    bonus,
    stars,
    at,
    served,
    assisted,
    count,
    income,
    cost: b.cost,
    comment,
    ...(blocker >= 0 ? { blocker } : {}),
  }
}
export function serveGroup(w: World, b: Batch, seed: number, at: number) {
  const waves = b.waves ?? forecast(b.shop, !!b.edition, b.policy.revision).waves
  let cover = b.agent ? rescueLimit(w, b.agent) : 0
  for (let i = 0; i < waves[b.wave]; i++) {
    const input = customer(b, seed)
    input.policy = b.policy
    const before = { ...b.till }
    const { run, issue, after, detail } = serve(b.shop, b.version, before, input, i < b.lanes)
    const rescued = !!issue && !!b.agent && cover > 0
    const goal = isService(b.shop) ? null : expected(b.shop, input, before)
    if (rescued && b.agent) {
      cover--
      w.credits[b.agent] -= rescueCost(b.agent, w)
      if (goal) {
        after.stock = goal.stock
        if (b.policy.rate === 'loyalty' && goal.decision === 'accept') {
          after.sales = (before.sales ?? 0) + 1
          after.memory = after.sales % b.policy.threshold!
        }
      } else if (isService(b.shop)) after.rows = serviceGoal(input, before).rows
    }
    const amount = rescued ? (goal?.payment ?? 0) : issue ? 0 : run.payment
    if (input.event === 'order' && amount > 0 && eventName(b.shop, 'return'))
      b.queue.push({ ...input, paid: amount })
    b.till = after
    b.records.push({
      input,
      before,
      after,
      detail,
      ...(issue ? { cause: i < b.lanes ? ('code' as const) : ('capacity' as const) } : {}),
      amount,
      status: rescued ? 'rescued' : issue ? 'missed' : 'ok',
      wave: b.wave,
      at,
    })
  }
  b.wave++
  b.next += interval
}
export function runWave(w: World): Review | undefined {
  const b = w.studio.active
  if (!b || b.next !== w.minute) return
  const app = w.studio.apps[b.shop]
  serveGroup(w, b, app.shifts, w.minute)
  if (b.wave < venues[b.shop].waves.length) return
  const result = reviewFor(b, w.minute, app.offer?.bonus)
  if (result.stars >= 4) {
    result.first = !app.accepted
    app.accepted = copy(b.version)
    app.deliveredAt ??= w.minute
    if (b.update) {
      result.changeTitle = app.offer!.title
      app.deliveredAt = w.minute
      app.lastChange = b.policy.limit !== app.policy.limit ? 'limit' : 'rate'
      app.policy = b.policy
      app.archivedDraft = app.otherDraft
      delete app.otherDraft
      delete app.offer
      app.updating = false
    }
  }
  const bid = fulfillAwardedBids(w, b.shop, result.stars)
  if (bid) {
    result.bid = bid
    result.income += bid
  }
  if (b.edition) app.rushNet += result.income - result.cost
  else app.regularNet += result.income - result.cost
  app.report = result
  app.version = b.version
  app.receipts = b.records
  app.shifts++
  if (b.edition) app.busyBest = Math.max(app.busyBest, result.stars)
  else app.best = Math.max(app.best, result.stars)
  w.studio.reviews = [result, ...w.studio.reviews].slice(0, 60)
  delete w.studio.active
  w.speed = 0
  return result
}

// A licensed snapshot keeps running independently while the player edits another release.
export const royalty = (host: LicenseHost) => (host === 'client' ? 35 : 120)
export const hostLabel = (host: LicenseHost) =>
  host === 'client'
    ? 'Client handles hosting'
    : host === 'cloud'
      ? 'You manage cloud'
      : 'You host · ' + devices[host].name
export const shiftName = (r: Pick<Review, 'edition' | 'update'>) =>
  (r.update ? 'Update · ' : '') + (r.edition ? 'Rush' : 'Regular')
export const hasNewRelease = (app: StudioApp) =>
  !!app.accepted &&
  (app.policy.revision !== app.license?.policy.revision ||
    JSON.stringify(app.accepted) !== JSON.stringify(app.license?.program))

// Client installations have a fixed ceiling. Managed cloud scales with the forecast.
// A machine reserves its share until the player changes the deployment.
export function traffic(w: World, shop: Shop, date: number, revision: number) {
  const plan = forecast(shop, date % 3 === 0, revision)
  const special = w.studio.spotlight
  const event = special?.shop === shop && special.due === date ? special : undefined
  const extra = shop === 'inbox' ? w.studio.audience.shops - 1 : extraDemand(w, shop, date)
  const multiplier = event && !event.maintenance ? 3 : 1
  const waves = plan.waves.map((n) => (n + extra) * multiplier)
  const peak = Math.max(...waves)
  const total = waves.reduce((a, b) => a + b)
  return { ...plan, waves, total, peak, stock: plan.stock * multiplier, event }
}
export function licenseLanes(w: World, shop: Shop, host: LicenseHost) {
  if (host === 'client') return forecast(shop, true).peak
  if (host === 'cloud') return traffic(w, shop, day(w.minute) + 1, w.studio.apps[shop].policy.revision).peak
  const u = usage(w, host, shop)
  const demand = Math.max(
    forecast(shop, true, w.studio.apps[shop].policy.revision).peak +
      (shop === 'inbox' ? w.studio.audience.shops - 1 : extraDemand(w, shop)),
    traffic(w, shop, day(w.minute) + 1, w.studio.apps[shop].policy.revision).peak,
  )
  const previous = w.studio.apps[shop].license
  const ceiling = Math.max(demand, previous?.host === host ? previous.lanes : 0)
  return Math.max(0, Math.min(ceiling, u.maxRam - u.ram, (u.maxSlots - u.slots) * 3))
}

function payout(w: World, shop: Shop, host: LicenseHost, date: number, revision: number, correct: number) {
  const { total, peak, event } = traffic(w, shop, date, revision)
  const quality = correct / total
  const bonus = event && host !== 'client' && quality >= 0.95 ? event.bonus : 0
  const price = w.studio.apps.inbox.price ?? 400
  const audience =
    shop === 'inbox' ? renewShops(w.studio.audience, date, price, quality, revision > 1) : undefined
  const rate = host !== 'client' && quality < 0.8 ? 60 : royalty(host)
  const gross = audience ? audience.paid * (price - (host === 'client' ? 100 : 0)) : correct * rate
  // Cloud includes enough capacity for every group. An inbox shares infrastructure across its subscribers.
  const cost = host === 'cloud' ? (shop === 'inbox' ? peak * 25 : peak * 250) : 0
  return { gross, cost, bonus, audience, net: gross + bonus - cost }
}
function interrupted(host: LicenseHost, event: Spotlight | undefined, wave: number) {
  return host !== 'client' && event?.maintenance && !event.covered && wave === 2
}
export function projection(
  w: World,
  shop: Shop,
  host: LicenseHost,
  lanes: number,
  date: number,
  revision: number,
) {
  const load = traffic(w, shop, date, revision)
  const capacity = host === 'cloud' ? load.peak : lanes
  const correct = load.waves.reduce(
    (sum, n, i) => sum + (interrupted(host, load.event, i) ? 0 : Math.min(n, capacity)),
    0,
  )
  return { ...load, capacity, correct, ...payout(w, shop, host, date, revision, correct) }
}
export function settleLicense(w: World, shop: Shop) {
  const l = w.studio.apps[shop].license!
  const date = day(w.minute)
  const plan = traffic(w, shop, date, l.policy.revision)
  if (l.host === 'cloud') l.lanes = plan.peak
  const b: Batch = {
    shop,
    policy: l.policy,
    waves: plan.waves,
    edition: Number(date % 3 === 0),
    rig: l.host === 'client' ? 'cloud' : l.host,
    lanes: l.lanes,
    agent: null,
    version: l.program,
    wave: 0,
    next: 0,
    queue: [],
    till: { stock: plan.stock, memory: 0 },
    records: [],
    fee: 0,
    cost: 0,
    patches: 0,
  }
  for (const _ of plan.waves) {
    const down = interrupted(l.host, plan.event, b.wave)
    b.lanes = down ? 0 : l.lanes
    serveGroup(w, b, date, w.minute)
    if (down)
      for (const r of b.records.filter((r) => r.wave === 2))
        r.detail = 'Network maintenance. No backup route was prepared.'
  }
  l.receipts = b.records
  l.days++
  const correct = b.records.filter((r) => r.status === 'ok').length
  const payment = payout(w, shop, l.host, date, l.policy.revision, correct)
  if (payment.audience) w.studio.audience = payment.audience
  l.last = payment.net
  l.revenue += l.last
  return payment
}
