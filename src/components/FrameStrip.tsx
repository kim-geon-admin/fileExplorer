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
}: FrameStripProps) {
  return (
    <section className="frame-strip" aria-label="Shortcut frames">
      {frames.map((frame) => (
        <ShortcutFrame
          key={frame.id}
          frame={frame}
          isSelected={frame.id === selectedFrameId}
          onSelectFrame={onSelectFrame}
          onRenameFrame={onRenameFrame}
          onAddFiles={onAddFiles}
          onDeleteSelectedFile={onDeleteSelectedFile}
          onSelectFile={onSelectFile}
          onOpenFile={onOpenFile}
        />
      ))}
    </section>
  );
}
