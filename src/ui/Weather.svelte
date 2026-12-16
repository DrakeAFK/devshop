<script lang="ts">
  import { day } from '../game/content'
  import { game } from '../session.svelte'

  let { x, y, width, height }: { x: number; y: number; width: number; height: number } = $props()
  const id = $props.id()
  // One local forecast across all windows. Weather never changes earnings or
  // consumes randomness used to generate client requests.
  const w = $derived(game.world)
  const date = $derived(day(w.minute))
  const block = $derived(Math.floor((w.minute % 1440) / 360))
  const wet = $derived(
    (date === 2 && block < 2) ||
      (date > 2 && ((Math.imul(date, 16777619) ^ w.seed ^ Math.imul(block, 1103515245)) >>> 0) % 5 === 0),
  )
</script>

{#if wet}
  <svg {x} {y} {width} {height} overflow="hidden" aria-hidden="true">
    <defs>
      <pattern
        {id}
        patternUnits="userSpaceOnUse"
        width="64"
        height="44"
        patternTransform="matrix(1 0 -0.18 1 0 0)"
      >
        <path
          fill="#cee5ff"
          opacity=".58"
          d="M4 11h1v4H4zM3 15h1v3H3zM29 2h1v3h-1zM51 31h1v4h-1zM50 35h1v4h-1z"
        />
        <path
          fill="#cee5ff"
          opacity=".32"
          d="M21 28h1v3h-1zM20 31h1v2h-1zM43 10h1v5h-1zM61 16h1v4h-1zM9 39h1v3H9z"
        />
      </pattern>
    </defs>
    <rect {width} {height} fill="#28385a" opacity=".38" />
    <rect class="rain" x="-64" y="-70" width={width + 128} height={height + 140} fill={'url(#' + id + ')'} />
  </svg>
{/if}

<style>
  @media (prefers-reduced-motion: no-preference) {
    .rain {
      animation: rainfall 0.55s steps(24) infinite;
    }
    @keyframes rainfall {
      to {
        transform: translate(-7.92px, 44px);
      }
    }
  }
</style>
