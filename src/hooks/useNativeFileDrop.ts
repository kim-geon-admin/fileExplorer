import { useEffect } from "react";
import { getCurrentWebview } from "@tauri-apps/api/webview";

type DropHandler = (frameId: string, paths: string[]) => void;

export function useNativeFileDrop(onDropPaths: DropHandler) {
  useEffect(() => {
    let isActive = true;
    let cleanup: (() => void) | undefined;

    void getCurrentWebview()
      .onDragDropEvent((event) => {
        const payload = event.payload;
        if (payload.type !== "drop" || payload.paths.length === 0) return;

        const target = document.elementFromPoint(
          payload.position.x,
          payload.position.y,
        );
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
