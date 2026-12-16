import type { Shop, StudioApp } from './studio'
import { day } from './content'
import type { Agent, World } from './types'

// Each release keeps one price rule and one order limit. A new request changes one
// of those rules, so even a long-running business can still fit in 64 blocks.
export type Rate =
  | 'loyalty'
  | 'waiver'
  | 'pallet'
  | 'family'
  | 'packing'
  | 'locks'
  | 'groupBond'
  | 'freight'
  | 'restock'
  | 'reports'
export interface Policy {
  revision: number
  rate?: Rate
  amount?: number
  threshold?: number
  limit?: number
}
export interface Offer {
  title: string
  reason: string
  policy: Policy
  bonus: number
  date: number
}
export function validPolicy(p: Policy) {
  const positive = (n?: number) => n !== undefined && Number.isSafeInteger(n) && n > 0
  return (
    !!p &&
    positive(p.revision) &&
    (!p.rate || Object.hasOwn(titles, p.rate)) &&
    (!p.rate || p.rate === 'reports' || (positive(p.amount) && positive(p.threshold))) &&
    (p.limit === undefined || positive(p.limit))
  )
}
const titles: Record<Rate, string> = {
  loyalty: 'Stamp card',
  waiver: 'Group deposit waiver',
  pallet: 'Packing materials',
  family: 'Family boxes',
  packing: 'Small order packaging',
  locks: 'Refundable locks',
  groupBond: 'Group security bond',
  freight: 'Freight charges',
  restock: 'Return handling',
  reports: 'Team reports',
}
export function rateTerms(p: Policy) {
  const n = p.threshold,
    price = '$' + p.amount
  switch (p.rate) {
    case 'loyalty':
      return (
        'Take ' +
        price +
        ' off every ' +
        (n === 3 ? 'third' : 'fourth') +
        ' successful order this shift. Count sales in memory from zero and skip declines.'
      )
    case 'waiver':
      return (
        'Only groups of ' +
        n +
        ' or more leave a ' +
        price +
        ' deposit per bike. Refund those deposits on return.'
      )
    case 'pallet':
      return (
        'Add ' +
        price +
        ' packing per kit above the first ' +
        n +
        ' kits. Refund the whole payment on return.'
      )
    case 'family':
      return 'Take ' + price + ' off the whole order for ' + n + ' or more boxes.'
    case 'packing':
      return 'Add ' + price + ' for packaging once per order below ' + n + ' boxes.'
    case 'locks':
      return 'Add a ' + price + ' deposit per bike. Refund just the deposits on return.'
    case 'groupBond':
      return 'Add one ' + price + ' deposit per rental group. Refund it once when the group returns.'
    case 'freight':
      return (
        'Add ' + price + ' shipping once on orders below ' + n + ' kits. Refund the full payment on returns.'
      )
    case 'restock':
      return (
        'On returns, keep ' + price + ' per kit and refund the rest of the original payment. No shipping fee.'
      )
    case 'reports':
      return 'Email the owner each time staff open the inbox. Shops will pay up to $2 more.'
    default:
      return ''
  }
}
export const terms = (p: Policy) =>
  [p.limit ? 'Decline orders above ' + p.limit + ' units even if available.' : '', rateTerms(p)]
    .filter(Boolean)
    .join(' ')
export const workingPolicy = (app: StudioApp) => (app.updating ? app.offer!.policy : app.policy)
export const updateReady = (w: World, s: Shop) => !!w.studio.apps[s].offer
export const updateCount = (w: World) =>
  Object.values(w.studio.apps).reduce((n, a) => n + a.policy.revision - 1, 0)

// Stable across reloads. Only a new career rerolls the calendar.
function roll(seed: number, date: number, s: Shop) {
  let x = seed ^ Math.imul(date, 0x9e3779b1)
  for (const ch of s) x = Math.imul(x ^ ch.charCodeAt(0), 16777619)
  x = Math.imul(x ^ (x >>> 16), 0x7feb352d)
  return (x ^ (x >>> 15)) >>> 0
}
const countLabel = (n: number, singular: string, plural = singular + 's') =>
  n + ' ' + (n === 1 ? singular : plural)
const returning = ['C01', 'C04', 'C05', 'inbox'] as const
function proposal(w: World, s: (typeof returning)[number], date: number): Offer | undefined {
  const app = w.studio.apps[s]
  const live = app.license
  if (
    !live ||
    live.policy.revision !== app.policy.revision ||
    !live.receipts.length ||
    app.offer ||
    date < (app.contactAfter ?? 0)
  )
    return
  const prior = app.policy
  const policy = { ...prior, revision: prior.revision + 1 }
  if (s === 'inbox') {
    const count = w.studio.audience.shops
    if (prior.rate || count < 4) return
    return {
      date,
      policy: { ...policy, rate: 'reports' },
      bonus: 17500,
      title: titles.reports,
      reason: count + ' shops now share your product. Their owners need a record of staff access.',
    }
  }
  const dice = roll(w.seed, date, s)
  const age = date - day(app.deliveredAt!)
  const wait = (prior.revision === 1 ? 1 : 3) + (roll(w.seed, app.deliveredAt!, s) % 3)
  if (age < wait) return
  const served = live.receipts.filter((r) => r.status === 'ok')
  const orders = served.filter((r) => r.input.event === 'order')
  const sales = orders.filter((r) => r.amount > 0)
  const returns = served.length - orders.length
  const refused = orders.length - sales.length
  const groups = sales.filter((r) => r.input.quantity >= 2).length
  if (sales.length < 2) return
  // A quiet shop can keep using the same app indefinitely. Busy shifts can demonstrate
  // demand even when a client's own hardware can't keep up with the larger groups.
  const busy = app.busyBest >= 4
  if (s === 'C04' && (returns === 0 || (!busy && returns < 8))) return
  if (s === 'C05' && !busy && (sales.length < 30 || served.length < live.receipts.length * 0.8)) return
  const bonus = (s === 'C01' ? 10000 : s === 'C04' ? 17500 : 28000) + Math.min(5, prior.revision - 1) * 1500
  const large = sales.filter((r) => r.input.quantity >= (s === 'C05' ? 5 : 3)).length
  const capHits = orders.filter(
    (r) => r.input.quantity > (prior.limit ?? Infinity) && r.before.stock >= r.input.quantity,
  ).length
  if (
    prior.rate &&
    app.lastChange !== 'limit' &&
    dice % 3 !== 0 &&
    (prior.limit ? capHits > 0 : refused >= 2 && large > 0)
  ) {
    if (prior.limit) delete policy.limit
    else policy.limit = s === 'C05' ? 5 : 3
    return {
      date,
      policy,
      bonus,
      title: prior.limit ? 'Lift the order limit' : 'Share the stock',
      reason: prior.limit
        ? countLabel(capHits, 'order') + ' hit our cap despite enough stock. Let us take bigger orders again.'
        : refused + ' groups left empty-handed. Save some stock for smaller orders.',
    }
  }
  const small = sales.length - groups
  const options: { rate: Rate; reason: string; amounts: number[]; threshold: number }[] = []
  const add = (rate: Rate, reason: string, amounts: number[], min = 2, max = 3) => {
    if (rate !== prior.rate)
      options.push({ rate, reason, amounts, threshold: min + ((dice >>> 7) % (max - min + 1)) })
  }
  if (s === 'C01') {
    if (groups)
      add(
        'family',
        countLabel(groups, 'family', 'families') + ' bought multiple boxes. Give them a reason to come back.',
        [2, 3],
      )
    if (small && (prior.rate || small > groups))
      add('packing', countLabel(small, 'single-box sale') + '. We need to cover the cost of cartons.', [1, 2])
    if (prior.rate && sales.length >= 6)
      add(
        'loyalty',
        sales.length + ' orders went through. We want to thank regulars with a stamp card.',
        [1, 2, 3],
        3,
        4,
      )
  } else if (s === 'C04') {
    add(
      'locks',
      countLabel(returns, 'group') + ' brought bikes back. We’re lending locks with each bike now.',
      [4, 5, 6],
    )
    if (prior.rate && groups)
      add(
        'groupBond',
        countLabel(returns, 'return') + ' kept us busy. One deposit per group would speed up check-in.',
        [8, 10, 12],
      )
    if (prior.rate && small && groups)
      add(
        'waiver',
        countLabel(small, 'solo rider') + ' came in. Let’s drop the deposit for smaller groups.',
        [3, 5, 7],
      )
  } else {
    const parcels = sales.filter((r) => r.input.quantity < 4).length
    if (parcels)
      add(
        'freight',
        countLabel(parcels, 'small shipment') + ' went out. Delivery is eating our margin.',
        [6, 8, 10],
        3,
        5,
      )
    if (returns)
      add(
        'restock',
        countLabel(returns, 'return') + ' kept our warehouse crew busy. Recover the repacking cost.',
        [1, 2, 3],
      )
    if (large)
      add(
        'pallet',
        countLabel(large, 'large order') + ' went out. We need extra packing for each additional kit.',
        [1, 2, 3],
        2,
        4,
      )
  }
  if (!options.length) return
  const { rate, reason, amounts, threshold } = options[(dice >>> 12) % options.length]
  policy.amount = amounts[(dice >>> 4) % amounts.length]
  policy.threshold = threshold
  policy.rate = rate
  return { date, title: titles[rate], policy, bonus, reason }
}

// At most one new conversation per midnight. Started work never expires.
export function inviteClients(w: World) {
  const date = day(w.minute)
  const apps = w.studio.apps
  if (returning.filter((s) => apps[s].offer && !apps[s].otherDraft).length >= 2) return []
  const options = returning.flatMap((shop) => {
    const offer = proposal(w, shop, date)
    if (!offer) return []
    const priority = (roll(w.seed, date + 71, shop) % 4) + Math.min(8, date - day(apps[shop].deliveredAt!))
    return [{ shop, offer, priority }]
  })
  const chosen = options.sort((a, b) => b.priority - a.priority)[0]
  if (!chosen) return []
  apps[chosen.shop].offer = chosen.offer
  return [chosen.shop]
}

export const maintenanceCredits = 8
export interface Spotlight {
  shop: Shop
  title: string
  bonus: number
  due: number
  maintenance: boolean
  covered?: Agent
}
// Generated once at midnight so other deliveries and saves cannot reroll the offer.
export function nextSpotlight(w: World): Spotlight | undefined {
  const due = day(w.minute) + 1
  if (due < 4 || due % 3 === 0) return
  const clients = (Object.keys(w.studio.apps) as Shop[]).filter(
    (s) => s !== 'inbox' && s !== 'theater' && w.studio.apps[s].license,
  )
  if (!clients.length) return
  const index = (Math.imul(due, 2654435761) ^ w.seed) >>> 0
  const shop = clients[index % clients.length]
  // The first two nights introduce a surge and an outage. Later nights vary.
  if (due > 5 && index % 5 === 0) return
  const maintenance = due === 5 || (due > 5 && index % 3 === 1)
  const title = maintenance
    ? 'Network maintenance'
    : ['Local radio feature', 'Street festival', 'Weekend promotion', 'New branch opening'][index % 4]
  // An event at the bakery should help fund the next machine without paying for it outright.
  const base = shop === 'C01' ? 1200 : shop === 'C04' ? 2000 : 3000
  return { shop, title, due, maintenance, bonus: (base * (4 + (index % 5))) / 4 }
}

export interface Audience {
  shops: number
  change: number
  paid: number
  reason: string
}
export const initialAudience = (): Audience => ({
  shops: 1,
  change: 0,
  paid: 0,
  reason: 'One pilot shop is ready to try your product.',
})
export function rivalPrice(date: number) {
  return [400, 400, 600, 400, 200, 400, 600][(date - 1) % 7]
}
// A pilot stays to let the player recover after pricing out the rest of the market.
export function renewShops(
  audience: Audience,
  date: number,
  price: number,
  quality: number,
  upgraded: boolean,
) {
  const rival = rivalPrice(date)
  const budget = quality >= 0.95 ? Math.min(600, rival + (upgraded ? 200 : 0)) : quality >= 0.8 ? 200 : 0
  const paid = price <= budget ? audience.shops : 0
  const change = !paid ? -Math.ceil(audience.shops / 3) : quality < 0.95 ? 0 : price < budget ? 2 : 1
  const shops = Math.max(1, Math.min(12, audience.shops + change))
  const reason = !paid
    ? quality < 0.8
      ? 'Too many missed requests. No one renewed.'
      : quality < 0.95
        ? 'Below 95% success, shops only pay $2.'
        : 'Westbridge Systems won on price.'
    : quality < 0.95
      ? 'Existing shops renewed. Reach 95% to win referrals.'
      : shops === 12
        ? 'All 12 local shops use your inbox.'
        : price < budget
          ? 'A better deal won referrals.'
          : 'Reliable service won a referral.'
  return { shops, change: shops - audience.shops, paid, reason }
}
