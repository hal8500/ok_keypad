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
    selectedSlotIndex?: number;
    onselectslot?: (slotIndex: number) => void;
    onimportmacro?: (slotIndex: number, macro: MacroCommand) => void;
    oneditslot?: (slotIndex: number, slot: SlotCommand) => void;
    onchange?: () => void;
  } = $props();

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
        class={["mark", i >= profile.slotCount && "unused"]}
        onclick={() => onselectslot?.(i)}
      >
        {profile.slotLabels[i] ?? `Slot ${i + 1}`}
      </button>
      <div class={["slot_body", i >= profile.slotCount && "unused"]}>
        {#if (macroStore && isMacroCommand(slot)) || oneditslot}
          <div class="slot-toolbar">
            {#if macroStore && isMacroCommand(slot)}
              {@const syncStatus = macroStore.getSyncStatus(slot)}
              <span class={["sync-badge", syncStatus]}>
                {syncStatus === "synced" ? "同期" : "非同期"}
              </span>
              {#if syncStatus === "unsynced" && onimportmacro}
                <button type="button" onclick={() => onimportmacro(i, slot)}>取り込み</button>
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
    border: 1px solid rgba(0, 0, 0, 0.3);
    border-radius: 4px 0px 0px 4px;
    padding: 1px 6px;
    background-color: rgb(247, 239, 208);
    cursor: pointer;
    font: inherit;
    min-width: 96px;
  }
  li.selected-row .mark {
    background-color: #dbeafe;
    border-color: #2563eb;
    color: #1e3a8a;
    font-weight: 600;
  }
  li.selected-row .slot_body {
    border-color: #2563eb;
  }

  .slot_body {
    margin-left: 0px;
    background-color: white;
    border: 1px solid rgba(0, 0, 0, 0.3);
    border-left: none;
    border-radius: 0px 4px 4px 0px;
    padding: 4px 8px;
  }

  .slot-toolbar {
    display: flex;
    align-items: center;
    gap: 6px;
    margin-bottom: 4px;
  }

  .sync-badge {
    font-size: 0.75rem;
    padding: 1px 6px;
    border-radius: 999px;
    font-weight: 600;
  }

  .sync-badge.synced {
    background-color: #dcfce7;
    color: #166534;
    border: 1px solid #86efac;
  }

  .sync-badge.unsynced {
    background-color: #fef3c7;
    color: #92400e;
    border: 1px solid #fcd34d;
  }

  .unused {
    opacity: 0.55;
  }
</style>
