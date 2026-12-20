import {
  DEFAULT_DEVICE_TYPE,
  getDeviceProfile,
  isDeviceType,
  type DeviceType,
} from "./device_profiles";

export type KeyIds =
  | "LEFT_CTRL"
  | "LEFT_SHIFT"
  | "LEFT_ALT"
  | "LEFT_GUI"
  | "RIGHT_CTRL"
  | "RIGHT_SHIFT"
  | "RIGHT_ALT"
  | "RIGHT_GUI"
  | "RETURN"
  | "ESC"
  | "BACKSPACE"
  | "TAB"
  | "CAPS_LOCK"
  | "PRINT_SCREEN"
  | "SCROLL_LOCK"
  | "PAUSE"
  | "INSERT"
  | "HOME"
  | "PAGE_UP"
  | "DELETE"
  | "END"
  | "PAGE_DOWN"
  | "RIGHT_ARROW"
  | "LEFT_ARROW"
  | "DOWN_ARROW"
  | "UP_ARROW"
  | "MENU"
  | "NUM_LOCK"
  | "KP_SLASH"
  | "KP_ASTERISK"
  | "KP_MINUS"
  | "KP_PLUS"
  | "KP_ENTER"
  | "KP_1"
  | "KP_2"
  | "KP_3"
  | "KP_4"
  | "KP_5"
  | "KP_6"
  | "KP_7"
  | "KP_8"
  | "KP_9"
  | "KP_0"
  | "KP_DOT"
  | "F1"
  | "F2"
  | "F3"
  | "F4"
  | "F5"
  | "F6"
  | "F7"
  | "F8"
  | "F9"
  | "F10"
  | "F11"
  | "F12"
  | "F13"
  | "F14"
  | "F15"
  | "F16"
  | "F17"
  | "F18"
  | "F19"
  | "F20"
  | "F21"
  | "F22"
  | "F23"
  | "F24";

export type MouseButtonIds = "LEFT" | "RIGHT" | "MIDDLE";

/**
 * @minLength 1
 * @maxLength 1
 */
export type Char = string;

export type Commentable = {
  comment?: string;
}

/**
 * 一連の文字列をタイプします
 */
export type TypeAction = {
  /**
   * 一連の文字列をタイプします
   */
  type: string;
} & Commentable;

/**
 * 指定されたキーを押して離します
 */
export type TapAction = {
  /**
   * 指定されたキーを押して離します
   */
  tap: Char;
} & Commentable;

/**
 * 指定されたキーを押して離します
 */
export type TapIdAction = {
  /**
   * 指定されたキーを押して離します
   */
  tap: KeyIds;
} & Commentable;

/**
 * 指定されたキーを押します
 */
export type PressAction = {
  /**
   * 指定されたキーを押します
   */
  press: Char;
} & Commentable;

/**
 * 指定されたキーを押します
 */
export type PressIdAction = {
  /**
   * 指定されたキーを押します
   */
  press: KeyIds;
} & Commentable;

/**
 * 指定されたキーを離します
 */
export type ReleaseAction = {
  /**
   * 指定されたキーを離します
   */
  release: Char;
} & Commentable;

/**
 * 指定されたキーを離します
 */
export type ReleaseIdAction = {
  /**
   * 指定されたキーを離します
   */
  release: KeyIds;
} & Commentable;

/**
 * 指定されたキーを離します
 */
export type ReleaseAllAction = {
  /**
   * 指定されたキーを離します
   */
  release: "ALL";
} & Commentable;

/**
 * 指定されたミリ秒だけ、動作を停止します
 */
export type DelayAction = {
  /**
   * 指定されたミリ秒だけ、動作を停止します
   */
  delay: number;
} & Commentable;

/**
 * マウスの指定されたボタンをクリックします
 */
export type MouseClickAction = {
  /**
   * マウスの指定されたボタンをクリックします
   */
  click: MouseButtonIds;
} & Commentable;

/**
 * マウスを指定された量だけ移動します
 */
export type MouseMoveAction = {
  /**
   * マウスを指定された量だけ移動します
   */
  move: { x: number; y: number };
} & Commentable;

/**
 * ボタンを指定されたキーとして機能させます
 */
export type ButtonAssign = {
  /**
   * ボタンを指定されたキーとして機能させます
   */
  button: Char;
} & Commentable;

/**
 * ボタンを指定されたキーとして機能させます
 */
export type ButtonIdAssign = {
  /**
   * ボタンを指定されたキーとして機能させます
   */
  button: KeyIds;
} & Commentable;

/**
 * ボタンを指定されたキーとして機能させます
 */
export type ButtonMouseAssign = {
  /**
   * ボタンを指定されたキーとして機能させます
   */
  button: MouseButtonIds;
} & Commentable;


export const LED_PRESET_COLORS = [
  "on",
  "off",
  "red",
  "green",
  "blue",
  "yellow",
  "cyan",
  "magenta",
  "white",
] as const;

export type LedPresetColor = (typeof LED_PRESET_COLORS)[number];

export type LedRgbColor = {
  /**
   * 赤 (0〜255)
   * @minimum 0
   * @maximum 255
   */
  r: number;
  /**
   * 緑 (0〜255)
   * @minimum 0
   * @maximum 255
   */
  g: number;
  /**
   * 青 (0〜255)
   * @minimum 0
   * @maximum 255
   */
  b: number;
};

/**
 * LEDの点灯・消灯やプリセット色を指定します
 */
export type LedPresetAction = {
  /**
   * LEDの点灯・消灯やプリセット色を指定します
   */
  led: LedPresetColor;
} & Commentable;

/**
 * フルカラーLEDの色をRGB値(0〜255)で指定します
 */
export type LedRgbAction = {
  /**
   * フルカラーLEDの色をRGB値(0〜255)で指定します
   */
  led: LedRgbColor;
} & Commentable;

export type LedAction = LedPresetAction | LedRgbAction;

export type SingleActions =
  | TypeAction
  | ButtonAssign
  | ButtonIdAssign
  | ButtonMouseAssign
  | string
  | MouseClickAction;

export type MacroActions =
  | TypeAction
  | TapAction
  | TapIdAction
  | PressAction
  | PressIdAction
  | ReleaseAction
  | ReleaseIdAction
  | ReleaseAllAction
  | DelayAction
  | MouseClickAction
  | MouseMoveAction
  | LedPresetAction
  | LedRgbAction
  | string
  | number;

export type MacroCommand = {
  /**
   * マクロの名称を記述します
   */
  name: string;
  /**
   * マクロの用途を記述します
   */
  description?: string;

  /**
   * マクロの内容を定義します
   */
  actions: MacroActions[];
};

export type Actions = SingleActions | MacroActions;

export type SlotCommand = SingleActions | MacroCommand | MacroActions[];
export type SlotList = SlotCommand[];

export const CONFIG_VERSION = 2 as const;

export type DeviceConfig = {
  /**
   * 設定JSONフォーマットのバージョン
   */
  version: 2;
  /**
   * 対象デバイスの種別
   */
  deviceType: DeviceType;
  /**
   * スロットごとの動作設定
   */
  slots: SlotList;
};

function isPlainObject(obj: unknown): obj is Record<string, unknown> {
  return typeof obj === "object" && obj !== null && !Array.isArray(obj);
}

function isRgbChannel(value: unknown): value is number {
  return typeof value === "number" && Number.isFinite(value) && value >= 0 && value <= 255;
}

export function isLedPresetColor(value: unknown): value is LedPresetColor {
  return typeof value === "string" && (LED_PRESET_COLORS as readonly string[]).includes(value);
}

export function isLedAction(obj: unknown): obj is LedAction {
  if (!isPlainObject(obj) || !("led" in obj)) return false;
  const led = obj.led;
  if (isLedPresetColor(led)) return true;
  if (isPlainObject(led)) {
    return isRgbChannel(led.r) && isRgbChannel(led.g) && isRgbChannel(led.b);
  }
  return false;
}

export function isTypeAction(obj: unknown): obj is TypeAction {
  return isPlainObject(obj) && typeof obj.type === "string";
}

export function isTapAction(obj: unknown): obj is TapAction {
  return isPlainObject(obj) && typeof obj.tap === "string";
}

export function isPressAction(obj: unknown): obj is PressAction {
  return isPlainObject(obj) && typeof obj.press === "string";
}

export function isReleaseAction(obj: unknown): obj is ReleaseAction {
  return isPlainObject(obj) && typeof obj.release === "string";
}

export function isDelayAction(obj: unknown): obj is DelayAction {
  return isPlainObject(obj) && typeof obj.delay === "number" && Number.isFinite(obj.delay);
}

export function isMouseClickAction(obj: unknown): obj is MouseClickAction {
  return isPlainObject(obj) && typeof obj.click === "string";
}

export function isMouseMoveAction(obj: unknown): obj is MouseMoveAction {
  if (!isPlainObject(obj) || !isPlainObject(obj.move)) return false;
  return typeof obj.move.x === "number" && typeof obj.move.y === "number";
}

export function isButtonAssign(obj: unknown): obj is ButtonAssign {
  return isPlainObject(obj) && typeof obj.button === "string";
}

export function isSlotList(obj: unknown): obj is SlotList {
  if (!Array.isArray(obj)) return false;
  return obj.every((v) => isSlotCommand(v));
}

export function isSlotCommand(obj: unknown): obj is SlotCommand {
  if (isMacroCommand(obj)) {
    return true;
  } else if (Array.isArray(obj)) {
    return obj.every((v) => isMacroActions(v));
  } else {
    return isSingleActions(obj);
  }
}

export function isMacroCommand(obj: unknown): obj is MacroCommand {
  if (isPlainObject(obj) && typeof obj.name === "string" && Array.isArray(obj.actions)) {
    if ("description" in obj && obj.description !== undefined && typeof obj.description !== "string") {
      return false;
    }
    return obj.actions.every((v) => isMacroActions(v));
  }
  return false;
}

export function isSingleActions(obj: unknown): obj is SingleActions {
  if (typeof obj === "string") return true;
  if (isTypeAction(obj)) return true;
  if (isButtonAssign(obj)) return true;
  if (isMouseClickAction(obj)) return true;
  return false;
}

export function isMacroActions(obj: unknown): obj is MacroActions {
  if (typeof obj === "number") return true;
  if (typeof obj === "string") return true;
  if (isTypeAction(obj)) return true;
  if (isTapAction(obj)) return true;
  if (isPressAction(obj)) return true;
  if (isReleaseAction(obj)) return true;
  if (isDelayAction(obj)) return true;
  if (isMouseClickAction(obj)) return true;
  if (isMouseMoveAction(obj)) return true;
  if (isLedAction(obj)) return true;
  return false;
}

export function isDeviceConfig(obj: unknown): obj is DeviceConfig {
  if (!isPlainObject(obj)) return false;
  return obj.version === CONFIG_VERSION && isDeviceType(obj.deviceType) && isSlotList(obj.slots);
}

function sanitizeSlots(raw: unknown): unknown {
  if (!Array.isArray(raw)) return raw;
  return raw.map((item) => (item === null ? "" : item));
}

export function cloneMacroCommand(macro: MacroCommand): MacroCommand {
  return JSON.parse(JSON.stringify(macro)) as MacroCommand;
}

export function areMacroCommandsEqual(a: MacroCommand, b: MacroCommand): boolean {
  return (
    a.name === b.name &&
    (a.description ?? "") === (b.description ?? "") &&
    JSON.stringify(a.actions) === JSON.stringify(b.actions)
  );
}

/**
 * v2オブジェクトまたは旧配列形式(v1)の設定JSONをDeviceConfigへ正規化する。
 */
export function normalizeConfig(
  obj: unknown,
  fallbackDeviceType: DeviceType = DEFAULT_DEVICE_TYPE
): DeviceConfig | null {
  if (isPlainObject(obj) && obj.version === CONFIG_VERSION && isDeviceType(obj.deviceType)) {
    const sanitized = sanitizeSlots(obj.slots);
    if (isSlotList(sanitized)) {
      return {
        version: CONFIG_VERSION,
        deviceType: obj.deviceType,
        slots: sanitized,
      };
    }
    return null;
  }
  if (Array.isArray(obj)) {
    const sanitized = sanitizeSlots(obj);
    if (isSlotList(sanitized)) {
      return {
        version: CONFIG_VERSION,
        deviceType: fallbackDeviceType,
        slots: sanitized,
      };
    }
  }
  return null;
}

/**
 * デバイスプロファイルに照らし合わせて設定上の注意・警告一覧を返す。
 */
export function validateConfigForDevice(config: DeviceConfig): string[] {
  const profile = getDeviceProfile(config.deviceType);
  const warnings: string[] = [];

  if (config.slots.length > profile.slotCount) {
    warnings.push(
      `${profile.displayName} のスロット上限 (${profile.slotCount}) を超えています（${config.slots.length} 件）。`
    );
  }

  config.slots.forEach((slot, index) => {
    if (!profile.supportsButtonAssign && isButtonAssign(slot)) {
      warnings.push(
        `Slot ${index + 1}: ${profile.displayName} ではボタン割り当て (button) は使用できません。`
      );
    }
    if (!profile.supportsRgbLed) {
      const actions = isMacroCommand(slot) ? slot.actions : Array.isArray(slot) ? slot : [];
      const hasColorLed = actions.some(
        (action) => isLedAction(action) && action.led !== "on" && action.led !== "off"
      );
      if (hasColorLed) {
        warnings.push(
          `Slot ${index + 1}: ${profile.displayName} は単色LEDのため、色指定は点灯として扱われます。`
        );
      }
    }
  });

  return warnings;
}

export function explainAction(action: Actions) {
  if (typeof action === "string") {
    return { name: "type", arg: action, type: "text" };
  }
  if (typeof action === "number") {
    return { name: "delay", arg: action, type: "ms" };
  }
  if (isTypeAction(action)) {
    return { name: "type", arg: action.type, type: "text" };
  }
  if (isTapAction(action)) {
    return { name: "tap", arg: action.tap, type: "key" };
  }
  if (isPressAction(action)) {
    return { name: "press", arg: action.press, type: "key" };
  }
  if (isReleaseAction(action)) {
    return { name: "release", arg: action.release, type: "key" };
  }
  if (isDelayAction(action)) {
    return { name: "delay", arg: action.delay, type: "ms" };
  }
  if (isMouseClickAction(action)) {
    return { name: "click", arg: action.click, type: "mouse" };
  }
  if (isMouseMoveAction(action)) {
    return {
      name: "move",
      arg: `(${action.move.x}, ${action.move.y})`,
      type: "pos",
    };
  }
  if (isLedAction(action)) {
    const arg =
      typeof action.led === "string"
        ? action.led
        : `rgb(${action.led.r}, ${action.led.g}, ${action.led.b})`;
    return { name: "led", arg, type: "led" };
  }
  if (isButtonAssign(action)) {
    return { name: "button", arg: action.button, type: "key" };
  }
  return { name: "unknown", arg: "", type: "" };
}

export const DEFAULT_SLOTS: SlotList = [
  {
    type: "hello world",
    comment: "定型文入力（type）の基本例",
  },
  {
    button: "TAB",
    comment: "単一キー割り当て（button）の基本例",
  },
  {
    click: "LEFT",
    comment: "マウス左クリック（click）の基本例",
  },
  {
    name: "コピー (Ctrl+C)",
    description: "選択した内容をコピーします",
    actions: [
      { press: "LEFT_CTRL" },
      { press: "c" },
      { release: "ALL" },
    ],
  },
  {
    name: "貼り付け (Ctrl+V)",
    description: "クリップボードの内容を貼り付けます",
    actions: [
      { press: "LEFT_CTRL" },
      { press: "v" },
      { release: "ALL" },
    ],
  },
  {
    name: "値のみ貼り付け",
    description: "書式なしでテキストを貼り付けます (Ctrl+Shift+V)",
    actions: [
      { press: "LEFT_CTRL" },
      { press: "LEFT_SHIFT" },
      { press: "v" },
      { release: "ALL" },
    ],
  },
  {
    name: "閉じたタブを復元",
    description: "ブラウザで直前に閉じたタブを開き直します (Ctrl+Shift+T)",
    actions: [
      { press: "LEFT_CTRL" },
      { press: "LEFT_SHIFT" },
      { press: "t" },
      { release: "ALL" },
    ],
  },
  {
    name: "画面ロック (Win+L)",
    description: "Windows の画面を即座にロックします",
    actions: [
      { press: "LEFT_GUI" },
      { press: "l" },
      { release: "ALL" },
    ],
  },
  {
    name: "会議ミュート切替",
    description: "Teams などのマイクミュートを切り替えます (Ctrl+Shift+M)",
    actions: [
      { press: "LEFT_CTRL" },
      { press: "LEFT_SHIFT" },
      { press: "m" },
      { release: "ALL" },
    ],
  },
];

export const SAMPLE_MACROS: MacroCommand[] = [
  // A. 日常の PC 操作・ブラウザ効率化
  {
    name: "閉じたタブを復元",
    description: "ブラウザで直前に閉じたタブを開き直します (Ctrl+Shift+T)",
    actions: [
      { press: "LEFT_CTRL" },
      { press: "LEFT_SHIFT" },
      { press: "t" },
      { release: "ALL" },
    ],
  },
  {
    name: "値のみ貼り付け",
    description: "書式なしでテキストを貼り付けます (Ctrl+Shift+V)",
    actions: [
      { press: "LEFT_CTRL" },
      { press: "LEFT_SHIFT" },
      { press: "v" },
      { release: "ALL" },
    ],
  },
  {
    name: "会議ミュート切替",
    description: "Teams などのマイクミュートを切り替えます (Ctrl+Shift+M)",
    actions: [
      { press: "LEFT_CTRL" },
      { press: "LEFT_SHIFT" },
      { press: "m" },
      { release: "ALL" },
    ],
  },
  {
    name: "画面ロック (Win+L)",
    description: "Windows の画面を即座にロックします",
    actions: [
      { press: "LEFT_GUI" },
      { press: "l" },
      { release: "ALL" },
    ],
  },
  {
    name: "タスクマネージャー起動",
    description: "タスクマネージャーを直接開きます (Ctrl+Shift+ESC)",
    actions: [
      { press: "LEFT_CTRL" },
      { press: "LEFT_SHIFT" },
      { press: "ESC" },
      { release: "ALL" },
    ],
  },
  {
    name: "定型コマンド入力 (git status)",
    description: "よく使うコマンドや定型パスを一発入力するテンプレート",
    actions: [
      { type: "git status\n", comment: "用途に合わせて文字列を書き換えて利用" },
    ],
  },

  // B. 新機能（NeoPixel LED・マウス動作）活用
  {
    name: "Auto Key ステータス通知付き実行",
    description: "auto_key の NeoPixel LED で進行状況を示しながら処理を行う見本",
    actions: [
      { led: "cyan", comment: "開始サイン（シアン）" },
      { delay: 1000 },
      { type: "echo step1: started\n" },
      { led: "yellow", comment: "処理中サイン（イエロー）" },
      { delay: 1500 },
      { type: "echo step2: completed\n" },
      { led: "green", comment: "完了サイン（グリーン）" },
      { delay: 1500 },
      { led: "off", comment: "消灯" },
    ],
  },
  {
    name: "スリープ抑止（マウス微移動＋LED）",
    description: "カーソルをわずかに往復させてスリープを防ぎます",
    actions: [
      { led: "blue", comment: "動作中LED" },
      { move: { x: 2, y: 0 } },
      { delay: 300 },
      { move: { x: -2, y: 0 } },
      { led: "off" },
    ],
  },

  // C. キッティング / 初期設定自動化
  {
    name: "Windows 診断・情報確認",
    description: "Win+R から PowerShell を開き、ホスト名と IP 情報を表示します",
    actions: [
      { press: "LEFT_GUI" },
      { press: "r" },
      { release: "ALL" },
      { delay: 500 },
      { type: "powershell\n" },
      { delay: 1200 },
      { type: "hostname; ipconfig\n" },
    ],
  },
  {
    name: "PDFリーダーのインストール",
    description: "Win+R -> cmd から winget で Adobe Acrobat Reader を導入します",
    actions: [
      { press: "LEFT_GUI" },
      { press: "r" },
      { release: "ALL" },
      { delay: 500 },
      { type: "cmd\n" },
      { delay: 2000 },
      { type: "winget install adobe.acrobat.reader.64-bit\n" },
    ],
  },
  {
    name: "Windows ドメイン参加",
    description: "sysdm.cpl からドメイン参加画面を開き、ドメイン名を入力します",
    actions: [
      { press: "LEFT_GUI" },
      { press: "r" },
      { release: "ALL" },
      { delay: 1000 },
      { type: "sysdm.cpl\n" },
      { delay: 1500 },
      { press: "LEFT_ALT" },
      { press: "c" },
      { release: "ALL" },
      { delay: 500 },
      { press: "LEFT_ALT" },
      { press: "d" },
      { release: "ALL" },
      { delay: 500 },
      { tap: " " },
      { tap: "TAB" },
      { type: "example.local\n" },
    ],
  },
  {
    name: "chrome setup: logon",
    description: "Chromebook のログオン画面で ID・パスワードを入力します",
    actions: [
      { type: "user@example.com" },
      { tap: "RETURN" },
      { delay: 3000 },
      { type: "password" },
    ],
  },
  {
    name: "chrome setup: input ssid",
    description: "Chromebook 初期セットアップ時の Wi-Fi (SSID/パスフレーズ) 入力例",
    actions: [
      { type: "your_ssid" },
      { tap: "TAB" },
      { tap: "p" },
      { tap: "TAB" },
      { type: "password" },
      { tap: "RETURN" },
      { delay: 5000 },
      { tap: "TAB" },
      { tap: "RETURN" },
    ],
  },
  {
    name: "chrome setup",
    description: "Chromebook の初期セットアップ一連の自動化サンプル",
    actions: [
      { tap: "ESC" },
      { tap: "RETURN" },
      { delay: 3000 },
      { tap: "TAB" },
      { press: "DOWN_ARROW" },
      { delay: 1500 },
      { release: "DOWN_ARROW" },
      { tap: "RETURN" },
      { delay: 500 },
      { type: "your_ssid" },
      { tap: "TAB" },
      { tap: "p" },
      { tap: "TAB" },
      { type: "password" },
      { tap: "RETURN" },
      { delay: 5000 },
      { tap: "TAB" },
      { tap: "RETURN" },
      { delay: 15000 },
      { comment: "Chromebook の設定の選択", tap: "TAB" },
      { tap: "TAB" },
      { tap: "RETURN" },
      { delay: 3000 },
      { tap: "ESC" },
      { type: "user@example.com" },
      { tap: "RETURN" },
      { delay: 3000 },
      { type: "password" },
      { tap: "TAB" },
      { tap: "TAB" },
      { tap: "TAB" },
      { tap: "TAB" },
    ],
  },
];

export const KEY_TABLE = {
  LEFT_CTRL: 0xe0,
  LEFT_SHIFT: 0xe1,
  LEFT_ALT: 0xe2,
  LEFT_GUI: 0xe3,
  RIGHT_CTRL: 0xe4,
  RIGHT_SHIFT: 0xe5,
  RIGHT_ALT: 0xe6,
  RIGHT_GUI: 0xe7,
  RETURN: 0x28,
  ESC: 0x29,
  BACKSPACE: 0x2a,
  TAB: 0x2b,
  CAPS_LOCK: 0x39,
  PRINT_SCREEN: 0x46,
  SCROLL_LOCK: 0x47,
  PAUSE: 0x48,
  INSERT: 0x49,
  HOME: 0x4a,
  PAGE_UP: 0x4b,
  DELETE: 0x4c,
  END: 0x4d,
  PAGE_DOWN: 0x4e,
  RIGHT_ARROW: 0x4f,
  LEFT_ARROW: 0x50,
  DOWN_ARROW: 0x51,
  UP_ARROW: 0x52,
  MENU: 0x65,
  NUM_LOCK: 0x53,
  KP_SLASH: 0x54,
  KP_ASTERISK: 0x55,
  KP_MINUS: 0x56,
  KP_PLUS: 0x57,
  KP_ENTER: 0x58,
  KP_1: 0x59,
  KP_2: 0x5a,
  KP_3: 0x5b,
  KP_4: 0x5c,
  KP_5: 0x5d,
  KP_6: 0x5e,
  KP_7: 0x5f,
  KP_8: 0x60,
  KP_9: 0x61,
  KP_0: 0x62,
  KP_DOT: 0x63,
  F1: 0x3a,
  F2: 0x3b,
  F3: 0x3c,
  F4: 0x3d,
  F5: 0x3e,
  F6: 0x3f,
  F7: 0x40,
  F8: 0x41,
  F9: 0x42,
  F10: 0x43,
  F11: 0x44,
  F12: 0x45,
  F13: 0x68,
  F14: 0x69,
  F15: 0x6a,
  F16: 0x6b,
  F17: 0x6c,
  F18: 0x6d,
  F19: 0x6e,
  F20: 0x6f,
  F21: 0x70,
  F22: 0x71,
  F23: 0x72,
  F24: 0x73,
  LEFT: 1,
  RIGHT: 2,
  MIDDLE: 4,
};

export const DEFAULT_AUTO_KEY_SLOTS: SlotList = [
  {
    name: "auto_key sample",
    description: "起動時に1回だけ自動実行し、LED色で状態を示すサンプルマクロ",
    actions: [
      { led: "green", comment: "実行開始を緑色LEDで通知" },
      { type: "hello from auto_key" },
      { delay: 500 },
      { led: "off", comment: "完了後に消灯" },
    ],
  },
];

export const DEFAULT_CONFIG: DeviceConfig = {
  version: CONFIG_VERSION,
  deviceType: DEFAULT_DEVICE_TYPE,
  slots: DEFAULT_SLOTS,
};

export function createDefaultConfig(deviceType: DeviceType = DEFAULT_DEVICE_TYPE): DeviceConfig {
  return {
    version: CONFIG_VERSION,
    deviceType,
    slots:
      deviceType === "auto_key"
        ? structuredClone(DEFAULT_AUTO_KEY_SLOTS)
        : structuredClone(DEFAULT_SLOTS),
  };
}

