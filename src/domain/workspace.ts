export type FrameKind = "recent" | "work";

export type ShortcutItem = {
  id: string;
  displayName: string;
  path: string;
  iconColor: string;
  lastExecutedAt: string | null;
  executionCount: number;
};

export type ShortcutFrame = {
  id: string;
  kind: FrameKind;
  title: string;
  width: number;
  layoutRow?: number;
  selectedItemId: string | null;
  items: ShortcutItem[];
};

export type WorkspaceState = {
  selectedFrameId: string;
  frames: ShortcutFrame[];
};

export type FrameWidthUpdate = {
  frameId: string;
  width: number;
};

const RECENT_FRAME_ID = "recent";
const DEFAULT_RECENT_TITLE = "최근 사용 앱";
const DEFAULT_WORK_TITLE = "워크스페이스";
const PLACEHOLDER_ICON_COLOR = "#64748b";
const MAX_RECENT_ITEMS = 30;
const MIN_FRAME_WIDTH = 0.12;

export const createId = (prefix = "id") => {
  const randomId =
    typeof crypto !== "undefined" && typeof crypto.randomUUID === "function"
      ? crypto.randomUUID()
      : `${Date.now().toString(36)}-${Math.random().toString(36).slice(2)}`;

  return `${prefix}-${randomId}`;
};

export const createDefaultWorkspace = (): WorkspaceState => ({
  selectedFrameId: RECENT_FRAME_ID,
  frames: [
    {
      id: RECENT_FRAME_ID,
      kind: "recent",
      title: DEFAULT_RECENT_TITLE,
      width: 1,
      selectedItemId: null,
      items: [],
    },
  ],
});

export function coerceWorkspace(value: unknown): WorkspaceState {
  if (!value || typeof value !== "object") {
    return createDefaultWorkspace();
  }

  const maybe = value as Partial<WorkspaceState>;
  if (!Array.isArray(maybe.frames) || maybe.frames.length === 0) {
    return createDefaultWorkspace();
  }

  const frames = maybe.frames.filter(isShortcutFrame).map(normalizeRecentFrame);
  const recentFrame = frames.find(
    (frame) => frame.kind === "recent" && frame.id === RECENT_FRAME_ID,
  );
  if (!recentFrame) {
    return createDefaultWorkspace();
  }
  const selectedFrame = frames.find((frame) => frame.id === maybe.selectedFrameId);

  return {
    selectedFrameId: selectedFrame?.id ?? recentFrame.id,
    frames,
  };
}

const normalizeRecentFrame = (frame: ShortcutFrame): ShortcutFrame =>
  frame.kind === "recent" && frame.id === RECENT_FRAME_ID
    ? { ...frame, title: DEFAULT_RECENT_TITLE }
    : frame;

export const addWorkFrame = (state: WorkspaceState, rawTitle: string): WorkspaceState => {
  const title = normalizeWorkTitle(rawTitle);
  const frame: ShortcutFrame = {
    id: createId("frame"),
    kind: "work",
    title,
    width: 1,
    selectedItemId: null,
    items: [],
  };
  const frames = normalizeFrameWidths([...state.frames, frame]);

  return {
    ...state,
    selectedFrameId: frame.id,
    frames,
  };
};

export const renameFrame = (
  state: WorkspaceState,
  frameId: string,
  rawTitle: string,
): WorkspaceState => {
  const title = rawTitle.trim();
  if (!title) {
    return state;
  }

  return {
    ...state,
    frames: state.frames.map((frame) =>
      frame.id === frameId && frame.kind === "work" ? { ...frame, title } : frame,
    ),
  };
};

export const deleteFrame = (state: WorkspaceState, frameId: string): WorkspaceState => {
  const target = state.frames.find((frame) => frame.id === frameId);
  if (!target || target.kind !== "work") {
    return state;
  }

  const frames = normalizeFrameWidths(state.frames.filter((frame) => frame.id !== frameId));

  return {
    ...state,
    selectedFrameId:
      state.selectedFrameId === frameId ? RECENT_FRAME_ID : state.selectedFrameId,
    frames,
  };
};

export const moveFrame = (
  state: WorkspaceState,
  activeFrameId: string,
  overFrameId: string,
): WorkspaceState => {
  const workFrames = state.frames.filter((frame) => frame.kind === "work");
  const activeIndex = workFrames.findIndex((frame) => frame.id === activeFrameId);
  const overIndex = workFrames.findIndex((frame) => frame.id === overFrameId);

  if (activeIndex === -1 || overIndex === -1 || activeIndex === overIndex) {
    return state;
  }

  const reorderedWorkFrames = moveArrayItem(workFrames, activeIndex, overIndex);
  const recentFrame = state.frames.find((frame) => frame.id === RECENT_FRAME_ID);

  return {
    ...state,
    frames: recentFrame ? [recentFrame, ...reorderedWorkFrames] : reorderedWorkFrames,
  };
};

export const setFrameLayoutRow = (
  state: WorkspaceState,
  frameId: string,
  layoutRow: number,
): WorkspaceState => {
  const target = state.frames.find((frame) => frame.id === frameId);
  if (target?.kind !== "work" || !Number.isInteger(layoutRow) || layoutRow < 0) {
    return state;
  }

  return {
    ...state,
    frames: state.frames.map((frame) =>
      frame.id === frameId ? { ...frame, layoutRow } : frame,
    ),
  };
};

export const setFrameWidths = (
  state: WorkspaceState,
  updates: FrameWidthUpdate[],
): WorkspaceState => {
  const widthByFrameId = new Map(updates.map((update) => [update.frameId, update.width]));

  return {
    ...state,
    frames: state.frames.map((frame) =>
      widthByFrameId.has(frame.id)
        ? { ...frame, width: widthByFrameId.get(frame.id) ?? frame.width }
        : frame,
    ),
  };
};

export function resizeAdjacentFrames(
  state: WorkspaceState,
  leftFrameId: string,
  rightFrameId: string,
  deltaRatio: number,
): WorkspaceState {
  const leftIndex = state.frames.findIndex((frame) => frame.id === leftFrameId);
  const rightIndex = state.frames.findIndex((frame) => frame.id === rightFrameId);

  if (
    leftIndex === -1 ||
    rightIndex === -1 ||
    !areVisualRowNeighbors(state.frames, leftIndex, rightIndex) ||
    !Number.isFinite(deltaRatio)
  ) {
    return state;
  }

  const leftFrame = state.frames[leftIndex];
  const rightFrame = state.frames[rightIndex];
  const pairWidth = leftFrame.width + rightFrame.width;
  const minWidth = Math.min(MIN_FRAME_WIDTH, pairWidth / 2);
  const nextLeftWidth = clamp(leftFrame.width + deltaRatio, minWidth, pairWidth - minWidth);
  const nextRightWidth = pairWidth - nextLeftWidth;

  if (nextLeftWidth === leftFrame.width && nextRightWidth === rightFrame.width) {
    return state;
  }

  return {
    ...state,
    frames: state.frames.map((frame, index) => {
      if (index === leftIndex) {
        return { ...frame, width: nextLeftWidth };
      }
      if (index === rightIndex) {
        return { ...frame, width: nextRightWidth };
      }
      return frame;
    }),
  };
}

const getFrameLayoutRow = (frame: ShortcutFrame) =>
  Number.isInteger(frame.layoutRow) && (frame.layoutRow ?? 0) > 0 ? frame.layoutRow ?? 0 : 0;

const areVisualRowNeighbors = (
  frames: ShortcutFrame[],
  leftIndex: number,
  rightIndex: number,
) => {
  const leftFrame = frames[leftIndex];
  const rightFrame = frames[rightIndex];
  const row = getFrameLayoutRow(leftFrame);

  if (row !== getFrameLayoutRow(rightFrame)) {
    return false;
  }

  const startIndex = Math.min(leftIndex, rightIndex);
  const endIndex = Math.max(leftIndex, rightIndex);

  return frames
    .slice(startIndex + 1, endIndex)
    .every((frame) => getFrameLayoutRow(frame) !== row);
};

export const addFilesToFrame = (
  state: WorkspaceState,
  frameId: string,
  paths: string[],
): WorkspaceState => {
  return updateFrame(state, frameId, (frame) => {
    if (frame.kind !== "work") {
      return frame;
    }

    const existingPaths = new Set(frame.items.map((item) => normalizePathKey(item.path)));
    const newItems = paths.reduce<ShortcutItem[]>((items, path) => {
      const pathKey = normalizePathKey(path);
      if (existingPaths.has(pathKey)) {
        return items;
      }

      existingPaths.add(pathKey);
      return [...items, createShortcutItem(path)];
    }, []);

    if (newItems.length === 0) {
      return frame;
    }

    return {
      ...frame,
      items: [...frame.items, ...newItems],
    };
  });
};

export const selectFile = (
  state: WorkspaceState,
  frameId: string,
  itemId: string,
): WorkspaceState => {
  const targetFrame = state.frames.find((frame) => frame.id === frameId);
  const targetItem = targetFrame?.items.some((item) => item.id === itemId);

  if (!targetItem) {
    return state;
  }

  return {
    ...state,
    frames: state.frames.map((frame) => ({
      ...frame,
      selectedItemId: frame.id === frameId ? itemId : null,
    })),
  };
};

export const deleteSelectedFile = (
  state: WorkspaceState,
  frameId: string,
): WorkspaceState => {
  return updateFrame(state, frameId, (frame) => {
    if (frame.kind !== "work" || !frame.selectedItemId) {
      return frame;
    }

    return {
      ...frame,
      selectedItemId: null,
      items: frame.items.filter((item) => item.id !== frame.selectedItemId),
    };
  });
};

export const moveFileWithinFrame = (
  state: WorkspaceState,
  frameId: string,
  activeItemId: string,
  overItemId: string,
): WorkspaceState => {
  return updateFrame(state, frameId, (frame) => {
    if (frame.kind !== "work") {
      return frame;
    }

    const activeIndex = frame.items.findIndex((item) => item.id === activeItemId);
    const overIndex = frame.items.findIndex((item) => item.id === overItemId);

    if (activeIndex === -1 || overIndex === -1 || activeIndex === overIndex) {
      return frame;
    }

    return {
      ...frame,
      items: moveArrayItem(frame.items, activeIndex, overIndex),
    };
  });
};

export const moveFileToFrame = (
  state: WorkspaceState,
  sourceFrameId: string,
  itemId: string,
  targetFrameId: string,
): WorkspaceState => {
  if (sourceFrameId === targetFrameId) {
    return state;
  }

  const sourceFrame = state.frames.find((frame) => frame.id === sourceFrameId);
  const targetFrame = state.frames.find((frame) => frame.id === targetFrameId);
  if (sourceFrame?.kind !== "work" || targetFrame?.kind !== "work") {
    return state;
  }

  const movingItem = sourceFrame.items.find((item) => item.id === itemId);
  if (!movingItem) {
    return state;
  }

  const existingTargetItem = targetFrame.items.find(
    (item) => normalizePathKey(item.path) === normalizePathKey(movingItem.path),
  );

  return {
    ...state,
    selectedFrameId: targetFrame.id,
    frames: state.frames.map((frame) => {
      if (frame.id === sourceFrame.id) {
        return {
          ...frame,
          selectedItemId: frame.selectedItemId === itemId ? null : frame.selectedItemId,
          items: frame.items.filter((item) => item.id !== itemId),
        };
      }

      if (frame.id === targetFrame.id) {
        return {
          ...frame,
          selectedItemId: existingTargetItem?.id ?? movingItem.id,
          items: existingTargetItem ? frame.items : [...frame.items, movingItem],
        };
      }

      return frame;
    }),
  };
};

export const recordExecution = (
  state: WorkspaceState,
  path: string,
  executedAt: string,
): WorkspaceState => {
  return updateFrame(state, RECENT_FRAME_ID, (frame) => {
    const pathKey = normalizePathKey(path);
    const existing = frame.items.find((item) => normalizePathKey(item.path) === pathKey);
    const remainingItems = frame.items.filter((item) => normalizePathKey(item.path) !== pathKey);
    const executedItem: ShortcutItem = existing
      ? {
          ...existing,
          lastExecutedAt: executedAt,
          executionCount: existing.executionCount + 1,
        }
      : {
          ...createShortcutItem(path),
          lastExecutedAt: executedAt,
          executionCount: 1,
        };

    return {
      ...frame,
      items: [executedItem, ...remainingItems].slice(0, MAX_RECENT_ITEMS),
    };
  });
};

const normalizeWorkTitle = (rawTitle: string) => rawTitle.trim() || DEFAULT_WORK_TITLE;

const isShortcutFrame = (value: unknown): value is ShortcutFrame => {
  if (!value || typeof value !== "object") {
    return false;
  }

  const frame = value as Partial<ShortcutFrame>;
  return (
    typeof frame.id === "string" &&
    (frame.kind === "recent" || frame.kind === "work") &&
    typeof frame.title === "string" &&
    typeof frame.width === "number" &&
    Number.isFinite(frame.width) &&
    frame.width > 0 &&
    (frame.layoutRow === undefined ||
      (typeof frame.layoutRow === "number" &&
        Number.isInteger(frame.layoutRow) &&
        frame.layoutRow >= 0)) &&
    (frame.selectedItemId === null || typeof frame.selectedItemId === "string") &&
    Array.isArray(frame.items) &&
    frame.items.every(isShortcutItem)
  );
};

const isShortcutItem = (value: unknown): value is ShortcutItem => {
  if (!value || typeof value !== "object") {
    return false;
  }

  const item = value as Partial<ShortcutItem>;
  return (
    typeof item.id === "string" &&
    typeof item.displayName === "string" &&
    typeof item.path === "string" &&
    typeof item.iconColor === "string" &&
    (item.lastExecutedAt === null || typeof item.lastExecutedAt === "string") &&
    typeof item.executionCount === "number"
  );
};

const normalizeFrameWidths = (frames: ShortcutFrame[]) => {
  const width = frames.length > 0 ? 1 / frames.length : 1;
  return frames.map((frame) => ({ ...frame, width }));
};

const normalizePathKey = (path: string) => path.replace(/\//g, "\\").toLowerCase();

const clamp = (value: number, min: number, max: number) =>
  Math.min(Math.max(value, min), max);

const getDisplayName = (path: string) => {
  const normalizedPath = path.replace(/\\/g, "/");
  const parts = normalizedPath.split("/").filter(Boolean);
  return parts[parts.length - 1] ?? path;
};

const createShortcutItem = (path: string): ShortcutItem => ({
  id: createId("item"),
  displayName: getDisplayName(path),
  path,
  iconColor: PLACEHOLDER_ICON_COLOR,
  lastExecutedAt: null,
  executionCount: 0,
});

const updateFrame = (
  state: WorkspaceState,
  frameId: string,
  update: (frame: ShortcutFrame) => ShortcutFrame,
): WorkspaceState => ({
  ...state,
  frames: state.frames.map((frame) => (frame.id === frameId ? update(frame) : frame)),
});

const moveArrayItem = <T>(items: T[], fromIndex: number, toIndex: number) => {
  const result = [...items];
  const [item] = result.splice(fromIndex, 1);
  result.splice(toIndex, 0, item);
  return result;
};
