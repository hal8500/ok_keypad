<script lang="ts">
  import type { DeviceProfile } from "#lib/device_profiles.ts";
  import {
    formatEventTime,
    formatKeyLabel,
    getMouseButtonName,
    shouldPreventBrowserKeyDefault,
    type InputEventLogEntry,
    type MouseButtonName,
  } from "#lib/key_monitor.ts";
  import type { DeviceSyncState, SerialLogEntry } from "#lib/serial_client.svelte.ts";
  import { explainAction, isMacroCommand, type SlotCommand, type SlotList } from "#lib/types.ts";
  import { onDestroy, onMount } from "svelte";
  import DeviceVisualPad from "./DeviceVisualPad.svelte";
  import SlotView from "./SlotView.svelte";

  const MAX_INPUT_LOGS = 60;

  type TestSource = "draft" | "editing" | "device";

  let {
    editingProfile,
    editingSlots,
    deviceProfile = null,
    deviceSlots = null,
    draftTest = null,
    initialSource = "editing",
    initialSlotIndex = 0,
    connected,
    deviceSyncState,
    serialLogs,
    onexecjson,
    onrunslot,
    onstop,
    onclose,
  }: {
    editingProfile: DeviceProfile;
    editingSlots: SlotList;
    deviceProfile?: DeviceProfile | null;
    deviceSlots?: SlotList | null;
    draftTest?: { label: string; command: SlotCommand } | null;
    initialSource?: "editing" | "device";
    initialSlotIndex?: number;
    connected: boolean;
    deviceSyncState: DeviceSyncState;
    serialLogs: SerialLogEntry[];
    onexecjson: (command: SlotCommand) => Promise<void> | void;
    onrunslot: (slotIndex: number) => Promise<void> | void;
    onstop: () => Promise<void> | void;
    onclose: () => void;
  } = $props();

  let dialogEl: HTMLDialogElement | undefined = $state();
  let testTextarea: HTMLTextAreaElement | undefined = $state();
  let serialLogBox: HTMLDivElement | undefined = $state();

  let testSource = $state<TestSource>("editing");
  let selectedSlotIndex = $state(0);
  let testText = $state("");
  let isInputFocused = $state(false);
  let autoFocusInput = $state(true);
  let captureSpecialKeys = $state(true);

  let pressedMouseButtons = $state<Record<MouseButtonName, boolean>>({
    LEFT: false,
    MIDDLE: false,
    RIGHT: false,
  });
  let mouseClickCounts = $state<Record<MouseButtonName, number>>({
    LEFT: 0,
    MIDDLE: 0,
    RIGHT: 0,
  });
  let mousePos = $state<{ x: number; y: number } | null>(null);
  let mouseDelta = $state({ dx: 0, dy: 0 });
  let totalMouseMove = $state({ dx: 0, dy: 0 });
  let delayedRunRemaining = $state(0);
  let delayedRunTimer: ReturnType<typeof setInterval> | null = null;

  let inputLogs: InputEventLogEntry[] = $state([]);
  let nextInputLogId = 1;

  let canSwitchToDevice = $derived(connected && deviceProfile !== null && deviceSlots !== null);
  let activeTheme = $derived<"editing" | "device">(testSource === "device" ? "device" : "editing");
  let activeProfile = $derived(
    testSource === "device" && deviceProfile ? deviceProfile : editingProfile,
  );
  let activeSlots = $derived(
    testSource === "device" && deviceSlots ? deviceSlots : editingSlots,
  );
  let recentSerialLogs = $derived(serialLogs.slice(-20));

  $effect(() => {
    if (testSource === "device" && !canSwitchToDevice) {
      testSource = draftTest ? "draft" : "editing";
    }
  });

  $effect(() => {
    if (selectedSlotIndex >= activeProfile.slotCount) {
      selectedSlotIndex = 0;
    }
  });

  $effect(() => {
    recentSerialLogs.length;
    if (serialLogBox) {
      serialLogBox.scrollTop = serialLogBox.scrollHeight;
    }
  });

  function getSlotSummary(cmd: SlotCommand | undefined): string {
    if (cmd === undefined || cmd === "") return "未設定";
    if (isMacroCommand(cmd)) return cmd.name;
    if (Array.isArray(cmd)) return `無名マクロ (${cmd.length})`;
    const info = explainAction(cmd);
    if (info.name === "type") return `"${info.arg}"`;
    return `${info.name}: ${info.arg}`;
  }

  function pushInputLog(
    kind: InputEventLogEntry["kind"],
    label: string,
    detail: string,
  ) {
    const entry: InputEventLogEntry = {
      id: nextInputLogId++,
      timestamp: formatEventTime(),
      kind,
      label,
      detail,
    };
    const next = [entry, ...inputLogs];
    inputLogs = next.length > MAX_INPUT_LOGS ? next.slice(0, MAX_INPUT_LOGS) : next;
  }

  function clearPressedMouseState() {
    pressedMouseButtons = { LEFT: false, MIDDLE: false, RIGHT: false };
  }

  function handleWindowKeyDown(e: KeyboardEvent) {
    const target = e.target;
    const isEditable =
      target instanceof HTMLTextAreaElement ||
      target instanceof HTMLInputElement ||
      target instanceof HTMLSelectElement;

    if (captureSpecialKeys && shouldPreventBrowserKeyDefault(e.key, isEditable)) {
      e.preventDefault();
    }

    if (!e.repeat) {
      const label = formatKeyLabel(e.key, e.code);
      const detail = e.code ? `${e.code} (key: ${JSON.stringify(e.key)})` : JSON.stringify(e.key);
      pushInputLog("keydown", label, detail);
    }
  }

  function handleWindowKeyUp(e: KeyboardEvent) {
    const label = formatKeyLabel(e.key, e.code);
    const detail = e.code ? `${e.code} (key: ${JSON.stringify(e.key)})` : JSON.stringify(e.key);
    pushInputLog("keyup", label, detail);
  }

  function handleWindowMouseUp(e: MouseEvent) {
    const name = getMouseButtonName(e.button);
    if (name && pressedMouseButtons[name]) {
      pressedMouseButtons = { ...pressedMouseButtons, [name]: false };
    }
  }

  function handlePadMouseDown(e: MouseEvent) {
    const name = getMouseButtonName(e.button);
    if (!name) return;
    if (name !== "LEFT") {
      e.preventDefault();
    }
    pressedMouseButtons = { ...pressedMouseButtons, [name]: true };
    mouseClickCounts = { ...mouseClickCounts, [name]: mouseClickCounts[name] + 1 };
    pushInputLog("mousedown", `Mouse ${name}`, `button=${e.button}`);
  }

  function handlePadMouseUp(e: MouseEvent) {
    const name = getMouseButtonName(e.button);
    if (!name) return;
    pressedMouseButtons = { ...pressedMouseButtons, [name]: false };
    pushInputLog("mouseup", `Mouse ${name}`, `button=${e.button}`);
  }

  function handlePadMouseMove(e: MouseEvent) {
    const target = e.currentTarget as HTMLElement;
    const rect = target.getBoundingClientRect();
    const x = Math.round(e.clientX - rect.left);
    const y = Math.round(e.clientY - rect.top);
    const dx = e.movementX || (mousePos ? x - mousePos.x : 0);
    const dy = e.movementY || (mousePos ? y - mousePos.y : 0);
    mousePos = { x, y };
    if (dx !== 0 || dy !== 0) {
      mouseDelta = { dx, dy };
      totalMouseMove = { dx: totalMouseMove.dx + dx, dy: totalMouseMove.dy + dy };
    }
  }

  function resetMouseMonitor() {
    mouseClickCounts = { LEFT: 0, MIDDLE: 0, RIGHT: 0 };
    mouseDelta = { dx: 0, dy: 0 };
    totalMouseMove = { dx: 0, dy: 0 };
  }

  function focusInputAfterAction(triggerEl?: HTMLElement | null) {
    if (autoFocusInput && testTextarea) {
      testTextarea.focus({ preventScroll: true });
    } else {
      triggerEl?.blur();
    }
  }

  function cancelDelayedRun() {
    if (delayedRunTimer !== null) {
      clearInterval(delayedRunTimer);
      delayedRunTimer = null;
    }
    delayedRunRemaining = 0;
  }

  async function executeCurrentTarget(moveFocusToInput: boolean, triggerEl?: HTMLElement | null) {
    if (!connected) return;
    resetMouseMonitor();
    if (moveFocusToInput) {
      focusInputAfterAction(triggerEl);
    } else {
      triggerEl?.blur();
    }

    if (testSource === "draft" && draftTest) {
      await onexecjson(draftTest.command);
      return;
    }
    if (testSource === "device") {
      await onrunslot(selectedSlotIndex);
      return;
    }
    const targetCmd = editingSlots[selectedSlotIndex] ?? "";
    await onexecjson(targetCmd);
  }

  async function handleRunCurrent(triggerEl?: HTMLElement | null) {
    cancelDelayedRun();
    await executeCurrentTarget(true, triggerEl);
  }

  function handleDelayedMouseRun(triggerEl: HTMLButtonElement) {
    triggerEl.blur();
    if (!connected) return;
    if (delayedRunTimer !== null) {
      cancelDelayedRun();
      return;
    }
    delayedRunRemaining = 2;
    delayedRunTimer = setInterval(() => {
      delayedRunRemaining -= 1;
      if (delayedRunRemaining <= 0) {
        cancelDelayedRun();
        void executeCurrentTarget(false);
      }
    }, 1000);
  }

  async function handlePadDoubleClick(slotIndex: number) {
    cancelDelayedRun();
    selectedSlotIndex = slotIndex;
    if (!connected) return;
    resetMouseMonitor();
    focusInputAfterAction();
    if (testSource === "device") {
      await onrunslot(slotIndex);
    } else {
      await onexecjson(editingSlots[slotIndex] ?? "");
    }
  }

  async function handleStop(triggerEl: HTMLButtonElement) {
    cancelDelayedRun();
    triggerEl.blur();
    await onstop();
  }

  function handleDialogCancel(e: Event) {
    if (captureSpecialKeys) {
      e.preventDefault();
    }
  }

  function closeDialog() {
    cancelDelayedRun();
    dialogEl?.close();
  }

  onMount(() => {
    testSource = draftTest
      ? "draft"
      : initialSource === "device" && canSwitchToDevice
        ? "device"
        : "editing";
    const initialLimit =
      testSource === "device" && deviceProfile ? deviceProfile.slotCount : editingProfile.slotCount;
    selectedSlotIndex =
      initialSlotIndex >= 0 && initialSlotIndex < initialLimit ? initialSlotIndex : 0;
    dialogEl?.showModal();
    if (autoFocusInput) {
      testTextarea?.focus({ preventScroll: true });
    }
    window.addEventListener("keydown", handleWindowKeyDown);
    window.addEventListener("keyup", handleWindowKeyUp);
    window.addEventListener("mouseup", handleWindowMouseUp);
    window.addEventListener("blur", clearPressedMouseState);
  });

  onDestroy(() => {
    cancelDelayedRun();
    window.removeEventListener("keydown", handleWindowKeyDown);
    window.removeEventListener("keyup", handleWindowKeyUp);
    window.removeEventListener("mouseup", handleWindowMouseUp);
    window.removeEventListener("blur", clearPressedMouseState);
  });
</script>

<dialog
  bind:this={dialogEl}
  class={["testbench-dialog", `theme-${activeTheme}`]}
  oncancel={handleDialogCancel}
  onclose={onclose}
>
  <div class="dialog-shell">
    <header class="dialog-header">
      <div class="header-left">
        <h2>実機テスト・入力モニター</h2>
        {#if connected && deviceProfile}
          <span class="pill-device">接続中: {deviceProfile.displayName}</span>
          {#if deviceSyncState === "synced"}
            <span class="pill-synced">実機と一致 ✓</span>
          {:else if deviceSyncState === "diff"}
            <span class="pill-diff">実機と差分あり</span>
          {:else if deviceSyncState === "device_mismatch"}
            <span class="pill-diff">別デバイス編集中</span>
          {/if}
        {:else}
          <span class="pill-offline">未接続（手元キーボード／物理操作の確認可）</span>
        {/if}
      </div>
      <button type="button" class="close-btn" onclick={closeDialog}>閉じる</button>
    </header>

    <section class={["control-bar", `theme-${activeTheme}`]}>
      <div class="source-row">
        <div class="source-switcher" role="tablist" aria-label="テスト対象の切り替え">
          {#if draftTest}
            <button
              type="button"
              class={["source-btn", "editing-tab", testSource === "draft" && "active"]}
              onclick={() => {
                testSource = "draft";
              }}
            >
              編集フォームの内容（一時実行）
            </button>
          {/if}
          <button
            type="button"
            class={["source-btn", "editing-tab", testSource === "editing" && "active"]}
            onclick={() => {
              testSource = "editing";
            }}
          >
            ブラウザ編集中（一時実行）
          </button>
          <button
            type="button"
            class={["source-btn", "device-tab", testSource === "device" && "active"]}
            disabled={!canSwitchToDevice}
            title={canSwitchToDevice
              ? "実機の設定に切り替えてテストします"
              : "デバイス接続中のみ切り替えできます"}
            onclick={() => {
              testSource = "device";
            }}
          >
            実機の設定
          </button>
        </div>

        <div class="run-buttons">
          <button
            type="button"
            class={["run-btn", activeTheme]}
            disabled={!connected}
            title={testSource === "device"
              ? `実機の設定の Slot ${selectedSlotIndex + 1} を実行 (run ${selectedSlotIndex + 1})`
              : "フラッシュに書き込まずに RAM 上で 1 回テスト実行します (exec_json)"}
            onclick={(e) => handleRunCurrent(e.currentTarget)}
          >
            ▶ テスト実行
            <span class="run-sub">
              {testSource === "device" ? "(実機 run)" : "(書込なし exec_json)"}
            </span>
          </button>
          <button
            type="button"
            class="danger-btn"
            disabled={!connected}
            onclick={(e) => handleStop(e.currentTarget)}
          >
            ■ 停止
          </button>
        </div>
      </div>

      {#if testSource !== "draft"}
        <div class="slot-row">
          <label class="slot-select">
            対象スロット:
            <select bind:value={selectedSlotIndex}>
              {#each Array.from({ length: activeProfile.slotCount }, (_, i) => i) as idx}
                <option value={idx}>
                  {activeProfile.slotLabels[idx] ?? `Slot ${idx + 1}`}: {getSlotSummary(activeSlots[idx])}
                </option>
              {/each}
            </select>
          </label>
        </div>
      {/if}

      <div class="options-row">
        <label class="check-opt">
          <input type="checkbox" bind:checked={autoFocusInput} />
          実行時に入力テスト欄へ自動フォーカス（スクロール防止）
        </label>
        <label class="check-opt">
          <input type="checkbox" bind:checked={captureSpecialKeys} />
          特殊キー（Tab / Esc / F1〜F12 / 欄外Space）のブラウザ動作を抑止
        </label>
      </div>
    </section>

    <div class="bench-grid">
      <div class="bench-col">
        {#if testSource === "draft" && draftTest}
          <section class="panel-card theme-editing">
            <div class="card-head">
              <div class="head-title">
                <h3>{draftTest.label}</h3>
                <span class="mode-badge editing">ブラウザ編集中（未保存）</span>
              </div>
            </div>
            <p class="draft-note">
              編集フォームの内容をそのまま <code>exec_json</code> でテストします（保存やフラッシュ書き込みは行いません）。
            </p>
            <div class="draft-preview">
              <SlotView slot={draftTest.command} defaultExpanded={true} />
            </div>
          </section>
        {:else}
          <section class={["panel-card", `theme-${activeTheme}`]}>
            <div class="card-head">
              <div class="head-title">
                <h3>デバイスレイアウト</h3>
                <span class={["mode-badge", activeTheme]}>
                  {activeTheme === "device" ? "実機の設定" : "ブラウザ編集中"}
                </span>
              </div>
              <span class={["selected-tag", activeTheme]}>
                {activeProfile.slotLabels[selectedSlotIndex] ?? `Slot ${selectedSlotIndex + 1}`}
              </span>
            </div>
            <DeviceVisualPad
              deviceType={activeProfile.type}
              slots={activeSlots}
              {selectedSlotIndex}
              theme={activeTheme}
              hint={connected
                ? activeTheme === "device"
                  ? "クリックで選択・ダブルクリックで実機の設定を実行 (run)"
                  : "クリックで選択・ダブルクリックで一時実行 (書込なし exec_json)"
                : "クリックで対象スロットを選択できます"}
              keyTitle={connected ? "クリックで選択 / ダブルクリックでテスト実行" : "クリックで選択"}
              onselect={(idx) => {
                selectedSlotIndex = idx;
              }}
              onedit={(idx) => {
                handlePadDoubleClick(idx);
              }}
            />
          </section>
        {/if}

        <section class="panel-card">
          <div class="card-head">
            <h3>マウス操作モニター</h3>
            <div class="card-actions">
              <button
                type="button"
                class={["delayed-run-btn", delayedRunRemaining > 0 && "counting"]}
                disabled={!connected}
                title="2秒後に現在のテスト対象を実行します。押したらすぐ下の枠内へカーソルを移動してください"
                onclick={(e) => handleDelayedMouseRun(e.currentTarget)}
              >
                {delayedRunRemaining > 0
                  ? `⏱ ${delayedRunRemaining}秒後に実行… (中止)`
                  : "⏱ 2秒後に実行"}
              </button>
            </div>
          </div>
          <!-- svelte-ignore a11y_no_noninteractive_element_interactions -->
          <div
            class={["mouse-pad", delayedRunRemaining > 0 && "waiting"]}
            role="region"
            aria-label="マウス操作テスト領域"
            onmousedown={handlePadMouseDown}
            onmouseup={handlePadMouseUp}
            onmousemove={handlePadMouseMove}
            oncontextmenu={(e) => e.preventDefault()}
          >
            <p class="mouse-pad-guide">
              {#if delayedRunRemaining > 0}
                <strong>この枠内にカーソルを移動してお待ちください（残り {delayedRunRemaining} 秒）</strong>
              {:else}
                <strong>「⏱ 2秒後に実行」</strong>を押して枠内へカーソルを移動すると、テスト開始時に自動リセットして <code>click</code> / <code>move</code> を計測します
              {/if}
            </p>
            <div class="mouse-buttons">
              <div class={["mouse-lamp", pressedMouseButtons.LEFT && "active"]}>
                <span>LEFT</span>
                <strong>{mouseClickCounts.LEFT} 回</strong>
              </div>
              <div class={["mouse-lamp", pressedMouseButtons.MIDDLE && "active"]}>
                <span>MIDDLE</span>
                <strong>{mouseClickCounts.MIDDLE} 回</strong>
              </div>
              <div class={["mouse-lamp", pressedMouseButtons.RIGHT && "active"]}>
                <span>RIGHT</span>
                <strong>{mouseClickCounts.RIGHT} 回</strong>
              </div>
            </div>
            <div class="mouse-metrics">
              <div class="metric-cell">
                <span class="metric-label">座標</span>
                <span class="metric-val">{mousePos ? `${mousePos.x}, ${mousePos.y}` : "-, -"}</span>
              </div>
              <div class="metric-cell">
                <span class="metric-label">直近 Δ</span>
                <span class="metric-val">{mouseDelta.dx}, {mouseDelta.dy}</span>
              </div>
              <div class="metric-cell">
                <span class="metric-label">累計移動</span>
                <span class="metric-val">{totalMouseMove.dx}, {totalMouseMove.dy}</span>
              </div>
            </div>
          </div>
        </section>
      </div>

      <div class="bench-col">
        <section class="panel-card">
          <div class="card-head">
            <div class="head-title">
              <h3>キー入力テスト欄</h3>
              <span class={["focus-badge", isInputFocused ? "focused" : "unfocused"]}>
                {isInputFocused ? "● フォーカス中（入力受取OK）" : "○ 未フォーカス"}
              </span>
            </div>
            <div class="card-actions">
              <button
                type="button"
                class="mini-btn"
                onclick={() => testTextarea?.focus({ preventScroll: true })}
              >
                フォーカス
              </button>
              <button type="button" class="mini-btn" onclick={() => { testText = ""; }}>
                クリア
              </button>
            </div>
          </div>
          <textarea
            bind:this={testTextarea}
            bind:value={testText}
            class="test-textarea"
            rows="6"
            placeholder="ここにデバイスからの文字列入力（type）やキー入力が出力されます。物理キーパッドを押して確認することもできます。"
            onfocus={() => { isInputFocused = true; }}
            onblur={() => { isInputFocused = false; }}
          ></textarea>
        </section>

        <section class="panel-card">
          <div class="card-head">
            <h3>キー・マウスイベント履歴 ({inputLogs.length})</h3>
            <button
              type="button"
              class="mini-btn"
              disabled={inputLogs.length === 0}
              onclick={() => { inputLogs = []; }}
            >
              履歴消去
            </button>
          </div>
          <div class="event-log-box">
            {#if inputLogs.length === 0}
              <div class="log-empty">キーやマウス操作を行うとここに履歴が表示されます。</div>
            {:else}
              {#each inputLogs as entry (entry.id)}
                <div class={["event-row", entry.kind]}>
                  <span class="ev-time">{entry.timestamp}</span>
                  <span class="ev-kind">
                    {entry.kind === "keydown"
                      ? "↓ DOWN"
                      : entry.kind === "keyup"
                        ? "↑ UP"
                        : entry.kind === "mousedown"
                          ? "🖱 DOWN"
                          : "🖱 UP"}
                  </span>
                  <span class="ev-label">{entry.label}</span>
                  <span class="ev-detail">{entry.detail}</span>
                </div>
              {/each}
            {/if}
          </div>
        </section>

        <section class="panel-card">
          <div class="card-head">
            <h3>直近のシリアル応答</h3>
          </div>
          <div class="serial-log-box" bind:this={serialLogBox}>
            {#if recentSerialLogs.length === 0}
              <div class="log-empty">シリアル送受信ログはありません。</div>
            {:else}
              {#each recentSerialLogs as entry (entry.id)}
                <div class={["serial-row", entry.direction]}>
                  <span class="sr-time">{entry.timestamp}</span>
                  <span class="sr-dir">
                    {entry.direction === "tx" ? ">" : entry.direction === "rx" ? "<" : "*"}
                  </span>
                  <span class="sr-text">{entry.text}</span>
                </div>
              {/each}
            {/if}
          </div>
        </section>
      </div>
    </div>
  </div>
</dialog>

<style>
  .testbench-dialog {
    width: min(1100px, 95vw);
    max-height: 92vh;
    padding: 0;
    border: 2px solid #60a5fa;
    border-radius: 12px;
    background: #f1f5f9;
    color: #0f172a;
    box-shadow: 0 20px 50px rgba(15, 23, 42, 0.35);
    overflow: hidden;
    transition: border-color 0.15s ease;
  }
  .testbench-dialog.theme-device {
    border-color: #6b967d;
  }
  .testbench-dialog::backdrop {
    background: rgba(15, 23, 42, 0.55);
  }
  .dialog-shell {
    display: flex;
    flex-direction: column;
    max-height: 92vh;
  }
  .dialog-header {
    background: white;
    border-bottom: 1px solid #cbd5e1;
    padding: 10px 14px;
    display: flex;
    justify-content: space-between;
    align-items: center;
    gap: 10px;
    flex-wrap: wrap;
  }
  .header-left {
    display: flex;
    align-items: center;
    gap: 8px;
    flex-wrap: wrap;
  }
  .header-left h2 {
    margin: 0;
    font-size: 1.1rem;
  }
  .pill-device,
  .pill-synced,
  .pill-diff,
  .pill-offline {
    font-size: 0.76rem;
    padding: 2px 9px;
    border-radius: 999px;
    font-weight: 600;
  }
  .pill-device {
    background: #e5f0e9;
    color: #264d38;
    border: 1px solid #9bbda8;
  }
  .pill-synced {
    background: #eef5f0;
    color: #2f5a42;
    border: 1px solid #8eb39d;
  }
  .pill-diff {
    background: #fef3c7;
    color: #92400e;
    border: 1px solid #f59e0b;
  }
  .pill-offline {
    background: #e2e8f0;
    color: #475569;
  }
  .close-btn {
    padding: 4px 12px;
    border-radius: 6px;
    border: 1px solid #cbd5e1;
    background: white;
    cursor: pointer;
  }
  .control-bar {
    background: #f8fbff;
    border-bottom: 1px solid #bfdbfe;
    padding: 10px 14px;
    display: flex;
    flex-direction: column;
    gap: 8px;
    transition: background-color 0.15s ease, border-color 0.15s ease;
  }
  .control-bar.theme-device {
    background: #f4f8f5;
    border-bottom-color: #c2d6c9;
  }
  .source-row {
    display: flex;
    justify-content: space-between;
    align-items: center;
    gap: 10px;
    flex-wrap: wrap;
  }
  .source-switcher {
    display: flex;
    flex-wrap: wrap;
    gap: 6px;
  }
  .source-btn {
    padding: 5px 11px;
    border-radius: 7px;
    border: 1px solid #cbd5e1;
    background: white;
    color: #334155;
    font-size: 0.82rem;
    font-weight: 600;
    cursor: pointer;
    transition: background-color 0.12s ease, border-color 0.12s ease, color 0.12s ease;
  }
  .source-btn.editing-tab.active {
    background: #2563eb;
    border-color: #1d4ed8;
    color: white;
  }
  .source-btn.device-tab.active {
    background: #3b6e52;
    border-color: #2f5a42;
    color: white;
  }
  .source-btn:disabled {
    opacity: 0.45;
    cursor: not-allowed;
  }
  .slot-row {
    display: flex;
    align-items: center;
  }
  .slot-select {
    display: flex;
    align-items: center;
    gap: 6px;
    font-size: 0.86rem;
    flex: 1;
    min-width: 240px;
  }
  .slot-select select {
    flex: 1;
    max-width: 480px;
    padding: 4px 8px;
    border: 1px solid #cbd5e1;
    border-radius: 6px;
    background: white;
  }
  .run-buttons {
    display: flex;
    gap: 6px;
    flex-wrap: wrap;
  }
  .run-btn {
    color: white;
    border-radius: 6px;
    padding: 5px 12px;
    cursor: pointer;
    font-weight: 600;
    display: flex;
    align-items: center;
    gap: 5px;
  }
  .run-btn.editing {
    background-color: #2563eb;
    border: 1px solid #1d4ed8;
  }
  .run-btn.device {
    background-color: #3b6e52;
    border: 1px solid #2f5a42;
  }
  .run-sub {
    font-size: 0.72rem;
    font-weight: 500;
    opacity: 0.9;
  }
  .danger-btn {
    background-color: #fee2e2;
    color: #991b1b;
    border: 1px solid #fca5a5;
    border-radius: 6px;
    padding: 5px 12px;
    cursor: pointer;
    font-weight: 600;
  }
  .run-btn:disabled,
  .danger-btn:disabled,
  .mini-btn:disabled {
    opacity: 0.45;
    cursor: not-allowed;
  }
  .options-row {
    display: flex;
    gap: 16px;
    flex-wrap: wrap;
    font-size: 0.8rem;
    color: #334155;
  }
  .check-opt {
    display: flex;
    align-items: center;
    gap: 5px;
    cursor: pointer;
  }
  .bench-grid {
    padding: 12px 14px;
    overflow-y: auto;
    display: grid;
    grid-template-columns: minmax(300px, 390px) 1fr;
    gap: 12px;
    align-items: start;
  }
  @media (max-width: 860px) {
    .bench-grid {
      grid-template-columns: 1fr;
    }
  }
  .bench-col {
    display: flex;
    flex-direction: column;
    gap: 12px;
  }
  .panel-card {
    background: white;
    border: 1px solid #cbd5e1;
    border-radius: 10px;
    padding: 10px 12px;
    display: flex;
    flex-direction: column;
    gap: 8px;
    transition: background-color 0.15s ease, border-color 0.15s ease;
  }
  .panel-card.theme-editing {
    background: #eff6ff;
    border: 2px solid #60a5fa;
  }
  .panel-card.theme-device {
    background: #f4f8f5;
    border: 2px solid #7ca38c;
  }
  .card-head {
    display: flex;
    justify-content: space-between;
    align-items: center;
    gap: 8px;
    flex-wrap: wrap;
  }
  .head-title {
    display: flex;
    align-items: center;
    gap: 8px;
    flex-wrap: wrap;
  }
  .card-head h3 {
    margin: 0;
    font-size: 0.92rem;
  }
  .mode-badge {
    font-size: 0.72rem;
    padding: 1px 8px;
    border-radius: 999px;
    font-weight: 700;
  }
  .mode-badge.editing {
    background: #dbeafe;
    color: #1e40af;
    border: 1px solid #93c5fd;
  }
  .mode-badge.device {
    background: #e5f0e9;
    color: #264d38;
    border: 1px solid #9bbda8;
  }
  .selected-tag {
    font-size: 0.76rem;
    padding: 1px 8px;
    border-radius: 999px;
    font-weight: 600;
  }
  .selected-tag.editing {
    background: white;
    color: #1d4ed8;
    border: 1px solid #93c5fd;
  }
  .selected-tag.device {
    background: white;
    color: #2f5a42;
    border: 1px solid #9bbda8;
  }
  .draft-note {
    margin: 0;
    font-size: 0.78rem;
    color: #1e3a8a;
    line-height: 1.4;
  }
  .draft-preview {
    background: white;
    border: 1px solid #bfdbfe;
    border-radius: 8px;
    padding: 8px;
  }
  .card-actions {
    display: flex;
    gap: 6px;
  }
  .mini-btn {
    font-size: 0.76rem;
    padding: 2px 8px;
    border-radius: 5px;
    border: 1px solid #cbd5e1;
    background: #f8fafc;
    color: #334155;
    cursor: pointer;
  }
  .delayed-run-btn {
    font-size: 0.76rem;
    padding: 2px 9px;
    border-radius: 5px;
    border: 1px solid #93c5fd;
    background: #eff6ff;
    color: #1d4ed8;
    font-weight: 600;
    cursor: pointer;
  }
  .delayed-run-btn.counting {
    background: #fef3c7;
    border-color: #f59e0b;
    color: #92400e;
  }
  .delayed-run-btn:disabled {
    opacity: 0.45;
    cursor: not-allowed;
  }
  .focus-badge {
    font-size: 0.72rem;
    padding: 1px 8px;
    border-radius: 999px;
    font-weight: 600;
  }
  .focus-badge.focused {
    background: #dcfce7;
    color: #166534;
  }
  .focus-badge.unfocused {
    background: #fef3c7;
    color: #92400e;
  }
  .test-textarea {
    width: 100%;
    box-sizing: border-box;
    font-family: ui-monospace, SFMono-Regular, Menlo, Consolas, monospace;
    font-size: 0.9rem;
    line-height: 1.45;
    padding: 8px 10px;
    border-radius: 8px;
    border: 2px solid #cbd5e1;
    resize: vertical;
  }
  .test-textarea:focus {
    outline: none;
    border-color: #2563eb;
    box-shadow: 0 0 0 3px rgba(37, 99, 235, 0.18);
  }
  .mouse-pad {
    background: #f8fafc;
    border: 2px dashed #94a3b8;
    border-radius: 8px;
    padding: 10px;
    height: 174px;
    box-sizing: border-box;
    display: flex;
    flex-direction: column;
    justify-content: space-between;
    gap: 8px;
    user-select: none;
    overflow: hidden;
    transition: background-color 0.15s ease, border-color 0.15s ease;
  }
  .mouse-pad.waiting {
    background: #fffbeb;
    border-color: #f59e0b;
  }
  .mouse-pad-guide {
    margin: 0;
    font-size: 0.75rem;
    line-height: 1.35;
    min-height: 2.7em;
    color: #475569;
  }
  .mouse-buttons {
    display: grid;
    grid-template-columns: repeat(3, minmax(0, 1fr));
    gap: 8px;
  }
  .mouse-lamp {
    background: white;
    border: 2px solid #cbd5e1;
    border-radius: 8px;
    padding: 6px 4px;
    text-align: center;
    display: flex;
    flex-direction: column;
    gap: 2px;
    font-size: 0.78rem;
    font-variant-numeric: tabular-nums;
    color: #334155;
    transition: background-color 0.08s ease, border-color 0.08s ease;
  }
  .mouse-lamp.active {
    background: #2563eb;
    border-color: #1d4ed8;
    color: white;
  }
  .mouse-metrics {
    display: grid;
    grid-template-columns: repeat(3, minmax(0, 1fr));
    gap: 6px;
    font-family: ui-monospace, SFMono-Regular, Menlo, Consolas, monospace;
    font-size: 0.73rem;
    font-variant-numeric: tabular-nums;
    color: #475569;
  }
  .metric-cell {
    background: white;
    border: 1px solid #e2e8f0;
    border-radius: 5px;
    padding: 3px 6px;
    display: flex;
    flex-direction: column;
    align-items: center;
    min-width: 0;
  }
  .metric-label {
    font-size: 0.66rem;
    color: #64748b;
  }
  .metric-val {
    white-space: nowrap;
    overflow: hidden;
    text-overflow: ellipsis;
    max-width: 100%;
    font-weight: 600;
    color: #1e293b;
  }
  .event-log-box {
    background: #0f172a;
    color: #e2e8f0;
    border-radius: 8px;
    padding: 8px;
    height: 200px;
    overflow-y: auto;
    font-family: ui-monospace, SFMono-Regular, Menlo, Consolas, monospace;
    font-size: 0.76rem;
    line-height: 1.45;
  }
  .event-row {
    display: flex;
    gap: 8px;
    white-space: nowrap;
  }
  .ev-time {
    color: #64748b;
  }
  .ev-kind {
    min-width: 56px;
    font-weight: 700;
  }
  .event-row.keydown .ev-kind,
  .event-row.mousedown .ev-kind {
    color: #4ade80;
  }
  .event-row.keyup .ev-kind,
  .event-row.mouseup .ev-kind {
    color: #94a3b8;
  }
  .ev-label {
    color: #f8fafc;
    font-weight: 600;
    min-width: 64px;
  }
  .ev-detail {
    color: #94a3b8;
    overflow: hidden;
    text-overflow: ellipsis;
  }
  .serial-log-box {
    background: #0f172a;
    color: #e2e8f0;
    border-radius: 8px;
    padding: 8px;
    height: 110px;
    overflow-y: auto;
    font-family: ui-monospace, SFMono-Regular, Menlo, Consolas, monospace;
    font-size: 0.75rem;
    line-height: 1.4;
  }
  .serial-row {
    display: flex;
    gap: 6px;
    white-space: pre-wrap;
    word-break: break-all;
  }
  .sr-time {
    color: #64748b;
    flex-shrink: 0;
  }
  .sr-dir {
    font-weight: 700;
    flex-shrink: 0;
  }
  .serial-row.tx .sr-dir,
  .serial-row.tx .sr-text {
    color: #38bdf8;
  }
  .serial-row.rx .sr-dir {
    color: #4ade80;
  }
  .serial-row.rx .sr-text {
    color: #f1f5f9;
  }
  .serial-row.system .sr-dir,
  .serial-row.system .sr-text {
    color: #fbbf24;
  }
  .log-empty {
    color: #64748b;
  }
</style>
