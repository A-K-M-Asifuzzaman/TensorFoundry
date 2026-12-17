import { existsSync } from "node:fs";
import { registerHooks } from "node:module";
import { fileURLToPath, pathToFileURL } from "node:url";

/**
 * Minimal Node 26 ESM resolve hook allowing `node --test` to load workspace TypeScript modules
 * that use extensionless relative imports (e.g., `@tensorfoundry/kernels/src/index.ts`).
 */
registerHooks({
  resolve(specifier, context, nextResolve) {
    try {
      return nextResolve(specifier, context);
    } catch (err) {
      if (
        (specifier.startsWith("./") || specifier.startsWith("../")) &&
        context.parentURL &&
        !/\.[a-z0-9]+$/i.test(specifier)
      ) {
        const base = new URL(specifier, context.parentURL);
        for (const ext of [".ts", ".tsx", "/index.ts"]) {
          const candidate = `${fileURLToPath(base)}${ext}`;
          if (existsSync(candidate)) {
            return nextResolve(pathToFileURL(candidate).href, context);
          }
        }
      }
      throw err;
    }
  },
});
