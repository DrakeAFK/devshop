<script lang="ts">
  import { untrack, tick } from 'svelte'
  import {
    Play,
    Pause,
    SkipForward,
    StepForward,
    RotateCcw,
    FastForward,
    Maximize2,
    Minimize2,
    ArrowRight,
  } from '@lucide/svelte'
  import { game } from '../../session.svelte'
  import { agents, devices, keys, money, stamp } from '../../game/content'
  import type { Agent } from '../../game/types'
  import type { Rig } from '../../game/studio'
  import { copy } from '../../game/runtime'
  import { routes, executeBlocks } from '../../game/blocks'
  import {
    accepts,
    clearJam,
    newFloor,
    finishFloor,
    stepFloor,
    scenarios,
    gearInfo,
    scoreFloor,
    scanInterval,
    type Warehouse,
    type Gear,
    type Scan,
  } from '../../game/warehouse'
  import {
    gearList,
    gearPrices,
    quote,
    manifest,
    excellence,
    targetProfit,
    clearCost,
    type FreightCommand,
  } from '../../game/warehouseCareer'
  import { warehouseStarter, warehouses } from '../../game/warehouseCatalog'
  import type { Editor } from './editor.svelte'
  import WarehouseFloor from './WarehouseFloor.svelte'
  import WarehouseCompare from './WarehouseCompare.svelte'
  import WarehouseHost from './WarehouseHost.svelte'
  let { shop, editor }: { shop: Warehouse; editor: Editor } = $props()
  type Tab = 'line' | 'setup' | 'compare' | 'host' | 'report'
  const w = $derived(game.world)
  const app = $derived(w.studio.apps[shop])
  const active = $derived(w.freight.active)
  const site = $derived(w.freight.sites[shop])
  const result = $derived(site.result)
  const spec = $derived(scenarios[shop])
  const seed = $derived(manifest(w, shop))
  const draft = $derived(JSON.stringify(app.draft))
  const changed = $derived(active && draft !== JSON.stringify(active.program))
  let gear = $state<Gear[]>(untrack(() => [...site.owned]))
  let rig = $state<Rig>(untrack(() => w.dev))
  let agent = $state<Agent | null>(null)
  const plan = $derived(quote(w, shop, rig, gear))
  let trial = $state(untrack(() => newFloor(shop, seed, plan.lanes || spec.peak, gear)))
  let panel = $state<HTMLElement>()
  let tab = $state<Tab>(
    untrack(() =>
      game.entry === 'income' && app.accepted
        ? 'host'
        : game.entry === 'report' && result
          ? 'report'
          : 'line',
    ),
  )
  let inShift = $state(untrack(() => !!active))
  let paidReport = $state(false)
  let selected = $state<number>()
  let scanIndex = $state<number>()
  let inspecting = $state(false)
  let lastNight = $state(false)
  let trialSpeed = $state(4)
  let demo = $state(
    untrack(
      () => shop === 'sort' && !inShift && !app.shifts && draft === JSON.stringify(warehouseStarter(shop)),
    ),
  )
  let running = $state(untrack(() => demo))
  let originalDraft = $state(untrack(() => draft))
  let preview = $state('')
  const floor = $derived(
    active?.floor ?? (paidReport && w.freight.last?.shop === shop ? w.freight.last : trial),
  )
  const score = $derived(scoreFloor(floor))
  const stalled = $derived(floor.parcels.find((p) => p.location === 'scan'))
  const latest = $derived(
    floor.parcels.reduce((a, b) => ((a.scans.at(-1)?.tick ?? -1) >= (b.scans.at(-1)?.tick ?? -1) ? a : b)),
  )
  const parcel = $derived(
    floor.parcels.find((p) => p.id === selected) ?? (floor.jam ? stalled : undefined) ?? latest,
  )
  const scan = $derived(parcel.scans[scanIndex ?? parcel.scans.length - 1])
  const playing = $derived(active ? w.speed > 0 : running)
  const error = $derived(
    scan?.error ||
      (scan?.route && scan.route !== 'hold' && !accepts(shop, scan.route, parcel)
        ? 'Wrong bay. Rejected boxes return to the scanner.'
        : ''),
  )
  const problem = $derived(
    floor.parcels.find((p) => p.returns || p.scans.some((s) => !!s.error)) ??
      floor.parcels.find((p) => !p.delivered || p.delivered > p.due),
  )
  function send(data: FreightCommand) {
    return game.send(data).ok
  }
  function pause() {
    running = false
    demo = false
    if (active && w.speed) game.send({ type: 'speed', speed: 0 })
  }
  function switchTo(next: Tab) {
    pause()
    tab = next
    inspecting = false
    panel?.scrollTo(0, 0)
  }
  function reset(testSeed = seed, items = gear, lanes = plan.lanes || spec.peak) {
    switchTo('line')
    paidReport = false
    selected = undefined
    scanIndex = undefined
    originalDraft = draft
    trial = newFloor(shop, testSeed, lanes, [...items])
    editor.trace = []
    editor.playing = false
    preview = ''
  }
  function replay(testSeed = seed, items = gear, lanes = plan.lanes || spec.peak) {
    reset(testSeed, items, lanes)
    running = true
  }
  function start() {
    pause()
    if (!send({ type: 'warehouse', shop, action: 'start', rig, agent, gear })) return
    tab = 'line'
    inShift = true
    paidReport = false
    editor.trace = []
    selected = undefined
    scanIndex = undefined
    inspecting = false
    panel?.scrollTo(0, 0)
  }
  async function inspect(id: number, detail = true, issue = false) {
    pause()
    selected = id
    const first = parcel.scans.findIndex(
      (s) => s.error || (s.route && s.route !== 'hold' && !accepts(shop, s.route, parcel)),
    )
    scanIndex = issue && first >= 0 ? first : undefined
    inspecting = detail
    showTrace()
    await tick()
    if (detail && panel) panel.querySelector('.reel')?.scrollIntoView({ block: 'nearest' })
  }
  function showTrace(s: Scan | undefined = scan) {
    preview = ''
    editor.event('order')
    if (s) {
      editor.trace = s.trace
      editor.frame = Math.max(0, s.trace.length - 1)
    }
  }
  function tryDraft(s: Scan) {
    const run = executeBlocks(
      editor.draft,
      { event: 'order', name: '#' + parcel.id, quantity: 1, price: 0, paid: 0, sensors: s.sensors },
      { stock: 0, memory: s.memory, vars: s.vars },
    )
    editor.event('order')
    editor.trace = run.trace
    editor.frame = 0
    preview = run.error ?? (run.route ? routes[run.route] : 'No route selected')
    editor.showProgram()
  }
  function step(nextScan = false) {
    pause()
    selected = undefined
    scanIndex = undefined
    inspecting = false
    if (active) {
      if (nextScan) {
        const f = copy(floor)
        const before = f.tick
        do {
          stepFloor(f, active.program)
        } while (!f.last && !f.jam && !f.done)
        game.send({ type: 'advance', minutes: f.tick - before })
      } else game.send({ type: 'advance', minutes: 1 })
    } else {
      do {
        stepFloor(trial, app.draft)
      } while (nextScan && !trial.last && !trial.jam && !trial.done)
    }
    if (floor.last) showTrace()
  }
  function clear() {
    pause()
    if (active) send({ type: 'warehouse', action: 'clear', shop })
    else clearJam(trial)
    inspecting = false
    selected = undefined
    scanIndex = undefined
  }
  function resume() {
    if (playing) {
      pause()
      return
    }
    if (changed) send({ type: 'warehouse', shop, action: 'patch' })
    if (floor.jam) clear()
    selected = undefined
    scanIndex = undefined
    inspecting = false
    editor.trace = []
    if (active) game.send({ type: 'speed', speed: 4 })
    else running = true
  }
  function finish() {
    pause()
    if (active) game.send({ type: 'advance', minutes: floor.duration - floor.tick, finishLine: true })
    else {
      const f = copy(trial)
      finishFloor(f, copy(editor.draft))
      trial = f
    }
    selected = undefined
    inspecting = false
  }
  function buy(item: Gear) {
    if (send({ type: 'warehouse', action: 'buy', shop, item }) && !gear.includes(item)) gear.push(item)
  }
  $effect(() => {
    if (!active && inShift) {
      untrack(() => {
        inShift = false
        paidReport = true
        selected = undefined
        scanIndex = undefined
        editor.pane = 'line'
        switchTo('report')
        editor.trace = []
        preview = ''
      })
    }
  })
  $effect(() => {
    const value = draft
    untrack(() => {
      if (value !== originalDraft) {
        pause()
        preview = ''
        if (!active && !trial.tick) originalDraft = value
      }
    })
  })
  $effect(() => {
    if (!running || game.drawer || active || tab !== 'line') return
    const handle = setInterval(() => {
      if (document.hidden || !running) return
      stepFloor(trial, app.draft)
      if (trial.jam || trial.done || (demo && trial.wrong > 0)) {
        const target = trial.jam ? stalled : trial.parcels.find((p) => p.returns)
        pause()
        if (target) void inspect(target.id, false)
      }
    }, 1000 / trialSpeed)
    return () => clearInterval(handle)
  })
  $effect(() => {
    if (floor.jam && !floor.done) {
      untrack(() => {
        if (stalled) void inspect(stalled.id, false)
      })
    }
  })
</script>

<section class="floorPanel" class:wide={editor.expanded} bind:this={panel}>
  <div class="deck row">
    <button class:here={tab === 'line'} onclick={() => switchTo('line')}>
      {active ? 'On shift' : 'Line'}
    </button>
    {#if !active}
      <button class:here={tab === 'setup'} onclick={() => switchTo('setup')}>Setup</button>
      <button
        class:here={tab === 'compare'}
        onclick={() => {
          lastNight = false
          switchTo('compare')
        }}
      >
        Compare
      </button>
      {#if result}<button class:here={tab === 'report'} onclick={() => switchTo('report')}>
          Results
        </button>{/if}
      {#if app.accepted}<button class:here={tab === 'host'} onclick={() => switchTo('host')}>
          Hosting
        </button>{/if}
    {:else}
      <span class="meta">
        {active.lanes} slots · {active.agent ? agents[active.agent].name : 'Solo'} · {money(active.fee)}
      </span>
    {/if}
    <span class="grow"></span>
    <button
      class="enlarge"
      aria-label={editor.expanded ? 'Show program' : 'Expand warehouse'}
      onclick={() => (editor.expanded = !editor.expanded)}
    >
      {#if editor.expanded}<Minimize2 size={16} />{:else}<Maximize2 size={16} />{/if}
    </button>
  </div>
  {#if tab === 'line'}
    <div class="viewport">
      <WarehouseFloor
        {floor}
        selected={selected ?? (floor.jam ? stalled?.id : undefined)}
        {inspect}
        speed={active ? w.speed : running ? trialSpeed : 0}
      />
    </div>
    <div class="gauges row wrap">
      <span class:gold={!!active}>
        {active ? 'SHIFT' : paidReport ? 'RECORD' : 'TEST'}
        {floor.tick}/{floor.duration}m
      </span>
      <span class="cash">{score.onTime}/{score.total} on time</span>
      {#if score.urgent}<span>{score.urgentOnTime}/{score.urgent} rush</span>{/if}
      <span class:danger={!!score.wrong}>{score.wrong} wrong</span>
      <span class:danger={!!score.blocked}>{score.blocked}m blocked</span>
      {#if spec.minimum}<span class:cash={score.profit >= spec.minimum}>
          {money(score.profit)} profit
        </span>{/if}
    </div>
    <div class="opBody">
      {#if floor.done}
        <div class="row between wrap">
          <b class:gold={score.stars >= 4}>
            {paidReport ? 'Shift' : 'Practice'} · {score.stars}★ · {money(score.profit)} line profit
          </b>
          <button onclick={() => reset()}><RotateCcw size={14} />Reset</button>
        </div>
        <small>{score.note}</small>
        <div class="row wrap">
          <button onclick={() => replay(floor.seed, floor.gear, floor.lanes)}>Replay load</button>
          {#if problem}<button onclick={() => inspect(problem.id, true, true)}>Inspect issue</button>{/if}
          <button
            onclick={() => {
              lastNight = false
              switchTo('compare')
            }}
          >
            Compare
          </button>
          <button class="primary" onclick={() => switchTo('setup')}>Plan run</button>
        </div>
      {:else}
        {#if shop === 'freight' && !active && !trial.tick && app.draft.order.length === 1 && app.draft.order[0].op === 'route'}
          <small>
            Tap + on Send to insert an If / else above it. A Send inside a branch ends that scan. Try checking
            weight or queue length.
          </small>
        {/if}
        {#if floor.jam}
          <div class="callout warning row wrap">
            <span class="grow">
              <b>Jammed at #{stalled?.id}</b><small>
                {stalled?.scans.at(-1)?.error ?? 'A held box is blocking arrivals.'} Clearing sends it back and
                costs the line $3.
              </small>
            </span>
            <button onclick={clear}>Clear jam · $3</button>
          </div>
        {/if}
        <div class="row wrap controls">
          <button class="run" onclick={resume}>
            {#if playing}<Pause size={14} />Pause{:else}<Play size={14} />{changed
                ? 'Apply fix & resume'
                : floor.jam
                  ? 'Clear & resume'
                  : floor.tick || active
                    ? 'Resume'
                    : 'Run test'}{/if}
          </button>
          <button
            title="Step one minute"
            aria-label="Step one minute"
            disabled={!!changed || floor.jam}
            onclick={() => step()}
          >
            <StepForward size={15} />
          </button>
          <button disabled={!!changed || floor.jam} onclick={() => step(true)}>
            <SkipForward size={14} />Next scan
          </button>
          {#if !active}
            <select aria-label="Test speed" bind:value={trialSpeed}>
              {#each [1, 4, 16] as speed}<option value={speed}>{speed}×</option>{/each}
            </select>
            <button title="Reset test" aria-label="Reset test" onclick={() => reset()}>
              <RotateCcw size={15} />
            </button>
          {/if}
          <button title="Finish with current program" disabled={!!changed} onclick={finish}>
            <FastForward size={14} />Finish
          </button>
        </div>
        {#if changed}
          <small class="gold">
            Draft edited. Apply the change to future scans. Earlier deliveries and costs stand.
          </small>
        {:else if !active && draft !== originalDraft}
          <div class="row between wrap">
            <small>Draft changed. Resume here or start clean.</small><button
              class="link"
              onclick={() => replay()}
            >
              Retest from start
            </button>
          </div>
        {/if}
      {/if}
      <div class="parcel" class:alert={!!error}>
        <div class="row between wrap">
          <select
            aria-label="Inspect package"
            value={parcel.id}
            onchange={(e) => inspect(Number(e.currentTarget.value))}
          >
            {#each floor.parcels as p}
              <option value={p.id}>
                #{p.id} · {shop === 'freight'
                  ? p.weight + ' kg'
                  : p.destination === 1
                    ? 'Local'
                    : 'Regional'}{p.urgent ? ' · rush' : ''} · {p.location}
              </option>
            {/each}
          </select>
          <button class="link" onclick={() => (inspecting ? (inspecting = false) : inspect(parcel.id))}>
            {inspecting ? 'Close' : 'Inspect'}
          </button>
        </div>
        {#if error && !inspecting && shop === 'sort' && !active && !floor.done && !floor.jam && draft === originalDraft}
          <small>Local goes to A. Check where the second Send takes regional boxes.</small>
        {/if}
        {#if scan}
          <small class:danger={!!error}>
            Minute {scan.tick} · {scan.route ? routes[scan.route] : 'No route'} · {error ||
              'due by ' + parcel.due}
          </small>
        {:else}<small>
            {parcel.location === 'truck' ? 'Arrives at minute ' + parcel.arrives : 'Awaiting scan'} · due by {parcel.due}
          </small>{/if}
        {#if inspecting}
          <div class="reel">
            <small>
              #{parcel.id} · {parcel.weight} kg · destination {parcel.destination} · {parcel.returns}
              {parcel.returns === 1 ? 'return' : 'returns'} · {parcel.delivered
                ? 'delivered ' + parcel.delivered
                : 'due ' + parcel.due}
            </small>
            {#if parcel.scans.length > 1}
              <select
                aria-label="Decision history"
                value={scanIndex ?? parcel.scans.length - 1}
                onchange={(e) => {
                  scanIndex = Number(e.currentTarget.value)
                  showTrace(parcel.scans[scanIndex])
                }}
              >
                {#each parcel.scans as s, i}<option value={i}>
                    Minute {s.tick} · {s.route ? routes[s.route] : 'No route'}{s.error ? ' · ' + s.error : ''}
                  </option>{/each}
              </select>
            {/if}
            {#if scan}
              {#if !scan.trace.length}<small>
                  Older steps released. Try your draft below to replay these readings.
                </small>{/if}
              <div class="meta">
                Queues A {scan.sensors.queueA} · B {scan.sensors.queueB} · C {scan.sensors.queueC} · {scan
                  .sensors.timeLeft} min left
              </div>
              {#each scan.trace as frame, i}
                <button
                  class="plain frame"
                  onclick={() => {
                    showTrace(scan)
                    editor.frame = i
                    editor.showProgram()
                  }}
                >
                  <span class="meta">{i + 1}</span>
                  {frame.text}
                </button>
              {/each}
              <div class="row wrap">
                <button onclick={() => scan && tryDraft(scan)}>Try draft on this scan</button><strong>
                  {preview}
                </strong>
              </div>
              <small>Recorded values stay fixed. Try the draft to step through your current code.</small>
            {/if}
          </div>
        {/if}
      </div>
      {#if floor.timer}<button
          class="link"
          onclick={() => {
            pause()
            editor.event('return')
            editor.trace = floor.timer!.trace
            editor.showProgram()
          }}
        >
          Timer · minute {floor.timer.tick}
          {floor.timer.error ?? '· show trace'}
        </button>{/if}
      {#if !active && !floor.done}
        <div class="row between wrap go">
          <small class="grow">
            Free practice · {floor.lanes} slots · scan every {scanInterval(floor)} min
          </small>
          <button class="primary" onclick={() => switchTo('setup')}>
            {plan.fee ? 'Plan run · ' + money(plan.fee) : 'Plan run'}
            <ArrowRight size={14} />
          </button>
        </div>
      {/if}
    </div>
  {:else if tab === 'setup'}
    <div class="opBody">
      <div class="row between wrap">
        <h3>{plan.name} · {spec.count} packages</h3>
        <b class="cash">{money(plan.fee)} for 4★</b>
      </div>
      <small>
        {spec.goal}
        {plan.name === 'Recovery'
          ? 'Replay the missed shipment.'
          : plan.name === 'Market cover'
            ? 'Run tonight’s market shipment.'
            : plan.fee
              ? 'Payable at close.'
              : 'Recertify improvements between support calls. Market days and missed loads bring paid work.'}
      </small>
      {#if !site.bonusPaid}<small class="gold">
          One-time bonus · {money(excellence[shop])} for 4★ with at least {money(targetProfit[shop])} line profit.
        </small>{/if}
      <div class="row wrap fields">
        <label>
          Computer for this run<select bind:value={rig}>
            {#each keys(devices).filter((d) => w.owned.includes(d)) as d}<option value={d}>
                {devices[d].name} · {quote(w, shop, d, []).lanes} slots
              </option>{/each}
            <option value="cloud">
              Cloud · {spec.peak} slots · {money(quote(w, shop, 'cloud', []).cost)}
            </option>
          </select>
        </label>
        <label>
          Jam response<select bind:value={agent}>
            <option value={null}>Manual</option>{#each w.plans as a}<option value={a}>
                {agents[a].name} · {w.credits[a]} credits
              </option>{/each}
          </select>
        </label>
      </div>
      <small class:gold={plan.lanes < spec.peak}>
        {plan.lanes
          ? 'Scan every ' +
            scanInterval(newFloor(shop, seed, plan.lanes, gear)) +
            ' min · ' +
            plan.lanes +
            '/' +
            spec.peak +
            ' controller slots.'
          : 'Machine full. Change host or rent cloud.'}
        {agent ? 'Auto-clear costs ' + clearCost(w, agent) + ' credits per jam.' : 'Pauses on a jam.'}
      </small>
      {#each gearList as item}
        {@const owned = site.owned.includes(item)}
        <div class="kit row wrap">
          <label class="check grow">
            <input type="checkbox" value={item} bind:group={gear} /><span>
              {gearInfo[item].name} · {owned ? 'Owned' : 'Rent ' + money(gearPrices[item].rent)}<small>
                {gearInfo[item].description}
              </small>
            </span>
          </label>
          {#if owned}
            <button
              disabled={site.live?.gear.includes(item)}
              onclick={() => {
                if (send({ type: 'warehouse', action: 'sell', shop, item }))
                  gear = gear.filter((i) => i !== item)
              }}
            >
              Sell {money(gearPrices[item].buy / 2)}
            </button>
          {:else}
            <button disabled={w.cash < gearPrices[item].buy} onclick={() => buy(item)}>
              Buy {money(gearPrices[item].buy)}
            </button>
          {/if}
        </div>
      {/each}
      <small>
        Purchases stay on this line. Tick equipment to use it. Unowned items rent once per contract run. Free
        tests can use any setup.
      </small>
      <div class="row between wrap">
        <button onclick={() => replay()}>Test setup free</button>
        <button
          class="primary"
          disabled={!plan.lanes || (plan.total > w.cash && !!plan.total) || !app.draft.order.length}
          onclick={start}
        >
          Start run{plan.total ? ' · pay ' + money(plan.total) + ' now' : ' · no cost'}
        </button>
      </div>
      {#if plan.total && plan.total > w.cash}<small class="danger">
          Insufficient cash. Remove rentals or use a free machine.
        </small>{/if}
    </div>
  {:else if tab === 'compare'}
    <WarehouseCompare {shop} {editor} {gear} lanes={plan.lanes || spec.peak} {replay} {lastNight} />
  {:else if tab === 'host' && app.accepted}
    <WarehouseHost
      {shop}
      compare={() => {
        lastNight = true
        switchTo('compare')
      }}
    />
  {:else if result}
    {@const r = result.score}
    {@const next = warehouses.find((s) => !w.studio.apps[s].accepted)}
    <div class="opBody">
      <div class="eyebrow gold">{stamp(result.at)} · {r.stars}★</div>
      <div class="row between">
        <h2>{r.stars >= 4 ? 'Certified for North Dock' : 'Dispatch missed'}</h2>
        <b class="cash">{money(result.fee + result.bonus + (result.bid ?? 0) - result.cost)} net</b>
      </div>
      <small>
        Fee {money(result.fee)} · Efficiency bonus {money(result.bonus)}
        {#if result.bid} · Contract {money(result.bid)}{/if} · {result.cost
          ? 'One-run rental ' + money(-result.cost)
          : 'No rental'}
      </small>
      <div class="callout">
        <b>
          {r.delivered}/{r.total} delivered · {r.onTime} on time{r.urgent
            ? ' · ' + r.urgentOnTime + '/' + r.urgent + ' rush'
            : ''}
        </b>
        <small>
          {r.throughput}/hour · {r.average} min average · {r.wrong} misroutes · {r.blocked} min blocked
        </small>
        <small>
          {r.avgCycles} ops/scan · Bay idle A {r.idleTicks.A}m · B {r.idleTicks.B}m · C {r.idleTicks.C}m
        </small>
        <small>
          Line revenue {money(r.gross)} − costs {money(r.cost)} = {money(r.profit)} operating profit
        </small>
        <small>Agent clears {result.rescues} · Live patches {result.patches}</small>
      </div>
      <p>Nico · “{r.note}”</p>
      {#if site.best}<small class="gold">
          Personal best · {money(site.best.score.profit)} line profit
        </small>{/if}
      {#if !site.bonusPaid}
        <small class="gold">
          Still available · {money(excellence[shop])} for 4★ with {money(targetProfit[shop])} line profit.
        </small>
      {/if}
      {#if r.stars >= 4}
        <small>
          {site.live
            ? 'Your live controller is unchanged until you publish.'
            : 'Set up a line to earn a share of its nightly profit.'}
        </small>
        <button class="primary" onclick={() => switchTo('host')}>
          {site.live ? 'Review live installation' : 'Choose ongoing hosting'}
        </button>
      {/if}
      <div class="row wrap">
        {#if w.freight.last?.shop === shop}<button
            onclick={() => {
              paidReport = true
              switchTo('line')
            }}
          >
            Inspect run
          </button>{/if}
        <button
          onclick={() => {
            lastNight = false
            switchTo('compare')
          }}
        >
          Compare programs
        </button>
        <button onclick={() => reset()}>Back to practice</button>
      </div>
      {#if next && r.stars >= 4}<button class="link" onclick={() => game.open(next, 'practice')}>
          Next line · {scenarios[next].title}
          <ArrowRight size={14} />
        </button>{/if}
    </div>
  {/if}
</section>
