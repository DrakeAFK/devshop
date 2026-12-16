<script lang="ts">
  import { CircleCheck, CircleAlert, Play, RotateCcw, Code2, Undo2, Redo2 } from '@lucide/svelte'
  import { drills, type Drill } from '../game/drills'
  import { validProgram, type Program } from '../game/blocks'
  import { copy } from '../game/runtime'
  import { game } from '../session.svelte'
  import { Editor, labels, notes } from './studio/editor.svelte'
  import BlockStack from './studio/BlockStack.svelte'
  import './studio/studio.css'

  const w = $derived(game.world)
  let selectedId = $state(drills[0].id)
  let activeDrill = $derived(drills.find((d) => d.id === selectedId) ?? drills[0])
  let drafts = $state<Record<string, Program>>(Object.fromEntries(drills.map((d) => [d.id, copy(d.starter)])))
  let lastResult = $state<ReturnType<Drill['verify']> | null>(null)

  function drillEditor(drill: Drill) {
    return new Editor('C01', {
      get: () => drafts[drill.id],
      set: (p) => {
        if (!validProgram(p)) return false
        drafts[drill.id] = p
        lastResult = null
        return true
      },
      mode: drill.mode,
    })
  }
  const editors = Object.fromEntries(drills.map((d) => [d.id, drillEditor(d)]))
  const editor = $derived(editors[selectedId])

  function checkSolution() {
    const res = activeDrill.verify(drafts[selectedId])
    lastResult = res
    if (res.ok) game.send({ type: 'runDrill', id: activeDrill.id, program: drafts[selectedId] })
    else game.tell(res.detail, true)
  }
</script>

<section class="pad drills">
  <div class="row between wrap">
    <div>
      <h2><Code2 size={18} /> Engineering drills</h2>
      <small>Solve a drill with Studio blocks to earn 40 XP and 1 reputation the first time you pass.</small>
    </div>
    <span class="meta">{w.drills.length}/{drills.length} passed</span>
  </div>
  <div class="row wrap drillTabs">
    {#each drills as d}
      {@const done = w.drills.includes(d.id)}
      <button
        class:chosen={selectedId === d.id}
        onclick={() => {
          selectedId = d.id
          lastResult = null
        }}
      >
        {#if done}<CircleCheck size={14} class="cash" />{/if}{d.skill} · {d.title}
      </button>
    {/each}
  </div>
  <div class="drillBody">
    <div class="row between wrap">
      <b>{activeDrill.title}</b>
      <div class="row">
        <button
          class="plain"
          aria-label="Undo"
          disabled={!editor.history.length}
          onclick={() => editor.undo()}
        >
          <Undo2 size={14} />
        </button>
        <button
          class="plain"
          aria-label="Redo"
          disabled={!editor.future.length}
          onclick={() => editor.undo(false)}
        >
          <Redo2 size={14} />
        </button>
        <button
          class="plain"
          onclick={() => {
            editor.write(copy(activeDrill.starter))
            editor.event('order')
            lastResult = null
          }}
        >
          <RotateCcw size={14} /> Reset drill
        </button>
      </div>
    </div>
    <p>{activeDrill.prompt}</p>
    <small class="muted">{activeDrill.hint}</small>
    <div class="studio drillEditor">
      <div class="row">
        <button class:chosen={editor.current === 'order'} onclick={() => editor.event('order')}>
          Main script
        </button>
        <button class:chosen={editor.current === 'fn'} onclick={() => editor.event('fn')}>Helper</button>
      </div>
      <div class="row wrap paletteRow">
        {#each editor.choices as op}
          <button class={'piece op-' + op} title={notes[op]} onclick={() => editor.insert(op)}>
            + {labels[op]}
          </button>
        {/each}
      </div>
      <div class="program drillStack">
        <div class="stackBody">
          <BlockStack {editor} blocks={editor.blocks} />
        </div>
      </div>
    </div>
    <div class="row wrap">
      <button class="primary" onclick={checkSolution}>
        <Play size={15} fill="currentColor" /> Run test suite
      </button>
      {#if w.drills.includes(activeDrill.id)}
        <span class="cash row"><CircleCheck size={15} /> Mastered (+40 XP awarded)</span>
      {/if}
    </div>
    {#if lastResult}
      <div class="cases">
        {#each lastResult.cases as c}
          <div class="row caseRow" class:cash={c.pass} class:danger={!c.pass}>
            {#if c.pass}<CircleCheck size={14} />{:else}<CircleAlert size={14} />{/if}
            <span>{c.label}</span>
          </div>
        {/each}
      </div>
    {/if}
  </div>
</section>

<style>
  .drills {
    display: flex;
    flex-direction: column;
    gap: 12px;
  }
  .drillTabs {
    gap: 6px;
  }
  .drillTabs button {
    font-size: 13px;
    min-height: 34px;
    padding: 5px 10px;
  }
  .drillBody {
    display: flex;
    flex-direction: column;
    gap: 10px;
    padding-top: 8px;
    border-top: 1px solid var(--line);
  }
  .drillBody p {
    margin: 0;
    font-size: 14px;
  }
  .paletteRow {
    gap: 6px;
    margin-bottom: 8px;
  }
  .drillStack {
    min-height: 120px;
    max-height: 360px;
    overflow: auto;
    border: 1px solid var(--line);
    border-radius: 8px;
    padding: 10px;
    background: #101622;
  }
  .cases {
    display: grid;
    grid-template-columns: repeat(auto-fit, minmax(220px, 1fr));
    gap: 6px 14px;
    padding: 8px 12px;
    background: #121926;
    border-radius: 6px;
    font-size: 13px;
  }
  .caseRow {
    gap: 6px;
  }
</style>
