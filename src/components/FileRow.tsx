import type { PointerEvent } from "react";
import type { ShortcutItem } from "../domain/workspace";

type FileRowProps = {
  item: ShortcutItem;
  isSelected: boolean;
  canReorder: boolean;
  onBeginDrag: (event: PointerEvent<HTMLElement>, itemId: string) => void;
  onSelect: () => void;
  onOpen: () => void;
};

export function FileRow({
  item,
  isSelected,
  canReorder,
  onBeginDrag,
  onSelect,
  onOpen,
}: FileRowProps) {
  return (
    <button
      className={`file-row${isSelected ? " file-row--selected" : ""}${
        canReorder ? " file-row--reorderable" : ""
      }`}
      type="button"
      data-file-id={item.id}
      onClick={onSelect}
      onDoubleClick={onOpen}
      title={item.path}
    >
      {canReorder ? (
        <span
          className="file-row__drag-handle"
          aria-label="Move file"
          title="Move file"
          onClick={(event) => event.stopPropagation()}
          onPointerDown={(event) => onBeginDrag(event, item.id)}
        >
          ::
        </span>
      ) : null}
      <span
        className="file-row__icon"
        aria-hidden="true"
        style={{ backgroundColor: item.iconColor }}
      />
      <span className="file-row__content">
        <span className="file-row__name">{item.displayName}</span>
        <span className="file-row__path">{item.path}</span>
      </span>
      <span className="file-row__meta">{formatLastExecuted(item.lastExecutedAt)}</span>
    </button>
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
