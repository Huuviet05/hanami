import type { NextConfig } from "next";

const config: NextConfig = {
  devIndicators: false,
  agentRules: false,
  serverExternalPackages: ["exceljs"],
  experimental: { agentUpgrade: false, serverActions: { bodySizeLimit: "9mb" } },
};
export default config;
