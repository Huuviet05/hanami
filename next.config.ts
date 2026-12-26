import type { NextConfig } from "next";

const config: NextConfig = {
  devIndicators: false,
  agentRules: false,
  env: { NEXT_PUBLIC_HANAMI_VERCEL: process.env.VERCEL === "1" ? "1" : "0" },
  serverExternalPackages: ["exceljs", "music-metadata"],
  experimental: { agentUpgrade: false, serverActions: { bodySizeLimit: "9mb" } },
};
export default config;
