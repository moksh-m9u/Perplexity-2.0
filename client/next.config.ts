import type { NextConfig } from "next";

// Optional: set SIFT_PROXY_TARGET (and NEXT_PUBLIC_API_URL=/api-proxy) to test a local build
// against the live backend without CORS. Unset in production, so no rewrite is added there.
const nextConfig: NextConfig = {
  // gzip buffers server-sent events; keep tokens flowing as they arrive.
  compress: false,
  async rewrites() {
    const target = process.env.SIFT_PROXY_TARGET;
    return target ? [{ source: "/api-proxy/:path*", destination: `${target.replace(/\/$/, "")}/:path*` }] : [];
  },
};

export default nextConfig;
