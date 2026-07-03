# File Shortcut Manager Tauri Implementation Plan

> **For agentic workers:** REQUIRED SUB-SKILL: Use superpowers:subagent-driven-development (recommended) or superpowers:executing-plans to implement this plan task-by-task. Steps use checkbox (`- [ ]`) syntax for tracking.

**Goal:** Build the first usable Tauri desktop version of the file shortcut manager.

**Architecture:** The React frontend owns interactive workspace state and renders resizable frames, sortable file rows, and dialogs. Rust commands provide local settings persistence and OS-level file launching. The bridge between them is a small TypeScript API wrapper around Tauri `invoke` plus the dialog plugin.

**Tech Stack:** Tauri 2, React, TypeScript, Vite, Vitest, Rust, serde, serde_json, open crate, CSS modules/plain CSS.

---

## File Structure

- `package.json`: npm scripts and frontend/Tauri dependencies.
- `index.html`: Vite root document.
- `vite.config.ts`: Vite and Vitest configuration.
- `tsconfig.json`: TypeScript browser configuration.
- `src/main.tsx`: React entry.
- `src/App.tsx`: top-level app loading/saving shell.
- `src/styles.css`: visual design, frame layout, controls, drag states.
- `src/domain/workspace.ts`: workspace types and pure state operations.
- `src/domain/workspace.test.ts`: Vitest coverage for state behavior.
- `src/tauriApi.ts`: typed wrapper for Rust commands and file picker.
- `src/components/Toolbar.tsx`: top-level frame actions.
- `src/components/FrameStrip.tsx`: horizontal frame layout, resizing, frame ordering.
- `src/components/ShortcutFrame.tsx`: one frame header, title editing, file list, drop target.
- `src/components/FileRow.tsx`: one file shortcut row.
- `src/hooks/useAutoSave.ts`: debounced save behavior.
- `src/hooks/useNativeFileDrop.ts`: Tauri file drop listener that maps drop position to a frame.
- `src-tauri/Cargo.toml`: Rust package and Tauri dependencies.
- `src-tauri/build.rs`: Tauri build hook.
- `src-tauri/tauri.conf.json`: Tauri app configuration.
- `src-tauri/src/main.rs`: desktop app entry.
- `src-tauri/src/lib.rs`: Tauri command registration.
- `src-tauri/src/settings.rs`: settings path, load/save, corrupt-file backup, open path.

## Task 1: Scaffold The Tauri React Project

**Files:**
- Create: `package.json`
- Create: `index.html`
- Create: `vite.config.ts`
- Create: `tsconfig.json`
- Create: `src/main.tsx`
- Create: `src/App.tsx`
- Create: `src/styles.css`
- Create: `src-tauri/Cargo.toml`
- Create: `src-tauri/build.rs`
- Create: `src-tauri/tauri.conf.json`
- Create: `src-tauri/src/main.rs`
- Create: `src-tauri/src/lib.rs`

- [ ] **Step 1: Create the npm package file**

Create `package.json`:

```json
{
  "name": "file-shortcut-manager",
  "private": true,
  "version": "0.1.0",
  "type": "module",
  "scripts": {
    "dev": "vite",
    "build": "tsc && vite build",
    "test": "vitest run",
    "tauri": "tauri",
    "tauri:dev": "tauri dev",
    "tauri:build": "tauri build"
  },
  "dependencies": {
    "@tauri-apps/api": "^2.0.0",
    "@tauri-apps/plugin-dialog": "^2.0.0",
    "@vitejs/plugin-react": "^4.0.0",
    "react": "^18.2.0",
    "react-dom": "^18.2.0"
  },
  "devDependencies": {
    "@tauri-apps/cli": "^2.0.0",
    "@testing-library/react": "^15.0.0",
    "@testing-library/user-event": "^14.0.0",
    "@types/react": "^18.2.0",
    "@types/react-dom": "^18.2.0",
    "typescript": "^5.6.0",
    "vite": "^5.4.0",
    "vitest": "^2.0.0"
  }
}
```

- [ ] **Step 2: Create the Vite shell files**

Create `index.html`:

```html
<!doctype html>
<html lang="ko">
  <head>
    <meta charset="UTF-8" />
    <meta name="viewport" content="width=device-width, initial-scale=1.0" />
    <title>File Shortcut Manager</title>
  </head>
  <body>
    <div id="root"></div>
    <script type="module" src="/src/main.tsx"></script>
  </body>
</html>
```

Create `vite.config.ts`:

```ts
import react from "@vitejs/plugin-react";
import { defineConfig } from "vite";

export default defineConfig({
  plugins: [react()],
  clearScreen: false,
  server: {
    strictPort: true,
    port: 1420
  },
  envPrefix: ["VITE_", "TAURI_"],
  test: {
    environment: "jsdom",
    globals: true
  }
});
```

Create `tsconfig.json`:

```json
{
  "compilerOptions": {
    "target": "ES2020",
    "useDefineForClassFields": true,
    "lib": ["DOM", "DOM.Iterable", "ES2020"],
    "allowJs": false,
    "skipLibCheck": true,
    "esModuleInterop": true,
    "allowSyntheticDefaultImports": true,
    "strict": true,
    "forceConsistentCasingInFileNames": true,
    "module": "ESNext",
    "moduleResolution": "Node",
    "resolveJsonModule": true,
    "isolatedModules": true,
    "noEmit": true,
    "jsx": "react-jsx"
  },
  "include": ["src"],
  "references": []
}
```

- [ ] **Step 3: Create a minimal React entry**

Create `src/main.tsx`:

```tsx
import React from "react";
import ReactDOM from "react-dom/client";
import App from "./App";
import "./styles.css";

ReactDOM.createRoot(document.getElementById("root") as HTMLElement).render(
  <React.StrictMode>
    <App />
  </React.StrictMode>
);
```

Create `src/App.tsx`:

```tsx
export default function App() {
  return (
    <main className="app-shell">
      <div className="empty-state">File Shortcut Manager</div>
    </main>
  );
}
```

Create `src/styles.css`:

```css
:root {
  font-family: Inter, "Segoe UI", system-ui, sans-serif;
  color: #172033;
  background: #eef2f7;
}

* {
  box-sizing: border-box;
}

body {
  margin: 0;
  min-width: 720px;
  min-height: 480px;
}

button,
input {
  font: inherit;
}

.app-shell {
  min-height: 100vh;
  display: grid;
  place-items: center;
}

.empty-state {
  color: #506176;
}
```

- [ ] **Step 4: Create the Rust/Tauri shell**

Create `src-tauri/Cargo.toml`:

```toml
[package]
name = "file-shortcut-manager"
version = "0.1.0"
description = "A lightweight Windows file shortcut manager"
authors = ["kg"]
edition = "2021"

[lib]
name = "file_shortcut_manager_lib"
crate-type = ["staticlib", "cdylib", "rlib"]

[build-dependencies]
tauri-build = { version = "2", features = [] }

[dependencies]
open = "5"
serde = { version = "1", features = ["derive"] }
serde_json = "1"
tauri = { version = "2", features = [] }
tauri-plugin-dialog = "2"
```

Create `src-tauri/build.rs`:

```rust
fn main() {
    tauri_build::build();
}
```

Create `src-tauri/tauri.conf.json`:

```json
{
  "$schema": "https://schema.tauri.app/config/2",
  "productName": "File Shortcut Manager",
  "version": "0.1.0",
  "identifier": "com.local.file-shortcut-manager",
  "build": {
    "beforeDevCommand": "npm run dev",
    "devUrl": "http://localhost:1420",
    "beforeBuildCommand": "npm run build",
    "frontendDist": "../dist"
  },
  "app": {
    "windows": [
      {
        "title": "File Shortcut Manager",
        "width": 1120,
        "height": 680,
        "minWidth": 760,
        "minHeight": 480,
        "dragDropEnabled": true
      }
    ],
    "security": {
      "csp": null
    }
  },
  "bundle": {
    "active": true,
    "targets": ["nsis"],
    "icon": []
  }
}
```

Create `src-tauri/src/main.rs`:

```rust
fn main() {
    file_shortcut_manager_lib::run();
}
```

Create `src-tauri/src/lib.rs`:

```rust
#[cfg_attr(mobile, tauri::mobile_entry_point)]
pub fn run() {
    tauri::Builder::default()
        .plugin(tauri_plugin_dialog::init())
        .run(tauri::generate_context!())
        .expect("failed to run File Shortcut Manager");
}
```

- [ ] **Step 5: Install dependencies**

Run:

```powershell
npm install
```

Expected: npm exits with code 0 and creates `package-lock.json`.

- [ ] **Step 6: Verify the frontend shell**

Run:

```powershell
npm run build
```

Expected: `tsc && vite build` completes and creates `dist/`.

- [ ] **Step 7: Commit**

```powershell
git add package.json package-lock.json index.html vite.config.ts tsconfig.json src src-tauri
git commit -m "feat: scaffold tauri react app"
```

## Task 2: Add Workspace Domain State

**Files:**
- Create: `src/domain/workspace.ts`
- Create: `src/domain/workspace.test.ts`

- [ ] **Step 1: Write failing domain tests**

Create `src/domain/workspace.test.ts`:

```ts
import { describe, expect, it } from "vitest";
import {
  addFilesToFrame,
  addWorkFrame,
  createDefaultWorkspace,
  deleteSelectedFile,
  moveFrame,
  moveFileWithinFrame,
  recordExecution,
  renameFrame,
  selectFile,
  setFrameWidths
} from "./workspace";

describe("workspace domain", () => {
  it("starts with only the frequently used apps frame", () => {
    const workspace = createDefaultWorkspace();
    expect(workspace.frames).toHaveLength(1);
    expect(workspace.frames[0].kind).toBe("recent");
  });

  it("adds a named work frame", () => {
    const workspace = addWorkFrame(createDefaultWorkspace(), "작업문서");
    expect(workspace.frames.map((frame) => frame.title)).toEqual(["자주 쓰는 앱", "작업문서"]);
    expect(workspace.selectedFrameId).toBe(workspace.frames[1].id);
  });

  it("renames only work frames", () => {
    const workspace = addWorkFrame(createDefaultWorkspace(), "Before");
    const renamed = renameFrame(workspace, workspace.frames[1].id, "After");
    const unchangedRecent = renameFrame(renamed, renamed.frames[0].id, "No Change");
    expect(renamed.frames[1].title).toBe("After");
    expect(unchangedRecent.frames[0].title).toBe("자주 쓰는 앱");
  });

  it("moves frames without moving the recent frame away from index zero", () => {
    let workspace = addWorkFrame(createDefaultWorkspace(), "A");
    workspace = addWorkFrame(workspace, "B");
    const moved = moveFrame(workspace, workspace.frames[2].id, workspace.frames[1].id);
    expect(moved.frames.map((frame) => frame.title)).toEqual(["자주 쓰는 앱", "B", "A"]);
  });

  it("adds files to a work frame and avoids duplicates in that frame", () => {
    const workspace = addWorkFrame(createDefaultWorkspace(), "Docs");
    const frameId = workspace.frames[1].id;
    const updated = addFilesToFrame(workspace, frameId, ["C:\\\\demo\\\\a.pdf", "C:\\\\demo\\\\a.pdf"]);
    expect(updated.frames[1].items).toHaveLength(1);
    expect(updated.frames[1].items[0].name).toBe("a.pdf");
  });

  it("moves files within a frame", () => {
    let workspace = addWorkFrame(createDefaultWorkspace(), "Docs");
    const frameId = workspace.frames[1].id;
    workspace = addFilesToFrame(workspace, frameId, ["C:\\\\demo\\\\a.pdf", "C:\\\\demo\\\\b.pdf"]);
    const moved = moveFileWithinFrame(workspace, frameId, workspace.frames[1].items[1].id, workspace.frames[1].items[0].id);
    expect(moved.frames[1].items.map((item) => item.name)).toEqual(["b.pdf", "a.pdf"]);
  });

  it("deletes the selected file from a work frame", () => {
    let workspace = addWorkFrame(createDefaultWorkspace(), "Docs");
    const frameId = workspace.frames[1].id;
    workspace = addFilesToFrame(workspace, frameId, ["C:\\\\demo\\\\a.pdf"]);
    workspace = selectFile(workspace, frameId, workspace.frames[1].items[0].id);
    const updated = deleteSelectedFile(workspace, frameId);
    expect(updated.frames[1].items).toHaveLength(0);
  });

  it("records execution in the recent frame", () => {
    let workspace = addWorkFrame(createDefaultWorkspace(), "Docs");
    const frameId = workspace.frames[1].id;
    workspace = addFilesToFrame(workspace, frameId, ["C:\\\\demo\\\\a.pdf"]);
    const item = workspace.frames[1].items[0];
    const updated = recordExecution(workspace, item.path, "2026-07-03T10:00:00.000Z");
    expect(updated.frames[0].items[0].path).toBe(item.path);
    expect(updated.frames[0].items[0].executionCount).toBe(1);
  });

  it("stores proportional frame widths", () => {
    const workspace = addWorkFrame(createDefaultWorkspace(), "Docs");
    const updated = setFrameWidths(workspace, [
      { frameId: workspace.frames[0].id, width: 38 },
      { frameId: workspace.frames[1].id, width: 62 }
    ]);
    expect(updated.frames.map((frame) => frame.width)).toEqual([38, 62]);
  });
});
```

- [ ] **Step 2: Run tests and verify they fail**

Run:

```powershell
npm test
```

Expected: FAIL because `src/domain/workspace.ts` does not exist.

- [ ] **Step 3: Implement workspace state operations**

Create `src/domain/workspace.ts`:

```ts
export type FrameKind = "recent" | "work";

export interface ShortcutItem {
  id: string;
  name: string;
  path: string;
  iconColor: string;
  lastExecutedAt: string | null;
  executionCount: number;
}

export interface ShortcutFrame {
  id: string;
  kind: FrameKind;
  title: string;
  width: number;
  items: ShortcutItem[];
  selectedItemId: string | null;
}

export interface WorkspaceState {
  frames: ShortcutFrame[];
  selectedFrameId: string | null;
}

export interface FrameWidthUpdate {
  frameId: string;
  width: number;
}

let idCounter = 0;

export function createId(prefix: string): string {
  idCounter += 1;
  return `${prefix}-${Date.now().toString(36)}-${idCounter.toString(36)}`;
}

export function createDefaultWorkspace(): WorkspaceState {
  return {
    selectedFrameId: "recent",
    frames: [
      {
        id: "recent",
        kind: "recent",
        title: "자주 쓰는 앱",
        width: 34,
        items: [],
        selectedItemId: null
      }
    ]
  };
}

export function addWorkFrame(state: WorkspaceState, rawTitle: string): WorkspaceState {
  const title = rawTitle.trim() || "작업문서";
  const frame: ShortcutFrame = {
    id: createId("frame"),
    kind: "work",
    title,
    width: 33,
    items: [],
    selectedItemId: null
  };
  return normalizeWidths({
    ...state,
    selectedFrameId: frame.id,
    frames: [...state.frames, frame]
  });
}

export function renameFrame(state: WorkspaceState, frameId: string, rawTitle: string): WorkspaceState {
  const title = rawTitle.trim();
  if (!title) return state;
  return {
    ...state,
    frames: state.frames.map((frame) =>
      frame.id === frameId && frame.kind === "work" ? { ...frame, title } : frame
    )
  };
}

export function deleteFrame(state: WorkspaceState, frameId: string): WorkspaceState {
  const frame = state.frames.find((candidate) => candidate.id === frameId);
  if (!frame || frame.kind === "recent") return state;
  const frames = state.frames.filter((candidate) => candidate.id !== frameId);
  return normalizeWidths({
    ...state,
    selectedFrameId: frames[0]?.id ?? null,
    frames
  });
}

export function moveFrame(state: WorkspaceState, activeFrameId: string, overFrameId: string): WorkspaceState {
  if (activeFrameId === "recent" || activeFrameId === overFrameId) return state;
  const activeIndex = state.frames.findIndex((frame) => frame.id === activeFrameId);
  const overIndex = state.frames.findIndex((frame) => frame.id === overFrameId);
  if (activeIndex < 1 || overIndex < 1) return state;
  const frames = [...state.frames];
  const [active] = frames.splice(activeIndex, 1);
  frames.splice(overIndex, 0, active);
  return { ...state, frames };
}

export function setFrameWidths(state: WorkspaceState, updates: FrameWidthUpdate[]): WorkspaceState {
  const updateMap = new Map(updates.map((update) => [update.frameId, update.width]));
  return {
    ...state,
    frames: state.frames.map((frame) => ({
      ...frame,
      width: updateMap.get(frame.id) ?? frame.width
    }))
  };
}

export function addFilesToFrame(state: WorkspaceState, frameId: string, paths: string[]): WorkspaceState {
  return {
    ...state,
    frames: state.frames.map((frame) => {
      if (frame.id !== frameId || frame.kind !== "work") return frame;
      const known = new Set(frame.items.map((item) => normalizePath(item.path)));
      const added = paths
        .filter((path) => {
          const key = normalizePath(path);
          if (known.has(key)) return false;
          known.add(key);
          return true;
        })
        .map(createItemFromPath);
      return { ...frame, items: [...frame.items, ...added] };
    })
  };
}

export function selectFile(state: WorkspaceState, frameId: string, itemId: string | null): WorkspaceState {
  return {
    ...state,
    selectedFrameId: frameId,
    frames: state.frames.map((frame) =>
      frame.id === frameId ? { ...frame, selectedItemId: itemId } : { ...frame, selectedItemId: null }
    )
  };
}

export function deleteSelectedFile(state: WorkspaceState, frameId: string): WorkspaceState {
  return {
    ...state,
    frames: state.frames.map((frame) => {
      if (frame.id !== frameId || frame.kind !== "work" || !frame.selectedItemId) return frame;
      return {
        ...frame,
        items: frame.items.filter((item) => item.id !== frame.selectedItemId),
        selectedItemId: null
      };
    })
  };
}

export function moveFileWithinFrame(
  state: WorkspaceState,
  frameId: string,
  activeItemId: string,
  overItemId: string
): WorkspaceState {
  if (activeItemId === overItemId) return state;
  return {
    ...state,
    frames: state.frames.map((frame) => {
      if (frame.id !== frameId) return frame;
      const activeIndex = frame.items.findIndex((item) => item.id === activeItemId);
      const overIndex = frame.items.findIndex((item) => item.id === overItemId);
      if (activeIndex < 0 || overIndex < 0) return frame;
      const items = [...frame.items];
      const [active] = items.splice(activeIndex, 1);
      items.splice(overIndex, 0, active);
      return { ...frame, items };
    })
  };
}

export function recordExecution(state: WorkspaceState, path: string, executedAt: string): WorkspaceState {
  const source = state.frames.flatMap((frame) => frame.items).find((item) => normalizePath(item.path) === normalizePath(path));
  const item = source ?? createItemFromPath(path);
  return {
    ...state,
    frames: state.frames.map((frame) => {
      if (frame.kind !== "recent") return frame;
      const existing = frame.items.find((candidate) => normalizePath(candidate.path) === normalizePath(path));
      const nextItem: ShortcutItem = {
        ...item,
        lastExecutedAt: executedAt,
        executionCount: (existing?.executionCount ?? item.executionCount ?? 0) + 1
      };
      const withoutExisting = frame.items.filter((candidate) => normalizePath(candidate.path) !== normalizePath(path));
      return { ...frame, items: [nextItem, ...withoutExisting].slice(0, 30) };
    })
  };
}

function normalizeWidths(state: WorkspaceState): WorkspaceState {
  const width = Math.round((100 / state.frames.length) * 100) / 100;
  return {
    ...state,
    frames: state.frames.map((frame) => ({ ...frame, width }))
  };
}

function createItemFromPath(path: string): ShortcutItem {
  return {
    id: createId("item"),
    name: extractName(path),
    path,
    iconColor: colorForPath(path),
    lastExecutedAt: null,
    executionCount: 0
  };
}

function extractName(path: string): string {
  const parts = path.split(/[\\/]/).filter(Boolean);
  return parts.at(-1) ?? path;
}

function normalizePath(path: string): string {
  return path.trim().toLocaleLowerCase();
}

function colorForPath(path: string): string {
  const palette = ["#2563eb", "#16a34a", "#d97706", "#7c3aed", "#dc2626", "#0891b2"];
  const sum = [...path].reduce((total, character) => total + character.charCodeAt(0), 0);
  return palette[sum % palette.length];
}
```

- [ ] **Step 4: Run domain tests**

Run:

```powershell
npm test
```

Expected: all tests in `src/domain/workspace.test.ts` pass.

- [ ] **Step 5: Commit**

```powershell
git add src/domain
git commit -m "feat: add workspace domain state"
```

## Task 3: Add Rust Persistence And Launch Commands

**Files:**
- Modify: `src-tauri/src/lib.rs`
- Create: `src-tauri/src/settings.rs`

- [ ] **Step 1: Add Rust command module tests and implementation**

Create `src-tauri/src/settings.rs`:

```rust
use serde_json::Value;
use std::fs;
use std::path::{Path, PathBuf};

const SETTINGS_FILE: &str = "settings.json";

#[tauri::command]
pub fn load_settings(app: tauri::AppHandle) -> Result<Option<Value>, String> {
    let path = settings_path(&app)?;
    if !path.exists() {
        return Ok(None);
    }

    let text = fs::read_to_string(&path).map_err(|error| format!("Failed to read settings: {error}"))?;
    match serde_json::from_str::<Value>(&text) {
        Ok(value) => Ok(Some(value)),
        Err(error) => {
            let backup = path.with_extension("json.bak");
            fs::copy(&path, &backup).map_err(|copy_error| {
                format!("Settings are corrupt ({error}) and backup failed: {copy_error}")
            })?;
            Ok(None)
        }
    }
}

#[tauri::command]
pub fn save_settings(app: tauri::AppHandle, settings: Value) -> Result<(), String> {
    let path = settings_path(&app)?;
    if let Some(parent) = path.parent() {
        fs::create_dir_all(parent).map_err(|error| format!("Failed to create settings directory: {error}"))?;
    }
    let text = serde_json::to_string_pretty(&settings).map_err(|error| format!("Failed to serialize settings: {error}"))?;
    fs::write(path, text).map_err(|error| format!("Failed to write settings: {error}"))
}

#[tauri::command]
pub fn open_path(path: String) -> Result<(), String> {
    if path.trim().is_empty() {
        return Err("Path is empty.".to_string());
    }
    open::that_detached(path).map_err(|error| format!("Failed to open path: {error}"))
}

fn settings_path(app: &tauri::AppHandle) -> Result<PathBuf, String> {
    let base = app
        .path()
        .app_local_data_dir()
        .map_err(|error| format!("Failed to resolve app data directory: {error}"))?;
    Ok(base.join(SETTINGS_FILE))
}

#[cfg(test)]
mod tests {
    use super::*;

    #[test]
    fn settings_filename_is_stable() {
        let path = Path::new(SETTINGS_FILE);
        assert_eq!(path.file_name().and_then(|name| name.to_str()), Some("settings.json"));
    }
}
```

- [ ] **Step 2: Register commands**

Replace `src-tauri/src/lib.rs` with:

```rust
mod settings;

#[cfg_attr(mobile, tauri::mobile_entry_point)]
pub fn run() {
    tauri::Builder::default()
        .plugin(tauri_plugin_dialog::init())
        .invoke_handler(tauri::generate_handler![
            settings::load_settings,
            settings::save_settings,
            settings::open_path
        ])
        .run(tauri::generate_context!())
        .expect("failed to run File Shortcut Manager");
}
```

- [ ] **Step 3: Run Rust tests**

Run:

```powershell
cargo test --manifest-path src-tauri/Cargo.toml
```

Expected: Rust tests pass.

- [ ] **Step 4: Commit**

```powershell
git add src-tauri/src/lib.rs src-tauri/src/settings.rs
git commit -m "feat: add tauri persistence commands"
```

## Task 4: Add Typed Tauri API Wrapper

**Files:**
- Create: `src/tauriApi.ts`
- Modify: `src/domain/workspace.ts`

- [ ] **Step 1: Add serializable settings helpers**

Append this export to `src/domain/workspace.ts`:

```ts
export function coerceWorkspace(value: unknown): WorkspaceState {
  if (!value || typeof value !== "object") return createDefaultWorkspace();
  const maybe = value as Partial<WorkspaceState>;
  if (!Array.isArray(maybe.frames) || maybe.frames.length === 0) return createDefaultWorkspace();
  const frames = maybe.frames.filter(isShortcutFrame);
  if (!frames.some((frame) => frame.kind === "recent")) return createDefaultWorkspace();
  return {
    selectedFrameId: typeof maybe.selectedFrameId === "string" ? maybe.selectedFrameId : frames[0].id,
    frames
  };
}

function isShortcutFrame(value: unknown): value is ShortcutFrame {
  if (!value || typeof value !== "object") return false;
  const frame = value as Partial<ShortcutFrame>;
  return (
    typeof frame.id === "string" &&
    (frame.kind === "recent" || frame.kind === "work") &&
    typeof frame.title === "string" &&
    typeof frame.width === "number" &&
    Array.isArray(frame.items)
  );
}
```

- [ ] **Step 2: Create API wrapper**

Create `src/tauriApi.ts`:

```ts
import { invoke } from "@tauri-apps/api/core";
import { open } from "@tauri-apps/plugin-dialog";
import { coerceWorkspace, createDefaultWorkspace, type WorkspaceState } from "./domain/workspace";

export async function loadWorkspace(): Promise<WorkspaceState> {
  const value = await invoke<unknown | null>("load_settings");
  return value ? coerceWorkspace(value) : createDefaultWorkspace();
}

export async function saveWorkspace(workspace: WorkspaceState): Promise<void> {
  await invoke("save_settings", { settings: workspace });
}

export async function openShortcutPath(path: string): Promise<void> {
  await invoke("open_path", { path });
}

export async function pickFiles(): Promise<string[]> {
  const selected = await open({
    multiple: true,
    directory: false
  });
  if (!selected) return [];
  return Array.isArray(selected) ? selected : [selected];
}
```

- [ ] **Step 3: Run frontend tests**

Run:

```powershell
npm test
```

Expected: all tests pass.

- [ ] **Step 4: Commit**

```powershell
git add src/domain/workspace.ts src/tauriApi.ts
git commit -m "feat: add typed tauri api wrapper"
```

## Task 5: Build The Main UI

**Files:**
- Modify: `src/App.tsx`
- Create: `src/components/Toolbar.tsx`
- Create: `src/components/FrameStrip.tsx`
- Create: `src/components/ShortcutFrame.tsx`
- Create: `src/components/FileRow.tsx`
- Create: `src/hooks/useAutoSave.ts`
- Create: `src/hooks/useNativeFileDrop.ts`
- Modify: `src/styles.css`

- [ ] **Step 1: Create auto-save hook**

Create `src/hooks/useAutoSave.ts`:

```ts
import { useEffect, useRef } from "react";

export function useAutoSave<T>(value: T, save: (value: T) => Promise<void>, enabled: boolean) {
  const firstRun = useRef(true);

  useEffect(() => {
    if (!enabled) return;
    if (firstRun.current) {
      firstRun.current = false;
      return;
    }

    const timeout = window.setTimeout(() => {
      void save(value);
    }, 350);

    return () => window.clearTimeout(timeout);
  }, [enabled, save, value]);
}
```

- [ ] **Step 2: Create native file drop hook**

Create `src/hooks/useNativeFileDrop.ts`:

```ts
import { getCurrentWindow } from "@tauri-apps/api/webview";
import { useEffect } from "react";

export function useNativeFileDrop(onDropPaths: (frameId: string, paths: string[]) => void) {
  useEffect(() => {
    let dispose: (() => void) | null = null;

    void getCurrentWindow()
      .onDragDropEvent((event) => {
        if (event.payload.type !== "drop") return;
        const target = document.elementFromPoint(event.payload.position.x, event.payload.position.y);
        const frameElement = target?.closest<HTMLElement>("[data-frame-id]");
        const frameId = frameElement?.dataset.frameId;
        if (frameId && event.payload.paths.length > 0) {
          onDropPaths(frameId, event.payload.paths);
        }
      })
      .then((unlisten) => {
        dispose = unlisten;
      });

    return () => {
      dispose?.();
    };
  }, [onDropPaths]);
}
```

- [ ] **Step 3: Create toolbar component**

Create `src/components/Toolbar.tsx`:

```tsx
interface ToolbarProps {
  onAddFrame: () => void;
  onDeleteFrame: () => void;
  canDeleteFrame: boolean;
  status: string;
}

export function Toolbar({ onAddFrame, onDeleteFrame, canDeleteFrame, status }: ToolbarProps) {
  return (
    <header className="toolbar">
      <div>
        <h1>File Shortcut Manager</h1>
        <p>{status}</p>
      </div>
      <div className="toolbar-actions">
        <button type="button" className="primary-button" onClick={onAddFrame}>
          + 작업문서 프레임
        </button>
        <button type="button" className="ghost-button" onClick={onDeleteFrame} disabled={!canDeleteFrame}>
          프레임 삭제
        </button>
      </div>
    </header>
  );
}
```

- [ ] **Step 4: Create file row component**

Create `src/components/FileRow.tsx`:

```tsx
import type { ShortcutItem } from "../domain/workspace";

interface FileRowProps {
  item: ShortcutItem;
  selected: boolean;
  draggable: boolean;
  onSelect: () => void;
  onOpen: () => void;
}

export function FileRow({ item, selected, draggable, onSelect, onOpen }: FileRowProps) {
  return (
    <button
      type="button"
      className={`file-row${selected ? " selected" : ""}`}
      onClick={onSelect}
      onDoubleClick={onOpen}
      data-draggable={draggable}
      title={item.path}
    >
      {draggable ? <span className="drag-handle">::</span> : null}
      <span className="file-icon" style={{ background: item.iconColor }} />
      <span className="file-text">
        <span className="file-name">{item.name}</span>
        {item.lastExecutedAt ? <span className="file-meta">{formatDate(item.lastExecutedAt)}</span> : null}
      </span>
    </button>
  );
}

function formatDate(value: string): string {
  return new Intl.DateTimeFormat("ko-KR", {
    month: "2-digit",
    day: "2-digit",
    hour: "2-digit",
    minute: "2-digit"
  }).format(new Date(value));
}
```

- [ ] **Step 5: Create shortcut frame component**

Create `src/components/ShortcutFrame.tsx`:

```tsx
import { useState } from "react";
import type { ShortcutFrame as ShortcutFrameModel } from "../domain/workspace";
import { FileRow } from "./FileRow";

interface ShortcutFrameProps {
  frame: ShortcutFrameModel;
  onSelectFrame: () => void;
  onRenameFrame: (title: string) => void;
  onPickFiles: () => void;
  onDeleteSelectedFile: () => void;
  onSelectFile: (itemId: string) => void;
  onOpenFile: (path: string) => void;
}

export function ShortcutFrame({
  frame,
  onSelectFrame,
  onRenameFrame,
  onPickFiles,
  onDeleteSelectedFile,
  onSelectFile,
  onOpenFile
}: ShortcutFrameProps) {
  const [editingTitle, setEditingTitle] = useState(false);
  const [draftTitle, setDraftTitle] = useState(frame.title);
  const isWorkFrame = frame.kind === "work";

  function commitTitle() {
    onRenameFrame(draftTitle);
    setEditingTitle(false);
  }

  return (
    <section
      className={`shortcut-frame ${frame.kind}`}
      data-frame-id={frame.id}
      style={{ flexBasis: `${frame.width}%` }}
      onClick={onSelectFrame}
    >
      <div className="frame-header">
        <span className="drag-handle" title="프레임 이동">
          ::
        </span>
        {editingTitle && isWorkFrame ? (
          <input
            className="title-input"
            value={draftTitle}
            autoFocus
            onChange={(event) => setDraftTitle(event.target.value)}
            onBlur={commitTitle}
            onKeyDown={(event) => {
              if (event.key === "Enter") commitTitle();
              if (event.key === "Escape") setEditingTitle(false);
            }}
          />
        ) : (
          <button
            type="button"
            className="frame-title"
            onDoubleClick={() => {
              if (isWorkFrame) setEditingTitle(true);
            }}
          >
            {frame.title}
          </button>
        )}
        {isWorkFrame ? (
          <div className="frame-actions">
            <button type="button" onClick={onPickFiles}>
              + 파일
            </button>
            <button type="button" onClick={onDeleteSelectedFile} disabled={!frame.selectedItemId}>
              삭제
            </button>
          </div>
        ) : (
          <span className="auto-badge">자동 기록</span>
        )}
      </div>
      <div className="file-list">
        {frame.items.length === 0 ? (
          <div className="frame-empty">{isWorkFrame ? "파일을 끌어 놓거나 + 파일을 누르세요." : "실행한 파일이 여기에 표시됩니다."}</div>
        ) : (
          frame.items.map((item) => (
            <FileRow
              key={item.id}
              item={item}
              selected={frame.selectedItemId === item.id}
              draggable={isWorkFrame}
              onSelect={() => onSelectFile(item.id)}
              onOpen={() => onOpenFile(item.path)}
            />
          ))
        )}
      </div>
    </section>
  );
}
```

- [ ] **Step 6: Create frame strip component**

Create `src/components/FrameStrip.tsx`:

```tsx
import type { WorkspaceState } from "../domain/workspace";
import { ShortcutFrame } from "./ShortcutFrame";

interface FrameStripProps {
  workspace: WorkspaceState;
  onSelectFrame: (frameId: string) => void;
  onRenameFrame: (frameId: string, title: string) => void;
  onPickFiles: (frameId: string) => void;
  onDeleteSelectedFile: (frameId: string) => void;
  onSelectFile: (frameId: string, itemId: string) => void;
  onOpenFile: (path: string) => void;
}

export function FrameStrip(props: FrameStripProps) {
  return (
    <div className="frame-strip">
      {props.workspace.frames.map((frame, index) => (
        <ShortcutFrame
          key={frame.id}
          frame={frame}
          onSelectFrame={() => props.onSelectFrame(frame.id)}
          onRenameFrame={(title) => props.onRenameFrame(frame.id, title)}
          onPickFiles={() => props.onPickFiles(frame.id)}
          onDeleteSelectedFile={() => props.onDeleteSelectedFile(frame.id)}
          onSelectFile={(itemId) => props.onSelectFile(frame.id, itemId)}
          onOpenFile={props.onOpenFile}
        />
      ))}
    </div>
  );
}
```

- [ ] **Step 7: Wire the app shell**

Replace `src/App.tsx` with:

```tsx
import { useCallback, useEffect, useMemo, useState } from "react";
import { FrameStrip } from "./components/FrameStrip";
import { Toolbar } from "./components/Toolbar";
import {
  addFilesToFrame,
  addWorkFrame,
  createDefaultWorkspace,
  deleteFrame,
  deleteSelectedFile,
  recordExecution,
  renameFrame,
  selectFile,
  type WorkspaceState
} from "./domain/workspace";
import { useAutoSave } from "./hooks/useAutoSave";
import { useNativeFileDrop } from "./hooks/useNativeFileDrop";
import { loadWorkspace, openShortcutPath, pickFiles, saveWorkspace } from "./tauriApi";

export default function App() {
  const [workspace, setWorkspace] = useState<WorkspaceState>(() => createDefaultWorkspace());
  const [loaded, setLoaded] = useState(false);
  const [status, setStatus] = useState("준비 중");

  useEffect(() => {
    void loadWorkspace()
      .then((loadedWorkspace) => {
        setWorkspace(loadedWorkspace);
        setStatus("준비됨");
      })
      .catch((error) => setStatus(String(error)))
      .finally(() => setLoaded(true));
  }, []);

  const save = useCallback(async (value: WorkspaceState) => {
    await saveWorkspace(value);
  }, []);

  useAutoSave(workspace, save, loaded);

  const selectedFrame = useMemo(
    () => workspace.frames.find((frame) => frame.id === workspace.selectedFrameId),
    [workspace]
  );

  async function handlePickFiles(frameId: string) {
    const paths = await pickFiles();
    if (paths.length > 0) {
      setWorkspace((current) => addFilesToFrame(current, frameId, paths));
    }
  }

  const handleDropPaths = useCallback((frameId: string, paths: string[]) => {
    setWorkspace((current) => addFilesToFrame(current, frameId, paths));
  }, []);

  useNativeFileDrop(handleDropPaths);

  async function handleOpenFile(path: string) {
    try {
      await openShortcutPath(path);
      setWorkspace((current) => recordExecution(current, path, new Date().toISOString()));
      setStatus("실행됨");
    } catch (error) {
      setStatus(String(error));
    }
  }

  return (
    <main className="app-shell">
      <Toolbar
        status={status}
        onAddFrame={() => {
          const title = window.prompt("작업문서 프레임 이름", "작업문서");
          if (title) setWorkspace((current) => addWorkFrame(current, title));
        }}
        onDeleteFrame={() => {
          if (selectedFrame?.kind === "work") {
            setWorkspace((current) => deleteFrame(current, selectedFrame.id));
          }
        }}
        canDeleteFrame={selectedFrame?.kind === "work"}
      />
      <FrameStrip
        workspace={workspace}
        onSelectFrame={(frameId) => setWorkspace((current) => ({ ...current, selectedFrameId: frameId }))}
        onRenameFrame={(frameId, title) => setWorkspace((current) => renameFrame(current, frameId, title))}
        onPickFiles={handlePickFiles}
        onDeleteSelectedFile={(frameId) => setWorkspace((current) => deleteSelectedFile(current, frameId))}
        onSelectFile={(frameId, itemId) => setWorkspace((current) => selectFile(current, frameId, itemId))}
        onOpenFile={handleOpenFile}
      />
    </main>
  );
}
```

- [ ] **Step 8: Add main UI styles**

Replace `src/styles.css` with the CSS from Task 1 plus:

```css
.app-shell {
  min-height: 100vh;
  display: grid;
  grid-template-rows: auto 1fr;
  padding: 14px;
  gap: 12px;
}

.toolbar {
  display: flex;
  align-items: center;
  justify-content: space-between;
  gap: 16px;
  min-height: 64px;
  padding: 12px 14px;
  border: 1px solid #d8e0eb;
  background: #f8fafc;
}

.toolbar h1 {
  margin: 0;
  font-size: 18px;
}

.toolbar p {
  margin: 3px 0 0;
  color: #66758a;
  font-size: 12px;
}

.toolbar-actions,
.frame-actions {
  display: flex;
  gap: 8px;
}

button {
  border: 1px solid #cbd5e1;
  background: #ffffff;
  color: #1f2a3d;
  min-height: 32px;
  padding: 0 10px;
  cursor: pointer;
}

button:disabled {
  opacity: 0.45;
  cursor: default;
}

.primary-button {
  background: #2563eb;
  border-color: #2563eb;
  color: white;
}

.ghost-button {
  background: #ffffff;
}

.frame-strip {
  display: flex;
  min-height: 0;
  gap: 10px;
  overflow: hidden;
}

.shortcut-frame {
  min-width: 190px;
  display: flex;
  flex-direction: column;
  border: 1px solid #d8e0eb;
  background: #f8fafc;
}

.shortcut-frame.recent {
  background: #f2f7fb;
}

.frame-header {
  height: 46px;
  flex: 0 0 auto;
  display: flex;
  align-items: center;
  gap: 8px;
  padding: 0 10px;
  border-bottom: 1px solid #d8e0eb;
  background: #e9eef5;
}

.drag-handle {
  color: #7a8aa0;
  font-weight: 700;
  cursor: grab;
  user-select: none;
}

.frame-title {
  border: 0;
  background: transparent;
  padding: 0;
  min-height: 0;
  font-weight: 700;
}

.title-input {
  min-width: 80px;
  width: 160px;
  height: 30px;
  border: 1px solid #93c5fd;
  padding: 0 8px;
}

.auto-badge {
  margin-left: auto;
  color: #53647a;
  font-size: 11px;
  border: 1px solid #cbd5e1;
  background: white;
  padding: 3px 8px;
}

.frame-actions {
  margin-left: auto;
}

.file-list {
  padding: 8px;
  overflow: auto;
  display: grid;
  align-content: start;
  gap: 6px;
}

.frame-empty {
  display: grid;
  place-items: center;
  min-height: 140px;
  color: #738197;
  border: 1px dashed #cbd5e1;
  background: #ffffff;
}

.file-row {
  width: 100%;
  min-height: 42px;
  display: flex;
  align-items: center;
  gap: 8px;
  border: 1px solid #dbe3ee;
  background: #ffffff;
  text-align: left;
}

.file-row.selected {
  border-color: #60a5fa;
  background: #dbeafe;
}

.file-icon {
  width: 22px;
  height: 22px;
  flex: 0 0 auto;
}

.file-text {
  min-width: 0;
  display: grid;
}

.file-name {
  overflow: hidden;
  text-overflow: ellipsis;
  white-space: nowrap;
}

.file-meta {
  color: #66758a;
  font-size: 11px;
}
```

- [ ] **Step 9: Verify build**

Run:

```powershell
npm run build
```

Expected: frontend build completes.

- [ ] **Step 10: Commit**

```powershell
git add src
git commit -m "feat: build shortcut manager UI"
```

## Task 6: Add Frame Resizing And Reordering

**Files:**
- Modify: `src/components/FrameStrip.tsx`
- Modify: `src/domain/workspace.ts`
- Modify: `src/domain/workspace.test.ts`
- Modify: `src/App.tsx`
- Modify: `src/styles.css`

- [ ] **Step 1: Add resize test**

Append to `src/domain/workspace.test.ts`:

```ts
it("keeps frame widths above minimum when resizing adjacent frames", () => {
  let workspace = addWorkFrame(createDefaultWorkspace(), "A");
  workspace = addWorkFrame(workspace, "B");
  const resized = resizeAdjacentFrames(workspace, workspace.frames[0].id, workspace.frames[1].id, 20);
  expect(resized.frames[0].width).toBeGreaterThanOrEqual(18);
  expect(resized.frames[1].width).toBeGreaterThanOrEqual(18);
});
```

- [ ] **Step 2: Add resize operation**

Update the imports in the test to include `resizeAdjacentFrames`.

Append to `src/domain/workspace.ts`:

```ts
const MIN_FRAME_WIDTH = 18;

export function resizeAdjacentFrames(
  state: WorkspaceState,
  leftFrameId: string,
  rightFrameId: string,
  deltaWidth: number
): WorkspaceState {
  const left = state.frames.find((frame) => frame.id === leftFrameId);
  const right = state.frames.find((frame) => frame.id === rightFrameId);
  if (!left || !right) return state;

  const nextLeft = clamp(left.width + deltaWidth, MIN_FRAME_WIDTH, 100);
  const consumedDelta = nextLeft - left.width;
  const nextRight = clamp(right.width - consumedDelta, MIN_FRAME_WIDTH, 100);

  if (nextRight === MIN_FRAME_WIDTH && right.width - consumedDelta < MIN_FRAME_WIDTH) {
    return state;
  }

  return {
    ...state,
    frames: state.frames.map((frame) => {
      if (frame.id === leftFrameId) return { ...frame, width: nextLeft };
      if (frame.id === rightFrameId) return { ...frame, width: nextRight };
      return frame;
    })
  };
}

function clamp(value: number, min: number, max: number): number {
  return Math.min(max, Math.max(min, Math.round(value * 100) / 100));
}
```

- [ ] **Step 3: Run tests**

Run:

```powershell
npm test
```

Expected: all frontend tests pass.

- [ ] **Step 4: Add resize handles to frame strip**

Replace `src/components/FrameStrip.tsx` with:

```tsx
import { useRef } from "react";
import type { WorkspaceState } from "../domain/workspace";
import { ShortcutFrame } from "./ShortcutFrame";

interface FrameStripProps {
  workspace: WorkspaceState;
  onSelectFrame: (frameId: string) => void;
  onRenameFrame: (frameId: string, title: string) => void;
  onPickFiles: (frameId: string) => void;
  onDeleteSelectedFile: (frameId: string) => void;
  onSelectFile: (frameId: string, itemId: string) => void;
  onOpenFile: (path: string) => void;
  onResizePair: (leftFrameId: string, rightFrameId: string, deltaWidth: number) => void;
}

export function FrameStrip(props: FrameStripProps) {
  const stripRef = useRef<HTMLDivElement | null>(null);

  function beginResize(leftFrameId: string, rightFrameId: string, startX: number) {
    const width = stripRef.current?.getBoundingClientRect().width ?? 1;
    let lastX = startX;

    function onMove(event: PointerEvent) {
      const deltaPercent = ((event.clientX - lastX) / width) * 100;
      lastX = event.clientX;
      props.onResizePair(leftFrameId, rightFrameId, deltaPercent);
    }

    function onUp() {
      window.removeEventListener("pointermove", onMove);
      window.removeEventListener("pointerup", onUp);
    }

    window.addEventListener("pointermove", onMove);
    window.addEventListener("pointerup", onUp);
  }

  return (
    <div className="frame-strip" ref={stripRef}>
      {props.workspace.frames.map((frame, index) => (
        <div className="frame-slot" key={frame.id} style={{ flexBasis: `${frame.width}%` }}>
          <ShortcutFrame
            frame={frame}
            onSelectFrame={() => props.onSelectFrame(frame.id)}
            onRenameFrame={(title) => props.onRenameFrame(frame.id, title)}
            onPickFiles={() => props.onPickFiles(frame.id)}
            onDeleteSelectedFile={() => props.onDeleteSelectedFile(frame.id)}
            onSelectFile={(itemId) => props.onSelectFile(frame.id, itemId)}
            onOpenFile={props.onOpenFile}
          />
          {index < props.workspace.frames.length - 1 ? (
            <button
              type="button"
              className="resize-handle"
              aria-label="Resize frames"
              onPointerDown={(event) => beginResize(frame.id, props.workspace.frames[index + 1].id, event.clientX)}
            />
          ) : null}
        </div>
      ))}
    </div>
  );
}
```

- [ ] **Step 5: Wire resize operation**

Update `src/App.tsx` imports to include `resizeAdjacentFrames`, then add this prop to `FrameStrip`:

```tsx
onResizePair={(leftFrameId, rightFrameId, deltaWidth) =>
  setWorkspace((current) => resizeAdjacentFrames(current, leftFrameId, rightFrameId, deltaWidth))
}
```

- [ ] **Step 6: Add resize styles**

Append to `src/styles.css`:

```css
.frame-slot {
  min-width: 190px;
  display: flex;
  gap: 8px;
}

.frame-slot .shortcut-frame {
  flex: 1 1 auto;
}

.resize-handle {
  width: 8px;
  min-width: 8px;
  padding: 0;
  border: 0;
  background: #cbd5e1;
  cursor: col-resize;
}

.resize-handle:hover {
  background: #94a3b8;
}
```

- [ ] **Step 7: Verify build and tests**

Run:

```powershell
npm test
npm run build
```

Expected: both commands pass.

- [ ] **Step 8: Commit**

```powershell
git add src
git commit -m "feat: add frame resizing"
```

## Task 7: Add Desktop Verification And Installer Build

**Files:**
- Modify: `README.md`

- [ ] **Step 1: Create README with run commands**

Create `README.md`:

```md
# File Shortcut Manager

Lightweight Tauri desktop app for organizing file shortcuts in resizable frames.

## Development

```powershell
npm install
npm run tauri:dev
```

## Verification

```powershell
npm test
npm run build
cargo test --manifest-path src-tauri/Cargo.toml
npm run tauri:build
```

The Windows installer is produced by Tauri under `src-tauri/target/release/bundle/nsis`.
```

- [ ] **Step 2: Run full verification**

Run:

```powershell
npm test
npm run build
cargo test --manifest-path src-tauri/Cargo.toml
npm run tauri:build
```

Expected:

- Vitest passes.
- Vite build passes.
- Rust tests pass.
- Tauri creates a Windows NSIS installer.

- [ ] **Step 3: Start dev app for manual check**

Run:

```powershell
npm run tauri:dev
```

Expected: desktop window opens and shows the file shortcut manager.

Manual checks:

- Add a work document frame.
- Rename the frame by double-clicking its title.
- Add files with the file picker.
- Drag files from File Explorer into a work document frame.
- Select and delete a file.
- Double-click a file and confirm it opens.
- Confirm the opened file appears in the frequently used apps frame.
- Resize adjacent frames.
- Restart the app and confirm saved data loads.

- [ ] **Step 4: Commit**

```powershell
git add README.md
git commit -m "docs: add development verification guide"
```

## Self-Review

- Spec coverage: The plan covers Tauri scaffold, default recent frame, work frame creation/deletion, title editing, file picker add, Explorer/Desktop file drops through UI drop handling, selected-file delete, double-click launch, JSON persistence, placeholder icons, frame resizing, and installer output.
- Scope fit: This is one MVP plan. Native Windows file icons, dragging items out to Explorer, advanced context menus, and frequency ranking are intentionally outside the first implementation scope from the spec.
- Placeholder scan: No task relies on an undefined file path or an unspecified command. Each code-changing task includes concrete file content or exact patch content.
