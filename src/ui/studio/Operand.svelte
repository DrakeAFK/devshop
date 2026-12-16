<script lang="ts">
  import { game } from '../../session.svelte'
  import { isService } from '../../game/services'
  import {
    dispatchSensors,
    opsSensors,
    reporters,
    sensors,
    namesIn,
    type Value,
  } from '../../game/blocks'
  import type { Editor } from './editor.svelte'
  let {
    editor,
    value,
    change,
    label,
  }: { editor?: Editor; value: Value; change: (v: Value) => void; label: string } = $props()
  const names = $derived(
    editor ? editor.names : namesIn(game.world.studio.apps[game.shop].draft),
  )
  const choices = $derived.by(() => {
    if (editor?.ops) return [...opsSensors, 'total', 'memory']
    if (editor?.dispatch) return [...dispatchSensors, 'total', 'memory']
    if (editor?.warehouse) return [...sensors, 'total', 'memory']
    const s = editor?.shop ?? game.shop
    return reporters.filter((k) => (!editor?.custom && isService(s)) || !['staff', 'valid'].includes(k))
  })
</script>

<span class="operand" class:literal={typeof value === 'number'}>
  {#if typeof value === 'number'}
    <input
      aria-label={label + ' number'}
      type="number"
      min="-9999"
      max="9999"
      {value}
      onchange={(e) =>
        change(Math.max(-9999, Math.min(9999, Math.trunc(e.currentTarget.valueAsNumber || 0))))}
    />
  {/if}
  <select
    aria-label={label}
    value={typeof value === 'number' ? 'literal' : value}
    onchange={(e) => change(e.currentTarget.value === 'literal' ? 1 : (e.currentTarget.value as Value))}
  >
    {#each [...choices, ...names] as key}<option value={key}>
        {key}
      </option>{/each}
    <option value="literal">Number…</option>
  </select>
</span>
