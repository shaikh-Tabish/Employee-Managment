import type { NextConfig } from "next";

const nextConfig: NextConfig = {
  /* config options here */
  cacheComponents: true,
  partialPrefetching: true,
  // Ensure Prisma query engine binaries from the custom generated client are
  // traced into Vercel/serverless deployments (fixes "Query Engine not found").
  // Use explicit route globs so nested API routes (e.g. /api/auth/login) are covered.
  outputFileTracingIncludes: {
    "/*": ["./lib/generated/prisma/**/*"],
    "/api/**/*": ["./lib/generated/prisma/**/*"],
  },
  experimental: {
    // Avoid stale HMR hashes from the persistent Turbopack dev cache.
    turbopackFileSystemCacheForDev: false,
  },
  turbopack: {
    rules: {
      "*.css": {
        loaders: ["@tailwindcss/turbopack"],
        as: "*.css",
      },
    },
  },
};

export default nextConfig;
