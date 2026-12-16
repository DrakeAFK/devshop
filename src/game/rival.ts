import { day, money } from './content'
import { dispatchScenarios, isDispatch, type DispatchId } from './dispatch'
import { unlocked, venues, type Shop } from './studio'
import type { World } from './types'
import { isWarehouse } from './warehouseCatalog'
import { book, logHistory, notice } from './world'

export type BidTarget = Shop | DispatchId

export interface RivalAccount {
  name: string
  sector: string
  target: BidTarget
  satisfaction: number
  budget: number
  nextBidDay?: number
}

export interface ContractBid {
  id: string
  client: string
  sector: string
  title: string
  detail: string
  target: BidTarget
  baseFee: number
  rivalFee: number
  rivalTrust: number
  createdDay: number
  expiresDay: number
  takeover?: boolean
}

export interface AwardedContract {
  id: string
  client: string
  title: string
  target: BidTarget
  payout: number
  dueDay: number
  takeover?: boolean
}

export interface RivalState {
  lastTender?: string
  trust: number
  won: number
  lost: number
  accounts: RivalAccount[]
  bids: ContractBid[]
  awarded: AwardedContract[]
}

export function newRival(): RivalState {
  return {
    trust: 3,
    won: 0,
    lost: 0,
    accounts: [
      { name: 'Harbor Press', sector: 'Order Counter', target: 'C01', satisfaction: 4, budget: 13500 },
      { name: 'Riverfront Grocer', sector: 'Quote Inbox', target: 'inbox', satisfaction: 3, budget: 19000 },
      {
        name: 'East End Florist',
        sector: 'Morning Dispatch',
        target: 'morningRun',
        satisfaction: 4,
        budget: 18000,
      },
      { name: 'Midtown Auto', sector: 'Freight Line', target: 'freight', satisfaction: 3, budget: 24000 },
    ],
    bids: [],
    awarded: [],
  }
}

const tenders: {
  key: string
  client: string
  sector: string
  title: string
  detail: string
  target: BidTarget
  baseFee: number
}[] = [
  {
    key: 'roaster',
    client: 'Bridgeview Roasters',
    sector: 'Bakery & Café Run',
    title: 'Weekend Pastry & Bean Dispatch',
    detail:
      'Westbridge pitched a rigid schedule. Win the bid, then pass a 4★ Morning Run shift in Studio to deliver.',
    target: 'morningRun',
    baseFee: 16500,
  },
  {
    key: 'festival',
    client: 'Riverside Film Society',
    sector: 'Box Office',
    title: 'Guest Screening Certification',
    detail:
      'Needs a verified 4★ ticket booth run before opening night. Compete against Westbridge on trust and fee.',
    target: 'theater',
    baseFee: 14000,
  },
  {
    key: 'pier',
    client: 'South Pier Marine',
    sector: 'Sorting Line',
    title: 'Priority Dock Sort Contract',
    detail:
      'Heavy parts arriving on the afternoon truck. Win the bid, then certify 4★ on Afternoon Freight to collect.',
    target: 'freight',
    baseFee: 23000,
  },
  {
    key: 'traders',
    client: 'Cedar Street Co-op',
    sector: 'Wholesale',
    title: 'Bulk Order & Return Audit',
    detail:
      'Westbridge overcharged on returns. Win the tender and deliver a clean 4★ Wholesale shift to take the account.',
    target: 'C05',
    baseFee: 25000,
  },
]

function roll(seed: number, date: number, salt: number) {
  return ((Math.imul(seed ^ date, 2654435761) ^ Math.imul(salt, 1597334677)) >>> 0) % 1000
}

export function targetTitle(target: BidTarget) {
  return isDispatch(target) ? dispatchScenarios[target].title : venues[target].title
}

// Deterministic client evaluation: no coin-flip RNG. Players see why they win or lose.
export function evaluateBid(w: World, bid: ContractBid, discountPct: number) {
  const playerPrice = Math.round((bid.baseFee * (100 - discountPct)) / 100)
  const deliveredCount =
    Object.values(w.studio.apps).filter((a) => !!a.accepted).length +
    Object.values(w.dispatch.routes).filter((r) => !!r.accepted).length
  const relevantProven = isDispatch(bid.target)
    ? !!w.dispatch.routes[bid.target].accepted
    : !!w.studio.apps[bid.target].accepted

  // Use relative prices so a discount matters as much on small contracts as large ones.
  const priceAdvantage = Math.round((100 * (bid.rivalFee - playerPrice)) / bid.baseFee)
  const repPoints = Math.min(15, w.rep * 3) + Math.min(10, deliveredCount * 2) + (relevantProven ? 14 : 0)
  const bizPoints = Math.min(8, Math.trunc(w.skills.Business / 5))
  const playerScore = 60 + repPoints + bizPoints + priceAdvantage

  const rivalPenalty = bid.takeover ? -12 : 0
  const rivalScore = 68 + bid.rivalTrust * 10 + rivalPenalty
  const margin = playerScore - rivalScore
  const willWin = margin >= 0

  const reason =
    `You ${playerScore} · Westbridge ${rivalScore}. ` +
    (relevantProven
      ? 'Proven delivery adds 14 points.'
      : `Deliver ${targetTitle(bid.target)} for 14 more points.`)

  return { willWin, margin, playerPrice, playerScore, rivalScore, reason }
}

export function submitBid(w: World, id: string, discountPct: number): { ok: boolean; message: string } {
  const index = w.rival.bids.findIndex((b) => b.id === id)
  if (index < 0) return { ok: false, message: 'This tender has closed.' }
  if (![-15, 0, 15].includes(discountPct)) return { ok: false, message: 'Choose −15%, Standard, or +15%.' }
  const bid = w.rival.bids[index]
  if (day(w.minute) >= bid.expiresDay) return { ok: false, message: 'This tender has closed.' }
  if (w.rival.awarded.some((a) => a.target === bid.target))
    return { ok: false, message: 'Deliver the current contract on this project first.' }
  const evalResult = evaluateBid(w, bid, discountPct)
  w.rival.bids.splice(index, 1)

  if (evalResult.willWin) {
    const dueDay = day(w.minute) + 3
    w.rival.awarded.unshift({
      id: bid.id,
      client: bid.client,
      title: bid.title,
      target: bid.target,
      payout: evalResult.playerPrice,
      dueDay,
      ...(bid.takeover ? { takeover: true } : {}),
    })
    logHistory(
      w,
      'deal',
      `Awarded ${bid.client} contract`,
      `Deliver 4★ on ${targetTitle(bid.target)} by Day ${dueDay} for ${money(evalResult.playerPrice)}.`,
    )
    notice(
      w,
      `${bid.client} selected ${w.company}! Deliver 4★ on ${targetTitle(bid.target)} by Day ${dueDay} to collect ${money(evalResult.playerPrice)}.`,
      'career',
    )
    return {
      ok: true,
      message: `Contract awarded! Pass a 4★ shift on ${targetTitle(bid.target)} by Day ${dueDay} to earn ${money(evalResult.playerPrice)}.`,
    }
  }

  w.rival.won++
  w.rival.trust = Math.min(5, w.rival.trust + (w.rival.won % 3 === 0 ? 1 : 0))
  notice(w, `${bid.client} chose Westbridge Systems (${money(bid.rivalFee)}).`, 'work')
  return {
    ok: true,
    message: `${bid.client} chose Westbridge Systems (${evalResult.reason})`,
  }
}

export function passBid(w: World, id: string): { ok: boolean; message: string } {
  const index = w.rival.bids.findIndex((b) => b.id === id)
  if (index < 0) return { ok: false, message: 'Bid not found.' }
  const [bid] = w.rival.bids.splice(index, 1)
  w.rival.won++
  return { ok: true, message: `Passed on ${bid.client}. Westbridge Systems took the contract.` }
}

// Credit the ledger once. The caller includes this payout in the shift report and career income.
export function fulfillAwardedBids(w: World, target: BidTarget, stars: number) {
  if (stars < 4 || !w.rival.awarded.length) return 0
  let totalPaid = 0
  const remaining: AwardedContract[] = []
  for (const a of w.rival.awarded) {
    if (a.target !== target || totalPaid || day(w.minute) > a.dueDay) {
      remaining.push(a)
      continue
    }
    totalPaid += a.payout
    w.rival.lost++
    w.rep++
    book(w, a.payout, `${a.client} · delivered over Westbridge`)
    if (a.takeover) {
      w.rival.accounts = w.rival.accounts.filter((acc) => acc.name !== a.client)
      w.rival.trust = Math.max(1, w.rival.trust - 1)
      if (target === 'inbox' && w.studio.audience.shops < 12) {
        w.studio.audience.shops = Math.min(12, w.studio.audience.shops + 1)
      }
    }
    logHistory(
      w,
      'deal',
      `Delivered ${a.client} (${money(a.payout)})`,
      `Verified 4★ ${targetTitle(target)} solution in Studio.`,
    )
    notice(w, `Contract fulfilled · ${a.client} paid ${money(a.payout)}!`, 'money')
  }
  w.rival.awarded = remaining
  return totalPaid
}

export function settleRivalDay(w: World) {
  const today = day(w.minute)

  // Expire missed awarded contracts with real consequence
  const stillOpen: AwardedContract[] = []
  for (const a of w.rival.awarded) {
    if (today > a.dueDay) {
      w.rival.won++
      w.rival.trust = Math.min(5, w.rival.trust + 1)
      logHistory(w, 'incident', `Missed ${a.client} deadline`, `Contract reverted to Westbridge Systems.`)
      notice(w, `Missed deadline for ${a.client}. Westbridge Systems stepped back in.`, 'alert')
    } else {
      stillOpen.push(a)
    }
  }
  w.rival.awarded = stillOpen

  // Expire unbid tenders
  w.rival.bids = w.rival.bids.filter((b) => b.expiresDay > today)

  // Surviving accounts gradually rebuild trust after a takeover.
  if (today % 7 === 0 && w.rival.trust < 3) w.rival.trust++
  // Simulate Westbridge account satisfaction drift deterministically
  for (const acc of w.rival.accounts) {
    const d = roll(w.seed, today, acc.name.length)
    if (d < 170 && acc.satisfaction > 1) acc.satisfaction--
    else if (d > 860 && acc.satisfaction < 5) acc.satisfaction++
  }

  // Only open competitive bids after the player has delivered at least 1 real app
  const hasDelivery =
    Object.values(w.studio.apps).some((a) => !!a.accepted) ||
    Object.values(w.dispatch.routes).some((r) => !!r.accepted)
  if (!hasDelivery || w.rival.bids.length >= 2 || today < 2) return

  const targetReady = (t: BidTarget) =>
    (isDispatch(t) || isWarehouse(t) || unlocked(w, t)) &&
    !w.rival.bids.some((b) => b.target === t) &&
    !w.rival.awarded.some((c) => c.target === t)

  const unhappy = w.rival.accounts.find(
    (a) =>
      a.satisfaction <= 2 &&
      today >= (a.nextBidDay ?? 0) &&
      targetReady(a.target) &&
      !w.rival.bids.some((b) => b.client === a.name) &&
      !w.rival.awarded.some((c) => c.client === a.name),
  )
  // Keep regular market-day tenders open even if a takeover goes unanswered.
  if (today % 6 === 2 && unhappy) {
    unhappy.nextBidDay = today + 12
    w.rival.bids.push({
      id: `takeover-${today}-${unhappy.name}`,
      client: unhappy.name,
      sector: unhappy.sector,
      title: `Takeover · ${targetTitle(unhappy.target)}`,
      detail: `Westbridge's software dropped traffic at ${unhappy.name}. Win the bid, then pass a 4★ ${targetTitle(unhappy.target)} run to take over.`,
      target: unhappy.target,
      baseFee: unhappy.budget,
      rivalFee: Math.round(unhappy.budget * 1.12),
      rivalTrust: Math.max(1, w.rival.trust - 1),
      createdDay: today,
      expiresDay: today + 3,
      takeover: true,
    })
    notice(w, `${unhappy.name} is frustrated with Westbridge Systems. Bid open in Jobs.`, 'career')
    return
  }

  if (today % 3 === 0) {
    const available = tenders.filter(
      (t) =>
        targetReady(t.target) &&
        !w.rival.bids.some((b) => b.client === t.client) &&
        !w.rival.awarded.some((c) => c.client === t.client),
    )
    if (!available.length) return
    const pool = available.length > 1 ? available.filter((t) => t.key !== w.rival.lastTender) : available
    const t = pool[(today + roll(w.seed, today, 13)) % pool.length]
    w.rival.lastTender = t.key
    const rivalFactor = 94 + (roll(w.seed, today, 31) % 20)
    w.rival.bids.push({
      id: `tender-${today}-${t.key}`,
      client: t.client,
      sector: t.sector,
      title: t.title,
      detail: t.detail,
      target: t.target,
      baseFee: t.baseFee,
      rivalFee: Math.round((t.baseFee * rivalFactor) / 100),
      rivalTrust: w.rival.trust,
      createdDay: today,
      expiresDay: today + 3,
    })
    notice(w, `New competitive bid · ${t.client} vs Westbridge Systems.`, 'career')
  }
}

export function validRival(r: RivalState) {
  const validTarget = (t: string) => typeof t === 'string' && (isDispatch(t) || Object.hasOwn(venues, t))
  const positive = (n: number) => Number.isSafeInteger(n) && n > 0
  const rating = (n: number) => positive(n) && n <= 5
  const validContract = (c: ContractBid | AwardedContract) =>
    typeof c.id === 'string' &&
    typeof c.client === 'string' &&
    typeof c.title === 'string' &&
    validTarget(c.target) &&
    (c.takeover === undefined || typeof c.takeover === 'boolean')
  return (
    !!r &&
    rating(r.trust) &&
    (r.lastTender === undefined || tenders.some((t) => t.key === r.lastTender)) &&
    Number.isSafeInteger(r.won) &&
    r.won >= 0 &&
    Number.isSafeInteger(r.lost) &&
    r.lost >= 0 &&
    Array.isArray(r.accounts) &&
    r.accounts.every(
      (a) =>
        typeof a.name === 'string' &&
        typeof a.sector === 'string' &&
        validTarget(a.target) &&
        rating(a.satisfaction) &&
        positive(a.budget) &&
        (a.nextBidDay === undefined || positive(a.nextBidDay)),
    ) &&
    Array.isArray(r.bids) &&
    r.bids.length <= 2 &&
    r.bids.every(
      (b) =>
        validContract(b) &&
        typeof b.sector === 'string' &&
        typeof b.detail === 'string' &&
        positive(b.baseFee) &&
        positive(b.rivalFee) &&
        rating(b.rivalTrust) &&
        positive(b.createdDay) &&
        positive(b.expiresDay) &&
        b.expiresDay > b.createdDay,
    ) &&
    Array.isArray(r.awarded) &&
    r.awarded.every((a) => validContract(a) && positive(a.payout) && positive(a.dueDay)) &&
    new Set([...r.bids, ...r.awarded].map((c) => c.id)).size === r.bids.length + r.awarded.length
  )
}
