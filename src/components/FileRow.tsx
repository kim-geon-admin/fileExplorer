import type { KeyboardEvent, PointerEvent } from "react";
import type { ShortcutItem } from "../domain/workspace";

type FileRowProps = {
  item: ShortcutItem;
  isSelected: boolean;
  canReorder: boolean;
  onBeginDrag: (event: PointerEvent<HTMLElement>, itemId: string) => void;
  onDragKeyDown: (event: KeyboardEvent<HTMLElement>, itemId: string) => void;
  onSelect: () => void;
  onOpen: () => void;
};

export function FileRow({
  item,
  isSelected,
  canReorder,
  onBeginDrag,
  onDragKeyDown,
  onSelect,
  onOpen,
}: FileRowProps) {
  const handleRowKeyDown = (event: KeyboardEvent<HTMLDivElement>) => {
    if (event.key === "Enter") {
      event.preventDefault();
      onOpen();
      return;
    }

    if (event.key === " ") {
      event.preventDefault();
      onSelect();
    }
  };

  return (
    <div
      className={`file-row${isSelected ? " file-row--selected" : ""}${
        canReorder ? " file-row--reorderable" : ""
      }`}
      data-file-id={item.id}
      role="button"
      tabIndex={0}
      onClick={onSelect}
      onDoubleClick={onOpen}
      onKeyDown={handleRowKeyDown}
      title={item.path}
    >
      {canReorder ? (
        <span
          className="file-row__drag-handle"
          role="button"
          tabIndex={0}
          aria-label={`Move file ${item.displayName}`}
          title="Move file"
          onClick={(event) => event.stopPropagation()}
          onKeyDown={(event) => {
            if (event.key === "Enter" || event.key === " ") {
              event.preventDefault();
              event.stopPropagation();
              return;
            }

            onDragKeyDown(event, item.id);
          }}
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
