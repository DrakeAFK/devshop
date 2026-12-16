<script lang="ts">
  import { untrack } from 'svelte'
  import { game } from '../../session.svelte'
  import { devices, money, day, keys } from '../../game/content'
  import { hostLabel, type LicenseHost } from '../../game/studio'
  import { hostCapacity, nightQuote } from '../../game/warehouseCareer'
  import { gearInfo, scenarios, type Warehouse, type Gear } from '../../game/warehouse'
  let { shop, compare }: { shop: Warehouse; compare: () => void } = $props()
  const w = $derived(game.world)
  const site = $derived(w.freight.sites[shop])
  const live = $derived(site.live)
  const app = $derived(w.studio.apps[shop])
  const hosts = $derived<LicenseHost[]>([
    'client',
    'cloud',
    ...keys(devices).filter((d) => w.owned.includes(d)),
  ])
  let chosen = $state<LicenseHost>(untrack(() => live?.host ?? 'client'))
  let gear = $state<Gear[]>(untrack(() => [...(live?.gear ?? site.owned)]))
  const plans = $derived(
    hosts.map((host) => {
      const lanes = hostCapacity(w, shop, host)
      const q = lanes ? nightQuote(w, shop, host, lanes, gear, app.accepted!, day(w.minute) + 1) : undefined
      return { host, lanes, q }
    }),
  )
  const plan = $derived(plans.find((x) => x.host === chosen))
  const unchanged = $derived(
    live?.host === chosen &&
      plan?.lanes === live.lanes &&
      JSON.stringify(live.program) === JSON.stringify(app.accepted) &&
      JSON.stringify(live.gear) === JSON.stringify(gear),
  )
</script>

<div class="opBody">
  {#if live}
    <div class="callout">
      <strong>Live · {hostLabel(live.host)}</strong>
      <small>
        {money(live.net)} over {live.days} operating days · {live.lanes} slots · {live.gear
          .map((g) => gearInfo[g].name)
          .join(', ') || 'Standard machinery'}
      </small>
      {#if live.last}<small>
          {live.last.score.onTime} of {live.last.score.total} on time last night · {money(
            live.last.score.profit,
          )} line profit
        </small><button class="link" onclick={compare}>Compare against last night’s load</button>{/if}
      {#if JSON.stringify(live.program) !== JSON.stringify(app.accepted)}<small class="gold">
          Your latest certified program is ready to publish.
        </small>{/if}
    </div>
  {:else}
    <h3>Who will run the line?</h3>
    <small>
      Delivery is complete. Publish a certified program to earn a share of the line’s profit at midnight.
    </small>
  {/if}
  {#if shop !== 'sort'}
    <div class="callout">
      <b class="gold">
        {site.wins >= 3
          ? 'Preferred supplier · +2 percentage points'
          : 'Westbridge Systems · ' + site.wins + '/3 nights'}
      </b>
      {#if site.wins < 3}<small>
          Earn 4★ and beat their profit on three nights for a permanent two-point increase in your share. Same
          loads and equipment. Wins accumulate.
        </small>{/if}
      {#if live?.last && site.rivalProfit !== undefined}<small>
          Last night · Westbridge {money(site.rivalProfit)} · Your line {money(live.last.score.profit)}
        </small>{/if}
    </div>
  {/if}
  {#if site.owned.length}
    <div class="row wrap">
      {#each site.owned as g}<label class="check">
          <input type="checkbox" bind:group={gear} value={g} />{gearInfo[g].name}
        </label>{/each}
    </div>
  {:else}
    <small>Temporary rentals end with the run. Buy upgrades in Setup to keep them on this line.</small>
  {/if}
  <b>Tonight · {scenarios[shop].count} packages</b>
  {#each plans as option}
    {@const q = option.q}
    <button
      class="plan"
      class:chosen={chosen === option.host}
      disabled={!q}
      onclick={() => (chosen = option.host)}
    >
      <span class="grow">
        <b>{hostLabel(option.host)}</b>
        <small>
          {option.lanes} slots {q
            ? '· ' +
              q.score.onTime +
              ' on time · ' +
              (q.share +
                '% ' +
                (option.host === 'client'
                  ? 'of profit'
                  : option.host === 'cloud'
                    ? 'less ' + money(q.cost) + ' cloud'
                    : 'before shared power'))
            : ''}
        </small>
      </span>
      <b class:cash={q && q.net >= 0} class:danger={q && q.net < 0}>{q ? money(q.net) : 'Full'}</b>
    </button>
  {/each}
  <small>
    Forecast using the certified code, including equipment costs. Owned hosts reserve capacity and share a $1
    daily power charge per machine. Cloud costs $1.65 per slot each night, even after a jam.
  </small>
  <button
    class="primary"
    disabled={!plan?.q || unchanged}
    onclick={() => game.send({ type: 'warehouse', action: 'publish', shop, host: chosen, gear })}
  >
    {unchanged
      ? 'Current plan'
      : chosen === 'client'
        ? 'Hand off to Nico'
        : 'Publish on ' + (chosen === 'cloud' ? 'cloud' : devices[chosen].name)}
  </button>
  {#if live}
    <button onclick={() => game.go('Operations')}>Open Operations</button>
    <button
      class="plain"
      onclick={() => game.send({ type: 'warehouse', action: 'publish', shop, host: null, gear: [] })}
    >
      Stop line & release capacity
    </button>
  {/if}
</div>

<style>
  .plan {
    text-align: left;
    padding: 12px;
    gap: 12px;
  }
</style>
