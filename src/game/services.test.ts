import { it, expect } from 'vitest'
import { type Block, type Program, type Value, validProgram } from './blocks'
import { sample, type Service } from './services'
import { serve, unlocked, interval } from './studio'
import { advanceTo, applyCommand, createWorld } from './world'
import { serialize, deserialize } from './save'
import { DAY } from './content'
import { milestones } from './community'
import type { World } from './types'

// Example programs made only from the blocks exposed in the editor.
function script(_s: Service): Program {
  let id = 0
  const reply = (accept = true): Block => ({
    op: 'reply',
    id: ++id,
    decision: accept ? 'accept' : 'decline',
  })
  const show = (mode: 'list'): Block => ({
    op: 'show',
    id: ++id,
    mode,
  })
  const save = (mode: 'create'): Block => ({ op: 'save', id: ++id, mode })
  const mail = (mode: 'owner' | 'sender'): Block => ({ op: 'mail', id: ++id, mode })
  const reject = (left: Value, right = 0): Block => ({
    op: 'if',
    id: ++id,
    left,
    compare: left === 'quantity' ? '<' : '=',
    right,
    yes: [reply(false)],
    no: [],
  })

  return {
    order: [reject('valid'), save('create'), mail('owner'), mail('sender'), reply()],
    return: [reject('staff'), show('list'), reply()],
  }
}
function launch(w: World, s: Service, p: Program, busy = false) {
  expect(unlocked(w, s), s).toBe(true)
  expect(validProgram(p)).toBe(true)
  expect(applyCommand(w, { type: 'script', shop: s, program: p }).ok).toBe(true)
  const start = applyCommand(w, { type: 'openShift', shop: s, rig: 'cloud', busy, agent: null })
  expect(start.ok, start.message).toBe(true)
}

it('prices a published inbox against normal and market-day demand', () => {
  const w = createWorld()
  launch(w, 'inbox', script('inbox'))
  advanceTo(w, w.minute + 6 * interval)
  expect(applyCommand(w, { type: 'license', shop: 'inbox', host: 'client' }).ok).toBe(true)
  expect(applyCommand(w, { type: 'productPrice', price: 600 }).ok).toBe(true)
  advanceTo(w, DAY)
  expect(w.studio.apps.inbox.license?.last).toBe(0)
  advanceTo(w, DAY * 2)
  expect(w.studio.apps.inbox.license?.last).toBe(500)
  expect(applyCommand(w, { type: 'productPrice', price: 400 }).ok).toBe(true)
  advanceTo(w, DAY * 3)
  expect(w.studio.apps.inbox.license?.last).toBe(600)
})

it('grows a product, loses shops when overpriced and charges for cloud even on a bad night', () => {
  const w = createWorld()
  launch(w, 'inbox', script('inbox'))
  advanceTo(w, w.minute + interval * 6)
  expect(applyCommand(w, { type: 'license', shop: 'inbox', host: 'cloud' }).ok).toBe(true)
  applyCommand(w, { type: 'productPrice', price: 200 })
  advanceTo(w, DAY)
  expect(w.studio.audience).toMatchObject({ shops: 3, paid: 1, change: 2 })
  advanceTo(w, DAY * 2)
  expect(w.studio.audience).toMatchObject({ shops: 5, paid: 3 })
  expect(w.studio.apps.inbox.license?.lanes).toBe(14)
  applyCommand(w, { type: 'productPrice', price: 600 })
  const balance = w.cash
  advanceTo(w, DAY * 3)
  expect(w.studio.audience).toMatchObject({ shops: 3, paid: 0, change: -2 })
  expect(w.cash).toBe(balance - 250)
})

it('remembers winning all twelve shops even after losing a renewal to Westbridge', () => {
  const w = createWorld(11)
  launch(w, 'inbox', script('inbox'))
  advanceTo(w, w.minute + interval * 6)
  applyCommand(w, { type: 'license', shop: 'inbox', host: 'cloud' })
  applyCommand(w, { type: 'productPrice', price: 200 })
  advanceTo(w, 8 * DAY)
  expect(w.studio.audience.shops).toBe(12)
  applyCommand(w, { type: 'productPrice', price: 600 })
  advanceTo(w, 10 * DAY)
  expect(w.studio.audience.shops).toBeLessThan(12)
  expect(w.studio.audience.reason).toContain('Westbridge')
  expect(w.community.letters.filter((l) => l.title === 'All twelve shops')).toHaveLength(1)
  const saved = deserialize(serialize(w))
  expect(milestones(saved).find((m) => m.title === 'Product developer')?.progress).toBe(1)
})

it('keeps the inbox private and only offers reporting after four shops subscribe', () => {
  const w = createWorld(31)
  const p = script('inbox')
  const before = { stock: 0, memory: 0 }
  const stranger = sample(4, 'Bo')
  expect(serve('inbox', { ...p, return: p.return.slice(1) }, before, stranger).issue).toContain('private')
  launch(w, 'inbox', p)
  advanceTo(w, w.minute + 6 * interval)
  applyCommand(w, { type: 'license', shop: 'inbox', host: 'cloud' })
  applyCommand(w, { type: 'productPrice', price: 200 })
  advanceTo(w, DAY)
  const app = w.studio.apps.inbox
  expect(app.offer).toBeUndefined()
  advanceTo(w, 2 * DAY)
  expect(app.offer?.policy.rate).toBe('reports')
  expect(applyCommand(w, { type: 'updateJob', shop: 'inbox' }).ok).toBe(true)
  p.return.splice(-1, 0, { op: 'mail', mode: 'owner', id: 90 })
  launch(w, 'inbox', p)
  advanceTo(w, w.minute + interval * 6)
  expect(app.report?.stars).toBe(5)
  expect(app.report).toMatchObject({ kind: 'update', income: 17500, bonus: 17500 })
  expect(deserialize(serialize(w)).studio.apps.inbox.policy.revision).toBe(2)
})
