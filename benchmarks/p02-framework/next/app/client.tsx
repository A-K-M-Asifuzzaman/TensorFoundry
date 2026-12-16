"use client";

import { Lab } from "@benchmark/shared";

const createWorker = () =>
  new Worker(new URL("./lab.worker.ts", import.meta.url), { type: "module" });

export const LabIsland = ({ index }: { index: 0 | 1 }) => (
  <Lab index={index} createWorker={createWorker} />
);
export { LanguageToggle } from "@benchmark/shared";
