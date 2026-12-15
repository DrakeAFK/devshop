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
    ChevronLeft,
    ChevronRight,
    Pause,
    Rocket,
    ReceiptText,
    Clock3,
  } from '@lucide/svelte'
  import { game } from '../../session.svelte'
  import { agents, devices, keys, money, time, stamp, duration } from '../../game/content'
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
  import { isService, sample, eventName } from '../../game/services'
  import { copy } from '../../game/runtime'
  import type { Ticket, Counter as Till, Trigger } from '../../game/blocks'
  import RequestForm from './RequestForm.svelte'
  import License from './License.svelte'
  import Counter from './Counter.svelte'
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
  let frame = $state(-1)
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
    const event = editor.current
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
    })
  })
  const summary = (r: Receipt) =>
    r.input.request
      ? r.input.name + ' · ' + eventName(shop, r.input.event) + ' · ' + r.input.request.key
      : r.input.name + ' · ' + r.input.event + ' × ' + r.input.quantity
  let previousScript = $state('')
  let example = $state<Receipt>()
  let plan = $derived(forecast(shop, busy, policy.revision))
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
  function play() {
    const input: Ticket =
      isService(shop) && request
        ? copy(request)
        : {
            name: 'Practice',
            quantity: Math.max(1, number(quantity)),
            price,
            event: editor.current,
            paid: editor.current === 'return' ? number(paid) : 0,
          }
    input.policy = policy
    example = { input, before: { ...till }, after: till, amount: 0, detail: '', status: 'ok', wave: 0, at: 0 }
    previousScript = JSON.stringify(app.draft)
    trial = serve(shop, app.draft, till, input)
    till = trial.after
    turn++
    step(0)
  }
  function step(index: number) {
    const trace = trial?.run.trace || []
    frame = Math.min(trace.length - 1, Math.max(0, index))
    editor.highlighted = trace[frame]?.id ?? null
  }
  function replay(r: Receipt) {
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
    till = { stock: venue.stock, memory: 0 }
    prepare(editor.current)
    price = venue.price
    trial = undefined
    example = undefined
    editor.highlighted = null
  }
  function compareMachines() {
    game.entry = busy ? 'rush' : 'shift'
    game.go('Market')
  }
  function launch() {
    if (game.send({ type: 'openShift', shop, rig, agent, busy }).ok) {
      showReview = true
      editor.highlighted = null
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
</script>

<section class="register" class:reviewing={hasResult} bind:this={panelEl}>
  <div class="row registerTabs">
    <button class:here={panel === 'practice'} onclick={() => (panel = 'practice')}>Practice</button>
    <button class:here={panel === 'shift'} onclick={() => (panel = 'shift')}>
      {active ? 'Live shift' : showReview ? 'Results' : 'Paid shift'}
    </button>
    <button class:here={panel === 'history'} onclick={() => (panel = 'history')}>History</button>
    {#if app.report}<button class:here={panel === 'license'} onclick={() => (panel = 'license')}>
        Hosting
      </button>{/if}
  </div>
  {#if !isService(shop) && (panel === 'practice' || (panel === 'shift' && (!!active || hasResult)))}
    <Counter
      {shop}
      stock={visible.stock}
      turn={panel === 'practice' ? turn : receipts.length}
      mood={panel === 'practice'
        ? trial
          ? trial.issue
            ? 'missed'
            : 'ok'
          : 'waiting'
        : active || showReview
          ? last?.status || 'waiting'
          : 'waiting'}
    />
  {/if}
  <div class="registerBody">
    <button
      class="link jumpPane"
      onclick={() => document.querySelector('.codeBox')?.scrollIntoView({ block: 'start' })}
    >
      ↑ Edit blocks
    </button>
    {#if panel === 'license'}
      <License {shop} {replay} applied={onPlanChanged} />
    {:else if panel === 'practice'}
      <small>Practice · free sandbox. No pay or delivery.</small>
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
        {@const stale =
          previousScript !== JSON.stringify(app.draft) ||
          (isService(shop) && JSON.stringify(request) !== JSON.stringify(example.input))}
        {@const trace = trial.run.trace}
        {@const current = trace[frame]}
        <div class="result" class:missed={!!trial.issue} role="status">
          {#if stale}<small>Previous run · code or input changed</small>{/if}
          <div class="row">
            {#if trial.issue}<CircleAlert size={15} />{:else}<CircleCheck size={15} />{/if}
            <span>{trial.detail}</span>
          </div>
          {#if trial.issue}<small>No changes saved. Edit the blocks, then replay.</small>{/if}
          <button class="link" onclick={() => example && replay(example)}>
            Replay last input <RotateCcw size={13} />
          </button>
        </div>
        {#if current && !stale}
          <div class="traceControl">
            <div class="row between">
              <span class="meta">Step {frame + 1}/{trace.length}</span>
              <b>{current.text}</b>
              <div class="row">
                <button
                  title="Previous step"
                  aria-label="Previous step"
                  disabled={frame === 0}
                  onclick={() => step(frame - 1)}
                >
                  <ChevronLeft size={14} />
                </button>
                <button
                  title="Next step"
                  aria-label="Next step"
                  disabled={frame >= trace.length - 1}
                  onclick={() => step(frame + 1)}
                >
                  <ChevronRight size={14} />
                </button>
              </div>
            </div>
            <div class="meta">
              {#if isService(shop)}Total {current.total} · Memory {current.memory}{:else}Stock {current.stock} ·
                Total {current.total} · Paid ${current.payment} · Mem {current.memory}{/if}
            </div>
          </div>
        {/if}
      {:else}
        <p class="tip">
          {#if isService(shop)}
            Conditions use 1 for yes and 0 for no. Try different inputs, then step through your blocks.
          {:else}
            {!eventName(shop, 'return')
              ? 'Press Order to try a sale. The highlighted blocks show how your app calculated the price.'
              : 'Use the two script tabs above your blocks. Each event runs its own code.'}
          {/if}
        </p>
      {/if}
      {#if !active && guidance}
        <small class="nextTip">
          {trial && !trial.issue && previousScript === JSON.stringify(app.draft)
            ? 'That worked. Try it with customers.'
            : 'Practice is free.'} A paid shift runs {forecast(shop, false, policy.revision).total} requests through
          your code. Earn 4★ to deliver and unlock more work.
        </small>
      {/if}
      {#if missing && !active && missing !== editor.current}
        <button class="full primary" onclick={editMissing}>
          Add script · {eventName(shop, missing)}
          <ArrowRight size={15} />
        </button>
      {:else}
        <button
          class="primary full push"
          onclick={() => {
            panel = 'shift'
            if (!active) showReview = false
          }}
        >
          {active ? 'Back to shift' : 'Plan paid shift · up to ' + money(plan.fee + extra)}
          <ArrowRight size={16} />
        </button>
      {/if}
    {:else if panel === 'history'}
      {#if app.shifts}
        <div class="earnings">
          <div class="row between">
            <b>Paid shifts</b><b class="cash">{money(app.regularNet + app.rushNet)} net</b>
          </div>
          {#each w.studio.reviews.filter((r) => r.shop === shop).slice(0, 6) as r}
            <div class="row between wrap">
              <span>v{r.policy.revision} · {r.changeTitle ?? shiftName(r)} · {stamp(r.at)}</span><b>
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
      <div class="eyebrow accent">{shiftName(active)} · paid shift</div>
      <small>
        Up to {money(active.fee + extra)} at close{active.cost
          ? ' · ' + money(active.cost) + ' rental already paid'
          : ''}
      </small>
      <div class="row between">
        <b>Group {active.wave} / {venue.waves.length}</b>
        <span class="meta">
          {isService(shop) ? (active.till.rows?.length ?? 0) + ' saved' : active.till.stock + ' left'} · {active
            .records.length} requests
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
          Fix code errors before delivery. Replaying an input is free. Earlier mistakes still affect your pay.
        </small>
      {/if}
      {#each active.records.filter((r) => r.wave === active!.wave - 1) as r}
        <button class="ticketRow plain full" onclick={() => replay(r)}>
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
        <div class="eyebrow cash">{shiftName(review)} shift · {review.income ? 'paid' : 'no payout'}</div>
        <b class="cash mono">{money(review.income - review.cost)} net</b>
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
              : 'Repeat shift complete'
            : 'Needs fixes · 4★ to deliver'}
        </b>
      </div>
      <div class="earnings">
        <div class="row between"><span>Paid at close</span><b>+{money(review.income)}</b></div>
        {#if review.bonus}<small>Includes {money(review.bonus)} for the update.</small>{/if}
        {#if review.cost}<div class="row between">
            <span>Cloud rental · ended</span><b>{money(-review.cost)}</b>
          </div>{/if}
        <div class="row between lifetime">
          <span>Regular · {money(app.regularNet)}</span><span>Rush · {money(app.rushNet)}</span>
        </div>
        <div class="row between">
          <b>All shifts here</b><b class="cash">
            {money(app.regularNet + app.rushNet)} net
          </b>
        </div>
      </div>
      <small>
        {review.served} automatic · {review.assisted} rescued · {review.count -
          review.served -
          review.assisted} missed
      </small>
      <div class="result" class:missed={!delivered}>{review.comment}</div>
      {#if delivered}
        {#if app.license}
          <small>
            Ongoing · {hostLabel(app.license.host)} · v{app.license.policy.revision}. {hasNewRelease(app)
              ? 'Your latest code is ready to publish.'
              : 'This shift left your plan unchanged.'}
          </small>
        {:else}
          <small>Choose a host to earn at midnight. Your shift pay is already in your balance.</small>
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
          Plan paid rush · up to {money(forecast(shop, true, review.policy.revision).fee)}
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
        <small>Fix the draft or increase capacity. You keep the pay from this attempt.</small>
      {/if}
      <button
        class="link"
        onclick={() => {
          busy = false
          showReview = false
        }}
      >
        Plan another regular shift <ChevronRight size={14} />
      </button>
    {:else}
      <div class="eyebrow accent">
        {app.updating ? 'Paid update' : busy ? 'Paid rush shift' : 'Paid regular shift'}
      </div>
      <div class="row between">
        <h3><Clock3 /> {duration(plan.waves.length * interval)}</h3>
        <b class="cash">Up to {money(plan.fee + extra)}</b>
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
          <button class:chosen={busy} onclick={() => (busy = true)}>Rush · 2× pay</button>
        </div>
      {/if}
      <small>
        Paid when the shift ends. {app.updating
          ? '4★ delivers v' +
            policy.revision +
            ' and adds ' +
            money(extra) +
            ' once. Your live plan stays unchanged.'
          : app.accepted
            ? 'Extra income. This won’t change your hosting plan.'
            : '4★ delivers the app. Choose ongoing hosting afterward.'}
      </small>
      {#if busy}
        <small class="gold">
          Twice the traffic and potential pay. {isService(shop)
            ? 'Check how many requests you can handle at once.'
            : 'Some orders cost $' +
              venue.premium +
              ' each instead of $' +
              venue.price +
              '. Use the price on each order.'}
        </small>
      {:else if guidance}
        <small>
          Six groups use your latest code. A correct response earns full credit. Mistakes lower pay. Fix code
          errors and earn 4★ to deliver.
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
        {busy ? 'Start paid rush' : 'Start paid shift'}{host.cost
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
