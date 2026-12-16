import react from "@astrojs/react";
import { defineConfig } from "astro/config";

export default defineConfig({
  output: "static",
  outDir: "./out",
  trailingSlash: "always",
  integrations: [react()],
  vite: {
    worker: { format: "es" },
  },
});
