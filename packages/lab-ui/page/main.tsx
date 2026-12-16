/**
 * A page for tests and for trying the laboratory by hand: `pnpm --filter @tensorfoundry/lab-ui dev`.
 * It is not part of the site. `?slow` makes every step take 5 ms.
 */
import { StrictMode } from "react";
import { createRoot } from "react-dom/client";
import { GradientDescentLab } from "../src";

const slow = new URLSearchParams(location.search).has("slow");
const createWorker = () =>
  slow
    ? new Worker(new URL("./slow.worker.ts", import.meta.url), { type: "module" })
    : new Worker(new URL("../src/worker.ts", import.meta.url), { type: "module" });

createRoot(document.getElementById("root") as HTMLElement).render(
  <StrictMode>
    <h1>Test page: PL-04</h1>
    <GradientDescentLab createWorker={createWorker} />
  </StrictMode>,
);
