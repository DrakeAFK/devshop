<script lang="ts">
  import { game } from '../session.svelte'
  import { agents, money } from '../game/content'
  import { ArrowRight } from '@lucide/svelte'
  import {
    venues,
    regularShops,
    royaltyTarget,
    nextMarketDay,
    projection,
    hasNewRelease,
    hostLabel,
    shiftName,
    type Shop,
  } from '../game/studio'
  import type { Agent } from '../game/types'
  import { warehouses, liveIncome } from '../game/warehouseCareer'
  import { dispatchIds } from '../game/dispatch'
  import { dispatchLiveIncome } from '../game/dispatchCareer'
  import WarehouseOps from './WarehouseOps.svelte'
  import DispatchOps from './DispatchOps.svelte'
  import { shiftLabels } from '../game/community'
  import License from './studio/License.svelte'
  import ReturnJob from './ReturnJob.svelte'
  import Spotlight from './Spotlight.svelte'
  import { maintenanceCredits, updateReady } from '../game/expansion'
  import { tick } from 'svelte'
  import { stamp, day, DAY } from '../game/content'

  import Badge from './Badge.svelte'
  let w = $derived(game.world)

  let deployments = $derived(regularShops.filter((s) => w.studio.apps[s].license))
  let contracts = $derived(regularShops.filter((s) => w.studio.apps[s].accepted))
  let open = $state<Shop>()
  let completed = $state(false)
  async function focusPlan(shop: Shop, keep = false) {
    if (!keep) completed = false
    open = shop
    await tick()
    document.getElementById('plan-' + shop)?.scrollIntoView({ block: 'start' })
  }

  let active = $derived(w.studio.active || w.freight.active || w.dispatch.active)
  let hasContracts = $derived(
    contracts.length ||
      warehouses.some((s) => w.studio.apps[s].accepted) ||
      dispatchIds.some((d) => !!w.dispatch.routes[d].accepted),
  )
  let rush = $derived(day(w.minute) % 3 === 2)
  let ceiling = $derived(
    deployments.reduce((sum, s) => {
      const l = w.studio.apps[s].license!
      return sum + projection(w, s, l.host, l.lanes, day(w.minute) + 1, l.policy.revision).net
    }, 0) +
      warehouses.reduce((sum, s) => sum + liveIncome(w, s), 0) +
      dispatchIds.reduce((sum, d) => sum + dispatchLiveIncome(w, d), 0),
  )
</script>

<div class="page">
  <div class="title row between">
    <h1>Operations</h1>
    <button onclick={() => game.go('Jobs')}>Find work <ArrowRight /></button>
  </div>
  <Spotlight
    manage={() => {
      if (w.studio.spotlight) focusPlan(w.studio.spotlight.shop)
    }}
  />
  <section class="pad">
    <div class="row between wrap">
      <h2>Daily income</h2>
      <b class="cash">Up to {money(ceiling)} at midnight</b>
    </div>
    {#if active}
      <button class="primary" onclick={() => game.go('Studio')}>
        Resume shift <ArrowRight size={15} />
      </button>
    {/if}
    <p>
      {hasContracts
        ? 'Only active plans pay at midnight. Forecasts include cloud fees. Device power is shared and billed separately.'
        : 'Deliver an app with 4★, then choose a hosting plan.'}
      Market day {rush ? 'starts tonight' : 'is Day ' + nextMarketDay(w.minute)}. Shop traffic doubles every
      third day.
    </p>
    <small>
      Last payout {money(w.studio.lastDay)} · Best day {money(w.studio.bestDay)} / {money(royaltyTarget)} · {w
        .studio.bestDay >= royaltyTarget
        ? 'Independent studio achieved'
        : 'Reach the target for +2 reputation and 40 Business XP.'}
    </small>
    {#if w.studio.lastEvent}<p class="gold">{w.studio.lastEvent}</p>{/if}
    {#if hasContracts && !active}
      <div class="row wrap line">
        <button
          onclick={() => {
            game.send({ type: 'speed', speed: 0 })
            game.send({ type: 'advance', minutes: DAY - (w.minute % DAY) })
          }}
        >
          Advance to midnight <ArrowRight size={14} />
        </button>
        <small>All running work, income and bills advance too.</small>
      </div>
    {/if}
  </section>
  <section class="pad row between wrap">
    <div>
      <h3>Internal Tools · Company Ops</h3>
      <small>
        {w.ops.enabled ? 'Enabled at midnight · ' : 'Manual mode · '}
        {w.ops.lastRun ? w.ops.lastRun.summary : 'Automate hosting, cloud bursting, and backups with blocks.'}
      </small>
    </div>
    <div class="row wrap">
      <button onclick={() => game.send({ type: 'ops', action: 'toggle' })}>
        {w.ops.enabled ? 'Disable auto' : 'Enable auto'}
      </button>
      <button class="primary" disabled={!!active} onclick={() => game.open('ops')}>
        Edit Ops script <ArrowRight size={15} />
      </button>
    </div>
  </section>
  <WarehouseOps />
  <DispatchOps />
  {#each ['Choose hosting', 'Managed by you', 'Client hosted'] as group}
    {@const list = contracts.filter((s) => {
      const live = w.studio.apps[s].license
      return (
        group === (!live ? 'Choose hosting' : live.host === 'client' ? 'Client hosted' : 'Managed by you')
      )
    })}
    {#if list.length}
      <section>
        <div class="sectionTitle"><h2>{group} · {list.length}</h2></div>
        {#each list as s (s)}
          {@const app = w.studio.apps[s]}
          {@const l = app.license}
          {@const plan = l && projection(w, s, l.host, l.lanes, day(w.minute) + 1, l.policy.revision)}
          {@const missed = l?.receipts.filter((r) => r.status === 'missed').length}
          <div class="line account" id={'plan-' + s}>
            <div class="row wrap">
              <Badge id={s} />
              <div class="grow">
                <b>{venues[s].title} · {venues[s].name}</b>
                <small>
                  {l
                    ? hostLabel(l.host) +
                      ' · v' +
                      l.policy.revision +
                      ' · ' +
                      (l.days ? 'Last payout ' + money(l.last) : 'Starts tonight')
                    : app.stopped
                      ? 'Stopped · no income or charges'
                      : 'Shift paid · no daily plan yet'}
                </small>
                {#if s === 'inbox'}<small>
                    {w.studio.audience.shops} shops · {money(app.price ?? 400)} per day
                  </small>{/if}
                {#if l && hasNewRelease(app)}<small class="gold">New release ready</small>{/if}
                {#if missed}<small class="danger">{missed} missed last night</small>{/if}
                {#if updateReady(w, s)}<small class="accent">Update requested</small>{/if}
              </div>
              {#if plan}<span class="cash">Up to {money(plan.net)} tonight</span>{/if}
              <button
                aria-expanded={open === s}
                onclick={() => {
                  if (open === s) open = undefined
                  else focusPlan(s)
                }}
              >
                {open === s ? 'Close' : l ? 'Manage' : 'Choose hosting'}
              </button>
            </div>
            {#if open === s}
              <div class="management">
                {#if !completed && updateReady(w, s)}<ReturnJob shop={s} />{/if}
                <License shop={s} bind:completed applied={() => focusPlan(s, true)} />
              </div>
            {/if}
          </div>
        {/each}
      </section>
    {/if}
  {/each}
  {#if deployments.some((s) => w.studio.apps[s].license?.host !== 'client') || w.studio.onCall}
    <section class="pad row between wrap">
      <div class="grow">
        <h3>On-call agent</h3>
        <small>
          Automatically spend {maintenanceCredits} credits when a future maintenance notice arrives for an app you
          manage. A busy agent may need help.
        </small>
      </div>
      <select
        aria-label="On-call agent"
        style="width:auto"
        value={w.studio.onCall ?? ''}
        onchange={(e) => game.send({ type: 'onCall', agent: (e.currentTarget.value as Agent) || null })}
      >
        <option value="">Manual coverage</option>
        {#each w.plans as agent}<option value={agent}>{agents[agent].name}</option>{/each}
      </select>
    </section>
  {/if}
  {#if w.studio.reviews.length}
    <section class="pad">
      <h2>Recent client shifts</h2>
      {#each w.studio.reviews.slice(0, 12) as r}
        <div class="line row wrap deployment">
          <span class="grow">
            <b>
              {venues[r.shop].title} v{r.policy.revision} · {r.changeTitle ??
                (r.kind ? shiftLabels[r.kind] : shiftName(r))} · {r.stars}★
            </b>
            <small>
              {stamp(r.at)} · {r.income
                ? money(r.income) + ' paid'
                : r.kind === 'retry'
                  ? 'No fee'
                  : 'Below 4★ · no delivery'}
              {r.cost ? '− ' + money(r.cost) + ' one-time rental' : ''}
            </small>
          </span>
          <span class="cash">{money(r.income - r.cost)} net</span>
          {#if w.studio.apps[r.shop].report?.at === r.at}<button
              class="link"
              disabled={!!active}
              onclick={() => game.open(r.shop, 'report')}
            >
              Results <ArrowRight size={14} />
            </button>{/if}
        </div>
      {/each}
    </section>
  {/if}
</div>

<style>
  .account {
    scroll-margin-top: 14px;
  }
  .account .grow {
    flex-basis: 220px;
  }
  .management {
    margin-top: 14px;
    padding: 15px;
    border-radius: 8px;
    background: #161a22;
  }
  .management :global(.returnJob) {
    padding-top: 0;
    border: 0;
  }
</style>
