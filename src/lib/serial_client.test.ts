import { describe, expect, it } from "vitest";
import { SerialClient } from "./serial_client.svelte";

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
