import { render } from "@testing-library/react";
import { afterEach, describe, expect, it, vi } from "vitest";
import { useAutoSave } from "./useAutoSave";

type Deferred = {
  promise: Promise<void>;
  resolve: () => void;
};

function TestAutoSave({
  value,
  save,
}: {
  value: number;
  save: (value: number) => Promise<void>;
}) {
  useAutoSave(value, save, true);
  return null;
}

function createDeferred(): Deferred {
  let resolve: () => void = () => undefined;
  const promise = new Promise<void>((done) => {
    resolve = done;
  });

  return { promise, resolve };
}

async function flushPromises() {
  await Promise.resolve();
  await Promise.resolve();
}

describe("useAutoSave", () => {
  afterEach(() => {
    vi.useRealTimers();
  });

  it("serializes saves and writes the latest pending value after an in-flight save", async () => {
    vi.useFakeTimers();
    const firstSave = createDeferred();
    const secondSave = createDeferred();
    const save = vi
      .fn<Parameters<typeof TestAutoSave>[0]["save"]>()
      .mockReturnValueOnce(firstSave.promise)
      .mockReturnValueOnce(secondSave.promise);

    const { rerender } = render(<TestAutoSave value={0} save={save} />);

    rerender(<TestAutoSave value={1} save={save} />);
    vi.advanceTimersByTime(350);
    expect(save).toHaveBeenCalledTimes(1);
    expect(save).toHaveBeenLastCalledWith(1);

    rerender(<TestAutoSave value={2} save={save} />);
    vi.advanceTimersByTime(350);
    rerender(<TestAutoSave value={3} save={save} />);
    vi.advanceTimersByTime(350);
    expect(save).toHaveBeenCalledTimes(1);

    firstSave.resolve();
    await flushPromises();

    expect(save).toHaveBeenCalledTimes(2);
    expect(save).toHaveBeenLastCalledWith(3);

    secondSave.resolve();
    await flushPromises();
  });
});
