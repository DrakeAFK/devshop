<script lang="ts">
  import { untrack } from 'svelte'
  import {
    Blocks,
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
  } from '@lucide/svelte'
  import { game } from '../../session.svelte'
  import { Editor, labels, notes } from './editor.svelte'
  import { flatten, type Trigger, type Op, type Program } from '../../game/blocks'
  import { eventName, isService } from '../../game/services'
  import { shops, venues, newStudio, unlocked, type Shop } from '../../game/studio'
  import { terms, workingPolicy, rateTerms } from '../../game/expansion'
  import { money } from '../../game/content'
  import BlockStack from './BlockStack.svelte'
  import Playback from './Playback.svelte'
  import Register from './Register.svelte'
  import './studio.css'
  let { shop }: { shop: Shop } = $props()
  const editor = new Editor(untrack(() => shop))
  const icons = {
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
  if (untrack(() => app.updating && policy.rate === 'restock' && app.policy.rate !== 'restock'))
    editor.event('return')
  let canvas = $state<HTMLDivElement>()
  const scripts: Trigger[] = ['order', 'return']
  $effect(() => {
    if (editor.current) canvas?.scrollTo(0, 0)
  })
  let venue = $derived(venues[shop])
  let reuse = $derived(({ C04: 'C01', C05: 'C04', theater: 'C01' } as Partial<Record<Shop, Shop>>)[shop])
  let base = $derived(reuse ? studio.apps[reuse].accepted : undefined)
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
    if (game.send({ type: 'storeBlocks', shop, name, blocks: chosen }).ok) {
      name = ''
      source = 0
    }
  }
  function replace(program: Program) {
    editor.write(eventName(shop, 'return') ? program : { order: program.order, return: [] })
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
<div class="studio">
  <div class="studioHead row wrap">
    <h1>Studio</h1>
    <div class="shopChooser row">
      <select
        aria-label="Current project"
        value={shop}
        disabled={!!studio.active}
        onchange={(e) => game.open(e.currentTarget.value as Shop)}
      >
        {#each shops.filter((s) => unlocked(game.world, s)) as s}
          <option value={s}>
            {venues[s].title}{studio.apps[s].best ? ' · ' + studio.apps[s].best + '★' : ''}
          </option>
        {/each}
      </select>
      <button class="plain" onclick={() => game.go('Jobs')}><BriefcaseBusiness size={15} />All jobs</button>
    </div>
    <div class="grow"></div>
    {#if studio.reviews.length}
      <button class="link" onclick={() => game.go('Operations')}>
        Daily income <ChevronRight size={14} />
      </button>
    {/if}
    <button class="plain muted" onclick={() => (guide = !guide)}><CircleHelp size={16} />How to play</button>
  </div>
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
      {:else if policy.revision === 1}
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
  {#if guide}
    <section class="pad helpSheet">
      <button class="plain" aria-label="Close guide" onclick={() => (guide = false)}><X /></button>
      <h3>Build, practice and get paid</h3>
      <p>
        Each request starts at the gold event. Change a value on a block, drag it by the grip, or tap the grip
        and a gap. Tap the plus on any block to insert above it, then choose a block. Use Undo to experiment.
      </p>
      {#if isService(shop)}
        <p>
          Switch between the quote and inbox scripts above your blocks. Conditions use 1 for yes and 0 for no.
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
        Four stars deliver the app. Both regular and rush shifts pay when they end. A cloud rental lasts one
        shift. Use Hosting for a separate, ongoing plan. Every third midnight brings double traffic to running
        apps. Busy clients can request updates in Jobs, even when they handle hosting.
      </p>
    </section>
  {/if}
  <div class="studioGrid">
    <section class="paletteBox">
      <h3><Blocks />Blocks</h3>
      <div class="blockChoices">
        {#each editor.choices as op, i}
          {@const Icon = icons[op]}
          {#if [0, 2, 3].includes(i) || op === 'reply'}<div class="eyebrow">
              {i === 0
                ? 'Control'
                : i === 2
                  ? 'Variables'
                  : i === 3
                    ? isService(shop)
                      ? 'App actions'
                      : 'Payments'
                    : 'Output'}
            </div>{/if}
          <button
            class={'piece op-' + op}
            draggable="true"
            title={notes[op]}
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
        <h3>{eventName(shop, 'return') ? 'Scripts' : 'Script'}</h3>
        <button class="plain" title="Save or reuse blocks" onclick={toggleLibrary}>
          <Library />Library
        </button>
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
          onclick={() => editor.write({ ...editor.draft, [editor.current]: [] })}
        >
          <Trash2 size={16} />
        </button>
      </div>
      {#if eventName(shop, 'return')}
        <div class="scriptTabs" role="group" aria-label="Required scripts">
          {#each scripts as key, i}
            {@const count = flatten(editor.draft[key]).length}
            <button
              aria-pressed={editor.current === key}
              onclick={() => {
                library = false
                editor.event(key)
              }}
            >
              <span>{i + 1}</span>
              <b>{eventName(shop, key)}</b>
              <small class:gold={!count}>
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
            <option value={0}>When {eventName(shop, editor.current)} · whole stack</option>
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
                      {venues[m.shop].title} · {flatten(m.blocks).length} blocks {matches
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
          <small>Replaces both events. Undo restores your changes.</small>
          {#each shops.filter((k) => isService(k) === isService(shop)) as k}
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
        </div>
      {/if}
      <div bind:this={canvas} class="program" class:placing={editor.moving !== null}>
        <div class="stackBody">
          <div class="hat">
            <Zap size={16} fill="currentColor" /> When
            {eventName(shop, editor.current)}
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
            onclick={() => document.querySelector('.register')?.scrollIntoView({ block: 'start' })}
          >
            {studio.active ? 'See live shift' : 'Try your code'} ↓
          </button>
          {#if !editor.trace.length}
            <span class="grow"></span>
            Drag the grip or tap a gap.
          {/if}
        {/if}
      </div>
    </section>
    <Register {editor} {shop} />
  </div>
</div>
