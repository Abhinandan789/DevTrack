/** @type {import('next').NextConfig} */
const nextConfig = {
  // Produces a self-contained server build for Docker deployments.
  output: "standalone",
  async rewrites() {
    const target = process.env.API_PROXY_TARGET;
    if (!target) {
      return [];
    }

    return [
      {
        source: "/api/v1/:path*",
        destination: `${target.replace(/\/$/, "")}/:path*`,
      },
    ];
  },
};

export default nextConfig;
