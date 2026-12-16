import { GradientDescentLab } from "@tensorfoundry/lab-ui";

const createWorker = () =>
  new Worker(new URL("./lab.worker.ts", import.meta.url), { type: "module" });

export const LabIsland = () => <GradientDescentLab createWorker={createWorker} />;
