<script lang="ts">
  import {
    ACTION_KIND_LABELS,
    createDefaultEditableAction,
    KEY_IDS,
    MOUSE_BUTTON_IDS,
    type ActionKind,
    type EditableAction,
  } from "#lib/action_editor.ts";
  import { LED_PRESET_COLORS } from "#lib/types.ts";

  let {
    editableActions = $bindable(),
  }: {
    editableActions: EditableAction[];
  } = $props();

  let newActionKind: ActionKind = $state("type");

  function addAction() {
    editableActions.push(createDefaultEditableAction(newActionKind));
  }

  function moveAction(index: number, delta: -1 | 1) {
    const target = index + delta;
    if (target < 0 || target >= editableActions.length) return;
    const [removed] = editableActions.splice(index, 1);
    editableActions.splice(target, 0, removed);
  }

  function removeAction(index: number) {
    editableActions.splice(index, 1);
  }
</script>

<div class="actions-header">
  <h3>アクション一覧 ({editableActions.length})</h3>
  <div class="add-action">
    <select bind:value={newActionKind}>
      {#each Object.entries(ACTION_KIND_LABELS) as [kind, label]}
        <option value={kind}>{label}</option>
      {/each}
    </select>
    <button type="button" onclick={addAction}>+ 追加</button>
  </div>
</div>

<ol class="action-list">
  {#each editableActions as item, i}
    <li class="action-row">
      <span class="action-index">{i + 1}</span>
      <span class="action-kind">{ACTION_KIND_LABELS[item.kind]}</span>
      <div class="action-fields">
        {#if item.kind === "type"}
          <input type="text" bind:value={item.text} placeholder="入力文字列" />
        {:else if item.kind === "tap" || item.kind === "press" || item.kind === "release"}
          <input
            type="text"
            bind:value={item.key}
            list={item.kind === "release" ? "editor-release-key-list" : "editor-common-key-list"}
            placeholder="1文字 または KEY_ID"
          />
        {:else if item.kind === "delay"}
          <input type="number" min="0" bind:value={item.delay} /> ms
        {:else if item.kind === "click"}
          <select bind:value={item.button}>
            {#each MOUSE_BUTTON_IDS as btn}
              <option value={btn}>{btn}</option>
            {/each}
          </select>
        {:else if item.kind === "move"}
          <label>x: <input type="number" bind:value={item.x} class="num-sm" /></label>
          <label>y: <input type="number" bind:value={item.y} class="num-sm" /></label>
        {:else if item.kind === "led_preset"}
          <select bind:value={item.color}>
            {#each LED_PRESET_COLORS as color}
              <option value={color}>{color}</option>
            {/each}
          </select>
        {:else if item.kind === "led_rgb"}
          <label>R: <input type="number" min="0" max="255" bind:value={item.r} class="num-sm" /></label>
          <label>G: <input type="number" min="0" max="255" bind:value={item.g} class="num-sm" /></label>
          <label>B: <input type="number" min="0" max="255" bind:value={item.b} class="num-sm" /></label>
        {/if}
        <input
          type="text"
          class="comment-input"
          bind:value={item.comment}
          placeholder="コメント(任意)"
        />
      </div>
      <div class="row-controls">
        <button type="button" disabled={i === 0} onclick={() => moveAction(i, -1)}>↑</button>
        <button
          type="button"
          disabled={i === editableActions.length - 1}
          onclick={() => moveAction(i, 1)}
        >
          ↓
        </button>
        <button type="button" class="danger" onclick={() => removeAction(i)}>削除</button>
      </div>
    </li>
  {/each}
</ol>

<datalist id="editor-common-key-list">
  {#each KEY_IDS as keyId}
    <option value={keyId}></option>
  {/each}
</datalist>
<datalist id="editor-release-key-list">
  <option value="ALL"></option>
  {#each KEY_IDS as keyId}
    <option value={keyId}></option>
  {/each}
</datalist>

<style>
  .actions-header {
    display: flex;
    justify-content: space-between;
    align-items: center;
    margin-bottom: 8px;
    flex-wrap: wrap;
    gap: 6px;
  }
  .actions-header h3 {
    margin: 0;
    font-size: 1rem;
  }
  .add-action {
    display: flex;
    gap: 6px;
  }
  .action-list {
    list-style: none;
    padding: 0;
    margin: 0;
    display: flex;
    flex-direction: column;
    gap: 6px;
  }
  .action-row {
    display: flex;
    align-items: center;
    gap: 8px;
    padding: 6px 8px;
    border: 1px solid #ddd;
    border-radius: 5px;
    background-color: #fafafa;
    flex-wrap: wrap;
    color: #1e1e1e;
  }
  .action-index {
    font-weight: bold;
    min-width: 24px;
  }
  .action-kind {
    font-size: 0.82rem;
    color: #444;
    min-width: 150px;
  }
  .action-fields {
    display: flex;
    gap: 6px;
    align-items: center;
    flex: 1;
    flex-wrap: wrap;
  }
  .num-sm {
    width: 68px;
  }
  .comment-input {
    width: 130px;
  }
  .row-controls {
    display: flex;
    gap: 4px;
  }
  .danger {
    color: #a61b1b;
  }
</style>
