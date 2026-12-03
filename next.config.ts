import type { NextConfig } from "next";

const nextConfig: NextConfig = {
  /* config options here */
  serverExternalPackages: [
    'sequelize',
    'pg',
    'pg-hstore',
    'bcrypt',
    'bcryptjs',
    'express',
    'jsonwebtoken',
    'cors',
    'helmet',
    'nodemailer',
  ],
  reactCompiler: false,
  output: "standalone",
  env: {
    NEXT_PUBLIC_CONTACT_EMAIL:
      process.env.CONTACT_EMAIL ||
      process.env.NEXT_PUBLIC_CONTACT_EMAIL ||
      'sales@trendlineeg.com',
  },

  images: {
    unoptimized: true,
  },
  productionBrowserSourceMaps: false,

  experimental: {
    agentFeedback: true,
    agentUpgrade: "security",
  },
  turbopack: {
    rules: {
      "*.css": {
        loaders: ["@tailwindcss/turbopack"],
        as: "*.css",
      },
    },
  },
};

export default nextConfig;
