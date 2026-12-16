<script lang="ts">
  import { CircuitBoard } from '@lucide/svelte'
  import { game } from '../../session.svelte'
  import { testCost } from '../../game/community'
  import { workingPolicy } from '../../game/expansion'
  import { slotFree } from '../../game/systems'
  import type { Receipt, Shop } from '../../game/studio'

  let { shop, replay }: { shop: Shop; replay: (receipt: Receipt) => void } = $props()
  let w = $derived(game.world)
  let app = $derived(w.studio.apps[shop])
  let reviewer = $derived(w.plans.includes('review'))
  let trained = $derived(w.skills.Data >= 40)
  let report = $derived(w.community.test)
  let test = $derived(
    report?.shop === shop &&
      report.shift === app.shifts &&
      report.revision === workingPolicy(app).revision &&
      report.draft === JSON.stringify(app.draft)
      ? report
      : undefined,
  )
</script>

{#if reviewer || trained || test}
  <div class="checkup">
    <div class="row between wrap">
      <b class="row"><CircuitBoard size={14} /> Draft checks</b>
      {#if trained}
        <button class="link" onclick={() => game.send({ type: 'reviewDraft', shop, regularOnly: true })}>
          Regular · free
        </button>
      {/if}
      {#if reviewer}
        <button
          class="link"
          disabled={w.credits.review < testCost || !slotFree(w, 'review')}
          onclick={() => game.send({ type: 'reviewDraft', shop })}
        >
          Reviewer · {testCost} credits
        </button>
      {/if}
    </div>
    {#if test?.problem}
      {@const problem = test.problem}
      <small class="danger">
        {test.regularOnly ? 'Regular' : 'Reviewer'} case {test.checked} · {problem.detail}
      </small>
      <button class="link" onclick={() => replay(problem)}>Replay failure</button>
    {:else if test}
      <small class="cash">
        {test.checked} checks passed · {test.regularOnly ? 'regular only' : 'regular and rush'}.
      </small>
    {:else}
      <small>
        Test at full capacity.{#if reviewer}
          Reviewer includes rush inputs. {w.credits.review} credits left.{/if}
      </small>
    {/if}
  </div>
{/if}

<style>
  .checkup {
    border: 1px solid #464260;
    border-radius: 5px;
    padding: 10px;
    background: #252438;
  }
  .checkup b {
    color: #c9b8ef;
    gap: 4px;
  }
  .checkup small {
    display: block;
    padding-top: 5px;
  }
</style>
