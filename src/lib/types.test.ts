import { describe, expect, it } from "vitest";
import {
  CONFIG_VERSION,
  createDefaultConfig,
  explainAction,
  isDeviceConfig,
  isLedAction,
  isSingleActions,
  normalizeConfig,
  validateConfigForDevice,
} from "./types";

describe("config v2 types and compatibility", () => {
  it("normalizes legacy array config (v1) into v2 DeviceConfig", () => {
    const legacy = [{ type: "hello" }, { button: "a" }];
    const normalized = normalizeConfig(legacy, "keypad_12");

    expect(normalized).toEqual({
      version: CONFIG_VERSION,
      deviceType: "keypad_12",
      slots: legacy,
    });
  });

  it("accepts valid v2 DeviceConfig for keypad_12 and auto_key", () => {
    const config = createDefaultConfig("auto_key");
    expect(isDeviceConfig(config)).toBe(true);
    expect(normalizeConfig(config, "keypad_12")).toEqual(config);
  });

  it("normalizes null slots inside legacy or v2 arrays into empty strings", () => {
    const withNull = normalizeConfig(["hello", null, { button: "a" }], "keypad_12");
    expect(withNull).toEqual({
      version: CONFIG_VERSION,
      deviceType: "keypad_12",
      slots: ["hello", "", { button: "a" }],
    });
  });

  it("rejects invalid root values safely", () => {
    expect(normalizeConfig(null)).toBeNull();
    expect(normalizeConfig({ version: 99, deviceType: "keypad_12", slots: [] })).toBeNull();
    expect(normalizeConfig({ version: 2, deviceType: "unknown", slots: [] })).toBeNull();
  });

  it("supports ButtonMouseAssign in SingleActions", () => {
    expect(isSingleActions({ button: "LEFT" })).toBe(true);
    expect(isSingleActions({ button: "MIDDLE" })).toBe(true);
  });

  it("validates and explains LedAction presets and RGB values", () => {
    expect(isLedAction({ led: "on" })).toBe(true);
    expect(isLedAction({ led: "off" })).toBe(true);
    expect(isLedAction({ led: "red" })).toBe(true);
    expect(isLedAction({ led: { r: 0, g: 255, b: 128 } })).toBe(true);

    expect(isLedAction({ led: "invalid_color" })).toBe(false);
    expect(isLedAction({ led: { r: -1, g: 0, b: 0 } })).toBe(false);
    expect(isLedAction({ led: { r: 0, g: 256, b: 0 } })).toBe(false);

    expect(explainAction({ led: "green" })).toEqual({ name: "led", arg: "green", type: "led" });
    expect(explainAction({ led: { r: 10, g: 20, b: 30 } })).toEqual({
      name: "led",
      arg: "rgb(10, 20, 30)",
      type: "led",
    });
  });

  it("returns device profile warnings for slot overflow and unsupported features", () => {
    const autoKeyWithButton = {
      version: 2 as const,
      deviceType: "auto_key" as const,
      slots: [{ button: "a" }, { type: "extra" }],
    };
    const warnings = validateConfigForDevice(autoKeyWithButton);
    expect(warnings.length).toBe(2);

    const keypadWithColorLed = {
      version: 2 as const,
      deviceType: "keypad_12" as const,
      slots: [[{ led: "green" as const }]],
    };
    const keypadWarnings = validateConfigForDevice(keypadWithColorLed);
    expect(keypadWarnings.length).toBe(1);
  });
});
