<script lang="ts">
  import { game } from '../../session.svelte'
  import { isService } from '../../game/services'
  import { reporters, type Value } from '../../game/blocks'
  let { value, change, label }: { value: Value; change: (v: Value) => void; label: string } = $props()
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
    {#each reporters.filter((k) => isService(game.shop) || !['staff', 'valid'].includes(k)) as key}<option
        value={key}
      >
        {key}
      </option>{/each}
    <option value="literal">Number…</option>
  </select>
</span>
