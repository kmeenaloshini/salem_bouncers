import path from "node:path";
import { fileURLToPath } from "node:url";

const rootDir = path.dirname(fileURLToPath(import.meta.url));

/** @type {import('next').NextConfig} */
const nextConfig = {
  reactStrictMode: true,
  poweredByHeader: false,
  devIndicators: false,

  outputFileTracingRoot: rootDir,

  // Prevent unnecessary repository/build files and the Windows-only
  // Prisma engine from being included in serverless function traces.
  outputFileTracingExcludes: {
  "/*": [
    "./.git/**/*",
    "./.vercel/**/*",
    "./.next/cache/**/*",
    "./node_modules/.prisma/client/query_engine-windows.dll.node",
  ],
  "/api/*": [
    "./.git/**/*",
    "./.vercel/**/*",
    "./.next/cache/**/*",
    "./node_modules/.prisma/client/query_engine-windows.dll.node",
  ],
},

  // Keep native / server-only packages out of the bundle.
  serverExternalPackages: [
    "@prisma/client",
    "prisma",
    "nodemailer",
  ],

  async headers() {
    return [
      {
        source: "/:path*",
        headers: [
          {
            key: "X-Content-Type-Options",
            value: "nosniff",
          },
          {
            key: "X-Frame-Options",
            value: "DENY",
          },
          {
            key: "Referrer-Policy",
            value: "strict-origin-when-cross-origin",
          },
        ],
      },
      {
        source: "/api/:path*",
        headers: [
          {
            key: "Cache-Control",
            value: "no-store",
          },
          {
            key: "X-Content-Type-Options",
            value: "nosniff",
          },
        ],
      },
    ];
  },
};

export default nextConfig;