type ToolbarProps = {
  status: string;
  canDeleteFrame: boolean;
  onAddFrame: () => void;
  onDeleteFrame: () => void;
  onSendToTray: () => void;
};

export function Toolbar({
  status,
  canDeleteFrame,
  onAddFrame,
  onDeleteFrame,
  onSendToTray,
}: ToolbarProps) {
  return (
    <header className="toolbar">
      <div className="toolbar__identity">
        <img className="toolbar__brand-image" src="/representative-icon.png" alt="대표 이미지" />
        <div className="toolbar__title-stack">
          <h1>File Shortcut Manager</h1>
          <span className="toolbar__status" aria-live="polite">
            {status}
          </span>
        </div>
      </div>
      <div className="toolbar__actions">
        <button className="button button--primary" type="button" onClick={onAddFrame}>
          + 워크스페이스
        </button>
        <button
          className="button button--danger"
          type="button"
          onClick={onDeleteFrame}
          disabled={!canDeleteFrame}
        >
          워크스페이스 삭제
        </button>
        <button className="button button--icon" type="button" onClick={onSendToTray} title="Tray">
          <svg
            className="toolbar__tray-icon"
            aria-hidden="true"
            viewBox="0 0 24 24"
            focusable="false"
          >
            <path d="M5 14.5V18c0 .55.45 1 1 1h12c.55 0 1-.45 1-1v-3.5" />
            <path d="M7 14.5h2.3l1.2 1.5h3l1.2-1.5H17" />
            <path d="M12 5v7" />
            <path d="m8.8 9.1 3.2 3.2 3.2-3.2" />
          </svg>
          <span>Tray</span>
        </button>
      </div>
    </header>
  );
}
