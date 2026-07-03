import { invoke } from "@tauri-apps/api/core";
import { open } from "@tauri-apps/plugin-dialog";
import {
  coerceWorkspace,
  createDefaultWorkspace,
  type WorkspaceState,
} from "./domain/workspace";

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
    directory: false,
  });

  if (!selected) {
    return [];
  }

  return Array.isArray(selected) ? selected : [selected];
}
