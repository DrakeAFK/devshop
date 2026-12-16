<script lang="ts">
  import { onMount } from 'svelte'
  import {
    Monitor,
    Blocks,
    BriefcaseBusiness,
    Activity,
    Store,
    BookOpen,
    ChartNoAxesColumnIncreasing,
    Settings2,
    Bell,
    Star,
    Wallet,
    Sun,
    Moon,
    Pause,
    StepForward,
    CheckCheck,
    X,
    Download,
    Upload,
    Save,
    RotateCcw,
    ArrowRight,
    Volume2,
    VolumeX,
  } from '@lucide/svelte'
  import { audio } from './audio.svelte'
  import { day, time, money, stamp, duration, isRaining, keys, devices } from './game/content'
  import { isDispatch } from './game/dispatch'
  import { nextEvent } from './game/world'
  import { workingPolicy } from './game/expansion'
  import { usage } from './game/systems'
  import { game, type View } from './session.svelte'
  import Home from './ui/Home.svelte'
  import Jobs from './ui/Jobs.svelte'

  import Operations from './ui/Operations.svelte'
  import Career from './ui/Career.svelte'
  const links = {
    Workspace: Monitor,
    Studio: Blocks,
    Jobs: BriefcaseBusiness,

    Operations: Activity,
    Market: Store,
    Ledger: BookOpen,
    Skills: ChartNoAxesColumnIncreasing,
  }
  let w = $derived(game.world)
  let alerts = $derived(
    Object.values(w.studio.apps).filter((app) => app.offer && !app.otherDraft).length + w.rival.bids.length,
  )
  let visible = $state(!document.hidden)
  let companyInput = $state('')
  let panel = $state<HTMLDialogElement>()
  let upload = $state<HTMLInputElement>()
  $effect(() => {
    if (game.drawer) {
      companyInput = w.company
      panel?.showModal()
    } else panel?.close()
  })
  $effect(() => {
    const slots = keys(devices).reduce((sum, d) => sum + (w.owned.includes(d) ? usage(w, d).slots : 0), 0)
    audio.syncAmbience(isRaining(w.minute, w.seed), slots, game.loaded && visible && !game.drawer)
  })
  onMount(() => {
    void game.init()
    // Advance a moving line one cell at a time. The world owns all timing
    // and billing. A normal shift retains its one-second group scheduler.
    let phase = 0
    const tick = setInterval(() => {
      phase = (phase + 1) % 16
      if (w.speed && !game.drawer && !document.hidden) {
        if (w.freight.active || w.dispatch.active) {
          if (phase % (16 / w.speed) === 0) game.send({ type: 'advance', minutes: 1 })
          return
        }
        if (phase !== 0) return
        const shift = w.studio.active
        const untilGroup = shift ? shift.next - w.minute : w.speed
        const errors = shift?.records.some((r) => r.status === 'missed')
        game.send({ type: 'advance', minutes: Math.min(w.speed, untilGroup) })
        if (shift && w.studio.active && !errors && shift.records.some((r) => r.status === 'missed')) {
          game.send({ type: 'speed', speed: 0 })
          game.tell('First missed request. Clock paused. Tap the request to replay it.', true)
        }
      }
    }, 1000 / 16)
    return () => clearInterval(tick)
  })
</script>

<svelte:document onvisibilitychange={() => (visible = !document.hidden)} />
<svelte:window onpointerdown={() => audio.unlock()} onkeydown={() => audio.unlock()} />

{#if game.loaded}
  <header>
    <button class="brand plain" aria-label="devshop home" onclick={() => game.go('Workspace')}>
      <img src="/devshop.svg" width="29" height="29" alt="" />
      <span>devshop</span>
    </button>
    <div class="clock row">
      {#if w.minute % 1440 >= 1140 || w.minute % 1440 < 360}<Moon color="#b7b9e4" size={24} />{:else}<Sun
          class="gold"
          size={25}
          fill="currentColor"
        />{/if}
      <b>Day {day(w.minute)}</b> <span class="mono">{time(w.minute)}</span>
    </div>
    <div class="transport row">
      <div class="play row">
        {#each [0, 1, 4, 16] as const as speed}
          <button
            class:chosen={w.speed === speed}
            aria-pressed={w.speed === speed}
            aria-label={speed ? speed + '× speed' : 'Pause'}
            title={speed ? speed + '×' : 'Pause'}
            onclick={() => game.send({ type: 'speed', speed })}
          >
            {#if speed}{speed}×{:else}<Pause size={15} fill="currentColor" />{/if}
          </button>
        {/each}
      </div>
      <button class="quiet jump" onclick={() => game.send({ type: 'advance', minutes: 60 })}>+1h</button>
      <button
        class="quiet jump"
        title={'Advance ' + duration(nextEvent(w) - w.minute)}
        onclick={() => game.send({ type: 'advance', minutes: 'next' })}
      >
        <StepForward size={15} /> Next event
      </button>
    </div>
    <div class="grow"></div>
    <button class="plain balance" onclick={() => game.go('Ledger')} title="Cash">
      <Wallet size={18} /><b class:danger={w.cash < 0} class="mono">{money(w.cash)}</b>
    </button>
    <button class="plain reputation" onclick={() => game.go('Skills')} title="Reputation">
      <Star size={18} class="gold" fill="currentColor" />{w.rep} <span>Rep</span>
    </button>
    <div class="separator"></div>
    <button
      class="plain muted"
      aria-label={audio.enabled ? 'Mute audio' : 'Enable workshop audio'}
      title={audio.enabled ? 'Workshop audio: ON' : 'Workshop audio: OFF'}
      onclick={() => audio.toggle()}
    >
      {#if audio.enabled}<Volume2 size={18} />{:else}<VolumeX size={18} />{/if}
    </button>
    <button class="plain muted saved" onclick={() => (game.drawer = 'settings')}>
      <CheckCheck size={17} />{game.status}
    </button>
    <button class="plain bell" aria-label="Notifications" onclick={() => (game.drawer = 'notices')}>
      <Bell size={20} />{#if alerts}<i></i>{/if}
    </button>
  </header>
  <div class="shell">
    <nav>
      {#each Object.entries(links) as [name, Icon]}
        <button
          aria-current={game.view === name ? 'page' : undefined}
          class:current={game.view === name}
          onclick={() => game.go(name as View)}
        >
          <Icon size={22} strokeWidth={1.8} />{name}
          {#if (name === 'Studio' && (w.studio.active || w.freight.active || w.dispatch.active)) || (name === 'Jobs' && alerts)}<i
            ></i>{/if}
        </button>
      {/each}
      <div class="grow"></div>
      <button onclick={() => (game.drawer = 'settings')}><Settings2 size={21} />Settings</button>
    </nav>
    <main class:bench={game.view === 'Studio'}>
      {#if game.view === 'Workspace'}<Home />
      {:else if game.view === 'Studio'}
        {#await import('./ui/studio/Studio.svelte')}
          <p role="status">Opening Studio…</p>
        {:then module}
          {#key game.world.seed + game.target + (game.target === 'ops' || isDispatch(game.target) ? 0 : workingPolicy(w.studio.apps[game.shop]).revision)}
            <module.default target={game.target} />
          {/key}
        {:catch}
          <p role="alert">Studio couldn’t load. Reopen Studio or reload to try again.</p>
        {/await}
      {:else if game.view === 'Jobs'}<Jobs />
      {:else if game.view === 'Operations'}<Operations />
      {:else}<Career />{/if}
    </main>
  </div>
  {#if game.toast && !game.drawer}<div class="toast" class:error={game.error} role="status">
      {game.toast}
    </div>{/if}
  <dialog bind:this={panel} onclose={() => (game.drawer = null)}>
    <div class="row between">
      <h2>{game.drawer === 'settings' ? 'Game settings' : 'Notifications'}</h2>
      <button aria-label="Close" class="plain" onclick={() => (game.drawer = null)}><X size={19} /></button>
    </div>
    {#if game.drawer === 'settings'}
      <p>
        Autosaved on this device. Time pauses when you leave. Export a copy before switching devices or sites.
      </p>
      <form
        class="row"
        onsubmit={(e) => {
          e.preventDefault()
          game.send({ type: 'renameCompany', name: companyInput })
        }}
      >
        <input aria-label="Company name" maxlength="32" bind:value={companyInput} />
        <button type="submit">Rename</button>
      </form>
      <div class="stack">
        <button onclick={() => audio.toggle()}>
          {#if audio.enabled}<Volume2 size={16} />Audio ON (rain, train, server hum & clicks){:else}<VolumeX size={16} />Audio OFF{/if}
        </button>
        <button onclick={() => game.save()}><Save />Save now · {game.status}</button>
        <button onclick={() => game.export()}><Download />Export save</button>
        <button onclick={() => upload?.click()}><Upload />Import save</button>
        <input
          type="file"
          hidden
          accept=".json"
          bind:this={upload}
          onchange={async () => {
            if (!upload) return
            const file = upload.files?.[0]
            if (file) game.replace(await file.text())
            upload.value = ''
          }}
        />
        {#if w.tutorial}<button onclick={() => game.send({ type: 'skip' })}>Hide beginner tips</button>{/if}
        <button class="danger" onclick={() => game.replace()}><RotateCcw />New game</button>
        {#if game.toast && game.error}<p class="danger">{game.toast}</p>{/if}
      </div>
    {:else}
      {#if alerts}<button class="primary" onclick={() => game.go('Jobs')}>
          View new work · {alerts}
          <ArrowRight />
        </button>{/if}
      {#each w.notices as n}<div class="line">
          <span class="meta">{stamp(n.at)}</span>
          <div class:danger={n.type === 'alert'}>{n.message}</div>
        </div>{/each}
    {/if}
  </dialog>
{/if}
