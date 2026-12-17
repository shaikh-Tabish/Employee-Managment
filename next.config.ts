import type { NextConfig } from "next";

const nextConfig: NextConfig = {
  /* config options here */
  cacheComponents: true,
  partialPrefetching: true,
  // Prisma Client is imported from @prisma/client (standard generated location).
  // Next.js externalizes it automatically; keep these explicit so the query
  // engine binary is always traced into Vercel/serverless deployments.
  serverExternalPackages: ["@prisma/client"],
  outputFileTracingIncludes: {
    "/*": [
      "node_modules/@prisma/client/**/*",
      "node_modules/.prisma/client/**/*",
    ],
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
