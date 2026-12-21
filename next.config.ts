import type { NextConfig } from "next";
import path from "path";
import fs from "fs";

const additionalRoots: Record<string, { path: string }> = {};
try {
  const nodeModulesPath = path.join(process.cwd(), "node_modules");
  if (fs.existsSync(nodeModulesPath)) {
    const realPath = fs.realpathSync(nodeModulesPath);
    if (!realPath.startsWith(process.cwd())) {
      additionalRoots["externalNodeModules"] = { path: path.dirname(realPath) };
    }
  }
} catch {
  // Ignore resolution errors
}

const nextConfig: NextConfig = {
  experimental: {
    turbopackAdditionalRoots: additionalRoots,
    staleTimes: {
      dynamic: 30,
      static: 180,
    },
  },
  images: {
    unoptimized: true,
    formats: ['image/avif', 'image/webp'],
    qualities: [75, 85, 90],
    minimumCacheTTL: 86400,
    remotePatterns: [
      {
        protocol: 'https',
        hostname: 'media.kcarts.in',
        port: '',
      },
      {
        protocol: 'https',
        hostname: '*.r2.dev',
        port: '',
      },
      {
        protocol: 'https',
        hostname: '**.public.blob.vercel-storage.com',
        port: '',
      },
      {
        protocol: 'https',
        hostname: '*.public.blob.vercel-storage.com',
        port: '',
      },
      {
        protocol: 'https',
        hostname: 'public.blob.vercel-storage.com',
        port: '',
      },
    ],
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
