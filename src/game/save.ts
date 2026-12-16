import { validCommunity, validShift } from './community'
import { dispatchIds, isDispatch, validDispatchBoard, validDispatchGear } from './dispatch'
import { dispatchScenarios, type DispatchRecord } from './dispatchCareer'
import { drills } from './drills'
import { validOps } from './ops'
import { validRival } from './rival'
import { deviceCapacity } from './systems'
import { validFloor, scenarios, bays } from './warehouse'
import { warehouses, isWarehouse } from './warehouseCatalog'
import { validGear, type RecordRun } from './warehouseCareer'
import { validPolicy } from './expansion'
import { isNamed, validProgram, type Ticket, type Counter } from './blocks'
import { isService } from './services'
import { shops, forecast, type Review, type Receipt } from './studio'
import { agents, decorItems, devices, equipment, keys, prices, skills } from './content'
import type { World } from './types'
// Catch incomplete writes and accidental edits. This is a checksum, not authentication.
function checksum(value: string) {
  let h = 2166136261
  for (let i = 0; i < value.length; i++) h = Math.imul(h ^ value.charCodeAt(i), 16777619)
  return h >>> 0
}
export function serialize(world: World) {
  const data = JSON.stringify(world)
  return `{"world":${data},"checksum":${checksum(data)}}`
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
  (c.vars === undefined ||
    (!!c.vars &&
      typeof c.vars === 'object' &&
      !Array.isArray(c.vars) &&
      Object.entries(c.vars).every(([k, v]) => isNamed(k) && integer(v) && Math.abs(v) <= 1000000))) &&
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
    (r.bid === undefined || (integer(r.bid) && r.bid >= 0 && r.bid <= r.income)) &&
    r.stars >= 0 &&
    r.stars <= 5 &&
    typeof r.comment === 'string'
  )
}
export function deserialize(text: string): World {
  ensure(text.length < 8_000_000)
  const data = JSON.parse(text)
  const w: World = data.world
  ensure(w.schema === 4 && typeof w.intro === 'boolean' && checksum(JSON.stringify(w)) === data.checksum)
  ensure(typeof w.company === 'string' && w.company.length > 0 && w.company.length <= 32)
  ensure(
    Array.isArray(w.decor) &&
      new Set(w.decor).size === w.decor.length &&
      w.decor.every((d) => Object.hasOwn(decorItems, d)),
  )
  ensure(
    Array.isArray(w.history) &&
      w.history.length <= 60 &&
      w.history.every(
        (h) =>
          integer(h.at) &&
          ['milestone', 'deal', 'incident', 'upgrade'].includes(h.kind) &&
          typeof h.title === 'string' &&
          typeof h.detail === 'string',
      ),
  )
  ensure(
    Array.isArray(w.drills) &&
      new Set(w.drills).size === w.drills.length &&
      w.drills.every((id) => drills.some((d) => d.id === id)),
  )
  ensure(validOps(w.ops) && validProgram(w.ops.program))
  ensure(validRival(w.rival))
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
  ensure(validCommunity(w.community))
  if (w.community.test?.problem) ensure(validReceipts([w.community.test.problem]))
  const { modules, audience, spotlight } = w.studio
  ensure(
    Array.isArray(modules) &&
      modules.length <= 32 &&
      modules.every(
        (m) =>
          typeof m.name === 'string' &&
          m.name.length <= 32 &&
          (m.shop === 'ops' || isDispatch(m.shop) || shops.includes(m.shop)) &&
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
      ensure(!isWarehouse(shop))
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
                : (() => {
                    const cap = deviceCapacity(w, l.host)
                    return Math.min(cap.maxRam - 1, cap.maxSlots * 3)
                  })()),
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
    ensure(integer(b.lanes) && b.lanes > 0 && b.lanes <= plan.peak && validShift(b))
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
  const freight = w.freight
  const nonnegative = (v: number) => integer(v) && v >= 0
  const seed = (v: number) => nonnegative(v) && v <= 0xffffffff
  if (freight.last) ensure(validFloor(freight.last) && freight.last.done)
  if (freight.active) {
    const a = freight.active
    ensure(
      !b &&
        !w.dispatch.active &&
        isWarehouse(a.shop) &&
        validFloor(a.floor) &&
        a.floor.shop === a.shop &&
        !a.floor.done &&
        a.lanes === a.floor.lanes &&
        validProgram(a.program) &&
        (a.rig === 'cloud' || ownedDevice(a.rig)) &&
        (!a.agent || w.plans.includes(a.agent)) &&
        [a.cost, a.fee, a.patches, a.rescues].every(nonnegative),
    )
  }
  for (const shop of warehouses) {
    const site = freight.sites[shop]
    const capacity = (n: number) => integer(n) && n > 0 && n <= scenarios[shop].peak
    const validRecord = (r: RecordRun) =>
      validProgram(r.program) &&
      seed(r.seed) &&
      capacity(r.lanes) &&
      validGear(r.gear) &&
      bays.every((b) => nonnegative(r.score.loads[b])) &&
      typeof r.score.note === 'string' &&
      r.score.total === scenarios[shop].count &&
      [
        r.score.onTime,
        r.score.urgentOnTime,
        r.score.urgent,
        r.score.wrong,
        r.score.blocked,
        r.score.delivered,
        r.score.stars,
      ].every(nonnegative) &&
      [r.score.profit, r.score.cost, r.score.gross].every(integer) &&
      [r.score.throughput, r.score.average].every(Number.isFinite)
    ensure(
      nonnegative(site.wins) &&
        site.wins <= 3 &&
        (site.rivalProfit === undefined || integer(site.rivalProfit)),
    )
    ensure(
      validGear(site.owned) &&
        typeof site.bonusPaid === 'boolean' &&
        nonnegative(site.coverDay) &&
        Array.isArray(site.versions) &&
        site.versions.length <= 6 &&
        site.versions.every((v) => typeof v.name === 'string' && validProgram(v.program)),
    )
    if (site.result)
      ensure(
        validRecord(site.result) &&
          (site.result.bid === undefined || nonnegative(site.result.bid)) &&
          [
            site.result.fee,
            site.result.bonus,
            site.result.at,
            site.result.cost,
            site.result.patches,
            site.result.rescues,
          ].every(nonnegative),
      )
    if (site.best) ensure(validRecord(site.best))
    if (site.qa)
      ensure(
        seed(site.qa.seed) &&
          validProgram(site.qa.program) &&
          integer(site.qa.profit) &&
          nonnegative(site.qa.onTime),
      )
    const l = site.live
    if (l)
      ensure(
        w.studio.apps[shop].accepted &&
          validProgram(l.program) &&
          validGear(l.gear) &&
          l.gear.every((g) => site.owned.includes(g)) &&
          capacity(l.lanes) &&
          (l.host === 'cloud' || l.host === 'client' || ownedDevice(l.host)) &&
          integer(l.net) &&
          nonnegative(l.days) &&
          (!l.last || validRecord(l.last)),
      )
  }
  const dispatch = w.dispatch
  ensure(!!dispatch && !!dispatch.routes && Object.keys(dispatch.routes).length === dispatchIds.length)
  if (dispatch.last) ensure(validDispatchBoard(dispatch.last) && dispatch.last.done)
  if (dispatch.active) {
    const da = dispatch.active
    ensure(
      !b &&
        !freight.active &&
        dispatchIds.includes(da.shop) &&
        validDispatchBoard(da.board) &&
        da.board.shop === da.shop &&
        !da.board.done &&
        da.lanes === da.board.lanes &&
        validProgram(da.program) &&
        (da.rig === 'cloud' || ownedDevice(da.rig)) &&
        (!da.agent || w.plans.includes(da.agent)) &&
        [da.cost, da.fee].every(nonnegative),
    )
  }
  for (const id of dispatchIds) {
    const site = dispatch.routes[id]
    const spec = dispatchScenarios[id]
    const capacity = (lanes: number) => integer(lanes) && lanes > 0 && lanes <= spec.peak
    const validRecord = (r: DispatchRecord) => {
      const s = r.score
      return (
        validProgram(r.program) &&
        seed(r.seed) &&
        capacity(r.lanes) &&
        validDispatchGear(r.gear) &&
        !!s &&
        s.total === spec.count &&
        s.stars >= 1 &&
        s.stars <= 5 &&
        [
          s.stars,
          s.onTime,
          s.urgentOnTime,
          s.urgent,
          s.delivered,
          s.late,
          s.expired,
          s.blocked,
          s.van1Trips,
          s.van2Trips,
          s.courierTrips,
          s.fuelCost,
          s.courierCost,
        ].every(nonnegative) &&
        s.onTime + s.late === s.delivered &&
        s.delivered + s.expired === spec.count &&
        s.urgentOnTime <= s.urgent &&
        s.urgent <= spec.count &&
        integer(s.gross) &&
        integer(s.profit) &&
        s.profit === s.gross - s.fuelCost - s.courierCost &&
        Number.isFinite(s.avgCycles) &&
        s.avgCycles >= 0 &&
        s.avgCycles <= 128 &&
        typeof s.note === 'string'
      )
    }
    ensure(
      !!site &&
        validProgram(site.draft) &&
        (!site.accepted || validProgram(site.accepted)) &&
        integer(site.bestStars) &&
        site.bestStars >= 0 &&
        site.bestStars <= 5 &&
        validDispatchGear(site.owned) &&
        (site.rivalProfit === undefined || integer(site.rivalProfit)) &&
        site.wins <= 3 &&
        typeof site.bonusPaid === 'boolean' &&
        nonnegative(site.wins) &&
        nonnegative(site.coverDay),
    )
    if (site.result)
      ensure(
        validRecord(site.result) &&
          (site.result.bid === undefined || nonnegative(site.result.bid)) &&
          [site.result.fee, site.result.bonus, site.result.cost, site.result.at].every(nonnegative),
      )
    if (site.best) ensure(validRecord(site.best))
    if (site.live)
      ensure(
        site.accepted &&
          validProgram(site.live.program) &&
          validDispatchGear(site.live.gear) &&
          site.live.gear.every((g) => site.owned.includes(g)) &&
          capacity(site.live.lanes) &&
          (site.live.last === undefined || validRecord(site.live.last)) &&
          (site.live.host === 'cloud' || site.live.host === 'client' || ownedDevice(site.live.host)) &&
          integer(site.live.net) &&
          nonnegative(site.live.days),
      )
  }
  w.speed = 0
  return w
}
