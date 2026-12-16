<script lang="ts">
  import { untrack } from 'svelte'
  import { Play, Pause, SkipForward, ArrowRight, RotateCcw, CircleCheck } from '@lucide/svelte'
  import {
    clearDispatchJam,
    courierLeft,
    courierRate,
    overflowRate,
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
    dispatchShare,
    dispatchTargets,
  } from '../../game/dispatchCareer'
  import { agents, devices, keys, money, stamp } from '../../game/content'
  import { dispatchRoutes, executeBlocks } from '../../game/blocks'
  import type { Agent } from '../../game/types'
  import { hostLabel, rescueCost, type LicenseHost, type Rig } from '../../game/studio'
  import { game } from '../../session.svelte'
  import type { Editor } from './editor.svelte'
  import DispatchMap from './DispatchMap.svelte'

  let { editor, route }: { editor: Editor; route: DispatchId } = $props()

  const w = $derived(game.world)
  const site = $derived(w.dispatch.routes[route])
  const spec = $derived(dispatchScenarios[route])
  const active = $derived(w.dispatch.active?.shop === route ? w.dispatch.active : undefined)
  const draft = $derived(site.draft)
  let testedDraft = $state(untrack(() => JSON.stringify(site.draft)))
  const draftChanged = $derived(!active && JSON.stringify(draft) !== testedDraft)
  let orderPreview = $state('')

  let tab = $state<'map' | 'setup' | 'compare' | 'host' | 'report'>(
    untrack(() =>
      game.entry === 'income' && site.accepted
        ? 'host'
        : game.entry === 'report' && site.result
          ? 'report'
          : 'map',
    ),
  )
  let rig = $state<Rig>(untrack(() => game.world.dev))
  let agent = $state<Agent | null>(null)
  let gear = $state<DispatchGear[]>(untrack(() => [...site.owned]))
  let host = $state<LicenseHost>(
    untrack(() => site.live?.host ?? (w.owned.includes('server') ? 'server' : 'cloud')),
  )

  const plan = $derived(dispatchQuote(w, route, rig, gear))
  const seed = $derived(plan.seed)
  const lanes = $derived(plan.lanes || spec.peak)
  const hostSlots = $derived(dispatchHostCapacity(w, route, host))
  const hostingGear = $derived(gear.filter((g) => site.owned.includes(g)))
  let trial = $state<DispatchBoard>(untrack(() => newDispatchBoard(route, seed, lanes, gear)))
  const board = $derived(active?.board ?? trial)
  let playing = $state(false)
  let selectedId = $state<number>()
  let inspecting = $state(false)
  let inShift = $state(untrack(() => !!active))
  let panel = $state<HTMLElement>()
  let compareLast = $state(false)

  function openTab(key: typeof tab) {
    tab = key
    playing = false
    panel?.scrollTo(0, 0)
  }

  $effect(() => {
    if (active) {
      inShift = true
    } else if (inShift && w.dispatch.last) {
      trial = w.dispatch.last
      inShift = false
      inspecting = false
      selectedId = undefined
      editor.trace = []
      editor.pane = 'line'
      openTab('report')
    }
  })

  $effect(() => {
    if (!playing || active || board.done || board.jam || game.drawer || tab !== 'map') return
    const timer = window.setInterval(() => {
      if (!document.hidden) stepDispatch(trial, draft)
    }, 180)
    return () => clearInterval(timer)
  })

  $effect(() => {
    if (board.done || board.jam) playing = false
  })

  $effect(() => {
    const latest = JSON.stringify(draft)
    playing = false
    if (untrack(() => !board.tick)) testedDraft = latest
  })

  function openMap() {
    if (
      !active &&
      (trial.seed !== seed ||
        trial.lanes !== lanes ||
        trial.gear.length !== gear.length ||
        gear.some((item) => !trial.gear.includes(item)))
    )
      resetPractice()
    openTab('map')
  }

  const score = $derived(scoreDispatch(board))
  const chosenOrder = $derived(
    board.orders.find((o) => o.id === selectedId) ??
      board.orders.find((o) => o.scans.length > 0 && o.status === 'staged') ??
      board.orders.filter((o) => o.scans.length > 0).at(-1) ??
      board.orders[0],
  )
  const lastScan = $derived(chosenOrder?.scans.at(-1))

  const comparison = $derived(compareLast && site.result ? site.result : { seed, lanes, gear })
  const compare = $derived.by(() => {
    const { seed, lanes, gear } = comparison
    const mine = dispatchBenchmark(route, draft, seed, lanes, gear)
    const rival = dispatchBenchmark(route, westbridgeDispatch(route), seed, lanes, gear)
    const best = site.best ? dispatchBenchmark(route, site.best.program, seed, lanes, gear) : undefined
    return { mine, rival, best }
  })

  function resetPractice(toEnd = false) {
    playing = false
    testedDraft = JSON.stringify(draft)
    orderPreview = ''
    selectedId = undefined
    editor.trace = []
    const fresh = newDispatchBoard(route, seed, lanes, gear)
    if (toEnd) finishDispatch(fresh, draft)
    trial = fresh
    inspecting = false
  }

  function inspect(id: number) {
    playing = false
    if (active && w.speed) game.send({ type: 'speed', speed: 0 })
    selectedId = id
    inspecting = true
    orderPreview = ''
    showTrace(board.orders.find((o) => o.id === id)?.scans.at(-1))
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
    editor.event('order')
    if (!scan) return
    editor.trace = scan.trace
    editor.frame = 0
    editor.playing = false
  }

  function startShift() {
    playing = false
    if (game.send({ type: 'dispatch', route, action: 'start', rig, gear, agent }).ok) {
      inspecting = false
      selectedId = undefined
      editor.trace = []
      testedDraft = JSON.stringify(draft)
      openTab('map')
    }
  }
</script>

<section class="floorPanel dispatchPanel" bind:this={panel}>
  <div class="deck row">
    <button class:here={tab === 'map'} onclick={openMap}>{active ? 'On shift' : 'Live map'}</button>
    {#if !active}
      <button class:here={tab === 'setup'} onclick={() => openTab('setup')}>Plan run</button>
      <button
        class:here={tab === 'compare'}
        onclick={() => {
          compareLast = false
          openTab('compare')
        }}
      >
        Compare
      </button>
      {#if site.accepted}<button class:here={tab === 'host'} onclick={() => openTab('host')}>
          Hosting
        </button>{/if}
      {#if site.result}<button class:here={tab === 'report'} onclick={() => openTab('report')}>
          Report
        </button>{/if}
    {/if}
  </div>

  {#if tab === 'map'}
    <DispatchMap {board} selected={chosenOrder?.id} {inspect} />
    <div class="row wrap gauges">
      <span>Min {board.tick}/{board.duration}</span>
      <span class:cash={score.onTime >= spec.onTimeTarget}>On time {score.onTime}/{score.total}</span>
      <span class:cash={score.urgentOnTime >= spec.urgentTarget}>
        Rush {score.urgentOnTime}/{score.urgent}
      </span>
      <b class:cash={score.profit >= spec.minimum}>Profit {money(score.profit)}</b>
    </div>
    <div class="opBody">
      <div class="row between wrap">
        <small>
          Van trips {score.van1Trips} / {score.van2Trips} · {score.courierTrips} by bike · {score.avgCycles} ops
        </small>
        <small class:gold={!courierLeft(board)}>
          {courierLeft(board)
            ? courierLeft(board) + ' bike trips left at ' + money(courierRate)
            : 'Extra bike trips cost ' + money(overflowRate)}
        </small>
      </div>
      {#if board.done}
        <div class="callout">
          <b class:cash={score.stars >= 4}>
            {score.stars}★ · {board === w.dispatch.last ? 'Last paid run' : 'Practice'}
          </b>
          <small>{score.note}</small>
        </div>
      {:else if board.jam}
        <small class="danger">
          Depot full. Clearing sends the two oldest orders by bike. Orders over 16 kg expire.
        </small>
      {/if}
      <div class="row wrap controls">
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
          {#if !board.jam}
            <button onclick={() => game.send({ type: 'speed', speed: w.speed ? 0 : 4 })}>
              {w.speed ? 'Pause' : 'Resume run'}
            </button>
            <button onclick={() => game.send({ type: 'advance', minutes: 15 })}>+15 min</button>
          {/if}
          <button
            class="primary"
            title="Continue with the installed controller and clear jams at normal courier rates"
            onclick={() =>
              game.send({ type: 'advance', minutes: board.duration - board.tick, finishLine: true })}
          >
            Finish run
          </button>
        {:else}
          <button class="primary" disabled={board.done || board.jam} onclick={() => (playing = !playing)}>
            {#if playing}<Pause size={14} /> Pause{:else}<Play size={14} fill="currentColor" /> Watch{/if}
          </button>
          <button
            disabled={board.done || board.jam}
            onclick={() => {
              playing = false
              stepDispatch(trial, draft)
            }}
          >
            <SkipForward size={14} /> +1m
          </button>
          <button onclick={() => resetPractice(true)}>Run to end</button>
          <button class="plain" onclick={() => resetPractice(false)}><RotateCcw size={14} /> Reset</button>
          <button class="link" onclick={() => openTab('setup')}>
            Plan paid run {plan.fee ? `· ${money(plan.fee)}` : ''}
            <ArrowRight size={14} />
          </button>
          {#if draftChanged && board.tick}
            <button class="link" onclick={() => resetPractice(true)}>Draft edited · re-run</button>
          {/if}
          {#if board.jam}
            <button
              class="primary"
              onclick={() => {
                clearDispatchJam(trial)
              }}
            >
              Clear jam
            </button>
          {/if}
        {/if}
      </div>

      <div class="callout">
        <b>Order inspector</b>
        <div class="row wrap">
          <select
            aria-label="Select delivery order"
            value={chosenOrder.id}
            onchange={(e) => inspect(Number(e.currentTarget.value))}
          >
            {#each board.orders as o}
              <option value={o.id}>
                #{o.id} · Z{o.zone} · {o.weight}kg{o.urgent ? ' · RUSH' : ''} · {o.status}
              </option>
            {/each}
          </select>
          <button
            class="link"
            onclick={() => {
              if (inspecting) inspecting = false
              else inspect(chosenOrder.id)
            }}
          >
            {inspecting ? 'Hide trace' : 'Inspect trace'}
          </button>
        </div>
        {#if lastScan}
          <small class:danger={!!lastScan.error}>
            Min {lastScan.tick} · {lastScan.decision ? dispatchRoutes[lastScan.decision] : 'No decision'} · {lastScan.cycles}
            ops
            {lastScan.error ? ` · ${lastScan.error}` : ` · due min ${chosenOrder.due}`}
          </small>
          {#if inspecting}
            <small class="mono">
              Sensors: zone={lastScan.sensors.zone} wt={lastScan.sensors.weight} rush={lastScan.sensors
                .urgent} left={lastScan.sensors.timeLeft} v1={lastScan.sensors.van1Free} v2={lastScan.sensors
                .van2Free} staged={lastScan.sensors.queued} bikes={lastScan.sensors.courierLeft ?? '—'}
            </small>
            {#if !lastScan.trace.length && lastScan.cycles}<small>
                Older trace cleared. Replay the saved inputs below.
              </small>{/if}
            <div class="reel">
              {#each lastScan.trace as frame, i}
                <button
                  class="plain frame"
                  onclick={() => {
                    showTrace(lastScan)
                    editor.frame = i
                  }}
                >
                  <span class="meta">{i + 1}</span>
                  {frame.text}
                </button>
              {/each}
            </div>
            <div class="row wrap">
              <button onclick={() => lastScan && tryDraftOnScan(lastScan)}>Try draft on this order</button>
              {#if orderPreview}<strong class="accent">{orderPreview}</strong>{/if}
            </div>
          {/if}
        {:else}
          <small>Arrives min {chosenOrder?.arrives} · due min {chosenOrder?.due}.</small>
        {/if}
      </div>

      {#if board.timer}
        <small class:danger={!!board.timer.error}>
          Timer · min {board.timer.tick} · {board.timer.error ?? board.timer.trace.length + ' ops'}
        </small>
      {/if}
    </div>
  {:else if tab === 'setup'}
    <div class="opBody">
      <div class="row between wrap">
        <h3>{plan.name} · {spec.count} orders</h3>
        <b class="cash">{money(plan.fee)} for 4★</b>
      </div>
      <small>
        {spec.goal} The first {spec.courierLimit} bike trips cost {money(courierRate)} each, then {money(
          overflowRate,
        )} each.
      </small>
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
            <option value="cloud">
              Cloud · {spec.peak} slots · {money(dispatchQuote(w, route, 'cloud', []).cost)}
            </option>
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
      <small>
        {agent ? rescueCost(agent, w) + ' credits per jam' : 'Pauses at jams'} · Finish run clears jams at normal
        courier rates.
      </small>
      {#each dispatchGearList as item}
        {@const owned = site.owned.includes(item)}
        <div class="kit row wrap">
          <label class="check grow">
            <input type="checkbox" value={item} bind:group={gear} />
            <span>
              {dispatchGearInfo[item].name} · {owned
                ? 'Owned'
                : `Rent ${money(dispatchGearPrices[item].rent)}`}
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
        disabled={!plan.lanes || (plan.total > 0 && plan.total > w.cash) || !draft.order.length}
        onclick={startShift}
      >
        {plan.fee ? 'Start paid dispatch' : 'Start retest'}{plan.total
          ? ` · pay ${money(plan.total)}`
          : ' · free'}
      </button>
      <button
        onclick={() => {
          resetPractice(false)
          openTab('map')
        }}
      >
        Practice with this setup · free
      </button>
    </div>
  {:else if tab === 'compare'}
    <div class="opBody">
      <h3>Same orders, same equipment</h3>
      {#if site.result}
        <div class="row wrap">
          <button class:chosen={!compareLast} onclick={() => (compareLast = false)}>{plan.name}</button>
          <button class:chosen={compareLast} onclick={() => (compareLast = true)}>Last paid load</button>
        </div>
      {/if}
      <small>
        {comparison.lanes} slots · {comparison.gear.map((g) => dispatchGearInfo[g].name).join(' · ') ||
          'Standard vans'} · {money(dispatchTargets[route])} efficiency target
      </small>
      <div class="compareGrid">
        <div>
          <b>Your Draft</b>
          <div>{compare.mine.stars}★ · {compare.mine.onTime}/{compare.mine.total} on time</div>
          <div class="cash">{money(compare.mine.profit)} profit</div>
          <small>
            Fuel {money(compare.mine.fuelCost)} · Courier {money(compare.mine.courierCost)} · {compare.mine
              .avgCycles} ops
          </small>
        </div>
        <div>
          <b>Westbridge Dispatch</b>
          <div>{compare.rival.stars}★ · {compare.rival.onTime}/{compare.rival.total} on time</div>
          <div>{money(compare.rival.profit)} profit</div>
          <small>
            Fuel {money(compare.rival.fuelCost)} · Courier {money(compare.rival.courierCost)} · {compare.rival
              .avgCycles} ops
          </small>
        </div>
        {#if compare.best && site.best && site.best.score.stars >= 4}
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
        {site.wins}/3 nights won against Westbridge. Beat their profit with 4★ or better on three nights to
        earn a 12% managed share.
      </small>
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
            <option value={d}>
              {devices[d].name} · {dispatchHostCapacity(w, route, d)} slots ({dispatchShare(site, d)}% share)
            </option>
          {/each}
          <option value="cloud">Managed cloud · $1.40/slot ({dispatchShare(site, 'cloud')}% share)</option>
        </select>
      </label>
      {#if !hostSlots}
        <small class="danger">No free slots. Move another app or pick a different host.</small>
      {:else if hostSlots <= 2}
        <small>At {hostSlots} slots, vans take two extra minutes per trip.</small>
      {:else if hostSlots >= 6}
        <small>At {hostSlots} slots, vans save one minute per trip.</small>
      {/if}
      <small>
        Owned equipment · {hostingGear.map((g) => dispatchGearInfo[g].name).join(' · ') || 'Standard vans'}.
        Change selection in Plan run.
      </small>
      <div class="row wrap">
        <button
          class="primary"
          disabled={!hostSlots}
          onclick={() =>
            game.send({
              type: 'dispatch',
              route,
              action: 'publish',
              host,
              gear: hostingGear,
            })}
        >
          <CircleCheck size={15} /> Publish live route
        </button>
        {#if site.live}
          <button
            onclick={() => game.send({ type: 'dispatch', route, action: 'publish', host: null, gear: [] })}
          >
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
        <b class="cash">
          {money(site.result.fee + site.result.bonus + (site.result.bid ?? 0) - site.result.cost)} net
        </b>
      </div>
      <div class="callout">
        <b>
          {r.onTime}/{r.total} on time · {r.urgentOnTime}/{r.urgent} urgent · {r.late} late · {r.expired} expired
        </b>
        <small>
          Gross {money(r.gross)} − Fuel {money(r.fuelCost)} − Courier {money(r.courierCost)} = {money(
            r.profit,
          )} profit
        </small>
        <small>
          V1 {r.van1Trips} trips · V2 {r.van2Trips} trips · Courier {r.courierTrips} · {r.avgCycles} avg ops/decision
        </small>
      </div>
      <small>
        Fee {money(site.result.fee)} + bonus {money(site.result.bonus)}{site.result.bid
          ? ' + contract ' + money(site.result.bid)
          : ''} − setup {money(site.result.cost)}
      </small>
      <p>{r.note}</p>
      <div class="row wrap">
        {#if r.stars >= 4}<button class="primary" onclick={() => openTab('host')}>Choose hosting</button>{/if}
        <button
          onclick={() => {
            compareLast = true
            openTab('compare')
          }}
        >
          Compare vs Westbridge
        </button>
        {#if w.dispatch.last?.shop === route}
          <button
            onclick={() => {
              trial = w.dispatch.last!
              openTab('map')
            }}
          >
            Inspect paid orders
          </button>
        {/if}
        <button
          onclick={() => {
            resetPractice()
            openTab('map')
          }}
        >
          New practice
        </button>
      </div>
    </div>
  {/if}
</section>

<style>
  .dispatchPanel {
    display: flex;
    flex-direction: column;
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
