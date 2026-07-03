type ToolbarProps = {
  status: string;
  canDeleteFrame: boolean;
  onAddFrame: () => void;
  onDeleteFrame: () => void;
};

export function Toolbar({
  status,
  canDeleteFrame,
  onAddFrame,
  onDeleteFrame,
}: ToolbarProps) {
  return (
    <header className="toolbar">
      <div className="toolbar__identity">
        <h1>File Shortcut Manager</h1>
        <span className="toolbar__status" aria-live="polite">
          {status}
        </span>
      </div>
      <div className="toolbar__actions">
        <button className="button button--primary" type="button" onClick={onAddFrame}>
          + 작업문서 프레임
        </button>
        <button
          className="button button--danger"
          type="button"
          onClick={onDeleteFrame}
          disabled={!canDeleteFrame}
        >
          프레임 삭제
        </button>
      </div>
    </header>
  );
}
