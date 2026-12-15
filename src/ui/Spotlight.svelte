<script lang="ts">
  import { game } from '../session.svelte'
  import { venues, projection } from '../game/studio'
  import { money } from '../game/content'
  import { Radio, ArrowRight } from '@lucide/svelte'
  let event = $derived(game.world.studio.spotlight)
  let { manage }: { manage?: () => void } = $props()
</script>

{#if event}
  {@const app = game.world.studio.apps[event.shop]}
  {@const l = app.license}
  {@const plan = projection(
    game.world,
    event.shop,
    l?.host ?? 'client',
    l?.lanes ?? 0,
    event.due,
    l?.policy.revision ?? 1,
  )}
  <section class="pad special">
    <div class="row between wrap">
      <div class="eyebrow gold"><Radio />Tonight · {event.title}</div>
      <b class="cash">{money(event.bonus)} bonus</b>
    </div>
    <h3>{venues[event.shop].name} · {venues[event.shop].title}</h3>
    <p>
      {event.maintenance
        ? event.covered
          ? 'An agent prepared a backup for group 3.'
          : 'Group 3 needs a backup route. Assign an agent in Operations.'
        : 'Triple traffic at midnight.'} Host it yourself or manage cloud and serve 95% of {plan.total} requests
      to earn the bonus. {l && l.host !== 'client'
        ? plan.bonus
          ? 'Your plan is ready.'
          : 'Your plan covers only ' + plan.correct + '.'
        : 'The client can handle it without you.'}
    </p>
    <button class="link" onclick={() => (manage ? manage() : game.go('Operations'))}>
      {manage ? 'Compare plans' : 'View in Operations'}
      <ArrowRight size={14} />
    </button>
  </section>
{/if}

<style>
  .special {
    background: linear-gradient(115deg, #322a29, #22222b);
    border-color: #534030;
  }
  .special h3 {
    margin: 9px 0 2px;
  }
  .special p {
    font-size: 14px;
    margin: 5px 0;
  }
</style>
