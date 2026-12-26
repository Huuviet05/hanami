import "server-only";
export const previewEnabled = () =>
  process.env.VERCEL !== "1" &&
  (process.env.ENABLE_PREVIEW === "1" || (!process.env.SUPABASE_URL && process.env.ENABLE_PREVIEW !== "0"));
