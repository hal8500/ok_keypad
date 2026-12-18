<script lang="ts">
  import { onDestroy, onMount } from "svelte";
  import type * as Monaco from "monaco-editor/esm/vs/editor/editor.api";
  import { browser } from "$app/environment";
  let editor: Monaco.editor.IStandaloneCodeEditor;
  let monaco: typeof Monaco;
  let editorContainer: HTMLElement;
  let errorMessage: string | null = $state(null);
  import schema from "$lib/config_schema.json";
  import type { DeviceConfig } from "$lib/types";

  let {
    editingConfig,
    onsave,
    oncancel,
  }: {
    editingConfig: DeviceConfig;
    onsave: (value: string) => string | null;
    oncancel: () => void;
  } = $props();

  if (browser) {
    onMount(async () => {
      monaco = (await import("./monaco")).default;
      const modelUri = monaco.Uri.parse("a://ok_keypad.config.json");
      monaco.languages.json.jsonDefaults.setDiagnosticsOptions({
        validate: true,
        schemas: [
          {
            uri: "",
            fileMatch: [modelUri.toString()],
            schema,
          },
        ],
      });
      editor = monaco.editor.create(editorContainer, {
        theme: "vs-dark",
      });
      const model = monaco.editor.createModel(
        JSON.stringify(editingConfig, null, 2),
        "json",
        modelUri
      );
      model.onDidChangeContent(() => {
        errorMessage = null;
      });
      editor.setModel(model);
    });

    onDestroy(() => {
      monaco?.editor.getModels().forEach((model) => model.dispose());
      editor?.dispose();
    });
  }

  function handleSave() {
    if (!editor) return;
    errorMessage = onsave(editor.getValue());
  }
</script>

<nav>
  <span>設定JSON編集 (v2)</span>
  <div>
    <button onclick={handleSave}>保存</button>
    <button onclick={() => oncancel()}>キャンセル</button>
  </div>
</nav>
{#if errorMessage}
  <p class="error-banner">{errorMessage}</p>
{/if}
<div class="container" bind:this={editorContainer}></div>
<div></div>

<style>
  .error-banner {
    margin: 0 0 10px 0;
    padding: 8px 12px;
    border-radius: 4px;
    background-color: #5a1d1d;
    color: #ffd4d4;
    border: 1px solid #f48771;
    font-size: 0.9rem;
  }
  .container {
    width: 100%;
    height: calc(100vh - 180px);
  }
  nav {
    display: flex;
    justify-content: space-between;
    align-items: flex-start;
    margin: 3px 0 20px 0;
  }
  nav > span {
    color: white;
    font-size: larger;
  }
  nav button {
    color: white;
    background-color: #1e1e1e;
    border: 3px #1e1e1e solid;
  }

  nav button:hover {
    cursor: pointer;
    background-color: #303030;
    border: 3px #777 ridge;
  }
</style>
