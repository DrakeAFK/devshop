<script lang="ts">
  import { game } from '../session.svelte'
  import { warehouses, liveIncome } from '../game/warehouseCareer'
  import { warehouseTitles } from '../game/warehouseCatalog'
  import { hostLabel } from '../game/studio'
  import { money } from '../game/content'
  import Badge from './Badge.svelte'
  const w = $derived(game.world)
  const sites = $derived(warehouses.filter((s) => w.studio.apps[s].accepted))
</script>

{#if sites.length}
  <section>
    <div class="sectionTitle">
      <h2>North Dock · {sites.length} {sites.length === 1 ? 'line' : 'lines'}</h2>
    </div>
    {#each sites as shop}
      {@const site = w.freight.sites[shop]}
      {@const l = site.live}
      {@const last = l?.last?.score}
      <div class="line row wrap">
        <Badge id={shop} />
        <div class="grow">
          <b>{warehouseTitles[shop]}</b>
          <small>{l ? hostLabel(l.host) + ' · ' + l.lanes + ' slots' : 'Delivered · offline'}</small>
          {#if l && JSON.stringify(l.program) !== JSON.stringify(w.studio.apps[shop].accepted)}<small
              class="gold"
            >
              New code ready to publish
            </small>{/if}
          {#if last}<small class:danger={last.stars < 4}>
              {last.onTime}/{last.total} on time last night · {money(last.profit)} operating profit
            </small>{/if}
          {#if l && site.rivalProfit !== undefined}<small class="gold">
              Westbridge {money(site.rivalProfit)} · {site.wins >= 3
                ? 'Preferred supplier'
                : site.wins + '/3 wins'}
            </small>{/if}
        </div>
        {#if l}<span class="cash">{money(liveIncome(w, shop))} tonight</span>{/if}
        <button disabled={!!w.dispatch.active || !!w.studio.active || !!w.freight.active} onclick={() => game.open(shop, 'income')}>
          {l ? 'Manage line' : 'Choose hosting'}
        </button>
      </div>
    {/each}
  </section>
{/if}

<style>
  .grow {
    flex-basis: 196px;
  }
</style>
