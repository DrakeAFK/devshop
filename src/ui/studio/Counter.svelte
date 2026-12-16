<script lang="ts">
  import { venues, type Shop, type Receipt } from '../../game/studio'
  import Weather from '../Weather.svelte'
  let {
    shop,
    stock,
    turn = 0,
    capacity,
    ticket,
    sold = false,
    mood = 'waiting',
  }: {
    shop: Shop
    stock: number
    turn?: number
    capacity: number
    ticket?: Receipt['input']
    sold?: boolean
    mood?: Receipt['status'] | 'waiting'
  } = $props()

  const storefronts = {
    C01: { sign: 'MAPLE ST', light: '#ffb555', wall: '#683a32' },
    theater: { sign: 'RIVERSIDE', light: '#ff95b7', wall: '#582947' },
    C04: { sign: 'SOUTHSIDE', light: '#5bebce', wall: '#174446' },
    C05: { sign: 'NORTH DOCK', light: '#82bfff', wall: '#283e57' },
    inbox: { sign: '', light: '#82bfff', wall: '#283e57' },
  }
  const store = $derived(storefronts[shop as keyof typeof storefronts])
  const skins = ['#e5a06e', '#a15a3f', '#f4c791', '#cf7d51']
  const jackets = ['#ac7844', '#368676', '#ca5e3c', '#506ca2', '#865998']
  const stockSlots = $derived(Math.ceil((14 * stock) / capacity))
  const returning = $derived(ticket?.event === 'return')
  const requested = $derived(ticket?.quantity ?? 0)
  const unit = $derived(
    shop === 'C01' ? 'box' : shop === 'theater' ? 'seat' : shop === 'C04' ? 'bike' : 'kit',
  )
  const order = $derived(
    (returning ? 'Back ' : '') +
      requested +
      ' ' +
      unit +
      (requested > 1 ? (unit === 'box' ? 'es' : 's') : ''),
  )
  const declined = $derived(!returning && !sold && (mood === 'ok' || mood === 'rescued'))
  const response = $derived(declined ? (stock === 0 ? 'Sold out' : 'Declined') : order)
</script>

{#snippet person(x: number, y: number, n: number, staff = false)}
  <g transform="translate({x} {y}) scale({staff ? -1 : 1} 1)">
    <!-- Feet, trousers and jacket -->
    <path fill="#11141e" d="M-10 0v-3h4v-17H5v16h3v4H0v-17h-2V0z" />
    <path fill="#34354a" d="M-5-19h9v15H2v-12h-5v12h-2z" />
    <path fill="#c1b7aa" d="M-10-1h8v1h-8zM0-1h8v1H0z" />
    <path fill="#141723" d="M-7-18v-18h3v-4h7v3h4v3h2v14H6v3H-6z" />
    <path fill={staff ? store.light : jackets[n % jackets.length]} d="M-6-20v-13h2v-4h6v2h4v3h1v12z" />
    <path fill="#141b2a" opacity=".5" d="M-2-23v-10h1v9h4v-8h2v11H1v2h-7v-4z" />
    <path fill="#fff3be" opacity=".5" d="M-6-32h1v8h-1zM-5-35h3v2h-3z" />
    <path fill={skins[n % 4]} d="M-3-23h4v4h-4zM-6-46h10v7H1v4h-4v-3h-3v-3h-1v-2h1z" />
    <path fill="#2d2030" d="M-7-44v-4h2v-2h8v2h3v9H2v-3H0v-3h-4v1zM-5-43h1v2h-1z" />
    {#if staff}
      <path fill="#ffebc1" d="M-8-45v-3h3v-3h10v2h2v4zM-6-34h2v3h3v13h-6z" />
      <path fill={store.wall} d="M-7-46h14v2H-7zM-6-28h4v2h-4z" />
    {:else if n % 3 === 0}
      <path fill="#348791" d="M-10-45v-2h5v-4h8v2h3v4z" />
      <path fill="#96d2c2" d="M-5-51h7v1h-7z" />
    {:else if n % 3 === 1}
      <path fill="#6d382e" d="M0-46h-6v-3h3v-2h6v2h3v5h3v12H4v-6H1z" />
      <path fill="#b6683c" d="M-5-49h2v-2h6v1h-6v2h-2z" />
    {:else}
      <path fill="#1d263a" d="M-4-36h3l7 5h5v13H5v-12z" />
      <path fill="#465b7b" d="M6-30h4v9H6z" />
    {/if}
  </g>
{/snippet}

<svg
  viewBox="0 0 228 94"
  shape-rendering="crispEdges"
  role="img"
  aria-label={venues[shop].name +
    ' counter, ' +
    stock +
    ' ' +
    venues[shop].item +
    ' available' +
    (ticket ? ' · ' + order : '')}
  class="pixel-counter"
>
  <defs>
    <linearGradient id="street" x2="0" y2="1">
      <stop stop-color="#2e375f" /><stop offset=".6" stop-color="#967086" /><stop
        offset=".8"
        stop-color="#ef996b"
      />
    </linearGradient>
    <radialGradient id="shopLight">
      <stop stop-color={store.light} stop-opacity=".6" /><stop
        offset="1"
        stop-color={store.light}
        stop-opacity="0"
      />
    </radialGradient>
    <pattern id="brickwork" width="22" height="12" patternUnits="userSpaceOnUse">
      <path stroke="#080f1c" stroke-width="1" d="M0 0h22M0 6h22M5 0v6M16 6v6" />
    </pattern>
  </defs>
  <!-- Street outside -->
  <rect width="228" height="94" fill="#161926" />
  <path fill="url(#street)" d="M119 0h109v72H119z" />
  <path fill="#444564" d="M122 61V30h18V19h9v11h10v17h7V25h4v-5h8v8h9v17h26V24h17v39z" />
  <path fill="#22293e" d="M124 62V41h19v6h11V29h13v19h11V32h16V19h12v28h11v-5h11v23z" />
  <path
    fill="#f9c06c"
    d="M142 25h3v2h-3zM156 34h2v4h-2zM161 34h3v4h-3zM181 35h4v2h-4zM197 26h3v3h-3zM202 26h2v3h-2zM197 32h3v3h-3zM214 31h7v1h-7zM167 50h4v5h-4zM199 41h4v3h-4z"
  />
  <path fill="#dd5b4f" d="M191 24h4v22h-4zM156 44h9v2h-9z" />
  <path fill="#52658b" d="M120 59h108v5H120zM176 39h12v2h-12zM144 40h6v2h-6z" />
  <Weather x={119} y={7} width={109} height={55} />
  <path
    fill="#151b28"
    d="M118 0h110v7H118zM119 12h109v2H119zM160 0h3v69h-3zM204 0h3v69h-3zM119 54h109v3H119zM119 64h109v9H119z"
  />
  <path fill="#b8d6ff" opacity=".09" d="M164 48l25-33h13l-38 46zM208 33l13-18h5l-18 25z" />
  <!-- Counter and back wall -->
  <path fill={store.wall} d="M0 0h118v66H0z" />
  <path fill="url(#brickwork)" opacity=".37" d="M0 0h118v66H0z" />
  <path fill="#151621" d="M0 0h117v4H0zM113 0h12v63h-12zM0 6h80v48H0z" />
  <path fill={store.light} d="M0 5h80v1H0zM0 21h80v1H0zM0 37h80v1H0zM0 51h80v1H0z" />
  <text
    x="40"
    y="17"
    text-anchor="middle"
    font-family="IBM Plex Mono, monospace"
    font-size="10"
    letter-spacing="1"
    font-weight="bold"
    fill={store.light}
  >
    {store.sign}
  </text>
  {#if shop === 'theater'}
    {#each Array(12) as _, i}
      <path transform="translate({i * 7} 3)" fill="#ffe196" d="M0 0h2v2H0zM0 17h2v2H0z" />
    {/each}
  {:else if shop === 'C04'}
    <g stroke="#8fe4db" stroke-width="1.4" fill="none">
      <circle cx="90" cy="20" r="5" /><circle cx="105" cy="20" r="5" />
      <path d="M90 20l6-7h6l-4 7h-8m8 0-4-9h-3m14 9-4-10h4" />
    </g>
  {:else}
    <path fill="#181824" d="M93 0h2v9h3v3h3v3H87v-3h3V9h3z" />
    <path fill={store.light} d="M87 15h14v2H87z" />
    <ellipse fill="url(#shopLight)" cx="94" cy="18" rx="22" ry="20" />
  {/if}
  {#each Array(14) as _, i}
    {#if i < stockSlots}
      <g transform="translate({3 + (i % 7) * 11} {i < 7 ? 42 : 28})">
        {#if shop === 'C01'}
          <path fill="#bf6943" d="M0 3h9v6H0z" />
          <path fill="#f2b16c" d="M0 2h9v3H0zM4 5h1v4H4z" />
          <path fill="#fff1c6" d="M0 2h9v1H0zM2 1h2v1H2zM5 0h2v2H5z" />
        {:else if shop === 'theater'}
          <path fill="#e4b168" d="M0 2h9v2H8v2h1v2H0V6h1V4H0z" /><path
            fill="#994074"
            d="M2 4h3v2H2zM6 3h1v4H6z"
          />
        {:else if shop === 'C04'}
          <path fill={store.light} d="M0 5h1V3h2V2h4v2h2v3H0z" /><path
            fill="#557b91"
            d="M1 7h5v2H1zM3 3h2v2H3z"
          />
        {:else}
          <path fill="#cc753b" d="M0 3h9v6H0zM3 1h4v2H3z" /><path fill="#ffcb70" d="M0 3h9v2H0zM4 5h2v2H4z" />
        {/if}
      </g>
    {/if}
  {/each}
  <ellipse fill="url(#shopLight)" cx="34" cy="32" rx="67" ry="46" opacity=".52" />
  <path fill="#37303a" d="M0 70h228v24H0z" />
  <path
    fill="#161722"
    d="M0 79h228v1H0zM0 90h228v1H0zM19 84h108v3H19zM136 84h19v2h-19zM168 82h21v2h-21zM204 85h20v2h-20z"
  />
  {@render person(92, 79, 2, true)}
  <path fill="#0e131d" d="M0 56h128v5h-4v23H0zM104 41h14v11h-4v4h-6v-4h-4z" />
  <path fill="#62dabb" d="M106 43h10v6h-10z" />
  <path fill={store.wall} d="M0 63h121v16H0z" />
  <path fill={store.light} d="M0 55h127v3H0zM0 62h120v1H0z" />
  {#each Array(11) as _, i}
    <rect x={i * 11} y="63" width="2" height="16" fill="#191927" opacity=".7" />
  {/each}
  {#key turn}
    <g class="customers">
      {@render person(143, 85, turn + 1)}
      {@render person(177, 83, turn + 2)}
      {@render person(212, 86, turn + 3)}
    </g>
    {#if ticket}
      <g class="request">
        <path fill="#101622" d="M125 6h98v20h-73l-6 6-1-6h-18z" />
        <path
          fill={mood === 'ok' ? '#86f2c4' : mood === 'missed' ? '#ff9582' : '#ffce6c'}
          d="M126 7h96v18h-73l-4 4v-4h-19z"
        />
        <path
          fill="#141821"
          d={mood === 'ok' ? 'M130 16l2-2 3 3 5-5 2 2-7 7z' : 'M134 10h3v7h-3zM134 18h3v3h-3z'}
        />
        <text
          fill="#141821"
          font-size="9"
          font-family="IBM Plex Mono, monospace"
          font-weight="bold"
          x="182"
          y="19"
          text-anchor="middle"
        >
          {response}
        </text>
      </g>
    {/if}
    {#if sold && shop === 'C01'}
      <g class="sale">
        {#each Array(Math.min(requested, 3)) as _, i}
          <g transform="translate(118 {48 - i * 8})">
            <path fill="#412728" d="M0 0h13v8H0z" />
            <path fill="#dd8544" d="M1 2h11v5H1z" />
            <path fill="#ffce82" d="M0 0h13v2H0zM5 2h2v5H5z" />
            <path fill="#fff1c6" d="M4 -1h2v1H4zM7 -1h2v1H7z" />
          </g>
        {/each}
      </g>
    {/if}
  {/key}
</svg>

<style>
  .customers {
    animation: approach 0.34s steps(12);
  }
  .request {
    animation: ask 0.2s steps(5) 0.18s backwards;
  }
  .sale {
    animation: handover 0.42s steps(12) 0.35s both;
  }
  @keyframes approach {
    from {
      transform: translateX(33px);
    }
    50% {
      transform: translate(16px, -2px);
    }
  }
  @keyframes ask {
    from {
      opacity: 0;
      transform: translateY(5px);
    }
  }
  @keyframes handover {
    from {
      transform: translateX(-64px);
      opacity: 0;
    }
    50% {
      transform: translate(-32px, -10px);
      opacity: 1;
    }
    to {
      transform: translate(11px, 9px);
    }
  }
</style>
