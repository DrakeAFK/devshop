<script lang="ts">
  import { vanCapacity, type DispatchBoard } from '../../game/dispatch'

  let { board, selected, inspect }: { board: DispatchBoard; selected?: number; inspect: (id: number) => void } =
    $props()

  const coords: Record<number, [number, number]> = {
    0: [94, 90],
    1: [200, 48],
    2: [276, 138],
    3: [362, 54],
  }
  const staged = $derived(board.orders.filter((o) => o.status === 'staged'))
  const courierActive = $derived(
    board.orders.some((o) => o.status === 'enroute' && o.assignedTo === 'courier'),
  )
  const cap1 = $derived(vanCapacity('van1', board.gear))
  const cap2 = $derived(vanCapacity('van2', board.gear))

  const curb: Record<number, [number, number]> = {
    1: [200, 74],
    2: [276, 110],
    3: [362, 80],
  }
  function vanPos(van: DispatchBoard['vans']['van1'], idlePos: [number, number], offsetY: number): [number, number] {
    if (van.zone === 0 || van.freeAt <= van.departedAt) return idlePos
    const ratio = Math.min(1, Math.max(0, (board.tick - van.departedAt) / (van.freeAt - van.departedAt)))
    const leg = ratio <= 0.5 ? ratio * 2 : (1 - ratio) * 2
    const [x0, y0] = coords[0]
    const [x1, y1] = curb[van.zone] ?? curb[1]
    return [Math.round(x0 + (x1 - x0) * leg), Math.round(y0 + (y1 - y0) * leg + offsetY * (1 - leg))]
  }

  const p1 = $derived(vanPos(board.vans.van1, [54, 128], -10))
  const p2 = $derived(vanPos(board.vans.van2, [54, 150], 10))
</script>

<svg viewBox="0 0 420 204" shape-rendering="crispEdges" class="dispatchMap" role="img" aria-label="Riverside delivery route map">
  <rect width="420" height="204" fill="#101828" />
  <!-- River & shoreline -->
  <path fill="#182a45" d="M0 168q110-10 220 4t200-8v40H0z" />
  <path fill="#27466b" opacity=".5" d="M24 180h48v2H24zM140 186h64v2h-64zM290 178h70v2h-70z" />
  <!-- Road network -->
  <path fill="none" stroke="#283146" stroke-width="13" stroke-linejoin="round" d="M94 90 200 48 362 54M94 90 276 138 362 54M200 48 276 138" />
  <path fill="none" stroke="#c8b47c" stroke-width="1.2" stroke-dasharray="6 6" d="M94 90 200 48 362 54M94 90 276 138 362 54M200 48 276 138" />

  <!-- Depot & idle loading bays -->
  <g transform="translate(14 68)">
    <rect width="78" height="44" rx="2" fill="#1b2335" stroke="#ffbf56" stroke-width="1.4" />
    <text x="39" y="16" text-anchor="middle" fill="#ffbf56" font-size="9" font-family="IBM Plex Mono,monospace" font-weight="700">DEPOT</text>
    <text x="39" y="29" text-anchor="middle" fill="#b7c6db" font-size="7.5" font-family="IBM Plex Mono,monospace">
      Staged {staged.length}/8
    </text>
    {#if board.jam}
      <text x="39" y="40" text-anchor="middle" fill="#ff7466" font-size="7.5" font-family="IBM Plex Mono,monospace" font-weight="700">DOCK JAM</text>
    {/if}
  </g>
  <rect x="14" y="116" width="78" height="46" rx="2" fill="#131a29" stroke="#2b3750" stroke-width="1" />

  <!-- Zones 1, 2, 3 -->
  {#each [
    [1, 'Z1 · BAKERY', '#ffb671', 200, 48],
    [2, 'Z2 · CYCLES', '#6ee7d4', 276, 138],
    [3, 'Z3 · HARBOR', '#9ecaff', 362, 54],
  ] as [z, label, color, cx, cy]}
    {@const done = board.orders.filter((o) => o.zone === z && (o.status === 'delivered' || o.status === 'late')).length}
    {@const activeCount = board.orders.filter((o) => o.zone === z && o.status === 'enroute').length}
    <g transform="translate({Number(cx) - 48} {Number(cy) - 20})">
      <rect width="96" height="38" rx="3" fill="#151d2e" stroke={String(color)} stroke-width="1.4" />
      <text x="48" y="15" text-anchor="middle" fill={String(color)} font-size="8" font-family="IBM Plex Mono,monospace" font-weight="700">
        {label}
      </text>
      <text x="48" y="29" text-anchor="middle" fill="#c7d3e3" font-size="7.5" font-family="IBM Plex Mono,monospace">
        {done} done · {activeCount} out
      </text>
    </g>
  {/each}

  <!-- Van 1 (Agile) -->
  <g transform="translate({p1[0] - 28} {p1[1] - 8})">
    <rect width="56" height="16" rx="2" fill="#1e443b" stroke="#72e6b8" stroke-width="1.4" />
    <text x="28" y="11" text-anchor="middle" fill="#72e6b8" font-size="7.5" font-family="IBM Plex Mono,monospace" font-weight="700">
      V1 {board.vans.van1.load}/{cap1}kg
    </text>
  </g>

  <!-- Van 2 (Cargo) -->
  <g transform="translate({p2[0] - 28} {p2[1] - 8})">
    <rect width="56" height="16" rx="2" fill="#423119" stroke="#ffbf56" stroke-width="1.4" />
    <text x="28" y="11" text-anchor="middle" fill="#ffbf56" font-size="7.5" font-family="IBM Plex Mono,monospace" font-weight="700">
      V2 {board.vans.van2.load}/{cap2}kg
    </text>
  </g>

  {#if courierActive}
    <g transform="translate(120 98)">
      <rect width="78" height="16" rx="3" fill="#261f42" stroke="#c9adff" stroke-width="1" />
      <text x="39" y="11" text-anchor="middle" fill="#c9adff" font-size="7.5" font-family="IBM Plex Mono,monospace">
        COURIER OUT
      </text>
    </g>
  {/if}

  <!-- Recent orders strip along top-left -->
  {#each board.orders.filter((o) => o.status === 'staged' || o.status === 'enroute').slice(0, 5) as o, i}
    <g
      transform="translate({14 + i * 26} 10)"
      style="cursor:pointer"
      onclick={() => inspect(o.id)}
      role="button"
      tabindex="0"
      onkeydown={(e) => e.key === 'Enter' && inspect(o.id)}
    >
      <rect
        width="22"
        height="16"
        rx="2"
        fill={o.urgent ? '#4b232a' : '#1b263b'}
        stroke={selected === o.id ? '#fff' : o.status === 'staged' ? '#ff99ae' : '#6ee7d4'}
      />
      <text x="11" y="11" text-anchor="middle" fill="#eef4ff" font-size="7.5" font-family="IBM Plex Mono,monospace">
        Z{o.zone}
      </text>
    </g>
  {/each}
</svg>

<style>
  .dispatchMap {
    display: block;
    width: 100%;
    height: auto;
    border-bottom: 1px solid var(--line);
  }
</style>
