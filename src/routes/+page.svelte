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
  import SerialConsole from "./SerialConsole.svelte";
  import SlotEditDialog from "./SlotEditDialog.svelte";
  import SlotListView from "./SlotListView.svelte";
  import SlotView from "./SlotView.svelte";
  import TestBenchDialog from "./TestBenchDialog.svelte";

  const serialClient = new SerialClient();
  const macroStore = new MacroStore();

  let showEditor = $state(false);
  let showSerialConsole = $state(false);
  let showTestBench = $state(false);
  let workbenchView = $state<"editing" | "device">("editing");
  let testBenchInitialSource = $state<"editing" | "device">("editing");
  let testBenchInitialSlotIndex = $state(0);
  let testBenchDraft: { label: string; command: SlotCommand } | null = $state(null);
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
  let isConnected = $derived(serialClient.currentPort !== null);
  let connectedDeviceProfile = $derived(
    serialClient.deviceConfig
      ? DEVICE_PROFILES[serialClient.deviceConfig.deviceType]
      : serialClient.connectedDeviceInfo
        ? DEVICE_PROFILES[serialClient.connectedDeviceInfo.deviceType]
        : null,
  );
  let comparableDeviceSlots = $derived(
    serialClient.deviceSyncState === "diff" || serialClient.deviceSyncState === "synced"
      ? serialClient.deviceConfig?.slots
      : undefined,
  );
  let canViewDevice = $derived(isConnected && serialClient.deviceConfig !== null);
  let displayedTheme = $derived<"editing" | "device">(
    workbenchView === "device" && canViewDevice ? "device" : "editing",
  );
  let displayedProfile = $derived(
    displayedTheme === "device" && connectedDeviceProfile ? connectedDeviceProfile : activeProfile,
  );
  let displayedSlots = $derived(
    displayedTheme === "device" && serialClient.deviceConfig
      ? serialClient.deviceConfig.slots
      : serialClient.editingConfig.slots,
  );

  $effect(() => {
    if (workbenchView === "device" && !canViewDevice) {
      workbenchView = "editing";
    }
  });

  $effect(() => {
    if (selectedSlotIndex >= displayedProfile.slotCount) {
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

  function openTestBench(
    slotIndex: number = selectedSlotIndex,
    draft: { label: string; command: SlotCommand } | null = null,
    source: "editing" | "device" = displayedTheme,
  ) {
    const targetLimit =
      source === "device" && connectedDeviceProfile
        ? connectedDeviceProfile.slotCount
        : activeProfile.slotCount;
    testBenchInitialSource = source;
    testBenchInitialSlotIndex = slotIndex >= 0 && slotIndex < targetLimit ? slotIndex : 0;
    testBenchDraft = draft;
    showTestBench = true;
  }

  async function handleExecTempCommand(command: SlotCommand) {
    const ok = await serialClient.execTempCommand(command);
    if (ok) {
      uiNotice = "編集中の内容をフラッシュ書き込みなしで一時実行しました (exec_json)。";
    }
  }

  async function handleRunSlot(slotIndex: number) {
    const ok = await serialClient.runSlot(slotIndex);
    if (ok) {
      const targetProfile = connectedDeviceProfile ?? activeProfile;
      uiNotice = `実機の設定の ${targetProfile.slotLabels[slotIndex] ?? `Slot ${slotIndex + 1}`} を実行しました (run ${slotIndex + 1})。`;
    }
  }

  async function handleCancelExecution() {
    const ok = await serialClient.cancelExecution();
    if (ok) {
      uiNotice = "実行停止コマンド (cancel) を送信しました。";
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
        <span class="device-badge connected">
          実機接続中: {DEVICE_PROFILES[serialClient.connectedDeviceInfo.deviceType].displayName}
          {#if serialClient.connectedDeviceInfo.firmwareVersion}
            v{serialClient.connectedDeviceInfo.firmwareVersion}
          {/if}
        </span>
      {:else}
        <span class="device-badge disconnected">未接続</span>
      {/if}
      {#if serialClient.deviceSyncState === "synced"}
        <span class="sync-state-badge synced">実機と一致 ✓</span>
      {:else if serialClient.deviceSyncState === "diff"}
        <span class="sync-state-badge diff">実機と差分あり</span>
      {:else if serialClient.deviceSyncState === "device_mismatch"}
        <span class="sync-state-badge diff">接続中の実機とデバイス種別が異なります</span>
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
        class="import-device-btn"
        disabled={serialClient.deviceConfig == null}
        onclick={() => {
          serialClient.loadConfigToEditing();
          workbenchView = "editing";
        }}
      >
        実機から読込
      </button>
      <button
        type="button"
        class={["write-device-btn", serialClient.deviceSyncState === "diff" && "needs-write"]}
        disabled={serialClient.currentPort == null}
        onclick={() => serialClient.saveConfigFromEditing()}
      >
        設定を書込
      </button>
    </div>

    <div class="toolbar-group">
      <button
        type="button"
        class="testbench-open-btn"
        onclick={() => openTestBench(selectedSlotIndex)}
      >
        入力テスト画面
      </button>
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
    <div class="status-actions">
      <button
        type="button"
        class="link-btn"
        onclick={() => {
          showSerialConsole = !showSerialConsole;
        }}
      >
        {showSerialConsole
          ? "▼ シリアルコンソールを隠す"
          : `▶ シリアルコンソールを開く (${serialClient.logs.length})`}
      </button>
    </div>
  </div>

  {#if showSerialConsole}
    <SerialConsole
      logs={serialClient.logs}
      connected={isConnected}
      {selectedSlotIndex}
      onsend={(cmd) => serialClient.sendCommand(cmd)}
      onclear={() => serialClient.clearLogs()}
    />
  {/if}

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

  <section class={["view-switch-bar", `theme-${displayedTheme}`]}>
    <div class="view-switcher" role="tablist" aria-label="表示対象の切り替え">
      <button
        type="button"
        class={["view-tab", "editing-tab", displayedTheme === "editing" && "active"]}
        onclick={() => {
          workbenchView = "editing";
        }}
      >
        ブラウザ編集中
      </button>
      <button
        type="button"
        class={["view-tab", "device-tab", displayedTheme === "device" && "active"]}
        disabled={!canViewDevice}
        title={canViewDevice
          ? "実機の設定を表示します（読み取り専用）"
          : "デバイスに接続すると実機の設定を確認できます"}
        onclick={() => {
          workbenchView = "device";
        }}
      >
        実機の設定
      </button>
    </div>
    <span class="view-switch-hint">
      {#if displayedTheme === "device"}
        実機の設定を表示中（読み取り専用） — 編集する場合は「実機から読込」または「ブラウザ編集中」へ切り替えてください
      {:else}
        ブラウザ上の編集中設定を表示中 — 変更後に「設定を書込」で接続中の実機へ展開できます
      {/if}
    </span>
  </section>

  <main class="workbench-grid">
    <section class={["pad-panel", `theme-${displayedTheme}`]}>
      <div class="panel-heading">
        <h2>デバイスレイアウト</h2>
        <span class={["scope-badge", displayedTheme]}>
          {displayedTheme === "device" ? "実機の設定" : "ブラウザ編集中"}
        </span>
      </div>
      <DeviceVisualPad
        deviceType={displayedProfile.type}
        slots={displayedSlots}
        {selectedSlotIndex}
        theme={displayedTheme}
        hint={displayedTheme === "device"
          ? "クリックで実機の設定のスロット内容を確認できます（読み取り専用）"
          : "クリックでスロット選択・ダブルクリックで編集ダイアログを開きます"}
        keyTitle={displayedTheme === "device"
          ? "クリックで内容を確認"
          : "クリックで選択 / ダブルクリックで編集"}
        onselect={(idx) => {
          selectedSlotIndex = idx;
        }}
        onedit={displayedTheme === "editing"
          ? (idx) => {
              selectedSlotIndex = idx;
              openSlotEditor(idx);
            }
          : undefined}
      />

      <div class={["selected-inspector", displayedTheme]}>
        <div class="inspector-head">
          <strong>{displayedProfile.slotLabels[selectedSlotIndex] ?? `Slot ${selectedSlotIndex + 1}`}</strong>
          {#if displayedTheme === "editing"}
            <button type="button" class="primary-btn" onclick={() => openSlotEditor(selectedSlotIndex)}>
              このスロットを編集
            </button>
          {:else}
            <button
              type="button"
              class="import-device-btn"
              onclick={() => {
                serialClient.loadConfigToEditing();
                workbenchView = "editing";
              }}
            >
              実機から読込して編集
            </button>
          {/if}
        </div>
        <div class="inspector-body">
          <SlotView
            slot={displayedSlots[selectedSlotIndex] ?? ""}
            defaultExpanded={true}
          />
        </div>
      </div>
    </section>

    <section class={["slots-panel", `theme-${displayedTheme}`]}>
      <div class="panel-heading">
        <h2>
          {displayedTheme === "device"
            ? `実機の設定の全スロット (${displayedProfile.displayName})`
            : `編集中の全スロット (${displayedProfile.displayName})`}
        </h2>
        <span class={["scope-badge", displayedTheme]}>
          {displayedTheme === "device" ? "実機の設定" : "ブラウザ編集中"}
        </span>
      </div>
      {#if displayedTheme === "editing"}
        <SlotListView
          slotlist={serialClient.editingConfig.slots}
          deviceType={serialClient.editingConfig.deviceType}
          draggable={true}
          {macroStore}
          deviceSlots={comparableDeviceSlots}
          theme="editing"
          {selectedSlotIndex}
          onselectslot={(idx) => {
            selectedSlotIndex = idx;
          }}
          onimportmacro={handleImportSlotMacro}
          oneditslot={(slotIndex) => openSlotEditor(slotIndex)}
          onchange={() => serialClient.refreshDirty()}
        />
      {:else if serialClient.deviceConfig}
        <SlotListView
          slotlist={serialClient.deviceConfig.slots}
          deviceType={serialClient.deviceConfig.deviceType}
          theme="device"
          draggable={false}
          {selectedSlotIndex}
          onselectslot={(idx) => {
            selectedSlotIndex = idx;
          }}
        />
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
    ontestdraft={(draft) => {
      openTestBench(selectedSlotIndex, {
        label: `マクロ編集: ${draft.name}`,
        command: draft,
      });
    }}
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
    ontestdraft={(draft) => {
      const targetIdx = slotDialogState!.slotIndex;
      openTestBench(targetIdx, {
        label: `${activeProfile.slotLabels[targetIdx] ?? `Slot ${targetIdx + 1}`} の編集内容`,
        command: draft,
      });
    }}
    oncancel={() => {
      slotDialogState = null;
    }}
  />
{/if}

{#if showTestBench}
  <TestBenchDialog
    editingProfile={activeProfile}
    editingSlots={serialClient.editingConfig.slots}
    deviceProfile={connectedDeviceProfile}
    deviceSlots={serialClient.deviceConfig?.slots ?? null}
    draftTest={testBenchDraft}
    initialSource={testBenchInitialSource}
    initialSlotIndex={testBenchInitialSlotIndex}
    connected={isConnected}
    deviceSyncState={serialClient.deviceSyncState}
    serialLogs={serialClient.logs}
    onexecjson={(cmd) => handleExecTempCommand(cmd)}
    onrunslot={(idx) => handleRunSlot(idx)}
    onstop={() => handleCancelExecution()}
    onclose={() => {
      showTestBench = false;
      testBenchDraft = null;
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
    font-size: 0.8rem;
    font-weight: 600;
  }
  .device-badge.connected {
    background: #e5f0e9;
    color: #264d38;
    border: 1px solid #9bbda8;
  }
  .device-badge.disconnected {
    background: #e2e8f0;
    color: #475569;
  }
  .sync-state-badge {
    padding: 2px 10px;
    border-radius: 999px;
    font-size: 0.8rem;
    font-weight: 600;
  }
  .sync-state-badge.synced {
    background: #eef5f0;
    color: #2f5a42;
    border: 1px solid #8eb39d;
  }
  .sync-state-badge.diff {
    background: #fef3c7;
    color: #92400e;
    border: 1px solid #f59e0b;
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
  .primary-btn:disabled,
  .import-device-btn:disabled,
  .write-device-btn:disabled {
    opacity: 0.45;
    cursor: not-allowed;
  }
  .import-device-btn {
    background-color: #3b6e52;
    color: white;
    border: 1px solid #2f5a42;
    border-radius: 6px;
    padding: 4px 10px;
    cursor: pointer;
    font-weight: 600;
  }
  .write-device-btn {
    background-color: #2563eb;
    color: white;
    border: 1px solid #1d4ed8;
    border-radius: 6px;
    padding: 4px 10px;
    cursor: pointer;
    font-weight: 600;
  }
  .write-device-btn.needs-write {
    box-shadow: 0 0 0 2px rgba(245, 158, 11, 0.45);
  }
  .danger-btn {
    background-color: #fee2e2;
    color: #991b1b;
    border: 1px solid #fca5a5;
    border-radius: 6px;
    padding: 4px 10px;
  }
  .testbench-open-btn {
    background-color: #eff6ff;
    color: #1d4ed8;
    border: 1px solid #93c5fd;
    border-radius: 6px;
    padding: 4px 10px;
    cursor: pointer;
    font-weight: 600;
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
  .status-actions {
    display: flex;
    align-items: center;
    flex-wrap: wrap;
    gap: 10px;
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
  .view-switch-bar {
    background: #f8fbff;
    border: 1px solid #bfdbfe;
    border-radius: 10px;
    padding: 8px 12px;
    display: flex;
    justify-content: space-between;
    align-items: center;
    flex-wrap: wrap;
    gap: 10px;
    transition: background-color 0.15s ease, border-color 0.15s ease;
  }
  .view-switch-bar.theme-device {
    background: #f4f8f5;
    border-color: #b7d0c0;
  }
  .view-switcher {
    display: flex;
    gap: 6px;
    flex-wrap: wrap;
  }
  .view-tab {
    padding: 5px 12px;
    border-radius: 7px;
    border: 1px solid #cbd5e1;
    background: white;
    color: #334155;
    font-size: 0.84rem;
    font-weight: 600;
    cursor: pointer;
    transition: background-color 0.12s ease, border-color 0.12s ease, color 0.12s ease;
  }
  .view-tab.editing-tab.active {
    background: #2563eb;
    border-color: #1d4ed8;
    color: white;
  }
  .view-tab.device-tab.active {
    background: #3b6e52;
    border-color: #2f5a42;
    color: white;
  }
  .view-tab:disabled {
    opacity: 0.45;
    cursor: not-allowed;
  }
  .view-switch-hint {
    font-size: 0.8rem;
    color: #475569;
  }
  .pad-panel,
  .slots-panel {
    background: white;
    border: 1px solid #cbd5e1;
    border-radius: 10px;
    padding: 12px;
    transition: background-color 0.15s ease, border-color 0.15s ease;
  }
  .pad-panel.theme-editing,
  .slots-panel.theme-editing {
    background: #f8fbff;
    border: 2px solid #93c5fd;
  }
  .pad-panel.theme-device,
  .slots-panel.theme-device {
    background: #f4f8f5;
    border: 2px solid #7ca38c;
  }
  .panel-heading {
    display: flex;
    justify-content: space-between;
    align-items: center;
    gap: 8px;
    margin-bottom: 10px;
    flex-wrap: wrap;
  }
  .pad-panel h2,
  .slots-panel h2 {
    margin: 0;
    font-size: 1.05rem;
  }
  .scope-badge {
    font-size: 0.74rem;
    padding: 2px 8px;
    border-radius: 999px;
    font-weight: 700;
  }
  .scope-badge.editing {
    background: #dbeafe;
    color: #1e40af;
    border: 1px solid #93c5fd;
  }
  .scope-badge.device {
    background: #e5f0e9;
    color: #264d38;
    border: 1px solid #9bbda8;
  }
  .selected-inspector {
    margin-top: 12px;
    border: 1px solid #bfdbfe;
    border-radius: 8px;
    padding: 10px;
    background: white;
  }
  .selected-inspector.device {
    border-color: #b7d0c0;
  }
  .inspector-head {
    display: flex;
    justify-content: space-between;
    align-items: center;
    margin-bottom: 8px;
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
