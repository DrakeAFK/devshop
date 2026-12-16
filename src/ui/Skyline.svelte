<script lang="ts">
  import Weather from './Weather.svelte'
  let { hour }: { hour: number } = $props()
  const night = $derived(hour < 6 || hour >= 19)
  const dusk = $derived(hour >= 16 && !night)
  // x, roof, width, antenna height
  const skyline = [
    [59, 32, 32, 11],
    [94, 52, 17, 5],
    [114, 26, 19, 20],
    [137, 43, 21, 0],
    [159, 35, 10, 6],
    [182, 50, 16, 4],
    [200, 32, 22, 4],
    [228, 44, 10, 7],
    [245, 38, 17, 3],
    [265, 26, 14, 6],
    [283, 49, 35, 5],
    [305, 15, 23, 18],
    [333, 34, 18, 4],
    [356, 24, 27, 8],
    [380, 19, 18, 8],
  ]
</script>

<defs>
  <linearGradient id="sky" x2="0" y2="1">
    <stop stop-color={night ? '#111730' : dusk ? '#4f4273' : '#496f99'} />
    <stop offset=".36" stop-color={night ? '#232755' : dusk ? '#b45f78' : '#88bbd0'} />
    <stop offset=".69" stop-color={night ? '#805083' : dusk ? '#ff9857' : '#ffcf9e'} />
    <stop offset="1" stop-color="#664768" />
  </linearGradient>
  <radialGradient id="haze">
    <stop stop-color={night ? '#9f75ff' : '#ffdfae'} stop-opacity=".75" />
    <stop offset="1" stop-color={night ? '#e080f1' : '#ffb169'} stop-opacity="0" />
  </radialGradient>
  <pattern id="windows" width="18" height="13" patternUnits="userSpaceOnUse">
    <path fill="#24314e" d="M1 1h15v2H1zM1 5h15v2H1zM1 9h15v2H1z" />
    <path fill={night ? '#ffe595' : '#ffdea6'} d="M2 1h2v2H2zM6 1h2v2H6zM10 5h5v2h-5zM6 9h3v2H6z" />
    <path fill="#6ec1dd" d="M10 1h2v2h-2zM2 5h2v2H2zM14 9h2v2h-2z" />
  </pattern>
  <pattern id="rail" width="17" height="10" patternUnits="userSpaceOnUse">
    <path fill="#142138" d="M0 0h17v2H0zM0 2h2l7 6h-2zM15 2h2l-7 6H8zM0 7h17v3H0z" />
  </pattern>
</defs>

<rect width="448" height="98" fill="url(#sky)" />
{#if night}
  {#each Array(45) as _, i}
    <rect x={62 + ((i * 41) % 340)} y={(i * i * 19) % 44} width="1" height="1" fill="#aec6ff" />
  {/each}
{:else}
  <path
    opacity=".4"
    fill="#ffe7c9"
    d="M57 22h40v-2h16v2h16v2H57zM104 25h66v-1h-66zM162 15h61v-2h-44v-2h-10v2h-7zM245 22h88v-2h-24v-2h-31v2h-33zM335 12h44v2h-44zM89 43h139v1H89zM253 33h58v1h-58z"
  />
{/if}
<ellipse cx={dusk ? 268 : 146} cy="43" rx="92" ry="62" fill="url(#haze)" />
<circle cx={dusk ? 273 : 147} cy={night ? 17 : 28} r={night ? 8 : 12} fill={night ? '#dbeafa' : '#fff2c4'} />
{#each Array(40) as _, i}
  {@const y = 35 + ((i * 23 + i * i) % 26)}
  <path
    transform="translate({51 + i * 9} {y})"
    fill={night ? '#403962' : dusk ? '#94526b' : '#79839a'}
    d="M0 55V0h3v-3h4v3h5v55z"
  />
{/each}
{#each skyline as [x, y, width, aerial], i}
  <g transform="translate({x} {y})">
    <path
      fill={night ? '#1d2346' : dusk ? '#604260' : '#425877'}
      d="M0 62V0h{width}v62zM2 1v-4h5v4zM4 0v{-aerial}h1V0z"
    />
    <rect width={width - 4} height={79 - y} y="2" x="2" fill="url(#windows)" opacity={night ? 0.9 : 0.48} />
    <rect x={i < 5 ? width - 2 : 0} y="0" width="2" height="66" fill={night ? '#67436c' : '#ad8b87'} />
    {#if aerial}
      <rect x="4" y={-aerial} width="1" height="2" fill="#ff5452" class:beacon={i % 3 === 0} />
    {/if}
  </g>
{/each}
<ellipse cx="209" cy="64" rx="171" ry="34" fill="url(#haze)" opacity=".65" />
<path fill="#1c2a41" d="M50 86V45h17V35h22v8h9v24h13v23zM315 90V60h26V48h16V35h33v55z" />
<path fill="url(#windows)" d="M69 38h17v32H69zM343 50h15v33h-15zM359 38h19v40h-19z" />
<path fill="#142033" d="M104 71V44h4v1h-2v26zM275 71V48h2v23zM360 71V31h2v40z" />
<g fill="none" stroke="#1b2237" stroke-width=".8">
  <path
    d="M50 27Q75 45 105 44Q203 65 276 48Q321 47 361 32L390 12M50 43Q80 50 105 47Q203 69 276 51Q321 50 361 38L390 22"
  />
</g>
<path fill="#ed6a39" d="M301 23h7v29h-7z" />
<path fill="#ffdf9b" d="M303 25h3v4h-3zM303 31h3v3h-3zM303 36h3v4h-3zM303 42h3v2h-3zM303 46h3v3h-3z" />
<g class="train">
  {#each [0, 43, 86] as x}
    <g transform="translate({x} 61)">
      <path fill="#27354a" d="M0 10V2h2V0h35v2h2v2h2v4h2v2z" />
      <path fill="#bbccd2" d="M1 8V2h35l4 6z" />
      <path fill="#dc6638" d="M1 7h39v2H1z" />
      <path fill="#28384e" d="M4 3h5v3H4zM11 3h5v3h-5zM18 3h5v3h-5zM25 3h5v3h-5zM34 3h4v3h-4z" />
      <path fill="#ffe48c" d="M4 3h5v2H4zM11 3h5v2h-5zM25 3h5v2h-5zM39 7h2v1h-2z" />
    </g>
  {/each}
</g>
<rect x="55" y="70" width="340" height="10" fill="url(#rail)" />
<path fill="#182136" d="M50 81h350v19H50zM113 76h6v10h-6zM316 76h6v10h-6z" />
<Weather x={58} y={0} width={327} height={88} />
<!-- Window returns and reflected light -->
<path fill="#0e1525" d="M94 0h6v91h-6zM183 0h6v91h-6zM251 0h5v91h-5zM329 0h6v91h-6zM59 87h324v5H59z" />
<path fill="#637484" d="M99 0h1v85h-1zM188 0h1v84h-1zM251 0h1v82h-1zM329 0h1v84h-1zM65 84h307v1H65z" />
<path fill="#b6e7ff" opacity=".09" d="M163 0h15l-68 87h-10zM201 0h4l-71 87h-4zM315 0h12l-70 87h-12z" />
<path fill="#121929" d="M57 2h333v3H57zM57 8h333v2H57z" />

<style>
  .train {
    transform: translateX(274px);
  }
  @media (prefers-reduced-motion: no-preference) {
    .train {
      animation: commute 23s linear -6s infinite;
    }
    .beacon {
      animation: beacon 3s steps(2) infinite;
    }
    @keyframes commute {
      from {
        transform: translateX(-125px);
      }
      36%,
      100% {
        transform: translateX(440px);
      }
    }
    @keyframes beacon {
      50% {
        opacity: 0.25;
      }
    }
  }
</style>
