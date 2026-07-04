import fs from "node:fs";
import path from "node:path";
import { describe, expect, it } from "vitest";

const root = process.cwd();

describe("Tauri Windows subsystem", () => {
  it("uses the Windows GUI subsystem for release builds so no console opens", () => {
    const mainSource = fs.readFileSync(
      path.join(root, "src-tauri", "src", "main.rs"),
      "utf8",
    );

    expect(mainSource).toContain(
      '#![cfg_attr(not(debug_assertions), windows_subsystem = "windows")]',
    );
  });
});
