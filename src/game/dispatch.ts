import {
  dispatchRoutes,
  dispatchSensors,
  type Block,
  executeBlocks,
  validRegisters,
  validTrace,
  type DispatchRoute,
  type DispatchSensor,
  type Frame,
  type Program,
} from './blocks'

export const dispatchIds = ['morningRun', 'harborHaul'] as const
export type DispatchId = (typeof dispatchIds)[number]
export const isDispatch = (s: string): s is DispatchId => (dispatchIds as readonly string[]).includes(s)

export type DispatchGear = 'rack' | 'gps' | 'hybrid'
export const dispatchGearInfo: Record<DispatchGear, { name: string; description: string }> = {
  rack: { name: 'Cargo Racks', description: 'Expand Van 1 to 16 kg and Van 2 to 36 kg capacity.' },
  gps: { name: 'Route Optimizer', description: 'Cut multi-stop round-trip time by 22% and fuel by 15%.' },
  hybrid: { name: 'Hybrid Vans', description: 'Reduce van fuel cost per minute by 35%.' },
}

export const dispatchScenarios: Record<
  DispatchId,
  {
    title: string
    brief: string
    terms: string
    goal: string
    minimum: number
    efficiency: number
    courierLimit: number
    peak: number
    count: number
    duration: number
    onTimeTarget: number
    urgentTarget: number
  }
> = {
  morningRun: {
    title: 'Morning Bakery & Café Run',
    brief:
      'Hot pastry boxes from Maple Street Bakery & café stands. Keep vans moving without wasting half-empty trips.',
    terms:
      'Zone 1 (3m), Zone 2 (5m), Zone 3 (7m). Van 1 holds 12 kg (fast). Van 2 holds 28 kg (batch stops). Reserve bike couriers for rush orders.',
    goal: 'Deliver 18/24 on time, including 4/6 rush, and earn $240 route profit.',
    minimum: 24000,
    efficiency: 34500,
    courierLimit: 6,
    peak: 4,
    count: 24,
    duration: 110,
    onTimeTarget: 18,
    urgentTarget: 4,
  },
  harborHaul: {
    title: 'Harbor Freight Dispatch',
    brief: 'Heavy supply crates from North Dock mixed with urgent downtown drops. Van 1 tops out at 12 kg.',
    terms:
      'Route >12 kg to Van 2 (or upgrade racks). Batch nearby stops on Van 2; protect Van 1 & Courier for urgent orders.',
    goal: 'Deliver 26/34 on time (7/10 rush) and earn $360 route profit.',
    minimum: 36000,
    efficiency: 50000,
    courierLimit: 10,
    peak: 6,
    count: 34,
    duration: 140,
    onTimeTarget: 26,
    urgentTarget: 7,
  },
}

export interface DispatchScan {
  tick: number
  decision?: DispatchRoute
  sensors: Record<DispatchSensor, number>
  memory: number
  vars?: Record<string, number>
  cycles: number
  error?: string
  trace: Frame[]
}

export interface DeliveryOrder {
  id: number
  zone: 1 | 2 | 3
  weight: number
  urgent: boolean
  arrives: number
  due: number
  reward: number
  status: 'queued' | 'staged' | 'enroute' | 'delivered' | 'late' | 'expired'
  assignedTo?: 'van1' | 'van2' | 'courier'
  deliveredAt?: number
  scans: DispatchScan[]
}

export interface VanState {
  id: 'van1' | 'van2'
  zone: number
  departedAt: number
  freeAt: number
  load: number
  stops: number
  orderIds: number[]
  trips: number
}

export interface DispatchBoard {
  shop: DispatchId
  seed: number
  lanes: number
  gear: DispatchGear[]
  tick: number
  duration: number
  done: boolean
  jam: boolean
  blocked: number
  clears: number
  memory: number
  vars?: Record<string, number>
  orders: DeliveryOrder[]
  vans: Record<'van1' | 'van2', VanState>
  courierTrips: number
  fuelCost: number
  courierCost: number
  gross: number
  stall: number
  traceSize?: number
  timer?: { tick: number; trace: Frame[]; error?: string }
}

export interface DispatchScore {
  total: number
  delivered: number
  onTime: number
  urgent: number
  urgentOnTime: number
  late: number
  expired: number
  blocked: number
  fuelCost: number
  courierCost: number
  gross: number
  profit: number
  stars: number
  van1Trips: number
  van2Trips: number
  courierTrips: number
  avgCycles: number
  note: string
}

const zoneDist = [0, 3, 5, 7] as const

export function vanCapacity(van: 'van1' | 'van2', gear: DispatchGear[]) {
  const extra = gear.includes('rack') ? (van === 'van1' ? 4 : 8) : 0
  return (van === 'van1' ? 12 : 28) + extra
}

function tripTimes(
  van: 'van1' | 'van2',
  maxZone: number,
  stops: number,
  gear: DispatchGear[],
  lanes: number,
) {
  const dist = zoneDist[maxZone] ?? 3
  const baseOut = van === 'van1' ? dist + stops : dist + 2 + stops
  const baseTotal = van === 'van1' ? dist * 2 + stops : dist * 2 + 3 + stops
  const gpsScale = gear.includes('gps') && stops > 1 ? 0.78 : 1
  const cpuPenalty = lanes <= 2 ? 2 : lanes >= 6 ? -1 : 0
  const outbound = Math.max(2, Math.round(baseOut * gpsScale) + Math.max(0, cpuPenalty))
  const total = Math.max(outbound + 2, Math.round(baseTotal * gpsScale) + cpuPenalty)
  return { outbound, total }
}

function tripFuel(van: 'van1' | 'van2', mins: number, stops: number, gear: DispatchGear[]) {
  let rate = van === 'van1' ? 55 : 85
  if (gear.includes('hybrid')) rate = Math.round(rate * 0.65)
  if (gear.includes('gps') && stops > 1) rate = Math.round(rate * 0.85)
  return rate * mins
}

function rng(seed: number) {
  let x = seed || 1
  return () => {
    x ^= x << 13
    x ^= x >>> 17
    x ^= x << 5
    return (x >>> 0) / 0x100000000
  }
}

export function newDispatchBoard(
  shop: DispatchId,
  seed: number,
  lanes: number,
  gear: DispatchGear[] = [],
): DispatchBoard {
  const spec = dispatchScenarios[shop]
  const next = rng(seed ^ (shop === 'harborHaul' ? 0x9e3779b9 : 0x517cc1b7))
  const orders: DeliveryOrder[] = []
  let t = 1
  for (let i = 0; i < spec.count; i++) {
    const gap = i === 0 ? 0 : 2 + Math.floor(next() * 3)
    t = Math.min(spec.duration - 28, t + gap)
    const urgent =
      shop === 'harborHaul' ? i % 3 === 1 && orders.filter((o) => o.urgent).length < 10 : i % 4 === 2
    const zone = (((i + Math.floor(next() * 3)) % 3) + 1) as 1 | 2 | 3
    const weight =
      shop === 'morningRun'
        ? 3 + Math.floor(next() * 8)
        : i % 4 === 0
          ? 14 + Math.floor(next() * 7)
          : 4 + Math.floor(next() * 10)
    const slack = urgent ? 18 + Math.floor(next() * 6) : 28 + Math.floor(next() * 14)
    const reward = 1100 + zone * 250 + weight * 45 + (urgent ? 450 : 0)
    orders.push({
      id: i + 1,
      zone,
      weight,
      urgent,
      arrives: t,
      due: t + slack,
      reward,
      status: 'queued',
      scans: [],
    })
  }
  return {
    shop,
    seed,
    lanes,
    gear: [...gear],
    tick: 0,
    duration: spec.duration,
    done: false,
    jam: false,
    blocked: 0,
    clears: 0,
    memory: 0,
    orders,
    vans: {
      van1: { id: 'van1', zone: 0, departedAt: 0, freeAt: 0, load: 0, stops: 0, orderIds: [], trips: 0 },
      van2: { id: 'van2', zone: 0, departedAt: 0, freeAt: 0, load: 0, stops: 0, orderIds: [], trips: 0 },
    },
    courierTrips: 0,
    fuelCost: 0,
    courierCost: 0,
    gross: 0,
    stall: 0,
    traceSize: 0,
  }
}

export function getDispatchSensors(
  board: DispatchBoard,
  order?: DeliveryOrder,
): Record<DispatchSensor, number> {
  const v1 = board.vans.van1
  const v2 = board.vans.van2
  const staged = board.orders.filter((o) => o.status === 'staged').length
  return {
    zone: order?.zone ?? 0,
    weight: order?.weight ?? 0,
    urgent: order ? Number(order.urgent) : 0,
    timeLeft: order ? Math.max(0, order.due - board.tick) : 0,
    van1Free: Number(v1.freeAt <= board.tick),
    van2Free: Number(v2.freeAt <= board.tick),
    van1Load: v1.load,
    van2Load: v2.load,
    van1Zone: v1.zone,
    van2Zone: v2.zone,
    queued: staged,
    courierLeft: courierLeft(board),
    clock: board.tick,
  }
}

function sendVan(board: DispatchBoard, vanId: 'van1' | 'van2', lead: DeliveryOrder) {
  const van = board.vans[vanId]
  const cap = vanCapacity(vanId, board.gear)
  const batch: DeliveryOrder[] = [lead]
  let load = lead.weight

  // Sweep compatible staged orders without delaying an urgent lead order past its deadline
  const candidates = board.orders
    .filter((o) => o.status === 'staged' && o.id !== lead.id)
    .sort((a, b) => Number(b.zone === lead.zone) - Number(a.zone === lead.zone) || a.due - b.due)

  for (const c of candidates) {
    if (batch.length >= 4) break
    if (load + c.weight > cap) continue
    const compatibleZone = c.zone === lead.zone || (vanId === 'van2' && (!lead.urgent || c.zone <= lead.zone))
    if (!compatibleZone) continue
    const nextMaxZone = Math.max(lead.zone, ...batch.map((o) => o.zone), c.zone)
    const nextTimes = tripTimes(vanId, nextMaxZone, batch.length + 1, board.gear, board.lanes)
    const drop = board.tick + nextTimes.outbound
    if (batch.some((o) => o.urgent && drop > o.due) || (c.urgent && drop > c.due)) continue
    batch.push(c)
    load += c.weight
  }

  const maxZone = Math.max(...batch.map((o) => o.zone))
  const times = tripTimes(vanId, maxZone, batch.length, board.gear, board.lanes)
  const fuel = tripFuel(vanId, times.total, batch.length, board.gear)

  board.fuelCost += fuel
  van.zone = maxZone
  van.departedAt = board.tick
  van.freeAt = board.tick + times.total
  van.load = load
  van.stops = batch.length
  van.orderIds = batch.map((o) => o.id)
  van.trips++

  for (const o of batch) {
    o.status = 'enroute'
    o.assignedTo = vanId
    o.deliveredAt = board.tick + times.outbound
  }
}

export const courierRate = 650
export const overflowRate = 2250
export const courierLeft = (board: DispatchBoard) =>
  Math.max(0, dispatchScenarios[board.shop].courierLimit - board.courierTrips)

function sendCourier(board: DispatchBoard, order: DeliveryOrder) {
  order.status = 'enroute'
  order.assignedTo = 'courier'
  order.deliveredAt = board.tick + 6
  board.courierCost += courierLeft(board) ? courierRate : overflowRate
  board.courierTrips++
}

function expire(board: DispatchBoard, order: DeliveryOrder) {
  order.status = 'expired'
  board.gross -= 300
}

function evaluateOrder(board: DispatchBoard, order: DeliveryOrder, program: Program) {
  const sensors = getDispatchSensors(board, order)
  const input = { event: 'order' as const, name: '#' + order.id, quantity: 1, price: 0, paid: 0, sensors }
  const run = executeBlocks(program, input, {
    stock: 0,
    memory: board.memory,
    ...(board.vars ? { vars: board.vars } : {}),
  })
  const decision = run.dispatchTo
  let error = run.error ?? (!decision ? 'Script finished without choosing a dispatch route.' : undefined)

  if (!error && (decision === 'van1' || decision === 'van2')) {
    const van = board.vans[decision]
    const cap = vanCapacity(decision, board.gear)
    if (van.freeAt > board.tick) {
      error = `${decision === 'van1' ? 'Van 1' : 'Van 2'} is currently out until minute ${van.freeAt}.`
      board.stall++
    } else if (order.weight > cap) {
      error = `${order.weight} kg exceeds ${decision === 'van1' ? 'Van 1' : 'Van 2'} limit (${cap} kg).`
      board.stall++
    } else {
      sendVan(board, decision, order)
    }
  } else if (!error && decision === 'courier') {
    if (order.weight > 16) {
      error = `${order.weight} kg is too heavy for Bike Courier (max 16 kg).`
      board.stall++
    } else {
      sendCourier(board, order)
    }
  }
  if (error || decision === 'hold') order.status = 'staged'

  // Keep the original inputs for replay, even if the script changed memory.
  order.scans.push({
    tick: board.tick,
    ...(decision ? { decision } : {}),
    sensors,
    memory: board.memory,
    ...(board.vars ? { vars: { ...board.vars } } : {}),
    cycles: run.cycles,
    ...(error ? { error } : {}),
    trace: run.trace,
  })
  if (!error) {
    board.memory = run.memory
    board.vars = run.vars
  }
  // One budget across all orders. A timer can cause hundreds of retry traces.
  const size = JSON.stringify(run.trace).length
  board.traceSize = (board.traceSize ?? 0) + size
  if (board.traceSize > 200_000) {
    const scans = board.orders.flatMap((o) => o.scans).filter((s) => s.trace.length)
    for (const s of scans.sort((a, b) => a.tick - b.tick)) {
      if (board.traceSize <= 150_000) break
      board.traceSize -= JSON.stringify(s.trace).length
      s.trace = []
    }
  }
}

export function clearDispatchJam(board: DispatchBoard) {
  if (!board.jam) return
  board.jam = false
  board.clears++
  // The two oldest orders leave staging, even if they exceed the bike limit.
  const staged = board.orders.filter((o) => o.status === 'staged').slice(0, 2)
  for (const o of staged) {
    if (o.weight <= 16) sendCourier(board, o)
    else expire(board, o)
  }
}

export function stepDispatch(board: DispatchBoard, program: Program) {
  if (board.done || board.jam) return
  board.tick++

  let vanReturned = false
  for (const id of ['van1', 'van2'] as const) {
    const van = board.vans[id]
    if (van.zone > 0 && van.freeAt <= board.tick) {
      van.zone = 0
      van.load = 0
      van.stops = 0
      van.orderIds = []
      vanReturned = true
    }
  }

  // Complete deliveries when vans reach drop-off zone or couriers arrive
  for (const o of board.orders) {
    if (o.status === 'enroute' && (o.deliveredAt ?? Infinity) <= board.tick) {
      if (board.tick <= o.due) {
        o.status = 'delivered'
        board.gross += o.reward
      } else {
        o.status = 'late'
        board.gross += Math.round(o.reward * 0.5)
      }
    }
  }

  // Expire overdue staged orders
  for (const o of board.orders) {
    if ((o.status === 'staged' || o.status === 'queued') && board.tick > o.due) {
      expire(board, o)
    }
  }

  // Optional periodic timer script
  const timerHit =
    !!(program.return.length || program.interval) && board.tick % (program.interval ?? 10) === 0
  if (timerHit) {
    const sensors = getDispatchSensors(board)
    const run = executeBlocks(
      program,
      { event: 'return', name: 'Dispatch timer', quantity: 1, price: 0, paid: 0, sensors },
      { stock: 0, memory: board.memory, ...(board.vars ? { vars: board.vars } : {}) },
    )
    if (!run.error) {
      board.memory = run.memory
      board.vars = run.vars
    }
    board.timer = { tick: board.tick, trace: run.trace, ...(run.error ? { error: run.error } : {}) }
  }

  // Re-check staged orders whenever a van returns, timer fires, or a van is idle with aging staged cargo
  const anyVanFree = board.vans.van1.freeAt <= board.tick || board.vans.van2.freeAt <= board.tick
  if (vanReturned || timerHit || (anyVanFree && board.tick % 3 === 0)) {
    const stagedList = board.orders.filter((o) => o.status === 'staged')
    for (const o of stagedList) {
      if (o.status !== 'staged') continue
      if (vanReturned || timerHit || o.due - board.tick <= 18) evaluateOrder(board, o, program)
    }
  }

  // Evaluate newly arrived orders
  for (const o of board.orders) {
    if (o.status === 'queued' && o.arrives <= board.tick) {
      evaluateOrder(board, o, program)
    }
  }

  const stagedCount = board.orders.filter((o) => o.status === 'staged').length
  if (stagedCount > 8) {
    board.jam = true
    board.blocked++
  }

  const remaining = board.orders.some(
    (o) => o.status === 'queued' || o.status === 'staged' || o.status === 'enroute',
  )
  if (board.tick >= board.duration || !remaining) {
    // Settle any still-enroute vans at cutoff cleanly
    for (const o of board.orders) {
      if (o.status === 'enroute') {
        o.status = 'late'
        o.deliveredAt = board.tick
        board.gross += Math.round(o.reward * 0.5)
      } else if (o.status === 'queued' || o.status === 'staged') {
        expire(board, o)
      }
    }
    board.jam = false
    board.done = true
  }
}

export function finishDispatch(board: DispatchBoard, program: Program) {
  while (!board.done) {
    if (board.jam) clearDispatchJam(board)
    stepDispatch(board, program)
  }
}

export function scoreDispatch(board: DispatchBoard): DispatchScore {
  const spec = dispatchScenarios[board.shop]
  const total = board.orders.length
  const onTime = board.orders.filter((o) => o.status === 'delivered').length
  const late = board.orders.filter((o) => o.status === 'late').length
  const expired = board.orders.filter((o) => o.status === 'expired').length
  const delivered = onTime + late
  const urgentOrders = board.orders.filter((o) => o.urgent)
  const urgentOnTime = urgentOrders.filter((o) => o.status === 'delivered').length
  const profit = board.gross - board.fuelCost - board.courierCost
  const allScans = board.orders.flatMap((o) => o.scans)
  const avgCycles = allScans.length
    ? Math.round((allScans.reduce((s, sc) => s + sc.cycles, 0) / allScans.length) * 10) / 10
    : 0

  let stars = 1
  if (onTime >= spec.onTimeTarget * 0.7) stars = 2
  if (onTime >= spec.onTimeTarget * 0.9) stars = 3
  if (onTime >= spec.onTimeTarget && urgentOnTime >= spec.urgentTarget && profit >= spec.minimum) stars = 4
  if (
    stars === 4 &&
    onTime >= total - 1 &&
    expired === 0 &&
    profit >= spec.efficiency &&
    urgentOnTime === urgentOrders.length
  )
    stars = 5

  const note =
    stars >= 4
      ? `${onTime}/${total} on time · ${board.vans.van2.trips} Van 2 trips · $${(profit / 100).toFixed(0)} profit.`
      : expired > 0
        ? `${expired} order(s) expired in staging. Check van availability or batch faster.`
        : urgentOnTime < spec.urgentTarget
          ? `Only ${urgentOnTime}/${spec.urgentTarget} required rush orders arrived on time. Check urgent before assigning a van.`
          : profit < spec.minimum
            ? `Route profit below $${spec.minimum / 100}. Batch stops on Van 2. After ${spec.courierLimit} bike trips, each costs $22.50.`
            : `Missed on-time target (${onTime}/${spec.onTimeTarget}). Protect Van 1 or Courier for tight deadlines.`

  return {
    total,
    delivered,
    onTime,
    urgent: urgentOrders.length,
    urgentOnTime,
    late,
    expired,
    blocked: board.blocked,
    fuelCost: board.fuelCost,
    courierCost: board.courierCost,
    gross: board.gross,
    profit,
    stars,
    van1Trips: board.vans.van1.trips,
    van2Trips: board.vans.van2.trips,
    courierTrips: board.courierTrips,
    avgCycles,
    note,
  }
}

export function dispatchStarter(shop: DispatchId): Program {
  return { order: [{ id: 1, op: 'dispatch', to: shop === 'morningRun' ? 'van1' : 'van2' }], return: [] }
}

export function westbridgeDispatch(shop: DispatchId): Program {
  let id = 0
  const send = (to: DispatchRoute) => ({ id: ++id, op: 'dispatch' as const, to })
  const branch = (
    left: DispatchSensor,
    compare: '=' | '>' | '<' | '≤' | '≥',
    right: number,
    yes: Block,
    no: Block,
  ) => ({ id: ++id, op: 'if' as const, left, compare, right, yes: [yes], no: [no] })

  if (shop === 'morningRun') {
    return {
      order: [
        branch(
          'urgent',
          '=',
          1,
          branch('van1Free', '=', 1, send('van1'), send('courier')),
          branch('van2Free', '=', 1, send('van2'), branch('van1Free', '=', 1, send('van1'), send('hold'))),
        ),
      ],
      return: [],
    }
  }
  return {
    order: [
      branch(
        'weight',
        '>',
        12,
        branch('van2Free', '=', 1, send('van2'), send('hold')),
        branch(
          'urgent',
          '=',
          1,
          branch('van1Free', '=', 1, send('van1'), send('courier')),
          branch('van1Free', '=', 1, send('van1'), branch('van2Free', '=', 1, send('van2'), send('hold'))),
        ),
      ),
    ],
    return: [],
  }
}

export function validDispatchGear(items: DispatchGear[]) {
  return (
    Array.isArray(items) &&
    new Set(items).size === items.length &&
    items.every((item) => typeof item === 'string' && Object.hasOwn(dispatchGearInfo, item))
  )
}

export function validDispatchBoard(b: DispatchBoard) {
  if (!b || !isDispatch(b.shop)) return false
  const { count, duration, peak } = dispatchScenarios[b.shop]
  const int = (v: number, min = 0, max = 1_000_000) => Number.isSafeInteger(v) && v >= min && v <= max
  if (
    !int(b.seed, 0, 0xffffffff) ||
    !int(b.lanes, 1, peak) ||
    !validDispatchGear(b.gear) ||
    b.duration !== duration ||
    !int(b.tick, 0, duration) ||
    typeof b.done !== 'boolean' ||
    typeof b.jam !== 'boolean' ||
    ![b.blocked, b.clears, b.stall, b.courierTrips, b.courierCost, b.fuelCost].every((v) => int(v)) ||
    !int(b.gross, -count * 300) ||
    !int(b.memory, -1_000_000) ||
    !validRegisters(b.vars) ||
    (b.traceSize !== undefined && !int(b.traceSize, 0, 200_000)) ||
    !Array.isArray(b.orders) ||
    b.orders.length !== count ||
    !b.vans
  )
    return false

  const validScan = (s: { tick: number; trace: Frame[]; error?: string }) =>
    !!s &&
    int(s.tick, 1, b.tick) &&
    (s.error === undefined || typeof s.error === 'string') &&
    validTrace(s.trace)
  if (b.timer !== undefined && !validScan(b.timer)) return false
  const manifest = newDispatchBoard(b.shop, b.seed, b.lanes)
  for (const [i, o] of b.orders.entries()) {
    const original = manifest.orders[i]
    if (
      !o ||
      o.id !== original.id ||
      o.arrives !== original.arrives ||
      o.zone !== original.zone ||
      o.weight !== original.weight ||
      o.urgent !== original.urgent ||
      o.reward !== original.reward ||
      o.due !== original.due ||
      !['queued', 'staged', 'enroute', 'delivered', 'late', 'expired'].includes(o.status) ||
      (o.status === 'queued') !== o.arrives > b.tick ||
      !Array.isArray(o.scans) ||
      o.scans.length > b.tick
    )
      return false
    if (['enroute', 'delivered', 'late'].includes(o.status)) {
      if (
        !o.assignedTo ||
        !['van1', 'van2', 'courier'].includes(o.assignedTo) ||
        o.deliveredAt === undefined ||
        !int(o.deliveredAt, o.arrives, duration + 20) ||
        (o.status === 'enroute') !== o.deliveredAt > b.tick
      )
        return false
    } else if (o.assignedTo !== undefined || o.deliveredAt !== undefined) return false
    let previous = o.arrives - 1
    for (const s of o.scans) {
      if (
        !validScan(s) ||
        s.tick <= previous ||
        !int(s.cycles, 0, 128) ||
        (s.trace.length && s.trace.length !== s.cycles) ||
        (s.decision !== undefined && !Object.hasOwn(dispatchRoutes, s.decision)) ||
        !validRegisters(s.vars) ||
        !int(s.memory, -1_000_000) ||
        !s.sensors ||
        !dispatchSensors.every(
          (k) =>
            // Earlier schema 4 scans predate the courier allowance.
            (k === 'courierLeft' && s.sensors[k] === undefined) || int(s.sensors[k]),
        )
      )
        return false
      previous = s.tick
    }
  }
  for (const id of ['van1', 'van2'] as const) {
    const v = b.vans[id]
    if (
      !v ||
      v.id !== id ||
      !int(v.zone, 0, 3) ||
      !int(v.departedAt, 0, b.tick) ||
      !int(v.freeAt, v.departedAt, duration + 25) ||
      !int(v.trips, 0, count) ||
      !int(v.load, 0, vanCapacity(id, b.gear)) ||
      !int(v.stops, 0, 4) ||
      !Array.isArray(v.orderIds) ||
      v.orderIds.length !== v.stops ||
      new Set(v.orderIds).size !== v.stops ||
      !v.orderIds.every((n) => int(n, 1, count) && b.orders[n - 1].assignedTo === id) ||
      v.load !== v.orderIds.reduce((kg, n) => kg + b.orders[n - 1].weight, 0)
    )
      return false
  }
  const finished = b.orders.every((o) => ['delivered', 'late', 'expired'].includes(o.status))
  return (
    b.done === finished &&
    (b.done || b.tick < duration) &&
    (!b.jam || b.orders.filter((o) => o.status === 'staged').length > 8)
  )
}
