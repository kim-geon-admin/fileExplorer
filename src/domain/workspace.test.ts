import { describe, expect, it } from "vitest";
import {
  addFilesToFrame,
  addWorkFrame,
  coerceWorkspace,
  createDefaultWorkspace,
  deleteFrame,
  deleteSelectedFile,
  moveFileWithinFrame,
  moveFileToFrame,
  moveFrame,
  recordExecution,
  renameFrame,
  resizeAdjacentFrames,
  selectFile,
  setFrameLayoutRow,
  setFrameWidths,
  type ShortcutFrame,
} from "./workspace";

const workFrames = (frames: ShortcutFrame[]) =>
  frames.filter((frame) => frame.kind === "work");

describe("workspace domain state", () => {
  describe("coerceWorkspace", () => {
    it("returns the default workspace for invalid input", () => {
      expect(coerceWorkspace(null)).toEqual(createDefaultWorkspace());
      expect(coerceWorkspace("invalid")).toEqual(createDefaultWorkspace());
      expect(coerceWorkspace({})).toEqual(createDefaultWorkspace());
      expect(coerceWorkspace({ frames: [] })).toEqual(createDefaultWorkspace());
    });

    it("preserves a saved valid workspace while normalizing the recent frame name", () => {
      const saved = {
        selectedFrameId: "work-1",
        frames: [
          {
            id: "recent",
            kind: "recent",
            title: "Recent",
            width: 0.5,
            selectedItemId: null,
            items: [],
          },
          {
            id: "work-1",
            kind: "work",
            title: "Work",
            width: 0.5,
            selectedItemId: "item-1",
            items: [
              {
                id: "item-1",
                displayName: "Alpha.exe",
                path: "C:\\Apps\\Alpha.exe",
                iconColor: "#64748b",
                lastExecutedAt: null,
                executionCount: 0,
              },
            ],
          },
        ],
      };

      expect(coerceWorkspace(saved)).toEqual({
        ...saved,
        frames: [
          {
            ...saved.frames[0],
            title: "최근 사용 앱",
          },
          saved.frames[1],
        ],
      });
    });

    it("normalizes legacy recent frame names", () => {
      const recent = {
        id: "recent",
        kind: "recent",
        title: "자주쓰는 앱",
        width: 1,
        selectedItemId: null,
        items: [],
      };

      expect(coerceWorkspace({ frames: [recent] })).toEqual({
        selectedFrameId: "recent",
        frames: [{ ...recent, title: "최근 사용 앱" }],
      });
    });

    it("returns the default workspace when no recent frame remains", () => {
      const saved = {
        selectedFrameId: "work-1",
        frames: [
          {
            id: "work-1",
            kind: "work",
            title: "Work",
            width: 1,
            selectedItemId: null,
            items: [],
          },
        ],
      };

      expect(coerceWorkspace(saved)).toEqual(createDefaultWorkspace());
    });

    it("filters invalid frames when at least one recent frame remains", () => {
      const recent = {
        id: "recent",
        kind: "recent",
        title: "Recent",
        width: 1,
        selectedItemId: null,
        items: [],
      };
      const saved = {
        frames: [
          recent,
          {
            id: "broken",
            kind: "work",
            title: "Broken",
            width: "wide",
            selectedItemId: null,
            items: [],
          },
        ],
      };

      expect(coerceWorkspace(saved)).toEqual({
        selectedFrameId: "recent",
        frames: [{ ...recent, title: "최근 사용 앱" }],
      });
    });

    it("falls back to the first valid frame id when selection is missing", () => {
      const recent = {
        id: "recent",
        kind: "recent",
        title: "Recent",
        width: 1,
        selectedItemId: null,
        items: [],
      };

      expect(coerceWorkspace({ frames: [recent] })).toEqual({
        selectedFrameId: "recent",
        frames: [{ ...recent, title: "최근 사용 앱" }],
      });
    });

    it("falls back to recent when the selected frame is filtered out", () => {
      const recent = {
        id: "recent",
        kind: "recent",
        title: "Recent",
        width: 0.5,
        selectedItemId: null,
        items: [],
      };
      const saved = {
        selectedFrameId: "work-1",
        frames: [
          recent,
          {
            id: "work-1",
            kind: "work",
            title: "Work",
            width: 0.5,
            selectedItemId: 123,
            items: [],
          },
        ],
      };

      expect(coerceWorkspace(saved)).toEqual({
        selectedFrameId: "recent",
        frames: [{ ...recent, title: "최근 사용 앱" }],
      });
    });

    it("returns the default workspace when the recent frame id is not stable", () => {
      const saved = {
        selectedFrameId: "not-recent",
        frames: [
          {
            id: "not-recent",
            kind: "recent",
            title: "Recent",
            width: 1,
            selectedItemId: null,
            items: [],
          },
        ],
      };

      expect(coerceWorkspace(saved)).toEqual(createDefaultWorkspace());
    });

    it("rejects frames with non-positive or non-finite widths", () => {
      const saved = {
        selectedFrameId: "recent",
        frames: [
          {
            id: "recent",
            kind: "recent",
            title: "Recent",
            width: 0,
            selectedItemId: null,
            items: [],
          },
          {
            id: "work-1",
            kind: "work",
            title: "Work",
            width: Number.POSITIVE_INFINITY,
            selectedItemId: null,
            items: [],
          },
        ],
      };

      expect(coerceWorkspace(saved)).toEqual(createDefaultWorkspace());
    });

    it("returns the default workspace when the recent frame has malformed items", () => {
      const saved = {
        selectedFrameId: "recent",
        frames: [
          {
            id: "recent",
            kind: "recent",
            title: "Recent",
            width: 1,
            selectedItemId: null,
            items: [
              {
                id: "item-1",
                displayName: "Alpha.exe",
                path: "C:\\Apps\\Alpha.exe",
                iconColor: "#64748b",
                lastExecutedAt: null,
                executionCount: "once",
              },
            ],
          },
        ],
      };

      expect(coerceWorkspace(saved)).toEqual(createDefaultWorkspace());
    });
  });

  it("starts with only the recent frame selected", () => {
    const state = createDefaultWorkspace();

    expect(state.selectedFrameId).toBe("recent");
    expect(state.frames).toEqual([
      {
        id: "recent",
        kind: "recent",
        title: "최근 사용 앱",
        width: 1,
        selectedItemId: null,
        items: [],
      },
    ]);
  });

  it("adds a named work frame, selects it, and normalizes widths", () => {
    const state = addWorkFrame(createDefaultWorkspace(), "  Client Docs  ");
    const added = workFrames(state.frames)[0];

    expect(added).toMatchObject({
      kind: "work",
      title: "Client Docs",
      items: [],
      selectedItemId: null,
      width: 0.5,
    });
    expect(state.selectedFrameId).toBe(added.id);
    expect(state.frames.map((frame) => frame.width)).toEqual([0.5, 0.5]);
  });

  it("falls back when adding a work frame with a blank title", () => {
    const state = addWorkFrame(createDefaultWorkspace(), "   ");

    expect(workFrames(state.frames)[0].title).toBe("워크스페이스");
  });

  it("renames only work frames and ignores blank names", () => {
    const state = addWorkFrame(createDefaultWorkspace(), "Original");
    const workFrameId = workFrames(state.frames)[0].id;

    const renamed = renameFrame(state, workFrameId, "  Updated  ");
    const blankIgnored = renameFrame(renamed, workFrameId, " ");
    const recentIgnored = renameFrame(blankIgnored, "recent", "Changed");

    expect(recentIgnored.frames[0].title).toBe("최근 사용 앱");
    expect(recentIgnored.frames.find((frame) => frame.id === workFrameId)?.title).toBe(
      "Updated",
    );
  });

  it("deletes only work frames and normalizes widths", () => {
    const first = addWorkFrame(createDefaultWorkspace(), "First");
    const second = addWorkFrame(first, "Second");
    const [firstWork, secondWork] = workFrames(second.frames);

    const recentIgnored = deleteFrame(second, "recent");
    const deleted = deleteFrame(recentIgnored, firstWork.id);

    expect(recentIgnored.frames).toHaveLength(3);
    expect(deleted.frames.map((frame) => frame.id)).toEqual(["recent", secondWork.id]);
    expect(deleted.frames.map((frame) => frame.width)).toEqual([0.5, 0.5]);
    expect(deleted.selectedFrameId).toBe(secondWork.id);
  });

  it("moves work frames while the recent frame remains first", () => {
    const first = addWorkFrame(createDefaultWorkspace(), "First");
    const second = addWorkFrame(first, "Second");
    const third = addWorkFrame(second, "Third");
    const [firstWork, secondWork, thirdWork] = workFrames(third.frames);

    const moved = moveFrame(third, thirdWork.id, firstWork.id);
    const recentIgnored = moveFrame(moved, "recent", secondWork.id);

    expect(moved.frames.map((frame) => frame.id)).toEqual([
      "recent",
      thirdWork.id,
      firstWork.id,
      secondWork.id,
    ]);
    expect(recentIgnored.frames.map((frame) => frame.id)).toEqual(
      moved.frames.map((frame) => frame.id),
    );
  });

  it("moves work frames through forward and reverse sequences", () => {
    const first = addWorkFrame(createDefaultWorkspace(), "First");
    const second = addWorkFrame(first, "Second");
    const third = addWorkFrame(second, "Third");
    const [firstWork, secondWork, thirdWork] = workFrames(third.frames);

    const movedForward = moveFrame(third, firstWork.id, thirdWork.id);
    const movedBackward = moveFrame(movedForward, firstWork.id, secondWork.id);

    expect(movedForward.frames.map((frame) => frame.id)).toEqual([
      "recent",
      secondWork.id,
      thirdWork.id,
      firstWork.id,
    ]);
    expect(movedBackward.frames.map((frame) => frame.id)).toEqual([
      "recent",
      firstWork.id,
      secondWork.id,
      thirdWork.id,
    ]);
  });

  it("sets a work frame layout row without affecting the recent frame", () => {
    const state = addWorkFrame(createDefaultWorkspace(), "Docs");
    const workFrameId = workFrames(state.frames)[0].id;

    const movedDown = setFrameLayoutRow(state, workFrameId, 1);
    const recentIgnored = setFrameLayoutRow(movedDown, "recent", 1);
    const movedBackUp = setFrameLayoutRow(recentIgnored, workFrameId, 0);

    expect(movedDown.frames.find((frame) => frame.id === workFrameId)?.layoutRow).toBe(1);
    expect(recentIgnored.frames.find((frame) => frame.id === "recent")?.layoutRow).toBe(
      undefined,
    );
    expect(movedBackUp.frames.find((frame) => frame.id === workFrameId)?.layoutRow).toBe(0);
  });

  it("stores proportional frame widths by frame id", () => {
    const state = addWorkFrame(createDefaultWorkspace(), "Docs");
    const workFrameId = workFrames(state.frames)[0].id;

    const resized = setFrameWidths(state, [
      { frameId: "recent", width: 0.35 },
      { frameId: workFrameId, width: 0.65 },
      { frameId: "missing", width: 0.9 },
    ]);

    expect(resized.frames.map((frame) => frame.width)).toEqual([0.35, 0.65]);
  });

  it("resizes adjacent frames by ratio while keeping their total width stable", () => {
    const withFrames = addWorkFrame(addWorkFrame(createDefaultWorkspace(), "First"), "Second");
    const [firstWork, secondWork] = workFrames(withFrames.frames);
    const state = setFrameWidths(withFrames, [
      { frameId: "recent", width: 0.2 },
      { frameId: firstWork.id, width: 0.3 },
      { frameId: secondWork.id, width: 0.5 },
    ]);
    const [recent, resizedLeftTarget, resizedRightTarget] = state.frames;

    const resized = resizeAdjacentFrames(
      state,
      resizedLeftTarget.id,
      resizedRightTarget.id,
      0.08,
    );

    expect(resized.frames[0].width).toBe(0.2);
    expect(resized.frames[1].width).toBeCloseTo(0.38);
    expect(resized.frames[2].width).toBeCloseTo(0.42);
    expect(resized.frames[1].width + resized.frames[2].width).toBeCloseTo(
      resizedLeftTarget.width + resizedRightTarget.width,
    );
    expect(resized.frames[0]).toBe(recent);
  });

  it("resizes visual row neighbors even when they are not adjacent in storage order", () => {
    const state = {
      selectedFrameId: "bottom-left",
      frames: [
        {
          id: "recent",
          kind: "recent" as const,
          title: "최근 사용 앱",
          width: 0.25,
          selectedItemId: null,
          items: [],
        },
        {
          id: "bottom-left",
          kind: "work" as const,
          title: "Bottom left",
          width: 0.35,
          layoutRow: 1,
          selectedItemId: null,
          items: [],
        },
        {
          id: "top",
          kind: "work" as const,
          title: "Top",
          width: 0.25,
          selectedItemId: null,
          items: [],
        },
        {
          id: "bottom-right",
          kind: "work" as const,
          title: "Bottom right",
          width: 0.65,
          layoutRow: 1,
          selectedItemId: null,
          items: [],
        },
      ],
    };

    const resized = resizeAdjacentFrames(state, "bottom-left", "bottom-right", 0.08);
    const resizedBottomLeft = resized.frames.find((frame) => frame.id === "bottom-left");
    const resizedBottomRight = resized.frames.find((frame) => frame.id === "bottom-right");

    expect(resizedBottomLeft?.width).toBeCloseTo(0.43);
    expect(resizedBottomRight?.width).toBeCloseTo(0.57);
  });

  it("resizes narrow frame pairs when three frames share each visual row", () => {
    const narrowWidth = 1 / 6;
    const state = {
      selectedFrameId: "top-left",
      frames: [
        {
          id: "recent",
          kind: "recent" as const,
          title: "최근 앱",
          width: narrowWidth,
          selectedItemId: null,
          items: [],
        },
        {
          id: "top-left",
          kind: "work" as const,
          title: "위 왼쪽",
          width: narrowWidth,
          selectedItemId: null,
          items: [],
        },
        {
          id: "top-right",
          kind: "work" as const,
          title: "위 오른쪽",
          width: narrowWidth,
          selectedItemId: null,
          items: [],
        },
        {
          id: "bottom-left",
          kind: "work" as const,
          title: "아래 왼쪽",
          width: narrowWidth,
          layoutRow: 1,
          selectedItemId: null,
          items: [],
        },
        {
          id: "bottom-middle",
          kind: "work" as const,
          title: "아래 가운데",
          width: narrowWidth,
          layoutRow: 1,
          selectedItemId: null,
          items: [],
        },
        {
          id: "bottom-right",
          kind: "work" as const,
          title: "아래 오른쪽",
          width: narrowWidth,
          layoutRow: 1,
          selectedItemId: null,
          items: [],
        },
      ],
    };

    const resizedTop = resizeAdjacentFrames(state, "top-left", "top-right", -0.04);
    const resizedBottom = resizeAdjacentFrames(
      state,
      "bottom-left",
      "bottom-middle",
      -0.04,
    );

    expect(resizedTop.frames.find((frame) => frame.id === "top-left")?.width).toBeCloseTo(
      narrowWidth - 0.04,
    );
    expect(resizedTop.frames.find((frame) => frame.id === "top-right")?.width).toBeCloseTo(
      narrowWidth + 0.04,
    );
    expect(
      resizedBottom.frames.find((frame) => frame.id === "bottom-left")?.width,
    ).toBeCloseTo(narrowWidth - 0.04);
    expect(
      resizedBottom.frames.find((frame) => frame.id === "bottom-middle")?.width,
    ).toBeCloseTo(narrowWidth + 0.04);
  });

  it("enforces minimum widths when resizing adjacent frames", () => {
    const state = addWorkFrame(addWorkFrame(createDefaultWorkspace(), "First"), "Second");
    const [recent, firstWork, secondWork] = state.frames;

    const resizedLeft = resizeAdjacentFrames(state, firstWork.id, secondWork.id, -0.4);
    const resizedRight = resizeAdjacentFrames(state, firstWork.id, secondWork.id, 0.4);

    expect(resizedLeft.frames.map((frame) => frame.width)).toEqual([
      recent.width,
      0.12,
      firstWork.width + secondWork.width - 0.12,
    ]);
    expect(resizedRight.frames.map((frame) => frame.width)).toEqual([
      recent.width,
      firstWork.width + secondWork.width - 0.12,
      0.12,
    ]);
  });

  it("does not resize missing or non-neighbor frame pairs", () => {
    const state = addWorkFrame(addWorkFrame(createDefaultWorkspace(), "First"), "Second");
    const [recent, firstWork, secondWork] = state.frames;

    expect(resizeAdjacentFrames(state, recent.id, secondWork.id, 0.1)).toBe(state);
    expect(resizeAdjacentFrames(state, firstWork.id, "missing", 0.1)).toBe(state);
  });

  it("adds files to a work frame and avoids duplicate paths case-insensitively", () => {
    const state = addWorkFrame(createDefaultWorkspace(), "Tools");
    const frameId = workFrames(state.frames)[0].id;

    const updated = addFilesToFrame(state, frameId, [
      "C:\\Apps\\Alpha.exe",
      "C:\\Apps\\Beta.exe",
      "c:\\apps\\alpha.exe",
    ]);
    const frame = updated.frames.find((item) => item.id === frameId);

    expect(frame?.items).toEqual([
      expect.objectContaining({
        displayName: "Alpha.exe",
        path: "C:\\Apps\\Alpha.exe",
        iconColor: expect.any(String),
        lastExecutedAt: null,
        executionCount: 0,
      }),
      expect.objectContaining({
        displayName: "Beta.exe",
        path: "C:\\Apps\\Beta.exe",
        iconColor: expect.any(String),
        lastExecutedAt: null,
        executionCount: 0,
      }),
    ]);
    expect(frame?.items[0].id).toEqual(expect.any(String));
  });

  it("treats slash and backslash variants as duplicate paths in a work frame", () => {
    const state = addWorkFrame(createDefaultWorkspace(), "Tools");
    const frameId = workFrames(state.frames)[0].id;

    const updated = addFilesToFrame(state, frameId, [
      "C:\\Apps\\Alpha.exe",
      "C:/Apps/Alpha.exe",
    ]);
    const frame = updated.frames.find((item) => item.id === frameId);

    expect(frame?.items.map((item) => item.path)).toEqual(["C:\\Apps\\Alpha.exe"]);
  });

  it("does not add files to the recent frame", () => {
    const updated = addFilesToFrame(createDefaultWorkspace(), "recent", [
      "C:\\Apps\\Alpha.exe",
    ]);

    expect(updated.frames[0].items).toEqual([]);
  });

  it("selects one file and clears selection in other frames", () => {
    const withFrames = addWorkFrame(addWorkFrame(createDefaultWorkspace(), "First"), "Second");
    const [firstWork, secondWork] = workFrames(withFrames.frames);
    const withFiles = addFilesToFrame(
      addFilesToFrame(withFrames, firstWork.id, ["C:\\Apps\\Alpha.exe"]),
      secondWork.id,
      ["C:\\Apps\\Beta.exe"],
    );
    const alphaId = workFrames(withFiles.frames)[0].items[0].id;
    const betaId = workFrames(withFiles.frames)[1].items[0].id;

    const alphaSelected = selectFile(withFiles, firstWork.id, alphaId);
    const betaSelected = selectFile(alphaSelected, secondWork.id, betaId);

    expect(workFrames(betaSelected.frames)[0].selectedItemId).toBeNull();
    expect(workFrames(betaSelected.frames)[1].selectedItemId).toBe(betaId);
  });

  it("deletes the selected file only from work frames", () => {
    const withFrame = addWorkFrame(createDefaultWorkspace(), "Tools");
    const frameId = workFrames(withFrame.frames)[0].id;
    const withFiles = addFilesToFrame(withFrame, frameId, [
      "C:\\Apps\\Alpha.exe",
      "C:\\Apps\\Beta.exe",
    ]);
    const selectedId = workFrames(withFiles.frames)[0].items[0].id;

    const selected = selectFile(withFiles, frameId, selectedId);
    const deleted = deleteSelectedFile(selected, frameId);
    const recentIgnored = deleteSelectedFile(recordExecution(selected, "C:\\Apps\\Gamma.exe", "2026-07-03T00:00:00.000Z"), "recent");

    expect(workFrames(deleted.frames)[0].items.map((item) => item.displayName)).toEqual([
      "Beta.exe",
    ]);
    expect(workFrames(deleted.frames)[0].selectedItemId).toBeNull();
    expect(recentIgnored.frames[0].items).toHaveLength(1);
  });

  it("moves files within a frame", () => {
    const withFrame = addWorkFrame(createDefaultWorkspace(), "Tools");
    const frameId = workFrames(withFrame.frames)[0].id;
    const withFiles = addFilesToFrame(withFrame, frameId, [
      "C:\\Apps\\Alpha.exe",
      "C:\\Apps\\Beta.exe",
      "C:\\Apps\\Gamma.exe",
    ]);
    const [alpha, beta, gamma] = workFrames(withFiles.frames)[0].items;

    const moved = moveFileWithinFrame(withFiles, frameId, gamma.id, alpha.id);

    expect(workFrames(moved.frames)[0].items.map((item) => item.id)).toEqual([
      gamma.id,
      alpha.id,
      beta.id,
    ]);
  });

  it("moves files through forward and reverse sequences within a frame", () => {
    const withFrame = addWorkFrame(createDefaultWorkspace(), "Tools");
    const frameId = workFrames(withFrame.frames)[0].id;
    const withFiles = addFilesToFrame(withFrame, frameId, [
      "C:\\Apps\\Alpha.exe",
      "C:\\Apps\\Beta.exe",
      "C:\\Apps\\Gamma.exe",
    ]);
    const [alpha, beta, gamma] = workFrames(withFiles.frames)[0].items;

    const movedForward = moveFileWithinFrame(withFiles, frameId, alpha.id, gamma.id);
    const movedBackward = moveFileWithinFrame(movedForward, frameId, alpha.id, beta.id);

    expect(workFrames(movedForward.frames)[0].items.map((item) => item.id)).toEqual([
      beta.id,
      gamma.id,
      alpha.id,
    ]);
    expect(workFrames(movedBackward.frames)[0].items.map((item) => item.id)).toEqual([
      alpha.id,
      beta.id,
      gamma.id,
    ]);
  });

  it("moves a file from one work frame to another", () => {
    const withFrames = addWorkFrame(addWorkFrame(createDefaultWorkspace(), "First"), "Second");
    const [firstWork, secondWork] = workFrames(withFrames.frames);
    const withFiles = addFilesToFrame(
      addFilesToFrame(withFrames, firstWork.id, ["C:\\Apps\\Alpha.exe"]),
      secondWork.id,
      ["C:\\Apps\\Beta.exe"],
    );
    const alpha = workFrames(withFiles.frames)[0].items[0];

    const moved = moveFileToFrame(withFiles, firstWork.id, alpha.id, secondWork.id);
    const [firstAfterMove, secondAfterMove] = workFrames(moved.frames);

    expect(firstAfterMove.items).toEqual([]);
    expect(firstAfterMove.selectedItemId).toBeNull();
    expect(secondAfterMove.items.map((item) => item.displayName)).toEqual([
      "Beta.exe",
      "Alpha.exe",
    ]);
    expect(secondAfterMove.selectedItemId).toBe(alpha.id);
    expect(moved.selectedFrameId).toBe(secondWork.id);
  });

  it("does not move files within the recent frame", () => {
    const state = recordExecution(
      recordExecution(
        createDefaultWorkspace(),
        "C:\\Apps\\Alpha.exe",
        "2026-07-03T00:00:00.000Z",
      ),
      "C:\\Apps\\Beta.exe",
      "2026-07-03T01:00:00.000Z",
    );
    const [beta, alpha] = state.frames[0].items;

    const moved = moveFileWithinFrame(state, "recent", alpha.id, beta.id);

    expect(moved.frames[0].items.map((item) => item.id)).toEqual([beta.id, alpha.id]);
  });

  it("records execution in the recent frame, increments existing count, and caps history", () => {
    const firstExecution = recordExecution(
      createDefaultWorkspace(),
      "C:\\Apps\\Alpha.exe",
      "2026-07-03T00:00:00.000Z",
    );
    const secondExecution = recordExecution(
      firstExecution,
      "c:\\apps\\alpha.exe",
      "2026-07-03T01:00:00.000Z",
    );
    const filled = Array.from({ length: 31 }, (_, index) => `C:\\Apps\\App${index}.exe`).reduce(
      (state, path, index) => recordExecution(state, path, `2026-07-03T02:${String(index).padStart(2, "0")}:00.000Z`),
      secondExecution,
    );

    expect(secondExecution.frames[0].items[0]).toEqual(
      expect.objectContaining({
        displayName: "Alpha.exe",
        path: "C:\\Apps\\Alpha.exe",
        lastExecutedAt: "2026-07-03T01:00:00.000Z",
        executionCount: 2,
      }),
    );
    expect(filled.frames[0].items).toHaveLength(30);
    expect(filled.frames[0].items[0].displayName).toBe("App30.exe");
  });
});
