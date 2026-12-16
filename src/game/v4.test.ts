import { describe, expect, it } from 'vitest'
import { executeBlocks, flatten, rearrange, starter, validProgram, type Block, type Program } from './blocks'
import { DAY } from './content'
import {
  dispatchStarter,
  finishDispatch,
  newDispatchBoard,
  scoreDispatch,
  vanCapacity,
  westbridgeDispatch,
} from './dispatch'
import { dispatchBenchmark, dispatchBonuses, dispatchFees, dispatchSeed } from './dispatchCareer'
import { drills } from './drills'
import { defaultOpsProgram, executeCompanyOps } from './ops'
import { evaluateBid } from './rival'
import { deserialize, serialize } from './save'
import { usage } from './systems'
import type { Command, World } from './types'
import { advanceTo, applyCommand, createWorld } from './world'

function act(w: World, c: Command) {
  const res = applyCommand(w, c)
  expect(res.ok, res.message).toBe(true)
  return res
}

describe('Block VM v4 extensions (modulo, subroutines, cycles)', () => {
  it('supports % modulo and safely rejects modulo by zero', () => {
    const p: Program = {
      order: [
        { id: 1, op: 'math', target: 'total', operator: '=', value: 'quantity' },
        { id: 2, op: 'math', target: 'total', operator: '%', value: 3 },
        { id: 3, op: 'charge', value: 'total' },
        { id: 4, op: 'reply', decision: 'accept' },
      ],
      return: [],
    }
    expect(validProgram(p)).toBe(true)
    const r = executeBlocks(p, { event: 'order', quantity: 7, price: 4, paid: 0, name: 'Test' }, { stock: 10, memory: 0 })
    expect(r.error).toBeUndefined()
    expect(r.payment).toBe(1)
    expect(r.cycles).toBe(4)

    const divZero: Program = {
      order: [{ id: 1, op: 'math', target: 'total', operator: '%', value: 0 }],
      return: [],
    }
    const err = executeBlocks(divZero, { event: 'order', quantity: 5, price: 4, paid: 0, name: 'Zero' }, { stock: 10, memory: 0 })
    expect(err.error).toContain('zero')
  })

  it('executes fn helper subroutines via call and halts infinite recursion safely at 128 ops', () => {
    const p: Program = {
      order: [
        { id: 1, op: 'call' },
        { id: 2, op: 'charge', value: 'total' },
        { id: 3, op: 'reply', decision: 'accept' },
      ],
      return: [],
      fn: [
        { id: 10, op: 'math', target: 'total', operator: '=', value: 'price' },
        { id: 11, op: 'math', target: 'total', operator: '×', value: 'quantity' },
      ],
    }
    expect(validProgram(p)).toBe(true)
    const r = executeBlocks(p, { event: 'order', quantity: 3, price: 5, paid: 0, name: 'Sub' }, { stock: 10, memory: 0 })
    expect(r.error).toBeUndefined()
    expect(r.payment).toBe(15)
    expect(r.cycles).toBe(5)

    // Infinite recursion inside fn stops safely at 128 instructions
    const loop: Program = {
      order: [{ id: 1, op: 'call' }],
      return: [],
      fn: [{ id: 2, op: 'call' }],
    }
    const looped = executeBlocks(loop, { event: 'order', quantity: 1, price: 1, paid: 0, name: 'Loop' }, { stock: 1, memory: 0 })
    expect(looped.error).toContain('128')
    expect(looped.cycles).toBe(128)

    // Rearrange supports editing and cleaning up fn
    const added = rearrange({ order: [], return: [] }, 'fn', 'math', { parent: 0, branch: 'yes', at: 0 })!
    expect(added.fn?.length).toBe(1)
    const removed = rearrange(added, 'fn', added.fn![0].id, null)!
    expect(removed.fn).toBeUndefined()
  })
})

describe('Engineering Drills (Boot.dev mastery challenges)', () => {
  it('rejects starter solutions and awards +40 XP & +1 rep once per solved drill', () => {
    const w = createWorld(42)
    for (const d of drills) {
      expect(d.verify(d.starter).ok, d.id + ' starter should fail').toBe(false)
    }

    const webSol: Program = {
      order: [
        {
          id: 1,
          op: 'if',
          left: 'stock',
          compare: '≥',
          right: 'quantity',
          also: { join: 'and', left: 'quantity', compare: '≤', right: 4 },
          yes: [
            { id: 2, op: 'math', target: 'stock', operator: '−', value: 'quantity' },
            { id: 3, op: 'math', target: 'total', operator: '=', value: 'price' },
            { id: 4, op: 'math', target: 'total', operator: '×', value: 'quantity' },
            { id: 5, op: 'charge', value: 'total' },
            { id: 6, op: 'reply', decision: 'accept' },
          ],
          no: [{ id: 7, op: 'reply', decision: 'decline' }],
        },
      ],
      return: [],
    }

    const dataSol: Program = {
      order: [
        { id: 1, op: 'math', target: 'memory', operator: '+', value: 1 },
        { id: 2, op: 'math', target: '$m', operator: '=', value: 'memory' },
        { id: 3, op: 'math', target: '$m', operator: '%', value: 3 },
        { id: 4, op: 'math', target: 'total', operator: '=', value: 'price' },
        { id: 5, op: 'math', target: 'total', operator: '×', value: 'quantity' },
        {
          id: 6,
          op: 'if',
          left: '$m',
          compare: '=',
          right: 0,
          yes: [{ id: 7, op: 'math', target: 'total', operator: '−', value: 1 }],
          no: [],
        },
        { id: 8, op: 'charge', value: 'total' },
        { id: 9, op: 'reply', decision: 'accept' },
      ],
      return: [],
    }

    const opsSol: Program = {
      order: [
        {
          id: 1,
          op: 'if',
          left: 'cash',
          compare: '<',
          right: 100,
          yes: [{ id: 2, op: 'ops', action: 'pauseAgents' }],
          no: [
            {
              id: 3,
              op: 'if',
              left: 'maintenanceDue',
              compare: '=',
              right: 1,
              yes: [{ id: 4, op: 'ops', action: 'backup' }],
              no: [],
            },
            {
              id: 5,
              op: 'if',
              left: 'marketTomorrow',
              compare: '=',
              right: 1,
              also: { join: 'and', left: 'freeSlots', compare: '=', right: 0 },
              yes: [{ id: 6, op: 'ops', action: 'burstCloud' }],
              no: [{ id: 7, op: 'ops', action: 'packOwned' }],
            },
          ],
        },
      ],
      return: [],
    }

    const orchSol: Program = {
      order: [
        {
          id: 1,
          op: 'if',
          left: 'urgent',
          compare: '=',
          right: 1,
          yes: [
            {
              id: 2,
              op: 'if',
              left: 'openC',
              compare: '=',
              right: 1,
              yes: [{ id: 3, op: 'route', route: 'C' }],
              no: [{ id: 4, op: 'route', route: 'A' }],
            },
          ],
          no: [
            {
              id: 5,
              op: 'if',
              left: 'destination',
              compare: '=',
              right: 1,
              also: { join: 'and', left: 'openA', compare: '=', right: 1 },
              yes: [{ id: 6, op: 'route', route: 'A' }],
              no: [
                {
                  id: 7,
                  op: 'if',
                  left: 'openB',
                  compare: '=',
                  right: 1,
                  yes: [{ id: 8, op: 'route', route: 'B' }],
                  no: [{ id: 9, op: 'route', route: 'hold' }],
                },
              ],
            },
          ],
        },
      ],
      return: [],
    }

    const bizSol: Program = {
      order: [
        {
          id: 1,
          op: 'if',
          left: 'stock',
          compare: '≥',
          right: 'quantity',
          yes: [
            { id: 2, op: 'math', target: 'stock', operator: '−', value: 'quantity' },
            { id: 3, op: 'math', target: 'total', operator: '=', value: 'price' },
            {
              id: 4,
              op: 'if',
              left: 'quantity',
              compare: '≥',
              right: 5,
              yes: [{ id: 5, op: 'math', target: 'total', operator: '−', value: 2 }],
              no: [],
            },
            { id: 6, op: 'math', target: 'total', operator: '×', value: 'quantity' },
            {
              id: 7,
              op: 'if',
              left: 'quantity',
              compare: '<',
              right: 3,
              yes: [{ id: 8, op: 'math', target: 'total', operator: '+', value: 3 }],
              no: [],
            },
            { id: 9, op: 'charge', value: 'total' },
            { id: 10, op: 'reply', decision: 'accept' },
          ],
          no: [{ id: 11, op: 'reply', decision: 'decline' }],
        },
      ],
      return: [],
    }

    for (const [id, program] of [
      ['drill-web', webSol],
      ['drill-data', dataSol],
      ['drill-ops', opsSol],
      ['drill-orch', orchSol],
      ['drill-biz', bizSol],
    ] as const) {
      act(w, { type: 'runDrill', id, program })
    }
    expect(w.drills).toHaveLength(5)
    expect(w.skills).toEqual({ Web: 40, Data: 40, Operations: 40, Orchestration: 40, Business: 40 })
    expect(w.rep).toBe(5)
    // Repeating a drill does not double-award XP or rep
    act(w, { type: 'runDrill', id: 'drill-web', program: webSol })
    expect(w.skills.Web).toBe(40)
    expect(w.rep).toBe(5)
  })
})

describe('Delivery Dispatch simulation and career loop', () => {
  // Clean depth <= 5 batching controller (early-return structure, realistic player code!)
  const smartBatchProgram: Program = {
    order: [
      {
        id: 1,
        op: 'if',
        left: 'weight',
        compare: '>',
        right: 12,
        yes: [
          {
            id: 2,
            op: 'if',
            left: 'van2Free',
            compare: '=',
            right: 1,
            yes: [{ id: 3, op: 'dispatch', to: 'van2' }],
            no: [{ id: 4, op: 'dispatch', to: 'hold' }],
          },
        ],
        no: [],
      },
      {
        id: 5,
        op: 'if',
        left: 'urgent',
        compare: '=',
        right: 1,
        yes: [
          {
            id: 6,
            op: 'if',
            left: 'van1Free',
            compare: '=',
            right: 1,
            yes: [{ id: 7, op: 'dispatch', to: 'van1' }],
            no: [
              {
                id: 8,
                op: 'if',
                left: 'timeLeft',
                compare: '≤',
                right: 16,
                yes: [{ id: 9, op: 'dispatch', to: 'courier' }],
                no: [{ id: 10, op: 'dispatch', to: 'hold' }],
              },
            ],
          },
        ],
        no: [],
      },
      {
        id: 11,
        op: 'if',
        left: 'queued',
        compare: '≥',
        right: 2,
        also: { join: 'and', left: 'van2Free', compare: '=', right: 1 },
        yes: [{ id: 12, op: 'dispatch', to: 'van2' }],
        no: [],
      },
      {
        id: 13,
        op: 'if',
        left: 'timeLeft',
        compare: '≤',
        right: 20,
        yes: [
          {
            id: 14,
            op: 'if',
            left: 'van1Free',
            compare: '=',
            right: 1,
            yes: [{ id: 15, op: 'dispatch', to: 'van1' }],
            no: [
              {
                id: 16,
                op: 'if',
                left: 'van2Free',
                compare: '=',
                right: 1,
                yes: [{ id: 17, op: 'dispatch', to: 'van2' }],
                no: [{ id: 18, op: 'dispatch', to: 'hold' }],
              },
            ],
          },
        ],
        no: [{ id: 19, op: 'dispatch', to: 'hold' }],
      },
    ],
    return: [],
    interval: 4,
  }

  it('produces measurably different profit between naive starter, Westbridge, and a batching controller', () => {
    const seed = 777
    const naive = dispatchBenchmark('morningRun', dispatchStarter('morningRun'), seed, 4, [])
    const rival = dispatchBenchmark('morningRun', westbridgeDispatch('morningRun'), seed, 4, [])
    const smart = dispatchBenchmark('morningRun', smartBatchProgram, seed, 4, [])

    expect(smart.stars).toBeGreaterThanOrEqual(4)
    expect(smart.profit).toBeGreaterThan(naive.profit)
    expect(smart.profit).toBeGreaterThan(rival.profit)

    // Hardware capacity (lanes) meaningfully affects dispatch turnaround
    const slowCpu = dispatchBenchmark('harborHaul', smartBatchProgram, seed, 2, ['gps'])
    const fastCpu = dispatchBenchmark('harborHaul', smartBatchProgram, seed, 6, ['gps'])
    expect(fastCpu.onTime).toBeGreaterThanOrEqual(slowCpu.onTime)
    expect(vanCapacity('van1', ['rack'])).toBe(16)
    expect(vanCapacity('van2', ['rack'])).toBe(36)
  })

  it('completes a paid dispatch run, pays fee & bonus, publishes nightly, and round-trips schema 4 saves', () => {
    let w = createWorld(91)
    w.cash = 100000
    act(w, { type: 'dispatch', route: 'morningRun', action: 'script', program: smartBatchProgram })
    act(w, { type: 'dispatch', route: 'morningRun', action: 'start', rig: 'cloud', gear: ['hybrid'], agent: null })
    // Mid-run serialization must validate strictly
    w = deserialize(serialize(w))
    expect(w.dispatch.active?.shop).toBe('morningRun')
    while (w.dispatch.active) act(w, { type: 'advance', minutes: 'next' })

    const site = w.dispatch.routes.morningRun
    expect(site.accepted).toBeDefined()
    expect(site.result?.fee).toBe(dispatchFees.morningRun)
    expect(site.result?.bonus).toBe(dispatchBonuses.morningRun)
    expect(site.bestStars).toBeGreaterThanOrEqual(4)

    act(w, { type: 'dispatch', route: 'morningRun', action: 'publish', host: 'cloud', gear: [] })
    advanceTo(w, DAY)
    expect(w.dispatch.routes.morningRun.live?.days).toBe(1)
    const saved = deserialize(serialize(w))
    expect(saved.dispatch.routes.morningRun.live?.days).toBe(1)
    expect(dispatchSeed(saved, 'morningRun')).toBe(dispatchSeed(w, 'morningRun'))

    // Sanity check board completion helper
    const board = newDispatchBoard('harborHaul', 55, 6, ['rack', 'gps', 'hybrid'])
    finishDispatch(board, smartBatchProgram)
    expect(board.done).toBe(true)
    expect(scoreDispatch(board).stars).toBeGreaterThanOrEqual(4)
  })
})

describe('Internal Tools (Company Ops), Workspace Loft, Agent Drafts & Westbridge Contracts', () => {
  it('runs Dry Run without mutating live hosting, then packs cloud apps onto owned server when applied', () => {
    const w = createWorld(19)
    w.cash = 120000
    // Fix and deliver C01 on cloud
    const fixed = starter()
    const charge = flatten(fixed.order).find((b) => b.op === 'charge')!
    if (charge.op === 'charge') charge.value = 'total'
    act(w, { type: 'script', shop: 'C01', program: fixed })
    act(w, { type: 'openShift', shop: 'C01', busy: false, rig: 'notebook', agent: null })
    while (w.studio.active) act(w, { type: 'advance', minutes: 'next' })
    act(w, { type: 'license', shop: 'C01', host: 'cloud' })
    act(w, { type: 'buy', item: 'server' })

    // Program Company Ops to pack cloud apps onto owned hardware
    const packScript: Program = {
      order: [{ id: 1, op: 'ops', action: 'packOwned' }],
      return: [],
    }
    act(w, { type: 'ops', action: 'save', program: packScript })
    const dry = executeCompanyOps(w, true)
    expect(dry.cloudBefore).toBeGreaterThan(dry.cloudAfter)
    // Dry run must NOT have mutated actual host
    expect(w.studio.apps.C01.license?.host).toBe('cloud')

    // Apply now actually moves C01 from cloud onto Mini home server
    act(w, { type: 'ops', action: 'runNow' })
    expect(w.studio.apps.C01.license?.host).toBe('server')
    expect(w.ops.runs).toBe(1)

    // Default ops script is valid
    expect(validProgram(defaultOpsProgram())).toBe(true)
  })

  it('supports company rename, personal decor, optional Loft office cooling headroom & downsizing, and agent drafts', () => {
    const w = createWorld(27)
    w.cash = 200000
    act(w, { type: 'renameCompany', name: 'Carmack & Co' })
    expect(w.company).toBe('Carmack & Co')

    act(w, { type: 'buy', item: 'server' })
    expect(usage(w, 'server').maxSlots).toBe(6)
    expect(usage(w, 'server').maxRam).toBe(24)

    act(w, { type: 'buyDecor', item: 'plant' })
    act(w, { type: 'buyDecor', item: 'loft' })
    expect(usage(w, 'server').maxSlots).toBe(8)
    expect(usage(w, 'server').maxRam).toBe(32)

    // Daily rent ($25) bills at midnight
    const cashBeforeMidnight = w.cash
    advanceTo(w, DAY)
    expect(w.cash).toBe(cashBeforeMidnight - 2500)

    // Can close lease cleanly when usage fits base server
    act(w, { type: 'sellDecor', item: 'loft' })
    expect(w.decor.includes('loft')).toBe(false)
    expect(usage(w, 'server').maxSlots).toBe(6)

    // Implementer generates an editable draft with a catchable edge case
    act(w, { type: 'plan', agent: 'pro' })
    act(w, { type: 'agentDraft', shop: 'C04' })
    expect(w.studio.apps.C04.draft.order.length).toBeGreaterThan(0)
    expect(validProgram(w.studio.apps.C04.draft)).toBe(true)

    const rt = deserialize(serialize(w))
    expect(rt.company).toBe('Carmack & Co')
    expect(rt.decor).toEqual(['plant'])
  })

  it('evaluates Westbridge bids deterministically and pays ONLY after real 4-star delivery in Studio', () => {
    const w = createWorld(33)
    // Deliver C01 first so competitive bids unlock
    const fixed = starter()
    const charge = flatten(fixed.order).find((b) => b.op === 'charge')!
    if (charge.op === 'charge') charge.value = 'total'
    act(w, { type: 'script', shop: 'C01', program: fixed })
    act(w, { type: 'openShift', shop: 'C01', busy: false, rig: 'notebook', agent: null })
    while (w.studio.active) act(w, { type: 'advance', minutes: 'next' })

    // Inject a realistic tender for C01 and test deterministic evaluation
    w.rival.bids.push({
      id: 'test-bid-1',
      client: 'Harbor Press',
      sector: 'Order Counter',
      title: 'Takeover · Bakery checkout',
      detail: 'Westbridge dropped traffic.',
      target: 'C01',
      baseFee: 14000,
      rivalFee: 16000,
      rivalTrust: 2,
      createdDay: 1,
      expiresDay: 4,
      takeover: true,
    })
    const evalWin = evaluateBid(w, w.rival.bids[0], 0)
    expect(evalWin.willWin).toBe(true)

    const cashBeforeBid = w.cash
    act(w, { type: 'bid', id: 'test-bid-1', discount: 0 })
    // Crucial: winning the bid pays ZERO upfront fake money!
    expect(w.cash).toBe(cashBeforeBid)
    expect(w.rival.awarded).toHaveLength(1)

    // Now actually run a real 4★ shift on C01 in Studio -> contract fulfills and pays!
    act(w, { type: 'openShift', shop: 'C01', busy: false, rig: 'notebook', agent: null })
    while (w.studio.active) act(w, { type: 'advance', minutes: 'next' })
    expect(w.rival.awarded).toHaveLength(0)
    expect(w.rival.lost).toBe(1)
    expect(w.cash).toBe(cashBeforeBid + 14000)
    expect(w.rival.accounts.some((a) => a.name === 'Harbor Press')).toBe(false)

    // Round-trip save check
    const rt = deserialize(serialize(w))
    expect(rt.rival.lost).toBe(1)
  })
})
