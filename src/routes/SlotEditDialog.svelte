<script lang="ts">
  import {
    KEY_IDS,
    MOUSE_BUTTON_IDS,
    toEditableAction,
    toMacroAction,
    validateEditableActions,
    type EditableAction,
  } from "#lib/action_editor.ts";
  import type { DeviceProfile } from "#lib/device_profiles.ts";
  import type { MacroStore } from "#lib/macro_store.svelte.ts";
  import {
    cloneMacroCommand,
    isButtonAssign,
    isMacroCommand,
    isMouseClickAction,
    isTypeAction,
    type MacroCommand,
    type MouseButtonIds,
    type SlotCommand,
  } from "#lib/types.ts";
  import { onMount } from "svelte";
  import ActionListEditor from "./ActionListEditor.svelte";

  type SlotMode = "type" | "button" | "click" | "macro" | "empty";

  let {
    slotIndex,
    slot,
    profile,
    macroStore,
    onsave,
    ontestdraft,
    oncancel,
  }: {
    slotIndex: number;
    slot: SlotCommand;
    profile: DeviceProfile;
    macroStore: MacroStore;
    onsave: (updated: SlotCommand, savedMacro?: MacroCommand) => void;
    ontestdraft?: (draft: SlotCommand) => void;
    oncancel: () => void;
  } = $props();

  let dialog: HTMLDialogElement;
  let mode: SlotMode = $state("type");
  let typeText = $state("");
  let buttonKey = $state("a");
  let clickButton: MouseButtonIds = $state("LEFT");
  let macroName = $state("");
  let macroDescription = $state("");
  let saveToLibrary = $state(false);
  let editableActions: EditableAction[] = $state([]);
  let selectedLibraryName = $state("");
  let errorMessage: string | null = $state(null);

  function loadFromSlot(cmd: SlotCommand) {
    if (cmd === "") {
      mode = "empty";
      return;
    }
    if (typeof cmd === "string") {
      mode = "type";
      typeText = cmd;
      return;
    }
    if (isTypeAction(cmd)) {
      mode = "type";
      typeText = cmd.type;
      return;
    }
    if (isButtonAssign(cmd)) {
      mode = "button";
      buttonKey = cmd.button;
      return;
    }
    if (isMouseClickAction(cmd)) {
      mode = "click";
      clickButton = cmd.click;
      return;
    }
    if (isMacroCommand(cmd)) {
      mode = "macro";
      macroName = cmd.name;
      macroDescription = cmd.description ?? "";
      editableActions = cmd.actions.map(toEditableAction);
      saveToLibrary = macroStore.findByName(cmd.name) !== undefined;
      return;
    }
    if (Array.isArray(cmd)) {
      mode = "macro";
      macroName = "";
      macroDescription = "";
      editableActions = cmd.map(toEditableAction);
      return;
    }
  }

  function applySavedMacro(name: string) {
    selectedLibraryName = name;
    const found = macroStore.findByName(name);
    if (!found) return;
    const copied = cloneMacroCommand(found);
    macroName = copied.name;
    macroDescription = copied.description ?? "";
    editableActions = copied.actions.map(toEditableAction);
    saveToLibrary = true;
  }

  function buildSlotResult(): { updated: SlotCommand; savedMacro?: MacroCommand } | null {
    errorMessage = null;

    if (mode === "empty") {
      return { updated: "" };
    }
    if (mode === "type") {
      return { updated: { type: typeText } };
    }
    if (mode === "button") {
      if (!profile.supportsButtonAssign) {
        errorMessage = `${profile.displayName} ではボタン割り当ては使用できません。`;
        return null;
      }
      const trimmed = buttonKey.trim();
      if (!trimmed) {
        errorMessage = "割り当てる文字、KEY_ID、またはマウスボタンを入力してください。";
        return null;
      }
      return { updated: { button: trimmed } as SlotCommand };
    }
    if (mode === "click") {
      return { updated: { click: clickButton } };
    }

    const actionErr = validateEditableActions(editableActions);
    if (actionErr) {
      errorMessage = actionErr;
      return null;
    }

    const actions = editableActions.map(toMacroAction);
    const trimmedMacroName = macroName.trim();
    if (saveToLibrary && !trimmedMacroName) {
      errorMessage = "ライブラリに保存する場合はマクロ名を入力してください。";
      return null;
    }

    if (trimmedMacroName) {
      const cmd: MacroCommand = {
        name: trimmedMacroName,
        actions,
      };
      if (macroDescription.trim()) {
        cmd.description = macroDescription.trim();
      }
      return { updated: cmd, savedMacro: saveToLibrary ? cmd : undefined };
    }

    return { updated: actions };
  }

  function handleSave() {
    const built = buildSlotResult();
    if (!built) return;
    onsave(built.updated, built.savedMacro);
  }

  function handleTestDraft() {
    if (!ontestdraft) return;
    const built = buildSlotResult();
    if (!built) return;
    ontestdraft(built.updated);
  }

  onMount(() => {
    loadFromSlot(slot);
    if (editableActions.length === 0) {
      editableActions = [{ kind: "type", text: "", comment: "" }];
    }
    dialog.showModal();
  });
</script>

<dialog bind:this={dialog} oncancel={(e) => { e.preventDefault(); oncancel(); }}>
  <header>
    <h2>{profile.slotLabels[slotIndex] ?? `Slot ${slotIndex + 1}`} の編集</h2>
    <div class="header-buttons">
      {#if ontestdraft}
        <button
          type="button"
          class="test-btn"
          title="適用やフラッシュ書き込みをせず、現在の入力内容を実機で試します"
          onclick={handleTestDraft}
        >
          ▶ テスト画面で試す
        </button>
      {/if}
      <button type="button" class="primary" onclick={handleSave}>適用</button>
      <button type="button" onclick={oncancel}>キャンセル</button>
    </div>
  </header>

  {#if errorMessage}
    <p class="error-banner">{errorMessage}</p>
  {/if}

  <div class="mode-tabs" role="tablist">
    <button
      type="button"
      class:active={mode === "type"}
      onclick={() => {
        mode = "type";
      }}
    >
      文字列入力 (type)
    </button>
    <button
      type="button"
      class:active={mode === "button"}
      disabled={!profile.supportsButtonAssign}
      onclick={() => {
        mode = "button";
      }}
    >
      キー/ボタン割当 (button)
    </button>
    <button
      type="button"
      class:active={mode === "click"}
      onclick={() => {
        mode = "click";
      }}
    >
      マウスクリック (click)
    </button>
    <button
      type="button"
      class:active={mode === "macro"}
      onclick={() => {
        mode = "macro";
      }}
    >
      マクロ (macro)
    </button>
    <button
      type="button"
      class:active={mode === "empty"}
      onclick={() => {
        mode = "empty";
      }}
    >
      未設定 (クリア)
    </button>
  </div>

  <div class="mode-body">
    {#if mode === "type"}
      <label class="field-col">
        入力する文字列（改行もそのまま入力できます）
        <textarea rows="4" bind:value={typeText} placeholder="例: hello world"></textarea>
      </label>
    {:else if mode === "button"}
      <label class="field-col">
        割り当てるキー（1文字、KEY_ID、または LEFT/RIGHT/MIDDLE）
        <input
          type="text"
          bind:value={buttonKey}
          list="slot-button-key-list"
          placeholder="例: a, TAB, LEFT_CTRL, LEFT"
        />
      </label>
      <datalist id="slot-button-key-list">
        {#each KEY_IDS as keyId}
          <option value={keyId}></option>
        {/each}
        {#each MOUSE_BUTTON_IDS as btn}
          <option value={btn}></option>
        {/each}
      </datalist>
    {:else if mode === "click"}
      <label class="field-col">
        クリックするマウスボタン
        <select bind:value={clickButton}>
          {#each MOUSE_BUTTON_IDS as btn}
            <option value={btn}>{btn}</option>
          {/each}
        </select>
      </label>
    {:else if mode === "macro"}
      {#if macroStore.macros.length > 0}
        <div class="library-picker">
          <label>
            保存済みマクロから読み込む:
            <select
              value={selectedLibraryName}
              onchange={(e) => applySavedMacro(e.currentTarget.value)}
            >
              <option value="">-- 選択 --</option>
              {#each macroStore.macros as item}
                <option value={item.name}>{item.name}</option>
              {/each}
            </select>
          </label>
        </div>
      {/if}
      <div class="meta-fields">
        <label>
          マクロ名（空欄なら無名マクロ配列）
          <input type="text" bind:value={macroName} placeholder="例: 定型セットアップ" />
        </label>
        <label>
          説明 (任意)
          <input type="text" bind:value={macroDescription} placeholder="用途メモ" />
        </label>
      </div>
      <label class="checkbox-row">
        <input type="checkbox" bind:checked={saveToLibrary} />
        ブラウザの保存済みマクロ一覧にも同期保存する
      </label>
      <ActionListEditor bind:editableActions />
    {:else}
      <p class="empty-note">このスロットを未設定（空文字列）にします。</p>
    {/if}
  </div>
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
  .mode-tabs {
    display: flex;
    flex-wrap: wrap;
    gap: 6px;
    margin-bottom: 12px;
    border-bottom: 1px solid #ddd;
    padding-bottom: 8px;
  }
  .mode-tabs button {
    padding: 5px 10px;
    border: 1px solid #ccc;
    border-radius: 5px;
    background-color: #f8fafc;
    cursor: pointer;
  }
  .mode-tabs button.active {
    background-color: #1659b8;
    color: white;
    border-color: #124894;
  }
  .mode-tabs button:disabled {
    opacity: 0.45;
    cursor: not-allowed;
  }
  .field-col {
    display: flex;
    flex-direction: column;
    gap: 6px;
  }
  .library-picker {
    margin-bottom: 10px;
  }
  .meta-fields {
    display: grid;
    grid-template-columns: 1fr 1fr;
    gap: 12px;
    margin-bottom: 8px;
  }
  .meta-fields label {
    display: flex;
    flex-direction: column;
    gap: 4px;
    font-size: 0.9rem;
  }
  .checkbox-row {
    display: flex;
    align-items: center;
    gap: 6px;
    margin-bottom: 12px;
    font-size: 0.9rem;
  }
  .empty-note {
    color: #555;
  }
</style>
