/** @type {import('next').NextConfig} */
const nextConfig = {
  reactStrictMode: true,
  swcMinify: true,
  async rewrites() {
    return [
      {
        source: '/api/:path*',
        destination: 'http://10.13.153.245:5000/api/:path*'
      }
    ];
  },
  images: {
    unoptimized: true
  }
};

module.exports = nextConfig;
