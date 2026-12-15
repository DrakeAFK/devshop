import { validPolicy } from './expansion'
import { validProgram, type Ticket, type Counter } from './blocks'
import { isService } from './services'
import { shops, forecast, type Review, type Receipt } from './studio'
import { agents, devices, equipment, keys, prices, skills } from './content'
import type { World } from './types'
// Catch incomplete writes and accidental edits. This is a checksum, not authentication.
function checksum(value: string) {
  let h = 2166136261
  for (let i = 0; i < value.length; i++) h = Math.imul(h ^ value.charCodeAt(i), 16777619)
  return h >>> 0
}
export function serialize(world: World) {
  return JSON.stringify({ world, checksum: checksum(JSON.stringify(world)) })
}
function ensure(condition: unknown): asserts condition {
  if (!condition) throw Error('Invalid or incompatible save.')
}
const integer = Number.isSafeInteger
function validTicket(t: Ticket) {
  return (
    ['order', 'return'].includes(t.event) &&
    typeof t.name === 'string' &&
    [t.quantity, t.paid, t.price].every(integer) &&
    (t.request
      ? typeof t.request.key === 'string' &&
        typeof t.request.email === 'string' &&
        typeof t.request.text === 'string' &&
        typeof t.request.staff === 'boolean'
      : t.quantity > 0)
  )
}
const validCounter = (c: Counter) =>
  (c.sales === undefined || integer(c.sales)) &&
  integer(c.stock) &&
  integer(c.memory) &&
  (c.rows === undefined ||
    (Array.isArray(c.rows) &&
      c.rows.length <= 100 &&
      c.rows.every(
        (r) => typeof r.key === 'string' && typeof r.text === 'string' && typeof r.email === 'string',
      )))
function validReceipts(records: Receipt[]) {
  return (
    Array.isArray(records) &&
    records.every(
      (r) =>
        validTicket(r.input) &&
        validCounter(r.before) &&
        validCounter(r.after) &&
        ['ok', 'missed', 'rescued'].includes(r.status) &&
        typeof r.detail === 'string' &&
        [r.wave, r.at, r.amount].every(integer),
    )
  )
}
function validReview(r: Review) {
  return (
    shops.includes(r.shop) &&
    validPolicy(r.policy) &&
    [r.edition, r.stars, r.at, r.count, r.served, r.assisted, r.cost, r.income].every(integer) &&
    r.stars >= 0 &&
    r.stars <= 5 &&
    typeof r.comment === 'string'
  )
}
export function deserialize(text: string): World {
  ensure(text.length < 8_000_000)
  const data = JSON.parse(text)
  const w: World = data.world
  ensure(w.schema === 2 && checksum(JSON.stringify(w)) === data.checksum)
  ensure([w.minute, w.cash, w.income, w.rep, w.seed, w.sequence].every(integer) && w.minute >= 0)
  ensure(
    [0, 1, 4, 16].includes(w.speed) &&
      w.owned.includes('notebook') &&
      w.owned.includes(w.dev) &&
      Object.hasOwn(devices, w.dev),
  )
  ensure(
    w.owned.every((k) => Object.hasOwn(equipment, k)) &&
      w.plans.includes('free') &&
      w.plans.every((k) => Object.hasOwn(agents, k)),
  )
  ensure(keys(skills).every((k) => integer(w.skills[k])) && keys(agents).every((k) => integer(w.credits[k])))
  ensure(
    Array.isArray(w.awards) && Array.isArray(w.notices) && Array.isArray(w.tasks) && Array.isArray(w.ledger),
  )
  for (const t of w.tasks) {
    ensure(integer(t.end) && t.end > w.minute && t.status === 'running' && t.worker === 'me')
    ensure(t.work.type === 'gig' || (t.work.type === 'study' && Object.hasOwn(skills, t.work.skill)))
  }
  ensure(!w.studio.onCall || w.plans.includes(w.studio.onCall))
  const { modules, audience, spotlight } = w.studio
  ensure(
    Array.isArray(modules) &&
      modules.length <= 32 &&
      modules.every(
        (m) =>
          typeof m.name === 'string' &&
          m.name.length <= 32 &&
          shops.includes(m.shop) &&
          validProgram({ order: m.blocks, return: [] }),
      ),
  )
  ensure(
    [audience.shops, audience.paid, audience.change].every(integer) &&
      audience.shops >= 1 &&
      audience.shops <= 12 &&
      typeof audience.reason === 'string',
  )
  if (spotlight)
    ensure(
      shops.includes(spotlight.shop) &&
        typeof spotlight.title === 'string' &&
        [spotlight.due, spotlight.bonus].every(integer) &&
        (!spotlight.covered || Object.hasOwn(agents, spotlight.covered)),
    )
  ensure([w.studio.bestDay, w.studio.lastDay].every(integer))
  ensure(Array.isArray(w.studio.reviews) && w.studio.reviews.every(validReview))
  ensure(w.studio.apps.inbox.price === undefined || prices.includes(w.studio.apps.inbox.price))
  ensure(!w.studio.lastOpened || shops.includes(w.studio.lastOpened))
  ensure(Object.keys(w.studio.apps).length === shops.length)
  const ownedDevice = (id: keyof typeof devices) => Object.hasOwn(devices, id) && w.owned.includes(id)
  for (const shop of shops) {
    const app = w.studio.apps[shop]
    ensure(validProgram(app.draft) && (!app.version || validProgram(app.version)))
    if (app.report) ensure(validReview(app.report) && app.report.shop === shop)
    ensure(integer(app.regularNet) && integer(app.rushNet))
    ensure(validPolicy(app.policy))
    if (app.offer) {
      ensure(
        app.accepted &&
          validPolicy(app.offer.policy) &&
          app.offer.policy.revision === app.policy.revision + 1,
      )
      ensure(
        typeof app.offer.title === 'string' &&
          typeof app.offer.reason === 'string' &&
          integer(app.offer.bonus) &&
          integer(app.offer.date),
      )
    }
    if (app.accepted) ensure(validProgram(app.accepted) && integer(app.deliveredAt))
    if (app.otherDraft) ensure(app.offer && validProgram(app.otherDraft))
    if (app.archivedDraft) ensure(validProgram(app.archivedDraft))
    if (app.updating) ensure(app.otherDraft && app.offer && app.accepted)
    if (app.license) {
      ensure(app.accepted && app.license.policy.revision <= app.policy.revision)
      const l = app.license
      ensure(
        validPolicy(l.policy) &&
          validProgram(l.program) &&
          (l.host === 'client' || l.host === 'cloud' || ownedDevice(l.host)),
      )
      ensure(
        validReceipts(l.receipts) &&
          l.receipts.every((r) => !!r.input.request === isService(shop)) &&
          [l.lanes, l.days, l.last, l.revenue].every(integer) &&
          l.lanes > 0 &&
          l.lanes <=
            (l.host === 'client'
              ? forecast(shop, true).peak
              : l.host === 'cloud'
                ? 100
                : Math.min(
                    devices[l.host].ram - 1 + (l.host === 'notebook' && w.owned.includes('ram') ? 4 : 0),
                    devices[l.host].slots * 3,
                  )),
      )
    }
    ensure(
      [app.best, app.busyBest, app.shifts].every(integer) &&
        validReceipts(app.receipts) &&
        app.receipts.every((r) => !!r.input.request === isService(shop)),
    )
  }
  const b = w.studio.active
  if (b) {
    ensure(
      validPolicy(b.policy) &&
        shops.includes(b.shop) &&
        validProgram(b.version) &&
        (b.edition === 0 || b.edition === 1),
    )
    const plan = forecast(b.shop, !!b.edition, b.policy.revision)
    ensure(!b.waves && !!b.update === !!w.studio.apps[b.shop].updating)
    ensure(
      integer(b.next) && b.next > w.minute && integer(b.wave) && b.wave >= 0 && b.wave < plan.waves.length,
    )
    ensure(integer(b.lanes) && b.lanes > 0 && b.lanes <= plan.peak && b.fee === plan.fee)
    ensure(
      validReceipts(b.records) &&
        b.records.every((r) => !!r.input.request === isService(b.shop)) &&
        b.records.length === plan.waves.slice(0, b.wave).reduce((sum, n) => sum + n, 0),
    )
    ensure(
      Array.isArray(b.queue) &&
        b.queue.every(validTicket) &&
        validCounter(b.till) &&
        [b.cost, b.patches].every(integer),
    )
    ensure((b.rig === 'cloud' || ownedDevice(b.rig)) && (b.agent === null || w.plans.includes(b.agent)))
  }
  w.speed = 0
  return w
}
