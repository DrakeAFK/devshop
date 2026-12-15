<script lang="ts">
  import { game } from '../session.svelte'
  import { keys, agents, devices, money, equipment, stamp, sale, skills, day } from '../game/content'
  import { venues, forecast, hosting } from '../game/studio'
  import { workingPolicy, updateCount } from '../game/expansion'
  import { usage } from '../game/systems'
  import {
    CircuitBoard,
    Laptop,
    Monitor,
    Server,
    MemoryStick,
    Cloud,
    Star,
    GraduationCap,
  } from '@lucide/svelte'
  import Queue from './Queue.svelte'
  let w = $derived(game.world)
  let upgrades = $derived(updateCount(w))
  let peak = $derived(
    forecast(game.shop, game.entry === 'rush', workingPolicy(w.studio.apps[game.shop]).revision).peak,
  )
  let tab = $state('Equipment')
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
        {#each ['Equipment', 'Agents', 'Hosting'] as t}<button
            class:chosen={tab === t}
            onclick={() => (tab = t)}
          >
            {t}
          </button>{/each}
      </div>
    {:else}<div class="row"><Star class="gold" size={17} />{w.rep} reputation</div>{/if}
  </div>
  {#if game.view === 'Market'}
    {#if !w.studio.active && (game.entry === 'shift' || game.entry === 'rush')}
      <button class="link" onclick={() => game.open(game.shop, game.entry)}>← Return to shift setup</button>
    {/if}
    {#if tab === 'Equipment'}
      {#if !w.studio.active && (game.entry === 'shift' || game.entry === 'rush')}
        <section class="pad">
          <b>{venues[game.shop].title} · peak {peak} at once</b>
          <small>
            Renting cloud for this shift costs {money(hosting(w, 'cloud', peak).cost)}. An idle machine with {peak}
            slots can run it for free.
          </small>
        </section>
      {/if}
      <section>
        {#each keys(equipment) as item}
          {@const locked = item === 'rack' && upgrades < 2}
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
                {#if locked}<small class="gold">
                    Deliver two updates · {upgrades}/2
                  </small>{/if}
                {#if owned}<small class="cash">{d.ram} GB and {d.slots} slots in use</small>{/if}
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
                disabled={locked || w.cash < product.cost}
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
    {:else if tab === 'Agents'}
      <section>
        {#each keys(agents) as a}
          {@const agent = agents[a]}
          <div class="line shop row wrap">
            <span class="badge violet"><CircuitBoard /></span>
            <div class="grow">
              <h3>{agent.name} · {money(agent.cost)}/day</h3>
              <small>
                {a === 'review' || w.skills.Orchestration >= 40
                  ? 'Rescues cost 1 credit.'
                  : a === 'pro'
                    ? 'Can handle two simultaneous problems at 2 credits each.'
                    : 'Covers one mistake or overflow per group at 2 credits.'}
              </small><small>
                {w.credits[a]}/{agent.credits} credits · {agent.slots} concurrent · up to {agent.slots} rescues
                per group
              </small>
            </div>
            {#if a === 'free'}<span class="status">Included</span>
            {:else}<button
                class:primary={!w.plans.includes(a)}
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
          <b>{w.skills.Web >= 40 ? '$8' : '$9'} per slot</b>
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
        Each correct request earns money. Only requests that fit on your machine can be processed. Peak demand
        doubles on every third day.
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
        Contract income · {money(w.income)} / $1,000. Weekly living and internet bills of $77 are due on Day {Math.floor(
          (day(w.minute) - 1) / 7,
        ) *
          7 +
          8} at midnight.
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
    <p>
      Earn XP by doing new work or studying each lesson once. Abilities unlock at 40 XP. Level thresholds are
      0, 40, 100 and 200 XP.
    </p>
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
  {/if}
</div>
