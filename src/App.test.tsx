import { cleanup, render, screen, waitFor } from "@testing-library/react";
import userEvent from "@testing-library/user-event";
import { afterEach, beforeEach, describe, expect, it, vi } from "vitest";
import App from "./App";
import type { WorkspaceState } from "./domain/workspace";

const tauriApiMocks = vi.hoisted(() => ({
  loadWorkspace: vi.fn(),
  saveWorkspace: vi.fn(),
  openShortcutPath: vi.fn(),
  pickFiles: vi.fn(),
}));

vi.mock("./tauriApi", () => tauriApiMocks);

vi.mock("@tauri-apps/api/webview", () => ({
  getCurrentWebview: () => ({
    onDragDropEvent: vi.fn().mockResolvedValue(vi.fn()),
  }),
}));

describe("App", () => {
  let consoleErrorSpy: ReturnType<typeof vi.spyOn>;

  beforeEach(() => {
    consoleErrorSpy = vi.spyOn(console, "error").mockImplementation(() => undefined);
    tauriApiMocks.loadWorkspace.mockResolvedValue(workspaceWithWorkFrame());
    tauriApiMocks.saveWorkspace.mockResolvedValue(undefined);
    tauriApiMocks.openShortcutPath.mockResolvedValue(undefined);
    tauriApiMocks.pickFiles.mockResolvedValue([]);
  });

  afterEach(() => {
    cleanup();
    consoleErrorSpy.mockRestore();
    vi.clearAllMocks();
  });

  it("shows a status message when the file picker fails", async () => {
    tauriApiMocks.pickFiles.mockRejectedValue(new Error("dialog unavailable"));
    const user = userEvent.setup();

    render(<App />);

    await screen.findByText("파일을 추가하거나 여기에 드롭하세요");
    await user.click(screen.getByRole("button", { name: "+ 파일" }));

    await waitFor(() => {
      expect(screen.getByText("파일 선택 실패")).toBeTruthy();
    });
  });
});

function workspaceWithWorkFrame(): WorkspaceState {
  return {
    selectedFrameId: "work-1",
    frames: [
      {
        id: "recent",
        kind: "recent",
        title: "자주 쓰는 앱",
        width: 0.5,
        selectedItemId: null,
        items: [],
      },
      {
        id: "work-1",
        kind: "work",
        title: "작업문서",
        width: 0.5,
        selectedItemId: null,
        items: [],
      },
    ],
  };
}
