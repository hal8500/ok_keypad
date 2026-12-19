<script lang="ts">
  import {
    explainAction,
    isMacroCommand,
    type Actions,
    type SlotCommand,
  } from "#lib/types.ts";

  let {
    slot,
    defaultExpanded = false,
    expandCommand,
  }: {
    slot: SlotCommand;
    defaultExpanded?: boolean;
    expandCommand?: { expanded: boolean; seq: number } | null;
  } = $props();

  let expanded = $state(false);
  let lastSeq = -1;

  $effect(() => {
    if (expandCommand && expandCommand.seq !== lastSeq) {
      lastSeq = expandCommand.seq;
      expanded = expandCommand.expanded;
    } else if (lastSeq === -1) {
      expanded = defaultExpanded;
    }
  });

  function getActionList(cmd: SlotCommand): Actions[] | null {
    if (isMacroCommand(cmd)) return cmd.actions;
    if (Array.isArray(cmd)) return cmd;
    return null;
  }

  let actions = $derived(getActionList(slot));
  let previewActions = $derived(actions ? actions.slice(0, 2) : []);
</script>

{#if isMacroCommand(slot)}
  <div class="macro-header">
    <div class="macro-title-row">
      <span class="name">{slot.name}</span>
      <span class="count-badge">{slot.actions.length} actions</span>
      <button
        type="button"
        class="toggle-btn"
        onclick={() => {
          expanded = !expanded;
        }}
      >
        {expanded ? "▼ 折りたたむ" : "▶ 展開"}
      </button>
    </div>
    {#if slot.description}
      <p class="desc">{slot.description}</p>
    {/if}
  </div>
  {#if expanded}
    <ol>
      {#each slot.actions as action}
        <li>{@render renderAction(action)}</li>
      {/each}
    </ol>
  {:else if slot.actions.length > 0}
    <div class="preview-line">
      {#each previewActions as action, idx}
        {#if idx > 0}<span class="arrow">→</span>{/if}
        <span class="preview-item">{@render renderAction(action)}</span>
      {/each}
      {#if slot.actions.length > 2}
        <span class="more">... 他 {slot.actions.length - 2} 件</span>
      {/if}
    </div>
  {:else}
    <span class="empty-slot">(アクションなし)</span>
  {/if}
{:else if Array.isArray(slot)}
  <div class="macro-header">
    <div class="macro-title-row">
      <span class="name array-name">無名マクロ</span>
      <span class="count-badge">{slot.length} actions</span>
      <button
        type="button"
        class="toggle-btn"
        onclick={() => {
          expanded = !expanded;
        }}
      >
        {expanded ? "▼ 折りたたむ" : "▶ 展開"}
      </button>
    </div>
  </div>
  {#if expanded}
    <ol>
      {#each slot as action}
        <li>{@render renderAction(action)}</li>
      {/each}
    </ol>
  {:else if slot.length > 0}
    <div class="preview-line">
      {#each previewActions as action, idx}
        {#if idx > 0}<span class="arrow">→</span>{/if}
        <span class="preview-item">{@render renderAction(action)}</span>
      {/each}
      {#if slot.length > 2}
        <span class="more">... 他 {slot.length - 2} 件</span>
      {/if}
    </div>
  {:else}
    <span class="empty-slot">(アクションなし)</span>
  {/if}
{:else if slot === ""}
  <span class="empty-slot">(未設定)</span>
{:else}
  {@render renderAction(slot)}
{/if}

{#snippet renderAction(action: Actions)}
  {@const { name, arg, type } = explainAction(action)}
  <span class="type">{name}</span>
  <span class={[type, "value"]}>{arg}</span>
{/snippet}

<style>
  .macro-header {
    margin-bottom: 2px;
  }
  .macro-title-row {
    display: flex;
    align-items: center;
    gap: 6px;
    flex-wrap: wrap;
  }
  .count-badge {
    font-size: 0.72rem;
    padding: 1px 6px;
    border-radius: 999px;
    background-color: #eef2ff;
    color: #3730a3;
    border: 1px solid #c7d2fe;
  }
  .toggle-btn {
    font-size: 0.75rem;
    padding: 1px 7px;
    border-radius: 4px;
    border: 1px solid #cbd5e1;
    background-color: #f8fafc;
    color: #334155;
    cursor: pointer;
  }
  .toggle-btn:hover {
    background-color: #e2e8f0;
  }
  .preview-line {
    display: flex;
    align-items: center;
    flex-wrap: wrap;
    gap: 4px;
    font-size: 0.85rem;
    margin-top: 2px;
  }
  .arrow,
  .more {
    color: #64748b;
    font-size: 0.78rem;
  }
  .empty-slot {
    color: #94a3b8;
    font-style: italic;
    font-size: 0.85rem;
  }
  .type {
    font-family: monospace;
    color: rgb(10, 81, 139);
  }
  .type::after {
    content: ":";
  }
  .name {
    font-weight: 600;
    color: rgb(18, 84, 207);
  }
  .array-name {
    color: #475569;
  }
  .desc {
    color: saddlebrown;
    font-weight: 400;
    font-size: small;
    margin: 0.2em 0;
    max-width: 400px;
  }
  .value {
    font-family: monospace;
    color: rgb(121, 79, 2);
  }
  .text::before,
  .text::after {
    content: '"';
  }
  .ms::after {
    content: "ms";
  }
  .key {
    border: solid 1px gray;
    background-color: rgb(243, 243, 243);
    border-radius: 3px;
    padding: 0 0.3em;
  }
  .mouse {
    border: solid 1px gray;
    background-color: rgb(66, 66, 66);
    color: white;
    border-radius: 5px;
    padding: 0 0.3em;
  }
  .led {
    border: solid 1px #5a438a;
    background-color: #f0eaff;
    color: #3d2273;
    border-radius: 4px;
    padding: 0 0.35em;
  }
</style>
