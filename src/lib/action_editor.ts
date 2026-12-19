import {
  isDelayAction,
  isLedAction,
  isMouseClickAction,
  isMouseMoveAction,
  isPressAction,
  isReleaseAction,
  isTapAction,
  isTypeAction,
  KEY_TABLE,
  type LedPresetColor,
  type MacroActions,
  type MouseButtonIds,
} from "./types";

export type ActionKind =
  | "type"
  | "tap"
  | "press"
  | "release"
  | "delay"
  | "click"
  | "move"
  | "led_preset"
  | "led_rgb";

export type EditableAction =
  | { kind: "type"; text: string; comment: string }
  | { kind: "tap"; key: string; comment: string }
  | { kind: "press"; key: string; comment: string }
  | { kind: "release"; key: string; comment: string }
  | { kind: "delay"; delay: number; comment: string }
  | { kind: "click"; button: MouseButtonIds; comment: string }
  | { kind: "move"; x: number; y: number; comment: string }
  | { kind: "led_preset"; color: LedPresetColor; comment: string }
  | { kind: "led_rgb"; r: number; g: number; b: number; comment: string };

export const ACTION_KIND_LABELS: Record<ActionKind, string> = {
  type: "文字列入力 (type)",
  tap: "キー単押し (tap)",
  press: "キー押下 (press)",
  release: "キー離す (release)",
  delay: "待機 ms (delay)",
  click: "マウスクリック (click)",
  move: "マウス移動 (move)",
  led_preset: "LEDプリセット (led)",
  led_rgb: "LED RGB指定 (led)",
};

export const KEY_IDS = Object.keys(KEY_TABLE).filter(
  (k) => k !== "LEFT" && k !== "RIGHT" && k !== "MIDDLE"
);

export const MOUSE_BUTTON_IDS: MouseButtonIds[] = ["LEFT", "RIGHT", "MIDDLE"];

function clampByte(value: number): number {
  const num = Number(value);
  if (!Number.isFinite(num)) return 0;
  return Math.min(255, Math.max(0, Math.round(num)));
}

export function toEditableAction(action: MacroActions): EditableAction {
  if (typeof action === "string") {
    return { kind: "type", text: action, comment: "" };
  }
  if (typeof action === "number") {
    return { kind: "delay", delay: action, comment: "" };
  }
  const comment = action.comment ?? "";
  if (isTypeAction(action)) {
    return { kind: "type", text: action.type, comment };
  }
  if (isTapAction(action)) {
    return { kind: "tap", key: action.tap, comment };
  }
  if (isPressAction(action)) {
    return { kind: "press", key: action.press, comment };
  }
  if (isReleaseAction(action)) {
    return { kind: "release", key: action.release, comment };
  }
  if (isDelayAction(action)) {
    return { kind: "delay", delay: action.delay, comment };
  }
  if (isMouseClickAction(action)) {
    return { kind: "click", button: action.click, comment };
  }
  if (isMouseMoveAction(action)) {
    return { kind: "move", x: action.move.x, y: action.move.y, comment };
  }
  if (isLedAction(action)) {
    if (typeof action.led === "string") {
      return { kind: "led_preset", color: action.led, comment };
    }
    return {
      kind: "led_rgb",
      r: action.led.r,
      g: action.led.g,
      b: action.led.b,
      comment,
    };
  }
  return { kind: "type", text: "", comment };
}

export function toMacroAction(item: EditableAction): MacroActions {
  const commentObj = item.comment.trim() ? { comment: item.comment.trim() } : {};
  switch (item.kind) {
    case "type":
      return { type: item.text, ...commentObj };
    case "tap":
      return { tap: item.key, ...commentObj } as MacroActions;
    case "press":
      return { press: item.key, ...commentObj } as MacroActions;
    case "release":
      return { release: item.key, ...commentObj } as MacroActions;
    case "delay":
      return { delay: Number(item.delay) || 0, ...commentObj };
    case "click":
      return { click: item.button, ...commentObj };
    case "move":
      return { move: { x: Number(item.x) || 0, y: Number(item.y) || 0 }, ...commentObj };
    case "led_preset":
      return { led: item.color, ...commentObj };
    case "led_rgb":
      return {
        led: {
          r: clampByte(item.r),
          g: clampByte(item.g),
          b: clampByte(item.b),
        },
        ...commentObj,
      };
  }
}

export function createDefaultEditableAction(kind: ActionKind): EditableAction {
  switch (kind) {
    case "type":
      return { kind: "type", text: "", comment: "" };
    case "tap":
      return { kind: "tap", key: "RETURN", comment: "" };
    case "press":
      return { kind: "press", key: "LEFT_CTRL", comment: "" };
    case "release":
      return { kind: "release", key: "ALL", comment: "" };
    case "delay":
      return { kind: "delay", delay: 500, comment: "" };
    case "click":
      return { kind: "click", button: "LEFT", comment: "" };
    case "move":
      return { kind: "move", x: 0, y: 0, comment: "" };
    case "led_preset":
      return { kind: "led_preset", color: "green", comment: "" };
    case "led_rgb":
      return { kind: "led_rgb", r: 0, g: 255, b: 0, comment: "" };
  }
}

export function validateEditableActions(actions: EditableAction[]): string | null {
  for (let i = 0; i < actions.length; i++) {
    const a = actions[i];
    if ((a.kind === "tap" || a.kind === "press" || a.kind === "release") && !a.key.trim()) {
      return `アクション ${i + 1}: キー文字またはキーIDを入力してください。`;
    }
  }
  return null;
}
