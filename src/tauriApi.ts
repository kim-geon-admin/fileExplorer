import { invoke } from "@tauri-apps/api/core";
import { open } from "@tauri-apps/plugin-dialog";
import {
  coerceWorkspace,
  createDefaultWorkspace,
  type WorkspaceState,
} from "./domain/workspace";

export async function loadWorkspace(): Promise<WorkspaceState> {
  if (!isTauriRuntime()) {
    return createDefaultWorkspace();
  }

  const value = await invoke<unknown | null>("load_settings");
  return value ? coerceWorkspace(value) : createDefaultWorkspace();
}

export async function saveWorkspace(workspace: WorkspaceState): Promise<void> {
  if (!isTauriRuntime()) {
    return;
  }

  await invoke("save_settings", { settings: workspace });
}

export async function openShortcutPath(path: string): Promise<void> {
  if (!isTauriRuntime()) {
    return;
  }

  await invoke("open_path", { path });
}

export async function openTerminalAtPath(path: string): Promise<void> {
  if (!isTauriRuntime()) {
    return;
  }

  await invoke("open_terminal_at_path", { path });
}

export async function openPowerShellAtPath(path: string): Promise<void> {
  if (!isTauriRuntime()) {
    return;
  }

  await invoke("open_powershell_at_path", { path });
}

export async function openExplorerAtPath(path: string): Promise<void> {
  if (!isTauriRuntime()) {
    return;
  }

  await invoke("open_explorer_at_path", { path });
}

export async function sendToTray(): Promise<void> {
  if (!isTauriRuntime()) {
    return;
  }

  await invoke("send_to_tray");
}

export async function pickFiles(): Promise<string[]> {
  if (!isTauriRuntime()) {
    return [];
  }

  const selected = await open({
    multiple: true,
    directory: false,
  });

  if (!selected) {
    return [];
  }

  return Array.isArray(selected) ? selected : [selected];
}

const isTauriRuntime = () =>
  typeof window !== "undefined" &&
  Boolean((window as Window & { __TAURI_INTERNALS__?: unknown }).__TAURI_INTERNALS__);
