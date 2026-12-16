<script lang="ts">
  import { vanCapacity, type DispatchBoard, type VanState } from '../../game/dispatch'

  let {
    board,
    selected,
    inspect,
  }: { board: DispatchBoard; selected?: number; inspect: (id: number) => void } = $props()

  const zones = [
    { id: 1, title: 'BAKERY', color: '#ffbd77', x: 189, y: 34 },
    { id: 2, title: 'CYCLES', color: '#76e5cf', x: 270, y: 135 },
    { id: 3, title: 'HARBOR', color: '#a1cdff', x: 357, y: 34 },
  ]
  const staged = $derived(board.orders.filter((o) => o.status === 'staged'))
  const couriers = $derived(board.orders.filter((o) => o.status === 'enroute' && o.assignedTo === 'courier'))

  function position(van: VanState) {
    const drop = board.orders[van.orderIds[0] - 1]?.deliveredAt ?? van.freeAt
    const returning = board.tick >= drop
    const progress = returning
      ? (van.freeAt - board.tick) / Math.max(1, van.freeAt - drop)
      : (board.tick - van.departedAt) / Math.max(1, drop - van.departedAt)
    const end = zones[van.zone - 1].x
    return { x: Math.round(105 + (end - 105) * progress), returning }
  }
</script>

<svg
  viewBox="0 0 420 204"
  shape-rendering="crispEdges"
  class="dispatchMap"
  role="group"
  aria-label="Riverside delivery route map"
>
  <defs>
    <pattern id="dispatchWindows" width="10" height="8" patternUnits="userSpaceOnUse">
      <rect width="6" height="4" fill="#182333" />
      <path d="M1 1h4v2H1z" fill="#bc9a72" opacity=".35" />
    </pattern>
  </defs>
  <rect width="420" height="204" fill="#131e2d" />
  <svg width="420" height="65" overflow="hidden">
    {#each Array(19) as _, i}
      {@const top = 12 + ((i * 23) % 39)}
      <g transform="translate({i * 23} {top})">
        <path d="M0 70V0h21v70zM4 0v-5h8v5z" fill={i % 3 === 0 ? '#273249' : '#202c42'} />
        <path d="M1 3h19v60H1z" fill="url(#dispatchWindows)" />
      </g>
    {/each}
  </svg>
  <path fill="#263b40" d="M0 65h420v100H0z" />
  <path fill="#203858" d="M0 167h420v37H0z" />
  <path
    fill="#37527a"
    d="M0 166h420v3H0zM17 182h41v2H17zM85 193h24v2H85zM170 179h37v2h-37zM248 193h66v2h-66zM354 181h42v2h-42z"
  />
  <path fill="#4d5360" d="M0 77h420v40H0zM0 161h420v5H0z" />
  <path fill="#262935" d="M0 81h420v32H0z" />
  <path stroke="#d1af74" stroke-width="1.5" stroke-dasharray="10 8" d="M98 97H420" />
  {#each [116, 252, 289, 409] as x}
    <path fill="#1a2232" d="M{x} 79v-19h2v19zM{x - 2} 59h6v5h-6z" />
    <path fill="#ffd38d" d="M{x - 1} 60h4v3h-4z" />
  {/each}
  {#each [118, 138, 202, 340, 393] as x}
    <g transform="translate({x} {125 + (x % 14)})">
      <path fill="#171e2c" d="M-2 6h4v12h-4zM-8 16h17v3H-8z" />
      <path fill="#256258" d="M-9-4h18V8H-9zM-6-9H5v19H-6z" />
      <path fill="#438a69" d="M-8-4h11v3H-8zM-5-8H3v5H-5z" />
    </g>
  {/each}

  {#each zones as z}
    {@const done = board.orders.filter(
      (o) => o.zone === z.id && (o.status === 'delivered' || o.status === 'late'),
    ).length}
    {@const out = board.orders.filter((o) => o.zone === z.id && o.status === 'enroute').length}
    <g transform="translate({z.x - 50} {z.y - 18})">
      <path fill="#111827" d="M-2-2h104v58H-2z" />
      <rect width="100" height="36" fill="#19232f" />
      <path fill={z.color} d="M0 0h100v2H0zM0 34h100v2H0z" />
      <text x="50" y="15" fill={z.color} font-weight="700">Z{z.id} · {z.title}</text>
      <text x="50" y="29">{done} done · {out} out</text>
      {#if z.id === 1}
        <path fill="#924a43" d="M2 36h96v21H2z" />
        <path fill="#ffe8bc" d="M7 39h31v15H7zM43 39h14v19H43zM62 39h31v15H62z" />
        {#each Array(10) as _, i}<path
            fill={i % 2 ? '#f7d19d' : '#d86148'}
            d="M{i * 10} 36h10v7h-10z"
          />{/each}
        <path fill="#a25836" d="M9 49h12v5H9zM24 49h12v5H24zM64 49h12v5H64zM79 49h12v5H79z" />
      {:else if z.id === 3}
        {#each ['#93523c', '#446d82', '#a37340'] as color, i}
          <g transform="translate({i * 33 + 2} 39)">
            <rect width="30" height="17" fill={color} />
            {#each Array(5) as _, j}<path
                d="M{j * 5 + 4} 2v13"
                stroke="#171f33"
                opacity=".5"
                stroke-width="2"
              />{/each}
          </g>
        {/each}
      {:else}
        <path fill="#388479" d="M2 36h96v8H2z" />
        <path fill="#b4edca" d="M9 39h31v3H9zM60 39h31v3H60z" />
      {/if}
    </g>
  {/each}
  {#if couriers.length}
    <rect x="114" y="171" width="106" height="17" fill="#30263f" />
    <text x="167" y="183" fill="#dfc7ff">{couriers.length} by bike</text>
  {/if}

  <g transform="translate(7 37)">
    <path fill="#111922" d="M0 0h94v121H0z" stroke="#5f6874" />
    <path fill="#ffbf56" d="M0 0h94v3H0z" />
    <text x="47" y="18" fill="#ffbf56" font-weight="700">DEPOT</text>
    <text x="47" y="32" fill={board.jam ? '#ff8678' : '#dae2ef'}>
      {board.jam ? 'JAMMED' : 'Staged ' + staged.length + '/8'}
    </text>
    {#each Array(8) as _, i}
      <rect
        x={8 + 10 * i}
        y="39"
        width="8"
        height="6"
        fill={staged[i] ? (staged[i].urgent ? '#ff8aa4' : '#e6b266') : '#344354'}
      />
    {/each}
  </g>
  {#each ['van1', 'van2'] as const as id, i}
    {@const van = board.vans[id]}
    {@const pos = van.zone ? position(van) : undefined}
    {@const color = i ? '#ffc266' : '#6debb7'}
    <g transform="translate(12 {89 + i * 34})">
      <rect width="84" height="31" fill={i ? '#352c24' : '#1a372f'} />
      <text x="42" y="12" fill={color}>
        V{i + 1}
        {pos?.returning ? 0 : van.load}/{vanCapacity(id, board.gear)}kg
      </text>
      <text x="42" y="25" font-size="8">{pos ? 'Back ' + (van.freeAt - board.tick) + 'm' : 'Ready'}</text>
    </g>
    {#if pos}
      <g transform="translate({pos.x} {i ? 104 : 88}) scale({pos.returning ? -1 : 1} 1)">
        <path fill="#0c111a" d="M-12-6H5v2h5l4 5v6h-26z" />
        <path fill={color} d="M-11-5H4v9h-15zM6-3h3l4 5v2H6z" />
        <path fill="#415570" d="M6-2h3l2 3H6z" />
        <path fill="#a6b1c6" d="M-9 4h3v3h-3zM7 4h3v3H7z" />
        <path fill="#ffe0a0" d="M12 2h2v2h-2z" />
      </g>
      <text
        x={pos.x + (pos.returning ? 3 : -3)}
        y={i ? 107 : 91}
        fill="#121822"
        font-size="8"
        font-weight="700"
      >
        {i + 1}
      </text>
    {/if}
  {/each}

  {#each board.orders.filter((o) => o.status === 'staged' || o.status === 'enroute').slice(0, 5) as o, i}
    <g
      transform="translate({6 + i * 26} 8)"
      style="cursor:pointer"
      onclick={() => inspect(o.id)}
      role="button"
      aria-label={'Inspect order ' + o.id}
      tabindex="0"
      onkeydown={(e) => e.key === 'Enter' && inspect(o.id)}
    >
      <rect
        width="23"
        height="20"
        rx="2"
        fill={o.urgent ? '#4b232a' : '#1b263b'}
        stroke={selected === o.id ? '#fff' : o.status === 'staged' ? '#ff99ae' : '#6ee7d4'}
      />
      <text x="11" y="14">#{o.id}</text>
    </g>
  {/each}
</svg>

<style>
  .dispatchMap {
    display: block;
    width: 100%;
    height: auto;
    flex: none;
    max-height: 35vh;
    background: #131e2d;
    font: 9px var(--mono);
    text-anchor: middle;
    fill: #dae2ef;
  }
</style>
