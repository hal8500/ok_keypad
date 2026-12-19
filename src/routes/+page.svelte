<script lang="ts">
  import {
    DEVICE_PROFILES,
    type DeviceType,
  } from "$lib/device_profiles";
  import { MacroStore } from "$lib/macro_store.svelte";
  import { SerialClient } from "$lib/serial_client.svelte";
  import {
    cloneMacroCommand,
    normalizeConfig,
    validateConfigForDevice,
    type MacroCommand,
    type SlotCommand,
  } from "$lib/types";
  import { onMount, onDestroy } from "svelte";
  import JsonEdit from "./JsonEdit.svelte";
  import MacroEditDialog from "./MacroEditDialog.svelte";
  import MacroLibrary from "./MacroLibrary.svelte";
  import SlotEditDialog from "./SlotEditDialog.svelte";
  import SlotListView from "./SlotListView.svelte";

  const serialClient = new SerialClient();
  const macroStore = new MacroStore();

  let showEditor = $state(false);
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

  let editingWarnings = $derived(validateConfigForDevice(serialClient.editingConfig));

  async function connect(port: SerialPort) {
    try {
      await serialClient.openPort(port);
      await serialClient.requestDeviceInfo();
      await serialClient.requestList();
    } catch (e) {
      console.error(e);
    }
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

    navigator.serial.addEventListener("connect", (e) => {
      serialClient.reloadPorts();
    });

    navigator.serial.addEventListener("disconnect", async (e) => {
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

<h1>ok_keypad 設定</h1>
<p>
  ok_keypadのキー設定を行うためのサイトです。<br />
  ok_keypadとPCをUSBケーブルで接続し、「シリアルポート接続要求」ボタンを押してください。<br
  />
  一度接続要求された機器はリストに表示されるようになります。リストにある場合は「接続」ボタンを押してください。<br
  />
</p>
<hr />
<div class="debuginfo">
  <h2>デバッグ情報</h2>
  <pre><code>{serialClient.message}</code></pre>
</div>
<div>
  <h2>シリアルポート設定</h2>
  <div>
    <button onclick={() => serialClient.requestPort()}>シリアルポート接続要求</button>
  </div>
  <ul>
    {#each serialClient.ports as port}
      <li>
        <pre><code>{JSON.stringify(port.getInfo())}</code></pre>
        {#if port == serialClient.currentPort}
          <button onclick={() => serialClient.close()}>切断</button>
          <span>connected</span>
          {#if serialClient.connectedDeviceInfo}
            <span class="device-badge">
              {DEVICE_PROFILES[serialClient.connectedDeviceInfo.deviceType].displayName}
              ({serialClient.connectedDeviceInfo.deviceType})
              {#if serialClient.connectedDeviceInfo.firmwareVersion}
                v{serialClient.connectedDeviceInfo.firmwareVersion}
              {/if}
            </span>
          {/if}
        {:else}
          <button onclick={() => connect(port)}>接続</button>
        {/if}
      </li>
    {/each}
  </ul>
</div>

<hr />
<div class="menu">
  <button disabled={serialClient.deviceConfig == null} onclick={() => serialClient.loadConfigToEditing()}
    >▶ 機器の設定を取り込む</button
  >
  <button disabled={serialClient.currentPort == null} onclick={() => serialClient.saveConfigFromEditing()}
    >◀ 設定を機器に書き込む</button
  >
  <button
    onclick={() => {
      dialog.showModal();
      showEditor = true;
    }}
  >
    JSON編集
  </button>
  <button type="button" onclick={handleExportConfig}>設定JSONエクスポート</button>
  <button type="button" onclick={() => configImportInput.click()}>設定JSONインポート</button>
  <input
    bind:this={configImportInput}
    type="file"
    accept="application/json,.json"
    class="hidden-input"
    onchange={handleImportConfig}
  />
  <label class="device-select">
    デバイス種別:
    <select
      value={serialClient.editingConfig.deviceType}
      onchange={(e) => serialClient.setDeviceType(e.currentTarget.value as DeviceType)}
    >
      {#each Object.values(DEVICE_PROFILES) as profile}
        <option value={profile.type}>{profile.displayName} ({profile.type})</option>
      {/each}
    </select>
  </label>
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
<div class="container">
  <div class="item">
    <h2>現在のボタン設定</h2>
    {#if serialClient.deviceConfig}
      <SlotListView
        slotlist={serialClient.deviceConfig.slots}
        deviceType={serialClient.deviceConfig.deviceType}
        draggable={false}
      />
    {:else if serialClient.currentPort}
      <p>設定データ未取得（「◀ 設定を機器に書き込む」で書き込めます）</p>
    {:else}
      <p>未接続</p>
    {/if}
  </div>
  <div class="item">
    <h2>編集中の設定</h2>
    <SlotListView
      slotlist={serialClient.editingConfig.slots}
      deviceType={serialClient.editingConfig.deviceType}
      draggable={true}
      {macroStore}
      onimportmacro={handleImportSlotMacro}
      oneditslot={(slotIndex, slot) => {
        slotDialogState = {
          slotIndex,
          slot: JSON.parse(JSON.stringify(slot)) as SlotCommand,
        };
      }}
      onchange={() => serialClient.refreshDirty()}
    />
  </div>
</div>

<MacroLibrary
  store={macroStore}
  profile={DEVICE_PROFILES[serialClient.editingConfig.deviceType]}
  onassign={(slotIndex, macro) => {
    serialClient.assignSlot(slotIndex, macro);
    uiNotice = `「${macro.name}」を Slot ${slotIndex + 1} に割り当てました。`;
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

<hr />

<dialog
  bind:this={dialog}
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
    ></JsonEdit>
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
    profile={DEVICE_PROFILES[serialClient.editingConfig.deviceType]}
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
  .container {
    display: flex;
    flex-wrap: wrap;
  }
  .menu {
    margin: 1px;
    padding: 5px;
    display: flex;
    flex-wrap: wrap;
    gap: 8px;
    align-items: center;
  }
  .hidden-input {
    display: none;
  }
  .ui-notice {
    margin: 6px 5px;
    padding: 6px 12px;
    border-radius: 5px;
    background-color: #e7f3ff;
    border: 1px solid #9ec5fe;
    color: #0b4f8a;
  }
  .device-select {
    margin-left: 8px;
  }
  .device-badge {
    margin-left: 8px;
    padding: 2px 8px;
    border-radius: 4px;
    background-color: #e7f3ff;
    color: #0b4f8a;
    border: 1px solid #9ec5fe;
    font-size: 0.85rem;
  }
  .warnings {
    margin: 6px 5px;
    padding: 8px 12px 8px 28px;
    background-color: #fff8e1;
    border: 1px solid #f0c36d;
    border-radius: 5px;
    color: #6b4c00;
  }
  .item {
    flex-grow: 1;
    border: solid 1px black;
    border-radius: 5px;
    margin: 5px;
    padding: 5px;
  }
  .debuginfo {
    width: 100%;
    overflow: auto;
  }
  dialog {
    width: 80%;
    border-radius: 9px;
    border: 1px #1e1e1e solid;
    background-color: #1e1e1e;
  }
</style>
