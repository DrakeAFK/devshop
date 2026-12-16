import { audio } from './audio.svelte'
import { isDispatch } from './game/dispatch'
import { isWarehouse } from './game/warehouseCatalog'
import { workingPolicy } from './game/expansion'
import type { Shop, StudioTarget } from './game/studio'
import type { Command } from './game/types'
import { applyCommand, createWorld } from './game/world'
import { load, save } from './storage'
import { deserialize, serialize } from './game/save'

export type { StudioTarget }
export type View = 'Studio' | 'Workspace' | 'Jobs' | 'Operations' | 'Market' | 'Ledger' | 'Skills'
class Session {
  target = $state<StudioTarget>('C01')
  shop = $state<Shop>('C01')
  entry = $state<'practice' | 'shift' | 'income' | 'report' | 'rush'>('practice')
  world = $state(createWorld())
  view = $state<View>('Workspace')
  live = $state(false)
  drawer = $state<'settings' | 'notices' | null>(null)
  status = $state('Loading')
  toast = $state('')
  error = $state(false)
  loaded = $state(false)
  private saveBlocked = false
  private timer?: number
  private count = 0
  async init() {
    try {
      const prior = await load()
      if (prior) this.world = prior
      const activeShop =
        this.world.freight.active?.shop ??
        this.world.dispatch.active?.shop ??
        this.world.studio.active?.shop ??
        this.world.studio.lastOpened ??
        this.world.studio.reviews[0]?.shop ??
        'C01'
      this.target = activeShop
      if (!isDispatch(activeShop)) this.shop = activeShop
      this.status = 'Saved'
    } catch {
      this.saveBlocked = true
      this.status = 'Save error'
      this.tell('Local save unavailable or corrupt. You can still export JSON.', true)
    }
    if (location.hash === '#studio') this.open(this.target)
    this.loaded = true
  }
  tell(message: string, error = false) {
    if (!message) return
    this.toast = message
    this.error = error
    clearTimeout(this.timer)
    this.timer = window.setTimeout(() => (this.toast = ''), error ? 5500 : 3400)
  }
  async save() {
    if (this.saveBlocked) return
    const n = ++this.count
    this.status = 'Saving'
    try {
      await save(this.world)
      if (n === this.count) this.status = 'Saved'
    } catch {
      this.status = 'Save error'
    }
  }
  send = (c: Command) => {
    const beforeIncome = this.world.income
    const beforeDrills = this.world.drills.length
    const beforeJam = !!this.world.freight.active?.floor.jam || !!this.world.dispatch.active?.board.jam
    const outcome = applyCommand(this.world, c)
    if (outcome.ok) {
      void this.save()
      const afterJam = !!this.world.freight.active?.floor.jam || !!this.world.dispatch.active?.board.jam
      if (this.world.income > beforeIncome || this.world.drills.length > beforeDrills) audio.chime()
      else if (!beforeJam && afterJam) audio.alert()
    } else {
      audio.alert()
    }
    this.tell(outcome.message, !outcome.ok)
    return outcome
  }
  open = (target: StudioTarget, entry?: 'practice' | 'shift' | 'income' | 'report' | 'rush') => {
    const active = this.world.freight.active ?? this.world.dispatch.active ?? this.world.studio.active
    const chosen: StudioTarget = active ? active.shop : target
    this.target = chosen
    if (chosen === 'ops') {
      this.entry = entry ?? 'practice'
    } else if (isDispatch(chosen)) {
      this.entry = active ? 'shift' : (entry ?? (this.world.dispatch.routes[chosen].result ? 'report' : 'practice'))
    } else {
      this.shop = chosen
      const app = this.world.studio.apps[chosen]
      this.entry = active
        ? 'shift'
        : (entry ??
          ((isWarehouse(chosen)
            ? this.world.freight.sites[chosen].result
            : app.report && app.report.policy.revision === workingPolicy(app).revision) &&
          JSON.stringify(app.draft) === JSON.stringify(app.version)
            ? 'report'
            : 'practice'))
    }
    this.view = 'Studio'
    this.drawer = null
    document.querySelector('main')?.scrollTo(0, 0)
    window.scrollTo(0, 0)
  }
  go = (view: View) => {
    if (view === 'Studio') return this.open(this.target)
    this.view = view
    this.drawer = null
    this.live = false
    document.querySelector('main')?.scrollTo(0, 0)
    window.scrollTo(0, 0)
  }
  replace(text?: string) {
    try {
      const w = text !== undefined ? deserialize(text) : createWorld()
      if (
        !confirm(
          text
            ? 'Replace your current game with the imported save?'
            : 'Start a new game and replace your current save?',
        )
      )
        return
      this.saveBlocked = false
      this.world = w
      const active =
        w.freight.active?.shop ??
        w.dispatch.active?.shop ??
        w.studio.active?.shop ??
        w.studio.lastOpened ??
        w.studio.reviews[0]?.shop ??
        'C01'
      this.target = active
      this.shop = isDispatch(active) ? 'C01' : active
      this.entry = 'practice'
      clearTimeout(this.timer)
      this.toast = ''
      this.error = false
      this.go('Workspace')
      void this.save()
    } catch {
      this.tell('Cannot read this save. Your current game is unchanged.', true)
    }
  }
  export() {
    const link = document.createElement('a')
    link.href = URL.createObjectURL(new Blob([serialize(this.world)], { type: 'application/json' }))
    link.download = 'devshop-save.json'
    link.click()
    setTimeout(() => URL.revokeObjectURL(link.href), 5000)
  }
}
export const game = new Session()
