<script lang="ts">
  import { game } from '../session.svelte'
  import { usage } from '../game/systems'
  import { shops } from '../game/studio'
  const w = $derived(game.world)
  const rack = $derived(w.owned.includes('rack'))
  const server = $derived(w.owned.includes('server'))
  const pro = $derived(w.dev === 'workstation')
  const installs = $derived(shops.filter((s) => w.studio.apps[s].license))
  const upgrades = $derived(shops.filter((s) => w.studio.apps[s].policy.revision > 1))
  const night = $derived(game.world.minute % 1440 >= 1140 || game.world.minute % 1440 < 360)
  const desktop = $derived(game.world.dev !== 'notebook')
  const buildings = [
    15, 21, 23, 34, 16, 15, 27, 20, 31, 34, 53, 24, 32, 20, 28, 14, 20, 30, 24, 26, 37, 18, 31,
  ]
  const code = ['#e88b73', '#e8d69c', '#87c2a7', '#a5ccc8', '#e9a067']
</script>

{#snippet plant(x: number, y: number, scale: number)}
  <g transform="translate({x} {y}) scale({scale})">
    <path
      fill="#243638"
      d="M-3 1v-11h-5v-2h-4v-4h-3v-8h6v3h4v3h2v-6h-2v-8h3v-4h4v6h2v13h2v-5h4v-3h6v6h-2v5h-3v3H6v2H2V1z"
    />
    <path
      fill="#497052"
      d="M-2-2v-12h-4v-3h-4v-3h-3v-3h5v3h3v3h4v-8h-2v-6h3v-3h1v6h2v12H1v6h2v-4h3v-6h4v-3h4v5h-2v4H8v2H5v4H0v6z"
    />
    <path fill="#a7ad5d" d="M-3-31h2v7h-2zM9-21h4v2H9v3H7v-4h2zM-13-23h5v2h-5zM-9-20h4v2h-4zM-2-14h2v7h-2z" />
    <path fill="#302d36" d="M-10-3h20v6H8v10H6v2H-6v-2h-2V3h-2z" />
    <path fill="#b95e43" d="M-9-2H9v4H7v10H5v1H-6V2h-3z" />
    <path fill="#e8995b" d="M-9-2H5v3H-9zM-6 4h8v8h-8z" />
    <path fill="#ffcb7b" d="M-8-2h6v1h-6zM-6 4h2v7h-2z" />
  </g>
{/snippet}
<svg
  class="scene"
  aria-label="Your desk overlooking the city"
  role="img"
  viewBox="0 0 384 134"
  preserveAspectRatio="xMidYMid slice"
  shape-rendering="crispEdges"
>
  <defs>
    <linearGradient id="sky" x2="0" y2="1">
      <stop stop-color={night ? '#232840' : '#ee9073'} />
      <stop offset=".75" stop-color={night ? '#8a6886' : '#ffe8a7'} />
    </linearGradient>
    <linearGradient id="wood">
      <stop stop-color="#593536" /><stop offset=".34" stop-color="#c07145" /><stop
        offset=".7"
        stop-color="#93503e"
      /><stop offset="1" stop-color="#412737" />
    </linearGradient>
    <radialGradient id="bulb">
      <stop stop-color="#ffc16b" stop-opacity=".65" /><stop
        offset="1"
        stop-color="#ffc16b"
        stop-opacity="0"
      />
    </radialGradient>
    <pattern id="glass" width="5" height="6" patternUnits="userSpaceOnUse">
      <path fill={night ? '#ffd574' : '#ffd597'} opacity=".75" d="M1 0h2v3H1z" />
    </pattern>
    <pattern id="keyboard" width="6" height="3" patternUnits="userSpaceOnUse">
      <path fill="#242432" d="M0 0h5v2H0z" />
    </pattern>
  </defs>
  <path fill="#56373c" d="M0 0h384v134H0z" />
  <path fill="#754340" d="M0 0h75v91H0zM290 0h94v91h-94z" />
  <path fill="#392731" d="M66 0h236v81H66z" />
  <path fill="url(#sky)" d="M72 0h224v74H72z" />
  <circle fill={night ? '#fff4c5' : '#fff7c7'} cx="231" cy="24" r="12" />
  {#if night}
    {#each Array(33) as _, i}<rect
        x={80 + ((i * 27) % 214)}
        y={2 + ((i * 23) % 39)}
        width="1"
        height="1"
        fill="#fff1cb"
      />{/each}
  {:else}
    <path
      fill="#ffca93"
      d="M71 13h17V8h11V5h15v3h8v8h6v3h10v2H71zM167 25h8v-4h16v-4h7v2h5v4h9v3h11v1h-56zM241 11h16V7h12V4h29v13h-57z"
    />
    <path
      fill="#ffe0a4"
      d="M72 19h23v-3h13v-4h7v4h5v4h21v3H72zM218 31h21v-2h7v-5h7v-3h14v4h5v4h25v6h-79zM151 9h24v2h-24z"
    />
    <path fill="#fff2c4" d="M113 24h38v1h-38zM231 34h42v2h-42zM183 28h26v1h-26z" />
    <path d="M204 12h2v1h1v1h1v-1h2v-1h1v2h-2v1h-3v-1h-2zM213 8h2v1h2V8h2v1h-1v1h-4V9h-1z" fill="#965653" />
  {/if}
  <path
    fill="#c57864"
    opacity=".7"
    d="M72 43h21v-5h13v4h12v5h25v-6h6v-3h12v5h26v-7h12v4h6v7h36v-4h14v-5h9v-4h9v-8h7v7h16v43H72z"
  />
  {#each buildings as h, i}
    <g transform="translate({73 + i * 10} {74 - h})">
      <path fill={['#866070', '#a7645d', '#805060', '#925057'][i % 4]} d="M0 0h12v{h}H0zM2 -3h5v3H2z" />
      <rect width="2" height={h} fill="#e18c62" />
      <rect x="3" y="3" width="8" height={h - 4} fill="url(#glass)" />
      {#if i % 4 === 2}<path fill="#714659" d="M5 -10h1v12H5zM3 -7h5v1H3z" />{/if}
    </g>
  {/each}
  <path fill="#544454" d="M77 57h21v6h22v-4h22v4h36v-6h11v-6h8v5h10v9h20v-8h11v6h21v-8h23v-6h14v28H77z" />
  {#each [79, 139, 246, 283] as x}
    <path fill="#53333a" d="M{x} 0h6v77h-6z" /><path fill="#a25845" d="M{x + 5} 0h2v77h-2z" />
  {/each}
  <path fill="#412932" d="M70 72h228v16H70z" />
  <path fill="#f89e64" d="M64 73h243v3H64z" /><path fill="#a05240" d="M64 76h242v4H64z" />
  <path fill="#382739" d="M0 0h95v12h-4v13h-5v13h-7v10h4v23h6v15H50V0z" />
  <path fill="#743944" d="M53 0h34v19h-4v10h-3v9h-6v12h6v15h3v20H56z" />
  <path fill="#ac5046" d="M68 0h9v14h-4v17h-3v9h-6v-9h2zM70 54h6v10h4v19h-6V69h-4z" />
  <path fill="#ec7750" d="M85 0h5v12h-3v12h-4V11h2zM75 32h5v6h-5zM62 45h19v4H62z" />
  <path fill="#382934" d="M290 0h94v98h-94z" />
  <path fill="#54343b" d="M298 0h86v25h-86zM298 31h86v55h-86z" />
  {#each [0, 1] as line}
    {#each [6, 8, 5, 7, 8, 4, 8, 7, 6] as width, i}
      <g transform="translate({301 + i * 9} {line * 32 + 24})">
        <rect
          y={-(13 + ((i * 5 + line * 2) % 11))}
          {width}
          height={13 + ((i * 5 + line * 2) % 11)}
          fill={['#bb6147', '#e5a05a', '#665465', '#49605e', '#98604d'][(line + i) % 5]}
        />
        <rect y="-6" {width} height="2" fill="#edaf73" opacity=".65" />
      </g>
    {/each}
    <path fill="#332633" d="M289 {24 + line * 32}h95v8h-95z" />
    <path fill="#96513e" d="M289 {24 + line * 32}h95v3h-95z" />
  {/each}
  <path fill="#382632" d="M0 5h49v50H0z" />
  <path fill="#97503d" d="M0 9h45v42H0z" />
  <path fill="#ffc26b" d="M5 13h15v14H5zM23 31h17v14H23z" />
  <path fill="#e9915b" d="M22 12h13v11H22zM10 33h9v12h-9z" />
  <path fill="#783635" d="M11 12h3v3h-3zM27 11h3v3h-3zM31 30h3v3h-3z" />
  {#each upgrades as s, i}
    <g transform="translate({5 + 8 * (i % 5)} {15 + 18 * Math.floor(i / 5)})">
      <title>{s} update delivered</title>
      <path fill="#643340" d="M1 0h5v9h-2v-2h-2v2h-1z" />
      <path fill="#f49740" d="M0 1h7v4H0zM1 0h5v6H1z" />
      <path fill="#ffe29c" d="M1 1h5v3h-5zM2 0h3v5h-3z" />
    </g>
  {/each}
  {@render plant(262, 65, 0.69)}
  {@render plant(119, 63, 0.78)}
  <path fill="#2a202c" d="M0 89h384v45H0z" />
  <path fill="url(#wood)" d="M0 91h384v43H0z" />
  <path fill="#e08c50" d="M45 91h255v3H45zM125 96h127v1H125zM92 104h63v2H92z" />
  <path fill="#592f36" d="M0 101h384v1H0zM0 115h384v1H0zM0 131h384v2H0z" />
  {#each Array(75) as _, i}
    <rect
      x={(i * 37) % 384}
      y={93 + ((i * 13) % 38)}
      width={4 + ((i * 3) % 28)}
      height="1"
      fill={i % 3 ? '#441f30' : '#ffb65f'}
      opacity=".32"
    />
  {/each}
  <path fill="#ffb959" opacity=".22" d="M122 91h44l-61 43H39zM201 91h17l-44 43h-27zM243 91h35l-37 43h-38z" />
  <!-- articulated desk lamp -->
  <path
    fill="#252332"
    d="M40 93h8v-5h12V66h-4v-9h4V43h4v-5h4v-5h5v-4h5v-4h11v5h-8v4h-5v5h-5v4h-5v14h4v8h-4v23h11v4h6v5H40z"
  />
  <path fill="#c17b49" d="M61 45h2v13h-2zM61 69h2v19h-2zM61 60h5v3h-5zM48 92h22v2H48z" />
  <circle cx="102" cy="57" r="43" fill="url(#bulb)" />
  <path fill="#ffcf74" opacity=".16" d="M81 42l36-8 36 62H76z" />
  <path fill="#272433" d="M76 27h5v-8h9v4h11v4h6v5h5v6h-6v3H95v4H76V34h-3v-5h3z" />
  <path fill="#bc5d36" d="M80 27h18v3h6v4h4v3h-7v2H90v3H78V31h2z" />
  <path fill="#ffaf4a" d="M82 27h12v2H82zM79 31h3v8h-3z" />
  <path fill="#ffe599" d="M81 42h10v-3h11v-2h8v3h-6v2h-6v4H87v-1h-6z" />
  <path fill="#fff6be" d="M88 43h11v4h-3v2h-6v-2h-2z" />
  <!-- books and coffee -->
  <path fill="#2a2130" d="M0 78h36v8h4v8h-3v5h6v10H0zM77 109h56v4H77z" />
  <path fill="#ce7645" d="M0 79h34v5H0zM0 99h40v7H0z" />
  <path fill="#758275" d="M0 87h37v7H0z" />
  <path fill="#ffcd80" d="M5 80h27v3H5zM11 89h24v4H11zM7 101h29v4H7z" />
  <g class="steam" fill="#ffe3ae" opacity=".64">
    <path d="M100 84v-6h-2v-6h2v-5h2v7h-2v3h2v7zM106 82v-5h2v-6h2v7h-2v4z" />
  </g>
  <path fill="#332637" d="M91 87h25v19h-3v5H94v-3h-4v-3h-8v-3h-2V92h3v-2h8z" />
  <path fill="#edaa69" d="M92 88h22v17h-3v4H96v-3h-4v-5h-7v-2h-2v-5h2v-2h7z" />
  <path fill="#fff0b2" d="M93 88h21v3H93zM107 92h6v12h-3v3h-4z" />
  <path fill="#683c34" d="M95 88h16v2H95zM86 95h6v4h-6z" />
  <path fill="#ad573c" d="M98 96h2v1h2v-1h2v4h-2v2h-2v-2h-2z" />
  <!-- computer -->
  <path fill="#352433" d="M120 113h138v5H120z" />
  <g transform={desktop ? 'translate(-17 -14) scale(1.09)' : ''}>
    <path fill="#211f2d" d="M139 36h104v3h3v62H136V39h3z" />
    <path fill="#726270" d="M140 38h102v1H140zM137 40h1v58h-1z" />
    <path fill="#182935" d="M142 43h98v49h-98z" />
    <path fill="#334351" d="M142 43h98v5h-98zM142 48h17v44h-17z" />
    {#each [0, 1, 2] as j}<rect x={144 + j * 4} y="44" width="2" height="2" fill={code[j]} />{/each}
    {#each Array(10) as _, i}
      <rect x="145" y={51 + i * 4} width={5 + (i % 4) * 2} height="1" fill="#788089" />
      <rect x={164 + (i % 4) * 4} y={51 + i * 4} width={6 + ((i * 5) % 14)} height="2" fill={code[i % 5]} />
      <rect
        x={173 + (i % 4) * 4 + ((i * 5) % 14)}
        y={51 + i * 4}
        width={4 + ((i * 7) % 12)}
        height="2"
        fill={code[(i + 2) % 5]}
      />
    {/each}
    <path fill="#111e29" d="M211 49h28v42h-28z" />
    <path fill="#61b99c" d="M214 53h3v2h-3zM218 55h2v2h-2zM214 57h3v2h-3zM223 57h6v2h-6z" />
    {#each installs as s, i}
      <rect
        x="214"
        y={63 + 2 * i}
        width={w.studio.apps[s].license?.host === 'client' ? 9 : 18}
        height="1"
        fill={w.studio.apps[s].license?.host === 'client' ? '#d6a263' : '#66eec4'}
      />
    {/each}
    {#if w.owned.includes('ram') && !desktop}
      <path fill="#2d745d" d="M143 94h16v4h-16z" />
      <path fill="#7ceeaf" d="M144 95h3v2h-3zM149 95h3v2h-3zM154 95h3v2h-3z" />
    {/if}
    <path fill="#ffe082" d="M191 39h2v2h-2zM191 95h3v2h-3z" />
  </g>
  <path fill="#2b2331" d="M135 100h111v2h3v3h4v3h4v7H125v-7h4v-3h3v-3h3z" />
  <path fill="#847482" d="M136 100h109v3h4v3h3v3h3v2H127v-2h4v-3h3v-3h2z" />
  <path fill="url(#keyboard)" d="M138 101h105v2h4v4H134v-3h4z" />
  <path fill="#514557" d="M175 108h32v3h-32zM128 112h125v2H128z" />
  <path fill="#ffcb76" d="M132 112h34v1h-34zM245 112h4v1h-4z" />
  {#if pro}
    <!-- Portrait monitor with a live capacity chart -->
    <g transform="translate(254 16)">
      <path fill="#252030" d="M0 0h45v71H27v6h9v3H9v-3h10v-6H0z" />
      <path fill="#575164" d="M1 1h43v1H2v66H1zM19 72h3v5h-3z" />
      <path fill="#122637" d="M4 4h37v61H4z" />
      <path fill="#2f4955" d="M4 4h37v6H4zM6 34h32v1H6z" />
      {#each [6, 10, 14] as x, i}<rect {x} y="6" width="2" height="2" fill={code[i]} />{/each}
      {#each Array(8) as _, i}
        {@const height = i < installs.length ? 13 + ((i * 13) % 7) : 3}
        <rect
          x={7 + 4 * i}
          y={33 - height}
          {height}
          width="3"
          fill={i < installs.length ? '#68d2b3' : '#425967'}
        />
        <rect x="7" y={39 + i * 3} width={6 + ((i * 3) % 8)} height="1" fill={code[i % 5]} />
        <rect x="23" y={39 + i * 3} width={13 - i} height="1" fill="#9bb6b7" />
      {/each}
      <path fill="#e6b365" d="M21 67h3v1h-3z" />
    </g>
  {:else if desktop}
    <path fill="#262432" d="M265 47h34v53h-34z" />
    <path fill="#514659" d="M267 49h29v48h-29z" />
    <path fill="#2b2b39" d="M270 52h23v6h-23zM270 61h23v3h-23zM270 69h23v24h-23z" />
    <path
      fill="#81d8c8"
      d="M288 54h3v2h-3zM275 73h13v2h-13zM273 75h2v12h-2zM288 75h2v12h-2zM275 87h13v2h-13z"
    />
  {:else if !rack && !server}
    {@render plant(303, 78, 1.3)}
  {/if}
  {#if server || rack}
    {@const slots =
      usage(w, rack ? 'rack' : 'server').slots + (rack && server ? usage(w, 'server').slots : 0)}
    <g transform="translate({desktop ? 301 : 271} {rack ? 11 : 55})">
      <path fill="#282433" d="M0 0h44v{rack ? 88 : 44}H0z" />
      <path fill="#534e65" d="M2 2h40v{rack ? 83 : 39}H2z" />
      {#each Array(rack ? 10 : 4) as _, i}
        <g transform="translate(4 {5 + i * 8})">
          <path fill="#1a202f" d="M0 0h36v6H0z" />
          <path fill="#544c59" d="M2 2h14v1H2zM2 4h14v1H2z" />
          <rect x="26" y="2" width="3" height="2" fill={i < slots ? '#64e8ab' : '#53676f'} />
          <rect x="31" y="2" width="2" height="2" fill="#ecad57" class:blink={i < slots} />
        </g>
      {/each}
    </g>
  {/if}
  <path fill="#332533" d="M317 83h15V68h6v13h4V62h6v22h5v20h-36z" />
  <path fill="#a96248" d="M320 85h30v16h-30zM333 69h3v16h-3z" />
  <path fill="#efac68" d="M343 62h2v22h-2zM320 85h12v15h-12z" />
  <path fill="#392337" d="M276 103h55l22 25h-64z" />
  <path fill="#ae7258" d="M274 102h55l17 22h-60z" />
  <path fill="#f6ca83" d="M272 100h54l16 21h-58z" />
  <path fill="#ffe1a3" d="M272 100h23l13 21h-24z" />
  <path fill="#b87953" d="M297 100h2l13 21h-2zM280 105h14v1h-14zM283 108h13v1h-13zM285 111h10v1h-10z" />
  <path fill="#4e3840" d="M325 103h3l-5 16h-3z" />
  <path fill="#1f1b2c" d="M0 121h25v3h17v4h34v6H0zM363 0h21v134h-28v-21h8V91h-6V73h9z" />
  {@render plant(369, 105, 1.9)}
  {#each w.plans.filter((a) => a !== 'free') as agent, i}
    <g transform="translate({16 + 22 * i} 92)">
      <path fill="#292436" d="M2 5h6V0h2v5h6v3h2v8h-3v5H3v-5H0V8h2z" />
      <path fill={agent === 'pro' ? '#8ccdbb' : '#bc9ceb'} d="M3 7h12v7H3zM5 15h8v4H5zM8 1h2v2H8z" />
      <path fill="#352a48" d="M5 9h2v3H5zM11 9h2v3h-2z" />
    </g>
  {/each}
  {#if night}<rect width="384" height="134" fill="#28215e" opacity=".25" />{/if}
</svg>

<style>
  @media (prefers-reduced-motion: no-preference) {
    .blink {
      animation: blink 2s steps(2, end) infinite;
    }
    g:nth-child(even) .blink {
      animation-delay: -0.8s;
    }
    @keyframes blink {
      0%,
      30%,
      80% {
        opacity: 1;
      }
      40%,
      65% {
        opacity: 0.2;
      }
    }
  }
</style>
