<script lang="ts">
  import { untrack } from 'svelte'
  import { game } from '../../session.svelte'
  import { money } from '../../game/content'
  import { westbridge, warehouseStarter, type Warehouse } from '../../game/warehouseCatalog'
  import { scenarios, type Gear, type Score } from '../../game/warehouse'
  import { benchmark, manifest, excellence, targetProfit } from '../../game/warehouseCareer'
  import { copy } from '../../game/runtime'
  import { type Editor } from './editor.svelte'
  import type { Program } from '../../game/blocks'
  let {
    shop,
    editor,
    gear,
    lanes,
    replay,
    lastNight,
  }: {
    lastNight: boolean
    shop: Warehouse
    editor: Editor
    gear: Gear[]
    lanes: number
    replay: (seed: number, gear: Gear[], lanes: number) => void
  } = $props()
  const w = $derived(game.world)
  const site = $derived(w.freight.sites[shop])
  const app = $derived(w.studio.apps[shop])
  const starter = untrack(() => warehouseStarter(shop))
  const competitor = untrack(() => westbridge(shop))
  const rival = 'Westbridge Systems'
  let saved = $state('')
  let selection = $state(
    untrack(() => (lastNight && competitor ? rival : app.accepted ? 'Accepted release' : 'Starter')),
  )
  let workload = $state(untrack(() => (lastNight ? 'Last night' : 'Contract')))
  const seed = $derived(
    workload === 'Last night' && site.live?.last
      ? site.live.last.seed
      : workload === 'QA' && site.qa
        ? site.qa.seed
        : manifest(w, shop),
  )
  const programs = $derived.by(() => {
    const entries = new Map<string, Program>([['Starter', starter]])
    if (competitor && app.accepted) entries.set(rival, competitor)
    if (app.accepted) entries.set('Accepted release', app.accepted)
    if (site.best) entries.set('Personal best', site.best.program)
    if (site.live) entries.set('Live release', site.live.program)
    for (const v of site.versions) entries.set('Saved · ' + v.name, v.program)
    return entries
  })
  const baseline = $derived(programs.get(selection) ?? starter)
  const slots = $derived(
    workload === 'QA'
      ? scenarios[shop].peak
      : workload === 'Last night' && site.live?.last
        ? site.live.last.lanes
        : lanes,
  )
  const kit = $derived(
    workload === 'QA' ? [] : workload === 'Last night' && site.live?.last ? site.live.last.gear : gear,
  )
  const draft = $derived(benchmark(shop, copy(editor.draft), seed, slots, kit))
  const prior = $derived(benchmark(shop, copy(baseline), seed, slots, kit))
  function compare(score: Score) {
    return [
      score.onTime + '/' + score.total,
      ...(score.urgent ? [score.urgentOnTime + '/' + score.urgent] : []),
      score.delivered,
      [score.loads.A, score.loads.B, score.loads.C].join(' / '),
      score.throughput + '/h',
      score.average + ' min',
      score.blocked + ' min',
      score.wrong,
      money(score.cost),
      money(score.profit),
    ]
  }
  const stats = $derived([
    'On time',
    ...(draft.urgent ? ['Rush on time'] : []),
    'Delivered',
    'A / B / C',
    'Throughput',
    'Avg. time',
    'Blocked',
    'Misroutes',
    'Costs',
    'Line profit',
  ])
  const delta = $derived(draft.profit - prior.profit)
  // Higher volume and profit are better. For elapsed time, errors and cost the sign reverses.
  function change(label: string, after: string | number, before: string | number) {
    if (after === before || label === 'A / B / C') return ''
    const raised =
      parseFloat(String(after).replace('−', '-').replace('$', '')) >
      parseFloat(String(before).replace('−', '-').replace('$', ''))
    return raised === ['Costs', 'Avg. time', 'Blocked', 'Misroutes'].includes(label) ? 'danger' : 'cash'
  }
  const reference = $derived(compare(prior))
  const proposed = $derived(compare(draft))
  function save() {
    if (game.send({ type: 'warehouse', shop, action: 'store', name: saved }).ok) {
      selection = 'Saved · ' + saved.trim()
      saved = ''
    }
  }
  function qa() {
    if (game.send({ type: 'warehouse', shop, action: 'qa' }).ok) workload = 'QA'
  }
</script>

<div class="opBody">
  <div class="row wrap between">
    <h3>Same load, two programs</h3>
    <span class="mono" class:cash={delta > 0} class:danger={delta < 0}>
      {delta > 0 ? '+' : ''}{money(delta)}
    </span>
  </div>
  <small>
    Free test · {slots} slots · {kit.join(' + ') || 'standard equipment'} · no interventions. Runs again when you
    edit.
  </small>
  <div class="row wrap fields">
    <label>
      Compare with<select bind:value={selection}>
        {#each [...programs.keys()] as key}<option>{key}</option>{/each}
      </select>
    </label>
    <label>
      Manifest<select bind:value={workload}>
        <option>Contract</option>{#if site.live?.last}<option>Last night</option>{/if}{#if site.qa}<option
            value="QA"
          >
            Reviewer’s pick
          </option>{/if}
      </select>
    </label>
  </div>
  {#if competitor && app.accepted}
    {#if selection === rival}
      <small class="gold">
        {site.wins >= 3
          ? 'Preferred supplier · permanent +2 points'
          : site.wins +
            '/3 wins · Beat Westbridge’s profit with 4★ on three live nights to earn two extra points of profit share.'}
      </small>
    {:else}<button class="link" onclick={() => (selection = rival)}>
        Challenge Westbridge on this manifest
      </button>{/if}
  {/if}
  <table>
    <thead><tr><th>Measure</th><th>Ref · {prior.stars}★</th><th>Draft · {draft.stars}★</th></tr></thead>
    <tbody>
      {#each stats as stat, i}
        <tr>
          <td>{stat}</td><td>{reference[i]}</td><td class={change(stat, proposed[i], reference[i])}>
            {proposed[i]}
          </td>
        </tr>
      {/each}
    </tbody>
  </table>
  <div class="callout">{draft.note}</div>
  <small>
    On-time parcels earn $9.50, or $19 for rush. Late parcels earn $2. Each load costs $1, plus $7 on C and
    40¢ if lifts are powered. Waiting costs 4¢ per parcel-minute, a blocked scanner 30¢/min, a misroute $2.50
    and a jam clear $3.
  </small>
  {#if !site.bonusPaid}
    <small class="gold">
      Earn {money(excellence[shop])} once for 4★ and {money(targetProfit[shop])} line profit on a contract run.
    </small>
  {/if}
  <div class="row wrap">
    <button class="primary" onclick={() => replay(seed, kit, slots)}>Watch draft</button>
    {#if selection !== rival}<button onclick={() => editor.write(copy(baseline))}>
        Load reference in editor
      </button>{/if}
    {#if selection.startsWith('Saved · ')}<button
        class="plain"
        onclick={() => {
          game.send({ type: 'warehouse', shop, action: 'forget', name: selection.slice(8) })
          selection = 'Starter'
        }}
      >
        Remove snapshot
      </button>{/if}
  </div>
  <form
    class="row"
    onsubmit={(e) => {
      e.preventDefault()
      save()
    }}
  >
    <input aria-label="Snapshot name" placeholder="Name this draft" maxlength="24" bind:value={saved} />
    <button disabled={!saved.trim()}>Save snapshot</button>
  </form>
  <small>{site.versions.length}/6 snapshots · Load an earlier version above. Undo reverses a load.</small>
  {#if site.best}<small class="cash">
      Personal best · {money(site.best.score.profit)} on {site.best.lanes} slots · {site.best.gear.join(
        ' + ',
      ) || 'standard equipment'}
    </small>{/if}
  {#if w.plans.includes('review')}
    <button disabled={w.credits.review < 8} onclick={qa}>
      Test the next 7 manifests · 8 Reviewer credits
    </button>
    {#if site.qa}<small>
        Hardest test at peak capacity · {site.qa.onTime} on time · {money(site.qa.profit)}{JSON.stringify(
          site.qa.program,
        ) !== JSON.stringify(editor.draft)
          ? ' · earlier draft'
          : ''}
      </small>{/if}
  {:else}
    <small>
      The Reviewer can find a difficult manifest among the next seven nights. Hire in Market → Agents.
    </small>
  {/if}
</div>

<style>
  table {
    width: 100%;
    border-collapse: collapse;
    font-size: 13px;
  }
  th,
  td {
    padding: 6px 8px;
    text-align: right;
    border-bottom: 1px solid var(--line);
  }
  td:not(:first-child) {
    font: 12px var(--mono);
  }
  :is(th, td):first-child {
    text-align: left;
    color: var(--dim);
  }
  :is(th, td):last-child {
    background: #19292b;
  }
  form button {
    white-space: nowrap;
  }
  @media (max-width: 440px) {
    th,
    td {
      padding: 6px 4px;
      font-size: 12px;
    }
  }
</style>
