import { useEffect, useRef } from "react";

export function useAutoSave<T>(
  value: T,
  save: (value: T) => Promise<void>,
  enabled: boolean,
) {
  const firstRun = useRef(true);

  useEffect(() => {
    if (!enabled) return;
    if (firstRun.current) {
      firstRun.current = false;
      return;
    }

    const timeout = window.setTimeout(() => {
      void save(value);
    }, 350);

    return () => window.clearTimeout(timeout);
  }, [enabled, save, value]);
}
