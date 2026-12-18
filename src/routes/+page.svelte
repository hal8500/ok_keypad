<script lang="ts">
  import {
    DEVICE_PROFILES,
    type DeviceType,
  } from "$lib/device_profiles";
  import { SerialClient } from "$lib/serial_client.svelte";
  import { validateConfigForDevice } from "$lib/types";
  import { onMount, onDestroy } from "svelte";
  import JsonEdit from "./JsonEdit.svelte";
  import SlotListView from "./SlotListView.svelte";

  const serialClient = new SerialClient();
  let showEditor = $state(false);
  let dialog: HTMLDialogElement;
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
  <button disabled={serialClient.deviceConfig == null} onclick={() => serialClient.saveConfigFromEditing()}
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
    />
  </div>
</div>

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
