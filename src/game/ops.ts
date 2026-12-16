import {
  executeBlocks,
  opsActions,
  opsSensors,
  validTrace,
  type Frame,
  type OpsAction,
  type OpsSensor,
  type Program,
} from './blocks'
import { agents, day, decorItems, devices } from './content'
import { copy } from './runtime'
import { dispatchScenarios, dispatchIds } from './dispatchCareer'
import { hosting, projection, regularShops, studioCommand, traffic, venues, type LicenseHost } from './studio'
import { slotFree, usage } from './systems'
import type { Device, World } from './types'
import { scenarios } from './warehouse'
import { warehouses } from './warehouseCareer'
import { maintenanceCredits } from './expansion'
import { notice } from './world'

export interface OpsRun {
  at: number
  moves?: string[]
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

  for (const id of dispatchIds) {
    const live = w.dispatch.routes[id].live
    if (!live) continue
    if (live.host === 'cloud') {
      cloudApps++
      cloudBillCents += dispatchScenarios[id].peak * 140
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
    maintenanceDue:
      w.studio.spotlight?.maintenance &&
      !w.studio.spotlight.covered &&
      w.studio.apps[w.studio.spotlight.shop].license &&
      w.studio.apps[w.studio.spotlight.shop].license?.host !== 'client'
        ? 1
        : 0,
    marketTomorrow: tomorrow % 3 === 0 ? 1 : 0,
    proCredits: w.credits.pro,
    reviewCredits: w.credits.review,
  }
}

// Only move the running release. Calling publish here could deploy newer work without consent.
function managedApps(w: World) {
  const apps: { live: { host: LicenseHost; lanes: number }; title: string; needed: number }[] = []
  const tomorrow = day(w.minute) + 1
  for (const shop of regularShops) {
    const live = w.studio.apps[shop].license
    if (!live || live.host === 'client') continue
    const needed = traffic(w, shop, tomorrow, live.policy.revision).peak
    apps.push({ live, title: venues[shop].title, needed })
  }
  for (const shop of warehouses) {
    const live = w.freight.sites[shop].live
    if (!live || live.host === 'client') continue
    apps.push({ live, title: scenarios[shop].title, needed: scenarios[shop].peak })
  }
  for (const id of dispatchIds) {
    const live = w.dispatch.routes[id].live
    if (!live || live.host === 'client') continue
    apps.push({ live, title: dispatchScenarios[id].title, needed: dispatchScenarios[id].peak })
  }
  return apps
}

function runAction(
  w: World,
  action: OpsAction,
  sensors: Record<OpsSensor, number>,
  moves: string[],
  dryRun: boolean,
): string {
  switch (action) {
    case 'packOwned':
    case 'burstCloud': {
      let moved = 0
      for (const { live, title, needed } of managedApps(w)) {
        if (action === 'packOwned') {
          if (live.host !== 'cloud') continue
          const host = ownOrder.find((d) => w.owned.includes(d) && hosting(w, d, needed).lanes >= needed)
          if (!host) continue
          live.host = host
        } else {
          if (live.host === 'cloud' || live.lanes >= needed) continue
          live.host = 'cloud'
        }
        live.lanes = needed
        const name = live.host === 'cloud' ? 'Cloud' : devices[live.host].name
        moves.push(`${title} → ${name} · ${needed} slots`)
        moved++
      }
      if (action === 'packOwned')
        return moved ? `Packed ${moved} app(s) onto owned hardware` : 'No cloud apps fit on owned hardware'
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
      const candidate = candidates.find(
        (a) => w.plans.includes(a) && slotFree(w, a) && w.credits[a] >= maintenanceCredits,
      )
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
  const moves: string[] = []
  const notes = exec.error
    ? [exec.error]
    : unique.map((action) => runAction(target, action, sensors, moves, dryRun))
  const afterSnap = opsSnapshot(target)
  const desk = usage(target, target.dev)
  if (moves.length && (desk.slots >= desk.maxSlots || desk.ram >= desk.maxRam))
    moves.push(`${devices[target.dev].name} has no space left for paid shifts.`)
  const run: OpsRun = {
    moves,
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
  if (!dryRun) {
    w.ops.lastRun = run
    w.ops.runs++
    if (exec.error) notice(w, 'Company Ops error · ' + exec.error, 'alert')
    else if (moves.length) notice(w, 'Company Ops · ' + moves.join(' · '), 'work')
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
    (lr === undefined ||
      (Number.isSafeInteger(lr.at) &&
        (lr.moves === undefined ||
          (Array.isArray(lr.moves) && lr.moves.every((m) => typeof m === 'string'))) &&
        validTrace(lr.trace) &&
        lr.cycles === lr.trace.length &&
        Array.isArray(lr.actions) &&
        lr.actions.length <= lr.cycles &&
        lr.actions.every((a) => typeof a === 'string' && Object.hasOwn(opsActions, a)) &&
        [lr.cloudBefore, lr.cloudAfter].every(Number.isSafeInteger) &&
        !!lr.sensors &&
        opsSensors.every((k) => Number.isSafeInteger(lr.sensors[k])) &&
        (lr.error === undefined || typeof lr.error === 'string') &&
        typeof lr.summary === 'string'))
  )
}
