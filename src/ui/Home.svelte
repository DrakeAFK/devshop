<script lang="ts">
  import {
    ArrowRight,
    ArrowUpRight,
    ChevronRight,
    Laptop,
    Monitor,
    Cpu,
    MemoryStick,
    Flag,
    Clock3,
    BriefcaseBusiness,
    ListTodo,
    Radio,
    Blocks,
  } from '@lucide/svelte'
  import { venues, royaltyTarget, shops, regularShops, unlocked, recommended, forecast } from '../game/studio'
  import { updateReady, workingPolicy } from '../game/expansion'
  import ReturnJob from './ReturnJob.svelte'
  import Spotlight from './Spotlight.svelte'
  import { isWarehouse, warehouses } from '../game/warehouseCatalog'
  import { dispatchIds, dispatchScenarios } from '../game/dispatch'
  import { milestones, shiftTerms } from '../game/community'
  import District from './District.svelte'
  import WarehouseHome from './WarehouseHome.svelte'
  import Desk from './Desk.svelte'
  import Badge from './Badge.svelte'
  import Queue from './Queue.svelte'
  import { game } from '../session.svelte'
  import { devices, equipment, money, time, day } from '../game/content'
  import { usage } from '../game/systems'
  let w = $derived(game.world)
  let shift = $derived(w.studio.active)
  let d = $derived(usage(w, w.dev))
  let done = $derived(shops.filter((s) => w.studio.apps[s].best >= 4))
  let routes = $derived(dispatchIds.filter((id) => w.dispatch.routes[id].accepted))
  let delivered = $derived(done.length + routes.length)
  let renaming = $state(false)
  let companyName = $state('')
  let updates = $derived(regularShops.filter((s) => updateReady(w, s)))
  let goal = $derived(
    milestones(w)
      .filter((m) => m.progress < 1)
      .sort((a, b) => b.progress - a.progress)[0],
  )
  let pending = $derived(
    done.filter((s) =>
      isWarehouse(s)
        ? !w.freight.sites[s].live
        : w.studio.apps[s].policy.revision !== w.studio.apps[s].license?.policy.revision &&
          !w.studio.apps[s].stopped,
    ).length + routes.filter((id) => !w.dispatch.routes[id].live).length,
  )
  let machines = $derived(w.owned.filter((i) => i !== 'ram' && i !== w.dev))
  let next = $derived(recommended(w, w.studio.reviews[0]?.shop))
  let resume = $derived(
    w.studio.lastOpened &&
      !isWarehouse(w.studio.lastOpened) &&
      (w.studio.apps[w.studio.lastOpened].best < 4 || w.studio.apps[w.studio.lastOpened].updating)
      ? w.studio.lastOpened
      : undefined,
  )
  let suggested = $derived(shift?.shop ?? resume ?? next ?? game.shop)
  let options = $derived(
    [
      ...(next || resume || shift ? [suggested] : []),
      ...regularShops.filter((s) => s !== suggested && unlocked(w, s) && !done.includes(s)),
    ].slice(0, 4),
  )
</script>

<div class="page home">
  <div class="row between title">
    <div class="row wrap">
      {#if renaming}
        <form
          class="row"
          onsubmit={(e) => {
            e.preventDefault()
            if (game.send({ type: 'renameCompany', name: companyName }).ok) renaming = false
          }}
        >
          <input aria-label="Company name" maxlength="32" bind:value={companyName} />
          <button type="submit">Save</button>
          <button type="button" class="plain" onclick={() => (renaming = false)}>Cancel</button>
        </form>
      {:else}
        <h1>{w.company}</h1>
        <button
          class="plain meta"
          onclick={() => {
            companyName = w.company
            renaming = true
          }}
        >
          Rename
        </button>
      {/if}
    </div>
    <button class="goal plain" title={goal?.goal} onclick={() => game.go(delivered ? 'Skills' : 'Jobs')}>
      <Flag size={16} class="gold" />
      {#if !delivered}
        First delivery · 4★
      {:else if !goal}
        All four career milestones
      {:else}
        {goal.title}
        <span class="meter"><span style:width={100 * goal.progress + '%'}></span></span>
        <b class="mono">{goal.value}</b>
        <ChevronRight size={15} />
      {/if}
    </button>
  </div>
  <div class="homeGrid">
    <div class="stack">
      <section class="desk">
        <Desk />
        <button class="machine plain full" onclick={() => game.go('Market')}>
          {#if w.dev === 'notebook'}<Laptop size={21} />{:else}<Monitor />{/if}<b>{devices[w.dev].name}</b>
          <div class="grow"></div>
          <span title="RAM in use"><MemoryStick size={17} /> {d.ram}/{d.maxRam} GB</span>
          <span title="CPU slots in use"><Cpu size={16} /> {d.slots}/{d.maxSlots} CPU</span>
          <ChevronRight size={17} />
        </button>
        {#if delivered || machines.length}
          <div class="gear row wrap">
            {#each machines as m}
              {#if m !== 'ram'}
                {@const used = usage(w, m)}
                <button class="plain" onclick={() => game.go('Operations')}>
                  <span class="led" class:on={used.slots > 0}></span>{devices[m].name} · {used.slots}/{used.maxSlots}
                  CPU
                </button>
              {/if}
            {/each}
            {#if !w.owned.includes('rack')}
              {@const item =
                !w.owned.includes('ram') && w.dev === 'notebook'
                  ? 'ram'
                  : !w.owned.includes('server')
                    ? 'server'
                    : 'rack'}
              <button class="link" onclick={() => game.go('Market')}>
                {equipment[item].name} · {money(equipment[item].cost)}
                <ChevronRight size={14} />
              </button>{/if}
          </div>
        {/if}
      </section>
      {#if delivered}<District />{:else if !w.freight.active && !w.dispatch.active}<WarehouseHome />{/if}
      <Spotlight />
      {#if w.rival.bids.length || w.rival.awarded.length}
        <section class="pad row between wrap">
          <div>
            <h3>
              {w.rival.awarded.length
                ? `Awarded contract · ${w.rival.awarded[0].client}`
                : `Competitive bid vs Westbridge · ${w.rival.bids.length} open`}
            </h3>
            <small>
              {w.rival.awarded.length
                ? `Deliver 4★ in Studio by Day ${w.rival.awarded[0].dueDay} to earn ${money(w.rival.awarded[0].payout)}.`
                : 'Compare your proposal against Westbridge Systems in Jobs.'}
            </small>
          </div>
          <button class="link" onclick={() => game.go('Jobs')}>
            Review bids <ArrowRight size={14} />
          </button>
        </section>
      {/if}
      {#if updates.length}
        <section class="pad">
          <div class="row between">
            <h2>Return visits · {updates.length}</h2>
            <button class="link" onclick={() => game.go('Jobs')}>View all <ArrowRight size={15} /></button>
          </div>
          {#each updates.slice(0, 2) as s}<ReturnJob shop={s} />{/each}
        </section>
      {/if}
      <section>
        <div class="sectionTitle">
          <h2><BriefcaseBusiness /> Job board</h2>
          <button class="link" onclick={() => game.go('Jobs')}>All jobs <ArrowRight size={15} /></button>
        </div>
        {#each options as s}
          {@const plan = forecast(s, false, workingPolicy(w.studio.apps[s]).revision)}
          <button
            class="jobRow plain full"
            disabled={!!w.freight.active || !!w.dispatch.active || (!!shift && shift.shop !== s)}
            onclick={() => game.open(s)}
          >
            <Badge id={s} />
            <span class="grow"><b>{venues[s].title}</b><small>{venues[s].name}</small></span>
            <span class="muted row"><Clock3 size={14} />{plan.total} requests</span>
            <b class="cash mono">
              {money(
                w.studio.apps[s].updating
                  ? w.studio.apps[s].offer!.bonus
                  : shift?.shop === s
                    ? shift.fee
                    : shiftTerms(w, s, false).fee,
              )}
            </b><ChevronRight size={17} />
          </button>
        {:else}
          <div class="pad">
            <b>Check in with your clients</b>
            <p>Watch for support work after each night of traffic.</p>
            <button onclick={() => game.go('Jobs')}>Browse shifts <ArrowRight size={15} /></button>
          </div>
        {/each}
      </section>
    </div>
    <div class="stack">
      {#if w.dispatch.active}
        <section class="guide pad">
          <div class="eyebrow cash"><Blocks />Active Dispatch</div>
          <h2>{dispatchScenarios[w.dispatch.active.shop].title}</h2>
          <p>
            {w.dispatch.active.board.jam
              ? 'Staging dock jammed. Inspect orders in Studio.'
              : `Minute ${w.dispatch.active.board.tick} / ${w.dispatch.active.board.duration} · Vans moving across Riverside`}
          </p>
          <button class="primary full" onclick={() => game.open(w.dispatch.active!.shop)}>
            Open Dispatch <ArrowRight />
          </button>
        </section>
      {:else if w.freight.active}<div class="dockhome active"><WarehouseHome /></div>{:else}
        <section class="guide pad">
          <div class="eyebrow accent">
            <Blocks />{shift ? 'On shift' : resume ? 'In progress' : delivered ? 'Next job' : 'First job'}
          </div>
          {#if shift}
            <h2>{venues[shift.shop].title}</h2>
            <p>
              Group {shift.wave} of {venues[shift.shop].waves.length} · {shift.records.length} requests. Next group
              at {time(shift.next)}.
            </p>
            <button class="primary full" onclick={() => game.open(shift.shop)}>
              Return to shift <ArrowRight />
            </button>
          {:else if next || resume}
            <h2>{venues[suggested].title}</h2>
            {#if suggested === 'C01' && !delivered}
              <p>
                The bakery charges for one box even when you order two. Try it, change the blocks and run a
                paid shift for up to <strong>$95</strong>.
              </p>
            {:else}
              <p>
                {w.studio.apps[suggested].updating
                  ? w.studio.apps[suggested].offer?.reason
                  : venues[suggested].note}
              </p>
            {/if}
            <button
              class="primary full"
              onclick={() => game.open(suggested, resume ? 'practice' : undefined)}
            >
              {resume ? 'Continue coding' : suggested === 'C01' ? 'Fix the checkout' : 'Open in Studio'}
              <ArrowRight />
            </button>
          {:else}
            <h2>
              {updates.length
                ? 'New work from your clients'
                : pending
                  ? 'Ready to go live'
                  : 'Your business is running'}
            </h2>
            <p>
              {updates.length
                ? 'Pick an update and build on your last release.'
                : pending
                  ? 'Choose a host for your delivered apps so customers can start using them.'
                  : 'Check your daily income or take a support shift. Clients can ask for changes as their orders come in.'}
            </p>
            <button
              class="primary full"
              onclick={() => game.go(pending && !updates.length ? 'Operations' : 'Jobs')}
            >
              {pending && !updates.length ? 'Set up hosting' : 'Find work'}
              <ArrowRight />
            </button>
          {/if}
        </section>
        {#if delivered && !shift}<div class="dockhome"><WarehouseHome /></div>{/if}
      {/if}
      {#if delivered}
        <section class="pad">
          <h3>Last midnight · {money(w.studio.lastDay)}</h3>
          {#if pending}<small class="gold">
              {pending} ready to publish · choose hosting in Operations.
            </small>{/if}
          <p>
            Best day {money(w.studio.bestDay)} / {money(royaltyTarget)} · {regularShops.filter(
              (s) => w.studio.apps[s].license,
            ).length +
              warehouses.filter((s) => w.freight.sites[s].live).length +
              dispatchIds.filter((d) => w.dispatch.routes[d].live).length} running
          </p>
          <div class="row wrap between">
            <button class="link" onclick={() => game.go('Operations')}>
              Manage hosting <ArrowRight size={14} />
            </button>
            <button class="link" onclick={() => game.open('ops')}>
              Company Ops · {w.ops.enabled ? 'Auto' : 'Manual'} <ArrowRight size={14} />
            </button>
          </div>
        </section>
      {/if}
      <section class="workers">
        <div class="sectionTitle">
          <h2><ListTodo /> Work queue</h2>
          <span class="meta">{w.tasks.filter((t) => t.status === 'running').length} active</span>
        </div>
        <Queue />
      </section>
      <section class="activity">
        <div class="sectionTitle">
          <h2><Radio />Activity</h2>
          <button class="plain" aria-label="Show notifications" onclick={() => (game.drawer = 'notices')}>
            <ArrowUpRight size={17} />
          </button>
        </div>
        {#each w.notices.slice(0, 3) as n}
          <div class="row log">
            <span class="meta">{day(n.at) === day(w.minute) ? time(n.at) : 'D' + day(n.at)}</span><span
              class:danger={n.type === 'alert'}
            >
              {n.message}
            </span>
          </div>
        {/each}
        {#if w.notices.length === 1}<div class="row log">
            <span class="meta">09:00</span>Used notebook is online.
          </div>{/if}
      </section>
    </div>
  </div>
</div>

<style>
  .gear {
    padding: 5px 18px;
    border-top: 1px solid var(--line);
    gap: 4px 15px;
  }
  .gear button {
    font-size: 12px;
    padding: 3px 0;
    min-height: 30px;
  }
  .led {
    width: 7px;
    height: 7px;
    background: #6c7280;
    border-radius: 50%;
  }
  .led.on {
    background: var(--cash);
    box-shadow: 0 0 8px #8bdcaf66;
  }
  @media (max-width: 1000px) {
    .dockhome {
      order: -1;
    }
    .dockhome.active {
      order: -3;
    }
  }
</style>
