<script lang="ts">
  import { Play, Power, Activity, ArrowRight, RotateCcw, Zap } from '@lucide/svelte'
  import { defaultOpsProgram, executeCompanyOps, opsSnapshot, type OpsRun } from '../../game/ops'
  import { stamp } from '../../game/content'
  import { game } from '../../session.svelte'
  import type { Editor } from './editor.svelte'

  let { editor }: { editor: Editor } = $props()
  const w = $derived(game.world)
  const snap = $derived(opsSnapshot(w))
  let preview = $state<OpsRun>()
  const last = $derived(preview ?? w.ops.lastRun)
  $effect(() => {
    // A plan only describes the script and company snapshot it was run against.
    void w.ops.program
    void snap
    void w.ops.lastRun
    preview = undefined
  })

  function runOps(action: 'dryRun' | 'runNow') {
    if (action === 'dryRun') preview = executeCompanyOps(w, true)
    else {
      preview = undefined
      game.send({ type: 'ops', action })
    }
    editor.event('order')
    editor.trace = last?.trace ?? []
  }
</script>

<section class="register opsPanel">
  <div class="row between wrap head">
    <div>
      <div class="eyebrow accent"><Activity size={13} /> Internal Tools</div>
      <h2>Company Ops</h2>
    </div>
    <button class:primary={w.ops.enabled} onclick={() => game.send({ type: 'ops', action: 'toggle' })}>
      <Power size={15} />
      {w.ops.enabled ? 'Midnight auto: ON' : 'Midnight auto: OFF'}
    </button>
  </div>
  <p class="intro">
    Runs after midnight billing to plan the following night. Moving a service keeps its installed release.
    Client-hosted apps stay with the client. Dollar sensors use whole dollars.
  </p>

  <div class="sensorsBox">
    <b>Live company sensors</b>
    <div class="sensorGrid mono">
      <span>cash <b>${snap.cash}</b></span>
      <span>dailyBurn <b>${snap.dailyBurn}</b></span>
      <span>cloudBill <b>${snap.cloudBill}</b></span>
      <span>freeSlots <b>{snap.freeSlots}</b></span>
      <span>cloudApps <b>{snap.cloudApps}</b></span>
      <span>missedApps <b>{snap.missedApps}</b></span>
      <span>maintenanceDue <b>{snap.maintenanceDue}</b></span>
      <span>marketTomorrow <b>{snap.marketTomorrow}</b></span>
      <span>proCredits <b>{snap.proCredits}</b></span>
      <span>reviewCredits <b>{snap.reviewCredits}</b></span>
    </div>
  </div>

  <div class="row wrap actions">
    <button class="primary" onclick={() => runOps('dryRun')}>
      <Play size={15} fill="currentColor" /> Dry run (plan)
    </button>
    <button onclick={() => runOps('runNow')}>
      <Zap size={14} /> Apply once now
    </button>
    <button onclick={() => editor.write(defaultOpsProgram())}>
      <RotateCcw size={14} /> Load example
    </button>
    <button class="link" onclick={() => game.go('Operations')}>
      Hosting overview <ArrowRight size={14} />
    </button>
  </div>

  {#if last}
    <div class="lastRun">
      <div class="row between wrap">
        <b>{preview ? 'Preview only' : 'Last applied'} · {stamp(last.at)}</b>
        <span class="meta">
          {last.cycles} ops · cloud ${last.cloudBefore} → ${last.cloudAfter}/night · {w.ops.runs} applied
        </span>
      </div>
      <p class:danger={!!last.error}>{last.error ?? last.summary}</p>
      {#each last.moves ?? [] as move}<small>{move}</small>{/each}
    </div>
  {/if}
</section>

<style>
  .opsPanel {
    display: flex;
    flex-direction: column;
    gap: 14px;
    padding: 16px;
  }
  .intro {
    margin: 0;
    font-size: 13px;
    color: var(--dim);
  }
  .sensorsBox {
    padding: 10px 12px;
    background: #101624;
    border: 1px solid var(--line);
    border-radius: 8px;
  }
  .sensorsBox b {
    display: block;
    font-size: 12px;
    margin-bottom: 6px;
    color: var(--dim);
  }
  .sensorGrid {
    display: grid;
    grid-template-columns: repeat(auto-fit, minmax(156px, 1fr));
    gap: 5px 12px;
    font-size: 12px;
    color: var(--dim);
  }
  .sensorGrid span {
    display: flex;
    justify-content: space-between;
    gap: 6px;
    white-space: nowrap;
  }
  .sensorGrid b {
    margin: 0;
    color: var(--cash);
    display: inline;
  }
  .lastRun {
    padding: 10px 12px;
    background: #131a29;
    border-left: 2px solid var(--accent);
    font-size: 13px;
  }
  .lastRun p {
    margin: 6px 0 0;
  }
</style>
