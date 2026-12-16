import type { Program } from './blocks'
import type { Studio, StudioCommand, Shop } from './studio'
import type { DispatchCommand, DispatchState } from './dispatchCareer'
import type { OpsState } from './ops'
import type { RivalState } from './rival'

export type Agent = 'free' | 'pro' | 'review'
export type Worker = 'me' | Agent
export type Device = 'notebook' | 'desktop' | 'workstation' | 'server' | 'rack'
export type Item = Device | 'ram'
export type DecorItem = 'plant' | 'lamp' | 'espresso' | 'monitors' | 'loft'
export type Skill = 'Web' | 'Data' | 'Operations' | 'Orchestration' | 'Business'
export type Speed = 0 | 1 | 4 | 16
export type Work = { type: 'study'; skill: Skill } | { type: 'gig' }
export interface Task {
  key: number
  worker: Worker
  start: number
  end: number
  device?: Device
  ram: number
  work: Work
  status: 'running'
}
export interface Entry {
  at: number
  amount: number
  label: string
}
export interface Notice {
  at: number
  type: 'work' | 'money' | 'alert' | 'career'
  message: string
}
export interface CareerEvent {
  at: number
  kind: 'milestone' | 'deal' | 'incident' | 'upgrade'
  title: string
  detail: string
}
export interface World {
  schema: 4
  company: string
  intro: boolean
  decor: DecorItem[]
  history: CareerEvent[]
  drills: string[]
  ops: OpsState
  rival: RivalState
  dispatch: DispatchState
  community: import('./community').Community
  freight: import('./warehouseCareer').Freight
  studio: Studio
  seed: number
  minute: number
  speed: Speed
  cash: number
  income: number
  rep: number
  ledger: Entry[]
  skills: Record<Skill, number>
  awards: string[]
  owned: Item[]
  dev: Device
  plans: Agent[]
  credits: Record<Agent, number>
  tasks: Task[]
  sequence: number
  notices: Notice[]
  tutorial: boolean
}
export type Command =
  | StudioCommand
  | import('./warehouseCareer').FreightCommand
  | DispatchCommand
  | { type: 'reviewDraft'; regularOnly?: boolean; shop: Shop }
  | { type: 'agentDraft'; shop: Shop | import('./dispatch').DispatchId }
  | { type: 'onCall'; agent: Agent | null }
  | { type: 'speed'; speed: Speed }
  | { type: 'advance'; minutes: number | 'next'; finishLine?: boolean }
  | { type: 'skip' | 'gig' }
  | { type: 'buy' | 'sell'; item: Item }
  | { type: 'buyDecor' | 'sellDecor'; item: DecorItem }
  | { type: 'renameCompany'; name: string }
  | { type: 'use'; device: Device }
  | { type: 'plan'; agent: Agent }
  | { type: 'study'; skill: Skill }
  | { type: 'runDrill'; id: string; program: Program }
  | { type: 'ops'; action: 'save' | 'toggle' | 'dryRun' | 'runNow'; program?: Program }
  | { type: 'bid'; id: string; discount: number }
  | { type: 'passBid'; id: string }
  | { type: 'productPrice'; price: number }
export interface Outcome {
  ok: boolean
  message: string
}
