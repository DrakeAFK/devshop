<script lang="ts">
  import {
    accepts,
    bays,
    bayRunning,
    capacity,
    getSensors,
    loadTime,
    parcelPosition,
    track,
    type Floor,
    type Parcel,
    type Bay,
  } from '../../game/warehouse'

  let {
    floor,
    selected,
    inspect,
    speed = 4,
  }: {
    floor: Floor
    selected?: number
    inspect: (id: number) => void
    speed?: number
  } = $props()
  const palette = { A: '#7adff2', B: '#ffbf56', C: '#f399d5' }
  const sky = {
    sort: ['#305889', '#ffb375'],
    freight: ['#774766', '#fa8c4b'],
    express: ['#0e1d44', '#6086cb'],
  }
  const sensors = $derived(getSensors(floor))
  const fast = $derived(floor.gear.includes('scanner'))
  const motor = $derived(floor.gear.includes('motor'))
  const buffer = $derived(floor.gear.includes('buffer'))
  const scanning = $derived(floor.parcels.find((p) => p.location === 'scan'))
  const latest = $derived(floor.last ? floor.parcels[floor.last - 1] : undefined)
  const issue = $derived(floor.jam || floor.stall)
  const nextRush = $derived(
    floor.parcels.find((p) => p.urgent && p.delivered === undefined && p.due >= floor.tick),
  )
  const incoming = $derived(
    floor.parcels.filter((p) => p.location === 'truck' && p.arrives <= floor.tick).length,
  )
  const rolling = $derived(floor.parcels.filter((p) => parcelPosition(p)))
  const heights = { A: 60, B: 112, C: 164 }
  const labels = $derived(
    floor.shop === 'freight'
      ? { A: '≤10 KG', B: 'ALL KG', C: '$7 EXTRA' }
      : { A: 'LOCAL 1', B: 'REGION 2', C: floor.shop === 'sort' ? 'CLOSED' : '$7 EXTRA' },
  )

  function mark(p: Parcel) {
    return floor.shop === 'freight' ? (p.weight > 10 ? 'H' : 'L') : String(p.destination)
  }
  function hue(p: Parcel) {
    if (p.location === 'loop') return '#ff765e'
    return ['1', 'L'].includes(mark(p)) ? palette.A : palette.B
  }
  function position(p: Parcel) {
    const [x, y] = parcelPosition(p)!
    return 'translate(' + x + 'px,' + y + 'px)'
  }
  function load(bay: Bay) {
    return floor.parcels.find((p) => p.location === bay && p.cell === track[bay].length - 1)
  }
</script>

<!-- A dock cutaway. Boxes are keyed across all belts so a diverter changes their
     physical path in place. One grid step maps to one simulated minute. -->
<svg
  class="yard"
  viewBox="0 0 400 234"
  role="group"
  aria-label="North Dock conveyor floor. Select a moving box to inspect it."
  shape-rendering="crispEdges"
  style:--step={(!speed || floor.done ? 0 : Math.min(860, 940 / speed)) + 'ms'}
>
  <defs>
    <pattern id="dock-tile" width="42" height="26" patternUnits="userSpaceOnUse">
      <path fill="#303944" d="M0 0h42v26H0z" />
      <path fill="#3a4551" d="M0 24h42v1H0zM40 0h1v24h-1zM6 7h4v1H6zM22 15h1v1h-1z" />
      <path fill="#232b36" d="M0 25h42v1H0zM41 0h1v25h-1zM3 21h2v1H3zM32 6h5v1h-5zM18 16h1v1h-1z" />
    </pattern>
    <pattern id="dock-stripe" patternUnits="userSpaceOnUse" width="8" height="8">
      <path fill="#1c2130" d="M0 0h8v8H0z" />
      <path fill="#dfa352" d="M0 0h4L0 4zM4 8H0l8-8v4z" />
    </pattern>
    <pattern id="dock-roller" patternUnits="userSpaceOnUse" width="5" height="20">
      <path fill="#121926" d="M0 0h5v20H0z" />
      <path fill="#485362" d="M0 0h3v20H0z" />
      <path fill="#2c3542" d="M2 0h2v20H2z" />
      <path fill="#637280" d="M0 0h1v20H0z" />
    </pattern>
    <pattern id="dock-slat" patternUnits="userSpaceOnUse" width="6" height="6">
      <path fill="#4a596e" d="M0 0h6v6H0z" /><path fill="#2e394d" d="M0 1h6v4H0z" />
    </pattern>
    <linearGradient id="dock-sky" x2="0" y2="1">
      <stop stop-color={sky[floor.shop][0]} />
      <stop offset="1" stop-color={sky[floor.shop][1]} />
    </linearGradient>
    <linearGradient id="dock-pool" x2="0" y2="1">
      <stop stop-color="#ffc55b" stop-opacity=".24" /><stop
        offset="1"
        stop-color="#ffc55b"
        stop-opacity="0"
      />
    </linearGradient>
    <radialGradient id="dock-light">
      <stop stop-color="#ffefa7" stop-opacity=".8" /><stop offset="1" stop-color="#ff8130" stop-opacity="0" />
    </radialGradient>
    <radialGradient id="dock-beam">
      <stop stop-color={issue ? '#ff5f42' : '#72ffd6'} stop-opacity=".69" />
      <stop offset="1" stop-color={issue ? '#ea2006' : '#00dddd'} stop-opacity="0" />
    </radialGradient>
  </defs>

  <!-- Skylights, shipyard silhouettes, gantries and cable trays. -->
  <path fill="url(#dock-tile)" d="M0 0h400v234H0z" />
  <path fill="#09131f" d="M0 0h400v31H0z" />
  <path fill="url(#dock-sky)" d="M0 2h400v23H0z" />
  {#each Array(43) as _, i}
    {@const h = 5 + ((i * i * 17 + 37 * i) % 12)}
    <g transform="translate({i * 10} {25 - h})">
      <rect width="11" height={h} fill={i % 2 ? '#3e455d' : '#273046'} />
      <path fill={i % 3 ? '#ffce81' : '#83a8c9'} d="M1 1h2v1H1zM5 3h2v1H5z" />
    </g>
  {/each}
  {#each [147, 285, 368] as x}
    <g transform="translate({x} 3)">
      <path fill="#232b3d" d="M-20 5h15V3h6v2h24v2H2v15h-4V7h-18zM14 7h1v8h-1z" />
      <path stroke="#232b3d" d="M-17 5L0 0l16 6M-6 23L0 13l6 10" />
      <path fill="#ff8450" d="M-1 0h2v1h-2zM23 4h2v1h-2z" />
    </g>
  {/each}
  <path fill="#151e30" d="M0 19h400v7H0zM0 0h400v3H0z" />
  {#each Array(13) as _, i}
    <g transform="translate({i * 32} 1)">
      <path fill="#0f1724" d="M0 0h3v25H0zM0 9h32v1H0z" />
      <path fill="#cfdfef" opacity=".15" d="M10 2h8L3 18v-8zM22 2h3L9 19H6z" />
      <path fill="#384252" d="M0 2h1v17H0z" />
    </g>
  {/each}
  <path fill="#48556a" d="M0 23h400v2H0zM0 28h400v1H0z" />
  <path stroke="#11121c" stroke-width="1.6" fill="none" d="M94 2q26 15 52 0q31 22 80 0m75 1q38 15 75 0" />
  <path fill="#10151f" d="M6 0h104v25H6z" />
  <path fill="#4d505e" d="M8 1h100v1H8zM8 21h100v1H8z" />
  <path fill="#ffb64e" d="M12 6h4l5 5-5 5h-4l5-5zM19 15h6v2h-6z" />
  <text x="30" y="15" font-size="11" fill="#ffe4b7" letter-spacing=".9">NORTH DOCK</text>
  {#each [124, 208, 296, 367] as x}
    <g transform="translate({x} 25)">
      <path fill="#121621" d="M-12 0h24v5h-24z" />
      <path fill="#ffe6a8" d="M-10 1h20v2h-20z" />
      <path fill="url(#dock-pool)" d="M-9 3h18l31 80h-80z" />
      <ellipse cy="3" rx="32" ry="13" fill="url(#dock-light)" opacity=".53" />
    </g>
  {/each}
  <!-- Receiving cage, a waiting forklift, storage pallets. -->
  <path fill="none" stroke="#d6a054" stroke-width="2" opacity=".68" d="M2 34h88v54H2M3 143h87v76H3" />
  <path
    fill="none"
    stroke="#f9d9ae"
    opacity=".4"
    stroke-dasharray="4 3"
    d="M94 34v50m-90 53h76m-76-46h76M5 223h84"
  />
  <path fill="#162030" d="M0 38h84v45H0zM0 142h17v80H0z" />
  {#each [0, 1, 2, 3] as i}
    <g transform="translate({3 + i * 20} 41)">
      <path fill="#986441" d="M0 0h17v12H0zM0 18h17v14H0z" />
      <path fill={i % 2 ? '#cf8755' : '#d8a065'} d="M0 0h17v9H0zM0 18h17v11H0z" />
      <path fill="#f7d397" d="M6 0h3v7H6zM6 18h3v7H6z" />
      <path fill="#4b3e40" d="M11 6h4v2h-4zM2 25h4v2H2z" />
      <path fill="#e4b574" d="M0 0h17v1H0zM0 18h17v1H0z" />
    </g>
  {/each}
  <path fill="#46505e" d="M0 37h85v2H0zM0 54h85v4H0zM0 74h85v3H0zM0 80h85v2H0z" />
  <path fill="#c87237" d="M0 55h85v2H0zM0 75h85v2H0zM39 39h3v42h-3zM81 39h3v42h-3z" />
  <path fill="#101825" d="M0 35h85v1H0zM0 82h85v4H0zM39 39h1v43h-1zM81 39h1v43h-1z" />
  {#each [10, 43, 77] as x}
    <rect {x} y="55" width="5" height="2" fill="#f1dfbc" />
  {/each}
  <path fill="#51606f" d="M0 148h10v72H0z" /><path fill="url(#dock-stripe)" d="M10 148h5v72h-5z" />
  <g transform="translate(24 156)">
    <path fill="#0c131e" d="M0 33h49v6H0zM9 17V0h23v21h5v-26h5v34h16v3H-2V17z" />
    <path fill="#496076" d="M12 4h16v15H12zM38-3h2v26h-2z" />
    <path fill="#181d29" d="M13 9h5v5h4v6h-9z" />
    <path fill="#d88030" d="M-1 19h21l6 4h10v7H-1zM10 1h20v2H10z" />
    <path fill="#ffba4c" d="M-1 17h21v4H-1zM2 22h16v2H2zM22 24h13v2H22zM43 27h14v2H43z" />
    <path fill="#fd6540" d="M14-3h5v3h-5zM0 21h2v4H0z" />
    <path fill="#111925" d="M3 27h9v2h2v7h-2v2H3v-2H1v-7h2zM25 26h9v2h2v8h-2v2h-9v-2h-2v-8h2z" />
    <path fill="#7c8490" d="M5 30h5v5H5zM27 30h5v5h-5z" />
    <path fill="#d7985f" d="M44 17h13v10H44z" /><path fill="#ffe3ad" d="M49 17h3v7h-3z" />
  </g>
  <path fill="url(#dock-stripe)" d="M21 204h58v5H21z" />

  {#snippet belt(x: number, y: number, width: number, angle = 0, dim = false)}
    <g transform="translate({x} {y}) rotate({angle})" opacity={dim ? 0.4 : 1}>
      <rect y="-11" {width} height="25" fill="#101723" />
      <rect y="-8" {width} height="16" fill="url(#dock-roller)" />
      <rect y="-11" {width} height="2" fill="#81919d" />
      <rect y="9" {width} height="2" fill="#5f6b7a" />
      {#each Array(Math.floor(width / 36)) as _, i}
        <g transform="translate({i * 36 + 13} 0)">
          <path
            fill="#c8d5d5"
            opacity={!dim && floor.tick % 3 === i % 3 ? 0.93 : 0.45}
            d="M0-4h3l4 4-4 4H0l4-4z"
          />
          <path fill="#293445" d="M-5-11h3v2h-3zM-5 9h3v2h-3z" />
        </g>
      {/each}
    </g>
  {/snippet}

  <!-- Return loop with guarded overpasses. -->
  {@render belt(320, 58, 162, 90)}
  {@render belt(100, 218, 90, -90)}
  {@render belt(331, 216, 242, 180)}
  <path fill="url(#dock-stripe)" d="M90 229h240v3H90zM334 208h4v18h-4z" />
  <path fill="#111a27" d="M126 190h178v13H126z" />
  <text
    x="215"
    y="200"
    text-anchor="middle"
    font-size="9"
    letter-spacing=".8"
    fill={floor.wrong ? '#ff9683' : '#92a8b9'}
  >
    ◀ RETURN LOOP · {floor.parcels.filter((p) => p.location === 'loop').length} IN TRANSIT
  </text>
  <!-- Induction and shared junction. -->
  {@render belt(25, 112, 162)}
  {@render belt(180, 112, 56, -90)}
  {@render belt(180, 112, 54, 90, floor.shop === 'sort')}
  <g transform="translate(0 90)">
    <path fill="#101721" d="M0 0h34v46H0z" />
    <path fill="#4f6072" d="M0 2h30v39H0z" />
    <path fill="url(#dock-slat)" d="M0 4h28v35H0z" />
    <path fill="url(#dock-stripe)" d="M29 2h3v39h-3z" />
    <path fill="#0d1521" d="M0 9h25v24H0z" />
    <text x="12.5" y="19" text-anchor="middle" font-size="8" fill="#a2b9d1">IN</text>
    <text x="12.5" y="30" text-anchor="middle" font-size="10" fill={incoming ? '#ffcb60' : '#cbd8dc'}>
      {incoming}
    </text>
  </g>
  {#each bays as bay}
    {@const running = bayRunning(floor, bay)}
    {@const y = heights[bay]}
    {@const lane = sensors[`queue${bay}`]}
    {@const active = load(bay)}
    {@const busy = !running || lane >= capacity(floor)}
    {@const ink = !running ? '#a6acbc' : palette[bay]}
    {@const loaded = floor.parcels.filter((p) => p.delivered !== undefined && p.bay === bay).length}
    <g transform="translate(0 {y})">
      {@render belt(170, 0, 148, 0, !running)}
      <path fill="#0d1421" d="M196-27h112v15H196z" />
      <rect x="197" y="-26" width="15" height="13" fill={ink} />
      <text x="204" y="-16" text-anchor="middle" font-size="11" fill="#121729">{bay}</text>
      <text x="216" y="-16" font-size="10" fill={ink}>
        {bay === 'B' && !running ? 'TIL 70' : labels[bay]}
      </text>
      <text x="304" y="-16" text-anchor="end" font-size="10" fill={busy ? '#ff886d' : '#d5e0e4'}>
        {lane}/{capacity(floor)}
      </text>
      <!-- The staging pips mirror the actual number of parcels on the belt. -->
      {#each Array(capacity(floor)) as _, i}
        <rect x={201 + i * 16} y="10" width="12" height="3" fill={i < lane ? ink : '#334154'} />
      {/each}
      {#if buffer}
        <path fill={ink} d="M198 14h99v2h-99zM198 11h2v4h-2zM296 11h2v4h-2z" />
      {/if}
      <!-- Loading doors and tail lifts, with marked stacks inside the trailers. -->
      <path fill="#0b121d" d="M329-26h71v45h-71zM310-14h21v28h-21z" />
      <path fill="#576773" d="M311-12h17v24h-17zM332-24h68v41h-68z" />
      <path fill="url(#dock-stripe)" d="M311-12h17v3h-17zM311 9h17v3h-17zM332-22h3v36h-3z" />
      <rect x="314" y="-8" width="11" height="16" fill={motor ? '#b77841' : '#374254'} />
      <path fill="#111b2b" d="M339-22h61v35h-61z" />
      {#if running}
        <path fill={ink} d="M337-23h63v2h-63zM337 13h63v2h-63z" />
        <path fill="#293141" d="M340-17h60v24h-60z" />
        {#each Array(Math.min(6, loaded)) as _, i}
          <g transform="translate({387 - (i % 3) * 12} {i < 3 ? -1 : -12})">
            <path fill="#955036" d="M0 0h11v10H0z" />
            <path fill="#ca8550" d="M0 0h10v7H0z" />
            <path fill="#f7d1a1" d="M4 0h2v5H4z" />
          </g>
        {/each}
        <text x="346" y="-1" font-size="10" fill="#f8e5c5">{loaded}</text>
        <path fill="#131e28" d="M339 9h61v3h-61z" />
        <rect
          x="339"
          y="9"
          width={active ? Math.max(2, (61 * active.work) / loadTime(floor, bay)) : 0}
          height="3"
          fill={active && !accepts(floor.shop, bay, active) ? '#ff7066' : ink}
        />
        <rect x="334" y="-20" width="3" height="6" fill={busy ? '#ff7058' : '#5ff3be'} />
        {#if motor}
          <path fill="#fff3af" d="M322-6h-4l-3 7h4l-1 5 6-8h-4z" />
        {/if}
      {:else}
        <path fill="url(#dock-slat)" d="M336-21h64v33h-64z" />
        <path fill="url(#dock-stripe)" d="M336 10h64v4h-64z" />
        <path fill="#0e1523" d="M345-12h46v15h-46z" />
        <text x="368" y="-1" font-size="9" fill="#ff937c" text-anchor="middle">
          {bay === 'B' ? 'PAUSE' : 'OFF'}
        </text>
      {/if}
    </g>
  {/each}

  <!-- Scanner, transfer table and beam. -->
  <path fill="#101725" d="M148 98h45v30h-45zM108 47h54v46h-54z" />
  <path fill="#596574" d="M110 49h50v42h-50z" />
  <path fill="#141e29" d="M112 51h46v33h-46zM111 86h26v3h-26zM140 86h17v3h-17z" />
  <text x="135" y="62" text-anchor="middle" fill={issue ? '#ff886d' : '#86f4d8'} font-size="9">
    {floor.jam ? 'JAM' : issue ? 'WAIT' : fast ? 'LASER' : 'SCAN'}
  </text>
  <text x="135" y="77" text-anchor="middle" font-size="12" fill="#ffffff">
    {scanning || latest ? '#' + String((scanning ?? latest)!.id).padStart(3, '0') : '—'}
  </text>
  <path fill="#18232d" d="M155 90h3v12h-3zM143 91h3v6h8v2h-11z" />
  <path fill={fast ? '#51c7ff' : '#e8af56'} d="M148 99h22v26h-22z" />
  <path fill="#26404a" d="M150 102h19v20h-19zM171 103h19v18h-19z" />
  <path fill="#587080" d="M173 105h15v14h-15z" />
  <path fill="#b5c4cf" d="M175 107h11v10h-11z" />
  <g transform="translate(180 112) rotate({latest?.bay === 'A' ? -90 : latest?.bay === 'C' ? 90 : 0})">
    <path fill="#142435" d="M-3-4h3l4 4-4 4h-3l4-4z" />
  </g>
  <path fill={issue ? '#ff6348' : '#5af6cb'} d="M142 86h13v3h-13z" />
  <ellipse
    cx="158"
    cy="112"
    rx="28"
    ry="30"
    fill="url(#dock-beam)"
    opacity={scanning || latest || issue ? 0.9 : 0.26}
  />
  {#if floor.jam}
    <path fill="#431a1f" d="M114 139h52v32h-52z" />
    <path fill="url(#dock-stripe)" d="M114 139h52v4h-52zM114 167h52v4h-52z" />
    <text x="140" y="159" text-anchor="middle" font-size="13" fill="#ff967c">JAM</text>
  {:else}
    <path fill="none" stroke="#d9b26d" opacity=".7" d="M118 143h44v34h-44zM118 143l44 34m-44 0 44-34" />
  {/if}

  <!-- The dispatch worker watches the next departure. The clock counts the
       oldest outstanding rush manifest rather than running on wall time. -->
  <g transform="translate(339 190)">
    <path fill="#131c28" d="M0 33h23v4H0zM5 0h12v3h2v11h3v14h-4v8h-6v-9h-2v9H3v-8H0V13h4V3h1z" />
    <path fill="#7d4c3f" d="M6 6h10v9h-4v2H8v-3H6z" />
    <path fill="#d38c62" d="M4 7h8v5h3V9h2v3h-3v2h-4v-1H6v-2H4zM2 21h4v4H2zM17 21h3v4h-3z" />
    <path fill="#362937" d="M6 8h2v2H6z" />
    <path fill="#e78731" d="M3 6h2V3h3V1h8v2h2v3h1v2H3zM2 16h4v-2h3v4h4v-4h3v2h3v5h-3v6H6v-6H2z" />
    <path fill="#ffc450" d="M1 6h18v1H1zM6 2h4v3H6z" />
    <path fill="#e2e7a2" d="M8 16h2v5H8zM14 16h2v5h-2zM6 22h10v2H6z" />
    <path fill="#404863" d="M6 27h10v6h-3v-4h-3v4H6z" />
    <path fill="#111926" d="M26 1h35v31H26z" />
    <path fill="#3a4655" d="M28 3h33v1H28zM28 29h33v1H28z" />
    <text x="45" y="14" text-anchor="middle" fill="#afb7c0" font-size="8">{nextRush ? 'RUSH' : 'LOAD'}</text>
    <text x="45" y="25" text-anchor="middle" fill={nextRush ? palette.C : '#8af8d6'} font-size="10">
      {nextRush
        ? nextRush.due - floor.tick + 'm'
        : floor.parcels.filter((p) => p.location === 'delivered').length}
    </text>
  </g>
  {#each rolling as p (p.id)}
    {@const tone = hue(p)}
    {@const heavy = floor.shop === 'freight' && p.weight > 10}
    {@const rejected =
      p.location === 'loop' || (p.bay && load(p.bay) === p && !accepts(floor.shop, p.bay, p))}
    <g
      class="package"
      class:tracked={p.id === selected}
      style:transform={position(p)}
      role="button"
      tabindex="0"
      aria-label={'Parcel #' + p.id + ' · ' + p.location + (p.urgent ? ' · rush' : '')}
      onclick={() => inspect(p.id)}
      onkeydown={(e) => {
        if (e.key === 'Enter' || e.key === ' ') {
          e.preventDefault()
          inspect(p.id)
        }
      }}
    >
      <title>#{p.id} · {p.weight} kg · Destination {p.destination} · Due {p.due} min</title>
      <rect fill="transparent" x="-10" y="-12" width="20" height="23" />
      <path fill="#0b101ab0" d="M-8-6h18V9H-8z" />
      <path fill="#261924" d="M-9-9H9V8H-9z" />
      <path fill={heavy ? '#8a5849' : '#bc7040'} d="M-8-6H8V7H-8z" />
      <path fill={tone} d="M-8-8H8V4H-8z" />
      <path fill="#fff2c5" d="M-8-8H8v2H-8zM-1 4h3v3h-3z" />
      <text x="0" y="2" text-anchor="middle" font-size="10" fill="#081728">{mark(p)}</text>
      {#if p.urgent || rejected}
        <path fill={rejected ? '#f54f39' : palette.C} d="M2-11h8v8H2z" />
        <path fill="#2d1621" d="M5-10h2v3H5zM5-6h2v1H5z" />
      {/if}
      <path
        class="outline"
        fill="none"
        stroke="#fff8cb"
        stroke-width="2"
        d="M-11-5v-6h6M5-11h6v6M11 4v6H5M-5 10h-6V4"
      />
    </g>
  {/each}
  {#if scanning}
    <path
      pointer-events="none"
      stroke={issue ? '#ff4935' : '#88ffdc'}
      stroke-width="1"
      d="M148 104h22"
      class:laser={!!speed && !floor.done}
    />
  {/if}
</svg>

<style>
  .yard {
    display: block;
    width: 100%;
    flex-shrink: 0;
    background: #161d2a;
    font-family: var(--mono);
    font-weight: 700;
    user-select: none;
  }
  .package {
    transition: transform var(--step) linear;
    cursor: pointer;
    outline: none;
  }
  .outline {
    display: none;
  }
  .package:hover .outline,
  .package:focus-visible .outline,
  .tracked .outline {
    display: block;
  }
  .laser {
    animation: read 0.6s steps(6) alternate infinite;
  }
  @keyframes read {
    to {
      transform: translateY(11px);
    }
  }
</style>
