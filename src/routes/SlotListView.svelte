<script lang="ts">
  import {
    DEFAULT_DEVICE_TYPE,
    getDeviceProfile,
    type DeviceType,
  } from "#lib/device_profiles.ts";
  import type { MacroStore } from "#lib/macro_store.svelte.ts";
  import { isMacroCommand, type MacroCommand, type SlotCommand, type SlotList } from "#lib/types.ts";
  import SlotView from "./SlotView.svelte";

  let {
    slotlist,
    draggable,
    deviceType = DEFAULT_DEVICE_TYPE,
    macroStore,
    deviceSlots,
    theme = "editing",
    selectedSlotIndex,
    onselectslot,
    onimportmacro,
    oneditslot,
    onchange,
  }: {
    slotlist: SlotList;
    draggable: boolean;
    deviceType?: DeviceType;
    macroStore?: MacroStore;
    deviceSlots?: SlotList;
    theme?: "editing" | "device";
    selectedSlotIndex?: number;
    onselectslot?: (slotIndex: number) => void;
    onimportmacro?: (slotIndex: number, macro: MacroCommand) => void;
    oneditslot?: (slotIndex: number, slot: SlotCommand) => void;
    onchange?: () => void;
  } = $props();

  function isDifferentFromDevice(slot: SlotCommand, index: number): boolean {
    if (!deviceSlots || index >= profile.slotCount) return false;
    return JSON.stringify(slot ?? "") !== JSON.stringify(deviceSlots[index] ?? "");
  }

  let profile = $derived(getDeviceProfile(deviceType));
  let expandCommand: { expanded: boolean; seq: number } | null = $state(null);
  let expandSeq = 0;
  let draggingIndex = 0;

  function calcDropIndex(
    source: number,
    target: number,
    e: DragEvent & {
      currentTarget: EventTarget & HTMLLIElement;
    },
  ) {
    // 自分自身にはドロップしない
    if (source == target) return -1;

    // 後ろに移動する場合は－１
    if (source < target) {
      target -= 1;
    }

    const r = e.currentTarget.getBoundingClientRect();
    const y = e.clientY - r.top;

    // 要素の上半分なら手前に、下半分なら次に挿入する。
    if (y > r.height / 2) {
      target += 1;
    }

    if (source == target) return -1;
    return target;
  }
</script>

<div class="list-controls">
  <button type="button" onclick={() => { expandSeq += 1; expandCommand = { expanded: true, seq: expandSeq }; }}>すべて展開</button>
  <button type="button" onclick={() => { expandSeq += 1; expandCommand = { expanded: false, seq: expandSeq }; }}>すべて折りたたむ</button>
</div>
<ol>
  {#each slotlist as slot, i}
    {@const drag = (
      e: DragEvent & {
        currentTarget: EventTarget & HTMLLIElement;
      },
    ) => {
      if (e.dataTransfer) {
        const targetIndex = calcDropIndex(draggingIndex, i, e);
        if (targetIndex != -1) {
          e.preventDefault();
          e.dataTransfer.dropEffect = "move";
        }
      }
    }}
    <li
      class:selected-row={selectedSlotIndex === i}
      draggable={draggable}
      ondragstart={(e) => {
        if (e.dataTransfer) {
          e.dataTransfer.setData("index", i.toString());
          draggingIndex = i;
          e.dataTransfer.setData("text/plain", JSON.stringify(slot));
        }
      }}
      ondragenter={drag}
      ondragover={drag}
      ondrop={(e) => {
        if (e.dataTransfer) {
          const targetIndex = calcDropIndex(draggingIndex, i, e);
          if (targetIndex != -1) {
            e.preventDefault();
            const movedSlot = slotlist.splice(draggingIndex, 1)[0];
            slotlist.splice(targetIndex, 0, movedSlot);

            e.dataTransfer.dropEffect = "move";
            onchange?.();
          }
        }
      }}
    >
      <button
        type="button"
        class={["mark", theme, i >= profile.slotCount && "unused"]}
        onclick={() => onselectslot?.(i)}
      >
        {profile.slotLabels[i] ?? `Slot ${i + 1}`}
      </button>
      <div class={["slot_body", theme, i >= profile.slotCount && "unused"]}>
        {#if (macroStore && isMacroCommand(slot)) || oneditslot || isDifferentFromDevice(slot, i)}
          <div class="slot-toolbar">
            {#if isDifferentFromDevice(slot, i)}
              <span class="device-diff-badge">実機と差分あり</span>
            {/if}
            {#if macroStore && isMacroCommand(slot)}
              {@const syncStatus = macroStore.getSyncStatus(slot)}
              {#if syncStatus === "synced"}
                <span class="browser-saved-badge">ブラウザに保存済</span>
              {:else if onimportmacro}
                <button type="button" onclick={() => onimportmacro(i, slot)}>
                  ブラウザへ保存
                </button>
              {/if}
            {/if}
            {#if oneditslot}
              <button type="button" onclick={() => oneditslot(i, slot)}>編集</button>
            {/if}
          </div>
        {/if}
        <SlotView {slot} {expandCommand}></SlotView>
      </div>
    </li>
  {/each}
</ol>

<style>
  .list-controls {
    display: flex;
    gap: 6px;
    margin: 0 0 6px 14px;
  }
  .list-controls button {
    font-size: 0.78rem;
    padding: 2px 8px;
  }
  ol {
    list-style-type: none;
  }

  li {
    margin: 4px 4px;
    padding: 3px 10px;
    display: flex;
  }

  .mark {
    border: 1px solid #93c5fd;
    border-radius: 4px 0px 0px 4px;
    padding: 1px 6px;
    background-color: #eff6ff;
    color: #1e3a8a;
    cursor: pointer;
    font: inherit;
    min-width: 96px;
  }
  .mark.device {
    border-color: #9bbda8;
    background-color: #eef5f0;
    color: #264d38;
  }
  li.selected-row .mark {
    background-color: #dbeafe;
    border-color: #2563eb;
    color: #1e3a8a;
    font-weight: 600;
  }
  li.selected-row .mark.device {
    background-color: #dcebe1;
    border-color: #3b6e52;
    color: #1e3f2d;
  }
  li.selected-row .slot_body {
    border-color: #2563eb;
  }
  li.selected-row .slot_body.device {
    border-color: #3b6e52;
  }

  .slot_body {
    margin-left: 0px;
    background-color: white;
    border: 1px solid #bfdbfe;
    border-left: none;
    border-radius: 0px 4px 4px 0px;
    padding: 4px 8px;
  }
  .slot_body.device {
    border-color: #b7d0c0;
    background-color: #fbfdfb;
  }

  .slot-toolbar {
    display: flex;
    align-items: center;
    flex-wrap: wrap;
    gap: 6px;
    margin-bottom: 4px;
  }

  .browser-saved-badge {
    font-size: 0.74rem;
    padding: 1px 7px;
    border-radius: 999px;
    font-weight: 600;
    background-color: #eff6ff;
    color: #1d4ed8;
    border: 1px solid #bfdbfe;
  }

  .device-diff-badge {
    font-size: 0.74rem;
    padding: 1px 7px;
    border-radius: 999px;
    font-weight: 600;
    background-color: #fef3c7;
    color: #92400e;
    border: 1px solid #f59e0b;
  }

  .unused {
    opacity: 0.55;
  }
</style>
