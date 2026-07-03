import { useEffect } from "react";
import { getCurrentWebview } from "@tauri-apps/api/webview";

type DropHandler = (frameId: string, paths: string[]) => void;
type PhysicalPoint = {
  x: number;
  y: number;
};

export function useNativeFileDrop(onDropPaths: DropHandler) {
  useEffect(() => {
    let isActive = true;
    let cleanup: (() => void) | undefined;

    void getCurrentWebview()
      .onDragDropEvent((event) => {
        const payload = event.payload;
        if (payload.type !== "drop" || payload.paths.length === 0) return;

        const cssPoint = toCssPoint(payload.position);
        if (!cssPoint) return;

        const target = document.elementFromPoint(cssPoint.x, cssPoint.y);
        const frameElement = target?.closest<HTMLElement>("[data-frame-id]");
        const frameId = frameElement?.dataset.frameId;

        if (frameId) {
          onDropPaths(frameId, payload.paths);
        }
      })
      .then((unlisten) => {
        if (isActive) {
          cleanup = unlisten;
        } else {
          unlisten();
        }
      })
      .catch((error) => {
        console.error("Failed to register native file drop listener", error);
      });

    return () => {
      isActive = false;
      cleanup?.();
    };
  }, [onDropPaths]);
}

function toCssPoint(position: PhysicalPoint) {
  const pixelRatio = window.devicePixelRatio || 1;
  const x = position.x / pixelRatio;
  const y = position.y / pixelRatio;

  if (!Number.isFinite(x) || !Number.isFinite(y)) {
    return null;
  }

  return { x, y };
}
