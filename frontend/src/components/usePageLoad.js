import { useCallback, useEffect, useRef } from "react";

export default function usePageLoad(load) {
  const currentRequest = useRef(null);
  const activeLoad = useRef(null);

  const reload = useCallback(() => {
    if (activeLoad.current !== load) return;
    currentRequest.current?.abort();
    const controller = new AbortController();
    currentRequest.current = controller;
    return load(controller.signal);
  }, [load]);

  useEffect(() => {
    activeLoad.current = load;
    // Let the first effect settle before starting a request in Strict Mode.
    const timer = setTimeout(reload, 0);
    return () => {
      clearTimeout(timer);
      activeLoad.current = null;
      currentRequest.current?.abort();
    };
  }, [load, reload]);

  return reload;
}
