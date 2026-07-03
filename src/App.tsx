import { useCallback, useEffect, useMemo, useRef, useState } from "react";
import { FrameStrip } from "./components/FrameStrip";
import { Toolbar } from "./components/Toolbar";
import {
  addFilesToFrame,
  addWorkFrame,
  createDefaultWorkspace,
  deleteFrame,
  deleteSelectedFile,
  moveFileWithinFrame,
  moveFrame,
  recordExecution,
  renameFrame,
  resizeAdjacentFrames,
  selectFile,
  type WorkspaceState,
} from "./domain/workspace";
import { useAutoSave } from "./hooks/useAutoSave";
import { useNativeFileDrop } from "./hooks/useNativeFileDrop";
import {
  loadWorkspace,
  openShortcutPath,
  pickFiles,
  saveWorkspace,
} from "./tauriApi";

const DEFAULT_WORK_FRAME_TITLE = "작업문서";

export default function App() {
  const [workspace, setWorkspace] = useState<WorkspaceState>(() => createDefaultWorkspace());
  const [isLoaded, setIsLoaded] = useState(false);
  const [status, setStatus] = useState("작업공간 불러오는 중");
  const latestWorkspace = useRef(workspace);

  useEffect(() => {
    let isActive = true;

    loadWorkspace()
      .then((loadedWorkspace) => {
        if (!isActive) return;
        setWorkspace(loadedWorkspace);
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
  const canDeleteSelectedFrame = selectedFrame?.kind === "work";

  const selectFrame = useCallback((frameId: string) => {
    setWorkspace((current) => ({ ...current, selectedFrameId: frameId }));
  }, []);

  const handleAddFrame = useCallback(() => {
    const title = window.prompt("새 작업문서 프레임 이름", DEFAULT_WORK_FRAME_TITLE);
    if (title === null) return;

    setWorkspace((current) => addWorkFrame(current, title));
    setStatus("작업문서 프레임 추가됨");
  }, []);

  const handleDeleteFrame = useCallback(() => {
    setWorkspace((current) => deleteFrame(current, current.selectedFrameId));
    setStatus("프레임 삭제됨");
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

  const handleMoveFrame = useCallback((activeFrameId: string, overFrameId: string) => {
    setWorkspace((current) => moveFrame(current, activeFrameId, overFrameId));
    setStatus("프레임 순서가 변경되었습니다");
  }, []);

  const handleMoveFileWithinFrame = useCallback(
    (frameId: string, activeItemId: string, overItemId: string) => {
      setWorkspace((current) => moveFileWithinFrame(current, frameId, activeItemId, overItemId));
      setStatus("파일 순서가 변경되었습니다");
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

  const handleDropPaths = useCallback((frameId: string, paths: string[]) => {
    setWorkspace((current) => {
      const targetFrame = current.frames.find((frame) => frame.id === frameId);
      if (targetFrame?.kind !== "work") {
        setStatus("작업문서 프레임에만 파일을 드롭할 수 있습니다");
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
      />
      <FrameStrip
        frames={workspace.frames}
        selectedFrameId={workspace.selectedFrameId}
        onSelectFrame={selectFrame}
        onRenameFrame={handleRenameFrame}
        onAddFiles={handleAddFiles}
        onDeleteSelectedFile={handleDeleteSelectedFile}
        onSelectFile={handleSelectFile}
        onOpenFile={handleOpenFile}
        onMoveFrame={handleMoveFrame}
        onMoveFileWithinFrame={handleMoveFileWithinFrame}
        onResizePair={handleResizePair}
      />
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
