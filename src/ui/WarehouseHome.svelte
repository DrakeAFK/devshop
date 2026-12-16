<script lang="ts">
  import { Truck, ArrowRight } from '@lucide/svelte'
  import { game } from '../session.svelte'
  import { isWarehouse, warehouses, warehouseOffer } from '../game/warehouseCareer'
  import { scenarios } from '../game/warehouse'
  import { money } from '../game/content'
  const w = $derived(game.world)
  const active = $derived(w.freight.active)
  const resume = $derived(w.studio.lastOpened)
  const shop = $derived(
    active?.shop ??
      (resume && isWarehouse(resume) && !w.studio.apps[resume].accepted
        ? resume
        : (warehouses.find((s) => !w.studio.apps[s].accepted) ??
          warehouses.find((s) => warehouseOffer(w, s).fee) ??
          'express')),
  )
  const offer = $derived(warehouseOffer(w, shop))
</script>

<section class="pad dock">
  <div class="eyebrow gold"><Truck />North Dock Logistics</div>
  <h2>{scenarios[shop].title}</h2>
  {#if active}
    <p>
      {active.floor.jam
        ? 'Scanner jammed. Inspect the returning load.'
        : 'On shift · ' + active.floor.tick + ' / ' + active.floor.duration + ' min'}
    </p>
  {:else}
    <p>
      {w.studio.apps[shop].accepted
        ? 'Three lines certified. Beat Westbridge on freight or rush loads for a larger profit share.'
        : 'Nico · “' + scenarios[shop].brief + '”'}
    </p>
  {/if}
  <button
    class="full"
    class:primary={!!active}
    disabled={!!w.dispatch.active || !!w.studio.active}
    onclick={() => game.open(shop, 'practice')}
  >
    {active ? 'Resume line' : 'Open warehouse'}{!active && offer.fee
      ? ' · ' + money(offer.fee)
      : ''}<ArrowRight size={15} />
  </button>
</section>

<style>
  .dock {
    background: linear-gradient(115deg, #212934, #1b1f26 80%);
    border-color: #38434e;
  }
  p {
    font-size: 14px;
    margin: 8px 0;
  }
  .dock .eyebrow:after {
    content: '';
    width: 48px;
    height: 10px;
    background: repeating-linear-gradient(-60deg, transparent 0 4px, currentColor 4px 8px);
    margin-left: auto;
    opacity: 0.45;
  }
</style>
