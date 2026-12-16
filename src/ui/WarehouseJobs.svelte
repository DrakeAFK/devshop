<script lang="ts">
  import { ArrowRight, Factory } from '@lucide/svelte'
  import { game } from '../session.svelte'
  import { warehouses, excellence, warehouseOffer } from '../game/warehouseCareer'
  import { scenarios } from '../game/warehouse'
  import { money } from '../game/content'
  import Badge from './Badge.svelte'
  const w = $derived(game.world)
  const active = $derived(w.freight.active)
</script>

<section>
  <div class="sectionTitle row wrap dockTitle">
    <h2><Factory />North Dock Logistics</h2>
    <span class="eyebrow gold">Warehouse automation</span>
  </div>
  {#each warehouses as shop, i}
    {@const state = w.freight.sites[shop]}
    {@const offer = warehouseOffer(w, shop)}
    {@const scenario = scenarios[shop]}
    <div class="line row wrap">
      <Badge id={shop} />
      <div class="grow">
        <b>{scenario.title}</b>
        <small>
          {[
            'Start here · Destination sorting',
            'Queue balancing & heavy loads',
            'Rush orders & a lift outage',
          ][i]} · {scenario.count} parcels
        </small>
        <small>{scenario.brief}</small>
        {#if state.best}<small class="gold">
            {state.best.score.stars}★ · Best margin {money(state.best.score.profit)} · {state.live
              ? 'Live'
              : 'Ready to publish'}
          </small>{/if}
      </div>
      <div>
        {#if offer.fee}<b class="cash">{offer.name} · {money(offer.fee)}</b>{/if}
        {#if !state.bonusPaid}<small>+{money(excellence[shop])} for efficiency</small>{/if}
      </div>
      <button
        class:primary={shop === 'sort' && !state.best}
        disabled={!!w.dispatch.active || !!w.studio.active || (!!active && active.shop !== shop)}
        onclick={() => game.open(shop, 'practice')}
      >
        {active?.shop === shop ? 'Resume line' : state.best ? 'Improve' : 'Open line'}<ArrowRight size={15} />
      </button>
    </div>
  {/each}
</section>

<style>
  .dockTitle {
    background:
      linear-gradient(105deg, #2d2b27, #1b202a 78%, transparent),
      repeating-linear-gradient(120deg, #322f2b 0 11px, #222329 11px 22px);
  }
  .line {
    gap: 12px 18px;
  }
  .line .grow {
    flex-basis: 210px;
  }
  .eyebrow {
    letter-spacing: 0.06em;
  }
  @media (max-width: 600px) {
    .line button {
      margin-left: auto;
    }
  }
</style>
