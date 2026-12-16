<script lang="ts">
  import { ArrowRight, Mail } from '@lucide/svelte'
  import { game } from '../session.svelte'
  import { day, money } from '../game/content'
  import { dispatchIds, dispatchScenarios } from '../game/dispatch'
  import { rivalPrice } from '../game/expansion'
  import { extraDemand, growth, localShop, shiftTerms } from '../game/community'
  import { venues, unlocked, nextMarketDay, type Shop } from '../game/studio'
  import { warehouses, isWarehouse } from '../game/warehouseCatalog'
  import Weather from './Weather.svelte'

  let w = $derived(game.world)
  let district = $derived(w.community)
  let night = $derived(w.minute % 1440 < 360 || w.minute % 1440 >= 1140)
  const street = [
    ['C01', 'Maple', '#f6b06d', '#864642'],
    ['theater', 'Riverside', '#fc8ca3', '#5d425b'],
    ['C04', 'Cycles', '#68e6c4', '#325b62'],
    ['C05', 'Supply', '#94bfff', '#484976'],
    ['sort', 'Logistics', '#ffca62', '#43566b'],
    ['inbox', 'Westbridge', '#b7a2ff', '#484962'],
  ] as const
  let selected = $state<Shop>()
  let site = $derived(selected ?? district.letters[0]?.from ?? w.studio.lastOpened ?? 'C01')
  let app = $derived(w.studio.apps[site])
  let sender = $derived(site === 'inbox' ? 'Westbridge Systems' : venues[site].name)
  let message = $derived(
    district.letters.find((m) => (isWarehouse(site) ? isWarehouse(m.from) : m.from === site)),
  )
  const harbor = $derived(w.awards.includes('branch2'))
  const market = $derived(day(w.minute) % 3 === 0)
  const bakeryRush = $derived(shiftTerms(w, 'C01', true))
  let active = $derived(w.studio.active || w.freight.active || w.dispatch.active)
  let dockNote = $derived(
    !w.studio.apps.sort.accepted
      ? 'Packages have been looping all morning. Can you take a look at the scanner?'
      : district.clients.C01.sales < growth.C01.target
        ? 'That sorter freed up the morning truck. If Mara gets to thirty sales we can run a bakery pickup.'
        : 'We’re putting Mara on the morning run. Look out for the truck at midnight.',
  )
</script>

<section class="district">
  <div class="row between area">
    <h3>Riverside district</h3>
    <small>Select a building</small>
  </div>
  <div class="map">
    <svg
      viewBox="0 0 480 101"
      shape-rendering="crispEdges"
      role="img"
      aria-label="Riverside street from Maple Street Bakery to Westbridge Systems"
    >
      <defs>
        <linearGradient id="riverSky" x2="0" y2="1">
          <stop stop-color={night ? '#171836' : '#526791'} /><stop
            offset=".7"
            stop-color={night ? '#685587' : '#ffb27c'}
          />
        </linearGradient>
        <pattern id="brick" width="8" height="6" patternUnits="userSpaceOnUse">
          <path fill="#151524" d="M0 0h8v.5H0zM0 3h8v.5H0zM3 0h.5v3H3zM7 3h.5v3H7z" />
        </pattern>
      </defs>
      <rect width="480" height="101" fill="url(#riverSky)" />
      <circle cx="99" cy="22" r={night ? 7 : 11} fill={night ? '#dee9fa' : '#ffdda3'} />
      {#each Array(30) as _, i}
        {@const y = 12 + ((i * i * 7) % 31)}
        <path fill={night ? '#32335c' : '#766883'} d="M{i * 17} {y}h13v50h-13z" />
        <path
          fill="#ffda88"
          opacity={night ? '.8' : '.26'}
          d="M{i * 17 + 3} {y + 3}h2v2h-2zM{i * 17 + 7} {y + 8}h3v2h-3z"
        />
      {/each}
      <path fill="#272c41" d="M0 56V43h480v36H0z" />
      <path fill="#121827" d="M0 77h480v24H0z" />
      <path fill="#725f6d" d="M0 78h480v3H0z" />
      <path stroke="#dbc285" stroke-width="1.5" stroke-dasharray="11 12" d="M0 91h480" />
      {#each street as [id, title, light, wall], i}
        {@const roof = [30, 18, 41, 26, 35, 9][i]}
        {@const live =
          id === 'sort' ? warehouses.some((s) => w.freight.sites[s].live) : !!w.studio.apps[id].license}
        <g transform="translate({80 * i} 0)">
          <path fill="#121421" d="M4 78V{roof - 2}h73V78z" />
          <path fill={wall} d="M6 76V{roof}h67V76z" />
          <path fill="url(#brick)" opacity=".59" d="M6 76V{roof}h67V76z" />
          <path fill="#25263b" d="M2 {roof - 1}h73v3H2zM58 {roof - 8}h11v7H58zM13 {roof - 5}h19v4H13z" />
          <path fill={light} opacity={night ? '.48' : '.7'} d="M2 {roof - 2}h73v1H2z" />
          {#each Array(Math.max(0, Math.floor((46 - roof) / 9))) as _, row}
            {#each Array(7) as _, col}
              <rect x={10 + 9 * col} y={roof + 5 + row * 9} width="6" height="6" fill="#1a1d30" />
              {#if (row + col + i) % 3 !== 0}
                <rect
                  x={11 + 9 * col}
                  y={roof + 6 + row * 9}
                  width="4"
                  height="4"
                  fill={light}
                  opacity={night ? '.8' : '.37'}
                />
              {/if}
            {/each}
          {/each}
          <path d="M5 44h69v14H5zM10 58h59v16H10z" fill="#13172a" />
          <text
            x="39"
            y="54"
            text-anchor="middle"
            fill={light}
            font-family="IBM Plex Mono,monospace"
            font-weight="700"
            font-size="8.5"
          >
            {title.toUpperCase()}
          </text>
          {#if i === 4}
            {#each Array(3) as _, n}
              <path fill="#5b616f" d="M{11 + n * 20} 61h16v10h-16z" />
              <path fill="#303443" d="M{11 + n * 20} 63h16v1h-16zM{11 + n * 20} 66h16v1h-16z" />
            {/each}
          {:else}
            {#each Array(6) as _, n}
              <rect
                x={12 + n * 9}
                y="60"
                width="7"
                height={n === 4 ? 15 : 11}
                fill={light}
                opacity={live ? '.92' : '.3'}
              />
              <path fill="#111a2b" opacity=".42" d="M{12 + n * 9} 69h4v3h-4z" />
            {/each}
          {/if}
          <path fill={light} d="M4 57h70v2H4z" />
          {#if i === 0}
            {#each Array(8) as _, n}<path
                fill={n % 2 ? '#f8e0b6' : '#c75f43'}
                d="M{8 + n * 8} 57h8l-3 5h-8z"
              />{/each}
          {:else if i === 1}
            {#each Array(12) as _, n}<rect x={10 + n * 5} y="44" width="2" height="2" fill="#ffe68c" />{/each}
          {:else if i === 2}
            <path
              fill="none"
              stroke="#8ff3da"
              stroke-width="2"
              d="M25 33l6-8h15l-6 8H25l-2-10h-4m21 10-6-11h6"
            />
            <circle cx="25" cy="33" r="5" fill="none" stroke="#8ff3da" stroke-width="1.5" />
            <circle cx="45" cy="33" r="5" fill="none" stroke="#8ff3da" stroke-width="1.5" />
          {/if}
          <path d="M57 58h10v4H57z" fill={live ? '#52e2ac' : '#65485f'} />
          {#if live}
            {#each Array(3) as _, n}
              <g transform="translate({15 + n * 9} 80)">
                <path fill="#131a29" d="M-2-2v-6h4v8h-4z" />
                <path fill={n === 1 ? '#d09755' : light} d="M-2-4v-4h4v4z" />
                <path fill="#f6b682" d="M-1-8v-3h3v3z" />
              </g>
            {/each}
          {/if}
        </g>
      {/each}
      <path
        fill="none"
        stroke="#25233a"
        stroke-width="1.1"
        d="M0 22Q45 35 86 22Q160 44 225 24Q300 44 380 22L480 10"
      />
      {#if harbor}
        <g transform="translate(360 56)">
          <title>Maple Street Bakery · North Dock counter</title>
          <path fill="#201926" d="M0 0h33v23H0z" />
          <path fill={market ? '#ffc87d' : '#52424b'} d="M3 4h27v11H3z" />
          <path fill="#914537" d="M1 15h31v7H1z" />
          <path fill="#e4a466" d="M0 14h33v2H0zM6 18h21v1H6z" />
          {#each Array(7) as _, i}
            <path fill={i % 2 ? '#f8e0b6' : '#c75f43'} d="M{i * 5} 0h5l-2 6h-5z" />
          {/each}
          {#if market}
            <path fill="#643230" d="M5 11h6v3H5zM14 11h6v3h-6zM23 11h5v3h-5z" />
            <path fill="#fff0bd" d="M6 10h4v2H6zM15 10h4v2h-4zM24 10h3v2h-3z" />
          {:else}
            <path fill="#78636a" d="M3 7h27v2H3zM3 10h27v2H3z" />
          {/if}
        </g>
      {/if}
      {#if district.firstRoute}
        <g class="van">
          <path fill="#192037" d="M1 96v-9h24v2h6l3 4v5H1z" />
          <path fill="#d9dfed" d="M2 96v-9h21v9zM25 90h5l2 3h-7z" />
          <path fill="#d58840" d="M3 93h19v2H3z" />
          <path fill="#060816" d="M6 96h4v4H6zM25 96h4v4h-4z" />
        </g>
      {/if}
      <Weather x={0} y={0} width={480} height={101} />
    </svg>
    {#each street as [id, title], i}
      <button
        aria-label={'Visit ' + (id === 'inbox' ? 'Westbridge Systems' : venues[id].name)}
        aria-pressed={site === id || (id === 'sort' && isWarehouse(site))}
        style:left={(i * 100) / 6 + '%'}
        onclick={() => (selected = id)}
      >
        <span>{title}</span>
      </button>
    {/each}
  </div>
  <div class="post">
    <div class="row between wrap">
      <b>{sender}</b>
      {#if localShop(site) && app.accepted && site !== 'inbox'}
        {@const c = district.clients[site]}
        <small>
          {c.sales} live sales · {c.trust >= 4
            ? 'Trusted rate'
            : c.trust >= 2
              ? 'Regular'
              : 'Getting acquainted'}
        </small>
      {/if}
    </div>
    {#if site === 'inbox'}
      <p>
        Westbridge Systems (trust {w.rival.trust}/5 · {w.rival.won} wins, {w.rival.lost} losses)
        {#if w.rival.accounts.length}serves {w.rival.accounts.map((a) => `${a.name} (${a.satisfaction}/5)`).join(', ')} and{/if}
        charges{' '}
        {money(rivalPrice(day(w.minute) + 1))} per shop tomorrow for its quote inbox.
      </p>
    {:else}
      <p>{venues[site].owner} · “{message?.text ?? (isWarehouse(site) ? dockNote : venues[site].note)}”</p>
    {/if}
    {#if localShop(site) && site !== 'inbox' && app.accepted}
      {@const client = district.clients[site]}
      {@const gain = extraDemand(w, site)}
      <small>
        {gain ? '+' + gain + ' per group from local growth · ' : ''}
        {client.sales < growth[site].target
          ? growth[site].title + ' in ' + (growth[site].target - client.sales) + ' more sales'
          : growth[site].title + ' open'}
        {client.covered ? ' · ' + client.covered + ' support shifts' : ''}
      </small>
      {#if !app.license}
        <small>Publish a release and customers start arriving at midnight.</small>
      {:else if client.trust < 4}
        <small>
          Trust {client.trust}/4 · Earn better support rates with 95% service on nights with sales or cover a
          support shift.
        </small>
      {/if}
    {/if}
    {#if (site === 'C01' || isWarehouse(site)) && district.firstRoute}
      {#if harbor}
        <div class="counterOpening">
          <b>Maple Street · North Dock counter</b>
          <small>{market ? 'Open today' : 'Next market on Day ' + nextMarketDay(w.minute)} · One extra bakery order per group on market days.</small>
          {#if bakeryRush.kind === 'harbor'}
            <button class="link" disabled={!!active} onclick={() => game.open('C01', 'rush')}>
              Cover both tills · up to {money(bakeryRush.fee)} <ArrowRight size={13} />
            </button>
          {:else if w.studio.apps.C01.busyBest < 4}
            <small>Complete the bakery’s first rush to cover both tills before market days.</small>
          {:else}
            <small>Both tills use the same checkout. Mara offers up to $75 for rush cover the day before each market.</small>
          {/if}
        </div>
      {:else}
        <small>Morning pickup running · {75 - district.clients.C01.sales} more bakery sales to open a counter at North Dock.</small>
      {/if}
    {/if}
    <div class="row between wrap explore">
      {#if isWarehouse(site)}
        {#each warehouses as job}
          <button class="link" disabled={!!active} onclick={() => game.open(job)}>
            {venues[job].title}
            <ArrowRight size={13} />
          </button>
        {/each}
        {#each dispatchIds as route}
          <button class="link" disabled={!!active} onclick={() => game.open(route)}>
            {dispatchScenarios[route].title}
            <ArrowRight size={13} />
          </button>
        {/each}
      {:else if unlocked(w, site)}
        <button class="link" disabled={!!active} onclick={() => game.open(site, 'practice')}>
          {site === 'inbox' ? 'Build your inbox' : venues[site].title}
          <ArrowRight size={13} />
        </button>
        {#if app.accepted}<button class="link" disabled={!!active} onclick={() => game.open(site, 'income')}>
            Manage service
          </button>{/if}
      {:else}<small>Complete the ticket booth or bike rentals for an introduction.</small>{/if}
    </div>
    {#if district.letters.length}
      <details>
        <summary><Mail size={14} /> District mail · {district.letters.length}</summary>
        {#each district.letters as letter}
          <div class="letter">
            <small>Day {letter.date} · {venues[letter.from].name}</small>
            <b>{letter.title}</b>
            <p>{letter.text}</p>
          </div>
        {/each}
      </details>
    {/if}
  </div>
</section>

<style>
  .area,
  .post {
    padding: 12px 18px;
  }
  .map {
    position: relative;
    display: block;
    overflow: hidden;
    background: #101728;
  }
  .map svg {
    display: block;
    width: 100%;
    height: auto;
  }
  .map button {
    position: absolute;
    inset-block: 0;
    width: 16.666%;
    background: none;
    border-radius: 0;
    border: none;
    color: transparent;
    min-height: 0;
    padding: 0;
    overflow: hidden;
  }
  .map button:hover,
  .map button[aria-pressed='true'] {
    background: linear-gradient(0deg, #ffc86e44, transparent);
    box-shadow: inset 0 -3px var(--accent);
  }
  .map button:focus-visible {
    outline-offset: -3px;
  }
  .map button span {
    position: absolute;
    left: -999px;
  }
  .post p {
    font-size: 14px;
    margin: 6px 0;
  }
  .counterOpening {
    margin-top: 10px;
    padding-left: 10px;
    border-left: 2px solid #e4a466;
    font-size: 14px;
  }
  .post .link {
    min-height: 32px;
  }
  .explore {
    margin-top: 6px;
  }
  details {
    margin: 4px 0 0;
    border-top: 1px solid var(--line);
  }
  summary {
    padding: 9px 0 0;
  }
  summary :global(svg) {
    vertical-align: middle;
    margin-inline: 5px;
  }
  .letter {
    margin-top: 10px;
    border-left: 2px solid #84694f;
    padding-left: 12px;
  }
  .letter b {
    font-size: 14px;
  }
  @media (prefers-reduced-motion: no-preference) {
    .van {
      animation: pickup 14s linear infinite;
    }
    @keyframes pickup {
      from {
        transform: translateX(-33px);
      }
      to {
        transform: translateX(490px);
      }
    }
  }
</style>
