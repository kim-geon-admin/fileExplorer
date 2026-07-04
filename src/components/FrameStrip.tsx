import {
  useCallback,
  useEffect,
  useRef,
  useState,
  type CSSProperties,
  type KeyboardEvent as ReactKeyboardEvent,
  type PointerEvent as ReactPointerEvent,
} from "react";
import { ShortcutFrame } from "./ShortcutFrame";
import type {
  ShortcutFrame as ShortcutFrameModel,
  ShortcutItem,
} from "../domain/workspace";

type FrameStripProps = {
  frames: ShortcutFrameModel[];
  selectedFrameId: string;
  onSelectFrame: (frameId: string) => void;
  onRenameFrame: (frameId: string, title: string) => void;
  onAddFiles: (frameId: string) => void;
  onDeleteSelectedFile: (frameId: string) => void;
  onSelectFile: (frameId: string, itemId: string) => void;
  onFileContextMenu: (frameId: string, item: ShortcutItem, x: number, y: number) => void;
  onOpenFile: (path: string) => void;
  onMoveFrame: (activeFrameId: string, overFrameId: string) => void;
  onSetFrameLayoutRow: (frameId: string, layoutRow: number) => void;
  onMoveFileWithinFrame: (frameId: string, activeItemId: string, overItemId: string) => void;
  onMoveFileToFrame: (sourceFrameId: string, itemId: string, targetFrameId: string) => void;
  onResizePair: (leftFrameId: string, rightFrameId: string, deltaRatio: number) => void;
};

type ResizeDragState = {
  leftFrameId: string;
  rightFrameId: string;
  lastX: number;
  stripWidth: number;
  rowWidthTotal: number;
  pointerId: number;
  captureTarget: HTMLElement;
};

type FrameDragState = {
  activeFrameId: string;
  pointerId: number;
  captureTarget: HTMLElement;
  startX: number;
  startY: number;
  isActive: boolean;
  hasPointerCapture: boolean;
  pendingLayoutRowChange: boolean;
};

type FrameStripStyle = CSSProperties & {
  "--frame-row-count": number;
};

type FileMotionState = {
  frameId: string;
  itemId: string;
};

type DragPreviewState = {
  kind: "frame" | "file";
  title: string;
  x: number;
  y: number;
};

const MOTION_ECHO_DURATION_MS = 1400;
const DRAG_ACTIVATION_DISTANCE_PX = 4;
const FRAME_ROW_CHANGE_DISTANCE_PX = 48;

export function FrameStrip({
  frames,
  selectedFrameId,
  onSelectFrame,
  onRenameFrame,
  onAddFiles,
  onDeleteSelectedFile,
  onSelectFile,
  onFileContextMenu,
  onOpenFile,
  onMoveFrame,
  onSetFrameLayoutRow,
  onMoveFileWithinFrame,
  onMoveFileToFrame,
  onResizePair,
}: FrameStripProps) {
  const stripRef = useRef<HTMLElement>(null);
  const resizeDrag = useRef<ResizeDragState | null>(null);
  const frameDrag = useRef<FrameDragState | null>(null);
  const framesRef = useRef(frames);
  const frameOrder = useRef(frames.map((frame) => frame.id));
  const frameDropEchoTimeout = useRef<number | null>(null);
  const fileDropEchoTimeout = useRef<number | null>(null);
  const [draggingFrameId, setDraggingFrameId] = useState<string | null>(null);
  const [dropEchoFrameId, setDropEchoFrameId] = useState<string | null>(null);
  const [draggingFile, setDraggingFile] = useState<FileMotionState | null>(null);
  const [dropEchoFile, setDropEchoFile] = useState<FileMotionState | null>(null);
  const [dragPreview, setDragPreview] = useState<DragPreviewState | null>(null);

  const clearFrameDropEcho = useCallback(() => {
    if (frameDropEchoTimeout.current === null) {
      return;
    }

    window.clearTimeout(frameDropEchoTimeout.current);
    frameDropEchoTimeout.current = null;
  }, []);

  const showFrameDropEcho = useCallback(
    (frameId: string) => {
      clearFrameDropEcho();
      setDropEchoFrameId(frameId);
      frameDropEchoTimeout.current = window.setTimeout(() => {
        setDropEchoFrameId((currentFrameId) =>
          currentFrameId === frameId ? null : currentFrameId,
        );
        frameDropEchoTimeout.current = null;
      }, MOTION_ECHO_DURATION_MS);
    },
    [clearFrameDropEcho],
  );

  const clearFileDropEcho = useCallback(() => {
    if (fileDropEchoTimeout.current === null) {
      return;
    }

    window.clearTimeout(fileDropEchoTimeout.current);
    fileDropEchoTimeout.current = null;
  }, []);

  const showFileDropEcho = useCallback(
    (frameId: string, itemId: string) => {
      clearFileDropEcho();
      setDropEchoFile({ frameId, itemId });
      fileDropEchoTimeout.current = window.setTimeout(() => {
        setDropEchoFile((currentFile) =>
          currentFile?.frameId === frameId && currentFile.itemId === itemId
            ? null
            : currentFile,
        );
        fileDropEchoTimeout.current = null;
      }, MOTION_ECHO_DURATION_MS);
    },
    [clearFileDropEcho],
  );

  useEffect(() => {
    framesRef.current = frames;
    frameOrder.current = frames.map((frame) => frame.id);
  }, [frames]);

  useEffect(() => {
    const handlePointerMove = (event: globalThis.PointerEvent) => {
      const currentResize = resizeDrag.current;
      if (currentResize) {
        if (event.pointerId !== currentResize.pointerId) {
          return;
        }

        const deltaRatio =
          ((event.clientX - currentResize.lastX) / currentResize.stripWidth) *
          currentResize.rowWidthTotal;
        resizeDrag.current = { ...currentResize, lastX: event.clientX };
        onResizePair(currentResize.leftFrameId, currentResize.rightFrameId, deltaRatio);
        return;
      }

      const currentFrameDrag = frameDrag.current;
      if (!currentFrameDrag) {
        return;
      }
      if (event.pointerId !== currentFrameDrag.pointerId) {
        return;
      }

      let activeFrameDrag = currentFrameDrag;
      if (!currentFrameDrag.isActive) {
        const distance = Math.hypot(
          event.clientX - currentFrameDrag.startX,
          event.clientY - currentFrameDrag.startY,
        );
        if (distance < DRAG_ACTIVATION_DISTANCE_PX) {
          return;
        }

        activeFrameDrag = { ...currentFrameDrag, isActive: true, hasPointerCapture: true };
        activeFrameDrag.captureTarget.setPointerCapture?.(activeFrameDrag.pointerId);
        frameDrag.current = activeFrameDrag;
        setDraggingFrameId(activeFrameDrag.activeFrameId);
      }

      if (!activeFrameDrag.isActive) {
        return;
      }

      const deltaX = event.clientX - activeFrameDrag.startX;
      const deltaY = event.clientY - activeFrameDrag.startY;
      let shouldMoveAfterRowChange = activeFrameDrag.pendingLayoutRowChange;
      const target = document
        .elementFromPoint(event.clientX, event.clientY)
        ?.closest<HTMLElement>("[data-frame-id]");
      const activeFrame = framesRef.current.find(
        (frame) => frame.id === activeFrameDrag.activeFrameId,
      );
      let activeLayoutRow = activeFrame ? getFrameLayoutRow(activeFrame) : 0;
      if (activeFrame) {
        if (Math.abs(deltaY) >= FRAME_ROW_CHANGE_DISTANCE_PX) {
          const nextLayoutRow = deltaY > 0 ? 1 : 0;
          if (activeLayoutRow !== nextLayoutRow) {
            onSetFrameLayoutRow(activeFrame.id, nextLayoutRow);
            shouldMoveAfterRowChange = true;
            activeFrameDrag = { ...activeFrameDrag, pendingLayoutRowChange: true };
            frameDrag.current = activeFrameDrag;
            framesRef.current = framesRef.current.map((frame) =>
              frame.id === activeFrame.id ? { ...frame, layoutRow: nextLayoutRow } : frame,
            );
            activeLayoutRow = nextLayoutRow;
          }
        }

        setDragPreview({
          kind: "frame",
          title: activeFrame.title,
          x: event.clientX,
          y: event.clientY,
        });
      }
      let overFrameId = target?.dataset.frameId;
      let overFrame = framesRef.current.find((frame) => frame.id === overFrameId);

      if (
        shouldMoveAfterRowChange &&
        activeFrame &&
        (overFrame?.kind !== "work" || getFrameLayoutRow(overFrame) !== activeLayoutRow)
      ) {
        const rowFallbackFrameId = findMoveTargetInRow(
          framesRef.current,
          frameOrder.current,
          activeFrameDrag.activeFrameId,
          activeLayoutRow,
        );

        if (rowFallbackFrameId) {
          overFrameId = rowFallbackFrameId;
          overFrame = framesRef.current.find((frame) => frame.id === overFrameId);
        }
      }

      if (!overFrameId || overFrameId === activeFrameDrag.activeFrameId) {
        frameDrag.current = {
          ...activeFrameDrag,
          pendingLayoutRowChange: shouldMoveAfterRowChange,
        };
        return;
      }

      const activeIndex = frameOrder.current.indexOf(activeFrameDrag.activeFrameId);
      const overIndex = frameOrder.current.indexOf(overFrameId);
      if (activeIndex === -1 || overIndex === -1 || overFrame?.kind !== "work") {
        frameDrag.current = {
          ...activeFrameDrag,
          pendingLayoutRowChange: shouldMoveAfterRowChange,
        };
        return;
      }

      const targetRect = target?.getBoundingClientRect();
      const targetXMidpoint = targetRect ? targetRect.left + targetRect.width / 2 : 0;
      const targetYMidpoint = targetRect ? targetRect.top + targetRect.height / 2 : 0;
      const isPastTarget =
        Boolean(targetRect) &&
        (event.clientX > targetXMidpoint || event.clientY > targetYMidpoint);
      const isBeforeTarget =
        Boolean(targetRect) &&
        (event.clientX < targetXMidpoint || event.clientY < targetYMidpoint);
      const isMovingForward = activeIndex < overIndex && isPastTarget;
      const isMovingBackward = activeIndex > overIndex && isBeforeTarget;

      if (shouldMoveAfterRowChange || isMovingForward || isMovingBackward) {
        onMoveFrame(activeFrameDrag.activeFrameId, overFrameId);
        showFrameDropEcho(activeFrameDrag.activeFrameId);
        frameOrder.current = moveArrayItem(frameOrder.current, activeIndex, overIndex);
        frameDrag.current = { ...activeFrameDrag, pendingLayoutRowChange: false };
      } else {
        frameDrag.current = {
          ...activeFrameDrag,
          pendingLayoutRowChange: shouldMoveAfterRowChange,
        };
      }
    };

    const stopDragging = (event: globalThis.PointerEvent) => {
      if (resizeDrag.current?.pointerId === event.pointerId) {
        releasePointerCapture(resizeDrag.current);
        resizeDrag.current = null;
      }
      if (frameDrag.current?.pointerId === event.pointerId) {
        const completedDrag = frameDrag.current;
        releasePointerCapture(completedDrag);
        frameDrag.current = null;
        setDraggingFrameId(null);
        setDragPreview(null);
        if (completedDrag.isActive) {
          showFrameDropEcho(completedDrag.activeFrameId);
        }
      }
    };

    window.addEventListener("pointermove", handlePointerMove);
    window.addEventListener("pointerup", stopDragging);
    window.addEventListener("pointercancel", stopDragging);

    return () => {
      window.removeEventListener("pointermove", handlePointerMove);
      window.removeEventListener("pointerup", stopDragging);
      window.removeEventListener("pointercancel", stopDragging);
      releasePointerCapture(resizeDrag.current);
      releasePointerCapture(frameDrag.current);
      resizeDrag.current = null;
      frameDrag.current = null;
      setDraggingFrameId(null);
      setDraggingFile(null);
      setDragPreview(null);
      clearFrameDropEcho();
      clearFileDropEcho();
    };
  }, [
    clearFileDropEcho,
    clearFrameDropEcho,
    onMoveFrame,
    onResizePair,
    onSetFrameLayoutRow,
    showFrameDropEcho,
  ]);

  const beginResize = (
    event: ReactPointerEvent<HTMLButtonElement>,
    leftFrameId: string,
    rightFrameId: string,
  ) => {
    event.preventDefault();
    event.stopPropagation();
    const stripWidth = getStripContentWidth(stripRef.current);
    const rowWidthTotal = getResizeRowWidthTotal(framesRef.current, leftFrameId);
    if (stripWidth <= 0) return;
    if (rowWidthTotal <= 0) return;

    event.currentTarget.setPointerCapture?.(event.pointerId);
    resizeDrag.current = {
      leftFrameId,
      rightFrameId,
      lastX: event.clientX,
      stripWidth,
      rowWidthTotal,
      pointerId: event.pointerId,
      captureTarget: event.currentTarget,
    };
  };

  const beginFrameDrag = (event: ReactPointerEvent<HTMLElement>, frameId: string) => {
    if (event.button !== 0) return;

    event.stopPropagation();
    clearFrameDropEcho();
    frameDrag.current = {
      activeFrameId: frameId,
      pointerId: event.pointerId,
      captureTarget: event.currentTarget,
      startX: event.clientX,
      startY: event.clientY,
      isActive: false,
      hasPointerCapture: false,
      pendingLayoutRowChange: false,
    };
  };

  const handleFrameKeyDown = (
    event: ReactKeyboardEvent<HTMLElement>,
    frameId: string,
  ) => {
    if (event.key !== "ArrowLeft" && event.key !== "ArrowRight") {
      return;
    }

    event.preventDefault();
    event.stopPropagation();
    const frameById = new Map(frames.map((frame) => [frame.id, frame]));
    const workFrameIds = frameOrder.current.filter(
      (orderedFrameId) => frameById.get(orderedFrameId)?.kind === "work",
    );
    const currentIndex = workFrameIds.indexOf(frameId);
    const targetIndex = event.key === "ArrowLeft" ? currentIndex - 1 : currentIndex + 1;
    const targetFrameId = workFrameIds[targetIndex];
    if (currentIndex === -1 || !targetFrameId) {
      return;
    }

    const activeOrderIndex = frameOrder.current.indexOf(frameId);
    const targetOrderIndex = frameOrder.current.indexOf(targetFrameId);
    onMoveFrame(frameId, targetFrameId);
    showFrameDropEcho(frameId);
    frameOrder.current = moveArrayItem(frameOrder.current, activeOrderIndex, targetOrderIndex);
  };

  const beginFileMotion = (
    frameId: string,
    itemId: string,
    displayName: string,
    x: number,
    y: number,
  ) => {
    clearFileDropEcho();
    setDraggingFile({ frameId, itemId });
    setDragPreview({ kind: "file", title: displayName, x, y });
  };

  const updateFileMotion = useCallback((_itemId: string, x: number, y: number) => {
    setDragPreview((currentPreview) => {
      if (currentPreview?.kind !== "file") {
        return currentPreview;
      }

      return { ...currentPreview, x, y };
    });
  }, []);

  const endFileMotion = useCallback(() => {
    setDraggingFile(null);
    setDragPreview(null);
  }, []);

  const rowTotals = getRowWidthTotals(frames);
  const resizeNeighborByFrameId = getResizeNeighborByFrameId(frames);
  const rowCount = getFrameRowCount(frames);

  return (
    <section
      ref={stripRef}
      className={`frame-strip${draggingFrameId ? " frame-strip--dragging" : ""}`}
      aria-label="Shortcut frames"
      style={{ "--frame-row-count": rowCount } as FrameStripStyle}
    >
      {frames.map((frame, index) => {
        const resizeNeighbor = resizeNeighborByFrameId.get(frame.id);

        return (
          <div
            className={`frame-strip__slot${
              resizeNeighbor ? " frame-strip__slot--with-resize" : ""
            }`}
            key={frame.id}
            style={{
              flexBasis: `${getFrameBasisPercent(frame, rowTotals)}%`,
              width: `${getFrameBasisPercent(frame, rowTotals)}%`,
              order: getFrameLayoutRow(frame) * 1000 + index,
            }}
          >
            <ShortcutFrame
              frame={frame}
              isSelected={frame.id === selectedFrameId}
              onSelectFrame={onSelectFrame}
              onRenameFrame={onRenameFrame}
              onAddFiles={onAddFiles}
              onDeleteSelectedFile={onDeleteSelectedFile}
              onSelectFile={onSelectFile}
              onFileContextMenu={(item, x, y) => onFileContextMenu(frame.id, item, x, y)}
              onOpenFile={onOpenFile}
              onBeginFrameDrag={beginFrameDrag}
              onFrameDragKeyDown={handleFrameKeyDown}
              onMoveFileWithinFrame={onMoveFileWithinFrame}
              onMoveFileToFrame={onMoveFileToFrame}
              onBeginFileMotion={(itemId, displayName, x, y) =>
                beginFileMotion(frame.id, itemId, displayName, x, y)
              }
              onUpdateFileMotion={updateFileMotion}
              onEndFileMotion={endFileMotion}
              onFileDropEcho={showFileDropEcho}
              isFrameDragging={frame.id === draggingFrameId}
              hasDropEcho={frame.id === dropEchoFrameId}
              draggingFileId={draggingFile?.frameId === frame.id ? draggingFile.itemId : null}
              dropEchoFileId={dropEchoFile?.frameId === frame.id ? dropEchoFile.itemId : null}
            />
            {resizeNeighbor ? (
              <button
                className="frame-resize-handle"
                type="button"
                aria-label={`Resize ${frame.title} and ${resizeNeighbor.title}`}
                onKeyDown={(event) => {
                  if (event.key !== "ArrowLeft" && event.key !== "ArrowRight") {
                    return;
                  }

                  event.preventDefault();
                  event.stopPropagation();
                  onResizePair(
                    frame.id,
                    resizeNeighbor.id,
                    event.key === "ArrowLeft" ? -0.03 : 0.03,
                  );
                }}
                onPointerDown={(event) => beginResize(event, frame.id, resizeNeighbor.id)}
              />
            ) : null}
          </div>
        );
      })}
      {dragPreview ? <DragPreview preview={dragPreview} /> : null}
    </section>
  );
}

function DragPreview({ preview }: { preview: DragPreviewState }) {
  return (
    <div
      className={`drag-preview drag-preview--${preview.kind}`}
      style={{
        transform: `translate3d(${preview.x + 14}px, ${preview.y + 14}px, 0)`,
      }}
      aria-hidden="true"
    >
      <span className="drag-preview__label">{preview.title}</span>
    </div>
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

const getFrameLayoutRow = (frame: ShortcutFrameModel) =>
  Number.isInteger(frame.layoutRow) && (frame.layoutRow ?? 0) > 0 ? frame.layoutRow ?? 0 : 0;

const getRowWidthTotals = (frames: ShortcutFrameModel[]) =>
  frames.reduce<Map<number, number>>((totals, frame) => {
    const row = getFrameLayoutRow(frame);
    totals.set(row, (totals.get(row) ?? 0) + frame.width);
    return totals;
  }, new Map());

const getResizeRowWidthTotal = (frames: ShortcutFrameModel[], frameId: string) => {
  const targetFrame = frames.find((frame) => frame.id === frameId);
  if (!targetFrame) {
    return 0;
  }

  const targetRow = getFrameLayoutRow(targetFrame);
  return frames
    .filter((frame) => getFrameLayoutRow(frame) === targetRow)
    .reduce((total, frame) => total + frame.width, 0);
};

const getStripContentWidth = (strip: HTMLElement | null) => {
  if (!strip) {
    return 0;
  }

  const rectWidth = strip.getBoundingClientRect().width;
  const style = window.getComputedStyle(strip);
  const horizontalPadding =
    Number.parseFloat(style.paddingLeft || "0") + Number.parseFloat(style.paddingRight || "0");

  return Math.max(0, rectWidth - horizontalPadding);
};

const getFrameRowCount = (frames: ShortcutFrameModel[]) =>
  frames.reduce((maxRow, frame) => Math.max(maxRow, getFrameLayoutRow(frame)), 0) + 1;

const getResizeNeighborByFrameId = (frames: ShortcutFrameModel[]) => {
  const framesByRow = frames.reduce<Map<number, ShortcutFrameModel[]>>((groups, frame) => {
    const row = getFrameLayoutRow(frame);
    groups.set(row, [...(groups.get(row) ?? []), frame]);
    return groups;
  }, new Map());
  const neighbors = new Map<string, ShortcutFrameModel>();

  for (const rowFrames of framesByRow.values()) {
    for (let index = 0; index < rowFrames.length - 1; index += 1) {
      neighbors.set(rowFrames[index].id, rowFrames[index + 1]);
    }
  }

  return neighbors;
};

const getFrameBasisPercent = (
  frame: ShortcutFrameModel,
  rowTotals: Map<number, number>,
) => {
  const rowTotal = rowTotals.get(getFrameLayoutRow(frame)) ?? 1;
  return (frame.width / rowTotal) * 100;
};

const findMoveTargetInRow = (
  frames: ShortcutFrameModel[],
  orderedFrameIds: string[],
  activeFrameId: string,
  layoutRow: number,
) => {
  const framesById = new Map(frames.map((frame) => [frame.id, frame]));
  const rowFrameIds = orderedFrameIds.filter((frameId) => {
    if (frameId === activeFrameId) {
      return false;
    }

    const frame = framesById.get(frameId);
    return frame?.kind === "work" && getFrameLayoutRow(frame) === layoutRow;
  });

  return rowFrameIds[rowFrameIds.length - 1] ?? null;
};

const moveArrayItem = <T,>(items: T[], fromIndex: number, toIndex: number) => {
  const result = [...items];
  const [item] = result.splice(fromIndex, 1);
  result.splice(toIndex, 0, item);
  return result;
};
