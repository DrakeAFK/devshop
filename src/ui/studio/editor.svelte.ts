import { isDispatch } from '../../game/dispatch'
import { isWarehouse } from '../../game/warehouseCatalog'
import {
  dispatchSensors,
  opsSensors,
  warehouseSensors,
  namesIn,
  flatten,
  rearrange,
  palette,
  type Block,
  type Frame,
  type Op,
  type Place,
  type Program,
  type ProgramSection,
} from '../../game/blocks'
import { copy } from '../../game/runtime'
import { isService, paletteFor } from '../../game/services'
import type { Shop } from '../../game/studio'
import { game, type StudioTarget } from '../../session.svelte'
import { audio } from '../../audio.svelte'

export const labels: Record<Op, string> = {
  route: 'Send',
  dispatch: 'Assign',
  ops: 'Ops action',
  call: 'Call helper',
  save: 'Save record',
  show: 'Show',
  mail: 'Send email',
  if: 'If / else',
  repeat: 'Repeat',
  math: 'Calculate',
  charge: 'Charge',
  refund: 'Refund',
  reply: 'Reply & stop',
  log: 'Watch value',
}
export const notes: Record<Op, string> = {
  route: 'Choose a bay or wait for another scan. This ends the scan script.',
  dispatch: 'Assign this order to Van 1, Van 2, stage it to batch stops, or send an express bike courier.',
  ops: 'Run an automated business operation at midnight (pack onto servers, burst to cloud, backup, pause agents).',
  call: 'Execute the blocks inside your reusable Helper routine (fn) tab.',
  save: 'Save the current request to the private inbox.',
  show: 'Display information in the app. Protect private records with a condition first.',
  mail: 'Send the current form to the owner or the person who filled it in.',
  if: 'Check a condition (add + and/or for compound logic). Run only the matching branch.',
  repeat: 'Run the blocks inside several times, up to 32. Try adding one unit price for each item.',
  math: 'Set or change a variable (+, −, ×, ÷, %). Stock and memory persist between customers.',
  charge: 'Add this amount to the customer’s bill. You can charge more than once.',
  refund: 'Give money back. Paid is the original amount on a returned order.',
  reply: 'Send the customer an answer and end the script. Blocks after a reply are skipped.',
  log: 'Print a value in the trace without changing the order.',
}

export class Editor {
  target!: StudioTarget
  shop!: Shop
  custom = $state<{ get: () => Program; set: (p: Program) => boolean; mode?: 'shop' | 'warehouse' | 'ops' }>()
  pane = $state<'line' | 'program'>('line')
  expanded = $state(false)
  current = $state<ProgramSection>('order')
  draft = $derived.by(() => {
    if (this.custom) return this.custom.get()
    if (this.target === 'ops') return game.world.ops.program
    if (isDispatch(this.target)) return game.world.dispatch.routes[this.target].draft
    return game.world.studio.apps[this.target].draft
  })
  names = $derived(namesIn(this.draft))
  warehouse = $derived(
    this.custom ? this.custom.mode === 'warehouse' : isWarehouse(this.target),
  )
  dispatch = $derived(!this.custom && isDispatch(this.target))
  ops = $derived(this.custom ? this.custom.mode === 'ops' : this.target === 'ops')
  choices = $derived.by((): Op[] => {
    if (this.ops) return ['if', 'ops', 'math', 'call', 'log']
    if (this.dispatch)
      return this.current === 'order'
        ? ['if', 'dispatch', 'math', 'repeat', 'call', 'log']
        : ['if', 'math', 'repeat', 'call', 'log']
    if (this.warehouse)
      return this.current === 'order'
        ? ['if', 'route', 'math', 'repeat', 'call', 'log']
        : ['if', 'math', 'repeat', 'call', 'log']
    if (!this.custom && isService(this.target)) return [...paletteFor(this.target), 'call']
    return [...palette]
  })
  cursor = $state<Place | null>(null)
  moving = $state<number | null>(null)
  dragging = $state<Op | number | null>(null)
  over = $state('')
  trace = $state.raw<Frame[]>([])
  frame = $state(0)
  playing = $state(false)
  highlighted = $derived(this.trace[this.frame]?.id)
  history = $state.raw<Program[]>([])
  future = $state.raw<Program[]>([])
  blocks = $derived(this.current === 'fn' ? (this.draft.fn ?? []) : this.draft[this.current])

  constructor(
    target: StudioTarget,
    custom?: { get: () => Program; set: (p: Program) => boolean; mode?: 'shop' | 'warehouse' | 'ops' },
  ) {
    this.target = target
    this.shop = target === 'ops' || isDispatch(target) ? 'C01' : target
    this.custom = custom
  }
  reset() {
    this.cursor = null
    this.moving = null
    this.dragging = null
    this.over = ''
  }
  showProgram() {
    this.expanded = false
    this.pane = 'program'
    if (window.matchMedia('(max-width: 855px)').matches)
      requestAnimationFrame(() =>
        document.querySelector('.warehouseTabs')?.scrollIntoView({ block: 'start' }),
      )
  }
  event(key: ProgramSection) {
    this.trace = []
    this.frame = 0
    this.playing = false
    this.current = key
    this.reset()
  }
  write(next: Program | null, remember = true) {
    if (!next) return game.tell('That stack won’t fit. Keep branches within 5 levels and 64 blocks.', true)
    if (JSON.stringify(this.draft) === JSON.stringify(next)) return
    const prior = copy(this.draft)
    let ok = false
    if (this.custom) ok = this.custom.set(next)
    else if (this.target === 'ops') ok = game.send({ type: 'ops', action: 'save', program: next }).ok
    else if (isDispatch(this.target))
      ok = game.send({ type: 'dispatch', route: this.target, action: 'script', program: next }).ok
    else ok = game.send({ type: 'script', shop: this.target, program: next }).ok
    if (ok) {
      audio.click()
      if (remember) {
        this.history = [...this.history.slice(-39), prior]
        this.future = []
      }
      this.trace = []
      this.playing = false
      this.frame = 0
      this.reset()
    }
  }
  undo(back = true) {
    const from = back ? this.history : this.future
    const to = back ? this.future : this.history
    if (!from.length) return
    const next = from.at(-1)!
    const stack = [...to, copy(this.draft)]
    if (back) {
      this.history = from.slice(0, -1)
      this.future = stack
    } else {
      this.future = from.slice(0, -1)
      this.history = stack
    }
    this.write(next, false)
  }
  edit(id: number, changes: Partial<Block>) {
    const next = copy(this.draft)
    const list = this.current === 'fn' ? (next.fn ?? (next.fn = [])) : next[this.current]
    const block = flatten(list).find((b) => b.id === id)
    if (block) {
      Object.assign(block, changes)
      this.write(next)
    }
  }
  insert(
    source: Op | number,
    at = this.cursor ?? { parent: 0, branch: 'yes' as const, at: this.blocks.length },
    duplicate = false,
  ) {
    const next = rearrange(this.draft, this.current, source, at, duplicate)
    if (next && typeof source === 'string') {
      const prior = new Set(
        flatten([...this.draft.order, ...this.draft.return, ...(this.draft.fn ?? [])]).map((b) => b.id),
      )
      const list = this.current === 'fn' ? (next.fn ?? []) : next[this.current]
      const inserted = flatten(list).find((b) => !prior.has(b.id))
      if (this.ops && inserted) {
        if (inserted.op === 'if') Object.assign(inserted, { left: 'cash', compare: '<', right: 120 })
        if (inserted.op === 'math') Object.assign(inserted, { target: 'memory', value: 1 })
        if (inserted.op === 'log') inserted.value = 'cash'
      } else if (this.dispatch && inserted) {
        if (inserted.op === 'if') Object.assign(inserted, { left: 'weight', compare: '>', right: 12 })
        if (inserted.op === 'math') Object.assign(inserted, { target: 'memory', value: 1 })
        if (inserted.op === 'log') inserted.value = 'van1Free'
        if (inserted.op === 'repeat') inserted.times = 2
      } else if (this.warehouse && inserted) {
        if (inserted.op === 'if')
          Object.assign(
            inserted,
            this.current === 'return'
              ? { left: 'waiting', compare: '>', right: 2 }
              : this.target === 'freight'
                ? { left: 'weight', compare: '>', right: 10 }
                : { left: 'destination', compare: '=', right: 1 },
          )
        if (inserted.op === 'math') Object.assign(inserted, { target: 'memory', value: 1 })
        if (inserted.op === 'log') inserted.value = 'queueA'
        if (inserted.op === 'repeat') inserted.times = 2
      } else if (!this.custom && !isService(this.target) && this.current === 'return') {
        if (inserted?.op === 'reply') inserted.decision = 'returned'
        if (inserted?.op === 'math' && !this.blocks.length)
          Object.assign(inserted, { target: 'stock', operator: '+', value: 'quantity' })
      } else if (!this.custom && isService(this.target) && inserted?.op === 'if') {
        inserted.left = this.current === 'return' ? 'staff' : 'valid'
        inserted.compare = '='
        inserted.right = 1
      }
    }
    this.write(next)
    this.reset()
  }
  compatible(blocks: Block[]) {
    return flatten(blocks).every((b) => {
      if (!(this.choices as readonly Op[]).includes(b.op)) return false
      const values = [...Object.values(b), ...Object.values((b.op === 'if' && b.also) || {})]
      if (this.ops) return !values.some((x) => !opsSensors.includes(x as any) && ['quantity', 'price', 'paid', 'stock', 'staff', 'valid', ...warehouseSensors, ...dispatchSensors].includes(x as any))
      if (this.dispatch) return !values.some((x) => ['quantity', 'price', 'paid', 'stock', 'staff', 'valid', 'destination', 'queueA', 'queueB', 'queueC', 'openA', 'openB', 'openC', 'attempts', 'waiting', ...opsSensors].includes(x as any))
      if (this.warehouse)
        return !values.some((x) => ['quantity', 'price', 'paid', 'stock', 'staff', 'valid', ...opsSensors].includes(x as any))
      if (values.some((x) => (warehouseSensors as readonly string[]).includes(x) || (dispatchSensors as readonly string[]).includes(x) || (opsSensors as readonly string[]).includes(x)))
        return false
      if (!this.custom && isService(this.target)) return b.op !== 'reply' || b.decision !== 'returned'
      return !values.some((x) => ['valid', 'staff'].includes(x))
    })
  }
  reuse(blocks: Block[]) {
    const gap = this.cursor ?? { parent: 0, branch: 'yes', at: this.blocks.length }
    const next = rearrange(this.draft, this.current, blocks, gap)
    this.write(next)
    return !!next
  }
  remove(id: number) {
    this.write(rearrange(this.draft, this.current, id, null))
  }
  choose(place: Place) {
    if (this.moving !== null) return this.insert(this.moving, place)
    this.cursor = place
  }
  drag(e: DragEvent, item: Op | number) {
    if (!e.dataTransfer) return
    e.dataTransfer.effectAllowed = 'move'
    e.dataTransfer.setData('text/plain', String(item))
    this.dragging = item
  }
}
