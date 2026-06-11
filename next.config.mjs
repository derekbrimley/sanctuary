/** @type {import('next').NextConfig} */
const nextConfig = {
  reactStrictMode: true,
  // three.js and drei ship modern ESM; transpile so Safari 15 on older iPads keeps working.
  transpilePackages: ['three'],
};

export default nextConfig;
