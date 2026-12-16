<script lang="ts">
  import { game } from '../session.svelte'
  import { terms, rateTerms } from '../game/expansion'
  import { venues, forecast, hostLabel, type Shop } from '../game/studio'
  import { extraDemand } from '../game/community'
  import { money } from '../game/content'
  import { ArrowRight, GitPullRequest } from '@lucide/svelte'
  let { shop }: { shop: Shop } = $props()
  let app = $derived(game.world.studio.apps[shop])
  let req = $derived(app.offer!)
  let live = $derived(app.license)
  let plan = $derived(forecast(shop, false, req.policy.revision))
</script>

<div class="returnJob">
  <div class="row wrap between">
    <b class="row accent"><GitPullRequest size={17} />{venues[shop].name} · {req.title}</b>
    <span class="cash">+{money(req.bonus)} on delivery</span>
  </div>
  <p>{venues[shop].owner} · “{req.reason}”</p>
  {#if app.policy.rate && req.policy.rate !== app.policy.rate}<small>
      Replaces · {rateTerms(app.policy)}
    </small>{/if}
  <p><strong>v{req.policy.revision}</strong> · {terms(req.policy)}</p>
  {#if live}
    {@const demand =
      forecast(shop, true, req.policy.revision).peak +
      (shop === 'inbox' ? game.world.studio.audience.shops - 1 : extraDemand(game.world, shop))}
    <small class:gold={live.host !== 'cloud' && demand > live.lanes}>
      {hostLabel(live.host)} · live v{live.policy.revision} · {live.host === 'cloud'
        ? 'scales automatically'
        : live.lanes + ' slots'}
      · v{req.policy.revision} needs {demand} at once on market day
    </small>
  {/if}
  <div class="row wrap between offerActions">
    <small class="grow">
      Day {req.date} · {plan.total} requests · peak {plan.peak} · one-time fee
    </small>
    {#if !app.otherDraft}
      <button
        class="plain muted"
        title="Decline this request. Your hosting agreement stays in place."
        onclick={() => game.send({ type: 'passJob', shop })}
      >
        Pass
      </button>
    {/if}
    <button
      disabled={!!game.world.studio.active || !!game.world.freight.active || !!game.world.dispatch.active}
      onclick={() => {
        if (app.updating || game.send({ type: 'updateJob', shop }).ok) game.open(shop, 'practice')
      }}
    >
      {app.otherDraft ? 'Resume update' : 'Open update'}
      <ArrowRight size={14} />
    </button>
  </div>
</div>

<style>
  .returnJob {
    padding: 16px 0;
    border-top: 1px solid var(--line);
  }
  .offerActions {
    margin-top: 10px;
  }
  .returnJob p {
    margin: 6px 0 10px;
    font-size: 14px;
  }
  .returnJob small {
    flex-basis: 200px;
  }
</style>
