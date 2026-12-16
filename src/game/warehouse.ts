import { executeBlocks, isNamed, namesIn, sensors, type Frame, type Program, type Sensor } from './blocks'
import { isWarehouse, warehouseTitles, type Warehouse } from './warehouseCatalog'

export type { Warehouse }
export type Gear = 'scanner' | 'buffer' | 'motor'
export const gearInfo = {
  scanner: { name: 'Laser scanner', description: 'Scan one minute faster, down to one minute per box.' },
  buffer: { name: 'Staging rails', description: 'Reserve six places at each loading bay instead of four.' },
  motor: { name: 'Powered lifts', description: 'Load two minutes faster, minimum two. Costs 40¢ per load.' },
} satisfies Record<Gear, object>
export const scenarios = {
  sort: {
    title: warehouseTitles.sort,
    brief: 'Every crate goes to A. Regional freight keeps coming around on the return belt.',
    terms: 'Local (destination 1) goes to A. Regional (2) goes to B. Bay C is closed.',
    goal: 'Load 24 of 30 on time.',
    minimum: 0,
    peak: 3,
    count: 30,
    duration: 120,
  },
  freight: {
    title: warehouseTitles.freight,
    brief: 'A truckload of tool kits just arrived. The small lift can’t handle the heavy ones.',
    terms: 'A takes up to 10 kg. B takes any weight. C takes anything for an extra $7 per box.',
    goal: 'Load 36 of 48 on time and clear $100 line profit.',
    minimum: 10000,
    peak: 6,
    count: 48,
    duration: 156,
  },
  express: {
    title: warehouseTitles.express,
    brief: 'The cold truck leaves in minutes. Save space on the express line for rush orders.',
    terms:
      '1 to A, 2 to B. B stops at minute 40 and reopens at 70. C takes either for $7 extra. Rush (urgent = 1) leaves early.',
    goal: 'Load 42/56 on time, including 9/14 rush. Clear $200 line profit.',
    minimum: 20000,
    peak: 9,
    count: 56,
    duration: 176,
  },
} satisfies Record<Warehouse, object>

export const bays = ['A', 'B', 'C'] as const
export type Bay = (typeof bays)[number]
export type Location = Bay | 'truck' | 'inbound' | 'scan' | 'loop' | 'delivered' | 'lost'
export interface Scan {
  tick: number
  route?: Bay | 'hold'
  sensors: Record<Sensor, number>
  memory: number
  vars?: Record<string, number>
  cycles?: number
  error?: string
  trace: Frame[]
}
export interface Parcel {
  id: number
  destination: number
  weight: number
  urgent: boolean
  arrives: number
  due: number
  location: Location
  cell: number
  work: number
  delivered?: number
  scans: Scan[]
  returns: number
  bay?: Bay
}
export interface Floor {
  shop: Warehouse
  seed: number
  lanes: number
  gear: Gear[]
  tick: number
  duration: number
  done: boolean
  jam: boolean
  blocked: number
  clears: number
  memory: number
  vars?: Record<string, number>
  parcels: Parcel[]
  traceSize: number
  last?: number
  timer?: { tick: number; trace: Frame[]; error?: string }
  ready: number
  stall: number
  wrong: number
  idle: Record<Bay, number>
}
export interface Score {
  total: number
  delivered: number
  onTime: number
  urgent: number
  urgentOnTime: number
  wrong: number
  blocked: number
  loads: Record<Bay, number>
  profit: number
  cost: number
  gross: number
  stars: number
  note: string
  average: number
  throughput: number
  avgCycles: number
  idleTicks: Record<Bay, number>
}

// The floor drawing and simulation share these cell coordinates. The loading conveyors
// pass above the returns lane, which has one merge back into the receiving line.
type Cell = [number, number]
const horizontal = (x: number, y: number, n: number, step = 20): Cell[] =>
  Array.from({ length: n }, (_, i) => [x + step * i, y])
const vertical = (x: number, y: number, n: number, step = 26): Cell[] =>
  Array.from({ length: n }, (_, i) => [x, y + step * i])
export const track: Record<'inbound' | 'scan' | 'loop' | Bay, Cell[]> = {
  inbound: horizontal(40, 112, 6),
  scan: [[160, 112]],
  A: [...vertical(180, 112, 3, -26), ...horizontal(200, 60, 6)],
  B: horizontal(180, 112, 7),
  C: [...vertical(180, 112, 3), ...horizontal(200, 164, 6)],
  loop: [...vertical(320, 60, 7), ...horizontal(300, 216, 11, -20), ...vertical(100, 190, 3, -26)],
}
export const entry = { A: 0, B: 2, C: 4 }
const mergeAt = 3
export const parcelPosition = (p: Parcel): Cell | undefined =>
  p.location === 'delivered' || p.location === 'truck' || p.location === 'lost'
    ? undefined
    : track[p.location][p.cell]

// Shuffle short lots, not individual properties. Each manifest keeps the promised
// heavy / rush counts and starts with a concrete example of the current problem.
export function newFloor(shop: Warehouse, seed: number, lanes: number, gear: Gear[] = []): Floor {
  let state = seed >>> 0
  function random(n: number) {
    state = (Math.imul(1664525, state) + 1013904223) >>> 0
    return Math.floor((state / 0x100000000) * n)
  }
  const { duration, count } = scenarios[shop]
  const parcels: Parcel[] = []
  let arrival = 0
  let rush = 0
  for (let i = 0; i < count; i++) {
    if (i % 4 === 0) rush = i + (i ? random(4) : 1)
    const urgent = shop === 'express' && i === rush
    const destination = i < 2 ? 2 - i : i % 2 ? 3 - parcels[i - 1].destination : 1 + random(2)
    const heavy = shop === 'freight' && (i === 0 || (i > 1 && random(10) < 3))
    const weight = heavy ? 11 + random(13) : 1 + random(10)
    if (i > 2) {
      // Pallets arrive in bursts, with lulls between inbound trucks.
      const cadence = shop === 'sort' ? 3 : 2
      arrival += i % 8 === 0 ? cadence + 5 : cadence - 1 + random(2)
      // Each unloading crew has a fixed pace over a pallet. Keep small bursts
      // but limit cumulative arrival drift so express deadlines stay solvable.
      const expected = Math.floor((i - 2) * (cadence - 0.5) + Math.floor(i / 8) * 5.5)
      arrival = Math.min(expected + 3, Math.max(expected - 3, arrival))
    }
    const due = Math.min(duration, arrival + (urgent ? 23 : shop === 'sort' ? 38 : 45))
    parcels.push({
      id: i + 1,
      destination,
      weight,
      urgent,
      arrives: arrival,
      due,
      location: !i ? 'scan' : i < 3 ? 'inbound' : 'truck',
      cell: i === 1 ? 4 : i === 2 ? 1 : 0,
      work: 0,
      scans: [],
      returns: 0,
    })
  }
  return {
    shop,
    seed,
    lanes,
    gear: [...gear],
    tick: 0,
    duration,
    done: false,
    jam: false,
    blocked: 0,
    clears: 0,
    memory: 0,
    parcels,
    traceSize: 0,
    ready: 1,
    stall: 0,
    wrong: 0,
    idle: { A: 0, B: 0, C: 0 },
  }
}

export function bayRunning(f: Floor, bay: Bay) {
  if (bay === 'C' && f.shop === 'sort') return false
  return !(bay === 'B' && f.shop === 'express' && f.tick >= 40 && f.tick < 70)
}
export function accepts(shop: Warehouse, bay: Bay, p: Parcel) {
  if (shop === 'freight') return bay !== 'A' || p.weight <= 10
  return bay === 'C' ? shop !== 'sort' : p.destination === (bay === 'A' ? 1 : 2)
}
export const capacity = (f: Floor) => (f.gear.includes('buffer') ? 6 : 4)
export const scanInterval = (f: Floor) =>
  Math.max(
    1,
    1 + Math.ceil(scenarios[f.shop].peak / Math.max(1, f.lanes)) - Number(f.gear.includes('scanner')),
  )
export function loadTime(f: Floor, bay: Bay) {
  const base = bay === 'C' ? 3 : f.shop === 'sort' ? 5 : bay === 'A' ? 4 : 6
  return Math.max(2, base - (f.gear.includes('motor') ? 2 : 0))
}
export function getSensors(f: Floor, p?: Parcel): Record<Sensor, number> {
  const queues = { A: 0, B: 0, C: 0 }
  let waiting = 0
  for (const item of f.parcels) {
    if (item.location === 'A' || item.location === 'B' || item.location === 'C') queues[item.location]++
    else if (
      item.arrives <= f.tick &&
      item.location !== 'delivered' &&
      item.location !== 'lost' &&
      item !== p
    )
      waiting++
  }
  const open = (bay: Bay) => Number(bayRunning(f, bay) && queues[bay] < capacity(f))
  return {
    destination: p?.destination ?? 0,
    weight: p?.weight ?? 0,
    urgent: Number(p?.urgent ?? false),
    timeLeft: p ? p.due - f.tick : 0,
    queueA: queues.A,
    queueB: queues.B,
    queueC: queues.C,
    openA: open('A'),
    openB: open('B'),
    openC: open('C'),
    attempts: p?.scans.length ?? 0,
    waiting,
    clock: f.tick,
  }
}

function scan(f: Floor, program: Program, p?: Parcel) {
  // A patch can replace the names in use on the controller. Retire registers
  // from removed blocks so repeated patches cannot balloon the saved trace.
  if (f.vars) {
    const names = namesIn(program)
    f.vars = Object.fromEntries(Object.entries(f.vars).filter(([key]) => isNamed(key) && names.includes(key)))
  }
  const sensors = getSensors(f, p)
  const input = { stock: 0, memory: f.memory, vars: f.vars }
  const run = executeBlocks(
    program,
    {
      event: p ? 'order' : 'return',
      name: p ? '#' + p.id : 'Timer',
      quantity: 1,
      price: 0,
      paid: 0,
      sensors,
    },
    input,
  )
  const { error, trace, route } = run
  if (!p) {
    f.timer = { tick: f.tick, trace, error: route ? 'Only the scanner can route a parcel.' : error }
    if (!f.timer.error) {
      f.memory = run.memory
      f.vars = run.vars
    }
    return
  }
  const s: Scan = {
    tick: f.tick,
    sensors,
    trace,
    cycles: run.cycles,
    route,
    error,
    memory: input.memory,
    vars: input.vars,
  }
  p.scans.push(s)
  f.traceSize += JSON.stringify(trace).length
  // Keep complete recent traces, even for very long loops. Route decisions and
  // sensor readings survive for every box, including pruned instructions.
  if (f.traceSize > 200_000) {
    const oldest = f.parcels
      .flatMap((q) => q.scans)
      .filter((scan) => scan.trace.length)
      .sort((a, b) => a.tick - b.tick)
    for (const old of oldest) {
      if (f.traceSize <= 200_000 || old === s) break
      f.traceSize -= JSON.stringify(old.trace).length
      old.trace = []
    }
  }
  f.last = p.id
  f.ready = f.tick + scanInterval(f)
  if (!s.error && !route) s.error = 'No route. Add a Send block to this path.'
  if (!s.error && route && route !== 'hold') {
    if (!bayRunning(f, route)) s.error = 'Bay ' + route + ' is closed.'
    else if (!sensors[`open${route}`]) s.error = 'Bay ' + route + ' is full.'
    else {
      p.location = route
      p.cell = 0
      p.bay = route
      f.stall = 0
    }
  }
  // A full lane rejects the command. A deliberate hold commits the player's
  // counters and retries at the next scan interval without moving the package.
  if (!s.error) {
    f.memory = run.memory
    f.vars = run.vars
  }
  if (p.location === 'scan') {
    f.stall++
    if (f.stall >= 5) f.jam = true
  }
}

function moveLoop(f: Floor) {
  const returning = f.parcels.filter((p) => p.location === 'loop').sort((a, b) => b.cell - a.cell)
  const arrivals = f.parcels.filter((p) => p.location === 'inbound').sort((a, b) => b.cell - a.cell)
  let next = f.parcels.some((p) => p.location === 'scan') ? track.inbound.length : track.inbound.length + 1
  const head = returning[0]
  const merging = head?.cell === track.loop.length - 1
  for (const item of arrivals) {
    if (merging && item.cell === mergeAt - 1 && next > mergeAt) next = mergeAt
    if (item.cell + 1 < next) item.cell++
    next = item.cell
    if (item.cell === track.inbound.length) {
      item.location = 'scan'
      item.cell = 0
    }
  }
  if (next > 0) {
    const p = f.parcels.find((q) => q.location === 'truck' && q.arrives <= f.tick)
    if (p) p.location = 'inbound'
  }
  next = track.loop.length
  for (const item of returning) {
    if (item === head && merging && !arrivals.some((q) => q.cell === mergeAt)) {
      item.location = 'inbound'
      item.cell = mergeAt
    } else {
      if (item.cell + 1 < next) item.cell++
      next = item.cell
    }
  }
}

function advanceBay(f: Floor, bay: Bay) {
  const running = bayRunning(f, bay)
  const line = f.parcels.filter((p) => p.location === bay).sort((a, b) => b.cell - a.cell)
  if (!line.length) f.idle[bay]++
  let next = track[bay].length
  for (const p of line) {
    if (p.cell === track[bay].length - 1) {
      if (!running) {
        next = p.cell
        continue
      }
      if (p.work < loadTime(f, bay)) p.work++
      if (p.work >= loadTime(f, bay)) {
        if (accepts(f.shop, bay, p)) {
          p.location = 'delivered'
          p.delivered = f.tick
          continue
        }
        // A rejection is a physical return to the induction line. Repeatedly
        // circulating the same box trips the jam sensor ahead of the scanner.
        if (!f.parcels.some((q) => q.location === 'loop' && q.cell === entry[bay])) {
          f.wrong++
          p.returns++
          p.location = 'loop'
          p.cell = entry[bay]
          p.work = 0
          continue
        }
      }
    } else if (p.cell + 1 < next) p.cell++
    next = p.cell
  }
}

// Wages are charged when clearing a stoppage. Ejecting a box to the return
// line buys time to fix the code; it cannot count as a successful delivery.
export function clearJam(f: Floor) {
  if (!f.jam || f.done) return
  const p = f.parcels.find((item) => item.location === 'scan')
  if (!p) return
  const cell = track.loop.findIndex(
    (_, i) => i >= 14 && !f.parcels.some((q) => q.location === 'loop' && q.cell === i),
  )
  if (cell >= 0) {
    p.location = 'loop'
    p.cell = cell
  }
  f.clears++
  f.stall = 0
  f.jam = false
}

export function stepFloor(f: Floor, program: Program) {
  if (f.done) return
  f.tick++
  delete f.last
  moveLoop(f)
  for (const bay of bays) advanceBay(f, bay)
  if (program.return.length && f.tick % (program.interval ?? 10) === 0) scan(f, program)
  const p = f.parcels.find((q) => q.location === 'scan')
  if (p) {
    if (!f.jam && f.tick >= f.ready) scan(f, program, p)
    if (f.jam || f.stall) f.blocked++
    // The dock interlock trips when another rejected load heads to a bay
    // whose return belt is still occupied, or a rejected box comes back.
    if (
      p.bay &&
      p.location === p.bay &&
      !accepts(f.shop, p.bay, p) &&
      (p.returns || f.parcels.some((q) => q.location === 'loop' && q.bay === p.bay && q.returns))
    ) {
      p.scans.at(-1)!.error = 'Repeat rejection at ' + p.bay + '. Check the label before routing again.'
      p.location = 'scan'
      f.jam = true
    }
  }
  f.done =
    f.tick >= f.duration ||
    f.parcels.every((item) => item.location === 'delivered' || item.location === 'lost')
}

export function finishFloor(f: Floor, program: Program) {
  while (!f.done) stepFloor(f, program)
}

export function scoreFloor(f: Floor): Score {
  const delivered = f.parcels.filter((p) => p.delivered !== undefined)
  const timely = delivered.filter((p) => p.delivered! <= p.due)
  const onTime = timely.length
  const urgentOnTime = timely.filter((p) => p.urgent).length
  const urgent = f.parcels.filter((p) => p.urgent).length
  const total = f.parcels.length
  const late = delivered.length - onTime
  const missed = total - delivered.length
  const gross = delivered.reduce((n, p) => n + (p.delivered! > p.due ? 200 : p.urgent ? 1900 : 950), 0)
  const courier = delivered.filter((p) => p.bay === 'C').length
  const handling = f.parcels.reduce((sum, p) => sum + Math.max(0, (p.delivered ?? f.tick) - p.arrives), 0)
  const cost =
    handling * 4 +
    f.wrong * 250 +
    f.clears * 300 +
    f.blocked * 30 +
    courier * 700 +
    delivered.length * (f.gear.includes('motor') ? 140 : 100)
  const profit = gross - cost
  const target = { sort: 24, freight: 36, express: 42 }[f.shop]
  const profitable = profit >= scenarios[f.shop].minimum
  const pass = profitable && onTime >= target && urgentOnTime >= Math.min(urgent, 9)
  const stars = pass
    ? onTime >= total * 0.95 && urgentOnTime === urgent && f.wrong === 0
      ? 5
      : 4
    : Math.min(3, Math.floor((onTime * 4) / target))
  const throughput = Math.round((delivered.length * 600) / Math.max(1, f.tick)) / 10
  const average =
    Math.round(
      (delivered.reduce((n, p) => n + p.delivered! - p.arrives, 0) * 10) / Math.max(1, delivered.length),
    ) / 10
  const s = getSensors(f)
  const note = f.jam
    ? 'Scanner jam. Clear the box and fix its route before it comes back.'
    : f.wrong
      ? f.wrong + ' wrong routes. Check the rejected labels on the return belt.'
      : f.stall
        ? 'The scanner is waiting. ' +
          (f.parcels.find((p) => p.location === 'scan')?.scans.at(-1)?.error ??
            'Your program is holding the next parcel.')
        : f.shop === 'express' && urgentOnTime < 9 && f.done
          ? 'Rush orders missed the truck. Reserve space on C for urgent freight.'
          : f.done && !profitable && courier
            ? 'Express fees cost $' +
              courier * 7 +
              '. Use A and B to reach $' +
              scenarios[f.shop].minimum / 100 +
              ' in line profit.'
            : f.blocked > 3
              ? 'The scanner was blocked for ' + f.blocked + ' min. Check open lanes before routing.'
              : f.done && (missed || late)
                ? (missed ? missed + ' left behind. ' : '') + late + ' late. Watch timeLeft at the scanner.'
                : courier > 0
                  ? 'Express fees cost $' + courier * 7 + '. Try routing more loads through A and B.'
                  : f.done
                    ? 'All shipments on time. Compare processing time and profit with your last run.'
                    : s.queueA + s.queueB + s.queueC + ' packages headed for the docks.'
  const allScans = f.parcels.flatMap((p) => p.scans)
  const avgCycles = allScans.length
    ? Math.round(
        (allScans.reduce((n, sc) => n + (sc.cycles ?? sc.trace.length), 0) * 10) / allScans.length,
      ) / 10
    : 0
  return {
    total,
    loads: {
      A: delivered.filter((p) => p.bay === 'A').length,
      B: delivered.filter((p) => p.bay === 'B').length,
      C: courier,
    },
    delivered: delivered.length,
    onTime,
    urgent,
    urgentOnTime,
    wrong: f.wrong,
    blocked: f.blocked,
    profit,
    gross,
    cost,
    stars,
    note,
    throughput,
    average,
    avgCycles,
    idleTicks: { ...f.idle },
  }
}

// Reader for both paused runs and completed reports. In addition to checking
// field types, reconstruct the manifest and enforce one physical box per cell.
export function validFloor(f: Floor): boolean {
  const integer = (v: number, min = 0, max = 1_000_000) => Number.isSafeInteger(v) && v >= min && v <= max
  if (
    !f ||
    !isWarehouse(f.shop) ||
    !Number.isSafeInteger(f.seed) ||
    !integer(f.lanes, 1, 100) ||
    !Array.isArray(f.gear) ||
    !f.gear.every((g) => Object.hasOwn(gearInfo, g)) ||
    new Set(f.gear).size !== f.gear.length
  )
    return false
  const { count, duration } = scenarios[f.shop]
  if (
    duration !== f.duration ||
    !integer(f.tick, 0, duration) ||
    typeof f.done !== 'boolean' ||
    typeof f.jam !== 'boolean' ||
    ![f.clears, f.wrong, f.blocked, f.stall].every((v) => integer(v, 0, f.tick)) ||
    !f.idle ||
    !bays.every((b) => integer(f.idle[b], 0, f.tick)) ||
    !integer(f.ready, 1, duration + 10) ||
    !integer(f.traceSize, 0, 240_000) ||
    (f.last !== undefined && !integer(f.last, 1, count)) ||
    !Array.isArray(f.parcels) ||
    f.parcels.length !== count
  )
    return false
  const validVars = (vars?: Record<string, number>) =>
    vars === undefined ||
    (!!vars &&
      typeof vars === 'object' &&
      !Array.isArray(vars) &&
      Object.keys(vars).length <= 16 &&
      Object.entries(vars).every(([k, v]) => isNamed(k) && integer(v, -1_000_000)))
  const validTrace = (s: { tick: number; trace: Frame[]; error?: string }) =>
    !!s &&
    integer(s.tick, 1, f.tick) &&
    (s.error === undefined || typeof s.error === 'string') &&
    Array.isArray(s.trace) &&
    s.trace.length <= 128 &&
    s.trace.every(
      (frame) =>
        !!frame &&
        Number.isSafeInteger(frame.id) &&
        typeof frame.text === 'string' &&
        validVars(frame.vars) &&
        [frame.stock, frame.total, frame.payment, frame.memory].every(Number.isSafeInteger),
    )
  if (!validVars(f.vars) || !integer(f.memory, -1_000_000) || (f.timer !== undefined && !validTrace(f.timer)))
    return false
  const manifest = newFloor(f.shop, f.seed, f.lanes)
  const cells = new Set<string>()
  const scans = new Set<number>()
  let jammed = false
  for (const [i, p] of f.parcels.entries()) {
    const initial = manifest.parcels[i]
    if (
      !p ||
      p.id !== initial.id ||
      p.arrives !== initial.arrives ||
      p.due !== initial.due ||
      p.urgent !== initial.urgent ||
      p.weight !== initial.weight ||
      p.destination !== initial.destination ||
      !integer(p.work, 0, loadTime(f, p.bay ?? 'B')) ||
      !integer(p.returns, 0, f.wrong) ||
      (p.bay !== undefined && !bays.includes(p.bay)) ||
      !Array.isArray(p.scans) ||
      p.scans.length > f.tick
    )
      return false
    if (p.location === 'delivered') {
      if (
        !p.bay ||
        !accepts(f.shop, p.bay, p) ||
        p.delivered === undefined ||
        !integer(p.delivered, 1, f.tick)
      )
        return false
    } else {
      if (p.delivered !== undefined) return false
      if (p.location !== 'truck') {
        if (
          p.location === 'lost' ||
          !Object.hasOwn(track, p.location) ||
          !integer(p.cell, 0, track[p.location].length - 1)
        )
          return false
        const key = parcelPosition(p)!.join(',')
        if (cells.has(key)) return false
        cells.add(key)
        if (p.location === 'scan') jammed = true
      }
    }
    for (const s of p.scans) {
      if (
        !validTrace(s) ||
        scans.has(s.tick) ||
        !validVars(s.vars) ||
        !integer(s.memory, -1_000_000) ||
        (s.cycles !== undefined && !integer(s.cycles, 0, 128)) ||
        (s.route !== undefined && s.route !== 'hold' && !bays.includes(s.route)) ||
        !s.sensors ||
        !sensors.every((key) => Number.isSafeInteger(s.sensors[key]))
      )
        return false
      scans.add(s.tick)
    }
  }
  return (
    (!f.jam || jammed) &&
    f.done === (f.tick >= f.duration || f.parcels.every((p) => p.location === 'delivered'))
  )
}
