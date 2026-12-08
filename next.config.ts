import type { NextConfig } from "next";

const nextConfig: NextConfig = {
  // Mengizinkan upload dokumen shipping hingga 10 MB melalui Server Action / Route Handler
  experimental: {
    serverActions: {
      bodySizeLimit: "10mb",
    },
  },
};

export default nextConfig;
