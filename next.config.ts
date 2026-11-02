import type { NextConfig } from "next";

const nextConfig: NextConfig = {
  images: {
    remotePatterns: [
      {
        protocol: "https",
        hostname: "eagle-color.com",
        pathname: "/img/**",
      },
    ],
  },
};

export default nextConfig;
