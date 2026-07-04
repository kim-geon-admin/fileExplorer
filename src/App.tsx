import { useCallback, useEffect, useMemo, useRef, useState, type FormEvent } from "react";
import { FrameStrip } from "./components/FrameStrip";
import { Toolbar } from "./components/Toolbar";
import {
  addFilesToFrame,
  addWorkFrame,
  coerceWorkspace,
  createDefaultWorkspace,
  deleteFrame,
  deleteSelectedFile,
  moveFileWithinFrame,
  moveFileToFrame,
  moveFrame,
  recordExecution,
  renameFrame,
  resizeAdjacentFrames,
  selectFile,
  setFrameLayoutRow,
  type ShortcutItem,
  type WorkspaceState,
} from "./domain/workspace";
import { useAutoSave } from "./hooks/useAutoSave";
import { useNativeFileDrop } from "./hooks/useNativeFileDrop";
import {
  loadWorkspace,
  openExplorerAtPath,
  openShortcutPath,
  openTerminalAtPath,
  pickFiles,
  saveWorkspace,
  sendToTray,
} from "./tauriApi";

const DEFAULT_WORK_FRAME_TITLE = "워크스페이스";

type FileContextMenuState = {
  item: ShortcutItem;
  x: number;
  y: number;
} | null;

export default function App() {
  const [workspace, setWorkspace] = useState<WorkspaceState>(() => createDefaultWorkspace());
  const [isLoaded, setIsLoaded] = useState(false);
  const [status, setStatus] = useState("작업공간 불러오는 중");
  const [fileContextMenu, setFileContextMenu] = useState<FileContextMenuState>(null);
  const [isAddFrameDialogOpen, setIsAddFrameDialogOpen] = useState(false);
  const [newFrameTitle, setNewFrameTitle] = useState(DEFAULT_WORK_FRAME_TITLE);
  const [isDeleteFrameDialogOpen, setIsDeleteFrameDialogOpen] = useState(false);
  const latestWorkspace = useRef(workspace);

  useEffect(() => {
    let isActive = true;

    loadWorkspace()
      .then((loadedWorkspace) => {
        if (!isActive) return;
        setWorkspace(coerceWorkspace(loadedWorkspace));
        setStatus("준비됨");
      })
      .catch((error) => {
        console.error("Failed to load workspace", error);
        if (!isActive) return;
        setWorkspace(createDefaultWorkspace());
        setStatus("저장된 작업공간을 불러오지 못했습니다");
      })
      .finally(() => {
        if (isActive) {
          setIsLoaded(true);
        }
      });

    return () => {
      isActive = false;
    };
  }, []);

  useEffect(() => {
    latestWorkspace.current = workspace;
  }, [workspace]);

  const saveCurrentWorkspace = useCallback(async (nextWorkspace: WorkspaceState) => {
    try {
      setStatus("저장 중");
      await saveWorkspace(nextWorkspace);
      if (latestWorkspace.current === nextWorkspace) {
        setStatus(`저장됨 ${formatStatusTime(new Date())}`);
      }
    } catch (error) {
      console.error("Failed to save workspace", error);
      if (latestWorkspace.current === nextWorkspace) {
        setStatus("저장 실패");
      }
    }
  }, []);

  useAutoSave(workspace, saveCurrentWorkspace, isLoaded);

  const selectedFrame = useMemo(
    () => workspace.frames.find((frame) => frame.id === workspace.selectedFrameId),
    [workspace.frames, workspace.selectedFrameId],
  );
  const selectedFile = useMemo(() => findSelectedFile(workspace), [workspace]);
  const canDeleteSelectedFrame = selectedFrame?.kind === "work";

  const copySelectedFileName = useCallback(async (item: ShortcutItem) => {
    try {
      if (!navigator.clipboard?.writeText) {
        throw new Error("Clipboard is unavailable.");
      }

      await navigator.clipboard.writeText(item.displayName);
      setStatus(`파일명 복사됨: ${item.displayName}`);
    } catch (error) {
      console.error("Failed to copy file name", error);
      setStatus("파일명 복사 실패");
    }
  }, []);

  useEffect(() => {
    const handleKeyDown = (event: globalThis.KeyboardEvent) => {
      if (!selectedFile || !isCopyShortcut(event) || isEditableTarget(event.target)) {
        return;
      }

      event.preventDefault();
      void copySelectedFileName(selectedFile);
    };

    window.addEventListener("keydown", handleKeyDown);

    return () => {
      window.removeEventListener("keydown", handleKeyDown);
    };
  }, [copySelectedFileName, selectedFile]);

  useEffect(() => {
    if (!fileContextMenu) {
      return;
    }

    const closeMenu = () => setFileContextMenu(null);
    const handleKeyDown = (event: globalThis.KeyboardEvent) => {
      if (event.key === "Escape") {
        closeMenu();
      }
    };

    window.addEventListener("click", closeMenu);
    window.addEventListener("keydown", handleKeyDown);

    return () => {
      window.removeEventListener("click", closeMenu);
      window.removeEventListener("keydown", handleKeyDown);
    };
  }, [fileContextMenu]);

  const selectFrame = useCallback((frameId: string) => {
    setWorkspace((current) => ({ ...current, selectedFrameId: frameId }));
  }, []);

  const handleAddFrame = useCallback(() => {
    setNewFrameTitle(DEFAULT_WORK_FRAME_TITLE);
    setIsAddFrameDialogOpen(true);
  }, []);

  const confirmAddFrame = useCallback((event: FormEvent<HTMLFormElement>) => {
    event.preventDefault();
    setWorkspace((current) => addWorkFrame(current, newFrameTitle));
    setIsAddFrameDialogOpen(false);
    setStatus("워크스페이스 추가됨");
  }, [newFrameTitle]);

  const cancelAddFrame = useCallback(() => {
    setIsAddFrameDialogOpen(false);
  }, []);

  const handleDeleteFrame = useCallback(() => {
    setIsDeleteFrameDialogOpen(true);
  }, []);

  const confirmDeleteFrame = useCallback(() => {
    setWorkspace((current) => deleteFrame(current, current.selectedFrameId));
    setIsDeleteFrameDialogOpen(false);
    setStatus("워크스페이스 삭제됨");
  }, []);

  const cancelDeleteFrame = useCallback(() => {
    setIsDeleteFrameDialogOpen(false);
  }, []);

  const handleSendToTray = useCallback(async () => {
    try {
      await sendToTray();
      setStatus("Tray로 이동됨");
    } catch (error) {
      console.error("Failed to send app to tray", error);
      setStatus("Tray 이동 실패");
    }
  }, []);

  const handleRenameFrame = useCallback((frameId: string, title: string) => {
    setWorkspace((current) => renameFrame(current, frameId, title));
    setStatus("프레임 이름 변경됨");
  }, []);

  const handleAddFiles = useCallback(async (frameId: string) => {
    let paths: string[];
    try {
      paths = await pickFiles();
    } catch (error) {
      console.error("Failed to pick files", error);
      setStatus("파일 선택 실패");
      return;
    }

    if (paths.length === 0) return;
    setWorkspace((current) => addFilesToFrame(current, frameId, paths));
    setStatus(`${paths.length}개 파일 추가됨`);
  }, []);

  const handleDeleteSelectedFile = useCallback((frameId: string) => {
    setWorkspace((current) => deleteSelectedFile(current, frameId));
    setStatus("파일 삭제됨");
  }, []);

  const handleSelectFile = useCallback((frameId: string, itemId: string) => {
    setWorkspace((current) => selectFile(current, frameId, itemId));
  }, []);

  const handleFileContextMenu = useCallback(
    (frameId: string, item: ShortcutItem, x: number, y: number) => {
      setWorkspace((current) => selectFile(current, frameId, item.id));
      setFileContextMenu({ item, x, y });
    },
    [],
  );

  const handleMoveFrame = useCallback((activeFrameId: string, overFrameId: string) => {
    setWorkspace((current) => moveFrame(current, activeFrameId, overFrameId));
    setStatus("프레임 순서가 변경되었습니다");
  }, []);

  const handleSetFrameLayoutRow = useCallback((frameId: string, layoutRow: number) => {
    setWorkspace((current) => setFrameLayoutRow(current, frameId, layoutRow));
  }, []);

  const handleMoveFileWithinFrame = useCallback(
    (frameId: string, activeItemId: string, overItemId: string) => {
      setWorkspace((current) => moveFileWithinFrame(current, frameId, activeItemId, overItemId));
      setStatus("파일 순서가 변경되었습니다");
    },
    [],
  );

  const handleMoveFileToFrame = useCallback(
    (sourceFrameId: string, itemId: string, targetFrameId: string) => {
      setWorkspace((current) => {
        const next = moveFileToFrame(current, sourceFrameId, itemId, targetFrameId);
        if (next !== current) {
          setStatus("파일이 워크스페이스로 이동되었습니다");
        }
        return next;
      });
    },
    [],
  );

  const handleResizePair = useCallback(
    (leftFrameId: string, rightFrameId: string, deltaRatio: number) => {
      setWorkspace((current) =>
        resizeAdjacentFrames(current, leftFrameId, rightFrameId, deltaRatio),
      );
    },
    [],
  );

  const handleOpenFile = useCallback(async (path: string) => {
    try {
      await openShortcutPath(path);
      const executedAt = new Date().toISOString();
      setWorkspace((current) => recordExecution(current, path, executedAt));
      setStatus(`열림 ${formatStatusTime(new Date(executedAt))}`);
    } catch (error) {
      console.error("Failed to open shortcut path", error);
      setStatus("파일 열기 실패");
    }
  }, []);

  useEffect(() => {
    const handleKeyDown = (event: globalThis.KeyboardEvent) => {
      if (!selectedFile || event.key !== "Enter" || isEditableTarget(event.target)) {
        return;
      }

      event.preventDefault();
      void handleOpenFile(selectedFile.path);
    };

    window.addEventListener("keydown", handleKeyDown);

    return () => {
      window.removeEventListener("keydown", handleKeyDown);
    };
  }, [handleOpenFile, selectedFile]);

  const handleOpenTerminal = useCallback(async (item: ShortcutItem) => {
    setFileContextMenu(null);
    try {
      await openTerminalAtPath(item.path);
      setStatus("Terminal 열기 요청됨");
    } catch (error) {
      console.error("Failed to open terminal", error);
      setStatus("Terminal 열기 실패");
    }
  }, []);

  const handleOpenExplorer = useCallback(async (item: ShortcutItem) => {
    setFileContextMenu(null);
    try {
      await openExplorerAtPath(item.path);
      setStatus("탐색기 열기 요청됨");
    } catch (error) {
      console.error("Failed to open explorer", error);
      setStatus("탐색기 열기 실패");
    }
  }, []);

  const handleCopyPath = useCallback(async (item: ShortcutItem) => {
    setFileContextMenu(null);
    try {
      if (!navigator.clipboard?.writeText) {
        throw new Error("Clipboard is unavailable.");
      }

      await navigator.clipboard.writeText(item.path);
      setStatus(`path 복사됨: ${item.path}`);
    } catch (error) {
      console.error("Failed to copy path", error);
      setStatus("path 복사 실패");
    }
  }, []);

  const handleDropPaths = useCallback((frameId: string, paths: string[]) => {
    setWorkspace((current) => {
      const targetFrame = current.frames.find((frame) => frame.id === frameId);
      if (targetFrame?.kind !== "work") {
        setStatus("워크스페이스에만 파일을 드롭할 수 있습니다");
        return current;
      }

      const next = addFilesToFrame(current, frameId, paths);
      const updatedFrame = next.frames.find((frame) => frame.id === frameId);
      const addedCount = Math.max(
        0,
        (updatedFrame?.items.length ?? 0) - targetFrame.items.length,
      );

      setStatus(
        addedCount > 0 ? `${addedCount}개 파일 드롭됨` : "추가할 새 파일이 없습니다",
      );
      return next;
    });
  }, []);

  useNativeFileDrop(handleDropPaths);

  return (
    <main className="app-shell">
      <Toolbar
        status={status}
        canDeleteFrame={Boolean(canDeleteSelectedFrame)}
        onAddFrame={handleAddFrame}
        onDeleteFrame={handleDeleteFrame}
        onSendToTray={handleSendToTray}
      />
      <FrameStrip
        frames={workspace.frames}
        selectedFrameId={workspace.selectedFrameId}
        onSelectFrame={selectFrame}
        onRenameFrame={handleRenameFrame}
        onAddFiles={handleAddFiles}
        onDeleteSelectedFile={handleDeleteSelectedFile}
        onSelectFile={handleSelectFile}
        onFileContextMenu={handleFileContextMenu}
        onOpenFile={handleOpenFile}
        onMoveFrame={handleMoveFrame}
        onSetFrameLayoutRow={handleSetFrameLayoutRow}
        onMoveFileWithinFrame={handleMoveFileWithinFrame}
        onMoveFileToFrame={handleMoveFileToFrame}
        onResizePair={handleResizePair}
      />
      {fileContextMenu ? (
        <div
          className="file-context-menu"
          role="menu"
          style={{ left: fileContextMenu.x, top: fileContextMenu.y }}
          onClick={(event) => event.stopPropagation()}
          onContextMenu={(event) => event.preventDefault()}
        >
          <button
            className="file-context-menu__item"
            type="button"
            role="menuitem"
            onClick={() => handleOpenTerminal(fileContextMenu.item)}
          >
            Terminal
          </button>
          <button
            className="file-context-menu__item"
            type="button"
            role="menuitem"
            onClick={() => handleOpenExplorer(fileContextMenu.item)}
          >
            탐색기
          </button>
          <button
            className="file-context-menu__item"
            type="button"
            role="menuitem"
            onClick={() => handleCopyPath(fileContextMenu.item)}
          >
            Copy Path
          </button>
        </div>
      ) : null}
      {isAddFrameDialogOpen ? (
        <div className="confirm-dialog-backdrop" role="presentation">
          <form
            className="confirm-dialog"
            role="dialog"
            aria-modal="true"
            aria-labelledby="add-frame-dialog-title"
            onSubmit={confirmAddFrame}
          >
            <h2 id="add-frame-dialog-title">새 워크스페이스</h2>
            <label className="confirm-dialog__field" htmlFor="new-frame-title">
              <span>워크스페이스 이름</span>
              <input
                id="new-frame-title"
                value={newFrameTitle}
                onChange={(event) => setNewFrameTitle(event.target.value)}
                autoFocus
              />
            </label>
            <div className="confirm-dialog__actions">
              <button className="button" type="button" onClick={cancelAddFrame}>
                취소
              </button>
              <button className="button button--primary" type="submit">
                추가
              </button>
            </div>
          </form>
        </div>
      ) : null}
      {isDeleteFrameDialogOpen ? (
        <div className="confirm-dialog-backdrop" role="presentation">
          <section
            className="confirm-dialog"
            role="dialog"
            aria-modal="true"
            aria-labelledby="delete-frame-dialog-title"
          >
            <h2 id="delete-frame-dialog-title">워크스페이스 삭제</h2>
            <p>{selectedFrame?.title ?? "선택된 워크스페이스"} 삭제하시겠습니까?</p>
            <div className="confirm-dialog__actions">
              <button className="button" type="button" onClick={cancelDeleteFrame}>
                취소
              </button>
              <button
                className="button button--danger confirm-dialog__danger"
                type="button"
                onClick={confirmDeleteFrame}
              >
                삭제
              </button>
            </div>
          </section>
        </div>
      ) : null}
    </main>
  );
}

const statusTimeFormatter = new Intl.DateTimeFormat("ko-KR", {
  hour: "2-digit",
  minute: "2-digit",
});

function formatStatusTime(date: Date) {
  return statusTimeFormatter.format(date);
}

function findSelectedFile(workspace: WorkspaceState) {
  for (const frame of workspace.frames) {
    const selected = frame.items.find((item) => item.id === frame.selectedItemId);
    if (selected) {
      return selected;
    }
  }

  return null;
}

function isCopyShortcut(event: globalThis.KeyboardEvent) {
  return event.ctrlKey && !event.altKey && !event.metaKey && event.key.toLowerCase() === "c";
}

function isEditableTarget(target: EventTarget | null) {
  if (!(target instanceof HTMLElement)) {
    return false;
  }

  return (
    target.isContentEditable ||
    target instanceof HTMLInputElement ||
    target instanceof HTMLTextAreaElement ||
    target instanceof HTMLSelectElement
  );
}
