/** @type {import('next').NextConfig} */
const nextConfig = {
  reactStrictMode: true,
  poweredByHeader: false,
  // Turns off the /_next/image endpoint. The app has no images to optimize and
  // Next 14's optimizer has unpatched security advisories.
  images: { unoptimized: true },
};
export default nextConfig;
