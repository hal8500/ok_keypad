<script lang="ts">
  import {
    cloneMacroCommand,
    isDelayAction,
    isLedAction,
    isMouseClickAction,
    isMouseMoveAction,
    isPressAction,
    isReleaseAction,
    isTapAction,
    isTypeAction,
    KEY_TABLE,
    LED_PRESET_COLORS,
    type LedPresetColor,
    type MacroActions,
    type MacroCommand,
    type MouseButtonIds,
  } from "$lib/types";
  import { onMount } from "svelte";

  type ActionKind =
    | "type"
    | "tap"
    | "press"
    | "release"
    | "delay"
    | "click"
    | "move"
    | "led_preset"
    | "led_rgb";

  type EditableAction =
    | { kind: "type"; text: string; comment: string }
    | { kind: "tap"; key: string; comment: string }
    | { kind: "press"; key: string; comment: string }
    | { kind: "release"; key: string; comment: string }
    | { kind: "delay"; delay: number; comment: string }
    | { kind: "click"; button: MouseButtonIds; comment: string }
    | { kind: "move"; x: number; y: number; comment: string }
    | { kind: "led_preset"; color: LedPresetColor; comment: string }
    | { kind: "led_rgb"; r: number; g: number; b: number; comment: string };

  const ACTION_KIND_LABELS: Record<ActionKind, string> = {
    type: "文字列入力 (type)",
    tap: "キー単押し (tap)",
    press: "キー押下 (press)",
    release: "キー離す (release)",
    delay: "待機 ms (delay)",
    click: "マウスクリック (click)",
    move: "マウス移動 (move)",
    led_preset: "LEDプリセット (led)",
    led_rgb: "LED RGB指定 (led)",
  };

  const KEY_IDS = Object.keys(KEY_TABLE).filter(
    (k) => k !== "LEFT" && k !== "RIGHT" && k !== "MIDDLE"
  );

  let {
    macro,
    isNew = false,
    onsave,
    onduplicate,
    oncancel,
  }: {
    macro: MacroCommand;
    isNew?: boolean;
    onsave: (updated: MacroCommand, originalName?: string) => string | null;
    onduplicate?: (macro: MacroCommand) => void;
    oncancel: () => void;
  } = $props();

  let dialog: HTMLDialogElement;
  let originalName = $derived(isNew ? undefined : macro.name);
  let name = $state("");
  let description = $state("");
  let editableActions: EditableAction[] = $state([]);
  let newActionKind: ActionKind = $state("type");
  let errorMessage: string | null = $state(null);

  function toEditableAction(action: MacroActions): EditableAction {
    if (typeof action === "string") {
      return { kind: "type", text: action, comment: "" };
    }
    if (typeof action === "number") {
      return { kind: "delay", delay: action, comment: "" };
    }
    const comment = action.comment ?? "";
    if (isTypeAction(action)) {
      return { kind: "type", text: action.type, comment };
    }
    if (isTapAction(action)) {
      return { kind: "tap", key: action.tap, comment };
    }
    if (isPressAction(action)) {
      return { kind: "press", key: action.press, comment };
    }
    if (isReleaseAction(action)) {
      return { kind: "release", key: action.release, comment };
    }
    if (isDelayAction(action)) {
      return { kind: "delay", delay: action.delay, comment };
    }
    if (isMouseClickAction(action)) {
      return { kind: "click", button: action.click, comment };
    }
    if (isMouseMoveAction(action)) {
      return { kind: "move", x: action.move.x, y: action.move.y, comment };
    }
    if (isLedAction(action)) {
      if (typeof action.led === "string") {
        return { kind: "led_preset", color: action.led, comment };
      }
      return {
        kind: "led_rgb",
        r: action.led.r,
        g: action.led.g,
        b: action.led.b,
        comment,
      };
    }
    return { kind: "type", text: "", comment };
  }

  function toMacroAction(item: EditableAction): MacroActions {
    const commentObj = item.comment.trim() ? { comment: item.comment.trim() } : {};
    switch (item.kind) {
      case "type":
        return { type: item.text, ...commentObj };
      case "tap":
        return { tap: item.key, ...commentObj } as MacroActions;
      case "press":
        return { press: item.key, ...commentObj } as MacroActions;
      case "release":
        return { release: item.key, ...commentObj } as MacroActions;
      case "delay":
        return { delay: Number(item.delay) || 0, ...commentObj };
      case "click":
        return { click: item.button, ...commentObj };
      case "move":
        return { move: { x: Number(item.x) || 0, y: Number(item.y) || 0 }, ...commentObj };
      case "led_preset":
        return { led: item.color, ...commentObj };
      case "led_rgb":
        return {
          led: {
            r: clampByte(item.r),
            g: clampByte(item.g),
            b: clampByte(item.b),
          },
          ...commentObj,
        };
    }
  }

  function clampByte(value: number): number {
    const num = Number(value);
    if (!Number.isFinite(num)) return 0;
    return Math.min(255, Math.max(0, Math.round(num)));
  }

  function createDefaultEditableAction(kind: ActionKind): EditableAction {
    switch (kind) {
      case "type":
        return { kind: "type", text: "", comment: "" };
      case "tap":
        return { kind: "tap", key: "RETURN", comment: "" };
      case "press":
        return { kind: "press", key: "LEFT_CTRL", comment: "" };
      case "release":
        return { kind: "release", key: "ALL", comment: "" };
      case "delay":
        return { kind: "delay", delay: 500, comment: "" };
      case "click":
        return { kind: "click", button: "LEFT", comment: "" };
      case "move":
        return { kind: "move", x: 0, y: 0, comment: "" };
      case "led_preset":
        return { kind: "led_preset", color: "green", comment: "" };
      case "led_rgb":
        return { kind: "led_rgb", r: 0, g: 255, b: 0, comment: "" };
    }
  }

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

  function buildMacroCommand(): MacroCommand | null {
    const trimmedName = name.trim();
    if (!trimmedName) {
      errorMessage = "マクロ名を入力してください。";
      return null;
    }

    for (let i = 0; i < editableActions.length; i++) {
      const a = editableActions[i];
      if ((a.kind === "tap" || a.kind === "press" || a.kind === "release") && !a.key.trim()) {
        errorMessage = `アクション ${i + 1}: キー文字またはキーIDを入力してください。`;
        return null;
      }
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
              list={item.kind === "release" ? "release-key-list" : "common-key-list"}
              placeholder="1文字 または KEY_ID"
            />
          {:else if item.kind === "delay"}
            <input type="number" min="0" bind:value={item.delay} /> ms
          {:else if item.kind === "click"}
            <select bind:value={item.button}>
              <option value="LEFT">LEFT</option>
              <option value="RIGHT">RIGHT</option>
              <option value="MIDDLE">MIDDLE</option>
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

  <datalist id="common-key-list">
    {#each KEY_IDS as keyId}
      <option value={keyId}></option>
    {/each}
  </datalist>
  <datalist id="release-key-list">
    <option value="ALL"></option>
    {#each KEY_IDS as keyId}
      <option value={keyId}></option>
    {/each}
  </datalist>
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
  .actions-header {
    display: flex;
    justify-content: space-between;
    align-items: center;
    margin-bottom: 8px;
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
