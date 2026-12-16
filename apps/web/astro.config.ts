import react from "@astrojs/react";
import { defineConfig } from "astro/config";

export default defineConfig({
  output: "static",
  outDir: "./out",
  trailingSlash: "always",
  integrations: [react()],
  // Class-based syntax highlighting lives in @tensorfoundry/ui (resolves M01-F02 under CSP).
  markdown: { syntaxHighlight: false },
  security: { csp: true },
  vite: {
    // Astro renders the pages in this environment while it builds. By default Vite looks for each
    // package from here upwards. One that it finds in a folder above the repository is not bundled,
    // and the build then runs that foreign copy. `true` bundles what Astro itself installed. The
    // option `ssr.noExternal` does not reach this environment (audit finding P02-F05).
    environments: { prerender: { resolve: { noExternal: true } } },
    worker: { format: "es" },
  },
});
