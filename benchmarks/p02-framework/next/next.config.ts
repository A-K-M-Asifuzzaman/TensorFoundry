import type { NextConfig } from "next";

export default {
  output: "export",
  trailingSlash: true,
  transpilePackages: [
    "@benchmark/shared",
    "@tensorfoundry/kernels",
    "@tensorfoundry/lab-ui",
    "@tensorfoundry/runtime",
  ],
} satisfies NextConfig;
