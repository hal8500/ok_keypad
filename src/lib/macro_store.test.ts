import { describe, expect, it } from "vitest";
import { MacroStore, MACRO_STORAGE_KEY, type StorageLike } from "./macro_store.svelte";
import { SAMPLE_MACROS, type MacroCommand } from "./types";

function createMemoryStorage(): StorageLike & { data: Record<string, string> } {
  const data: Record<string, string> = {};
  return {
    data,
    getItem: (key) => (key in data ? data[key] : null),
    setItem: (key, value) => {
      data[key] = value;
    },
  };
}

describe("MacroStore", () => {
  const sample: MacroCommand = {
    name: "hello",
    description: "sample",
    actions: [{ type: "abc" }, { delay: 100 }],
  };

  it("saves, loads, and detects sync/unsynced states", () => {
    const storage = createMemoryStorage();
    const store = new MacroStore(storage);

    expect(store.getSyncStatus(sample)).toBe("unsynced");
    expect(store.upsert(sample)).toEqual({ ok: true });
    expect(store.getSyncStatus(sample)).toBe("synced");

    const modified: MacroCommand = { ...sample, actions: [{ type: "xyz" }] };
    expect(store.getSyncStatus(modified)).toBe("unsynced");

    // Re-load from persisted JSON
    const reloaded = new MacroStore(storage);
    expect(reloaded.macros).toHaveLength(1);
    expect(reloaded.macros[0]).toEqual(sample);
    expect(storage.data[MACRO_STORAGE_KEY]).toBeTruthy();
  });

  it("prevents duplicate rename and supports duplicate/remove", () => {
    const store = new MacroStore(createMemoryStorage());
    store.upsert(sample);
    const dup = store.duplicate("hello");
    expect(dup?.name).toBe("hello (copy)");

    const renameConflict = store.upsert({ ...sample, name: "hello (copy)" }, "hello");
    expect(renameConflict.ok).toBe(false);

    expect(store.remove("hello (copy)")).toBe(true);
    expect(store.macros.map((m) => m.name)).toEqual(["hello"]);
  });

  it("handles importFromSlot conflicts and JSON export/import", () => {
    const store = new MacroStore(createMemoryStorage());
    store.upsert(sample);

    const changed: MacroCommand = { ...sample, actions: [{ led: "green" }] };
    const conflict = store.importFromSlot(changed, false);
    expect(conflict).toMatchObject({ ok: false, conflict: true });

    const overwritten = store.importFromSlot(changed, true);
    expect(overwritten).toEqual({ ok: true });
    expect(store.findByName("hello")?.actions).toEqual([{ led: "green" }]);

    const exported = store.exportJson();
    const store2 = new MacroStore(createMemoryStorage());
    expect(store2.importJson(exported, "merge")).toEqual({ added: 1, updated: 0 });
    expect(store2.findByName("hello")?.actions).toEqual([{ led: "green" }]);
  });

  it("seeds SAMPLE_MACROS idempotently", () => {
    const store = new MacroStore(createMemoryStorage());
    const firstAdded = store.seedSampleMacros();
    expect(firstAdded).toBe(SAMPLE_MACROS.length);
    expect(store.macros).toHaveLength(SAMPLE_MACROS.length);

    const secondAdded = store.seedSampleMacros();
    expect(secondAdded).toBe(0);
    expect(store.macros).toHaveLength(SAMPLE_MACROS.length);
  });
});
