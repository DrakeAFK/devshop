<script lang="ts">
  import { ChevronLeft, ChevronRight, Play, Pause } from '@lucide/svelte'
  import { flatten } from '../../game/blocks'
  import { game } from '../../session.svelte'
  import { isService } from '../../game/services'
  import type { Editor } from './editor.svelte'

  let { editor, canvas }: { editor: Editor; canvas?: HTMLElement } = $props()
  const current = $derived(editor.trace[editor.frame])
  const previous = $derived(editor.trace[editor.frame - 1])
  const last = $derived(editor.frame === editor.trace.length - 1)
  const inHelper = $derived(
    !!current &&
      editor.current !== 'fn' &&
      flatten(editor.draft.fn ?? []).some((b) => b.id === current.id),
  )

  function step(by: number) {
    editor.playing = false
    editor.frame += by
  }

  $effect(() => {
    if (!editor.playing || game.drawer) return
    if (last) {
      editor.playing = false
      return
    }
    const next = editor.frame + 1
    const timer = window.setTimeout(() => (editor.frame = next), 850)
    return () => clearTimeout(timer)
  })

  // Keep the active instruction in the editor without moving the page or the register.
  $effect(() => {
    if (!current || !canvas) return
    const face = canvas.querySelector('.highlight > .brickFace')
    if (!face) return
    const viewport = canvas.getBoundingClientRect()
    const rect = face.getBoundingClientRect()
    if (rect.top < viewport.top + 6 || rect.bottom > viewport.bottom - 6) {
      canvas.scrollTop += rect.top - viewport.top - viewport.height / 3
    }
  })
</script>

{#if current}
  <div class="playback">
    <div class="row wrap">
      <button
        class="watch"
        class:chosen={editor.playing}
        disabled={editor.trace.length === 1}
        onclick={() => {
          // The first bakery example opens at the faulty charge for inspection.
          if (last || (!editor.playing && game.world.intro && editor.shop === 'C01' && current.id === 3))
            editor.frame = 0
          editor.playing = !editor.playing
        }}
      >
        {#if editor.playing}<Pause size={13} fill="currentColor" />Pause run
        {:else}<Play size={13} fill="currentColor" />Watch run{/if}
      </button>
      <button
        aria-label="Previous step"
        title="Previous step"
        disabled={!editor.frame}
        onclick={() => step(-1)}
      >
        <ChevronLeft size={15} />
      </button>
      <button aria-label="Next step" title="Next step" disabled={last} onclick={() => step(1)}>
        <ChevronRight size={15} />
      </button>
      <div class="grow"></div>
      {#if inHelper}
        <button class="plain accent" onclick={() => editor.event('fn')}>in Helper (fn)</button>
      {/if}
      <span class="meta">Step {editor.frame + 1}/{editor.trace.length} ({editor.trace.length} ops)</span>
    </div>
    <div class="row wrap mono">
      <span class="accent">{current.text}</span>
      <div class="grow"></div>
      {#if !isService(editor.shop) && !editor.warehouse && !editor.dispatch && !editor.ops}
        <span class:cash={previous && previous.stock !== current.stock}>Stock {current.stock}</span>
        <span class:cash={previous && previous.payment !== current.payment}>Paid ${current.payment}</span>
      {/if}
      {#each Object.entries(current.vars ?? {}) as [key, value]}<span>{key} {value}</span>{/each}
      <span class:cash={previous && previous.total !== current.total}>Total {current.total}</span>
      <span class:cash={previous && previous.memory !== current.memory}>Mem {current.memory}</span>
    </div>
  </div>
{/if}

<style>
  .playback {
    flex: 1 0 100%;
    min-width: 0;
    color: var(--dim);
    overflow-wrap: anywhere;
  }
  .row {
    gap: 5px;
  }
  .mono {
    margin-top: 7px;
    gap: 3px 10px;
  }
  .watch {
    color: var(--accent);
    min-width: 110px;
  }
  button {
    min-height: 30px;
    padding: 5px 8px;
  }
  @media (max-width: 855px) {
    button {
      min-height: 34px;
    }
    .mono .accent {
      width: 100%;
    }
    .mono .grow {
      display: none;
    }
  }
</style>
