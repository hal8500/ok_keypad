<script lang="ts">
  import type { SerialLogEntry } from "#lib/serial_client.svelte.ts";

  let {
    logs,
    connected,
    selectedSlotIndex = 0,
    onsend,
    onclear,
  }: {
    logs: SerialLogEntry[];
    connected: boolean;
    selectedSlotIndex?: number;
    onsend: (command: string) => Promise<boolean> | boolean;
    onclear: () => void;
  } = $props();

  let commandInput = $state("");
  let history: string[] = $state([]);
  let historyIndex = $state(-1);
  let logContainer: HTMLDivElement | undefined = $state();

  let quickCommands = $derived([
    { label: `run ${selectedSlotIndex + 1}`, command: `run ${selectedSlotIndex + 1}`, kind: "run" },
    { label: "cancel", command: "cancel", kind: "danger" },
    { label: "list", command: "list", kind: "normal" },
    { label: "list_json", command: "list_json", kind: "normal" },
    { label: "device_info", command: "device_info", kind: "normal" },
    { label: "help", command: "help", kind: "normal" },
  ]);

  $effect(() => {
    logs.length;
    if (logContainer) {
      logContainer.scrollTop = logContainer.scrollHeight;
    }
  });

  async function submitCommand(raw: string) {
    const trimmed = raw.trim();
    if (!trimmed || !connected) return;

    const sent = await onsend(trimmed);
    if (sent) {
      if (history[history.length - 1] !== trimmed) {
        history = [...history.slice(-49), trimmed];
      }
      historyIndex = -1;
      commandInput = "";
    }
  }

  async function handleFormSubmit(e: SubmitEvent) {
    e.preventDefault();
    await submitCommand(commandInput);
  }

  async function handleQuickCommand(command: string, target: HTMLButtonElement) {
    target.blur();
    await onsend(command);
  }

  function handleKeyDown(e: KeyboardEvent) {
    if (e.key === "ArrowUp") {
      if (history.length === 0) return;
      e.preventDefault();
      if (historyIndex === -1) {
        historyIndex = history.length - 1;
      } else if (historyIndex > 0) {
        historyIndex -= 1;
      }
      commandInput = history[historyIndex] ?? "";
    } else if (e.key === "ArrowDown") {
      if (historyIndex === -1) return;
      e.preventDefault();
      if (historyIndex < history.length - 1) {
        historyIndex += 1;
        commandInput = history[historyIndex] ?? "";
      } else {
        historyIndex = -1;
        commandInput = "";
      }
    }
  }
</script>

<section class="console-panel" aria-label="シリアルコマンドコンソール">
  <div class="console-header">
    <div class="console-title">
      <h2>シリアルコマンドコンソール</h2>
      <span class={["conn-pill", connected ? "online" : "offline"]}>
        {connected ? "接続中 (9600 bps)" : "未接続"}
      </span>
    </div>
    <div class="quick-commands">
      {#each quickCommands as item}
        <button
          type="button"
          class={["quick-btn", item.kind]}
          disabled={!connected}
          onclick={(e) => handleQuickCommand(item.command, e.currentTarget)}
        >
          {item.label}
        </button>
      {/each}
      <button type="button" class="clear-btn" onclick={onclear} disabled={logs.length === 0}>
        ログ消去
      </button>
    </div>
  </div>

  <div class="log-viewer" bind:this={logContainer}>
    {#if logs.length === 0}
      <div class="log-empty">送受信ログはまだありません。</div>
    {:else}
      {#each logs as entry (entry.id)}
        <div class={["log-line", entry.direction]}>
          <span class="log-time">{entry.timestamp}</span>
          <span class="log-dir">
            {entry.direction === "tx" ? ">" : entry.direction === "rx" ? "<" : "*"}
          </span>
          <span class="log-text">{entry.text}</span>
        </div>
      {/each}
    {/if}
  </div>

  <form class="command-form" onsubmit={handleFormSubmit}>
    <input
      type="text"
      bind:value={commandInput}
      disabled={!connected}
      placeholder={connected
        ? "シリアルコマンドを入力（例: run 1, cancel, list, help / ↑↓で履歴）"
        : "デバイスに接続するとコマンドを送信できます"}
      onkeydown={handleKeyDown}
    />
    <button type="submit" class="send-btn" disabled={!connected || !commandInput.trim()}>
      送信
    </button>
  </form>

  <p class="console-note">
    ※ <code>run</code> でキー入力やマウス操作を含むスロットを実行すると、現在フォーカスのあるウィンドウへ出力されます。
  </p>
</section>

<style>
  .console-panel {
    background: white;
    border: 1px solid #cbd5e1;
    border-radius: 10px;
    padding: 12px;
    display: flex;
    flex-direction: column;
    gap: 8px;
  }
  .console-header {
    display: flex;
    justify-content: space-between;
    align-items: center;
    flex-wrap: wrap;
    gap: 8px;
  }
  .console-title {
    display: flex;
    align-items: center;
    gap: 8px;
  }
  .console-title h2 {
    margin: 0;
    font-size: 1rem;
  }
  .conn-pill {
    font-size: 0.74rem;
    padding: 2px 8px;
    border-radius: 999px;
    font-weight: 600;
  }
  .conn-pill.online {
    background: #dcfce7;
    color: #166534;
  }
  .conn-pill.offline {
    background: #e2e8f0;
    color: #475569;
  }
  .quick-commands {
    display: flex;
    flex-wrap: wrap;
    gap: 6px;
    align-items: center;
  }
  .quick-btn {
    font-family: ui-monospace, SFMono-Regular, Menlo, Consolas, monospace;
    font-size: 0.78rem;
    padding: 3px 8px;
    border-radius: 5px;
    border: 1px solid #cbd5e1;
    background: #f8fafc;
    color: #1e293b;
    cursor: pointer;
  }
  .quick-btn.run {
    background: #ecfdf5;
    border-color: #86efac;
    color: #166534;
    font-weight: 600;
  }
  .quick-btn.danger {
    background: #fef2f2;
    border-color: #fca5a5;
    color: #991b1b;
    font-weight: 600;
  }
  .quick-btn:disabled,
  .clear-btn:disabled {
    opacity: 0.45;
    cursor: not-allowed;
  }
  .clear-btn {
    font-size: 0.78rem;
    padding: 3px 8px;
    border-radius: 5px;
    border: 1px solid #cbd5e1;
    background: white;
    color: #475569;
    cursor: pointer;
  }
  .log-viewer {
    background: #0f172a;
    color: #e2e8f0;
    border-radius: 8px;
    padding: 8px 10px;
    min-height: 120px;
    max-height: 220px;
    overflow-y: auto;
    font-family: ui-monospace, SFMono-Regular, Menlo, Consolas, monospace;
    font-size: 0.8rem;
    line-height: 1.45;
  }
  .log-empty {
    color: #64748b;
  }
  .log-line {
    display: flex;
    gap: 8px;
    white-space: pre-wrap;
    word-break: break-all;
  }
  .log-time {
    color: #64748b;
    flex-shrink: 0;
  }
  .log-dir {
    font-weight: 700;
    flex-shrink: 0;
  }
  .log-line.tx .log-dir,
  .log-line.tx .log-text {
    color: #38bdf8;
  }
  .log-line.rx .log-dir {
    color: #4ade80;
  }
  .log-line.rx .log-text {
    color: #f1f5f9;
  }
  .log-line.system .log-dir,
  .log-line.system .log-text {
    color: #fbbf24;
  }
  .command-form {
    display: flex;
    gap: 8px;
  }
  .command-form input {
    flex: 1;
    padding: 6px 10px;
    border: 1px solid #cbd5e1;
    border-radius: 6px;
    font-family: ui-monospace, SFMono-Regular, Menlo, Consolas, monospace;
    font-size: 0.85rem;
  }
  .command-form input:disabled {
    background: #f1f5f9;
    color: #64748b;
  }
  .send-btn {
    background: #2563eb;
    color: white;
    border: 1px solid #1d4ed8;
    border-radius: 6px;
    padding: 6px 14px;
    cursor: pointer;
    font-weight: 600;
  }
  .send-btn:disabled {
    opacity: 0.45;
    cursor: not-allowed;
  }
  .console-note {
    margin: 0;
    font-size: 0.76rem;
    color: #64748b;
  }
</style>
