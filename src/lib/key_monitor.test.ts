import { describe, expect, it } from "vitest";
import {
  formatKeyLabel,
  getMouseButtonName,
  shouldPreventBrowserKeyDefault,
} from "./key_monitor";

describe("key_monitor helpers", () => {
  it("formats readable labels for modifier, special, and character keys", () => {
    expect(formatKeyLabel("Control", "ControlLeft")).toBe("Left Ctrl");
    expect(formatKeyLabel("Meta", "MetaRight")).toBe("Right Win");
    expect(formatKeyLabel(" ", "Space")).toBe("Space");
    expect(formatKeyLabel("Escape", "Escape")).toBe("Esc");
    expect(formatKeyLabel("a", "KeyA")).toBe("a");
  });

  it("maps standard mouse button indices to labels", () => {
    expect(getMouseButtonName(0)).toBe("LEFT");
    expect(getMouseButtonName(1)).toBe("MIDDLE");
    expect(getMouseButtonName(2)).toBe("RIGHT");
    expect(getMouseButtonName(3)).toBeNull();
  });

  it("prevents browser defaults appropriately for editable vs non-editable targets", () => {
    expect(shouldPreventBrowserKeyDefault("Tab", true)).toBe(true);
    expect(shouldPreventBrowserKeyDefault("Escape", true)).toBe(true);
    expect(shouldPreventBrowserKeyDefault("F5", true)).toBe(true);

    // 入力欄内では Space や矢印キーの通常入力を妨げない
    expect(shouldPreventBrowserKeyDefault(" ", true)).toBe(false);
    expect(shouldPreventBrowserKeyDefault("ArrowDown", true)).toBe(false);

    // 入力欄外では Space や矢印キーによるスクロールを抑止する
    expect(shouldPreventBrowserKeyDefault(" ", false)).toBe(true);
    expect(shouldPreventBrowserKeyDefault("ArrowDown", false)).toBe(true);
    expect(shouldPreventBrowserKeyDefault("PageDown", false)).toBe(true);
  });
});
