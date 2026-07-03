import { useEffect, useRef } from "react";

type PendingValue<T> = {
  hasValue: boolean;
  value: T | null;
};

export function useAutoSave<T>(
  value: T,
  save: (value: T) => Promise<void>,
  enabled: boolean,
) {
  const firstRun = useRef(true);
  const saveRef = useRef(save);
  const pendingValue = useRef<PendingValue<T>>({ hasValue: false, value: null });
  const isSaving = useRef(false);
  const pumpRef = useRef<() => void>(() => undefined);

  useEffect(() => {
    saveRef.current = save;
  }, [save]);

  pumpRef.current = () => {
    if (isSaving.current || !pendingValue.current.hasValue) {
      return;
    }

    const nextValue = pendingValue.current.value as T;
    pendingValue.current = { hasValue: false, value: null };
    isSaving.current = true;

    void saveRef
      .current(nextValue)
      .catch((error) => {
        console.error("Failed to autosave workspace", error);
      })
      .finally(() => {
        isSaving.current = false;
        pumpRef.current();
      });
  };

  useEffect(() => {
    if (!enabled) return;
    if (firstRun.current) {
      firstRun.current = false;
      return;
    }

    const timeout = window.setTimeout(() => {
      pendingValue.current = { hasValue: true, value };
      pumpRef.current();
    }, 350);

    return () => window.clearTimeout(timeout);
  }, [enabled, value]);
}
