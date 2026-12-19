<script lang="ts">
  import type { DeviceProfile } from "#lib/device_profiles.ts";
  import type { MacroStore } from "#lib/macro_store.svelte.ts";
  import type { MacroCommand } from "#lib/types.ts";
  import SlotView from "./SlotView.svelte";

  let {
    store,
    profile,
    onassign,
    oncreate,
    onedit,
    onduplicate,
  }: {
    store: MacroStore;
    profile: DeviceProfile;
    onassign: (slotIndex: number, macro: MacroCommand) => void;
    oncreate: () => void;
    onedit: (macro: MacroCommand) => void;
    onduplicate: (name: string) => void;
  } = $props();

  let selectedSlots: Record<string, number> = $state({});
  let importInput: HTMLInputElement;
  let statusNotice: string | null = $state(null);

  function getSelectedSlotIndex(macroName: string): number {
    const idx = selectedSlots[macroName] ?? 0;
    return idx < profile.slotCount ? idx : 0;
  }

  function handleExportMacros() {
    const blob = new Blob([store.exportJson()], { type: "application/json" });
    const url = URL.createObjectURL(blob);
    const link = document.createElement("a");
    link.href = url;
    link.download = "ok_keypad_macros.json";
    link.click();
    URL.revokeObjectURL(url);
  }

  async function handleImportMacros(event: Event) {
    const input = event.currentTarget as HTMLInputElement;
    const file = input.files?.[0];
    if (!file) return;

    const text = await file.text();
    const res = store.importJson(text, "merge");
    if (res.error) {
      statusNotice = `インポート失敗: ${res.error}`;
    } else {
      statusNotice = `インポート完了: 追加 ${res.added} 件 / 更新 ${res.updated} 件`;
    }
    input.value = "";
  }

  function handleSeedSamples() {
    const added = store.seedSampleMacros();
    statusNotice =
      added > 0
        ? `サンプルマクロを ${added} 件取り込みました。`
        : "サンプルマクロはすべて保存済みです。";
  }
</script>

<section class="macro-library">
  <div class="library-header">
    <h2>保存済みマクロ一覧 (ブラウザ保存: {store.macros.length} 件)</h2>
    <div class="library-actions">
      <button type="button" onclick={oncreate}>+ 新規マクロ</button>
      <button type="button" onclick={handleSeedSamples}>サンプル追加</button>
      <button type="button" onclick={handleExportMacros} disabled={store.macros.length === 0}>
        マクロJSONエクスポート
      </button>
      <button type="button" onclick={() => importInput.click()}>マクロJSONインポート</button>
      <input
        bind:this={importInput}
        type="file"
        accept="application/json,.json"
        class="hidden-input"
        onchange={handleImportMacros}
      />
    </div>
  </div>

  {#if statusNotice}
    <p class="notice">{statusNotice}</p>
  {/if}

  {#if store.macros.length === 0}
    <p class="empty-message">
      ブラウザに保存されたマクロはまだありません。「+ 新規マクロ」「サンプル追加」、または編集中スロットの「取り込み」から登録できます。
    </p>
  {:else}
    <ul class="macro-cards">
      {#each store.macros as macro (macro.name)}
        <li class="macro-card">
          <div class="card-top">
            <div class="card-body">
              <SlotView slot={macro} />
            </div>
            <div class="card-controls">
              <div class="assign-box">
                <select
                  value={getSelectedSlotIndex(macro.name)}
                  onchange={(e) => {
                    selectedSlots[macro.name] = Number(e.currentTarget.value);
                  }}
                >
                  {#each Array.from({ length: profile.slotCount }, (_, i) => i) as idx}
                    <option value={idx}>{profile.slotLabels[idx] ?? `Slot ${idx + 1}`}</option>
                  {/each}
                </select>
                <button
                  type="button"
                  onclick={() => onassign(getSelectedSlotIndex(macro.name), macro)}
                >
                  割当
                </button>
              </div>
              <button type="button" onclick={() => onedit(macro)}>編集</button>
              <button type="button" onclick={() => onduplicate(macro.name)}>複製</button>
              <button
                type="button"
                class="danger"
                onclick={() => {
                  store.remove(macro.name);
                }}
              >
                削除
              </button>
            </div>
          </div>
        </li>
      {/each}
    </ul>
  {/if}
</section>

<style>
  .macro-library {
    border: 1px solid #333;
    border-radius: 6px;
    margin: 10px 5px;
    padding: 10px;
    background-color: #fafafa;
  }
  .library-header {
    display: flex;
    justify-content: space-between;
    align-items: center;
    flex-wrap: wrap;
    gap: 8px;
    margin-bottom: 10px;
  }
  .library-header h2 {
    margin: 0;
    font-size: 1.15rem;
  }
  .library-actions {
    display: flex;
    flex-wrap: wrap;
    gap: 6px;
  }
  .hidden-input {
    display: none;
  }
  .notice {
    margin: 4px 0 8px 0;
    padding: 6px 10px;
    border-radius: 4px;
    background-color: #e7f3ff;
    color: #0b4f8a;
    border: 1px solid #9ec5fe;
  }
  .empty-message {
    color: #555;
    margin: 6px 0;
  }
  .macro-cards {
    list-style: none;
    padding: 0;
    margin: 0;
    display: grid;
    grid-template-columns: repeat(auto-fill, minmax(360px, 1fr));
    gap: 8px;
  }
  .macro-card {
    border: 1px solid #ccc;
    border-radius: 5px;
    padding: 8px;
    background-color: white;
  }
  .card-top {
    display: flex;
    flex-direction: column;
    gap: 8px;
  }
  .card-controls {
    display: flex;
    flex-wrap: wrap;
    gap: 6px;
    align-items: center;
    border-top: 1px solid #eee;
    padding-top: 6px;
  }
  .assign-box {
    display: flex;
    gap: 4px;
    margin-right: auto;
  }
  .danger {
    color: #a61b1b;
  }
</style>
