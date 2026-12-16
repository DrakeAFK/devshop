<script lang="ts">
  import { Truck, Inbox, Croissant, Ticket, Bike, Boxes } from '@lucide/svelte'
  import type { Shop } from '../game/studio'
  let { id }: { id: Shop } = $props()
  const map = {
    sort: [Truck, '#ffbd61'],
    freight: [Truck, '#80ddce'],
    express: [Truck, '#da94ff'],
    inbox: [Inbox, '#7edcca'],
    C01: [Croissant, '#ffb671'],
    theater: [Ticket, '#87bfff'],
    C04: [Bike, '#e5958c'],
    C05: [Boxes, '#c3a1ee'],
  } as const
  let Icon = $derived(map[id][0])
</script>

<span class="badge" style:color={map[id][1]}><Icon size={24} strokeWidth={1.9} /></span>
