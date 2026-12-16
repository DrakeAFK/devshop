import { isWarehouse } from './warehouseCatalog'
import {
  validFields,
  type Block,
  type BusinessRecord,
  type Counter,
  type Execution,
  type Op,
  type Program,
  type Ticket,
  type Trigger,
} from './blocks'
export type Service = 'inbox'
export const isService = (key: string): key is Service => key === 'inbox'
export const software = {
  inbox: {
    name: 'Quote inbox',
    title: 'Quote inbox',
    owner: 'You',
    note: 'Sell your own private inbox to local shops. Win referrals with reliable service and a competitive price.',
    terms:
      'Save valid requests, email the owner a copy and confirm by email to the customer. Decline incomplete requests. Only staff may open the inbox and see all records.',
    waves: [4, 5, 5, 6, 5, 6],
    fee: 28000,
    stock: 0,
    price: 0,
    premium: 0,
    item: 'records',
    thanks: 'The pilot shop can read and respond to new quotes.',
  },
}
export function eventName(s: string, event: Trigger) {
  if (isWarehouse(s)) return event === 'order' ? 'parcel scanned' : 'timer fires'
  if (s === 'inbox') return event === 'order' ? 'quote arrives' : 'inbox opens'
  if (s === 'C04') return event === 'order' ? 'bikes go out' : 'bikes return'
  if (event === 'order') return 'order arrives'
  return s === 'C05' ? 'kits return' : undefined
}
export function paletteFor(_s: Service): Op[] {
  return ['if', 'repeat', 'math', 'save', 'mail', 'show', 'reply', 'log']
}
export const businessReplies = { accept: 'Success', decline: 'Decline' }
export function seedProgram(): Program {
  const ok: Block = { id: 3, op: 'reply', decision: 'accept' }
  const deny: Block = { id: 4, op: 'reply', decision: 'decline' }
  return {
    order: [{ id: 1, op: 'if', left: 'valid', compare: '=', right: 1, yes: [ok], no: [deny] }],
    return: [],
  }
}
export function sample(i: number, name: string): Ticket {
  const n = i % 6,
    read = n === 2 || n === 4 || n === 5
  return {
    event: read ? 'return' : 'order',
    name,
    quantity: 1,
    price: 0,
    paid: 0,
    request: {
      key: 'R' + (i + 1),
      text: n === 1 ? '' : name + ' · leaking tap',
      staff: read && n !== 4,
      email: name.toLowerCase() + '@example.test',
    },
  }
}
// Judge observable results. The player can use nested conditions, early returns or arithmetic.
export function serviceGoal(t: Ticket, before: Counter) {
  const d = t.request!
  const rows = (before.rows ?? []).map((row) => ({ ...row }))
  const read = t.event === 'return'
  let reason = ''
  const shown: string[] = [],
    sent: string[] = []
  const create = () => rows.push({ key: d.key, text: d.text, email: d.email })
  if (read) {
    if (!d.staff) reason = 'The list must stay private.'
    else {
      shown.push('list')
      if (t.policy?.rate === 'reports') sent.push('owner')
    }
  } else if (!validFields(d)) reason = 'The form is incomplete or the email is invalid.'
  else {
    create()
    sent.push('owner', 'sender')
  }
  return { rows, shown, sent, allowed: !reason, reason }
}
export function checkService(t: Ticket, before: Counter, run: Execution) {
  const target = serviceGoal(t, before)
  if (run.error) return run.error
  if (!run.decision) return 'The app never replied. Add a reply to this path.'
  if (!target.allowed) {
    if (
      run.decision !== 'decline' ||
      run.shown.length ||
      run.sent.length ||
      JSON.stringify(run.rows) !== JSON.stringify(before.rows ?? [])
    )
      return target.reason + ' Decline before taking any action.'
  } else {
    if (run.decision !== 'accept') return 'A valid request was turned away.'
    if (JSON.stringify(run.rows) !== JSON.stringify(target.rows))
      return 'The saved data doesn’t match the request. Check the save action.'
    if ([...run.sent].sort().join() !== target.sent.sort().join())
      return (
        'Expected email to ' +
        (target.sent.join(' and ') || 'nobody') +
        '. Sent to ' +
        (run.sent.join(' and ') || 'nobody') +
        '.'
      )
    if (run.shown.join() !== target.shown.join())
      return target.shown.length
        ? 'Staff need to see all records.'
        : 'Private data appeared on a public screen.'
  }
  if (run.payment) return 'This app should not take a payment.'
  return ''
}
export function recordLabel(row: BusinessRecord) {
  return row.key + ' · ' + row.text
}
export function serviceResult(t: Ticket, run: Execution) {
  if (run.decision === 'decline') return 'Declined safely'
  const sent = run.sent.map((v) => 'Emailed ' + v)
  if (run.shown.includes('list'))
    return [
      'Staff view · ' + run.rows!.length + (run.rows!.length === 1 ? ' record' : ' records'),
      ...sent,
    ].join(' · ')
  return ['Saved ' + t.request!.key, ...sent].join(' · ')
}
