import type { NextConfig } from "next";

const nextConfig: NextConfig = {
  webpack: (config, { isServer }) => {
    if (isServer) {
      const externals = Array.isArray(config.externals) ? config.externals : [];
      config.externals = [...externals, "@remotion/renderer", "@remotion/bundler"];
    }
    return config;
  },
};

export default nextConfig;
