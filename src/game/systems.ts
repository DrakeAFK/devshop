import { agents, devices } from './content'
import type { World, Device, Work, Worker } from './types'
export const slotFree = (w: World, worker: Worker) =>
  w.studio.active?.agent !== worker &&
  w.freight.active?.agent !== worker &&
  w.tasks.filter((t) => t.status === 'running' && t.worker === worker).length <
    (worker === 'me' ? 1 : agents[worker].slots)
export function usage(w: World, d: Device, omitLicense?: import('./studio').Shop) {
  const device = devices[d]
  let ram = 1,
    slots = 0
  for (const [shop, app] of Object.entries(w.studio.apps)) {
    if (shop === omitLicense || app.license?.host !== d) continue
    ram += app.license.lanes
    slots += Math.ceil(app.license.lanes / 3)
  }
  for (const [shop, site] of Object.entries(w.freight.sites)) {
    if (shop === omitLicense || site.live?.host !== d) continue
    ram += site.live.lanes
    slots += Math.ceil(site.live.lanes / 3)
  }
  const shift = w.studio.active ?? w.freight.active
  if (shift?.rig === d) {
    ram += shift.lanes
    slots += Math.ceil(shift.lanes / 3)
  }
  for (const t of w.tasks)
    if (t.status === 'running' && t.device === d) {
      slots++
      ram += t.ram
    }
  return {
    ram,
    slots,
    maxRam: device.ram + (d === 'notebook' && w.owned.includes('ram') ? 4 : 0),
    maxSlots: device.slots,
  }
}
export function shortage(w: World, d: Device, ram: number) {
  const u = usage(w, d)
  return u.slots >= u.maxSlots || u.ram + ram > u.maxRam
    ? devices[d].name +
        ' needs a free CPU slot and ' +
        ram +
        ' GB. Finish work, change machines or stop a host.'
    : ''
}
export const taskName = (work: Work) => (work.type === 'study' ? 'Study ' + work.skill : 'Emergency repair')
