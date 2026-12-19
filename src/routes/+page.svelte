<script lang="ts">
  import {
    DEVICE_PROFILES,
    type DeviceType,
  } from "#lib/device_profiles.ts";
  import { MacroStore } from "#lib/macro_store.svelte.ts";
  import { SerialClient } from "#lib/serial_client.svelte.ts";
  import {
    cloneMacroCommand,
    normalizeConfig,
    validateConfigForDevice,
    type MacroCommand,
    type SlotCommand,
  } from "#lib/types.ts";
  import { onDestroy, onMount } from "svelte";
  import DeviceVisualPad from "./DeviceVisualPad.svelte";
  import JsonEdit from "./JsonEdit.svelte";
  import MacroEditDialog from "./MacroEditDialog.svelte";
  import MacroLibrary from "./MacroLibrary.svelte";
  import SlotEditDialog from "./SlotEditDialog.svelte";
  import SlotListView from "./SlotListView.svelte";
  import SlotView from "./SlotView.svelte";

  const serialClient = new SerialClient();
  const macroStore = new MacroStore();

  let showEditor = $state(false);
  let showDeviceConfigCompare = $state(false);
  let selectedSlotIndex = $state(0);
  let dialog: HTMLDialogElement;
  let configImportInput: HTMLInputElement;
  let uiNotice: string | null = $state(null);
  let macroDialogState: {
    macro: MacroCommand;
    isNew: boolean;
    targetSlotIndex?: number;
  } | null = $state(null);
  let slotDialogState: {
    slotIndex: number;
    slot: SlotCommand;
  } | null = $state(null);

  let activeProfile = $derived(DEVICE_PROFILES[serialClient.editingConfig.deviceType]);
  let editingWarnings = $derived(validateConfigForDevice(serialClient.editingConfig));

  $effect(() => {
    if (selectedSlotIndex >= activeProfile.slotCount) {
      selectedSlotIndex = 0;
    }
  });

  async function connect(port: SerialPort) {
    try {
      await serialClient.openPort(port);
      await serialClient.requestDeviceInfo();
      await serialClient.requestList();
    } catch (e) {
      console.error(e);
    }
  }

  function openSlotEditor(slotIndex: number) {
    const current = serialClient.editingConfig.slots[slotIndex] ?? "";
    slotDialogState = {
      slotIndex,
      slot: JSON.parse(JSON.stringify(current)) as SlotCommand,
    };
  }

  function handleExportConfig() {
    const json = JSON.stringify(serialClient.editingConfig, null, 2);
    const blob = new Blob([json], { type: "application/json" });
    const url = URL.createObjectURL(blob);
    const link = document.createElement("a");
    link.href = url;
    link.download = `ok_keypad_${serialClient.editingConfig.deviceType}.json`;
    link.click();
    URL.revokeObjectURL(url);
  }

  async function handleImportConfig(event: Event) {
    const input = event.currentTarget as HTMLInputElement;
    const file = input.files?.[0];
    if (!file) return;

    try {
      const parsed: unknown = JSON.parse(await file.text());
      const normalized = normalizeConfig(parsed, serialClient.editingConfig.deviceType);
      if (!normalized) {
        uiNotice = "設定JSONの形式が不正です。";
      } else {
        serialClient.replaceEditingConfig(normalized);
        uiNotice = "設定JSONを編集中エリアにインポートしました。";
      }
    } catch {
      uiNotice = "JSONファイルの解析に失敗しました。";
    }
    input.value = "";
  }

  function handleImportSlotMacro(slotIndex: number, macro: MacroCommand) {
    const res = macroStore.importFromSlot(macro, false);
    if (!res.ok && res.conflict) {
      if (confirm(`「${macro.name}」はすでに保存済み一覧に存在します。上書きしますか？`)) {
        macroStore.importFromSlot(macro, true);
        uiNotice = `Slot ${slotIndex + 1} のマクロ「${macro.name}」を上書き保存しました。`;
      }
      return;
    }
    if (res.ok) {
      uiNotice = `Slot ${slotIndex + 1} のマクロ「${macro.name}」をブラウザに保存しました。`;
    } else {
      uiNotice = res.error;
    }
  }

  function handleSaveMacroDialog(updated: MacroCommand, originalName?: string): string | null {
    const res = macroStore.upsert(updated, originalName);
    if (!res.ok) {
      return res.error;
    }
    if (originalName !== undefined) {
      serialClient.syncUpdatedMacro(updated, originalName);
    }
    if (macroDialogState?.targetSlotIndex !== undefined) {
      serialClient.assignSlot(macroDialogState.targetSlotIndex, updated);
    }
    uiNotice = `マクロ「${updated.name}」を保存しました。`;
    macroDialogState = null;
    return null;
  }

  function handleDuplicateFromDialog(current: MacroCommand) {
    const res = macroStore.upsert(current);
    if (!res.ok) {
      uiNotice = res.error;
      return;
    }
    const copy = macroStore.duplicate(current.name);
    if (copy) {
      macroDialogState = { macro: cloneMacroCommand(copy), isNew: false };
      uiNotice = `マクロ「${copy.name}」として複製しました。`;
    }
  }

  onMount(() => {
    serialClient.reloadPorts();

    navigator.serial?.addEventListener("connect", () => {
      serialClient.reloadPorts();
    });

    navigator.serial?.addEventListener("disconnect", async (e) => {
      if (e.target == serialClient.currentPort) {
        await serialClient.close();
      }
      await serialClient.reloadPorts();
    });
  });

  onDestroy(() => {
    serialClient.close();
  });
</script>

<div class="workbench-shell">
  <header class="topbar">
    <div class="brand">
      <h1>ok_keypad</h1>
      <span class="subtitle">Hardware Workbench</span>
      {#if serialClient.connectedDeviceInfo}
        <span class="device-badge">
          接続中: {DEVICE_PROFILES[serialClient.connectedDeviceInfo.deviceType].displayName}
          {#if serialClient.connectedDeviceInfo.firmwareVersion}
            v{serialClient.connectedDeviceInfo.firmwareVersion}
          {/if}
        </span>
      {:else}
        <span class="device-badge disconnected">未接続</span>
      {/if}
      {#if serialClient.edited}
        <span class="dirty-badge">未書込の変更あり</span>
      {/if}
    </div>

    <div class="connection-actions">
      <button type="button" onclick={() => serialClient.requestPort()}>+ ポート接続要求</button>
      {#each serialClient.ports as port, idx}
        {#if port == serialClient.currentPort}
          <button type="button" class="danger-btn" onclick={() => serialClient.close()}>
            切断 (Port {idx + 1})
          </button>
        {:else}
          <button type="button" onclick={() => connect(port)}>
            接続 (Port {idx + 1}: {port.getInfo().usbProductId ?? "Serial"})
          </button>
        {/if}
      {/each}
    </div>
  </header>

  <section class="toolbar">
    <div class="toolbar-group">
      <label class="device-select">
        編集対象デバイス:
        <select
          value={serialClient.editingConfig.deviceType}
          onchange={(e) => serialClient.setDeviceType(e.currentTarget.value as DeviceType)}
        >
          {#each Object.values(DEVICE_PROFILES) as profile}
            <option value={profile.type}>{profile.displayName} ({profile.type})</option>
          {/each}
        </select>
      </label>
      <button
        type="button"
        disabled={serialClient.deviceConfig == null}
        onclick={() => serialClient.loadConfigToEditing()}
      >
        ▶ 機器から取り込む
      </button>
      <button
        type="button"
        class="primary-btn"
        disabled={serialClient.currentPort == null}
        onclick={() => serialClient.saveConfigFromEditing()}
      >
        ◀ 機器へ書き込む
      </button>
    </div>

    <div class="toolbar-group">
      <button
        type="button"
        onclick={() => {
          dialog.showModal();
          showEditor = true;
        }}
      >
        JSON直接編集
      </button>
      <button type="button" onclick={handleExportConfig}>JSON出力</button>
      <button type="button" onclick={() => configImportInput.click()}>JSON読込</button>
      <button type="button" onclick={() => serialClient.resetEditingToDefault()}>
        初期設定に戻す
      </button>
      <input
        bind:this={configImportInput}
        type="file"
        accept="application/json,.json"
        class="hidden-input"
        onchange={handleImportConfig}
      />
    </div>
  </section>

  <div class="status-strip">
    <span>通信ログ: <code>{serialClient.message || "ready"}</code></span>
    <button
      type="button"
      class="link-btn"
      onclick={() => {
        showDeviceConfigCompare = !showDeviceConfigCompare;
      }}
    >
      {showDeviceConfigCompare ? "▼ 機器の現在設定を隠す" : "▶ 機器の現在設定を比較表示"}
    </button>
  </div>

  {#if uiNotice}
    <p class="ui-notice">{uiNotice}</p>
  {/if}
  {#if editingWarnings.length > 0}
    <ul class="warnings">
      {#each editingWarnings as warning}
        <li>{warning}</li>
      {/each}
    </ul>
  {/if}

  <main class="workbench-grid">
    <section class="pad-panel">
      <h2>デバイスレイアウト</h2>
      <DeviceVisualPad
        deviceType={serialClient.editingConfig.deviceType}
        slots={serialClient.editingConfig.slots}
        {selectedSlotIndex}
        onselect={(idx) => {
          selectedSlotIndex = idx;
        }}
        onedit={(idx) => {
          selectedSlotIndex = idx;
          openSlotEditor(idx);
        }}
      />

      <div class="selected-inspector">
        <div class="inspector-head">
          <strong>{activeProfile.slotLabels[selectedSlotIndex] ?? `Slot ${selectedSlotIndex + 1}`}</strong>
          <button type="button" class="primary-btn" onclick={() => openSlotEditor(selectedSlotIndex)}>
            このスロットを編集
          </button>
        </div>
        <div class="inspector-body">
          <SlotView
            slot={serialClient.editingConfig.slots[selectedSlotIndex] ?? ""}
            defaultExpanded={true}
          />
        </div>
      </div>
    </section>

    <section class="slots-panel">
      <h2>編集中の全スロット ({activeProfile.displayName})</h2>
      <SlotListView
        slotlist={serialClient.editingConfig.slots}
        deviceType={serialClient.editingConfig.deviceType}
        draggable={true}
        {macroStore}
        {selectedSlotIndex}
        onselectslot={(idx) => {
          selectedSlotIndex = idx;
        }}
        onimportmacro={handleImportSlotMacro}
        oneditslot={(slotIndex) => openSlotEditor(slotIndex)}
        onchange={() => serialClient.refreshDirty()}
      />

      {#if showDeviceConfigCompare}
        <div class="compare-box">
          <h3>実機の現在の設定</h3>
          {#if serialClient.deviceConfig}
            <SlotListView
              slotlist={serialClient.deviceConfig.slots}
              deviceType={serialClient.deviceConfig.deviceType}
              draggable={false}
            />
          {:else}
            <p class="muted">未接続または設定未取得</p>
          {/if}
        </div>
      {/if}
    </section>
  </main>

  <MacroLibrary
    store={macroStore}
    profile={activeProfile}
    onassign={(slotIndex, macro) => {
      serialClient.assignSlot(slotIndex, macro);
      selectedSlotIndex = slotIndex;
      uiNotice = `「${macro.name}」を ${activeProfile.slotLabels[slotIndex] ?? `Slot ${slotIndex + 1}`} に割り当てました。`;
    }}
    oncreate={() => {
      macroDialogState = {
        macro: { name: "", actions: [{ type: "" }] },
        isNew: true,
      };
    }}
    onedit={(macro) => {
      macroDialogState = {
        macro: cloneMacroCommand(macro),
        isNew: false,
      };
    }}
    onduplicate={(name) => {
      const copy = macroStore.duplicate(name);
      if (copy) {
        uiNotice = `「${copy.name}」として複製しました。`;
      }
    }}
  />
</div>

<dialog
  bind:this={dialog}
  class="json-dialog"
  onclose={() => {
    serialClient.message = "closed";
    showEditor = false;
  }}
>
  {#if showEditor}
    <JsonEdit
      editingConfig={serialClient.editingConfig}
      onsave={(value) => {
        const error = serialClient.updateEditing(value);
        if (!error) {
          dialog.close();
        }
        return error;
      }}
      oncancel={() => {
        dialog.close();
      }}
    />
  {/if}
</dialog>

{#if macroDialogState}
  <MacroEditDialog
    macro={macroDialogState.macro}
    isNew={macroDialogState.isNew}
    onsave={handleSaveMacroDialog}
    onduplicate={handleDuplicateFromDialog}
    oncancel={() => {
      macroDialogState = null;
    }}
  />
{/if}

{#if slotDialogState}
  <SlotEditDialog
    slotIndex={slotDialogState.slotIndex}
    slot={slotDialogState.slot}
    profile={activeProfile}
    {macroStore}
    onsave={(updated, savedMacro) => {
      serialClient.assignSlot(slotDialogState!.slotIndex, updated);
      if (savedMacro) {
        macroStore.upsert(savedMacro);
      }
      uiNotice = `Slot ${slotDialogState!.slotIndex + 1} を更新しました。`;
      slotDialogState = null;
    }}
    oncancel={() => {
      slotDialogState = null;
    }}
  />
{/if}

<style>
  :global(body) {
    margin: 0;
    font-family: "Segoe UI", "Yu Gothic UI", sans-serif;
    background-color: #f1f5f9;
    color: #0f172a;
  }
  .workbench-shell {
    max-width: 1280px;
    margin: 0 auto;
    padding: 14px;
    display: flex;
    flex-direction: column;
    gap: 10px;
  }
  .topbar {
    background: white;
    border: 1px solid #cbd5e1;
    border-radius: 10px;
    padding: 10px 14px;
    display: flex;
    justify-content: space-between;
    align-items: center;
    flex-wrap: wrap;
    gap: 10px;
  }
  .brand {
    display: flex;
    align-items: center;
    gap: 10px;
    flex-wrap: wrap;
  }
  .brand h1 {
    margin: 0;
    font-size: 1.35rem;
  }
  .subtitle {
    color: #64748b;
    font-size: 0.85rem;
  }
  .device-badge {
    padding: 2px 10px;
    border-radius: 999px;
    background: #dbeafe;
    color: #1e40af;
    font-size: 0.8rem;
    font-weight: 600;
  }
  .device-badge.disconnected {
    background: #e2e8f0;
    color: #475569;
  }
  .dirty-badge {
    padding: 2px 10px;
    border-radius: 999px;
    background: #fef3c7;
    color: #92400e;
    font-size: 0.8rem;
    font-weight: 600;
  }
  .connection-actions {
    display: flex;
    flex-wrap: wrap;
    gap: 6px;
  }
  .toolbar {
    background: white;
    border: 1px solid #cbd5e1;
    border-radius: 10px;
    padding: 10px 14px;
    display: flex;
    justify-content: space-between;
    flex-wrap: wrap;
    gap: 10px;
    align-items: center;
  }
  .toolbar-group {
    display: flex;
    flex-wrap: wrap;
    gap: 8px;
    align-items: center;
  }
  .primary-btn {
    background-color: #2563eb;
    color: white;
    border: 1px solid #1d4ed8;
    border-radius: 6px;
    padding: 4px 10px;
    cursor: pointer;
  }
  .primary-btn:disabled {
    opacity: 0.45;
    cursor: not-allowed;
  }
  .danger-btn {
    background-color: #fee2e2;
    color: #991b1b;
    border: 1px solid #fca5a5;
    border-radius: 6px;
    padding: 4px 10px;
  }
  .status-strip {
    display: flex;
    justify-content: space-between;
    align-items: center;
    padding: 0 4px;
    font-size: 0.85rem;
    color: #475569;
    flex-wrap: wrap;
    gap: 8px;
  }
  .link-btn {
    background: transparent;
    border: none;
    color: #2563eb;
    cursor: pointer;
    font-size: 0.85rem;
  }
  .workbench-grid {
    display: grid;
    grid-template-columns: minmax(300px, 390px) 1fr;
    gap: 12px;
    align-items: start;
  }
  @media (max-width: 860px) {
    .workbench-grid {
      grid-template-columns: 1fr;
    }
  }
  .pad-panel,
  .slots-panel {
    background: white;
    border: 1px solid #cbd5e1;
    border-radius: 10px;
    padding: 12px;
  }
  .pad-panel h2,
  .slots-panel h2 {
    margin: 0 0 10px 0;
    font-size: 1.05rem;
  }
  .selected-inspector {
    margin-top: 12px;
    border: 1px solid #cbd5e1;
    border-radius: 8px;
    padding: 10px;
    background: #f8fafc;
  }
  .inspector-head {
    display: flex;
    justify-content: space-between;
    align-items: center;
    margin-bottom: 8px;
  }
  .compare-box {
    margin-top: 14px;
    padding-top: 12px;
    border-top: 1px dashed #cbd5e1;
  }
  .compare-box h3 {
    margin: 0 0 8px 0;
    font-size: 0.95rem;
    color: #334155;
  }
  .hidden-input {
    display: none;
  }
  .ui-notice {
    margin: 0;
    padding: 8px 12px;
    border-radius: 6px;
    background-color: #dbeafe;
    color: #1e40af;
    border: 1px solid #93c5fd;
  }
  .warnings {
    margin: 0;
    padding: 8px 12px 8px 28px;
    background-color: #fef3c7;
    border: 1px solid #fcd34d;
    border-radius: 6px;
    color: #92400e;
  }
  .muted {
    color: #64748b;
  }
  .json-dialog {
    width: 80%;
    border-radius: 9px;
    border: 1px #1e1e1e solid;
    background-color: #1e1e1e;
  }
</style>
