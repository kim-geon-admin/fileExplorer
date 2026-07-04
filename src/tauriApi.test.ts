import { describe, expect, it } from "vitest";
import { createDefaultWorkspace } from "./domain/workspace";
import { loadWorkspace, pickFiles, saveWorkspace } from "./tauriApi";

describe("tauriApi browser fallback", () => {
  it("keeps the dev browser usable when Tauri internals are unavailable", async () => {
    const workspace = await loadWorkspace();

    expect(workspace).toEqual(createDefaultWorkspace());
    await expect(saveWorkspace(workspace)).resolves.toBeUndefined();
    await expect(pickFiles()).resolves.toEqual([]);
  });
});
