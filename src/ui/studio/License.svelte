<script lang="ts">
  import { game } from '../../session.svelte'
  import { slotFree } from '../../game/systems'
  import { agents, devices, keys, money, day, prices } from '../../game/content'
  import {
    venues,
    licenseLanes,
    projection,
    royalty,
    nextMarketDay,
    hostLabel,
    hasNewRelease,
    type Shop,
    type LicenseHost,
    type Receipt,
  } from '../../game/studio'
  import { terms, rivalPrice, maintenanceCredits } from '../../game/expansion'
  import { eventName } from '../../game/services'
  import { Cloud, Server, Store, ChevronRight, Check, CircleCheck, ArrowRight, Monitor } from '@lucide/svelte'
  let {
    shop,
    replay,
    applied,
    completed = $bindable(false),
  }: { shop: Shop; completed?: boolean; applied?: () => void; replay?: (r: Receipt) => void } = $props()
  let w = $derived(game.world)
  let app = $derived(w.studio.apps[shop])
  let live = $derived(app.license)
  function publish(target: LicenseHost | null) {
    if (game.send({ type: 'license', shop, host: target, lanes }).ok) {
      completed = !!target
      reserved = undefined
      selected = undefined
      applied?.()
    }
  }
  let tomorrow = $derived(day(w.minute) + 1)
  let audience = $derived(w.studio.audience)
  let options = $derived<LicenseHost[]>([
    'client',
    'cloud',
    ...keys(devices).filter((d) => w.owned.includes(d)),
  ])
  let selected = $state<LicenseHost>()
  let host = $derived(selected ?? live?.host ?? 'client')
  let limit = $derived(licenseLanes(w, shop, host))
  let reserved = $state<number>()
  let own = $derived(host !== 'client' && host !== 'cloud')
  let lanes = $derived(
    own ? Math.min(limit, Math.max(1, reserved ?? (host === live?.host ? live.lanes : limit))) : limit,
  )
  let event = $derived(w.studio.spotlight?.shop === shop ? w.studio.spotlight : undefined)
  let installed = $derived(
    live?.host === host && !hasNewRelease(app) && (host === 'cloud' || lanes === live.lanes),
  )
  let plan = $derived(projection(w, shop, host, lanes, tomorrow, app.policy.revision))
  let current = $derived(live && projection(w, shop, live.host, live.lanes, tomorrow, live.policy.revision))
  let release = $derived('v' + app.policy.revision)
</script>

{#if completed && live && current}
  <div class="plans complete">
    <div class="signed" role="status">
      <CircleCheck size={34} />
      <h2>{replay && !app.updating ? 'Job complete' : 'Hosting confirmed'}</h2>
      <b>{venues[shop].title} · v{live.policy.revision} is live</b>
      <div>{hostLabel(live.host)}</div>
    </div>
    <div class="row wrap between">
      <b>Day {tomorrow} · midnight</b><b class="cash">Up to {money(current.net)}</b>
    </div>
    <small>
      {live.host === 'client'
        ? 'The client pays all hosting costs.'
        : live.host === 'cloud'
          ? 'Forecast includes your daily cloud fee.'
          : 'Power is billed separately.'} You can change plans in Operations.
    </small>
    {#if !w.studio.active && !app.updating}
      <button class="primary full" onclick={() => game.go('Jobs')}>
        Find new work <ArrowRight size={16} />
      </button>
    {:else}
      <button class="primary full" onclick={() => game.open(shop, 'practice')}>
        {w.studio.active ? 'Resume shift' : 'Continue update'}
        <ArrowRight size={16} />
      </button>
    {/if}
    <button class="full" onclick={() => game.go('Workspace')}>
      <Monitor size={16} /> Back to Workspace
    </button>
    <button class="link" onclick={() => (completed = false)}>
      Manage hosting <ChevronRight size={15} />
    </button>
  </div>
{:else}
  <div class="plans">
    {#if live && current}
      <div class="liveInfo">
        <b>Live v{live.policy.revision} · {hostLabel(live.host)}</b>
        <small>
          {live.days
            ? 'Last payout ' +
              money(live.last) +
              ' · ' +
              live.receipts.filter((r) => r.status === 'missed').length +
              ' missed'
            : 'First payout at midnight'} · {money(live.revenue)} over {live.days} days
        </small>
        <small>
          Tonight · up to {money(current.net)}{live.host === 'cloud' ? ' after cloud fees' : ''} · {current.capacity}
          at once
        </small>
        {#if live.policy.revision > 1}<small>{terms(live.policy)}</small>{/if}
        {#if hasNewRelease(app)}<small class="gold">
            New release ready. Apply a plan below to put it live.
          </small>{/if}
      </div>
    {:else if app.accepted}
      <b class="gold">Delivered · {app.stopped ? 'service paused' : 'choose who runs it'}</b>
      <small> Pick a plan to earn at midnight. You can switch or stop later in Operations. </small>
    {:else}
      <small>Earn 4★ and resolve code issues to deliver your first release.</small>
    {/if}
    {#if app.accepted}
      {#if event?.maintenance && live && live.host !== 'client'}
        <div class="product">
          <b class="gold">Tonight · network maintenance</b>
          {#if event.covered}
            <small>{agents[event.covered].name} prepared a backup route. All groups can connect.</small>
          {:else}
            <small>
              Group 3 will lose its connection. Spend {maintenanceCredits} credits now to reroute traffic before
              midnight.
            </small>
            <div class="row wrap">
              {#each w.plans as agent}
                <button
                  disabled={!slotFree(w, agent) || w.credits[agent] < maintenanceCredits}
                  onclick={() => game.send({ type: 'maintenance', shop, agent })}
                >
                  Use {agents[agent].name} · {w.credits[agent]} left
                </button>
              {/each}
            </div>
          {/if}
        </div>
      {/if}
      {#if shop === 'inbox'}
        <div class="product">
          <div class="row between wrap">
            <b>{audience.shops} / 12 shops</b><b class="cash">{audience.paid} paid last night</b>
          </div>
          <div class="seats">
            {#each Array(12) as _, i}<i class:filled={i < audience.shops}></i>{/each}
          </div>
          <small>
            {audience.change
              ? (audience.change > 0 ? '+' : '') +
                audience.change +
                (Math.abs(audience.change) === 1 ? ' shop · ' : ' shops · ')
              : ''}{audience.reason}
          </small>
          <div class="row between wrap">
            <b>Price per shop</b>
            <div class="row segmented">
              {#each prices as price}<button
                  class:chosen={(app.price ?? 400) === price}
                  onclick={() => game.send({ type: 'productPrice', price })}
                >
                  {money(price)}
                </button>{/each}
            </div>
          </div>
          <small>
            Westbridge Systems tonight · {money(rivalPrice(tomorrow))}/day. At 95% success, match to gain one
            shop or beat it to gain two. {live?.policy.rate === 'reports'
              ? 'Team reports raise your price ceiling by $2, up to $6.'
              : 'Reach four shops to unlock team reports and raise your price ceiling by $2, up to $6.'}
          </small>
          <small>
            At 80–94%, only $2 renews. Otherwise you lose a third of your shops. One pilot stays. Each new
            shop adds one request per group.
          </small>
        </div>
      {/if}
      <div>
        <b>Ongoing hosting · {release}</b><small>
          Compare tonight’s payouts with working code. Shift rentals are separate. Power is billed separately.
        </small>
      </div>
      <div class="hosts">
        {#each options as h}
          {@const slots = h === host ? lanes : licenseLanes(w, shop, h)}
          {@const p = projection(w, shop, h, slots, tomorrow, app.policy.revision)}
          <button
            class="choice"
            class:selected={h === host}
            aria-pressed={h === host}
            onclick={() => {
              selected = h
              reserved = undefined
            }}
          >
            {#if h === 'client'}<Store size={17} />{:else if h === 'cloud'}<Cloud size={17} />{:else}<Server
                size={17}
              />{/if}
            <span class="grow">
              <b>{hostLabel(h)}</b>
              <small>
                {h === 'client'
                  ? 'No costs or upkeep'
                  : h === 'cloud'
                    ? money(p.cost) + ' tonight · scales daily'
                    : slots + ' GB · ' + Math.ceil(slots / 3) + ' CPU reserved'} · {p.correct}/{p.total} fit
              </small>
            </span>
            <b class:danger={p.net < 0} class:cash={p.net >= 0}>{slots ? money(p.net) : 'Full'}</b>
          </button>
        {/each}
      </div>
      {#if own && limit}
        <label>
          Reserve {lanes} of {limit} available slots · peak {plan.peak} tonight
          <input
            type="range"
            min="1"
            max={limit}
            value={lanes}
            oninput={(e) => (reserved = e.currentTarget.valueAsNumber)}
          />
        </label>
      {/if}
      <small>
        {shop === 'inbox'
          ? host === 'client'
            ? 'The pilot keeps $1 per paid shop.'
            : 'You keep the full subscription fee.'
          : money(royalty(host)) + ' per correct request.'}
        {#if host === 'cloud'}You pay {shop === 'inbox' ? '$0.25' : '$2.50'} per peak slot every midnight, even
          if your code fails.
        {:else if host !== 'client'}Power costs $1 per device per day, shared across apps. {w.skills
            .Operations >= 40
            ? 'First device free.'
            : ''}
        {:else}You can take over when business grows.{/if}
      </small>
      {#if shop !== 'inbox' && host !== 'client'}
        <small class:gold={plan.correct / plan.total < 0.8}>
          Below 80% service your rate drops to $0.60 and trust slips. Hit 95% with sales to build trust.
        </small>
      {/if}
      {#if plan.event}<small class="gold">
          {plan.event.title} · {host === 'client'
            ? 'Manage hosting to qualify for ' + money(plan.event.bonus)
            : plan.bonus
              ? money(plan.bonus) + ' bonus included'
              : 'Need 95% served for the bonus'}.
        </small>{/if}
      {#if plan.correct < plan.total}<small class="gold">
          At least {plan.total - plan.correct} requests will time out tonight. {plan.event?.maintenance &&
          !plan.event.covered &&
          host !== 'client'
            ? 'Prepare a backup after selecting a managed plan.'
            : 'Peak demand is ' + plan.peak + '.'}
        </small>{/if}
      {#if !installed}
        <button class="primary full" disabled={!lanes} onclick={() => publish(host)}>
          {host === 'client'
            ? 'Hand off to client'
            : host === 'cloud'
              ? 'Start managed cloud'
              : 'Host on ' + devices[host].name} · {release}
        </button>
      {:else}
        <span class="cash row"><Check size={15} />Current plan · change anytime</span>
      {/if}
      {@const market = nextMarketDay(w.minute)}
      {@const peak = projection(w, shop, host, lanes, market, app.policy.revision)}
      <small>
        Market day · Day {market} at midnight. Double base traffic, {peak.peak} at once. Up to {money(
          peak.net,
        )} on this plan{shop === 'inbox' ? ' at today’s size' : ''}.
      </small>
    {/if}
    {#if live}
      <div class="row wrap between">
        <button class="plain" onclick={() => publish(null)}>
          {live.host === 'client' ? 'End client agreement' : 'Stop service & free capacity'}
        </button>
        {#if !replay && live.receipts.length}<button
            class="link"
            disabled={!!w.studio.active || !!w.freight.active}
            onclick={() => game.open(shop, 'income')}
          >
            Replay in Studio <ChevronRight size={14} />
          </button>{/if}
      </div>
      {#if live.receipts.length && replay}
        <details>
          <summary>Last payout · replay requests</summary>
          <small>Practice runs your current draft. Previous receipts stay unchanged.</small>
          {#each [...live.receipts].sort((a, b) => Number(b.status === 'missed') - Number(a.status === 'missed')) as r}
            <button class="ticketRow plain full" onclick={() => replay?.(r)}>
              <span class="grow">
                <b>
                  {r.input.name} · {eventName(shop, r.input.event)}
                  {r.input.request?.key ?? '× ' + r.input.quantity}
                </b>
                <small class:danger={r.status === 'missed'}>{r.detail}</small>
              </span><ChevronRight size={15} />
            </button>
          {/each}
        </details>
      {/if}
    {/if}
  </div>
{/if}

<style>
  .signed {
    display: grid;
    justify-items: center;
    text-align: center;
    gap: 7px;
    padding: 22px 10px;
    background: #19312d;
    color: var(--cash);
    border: 1px solid #335c50;
    border-radius: 10px;
  }
  .signed h2 {
    font-size: 23px;
    color: var(--cash);
  }
  .signed b {
    color: #f5f3ee;
  }
  .complete {
    max-width: 470px;
    margin: auto;
  }

  .plans,
  .product,
  .hosts {
    display: grid;
    grid-template-columns: minmax(0, 1fr);
    gap: 10px;
    font-size: 14px;
  }
  .plans small {
    display: block;
    font-size: 13px;
    font-weight: 500;
    margin: 3px 0 0;
    line-height: 1.42;
  }
  .liveInfo,
  .product {
    padding: 12px 14px;
    border: 1px solid #325449;
    background: #1b2e2a;
    border-radius: 8px;
  }
  .liveInfo small {
    color: #aae1c3;
  }
  .product {
    background: #252735;
    border-color: #404359;
  }
  .seats {
    display: flex;
    gap: 4px;
  }
  .seats i {
    flex: 1;
    height: 7px;
    background: #424858;
    border-radius: 3px;
  }
  .seats .filled {
    background: var(--cash);
  }
  .hosts {
    gap: 6px;
  }
  .hosts button.choice {
    white-space: normal;
    text-align: left;
    font-size: 13px;
    padding: 10px;
    gap: 10px;
  }
  .choice.selected {
    border-color: var(--accent);
    background: #362b28;
  }
  .choice.selected :global(svg) {
    color: var(--accent);
  }
  input[type='range'] {
    display: block;
    width: 100%;
    margin: 0;
    accent-color: var(--accent);
    height: 20px;
  }
  .choice small {
    font-size: 12px;
  }
  .choice > b {
    font-family: var(--mono);
  }
  .plans .gold {
    color: var(--gold);
  }
  @media (min-width: 1000px) {
    :global(.page) .hosts {
      grid-template-columns: repeat(auto-fit, minmax(280px, 1fr));
    }
  }
</style>
