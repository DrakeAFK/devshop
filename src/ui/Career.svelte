<script lang="ts">
  import { game } from '../session.svelte'
  import {
    keys,
    agents,
    decorItems,
    decorSale,
    devices,
    money,
    equipment,
    stamp,
    sale,
    skills,
    day,
  } from '../game/content'
  import { venues, forecast, hosting } from '../game/studio'
  import { workingPolicy } from '../game/expansion'
  import { isWarehouse } from '../game/warehouseCatalog'
  import { scenarios } from '../game/warehouse'
  import { usage } from '../game/systems'
  import { milestones } from '../game/community'
  import {
    CircuitBoard,
    Laptop,
    Monitor,
    Server,
    MemoryStick,
    Cloud,
    Star,
    GraduationCap,
    Sparkles,
    Building2,
    History,
  } from '@lucide/svelte'
  import Queue from './Queue.svelte'
  let w = $derived(game.world)
  let dailyAgents = $derived(w.plans.reduce((n, a) => n + agents[a].cost, 0))
  let loftDaily = $derived(w.decor.includes('loft') ? (decorItems.loft.daily ?? 0) : 0)
  let weekly = $derived(7700 + 7 * (dailyAgents + loftDaily))
  let bills = $derived(Math.floor((day(w.minute) - 1) / 7) * 7 + 8)
  let comparing = $derived(
    !w.studio.active && !w.freight.active && !w.dispatch.active && game.target === game.shop && (game.entry === 'shift' || game.entry === 'rush'),
  )
  let peak = $derived(
    isWarehouse(game.shop)
      ? scenarios[game.shop].peak
      : forecast(game.shop, game.entry === 'rush', workingPolicy(w.studio.apps[game.shop]).revision).peak,
  )
  let tab = $state('Equipment')
  let allHistory = $state(false)
  const practice = {
    Web: 'Deliver the theater or your own quote inbox.',
    Data: 'Deliver a checkout or meet a warehouse performance target.',
    Operations: 'Take on a sorting contract or your first rush at a shop.',
    Orchestration: 'Deliver a first shift with an agent covering an error or an overloaded machine.',
    Business: 'Launch the quote inbox or earn $180 in one night from live software.',
  }
  const lessons = {
    Web: 'A paid shift rents capacity once. Running a live app on the cloud costs money every night.',
    Data: 'Check that an entire order fits before you change stock. Each return should restore the exact quantity that left.',
    Operations:
      'Look at the largest group before you host an app. Traffic doubles on market days. Your own machine shares its capacity across all running apps.',
    Orchestration:
      'An agent can rescue a request that went wrong. The client still needs a working release. Fix any code errors before the shift ends.',
    Business:
      'Managed hosting pays more per correct request. Compare that income with your nightly costs and the work you could run on the same hardware.',
  }
</script>

<div class="page">
  <div class="row title between wrap">
    <h1>{game.view}</h1>
    {#if game.view === 'Market'}
      <div class="row segmented">
        {#each ['Equipment', 'Workspace', 'Agents', 'Hosting'] as t}<button
            class:chosen={tab === t}
            onclick={() => (tab = t)}
          >
            {t}
          </button>{/each}
      </div>
    {:else}<div class="row"><Star class="gold" size={17} />{w.rep} reputation</div>{/if}
  </div>
  {#if game.view === 'Market'}
    {#if comparing}
      <button class="link" onclick={() => game.open(game.shop, game.entry)}>← Return to shift setup</button>
    {/if}
    <div class="budget row between wrap">
      <b>{money(w.cash)} available</b>
      <span>Day {bills} · $77 in bills</span>
      <span>Agents · {money(dailyAgents)}/day</span>
    </div>
    {#if tab === 'Equipment'}
      {#if comparing}
        <section class="pad">
          <b>{venues[game.shop].title} · peak {peak} at once</b>
          <small>
            Renting cloud for this shift costs {money(hosting(w, 'cloud', peak).cost)}. An idle machine with {peak}
            slots can run it for free.
          </small>
        </section>
      {/if}
      <section>
        {#each keys(equipment).sort((a, b) => equipment[a].cost - equipment[b].cost) as item}
          {@const owned = w.owned.includes(item)}
          {@const product = equipment[item]}
          <div class="line shop row wrap">
            <span class="badge">
              {#if item === 'ram'}<MemoryStick />{:else if item === 'notebook'}<Laptop
                />{:else if item === 'server' || item === 'rack'}<Server />{:else}<Monitor />{/if}
            </span>
            <div class="grow">
              <h3>{product.name}</h3>
              {#if item === 'ram'}<small>
                  Fits your notebook · 4 GB → 8 GB · 3 → 6 simultaneous requests
                </small>
              {:else}
                {@const d = usage(w, item)}
                <small>
                  {d.maxRam} GB · {d.maxSlots} CPU · {item === 'server' || item === 'rack'
                    ? 'Dedicated hosting & shifts'
                    : 'Work, shifts & hosting'} · up to {Math.min(d.maxRam - 1, d.maxSlots * 3)} simultaneous requests
                </small>
                {#if owned}<small class="cash">
                    {d.ram} GB and {d.slots}
                    {d.slots === 1 ? 'slot' : 'slots'} in use
                  </small>{/if}
              {/if}
              {#if !owned}
                {@const left = w.cash - product.cost}
                <small class:gold={left >= 0 && left < weekly}>
                  {left < 0
                    ? money(-left) + ' short'
                    : money(left) +
                      ' left after purchase' +
                      (left < weekly ? ' · under one week of bills and agent fees' : '')}
                </small>
              {/if}
            </div>
            {#if owned}
              {#if item === w.dev}<span class="status">In use</span>
              {:else if item !== 'ram' && item !== 'server' && item !== 'rack'}<button
                  onclick={() => game.send({ type: 'use', device: item })}
                >
                  Use for work
                </button>{/if}
              {#if item !== 'notebook'}<button
                  onclick={() => {
                    if (confirm('Sell this item for ' + money(sale(item)) + '?'))
                      game.send({ type: 'sell', item })
                  }}
                >
                  Sell · {money(sale(item))}
                </button>{/if}
            {:else}
              <button
                class="primary"
                disabled={w.cash < product.cost}
                onclick={() => game.send({ type: 'buy', item })}
              >
                Buy · {money(product.cost)}
              </button>
            {/if}
          </div>
        {/each}
      </section>
      <p>
        One-time purchases. Each device reserves 1 GB for the system. Self-hosting shares RAM and CPU slots
        with local development. Resale pays 50%.
      </p>
    {:else if tab === 'Workspace'}
      <section>
        {#each keys(decorItems) as item}
          {@const product = decorItems[item]}
          {@const owned = w.decor.includes(item)}
          {@const left = w.cash - product.cost}
          <div class="line shop row wrap">
            <span class="badge">
              {#if item === 'loft'}<Building2 />{:else}<Sparkles />{/if}
            </span>
            <div class="grow">
              <h3>
                {product.name}{product.daily ? ` · ${money(product.daily)}/day` : ''}
              </h3>
              <small>{product.note}</small>
              {#if !owned}
                <small class:gold={left >= 0 && left < weekly}>
                  {left < 0
                    ? money(-left) + ' short'
                    : money(left) +
                      ' left after purchase' +
                      (left < weekly ? ' · tight against upcoming weekly bills' : '')}
                </small>
              {/if}
            </div>
            {#if owned}
              <button
                onclick={() => {
                  if (
                    confirm(
                      item === 'loft'
                        ? 'End Riverside Loft lease and move back to your bedroom?'
                        : 'Sell ' + product.name + ' for ' + money(decorSale(item)) + '?',
                    )
                  )
                    game.send({ type: 'sellDecor', item })
                }}
              >
                {item === 'loft' ? 'End lease' : `Sell · ${money(decorSale(item))}`}
              </button>
            {:else}
              <button
                class="primary"
                disabled={w.cash < product.cost}
                onclick={() => game.send({ type: 'buyDecor', item })}
              >
                {item === 'loft' ? 'Lease' : 'Buy'} · {money(product.cost)}
              </button>
            {/if}
          </div>
        {/each}
      </section>
      <p>
        Personal desk gear makes the workshop yours. Renting the Riverside Loft Office is optional and adds +2
        CPU slots and +8 GB cooling headroom on your servers in exchange for $25/day rent.
      </p>
    {:else if tab === 'Agents'}
      <section>
        {#each keys(agents) as a}
          {@const agent = agents[a]}
          <div class="line shop row wrap">
            <span class="badge violet"><CircuitBoard /></span>
            <div class="grow">
              <h3>{agent.name} · {money(agent.cost)}/day</h3>
              <small>
                {a === 'review'
                  ? 'Test regular and rush drafts or look for the toughest warehouse run in the next week. Each check costs 8 credits.'
                  : a === 'pro'
                    ? 'Drafts editable starter programs for 6 credits, or 4 with Orchestration. Handles two simultaneous overflows.'
                    : 'Covers one mistake or overflow per group. Can clear warehouse jams and prepare backup routes.'}
              </small><small>
                {w.credits[a]}/{agent.credits} credits · up to {agent.slots} rescues per group · {a ===
                  'review' || w.skills.Orchestration >= 40
                  ? '1 credit'
                  : '2 credits'} per rescue
              </small>
            </div>
            {#if a === 'free'}<span class="status">Included</span>
            {:else}<button
                class:primary={!w.plans.includes(a)}
                disabled={!w.plans.includes(a) && w.cash < agent.cost}
                onclick={() => game.send({ type: 'plan', agent: a })}
              >
                {w.plans.includes(a) ? 'Cancel plan' : 'Subscribe · ' + money(agent.cost)}
              </button>{/if}
          </div>
        {/each}
      </section>
      <p>
        Pay on activation and at midnight. Credits reset at midnight. Cancellation stops future charges. Spend
        8 credits in Operations to prepare a backup when network maintenance is announced.
      </p>
    {:else}
      <section>
        <div class="line shop row">
          <span class="badge"><Cloud /></span>
          <div class="grow">
            <h3>Rent for one shift</h3>
            <small>Handle the largest group in full. Pay once when you start.</small>
          </div>
          <b>{w.skills.Web >= 40 ? '$4' : '$5'} per slot</b>
        </div>
        <div class="line shop row">
          <span class="badge"><Monitor /></span>
          <div class="grow">
            <h3>Client machine</h3>
            <small>
              Choose a handoff after delivery. The client pays all costs. You can take over later.
            </small>
          </div>
          <b>$0.35 per request</b>
        </div>
        <div class="line shop row">
          <span class="badge"><Cloud /></span>
          <div class="grow">
            <h3>Managed cloud</h3>
            <small>
              Scales with traffic. You pay $2.50 per peak slot each midnight. Your inbox pays $0.25 per slot
              from subscription sales.
            </small>
          </div>
          <b>$1.20 per request</b>
        </div>
        <div class="line shop row">
          <span class="badge"><Server /></span>
          <div class="grow">
            <h3>Your hardware</h3>
            <small>
              Free for paid shifts. Hosting an app continuously costs $1 per active device per day. You share
              capacity with other work.
            </small>
          </div>
          <b>$1.20 per request</b>
        </div>
      </section>
      <p>
        Managed checkouts pay $0.60 per request below 80% service. Market days double base traffic. Warehouses
        pay a share of line profit.
      </p>
      <button onclick={() => game.go('Operations')}>Manage daily income</button>
    {/if}
  {:else if game.view === 'Ledger'}
    <section class="pad">
      <div class="row between">
        <h2>Cash balance</h2>
        <h2 class="cash mono">{money(w.cash)}</h2>
      </div>
      <p>
        Contract income · {money(w.income)} / $1,000. Weekly living and internet bills of $77 are due on Day {bills}
        at midnight. Fixed costs including agents total {money(weekly)} per week, before power and cloud fees.
      </p>
      {#if w.cash < 0}<p class="danger">Bills carried as debt. Take a no-cost repair shift in Jobs.</p>{/if}
      {#each w.ledger as e}<div class="line row">
          <span class="meta">{stamp(e.at)}</span>
          <div class="grow">{e.label}</div>
          <b class="mono" class:cash={e.amount > 0} class:danger={e.amount < 0}>{money(e.amount)}</b>
        </div>{/each}
    </section>
  {:else}
    {#if w.tasks.length}<section><Queue /></section>{/if}
    <section class="pad goals">
      <h2>Career milestones</h2>
      <small>Follow any path or mix them. Your workspace shows the closest unfinished milestone.</small>
      <div class="tracks">
        {#each milestones(w) as m}
          <div class="track">
            <div class="row between wrap">
              <b>{m.title}</b><span class:cash={m.progress >= 1}>
                {m.progress >= 1 ? 'Achieved' : m.value}
              </span>
            </div>
            <span class="meter"><span style:width={Math.min(100, m.progress * 100) + '%'}></span></span>
            <small>{m.goal}</small>
          </div>
        {/each}
      </div>
    </section>
    {#await import('./Drills.svelte')}
      <p role="status">Loading drills…</p>
    {:then module}
      <module.default />
    {:catch}
      <p role="alert">Drills couldn’t load. Reopen Skills or reload to try again.</p>
    {/await}
    <p>Learn by doing paid work, pass engineering drills above, or study each lesson once for 20 XP.</p>
    <section>
      {#each keys(skills) as skill}
        {@const xp = w.skills[skill]}
        <div class="line shop row wrap">
          <div class="grow">
            <h3>
              {skill === 'Orchestration' ? 'Agent Orchestration' : skill} · Lv {[40, 100, 200].filter(
                (v) => v <= xp,
              ).length + 1} · {xp} XP
            </h3>
            <small class:cash={xp >= 40}>{xp >= 40 ? 'Unlocked' : '40 XP'} · {skills[skill]}</small>
            {#if xp < 40}
              <small>{practice[skill]}</small>
            {/if}
            <details>
              <summary>Read lesson</summary>
              <p>{lessons[skill]}</p>
            </details>
          </div>
          {#if w.awards.includes('study' + skill)}<span class="status">Studied</span>
          {:else}<button onclick={() => game.send({ type: 'study', skill })}>
              <GraduationCap />Study · 90m · +20 XP
            </button>{/if}
        </div>
      {/each}
    </section>
    {#if w.history.length}
      <section class="pad">
        <h2><History size={17} /> {w.company} chronicle</h2>
        <small>Milestones, acquisitions, and turning points from this career.</small>
        {#each w.history.slice(0, allHistory ? w.history.length : 8) as ev}
          <div class="line row wrap">
            <span class="meta">{stamp(ev.at)}</span>
            <div class="grow">
              <b>{ev.title}</b>
              <small>{ev.detail}</small>
            </div>
          </div>
        {/each}
        {#if w.history.length > 8}
          <button class="link" onclick={() => (allHistory = !allHistory)}>
            {allHistory ? 'Show recent events' : 'Show all ' + w.history.length + ' events'}
          </button>
        {/if}
      </section>
    {/if}
  {/if}
</div>

<style>
  .goals h2 {
    margin-bottom: 4px;
  }
  .tracks {
    display: grid;
    grid-template-columns: repeat(2, minmax(0, 1fr));
    gap: 15px 24px;
    margin-top: 17px;
  }
  .track {
    font-size: 14px;
  }
  @media (max-width: 760px) {
    .tracks {
      grid-template-columns: minmax(0, 1fr);
    }
  }
  .track .row span {
    font-family: var(--mono);
    font-size: 13px;
  }
  .track .meter {
    width: 100%;
    margin: 6px 0;
  }
  .budget {
    border-inline-start: 2px solid var(--cash);
    color: var(--dim);
    font-size: 13px;
    padding: 8px 14px;
    background: #1b2528;
  }
  .budget b {
    color: var(--cash);
  }
</style>
