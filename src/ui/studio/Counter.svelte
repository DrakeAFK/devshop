<script lang="ts">
  import { venues, type Shop } from '../../game/studio'
  let {
    shop,
    stock,
    turn = 0,
    mood = 'waiting',
  }: { shop: Shop; stock: number; turn?: number; mood?: 'waiting' | 'ok' | 'missed' | 'rescued' } = $props()
  let color = $derived(
    shop === 'theater' ? '#9059a6' : shop === 'C01' ? '#cd5745' : shop === 'C04' ? '#398786' : '#4676ab',
  )
  let bakery = $derived(shop === 'C01')
  const skins = ['#f5b578', '#ab6244', '#fbd6a0', '#da8e5f']
</script>

{#snippet person(x: number, y: number, n: number, flipped = false)}
  <g transform="translate({x},{y}) scale({flipped ? -1 : 1},1)">
    <path
      fill="#322738"
      d="M-7 0v-8h-2v-11h3v-3h2v-2h-3v-4h-3v-10h3v-3H6v3h3v13H5v3H7v3h2v11H6v5h3v3H1v-7h-2v7z"
    />
    <path fill={skins[n % skins.length]} d="M-6-36H7v11H-3v-2h-3zM-7-14h3v5h-3zM6-15h2v6H6z" />
    <path fill="#3c2935" d="M-8-34h2v-5H6v4H0v3h-4v4h-3zM3-33h2v4H3z" />
    <path fill="#fff1c4" d="M4-27h3v1H4z" />
    <path
      fill={['#dab14b', '#60ad94', '#cc7054', '#7398c8', '#a985b7'][n % 5]}
      d="M-4-23h7v2h2v11H-3v-6h-4v-3h3z"
    />
    <path fill="#534962" d="M-5-9H4v6H2v-5h-5v5h-2z" />
    {#if n % 3 === 0}
      <path fill="#417380" d="M-10-35v-5h3v-3H4v4h3v2h5v2z" />
      <path fill="#71bca7" d="M-6-42h9v2h-9z" />
    {:else if n % 3 === 1}
      <path fill="#78443a" d="M-12-26v-7h3v-7h3v-3H4v3h3v4H0v4h-6v9h-4v-3z" />
    {/if}
    {#if mood === 'ok' && !flipped}
      <path fill="#8b4b39" d="M6-14h13v11H6z" /><path
        fill="#e9ae63"
        d="M7-13h11v8H7zM10-16h2v3h-2zM15-16h2v3h-2z"
      />
    {/if}
  </g>
{/snippet}
<svg
  viewBox="0 0 190 78"
  shape-rendering="crispEdges"
  role="img"
  aria-label={venues[shop].name + ' counter, ' + stock + ' ' + venues[shop].item + ' available'}
  class="pixel-counter"
>
  <rect width="190" height="78" fill="#e99969" />
  <path fill="#fbc38b" d="M0 10h190v37H0z" />
  <path fill="#844b40" d="M0 16h90v39H0zM100 16h90v39h-90z" />
  <path fill="#3c3342" d="M3 17h84v35H3zM103 17h84v36h-84z" />
  <path fill="#ad5c46" d="M3 33h84v3H3zM3 48h84v2H3zM103 41h84v3h-84z" />
  <path fill="#ecac65" d="M3 33h84v1H3zM3 48h84v1H3zM104 41h83v1h-83z" />
  {#each Array(14) as _, i}
    {#if i < Math.ceil((stock / venues[shop].stock) * 14)}
      <g transform="translate({6 + (i % 7) * 11} {i < 7 ? 39 : 24})">
        {#if bakery}
          <path fill="#cb6739" d="M0 3h2V1h5v2h2v5H0z" /><path fill="#ffcc75" d="M1 3h2V1h4v2h1v3H1z" />
          <path fill="#fff0bc" d="M2 4h2v1H2zM5 2h1v2H5z" />
        {:else if shop === 'theater'}
          <path fill="#ffe18c" d="M0 1h10v2H9v2h1v2H0V5h1V3H0z" /><path
            fill="#994074"
            d="M2 3h4v2H2zM7 2h1v4H7z"
          />
        {:else if shop === 'C04'}
          <path fill="#95cab0" d="M0 2h7v2h2v4H1z" /><path fill="#517981" d="M2 4h5v2H2z" />
        {:else}
          <path fill="#d29450" d="M0 0h9v8H0z" /><path fill="#ffce88" d="M4 0h2v4H4z" />
        {/if}
      </g>
    {/if}
  {/each}
  <path fill="#8c5247" d="M0 55h190v23H0z" /><path
    fill="#ca8058"
    d="M0 57h190v3H0zM0 66h190v2H0zM0 75h190v1H0z"
  />
  <path fill="#673c3d" d="M0 62h110v10H0zM124 72h54v3h-54z" />
  {@render person(74, 67, 2, true)}
  {#if bakery}<path fill="#fff3cd" d="M63 34v-5h-2v-6h6v-3h10v3h7v6h-2v5z" /><path
      fill="#edb482"
      d="M64 32h18v2H64z"
    />{/if}
  <path fill="#532f35" d="M0 46h105v5h-3v17H0z" />
  <path fill="#bd6440" d="M0 50h99v15H0z" />
  {#each Array(9) as _, i}
    <rect x={i * 11} y="52" width="9" height="12" fill="#dc8653" />
  {/each}
  <path fill="#ffbf74" d="M0 46h104v3H0z" />
  <path fill="#292538" d="M83 34h14v10h3v2H80v-3h4z" />
  <path fill="#71ccb1" d="M85 36h10v4H85z" />
  {#each Array(19) as _, i}
    <path transform="translate({10 * i} 0)" fill={i % 2 ? color : '#fff1c8'} d="M0 0h10v11H8v2H2v-2H0z" />
    <rect x={10 * i} y="9" width="10" height="2" fill="#401e32" opacity=".2" />
  {/each}
  <path fill="#f9b96e" d="M151 13v10h-5v3h12v-3h-5V13zM25 13v9h-5v3h12v-3h-5v-9z" />
  {#key turn}
    <g class="at-till">
      {@render person(122, 71, turn + 1, true)}
      {#if mood !== 'waiting'}
        <rect
          x="107"
          y="15"
          width="27"
          height="11"
          rx="2"
          fill={mood === 'ok' ? '#99e2b0' : mood === 'missed' ? '#ffa17d' : '#ecc187'}
        />
        <path
          fill="#342832"
          d={mood === 'ok'
            ? 'M114 20h3v2h2v-2h2v-2h2v-2h3v3h-2v2h-2v2h-2v2h-3v-2h-3z'
            : 'M119 16h3v5h-3zM119 22h3v2h-3z'}
        />
      {/if}
    </g>
  {/key}
  {@render person(153, 69, turn + 3, true)}
  {@render person(178, 72, turn + 4, true)}
</svg>
