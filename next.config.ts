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
