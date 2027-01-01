import type { NextConfig } from "next";

const nextConfig: NextConfig = {
  reactCompiler: true,
  // Keep the idle Next.js badge off the fixed mobile menu and board tabs.
  devIndicators: false,
  cacheComponents: true,
  reactStrictMode: false,
  partialPrefetching: true,
  allowedDevOrigins: ["192.168.137.1","192.168.137.101"],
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
