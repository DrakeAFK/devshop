<script lang="ts">
  import { Play, RotateCcw, Mail, Monitor, Check, Database } from '@lucide/svelte'
  import type { Ticket, Counter, Execution } from '../../game/blocks'
  import { eventName, recordLabel, software, type Service } from '../../game/services'
  let {
    shop,
    input = $bindable(),
    till,
    run,
    play,
    reset,
  }: {
    shop: Service
    input: Ticket
    till: Counter
    run?: Execution
    play: () => void
    reset: () => void
  } = $props()
  let fields = $derived(input.request!)
  let read = $derived(input.event === 'return')
  let rows = $derived(till.rows ?? [])
  let output = $derived(run?.shown ?? [])
</script>

<div class="row between">
  <b class="row"><Monitor size={15} />{software[shop].name}</b>
  <button
    class="plain"
    onclick={() => {
      reset()
    }}
  >
    <RotateCcw size={14} /> Reset
  </button>
</div>
{#if read}
  <label>
    Signed in as<select
      value={fields.staff ? 'staff' : 'visitor'}
      onchange={(e) => (fields.staff = e.currentTarget.value === 'staff')}
    >
      <option value="staff">Staff</option><option value="visitor">Visitor</option>
    </select>
  </label>
{:else}
  <div class="row fields">
    <label>
      Request ID<input maxlength="28" bind:value={fields.key} />
    </label>
    <label>Email<input maxlength="64" bind:value={fields.email} /></label>
  </div>
  <label>
    Message<input maxlength="90" bind:value={fields.text} />
  </label>
{/if}
<button
  class="run full"
  onclick={() => {
    play()
  }}
>
  <Play size={13} fill="currentColor" />Try it · {eventName(shop, input.event)}
</button>
{#if run}
  {#each run.sent.slice(0, 3) as destination}
    <small class="row">
      <Mail size={14} />{destination === 'owner' ? software[shop].owner : fields.email} · {fields.text}
    </small>
  {/each}
  {#if output.includes('list')}
    <div class="records">
      <b class="row"><Database size={14} />App output</b>
      {#each run.displayed ?? [] as row}
        <div>
          {recordLabel(row)}
          · {row.email}
        </div>
      {:else}No records{/each}
    </div>
  {/if}
{/if}
{#if rows.length}
  <details>
    <summary>{rows.length} saved in practice</summary>
    {#each rows as row}<small class="row"><Check size={14} />{recordLabel(row)}</small>{/each}
  </details>
{/if}

<style>
  .fields label {
    flex: 1;
    min-width: 0;
  }
  .fields input {
    width: 100%;
  }
  .records {
    background: #151c25;
    font-size: 13px;
    line-height: 1.6;
    padding: 10px;
    border-radius: 6px;
    max-height: 140px;
    overflow: auto;
  }
</style>
