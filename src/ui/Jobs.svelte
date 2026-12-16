<script lang="ts">
  import { ArrowRight, Lock, Star, Clock3, BriefcaseBusiness } from '@lucide/svelte'
  import { game } from '../session.svelte'
  import { money, duration, day } from '../game/content'
  import {
    shops,
    regularShops,
    venues,
    forecast,
    interval,
    gates,
    unlocked,
    recommended,
  } from '../game/studio'
  import WarehouseJobs from './WarehouseJobs.svelte'
  import DispatchJobs from './DispatchJobs.svelte'
  import { dispatchIds } from '../game/dispatch'
  import { evaluateBid, targetTitle } from '../game/rival'
  import { supportOffer } from '../game/community'
  import ReturnJob from './ReturnJob.svelte'
  import Spotlight from './Spotlight.svelte'
  import { updateReady, workingPolicy, updateCount } from '../game/expansion'
  import Badge from './Badge.svelte'
  let w = $derived(game.world)
  let delivered = $derived(shops.filter((s) => w.studio.apps[s].accepted).length + dispatchIds.filter((id) => w.dispatch.routes[id].accepted).length)
  let updates = $derived(regularShops.filter((s) => updateReady(w, s)))
  let relationships = $derived(regularShops.filter((s) => s !== 'theater' && w.studio.apps[s].license))
  let current = $derived(w.studio.active)
  let busy = $derived(!!current || !!w.freight.active || !!w.dispatch.active)
  let next = $derived(recommended(w, w.studio.reviews[0]?.shop))
  let gig = $derived(w.tasks.find((t) => t.work.type === 'gig'))
</script>

<div class="page">
  <div class="title row between wrap">
    <h1>Jobs</h1>
    <span class="muted">
      {delivered} delivered · {updateCount(w)} updates
    </span>
  </div>
  {#if current}
    <section class="pad row between wrap">
      <h3>{venues[current.shop].title} · Group {current.wave} of {venues[current.shop].waves.length}</h3>
      <button class="primary" onclick={() => game.open(current!.shop)}>
        Resume shift <ArrowRight size={16} />
      </button>
    </section>
  {:else if !w.studio.reviews.length && !busy && !delivered}
    <p>
      Pick any job. Practice for free. Earn 4★ to collect the development fee once, then choose how to run
      your software.
    </p>
  {/if}
  <WarehouseJobs />
  <DispatchJobs />
  {#if w.rival.bids.length || w.rival.awarded.length}
    <section>
      <div class="sectionTitle row wrap">
        <h2>Competitive bids · Westbridge Systems</h2>
        <span class="meta">Delivered {w.rival.lost} · Westbridge {w.rival.won}</span>
      </div>
      {#each w.rival.awarded as c}
        <div class="line row between wrap opportunity">
          <div class="grow">
            <div class="row wrap">
              <b>{c.client} · {c.title}</b>
              <span class="cash">Awarded · due Day {c.dueDay}</span>
            </div>
            <small>
              Deliver a 4★ shift on <b>{targetTitle(c.target)}</b> in Studio to collect {money(c.payout)}.
            </small>
          </div>
          <button class="primary" disabled={busy} onclick={() => game.open(c.target, 'practice')}>
            Open in Studio <ArrowRight size={15} />
          </button>
        </div>
      {/each}
      {#each w.rival.bids as bid}
        {@const standard = evaluateBid(w, bid, 0)}
        <div class="line row wrap opportunity">
          <div class="grow">
            <div class="row wrap">
              <b>{bid.client} · {bid.title}</b>
              {#if bid.takeover}<span class="gold">Westbridge incident</span>{/if}
            </div>
            <small>{bid.detail}</small>
            <small class="relation">
              Westbridge quoted {money(bid.rivalFee)} (Trust {bid.rivalTrust}/5) · Requires 4★ on {targetTitle(bid.target)} · Open through Day {bid.expiresDay - 1}
            </small>
            <small class:cash={standard.willWin} class:gold={!standard.willWin}>{standard.reason}</small>
          </div>
          <div class="row wrap">
            {#each [15, 0, -15] as discount}
              {@const est = evaluateBid(w, bid, discount)}
              <button
                class:primary={est.willWin && discount === 0}
                onclick={() => game.send({ type: 'bid', id: bid.id, discount })}
              >
                {discount > 0 ? '−15%' : discount < 0 ? '+15%' : 'Bid'} {money(est.playerPrice)} ({est.willWin ? 'Wins' : `${est.margin} pts`})
              </button>
            {/each}
            <button class="plain" onclick={() => game.send({ type: 'passBid', id: bid.id })}>Pass</button>
          </div>
        </div>
      {/each}
    </section>
  {/if}
  <Spotlight />
  {#if updates.length}
    <section class="pad">
      <h2>Return visits · {updates.length}</h2>
      <p>
        Start from your delivered blocks. Your previous draft and live service stay safe. Earn 4★ for the
        one-time fee. Passing leaves the current agreement in place.
      </p>
      {#each updates as s}<ReturnJob shop={s} />{/each}
    </section>
  {:else if relationships.length}
    <section class="pad row wrap between">
      <div class="grow">
        <h3>No expansion requests today</h3>
        <small>
          Live apps bring new work, even when clients host. Cover a support shift below or advance the clock.
        </small>
      </div>
      {#if !busy}<button onclick={() => game.send({ type: 'advance', minutes: 'next' })}>
          <Clock3 size={15} />
          {w.tasks.length ? 'Next event' : 'Check Day ' + (day(w.minute) + 1)}
        </button>{/if}
    </section>
  {/if}
  {#each ['Available', 'Delivered', 'Locked'] as group}
    {@const list = regularShops.filter(
      (s) => (!unlocked(w, s) ? 'Locked' : w.studio.apps[s].best >= 4 ? 'Delivered' : 'Available') === group,
    )}
    {#if list.length}
      <section>
        <div class="sectionTitle"><h2>{group} · {list.length}</h2></div>
        {#each list as s}
          {@const v = venues[s]}
          {@const job = supportOffer(w, s)}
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
                {s === 'inbox' ? 'Your product' : v.name} · {plan.total} requests · {duration(
                  v.waves.length * interval,
                )} · peak {plan.peak} at once
              </small>
              {#if group === 'Available'}
                <small class="relation">
                  {s === 'inbox'
                    ? 'Earn subscriptions and compete with Westbridge Systems.'
                    : s === 'C01'
                      ? 'Fix the two-box order.'
                      : s === 'theater'
                        ? 'Charge one booking fee per group.'
                        : s === 'C04'
                          ? 'Keep bikes in circulation as rentals return.'
                          : 'Track bulk orders and exact refunds.'}
                  {#if (s === 'theater' || s === 'C04') && w.studio.apps.C01.accepted && !app.draft.order.length}
                    Reuse your bakery checkout.
                  {:else if s === 'C05' && w.studio.apps.C04.accepted && !app.draft.order.length}
                    Reuse your bike rentals.
                  {/if}
                </small>
              {/if}
              {#if app.accepted}
                {#if !app.updating}<small>{job.reason}</small>{/if}
                {#if !app.license || app.license.policy.revision !== app.policy.revision}
                  <button class="link" onclick={() => game.open(s, 'income')} disabled={busy}>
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
                {#if job.fee}<button
                    class="link"
                    disabled={busy}
                    onclick={() => game.open(s, job.busy ? 'rush' : 'shift')}
                  >
                    {job.busy && job.kind === 'support' ? 'Rush cover' : job.label} · {money(job.fee)}
                  </button>{/if}
              {:else}<b class="cash">{money(v.fee)}</b>{/if}
              <button disabled={busy} class:primary={s === next} onclick={() => game.open(s, 'practice')}>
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
        One three-hour callout per day pays {w.skills.Business >= 40 ? '$45' : '$30'}. Work on site, no cash
        or free computer needed.
      </small>
    </div>
    {#if gig}<button onclick={() => game.send({ type: 'advance', minutes: gig!.end - w.minute })}>
        Finish callout
      </button>
    {:else if w.community.lastRepair === day(w.minute)}
      <small>Covered today · back tomorrow</small>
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
