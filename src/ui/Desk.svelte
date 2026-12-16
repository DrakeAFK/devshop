<script lang="ts">
  import { game } from '../session.svelte'
  import { usage } from '../game/systems'
  import { shops } from '../game/studio'
  import { dispatchIds } from '../game/dispatch'
  import { isWarehouse } from '../game/warehouseCatalog'
  import { day } from '../game/content'
  import Skyline from './Skyline.svelte'

  const w = $derived(game.world)
  const loft = $derived(w.decor.includes('loft'))
  const hasPlant = $derived(w.decor.includes('plant'))
  const hasLamp = $derived(w.decor.includes('lamp'))
  const hasEspresso = $derived(w.decor.includes('espresso'))
  const hasMonitors = $derived(w.decor.includes('monitors'))
  const rack = $derived(w.owned.includes('rack'))
  const server = $derived(w.owned.includes('server'))
  const pro = $derived(w.dev === 'workstation')
  const desktop = $derived(w.dev !== 'notebook')
  const installs = $derived([
    ...shops.flatMap((s) => {
      const plan = isWarehouse(s) ? w.freight.sites[s].live : w.studio.apps[s].license
      return plan ? [plan.host] : []
    }),
    ...dispatchIds.flatMap((d) => {
      const live = w.dispatch.routes[d].live
      return live ? [live.host] : []
    }),
  ])
  const bakery = $derived(w.studio.apps.C01)
  const firstDay = $derived(bakery.deliveredAt !== undefined && day(bakery.deliveredAt) === day(w.minute))
  const upgrades = $derived(shops.filter((s) => w.studio.apps[s].policy.revision > 1))
  const hasDispatch = $derived(dispatchIds.some((d) => !!w.dispatch.routes[d].accepted))
  const syntax = ['#ffad6e', '#9ecaff', '#69ead0', '#bac6ec', '#e586b9']
</script>

<svg
  class="scene"
  aria-label="Your workshop overlooking the elevated railway"
  role="img"
  viewBox="0 0 448 156"
  shape-rendering="crispEdges"
>
  <defs>
    <linearGradient id="bench" x2="0" y2="1">
      <stop stop-color="#583f3d" /><stop offset=".48" stop-color="#382f3a" /><stop
        offset="1"
        stop-color="#161923"
      />
    </linearGradient>
    <linearGradient id="wall">
      <stop stop-color="#0b101d" /><stop offset=".75" stop-color="#252836" /><stop
        offset="1"
        stop-color="#54505a"
      />
    </linearGradient>
    <radialGradient id="worklight">
      <stop stop-color="#ffe295" stop-opacity=".93" /><stop
        offset=".28"
        stop-color="#ff9b3c"
        stop-opacity=".57"
      /><stop offset="1" stop-color="#ff7537" stop-opacity="0" />
    </radialGradient>
    <radialGradient id="blueLight">
      <stop stop-color="#51beeb" stop-opacity=".42" /><stop
        offset="1"
        stop-color="#4865b6"
        stop-opacity="0"
      />
    </radialGradient>
    <pattern id="vents" width="4" height="3" patternUnits="userSpaceOnUse">
      <path fill="#080e18" d="M0 0h3v2H0z" />
    </pattern>
    <pattern id="keys" width="6" height="4" patternUnits="userSpaceOnUse">
      <path fill="#111624" d="M0 0h5v3H0z" />
      <path fill="#344761" d="M1 0h4v1H1z" />
    </pattern>
    <pattern id="holes" width="6" height="6" patternUnits="userSpaceOnUse">
      <path fill="#090f1c" d="M0 0h2v2H0z" />
    </pattern>
    <pattern id="loftBrick" width="12" height="8" patternUnits="userSpaceOnUse">
      <path fill="#382529" d="M0 0h11v3H0zM6 4h5v3H6zM0 4h5v3H0z" />
    </pattern>
  </defs>
  <Skyline hour={Math.floor(w.minute / 60) % 24} />
  <!-- Equipment rails or brick loft columns either side of the window -->
  <path fill={loft ? '#28191e' : 'url(#wall)'} d="M0 0h75v104H0z" />
  <path fill={loft ? '#28191e' : '#1b2030'} d="M366 0h82v101h-82z" />
  <path fill={loft ? 'url(#loftBrick)' : 'url(#holes)'} opacity={loft ? '.65' : '1'} d="M0 0h67v100H0zM377 0h71v100h-71z" />
  {#if loft}
    <path fill="#1b2334" d="M56 0h336v4H56z" />
    <path fill="#ffba64" opacity=".2" d="M75 0h291v2H75z" />
  {/if}
  <path fill="#090e18" d="M67 0h6v94h-6zM368 0h9v97h-9zM0 36h61v5H0zM0 76h66v5H0z" />
  <path fill="#3c4450" d="M73 0h3v89h-3zM366 0h2v90h-2zM0 35h62v1H0zM0 74h61v2H0z" />
  <path fill="#141921" d="M0 0h57v34H0z" />
  <path fill="#535058" d="M4 4h48v26H4z" />
  <path fill="#161d2a" d="M6 6h43v21H6z" />
  <!-- Shop sign -->
  <path fill="#ffb62e" d="M16 9h6l7 8-7 8h-6l7-8zM29 21h11v4H29z" />
  <ellipse cx="25" cy="16" rx="27" ry="25" fill="url(#worklight)" opacity=".23" />
  {#each upgrades as shop, i}
    <rect x={6 + i * 9} y="31" width="6" height="2" fill="#ffad3a">
      <title>{shop} update delivered</title>
    </rect>
  {/each}
  <!-- Logic analyzer and supply -->
  <path fill="#413d48" d="M0 46h48v27H0zM0 81h55v20H0z" />
  <path fill="#171927" d="M0 49h29v21H0zM32 50h13v6H32zM0 83h52v16H0z" />
  <path fill="#123139" d="M0 51h26v17H0z" />
  <path fill="none" stroke="#5cf2cb" stroke-width="1.2" d="M0 62h5v-7h4v7h6v-7h4v7h5" />
  <path fill="#0c111d" d="M34 61h7v7h-7zM4 85h28v9H4z" />
  <path fill="#c38751" d="M34 52h4v2h-4zM6 87h8v4H6zM17 87h2v4h-2zM21 87h7v4h-7z" />
  <path fill="#89837b" d="M35 61h4v4h-4zM36 86h5v6h-5zM44 86h5v6h-5z" />
  <!-- Hanging tools, leads and closed-back headphones -->
  <g fill="none" stroke="#0a101d" stroke-width="3">
    <path d="M389 0v29q0 19 14 19t14-19V0M383 0v28q0 30 23 30t23-30V0" />
    <path d="M334 0q10 21 36 19t54-19M57 0q0 21 20 22t21-22" stroke-width="1.6" />
  </g>
  <path fill="#0a101c" d="M376 25h11V12h5V7h20v5h6v14h4v17h-11V15h-5v-3h-11v4h-3v28h-12V32h-4z" />
  <path
    fill="#546079"
    d="M384 24v-9h3v-5h5V6h18v3h5v6h-3v-4h-5V9h-14v4h-4v12zM380 26h6v13h-6zM412 24h5v15h-5z"
  />
  <path fill="#b66834" d="M380 28h2v10h-2zM412 26h2v11h-2z" />
  <path fill="#383745" d="M338 91h110v6H338zM374 59h74v3h-74z" />
  {#each ['#b26139', '#577497', '#d89a48', '#4a777c'] as color, i}
    <g transform="translate({403 + i * 10} 55)">
      <path fill="#0b111d" d="M0 0h7v16H5v17H2V16H0z" />
      <path fill={color} d="M0 0h5v12H0z" />
      <path fill="#9493a0" d="M2 16h2v15H2z" />
    </g>
  {/each}
  <!-- Work surface, edge light and scuffs -->
  <path fill="url(#bench)" d="M0 98h448v58H0z" />
  <path
    fill="#92624c"
    d="M24 98h348v2H24zM74 102h111v1H74zM0 116h117v1H0zM21 136h93v1H21zM342 104h47v1h-47zM361 138h73v1h-73z"
  />
  <path fill="#171722" d="M0 111h448v1H0zM0 133h448v2H0zM0 151h448v5H0z" />
  <ellipse cx="96" cy="114" rx="104" ry="41" fill="url(#worklight)" opacity=".66" />
  <path
    fill="#fdb369"
    opacity=".48"
    d="M54 114h28v1H54zM67 119h29v1H67zM12 107h70v1H12zM102 145h32v1h-32zM72 132h69v1H72z"
  />
  <path fill="#111621" d="M151 106h150l38 38H112z" />
  <path fill="#232636" d="M115 143h222v1H115z" />
  <ellipse cx="224" cy="119" rx="101" ry="32" fill="url(#blueLight)" />
  <!-- Articulated task lamp -->
  <path fill="#0e1420" d="M34 105v-6h22L39 58v-9L92 20h10v8L49 55l17 44h15v6z" />
  <path fill="none" stroke="#9a6d51" stroke-width="2" d="M65 99 46 54l49-28M38 100h41M60 99 41 54l52-29" />
  <path fill="#242431" d="M37 50h12v10H37zM91 19h12v10H91zM39 101h39v2H39z" />
  <path fill="#dfa066" d="M42 52h4v4h-4zM95 21h4v4h-4z" />
  <path fill="#101622" d="M101 24h11v6h6v5h5v6h-4v4H87v-7h5v-6h6v-5h3z" />
  <path fill="#42414c" d="M102 27h8v4h-8zM98 32h17v3H98zM92 36h28v3H92z" />
  <path fill="#ffb95e" d="M89 42h32v3H89zM97 45h15v4H97z" />
  <path fill="#ffb648" opacity=".14" d="M91 45h28l48 62H51z" />
  <ellipse cx="105" cy="50" rx="48" ry="50" fill="url(#worklight)" />
  <path fill="#fff3aa" d="M90 42h30v2H90zM99 44h12v4H99z" />
  <!-- Coffee, espresso machine, desk fern, and client keepsakes -->
  {#if hasEspresso}
    <g transform="translate(56 76)">
      <title>Espresso Machine</title>
      <path fill="#101521" d="M0 0h21v28H0z" />
      <path fill="#6d788c" d="M2 2h17v10H2z" />
      <path fill="#383e4e" d="M4 12h13v11H4z" />
      <path fill="#d4894d" d="M9 13h7v3H9zM2 4h3v2H2z" />
      <rect x="15" y="4" width="2" height="2" fill="#5cf2cb" />
      <path fill="#b9c3d4" d="M5 24h11v3H5z" />
    </g>
  {/if}
  {#if hasPlant}
    <g transform="translate(122 83)">
      <title>Desk Fern</title>
      <path fill="#0d131f" d="M3 16h12v10H3z" />
      <path fill="#b8603c" d="M4 17h10v8H4z" />
      <path fill="#dc7d4f" d="M3 16h12v2H3z" />
      <path fill="#3ca36e" d="M7 6h3v10H7zM2 8h4v6H2zM11 9h4v5h-4zM5 3h7v4H5z" />
      <path fill="#6be297" d="M8 4h2v9H8zM3 9h3v3H3zM12 10h2v2h-2z" />
    </g>
  {/if}
  <path fill="#181723" d="M80 117h48v3H80zM83 89h32v30H87v-9h-9v-3h-3V94h8z" />
  <path fill="#b57247" d="M80 98h5v9h-5z" />
  <path fill="#3c3234" d="M86 92h26v23H89z" />
  <path fill="#f9ba66" d="M83 89h31v2H83zM86 92h4v19h-2zM97 98h5v7h-5zM105 98h2v7h-2z" />
  <path
    class="steam"
    fill="#ffe9ba"
    opacity=".5"
    d="M96 86v-5h-2v-6h2v-5h2v6h-2v4h2v6zM104 86v-8h2v-4h2v5h-2v7z"
  />
  {#if bakery.accepted}
    <!-- Mara's box on delivery day and her bakery sticker on the mug. -->
    <g>
      <title>Maple Street Bakery</title>
      <path fill="#d16947" d="M91 100h18v11H91z" />
      <path fill="#ffce88" d="M93 102h14v7H93z" />
      <path fill="#793927" d="M95 108v-5h2v1h2v1h1v-1h2v-1h2v5h-2v-2h-1v1h-3v-1h-1v2z" />
      {#if firstDay && bakery.policy.revision === 1}
        <path fill="#130f20" d="M77 126h42l14 8H89z" />
        <path fill="#b95938" d="M80 114h29v15H90z" />
        <path fill="#eb9a54" d="M90 116h26v13H90z" />
        <path fill="#ffe0ac" d="M79 111h26l12 6v3H89l-10-6z" />
        <path fill="#e58446" d="M89 111h4l12 6h-5z" />
        <path fill="#fff4ce" d="M100 117h5v12h-5z" />
      {/if}
    </g>
  {/if}
  <path fill="#10151f" d="M0 127h45l22 14H0zM5 109h17l8 6H0z" />
  <path fill="#2a5256" d="M0 126h44l19 12H0z" />
  <path fill="#b69d6b" d="M2 128h9v1H2zM35 128h7v2h-7zM8 134h5v2H8zM34 135h12v1H34z" />
  <path fill="#121a29" d="M13 128h13l8 7H21z" />
  <path stroke="#09111c" stroke-width="3" fill="none" d="M0 119q57-6 70 14t34 25M298 106q68-8 33 12t71-23" />
  {#if hasLamp}
    <ellipse cx="224" cy="48" rx="92" ry="44" fill="url(#blueLight)" opacity=".95" />
    <ellipse cx="224" cy="54" rx="70" ry="28" fill="url(#worklight)" opacity=".32" />
  {/if}
  <!-- The primary display grows with the player's machine. -->
  {#if hasMonitors}
    <g transform={pro ? 'translate(115 44)' : 'translate(304 26)'}>
      <title>Telemetry Display</title>
      <path fill="#0a0f1b" d="M0 0h42v42H0zM16 42h10v6H16z" />
      <path fill="#132539" d="M3 3h36v35H3z" />
      <path fill="#2c4e6b" d="M3 3h36v4H3z" />
      <path fill="none" stroke="#6eecc2" stroke-width="1.4" d="M6 26l6-5 5 3 6-9 6 4 6-7" />
      <rect x="6" y="31" width="12" height="2" fill="#77b7ff" />
      <rect x="21" y="31" width="14" height="2" fill="#ffbe64" />
    </g>
  {/if}
  {#if desktop}
    <path fill="#0b0f19" d="M215 80h18v23h18v6h-54v-6h18z" />
    <path fill="#464859" d="M216 89h4v14h-4zM198 103h53v1h-53z" />
  {/if}
  <g transform={desktop ? 'translate(224 16) scale(1.19 1.13)' : 'translate(224 47)'}>
    <path fill="#090f1b" d="M-65 0H65v67H-65z" />
    <path fill="#625365" d="M-65 0H65v1H-64v64h-1z" />
    <path fill="#122237" d="M-61 4H61v57H-61z" />
    <path fill="#26374b" d="M-61 4H61v4H-61zM-61 8h18v48h-18zM19 8h1v48h-1z" />
    <path fill="#0c1828" d="M20 8h41v48H20zM-61 56H61v5H-61z" />
    <path fill="#359cb4" d="M-61 56h16v4h-16zM20 26h41v1H20z" />
    {#each syntax as color, i}
      <rect x={-59 + i * 4} y="5" width="2" height="2" fill={color} />
    {/each}
    {#each Array(10) as _, i}
      <rect x="-59" y={11 + i * 4} width={i % 3 ? 13 : 9} height="1" fill="#7791a3" />
    {/each}
    {#each [0, 1, 1, 2, 3, 2, 2, 1, 0, 0, 1, 2, 1, 1] as indent, i}
      <g transform="translate({indent * 4 - 37} {11 + i * 3})">
        <rect x={-4 - indent * 4} width="2" height="1" fill="#40546f" />
        <rect width={i % 2 ? 8 : 6} height="1.5" fill={syntax[i % 5]} />
        {#if i !== 8}
          <rect x="10" width={10 + ((i * 7) % 11)} height="1.5" fill={syntax[(i + 2) % 5]} />
          <rect x="32" width={4 + ((i * 3) % 9)} height="1.5" fill={syntax[(i + 3) % 5]} />
        {/if}
      </g>
    {/each}
    <path fill="none" stroke="#58e5c1" stroke-width="1.5" d="M22 20h6v-4h3v6h6v-9h3v6h3v-3h3v4h7v-6h5" />
    <path fill="#65758b" d="M24 30h19v1H24zM24 34h32v1H24zM24 38h11v1H24zM38 38h11v1H38zM47 58h12v1H47z" />
    <path fill="#5ae6be" d="M24 46h2v1h2v2h-2v1h-2v-2h2v-1h-2zM-40 58h29v1h-29z" />
    <path class="blink" fill="#defffa" d="M30 47h4v3h-4z" />
    {#each installs as host, i}
      <rect
        x={23 + i * 4.5}
        y="42"
        width="3.5"
        height="2"
        fill={host === 'client' ? '#ffc04f' : host === 'cloud' ? '#67c6ff' : '#51ffb3'}
      />
    {/each}
    <path fill="#fff8b8" d="M56 63h3v1h-3z" />
    {#if w.owned.includes('ram') && !desktop}
      <path fill="#76e3bd" d="M-60 63h5v2h-5zM-53 63h5v2h-5z" />
    {/if}
  </g>
  <path fill="#080f1b" d="M159 113h130l15 18v6H144v-6z" />
  <path fill="#45465a" d="M159 113h130l15 18H144z" />
  <path fill="url(#keys)" d="M161 114h126l10 12H151z" />
  <path fill={hasLamp ? '#70e8c8' : '#f5a246'} d="M161 114h6v2h-6zM281 120h8v3h-8zM149 132h18v1h-18z" />
  {#if hasLamp}
    <path fill="#e39eff" opacity=".7" d="M175 117h10v2h-10zM247 117h12v2h-12z" />
  {/if}
  <path fill="#182431" d="M203 124h42v3h-42z" />
  <path fill="#7791aa" d="M167 132h126v1H167zM211 128h26v2h-26z" />
  <path fill="#0d121c" d="M311 123h11v3h4v10h-17v-11h2z" />
  <path fill="#4a5161" d="M311 123h10v3h3v7h-13z" />
  <path fill="#9ccdd2" d="M315 124h2v4h-2z" />
  {#if pro}
    <path fill="#0a101c" d="M306 11h51v83h-21v10h12v4h-34v-4h12V94h-20z" />
    <path fill="#112739" d="M309 14h45v76h-45z" />
    <path fill="#38667e" d="M309 14h45v5h-45zM310 52h43v1h-43z" />
    {#each Array(8) as _, i}
      {@const h = i < installs.length ? 13 + ((i * 5) % 16) : 3}
      <rect
        x={312 + 5 * i}
        y={49 - h}
        width="4"
        height={h}
        fill={i < installs.length ? '#55deb1' : '#3a637b'}
      />
      <rect x="313" y={57 + i * 4} width={33 - ((i * 9) % 18)} height="2" fill={syntax[i % 5]} />
    {/each}
  {:else if desktop}
    <path fill="#101522" d="M313 48h39v61h-39z" />
    <path fill="#313441" d="M315 50h35v56h-35z" />
    <path fill="url(#vents)" d="M317 52h30v42h-30z" />
    <path fill="#77c7e0" d="M318 99h10v2h-10z" />
  {/if}
  {#if server && rack && loft}
    {@const sSlots = usage(w, 'server').slots}
    <g transform="translate(3 42)">
      <title>Mini home server (Loft side bay)</title>
      <path fill="#101623" d="M0 0h50v42H0z" />
      <path fill="#485064" d="M1 1h47v2H3v35H1z" />
      {#each Array(4) as _, i}
        <g transform="translate(4 {5 + i * 9})">
          <path fill="#2a313d" d="M0 0h42v7H0z" />
          <path fill="url(#vents)" d="M2 1h24v5H2z" />
          <rect x="31" y="3" width="4" height="2" fill={i < sSlots ? '#6bffbf' : '#56716e'} />
          <rect x="37" y="3" width="2" height="2" fill="#e8a854" class:blink={i < sSlots} />
        </g>
      {/each}
    </g>
  {/if}
  {#if desktop}
    <g transform="translate(10 135)">
      <title>Original Used notebook · Day 1</title>
      <path fill="#0a0f1b" d="M0 0h30v12H0z" />
      <path fill="#384054" d="M2 2h26v7H2z" />
      <path fill="#5a657d" d="M0 9h30v2H0z" />
      <rect x="24" y="4" width="2" height="2" fill="#ffb84d" />
    </g>
  {/if}
  {#if w.studio.apps.theater.accepted && w.community.clients.theater.trust >= 3}
    <g transform="translate(136 136)">
      <title>Riverside Theater passes</title>
      <path fill="#cf4f6b" d="M0 0h14v7H0z" />
      <path fill="#ffd98a" d="M2 2h10v3H2z" />
    </g>
  {/if}
  {#if w.studio.apps.C04.accepted && w.community.clients.C04.trust >= 3}
    <g transform="translate(377 49)">
      <title>Southside Cycles brass bell</title>
      <path fill="#d49e47" d="M0 3a4 4 0 0 1 8 0v3H0z" />
      <path fill="#ffdf8a" d="M2 1h3v2H2z" />
    </g>
  {/if}
  {#if w.studio.apps.C05.accepted && w.community.clients.C05.trust >= 3}
    <g transform="translate(390 48)">
      <title>North Dock Supply token</title>
      <path fill="#5a88cf" d="M0 0h10v8H0z" />
      <path fill="#9bc2ff" d="M2 2h6v2H2zM2 5h6v1H2z" />
    </g>
  {/if}
  {#if hasDispatch}
    <g transform="translate(373 80)">
      <title>Riverside Courier die-cast van</title>
      <path fill="#101623" d="M0 2h16v9H0z" />
      <path fill="#5adbb8" d="M1 3h10v6H1z" />
      <path fill="#9ecaff" d="M11 4h4v5h-4z" />
      <circle cx="4" cy="11" r="2" fill="#2b3140" />
      <circle cx="13" cy="11" r="2" fill="#2b3140" />
    </g>
  {/if}
  {#if server || rack}
    {@const slots =
      usage(w, rack ? 'rack' : 'server').slots + (rack && server ? usage(w, 'server').slots : 0)}
    <g transform="translate(361 {rack ? 8 : 62})">
      <path fill="#101623" d="M0 0h66v{rack ? 99 : 45}H0z" />
      <path fill="#485064" d="M1 1h63v2H3v{rack ? 92 : 38}H1z" />
      {#each Array(rack ? 10 : 4) as _, i}
        <g transform="translate(5 {6 + i * 9})">
          <path fill="#2a313d" d="M0 0h56v8H0z" />
          <path fill="url(#vents)" d="M2 1h36v6H2z" />
          <rect x="44" y="3" width="4" height="2" fill={i < slots ? '#6bffbf' : '#56716e'} />
          <rect x="50" y="3" width="2" height="2" fill="#e8a854" class:blink={i < slots} />
        </g>
      {/each}
    </g>
  {:else}
    <path fill="#131724" d="M364 76h28v33h-28z" />
    <path fill="#3c4250" d="M365 76h27v2h-27zM366 79h23v27h-23z" />
    <circle cx="377" cy="94" r="9" fill="#161924" />
    <circle cx="377" cy="94" r="5" fill="#424357" />
    <circle cx="377" cy="94" r="3" fill="#101823" />
    <path fill="#ecac53" d="M374 81h6v2h-6z" />
  {/if}
  <!-- Folded layout drawing, driver and external agent units -->
  <path fill="#111422" d="M339 115h53l39 26h-69z" />
  <path fill="#666373" d="M335 114h57l33 23h-68z" />
  <path fill="#88848a" d="M335 114h21l26 23h-25z" />
  <path fill="#33303e" d="M346 118h10v1h-10zM349 121h9v1h-9zM366 118h16l10 8h-16zM393 124h4l7 6h-4z" />
  <path fill="#11101c" d="M371 140l26-24h5l-25 24zM405 121h43v8h-33z" />
  <path fill="#d48341" d="M381 130l18-16h4l-18 16z" />
  {#each w.plans.filter((a) => a !== 'free') as agent, i}
    <g transform="translate(9 {109 - i * 12})">
      <path fill="#0e1422" d="M0 0h55v12H0z" />
      <path fill="#3a4255" d="M1 1h52v9H1z" />
      <path fill="url(#vents)" d="M3 3h29v5H3z" />
      <path class="blink" fill={agent === 'pro' ? '#6eecc2' : '#bc9eff'} d="M40 5h4v2h-4zM47 5h4v2h-4z" />
    </g>
  {/each}
</svg>

<style>
  @media (prefers-reduced-motion: no-preference) {
    .blink {
      animation: blink 1.35s steps(2) infinite;
    }
    .steam {
      animation: steam 4s steps(12) infinite;
    }
    @keyframes steam {
      0%,
      100% {
        opacity: 0;
      }
      30%,
      60% {
        opacity: 0.5;
      }
      to {
        transform: translate(2px, -7px);
      }
    }
    @keyframes blink {
      50% {
        opacity: 0.18;
      }
    }
  }
</style>
