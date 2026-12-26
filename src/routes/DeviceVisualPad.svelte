<script lang="ts">
  import type { DeviceType } from "#lib/device_profiles.ts";
  import { explainAction, isMacroCommand, type SlotCommand, type SlotList } from "#lib/types.ts";

  let {
    deviceType,
    slots,
    selectedSlotIndex = 0,
    theme = "editing",
    hint = "クリックでスロット選択・ダブルクリックで編集ダイアログを開きます",
    keyTitle = "クリックで選択 / ダブルクリックで編集",
    onselect,
    onedit,
  }: {
    deviceType: DeviceType;
    slots: SlotList;
    selectedSlotIndex?: number;
    theme?: "editing" | "device";
    hint?: string;
    keyTitle?: string;
    onselect: (slotIndex: number) => void;
    onedit?: (slotIndex: number) => void;
  } = $props();

  const KEYPAD_FIXED_LABELS: Record<string, string> = {
    "#": "改行 (固定)",
    "0": "URL出力 (固定)",
    "*": "キャンセル (固定)",
  };

  function getSlotSummary(cmd: SlotCommand | undefined): string {
    if (cmd === undefined || cmd === "") return "未設定";
    if (isMacroCommand(cmd)) return cmd.name;
    if (Array.isArray(cmd)) return `無名マクロ (${cmd.length})`;
    const info = explainAction(cmd);
    if (info.name === "type") return `"${info.arg}"`;
    return `${info.name}: ${info.arg}`;
  }
</script>

<div class={["visual-pad", `theme-${theme}`]}>
  {#if deviceType === "keypad_12"}
    <div class="keypad-chassis">
      <div class="chassis-label">AE_KEYPAD 4×3 (RP2040)</div>
      <div class="keypad-grid">
        {#each Array.from({ length: 9 }, (_, i) => i) as idx}
          {@const slot = slots[idx]}
          <button
            type="button"
            class={["key-cap", selectedSlotIndex === idx && "selected"]}
            onclick={() => onselect(idx)}
            ondblclick={() => onedit?.(idx)}
            title={keyTitle}
          >
            <span class="key-num">{idx + 1}</span>
            <span class="key-summary">{getSlotSummary(slot)}</span>
          </button>
        {/each}
        {#each ["#", "0", "*"] as fixedKey}
          <div class="key-cap fixed">
            <span class="key-num">{fixedKey}</span>
            <span class="key-summary">{KEYPAD_FIXED_LABELS[fixedKey]}</span>
          </div>
        {/each}
      </div>
    </div>
  {:else}
    <div class="dongle-chassis">
      <div class="usb-plug">USB</div>
      <div class="dongle-body">
        <div class="chassis-label">Waveshare RP2040/RP2350-One</div>
        <div class="led-indicator" title="GP16 NeoPixel">NeoPixel</div>
        <button
          type="button"
          class={["key-cap auto-slot", selectedSlotIndex === 0 && "selected"]}
          onclick={() => onselect(0)}
          ondblclick={() => onedit?.(0)}
          title={keyTitle}
        >
          <span class="key-num">Slot 1 (起動時自動実行)</span>
          <span class="key-summary">{getSlotSummary(slots[0])}</span>
        </button>
      </div>
    </div>
  {/if}
  {#if hint}
    <p class="hint">{hint}</p>
  {/if}
</div>

<style>
  .visual-pad {
    display: flex;
    flex-direction: column;
    align-items: center;
    gap: 8px;
  }
  .keypad-chassis {
    background: #1e293b;
    padding: 14px;
    border-radius: 12px;
    border: 2px solid #3b82f6;
    width: 100%;
    max-width: 340px;
    box-sizing: border-box;
    transition: background-color 0.15s ease, border-color 0.15s ease;
  }
  .visual-pad.theme-device .keypad-chassis {
    background: #1f3329;
    border-color: #5b8a70;
  }
  .chassis-label {
    font-size: 0.75rem;
    color: #93c5fd;
    text-align: center;
    margin-bottom: 10px;
    letter-spacing: 0.04em;
  }
  .visual-pad.theme-device .chassis-label {
    color: #b7d3c2;
  }
  .keypad-grid {
    display: grid;
    grid-template-columns: repeat(3, 1fr);
    gap: 8px;
  }
  .key-cap {
    display: flex;
    flex-direction: column;
    align-items: flex-start;
    justify-content: space-between;
    min-height: 68px;
    padding: 6px 8px;
    border-radius: 8px;
    border: 2px solid #cbd5e1;
    background: #f8fafc;
    color: #0f172a;
    cursor: pointer;
    text-align: left;
    transition: transform 0.08s ease, border-color 0.12s ease, box-shadow 0.12s ease;
  }
  .key-cap:hover {
    border-color: #3b82f6;
    transform: translateY(-1px);
  }
  .key-cap.selected {
    border-color: #2563eb;
    background: #eff6ff;
    box-shadow: 0 0 0 3px rgba(37, 99, 235, 0.25);
  }
  .visual-pad.theme-device .key-cap:hover {
    border-color: #4f7f65;
  }
  .visual-pad.theme-device .key-cap.selected {
    border-color: #3b6e52;
    background: #eef5f0;
    box-shadow: 0 0 0 3px rgba(59, 110, 82, 0.24);
  }
  .key-cap.fixed {
    background: #334155;
    border-color: #475569;
    color: #cbd5e1;
    cursor: default;
  }
  .visual-pad.theme-device .key-cap.fixed {
    background: #2c4438;
    border-color: #436654;
    color: #d3e5da;
  }
  .key-cap.fixed:hover {
    transform: none;
    border-color: #475569;
  }
  .key-num {
    font-weight: 700;
    font-size: 0.85rem;
  }
  .key-summary {
    font-size: 0.74rem;
    line-height: 1.25;
    word-break: break-all;
    display: -webkit-box;
    -webkit-line-clamp: 2;
    line-clamp: 2;
    -webkit-box-orient: vertical;
    overflow: hidden;
  }
  .dongle-chassis {
    display: flex;
    flex-direction: column;
    align-items: center;
    width: 100%;
    max-width: 320px;
  }
  .usb-plug {
    width: 72px;
    height: 22px;
    background: #cbd5e1;
    border: 2px solid #64748b;
    border-bottom: none;
    border-radius: 4px 4px 0 0;
    font-size: 0.7rem;
    font-weight: 700;
    color: #334155;
    display: flex;
    align-items: center;
    justify-content: center;
  }
  .dongle-body {
    width: 100%;
    background: #1e293b;
    border: 2px solid #3b82f6;
    border-radius: 10px;
    padding: 14px;
    box-sizing: border-box;
    display: flex;
    flex-direction: column;
    gap: 10px;
    align-items: center;
    transition: background-color 0.15s ease, border-color 0.15s ease;
  }
  .visual-pad.theme-device .dongle-body {
    background: #1f3329;
    border-color: #5b8a70;
  }
  .led-indicator {
    padding: 2px 10px;
    border-radius: 999px;
    font-size: 0.72rem;
    background: radial-gradient(circle, #fecaca, #ef4444);
    color: #450a0a;
    font-weight: 700;
  }
  .auto-slot {
    width: 100%;
  }
  .hint {
    margin: 0;
    font-size: 0.78rem;
    color: #64748b;
  }
</style>
