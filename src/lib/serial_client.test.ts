import { describe, expect, it, vi } from "vitest";
import { MAX_SERIAL_LOGS, SerialClient } from "./serial_client.svelte";

function attachMockWriter(client: SerialClient) {
  const sent: string[] = [];
  client.writer = {
    write: vi.fn(async (chunk: string) => {
      sent.push(chunk);
    }),
  } as unknown as WritableStreamDefaultWriter<string>;
  return sent;
}

describe("SerialClient per-device editing state", () => {
  it("preserves editing configs independently per deviceType", () => {
    const client = new SerialClient();
    expect(client.activeDeviceType).toBe("keypad_12");
    expect(client.editingConfig.slots.length).toBeGreaterThan(1);

    client.assignSlot(0, { type: "custom keypad text" });
    client.setDeviceType("auto_key");

    expect(client.activeDeviceType).toBe("auto_key");
    expect(client.editingConfig.deviceType).toBe("auto_key");
    expect(client.editingConfig.slots).toHaveLength(1);

    client.assignSlot(0, { name: "custom auto", actions: [{ led: "blue" }] });
    client.setDeviceType("keypad_12");

    expect(client.editingConfig.slots[0]).toEqual({ type: "custom keypad text" });
    client.setDeviceType("auto_key");
    expect(client.editingConfig.slots[0]).toEqual({
      name: "custom auto",
      actions: [{ led: "blue" }],
    });
  });

  it("resets only the active deviceType to its default config", () => {
    const client = new SerialClient();
    client.assignSlot(0, { type: "edited" });
    client.setDeviceType("auto_key");
    client.assignSlot(0, { type: "auto edited" });

    client.resetEditingToDefault();
    expect(client.editingConfig.slots[0]).not.toEqual({ type: "auto edited" });

    client.setDeviceType("keypad_12");
    expect(client.editingConfig.slots[0]).toEqual({ type: "edited" });
  });
});

describe("SerialClient command execution and logs", () => {
  it("sends sanitized commands, runSlot, and cancelExecution with tx logs", async () => {
    const client = new SerialClient();
    expect(await client.sendCommand("help")).toBe(false);

    const sent = attachMockWriter(client);

    expect(await client.sendCommand("   ")).toBe(false);
    expect(await client.sendCommand("  list\r\n")).toBe(true);
    expect(await client.runSlot(0)).toBe(true);
    expect(await client.runSlot(2)).toBe(true);
    expect(await client.runSlot(-1)).toBe(false);
    expect(await client.cancelExecution()).toBe(true);

    expect(sent).toEqual(["list\n", "run 1\n", "run 3\n", "cancel\n"]);
    expect(client.logs.map((entry) => [entry.direction, entry.text])).toEqual([
      ["tx", "list"],
      ["tx", "run 1"],
      ["tx", "run 3"],
      ["tx", "cancel"],
    ]);
  });

  it("writes config then runs slot in saveAndRunSlot", async () => {
    const client = new SerialClient();
    const sent = attachMockWriter(client);
    client.currentPort = {} as SerialPort;
    client.setDeviceType("auto_key");
    client.assignSlot(0, { name: "led test", actions: [{ led: "red" }] });

    const ok = await client.saveAndRunSlot(0);
    expect(ok).toBe(true);
    expect(sent).toHaveLength(3);
    expect(sent[0]).toMatch(/^set_json \{.*\}\n$/);
    expect(sent[1]).toBe("list_json\n");
    expect(sent[2]).toBe("run 1\n");
  });

  it("records rx logs, caps history at MAX_SERIAL_LOGS, and clears logs", async () => {
    const client = new SerialClient();
    for (let i = 0; i < MAX_SERIAL_LOGS + 15; i++) {
      await client.onReceive(`line ${i}`);
    }

    expect(client.logs).toHaveLength(MAX_SERIAL_LOGS);
    expect(client.logs[0].direction).toBe("rx");
    expect(client.logs[0].text).toBe("line 15");
    expect(client.logs[client.logs.length - 1].text).toBe(`line ${MAX_SERIAL_LOGS + 14}`);

    client.clearLogs();
    expect(client.logs).toHaveLength(0);
  });

  it("sends exec_json for non-destructive temporary execution", async () => {
    const client = new SerialClient();
    expect(await client.execTempCommand({ type: "test" })).toBe(false);

    const sent = attachMockWriter(client);
    const ok = await client.execTempCommand({
      name: "led check",
      actions: [{ led: "cyan" }, { delay: 500 }, { led: "off" }],
    });

    expect(ok).toBe(true);
    expect(sent).toEqual([
      'exec_json {"name":"led check","actions":[{"led":"cyan"},{"delay":500},{"led":"off"}]}\n',
    ]);
  });

  it("reports deviceSyncState across disconnected, synced, diff, and device_mismatch", async () => {
    const client = new SerialClient();
    expect(client.deviceSyncState).toBe("disconnected");

    client.currentPort = {} as SerialPort;
    await client.onReceive(
      JSON.stringify({
        deviceType: "auto_key",
        slotCount: 1,
        supportsButtonAssign: false,
        supportsRgbLed: true,
      }),
    );
    await client.onReceive(
      JSON.stringify({
        version: 2,
        deviceType: "auto_key",
        slots: [{ type: "from device" }],
      }),
    );

    expect(client.deviceSyncState).toBe("diff");

    client.loadConfigToEditing();
    expect(client.deviceSyncState).toBe("synced");

    client.assignSlot(0, { type: "modified in browser" });
    expect(client.deviceSyncState).toBe("diff");

    client.setDeviceType("keypad_12");
    expect(client.deviceSyncState).toBe("device_mismatch");
  });
});
