<script lang="ts">
  import { game } from '../session.svelte'
  import { dispatchIds, dispatchScenarios } from '../game/dispatch'
  import { dispatchLiveIncome } from '../game/dispatchCareer'
  import { hostLabel } from '../game/studio'
  import { money } from '../game/content'
  import Badge from './Badge.svelte'
  const w = $derived(game.world)
  const routes = $derived(dispatchIds.filter((id) => !!w.dispatch.routes[id].accepted))
</script>

{#if routes.length}
  <section>
    <div class="sectionTitle">
      <h2>Delivery Dispatch · {routes.length} {routes.length === 1 ? 'route' : 'routes'}</h2>
    </div>
    {#each routes as id}
      {@const site = w.dispatch.routes[id]}
      {@const l = site.live}
      {@const last = l?.last?.score}
      <div class="line row wrap">
        <Badge {id} />
        <div class="grow">
          <b>{dispatchScenarios[id].title}</b>
          <small>{l ? hostLabel(l.host) + ' · ' + l.lanes + ' slots' : 'Certified · offline'}</small>
          {#if l && JSON.stringify(l.program) !== JSON.stringify(site.accepted)}<small class="gold">
              New route controller ready to publish
            </small>{/if}
          {#if last}<small class:danger={last.stars < 4}>
              {last.onTime}/{last.total} on time last night · {money(last.profit)} route profit
            </small>{/if}
          {#if l && site.rivalProfit !== undefined}<small class="gold">
              Westbridge {money(site.rivalProfit)} · {site.wins >= 3 ? 'Preferred carrier' : site.wins + '/3 wins'}
            </small>{/if}
        </div>
        {#if l}<span class="cash">{money(dispatchLiveIncome(w, id))} tonight</span>{/if}
        <button
          disabled={!!w.studio.active || !!w.freight.active || !!w.dispatch.active}
          onclick={() => game.open(id, 'income')}
        >
          {l ? 'Manage route' : 'Choose hosting'}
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
