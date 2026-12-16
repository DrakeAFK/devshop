<script lang="ts">
  import { untrack } from 'svelte'
  import { Play, Pause, SkipForward, ArrowRight, RotateCcw, CircleCheck } from '@lucide/svelte'
  import {
    clearDispatchJam,
    dispatchGearInfo,
    dispatchScenarios,
    finishDispatch,
    newDispatchBoard,
    scoreDispatch,
    stepDispatch,
    westbridgeDispatch,
    type DispatchBoard,
    type DispatchGear,
    type DispatchId,
    type DispatchScan,
  } from '../../game/dispatch'
  import {
    dispatchBenchmark,
    dispatchBonuses,
    dispatchGearList,
    dispatchGearPrices,
    dispatchHostCapacity,
    dispatchLiveIncome,
    dispatchQuote,
    dispatchSeed,
    dispatchTargets,
  } from '../../game/dispatchCareer'
  import { agents, devices, keys, money, stamp } from '../../game/content'
  import { dispatchRoutes, executeBlocks } from '../../game/blocks'
  import type { Agent } from '../../game/types'
  import { hostLabel, type LicenseHost, type Rig } from '../../game/studio'
  import { game } from '../../session.svelte'
  import type { Editor } from './editor.svelte'
  import DispatchMap from './DispatchMap.svelte'

  let { editor, route }: { editor: Editor; route: DispatchId } = $props()

  const w = $derived(game.world)
  const site = $derived(w.dispatch.routes[route])
  const spec = $derived(dispatchScenarios[route])
  const active = $derived(w.dispatch.active?.shop === route ? w.dispatch.active : undefined)
  const draft = $derived(site.draft)
  const seed = $derived(dispatchSeed(w, route))
  let testedDraft = $state(untrack(() => JSON.stringify(site.draft)))
  const draftChanged = $derived(!active && JSON.stringify(draft) !== testedDraft)
  let orderPreview = $state('')

  let tab = $state<'map' | 'setup' | 'compare' | 'host' | 'report'>(
    untrack(() => (game.entry === 'income' && site.accepted ? 'host' : game.entry === 'report' && site.result ? 'report' : 'map')),
  )
  let rig = $state<Rig>(untrack(() => game.world.dev))
  let agent = $state<Agent | null>(null)
  let gear = $state<DispatchGear[]>(untrack(() => [...site.owned]))
  let host = $state<LicenseHost>(untrack(() => site.live?.host ?? (w.owned.includes('server') ? 'server' : 'cloud')))

  let board = $state<DispatchBoard>(untrack(() => active ? active.board : newDispatchBoard(route, seed, 4, [...site.owned])))
  let playing = $state(false)
  let selectedId = $state<number>()
  let inspecting = $state(false)

  $effect(() => {
    if (active) {
      board = active.board
      tab = 'map'
    }
  })

  $effect(() => {
    if (!playing || active || board.done || board.jam) {
      playing = false
      return
    }
    const timer = window.setInterval(() => {
      if (board.done || board.jam) {
        playing = false
        return
      }
      stepDispatch(board, draft)
      board = board
    }, 180)
    return () => clearInterval(timer)
  })

  const score = $derived(scoreDispatch(board))
  const plan = $derived(dispatchQuote(w, route, rig, gear))
  const chosenOrder = $derived(
    board.orders.find((o) => o.id === selectedId) ??
      board.orders.find((o) => o.scans.length > 0 && o.status === 'staged') ??
      board.orders.filter((o) => o.scans.length > 0).at(-1) ??
      board.orders[0],
  )
  const lastScan = $derived(chosenOrder?.scans.at(-1))

  const compare = $derived.by(() => {
    const mine = dispatchBenchmark(route, draft, seed, plan.lanes || spec.peak, gear)
    const rival = dispatchBenchmark(route, westbridgeDispatch(route), seed, plan.lanes || spec.peak, gear)
    const best = site.best ? dispatchBenchmark(route, site.best.program, seed, plan.lanes || spec.peak, gear) : undefined
    return { mine, rival, best }
  })

  function resetPractice(toEnd = false) {
    playing = false
    testedDraft = JSON.stringify(draft)
    orderPreview = ''
    const fresh = newDispatchBoard(route, seed, Math.max(2, plan.lanes || spec.peak), gear)
    if (toEnd) finishDispatch(fresh, draft)
    board = fresh
    inspecting = false
  }

  function tryDraftOnScan(scan: DispatchScan) {
    const run = executeBlocks(
      draft,
      { event: 'order', name: 'Test', quantity: 1, price: 0, paid: 0, sensors: scan.sensors },
      { stock: 0, memory: scan.memory, ...(scan.vars ? { vars: scan.vars } : {}) },
    )
    editor.event('order')
    editor.trace = run.trace
    editor.frame = 0
    editor.playing = false
    orderPreview = run.error
      ? run.error
      : run.dispatchTo
        ? `Draft → ${dispatchRoutes[run.dispatchTo]} (${run.cycles} ops)`
        : 'Draft chose no route'
  }

  function showTrace(scan?: DispatchScan) {
    if (!scan) return
    editor.event('order')
    editor.trace = scan.trace
    editor.frame = 0
    editor.playing = false
  }

  function startShift() {
    playing = false
    if (game.send({ type: 'dispatch', route, action: 'start', rig, gear, agent }).ok) {
      tab = 'map'
    }
  }
</script>

<section class="register floorPanel dispatchPanel">
  <div class="row between wrap head">
    <div>
      <div class="eyebrow cash">Delivery Dispatch</div>
      <h2>{spec.title}</h2>
    </div>
    <div class="row segmented">
      {#each [
        ['map', 'Live map'],
        ['setup', 'Plan run'],
        ['compare', 'Compare'],
        ...(site.accepted ? [['host', 'Hosting'] as const] : []),
        ...(site.result ? [['report', 'Report'] as const] : []),
      ] as [key, label]}
        <button class:chosen={tab === key} onclick={() => (tab = key as typeof tab)}>{label}</button>
      {/each}
    </div>
  </div>

  {#if tab === 'map'}
    <DispatchMap {board} selected={chosenOrder?.id} inspect={(id) => { selectedId = id; inspecting = true; showTrace(board.orders.find((o) => o.id === id)?.scans.at(-1)) }} />
    <div class="opBody">
      <div class="row between wrap">
        <span class="mono">
          Min {board.tick}/{board.duration} · On time {score.onTime}/{score.total} · Profit{' '}
          <b class:cash={score.profit >= dispatchTargets[route]}>{money(score.profit)}</b>
        </span>
        <span class="meta">
          V1 {score.van1Trips} trips · V2 {score.van2Trips} trips · Courier {score.courierTrips} · {score.avgCycles} ops
        </span>
      </div>

      <div class="row wrap">
        {#if active}
          {#if board.jam}
            <button class="primary" onclick={() => game.send({ type: 'dispatch', route, action: 'clear' })}>
              Clear jam (Bike couriers)
            </button>
          {/if}
          {#if JSON.stringify(active.program) !== JSON.stringify(draft)}
            <button class="primary" onclick={() => game.send({ type: 'dispatch', route, action: 'patch' })}>
              Patch live controller
            </button>
          {/if}
          <button onclick={() => game.send({ type: 'advance', minutes: 15 })}>+15 min</button>
          <button class="primary" onclick={() => game.send({ type: 'advance', minutes: 'next', finishLine: true })}>
            Finish run
          </button>
        {:else}
          <button class="primary" disabled={board.done || board.jam} onclick={() => (playing = !playing)}>
            {#if playing}<Pause size={14} /> Pause{:else}<Play size={14} fill="currentColor" /> Watch{/if}
          </button>
          <button disabled={board.done || board.jam} onclick={() => { playing = false; stepDispatch(board, draft); board = board }}>
            <SkipForward size={14} /> +1m
          </button>
          <button onclick={() => resetPractice(true)}>Run to end</button>
          <button class="plain" onclick={() => resetPractice(false)}><RotateCcw size={14} /> Reset</button>
          {#if draftChanged}
            <button class="link" onclick={() => resetPractice(true)}>Draft edited · re-run</button>
          {/if}
          {#if board.jam}
            <button class="primary" onclick={() => { clearDispatchJam(board); board = board }}>Clear jam</button>
          {/if}
        {/if}
      </div>

      <div class="callout">
        <b>Order inspector</b>
        <div class="row wrap">
          <select aria-label="Select delivery order" bind:value={selectedId}>
            {#each board.orders as o}
              <option value={o.id}>
                #{o.id} · Z{o.zone} · {o.weight}kg{o.urgent ? ' · RUSH' : ''} · {o.status}
              </option>
            {/each}
          </select>
          <button class="link" onclick={() => { inspecting = !inspecting; if (inspecting) showTrace(lastScan) }}>
            {inspecting ? 'Hide trace' : 'Inspect trace'}
          </button>
        </div>
        {#if lastScan}
          <small class:danger={!!lastScan.error}>
            Min {lastScan.tick} · {lastScan.decision ? dispatchRoutes[lastScan.decision] : 'No decision'} · {lastScan.cycles} ops
            {lastScan.error ? ` · ${lastScan.error}` : ` · due min ${chosenOrder.due}`}
          </small>
          {#if inspecting}
            <small class="mono">
              Sensors: zone={lastScan.sensors.zone} wt={lastScan.sensors.weight} rush={lastScan.sensors.urgent} left={lastScan.sensors.timeLeft} v1={lastScan.sensors.van1Free} v2={lastScan.sensors.van2Free} staged={lastScan.sensors.queued}
            </small>
            {#each lastScan.trace as frame, i}
              <button class="plain frame" onclick={() => { showTrace(lastScan); editor.frame = i }}>
                <span class="meta">{i + 1}</span> {frame.text}
              </button>
            {/each}
            <div class="row wrap">
              <button onclick={() => lastScan && tryDraftOnScan(lastScan)}>Try draft on this order</button>
              {#if orderPreview}<strong class="accent">{orderPreview}</strong>{/if}
            </div>
          {/if}
        {:else}
          <small>Arrives min {chosenOrder?.arrives} · due min {chosenOrder?.due}.</small>
        {/if}
      </div>

      {#if !active}
        <div class="row between wrap">
          <small>{spec.terms}</small>
          <button class="primary" onclick={() => (tab = 'setup')}>
            Plan paid run {plan.fee ? `· ${money(plan.fee)}` : ''} <ArrowRight size={14} />
          </button>
        </div>
      {/if}
    </div>
  {:else if tab === 'setup'}
    <div class="opBody">
      <div class="row between wrap">
        <h3>{plan.name} · {spec.count} orders</h3>
        <b class="cash">{money(plan.fee)} for 4★</b>
      </div>
      <small>{spec.goal}</small>
      {#if !site.bonusPaid}<small class="gold">
          Efficiency bonus: +{money(dispatchBonuses[route])} at {money(dispatchTargets[route])} route profit.
        </small>{/if}
      <div class="row wrap fields">
        <label>
          Computer
          <select bind:value={rig}>
            {#each keys(devices).filter((d) => w.owned.includes(d)) as d}
              <option value={d}>{devices[d].name} · {dispatchQuote(w, route, d, []).lanes} slots</option>
            {/each}
            <option value="cloud">Cloud · {spec.peak} slots · {money(dispatchQuote(w, route, 'cloud', []).cost)}</option>
          </select>
        </label>
        <label>
          Jam cover
          <select bind:value={agent}>
            <option value={null}>Manual</option>
            {#each w.plans as a}
              <option value={a}>{agents[a].name} · {w.credits[a]} credits</option>
            {/each}
          </select>
        </label>
      </div>
      {#each dispatchGearList as item}
        {@const owned = site.owned.includes(item)}
        <div class="kit row wrap">
          <label class="check grow">
            <input type="checkbox" value={item} bind:group={gear} />
            <span>
              {dispatchGearInfo[item].name} · {owned ? 'Owned' : `Rent ${money(dispatchGearPrices[item].rent)}`}
              <small>{dispatchGearInfo[item].description}</small>
            </span>
          </label>
          {#if owned}
            <button
              disabled={site.live?.gear.includes(item)}
              onclick={() => {
                if (game.send({ type: 'dispatch', route, action: 'sell', item }).ok)
                  gear = gear.filter((g) => g !== item)
              }}
            >
              Sell {money(dispatchGearPrices[item].buy / 2)}
            </button>
          {:else}
            <button
              disabled={w.cash < dispatchGearPrices[item].buy}
              onclick={() => {
                if (game.send({ type: 'dispatch', route, action: 'buy', item }).ok && !gear.includes(item))
                  gear = [...gear, item]
              }}
            >
              Buy {money(dispatchGearPrices[item].buy)}
            </button>
          {/if}
        </div>
      {/each}
      <button
        class="primary"
        disabled={!plan.lanes || plan.total > w.cash || !draft.order.length}
        onclick={startShift}
      >
        Start paid dispatch{plan.total ? ` · pay ${money(plan.total)}` : ' · free'}
      </button>
    </div>
  {:else if tab === 'compare'}
    <div class="opBody">
      <h3>Head-to-head benchmark (identical cargo & upgrades)</h3>
      <div class="compareGrid">
        <div>
          <b>Your Draft</b>
          <div>{compare.mine.stars}★ · {compare.mine.onTime}/{compare.mine.total} on time</div>
          <div class="cash">{money(compare.mine.profit)} profit</div>
          <small>Fuel {money(compare.mine.fuelCost)} · Courier {money(compare.mine.courierCost)} · {compare.mine.avgCycles} ops</small>
        </div>
        <div>
          <b>Westbridge Dispatch</b>
          <div>{compare.rival.stars}★ · {compare.rival.onTime}/{compare.rival.total} on time</div>
          <div>{money(compare.rival.profit)} profit</div>
          <small>Fuel {money(compare.rival.fuelCost)} · Courier {money(compare.rival.courierCost)} · {compare.rival.avgCycles} ops</small>
        </div>
        {#if compare.best}
          <div>
            <b>Your Best</b>
            <div>{compare.best.stars}★ · {compare.best.onTime}/{compare.best.total} on time</div>
            <div class="gold">{money(compare.best.profit)} profit</div>
          </div>
        {/if}
      </div>
    </div>
  {:else if tab === 'host'}
    <div class="opBody">
      <h3>Nightly dispatch hosting</h3>
      <small>
        {site.live
          ? `Currently live on ${hostLabel(site.live.host)} · earning ~${money(dispatchLiveIncome(w, route))}/night`
          : 'Publish your accepted controller to earn a share of nightly route profit.'}
      </small>
      <label>
        Host
        <select bind:value={host}>
          <option value="client">Client handles (3% share)</option>
          {#each keys(devices).filter((d) => w.owned.includes(d)) as d}
            <option value={d}>{devices[d].name} · {dispatchHostCapacity(w, route, d)} slots (10% share)</option>
          {/each}
          <option value="cloud">Managed cloud · $1.40/slot (10% share)</option>
        </select>
      </label>
      <div class="row wrap">
        <button
          class="primary"
          onclick={() =>
            game.send({
              type: 'dispatch',
              route,
              action: 'publish',
              host,
              gear: gear.filter((g) => site.owned.includes(g)),
            })}
        >
          <CircleCheck size={15} /> Publish live route
        </button>
        {#if site.live}
          <button onclick={() => game.send({ type: 'dispatch', route, action: 'publish', host: null, gear: [] })}>
            Take offline
          </button>
        {/if}
      </div>
    </div>
  {:else if site.result}
    {@const r = site.result.score}
    <div class="opBody">
      <div class="eyebrow gold">{stamp(site.result.at)} · {r.stars}★</div>
      <div class="row between">
        <h2>{r.stars >= 4 ? 'Route Certified' : 'Missed Dispatch Target'}</h2>
        <b class="cash">{money(site.result.fee + site.result.bonus - site.result.cost)} net</b>
      </div>
      <div class="callout">
        <b>{r.onTime}/{r.total} on time · {r.urgentOnTime}/{r.urgent} urgent · {r.late} late · {r.expired} expired</b>
        <small>Gross {money(r.gross)} − Fuel {money(r.fuelCost)} − Courier {money(r.courierCost)} = {money(r.profit)} profit</small>
        <small>V1 {r.van1Trips} trips · V2 {r.van2Trips} trips · Courier {r.courierTrips} · {r.avgCycles} avg ops/decision</small>
      </div>
      <p>{r.note}</p>
      <div class="row wrap">
        {#if r.stars >= 4}<button class="primary" onclick={() => (tab = 'host')}>Choose hosting</button>{/if}
        <button onclick={() => (tab = 'compare')}>Compare vs Westbridge</button>
        <button onclick={() => (tab = 'map')}>Back to live map</button>
      </div>
    </div>
  {/if}
</section>

<style>
  .dispatchPanel {
    display: flex;
    flex-direction: column;
  }
  .head,
  .opBody {
    padding: 14px 16px;
    display: flex;
    flex-direction: column;
    gap: 10px;
  }
  .head {
    flex-direction: row;
    border-bottom: 1px solid var(--line);
  }
  .compareGrid {
    display: grid;
    grid-template-columns: repeat(auto-fit, minmax(150px, 1fr));
    gap: 10px;
    padding: 10px;
    background: #101624;
    border: 1px solid var(--line);
    border-radius: 8px;
    font-size: 13px;
  }
  .frame {
    justify-content: flex-start;
    text-align: left;
    min-height: 26px;
    font-size: 12px;
  }
  .fields {
    gap: 12px;
  }
  .kit {
    border-top: 1px solid var(--line);
    padding-top: 8px;
    gap: 10px;
  }
</style>
