<script lang="ts">
  import { tick, untrack } from 'svelte'
  import {
    Play,
    ChevronsRight,
    ArrowRight,
    RotateCcw,
    Star,
    CircleCheck,
    CircleAlert,
    ChevronRight,
    Pause,
    Rocket,
    ReceiptText,
    Clock3,
  } from '@lucide/svelte'
  import { game } from '../../session.svelte'
  import { agents, devices, equipment, keys, money, time, stamp, duration } from '../../game/content'
  import type { Agent } from '../../game/types'
  import type { Editor } from './editor.svelte'
  import {
    venues,
    estimate,
    forecast,
    interval,
    hosting,
    serve,
    isPatched,
    rescueCost,
    rescueLimit,
    recommended,
    helpNeeded,
    shiftName,
    hostLabel,
    hasNewRelease,
    type Shop,
    type Receipt,
    type Rig,
  } from '../../game/studio'
  import { workingPolicy } from '../../game/expansion'
  import { shiftLabels, shiftTerms } from '../../game/community'
  import { isService, sample, eventName } from '../../game/services'
  import { copy } from '../../game/runtime'
  import { flatten, type Ticket, type Counter as Till, type Trigger } from '../../game/blocks'
  import RequestForm from './RequestForm.svelte'
  import License from './License.svelte'
  import Counter from './Counter.svelte'
  import DraftReview from './DraftReview.svelte'
  let { editor, shop }: { editor: Editor; shop: Shop } = $props()
  let w = $derived(game.world)
  let venue = $derived(venues[shop])
  let app = $derived(w.studio.apps[shop])
  let active = $derived(w.studio.active)
  let receipts = $derived(active?.records ?? app.receipts)
  let panel = $state<'practice' | 'shift' | 'history' | 'license'>(
    untrack(() =>
      w.studio.active
        ? 'shift'
        : game.entry === 'income'
          ? 'license'
          : game.entry === 'practice'
            ? 'practice'
            : 'shift',
    ),
  )
  let policy = $derived(workingPolicy(app))
  let missing = $derived<Trigger | undefined>(
    !app.draft.order.length
      ? 'order'
      : eventName(shop, 'return') && !app.draft.return.length
        ? 'return'
        : undefined,
  )
  function editMissing() {
    if (!missing) return
    editor.event(missing)
    panel = 'practice'
    if (window.matchMedia('(max-width: 1050px)').matches)
      document.querySelector('.paletteBox')?.scrollIntoView({ block: 'start' })
  }
  let extra = $derived(app.updating ? app.offer!.bonus : 0)
  // Start with an order that exercises the changed terms.
  let quantity = $state(
    untrack(() => {
      if (app.updating && app.policy.limit !== policy.limit) return (policy.limit ?? app.policy.limit!) + 1
      if (policy.rate === 'family' || policy.rate === 'waiver') return policy.threshold!
      if (policy.rate === 'pallet') return policy.threshold! + 1
      if (policy.rate === 'packing') return 1
      return 2
    }),
  )
  let paid = $state(14)
  let price = $state(untrack(() => venues[shop].price))
  let till = $state<Till>({ stock: untrack(() => venues[shop].stock), memory: 0 })
  let missedCapacity = $derived(
    receipts.filter((r) => r.status === 'missed' && r.cause === 'capacity').length,
  )
  let guidance = $derived(helpNeeded(w))
  let busy = $state(untrack(() => game.entry === 'rush'))
  let rig = $state<Rig>(untrack(() => game.world.dev))
  let agent = $state<Agent | null>(null)
  let trial = $state<ReturnType<typeof serve>>()
  let turn = $state(0)
  let showReview = $state(
    untrack(() => game.entry === 'report' && app.report?.policy.revision === policy.revision),
  )
  let hasResult = $derived(panel === 'shift' && !active && showReview && !!app.report)
  let panelEl = $state<HTMLElement>()
  async function onPlanChanged() {
    await tick()
    panelEl?.scrollTo(0, 0)
    panelEl?.scrollIntoView({ block: 'nearest' })
  }
  let request = $state<Ticket>()
  function prepare(event: Trigger) {
    if (isService(shop)) {
      request = sample(event === 'order' ? 0 : 2, 'Ada')
      request.policy = policy
    }
  }
  $effect(() => {
    const event: Trigger = editor.current === 'return' ? 'return' : 'order'
    untrack(() => {
      if (request?.event !== event) prepare(event)
      if (!active && !showReview && panel === 'shift' && !app.draft[event].length) panel = 'practice'
    })
  })
  $effect(() => {
    const section = panel,
      report = hasResult
    untrack(() => {
      if (section || report) panelEl?.scrollTo(0, 0)
      if (report && window.matchMedia('(max-width: 855px)').matches)
        void tick().then(() => panelEl?.scrollIntoView({ block: 'start' }))
    })
  })
  const summary = (r: Receipt) =>
    r.input.request
      ? r.input.name + ' · ' + eventName(shop, r.input.event) + ' · ' + r.input.request.key
      : r.input.name + ' · ' + r.input.event + ' × ' + r.input.quantity
  let previousScript = $state('')
  let example = $state<Receipt>()
  let plan = $derived(forecast(shop, busy, policy.revision))
  const regularOffer = $derived(shiftTerms(w, shop, false))
  const rushOffer = $derived(shiftTerms(w, shop, true))
  const offer = $derived(busy ? rushOffer : regularOffer)
  const fee = $derived(offer.fee + extra)
  const retest = $derived(offer.kind === 'retry')
  let host = $derived(hosting(w, rig, plan.peak))
  let projection = $derived(estimate(w, shop, busy, rig, agent))
  let history = $derived.by(() => {
    const sorted = [...receipts].reverse()
    return w.skills.Data >= 40
      ? sorted.sort((a, b) => Number(b.cause === 'code') - Number(a.cause === 'code'))
      : sorted
  })
  let last = $derived(receipts.at(-1))
  let visible = $derived(
    panel === 'practice'
      ? till
      : (active?.till ?? (showReview ? last?.after : null) ?? { stock: plan.stock, memory: 0 }),
  )
  let updated = $derived(isPatched(w))
  const number = (v: number) => Math.max(0, Math.min(999, Math.trunc(v || 0)))
  // The first receipt is a real practice order. Editing compares the draft against
  // the same starting stock. No career time, customers, or payments are consumed.
  const firstVisit = untrack(() => shop === 'C01' && w.intro && !active && !app.shifts)
  let guided = $state(firstVisit)
  let lesson = $derived(guided && w.tutorial && !app.shifts && !active)
  const charge = $derived.by(() => {
    if (!lesson || !trial) return -1
    const charges = flatten(app.draft.order).filter((b) => b.op === 'charge')
    return trial.run.trace.findIndex((frame) => charges.some((b) => b.id === frame.id))
  })
  let testSize = $state(2)
  $effect(() => {
    if (!lesson || panel !== 'practice') return
    const script = JSON.stringify(app.draft)
    const boxes = testSize
    untrack(() => {
      const edited = previousScript && previousScript !== script
      quantity = boxes
      till = { stock: venue.stock, memory: 0 }
      play()
      if (
        edited &&
        (!trial?.issue || document.activeElement?.closest('.op-charge')) &&
        window.matchMedia('(max-width: 855px)').matches
      ) {
        tick().then(() => panelEl?.scrollIntoView({ block: 'start' }))
      }
    })
  })
  function focusCharge() {
    const select = charge >= 0 && document.querySelector<HTMLSelectElement>('.codeBox .op-charge select')
    if (select) {
      editor.playing = false
      if (charge >= 0) editor.frame = charge
      select.scrollIntoView({ block: 'center' })
      select.focus({ preventScroll: true })
      // Keep focus useful for keyboards and browsers without a native picker.
      if (select.showPicker) {
        try {
          select.showPicker()
        } catch {
          // Embedded browsers may disallow opening the picker programmatically.
        }
      }
    } else {
      document.querySelector('.codeBox')?.scrollIntoView({ block: 'start' })
    }
  }
  function play() {
    const event: Trigger = editor.current === 'return' ? 'return' : 'order'
    const input: Ticket =
      isService(shop) && request
        ? copy(request)
        : {
            name: 'Practice',
            quantity: Math.max(1, number(quantity)),
            price,
            event,
            paid: event === 'return' ? number(paid) : 0,
          }
    input.policy = policy
    example = { input, before: { ...till }, after: till, amount: 0, detail: '', status: 'ok', wave: 0, at: 0 }
    previousScript = JSON.stringify(app.draft)
    trial = serve(shop, app.draft, till, input)
    till = trial.after
    turn++
  }

  // Playback reads the recorded values. It never submits a second order.
  let stale = $derived(
    previousScript !== JSON.stringify(app.draft) ||
      (isService(shop) && JSON.stringify(request) !== JSON.stringify(example?.input)),
  )
  const quickStart = $derived(
    lesson &&
      trial &&
      !trial.issue &&
      !stale &&
      !missing &&
      rig === w.dev &&
      !agent &&
      !busy &&
      host.lanes === plan.peak,
  )
  $effect(() => {
    editor.playing = false
    // Show the bad charge first, then the completed sale so the receipt and
    // playback strip agree before the player chooses to step through the run.
    editor.frame =
      lesson && trial && !stale && panel === 'practice'
        ? Math.max(0, trial.issue ? charge : trial.run.trace.length - 1)
        : 0
    editor.trace =
      panel === 'practice' && example?.input.event === editor.current && !stale
        ? (trial?.run.trace ?? [])
        : []
  })

  function replay(r: Receipt) {
    guided = false
    if (active) game.send({ type: 'speed', speed: 0 })
    if (r.cause === 'capacity')
      game.tell('The server was full. Practice shows what would happen with a free slot.')
    panel = 'practice'
    editor.event(r.input.event)
    if (r.input.request) {
      request = copy(r.input)
      request.policy = policy
    }
    quantity = r.input.quantity
    paid = r.input.paid
    price = r.input.price
    till = { ...r.before }
    play()
  }
  function reset() {
    guided = false
    till = { stock: venue.stock, memory: 0 }
    prepare(editor.current === 'return' ? 'return' : 'order')
    price = venue.price
    trial = undefined
    example = undefined
  }
  function compareMachines() {
    game.entry = busy ? 'rush' : 'shift'
    game.go('Market')
  }
  function setup() {
    panel = 'shift'
    if (!active) showReview = false
  }
  function launch() {
    if (game.send({ type: 'openShift', shop, rig, agent, busy }).ok) {
      guided = false
      panel = 'shift'
      showReview = true
    }
  }
  function pause() {
    game.send({ type: 'speed', speed: w.speed ? 0 : 16 })
  }
  function skip(all = false) {
    if (!active) return
    const remaining = venue.waves.length - active.wave - 1
    game.send({ type: 'advance', minutes: active.next - w.minute + (all ? remaining * interval : 0) })
  }
  $effect(() => {
    if (active) {
      showReview = true
    }
  })

  // At 16× the simulation processes a group every two seconds. Present their
  // saved receipts in sequence, jumping to the outcome on pause or fast-forward.
  const group = $derived(active?.records.filter((r) => r.wave === active!.wave - 1) ?? [])
  let showing = $state(0)
  $effect(() => {
    if (group.length) showing = 0
  })
  $effect(() => {
    const count = group.length
    if (count < 2 || !w.speed || game.drawer || document.hidden) {
      showing = Math.max(0, count - 1)
      return
    }
    if (showing >= count - 1) return
    const timer = setTimeout(() => showing++, Math.min(650, 1800 / count))
    return () => clearTimeout(timer)
  })
  const customer = $derived(active ? (group[showing] ?? last) : last)
  const practice = $derived(panel === 'practice')
  const practiceReady = $derived(practice && trial && example?.input.event === editor.current)
</script>

<section class="register" class:reviewing={hasResult} class:firstVisit bind:this={panelEl}>
  <div class="row registerTabs">
    <button class:here={panel === 'practice'} onclick={() => (panel = 'practice')}>Practice</button>
    <button class:here={panel === 'shift'} onclick={() => (panel = 'shift')}>
      {active ? 'Live shift' : showReview ? 'Results' : retest ? 'Shift setup' : 'Paid shift'}
    </button>
    <button class:here={panel === 'history'} onclick={() => (panel = 'history')}>History</button>
    {#if app.report}<button class:here={panel === 'license'} onclick={() => (panel = 'license')}>
        Hosting
      </button>{/if}
  </div>
  {#if !isService(shop) && (panel === 'practice' || (panel === 'shift' && (!!active || hasResult)))}
    <Counter
      {shop}
      stock={practice ? visible.stock : (customer?.after.stock ?? visible.stock)}
      capacity={practice
        ? venue.stock
        : forecast(shop, !!(active?.edition ?? app.report?.edition), policy.revision).stock}
      turn={practice
        ? lesson
          ? testSize
          : turn
        : active
          ? receipts.length - group.length + showing
          : receipts.length}
      ticket={practice ? (practiceReady ? example?.input : undefined) : customer?.input}
      sold={practice
        ? !!practiceReady && !trial?.issue && trial?.run.decision === 'accept'
        : !!customer && customer.after.stock < customer.before.stock}
      mood={practice
        ? practiceReady && trial
          ? trial.issue
            ? 'missed'
            : 'ok'
          : 'waiting'
        : active || showReview
          ? customer?.status || 'waiting'
          : 'waiting'}
    />
  {/if}
  <div class="registerBody">
    {#if !lesson}<button
        class="link jumpPane"
        onclick={() => document.querySelector('.codeBox')?.scrollIntoView({ block: 'start' })}
      >
        {firstVisit ? '↓' : '↑'} Edit blocks
      </button>{/if}
    {#if panel === 'license'}
      <License {shop} {replay} applied={onPlanChanged} />
    {:else if panel === 'practice'}
      {#if lesson && trial && example}
        {@const amount = example.input.quantity * example.input.price}
        {@const frame = trial.run.trace[charge]}
        {@const payment = frame && flatten(app.draft.order).find((b) => b.id === frame.id)}
        <div class="sampleLabel row between">
          <b>Practice · free</b>
          <button class="link" onclick={reset}>Try your own order</button>
        </div>
        <div class="bill" class:problem={!!trial.issue} role="status">
          <div class="row between">
            <span>{example.input.quantity} cake boxes × ${example.input.price}</span>
            <b>{money(amount * 100)}</b>
          </div>
          <div class="row between">
            <span class="row">
              {#if trial.issue}<CircleAlert size={16} />{:else}<CircleCheck size={16} />{/if}
              Charged
            </span>
            <b>{money(trial.run.payment * 100)}</b>
          </div>
        </div>
        {#if trial.issue}
          {#if payment?.op === 'charge' && payment.value === 'price' && frame.total === amount && trial.run.payment !== amount}
            <div class="diagnosis">
              The <strong>charge</strong> block uses <b>price</b> for one box. Which value holds the whole
              order’s <b>total</b>?
            </div>
          {:else if frame?.total === amount && trial.run.payment !== amount}
            <div class="diagnosis">
              <b>total</b> holds {money(amount * 100)}. Check which value the <strong>charge</strong> block uses.
            </div>
          {:else}
            <div class="diagnosis">{trial.issue} Edit the blocks or undo to test again.</div>
          {/if}
          <button class="full primary" onclick={focusCharge}>
            {frame ? 'Edit charge' : 'Edit the blocks'}
            <ArrowRight size={15} />
          </button>
        {:else}
          <div class="diagnosis">
            <b>Receipt matches.</b>
            {example.before.stock} boxes on the shelf → {trial.after.stock} left.
          </div>
          <button class="full" onclick={() => (testSize = testSize === 2 ? 3 : 2)}>
            <Play size={14} /> Try {testSize === 2 ? 3 : 2} boxes
          </button>
        {/if}
      {:else}
        <small>Practice is free. Nothing here affects live customers.</small>
        {#if isService(shop)}
          {#if request}<RequestForm
              {shop}
              bind:input={request}
              {till}
              run={trial &&
              example?.input.event === editor.current &&
              JSON.stringify(request) === JSON.stringify(example.input)
                ? trial.run
                : undefined}
              {play}
              {reset}
            />{/if}
        {:else}
          <div class="smallStats row between">
            <b>{venue.item} · ${price} each</b>
            {#if app.best >= 4 && editor.current === 'order'}
              <button
                class="link"
                onclick={() => (price = price === venue.price ? venue.premium : venue.price)}
              >
                {price === venue.price ? 'Try premium' : 'Standard price'}
              </button>
            {/if}
            <button class="plain" onclick={reset}><RotateCcw size={14} /> Reset</button>
          </div>
          {#if policy.rate === 'loyalty'}
            <small>Sales this shift · {till.sales ?? 0} Memory · {till.memory}</small>
          {/if}
          <div class="ticketFields row">
            <label>
              Stock<input
                type="number"
                min="0"
                max="999"
                value={till.stock}
                onchange={(e) => (till.stock = number(e.currentTarget.valueAsNumber))}
              />
            </label>
            <label>Quantity<input type="number" min="1" max="999" bind:value={quantity} /></label>
            {#if editor.current === 'return'}
              <label>Paid ($)<input type="number" min="0" max="999" bind:value={paid} /></label>
            {/if}
            <button class="run" onclick={play}>
              <Play size={13} fill="currentColor" />{editor.current === 'order' ? 'Order' : 'Return'}
            </button>
          </div>
        {/if}
        {#if trial && example && example.input.event === editor.current}
          <div class="result" class:missed={!!trial.issue} role="status">
            {#if stale}<small>Previous run · code or input changed</small>{/if}
            <div class="row">
              {#if trial.issue}<CircleAlert size={15} />{:else}<CircleCheck size={15} />{/if}
              <span>{trial.detail}</span>
            </div>
            {#if trial.issue}<small>Edit the blocks, then replay this input.</small>{/if}
            <button class="link" onclick={() => example && replay(example)}>
              Replay last input <RotateCcw size={13} />
            </button>
          </div>
          {#if editor.trace.length}
            <button
              class="link jumpPane"
              onclick={() => {
                editor.frame = 0
                editor.playing = true
                document.querySelector('.codeBox')?.scrollIntoView({ block: 'end' })
              }}
            >
              {firstVisit ? '↓' : '↑'} Watch the blocks
            </button>
          {/if}
        {:else}
          <p class="tip">
            {#if isService(shop)}
              Conditions use 1 for yes and 0 for no. Try different inputs, then step through your blocks.
            {:else}
              {!eventName(shop, 'return')
                ? 'Try an order, then watch how each block changes the receipt.'
                : 'Use the two script tabs above your blocks. Each event runs its own code.'}
            {/if}
          </p>
        {/if}
      {/if}
      {#if quickStart}
        <small class="nextTip">
          {plan.total} orders on your {devices[w.dev].name.toLowerCase()} · no rental. Earn 4★ to deliver and get
          paid.
          <button class="link" onclick={setup}>Compare setup</button>
        </small>
      {:else if !active && guidance && !trial?.issue}
        <small class="nextTip">
          A shift runs {forecast(shop, false, policy.revision).total} requests through your code. Earn 4★ to deliver
          the app.
        </small>
      {/if}
      <DraftReview {shop} {replay} />
      {#if missing && !active && missing !== editor.current}
        <button class="full primary" onclick={editMissing}>
          Add script · {eventName(shop, missing)}
          <ArrowRight size={15} />
        </button>
      {:else}
        <button
          class="full push"
          class:primary={!lesson || !trial?.issue}
          onclick={quickStart ? launch : setup}
        >
          {active
            ? 'Back to shift'
            : quickStart
              ? 'Start paid shift · up to ' + money(fee)
              : retest
                ? 'Plan retest · no pay'
                : 'Plan paid shift · up to ' + money(fee)}
          <ArrowRight size={16} />
        </button>
      {/if}
    {:else if panel === 'history'}
      {#if app.shifts}
        <div class="earnings">
          <div class="row between">
            <b>Shift history</b><b class="cash">{money(app.regularNet + app.rushNet)} net</b>
          </div>
          {#each w.studio.reviews.filter((r) => r.shop === shop).slice(0, 6) as r}
            <div class="row between wrap">
              <span>
                v{r.policy.revision} · {r.changeTitle ?? (r.kind ? shiftLabels[r.kind] : shiftName(r))} · {stamp(
                  r.at,
                )}
              </span><b>
                {money(r.income - r.cost)}
              </b>
            </div>
          {/each}
        </div>
      {/if}
      <h3><ReceiptText /> {active ? 'This shift' : 'Last shift'}</h3>
      {#if app.report && !active}<button
          class="link"
          onclick={() => {
            showReview = true
            panel = 'shift'
          }}
        >
          Read client review <ChevronRight size={14} />
        </button>{/if}
      <small>
        Choose any customer to replay their input against your current draft. The original outcome stays on
        record.
      </small>
      {#if w.skills.Data >= 40}<small class="cash">Data skill · code issues shown first</small>{/if}
      {#each history as record}
        <button class="ticketRow plain full" onclick={() => replay(record)}>
          <span class="grow">
            <b>{summary(record)}</b>
            <small class:danger={record.status === 'missed'}>{record.detail}</small>
          </span>
          <span class="meta">
            {time(record.at)}<small class:cash={record.status === 'ok'}>{record.status}</small>
          </span>
        </button>
      {:else}<p>Start a shift to collect live receipts.</p>{/each}
    {:else if active}
      <div class="eyebrow accent">
        {active.kind ? shiftLabels[active.kind] : shiftName(active)} · {active.edition ? 'rush' : 'regular'} shift
      </div>
      <small>
        {active.kind === 'retry'
          ? 'No pay for a retest'
          : 'Up to ' + money(active.fee + extra) + ' at close'}{active.cost
          ? ' · ' + money(active.cost) + ' rental already paid'
          : ''}
      </small>
      <div class="row between">
        <b>Group {active.wave} / {venue.waves.length}</b>
        <span class="meta">
          {isService(shop)
            ? (active.till.rows?.length ?? 0) + ' saved'
            : (customer?.after.stock ?? active.till.stock) + ' left'} · {active.records.length} requests
        </span>
      </div>
      <div class="waveBar">
        {#each forecast(shop, !!active.edition, active.policy.revision).waves as size, i}
          <span class:done={i < active.wave} class:current={i === active.wave}>{size}</span>
        {/each}
      </div>
      <div class="smallStats">
        Next group at {time(active.next)} · {active.lanes} at once · {active.agent
          ? agents[active.agent].name
          : 'Solo'}
      </div>
      <div class="row">
        <button onclick={pause}>
          {#if w.speed}<Pause size={14} />Pause{:else}<Play size={14} />Resume{/if}
        </button>
        <button onclick={() => skip()}>Next group</button>
        <button
          class="plain"
          title="Run the remaining groups"
          aria-label="Finish shift"
          onclick={() => skip(true)}
        >
          <ChevronsRight />
        </button>
      </div>
      {#if updated}
        <button class="primary full" onclick={() => game.send({ type: 'patchShift', shop })}>
          Publish fix & resume <Rocket size={15} />
        </button>
      {/if}
      {#if !w.speed && !updated && active.records.some((r) => r.status === 'missed')}<small class="gold">
          Paused. Pick a missed request below or in History to try a fix. Resume when ready.
        </small>{/if}
      {#if missedCapacity}<small class="gold">
          {missedCapacity} missed because the machine filled up. An agent or a larger host can help next shift.
        </small>{/if}
      {#if !updated && active.records.some((r) => r.cause === 'code')}
        <small class="gold">
          Fix code errors before delivery. Replaying an input is free. Earlier mistakes still affect your
          score.
        </small>
      {/if}
      {#each group as r, i}
        <button
          class="ticketRow plain full"
          class:serving={!isService(shop) && showing === i}
          onclick={() => replay(r)}
        >
          <span class="grow">
            <b>{summary(r)}</b>
            <small class:danger={r.status === 'missed'}>
              {r.status === 'rescued' ? 'Agent rescued · ' : ''}{r.detail}
            </small>
          </span><ChevronRight size={15} />
        </button>
      {:else}<p>Watch the incoming groups. You can pause and change your code between groups.</p>{/each}
    {:else if showReview && app.report}
      {@const review = app.report}
      {@const next = recommended(w, shop)}
      {@const delivered = review.stars >= 4}
      <div class="row between wrap">
        <div class="eyebrow" class:cash={delivered}>
          {review.kind ? shiftLabels[review.kind] : shiftName(review)} · {review.income
            ? 'paid'
            : 'no payout'}
        </div>
        <b class="cash mono" class:danger={review.income < review.cost}>
          {money(review.income - review.cost)} net
        </b>
      </div>
      <div class="row between wrap">
        <div class="stars">
          {#each [1, 2, 3, 4, 5] as n}<Star
              size={17}
              fill={n <= review.stars ? 'currentColor' : 'none'}
            />{/each}
        </div>
        <b>
          {delivered
            ? review.first || review.update || app.shifts === 1
              ? 'Delivered v' + review.policy.revision
              : review.kind === 'retry'
                ? 'Retest complete'
                : 'Shift complete'
            : 'Needs fixes · 4★ to deliver'}
        </b>
      </div>
      {#if review.bid}<small class="cash">Includes {money(review.bid)} for the awarded contract.</small>{/if}
      {#if review.cost}
        <div class="earnings">
          <div class="row between"><span>Paid at close</span><b>+{money(review.income)}</b></div>
          <div class="row between"><span>Cloud rental · ended</span><b>{money(-review.cost)}</b></div>
        </div>
      {/if}
      <small>
        {review.served} automatic · {review.assisted} rescued · {review.count -
          review.served -
          review.assisted} missed
      </small>
      {@const letter =
        review.first &&
        w.community.letters.find((note) => note.from === shop && note.title === 'First delivery')}
      <div class="result" class:missed={!delivered}>
        {#if letter}<b>{venue.owner}</b> · “{letter.text}”{:else}{review.comment}{/if}
      </div>
      {#if delivered}
        {#if app.license}
          <small>
            Ongoing · {hostLabel(app.license.host)} · v{app.license.policy.revision}. {hasNewRelease(app)
              ? 'Your latest code is ready to publish.'
              : 'This shift left your plan unchanged.'}
          </small>
        {:else}
          <small>Delivering puts the fee in your wallet. Hosting earns separate income each midnight.</small>
        {/if}
        {#if review.first && shop === 'C01' && !w.owned.includes('ram') && w.dev === 'notebook'}
          <button class="link compare" onclick={() => game.go('Market')}>
            Notebook RAM · {money(equipment.ram.cost)} · 3 → 6 orders at once
            <ChevronRight size={14} />
          </button>
        {/if}
        <button class="full" class:primary={hasNewRelease(app)} onclick={() => (panel = 'license')}>
          {!app.license
            ? 'Choose ongoing hosting'
            : hasNewRelease(app)
              ? 'Publish latest & review hosting'
              : 'Manage ongoing hosting'}
          <ChevronRight size={14} />
        </button>
        {#if next}
          <button
            class:primary={!hasNewRelease(app)}
            class="full"
            onclick={() => game.open(next, 'practice')}
          >
            Next job · {venues[next].title}
            <ArrowRight size={14} />
          </button>
        {:else}
          <button class="full" onclick={() => game.go('Jobs')}>
            View return visits & jobs <ArrowRight size={14} />
          </button>
        {/if}
        <button
          class="link full"
          onclick={() => {
            busy = true
            showReview = false
          }}
        >
          {rushOffer.kind === 'retry'
            ? 'Retest rush · no pay'
            : (rushOffer.kind === 'support' ? 'Rush support' : rushOffer.label) +
              ' · up to ' +
              money(rushOffer.fee + extra)}
        </button>
      {:else if missedCapacity && review.blocker === undefined}
        <small>
          {missedCapacity} requests arrived while the machine was full. Adding agent backup or renting a bigger
          host can improve your score.
        </small>
        <button
          class="primary full"
          onclick={() => {
            busy = !!review.edition
            showReview = false
          }}
        >
          Compare shift options <ArrowRight size={14} />
        </button>
      {:else}
        <button
          class="primary full"
          onclick={() => {
            const problem =
              review.blocker !== undefined
                ? receipts[review.blocker]
                : receipts.find((r) => r.status === 'missed' || r.status === 'rescued')
            if (problem) replay(problem)
          }}
        >
          {review.blocker !== undefined ? 'Replay blocking request' : 'Replay first problem'}
          <ArrowRight size={14} />
        </button>
        <small>Fix the draft or increase capacity. A delivery needs 4★ and no unresolved code errors.</small>
      {/if}
      <button
        class="link"
        onclick={() => {
          busy = false
          showReview = false
        }}
      >
        {regularOffer.kind === 'retry'
          ? 'Retest regular · no pay'
          : 'Plan regular · up to ' + money(regularOffer.fee + extra)}
        <ChevronRight size={14} />
      </button>
    {:else}
      <div class="eyebrow accent">
        {offer.label} · {busy ? 'rush' : 'regular'} shift
      </div>
      <div class="row between">
        <h3><Clock3 /> {duration(plan.waves.length * interval)}</h3>
        {#if retest}<b>No payout</b>{:else}<b class="cash">Up to {money(fee)}</b>{/if}
      </div>
      {#if missing}
        <button class="full primary" onclick={editMissing}>
          Add script · {eventName(shop, missing)}
          <ArrowRight size={15} />
        </button>
        <small>Each event needs its own blocks. Switch scripts above the editor.</small>
      {/if}
      {#if app.best >= 4}
        <div class="row segmented">
          <button class:chosen={!busy} onclick={() => (busy = false)}>Regular</button>
          <button class:chosen={busy} onclick={() => (busy = true)}>Rush · 2× traffic</button>
        </div>
      {/if}
      <small>
        {offer.reason}
        {retest ? 'A retest uses time and equipment. Rent only if you need to.' : 'Earn 4★ to get paid.'}
        {app.accepted ? 'Your live plan stays unchanged.' : 'Choose hosting afterward.'}
      </small>
      {#if busy && offer.kind !== 'harbor'}
        <small class="gold">
          {isService(shop)
            ? 'Check how many requests you can handle at once.'
            : 'Some orders cost $' +
              venue.premium +
              ' each instead of $' +
              venue.price +
              '. Use the price on each order.'}
        </small>
      {/if}
      <div class="waveBar">
        {#each plan.waves as size}<span class:crowded={size > host.lanes}>{size}</span>{/each}
      </div>
      <div class="smallStats">
        {plan.total} requests · peak {plan.peak} at once {host.lanes < plan.peak
          ? '· orange groups exceed capacity'
          : ''}
      </div>
      <label>
        Equipment for this shift only
        <select aria-label="Shift host" bind:value={rig}>
          {#each keys(devices).filter((k) => w.owned.includes(k)) as d}
            <option value={d}>{devices[d].name} · {hosting(w, d, plan.peak).lanes} at once</option>
          {/each}
          <option value="cloud">
            Rent cloud once · {plan.peak} at once · {money(hosting(w, 'cloud', plan.peak).cost)}
          </option>
        </select>
      </label>
      {#if guidance || host.lanes < plan.peak || rig === 'cloud'}
        <small>
          {rig === 'cloud'
            ? 'Pay ' + money(host.cost) + ' now. Rental ends after six groups.'
            : 'Your machine is free. Each simultaneous request needs 1 GB. A CPU slot handles three.'}
        </small>
      {/if}
      {#if host.lanes < plan.peak}
        <button class="link" onclick={() => compareMachines()}>
          Compare equipment <ArrowRight size={14} />
        </button>
      {/if}
      <label>
        Agent backup
        <select aria-label="Agent backup" bind:value={agent}>
          <option value={null}>Solo · no backup</option>
          {#each w.plans as a}
            <option value={a}>{agents[a].name} · {w.credits[a]} credits</option>
          {/each}
        </select>
      </label>
      <small>
        {agent
          ? 'Can rescue up to ' +
            rescueLimit(w, agent) +
            ' per group at ' +
            rescueCost(agent, w) +
            ' credits each. Rescues earn partial credit.'
          : 'An agent can correct mistakes or take overflow for partial credit.'}
      </small>
      {#if host.lanes > 0}
        <div class="row between wrap estimate">
          <small>Forecast if your code works</small>
          <b class="cash">
            {money(projection.net + (projection.stars >= 4 ? extra : 0))} net · {projection.stars}★
          </b>
          <small>
            {projection.served} automatic · {projection.assisted} rescued · {projection.missed} missed
          </small>
        </div>
      {:else}
        <small class="gold">No capacity left. Move a running app or rent cloud capacity.</small>
      {/if}
      {#if projection.stars < 4 && host.lanes}
        <small class="gold">
          Too little capacity for delivery. {#if !agent && estimate(w, shop, busy, rig, 'free').stars >= 4}Try
            the Generalist. It can bring this setup to 4★.{:else}Rent cloud capacity or upgrade in Market.{/if}
        </small>
      {/if}
      <button
        class="primary full push"
        disabled={!!missing || !host.lanes || host.cost > w.cash}
        onclick={launch}
      >
        {retest ? 'Start retest' : busy ? 'Start paid rush' : 'Start paid shift'}{host.cost
          ? ' · pay ' + money(host.cost) + ' now'
          : ''}
        <ArrowRight size={16} />
      </button>
      <small>
        {host.cost > w.cash
          ? 'Insufficient funds for this rental.'
          : 'Runs at 16× speed. Pause anytime to fix your code.'}
      </small>
    {/if}
  </div>
</section>

<style>
  .sampleLabel {
    font-size: 13px;
  }
  .bill {
    background: #102621;
    border: 1px solid #346954;
    border-radius: 4px;
    color: var(--cash);
    font: 14px var(--mono);
  }
  .bill.problem {
    background: #2e1e23;
    border-color: #794147;
    color: var(--danger);
  }
  .bill > div {
    padding: 8px 12px;
  }
  .bill > div:first-child {
    color: var(--text);
    border-bottom: 1px dashed #ffffff30;
  }
  .bill b {
    color: inherit;
    font-size: 16px;
  }
  .diagnosis {
    color: #c9d1db;
    line-height: 1.5;
  }
  .diagnosis b {
    color: #a9d7ed;
  }
  .diagnosis strong {
    color: var(--cash);
    font-family: var(--mono);
  }
  .ticketRow.serving {
    background: #ffb62e0c;
    box-shadow: inset 2px 0 0 var(--accent);
    padding-left: 9px;
  }
  .registerBody .compare {
    text-align: left;
    justify-content: flex-start;
  }
  .nextTip .link {
    display: inline;
  }
  @media (min-width: 1051px) and (max-height: 780px) {
    .register.firstVisit .registerBody {
      gap: 6px;
      padding-block: 9px;
    }
    .register.firstVisit .nextTip {
      padding: 6px 10px;
    }
    .register.firstVisit .nextTip .link {
      min-height: 20px;
    }
    .register.firstVisit .push {
      position: static;
      box-shadow: none;
    }
  }
  @media (max-width: 855px) {
    .register .registerTabs {
      z-index: 1;
    }
    .register.firstVisit {
      order: -1;
      min-height: auto;
    }
    .register.firstVisit .registerBody {
      gap: 9px;
      padding: 12px;
    }
    .register.firstVisit .registerTabs {
      height: 36px;
    }
    .register.firstVisit .registerBody button {
      min-height: 36px;
    }
    .register.firstVisit .sampleLabel button {
      min-height: 24px;
    }
  }
  @media (max-width: 855px) and (max-height: 800px) {
    :global(.studio:has(.register.firstVisit) .shopBrief .row) {
      margin: 0;
    }
    :global(.studio:has(.register.firstVisit) .shopBrief) {
      font-size: 13px;
      padding: 9px 12px;
    }
    :global(.studio:has(.register.firstVisit) .shopBrief .muted) {
      font-size: 13px;
    }
    :global(.studio:has(.register.firstVisit) .studioHead h1) {
      display: none;
    }
    :global(.studio:has(.register.firstVisit) .shopChooser) {
      flex: auto;
      order: 0;
    }
    .register.firstVisit .registerBody {
      gap: 5px;
      padding-block: 8px;
    }
  }
</style>
