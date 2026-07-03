import { useEffect, useRef, useState, type PointerEvent } from "react";
import { FileRow } from "./FileRow";
import type { ShortcutFrame as ShortcutFrameModel } from "../domain/workspace";

type ShortcutFrameProps = {
  frame: ShortcutFrameModel;
  isSelected: boolean;
  onSelectFrame: (frameId: string) => void;
  onRenameFrame: (frameId: string, title: string) => void;
  onAddFiles: (frameId: string) => void;
  onDeleteSelectedFile: (frameId: string) => void;
  onSelectFile: (frameId: string, itemId: string) => void;
  onOpenFile: (path: string) => void;
  onBeginFrameDrag: (event: PointerEvent<HTMLButtonElement>, frameId: string) => void;
  onMoveFileWithinFrame: (frameId: string, activeItemId: string, overItemId: string) => void;
};

type FileDragState = {
  activeItemId: string;
  lastOverItemId: string;
};

export function ShortcutFrame({
  frame,
  isSelected,
  onSelectFrame,
  onRenameFrame,
  onAddFiles,
  onDeleteSelectedFile,
  onSelectFile,
  onOpenFile,
  onBeginFrameDrag,
  onMoveFileWithinFrame,
}: ShortcutFrameProps) {
  const [isEditingTitle, setIsEditingTitle] = useState(false);
  const [draftTitle, setDraftTitle] = useState(frame.title);
  const titleInputRef = useRef<HTMLInputElement>(null);
  const frameRef = useRef<HTMLElement>(null);
  const fileDrag = useRef<FileDragState | null>(null);
  const isRecentFrame = frame.kind === "recent";
  const selectedItem = frame.items.find((item) => item.id === frame.selectedItemId);

  useEffect(() => {
    if (!isEditingTitle) {
      setDraftTitle(frame.title);
    }
  }, [frame.title, isEditingTitle]);

  useEffect(() => {
    if (isEditingTitle) {
      titleInputRef.current?.focus();
      titleInputRef.current?.select();
    }
  }, [isEditingTitle]);

  useEffect(() => {
    const handlePointerMove = (event: globalThis.PointerEvent) => {
      const currentDrag = fileDrag.current;
      if (!currentDrag || isRecentFrame) {
        return;
      }

      const target = document
        .elementFromPoint(event.clientX, event.clientY)
        ?.closest<HTMLElement>("[data-file-id]");
      const overItemId = target?.dataset.fileId;
      if (
        !overItemId ||
        !frameRef.current?.contains(target) ||
        overItemId === currentDrag.activeItemId ||
        overItemId === currentDrag.lastOverItemId
      ) {
        return;
      }

      fileDrag.current = { ...currentDrag, lastOverItemId: overItemId };
      onMoveFileWithinFrame(frame.id, currentDrag.activeItemId, overItemId);
    };

    const stopDragging = () => {
      fileDrag.current = null;
    };

    window.addEventListener("pointermove", handlePointerMove);
    window.addEventListener("pointerup", stopDragging);
    window.addEventListener("pointercancel", stopDragging);

    return () => {
      window.removeEventListener("pointermove", handlePointerMove);
      window.removeEventListener("pointerup", stopDragging);
      window.removeEventListener("pointercancel", stopDragging);
    };
  }, [frame.id, isRecentFrame, onMoveFileWithinFrame]);

  const beginFileDrag = (event: PointerEvent<HTMLElement>, itemId: string) => {
    if (isRecentFrame) return;

    event.preventDefault();
    event.stopPropagation();
    fileDrag.current = {
      activeItemId: itemId,
      lastOverItemId: itemId,
    };
  };

  const beginTitleEdit = () => {
    if (isRecentFrame) return;
    setDraftTitle(frame.title);
    setIsEditingTitle(true);
  };

  const commitTitleEdit = () => {
    if (!isEditingTitle) return;
    setIsEditingTitle(false);
    onRenameFrame(frame.id, draftTitle);
  };

  const cancelTitleEdit = () => {
    setDraftTitle(frame.title);
    setIsEditingTitle(false);
  };

  return (
    <article
      ref={frameRef}
      className={`shortcut-frame${isSelected ? " shortcut-frame--selected" : ""}`}
      data-frame-id={frame.id}
      onClick={() => onSelectFrame(frame.id)}
    >
      <div className="shortcut-frame__header">
        <div className="shortcut-frame__title-wrap">
          {!isRecentFrame ? (
            <button
              className="frame-drag-handle"
              type="button"
              aria-label="Move frame"
              title="Move frame"
              onClick={(event) => event.stopPropagation()}
              onPointerDown={(event) => onBeginFrameDrag(event, frame.id)}
            >
              ::
            </button>
          ) : null}
          {isEditingTitle ? (
            <input
              ref={titleInputRef}
              className="shortcut-frame__title-input"
              value={draftTitle}
              onChange={(event) => setDraftTitle(event.target.value)}
              onBlur={commitTitleEdit}
              onKeyDown={(event) => {
                if (event.key === "Enter") {
                  commitTitleEdit();
                }
                if (event.key === "Escape") {
                  cancelTitleEdit();
                }
              }}
            />
          ) : (
            <button
              className="shortcut-frame__title"
              type="button"
              onDoubleClick={beginTitleEdit}
              title={isRecentFrame ? frame.title : "두 번 클릭해 이름 변경"}
            >
              {frame.title}
            </button>
          )}
          {isRecentFrame ? <span className="badge">자동 기록</span> : null}
        </div>
        {!isRecentFrame ? (
          <div className="shortcut-frame__actions">
            <button
              className="frame-action"
              type="button"
              onClick={(event) => {
                event.stopPropagation();
                onAddFiles(frame.id);
              }}
            >
              + 파일
            </button>
            <button
              className="frame-action frame-action--danger"
              type="button"
              onClick={(event) => {
                event.stopPropagation();
                onDeleteSelectedFile(frame.id);
              }}
              disabled={!selectedItem}
            >
              삭제
            </button>
          </div>
        ) : null}
      </div>

      <div className="shortcut-frame__body">
        {frame.items.length > 0 ? (
          <div className="file-list">
            {frame.items.map((item) => (
              <FileRow
                key={item.id}
                item={item}
                isSelected={item.id === frame.selectedItemId}
                canReorder={!isRecentFrame}
                onBeginDrag={beginFileDrag}
                onSelect={() => onSelectFile(frame.id, item.id)}
                onOpen={() => onOpenFile(item.path)}
              />
            ))}
          </div>
        ) : (
          <div className="frame-empty">
            {isRecentFrame ? "아직 연 파일이 없습니다" : "파일을 추가하거나 여기에 드롭하세요"}
          </div>
        )}
      </div>
    </article>
  );
}
