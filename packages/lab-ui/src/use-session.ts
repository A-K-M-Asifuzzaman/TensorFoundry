import { EMPTY, Session, type SessionView, type WorkerLike } from "@tensorfoundry/runtime/client";
import { useEffect, useState, useSyncExternalStore } from "react";

const nothing = () => () => {};

/**
 * One session for the life of a component. The worker starts with the first experiment and ends
 * with the component. `createWorker` is a function of the page, because bundlers find a worker file
 * only where `new Worker(new URL(...))` is written.
 */
export function useSession(createWorker: () => WorkerLike): [Session | null, SessionView] {
  const [session, setSession] = useState<Session | null>(null);
  useEffect(() => {
    const created = new Session(createWorker);
    setSession(created);
    return () => created.dispose();
  }, [createWorker]);
  const read = () => session?.view ?? EMPTY;
  return [session, useSyncExternalStore(session?.subscribe ?? nothing, read, () => EMPTY)];
}
