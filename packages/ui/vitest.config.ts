import { defineConfig } from "vitest/config";
import { noSkipsInVitest } from "../../scripts/skip_policy.ts";

export default defineConfig({
  test: {
    allowOnly: false,
    environment: "node",
    reporters: ["default", noSkipsInVitest],
  },
});
