<script lang="ts">
  import { UserRound, CircuitBoard, ChevronRight } from '@lucide/svelte'
  import { game } from '../session.svelte'
  import { agents, duration } from '../game/content'
  import { slotFree, taskName } from '../game/systems'
  import type { Task } from '../game/types'
  let w = $derived(game.world)
  function open(t: Task) {
    game.send({ type: 'advance', minutes: t.end - w.minute })
  }
</script>

<div class="queue">
  {#each w.tasks as t}
    <button class="line row plain full" onclick={() => open(t)}>
      {#if t.worker === 'me'}<UserRound />{:else}<CircuitBoard />{/if}
      <span class="grow">
        <b>{taskName(t.work)}</b><small>
          {t.worker === 'me' ? 'You' : agents[t.worker].name}
        </small>
      </span>
      <span class="accent">
        {'Finish · ' + duration(t.end - w.minute)}
      </span><ChevronRight size={15} />
    </button>
  {:else}
    <div class="row line">
      <span class="badge"><UserRound size={19} /></span><span class="grow">
        <b>You</b><small>Manual work</small>
      </span><span class="status">Available</span>
    </div>
    {#each w.plans as a}
      <div class="row line">
        <span class="badge violet"><CircuitBoard size={21} /></span><span class="grow">
          <b>{agents[a].name}</b><small>{w.credits[a]} / {agents[a].credits} credits</small>
        </span><span class="status">
          {!slotFree(w, a) ? 'On shift' : w.credits[a] ? 'Available' : 'Resting'}
        </span>
      </div>
    {/each}
  {/each}
</div>
