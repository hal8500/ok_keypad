export type DeviceType = "keypad_12" | "auto_key";

export const DEFAULT_DEVICE_TYPE: DeviceType = "keypad_12";

export type DeviceProfile = {
  type: DeviceType;
  displayName: string;
  description: string;
  slotCount: number;
  slotLabels: string[];
  supportsButtonAssign: boolean;
  supportsRgbLed: boolean;
};

export const DEVICE_PROFILES: Record<DeviceType, DeviceProfile> = {
  keypad_12: {
    type: "keypad_12",
    displayName: "12-Key Keypad",
    description: "12ボタン型キーパッド（スロット1〜9に割当可能、*でキャンセル）",
    slotCount: 9,
    slotLabels: Array.from({ length: 9 }, (_, i) => `Button ${i + 1}`),
    supportsButtonAssign: true,
    supportsRgbLed: false,
  },
  auto_key: {
    type: "auto_key",
    displayName: "Auto Key (Buttonless)",
    description: "ボタンなし自動実行デバイス（起動直後にSlot 1を実行、NeoPixel搭載）",
    slotCount: 1,
    slotLabels: ["Auto Run (Boot)"],
    supportsButtonAssign: false,
    supportsRgbLed: true,
  },
};

export function isDeviceType(value: unknown): value is DeviceType {
  return value === "keypad_12" || value === "auto_key";
}

export function getDeviceProfile(deviceType: DeviceType): DeviceProfile {
  return DEVICE_PROFILES[deviceType];
}
