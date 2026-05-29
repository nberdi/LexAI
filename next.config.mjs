/** @type {import('next').NextConfig} */
const nextConfig = {
  experimental: {
    serverComponentsExternalPackages: ["formidable", "pdf-parse"]
  }
};

export default nextConfig;
