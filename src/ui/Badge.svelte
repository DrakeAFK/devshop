<script lang="ts">
  import { Truck, Inbox, Croissant, Ticket, Bike, Boxes, Navigation } from '@lucide/svelte'
  import type { DispatchId } from '../game/dispatch'
  import type { Shop } from '../game/studio'
  let { id }: { id: Shop | DispatchId } = $props()
  const map = {
    sort: [Truck, '#ffbd61'],
    freight: [Truck, '#80ddce'],
    express: [Truck, '#da94ff'],
    morningRun: [Navigation, '#72e6b8'],
    harborHaul: [Navigation, '#8ab4ff'],
    inbox: [Inbox, '#7edcca'],
    C01: [Croissant, '#ffb671'],
    theater: [Ticket, '#87bfff'],
    C04: [Bike, '#e5958c'],
    C05: [Boxes, '#c3a1ee'],
  } as const
  let Icon = $derived(map[id][0])
</script>

<span class="badge" style:color={map[id][1]}><Icon size={24} strokeWidth={1.9} /></span>
