import { describe, expect, it } from 'vitest'
import type { Program } from './blocks'
import { DAY } from './content'
import {
  courierRate,
  dispatchIds,
  dispatchScenarios,
  finishDispatch,
  newDispatchBoard,
  overflowRate,
  scoreDispatch,
  stepDispatch,
  validDispatchBoard,
  westbridgeDispatch,
} from './dispatch'
import { dispatchBenchmark, dispatchLiveIncome, dispatchQuote, dispatchShare } from './dispatchCareer'
import { deserialize, serialize } from './save'
import type { Command, World } from './types'
import { advanceTo, applyCommand, createWorld } from './world'

const start = {
  type: 'dispatch',
  action: 'start',
  route: 'morningRun',
  rig: 'notebook',
  gear: [],
  agent: null,
} satisfies Command
const finish = { type: 'advance', minutes: 110, finishLine: true } satisfies Command
const publish = {
  type: 'dispatch',
  action: 'publish',
  route: 'morningRun',
  host: 'cloud',
  gear: [],
} satisfies Command
const courier: Program = { order: [{ op: 'dispatch', id: 1, to: 'courier' }], return: [] }
const hold: Program = { order: [{ op: 'dispatch', id: 1, to: 'hold' }], return: [] }
const script = (w: World, program: Program) => applyCommand(w, { ...start, action: 'script', program })
const reload = (w: World) => deserialize(serialize(w))

describe('Dispatch controls and delivery contracts', () => {
  it('pauses on a jam, saves it, and can finish using the same courier costs as practice', () => {
    let w = createWorld(94)
    script(w, hold)
    const plan = dispatchQuote(w, 'morningRun', 'notebook', [])
    expect(applyCommand(w, start).ok).toBe(true)
    advanceTo(w, w.minute + 60)
    expect(w.dispatch.active?.board.jam).toBe(true)
    expect(w.speed).toBe(0)
    w = reload(w)
    const at = w.minute
    expect(applyCommand(w, { type: 'advance', minutes: 'next' }).ok).toBe(false)
    expect(w.minute).toBe(at)
    expect(applyCommand(w, finish).ok).toBe(true)
    const site = reload(w).dispatch.routes.morningRun
    expect(w.dispatch.active).toBeUndefined()
    expect(site.result?.score).toEqual(dispatchBenchmark('morningRun', hold, plan.seed, plan.lanes, []))
    expect(w.cash).toBe(18000)
    expect(site.best).toBeUndefined()
    expect(site.accepted).toBeUndefined()
  })

  it('guards against concurrent shifts, agent cancellation and spending on invalid equipment', () => {
    const w = createWorld(5)
    expect(applyCommand(w, { ...start, gear: ['gps', 'gps'] }).ok).toBe(false)
    expect(w.cash).toBe(18000)
    applyCommand(w, { type: 'plan', agent: 'pro' })
    expect(applyCommand(w, { ...start, agent: 'pro' }).ok).toBe(true)
    const cash = w.cash
    expect(applyCommand(w, { type: 'plan', agent: 'pro' }).ok).toBe(false)
    expect(
      applyCommand(w, { type: 'openShift', rig: 'cloud', shop: 'C01', agent: null, busy: false }).ok,
    ).toBe(false)
    expect(
      applyCommand(w, {
        type: 'warehouse',
        shop: 'sort',
        action: 'start',
        rig: 'cloud',
        gear: [],
        agent: null,
      }).ok,
    ).toBe(false)
    expect(reload(w).dispatch.active?.agent).toBe('pro')
    expect(w.cash).toBe(cash)
  })

  it('keeps the original project on reusable routing and operations stacks', () => {
    const w = createWorld(61)
    for (const shop of ['morningRun', 'ops'] as const) {
      const blocks = shop === 'ops' ? w.ops.program.order : courier.order
      expect(applyCommand(w, { type: 'storeBlocks', name: shop, shop, blocks }).ok).toBe(true)
    }
    expect(reload(w).studio.modules.map((m) => m.shop)).toEqual(['ops', 'morningRun'])
  })

  it('shows awarded fees in the report and lets a small host run at its actual capacity', () => {
    const w = createWorld(88)
    const site = w.dispatch.routes.morningRun
    w.rival.awarded.push({
      id: 'roaster',
      client: 'Bridgeview Roasters',
      title: 'Weekend Dispatch',
      target: 'morningRun',
      payout: 16500,
      dueDay: 4,
    })
    script(w, westbridgeDispatch('morningRun'))
    const cash = w.cash
    expect(applyCommand(w, start).ok).toBe(true)
    expect(applyCommand(w, finish).ok).toBe(true)
    const result = reload(w).dispatch.routes.morningRun.result!
    expect(result.bid).toBe(16500)
    expect(w.cash - cash).toBe(result.bid! + result.fee + result.bonus - result.cost)
    expect(applyCommand(w, { ...publish, host: 'notebook' }).ok).toBe(true)
    expect(site.live?.lanes).toBe(3)
    const program: Program = { order: [{ id: 1, op: 'ops', action: 'burstCloud' }], return: [] }
    applyCommand(w, { type: 'ops', action: 'save', program })
    applyCommand(w, { type: 'ops', action: 'runNow' })
    expect(site.live?.host).toBe('cloud')
    expect(site.live?.lanes).toBe(4)
    expect(applyCommand(w, { ...publish, host: 'client' }).ok).toBe(true)
    applyCommand(w, { type: 'ops', action: 'runNow' })
    expect(reload(w).dispatch.routes.morningRun.live?.host).toBe('client')
  })

  it('charges a premium only after the advertised courier allowance and preserves a real efficiency goal', () => {
    const b = newDispatchBoard('morningRun', 55, 3)
    finishDispatch(b, courier)
    const limit = dispatchScenarios.morningRun.courierLimit
    expect(b.courierCost).toBe(limit * courierRate + (24 - limit) * overflowRate)
    expect(b.orders[limit - 1].scans[0].sensors.courierLeft).toBe(1)
    expect(b.orders[limit].scans[0].sensors.courierLeft).toBe(0)
    expect(scoreDispatch(b).onTime).toBe(24)
    for (const id of dispatchIds) {
      expect(dispatchScenarios[id].efficiency).toBeGreaterThan(dispatchScenarios[id].minimum)
      for (let i = 1; i <= 20; i++) {
        const seed = Math.imul(i, 2654435761) >>> 0
        const bikes = dispatchBenchmark(id, courier, seed, 3, [])
        const vans = dispatchBenchmark(id, westbridgeDispatch(id), seed, 3, ['gps', 'rack'])
        expect(bikes.stars).toBeLessThan(4)
        expect(vans.profit).toBeGreaterThan(bikes.profit)
      }
    }
  })

  it('replays pre-scan memory, ignores failed writes and uses the editor’s default timer', () => {
    const board = newDispatchBoard('morningRun', 52, 3)
    const p: Program = {
      order: [
        { id: 1, op: 'math', target: 'memory', operator: '+', value: 1 },
        { id: 2, op: 'dispatch', to: 'van1' },
      ],
      return: [{ id: 3, op: 'math', target: '$tick', operator: '+', value: 1 }],
    }
    for (let i = 0; i < 10; i++) stepDispatch(board, p)
    expect(board.orders[0].scans[0].memory).toBe(0)
    expect(board.orders[1].scans[0].memory).toBe(1)
    expect(board.orders[1].scans[0].error).toContain('Van 1')
    expect(board.orders[2].scans[0].memory).toBe(1)
    expect(board.vars?.$tick).toBe(1)
    expect(validDispatchBoard(board)).toBe(true)
  })

  it('keeps a looping controller reloadable and rejects damaged decision and payout data', () => {
    const w = createWorld(44)
    script(w, { order: [{ id: 1, op: 'call' }], fn: [{ id: 2, op: 'call' }], interval: 1, return: [] })
    applyCommand(w, start)
    applyCommand(w, finish)
    const saved = reload(w)
    expect(serialize(saved).length).toBeLessThan(1_000_000)
    expect(saved.dispatch.last!.orders[0].scans[0].trace).toEqual([])
    expect(saved.dispatch.last!.orders[0].scans[0].cycles).toBe(128)
    saved.dispatch.last!.orders[0].reward++
    expect(() => reload(saved)).toThrow()
    w.dispatch.routes.morningRun.result!.score.profit++
    expect(() => reload(w)).toThrow()
  })

  it('uses tonight’s seed and installed release for the forecast and awards wins only on live nights', () => {
    let w = createWorld(23)
    const controller: Program = {
      order: [
        {
          id: 1,
          op: 'if',
          left: 'urgent',
          compare: '=',
          right: 1,
          yes: [{ id: 2, op: 'dispatch', to: 'courier' }],
          no: [
            {
              id: 3,
              op: 'if',
              left: 'van2Free',
              compare: '=',
              right: 1,
              yes: [{ id: 4, op: 'dispatch', to: 'van2' }],
              no: [{ id: 5, op: 'dispatch', to: 'hold' }],
            },
          ],
        },
      ],
      return: [],
    }
    script(w, controller)
    for (let i = 0; i < 4; i++) {
      applyCommand(w, start)
      applyCommand(w, finish)
    }
    expect(w.dispatch.routes.morningRun.wins).toBe(0)
    expect(w.dispatch.routes.morningRun.accepted).toBeDefined()
    expect(applyCommand(w, { ...publish, host: 'server' }).ok).toBe(false)
    expect(applyCommand(w, publish).ok).toBe(true)
    script(w, hold)
    for (let i = 1; i <= 30; i++) {
      const site = w.dispatch.routes.morningRun
      const forecast = dispatchLiveIncome(w, 'morningRun')
      const oldNet = site.live!.net
      const oldWins = site.wins
      const plan = dispatchQuote(w, 'morningRun', 'cloud', [])
      if (plan.name === 'Recovery run') expect(plan.seed).toBe(site.live!.last!.seed)
      advanceTo(w, DAY * i)
      const last = site.live!.last!
      expect(last.program).toEqual(controller)
      if (plan.name === 'Market dispatch') expect(plan.seed).toBe(last.seed)
      expect(site.live!.net - oldNet).toBe(forecast)
      expect(site.wins).toBe(
        Math.min(3, oldWins + Number(last.score.stars >= 4 && last.score.profit > site.rivalProfit!)),
      )
      w = reload(w)
    }
    expect(dispatchShare(w.dispatch.routes.morningRun, 'cloud')).toBe(12)
    expect(w.history.filter((e) => e.title === 'Preferred carrier')).toHaveLength(1)
  })
})
