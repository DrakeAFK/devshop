<script lang="ts">
  import { game } from '../../session.svelte'
  import { Copy, GripVertical, X, Plus, Move } from '@lucide/svelte'
  import {
    actions,
    dispatchRoutes,
    opsActions,
    routes,
    isNamed,
    type DispatchRoute,
    type OpsAction,
    type Route,
    comparisons,
    operators,
    replies,
    type Block,
    type Comparison,
    type Operator,
    type Decision,
    type Variable,
  } from '../../game/blocks'
  import { type Editor, labels, notes } from './editor.svelte'
  import { isService, businessReplies } from '../../game/services'
  import Operand from './Operand.svelte'
  import BlockStack from './BlockStack.svelte'
  let {
    editor,
    blocks,
    parent = 0,
    branch = 'yes',
  }: { editor: Editor; blocks: Block[]; parent?: number; branch?: 'yes' | 'no' } = $props()
  let naming = $state<number>()
  let variableName = $state('')
  function nameVariable(id: number) {
    const name = '$' + variableName.trim()
    if (!isNamed(name))
      return game.tell('Start with a letter. Use up to 15 letters, digits or underscores.', true)
    editor.edit(id, { target: name })
    naming = undefined
  }
</script>

{#snippet slot(at: number)}
  {@const zone = parent + '-' + branch + '-' + at}
  {@const selected =
    editor.cursor?.at === at && editor.cursor?.parent === parent && editor.cursor.branch === branch}
  <button
    class="slot"
    class:open={!blocks.length || (at === blocks.length && parent === 0)}
    class:marked={selected}
    class:dropMark={editor.over === zone}
    aria-label={'Insert in ' +
      (parent === 0 ? 'script' : branch === 'yes' ? 'then' : 'else') +
      ' position ' +
      (at + 1)}
    title="Select this gap, then click a block in the palette"
    onclick={() => editor.choose({ parent, branch, at })}
    ondragover={(e) => {
      if (editor.dragging !== null) {
        e.preventDefault()
        e.stopPropagation()
        editor.over = zone
      }
    }}
    ondragleave={() => (editor.over = '')}
    ondrop={(e) => {
      e.preventDefault()
      e.stopPropagation()
      if (editor.dragging !== null) editor.insert(editor.dragging, { parent, branch, at })
    }}
  >
    <Plus size={13} /><span>
      {editor.moving
        ? 'Move here'
        : selected
          ? 'Choose a block'
          : blocks.length
            ? 'Add block here'
            : 'Drop or insert here'}
    </span>
  </button>
  {#if selected}
    <div class="insertPalette row wrap">
      {#each editor.choices as op}
        <button class={'piece op-' + op} onclick={() => editor.insert(op)}>{labels[op]}</button>
      {/each}
      {#each game.world.studio.modules.filter((m) => editor.compatible(m.blocks)) as m}
        <button class="piece op-reply" onclick={() => editor.reuse(m.blocks)}>+ {m.name}</button>
      {/each}
      <button class="plain" onclick={() => editor.reset()}>Cancel</button>
    </div>
  {/if}
{/snippet}
<div class="blockStack">
  {#each blocks as b, i (b.id)}
    {@render slot(i)}
    {@const label = labels[b.op]}
    <div
      class={'brick op-' + b.op}
      class:highlight={editor.highlighted === b.id}
      class:carrying={editor.moving === b.id}
      class:above={editor.over === parent + '-' + branch + '-' + i}
      class:below={editor.over === parent + '-' + branch + '-' + (i + 1)}
      ondragover={(e) => {
        if (editor.dragging === null) return
        e.preventDefault()
        e.stopPropagation()
        const bounds = e.currentTarget.getBoundingClientRect()
        editor.over = parent + '-' + branch + '-' + (i + Number(e.clientY > bounds.y + bounds.height / 2))
      }}
      ondrop={(e) => {
        if (editor.dragging === null) return
        e.preventDefault()
        e.stopPropagation()
        const at = editor.over.endsWith('-' + (i + 1)) ? i + 1 : i
        editor.insert(editor.dragging, { parent, branch, at })
      }}
      role="group"
      aria-label={label}
    >
      <div class="brickFace">
        <button
          class="grip"
          aria-label={'Move ' + label}
          draggable="true"
          title="Drag or click, then select a gap"
          ondragstart={(e) => editor.drag(e, b.id)}
          ondragend={() => editor.reset()}
          onclick={() => {
            editor.moving = editor.moving === b.id ? null : b.id
            editor.cursor = null
          }}
        >
          {#if editor.moving === b.id}<Move size={15} />{:else}<GripVertical size={15} />{/if}
        </button>
        <span class="terms" title={notes[b.op]}>
          {#if b.op === 'if'}
            if <Operand {editor} label="Left value" value={b.left} change={(left) => editor.edit(b.id, { left })} />
            <select
              aria-label="Comparison"
              value={b.compare}
              onchange={(e) => editor.edit(b.id, { compare: e.currentTarget.value as Comparison })}
            >
              {#each comparisons as op}<option>{op}</option>{/each}
            </select>
            <Operand {editor} label="Right value" value={b.right} change={(right) => editor.edit(b.id, { right })} />
            {b.also ? '' : 'then'}
            {#if b.also}
              <select
                aria-label="Join conditions"
                value={b.also.join}
                onchange={(e) =>
                  editor.edit(b.id, {
                    also: e.currentTarget.value
                      ? { ...b.also!, join: e.currentTarget.value as 'and' | 'or' }
                      : undefined,
                  })}
              >
                <option>and</option><option>or</option><option value="">Remove</option>
              </select>
              <Operand
                {editor}
                label="Second left"
                value={b.also.left}
                change={(left) => editor.edit(b.id, { also: { ...b.also!, left } })}
              />
              <select
                aria-label="Second comparison"
                value={b.also.compare}
                onchange={(e) =>
                  editor.edit(b.id, { also: { ...b.also!, compare: e.currentTarget.value as Comparison } })}
              >
                {#each comparisons as op}<option>{op}</option>{/each}
              </select>
              <Operand
                {editor}
                label="Second right"
                value={b.also.right}
                change={(right) => editor.edit(b.id, { also: { ...b.also!, right } })}
              /> then
            {:else}
              <button
                class="also"
                title="Add another condition"
                onclick={() =>
                  editor.edit(b.id, {
                    also: {
                      join: 'and',
                      left: editor.warehouse
                        ? 'openA'
                        : editor.dispatch
                          ? 'van1Free'
                          : editor.ops
                            ? 'freeSlots'
                            : 'quantity',
                      compare: editor.ops ? '≥' : '=',
                      right: 1,
                    },
                  })}
              >
                + and/or
              </button>
            {/if}
          {:else if b.op === 'route'}
            send
            <select
              aria-label="Route"
              value={b.route}
              onchange={(e) => editor.edit(b.id, { route: e.currentTarget.value as Route })}
            >
              {#each Object.entries(routes) as [key, name]}<option value={key}>{name}</option>{/each}
            </select> & stop
          {:else if b.op === 'dispatch'}
            assign
            <select
              aria-label="Dispatch target"
              value={b.to}
              onchange={(e) => editor.edit(b.id, { to: e.currentTarget.value as DispatchRoute })}
            >
              {#each Object.entries(dispatchRoutes) as [key, name]}<option value={key}>{name}</option>{/each}
            </select> & stop
          {:else if b.op === 'ops'}
            run
            <select
              aria-label="Ops action"
              value={b.action}
              onchange={(e) => editor.edit(b.id, { action: e.currentTarget.value as OpsAction })}
            >
              {#each Object.entries(opsActions) as [key, name]}<option value={key}>{name}</option>{/each}
            </select>
          {:else if b.op === 'call'}
            call helper routine
          {:else if b.op === 'repeat'}
            repeat <Operand
              {editor}
              label="Repeat count"
              value={b.times}
              change={(times) => editor.edit(b.id, { times })}
            /> times
          {:else if b.op === 'math'}
            <select
              aria-label="Variable"
              value={b.target}
              onchange={(e) => {
                if (e.currentTarget.value === 'new') {
                  e.currentTarget.value = b.target
                  naming = b.id
                  variableName = ''
                } else editor.edit(b.id, { target: e.currentTarget.value as Variable })
              }}
            >
              {#each [...(editor.warehouse || editor.dispatch || editor.ops ? ['memory', 'total'] : ['total', 'stock', 'memory']), ...editor.names] as key}<option>
                  {key}
                </option>{/each}
              <option value="new">New variable…</option>
            </select>
            <select
              aria-label="Calculation"
              value={b.operator}
              onchange={(e) => editor.edit(b.id, { operator: e.currentTarget.value as Operator })}
            >
              {#each operators as op}<option value={op}>{op === '=' ? 'set to' : op}</option>{/each}
            </select>
            <Operand {editor} label="Amount" value={b.value} change={(value) => editor.edit(b.id, { value })} />
          {:else if b.op === 'show'}
            Show all records
          {:else if b.op === 'save'}
            Save new request
          {:else if b.op === 'mail'}
            {labels[b.op]}
            <select
              aria-label={labels[b.op] + ' action'}
              value={b.mode}
              onchange={(e) => editor.edit(b.id, { mode: e.currentTarget.value } as Partial<Block>)}
            >
              {#each Object.entries(actions[b.op]) as [key, text]}
                <option value={key}>{text}</option>
              {/each}
            </select>
          {:else if b.op === 'reply'}
            reply
            <select
              aria-label="Customer reply"
              value={b.decision}
              onchange={(e) => editor.edit(b.id, { decision: e.currentTarget.value as Decision })}
            >
              {#each Object.entries(isService(editor.shop) ? businessReplies : replies) as [key, name]}<option
                  value={key}
                >
                  {name}
                </option>{/each}
            </select> & stop
          {:else}
            {b.op === 'log' ? 'watch' : b.op}
            <Operand
              {editor}
              label={label + ' value'}
              value={b.value}
              change={(value) => editor.edit(b.id, { value })}
            />
          {/if}
        </span>
        <span class="tools">
          <button
            title="Insert above"
            aria-label={'Insert above ' + label}
            onclick={() => editor.choose({ parent, branch, at: i })}
          >
            <Plus size={15} />
          </button>
          <button
            title="Duplicate stack"
            aria-label={'Duplicate ' + label}
            onclick={() => editor.insert(b.id, { parent, branch, at: i + 1 }, true)}
          >
            <Copy size={13} />
          </button>
          <button title="Delete stack" aria-label={'Delete ' + label} onclick={() => editor.remove(b.id)}>
            <X size={15} />
          </button>
        </span>
      </div>
      {#if naming === b.id && b.op === 'math'}
        <form
          class="row nameVar"
          onsubmit={(e) => {
            e.preventDefault()
            nameVariable(b.id)
          }}
        >
          <input
            aria-label="Variable name"
            placeholder="e.g. queued"
            maxlength="15"
            bind:value={variableName}
          />
          <button type="submit">Create</button><button type="button" onclick={() => (naming = undefined)}>
            Cancel
          </button>
        </form>
      {/if}
      {#if b.op === 'if' || b.op === 'repeat'}
        <div class="branch">
          <BlockStack {editor} blocks={b.yes} parent={b.id} />
        </div>
        {#if b.op === 'if'}
          <div class="brickMiddle">else</div>
          <div class="branch"><BlockStack {editor} blocks={b.no} parent={b.id} branch="no" /></div>
        {/if}
        <div class="brickFoot"></div>
      {/if}
    </div>
  {/each}
  {@render slot(blocks.length)}
</div>
