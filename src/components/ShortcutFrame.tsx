import {
  useEffect,
  useRef,
  useState,
  type KeyboardEvent,
  type PointerEvent,
} from "react";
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
  onFrameDragKeyDown: (event: KeyboardEvent<HTMLButtonElement>, frameId: string) => void;
  onMoveFileWithinFrame: (frameId: string, activeItemId: string, overItemId: string) => void;
};

type FileDragState = {
  activeItemId: string;
  pointerId: number;
  captureTarget: HTMLElement;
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
  onFrameDragKeyDown,
  onMoveFileWithinFrame,
}: ShortcutFrameProps) {
  const [isEditingTitle, setIsEditingTitle] = useState(false);
  const [draftTitle, setDraftTitle] = useState(frame.title);
  const titleInputRef = useRef<HTMLInputElement>(null);
  const frameRef = useRef<HTMLElement>(null);
  const fileDrag = useRef<FileDragState | null>(null);
  const itemOrder = useRef(frame.items.map((item) => item.id));
  const isRecentFrame = frame.kind === "recent";
  const selectedItem = frame.items.find((item) => item.id === frame.selectedItemId);

  useEffect(() => {
    itemOrder.current = frame.items.map((item) => item.id);
  }, [frame.items]);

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
      if (event.pointerId !== currentDrag.pointerId) {
        return;
      }

      const target = document
        .elementFromPoint(event.clientX, event.clientY)
        ?.closest<HTMLElement>("[data-file-id]");
      const overItemId = target?.dataset.fileId;
      if (
        !overItemId ||
        !frameRef.current?.contains(target) ||
        overItemId === currentDrag.activeItemId
      ) {
        return;
      }

      const activeIndex = itemOrder.current.indexOf(currentDrag.activeItemId);
      const overIndex = itemOrder.current.indexOf(overItemId);
      if (activeIndex === -1 || overIndex === -1) {
        return;
      }

      const targetRect = target.getBoundingClientRect();
      const targetMidpoint = targetRect.top + targetRect.height / 2;
      const isMovingDown = activeIndex < overIndex && event.clientY > targetMidpoint;
      const isMovingUp = activeIndex > overIndex && event.clientY < targetMidpoint;

      if (isMovingDown || isMovingUp) {
        onMoveFileWithinFrame(frame.id, currentDrag.activeItemId, overItemId);
        itemOrder.current = moveArrayItem(itemOrder.current, activeIndex, overIndex);
      }
    };

    const stopDragging = (event: globalThis.PointerEvent) => {
      if (fileDrag.current?.pointerId !== event.pointerId) {
        return;
      }

      releasePointerCapture(fileDrag.current);
      fileDrag.current = null;
    };

    window.addEventListener("pointermove", handlePointerMove);
    window.addEventListener("pointerup", stopDragging);
    window.addEventListener("pointercancel", stopDragging);

    return () => {
      window.removeEventListener("pointermove", handlePointerMove);
      window.removeEventListener("pointerup", stopDragging);
      window.removeEventListener("pointercancel", stopDragging);
      releasePointerCapture(fileDrag.current);
      fileDrag.current = null;
    };
  }, [frame.id, frame.items, isRecentFrame, onMoveFileWithinFrame]);

  const beginFileDrag = (event: PointerEvent<HTMLButtonElement>, itemId: string) => {
    if (isRecentFrame) return;

    event.preventDefault();
    event.stopPropagation();
    event.currentTarget.setPointerCapture?.(event.pointerId);
    fileDrag.current = {
      activeItemId: itemId,
      pointerId: event.pointerId,
      captureTarget: event.currentTarget,
    };
  };

  const handleFileDragKeyDown = (event: KeyboardEvent<HTMLButtonElement>, itemId: string) => {
    if (event.key !== "ArrowUp" && event.key !== "ArrowDown") {
      return;
    }

    event.preventDefault();
    event.stopPropagation();
    const currentIndex = itemOrder.current.indexOf(itemId);
    const targetIndex = event.key === "ArrowUp" ? currentIndex - 1 : currentIndex + 1;
    const targetItemId = itemOrder.current[targetIndex];
    if (currentIndex === -1 || !targetItemId) {
      return;
    }

    onMoveFileWithinFrame(frame.id, itemId, targetItemId);
    itemOrder.current = moveArrayItem(itemOrder.current, currentIndex, targetIndex);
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
              aria-label={`Move frame ${frame.title}`}
              title="Move frame"
              onClick={(event) => event.stopPropagation()}
              onKeyDown={(event) => onFrameDragKeyDown(event, frame.id)}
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
                onDragKeyDown={handleFileDragKeyDown}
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

const releasePointerCapture = (
  dragState: { pointerId: number; captureTarget: HTMLElement } | null,
) => {
  if (!dragState?.captureTarget.hasPointerCapture?.(dragState.pointerId)) {
    return;
  }

  dragState.captureTarget.releasePointerCapture(dragState.pointerId);
};

const moveArrayItem = <T,>(items: T[], fromIndex: number, toIndex: number) => {
  const result = [...items];
  const [item] = result.splice(fromIndex, 1);
  result.splice(toIndex, 0, item);
  return result;
};
