import { day, money } from './content'
import { dispatchIds } from './dispatch'
import { workingPolicy } from './expansion'
import { forecast, regularShops, royaltyTarget, serveGroup, venues } from './studio'
import { warehouses } from './warehouseCatalog'
import type { Batch, Receipt, Review, Shop } from './studio'
import type { World } from './types'

export type Neighbor = (typeof regularShops)[number]
type Client = {
  sales: number
  goodNights: number
  trust: number
  supportDay: number
  covered: number
}
type Letter = { from: Shop; date: number; title: string; text: string }
type DraftTest = {
  shop: Neighbor
  draft: string
  revision: number
  shift: number
  regularOnly: boolean
  checked: number
  problem?: Receipt
}
export interface Community {
  clients: Record<Neighbor, Client>
  letters: Letter[]
  firstRoute: boolean
  lastRepair: number
  test?: DraftTest
}

export function newCommunity(): Community {
  return {
    clients: Object.fromEntries(
      regularShops.map((s) => [s, { sales: 0, goodNights: 0, trust: 0, supportDay: 0, covered: 0 }]),
    ) as Community['clients'],
    letters: [],
    firstRoute: false,
    lastRepair: 0,
  }
}
export function localShop(s: Shop): s is Neighbor {
  return (regularShops as readonly Shop[]).includes(s)
}

// Players can pursue these goals in parallel. None of them gates work.
export function milestones(w: World) {
  const lines = warehouses.filter((s) => w.freight.sites[s].bonusPaid).length
  const shops = w.awards.includes('fullMarket')
    ? 12
    : w.studio.apps.inbox.license
      ? w.studio.audience.shops
      : 0
  return [
    {
      title: 'Freelancer',
      goal: 'Earn $1,000 in paid shifts.',
      progress: w.income / 100000,
      value: money(Math.min(w.income, 100000)) + ' / $1,000',
    },
    {
      title: 'Automation specialist',
      goal: 'Earn efficiency bonuses across North Dock warehouse and dispatch lines.',
      progress:
        (lines + dispatchIds.filter((id) => w.dispatch.routes[id].bonusPaid).length) /
        (warehouses.length + dispatchIds.length),
      value:
        lines +
        dispatchIds.filter((id) => w.dispatch.routes[id].bonusPaid).length +
        ' / ' +
        (warehouses.length + dispatchIds.length) +
        ' lines',
    },
    {
      title: 'Product developer',
      goal: 'Win all 12 shops for your quote inbox.',
      progress: shops / 12,
      value: shops + ' / 12 shops',
    },
    {
      title: 'Independent studio',
      goal: 'Earn ' + money(royaltyTarget) + ' from live apps in one night.',
      progress: w.studio.bestDay / royaltyTarget,
      value: money(w.studio.bestDay) + ' / ' + money(royaltyTarget),
    },
  ]
}
export function validCommunity(c: Community) {
  const n = (x: number) => Number.isSafeInteger(x) && x >= 0
  const t = c?.test
  return (
    !!c &&
    n(c.lastRepair) &&
    typeof c.firstRoute === 'boolean' &&
    regularShops.every((s) => {
      const r = c.clients?.[s]
      return r && [r.sales, r.goodNights, r.trust, r.supportDay, r.covered].every(n) && r.trust <= 5
    }) &&
    Array.isArray(c.letters) &&
    c.letters.length <= 24 &&
    c.letters.every(
      (x) =>
        Object.hasOwn(venues, x.from) &&
        n(x.date) &&
        typeof x.title === 'string' &&
        typeof x.text === 'string',
    ) &&
    (!t ||
      (localShop(t.shop) &&
        typeof t.draft === 'string' &&
        n(t.revision) &&
        n(t.shift) &&
        typeof t.regularOnly === 'boolean' &&
        n(t.checked) &&
        (!t.problem || (t.problem.input?.request ? t.shop === 'inbox' : t.shop !== 'inbox'))))
  )
}

export const shiftLabels = {
  development: 'Development',
  update: 'Expansion',
  stress: 'First rush',
  support: 'Support',
  harbor: 'Harbor counter',
  retry: 'Retest',
}
export type ShiftKind = keyof typeof shiftLabels

function amount(fee: number, kind: ShiftKind, busy: boolean, trusted: boolean) {
  // Expansions pay their quoted offer, never a second copy of the development fee.
  if (kind === 'update' || kind === 'retry') return 0
  if (kind === 'harbor') return 7500
  if (kind === 'development') return fee
  const percent = kind === 'stress' ? 50 : (busy ? 40 : 24) + (trusted ? 4 : 0)
  return Math.round((fee * percent) / 10000) * 100
}

const supportReason: Record<Neighbor, string> = {
  C01: 'Mara needs a hand with the morning line.',
  theater: 'Nell needs help with tonight’s screening.',
  C04: 'Luis needs cover at the rental desk.',
  inbox: 'Check the pilot shop’s new requests.',
  C05: 'Joy has another batch to ship.',
}

export function validShift(b: Batch) {
  if (!localShop(b.shop)) return false
  const base = forecast(b.shop, false, b.policy.revision).fee
  if (!b.kind || (b.kind === 'harbor' && (b.shop !== 'C01' || !b.edition))) return false
  if (!Object.hasOwn(shiftLabels, b.kind) || (b.kind === 'update') !== !!b.update) return false
  return [true, false].some((trusted) => amount(base, b.kind!, !!b.edition, trusted) === b.fee)
}

// The offer at dispatch is fixed even when the shift crosses midnight.
export function shiftTerms(w: World, s: Shop, busy: boolean) {
  const app = w.studio.apps[s]
  const base = forecast(s, false, workingPolicy(app).revision).fee
  const today = day(w.minute)
  const c = localShop(s) ? w.community.clients[s] : undefined
  const trusted = !!c && c.trust >= 4
  const quote = (kind: ShiftKind, reason: string) => ({
    kind,
    label: shiftLabels[kind],
    reason,
    fee: amount(base, kind, busy, trusted),
  })
  if (app.updating) return quote('update', 'The quoted update fee pays once on delivery.')
  if (!app.accepted) return quote('development', 'First delivery earns the development fee.')
  if (busy && app.busyBest < 4)
    return quote('stress', 'One-time bonus for proving the app under double traffic.')
  const live = app.license
  if (!live || !live.receipts.length || live.policy.revision !== app.policy.revision)
    return quote('retry', 'Publish the latest release. Live traffic creates paid support work.')
  if (c?.supportDay === today)
    return quote('retry', 'Support covered today. Test changes before the next night of traffic.')
  const missed = live.receipts.filter((r) => r.status === 'missed').length
  const market = (today + 1) % 3 === 0
  const spotlight = w.studio.spotlight?.shop === s ? w.studio.spotlight : undefined
  if (busy && !market && !spotlight && !missed)
    return quote('retry', 'No rush expected. Check regular support or run a retest.')
  if (s === 'C01' && busy && market && w.awards.includes('branch2'))
    return quote('harbor', 'Mara needs both tills for market day. Maple sells $4 boxes and the harbor sells $6 boxes from the same stock.')
  let reason = localShop(s) ? supportReason[s] : ''
  if (missed) reason = missed + ' missed requests. Cover the recovery shift.'
  else if (market) reason = 'Cover the next market opening.'
  else if (spotlight) reason = 'Extra coverage before ' + spotlight.title + '.'
  return quote('support', reason + (trusted ? ' Trusted rate included.' : ''))
}

export function supportOffer(w: World, s: Neighbor) {
  const rush = shiftTerms(w, s, true)
  const busy = rush.fee > 0
  return { busy, ...(busy ? rush : shiftTerms(w, s, false)) }
}

const firstNote: Record<Neighbor, string> = {
  C01: 'The woman who caught the two-box mistake came back for a third. I tucked a slice away for you.',
  theater: 'I can finally watch the opening scene instead of counting chairs in the dark.',
  C04: 'We’ve got our loaners back in rotation. Take the blue one if you ever want to ride the river trail.',
  C05: 'No more guessing at refunds. I’ve pulled the old paper ledger out from under the counter.',
  inbox: 'The pilot shop is ready. Set your price and keep an eye on Westbridge Systems across the river.',
}
export const growth = {
  C01: {
    target: 30,
    title: 'Riverside cake stand',
    text: 'Thirty orders! I’ve taken a stand down by the theater. Nell will put a cake voucher in every program.',
  },
  theater: {
    target: 40,
    title: 'Late screenings',
    text: 'We added a late show. Luis will keep the bike counter open until the credits roll.',
  },
  C04: {
    target: 50,
    title: 'River trail tours',
    text: 'We’ve started guided rides. Joy at North Dock is sending repair kits for the new fleet.',
  },
  C05: {
    target: 80,
    title: 'Trade counter',
    text: 'The mechanics have their own collection window now. No more mixing rush orders in with the returns.',
  },
  inbox: {
    target: 24,
    title: 'Local fixture',
    text: 'Two dozen paid renewals. Word is getting around the neighborhood.',
  },
}
function grown(w: World, s: Neighbor) {
  return w.community.clients[s].sales >= growth[s].target
}

// New business appears on the *next* night. The same demand drives both the plan and settlement.
export function extraDemand(w: World, s: Shop, date?: number) {
  if (s === 'inbox' || !localShop(s)) return 0
  let extra = Number(grown(w, s))
  if (s === 'C01' && w.community.firstRoute) extra++
  if (s === 'C01' && date && date % 3 === 0 && w.awards.includes('branch2')) extra++
  if (s === 'C01' && w.dispatch.routes.morningRun.accepted) extra++
  if (s === 'theater' && grown(w, 'C01')) extra++
  if (s === 'C04' && grown(w, 'theater')) extra++
  if (s === 'C05' && grown(w, 'C04')) extra++
  if (s === 'C05' && w.dispatch.routes.harborHaul.accepted) extra++
  return extra
}

function write(w: World, from: Shop, title: string, text: string) {
  const letters = w.community.letters
  letters.unshift({ date: day(w.minute), from, title, text })
  if (letters.length > 24) letters.pop()
}

export function recordShift(w: World, r: Review) {
  if (!localShop(r.shop) || r.stars < 4) return
  const c = w.community.clients[r.shop]
  const support = r.kind === 'support' || r.kind === 'harbor'
  if (support) {
    c.supportDay = day(w.minute)
    c.covered++
  }
  if (r.first || r.update || support) c.trust = Math.min(5, c.trust + 1)
  if (r.first) write(w, r.shop, 'First delivery', firstNote[r.shop])
  if (r.update)
    write(
      w,
      r.shop,
      r.changeTitle ?? 'New release',
      'Version ' + r.policy.revision + ' is ready. The old software stays in place until you publish.',
    )
}

// Called after all sites settle. Traffic gains cannot affect later sites in the same billing pass.
export function closeDistrict(w: World) {
  const notes: { title: string; text: string }[] = []
  function announce(from: Shop, subject: string, text: string, title: string) {
    write(w, from, subject, text)
    notes.push({ title, text })
  }
  if (w.studio.audience.shops === 12 && !w.awards.includes('fullMarket')) {
    w.awards.push('fullMarket')
    announce(
      'inbox',
      'All twelve shops',
      'Every shop in Riverside chose your inbox. Westbridge will keep competing for renewals.',
      'Product developer · All twelve shops chose your inbox.',
    )
  }
  for (const s of regularShops) {
    const live = w.studio.apps[s].license
    if (!live?.receipts.length) continue
    const client = w.community.clients[s]
    const before = grown(w, s)
    const sales =
      s === 'inbox'
        ? w.studio.audience.paid
        : live.receipts.filter((r) => r.status === 'ok' && r.amount > 0 && r.input.event === 'order').length
    client.sales += sales
    const reliability = live.receipts.filter((r) => r.status === 'ok').length / live.receipts.length
    if (reliability >= 0.95 && sales) {
      client.goodNights++
      client.trust = Math.min(5, client.trust + 1)
    } else if (reliability < 0.8 && live.host !== 'client') {
      client.trust = Math.max(0, client.trust - 1)
    }
    if (!before && grown(w, s)) {
      announce(s, growth[s].title, growth[s].text, venues[s].name + ' · ' + growth[s].title)
    }
  }
  if (!w.community.firstRoute && grown(w, 'C01') && w.studio.apps.sort.accepted) {
    w.community.firstRoute = true
    announce(
      'sort',
      'Maple Street pickup',
      'That sorter you fixed is clearing space on the morning truck. Mara’s taking orders from across town now. Expect one extra customer per group at the bakery.',
      'North Dock Logistics now carries Maple Street orders.',
    )
  }
  if (
    !w.awards.includes('branch2') &&
    w.community.clients.C01.sales >= 75 &&
    w.community.firstRoute
  ) {
    w.awards.push('branch2')
    announce(
      'C01',
      'Second counter by the harbor',
      'Remember those two boxes that rang up as one? We just sold our 75th order. The morning truck brings fresh boxes to our new counter at North Dock. Come run both tills before market day if you like.',
      'Maple Street Bakery opened a market counter at North Dock.',
    )
  }
  return notes
}

// QA runs the real shift engine against isolated counters. No clock, bank or production effects.
export const testCost = 8
export function reviewDraft(w: World, shop: Neighbor, regularOnly = false): DraftTest {
  const app = w.studio.apps[shop]
  const policy = workingPolicy(app)
  const test: DraftTest = {
    shop,
    draft: JSON.stringify(app.draft),
    revision: policy.revision,
    shift: app.shifts,
    regularOnly,
    checked: 0,
  }
  for (const busy of regularOnly ? [false] : [false, true]) {
    const plan = forecast(shop, busy, policy.revision)
    const b: Batch = {
      shop,
      policy,
      edition: Number(busy),
      rig: 'cloud',
      lanes: plan.peak,
      agent: null,
      version: app.draft,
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
      serveGroup(w, b, app.shifts, w.minute)
      const problem = b.records.find((r) => r.status !== 'ok')
      if (problem) {
        test.checked += b.records.indexOf(problem) + 1
        test.problem = problem
        return test
      }
    }
    test.checked += b.records.length
  }
  return test
}
