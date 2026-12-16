/**
 * Astro config for internal P03 development specimen pages (test-only; never included in apps/web/out).
 * Reuses the site CSP and Vite config while serving self-hosted fonts from apps/web/public.
 */
import site from "../../astro.config";

export default {
  ...site,
  publicDir: "../../public",
};
