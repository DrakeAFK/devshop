<script lang="ts">
  import { game } from '../../session.svelte'
  import { isService } from '../../game/services'
  import { reporters, sensors, namesIn, type Value } from '../../game/blocks'
  import { isWarehouse } from '../../game/warehouseCatalog'
  let { value, change, label }: { value: Value; change: (v: Value) => void; label: string } = $props()
  const names = $derived(namesIn(game.world.studio.apps[game.shop].draft))
  const choices = $derived(
    isWarehouse(game.shop)
      ? [...sensors, 'total', 'memory']
      : reporters.filter((k) => isService(game.shop) || !['staff', 'valid'].includes(k)),
  )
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
