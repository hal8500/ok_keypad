import {
  areMacroCommandsEqual,
  cloneMacroCommand,
  isMacroCommand,
  SAMPLE_MACROS,
  type MacroCommand,
} from "./types";

export const MACRO_STORAGE_KEY = "ok_keypad.macros.v1";

export type MacroSyncStatus = "synced" | "unsynced";

export type StorageLike = Pick<Storage, "getItem" | "setItem">;

function getDefaultStorage(): StorageLike | null {
  if (typeof globalThis !== "undefined" && "localStorage" in globalThis && globalThis.localStorage) {
    return globalThis.localStorage;
  }
  return null;
}

export class MacroStore {
  macros: MacroCommand[] = $state([]);
  private storage: StorageLike | null;

  constructor(storage: StorageLike | null = getDefaultStorage()) {
    this.storage = storage;
    this.load();
  }

  load() {
    if (!this.storage) return;
    try {
      const raw = this.storage.getItem(MACRO_STORAGE_KEY);
      if (!raw) return;
      const parsed: unknown = JSON.parse(raw);
      if (!Array.isArray(parsed)) return;

      const deduped = new Map<string, MacroCommand>();
      for (const item of parsed) {
        if (isMacroCommand(item) && item.name.trim() !== "") {
          deduped.set(item.name, cloneMacroCommand(item));
        }
      }
      this.macros = Array.from(deduped.values());
    } catch (e) {
      console.error("Failed to load macros from localStorage", e);
    }
  }

  save() {
    if (!this.storage) return;
    this.storage.setItem(MACRO_STORAGE_KEY, JSON.stringify(this.macros));
  }

  findByName(name: string): MacroCommand | undefined {
    return this.macros.find((m) => m.name === name);
  }

  getSyncStatus(macro: MacroCommand): MacroSyncStatus {
    const saved = this.findByName(macro.name);
    if (!saved) return "unsynced";
    return areMacroCommandsEqual(saved, macro) ? "synced" : "unsynced";
  }

  /**
   * マクロを保存または更新する。originalName指定時は名前変更時の重複を防止する。
   */
  upsert(
    macro: MacroCommand,
    originalName?: string
  ): { ok: true } | { ok: false; error: string } {
    const trimmedName = macro.name.trim();
    if (!trimmedName) {
      return { ok: false, error: "マクロ名を入力してください。" };
    }

    const normalized: MacroCommand = cloneMacroCommand({
      ...macro,
      name: trimmedName,
      description: macro.description?.trim() ? macro.description.trim() : undefined,
    });
    if (!normalized.description) {
      delete normalized.description;
    }

    const existingIndex = this.macros.findIndex((m) => m.name === trimmedName);
    if (originalName !== undefined) {
      const originalIndex = this.macros.findIndex((m) => m.name === originalName);
      if (trimmedName !== originalName && existingIndex !== -1) {
        return { ok: false, error: `「${trimmedName}」という名前のマクロはすでに存在します。` };
      }
      if (originalIndex !== -1) {
        this.macros[originalIndex] = normalized;
      } else {
        this.macros.push(normalized);
      }
    } else if (existingIndex !== -1) {
      this.macros[existingIndex] = normalized;
    } else {
      this.macros.push(normalized);
    }

    this.save();
    return { ok: true };
  }

  /**
   * スロット上の非同期マクロをライブラリへ取り込む。
   */
  importFromSlot(
    macro: MacroCommand,
    overwrite = false
  ): { ok: true } | { ok: false; conflict: boolean; error: string } {
    const existing = this.findByName(macro.name);
    if (existing && !overwrite) {
      return {
        ok: false,
        conflict: true,
        error: `「${macro.name}」はすでに保存済み一覧に存在します。`,
      };
    }
    const res = this.upsert(macro);
    if (!res.ok) {
      return { ok: false, conflict: false, error: res.error };
    }
    return { ok: true };
  }

  duplicate(name: string): MacroCommand | null {
    const source = this.findByName(name);
    if (!source) return null;

    let copyName = `${source.name} (copy)`;
    let counter = 2;
    while (this.findByName(copyName)) {
      copyName = `${source.name} (copy ${counter})`;
      counter += 1;
    }

    const duplicated = cloneMacroCommand({ ...source, name: copyName });
    this.macros.push(duplicated);
    this.save();
    return duplicated;
  }

  remove(name: string): boolean {
    const next = this.macros.filter((m) => m.name !== name);
    if (next.length === this.macros.length) return false;
    this.macros = next;
    this.save();
    return true;
  }

  /**
   * SAMPLE_MACROS に含まれるサンプルマクロのうち未登録のものを追加する。
   */
  seedSampleMacros(): number {
    let added = 0;
    for (const macro of SAMPLE_MACROS) {
      if (isMacroCommand(macro) && !this.findByName(macro.name)) {
        this.macros.push(cloneMacroCommand(macro));
        added += 1;
      }
    }
    if (added > 0) {
      this.save();
    }
    return added;
  }

  exportJson(): string {
    return JSON.stringify(this.macros, null, 2);
  }

  importJson(
    jsonText: string,
    mode: "merge" | "replace" = "merge"
  ): { added: number; updated: number; error?: string } {
    let parsed: unknown;
    try {
      parsed = JSON.parse(jsonText);
    } catch (e) {
      return {
        added: 0,
        updated: 0,
        error: e instanceof Error ? `JSON構文エラー: ${e.message}` : "JSON構文エラー",
      };
    }

    const rawList =
      Array.isArray(parsed)
        ? parsed
        : typeof parsed === "object" &&
            parsed !== null &&
            "macros" in parsed &&
            Array.isArray((parsed as { macros: unknown }).macros)
          ? (parsed as { macros: unknown[] }).macros
          : null;

    if (!rawList) {
      return {
        added: 0,
        updated: 0,
        error: "マクロ配列（または { macros: [...] }）の形式である必要があります。",
      };
    }

    const validMacros: MacroCommand[] = [];
    for (const item of rawList) {
      if (!isMacroCommand(item) || item.name.trim() === "") {
        return {
          added: 0,
          updated: 0,
          error: "形式が不正なマクロが含まれています。",
        };
      }
      validMacros.push(cloneMacroCommand({ ...item, name: item.name.trim() }));
    }

    if (mode === "replace") {
      const deduped = new Map<string, MacroCommand>();
      for (const m of validMacros) deduped.set(m.name, m);
      this.macros = Array.from(deduped.values());
      this.save();
      return { added: this.macros.length, updated: 0 };
    }

    let added = 0;
    let updated = 0;
    for (const m of validMacros) {
      const idx = this.macros.findIndex((existing) => existing.name === m.name);
      if (idx !== -1) {
        this.macros[idx] = m;
        updated += 1;
      } else {
        this.macros.push(m);
        added += 1;
      }
    }
    this.save();
    return { added, updated };
  }
}
