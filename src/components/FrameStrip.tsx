import { useEffect, useRef, type PointerEvent as ReactPointerEvent } from "react";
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
};

type FrameDragState = {
  activeFrameId: string;
  lastOverFrameId: string;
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

  useEffect(() => {
    const handlePointerMove = (event: globalThis.PointerEvent) => {
      const currentResize = resizeDrag.current;
      if (currentResize) {
        const deltaRatio = (event.clientX - currentResize.lastX) / currentResize.stripWidth;
        resizeDrag.current = { ...currentResize, lastX: event.clientX };
        onResizePair(currentResize.leftFrameId, currentResize.rightFrameId, deltaRatio);
        return;
      }

      const currentFrameDrag = frameDrag.current;
      if (!currentFrameDrag) {
        return;
      }

      const target = document
        .elementFromPoint(event.clientX, event.clientY)
        ?.closest<HTMLElement>("[data-frame-id]");
      const overFrameId = target?.dataset.frameId;
      if (
        !overFrameId ||
        overFrameId === currentFrameDrag.activeFrameId ||
        overFrameId === currentFrameDrag.lastOverFrameId
      ) {
        return;
      }

      frameDrag.current = { ...currentFrameDrag, lastOverFrameId: overFrameId };
      onMoveFrame(currentFrameDrag.activeFrameId, overFrameId);
    };

    const stopDragging = () => {
      resizeDrag.current = null;
      frameDrag.current = null;
    };

    window.addEventListener("pointermove", handlePointerMove);
    window.addEventListener("pointerup", stopDragging);
    window.addEventListener("pointercancel", stopDragging);

    return () => {
      window.removeEventListener("pointermove", handlePointerMove);
      window.removeEventListener("pointerup", stopDragging);
      window.removeEventListener("pointercancel", stopDragging);
    };
  }, [onMoveFrame, onResizePair]);

  const beginResize = (
    event: ReactPointerEvent<HTMLButtonElement>,
    leftFrameId: string,
    rightFrameId: string,
  ) => {
    event.preventDefault();
    event.stopPropagation();
    const stripWidth = stripRef.current?.getBoundingClientRect().width ?? 0;
    if (stripWidth <= 0) return;

    resizeDrag.current = {
      leftFrameId,
      rightFrameId,
      lastX: event.clientX,
      stripWidth,
    };
  };

  const beginFrameDrag = (event: ReactPointerEvent<HTMLButtonElement>, frameId: string) => {
    event.preventDefault();
    event.stopPropagation();
    frameDrag.current = {
      activeFrameId: frameId,
      lastOverFrameId: frameId,
    };
  };

  return (
    <section ref={stripRef} className="frame-strip" aria-label="Shortcut frames">
      {frames.map((frame, index) => (
        <div
          className="frame-strip__slot"
          key={frame.id}
          style={{ flexBasis: `${frame.width * 100}%` }}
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
            onMoveFileWithinFrame={onMoveFileWithinFrame}
          />
          {index < frames.length - 1 ? (
            <button
              className="frame-resize-handle"
              type="button"
              aria-label="Resize frames"
              onPointerDown={(event) => beginResize(event, frame.id, frames[index + 1].id)}
            />
          ) : null}
        </div>
      ))}
    </section>
  );
}
