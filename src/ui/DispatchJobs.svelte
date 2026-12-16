<script lang="ts">
  import { ArrowRight, Navigation } from '@lucide/svelte'
  import { game } from '../session.svelte'
  import { dispatchIds, dispatchScenarios } from '../game/dispatch'
  import { dispatchBonuses, dispatchQuote } from '../game/dispatchCareer'
  import { money } from '../game/content'
  import Badge from './Badge.svelte'
  const w = $derived(game.world)
  const active = $derived(w.dispatch.active)
</script>

<section>
  <div class="sectionTitle row wrap dispatchTitle">
    <h2><Navigation />Riverside Delivery Dispatch</h2>
    <span class="eyebrow cash">Courier fleet routing</span>
  </div>
  {#each dispatchIds as id, i}
    {@const state = w.dispatch.routes[id]}
    {@const q = dispatchQuote(w, id, w.dev, [])}
    {@const spec = dispatchScenarios[id]}
    <div class="line row wrap">
      <Badge {id} />
      <div class="grow">
        <b>{spec.title}</b>
        <small>
          {i === 0 ? 'Van 1 + Batching · Tight pastry deadlines' : 'Heavy 14–20 kg crates · Multi-zone fuel trade-offs'} · {spec.count} orders
        </small>
        <small>{spec.brief}</small>
        {#if state.accepted && state.best && state.best.score.stars >= 4}<small class="gold">
            {state.best.score.stars}★ · Best margin {money(state.best.score.profit)} · {state.live ? 'Live' : 'Ready to publish'}
          </small>{/if}
      </div>
      <div>
        {#if q.fee}<b class="cash">{q.name} · {money(q.fee)}</b>{/if}
        {#if !state.bonusPaid}<small>+{money(dispatchBonuses[id])} for efficiency</small>{/if}
      </div>
      <button
        disabled={!!w.studio.active || !!w.freight.active || (!!active && active.shop !== id)}
        onclick={() => game.open(id, 'practice')}
      >
        {active?.shop === id ? 'Resume dispatch' : state.accepted ? 'Optimize' : 'Open route'}<ArrowRight size={15} />
      </button>
    </div>
  {/each}
</section>

<style>
  .dispatchTitle {
    background: linear-gradient(105deg, #1b2d2d, #19222d 78%, transparent);
  }
  .line {
    gap: 12px 18px;
  }
  .line .grow {
    flex-basis: 210px;
  }
  .eyebrow {
    letter-spacing: 0.06em;
  }
  @media (max-width: 600px) {
    .line button {
      margin-left: auto;
    }
  }
</style>
