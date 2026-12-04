/** @type {import('next').NextConfig} */
const nextConfig = {
  // Static export: the site is plain HTML/JS hosted on any static host.
  // All server-side logic lives in the Google Apps Script web app (apps-script/).
  output: "export",
  trailingSlash: true,
  images: { unoptimized: true },
};
export default nextConfig;
