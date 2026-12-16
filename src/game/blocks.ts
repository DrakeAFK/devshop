// Portable block language shared by the interactive counter and paid shifts.
export type Trigger = 'order' | 'return'
export const sensors = [
  'destination',
  'weight',
  'urgent',
  'timeLeft',
  'queueA',
  'queueB',
  'queueC',
  'openA',
  'openB',
  'openC',
  'attempts',
  'waiting',
  'clock',
] as const
export type Sensor = (typeof sensors)[number]
export type Route = 'A' | 'B' | 'C' | 'hold'
export const routes: Record<Route, string> = { A: 'Bay A', B: 'Bay B', C: 'Bay C', hold: 'Hold & retry' }
// Named registers are part of the blocks themselves. A copied stack keeps its
// references and any new name starts at zero in the next run.
export type Named = `$${string}`
export const isNamed = (key: unknown): key is Named =>
  typeof key === 'string' && /^\$[a-zA-Z][a-zA-Z0-9_]{0,14}$/.test(key)
export type Variable = 'stock' | 'total' | 'memory' | Named
export const reporters = ['quantity', 'price', 'stock', 'total', 'memory', 'paid', 'valid', 'staff'] as const
export type Value = (typeof reporters)[number] | number | Sensor | Named
export const operators = ['=', '+', '−', '×', '÷'] as const
export const comparisons = ['≥', '>', '=', '<', '≤', '≠'] as const
export type Operator = (typeof operators)[number]
export type Comparison = (typeof comparisons)[number]
export type Decision = 'accept' | 'decline' | 'returned'
export const actions = {
  save: { create: 'New request' },
  show: { list: 'All records' },
  mail: { owner: 'Business owner', sender: 'Customer' },
} as const
type Action = {
  [K in keyof typeof actions]: { op: K; mode: keyof (typeof actions)[K] }
}[keyof typeof actions]
export type Block = { id: number } & (
  | Action
  | { op: 'route'; route: Route }
  | {
      op: 'if'
      also?: { join: 'and' | 'or'; left: Value; compare: Comparison; right: Value }
      left: Value
      compare: Comparison
      right: Value
      yes: Block[]
      no: Block[]
    }
  | { op: 'repeat'; times: Value; yes: Block[] }
  | { op: 'math'; target: Variable; operator: Operator; value: Value }
  | { op: 'charge' | 'refund' | 'log'; value: Value }
  | { op: 'reply'; decision: Decision }
)
export type Program = Record<Trigger, Block[]> & { interval?: number }
export type Place = { parent: number; branch: 'yes' | 'no'; at: number }
export const palette = ['if', 'repeat', 'math', 'charge', 'refund', 'reply', 'log'] as const
export type Op = Block['op']
export const maxBlocks = 64
export const maxDepth = 5
export function makeBlock(op: Op, id: number): Block {
  switch (op) {
    case 'route':
      return { op, id, route: 'A' }
    case 'save':
      return { op, id, mode: 'create' }
    case 'show':
      return { op, id, mode: 'list' }
    case 'mail':
      return { op, id, mode: 'owner' }
    case 'if':
      return { op, id, left: 'stock', compare: '≥', right: 'quantity', yes: [], no: [] }
    case 'repeat':
      return { op, id, times: 'quantity', yes: [] }
    case 'math':
      return { op, id, target: 'total', operator: '+', value: 'price' }
    case 'reply':
      return { op, id, decision: 'accept' }
    case 'charge':
      return { op, id, value: 'total' }
    case 'refund':
      return { op, id, value: 'paid' }
    case 'log':
      return { op, id, value: 'stock' }
  }
}
export function starter(): Program {
  return {
    order: [
      {
        id: 1,
        op: 'if',
        left: 'stock',
        compare: '≥',
        right: 'quantity',
        yes: [
          { id: 2, op: 'math', target: 'stock', operator: '−', value: 'quantity' },
          { id: 6, op: 'math', target: 'total', operator: '=', value: 'price' },
          { id: 7, op: 'math', target: 'total', operator: '×', value: 'quantity' },
          { id: 3, op: 'charge', value: 'price' },
          { id: 4, op: 'reply', decision: 'accept' },
        ],
        no: [{ id: 5, op: 'reply', decision: 'decline' }],
      },
    ],
    return: [],
  }
}
export function flatten(blocks: Block[]): Block[] {
  return blocks.flatMap((b) => [
    b,
    ...(b.op === 'if' || b.op === 'repeat' ? flatten(b.yes) : []),
    ...(b.op === 'if' ? flatten(b.no) : []),
  ])
}
function validValue(x: Value) {
  return typeof x === 'number'
    ? Number.isInteger(x) && Math.abs(x) <= 9999
    : isNamed(x) || [...reporters, ...sensors].includes(x)
}
export function namesIn(program: Program): Named[] {
  const found = new Set<Named>()
  for (const b of flatten([...program.order, ...program.return])) {
    for (const v of [...Object.values(b), ...Object.values((b.op === 'if' && b.also) || {})])
      if (isNamed(v)) found.add(v)
  }
  return [...found]
}
export function validProgram(program: Program): boolean {
  const ids = new Set<number>()
  function check(list: Block[], depth: number): boolean {
    return (
      Array.isArray(list) &&
      list.length <= maxBlocks &&
      list.every((b) => {
        if (
          !b ||
          depth > maxDepth ||
          !Number.isSafeInteger(b.id) ||
          b.id <= 0 ||
          ids.has(b.id) ||
          ids.size >= maxBlocks
        )
          return false
        ids.add(b.id)
        switch (b.op) {
          case 'route':
            return Object.hasOwn(routes, b.route)
          case 'mail':
          case 'show':
          case 'save':
            return Object.hasOwn(actions[b.op], b.mode)
          case 'if':
            return (
              (!b.also ||
                (['and', 'or'].includes(b.also.join) &&
                  validValue(b.also.left) &&
                  validValue(b.also.right) &&
                  comparisons.includes(b.also.compare))) &&
              validValue(b.left) &&
              validValue(b.right) &&
              comparisons.includes(b.compare) &&
              check(b.yes, depth + 1) &&
              check(b.no, depth + 1)
            )
          case 'repeat':
            return validValue(b.times) && check(b.yes, depth + 1)
          case 'math':
            return (
              (['stock', 'total', 'memory'].includes(b.target) || isNamed(b.target)) &&
              operators.includes(b.operator) &&
              validValue(b.value)
            )
          case 'charge':
          case 'refund':
          case 'log':
            return validValue(b.value)
          case 'reply':
            return ['accept', 'decline', 'returned'].includes(b.decision)
          default:
            return false
        }
      })
    )
  }
  return (
    !!program &&
    (program.interval === undefined ||
      (Number.isInteger(program.interval) && program.interval >= 1 && program.interval <= 60)) &&
    check(program.order, 1) &&
    check(program.return, 1) &&
    namesIn(program).length <= 16
  )
}

// A stack can move as a unit. A drop inside its own descendants is invalid.
export function rearrange(
  program: Program,
  event: Trigger,
  source: Op | number | Block[],
  place: Place | null,
  duplicate = false,
): Program | null {
  const draft: Program = JSON.parse(JSON.stringify(program))
  const list = draft[event]
  let serial = Math.max(0, ...flatten([...draft.order, ...draft.return]).map((b) => b.id))
  const blocks = flatten(list)
  const stacks = [
    list,
    ...blocks.flatMap((b) => (b.op === 'if' ? [b.yes, b.no] : b.op === 'repeat' ? [b.yes] : [])),
  ]
  const from = stacks.find((s) => s.some((b) => b.id === source))
  const index = from?.findIndex((b) => b.id === source) ?? -1
  let items: Block[]
  if (Array.isArray(source)) {
    items = JSON.parse(JSON.stringify(source))
    flatten(items).forEach((b) => (b.id = ++serial))
  } else if (typeof source === 'number') {
    if (!from) return null
    if (duplicate) {
      items = [JSON.parse(JSON.stringify(from[index]))]
      flatten(items).forEach((b) => (b.id = ++serial))
    } else items = from.splice(index, 1)
  } else items = [makeBlock(source, ++serial)]
  if (place) {
    const parent = flatten(list).find((b) => b.id === place.parent)
    const target =
      place.parent === 0
        ? list
        : parent?.op === 'if'
          ? parent[place.branch]
          : parent?.op === 'repeat' && place.branch === 'yes'
            ? parent.yes
            : null
    if (!target) return null
    const at = place.at - Number(!duplicate && target === from && index < place.at)
    target.splice(at, 0, ...items)
  } else if (!from || duplicate) return null
  return validProgram(draft) ? draft : null
}

export interface BusinessRecord {
  key: string
  text: string
  email: string
}
export interface RequestData {
  key: string
  text: string
  staff: boolean
  email: string
}
export function validFields(data: RequestData) {
  return !!data.key.trim() && !!data.text.trim() && /^[^@\s]+@[^@\s]+\.[^@\s]+$/.test(data.email)
}
export interface Counter {
  vars?: Record<string, number>
  sales?: number
  rows?: BusinessRecord[]
  stock: number
  memory: number
}
export interface Ticket {
  sensors?: Partial<Record<Sensor, number>>
  policy?: import('./expansion').Policy
  request?: RequestData
  event: Trigger
  quantity: number
  price: number
  paid: number
  name: string
}
export interface Frame extends Counter {
  id: number
  text: string
  total: number
  payment: number
}
export interface Execution extends Counter {
  route?: Route
  displayed?: BusinessRecord[]
  sent: string[]
  shown: string[]
  trace: Frame[]
  payment: number
  decision?: Decision
  error?: string
}
function compare(a: number, op: Comparison, b: number) {
  switch (op) {
    case '≥':
      return a >= b
    case '>':
      return a > b
    case '=':
      return a === b
    case '<':
      return a < b
    case '≤':
      return a <= b
    case '≠':
      return a !== b
  }
}
function calculate(a: number, op: Operator, b: number) {
  switch (op) {
    case '=':
      return b
    case '+':
      return a + b
    case '−':
      return a - b
    case '×':
      return a * b
    case '÷':
      return Math.trunc(a / b)
  }
}
export const replies: Record<Decision, string> = {
  accept: 'Confirmed',
  decline: 'Sold out',
  returned: 'Return accepted',
}
export function executeBlocks(program: Program, input: Ticket, counter: Counter): Execution {
  const data = input.request
  const rows = (counter.rows ?? []).map((row) => ({ ...row }))
  const sent: string[] = [],
    shown: string[] = []
  let displayed: BusinessRecord[] | undefined
  const registers = { ...counter.vars }
  const vars: Record<string, number> = {
    ...input.sensors,
    stock: counter.stock,
    memory: counter.memory,
    quantity: input.quantity,
    price: input.price,
    paid: input.paid,
    total: 0,
    valid: Number(!!data && validFields(data)),
    staff: Number(data?.staff ?? false),
  }
  const read = (v: Value) => (typeof v === 'number' ? v : isNamed(v) ? (registers[v] ?? 0) : (vars[v] ?? 0))
  const trace: Frame[] = []
  let route: Route | undefined
  let decision: Decision | undefined
  let payment = 0
  let error: string | undefined
  function run(list: Block[]) {
    for (const b of list) {
      if (error || decision || route) return
      if (trace.length >= 128) {
        error = 'The script timed out after 128 instructions.'
        return
      }
      const record = (text: string) =>
        trace.push({
          id: b.id,
          text,
          ...(Object.keys(registers).length ? { vars: { ...registers } } : {}),
          stock: vars.stock,
          memory: vars.memory,
          total: vars.total,
          payment,
        })
      switch (b.op) {
        case 'route':
          if (!input.sensors || input.event !== 'order') error = 'Route needs a scanned package.'
          else route = b.route
          record(error ?? (b.route === 'hold' ? routes.hold : 'Send to ' + routes[b.route]))
          return
        case 'show':
        case 'save':
        case 'mail': {
          if (!data) {
            error = 'This block needs an inbox request.'
            record(error)
            return
          }
          if (b.op === 'mail') sent.push(b.mode)
          if (b.op === 'show') {
            shown.push(b.mode)
            displayed = rows.map((r) => ({ ...r }))
          }
          if (b.op === 'save') {
            if (rows.length >= 100) {
              error = 'The record store is full.'
              record(error)
              return
            }
            rows.push({ key: data.key, text: data.text, email: data.email })
          }
          record(
            b.op === 'save'
              ? 'Saved ' + data.key + ' · ' + rows.length + ' records'
              : b.op === 'mail'
                ? 'Sent to ' + b.mode
                : 'Displayed ' + b.mode,
          )
          break
        }
        case 'if': {
          const a = read(b.left),
            c = read(b.right),
            first = compare(a, b.compare, c)
          let yes = first,
            detail = a + ' ' + b.compare + ' ' + c
          if (b.also) {
            const left = read(b.also.left),
              right = read(b.also.right)
            const second = compare(left, b.also.compare, right)
            yes = b.also.join === 'and' ? first && second : first || second
            detail += ' ' + b.also.join + ' ' + left + ' ' + b.also.compare + ' ' + right
          }
          record(detail + ' → ' + (yes ? 'then' : 'else'))
          run(yes ? b.yes : b.no)
          break
        }
        case 'repeat': {
          const n = read(b.times)
          record('Repeat ' + n + ' times')
          if (n < 0 || n > 32) {
            error = 'Repeat needs a count from 0 to 32.'
            return
          }
          for (let i = 0; i < n && !decision && !error && !route; i++) run(b.yes)
          break
        }
        case 'math': {
          const before = read(b.target),
            x = read(b.value)
          const after = calculate(before, b.operator, x)
          if (!Number.isFinite(after) || Math.abs(after) > 1000000) {
            error =
              x === 0 && b.operator === '÷' ? 'Cannot divide by zero.' : 'Number exceeded the register limit.'
            record(error)
            return
          }
          if (isNamed(b.target)) registers[b.target] = after
          else vars[b.target] = after
          record(b.target + ' ' + before + ' → ' + after)
          break
        }
        case 'log':
          record('Watch ' + b.value + ' = ' + read(b.value))
          break
        case 'charge':
        case 'refund': {
          const amount = read(b.value)
          if (amount < 0) {
            error = 'Use a positive amount for charges and refunds.'
            record(error)
            return
          }
          payment += b.op === 'charge' ? amount : -amount
          record((b.op === 'charge' ? 'Charge $' : 'Refund $') + amount)
          break
        }
        case 'reply':
          decision = b.decision
          record(data ? (decision === 'accept' ? 'Success' : 'Decline') : replies[decision])
          return
      }
    }
  }
  run(program[input.event])
  return {
    trace,
    ...(route ? { route } : {}),
    ...(Object.keys(registers).length ? { vars: registers } : {}),
    payment,
    rows,
    sent,
    shown,
    displayed,
    stock: vars.stock,
    memory: vars.memory,
    decision,
    error,
  }
}
