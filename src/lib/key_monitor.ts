export type InputEventKind = "keydown" | "keyup" | "mousedown" | "mouseup";

export type InputEventLogEntry = {
  id: number;
  timestamp: string;
  kind: InputEventKind;
  label: string;
  detail: string;
};

export type MouseButtonName = "LEFT" | "MIDDLE" | "RIGHT";

const SPECIAL_KEY_LABELS: Record<string, string> = {
  " ": "Space",
  Enter: "Enter",
  Tab: "Tab",
  Escape: "Esc",
  Backspace: "Backspace",
  Delete: "Delete",
  ArrowUp: "↑ Up",
  ArrowDown: "↓ Down",
  ArrowLeft: "← Left",
  ArrowRight: "→ Right",
  Control: "Ctrl",
  Shift: "Shift",
  Alt: "Alt",
  Meta: "Win / Meta",
  CapsLock: "CapsLock",
  PageUp: "PageUp",
  PageDown: "PageDown",
  Home: "Home",
  End: "End",
  Insert: "Insert",
  ContextMenu: "Menu",
};

const CODE_LABELS: Record<string, string> = {
  ControlLeft: "Left Ctrl",
  ControlRight: "Right Ctrl",
  ShiftLeft: "Left Shift",
  ShiftRight: "Right Shift",
  AltLeft: "Left Alt",
  AltRight: "Right Alt",
  MetaLeft: "Left Win",
  MetaRight: "Right Win",
  Space: "Space",
  NumpadEnter: "KP Enter",
};

export function formatKeyLabel(key: string, code: string): string {
  if (code && CODE_LABELS[code]) {
    return CODE_LABELS[code];
  }
  if (SPECIAL_KEY_LABELS[key]) {
    return SPECIAL_KEY_LABELS[key];
  }
  if (key.length === 1) {
    return key;
  }
  return key || code || "Unknown";
}

export function getMouseButtonName(button: number): MouseButtonName | null {
  switch (button) {
    case 0:
      return "LEFT";
    case 1:
      return "MIDDLE";
    case 2:
      return "RIGHT";
    default:
      return null;
  }
}

export function formatEventTime(date: Date = new Date()): string {
  const hh = String(date.getHours()).padStart(2, "0");
  const mm = String(date.getMinutes()).padStart(2, "0");
  const ss = String(date.getSeconds()).padStart(2, "0");
  const ms = String(date.getMilliseconds()).padStart(3, "0");
  return `${hh}:${mm}:${ss}.${ms}`;
}

export function shouldPreventBrowserKeyDefault(
  key: string,
  isTargetEditable: boolean,
): boolean {
  if (key === "Tab" || key === "Escape" || key === "Alt") {
    return true;
  }
  if (/^F([1-9]|1[0-2])$/.test(key)) {
    return true;
  }
  if (!isTargetEditable) {
    if (
      key === " " ||
      key === "ArrowUp" ||
      key === "ArrowDown" ||
      key === "ArrowLeft" ||
      key === "ArrowRight" ||
      key === "PageUp" ||
      key === "PageDown" ||
      key === "Home" ||
      key === "End"
    ) {
      return true;
    }
  }
  return false;
}
