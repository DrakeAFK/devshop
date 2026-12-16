import type { Program, Block } from './blocks'
export const warehouses = ['sort', 'freight', 'express'] as const
export type Warehouse = (typeof warehouses)[number]
export const isWarehouse = (shop: string): shop is Warehouse =>
  (warehouses as readonly string[]).includes(shop)
export const fees = { sort: 14500, freight: 27500, express: 43000 }
export const warehouseTitles = {
  sort: 'The Broken Sorter',
  freight: 'Afternoon Freight',
  express: 'Last Truck Out',
}
export const depot = 'North Dock Logistics'
export function warehouseStarter(shop: Warehouse): Program {
  const route = (id: number, to: 'A' | 'B' | 'C'): Block => ({ op: 'route', id, route: to })
  if (shop === 'freight') return { order: [route(1, 'B')], return: [] }
  return {
    order: [
      {
        op: 'if',
        id: 1,
        left: 'destination',
        compare: '=',
        right: 1,
        yes: [route(2, 'A')],
        no: [route(3, shop === 'sort' ? 'A' : 'B')],
      },
    ],
    return: [],
  }
}
function venue(shop: Warehouse) {
  return {
    name: depot,
    owner: 'Nico',
    title: warehouseTitles[shop],
    item: 'parcels',
    price: 0,
    stock: 0,
    premium: 0,
    fee: fees[shop],
    waves: [0],
    note: 'Our sorting line needs your help.',
    terms: 'Run the line before dispatch.',
  }
}
export const warehouseVenues = { sort: venue('sort'), freight: venue('freight'), express: venue('express') }

// Westbridge bids on the two larger contracts. Its controllers obey the same
// reservations, outages, deadlines and cost rules as a player's block stack.
export function westbridge(shop: Warehouse): Program | undefined {
  if (shop === 'sort') return
  let id = 0
  const send = (route: 'A' | 'B' | 'C'): Block => ({ op: 'route', route, id: ++id })
  const branch = (
    left: 'weight' | 'urgent' | 'destination' | 'openB' | 'openA',
    right: number,
    yes: Block,
    no: Block,
  ): Block => ({
    op: 'if',
    id: ++id,
    left,
    compare: left === 'weight' ? '>' : '=',
    right,
    yes: [yes],
    no: [no],
  })
  const fallback = branch('openB', 1, send('B'), send('C'))
  const decide =
    shop === 'freight'
      ? branch('weight', 10, fallback, branch('openA', 1, send('A'), send('C')))
      : branch('urgent', 1, send('C'), branch('destination', 1, send('A'), fallback))
  return { order: [decide], return: [] }
}
