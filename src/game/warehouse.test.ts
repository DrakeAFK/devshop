import { expect, it } from 'vitest'
import { validProgram, type Block, type Comparison, type Program, type Route, type Value } from './blocks'
import { warehouseStarter } from './warehouseCatalog'
import {
  capacity,
  clearJam,
  finishFloor,
  getSensors,
  newFloor,
  parcelPosition,
  scanInterval,
  scenarios,
  scoreFloor,
  stepFloor,
  validFloor,
  type Floor,
  type Gear,
  type Warehouse,
} from './warehouse'

// All the strategies in these tests are ordinary stacks editable in Studio.
let serial = 0
function route(bay: Route): Block {
  return { id: ++serial, op: 'route', route: bay }
}
function branch(left: Value, compare: Comparison, right: Value, yes: Block, no: Block): Block {
  return { id: ++serial, op: 'if', left, compare, right, yes: [yes], no: [no] }
}
function strategy(order: Block): Program {
  return { order: [order], return: [] }
}
function fallback() {
  return branch('openB', '=', 1, route('B'), route('C'))
}
const repaired = strategy(branch('destination', '=', 1, route('A'), route('B')))
const basic = strategy(branch('weight', '>', 10, fallback(), branch('openA', '=', 1, route('A'), route('C'))))
const balanced = strategy(
  branch('weight', '>', 10, fallback(), branch('queueB', '<', 'queueA', route('B'), route('A'))),
)
const priority = strategy(
  branch('urgent', '=', 1, route('C'), branch('destination', '=', 1, route('A'), fallback())),
)
function run(shop: Warehouse, code: Program, seed = 42, gear: Gear[] = []) {
  const f = newFloor(shop, seed, scenarios[shop].peak, gear)
  finishFloor(f, code)
  return scoreFloor(f)
}

it('traces rejected loads through the return belt, clears a stoppage and repairs only future scans', () => {
  const f = newFloor('sort', 42, 3)
  const broken = warehouseStarter('sort')
  while (!f.jam && !f.done) stepFloor(f, broken)
  expect(f.jam).toBe(true)
  expect(f.blocked).toBeGreaterThan(0)
  const first = f.parcels[0]
  expect(first.location).toBe('loop')
  expect(first.scans[0]).toMatchObject({ route: 'A', sensors: { destination: 2 } })
  expect(first.scans[0].trace.at(-1)?.text).toContain('Bay A')
  expect(validFloor(f)).toBe(true)
  const abandoned: Floor = JSON.parse(JSON.stringify(f))
  finishFloor(abandoned, broken)
  expect(scoreFloor(abandoned).stars).toBeLessThan(4)
  clearJam(f)
  clearJam(f)
  expect(f.clears).toBe(1)
  finishFloor(f, repaired)
  expect(first.scans.map((s) => s.route)).toEqual(['A', 'B'])
  expect(scoreFloor(f)).toMatchObject({ delivered: 30, stars: 4 })
  expect(run('sort', repaired).profit).toBeGreaterThan(scoreFloor(f).profit)
})

it('keeps a single parcel per belt cell through blockages, merges and multiple interventions', () => {
  const floor = newFloor('sort', 23, 3, ['motor', 'scanner', 'buffer'])
  while (!floor.done) {
    stepFloor(floor, warehouseStarter('sort'))
    const positions = floor.parcels
      .map(parcelPosition)
      .filter(Boolean)
      .map((p) => p!.join(','))
    expect(new Set(positions).size).toBe(positions.length)
    expect(validFloor(floor)).toBe(true)
    if (floor.jam) clearJam(floor)
  }
  expect(floor.clears).toBeGreaterThan(1)
  expect(floor.wrong).toBeGreaterThan(1)
})

it('makes throughput and profit respond to reservations, investments and changes to the same code', () => {
  const f = newFloor('freight', 42, 6)
  const crowded = newFloor('freight', 42, 3)
  expect(scanInterval(crowded)).toBeGreaterThan(scanInterval(f))
  expect(scanInterval(newFloor('freight', 42, 3, ['scanner']))).toBe(scanInterval(f))
  expect(capacity(newFloor('freight', 42, 6, ['buffer']))).toBeGreaterThan(capacity(f))
  finishFloor(f, warehouseStarter('freight'))
  finishFloor(crowded, balanced)
  const ordinary = run('freight', basic)
  const better = run('freight', balanced)
  expect(scoreFloor(f).stars).toBeLessThan(4)
  expect(scoreFloor(crowded).onTime).toBeLessThan(better.onTime)
  expect(ordinary.stars).toBeGreaterThanOrEqual(4)
  expect(better.stars).toBeGreaterThanOrEqual(4)
  expect(better.profit).toBeGreaterThan(ordinary.profit + 4000)
  expect(better.cost).toBeLessThan(ordinary.cost)
  const courierOnly = run('freight', strategy(route('C')), 42, ['motor'])
  expect(courierOnly.onTime).toBe(48)
  expect(courierOnly.profit).toBeLessThan(ordinary.profit / 3)
})

it('runs the optional timer before simultaneous scans, preserves typed registers and replays exact outcomes', () => {
  const f = newFloor('express', 123, 9, ['buffer'])
  const code: Program = {
    ...priority,
    interval: 1,
    return: [
      { id: ++serial, op: 'math', target: '$clock', operator: '=', value: 'clock' },
      { id: ++serial, op: 'math', target: 'memory', operator: '+', value: 1 },
    ],
  }
  expect(validProgram(code)).toBe(true)
  for (let i = 0; i < 40; i++) stepFloor(f, code)
  expect(f.timer?.tick).toBe(40)
  expect(f.parcels[0].scans[0]).toMatchObject({ tick: 1, vars: { $clock: 1 }, memory: 1 })
  expect(getSensors(f).openB).toBe(0)
  const loaded: Floor = JSON.parse(JSON.stringify(f))
  expect(validFloor(loaded)).toBe(true)
  finishFloor(loaded, code)
  while (!f.done) stepFloor(f, code)
  expect(loaded).toEqual(f)
  expect(loaded.memory).toBe(loaded.tick)
  expect(getSensors(loaded).openB).toBe(1)
  expect(scoreFloor(loaded).urgentOnTime).toBeGreaterThanOrEqual(9)
  loaded.parcels[0].due++
  expect(validFloor(loaded)).toBe(false)
})

it('delivers seeded jobs using the advertised base tools and real routes', () => {
  for (const p of [repaired, basic, balanced, priority]) expect(validProgram(p)).toBe(true)
  for (let i = 0; i < 24; i++) {
    const seed = Math.imul(i, 72146341) >>> 0
    expect(run('sort', repaired, seed).stars).toBe(5)
    expect(run('freight', basic, seed).stars).toBeGreaterThanOrEqual(4)
    expect(run('freight', balanced, seed).stars).toBeGreaterThanOrEqual(4)
    expect(run('express', priority, seed, ['buffer']).stars).toBeGreaterThanOrEqual(4)
  }
})

it('caps trace data in a pathological run while keeping the latest decision inspectable', () => {
  const writes: Block[] = Array.from({ length: 16 }, (_, i) => ({
    id: ++serial,
    op: 'math',
    target: `$registerValue${i}`,
    operator: '=',
    value: 9999,
  }))
  const code: Program = {
    order: [
      ...writes,
      {
        op: 'repeat',
        id: ++serial,
        times: 32,
        yes: [
          { id: ++serial, op: 'log', value: 'queueA' },
          { id: ++serial, op: 'log', value: 'openA' },
          { id: ++serial, op: 'log', value: 'clock' },
        ],
      },
      route('hold'),
    ],
    return: [],
  }
  expect(validProgram(code)).toBe(true)
  const f = newFloor('express', 14, 9, ['scanner'])
  while (!f.done) {
    stepFloor(f, code)
    if (f.jam) clearJam(f)
  }
  expect(validFloor(f)).toBe(true)
  expect(JSON.stringify(f).length).toBeLessThan(500_000)
  expect(
    f.parcels
      .flatMap((p) => p.scans)
      .find((s) => s.tick === f.tick)
      ?.trace.at(-1)?.text,
  ).toMatch(/Hold/)
})
