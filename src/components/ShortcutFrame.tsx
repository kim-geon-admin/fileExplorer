import {
  useEffect,
  useRef,
  useState,
  type KeyboardEvent,
  type PointerEvent,
} from "react";
import { FileRow } from "./FileRow";
import type {
  ShortcutFrame as ShortcutFrameModel,
  ShortcutItem,
} from "../domain/workspace";

type ShortcutFrameProps = {
  frame: ShortcutFrameModel;
  isSelected: boolean;
  isFrameDragging: boolean;
  hasDropEcho: boolean;
  draggingFileId: string | null;
  dropEchoFileId: string | null;
  onSelectFrame: (frameId: string) => void;
  onRenameFrame: (frameId: string, title: string) => void;
  onAddFiles: (frameId: string) => void;
  onDeleteSelectedFile: (frameId: string) => void;
  onSelectFile: (frameId: string, itemId: string) => void;
  onFileContextMenu: (item: ShortcutItem, x: number, y: number) => void;
  onOpenFile: (path: string) => void;
  onBeginFrameDrag: (event: PointerEvent<HTMLElement>, frameId: string) => void;
  onFrameDragKeyDown: (event: KeyboardEvent<HTMLElement>, frameId: string) => void;
  onMoveFileWithinFrame: (frameId: string, activeItemId: string, overItemId: string) => void;
  onMoveFileToFrame: (sourceFrameId: string, itemId: string, targetFrameId: string) => void;
  onBeginFileMotion: (itemId: string, displayName: string, x: number, y: number) => void;
  onUpdateFileMotion: (itemId: string, x: number, y: number) => void;
  onEndFileMotion: () => void;
  onFileDropEcho: (frameId: string, itemId: string) => void;
};

type FileDragState = {
  activeItemId: string;
  pointerId: number;
  captureTarget: HTMLElement;
  displayName: string;
  targetFrameId: string | null;
  startX: number;
  startY: number;
  isActive: boolean;
};

const DRAG_ACTIVATION_DISTANCE_PX = 4;
const FILE_AUTO_SCROLL_EDGE_PX = 28;
const FILE_AUTO_SCROLL_STEP_PX = 24;

export function ShortcutFrame({
  frame,
  isSelected,
  isFrameDragging,
  hasDropEcho,
  draggingFileId,
  dropEchoFileId,
  onSelectFrame,
  onRenameFrame,
  onAddFiles,
  onDeleteSelectedFile,
  onSelectFile,
  onFileContextMenu,
  onOpenFile,
  onBeginFrameDrag,
  onFrameDragKeyDown,
  onMoveFileWithinFrame,
  onMoveFileToFrame,
  onBeginFileMotion,
  onUpdateFileMotion,
  onEndFileMotion,
  onFileDropEcho,
}: ShortcutFrameProps) {
  const [isEditingTitle, setIsEditingTitle] = useState(false);
  const [draftTitle, setDraftTitle] = useState(frame.title);
  const titleInputRef = useRef<HTMLInputElement>(null);
  const frameRef = useRef<HTMLElement>(null);
  const fileDrag = useRef<FileDragState | null>(null);
  const onBeginFileMotionRef = useRef(onBeginFileMotion);
  const onUpdateFileMotionRef = useRef(onUpdateFileMotion);
  const itemOrder = useRef(frame.items.map((item) => item.id));
  const isRecentFrame = frame.kind === "recent";
  const selectedItem = frame.items.find((item) => item.id === frame.selectedItemId);

  useEffect(() => {
    onBeginFileMotionRef.current = onBeginFileMotion;
  }, [onBeginFileMotion]);

  useEffect(() => {
    onUpdateFileMotionRef.current = onUpdateFileMotion;
  }, [onUpdateFileMotion]);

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

      let activeDrag = currentDrag;
      if (!currentDrag.isActive) {
        const distance = Math.hypot(
          event.clientX - currentDrag.startX,
          event.clientY - currentDrag.startY,
        );
        if (distance < DRAG_ACTIVATION_DISTANCE_PX) {
          return;
        }

        activeDrag = { ...currentDrag, isActive: true };
        fileDrag.current = activeDrag;
        onBeginFileMotionRef.current(
          activeDrag.activeItemId,
          activeDrag.displayName,
          event.clientX,
          event.clientY,
        );
      } else {
        onUpdateFileMotionRef.current(activeDrag.activeItemId, event.clientX, event.clientY);
      }

      const elementAtPointer = document.elementFromPoint?.(event.clientX, event.clientY);
      scrollFrameBodyAtPointer(elementAtPointer, event.clientY, frameRef.current);
      const targetFrameId =
        elementAtPointer?.closest<HTMLElement>("[data-frame-id]")?.dataset.frameId ?? null;
      if (targetFrameId && targetFrameId !== frame.id) {
        fileDrag.current = { ...activeDrag, targetFrameId };
        return;
      }
      if (activeDrag.targetFrameId) {
        activeDrag = { ...activeDrag, targetFrameId: null };
        fileDrag.current = activeDrag;
      }

      const target = elementAtPointer?.closest<HTMLElement>("[data-file-id]");
      const overItemId = target?.dataset.fileId;
      if (
        !overItemId ||
        !frameRef.current?.contains(target) ||
        overItemId === activeDrag.activeItemId
      ) {
        return;
      }

      const activeIndex = itemOrder.current.indexOf(activeDrag.activeItemId);
      const overIndex = itemOrder.current.indexOf(overItemId);
      if (activeIndex === -1 || overIndex === -1) {
        return;
      }

      const targetRect = target.getBoundingClientRect();
      const targetMidpoint = targetRect.top + targetRect.height / 2;
      const isMovingDown = activeIndex < overIndex && event.clientY > targetMidpoint;
      const isMovingUp = activeIndex > overIndex && event.clientY < targetMidpoint;

      if (isMovingDown || isMovingUp) {
        onMoveFileWithinFrame(frame.id, activeDrag.activeItemId, overItemId);
        itemOrder.current = moveArrayItem(itemOrder.current, activeIndex, overIndex);
      }
    };

    const stopDragging = (event: globalThis.PointerEvent) => {
      if (fileDrag.current?.pointerId !== event.pointerId) {
        return;
      }

      const completedDrag = fileDrag.current;
      releasePointerCapture(completedDrag);
      fileDrag.current = null;
      if (!completedDrag.isActive) {
        return;
      }

      onEndFileMotion();
      if (completedDrag.targetFrameId) {
        onMoveFileToFrame(frame.id, completedDrag.activeItemId, completedDrag.targetFrameId);
        onFileDropEcho(completedDrag.targetFrameId, completedDrag.activeItemId);
        return;
      }

      onFileDropEcho(frame.id, completedDrag.activeItemId);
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
      onEndFileMotion();
    };
  }, [
    frame.id,
    isRecentFrame,
    onEndFileMotion,
    onFileDropEcho,
    onMoveFileToFrame,
    onMoveFileWithinFrame,
  ]);

  const beginFileDrag = (event: PointerEvent<HTMLElement>, item: ShortcutItem) => {
    if (isRecentFrame) return;
    if (event.button !== 0) return;

    onSelectFrame(frame.id);
    onSelectFile(frame.id, item.id);
    event.stopPropagation();
    event.currentTarget.setPointerCapture?.(event.pointerId);
    fileDrag.current = {
      activeItemId: item.id,
      pointerId: event.pointerId,
      captureTarget: event.currentTarget,
      displayName: item.displayName,
      targetFrameId: null,
      startX: event.clientX,
      startY: event.clientY,
      isActive: false,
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

  const beginHeaderDrag = (event: PointerEvent<HTMLElement>) => {
    if (isRecentFrame || isEditingTitle || shouldIgnoreFrameDragStart(event.target)) {
      return;
    }

    onBeginFrameDrag(event, frame.id);
  };

  const handleHeaderKeyDown = (event: KeyboardEvent<HTMLElement>) => {
    if (isRecentFrame || event.target !== event.currentTarget) {
      return;
    }

    onFrameDragKeyDown(event, frame.id);
  };

  return (
    <article
      ref={frameRef}
      className={[
        "shortcut-frame",
        isSelected ? "shortcut-frame--selected" : "",
        isFrameDragging ? "shortcut-frame--dragging" : "",
        hasDropEcho ? "shortcut-frame--drop-echo" : "",
      ]
        .filter(Boolean)
        .join(" ")}
      data-frame-id={frame.id}
      onClick={() => onSelectFrame(frame.id)}
    >
      {hasDropEcho ? <span className="shortcut-frame__motion-echo" aria-hidden="true" /> : null}
      <div
        className={`shortcut-frame__header${
          !isRecentFrame ? " shortcut-frame__header--draggable" : ""
        }`}
        onKeyDown={handleHeaderKeyDown}
        onPointerDown={beginHeaderDrag}
        tabIndex={!isRecentFrame ? 0 : undefined}
        title={!isRecentFrame ? "헤더를 드래그해 워크스페이스 이동" : undefined}
      >
        <div className="shortcut-frame__title-wrap">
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
                isDragging={item.id === draggingFileId}
                hasDropEcho={item.id === dropEchoFileId}
                onSelect={() => onSelectFile(frame.id, item.id)}
                onContextMenu={(event, menuItem) => {
                  event.preventDefault();
                  event.stopPropagation();
                  onSelectFile(frame.id, menuItem.id);
                  onFileContextMenu(menuItem, event.clientX, event.clientY);
                }}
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

const scrollFrameBodyAtPointer = (
  elementAtPointer: Element | null | undefined,
  pointerY: number,
  fallbackFrame: HTMLElement | null,
) => {
  const frameElement =
    elementAtPointer?.closest<HTMLElement>("[data-frame-id]") ?? fallbackFrame;
  const body = frameElement?.querySelector<HTMLElement>(".shortcut-frame__body");
  if (!body || body.scrollHeight <= body.clientHeight) {
    return;
  }

  const rect = body.getBoundingClientRect();
  if (pointerY < rect.top || pointerY > rect.bottom) {
    return;
  }

  const maxScrollTop = body.scrollHeight - body.clientHeight;
  if (pointerY - rect.top <= FILE_AUTO_SCROLL_EDGE_PX) {
    body.scrollTop = Math.max(0, body.scrollTop - FILE_AUTO_SCROLL_STEP_PX);
  } else if (rect.bottom - pointerY <= FILE_AUTO_SCROLL_EDGE_PX) {
    body.scrollTop = Math.min(maxScrollTop, body.scrollTop + FILE_AUTO_SCROLL_STEP_PX);
  }
};

const shouldIgnoreFrameDragStart = (target: EventTarget | null) =>
  target instanceof HTMLElement &&
  Boolean(
    target.closest(
      ".shortcut-frame__actions, .shortcut-frame__title-input",
    ),
  );
