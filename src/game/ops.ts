import { executeBlocks, type Frame, type OpsAction, type OpsSensor, type Program } from './blocks'
import { agents, day, decorItems } from './content'
import { copy } from './runtime'
import { dispatchHostCapacity, dispatchScenarios } from './dispatchCareer'
import { forecast, hosting, licenseLanes, projection, regularShops, studioCommand, traffic } from './studio'
import { usage } from './systems'
import type { Device, World } from './types'
import { scenarios } from './warehouse'
import { hostCapacity, warehouses } from './warehouseCareer'
import { notice } from './world'

export interface OpsRun {
  at: number
  actions: OpsAction[]
  summary: string
  trace: Frame[]
  cycles: number
  cloudBefore: number
  cloudAfter: number
  error?: string
  sensors: Record<OpsSensor, number>
}

export interface OpsState {
  enabled: boolean
  program: Program
  runs: number
  lastRun?: OpsRun
}

export function defaultOpsProgram(): Program {
  return {
    order: [
      {
        id: 1,
        op: 'if',
        left: 'maintenanceDue',
        compare: '=',
        right: 1,
        yes: [{ id: 2, op: 'ops', action: 'backup' }],
        no: [],
      },
      {
        id: 3,
        op: 'if',
        left: 'marketTomorrow',
        compare: '=',
        right: 1,
        also: { join: 'and', left: 'freeSlots', compare: '<', right: 2 },
        yes: [{ id: 4, op: 'ops', action: 'burstCloud' }],
        no: [{ id: 5, op: 'ops', action: 'packOwned' }],
      },
    ],
    return: [],
  }
}

export function newOps(): OpsState {
  return {
    enabled: false,
    program: defaultOpsProgram(),
    runs: 0,
  }
}

const ownOrder: Device[] = ['rack', 'server', 'workstation', 'desktop', 'notebook']

export function opsSnapshot(w: World): Record<OpsSensor, number> {
  const tomorrow = day(w.minute) + 1
  const dailyAgents = w.plans.reduce((n, a) => n + agents[a].cost, 0)
  const loftRent = w.decor.includes('loft') ? (decorItems.loft.daily ?? 0) : 0
  const dailyBurnCents = dailyAgents + loftRent + 1100

  let cloudBillCents = 0
  let cloudApps = 0
  let missedApps = 0

  for (const s of regularShops) {
    const l = w.studio.apps[s].license
    if (!l) continue
    if (l.host === 'cloud') {
      cloudApps++
      cloudBillCents += projection(w, s, 'cloud', l.lanes, tomorrow, l.policy.revision).cost
    }
    if (l.receipts.some((r) => r.status === 'missed')) missedApps++
  }

  for (const s of warehouses) {
    const live = w.freight.sites[s].live
    if (!live) continue
    if (live.host === 'cloud') {
      cloudApps++
      cloudBillCents += scenarios[s].peak * 165
    }
    if (live.last && live.last.score.stars < 4) missedApps++
  }

  for (const [id, site] of Object.entries(w.dispatch.routes)) {
    const live = site.live
    if (!live) continue
    if (live.host === 'cloud') {
      cloudApps++
      cloudBillCents += dispatchScenarios[id as keyof typeof dispatchScenarios].peak * 140
    }
    if (live.last && live.last.score.stars < 4) missedApps++
  }

  let freeSlots = 0
  for (const d of ownOrder) {
    if (!w.owned.includes(d)) continue
    const u = usage(w, d)
    freeSlots += Math.max(0, u.maxSlots - u.slots)
  }

  return {
    cash: Math.trunc(w.cash / 100),
    dailyBurn: Math.trunc(dailyBurnCents / 100),
    cloudBill: Math.trunc(cloudBillCents / 100),
    freeSlots,
    cloudApps,
    missedApps,
    maintenanceDue: w.studio.spotlight?.maintenance && !w.studio.spotlight.covered ? 1 : 0,
    marketTomorrow: tomorrow % 3 === 0 ? 1 : 0,
    proCredits: w.credits.pro,
    reviewCredits: w.credits.review,
  }
}

function runAction(w: World, action: OpsAction, sensors: Record<OpsSensor, number>, dryRun: boolean): string {
  switch (action) {
    case 'packOwned': {
      let moved = 0
      for (const s of regularShops) {
        const l = w.studio.apps[s].license
        if (!l || l.host !== 'cloud') continue
        const needed = traffic(w, s, day(w.minute) + 1, l.policy.revision).peak
        const host = ownOrder.find((d) => w.owned.includes(d) && licenseLanes(w, s, d) >= needed)
        if (host && !studioCommand(w, { type: 'license', shop: s, host })) moved++
      }
      for (const s of warehouses) {
        const site = w.freight.sites[s]
        if (!site.live || site.live.host !== 'cloud') continue
        const needed = scenarios[s].peak
        const host = ownOrder.find((d) => w.owned.includes(d) && hostCapacity(w, s, d) >= needed)
        if (host) {
          site.live.host = host
          site.live.lanes = needed
          moved++
        }
      }
      for (const id of Object.keys(w.dispatch.routes) as (keyof typeof dispatchScenarios)[]) {
        const site = w.dispatch.routes[id]
        if (!site.live || site.live.host !== 'cloud') continue
        const needed = dispatchScenarios[id].peak
        const host = ownOrder.find((d) => w.owned.includes(d) && dispatchHostCapacity(w, id, d) >= needed)
        if (host) {
          site.live.host = host
          site.live.lanes = needed
          moved++
        }
      }
      return moved ? `Packed ${moved} app(s) onto owned hardware` : 'No cloud apps fit on owned hardware'
    }
    case 'burstCloud': {
      let moved = 0
      const tomorrow = day(w.minute) + 1
      for (const s of regularShops) {
        const l = w.studio.apps[s].license
        // Respect apps intentionally handed off to client hosting; only burst self-hosted managed apps.
        if (!l || l.host === 'cloud' || l.host === 'client') continue
        const needed = Math.max(
          forecast(s, tomorrow % 3 === 0, l.policy.revision).peak,
          traffic(w, s, tomorrow, l.policy.revision).peak,
        )
        const missed = l.receipts.some((r) => r.status === 'missed')
        if ((missed || l.lanes < needed) && !studioCommand(w, { type: 'license', shop: s, host: 'cloud' }))
          moved++
      }
      for (const s of warehouses) {
        const site = w.freight.sites[s]
        if (!site.live || site.live.host === 'cloud' || site.live.host === 'client') continue
        if (site.live.lanes < scenarios[s].peak || (site.live.last && site.live.last.score.stars < 4)) {
          site.live.host = 'cloud'
          site.live.lanes = scenarios[s].peak
          moved++
        }
      }
      for (const id of Object.keys(w.dispatch.routes) as (keyof typeof dispatchScenarios)[]) {
        const site = w.dispatch.routes[id]
        if (!site.live || site.live.host === 'cloud' || site.live.host === 'client') continue
        if (
          site.live.lanes < dispatchScenarios[id].peak ||
          (site.live.last && site.live.last.score.stars < 4)
        ) {
          site.live.host = 'cloud'
          site.live.lanes = dispatchScenarios[id].peak
          moved++
        }
      }
      return moved ? `Burst ${moved} self-hosted app(s) to cloud` : 'No self-hosted apps needed cloud burst'
    }
    case 'backup': {
      const event = w.studio.spotlight
      if (!event?.maintenance || event.covered) return 'No maintenance backup needed'
      const candidates: ('free' | 'pro' | 'review')[] = [
        ...(w.studio.onCall ? [w.studio.onCall] : []),
        'review',
        'pro',
        'free',
      ]
      const candidate = candidates.find((a) => w.plans.includes(a))
      if (!candidate) return 'No agent available for backup'
      const err = studioCommand(w, { type: 'maintenance', shop: event.shop, agent: candidate })
      return err ? `Backup skipped: ${err}` : `Prepared maintenance backup via ${agents[candidate].name}`
    }
    case 'pauseAgents': {
      const activeShiftAgent = w.studio.active?.agent ?? w.freight.active?.agent ?? w.dispatch.active?.agent
      const paused: string[] = []
      for (const a of ['pro', 'review'] as const) {
        if (w.plans.includes(a) && activeShiftAgent !== a) {
          w.plans = w.plans.filter((p) => p !== a)
          if (w.studio.onCall === a) delete w.studio.onCall
          paused.push(agents[a].name)
        }
      }
      return paused.length ? `Paused ${paused.join(' & ')}` : 'No paid agent plans to pause'
    }
    case 'notify': {
      const msg = `Ops alert · $${sensors.cash} cash · $${sensors.cloudBill}/night cloud · ${sensors.freeSlots} free slots`
      if (!dryRun) notice(w, msg, 'work')
      return msg
    }
  }
}

export function executeCompanyOps(w: World, dryRun = false): OpsRun {
  const sensors = opsSnapshot(w)
  const exec = executeBlocks(
    w.ops.program,
    { event: 'order', mode: 'ops', name: 'Company Ops', quantity: 1, price: 0, paid: 0, sensors },
    { stock: 0, memory: 0 },
  )
  const target = dryRun ? copy(w) : w
  const unique = [...new Set(exec.opsActions)]
  const notes = exec.error
    ? [exec.error]
    : unique.map((action) => runAction(target, action, sensors, dryRun))
  const afterSnap = opsSnapshot(target)
  const run: OpsRun = {
    at: w.minute,
    actions: exec.opsActions,
    summary: notes.length ? notes.join(' · ') : 'No ops actions triggered.',
    trace: exec.trace,
    cycles: exec.cycles,
    cloudBefore: sensors.cloudBill,
    cloudAfter: afterSnap.cloudBill,
    ...(exec.error ? { error: exec.error } : {}),
    sensors,
  }
  w.ops.lastRun = run
  if (!dryRun) {
    w.ops.runs++
    if (exec.error) notice(w, 'Company Ops error · ' + exec.error, 'alert')
    else if (notes.length) notice(w, 'Company Ops · ' + run.summary, 'work')
  }
  return run
}

export function validOps(o: OpsState) {
  const lr = o?.lastRun
  return (
    !!o &&
    typeof o.enabled === 'boolean' &&
    Number.isSafeInteger(o.runs) &&
    o.runs >= 0 &&
    (!lr ||
      (Number.isSafeInteger(lr.at) &&
        Number.isSafeInteger(lr.cycles) &&
        Array.isArray(lr.actions) &&
        Array.isArray(lr.trace) &&
        typeof lr.summary === 'string'))
  )
}
