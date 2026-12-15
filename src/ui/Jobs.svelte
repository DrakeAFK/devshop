<script lang="ts">
  import { ArrowRight, Lock, Star, Clock3, BriefcaseBusiness } from '@lucide/svelte'
  import { game } from '../session.svelte'
  import { money, duration, day } from '../game/content'
  import { shops, venues, forecast, interval, gates, unlocked, recommended } from '../game/studio'
  import ReturnJob from './ReturnJob.svelte'
  import Spotlight from './Spotlight.svelte'
  import { updateReady, workingPolicy, updateCount } from '../game/expansion'
  import Badge from './Badge.svelte'
  let w = $derived(game.world)
  let updates = $derived(shops.filter((s) => updateReady(w, s)))
  let relationships = $derived(shops.filter((s) => s !== 'theater' && w.studio.apps[s].license))
  let current = $derived(w.studio.active)
  let next = $derived(recommended(w, w.studio.reviews[0]?.shop))
  let gig = $derived(w.tasks.find((t) => t.work.type === 'gig'))
</script>

<div class="page">
  <div class="title row between wrap">
    <h1>Jobs</h1>
    <span class="muted">
      {shops.filter((s) => w.studio.apps[s].best >= 4).length} delivered · {updateCount(w)} updates
    </span>
  </div>
  {#if current}
    <section class="pad row between wrap">
      <h3>{venues[current.shop].title} · Group {current.wave} of {venues[current.shop].waves.length}</h3>
      <button class="primary" onclick={() => game.open(current!.shop)}>
        Resume shift <ArrowRight size={16} />
      </button>
    </section>
  {:else if !w.studio.reviews.length}
    <p>
      Choose a job to start coding. Practice is free. Run a paid shift and earn four stars to deliver the app.
    </p>
  {/if}
  <Spotlight />
  {#if updates.length}
    <section class="pad">
      <h2>Return visits · {updates.length}</h2>
      <p>
        Start from your delivered blocks. Your previous draft and live service stay safe. Earn 4★ for the
        one-time bonus. Passing leaves the current agreement in place.
      </p>
      {#each updates as s}<ReturnJob shop={s} />{/each}
    </section>
  {:else if relationships.length}
    <section class="pad row wrap between">
      <div class="grow">
        <h3>No new requests today</h3>
        <small>
          Clients can get in touch after a few days of sales, even when they host. You can run a paid rush
          shift while you wait.
        </small>
      </div>
      {#if !current}<button onclick={() => game.send({ type: 'advance', minutes: 'next' })}>
          <Clock3 size={15} />
          {w.tasks.length ? 'Next event' : 'Check Day ' + (day(w.minute) + 1)}
        </button>{/if}
    </section>
  {/if}
  {#each ['Available', 'Delivered', 'Locked'] as group}
    {@const list = shops.filter(
      (s) => (!unlocked(w, s) ? 'Locked' : w.studio.apps[s].best >= 4 ? 'Delivered' : 'Available') === group,
    )}
    {#if list.length}
      <section>
        <div class="sectionTitle"><h2>{group} · {list.length}</h2></div>
        {#each list as s}
          {@const v = venues[s]}
          {@const app = w.studio.apps[s]}
          {@const plan = forecast(s, false, workingPolicy(app).revision)}
          <div class="line row wrap opportunity">
            <Badge id={s} />
            <div class="grow">
              <div class="row wrap">
                <b>
                  {v.title}{app.updating
                    ? ' · editing v' + workingPolicy(app).revision
                    : app.accepted
                      ? ' · v' + app.policy.revision
                      : ''}
                </b>
                {#if app.best >= 4}<span class="gold row">
                    <Star size={14} fill="currentColor" />{app.best}
                  </span>
                {:else if s === next}<span class="accent">Recommended</span>{/if}
              </div>
              <small>
                {v.name} · {s === 'theater'
                  ? 'One-off contract · '
                  : s === 'inbox'
                    ? 'Your product · '
                    : ''}{plan.total} requests · {duration(v.waves.length * interval)} · peak {plan.peak} at once
              </small>
              {#if app.accepted}
                {#if !app.license || app.license.policy.revision !== app.policy.revision}
                  <button class="link" onclick={() => game.open(s, 'income')} disabled={!!current}>
                    Set up v{app.policy.revision} hosting <ArrowRight size={14} />
                  </button>
                {:else if !app.offer && s !== 'theater'}
                  <small class="relation">
                    {#if (app.contactAfter ?? 0) > day(w.minute)}
                      Offer passed · service continues
                    {:else if s === 'inbox'}
                      {w.studio.audience.shops}/12 shops · {app.policy.rate
                        ? 'Team reports live'
                        : 'Reach four shops to offer team reports'}
                    {:else if s === 'C04' && app.busyBest < 4}
                      Luis needs a busy day of bike returns or a successful rush shift to consider changes.
                    {:else if s === 'C05' && app.busyBest < 4}
                      Joy reviews the app after high-volume sales or a successful rush shift.
                    {:else}
                      {app.license.days
                        ? app.license.receipts.filter((r) => r.status === 'ok').length +
                          ' requests served last night'
                        : 'First customers arrive at midnight'} · v{app.policy.revision} live
                    {/if}
                  </small>
                {/if}
              {/if}
              {#if group === 'Locked'}<small>
                  Earn 4★ on {gates[s]!.map((k) => venues[k].title).join(' or ')}
                </small>{/if}
            </div>
            {#if group === 'Locked'}<Lock size={18} />
            {:else}
              {#if app.best >= 4}
                <button class="link" disabled={!!current} onclick={() => game.open(s, 'rush')}>
                  Rush · {money(plan.fee * 2)}
                </button>
              {:else}<b class="cash">{money(v.fee)}</b>{/if}
              <button
                disabled={!!current}
                class:primary={s === next}
                onclick={() => game.open(s, 'practice')}
              >
                {app.best >= 4 ? 'Edit app' : 'Open job'}
                <ArrowRight size={15} />
              </button>
            {/if}
          </div>
        {/each}
      </section>
    {/if}
  {/each}
  <section class="pad row between wrap">
    <div class="grow">
      <h3><BriefcaseBusiness /> Emergency repair</h3>
      <small>
        A repeatable three-hour callout pays {w.skills.Business >= 40 ? '$45' : '$30'}. No upfront cost.
      </small>
    </div>
    {#if gig}<button onclick={() => game.send({ type: 'advance', minutes: gig!.end - w.minute })}>
        Finish callout
      </button>
    {:else}<button onclick={() => game.send({ type: 'gig' })}><Clock3 size={15} />Take callout</button>{/if}
  </section>
</div>

<style>
  .relation {
    margin-top: 3px;
    color: #9fcbbd;
  }
  .opportunity {
    gap: 16px;
  }
  .opportunity .grow {
    flex-basis: 250px;
  }
</style>
