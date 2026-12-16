<script lang="ts">
  import { untrack } from 'svelte'
  import {
    Blocks,
    Route,
    Library,
    Undo2,
    Redo2,
    Trash2,
    MousePointer2,
    GitBranch,
    Repeat2,
    Calculator,
    Banknote,
    ReceiptText,
    MessageCircle,
    Eye,
    Zap,
    ChevronRight,
    Save,
    Mail,
    Database,
    Monitor,
    BriefcaseBusiness,
    X,
    CircleHelp,
    Navigation,
    Activity,
    Sparkles,
    Bot,
  } from '@lucide/svelte'
  import { game, type StudioTarget } from '../../session.svelte'
  import { Editor, labels, notes } from './editor.svelte'
  import {
    dispatchRoutes,
    opsActions,
    flatten,
    type Op,
    type Program,
    type ProgramSection,
  } from '../../game/blocks'
  import { dispatchIds, dispatchScenarios, dispatchStarter, isDispatch } from '../../game/dispatch'
  import { defaultOpsProgram } from '../../game/ops'
  import { eventName, isService } from '../../game/services'
  import { shops, venues, newStudio, unlocked, type Shop } from '../../game/studio'
  import { terms, workingPolicy, rateTerms } from '../../game/expansion'
  import { money } from '../../game/content'
  import BlockStack from './BlockStack.svelte'
  import Playback from './Playback.svelte'
  import Register from './Register.svelte'
  import { isWarehouse } from '../../game/warehouseCatalog'
  import { scenarios } from '../../game/warehouse'
  import Warehouse from './Warehouse.svelte'
  import Dispatch from './Dispatch.svelte'
  import OpsPanel from './OpsPanel.svelte'
  import './studio.css'
  import './warehouse.css'
  let { target }: { target: StudioTarget } = $props()
  const isOps = $derived(target === 'ops')
  const disp = $derived(isDispatch(target) ? dispatchScenarios[target] : undefined)
  const dock = $derived(isWarehouse(target) ? scenarios[target] : undefined)
  const visualPane = $derived(!!dock || !!disp)
  const shop = $derived<Shop>(target === 'ops' || isDispatch(target) ? 'C01' : target)
  const award = $derived(game.world.rival.awarded.find((a) => a.target === target))
  const editor = new Editor(untrack(() => target))
  const icons = {
    route: Route,
    dispatch: Navigation,
    ops: Activity,
    call: Sparkles,
    save: Database,
    show: Monitor,
    mail: Mail,
    if: GitBranch,
    repeat: Repeat2,
    math: Calculator,
    charge: Banknote,
    refund: ReceiptText,
    reply: MessageCircle,
    log: Eye,
  }
  let studio = $derived(game.world.studio)
  let app = $derived(studio.apps[shop])
  let policy = $derived(workingPolicy(app))
  if (untrack(() => !isOps && !disp && app.updating && policy.rate === 'restock' && app.policy.rate !== 'restock'))
    editor.event('return')
  let canvas = $state<HTMLDivElement>()
  const sectionLabel = (key: ProgramSection) => {
    if (key === 'fn') return visualPane ? 'Helper' : 'Helper · optional'
    if (isOps) return key === 'order' ? 'Midnight Ops runs' : undefined
    if (disp) return key === 'order' ? 'Order' : 'Timer'
    if (dock && key === 'return') return 'Timer'
    return eventName(shop, key)
  }
  let showHelper = $state(false)
  const helperVisible = $derived(
    showHelper || !!editor.draft.fn?.length || editor.current === 'fn' || !game.world.intro || isOps || !!disp || !!dock,
  )
  const sections = $derived<ProgramSection[]>(
    [
      'order' as const,
      ...(sectionLabel('return') ? (['return'] as const) : []),
      ...(helperVisible ? (['fn'] as const) : []),
    ],
  )
  $effect(() => {
    if (editor.current) canvas?.scrollTo(0, 0)
  })
  let venue = $derived(venues[shop])
  let reuse = $derived(({ C04: 'C01', C05: 'C04', theater: 'C01' } as Partial<Record<Shop, Shop>>)[shop])
  let base = $derived(!isOps && !disp && reuse ? studio.apps[reuse].accepted : undefined)
  let help = $state<Op | null>(null)
  let library = $state(false)
  let guide = $state(false)
  let name = $state('')
  let source = $state(0)
  let blocks = $derived(flatten(editor.blocks))
  let chosen = $derived(source ? blocks.filter((b) => b.id === source) : editor.blocks)
  function toggleLibrary() {
    source = editor.moving ?? 0
    editor.moving = null
    library = !library
  }
  function saveStack() {
    if (game.send({ type: 'storeBlocks', shop: target, name, blocks: chosen }).ok) {
      name = ''
      source = 0
    }
  }
  function replace(program: Program) {
    editor.write(
      sectionLabel('return') ? program : { order: program.order, return: [], ...(program.fn ? { fn: program.fn } : {}) },
    )
    editor.event('order')
    library = false
  }
  function keyboard(e: KeyboardEvent) {
    if (e.key === 'Escape') {
      editor.reset()
      library = false
      guide = false
    }
    if ((e.metaKey || e.ctrlKey) && e.key.toLowerCase() === 'z' && !(e.target instanceof HTMLInputElement)) {
      e.preventDefault()
      editor.undo(!e.shiftKey)
    }
  }
</script>

<svelte:window onkeydown={keyboard} />
<div
  class="studio"
  class:dockStudio={visualPane}
  class:lineOnly={editor.expanded}
  class:programPane={editor.pane === 'program'}
>
  <div class="studioHead row wrap">
    <h1>Studio</h1>
    <div class="shopChooser row">
      <select
        aria-label="Current project"
        value={target}
        disabled={!!studio.active || !!game.world.freight.active || !!game.world.dispatch.active}
        onchange={(e) => game.open(e.currentTarget.value as StudioTarget)}
      >
        {#each shops.filter((s) => unlocked(game.world, s)) as s}
          <option value={s}>
            {venues[s].title}{studio.apps[s].best ? ' · ' + studio.apps[s].best + '★' : ''}
          </option>
        {/each}
        {#each dispatchIds as id}
          <option value={id}>
            {dispatchScenarios[id].title}{game.world.dispatch.routes[id].bestStars ? ' · ' + game.world.dispatch.routes[id].bestStars + '★' : ''}
          </option>
        {/each}
        <option value="ops">Internal Tools · Company Ops</option>
      </select>
      <button class="plain" onclick={() => game.go('Jobs')}><BriefcaseBusiness size={15} />All jobs</button>
    </div>
    <div class="grow"></div>
    {#if studio.reviews.length || game.world.freight.last || game.world.dispatch.last}
      <button class="link" onclick={() => game.go('Operations')}>
        Daily income <ChevronRight size={14} />
      </button>
    {/if}
    <button class="plain muted" onclick={() => (guide = !guide)}><CircleHelp size={16} />How to play</button>
  </div>
  {#if isOps}
    <div class="shopBrief dockBrief">
      <b>Internal Tools ·</b>
      Automate your studio at midnight using live financial & hosting sensors. Everything remains optional.
    </div>
  {:else if disp}
    <div class="shopBrief dockBrief">
      <b>Delivery Dispatch ·</b>
      {disp.terms} <strong>{disp.goal}</strong>
    </div>
  {:else if dock}
    <div class="shopBrief dockBrief">
      <b>North Dock Logistics ·</b>
      {dock.terms} <strong>{dock.goal}</strong>
    </div>
  {:else}
    <div class="shopBrief">
      <div class="row wrap">
        <b>
          {venue.name}{app.updating ? ' · ' + app.offer!.title : app.accepted ? ' · v' + policy.revision : ''}
        </b>
        {#if app.updating}
          <span class="cash">v{policy.revision} · +{money(app.offer!.bonus)} on delivery</span>
          {#if !studio.active}
            <button
              class="link"
              onclick={() => {
                game.entry = 'practice'
                game.send({ type: 'updateJob', shop })
              }}
            >
              Save & return to v{app.policy.revision}
            </button>
          {/if}
        {:else if policy.revision === 1 && !app.accepted}
          <span class="muted">{venue.owner} · “{venue.note}”</span>
        {/if}
      </div>
      {#if app.updating && app.policy.rate && app.policy.rate !== policy.rate}
        <small>Remove the old rule · {rateTerms(app.policy)}</small>
      {:else if app.updating && app.policy.limit && !policy.limit}
        <small>Remove the {app.policy.limit} unit limit.</small>
      {/if}
      {#if policy.revision > 1}
        <div><b>{app.updating ? 'New terms' : 'Current terms'}</b> · {terms(policy)}</div>
        <small>
          {policy.rate === 'restock'
            ? venue.terms.replace(' and refund the exact original payment', '')
            : venue.terms}
        </small>
      {:else}<div>{venue.terms}</div>{/if}
      {#if app.offer && !app.updating && !studio.active}
        <button
          class="link"
          onclick={() => {
            game.entry = 'practice'
            game.send({ type: 'updateJob', shop })
          }}
        >
          {app.otherDraft ? 'Resume update' : 'Update requested'} · {app.offer.title} · +{money(
            app.offer.bonus,
          )}
          <ChevronRight size={14} />
        </button>
      {/if}
    </div>
  {/if}
  {#if award}
    <small class="gold">{award.client} · Earn {money(award.payout)} for a 4★ shift through Day {award.dueDay}. A retest qualifies even with a $0 base fee.</small>
  {/if}
  {#if guide}
    <section class="pad helpSheet">
      <button class="plain" aria-label="Close guide" onclick={() => (guide = false)}><X /></button>
      {#if isOps}
        <h3>Internal Tools · Company Ops</h3>
        <p>
          Build an automated night script using the exact same block language. Check <b>cash</b>,
          <b>dailyBurn</b>, <b>cloudBill</b>, <b>freeSlots</b>, <b>marketTomorrow</b>, or
          <b>maintenanceDue</b>, then trigger actions like <b>Move cloud apps to own hardware</b> or
          <b>Prepare maintenance backup</b>.
        </p>
        <p>
          Use <b>Dry run (plan)</b> to preview the exact trace and projected cloud delta without touching live
          servers. You can turn Midnight auto on or off anytime.
        </p>
      {:else if disp}
        <h3>Riverside Delivery Dispatch</h3>
        <p>{disp.brief}</p>
        <p>
          Every arriving order runs your script. Use <b>Assign</b> to send it to <b>Van 1 (Fast, 12 kg)</b>,
          <b>Van 2 (Cargo, 28 kg)</b>, <b>Stage / Batch</b> to wait for a combined load, or <b>Bike Courier ($6.50)</b>
          for rush drops up to 16 kg. Your first {disp.courierLimit} bike trips cost $6.50 each. Once
          <b>courierLeft</b> reaches zero, each extra trip costs $22.50. A bike takes six minutes.
        </p>
        <p>
          When a van departs from Depot, it automatically loads compatible staged orders going to the same zone
          (and along the way on Van 2), saving fuel and round-trip time. Use <b>Compare</b> to benchmark against
          Westbridge Dispatch on identical cargo. Held orders retry when a van returns, when the timer fires,
          or every three minutes with a free van and 18 minutes or less remaining. Late deliveries pay half.
          More than eight staged orders jams the depot. Clearing it sends the two oldest by bike or expires
          oversized cargo. Expired orders cost $3 each.
        </p>
      {:else if dock}
        <h3>Sorting at North Dock</h3>
        <p>Nico · “{dock.brief}”</p>
        <p>
          Each box runs the scan script. Use <b>Send</b> to direct it to a bay or hold and retry. The first Send
          ends the script. The return belt brings rejected loads back for another scan. Clear a jam to return the
          blocked box to the line.
        </p>
        <p>
          <b>queueA</b> counts boxes already on A. <b>openA</b> is 1 if A has room and is running. The same
          applies to B and C. <b>attempts</b> counts earlier scans of this box. <b>clock</b> is the current
          minute. <b>timeLeft</b> counts minutes until the deadline. <b>waiting</b> counts other parcels
          waiting upstream. <b>weight</b> is in kg.
        </p>
        <p>
          Use Calculate → New variable for a counter that persists between scans. Memory also persists. Total
          starts at zero each time. The optional timer shares your counters. Tap a package or use Next scan to
          inspect real decisions. Library saves reusable stacks.
        </p>
        <p>
          Practice is free. Compare programs on the same manifest, then take a paid run to certify a release.
          A rental lasts one run. Publishing starts a separate nightly agreement. You can keep experimenting
          while it operates.
        </p>
      {:else}
        <h3>Build, practice and get paid</h3>
        <p>
          Each request starts at the gold event. Change a value on a block, drag it by the grip, or tap the
          grip and a gap. Tap the plus on any block to insert above it, then choose a block. Use Undo to
          experiment.
        </p>
        {#if isService(shop)}
          <p>
            Switch between the quote and inbox scripts above your blocks. Conditions use 1 for yes and 0 for
            no.
            <b>valid</b> means a complete request with an email. <b>staff</b> means signed in.
          </p>
        {:else}
          <p>
            Each order has a quantity and a unit price. Total starts at 0. Stock and memory carry over. On
            returns, paid holds the original payment.
          </p>
        {/if}
        <p>
          A reply ends the script. Practice is free. A paid shift sends six groups through your code. Each
          mistake costs income. Pick any request to replay it. Fix the draft and publish changes for the
          remaining groups.
        </p>
        <p>
          Four stars deliver the app. First delivery, a first rush and support shifts earn fees. Retests use
          time and pay nothing. A cloud rental lasts one shift. Use Hosting for a separate, ongoing plan.
          Every third midnight brings double traffic to running apps. Busy clients can request updates in
          Jobs, even when they handle hosting.
        </p>
      {/if}
    </section>
  {/if}
  {#if visualPane}
    <div class="warehouseTabs">
      <button class:chosen={editor.pane === 'line'} onclick={() => (editor.pane = 'line')}>Live view</button>
      <button class:chosen={editor.pane === 'program'} onclick={() => (editor.pane = 'program')}>
        Program
      </button>
    </div>
  {/if}
  <div class="studioGrid">
    <section class="paletteBox">
      <h3><Blocks />Blocks</h3>
      <div class="blockChoices">
        {#each editor.choices as op, i}
          {@const Icon = icons[op]}
          {#if isOps && (i === 0 || op === 'ops')}<div class="eyebrow">{i === 0 ? 'Logic' : 'Automation'}</div>
            {:else if !isOps && ([0, 2, 3].includes(i) || op === 'reply')}<div class="eyebrow">
              {i === 0
                ? 'Control'
                : i === 2
                  ? 'Variables'
                  : i === 3
                    ? isService(shop) ? 'App actions' : 'Payments'
                    : 'Output'}
            </div>{/if}
          <button
            class={'piece op-' + op}
            draggable="true"
            title={dock && op === 'math' ? 'Set memory or create a named variable.' : notes[op]}
            onmouseenter={() => (help = op)}
            onfocus={() => (help = op)}
            ondragstart={(e) => editor.drag(e, op)}
            ondragend={() => editor.reset()}
            onclick={() => editor.insert(op)}
          >
            <Icon size={15} />{labels[op]}
          </button>
        {/each}
      </div>
      <small>{help ? notes[help] : 'Drag a block to a gap, or click it to add it to the stack.'}</small>
    </section>
    <section class="codeBox">
      <div class="row codeBar">
        <h3>{sections.length > 1 ? 'Scripts' : 'Script'}</h3>
        <button class="plain" title="Save or reuse blocks" onclick={toggleLibrary}>
          <Library />Library
        </button>
        {#if target !== 'ops' && game.world.plans.includes('pro') && !studio.active && !game.world.freight.active && !game.world.dispatch.active}
          <button
            class="plain"
            title="Replace the draft with an editable starting point. Undo restores your code."
            onclick={() => editor.requestDraft()}
          >
            <Bot size={15} />Draft · {game.world.skills.Orchestration >= 40 ? 4 : 6} cr
          </button>
        {/if}
        {#if !helperVisible}
          <button
            class="plain"
            title="Open reusable Helper subroutine (fn)"
            onclick={() => {
              showHelper = true
              editor.event('fn')
            }}
          >
            <Sparkles size={14} />Helper
          </button>
        {/if}
        <div class="grow"></div>
        <button
          class="plain"
          aria-label="Undo"
          title="Undo"
          disabled={!editor.history.length}
          onclick={() => editor.undo()}
        >
          <Undo2 size={16} />
        </button>
        <button
          class="plain"
          aria-label="Redo"
          title="Redo"
          disabled={!editor.future.length}
          onclick={() => editor.undo(false)}
        >
          <Redo2 size={16} />
        </button>
        <button
          class="plain"
          title="Clear current stack"
          aria-label="Clear stack"
          disabled={!editor.blocks.length}
          onclick={() => {
            if (editor.current === 'fn') {
              const next = { ...editor.draft }
              delete next.fn
              editor.write(next)
            } else editor.write({ ...editor.draft, [editor.current]: [] })
          }}
        >
          <Trash2 size={16} />
        </button>
      </div>
      {#if sections.length > 1}
        <div class="scriptTabs" role="group" aria-label="Scripts and helper routine">
          {#each sections as key, i}
            {@const count = flatten(key === 'fn' ? (editor.draft.fn ?? []) : editor.draft[key]).length}
            <button
              aria-pressed={editor.current === key}
              onclick={() => {
                library = false
                editor.event(key)
              }}
            >
              <span>{key === 'fn' ? 'fn' : i + 1}</span>
              <b>{sectionLabel(key)}</b>
              <small class:gold={!count && key !== 'fn'}>
                {count ? count + (count === 1 ? ' block' : ' blocks') : 'Empty'}
              </small>
            </button>
          {/each}
        </div>
      {/if}
      {#if library}
        <div class="library">
          <div class="row between">
            <b>My stacks · {studio.modules.length}/32</b><button
              class="plain"
              aria-label="Close library"
              onclick={() => (library = false)}
            >
              <X size={15} />
            </button>
          </div>

          <small>Save the event or one block with everything inside it.</small>
          <select aria-label="Stack to save" bind:value={source}>
            <option value={0}>When {sectionLabel(editor.current)} · whole stack</option>
            {#each blocks as block, i}
              <option value={block.id}>
                {i + 1} · {labels[block.op]}
                {block.op === 'if'
                  ? block.left + ' ' + block.compare + ' ' + block.right
                  : block.op === 'repeat'
                    ? block.times
                    : block.op === 'math'
                      ? block.target + ' ' + block.operator + ' ' + block.value
                      : block.op === 'reply'
                        ? block.decision
                        : 'mode' in block
                          ? block.mode
                          : block.op === 'route'
                            ? block.route
                            : block.op === 'dispatch'
                              ? dispatchRoutes[block.to]
                              : block.op === 'ops'
                                ? opsActions[block.action]
                                : block.op === 'call'
                                  ? 'helper'
                                  : block.value}
              </option>
            {/each}
          </select>
          <form
            class="row"
            onsubmit={(event) => {
              event.preventDefault()
              saveStack()
            }}
          >
            <input aria-label="Stack name" maxlength="32" placeholder="Name this stack" bind:value={name} />
            <button type="submit" disabled={!chosen.length || !name.trim()}>Save</button>
          </form>
          {#if studio.modules.length}
            <small>
              {editor.cursor
                ? 'Inserts at the selected gap.'
                : 'Appends to this event. Pick a gap first to insert elsewhere.'} Copies are independent.
            </small>
            {#each studio.modules as m (m.name)}
              {@const matches = editor.compatible(m.blocks)}
              <div class="row savedStack">
                <button
                  class="grow"
                  disabled={!matches}
                  onclick={() => {
                    if (editor.reuse(m.blocks)) library = false
                  }}
                >
                  <span>
                    Insert {m.name}<small>
                      {m.shop === 'ops' ? 'Company Ops' : isDispatch(m.shop) ? dispatchScenarios[m.shop].title : venues[m.shop].title} · {flatten(m.blocks).length} blocks {matches
                        ? ''
                        : '· different app type'}
                    </small>
                  </span>
                </button>
                <button
                  class="plain"
                  aria-label={'Delete ' + m.name}
                  onclick={() => {
                    if (confirm('Remove “' + m.name + '” from your library? Existing copies will stay.'))
                      game.send({ type: 'forgetBlocks', shop, name: m.name })
                  }}
                >
                  <Trash2 size={14} />
                </button>
              </div>
            {/each}
          {/if}
          <h3>Whole projects</h3>
          <small>Replaces scripts. Undo restores your changes.</small>
          {#if isOps}
            <button class="full" onclick={() => replace(defaultOpsProgram())}>Restore example Ops script</button>
            <button class="full" onclick={() => replace({ order: [], return: [] })}>Blank Ops script</button>
          {:else if isDispatch(target)}
            {#each dispatchIds as id}
              {@const version = game.world.dispatch.routes[id].accepted}
              {#if version}<button class="full" onclick={() => replace(version)}>
                  {dispatchScenarios[id].title} · last release <ChevronRight size={15} />
                </button>{/if}
            {/each}
            <button class="full" onclick={() => replace(dispatchStarter(target))}>Restore starter</button>
            <button class="full" onclick={() => replace({ order: [], return: [] })}>Blank route</button>
          {:else}
            {#each shops.filter((k) => isService(k) === isService(shop) && isWarehouse(k) === !!dock) as k}
              {@const version = studio.apps[k].accepted}
              {#if version}<button class="full" onclick={() => replace(version)}>
                  {venues[k].title} · last release <ChevronRight size={15} />
                </button>{/if}
            {/each}
            {#if app.archivedDraft}<button
                class="full"
                onclick={() => app.archivedDraft && replace(app.archivedDraft)}
              >
                Restore pre-update draft
              </button>{/if}
            {#if app.license}<button class="full" onclick={() => app.license && replace(app.license.program)}>
                Restore live release
              </button>{/if}
            <button class="full" onclick={() => replace(newStudio().apps[shop].draft)}>Restore starter</button>
            <button class="full" onclick={() => replace({ order: [], return: [] })}>Blank project</button>
          {/if}
        </div>
      {/if}
      <div bind:this={canvas} class="program" class:placing={editor.moving !== null}>
        <div class="stackBody">
          <div class="hat">
            <Zap size={16} fill="currentColor" /> {editor.current === 'fn' ? 'Helper routine' : 'When ' + sectionLabel(editor.current)}
            {#if (dock || disp) && editor.current === 'return'}
              every <select
                aria-label="Timer interval"
                value={editor.draft.interval ?? 10}
                onchange={(e) => editor.write({ ...editor.draft, interval: Number(e.currentTarget.value) })}
              >
                {#each [1, 2, 5, 10, 15, 20, 30, 60] as n}<option value={n}>{n} min</option>{/each}
              </select>
            {/if}
          </div>
          {#if editor.current === 'order' && base && reuse && !app.shifts && JSON.stringify(app.draft) === JSON.stringify(newStudio().apps[shop].draft)}
            <div class="reuse">
              <button
                class="link"
                onclick={() => {
                  if (base) replace(base)
                }}
              >
                <Library size={15} />Reuse {venues[reuse].title}
              </button>
              <small>Copy your earlier code and adapt it here. The original stays live.</small>
            </div>
          {/if}
          <BlockStack {editor} blocks={editor.blocks} />
        </div>
      </div>
      <div class="codeFoot row">
        {#if editor.moving || editor.cursor}
          <MousePointer2 size={14} />{editor.moving
            ? 'Choose a gap to move this stack.'
            : 'Choose a block or open Library.'}
          <button class="plain" onclick={() => editor.reset()}>Cancel</button>
        {:else}
          {#if editor.trace.length}
            <Playback {editor} {canvas} />
          {:else}
            <span class="row"><Save size={14} /> Autosave</span>
          {/if}
          <button
            class="link jumpPane"
            onclick={() =>
              visualPane
                ? (editor.pane = 'line')
                : document.querySelector('.register')?.scrollIntoView({ block: 'start' })}
          >
            {visualPane ? 'Back to view' : studio.active ? 'See live shift' : 'Try your code'}
          </button>
          {#if !editor.trace.length}
            <span class="grow"></span>
            Drag the grip or tap a gap.
          {/if}
        {/if}
      </div>
    </section>
    {#if isOps}<OpsPanel {editor} />
    {:else if isDispatch(target)}<Dispatch {editor} route={target} />
    {:else if isWarehouse(target)}<Warehouse {editor} shop={target} />
    {:else}<Register {editor} {shop} />{/if}
  </div>
</div>
