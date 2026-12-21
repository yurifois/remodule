/** @type {import('next').NextConfig} */
const nextConfig = {
  // native / wasm packages stay outside the server bundle
  serverExternalPackages: ['@electric-sql/pglite', 'sharp'],
  experimental: { serverActions: { bodySizeLimit: '12mb' } }
};
export default nextConfig;
