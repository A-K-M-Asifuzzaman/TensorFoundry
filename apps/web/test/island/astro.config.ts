/** The configuration of the site, for a page that exists only in tests. It is never in `out/`. */
import site from "../../astro.config";

export default { ...site, security: { csp: true } };
