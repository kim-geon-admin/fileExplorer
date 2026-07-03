import type { KeyboardEvent, PointerEvent } from "react";
import type { ShortcutItem } from "../domain/workspace";

type FileRowProps = {
  item: ShortcutItem;
  isSelected: boolean;
  canReorder: boolean;
  onBeginDrag: (event: PointerEvent<HTMLButtonElement>, itemId: string) => void;
  onDragKeyDown: (event: KeyboardEvent<HTMLButtonElement>, itemId: string) => void;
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
  return (
    <div
      className={`file-row${isSelected ? " file-row--selected" : ""}${
        canReorder ? " file-row--reorderable" : ""
      }`}
      data-file-id={item.id}
      title={item.path}
    >
      {canReorder ? (
        <button
          className="file-row__drag-handle"
          type="button"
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
        </button>
      ) : null}
      <button
        className="file-row__main"
        type="button"
        onClick={onSelect}
        onDoubleClick={onOpen}
      >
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
