import type { Block, Frame, Op, Place, Program, Trigger } from '../../game/blocks'
import { flatten, rearrange, palette } from '../../game/blocks'
import { copy } from '../../game/runtime'
import { isService, paletteFor } from '../../game/services'
import type { Shop } from '../../game/studio'
import { game } from '../../session.svelte'

export const labels: Record<Op, string> = {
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
  choices = $derived(isService(this.shop) ? paletteFor(this.shop) : palette)
  current = $state<Trigger>('order')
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
  draft = $derived(game.world.studio.apps[this.shop].draft)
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
  event(key: Trigger) {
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
      if (!isService(this.shop) && this.current === 'return') {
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
      if (isService(this.shop)) return b.op !== 'reply' || b.decision !== 'returned'
      return !Object.values(b).some((x) => ['valid', 'staff'].includes(x))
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
