import type { Block, Program, Value, Operator, Comparison, Variable } from './blocks'
import { isDispatch, type DispatchId } from './dispatch'
import type { Shop } from './studio'
import { isWarehouse } from './warehouseCatalog'

const b = {
  if: (id: number, left: Value, compare: Comparison, right: Value, yes: Block[], no: Block[]): Block => ({
    id,
    op: 'if',
    left,
    compare,
    right,
    yes,
    no,
  }),
  math: (id: number, target: Variable, operator: Operator, value: Value): Block => ({
    id,
    op: 'math',
    target,
    operator,
    value,
  }),
  charge: (id: number, value: Value): Block => ({ id, op: 'charge', value }),
  reply: (id: number, decision: 'accept' | 'decline' | 'returned'): Block => ({ id, op: 'reply', decision }),
  route: (id: number, route: 'A' | 'B' | 'C' | 'hold'): Block => ({ id, op: 'route', route }),
  dispatch: (id: number, to: 'van1' | 'van2' | 'hold' | 'courier'): Block => ({ id, op: 'dispatch', to }),
}

// Implementer (junior dev) produces an editable starter/patch with ~80% of the structure
// and one realistic edge-case flaw for the player to spot and fix in Studio.
export function generateAgentDraft(target: Shop | DispatchId): { program: Program; note: string } {
  if (target === 'morningRun') {
    return {
      program: {
        order: [
          b.if(1, 'van1Free', '=', 1, [b.dispatch(2, 'van1')], [
            b.if(3, 'van2Free', '=', 1, [b.dispatch(4, 'van2')], [b.dispatch(5, 'hold')]),
          ]),
        ],
        return: [],
      },
      note: 'Both vans check in before pickup. What happens to a rush order when both are out?',
    }
  }
  if (isDispatch(target)) {
    return {
      program: {
        order: [
          b.if(1, 'weight', '>', 12, [b.dispatch(2, 'van2')], [b.dispatch(3, 'van1')]),
        ],
        return: [],
      },
      note: 'Implementer drafted a weight-split controller. Check van availability & batching before running!',
    }
  }
  if (isWarehouse(target)) {
    if (target === 'freight') {
      return {
        program: {
          order: [b.if(1, 'weight', '>', 10, [b.route(2, 'B')], [b.route(3, 'A')])],
          return: [],
        },
        note: 'Implementer split light vs heavy parcels. Check bay open sensors (openA/openB) for overflow!',
      }
    }
    if (target === 'express') {
      return {
        program: {
          order: [
            b.if(1, 'urgent', '=', 1, [b.route(2, 'C')], [
              b.if(3, 'destination', '=', 1, [b.route(4, 'A')], [b.route(5, 'B')]),
            ]),
          ],
          return: [],
        },
        note: 'Implementer routed urgent parcels to C and split 1/2. Watch Bay B during its mid-shift closure!',
      }
    }
    return {
      program: {
        order: [b.if(1, 'destination', '=', 1, [b.route(2, 'A')], [b.route(3, 'B')])],
        return: [],
      },
      note: 'Implementer drafted destination routing. Test for queue congestion!',
    }
  }
  if (target === 'C01') {
    return {
      program: {
        order: [
          b.if(
            1,
            'stock',
            '≥',
            'quantity',
            [
              b.math(2, 'stock', '−', 'quantity'),
              b.math(3, 'total', '=', 'price'),
              b.math(4, 'total', '×', 'quantity'),
              b.charge(5, 'total'),
              b.reply(6, 'accept'),
            ],
            [], // Junior dev forgot the decline reply!
          ),
        ],
        return: [],
      },
      note: 'Implementer fixed total = price × quantity, but left the out-of-stock branch unfinished.',
    }
  }
  if (target === 'theater') {
    return {
      program: {
        order: [
          b.if(
            1,
            'stock',
            '≥',
            'quantity',
            [
              b.math(2, 'stock', '−', 'quantity'),
              b.math(3, 'total', '=', 'price'),
              b.math(4, 'total', '×', 'quantity'),
              b.charge(5, 'total'),
              b.reply(6, 'accept'),
            ],
            [b.reply(7, 'decline')],
          ),
        ],
        return: [],
      },
      note: 'Implementer wired seat checkout, but forgot the $2 booking fee per group.',
    }
  }
  if (target === 'C04') {
    return {
      program: {
        order: [
          b.if(
            1,
            'stock',
            '≥',
            'quantity',
            [
              b.math(2, 'stock', '−', 'quantity'),
              b.math(3, 'total', '=', 'price'),
              b.math(4, 'total', '×', 'quantity'),
              b.charge(5, 'total'),
              b.reply(6, 'accept'),
            ],
            [b.reply(7, 'decline')],
          ),
        ],
        return: [b.reply(8, 'returned')], // Forgot to add quantity back to stock!
      },
      note: 'Implementer built rental checkout, but forgot to add returned bikes back to stock.',
    }
  }
  if (target === 'C05') {
    return {
      program: {
        order: [
          b.if(
            1,
            'stock',
            '≥',
            'quantity',
            [
              b.math(2, 'stock', '−', 'quantity'),
              b.math(3, 'total', '=', 'price'),
              b.if(4, 'quantity', '≥', 4, [b.math(5, 'total', '−', 3)], []),
              b.math(6, 'total', '×', 'quantity'),
              b.charge(7, 'total'),
              b.reply(8, 'accept'),
            ],
            [b.reply(9, 'decline')],
          ),
        ],
        return: [b.math(10, 'stock', '+', 'quantity'), b.reply(11, 'returned')], // Forgot refund!
      },
      note: 'Implementer handled bulk discount, but forgot to refund paid on returns.',
    }
  }
  return {
    program: {
      order: [
        b.if(
          1,
          'valid',
          '=',
          1,
          [
            { id: 2, op: 'save', mode: 'create' },
            { id: 3, op: 'mail', mode: 'owner' },
            { id: 4, op: 'mail', mode: 'sender' },
            b.reply(5, 'accept'),
          ],
          [b.reply(6, 'decline')],
        ),
      ],
      return: [{ id: 7, op: 'show', mode: 'list' }, b.reply(8, 'accept')], // Forgot staff check!
    },
    note: 'Implementer built request saving and emails, but forgot to guard inbox reads with staff = 1.',
  }
}
