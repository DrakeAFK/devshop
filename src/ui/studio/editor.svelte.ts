import { isWarehouse } from '../../game/warehouseCatalog'
import { sensors, namesIn } from '../../game/blocks'
import type { Block, Frame, Op, Place, Program, Trigger } from '../../game/blocks'
import { flatten, rearrange, palette } from '../../game/blocks'
import { copy } from '../../game/runtime'
import { isService, paletteFor } from '../../game/services'
import type { Shop } from '../../game/studio'
import { game } from '../../session.svelte'

export const labels: Record<Op, string> = {
  route: 'Send',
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
  save: 'Save the current request to the private inbox.',
  show: 'Display information in the app. Protect private records with a condition first.',
  mail: 'Send the current form to the owner or the person who filled it in.',
  if: 'Check a condition. Run only the matching branch, then continue below it.',
  repeat: 'Run the blocks inside several times, up to 32. Try adding one unit price for each item.',
  math: 'Set or change a variable. Stock and memory persist between customers. Total starts at zero for each order.',
  charge: 'Add this amount to the customer’s bill. You can charge more than once.',
  refund: 'Give money back. Paid is the original amount on a returned order.',
  reply: 'Send the customer an answer and end the script. Blocks after a reply are skipped.',
  log: 'Print a value in the trace without changing the order.',
}

export class Editor {
  shop!: Shop
  pane = $state<'line' | 'program'>('line')
  expanded = $state(false)
  current = $state<Trigger>('order')
  draft = $derived(game.world.studio.apps[this.shop].draft)
  names = $derived(namesIn(this.draft))
  warehouse = $derived(isWarehouse(this.shop))
  choices = $derived(
    this.warehouse
      ? ((this.current === 'order'
          ? ['if', 'route', 'math', 'repeat', 'log']
          : ['if', 'math', 'repeat', 'log']) as Op[])
      : isService(this.shop)
        ? paletteFor(this.shop)
        : palette,
  )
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
  blocks = $derived(this.draft[this.current])
  constructor(shop: Shop) {
    this.shop = shop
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
  event(key: Trigger) {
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
    if (game.send({ type: 'script', shop: this.shop, program: next }).ok) {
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
    const block = flatten(next[this.current]).find((b) => b.id === id)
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
      const prior = new Set(flatten([...this.draft.order, ...this.draft.return]).map((b) => b.id))
      const inserted = flatten(next[this.current]).find((b) => !prior.has(b.id))
      if (this.warehouse && inserted) {
        if (inserted.op === 'if')
          Object.assign(
            inserted,
            this.current === 'return'
              ? { left: 'waiting', compare: '>', right: 2 }
              : this.shop === 'freight'
                ? { left: 'weight', compare: '>', right: 10 }
                : { left: 'destination', compare: '=', right: 1 },
          )
        if (inserted.op === 'math') Object.assign(inserted, { target: 'memory', value: 1 })
        if (inserted.op === 'log') inserted.value = 'queueA'
        if (inserted.op === 'repeat') inserted.times = 2
      }
      if (!this.warehouse && !isService(this.shop) && this.current === 'return') {
        if (inserted?.op === 'reply') inserted.decision = 'returned'
        if (inserted?.op === 'math' && !this.blocks.length)
          Object.assign(inserted, { target: 'stock', operator: '+', value: 'quantity' })
      }
      if (isService(this.shop) && inserted?.op === 'if') {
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
      if (this.warehouse)
        return !values.some((x) => ['quantity', 'price', 'paid', 'stock', 'staff', 'valid'].includes(x))
      if (values.some((x) => sensors.includes(x))) return false
      if (isService(this.shop)) return b.op !== 'reply' || b.decision !== 'returned'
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
