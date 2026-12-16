import { validProgram } from './blocks'
import { generateAgentDraft } from './agentDraft'
import {
  closeDistrict,
  localShop,
  newCommunity,
  recordShift,
  reviewDraft,
  shiftLabels,
  testCost,
} from './community'
import {
  advanceDispatch,
  dispatchIds,
  handleDispatch,
  isDispatch,
  newDispatchState,
  settleDispatch,
} from './dispatchCareer'
import { runDrill } from './drills'
import { executeCompanyOps, newOps } from './ops'
import { newRival, passBid, settleRivalDay, submitBid } from './rival'
import { warehouses } from './warehouseCatalog'
import { advanceFreight, handleFreight, newFreight, settleFreight } from './warehouseCareer'
import { nextSpotlight, inviteClients } from './expansion'
import {
  shiftName,
  newStudio,
  studioCommand,
  runWave,
  venues,
  regularShops,
  unlocked,
  settleLicense,
  royaltyTarget,
} from './studio'
import {
  DAY,
  agents,
  day,
  decorItems,
  decorSale,
  devices,
  equipment,
  keys,
  money,
  prices,
  sale,
  stamp,
} from './content'
import { copy } from './runtime'
import { slotFree, shortage, taskName, usage } from './systems'
import type { CareerEvent, Command, Device, Notice, Outcome, Skill, Task, Work, Worker, World } from './types'
export function createWorld(seed = Math.floor(Math.random() * 0x100000000)): World {
  return {
    schema: 4,
    company: 'Riverside Workshop',
    intro: true,
    decor: [],
    history: [
      {
        at: 540,
        kind: 'milestone',
        title: 'Opened bedroom workshop',
        detail: 'Used notebook, $180 savings, and a free Generalist.',
      },
    ],
    drills: [],
    ops: newOps(),
    rival: newRival(),
    dispatch: newDispatchState(),
    freight: newFreight(),
    community: newCommunity(),
    studio: newStudio(),
    seed,
    minute: 540,
    speed: 0,
    cash: 18000,
    income: 0,
    rep: 0,
    ledger: [{ amount: 18000, at: 540, label: 'Starting savings' }],
    skills: { Web: 0, Data: 0, Operations: 0, Orchestration: 0, Business: 0 },
    awards: [],
    owned: ['notebook'],
    dev: 'notebook',
    plans: ['free'],
    credits: { free: 12, pro: 40, review: 20 },
    tasks: [],
    sequence: 0,
    notices: [{ at: 540, type: 'career', message: 'The bakery and the theater are hiring.' }],
    tutorial: true,
  }
}
export function logHistory(w: World, kind: CareerEvent['kind'], title: string, detail: string) {
  w.history.unshift({ at: w.minute, kind, title, detail })
  if (w.history.length > 60) w.history.splice(59, 1) // Keep the opening day.
}
const ok = (message = ''): Outcome => ({ ok: true, message })
const fail = (message: string): Outcome => ({ ok: false, message })
export function notice(w: World, message: string, type: Notice['type'] = 'work') {
  w.notices.unshift({ at: w.minute, type, message })
  if (w.notices.length > 60) w.notices.pop()
}
export function book(w: World, amount: number, label: string) {
  if (!amount) return
  w.cash += amount
  w.ledger.unshift({ amount, label, at: w.minute })
  if (w.ledger.length > 300) w.ledger.pop()
}
export function xp(w: World, s: Skill, n: number, key: string) {
  if (w.awards.includes(key)) return
  w.awards.push(key)
  w.skills[s] += n
  if (w.skills[s] >= 40 && w.skills[s] - n < 40) notice(w, s + ' ability unlocked.', 'career')
}
function schedule(w: World, work: Work, length: number, worker: Worker = 'me', ram = 1) {
  if (!slotFree(w, worker))
    return fail('No free work slot. Advance to the next event or assign another worker.')
  const atDesk = worker === 'me' && work.type !== 'gig'
  if (atDesk) {
    const problem = shortage(w, w.dev, ram)
    if (problem) return fail(problem)
  }
  const end = w.minute + length
  w.tasks.push({
    key: ++w.sequence,
    start: w.minute,
    end,
    work,
    status: 'running',
    ram,
    worker,
    ...(atDesk ? { device: w.dev } : {}),
  })
  return ok(taskName(work) + ' scheduled until ' + stamp(end) + '.')
}
function finish(w: World, t: Task) {
  const b = t.work
  w.tasks = w.tasks.filter((v) => v.key !== t.key)
  if (b.type === 'gig') {
    w.community.lastRepair = day(w.minute)
    const pay = w.skills.Business >= 40 ? 4500 : 3000
    book(w, pay, 'Emergency repair')
    notice(w, 'Emergency repair paid ' + money(pay) + '.', 'money')
  } else if (b.type === 'study') {
    xp(w, b.skill, 20, 'study' + b.skill)
    notice(w, b.skill + ' lesson complete · +20 XP')
  }
}
function bill(w: World) {
  const powered = new Set<Device>()
  for (const a of keys(agents)) {
    w.credits[a] = agents[a].credits
    if (w.plans.includes(a)) book(w, -agents[a].cost, agents[a].name + ' plan')
  }
  function power(host: Device | 'cloud' | 'client' | undefined) {
    if (!host || host === 'client' || host === 'cloud' || powered.has(host)) return
    if (powered.size || w.skills.Operations < 40) book(w, -100, devices[host].name + ' · hosting power')
    powered.add(host)
  }
  for (const warehouse of warehouses) power(w.freight.sites[warehouse].live?.host)
  for (const route of dispatchIds) power(w.dispatch.routes[route].live?.host)
  if (w.decor.includes('loft')) book(w, -decorItems.loft.daily!, 'Riverside Loft Office · daily rent')
  let royalties = settleFreight(w) + settleDispatch(w)
  const event = w.studio.spotlight
  let eventPay = 0
  for (const shop of regularShops) {
    const app = w.studio.apps[shop]
    const license = app.license
    if (!license) continue
    const { host } = license
    power(host)
    const payment = settleLicense(w, shop)
    const name = venues[shop].title
    royalties += payment.net
    book(w, payment.gross, name + (host === 'client' ? ' · client payout' : ' · managed service'))
    book(w, -payment.cost, name + ' · daily cloud hosting')
    if (payment.bonus && event) {
      eventPay = payment.bonus
      book(w, eventPay, name + ' · ' + event.title)
    }
    if (payment.audience && payment.audience.change)
      notice(w, 'Quote inbox · ' + payment.audience.shops + ' shops. ' + payment.audience.reason, 'career')
    const missed = license.receipts.filter((r) => r.status === 'missed').length
    if (missed)
      notice(
        w,
        venues[shop].title + ' · ' + missed + ' missed visits. Review the requests in Operations.',
        'alert',
      )
  }
  for (const { title, text } of closeDistrict(w)) {
    notice(w, title, 'career')
    logHistory(w, 'milestone', title, text)
  }
  for (const shop of inviteClients(w)) {
    notice(w, venues[shop].name + ' · ' + w.studio.apps[shop].offer!.title + ' available in Jobs.', 'career')
  }
  if (event) {
    const app = w.studio.apps[event.shop]
    w.studio.lastEvent =
      event.title +
      ' · ' +
      venues[event.shop].title +
      ' · ' +
      (eventPay
        ? money(eventPay) + ' bonus paid'
        : !app.license || app.license.host === 'client'
          ? 'Client handled the event. No bonus.'
          : 'Below 95% served. Bonus missed.')
    notice(w, w.studio.lastEvent, eventPay ? 'money' : 'work')
  }
  w.studio.spotlight = nextSpotlight(w)
  const upcoming = w.studio.spotlight
  const onCall = w.studio.onCall
  if (upcoming?.maintenance && onCall) {
    const target = w.studio.apps[upcoming.shop].license
    if (target && target.host !== 'client') {
      const issue = studioCommand(w, { type: 'maintenance', shop: upcoming.shop, agent: onCall })
      notice(
        w,
        issue
          ? 'On-call agent busy. Set up a backup in Operations.'
          : agents[onCall].name + ' prepared a backup route for ' + venues[upcoming.shop].title + '.',
        issue ? 'alert' : 'work',
      )
    }
  }
  if (upcoming)
    notice(
      w,
      venues[upcoming.shop].title +
        ' · ' +
        upcoming.title +
        ' tomorrow. Keep service up for a ' +
        money(upcoming.bonus) +
        ' bonus.',
      'career',
    )
  if (royalties)
    notice(
      w,
      (day(w.minute) % 3 === 0 ? 'Market day' : 'Daily payout') +
        ' · ' +
        money(royalties) +
        ' earned by your apps.',
      'money',
    )
  w.studio.lastDay = royalties
  w.studio.bestDay = Math.max(royalties, w.studio.bestDay)
  if (royalties >= royaltyTarget && !w.awards.includes('independent')) {
    xp(w, 'Business', 40, 'independent')
    w.rep += 2
    notice(
      w,
      'Independent studio! ' + money(royalties) + ' in daily income · +2 reputation and 40 Business XP.',
      'career',
    )
  }
  if ((day(w.minute) - 1) % 7 === 0) {
    book(w, -7000, 'Weekly living expenses')
    book(w, -700, 'Weekly internet')
    notice(w, 'Weekly bills paid · $77', 'money')
  }
  settleRivalDay(w)
  if (w.ops.enabled) executeCompanyOps(w, false)
  if (w.cash < 0) notice(w, 'Balance overdue. Emergency repairs are available in Jobs.', 'alert')
}
export function nextEvent(w: World) {
  let next = Math.min(
    day(w.minute) * DAY,
    w.studio.active?.next ?? Infinity,
    w.freight.active ? w.minute + 1 : Infinity,
    w.dispatch.active ? w.minute + 1 : Infinity,
  )
  for (const t of w.tasks) if (t.status === 'running') next = Math.min(next, t.end)
  return next
}
export function advanceTo(w: World, target: number, finishLine = false) {
  if (!Number.isSafeInteger(target) || target <= w.minute || target > w.minute + DAY * 30)
    return fail('Advance up to 30 days at a time.')
  if (w.dispatch.active?.board.jam && !finishLine) {
    w.speed = 0
    return fail('Clear the staging jam in Studio to resume dispatch.')
  }
  const before = w.notices[0]
  while (w.minute < target) {
    const beforeGoal = w.income < 100000
    w.minute = Math.min(target, nextEvent(w), (Math.floor(w.minute / 60) + 1) * 60)
    for (const t of [...w.tasks]) if (t.status === 'running' && t.end <= w.minute) finish(w, t)
    const onFloor = !!w.freight.active
    if (onFloor) advanceFreight(w)
    const onDispatch = !!w.dispatch.active
    if (onDispatch) advanceDispatch(w, finishLine)
    const review = runWave(w)
    if (review) {
      recordShift(w, review)
      const shop = review.shop
      const name = venues[shop].title
      book(
        w,
        review.income - (review.bonus ?? 0) - (review.bid ?? 0),
        name + ' · ' + (review.kind ? shiftLabels[review.kind] : shiftName(review) + ' shift'),
      )
      book(w, review.bonus ?? 0, name + ' · update accepted')
      w.income += review.income
      const award = review.update
        ? 'upgrade' + shop + review.policy.revision
        : 'rush' + review.shop + review.edition
      const promotion = review.stars >= 4 && !w.awards.includes(award)
      if (promotion) {
        xp(w, shop === 'theater' || shop === 'inbox' ? 'Web' : 'Data', 30, award)
        if (shop === 'inbox') xp(w, 'Business', 20, 'product' + shop)
        if (review.edition) xp(w, 'Operations', 20, 'peak' + shop)
        if (review.assisted) xp(w, 'Orchestration', 20, 'backup' + shop)
        w.rep++
      }
      if (review.kind === 'harbor' && review.stars >= 4 && !w.awards.includes('harborCover')) {
        w.awards.push('harborCover')
        logHistory(w, 'milestone', 'First market at both bakery counters', 'Served Maple Street and North Dock from one shared stock of cake boxes.')
      }
      if (review.first) logHistory(w, 'milestone', `Delivered ${venues[shop].name}`, `${name} · ${review.stars}/5★`)
      notice(
        w,
        name +
          ' · ' +
          shiftName(review) +
          ' · ' +
          review.stars +
          '/5 stars · ' +
          money(review.income - review.cost) +
          ' net' +
          (promotion ? ' · +1 reputation' : ''),
        'money',
      )
    }
    if (beforeGoal && w.income >= 100000) {
      logHistory(w, 'milestone', 'Reached $1,000 in contracts', 'Earned across paid software deliveries.')
      notice(w, 'Milestone reached! $1,000 earned in contracts.', 'career')
    }
    if (w.minute % DAY === 0) bill(w)
    if (onFloor && (!w.freight.active || (w.freight.active.floor.jam && !finishLine))) break
    if (onDispatch && (!w.dispatch.active || (w.dispatch.active.board.jam && !finishLine))) break
  }
  return ok(w.notices[0] !== before ? w.notices[0]?.message : '')
}

export function applyCommand(w: World, c: Command): Outcome {
  switch (c.type) {
    case 'warehouse':
      return handleFreight(w, c)
    case 'dispatch':
      return handleDispatch(w, c)
    case 'renameCompany': {
      const name = c.name.trim().slice(0, 32)
      if (!name) return fail('Enter a company name.')
      w.company = name
      return ok(`Company renamed to ${name}.`)
    }
    case 'buyDecor': {
      const item = decorItems[c.item]
      if (!item || w.decor.includes(c.item) || w.cash < item.cost)
        return fail('Already owned or insufficient cash.')
      book(w, -item.cost, item.name)
      w.decor.push(c.item)
      logHistory(w, 'upgrade', `Installed ${item.name}`, `${money(item.cost)}${item.daily ? ' · $25/day lease' : ''}.`)
      return ok(`${item.name} added to your workspace.`)
    }
    case 'sellDecor': {
      const item = decorItems[c.item]
      if (!item || !w.decor.includes(c.item)) return fail('Not installed.')
      if (c.item === 'loft') {
        const nextDecor = w.decor.filter((d) => d !== 'loft')
        for (const d of ['server', 'rack'] as const) {
          if (!w.owned.includes(d)) continue
          const u = usage(w, d)
          const raw = devices[d]
          if (u.ram > raw.ram || u.slots > raw.slots)
            return fail(`Move apps off ${raw.name} first so usage fits without loft cooling.`)
        }
        w.decor = nextDecor
        logHistory(w, 'upgrade', 'Closed Riverside Loft lease', 'Moved operations back to home workspace.')
        return ok('Loft lease ended. Daily rent stopped.')
      }
      w.decor = w.decor.filter((d) => d !== c.item)
      book(w, decorSale(c.item), 'Sold ' + item.name)
      return ok(`${item.name} sold.`)
    }
    case 'runDrill':
      return runDrill(w, c.id, c.program)
    case 'ops': {
      if (c.action === 'save') {
        if (!c.program || !validProgram(c.program))
          return fail('Use up to 64 blocks and 5 levels of nesting.')
        w.ops.program = copy(c.program)
        return ok('Company Ops script saved.')
      }
      if (c.action === 'toggle') {
        w.ops.enabled = !w.ops.enabled
        return ok(w.ops.enabled ? 'Company Ops enabled at midnight.' : 'Company Ops paused.')
      }
      const dry = c.action === 'dryRun'
      const run = executeCompanyOps(w, dry)
      return run.error ? fail(run.error) : ok((dry ? 'Dry run · ' : 'Applied · ') + run.summary)
    }
    case 'bid':
      return submitBid(w, c.id, c.discount)
    case 'passBid':
      return passBid(w, c.id)
    case 'agentDraft': {
      const cost = w.skills.Orchestration >= 40 ? 4 : 6
      if (!w.plans.includes('pro') || !slotFree(w, 'pro') || w.credits.pro < cost)
        return fail(`Implementer needs a free slot and ${cost} credits.`)
      if (w.studio.active || w.freight.active || w.dispatch.active) return fail('Finish your shift first.')
      const target = c.shop
      if (!isDispatch(target) && !unlocked(w, target)) return fail('Choose an available project.')
      const { program, note } = generateAgentDraft(target)
      w.credits.pro -= cost
      if (isDispatch(target)) w.dispatch.routes[target].draft = program
      else w.studio.apps[target].draft = program
      return ok(note)
    }
    case 'reviewDraft': {
      if (!localShop(c.shop) || !unlocked(w, c.shop)) return fail('Choose an available client first.')
      if (c.regularOnly) {
        if (w.skills.Data < 40) return fail('Earn 40 Data XP to test a regular shift.')
      } else {
        if (!w.plans.includes('review') || !slotFree(w, 'review') || w.credits.review < testCost)
          return fail('An available Reviewer with ' + testCost + ' credits is required.')
        w.credits.review -= testCost
      }
      const result = reviewDraft(w, c.shop, c.regularOnly)
      w.community.test = result
      return ok()
    }
    case 'maintenance':
    case 'storeBlocks':
    case 'forgetBlocks':
    case 'passJob':
    case 'updateJob':
    case 'license':
    case 'script':
    case 'openShift':
    case 'patchShift': {
      const error = studioCommand(w, c)
      if (error) return fail(error)
      if (c.type === 'script' || c.type === 'openShift') w.intro = false
      if (c.type === 'license' && c.host === null) return ok('Daily service stopped. Equipment released.')
      if (c.type === 'passJob') return ok('Request declined. Hosting stays unchanged.')
      if (c.type === 'maintenance') return ok(agents[c.agent].name + ' set up a backup route for tonight.')
      if (c.type === 'storeBlocks') return ok('Stack saved in Library.')
      if (c.type === 'forgetBlocks') return ok('Stack removed. Existing copies are safe.')
      if (c.type === 'openShift') {
        const shift = w.studio.active!
        book(w, -shift.cost, venues[c.shop].title + ' · ' + shiftName(shift) + ' shift rental')
        notice(w, venues[c.shop].title + ' · ' + shiftName(shift) + ' shift started')
      }
      return ok()
    }
    case 'productPrice': {
      if (!prices.includes(c.price) || w.studio.apps.inbox.best < 4)
        return fail('Deliver the inbox first and choose a listed rate.')
      w.studio.apps.inbox.price = c.price
      return ok('Shops will review this rate at midnight.')
    }
    case 'speed':
      if (c.speed && w.dispatch.active?.board.jam) return fail('Clear the staging jam in Studio first.')
      if (![0, 1, 4, 16].includes(c.speed)) return fail('Invalid clock speed.')
      w.speed = c.speed
      return ok()
    case 'advance':
      return advanceTo(w, c.minutes === 'next' ? nextEvent(w) : w.minute + c.minutes, c.finishLine)
    case 'skip':
      w.intro = false
      w.tutorial = false
      return ok()
    case 'study':
      if (w.awards.includes('study' + c.skill)) return fail('Lesson completed.')
      return schedule(w, { type: 'study', skill: c.skill }, 90)
    case 'gig':
      if (w.community.lastRepair === day(w.minute)) return fail('Another callout arrives tomorrow.')
      return schedule(w, { type: 'gig' }, 180)
    case 'onCall': {
      if (c.agent === null) {
        delete w.studio.onCall
        return ok('Manual maintenance enabled.')
      }
      if (!w.plans.includes(c.agent)) return fail('Choose a subscribed agent.')
      w.studio.onCall = c.agent
      return ok(agents[c.agent].name + ' will prepare backups for future maintenance.')
    }
    case 'plan': {
      const a = c.agent
      if (a === 'free') return fail('Generalist is included.')
      if (w.studio.active?.agent === a || w.freight.active?.agent === a || w.dispatch.active?.agent === a)
        return fail('This agent is on duty until the shift ends.')
      if (w.plans.includes(a)) {
        if (w.studio.onCall === a) delete w.studio.onCall
        w.plans = w.plans.filter((v) => v !== a)
        return ok('Cancelled. Running tasks finish, no further charges.')
      }
      if (w.cash < agents[a].cost) return fail('Insufficient cash.')
      w.plans.push(a)
      book(w, -agents[a].cost, agents[a].name + ' activation')
      return ok(agents[a].name + ' available.')
    }
    case 'buy':
      if (w.owned.includes(c.item) || w.cash < equipment[c.item].cost)
        return fail('Already owned or insufficient cash.')
      book(w, -equipment[c.item].cost, equipment[c.item].name)
      w.owned.push(c.item)
      logHistory(w, 'upgrade', `Bought ${equipment[c.item].name}`, money(equipment[c.item].cost))
      return ok('Installed ' + equipment[c.item].name + '.')
    case 'sell': {
      const d = c.item === 'ram' ? 'notebook' : c.item
      if (c.item === 'notebook' || !w.owned.includes(c.item)) return fail('Cannot sell this item.')
      if (c.item === 'ram' ? usage(w, d).ram > 4 : w.dev === d || usage(w, d).slots)
        return fail('Move work and hosting to another device first.')
      w.owned = w.owned.filter((i) => i !== c.item)
      book(w, sale(c.item), 'Sold ' + equipment[c.item].name)
      return ok('Equipment sold.')
    }
    case 'use':
      if (!w.owned.includes(c.device) || c.device === 'server' || c.device === 'rack')
        return fail('Development device unavailable.')
      w.dev = c.device
      return ok('Using ' + devices[c.device].name + '.')
  }
}
