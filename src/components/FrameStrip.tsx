import {
  useEffect,
  useRef,
  type KeyboardEvent as ReactKeyboardEvent,
  type PointerEvent as ReactPointerEvent,
} from "react";
import { ShortcutFrame } from "./ShortcutFrame";
import type { ShortcutFrame as ShortcutFrameModel } from "../domain/workspace";

type FrameStripProps = {
  frames: ShortcutFrameModel[];
  selectedFrameId: string;
  onSelectFrame: (frameId: string) => void;
  onRenameFrame: (frameId: string, title: string) => void;
  onAddFiles: (frameId: string) => void;
  onDeleteSelectedFile: (frameId: string) => void;
  onSelectFile: (frameId: string, itemId: string) => void;
  onOpenFile: (path: string) => void;
  onMoveFrame: (activeFrameId: string, overFrameId: string) => void;
  onMoveFileWithinFrame: (frameId: string, activeItemId: string, overItemId: string) => void;
  onResizePair: (leftFrameId: string, rightFrameId: string, deltaRatio: number) => void;
};

type ResizeDragState = {
  leftFrameId: string;
  rightFrameId: string;
  lastX: number;
  stripWidth: number;
  pointerId: number;
  captureTarget: HTMLElement;
};

type FrameDragState = {
  activeFrameId: string;
  pointerId: number;
  captureTarget: HTMLElement;
};

export function FrameStrip({
  frames,
  selectedFrameId,
  onSelectFrame,
  onRenameFrame,
  onAddFiles,
  onDeleteSelectedFile,
  onSelectFile,
  onOpenFile,
  onMoveFrame,
  onMoveFileWithinFrame,
  onResizePair,
}: FrameStripProps) {
  const stripRef = useRef<HTMLElement>(null);
  const resizeDrag = useRef<ResizeDragState | null>(null);
  const frameDrag = useRef<FrameDragState | null>(null);
  const frameOrder = useRef(frames.map((frame) => frame.id));

  useEffect(() => {
    frameOrder.current = frames.map((frame) => frame.id);
  }, [frames]);

  useEffect(() => {
    const handlePointerMove = (event: globalThis.PointerEvent) => {
      const currentResize = resizeDrag.current;
      if (currentResize) {
        if (event.pointerId !== currentResize.pointerId) {
          return;
        }

        const deltaRatio = (event.clientX - currentResize.lastX) / currentResize.stripWidth;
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

      const target = document
        .elementFromPoint(event.clientX, event.clientY)
        ?.closest<HTMLElement>("[data-frame-id]");
      const overFrameId = target?.dataset.frameId;
      if (!overFrameId || overFrameId === currentFrameDrag.activeFrameId) {
        return;
      }

      const activeIndex = frameOrder.current.indexOf(currentFrameDrag.activeFrameId);
      const overIndex = frameOrder.current.indexOf(overFrameId);
      const overFrame = frames.find((frame) => frame.id === overFrameId);
      if (activeIndex === -1 || overIndex === -1 || overFrame?.kind !== "work") {
        return;
      }

      const targetRect = target.getBoundingClientRect();
      const targetMidpoint = targetRect.left + targetRect.width / 2;
      const isMovingRight = activeIndex < overIndex && event.clientX > targetMidpoint;
      const isMovingLeft = activeIndex > overIndex && event.clientX < targetMidpoint;

      if (isMovingRight || isMovingLeft) {
        onMoveFrame(currentFrameDrag.activeFrameId, overFrameId);
        frameOrder.current = moveArrayItem(frameOrder.current, activeIndex, overIndex);
      }
    };

    const stopDragging = (event: globalThis.PointerEvent) => {
      if (resizeDrag.current?.pointerId === event.pointerId) {
        releasePointerCapture(resizeDrag.current);
        resizeDrag.current = null;
      }
      if (frameDrag.current?.pointerId === event.pointerId) {
        releasePointerCapture(frameDrag.current);
        frameDrag.current = null;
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
    };
  }, [frames, onMoveFrame, onResizePair]);

  const beginResize = (
    event: ReactPointerEvent<HTMLButtonElement>,
    leftFrameId: string,
    rightFrameId: string,
  ) => {
    event.preventDefault();
    event.stopPropagation();
    const stripWidth = stripRef.current?.getBoundingClientRect().width ?? 0;
    if (stripWidth <= 0) return;

    event.currentTarget.setPointerCapture?.(event.pointerId);
    resizeDrag.current = {
      leftFrameId,
      rightFrameId,
      lastX: event.clientX,
      stripWidth,
      pointerId: event.pointerId,
      captureTarget: event.currentTarget,
    };
  };

  const beginFrameDrag = (event: ReactPointerEvent<HTMLButtonElement>, frameId: string) => {
    event.preventDefault();
    event.stopPropagation();
    event.currentTarget.setPointerCapture?.(event.pointerId);
    frameDrag.current = {
      activeFrameId: frameId,
      pointerId: event.pointerId,
      captureTarget: event.currentTarget,
    };
  };

  const handleFrameKeyDown = (
    event: ReactKeyboardEvent<HTMLButtonElement>,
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
    frameOrder.current = moveArrayItem(frameOrder.current, activeOrderIndex, targetOrderIndex);
  };

  return (
    <section ref={stripRef} className="frame-strip" aria-label="Shortcut frames">
      {frames.map((frame, index) => (
        <div
          className="frame-strip__slot"
          key={frame.id}
          style={{
            flexBasis: `${frame.width * 100}%`,
            width: `${frame.width * 100}%`,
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
            onOpenFile={onOpenFile}
            onBeginFrameDrag={beginFrameDrag}
            onFrameDragKeyDown={handleFrameKeyDown}
            onMoveFileWithinFrame={onMoveFileWithinFrame}
          />
          {index < frames.length - 1 ? (
            <button
              className="frame-resize-handle"
              type="button"
              aria-label={`Resize ${frame.title} and ${frames[index + 1].title}`}
              onKeyDown={(event) => {
                if (event.key !== "ArrowLeft" && event.key !== "ArrowRight") {
                  return;
                }

                event.preventDefault();
                event.stopPropagation();
                onResizePair(
                  frame.id,
                  frames[index + 1].id,
                  event.key === "ArrowLeft" ? -0.03 : 0.03,
                );
              }}
              onPointerDown={(event) => beginResize(event, frame.id, frames[index + 1].id)}
            />
          ) : null}
        </div>
      ))}
    </section>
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
