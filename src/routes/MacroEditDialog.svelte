<script lang="ts">
  import {
    toEditableAction,
    toMacroAction,
    validateEditableActions,
    type EditableAction,
  } from "#lib/action_editor.ts";
  import { cloneMacroCommand, type MacroCommand } from "#lib/types.ts";
  import { onMount } from "svelte";
  import ActionListEditor from "./ActionListEditor.svelte";

  let {
    macro,
    isNew = false,
    onsave,
    ontestdraft,
    onduplicate,
    oncancel,
  }: {
    macro: MacroCommand;
    isNew?: boolean;
    onsave: (updated: MacroCommand, originalName?: string) => string | null;
    ontestdraft?: (draft: MacroCommand) => void;
    onduplicate?: (macro: MacroCommand) => void;
    oncancel: () => void;
  } = $props();

  let dialog: HTMLDialogElement;
  let originalName = $derived(isNew ? undefined : macro.name);
  let name = $state("");
  let description = $state("");
  let editableActions: EditableAction[] = $state([]);
  let errorMessage: string | null = $state(null);

  function buildMacroCommand(): MacroCommand | null {
    const trimmedName = name.trim();
    if (!trimmedName) {
      errorMessage = "マクロ名を入力してください。";
      return null;
    }

    const validationError = validateEditableActions(editableActions);
    if (validationError) {
      errorMessage = validationError;
      return null;
    }

    const result: MacroCommand = {
      name: trimmedName,
      actions: editableActions.map(toMacroAction),
    };
    if (description.trim()) {
      result.description = description.trim();
    }
    return cloneMacroCommand(result);
  }

  function handleSave() {
    errorMessage = null;
    const built = buildMacroCommand();
    if (!built) return;
    errorMessage = onsave(built, originalName);
  }

  function handleTestDraft() {
    errorMessage = null;
    if (!ontestdraft) return;
    const validationError = validateEditableActions(editableActions);
    if (validationError) {
      errorMessage = validationError;
      return;
    }
    const draft: MacroCommand = {
      name: name.trim() || "テスト中マクロ",
      actions: editableActions.map(toMacroAction),
    };
    if (description.trim()) {
      draft.description = description.trim();
    }
    ontestdraft(cloneMacroCommand(draft));
  }

  function handleDuplicate() {
    const built = buildMacroCommand();
    if (!built || !onduplicate) return;
    onduplicate(built);
  }

  onMount(() => {
    const copied = cloneMacroCommand(macro);
    name = copied.name;
    description = copied.description ?? "";
    editableActions = copied.actions.map(toEditableAction);
    dialog.showModal();
  });
</script>

<dialog bind:this={dialog} oncancel={(e) => { e.preventDefault(); oncancel(); }}>
  <header>
    <h2>{isNew ? "新規マクロ作成" : "マクロ編集"}</h2>
    <div class="header-buttons">
      {#if ontestdraft}
        <button
          type="button"
          class="test-btn"
          title="保存やフラッシュ書き込みをせず、現在の入力内容を実機で試します"
          onclick={handleTestDraft}
        >
          ▶ テスト画面で試す
        </button>
      {/if}
      {#if !isNew && onduplicate}
        <button type="button" onclick={handleDuplicate}>複製</button>
      {/if}
      <button type="button" class="primary" onclick={handleSave}>保存</button>
      <button type="button" onclick={oncancel}>キャンセル</button>
    </div>
  </header>

  {#if errorMessage}
    <p class="error-banner">{errorMessage}</p>
  {/if}

  <div class="meta-fields">
    <label>
      マクロ名 (一意キー)
      <input type="text" bind:value={name} placeholder="例: Chrome setup" />
    </label>
    <label>
      説明 (任意)
      <input type="text" bind:value={description} placeholder="マクロの用途" />
    </label>
  </div>

  <ActionListEditor bind:editableActions />
</dialog>

<style>
  dialog {
    width: min(860px, 92vw);
    max-height: 85vh;
    border-radius: 8px;
    border: 1px solid #ccc;
    padding: 16px;
  }
  header {
    display: flex;
    justify-content: space-between;
    align-items: center;
    margin-bottom: 12px;
  }
  header h2 {
    margin: 0;
  }
  .header-buttons {
    display: flex;
    gap: 8px;
  }
  .primary {
    background-color: #1659b8;
    color: white;
    border: 1px solid #124894;
    padding: 4px 12px;
    border-radius: 4px;
  }
  .test-btn {
    background-color: #eff6ff;
    color: #1d4ed8;
    border: 1px solid #93c5fd;
    padding: 4px 10px;
    border-radius: 4px;
    cursor: pointer;
    font-weight: 600;
  }
  .error-banner {
    padding: 8px 12px;
    border-radius: 4px;
    background-color: #fde8e8;
    color: #9b1c1c;
    border: 1px solid #f8b4b4;
  }
  .meta-fields {
    display: grid;
    grid-template-columns: 1fr 1fr;
    gap: 12px;
    margin-bottom: 14px;
  }
  .meta-fields label {
    display: flex;
    flex-direction: column;
    gap: 4px;
    font-size: 0.9rem;
  }
</style>
