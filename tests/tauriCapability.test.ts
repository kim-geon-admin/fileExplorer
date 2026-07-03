import fs from "node:fs";
import path from "node:path";
import { describe, expect, it } from "vitest";

const root = process.cwd();

describe("Tauri capabilities", () => {
  it("grants the main window core IPC and dialog access", () => {
    const config = JSON.parse(
      fs.readFileSync(path.join(root, "src-tauri", "tauri.conf.json"), "utf8"),
    );
    const capability = JSON.parse(
      fs.readFileSync(
        path.join(root, "src-tauri", "capabilities", "default.json"),
        "utf8",
      ),
    );

    expect(config.app.windows[0].label ?? "main").toBe("main");
    expect(capability.windows).toContain("main");
    expect(capability.permissions).toEqual(
      expect.arrayContaining(["core:default", "dialog:default", "dialog:allow-open"]),
    );
  });
});
