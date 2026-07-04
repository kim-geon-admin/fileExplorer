import type { MouseEvent, PointerEvent } from "react";
import type { ShortcutItem } from "../domain/workspace";
import { getFileIcon } from "../fileIcons";

type FileRowProps = {
  item: ShortcutItem;
  isSelected: boolean;
  canReorder: boolean;
  isDragging: boolean;
  hasDropEcho: boolean;
  onBeginDrag: (event: PointerEvent<HTMLElement>, item: ShortcutItem) => void;
  onSelect: () => void;
  onContextMenu: (event: MouseEvent<HTMLElement>, item: ShortcutItem) => void;
  onOpen: () => void;
};

export function FileRow({
  item,
  isSelected,
  canReorder,
  isDragging,
  hasDropEcho,
  onBeginDrag,
  onSelect,
  onContextMenu,
  onOpen,
}: FileRowProps) {
  const fileIcon = getFileIcon(item.path);

  return (
    <div
      className={[
        "file-row",
        isSelected ? "file-row--selected" : "",
        canReorder ? "file-row--reorderable" : "",
        isDragging ? "file-row--dragging" : "",
        hasDropEcho ? "file-row--drop-echo" : "",
      ]
        .filter(Boolean)
        .join(" ")}
      data-file-id={item.id}
      title={item.path}
      onContextMenu={(event) => onContextMenu(event, item)}
      onDoubleClick={onOpen}
      onPointerDown={canReorder ? (event) => onBeginDrag(event, item) : undefined}
    >
      {hasDropEcho ? <span className="file-row__motion-echo" aria-hidden="true" /> : null}
      <button
        className="file-row__main"
        type="button"
        onClick={onSelect}
      >
        {fileIcon ? (
          <img
            className="file-row__icon-image"
            src={fileIcon.src}
            alt={`${item.displayName} icon`}
          />
        ) : (
          <span
            className="file-row__icon"
            aria-hidden="true"
            style={{ backgroundColor: item.iconColor }}
          />
        )}
        <span className="file-row__content">
          <span className="file-row__name">{item.displayName}</span>
          <span className="file-row__path">{item.path}</span>
        </span>
        <span className="file-row__meta">{formatLastExecuted(item.lastExecutedAt)}</span>
      </button>
    </div>
  );
}

const lastExecutedFormatter = new Intl.DateTimeFormat("ko-KR", {
  month: "short",
  day: "numeric",
  hour: "2-digit",
  minute: "2-digit",
});

function formatLastExecuted(value: string | null) {
  if (!value) return "";

  const date = new Date(value);
  if (Number.isNaN(date.getTime())) return "";

  return lastExecutedFormatter.format(date);
}
