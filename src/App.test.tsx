import {
  cleanup,
  fireEvent,
  render,
  screen,
  waitFor,
  within,
} from "@testing-library/react";
import userEvent from "@testing-library/user-event";
import { afterEach, beforeEach, describe, expect, it, vi } from "vitest";
import App from "./App";
import type { WorkspaceState } from "./domain/workspace";

const tauriApiMocks = vi.hoisted(() => ({
  loadWorkspace: vi.fn(),
  saveWorkspace: vi.fn(),
  openShortcutPath: vi.fn(),
  openTerminalAtPath: vi.fn(),
  openPowerShellAtPath: vi.fn(),
  openExplorerAtPath: vi.fn(),
  pickFiles: vi.fn(),
  sendToTray: vi.fn(),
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
    tauriApiMocks.openTerminalAtPath.mockResolvedValue(undefined);
    tauriApiMocks.openPowerShellAtPath.mockResolvedValue(undefined);
    tauriApiMocks.openExplorerAtPath.mockResolvedValue(undefined);
    tauriApiMocks.pickFiles.mockResolvedValue([]);
    tauriApiMocks.sendToTray.mockResolvedValue(undefined);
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

  it("uses an in-app dialog when creating a new work frame", async () => {
    const promptSpy = vi.spyOn(window, "prompt").mockImplementation(() => {
      throw new Error("window.prompt should not be used");
    });
    const user = userEvent.setup();

    render(<App />);

    await screen.findByText("파일을 추가하거나 여기에 드롭하세요");
    await user.click(screen.getByRole("button", { name: "+ 워크스페이스" }));

    expect(promptSpy).not.toHaveBeenCalled();
    const dialog = screen.getByRole("dialog", { name: "새 워크스페이스" });
    const nameInput = within(dialog).getByLabelText("워크스페이스 이름");

    expect((nameInput as HTMLInputElement).value).toBe("워크스페이스");

    await user.clear(nameInput);
    await user.type(nameInput, "프로젝트");
    await user.click(within(dialog).getByRole("button", { name: "추가" }));

    expect(screen.getByRole("button", { name: "프로젝트" })).toBeTruthy();
  });

  it("asks in the app before deleting the selected workspace", async () => {
    tauriApiMocks.loadWorkspace.mockResolvedValue(workspaceWithTwoWorkFrames());
    const confirmSpy = vi.spyOn(window, "confirm").mockImplementation(() => {
      throw new Error("window.confirm should not be used");
    });
    const user = userEvent.setup();

    render(<App />);

    await screen.findByRole("button", { name: "워크스페이스" });
    await user.click(screen.getByRole("button", { name: "워크스페이스 삭제" }));

    expect(confirmSpy).not.toHaveBeenCalled();
    const firstDialog = screen.getByRole("dialog", { name: "워크스페이스 삭제" });
    expect(firstDialog).toBeTruthy();
    expect(firstDialog.textContent).toContain("워크스페이스 삭제하시겠습니까?");
    expect(screen.getByRole("button", { name: "워크스페이스" })).toBeTruthy();

    await user.click(within(firstDialog).getByRole("button", { name: "취소" }));
    await waitFor(() => {
      expect(screen.queryByRole("dialog", { name: "워크스페이스 삭제" })).toBeNull();
    });
    expect(screen.getByRole("button", { name: "워크스페이스" })).toBeTruthy();

    await user.click(screen.getByRole("button", { name: "워크스페이스 삭제" }));
    const secondDialog = screen.getByRole("dialog", { name: "워크스페이스 삭제" });
    await user.click(within(secondDialog).getByRole("button", { name: "삭제" }));

    await waitFor(() => {
      expect(screen.queryByRole("button", { name: "워크스페이스" })).toBeNull();
    });

    confirmSpy.mockRestore();
  });

  it("sends the app to the tray from the toolbar", async () => {
    const user = userEvent.setup();

    render(<App />);

    await screen.findByText("파일을 추가하거나 여기에 드롭하세요");
    await user.click(screen.getByRole("button", { name: "Tray" }));

    expect(tauriApiMocks.sendToTray).toHaveBeenCalledTimes(1);
  });

  it("shows the recent apps name and allows resizing it with a workspace", async () => {
    render(<App />);

    await screen.findByRole("button", { name: "최근 사용 앱" });

    expect(screen.getByRole("button", { name: "Resize 최근 사용 앱 and 워크스페이스" })).toBeTruthy();
  });

  it("renames a workspace from a double-clicked workspace title", async () => {
    const user = userEvent.setup();

    render(<App />);

    await screen.findByText("파일을 추가하거나 여기에 드롭하세요");
    const activeFrame = await findFrameByTitle("워크스페이스");
    const header = activeFrame.querySelector<HTMLElement>(".shortcut-frame__header");
    if (!header) throw new Error("workspace header missing");
    const setPointerCapture = vi.fn();
    header.setPointerCapture = setPointerCapture;

    await user.dblClick(within(activeFrame).getByRole("button", { name: "워크스페이스" }));

    const titleInput = screen.getByDisplayValue("워크스페이스");
    expect(setPointerCapture).not.toHaveBeenCalled();
    await user.clear(titleInput);
    await user.type(titleInput, "개발 문서{Enter}");

    await waitFor(() => {
      expect(screen.getByRole("button", { name: "개발 문서" })).toBeTruthy();
    });
  });

  it("starts workspace dragging from the default workspace title after pointer movement", async () => {
    tauriApiMocks.loadWorkspace.mockResolvedValue(workspaceWithTwoWorkFrames());

    render(<App />);

    const activeFrame = await findFrameByTitle("워크스페이스");
    const targetFrame = await findFrameByTitle("자료");
    const titleButton = within(activeFrame).getByRole("button", { name: "워크스페이스" });

    targetFrame.getBoundingClientRect = () =>
      ({
        left: 200,
        right: 320,
        top: 0,
        bottom: 200,
        width: 120,
        height: 200,
        x: 200,
        y: 0,
        toJSON: () => ({}),
      }) as DOMRect;
    const restoreElementFromPoint = mockElementFromPoint(targetFrame);

    fireEvent.pointerDown(titleButton, { pointerId: 9, clientX: 24, clientY: 20 });
    fireEvent.pointerMove(window, { pointerId: 9, clientX: 280, clientY: 20 });

    await waitFor(() => {
      expect(frameTitles()).toEqual(["최근 사용 앱", "자료", "워크스페이스"]);
      expect(document.querySelector(".drag-preview--frame")?.textContent).toContain(
        "워크스페이스",
      );
    });

    fireEvent.pointerUp(window, { pointerId: 9, clientX: 280, clientY: 20 });

    restoreElementFromPoint();
  });

  it("does not show frame motion trace until the workspace is dragged", async () => {
    tauriApiMocks.loadWorkspace.mockResolvedValue(workspaceWithTwoWorkFrames());

    render(<App />);

    const activeFrame = await findFrameByTitle("워크스페이스");
    const header = activeFrame.querySelector<HTMLElement>(".shortcut-frame__header");
    if (!header) throw new Error("workspace header missing");

    fireEvent.pointerDown(header, { pointerId: 1, clientX: 24, clientY: 20 });
    expect(activeFrame.classList.contains("shortcut-frame--dragging")).toBe(false);

    fireEvent.pointerUp(window, { pointerId: 1, clientX: 24, clientY: 20 });

    expect(activeFrame.classList.contains("shortcut-frame--drop-echo")).toBe(false);
    expect(activeFrame.querySelector(".shortcut-frame__motion-echo")).toBeNull();
  });

  it("starts frame dragging from the workspace header and leaves a visible trace", async () => {
    tauriApiMocks.loadWorkspace.mockResolvedValue(workspaceWithTwoWorkFrames());

    render(<App />);

    const activeFrame = await findFrameByTitle("워크스페이스");
    const targetFrame = await findFrameByTitle("자료");
    const header = activeFrame.querySelector<HTMLElement>(".shortcut-frame__header");
    if (!header) throw new Error("workspace header missing");

    expect(screen.queryByRole("button", { name: /Move frame/i })).toBeNull();

    targetFrame.getBoundingClientRect = () =>
      ({
        left: 200,
        right: 320,
        top: 0,
        bottom: 200,
        width: 120,
        height: 200,
        x: 200,
        y: 0,
        toJSON: () => ({}),
      }) as DOMRect;
    const restoreElementFromPoint = mockElementFromPoint(targetFrame);

    fireEvent.pointerDown(header, { pointerId: 1, clientX: 24, clientY: 20 });
    expect(activeFrame.classList.contains("shortcut-frame--dragging")).toBe(false);

    fireEvent.pointerMove(window, { pointerId: 1, clientX: 270, clientY: 20 });

    await waitFor(() => {
      expect(frameTitles()).toEqual(["최근 사용 앱", "자료", "워크스페이스"]);
      expect(activeFrame.classList.contains("shortcut-frame--dragging")).toBe(true);
      const preview = document.querySelector(".drag-preview--frame");
      expect(preview).toBeTruthy();
      expect(preview?.textContent).toContain("워크스페이스");
    });

    fireEvent.pointerUp(window, { pointerId: 1, clientX: 270, clientY: 20 });
    await waitFor(() => {
      const movedFrame = findFrameByTitleSync("워크스페이스");
      expect(movedFrame.classList.contains("shortcut-frame--drop-echo")).toBe(true);
      expect(movedFrame.querySelector(".shortcut-frame__motion-echo")).toBeTruthy();
    });

    restoreElementFromPoint();
  });

  it("moves a workspace when dragged from the workspace header", async () => {
    tauriApiMocks.loadWorkspace.mockResolvedValue(workspaceWithTwoWorkFrames());

    render(<App />);

    const activeFrame = await findFrameByTitle("워크스페이스");
    const targetFrame = await findFrameByTitle("자료");
    const header = activeFrame.querySelector<HTMLElement>(".shortcut-frame__header");
    if (!header) throw new Error("workspace header missing");

    targetFrame.getBoundingClientRect = () =>
      ({
        left: 200,
        right: 320,
        top: 0,
        bottom: 200,
        width: 120,
        height: 200,
        x: 200,
        y: 0,
        toJSON: () => ({}),
      }) as DOMRect;
    const restoreElementFromPoint = mockElementFromPoint(targetFrame);

    fireEvent.pointerDown(header, { pointerId: 5, clientX: 24, clientY: 20 });
    fireEvent.pointerMove(window, { pointerId: 5, clientX: 270, clientY: 20 });

    await waitFor(() => {
      expect(frameTitles()).toEqual(["최근 사용 앱", "자료", "워크스페이스"]);
      expect(document.querySelector(".drag-preview--frame")?.textContent).toContain(
        "워크스페이스",
      );
    });

    fireEvent.pointerUp(window, { pointerId: 5, clientX: 270, clientY: 20 });

    restoreElementFromPoint();
  });

  it("moves a workspace when dragged vertically past another workspace", async () => {
    tauriApiMocks.loadWorkspace.mockResolvedValue(workspaceWithTwoWorkFrames());

    render(<App />);

    const activeFrame = await findFrameByTitle("워크스페이스");
    const targetFrame = await findFrameByTitle("자료");
    const header = activeFrame.querySelector<HTMLElement>(".shortcut-frame__header");
    if (!header) throw new Error("workspace header missing");

    expect(frameSlotOrder(activeFrame)).toBe("1");
    expect(frameSlotOrder(targetFrame)).toBe("2");

    targetFrame.getBoundingClientRect = () =>
      ({
        left: 0,
        right: 160,
        top: 120,
        bottom: 240,
        width: 160,
        height: 120,
        x: 0,
        y: 120,
        toJSON: () => ({}),
      }) as DOMRect;
    const restoreElementFromPoint = mockElementFromPoint(targetFrame);

    fireEvent.pointerDown(header, { pointerId: 4, clientX: 24, clientY: 20 });
    fireEvent.pointerMove(window, { pointerId: 4, clientX: 24, clientY: 190 });

    await waitFor(() => {
      expect(frameTitles()).toEqual(["최근 사용 앱", "자료", "워크스페이스"]);
      expect(frameSlotOrder(findFrameByTitleSync("워크스페이스"))).toBe("1002");
      const preview = document.querySelector(".drag-preview--frame");
      expect(preview).toBeTruthy();
      expect(preview?.textContent).toContain("워크스페이스");
    });

    fireEvent.pointerUp(window, { pointerId: 4, clientX: 24, clientY: 190 });

    restoreElementFromPoint();
  });

  it("moves a left-side second-row workspace into the first row when dragged upward", async () => {
    tauriApiMocks.loadWorkspace.mockResolvedValue(workspaceWithSecondRowResizeTargets());

    render(<App />);

    const activeFrame = await findFrameByTitle("아래 왼쪽");
    const targetFrame = await findFrameByTitle("위쪽");
    const header = activeFrame.querySelector<HTMLElement>(".shortcut-frame__header");
    if (!header) throw new Error("workspace header missing");

    targetFrame.getBoundingClientRect = () =>
      ({
        left: 0,
        right: 200,
        top: 0,
        bottom: 100,
        width: 200,
        height: 100,
        x: 0,
        y: 0,
        toJSON: () => ({}),
      }) as DOMRect;
    const restoreElementFromPoint = mockElementFromPoint(targetFrame);

    fireEvent.pointerDown(header, { pointerId: 8, clientX: 24, clientY: 190 });
    fireEvent.pointerMove(window, { pointerId: 8, clientX: 40, clientY: 40 });

    await waitFor(() => {
      expect(frameTitles()).toEqual(["최근 사용 앱", "위쪽", "아래 왼쪽", "아래 오른쪽"]);
      expect(frameSlotOrder(findFrameByTitleSync("아래 왼쪽"))).toBe("2");
    });

    fireEvent.pointerUp(window, { pointerId: 8, clientX: 40, clientY: 40 });

    restoreElementFromPoint();
  });

  it("keeps moving a non-last second-row workspace upward after it becomes the hit-tested element", async () => {
    tauriApiMocks.loadWorkspace.mockResolvedValue(workspaceWithSecondRowResizeTargets());

    render(<App />);

    const activeFrame = await findFrameByTitle("아래 왼쪽");
    const targetFrame = await findFrameByTitle("위쪽");
    const header = activeFrame.querySelector<HTMLElement>(".shortcut-frame__header");
    if (!header) throw new Error("workspace header missing");

    targetFrame.getBoundingClientRect = () =>
      ({
        left: 0,
        right: 200,
        top: 0,
        bottom: 100,
        width: 200,
        height: 100,
        x: 0,
        y: 0,
        toJSON: () => ({}),
      }) as DOMRect;
    const restoreElementFromPoint = mockElementFromPointSequence([activeFrame, targetFrame]);

    fireEvent.pointerDown(header, { pointerId: 10, clientX: 24, clientY: 190 });
    fireEvent.pointerMove(window, { pointerId: 10, clientX: 40, clientY: 40 });
    fireEvent.pointerMove(window, { pointerId: 10, clientX: 40, clientY: 40 });

    await waitFor(() => {
      expect(frameTitles()).toEqual(["최근 사용 앱", "위쪽", "아래 왼쪽", "아래 오른쪽"]);
      expect(frameSlotOrder(findFrameByTitleSync("아래 왼쪽"))).toBe("2");
    });

    fireEvent.pointerUp(window, { pointerId: 10, clientX: 40, clientY: 40 });

    restoreElementFromPoint();
  });

  it("moves a left-side second-row workspace into the first row instead of the second-row end when dragged diagonally upward", async () => {
    tauriApiMocks.loadWorkspace.mockResolvedValue(workspaceWithSecondRowResizeTargets());

    render(<App />);

    const activeFrame = await findFrameByTitle("아래 왼쪽");
    const bottomRightFrame = await findFrameByTitle("아래 오른쪽");
    const header = activeFrame.querySelector<HTMLElement>(".shortcut-frame__header");
    if (!header) throw new Error("workspace header missing");

    bottomRightFrame.getBoundingClientRect = () =>
      ({
        left: 200,
        right: 360,
        top: 120,
        bottom: 240,
        width: 160,
        height: 120,
        x: 200,
        y: 120,
        toJSON: () => ({}),
      }) as DOMRect;
    const restoreElementFromPoint = mockElementFromPoint(bottomRightFrame);

    fireEvent.pointerDown(header, { pointerId: 12, clientX: 24, clientY: 190 });
    fireEvent.pointerMove(window, { pointerId: 12, clientX: 330, clientY: 70 });

    await waitFor(() => {
      expect(frameTitles()).toEqual(["최근 사용 앱", "위쪽", "아래 왼쪽", "아래 오른쪽"]);
      expect(Number(frameSlotOrder(findFrameByTitleSync("아래 왼쪽")))).toBeLessThan(1000);
      expect(frameSlotOrder(findFrameByTitleSync("아래 오른쪽"))).toBe("1003");
    });

    fireEvent.pointerUp(window, { pointerId: 12, clientX: 330, clientY: 70 });

    restoreElementFromPoint();
  });

  it("shows a resize handle between visual neighbors in the second workspace row", async () => {
    tauriApiMocks.loadWorkspace.mockResolvedValue(workspaceWithSecondRowResizeTargets());

    render(<App />);

    await screen.findByRole("button", { name: "아래 왼쪽" });

    const resizeHandle = screen.getByRole("button", {
      name: "Resize 아래 왼쪽 and 아래 오른쪽",
    });
    expect(resizeHandle).toBeTruthy();
    expect(
      resizeHandle.closest(".frame-strip__slot")?.classList.contains(
        "frame-strip__slot--with-resize",
      ),
    ).toBe(true);
  });

  it("sets the visual row count so workspace rows fit inside the app window", async () => {
    tauriApiMocks.loadWorkspace.mockResolvedValue(workspaceWithSecondRowResizeTargets());

    render(<App />);

    const strip = await screen.findByLabelText("Shortcut frames");

    expect(strip.getAttribute("style") ?? "").toContain("--frame-row-count: 2");
  });

  it("keeps the resize boundary at the pointer release position", async () => {
    tauriApiMocks.loadWorkspace.mockResolvedValue(workspaceWithSecondRowResizeTargets());

    render(<App />);

    const strip = await screen.findByLabelText("Shortcut frames");
    strip.getBoundingClientRect = () =>
      ({
        left: 0,
        right: 1000,
        top: 0,
        bottom: 500,
        width: 1000,
        height: 500,
        x: 0,
        y: 0,
        toJSON: () => ({}),
      }) as DOMRect;

    await screen.findByRole("button", { name: "위쪽" });
    const recentFrame = findFrameByTitleSync("최근 사용 앱");
    const topFrame = findFrameByTitleSync("위쪽");
    const resizeHandle = screen.getByRole("button", {
      name: "Resize 최근 사용 앱 and 위쪽",
    });

    expect(frameSlotFlexBasis(recentFrame)).toBeCloseTo(50, 2);
    expect(frameSlotFlexBasis(topFrame)).toBeCloseTo(50, 2);

    fireEvent.pointerDown(resizeHandle, { pointerId: 20, clientX: 400, clientY: 120 });
    fireEvent.pointerMove(window, { pointerId: 20, clientX: 460, clientY: 120 });
    fireEvent.pointerUp(window, { pointerId: 20, clientX: 460, clientY: 120 });

    await waitFor(() => {
      expect(frameSlotFlexBasis(findFrameByTitleSync("최근 사용 앱"))).toBeCloseTo(56, 2);
      expect(frameSlotFlexBasis(findFrameByTitleSync("위쪽"))).toBeCloseTo(44, 2);
    });
  });

  it("does not show file motion trace until the file is dragged", async () => {
    tauriApiMocks.loadWorkspace.mockResolvedValue(workspaceWithThreeFiles());

    render(<App />);

    const alphaMain = (await screen.findByText("Alpha.exe")).closest<HTMLElement>(
      "[data-file-id]",
    );
    if (!alphaMain) throw new Error("Alpha file row missing");

    fireEvent.pointerDown(alphaMain, { pointerId: 2, clientX: 24, clientY: 24 });
    expect(alphaMain.classList.contains("file-row--dragging")).toBe(false);

    fireEvent.pointerUp(window, { pointerId: 2, clientX: 24, clientY: 24 });

    expect(alphaMain.classList.contains("file-row--drop-echo")).toBe(false);
    expect(alphaMain.querySelector(".file-row__motion-echo")).toBeNull();
  });

  it("selects a file as soon as a work frame file row is pressed", async () => {
    tauriApiMocks.loadWorkspace.mockResolvedValue(workspaceWithThreeFiles());

    render(<App />);

    const alphaRow = (await screen.findByText("Alpha.exe")).closest<HTMLElement>(
      "[data-file-id]",
    );
    if (!alphaRow) throw new Error("Alpha file row missing");

    fireEvent.pointerDown(alphaRow, { pointerId: 11, button: 0, clientX: 24, clientY: 24 });

    await waitFor(() => {
      expect(alphaRow.classList.contains("file-row--selected")).toBe(true);
      expect((screen.getByRole("button", { name: "삭제" }) as HTMLButtonElement).disabled).toBe(
        false,
      );
    });
  });

  it("opens a file on double-click when the file body is not dragged", async () => {
    tauriApiMocks.loadWorkspace.mockResolvedValue(workspaceWithThreeFiles());
    const user = userEvent.setup();

    render(<App />);

    const alphaMain = (await screen.findByText("Alpha.exe")).closest<HTMLElement>(
      ".file-row__main",
    );
    if (!alphaMain) throw new Error("Alpha file body missing");

    fireEvent.pointerDown(alphaMain, { pointerId: 6, clientX: 24, clientY: 24 });
    fireEvent.pointerUp(window, { pointerId: 6, clientX: 24, clientY: 24 });
    await user.dblClick(alphaMain);

    expect(tauriApiMocks.openShortcutPath).toHaveBeenCalledWith("C:\\Apps\\Alpha.exe");
  });

  it("opens a file when the whole file row is double-clicked", async () => {
    tauriApiMocks.loadWorkspace.mockResolvedValue(workspaceWithThreeFiles());
    const user = userEvent.setup();

    render(<App />);

    await screen.findByText("Alpha.exe");
    await user.dblClick(fileRowByName("Alpha.exe"));

    expect(tauriApiMocks.openShortcutPath).toHaveBeenCalledWith("C:\\Apps\\Alpha.exe");
  });

  it("opens the selected file when Enter is pressed", async () => {
    tauriApiMocks.loadWorkspace.mockResolvedValue(workspaceWithThreeFiles());
    const user = userEvent.setup();

    render(<App />);

    await user.click(await screen.findByText("Alpha.exe"));
    fireEvent.keyDown(window, { key: "Enter" });

    expect(tauriApiMocks.openShortcutPath).toHaveBeenCalledWith("C:\\Apps\\Alpha.exe");
  });

  it("copies the selected file name with Ctrl+C", async () => {
    tauriApiMocks.loadWorkspace.mockResolvedValue(workspaceWithThreeFiles());
    const user = userEvent.setup();
    const writeText = vi.fn().mockResolvedValue(undefined);
    Object.defineProperty(navigator, "clipboard", {
      configurable: true,
      value: { writeText },
    });

    render(<App />);

    await user.click(await screen.findByText("Alpha.exe"));
    fireEvent.keyDown(window, { key: "c", ctrlKey: true });

    await waitFor(() => {
      expect(writeText).toHaveBeenCalledWith("Alpha.exe");
    });
  });

  it("opens terminal, explorer, and path copy actions from the file context menu", async () => {
    tauriApiMocks.loadWorkspace.mockResolvedValue(workspaceWithThreeFiles());
    const user = userEvent.setup();
    const writeText = vi.fn().mockResolvedValue(undefined);
    Object.defineProperty(navigator, "clipboard", {
      configurable: true,
      value: { writeText },
    });

    render(<App />);

    await screen.findByText("Alpha.exe");
    fireEvent.contextMenu(fileRowByName("Alpha.exe"), { clientX: 120, clientY: 80 });

    expect(screen.getByRole("menu")).toBeTruthy();
    expect(screen.queryByRole("menuitem", { name: "PowerShell 열기" })).toBeNull();
    await user.click(screen.getByRole("menuitem", { name: "Terminal" }));

    expect(tauriApiMocks.openTerminalAtPath).toHaveBeenCalledWith("C:\\Apps\\Alpha.exe");

    fireEvent.contextMenu(fileRowByName("Alpha.exe"), { clientX: 120, clientY: 80 });
    await user.click(screen.getByRole("menuitem", { name: "탐색기" }));

    expect(tauriApiMocks.openExplorerAtPath).toHaveBeenCalledWith("C:\\Apps\\Alpha.exe");

    fireEvent.contextMenu(fileRowByName("Alpha.exe"), { clientX: 120, clientY: 80 });
    await user.click(screen.getByRole("menuitem", { name: "Copy Path" }));

    expect(writeText).toHaveBeenCalledWith("C:\\Apps\\Alpha.exe");
    expect(tauriApiMocks.openPowerShellAtPath).not.toHaveBeenCalled();
  });

  it("moves a file over another file by dragging the file body and leaves a visible trace", async () => {
    tauriApiMocks.loadWorkspace.mockResolvedValue(workspaceWithThreeFiles());

    render(<App />);

    const frame = await findFrameByTitle("워크스페이스");
    expect(screen.queryByRole("button", { name: "Move file Alpha.exe" })).toBeNull();
    const alphaMain = screen.getByText("Alpha.exe").closest<HTMLElement>(".file-row__main");
    if (!alphaMain) throw new Error("Alpha file body missing");
    const gammaRow = fileRowByName("Gamma.exe");
    gammaRow.getBoundingClientRect = () =>
      ({
        left: 0,
        right: 300,
        top: 100,
        bottom: 148,
        width: 300,
        height: 48,
        x: 0,
        y: 100,
        toJSON: () => ({}),
      }) as DOMRect;
    const restoreElementFromPoint = mockElementFromPoint(gammaRow);

    fireEvent.pointerDown(alphaMain, { pointerId: 2, clientX: 24, clientY: 24 });
    expect(fileRowByName("Alpha.exe").classList.contains("file-row--dragging")).toBe(false);

    fireEvent.pointerMove(window, { pointerId: 2, clientX: 24, clientY: 130 });

    await waitFor(() => {
      expect(fileNamesInFrame(frame)).toEqual(["Beta.exe", "Gamma.exe", "Alpha.exe"]);
      expect(fileRowByName("Alpha.exe").classList.contains("file-row--dragging")).toBe(true);
      const preview = document.querySelector(".drag-preview--file");
      expect(preview).toBeTruthy();
      expect(preview?.textContent).toContain("Alpha.exe");
    });

    fireEvent.pointerUp(window, { pointerId: 2, clientX: 24, clientY: 130 });

    await waitFor(() => {
      const movedRow = fileRowByName("Alpha.exe");
      expect(movedRow.classList.contains("file-row--drop-echo")).toBe(true);
      expect(movedRow.querySelector(".file-row__motion-echo")).toBeTruthy();
    });

    restoreElementFromPoint();
  });

  it("scrolls the workspace body when a dragged file reaches the vertical edges", async () => {
    tauriApiMocks.loadWorkspace.mockResolvedValue(workspaceWithThreeFiles());

    render(<App />);

    const frame = await findFrameByTitle("워크스페이스");
    const body = frame.querySelector<HTMLElement>(".shortcut-frame__body");
    if (!body) throw new Error("workspace body missing");
    Object.defineProperty(body, "clientHeight", { configurable: true, value: 100 });
    Object.defineProperty(body, "scrollHeight", { configurable: true, value: 500 });
    Object.defineProperty(body, "scrollTop", { configurable: true, writable: true, value: 40 });
    body.getBoundingClientRect = () =>
      ({
        left: 0,
        right: 300,
        top: 100,
        bottom: 200,
        width: 300,
        height: 100,
        x: 0,
        y: 100,
        toJSON: () => ({}),
      }) as DOMRect;

    const alphaMain = screen.getByText("Alpha.exe").closest<HTMLElement>(".file-row__main");
    if (!alphaMain) throw new Error("Alpha file body missing");
    const restoreElementFromPoint = mockElementFromPoint(body);

    fireEvent.pointerDown(alphaMain, { pointerId: 7, clientX: 24, clientY: 120 });
    fireEvent.pointerMove(window, { pointerId: 7, clientX: 24, clientY: 192 });

    await waitFor(() => {
      expect(body.scrollTop).toBeGreaterThan(40);
    });
    const scrolledDownTo = body.scrollTop;

    fireEvent.pointerMove(window, { pointerId: 7, clientX: 24, clientY: 104 });

    await waitFor(() => {
      expect(body.scrollTop).toBeLessThan(scrolledDownTo);
    });

    fireEvent.pointerUp(window, { pointerId: 7, clientX: 24, clientY: 104 });
    restoreElementFromPoint();
  });

  it("moves a dragged file into another workspace", async () => {
    tauriApiMocks.loadWorkspace.mockResolvedValue(workspaceWithFilesInTwoWorkFrames());

    render(<App />);

    const sourceFrame = await findFrameByTitle("워크스페이스");
    const targetFrame = await findFrameByTitle("자료");
    const alphaMain = within(sourceFrame).getByText("Alpha.exe").closest<HTMLElement>(".file-row__main");
    if (!alphaMain) throw new Error("Alpha file body missing");
    const restoreElementFromPoint = mockElementFromPoint(targetFrame);

    fireEvent.pointerDown(alphaMain, {
      pointerId: 3,
      clientX: 24,
      clientY: 120,
    });
    fireEvent.pointerMove(window, { pointerId: 3, clientX: 260, clientY: 120 });
    fireEvent.pointerUp(window, { pointerId: 3, clientX: 260, clientY: 120 });

    await waitFor(() => {
      expect(within(sourceFrame).queryByText("Alpha.exe")).toBeNull();
      expect(within(targetFrame).getByText("Beta.exe")).toBeTruthy();
      expect(within(targetFrame).getByText("Alpha.exe")).toBeTruthy();
      expect(fileRowByName("Alpha.exe").classList.contains("file-row--drop-echo")).toBe(
        true,
      );
    });

    restoreElementFromPoint();
  });
});

function workspaceWithWorkFrame(): WorkspaceState {
  return {
    selectedFrameId: "work-1",
    frames: [
      {
        id: "recent",
        kind: "recent",
        title: "최근 앱",
        width: 0.5,
        selectedItemId: null,
        items: [],
      },
      {
        id: "work-1",
        kind: "work",
        title: "워크스페이스",
        width: 0.5,
        selectedItemId: null,
        items: [],
      },
    ],
  };
}

function workspaceWithTwoWorkFrames(): WorkspaceState {
  return {
    selectedFrameId: "work-1",
    frames: [
      {
        id: "recent",
        kind: "recent",
        title: "최근 앱",
        width: 1 / 3,
        selectedItemId: null,
        items: [],
      },
      {
        id: "work-1",
        kind: "work",
        title: "워크스페이스",
        width: 1 / 3,
        selectedItemId: null,
        items: [],
      },
      {
        id: "work-2",
        kind: "work",
        title: "자료",
        width: 1 / 3,
        selectedItemId: null,
        items: [],
      },
    ],
  };
}

function workspaceWithFilesInTwoWorkFrames(): WorkspaceState {
  return {
    selectedFrameId: "work-1",
    frames: [
      {
        id: "recent",
        kind: "recent",
        title: "최근 앱",
        width: 1 / 3,
        selectedItemId: null,
        items: [],
      },
      {
        id: "work-1",
        kind: "work",
        title: "워크스페이스",
        width: 1 / 3,
        selectedItemId: "item-alpha",
        items: [
          {
            id: "item-alpha",
            displayName: "Alpha.exe",
            path: "C:\\Apps\\Alpha.exe",
            iconColor: "#64748b",
            lastExecutedAt: null,
            executionCount: 0,
          },
        ],
      },
      {
        id: "work-2",
        kind: "work",
        title: "자료",
        width: 1 / 3,
        selectedItemId: null,
        items: [
          {
            id: "item-beta",
            displayName: "Beta.exe",
            path: "C:\\Apps\\Beta.exe",
            iconColor: "#64748b",
            lastExecutedAt: null,
            executionCount: 0,
          },
        ],
      },
    ],
  };
}

function workspaceWithSecondRowResizeTargets(): WorkspaceState {
  return {
    selectedFrameId: "bottom-left",
    frames: [
      {
        id: "recent",
        kind: "recent",
        title: "최근 앱",
        width: 0.25,
        selectedItemId: null,
        items: [],
      },
      {
        id: "bottom-left",
        kind: "work",
        title: "아래 왼쪽",
        width: 0.35,
        layoutRow: 1,
        selectedItemId: null,
        items: [],
      },
      {
        id: "top",
        kind: "work",
        title: "위쪽",
        width: 0.25,
        selectedItemId: null,
        items: [],
      },
      {
        id: "bottom-right",
        kind: "work",
        title: "아래 오른쪽",
        width: 0.65,
        layoutRow: 1,
        selectedItemId: null,
        items: [],
      },
    ],
  };
}

function workspaceWithThreeFiles(): WorkspaceState {
  return {
    selectedFrameId: "work-1",
    frames: [
      {
        id: "recent",
        kind: "recent",
        title: "최근 앱",
        width: 0.5,
        selectedItemId: null,
        items: [],
      },
      {
        id: "work-1",
        kind: "work",
        title: "워크스페이스",
        width: 0.5,
        selectedItemId: null,
        items: [
          shortcutItem("item-alpha", "Alpha.exe"),
          shortcutItem("item-beta", "Beta.exe"),
          shortcutItem("item-gamma", "Gamma.exe"),
        ],
      },
    ],
  };
}

function shortcutItem(id: string, displayName: string) {
  return {
    id,
    displayName,
    path: `C:\\Apps\\${displayName}`,
    iconColor: "#64748b",
    lastExecutedAt: null,
    executionCount: 0,
  };
}

async function findFrameByTitle(title: string) {
  const titleElement = await screen.findByRole("button", { name: title });
  const frame = titleElement.closest<HTMLElement>("[data-frame-id]");
  if (!frame) throw new Error(`frame "${title}" missing`);
  return frame;
}

function findFrameByTitleSync(title: string) {
  const titleElement = screen.getByRole("button", { name: title });
  const frame = titleElement.closest<HTMLElement>("[data-frame-id]");
  if (!frame) throw new Error(`frame "${title}" missing`);
  return frame;
}

function frameTitles() {
  return Array.from(document.querySelectorAll(".shortcut-frame__title")).map((element) =>
    element.textContent?.trim(),
  );
}

function frameSlotOrder(frame: HTMLElement) {
  const slot = frame.closest<HTMLElement>(".frame-strip__slot");
  if (!slot) throw new Error("frame slot missing");
  return slot.style.order;
}

function frameSlotFlexBasis(frame: HTMLElement) {
  const slot = frame.closest<HTMLElement>(".frame-strip__slot");
  if (!slot) throw new Error("frame slot missing");
  return Number.parseFloat(slot.style.flexBasis);
}

function fileRowByName(displayName: string) {
  const name = Array.from(document.querySelectorAll<HTMLElement>(".file-row__name")).find(
    (element) => element.textContent?.trim() === displayName,
  );
  const row = name?.closest<HTMLElement>("[data-file-id]");
  if (!row) throw new Error(`file row "${displayName}" missing`);
  return row;
}

function fileNamesInFrame(frame: HTMLElement) {
  return Array.from(frame.querySelectorAll(".file-row__name")).map((element) =>
    element.textContent?.trim(),
  );
}

function mockElementFromPoint(element: Element) {
  const originalElementFromPoint = document.elementFromPoint;

  Object.defineProperty(document, "elementFromPoint", {
    configurable: true,
    value: vi.fn(() => element),
  });

  return () => {
    if (originalElementFromPoint) {
      Object.defineProperty(document, "elementFromPoint", {
        configurable: true,
        value: originalElementFromPoint,
      });
      return;
    }

    Reflect.deleteProperty(document, "elementFromPoint");
  };
}

function mockElementFromPointSequence(elements: Element[]) {
  const originalElementFromPoint = document.elementFromPoint;
  let index = 0;

  Object.defineProperty(document, "elementFromPoint", {
    configurable: true,
    value: vi.fn(() => elements[Math.min(index++, elements.length - 1)]),
  });

  return () => {
    if (originalElementFromPoint) {
      Object.defineProperty(document, "elementFromPoint", {
        configurable: true,
        value: originalElementFromPoint,
      });
      return;
    }

    Reflect.deleteProperty(document, "elementFromPoint");
  };
}
